"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ContentBundle, Loc } from "@/lib/content";
import { AddRow, Group, LocField, Row, TextField, move, useSortable } from "./fields";
import { downscaleForUpload, uploadImage } from "./client-image";

export type Mutate = (fn: (draft: ContentBundle) => void) => void;
type Props = { c: ContentBundle; mutate: Mutate };

/** Loc from a field → the JSON's stricter shape. */
const both = (v: Loc) => ({ hu: v.hu ?? "", en: v.en ?? "" });

/** Field-level updater: `upd(mutate, d => d.site.nav.about)`. */
const upd = (mutate: Mutate, target: (draft: ContentBundle) => { hu: string; en: string }) =>
  (value: Loc) =>
    mutate((draft) => {
      const field = target(draft);
      field.hu = value.hu ?? "";
      field.en = value.en ?? "";
    });

const yearFieldProps = {
  max: 9,
  mono: true,
  hint: "Évszám: 2026, vagy időszak: 2024–2026. Üresen hagyható.",
};

/* ------------------------------------------------------------------ site -- */

/* ------------------------------------------------------------ hero image -- */

function HeroImageField({ c, mutate }: Props) {
  const portrait = c.site.hero.portrait;
  const focus = portrait.focus ?? { x: 50, y: 50 };
  const ogFocus = portrait.ogFocus ?? { x: 50, y: 18 };
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  // Object URL of the just-picked file: the preview shows the selected photo
  // immediately, while the repo copy only goes live after the next build.
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  async function handleFile(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setLocalPreview(URL.createObjectURL(file));
    setUploading(true);
    setMsg(null);
    try {
      const blob = await downscaleForUpload(file);
      const result = await uploadImage(blob, "portrait");
      mutate((d) => {
        d.site.hero.portrait = {
          src: result.src,
          base: result.base,
          width: result.width,
          height: result.height,
          focus: { x: 50, y: 50 },
          ogFocus: { x: 50, y: 18 },
        };
      });
      setMsg({
        kind: "ok",
        text: "A fő kép cserélve — az előnézet a most választott képet mutatja. Nyomd meg a Közzétételt, és kb. egy perc múlva az oldalon is ez a kép lesz.",
      });
    } catch (error) {
      setMsg({
        kind: "err",
        text: error instanceof Error ? error.message : "A feltöltés nem sikerült.",
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="hero-upload">
      <div className="hero-upload-col">
        <div className="hero-preview">
          {/* 3:4 crop, same object-position rule as the desktop hero */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={localPreview ?? portrait.src}
            alt=""
            draggable={false}
            style={{ objectPosition: `${focus.x}% ${focus.y}%` }}
          />
        </div>
        <FocusFields
          x={focus.x}
          y={focus.y}
          onChange={(next) => mutate((d) => { d.site.hero.portrait.focus = next; })}
        />
      </div>
      <div className="hero-upload-meta">
        <button
          type="button"
          className="btn-a"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? "Feltöltés…" : "Fő kép cseréje"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(event) => handleFile(event.target.files)}
        />
        <p className="hint">
          JPEG, PNG vagy WebP. A nyitóképernyő 3:4 arányú portréja; a kivágás a bal oldali előnézetben
          állítható (X / Y), és a nagy képen is ugyanaz lesz. A feltöltés a fájlokat azonnal a repóba
          menti (480 / 900 / 1350 méret, AVIF + WebP), az oldalra a Közzététellel kerül fel. Jelenlegi
          méret: {portrait.width}×{portrait.height} px.
        </p>
        <div className="og-crop">
          <p className="field-label">Megosztási kép (Facebook, Messenger, LinkedIn)</p>
          <div className="og-preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={localPreview ?? portrait.src}
              alt=""
              draggable={false}
              style={{ objectPosition: `${ogFocus.x}% ${ogFocus.y}%` }}
            />
          </div>
          <FocusFields
            label="Megosztási kép"
            x={ogFocus.x}
            y={ogFocus.y}
            onChange={(next) => mutate((d) => { d.site.hero.portrait.ogFocus = next; })}
          />
          <p className="hint">
            1200×630-as kivágás a linkelőnézetben. A teljes portrénál magasabb Y
            érték a személyt a kép közepére tolja; a 18 körüli érték hagyja a
            fej felett a levegőt.
          </p>
        </div>
        {msg && (
          <p className={msg.kind === "err" ? "msg err" : "msg ok"} role="status">
            {msg.text}
          </p>
        )}
      </div>
    </div>
  );
}

export function SiteSection({ c, mutate }: Props) {
  const s = c.site;

  return (
    <>
      <Group title="Fő kép" note="A nyitóképernyő portréja">
        <HeroImageField c={c} mutate={mutate} />
      </Group>

      <Group title="Fejléc és navigáció" note="A menüpontok sorrendje rögzített">
        <LocField label="Rólam" value={s.nav.about} max={18} hardCap onChange={upd(mutate, (d) => d.site.nav.about)} />
        <LocField label="Mesterkurzusok" value={s.nav.masterclasses} max={18} hardCap onChange={upd(mutate, (d) => d.site.nav.masterclasses)} />
        <LocField label="Média" value={s.nav.media} max={18} hardCap onChange={upd(mutate, (d) => d.site.nav.media)} />
        <LocField label="Videók" value={s.nav.videos} max={18} hardCap onChange={upd(mutate, (d) => d.site.nav.videos)} />
        <LocField label="Cikkek" value={s.nav.articles} max={18} hardCap onChange={upd(mutate, (d) => d.site.nav.articles)} />
        <LocField label="Kapcsolat" value={s.nav.contact} max={18} hardCap onChange={upd(mutate, (d) => d.site.nav.contact)} />
      </Group>

      <Group title="Nyitóképernyő">
        <LocField label="Beosztás" value={s.hero.tagline} max={24} hardCap onChange={upd(mutate, (d) => d.site.hero.tagline)} />
        <LocField
          label="Bevezető bekezdés"
          value={s.hero.lead}
          max={320}
          rows={4}
          onChange={upd(mutate, (d) => d.site.hero.lead)}
          hint="Három sorban elfér a nyitóképernyőn; 320 karakternél hosszabb szöveg lelóghat."
        />
        <LocField label="Gomb — mesterkurzusok" value={s.hero.ctaMasterclasses} max={24} hardCap onChange={upd(mutate, (d) => d.site.hero.ctaMasterclasses)} />
        <LocField label="Gomb — kapcsolat" value={s.hero.ctaContact} max={24} hardCap onChange={upd(mutate, (d) => d.site.hero.ctaContact)} />
      </Group>

      <Group title="Szekciócímek és bevezetők" note="A szekciók sorrendje a site narratívája">
        <LocField label="Rólam — cím" value={s.about.title} max={28} hardCap onChange={upd(mutate, (d) => d.site.about.title)} />
        <LocField label="Rólam — Tanulmányok alcím" value={s.about.studies} max={40} hardCap onChange={upd(mutate, (d) => d.site.about.studies)} />
        <LocField label="Rólam — Együttműködések alcím" value={s.about.collaborations} max={60} hardCap onChange={upd(mutate, (d) => d.site.about.collaborations)} />
        <LocField label="Rólam — Versenyek alcím" value={s.about.competitions} max={60} hardCap onChange={upd(mutate, (d) => d.site.about.competitions)} />

        <LocField label="Mesterkurzusok — cím" value={s.masterclasses.title} max={28} hardCap onChange={upd(mutate, (d) => d.site.masterclasses.title)} />
        <LocField label="Mesterkurzusok — bevezető" value={s.masterclasses.intro} max={140} onChange={upd(mutate, (d) => d.site.masterclasses.intro)} />

        <LocField label="Média — cím" value={s.media.title} max={28} hardCap onChange={upd(mutate, (d) => d.site.media.title)} />
        <LocField label="Média — bevezető" value={s.media.intro} max={140} onChange={upd(mutate, (d) => d.site.media.intro)} hint="Üresen hagyva nem jelenik meg bevezető a galéria fölött." />

        <LocField label="Videók — cím" value={s.videos.title} max={28} hardCap onChange={upd(mutate, (d) => d.site.videos.title)} />
        <LocField label="Videók — bevezető" value={s.videos.intro} max={140} onChange={upd(mutate, (d) => d.site.videos.intro)} />

        <LocField label="Cikkek — cím" value={s.articles.title} max={28} hardCap onChange={upd(mutate, (d) => d.site.articles.title)} />
        <LocField label="Cikkek — bevezető" value={s.articles.intro} max={140} onChange={upd(mutate, (d) => d.site.articles.intro)} />
      </Group>

      <Group title="Kapcsolat">
        <LocField label="Cím" value={s.contact.title} max={28} hardCap onChange={upd(mutate, (d) => d.site.contact.title)} />
        <LocField label="Bevezető" value={s.contact.intro} max={140} onChange={upd(mutate, (d) => d.site.contact.intro)} />
        <LocField label="Menedzsment blokk címe" value={s.contact.management} max={40} hardCap onChange={upd(mutate, (d) => d.site.contact.management)} />
        <LocField label="E-mail cím" value={s.contact.email} max={80} hardCap mono onChange={upd(mutate, (d) => d.site.contact.email)} hint="Ez a cím jelenik meg a menedzsment blokkban és a levél linkben." />
        <LocField label="Közösségi blokk címe" value={s.contact.social} max={24} hardCap onChange={upd(mutate, (d) => d.site.contact.social)} />
        <LocField label="Instagram felirat" value={s.contact.instagramLabel} max={40} hardCap mono onChange={upd(mutate, (d) => d.site.contact.instagramLabel)} />
        <TextField
          label="Instagram hivatkozás"
          value={s.contact.instagramUrl}
          max={200}
          mono
          onChange={(v) => mutate((d) => { d.site.contact.instagramUrl = v; })}
        />
      </Group>

      <Group title="Űrlap szövegei" note="Gombok és visszajelzések">
        <LocField label="Küldés gomb" value={s.contact.form.send} max={24} hardCap onChange={upd(mutate, (d) => d.site.contact.form.send)} />
        <LocField label="Név mező" value={s.contact.form.name} max={16} hardCap onChange={upd(mutate, (d) => d.site.contact.form.name)} />
        <LocField label="E-mail mező" value={s.contact.form.email} max={16} hardCap onChange={upd(mutate, (d) => d.site.contact.form.email)} />
        <LocField label="Üzenet mező" value={s.contact.form.message} max={16} hardCap onChange={upd(mutate, (d) => d.site.contact.form.message)} />
        <LocField label="Küldés közben" value={s.contact.form.sending} max={24} hardCap onChange={upd(mutate, (d) => d.site.contact.form.sending)} />
        <LocField label="Sikeres küldés" value={s.contact.form.sent} max={90} onChange={upd(mutate, (d) => d.site.contact.form.sent)} />
        <LocField label="Hibaüzenet" value={s.contact.form.sendError} max={140} onChange={upd(mutate, (d) => d.site.contact.form.sendError)} />
      </Group>

      <Group title="Lábléc">
        <TextField label="Név" value={s.footer.name} max={40} onChange={(v) => mutate((d) => { d.site.footer.name = v; })} />
        <LocField label="Jognyilatkozat" value={s.footer.rights} max={60} hardCap onChange={upd(mutate, (d) => d.site.footer.rights)} />
      </Group>
    </>
  );
}

/* ----------------------------------------------------------------- about -- */

export function AboutSection({ c, mutate }: Props) {
  const bioSort = useSortable((from, to) =>
    mutate((d) => { d.site.about.bio = move(d.site.about.bio, from, to); })
  );
  const studySort = useSortable((from, to) =>
    mutate((d) => { d.about.studies = move(d.about.studies, from, to); })
  );
  const collabSort = useSortable((from, to) =>
    mutate((d) => { d.about.collaborations = move(d.about.collaborations, from, to); })
  );
  const compSort = useSortable((from, to) =>
    mutate((d) => { d.about.competitions = move(d.about.competitions, from, to); })
  );

  const bioTarget = (i: number) => (d: ContentBundle) => d.site.about.bio[i];
  const studyText = (i: number) => (d: ContentBundle) => d.about.studies[i].text;
  const collabText = (i: number) => (d: ContentBundle) => d.about.collaborations[i].text;
  const compText = (i: number) => (d: ContentBundle) => d.about.competitions[i].text;

  return (
    <>
      <Group title="Bemutatkozás" note={`${c.site.about.bio.length} bekezdés`}>
        <div className="rows">
          {c.site.about.bio.map((p, i) => (
            <Row
              key={i}
              index={i}
              total={c.site.about.bio.length}
              label={`${i + 1}. bekezdés`}
              sortable={bioSort}
              onMove={(index, delta) =>
                mutate((d) => { d.site.about.bio = move(d.site.about.bio, index, index + delta); })
              }
              onRemove={(index) =>
                mutate((d) => { d.site.about.bio.splice(index, 1); })
              }
            >
              <LocField
                label="Bekezdés"
                value={p}
                max={600}
                rows={4}
                onChange={upd(mutate, bioTarget(i))}
              />
            </Row>
          ))}
        </div>
        <AddRow
          label="Bekezdés hozzáadása"
          onClick={() => mutate((d) => { d.site.about.bio.push({ hu: "", en: "" }); })}
        />
      </Group>

      <Group title="Tanulmányok" note={`${c.about.studies.length} sor`}>
        <div className="rows">
          {c.about.studies.map((s, i) => (
            <Row
              key={i}
              index={i}
              total={c.about.studies.length}
              label={`${i + 1}. tanulmány`}
              sortable={studySort}
              onMove={(index, delta) =>
                mutate((d) => { d.about.studies = move(d.about.studies, index, index + delta); })
              }
              onRemove={(index) => mutate((d) => { d.about.studies.splice(index, 1); })}
            >
              <TextField
                label="Év"
                value={s.year}
                {...yearFieldProps}
                onChange={(v) => mutate((d) => { d.about.studies[i].year = v; })}
              />
              <LocField
                label="Intézmény, képzés"
                value={s.text}
                max={160}
                rows={2}
                onChange={upd(mutate, studyText(i))}
              />
            </Row>
          ))}
        </div>
        <AddRow
          label="Tanulmány hozzáadása"
          onClick={() =>
            mutate((d) => { d.about.studies.push({ year: "", text: { hu: "", en: "" } }); })
          }
        />
      </Group>

      <Group title="Együttműködések és kulturális tevékenység" note={`${c.about.collaborations.length} sor`}>
        <div className="rows">
          {c.about.collaborations.map((s, i) => (
            <Row
              key={i}
              index={i}
              total={c.about.collaborations.length}
              label={`${i + 1}. együttműködés`}
              sortable={collabSort}
              onMove={(index, delta) =>
                mutate((d) => { d.about.collaborations = move(d.about.collaborations, index, index + delta); })
              }
              onRemove={(index) => mutate((d) => { d.about.collaborations.splice(index, 1); })}
            >
              <TextField
                label="Év"
                value={s.year}
                {...yearFieldProps}
                onChange={(v) => mutate((d) => { d.about.collaborations[i].year = v; })}
              />
              <LocField
                label="Esemény"
                value={s.text}
                max={160}
                onChange={upd(mutate, collabText(i))}
              />
            </Row>
          ))}
        </div>
        <AddRow
          label="Sor hozzáadása"
          onClick={() =>
            mutate((d) => { d.about.collaborations.push({ year: "", text: { hu: "", en: "" } }); })
          }
        />
      </Group>

      <Group title="Versenyek, meghallgatások, eredmények" note={`${c.about.competitions.length} sor`}>
        <div className="rows">
          {c.about.competitions.map((s, i) => (
            <Row
              key={i}
              index={i}
              total={c.about.competitions.length}
              label={`${i + 1}. eredmény`}
              sortable={compSort}
              onMove={(index, delta) =>
                mutate((d) => { d.about.competitions = move(d.about.competitions, index, index + delta); })
              }
              onRemove={(index) => mutate((d) => { d.about.competitions.splice(index, 1); })}
            >
              <TextField
                label="Év"
                value={s.year}
                {...yearFieldProps}
                onChange={(v) => mutate((d) => { d.about.competitions[i].year = v; })}
              />
              <LocField
                label="Eredmény"
                value={s.text}
                max={160}
                onChange={upd(mutate, compText(i))}
              />
            </Row>
          ))}
        </div>
        <AddRow
          label="Sor hozzáadása"
          onClick={() =>
            mutate((d) => { d.about.competitions.push({ year: "", text: { hu: "", en: "" } }); })
          }
        />
      </Group>
    </>
  );
}

/* ---------------------------------------------------------- masterclasses -- */

export function MasterclassesSection({ c, mutate }: Props) {
  const items = c.masterclasses.items;
  const sort = useSortable((from, to) =>
    mutate((d) => { d.masterclasses.items = move(d.masterclasses.items, from, to); })
  );

  return (
    <Group title="Mesterkurzusok" note={`${items.length} sor`}>
      <div className="rows">
        {items.map((m, i) => (
          <Row
            key={i}
            index={i}
            total={items.length}
            label={`${i + 1}. mesterkurzus`}
            sortable={sort}
            onMove={(index, delta) =>
              mutate((d) => { d.masterclasses.items = move(d.masterclasses.items, index, index + delta); })
            }
            onRemove={(index) => mutate((d) => { d.masterclasses.items.splice(index, 1); })}
          >
            <TextField
              label="Év"
              value={m.year}
              {...yearFieldProps}
              onChange={(v) => mutate((d) => { d.masterclasses.items[i].year = v; })}
            />
            <LocField
              label="Kurzus neve"
              value={m.name}
              max={90}
              onChange={upd(mutate, (d) => d.masterclasses.items[i].name)}
            />
            <LocField
              label="Tanár / részletek"
              value={m.detail}
              max={200}
              onChange={upd(mutate, (d) => d.masterclasses.items[i].detail)}
              hint="Üresen hagyva nem jelenik meg második sor."
            />
          </Row>
        ))}
      </div>
      <AddRow
        label="Mesterkurzus hozzáadása"
        onClick={() =>
          mutate((d) => {
            d.masterclasses.items.push({
              year: String(new Date().getFullYear()),
              name: { hu: "", en: "" },
              detail: { hu: "", en: "" },
            });
          })
        }
      />
    </Group>
  );
}

/* --------------------------------------------------------------- gallery -- */

function FocusFields({
  x,
  y,
  onChange,
  label = "Kivágás",
}: {
  x: number;
  y: number;
  onChange: (next: { x: number; y: number }) => void;
  label?: string;
}) {
  const id = useId();
  const clamp = (v: number) => Math.min(100, Math.max(0, Number.isFinite(v) ? Math.round(v) : 0));

  return (
    <div className="focus-row">
      <div className="focus-item">
        <label htmlFor={`${id}-x`}>{label} X</label>
        <input
          id={`${id}-x`}
          type="range"
          min={0}
          max={100}
          value={x}
          onChange={(e) => onChange({ x: clamp(Number(e.target.value)), y })}
        />
        <input
          type="number"
          min={0}
          max={100}
          aria-label={`${label} X százalék`}
          value={x}
          onChange={(e) => onChange({ x: clamp(Number(e.target.value)), y })}
        />
      </div>
      <div className="focus-item">
        <label htmlFor={`${id}-y`}>{label} Y</label>
        <input
          id={`${id}-y`}
          type="range"
          min={0}
          max={100}
          value={y}
          onChange={(e) => onChange({ x, y: clamp(Number(e.target.value)) })}
        />
        <input
          type="number"
          min={0}
          max={100}
          aria-label={`${label} Y százalék`}
          value={y}
          onChange={(e) => onChange({ x, y: clamp(Number(e.target.value)) })}
        />
      </div>
    </div>
  );
}

/** Live crop preview: the same 4:3 box and object-position the public grid uses. */
function CropPreview({ src, x, y }: { src: string; x: number; y: number }) {
  return (
    <div className="crop-preview" aria-hidden="true">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" draggable={false} style={{ objectPosition: `${x}% ${y}%` }} />
      ) : null}
    </div>
  );
}

export function GallerySection({ c, mutate }: Props) {
  const items = c.gallery.items;
  const sort = useSortable((from, to) =>
    mutate((d) => { d.gallery.items = move(d.gallery.items, from, to); })
  );
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  // Local object URLs for freshly uploaded photos: previews show the selected
  // image immediately instead of waiting ~1 min for the deploy.
  const [localPreviews, setLocalPreviews] = useState<Record<string, string>>({});

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setUploadMsg(null);
    const errors: string[] = [];
    let added = 0;

    for (const file of Array.from(fileList)) {
      try {
        const blob = await downscaleForUpload(file);
        const body = new FormData();
        body.append("file", blob, "foto.jpg");
        const response = await fetch("/api/admin/upload", { method: "POST", body });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload?.ok) {
          errors.push(payload?.message ?? "A feltöltés nem sikerült.");
          continue;
        }
        setLocalPreviews((prev) => ({ ...prev, [payload.id]: URL.createObjectURL(blob) }));
        mutate((d) => {
          d.gallery.items.push({
            id: payload.id,
            src: payload.src,
            base: payload.base,
            caption: { hu: "", en: "" },
            alt: { hu: "", en: "" },
            focus: { x: 50, y: 50 },
          });
        });
        added += 1;
      } catch {
        errors.push(`„${file.name}” feldolgozása nem sikerült.`);
      }
    }

    setUploading(false);
    if (errors.length > 0) {
      setUploadMsg({ kind: "err", text: errors.join(" ") });
    } else if (added > 0) {
      setUploadMsg({
        kind: "ok",
        text: `${added} fotó feltöltve. Írd be a feliratot, állítsd be a kivágást, majd nyomd meg a Közzétételt.`,
      });
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <Group title="Galéria" note={`${items.length} fotó`}>
      <div className="upload-row">
        <button
          type="button"
          className="btn-a"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? "Feltöltés…" : "Fotó feltöltése"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(event) => handleFiles(event.target.files)}
        />
        <p className="hint">
          JPEG, PNG vagy WebP. A feltöltés a képet azonnal a repóba menti (480 / 900 / 1350 méret,
          AVIF + WebP), az oldalra a Közzététellel kerül fel. Törlés: a sor × gombja, majd
          Közzététel — a képfájlok is törlődnek a repóból.
        </p>
      </div>
      {uploadMsg && (
        <p className={uploadMsg.kind === "err" ? "msg err" : "msg ok"} role="status">
          {uploadMsg.text}
        </p>
      )}

      <div className="rows">
        {items.map((img, i) => (
          <Row
            key={img.id}
            index={i}
            total={items.length}
            label={`${i + 1}. fotó`}
            sortable={sort}
            onMove={(index, delta) =>
              mutate((d) => { d.gallery.items = move(d.gallery.items, index, index + delta); })
            }
            onRemove={(index) => mutate((d) => { d.gallery.items.splice(index, 1); })}
          >
            <div className="photo-row">
              <div className="photo-col">
                <CropPreview src={localPreviews[img.id] ?? img.src} x={img.focus.x} y={img.focus.y} />
                <FocusFields
                  x={img.focus.x}
                  y={img.focus.y}
                  onChange={(next) => mutate((d) => { d.gallery.items[i].focus = next; })}
                />
              </div>
              <div className="photo-fields">
                <LocField
                  label="Felirat"
                  value={img.caption}
                  max={60}
                  hardCap
                  onChange={upd(mutate, (d) => d.gallery.items[i].caption)}
                />
                <LocField
                  label="Alt szöveg"
                  value={img.alt}
                  max={120}
                  onChange={upd(mutate, (d) => d.gallery.items[i].alt)}
                  hint="Képernyőolvasóknak és a keresőnek. Ha üres, a feliratot használja."
                />
              </div>
            </div>
          </Row>
        ))}
      </div>
    </Group>
  );
}

/* ---------------------------------------------------------------- videos -- */

export function VideosSection({ c, mutate }: Props) {
  const items = c.videos.items;
  const sort = useSortable((from, to) =>
    mutate((d) => { d.videos.items = move(d.videos.items, from, to); })
  );

  return (
    <Group title="Videók" note={`${items.length} videó`}>
      <div className="rows">
        {items.map((v, i) => (
          <Row
            key={`${v.id}-${i}`}
            index={i}
            total={items.length}
            label={`${i + 1}. videó`}
            sortable={sort}
            onMove={(index, delta) =>
              mutate((d) => { d.videos.items = move(d.videos.items, index, index + delta); })
            }
            onRemove={(index) => mutate((d) => { d.videos.items.splice(index, 1); })}
          >
            <TextField
              label="YouTube azonosító"
              value={v.id}
              max={20}
              mono
              onChange={(value) => mutate((d) => { d.videos.items[i].id = value.trim(); })}
              hint="A videó linkjének a végén: youtube.com/watch?v=GHsTEDt9gKw → GHsTEDt9gKw"
            />
            <LocField
              label="Cím"
              value={v.title}
              max={110}
              onChange={upd(mutate, (d) => d.videos.items[i].title)}
            />
            <LocField
              label="Alcím"
              value={v.meta}
              max={90}
              onChange={upd(mutate, (d) => d.videos.items[i].meta)}
            />
            <TextField
              label="Kezdés (másodperc)"
              value={v.start !== undefined ? String(v.start) : ""}
              max={6}
              mono
              placeholder="pl. 3252 = 54:12"
              onChange={(value) => {
                const digits = value.replace(/\D/g, "");
                mutate((d) => {
                  if (digits === "") delete d.videos.items[i].start;
                  else d.videos.items[i].start = Number(digits);
                });
              }}
              hint="Opcionális — a lejátszás innen indul (54:12 = 54·60+12 = 3252)."
            />
          </Row>
        ))}
      </div>
      <AddRow
        label="Videó hozzáadása"
        onClick={() =>
          mutate((d) => {
            d.videos.items.push({ id: "", title: { hu: "", en: "" }, meta: { hu: "", en: "" } });
          })
        }
      />
    </Group>
  );
}

/* -------------------------------------------------------------- articles -- */

export function ArticlesSection({ c, mutate }: Props) {
  const items = c.articles.items;
  const sort = useSortable((from, to) =>
    mutate((d) => { d.articles.items = move(d.articles.items, from, to); })
  );

  return (
    <Group title="Cikkek" note={`${items.length} cikk`}>
      <div className="rows">
        {items.map((a, i) => (
          <Row
            key={`${a.url}-${i}`}
            index={i}
            total={items.length}
            label={`${i + 1}. cikk`}
            sortable={sort}
            onMove={(index, delta) =>
              mutate((d) => { d.articles.items = move(d.articles.items, index, index + delta); })
            }
            onRemove={(index) => mutate((d) => { d.articles.items.splice(index, 1); })}
          >
            <TextField
              label="Forrás"
              value={a.source}
              max={60}
              onChange={(v) => mutate((d) => { d.articles.items[i].source = v; })}
            />
            <TextField
              label="Hivatkozás"
              value={a.url}
              max={300}
              mono
              onChange={(v) => mutate((d) => { d.articles.items[i].url = v; })}
            />
            <TextField
              label="Kép útvonala"
              value={a.image}
              max={200}
              mono
              onChange={(v) => mutate((d) => { d.articles.items[i].image = v; })}
              hint="A /public mappában lévő fájl, pl. /articles-tehetsegkert.jpg"
            />
            <LocField
              label="Dátum"
              value={a.date}
              max={30}
              hardCap
              onChange={upd(mutate, (d) => d.articles.items[i].date)}
            />
            <LocField
              label="Cím"
              value={a.title}
              max={110}
              onChange={upd(mutate, (d) => d.articles.items[i].title)}
            />
            <LocField
              label="Bevezető"
              value={a.excerpt}
              max={300}
              rows={3}
              onChange={upd(mutate, (d) => d.articles.items[i].excerpt)}
            />
          </Row>
        ))}
      </div>
      <AddRow
        label="Cikk hozzáadása"
        onClick={() =>
          mutate((d) => {
            d.articles.items.push({
              source: "",
              title: { hu: "", en: "" },
              excerpt: { hu: "", en: "" },
              url: "",
              date: { hu: "", en: "" },
              image: "",
            });
          })
        }
      />
    </Group>
  );
}
