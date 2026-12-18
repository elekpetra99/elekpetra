"use client";

import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { useLanguage } from "@/components/LanguageContext";
import { pick } from "@/lib/content";

const ALLOW =
  "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";

// If the player never reports playback (blocked embed, offline, autoplay
// refused), reveal it anyway after this long so the thumbnail overlay never
// sits over the YouTube controls forever.
const REVEAL_FALLBACK_MS = 5000;

type PlayerMessage = {
  event?: string;
  info?: number | { playerState?: number };
};

// The embedded player emits `onStateChange` (info = state number) and
// `infoDelivery` (info.playerState = state number); 1 means playing.
function isPlayingMessage(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  const msg = data as PlayerMessage;
  if (msg.event === "onStateChange") return msg.info === 1;
  if (msg.event === "infoDelivery" && msg.info && typeof msg.info === "object") {
    return msg.info.playerState === 1;
  }
  return false;
}

export function Videos() {
  const { t, lang, content } = useLanguage();
  // Only the tapped video mounts a YouTube iframe; everything else stays a
  // static facade so touch scrolling never lands inside a cross-origin frame.
  const [activeId, setActiveId] = useState<string | null>(null);
  // The tapped video's id once its player is actually playing (or the
  // fallback fired), after which the thumbnail overlay may fade away.
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const frameRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const kickTimersRef = useRef<number[]>([]);

  const clearKickTimers = () => {
    kickTimersRef.current.forEach((id) => window.clearTimeout(id));
    kickTimersRef.current = [];
  };

  useEffect(() => clearKickTimers, []);

  const activate = (id: string) => {
    // Move focus off the facade button (which unmounts) onto the frame
    // container, without scrolling, before the iframe mounts — so the iframe
    // has no focused element to scroll into view on iOS.
    frameRefs.current[id]?.focus({ preventScroll: true });
    setActiveId(id);
  };

  // Listen for the player's own state messages and reveal the iframe once it
  // is playing; also run the fallback timer for embeds that never report.
  useEffect(() => {
    if (!activeId) return;
    let finished = false;
    let fallback: number | undefined;

    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(fallback);
      window.removeEventListener("message", onMessage);
      clearKickTimers();
      setRevealedId(activeId);
    };

    const onMessage = (e: MessageEvent) => {
      const win = iframeRef.current?.contentWindow;
      if (!win || e.source !== win) return;
      let data: unknown = e.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (isPlayingMessage(data)) finish();
    };

    window.addEventListener("message", onMessage);
    fallback = window.setTimeout(finish, REVEAL_FALLBACK_MS);

    return () => {
      finished = true;
      window.clearTimeout(fallback);
      window.removeEventListener("message", onMessage);
    };
  }, [activeId]);

  // An iframe inserted after the click does not inherit the click's user
  // activation in every browser, so `autoplay=1` alone can leave the player
  // sitting on its idle thumbnail. Nudge it through the embedded player's
  // postMessage API once it has loaded (`enablejsapi=1` in the src): subscribe
  // with `listening` so the player emits state events, then send `playVideo`.
  // Both are repeated until the player script has attached; a repeat while
  // already playing is a no-op.
  const playOnLoad = (e: SyntheticEvent<HTMLIFrameElement>) => {
    const win = e.currentTarget.contentWindow;
    if (!win) return;
    clearKickTimers();
    const listen = JSON.stringify({ event: "listening", id: 1, channel: "widget" });
    const play = JSON.stringify({ event: "command", func: "playVideo", args: [] });
    const kick = () => {
      win.postMessage(listen, "*");
      win.postMessage(play, "*");
    };
    kick();
    [250, 700, 1400, 2500].forEach((ms) => {
      kickTimersRef.current.push(window.setTimeout(kick, ms));
    });
  };

  return (
    <section id="videos" tabIndex={-1} aria-label={t.videos.title}>
      <div className="media-content">
        <h2>{t.videos.title}</h2>
        <p className="media-intro">{t.videos.intro}</p>

        <div className="videos-grid">
          {content.videos.items.map((v) => {
            const title = pick(v.title, lang);
            const active = activeId === v.id;
            const thumb = `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`;
            return (
              <div key={v.id} className="video-item">
                <div
                  className="video-frame"
                  tabIndex={-1}
                  ref={(el) => {
                    frameRefs.current[v.id] = el;
                  }}
                >
                  {active && (
                    <iframe
                      ref={iframeRef}
                      src={`https://www.youtube-nocookie.com/embed/${v.id}?rel=0&autoplay=1&playsinline=1&enablejsapi=1${
                        v.start ? `&start=${Math.floor(v.start)}` : ""
                      }`}
                      title={title}
                      allow={ALLOW}
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      tabIndex={-1}
                      onLoad={playOnLoad}
                    />
                  )}
                  {/* Same button + <img> node for the whole lifetime of the
                      card: on activation it stops taking pointer events and
                      simply fades out once the player is playing. Re-mounting
                      the thumbnail as a different element re-decodes the image
                      and flashes the frame background. */}
                  <button
                    type="button"
                    className={`video-facade${active ? " is-active" : ""}${
                      active && revealedId === v.id ? " is-revealed" : ""
                    }`}
                    aria-label={`Lejátszás: ${title}`}
                    aria-hidden={active || undefined}
                    tabIndex={active ? -1 : 0}
                    onClick={() => {
                      if (!active) activate(v.id);
                    }}
                  >
                    <img
                      src={thumb}
                      alt=""
                      loading={active ? "eager" : "lazy"}
                      decoding="async"
                      onError={(e) => {
                        if (!e.currentTarget.dataset.fallback) {
                          e.currentTarget.dataset.fallback = "1";
                          e.currentTarget.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
                        }
                      }}
                    />
                  </button>
                </div>
                <div className="video-caption">
                  <span className="video-title">{title}</span>
                  <span className="video-meta">{pick(v.meta, lang)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
