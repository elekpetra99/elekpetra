"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useLanguage } from "@/components/LanguageContext";
import { pick } from "@/lib/content";

// Grid: 3 columns from 600px up, 2 below — so half the viewport on phones,
// a third on tablets and desktops. Keeps the browser from fetching a 1350px
// file for a 180px slot.
const GRID_SIZES = "(min-width: 600px) 33vw, 50vw";
const GRID_WIDTHS = [480, 900];
const LIGHTBOX_WIDTHS = [900, 1350];

const srcSet = (base: string, ext: string, widths: number[]) =>
  widths.map((w) => `${base}-${w}.${ext} ${w}w`).join(", ");

// Crop focus is data now, not a hand-written CSS class per slot: the admin's
// crop control writes { x, y } and this turns it into object-position.
const focusStyle = (x: number, y: number) =>
  ({ "--fx": `${x}%`, "--fy": `${y}%` }) as CSSProperties;

export function Media() {
  const { t, lang, content } = useLanguage();
  const items = content.gallery.items;
  const [lightbox, setLightbox] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  // Element that had focus before the lightbox opened — focus is restored to it on close
  const lastFocused = useRef<HTMLElement | null>(null);

  const openLightbox = useCallback((i: number) => {
    lastFocused.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLightbox(i);
  }, []);

  const closeRef = useCallback((node: HTMLDivElement | null) => {
    dialogRef.current = node;
    node?.focus();
  }, []);

  const close = useCallback(() => {
    setLightbox(null);
    lastFocused.current?.focus();
    lastFocused.current = null;
  }, []);

  const step = useCallback(
    (dir: 1 | -1) => {
      setLightbox((cur) => (cur === null ? cur : (cur + dir + items.length) % items.length));
    },
    [items.length]
  );

  useEffect(() => {
    if (lightbox === null) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "Tab" && dialogRef.current) {
        // Focus trap: keep Tab cycling inside the dialog (prevents focusing
        // page content / background iframes while the modal is open).
        e.preventDefault();
        const nodes = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>("button")
        );
        if (nodes.length === 0) return;
        const idx = nodes.indexOf(document.activeElement as HTMLElement);
        let next: HTMLElement;
        if (idx === -1) {
          next = e.shiftKey ? nodes[nodes.length - 1] : nodes[0];
        } else if (e.shiftKey) {
          next = nodes[(idx - 1 + nodes.length) % nodes.length];
        } else {
          next = nodes[(idx + 1) % nodes.length];
        }
        next.focus();
      }
    };

    const lock = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = lock;
      document.removeEventListener("keydown", onKey);
    };
  }, [lightbox, close, step]);

  const current = lightbox === null ? null : items[lightbox];
  const currentCaption = current ? pick(current.caption, lang) : "";

  return (
    <section id="media" tabIndex={-1} aria-label={t.media.title}>
      <div className="media-content">
        <h2>{t.media.title}</h2>
        {t.media.intro && <p className="media-intro">{t.media.intro}</p>}

        <div className="gallery-grid">
          {items.map((img, i) => {
            const caption = pick(img.caption, lang);
            return (
              <div
                key={img.id}
                className="gallery-item"
                role="button"
                tabIndex={0}
                aria-label={caption || "Open photo"}
                onClick={() => openLightbox(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openLightbox(i);
                  }
                }}
              >
                <picture>
                  <source
                    type="image/avif"
                    srcSet={srcSet(img.base, "avif", GRID_WIDTHS)}
                    sizes={GRID_SIZES}
                  />
                  <source
                    type="image/webp"
                    srcSet={srcSet(img.base, "webp", GRID_WIDTHS)}
                    sizes={GRID_SIZES}
                  />
                  <img
                    src={img.src}
                    alt={pick(img.alt, lang) || "Elek Petra — Gallery"}
                    className="gallery-photo"
                    style={focusStyle(img.focus.x, img.focus.y)}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                  />
                </picture>
                {caption && (
                  <div className="gallery-overlay">
                    <div className="gallery-title">{caption}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {current && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={currentCaption || "Photo"}
          ref={closeRef}
          tabIndex={-1}
          onClick={close}
        >
          <button
            type="button"
            className="lightbox-close"
            aria-label="Close"
            onClick={(e) => { e.stopPropagation(); close(); }}
          >
            ×
          </button>
          <button
            type="button"
            className="lightbox-nav lightbox-prev"
            aria-label="Previous photo"
            onClick={(e) => { e.stopPropagation(); step(-1); }}
          >
            ‹
          </button>
          <button
            type="button"
            className="lightbox-nav lightbox-next"
            aria-label="Next photo"
            onClick={(e) => { e.stopPropagation(); step(1); }}
          >
            ›
          </button>
          {currentCaption && (
            <div className="lightbox-caption">{currentCaption}</div>
          )}
          <picture>
            <source
              type="image/avif"
              srcSet={srcSet(current.base, "avif", LIGHTBOX_WIDTHS)}
              sizes="94vw"
            />
            <source
              type="image/webp"
              srcSet={srcSet(current.base, "webp", LIGHTBOX_WIDTHS)}
              sizes="94vw"
            />
            <img
              className="lightbox-img"
              src={current.src}
              alt={pick(current.alt, lang) || "Elek Petra — Gallery"}
              decoding="async"
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              onClick={(e) => e.stopPropagation()}
            />
          </picture>
        </div>
      )}
    </section>
  );
}
