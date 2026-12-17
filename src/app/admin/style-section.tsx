"use client";

import type { CSSProperties } from "react";
import type { ContentBundle } from "@/lib/content";
import {
  COLOR_TOKENS,
  DEFAULT_THEME,
  FONT_ROLES,
  FONTS,
  HEX,
  themeToCssVars,
  type ColorKey,
  type FontRoleKey,
  type Theme,
} from "@/lib/theme";
import { Group } from "./fields";
import type { Mutate } from "./sections";

/* -------------------------------------------------------------- contrast -- */

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};

const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

const contrast = (a: string, b: string) => {
  if (!HEX.test(a) || !HEX.test(b)) return null;
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

const CONTRAST_PAIRS: { label: string; fg: ColorKey; bg: ColorKey }[] = [
  { label: "Fő szöveg a háttéren", fg: "nearBlack", bg: "cream" },
  { label: "Halvány szöveg a háttéren", fg: "warmGray", bg: "cream" },
  { label: "Kiemelés a háttéren (linkek)", fg: "burgundy", bg: "cream" },
  { label: "Gomb szövege", fg: "cream", bg: "burgundy" },
  { label: "Gomb hover szövege", fg: "cream", bg: "burgundyDark" },
];

function ContrastChecks({ colors }: { colors: Theme["colors"] }) {
  return (
    <div className="contrast-list" aria-label="Kontraszt ellenőrzés">
      {CONTRAST_PAIRS.map((pair) => {
        const ratio = contrast(colors[pair.fg], colors[pair.bg]);
        const ok = ratio !== null && ratio >= 4.5;
        return (
          <div className={`contrast-row ${ok ? "ok" : "warn"}`} key={pair.label}>
            <span
              className="contrast-swatch"
              style={{
                background: HEX.test(colors[pair.bg]) ? colors[pair.bg] : "var(--cream)",
                color: HEX.test(colors[pair.fg]) ? colors[pair.fg] : "var(--near-black)",
              }}
              aria-hidden="true"
            >
              Árvíz
            </span>
            <span className="contrast-label">{pair.label}</span>
            <span className="contrast-ratio">
              {ratio === null ? "—" : `${ratio.toFixed(2)}:1`}
              {ratio !== null && (ok ? " ✓" : " — alacsony (4.5 kell)")}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- sample -- */

function ThemeSample({ theme }: { theme: Theme }) {
  const vars = themeToCssVars(theme) as CSSProperties;
  const colors = theme.colors;
  return (
    <div className="theme-sample" style={vars} aria-label="Élő minta">
      <div className="theme-sample-bar" style={{ borderBottom: `1px solid ${colors.stone}` }}>
        <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: "1.15rem" }}>
          Elek Petra
        </span>
        <span className="theme-sample-nav" style={{ fontFamily: "var(--font-ui)" }}>
          RÓLAM · MESTERKURZUSOK · MÉDIA
        </span>
        <span
          className="theme-sample-chip"
          style={{
            fontFamily: "var(--font-ui)",
            background: colors.burgundy,
            color: colors.cream,
          }}
        >
          KAPCSOLAT
        </span>
      </div>
      <div style={{ padding: "1rem 1.1rem 1.2rem", background: colors.cream }}>
        <p
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "1.9rem",
            lineHeight: 1.1,
            color: colors.nearBlack,
            marginBottom: "0.5rem",
          }}
        >
          Elek <span style={{ color: colors.burgundy }}>Petra</span>
        </p>
        <p style={{ fontFamily: "var(--font-body)", color: colors.nearBlack, marginBottom: "0.5rem" }}>
          Elek Petra szoprán. Klasszikus ének, majd oratórium- és dalének szakon szerzett diplomát a
          Liszt Ferenc Zeneművészeti Egyetemen.
        </p>
        <p style={{ fontFamily: "var(--font-body)", color: colors.warmGray, fontSize: "0.9rem" }}>
          Rendszeresen fellép koncerteken, fesztiválokon és operaprodukciókban.
        </p>
        <p style={{ fontFamily: "var(--font-ui)", color: colors.burgundy, fontSize: "0.85rem", letterSpacing: "0.12em", marginTop: "0.75rem", textTransform: "uppercase" }}>
          Mesterkurzusok →
        </p>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- section -- */

export function StyleSection({ c, mutate }: { c: ContentBundle; mutate: Mutate }) {
  const theme = c.theme as Theme;

  const setColor = (key: ColorKey, value: string) =>
    mutate((d) => {
      d.theme.colors[key] = value.toUpperCase();
    });

  return (
    <>
      <Group title="Élő minta" note="A közzététel előtt így nézne ki">
        <ThemeSample theme={theme} />
        <p className="hint" style={{ marginTop: "0.5rem" }}>
          A minta azonnal követi a színeket és a betűket. A fejléc „Előnézet” gombjával a teljes
          oldalt is megnézheted, még közzététel előtt.
        </p>
      </Group>

      <Group title="Színek" note={`${COLOR_TOKENS.length} szín`}>
        <div className="color-grid">
          {COLOR_TOKENS.map((token) => {
            const value = theme.colors[token.key];
            const valid = HEX.test(value);
            return (
              <div className="color-field" key={token.key}>
                <input
                  type="color"
                  aria-label={`${token.label} — színválasztó`}
                  value={valid ? value : "#000000"}
                  onChange={(e) => setColor(token.key, e.target.value)}
                />
                <div className="color-meta">
                  <span className="color-label">{token.label}</span>
                  <input
                    type="text"
                    className="mono color-hex"
                    aria-label={`${token.label} hex kód`}
                    spellCheck={false}
                    maxLength={7}
                    value={value}
                    onChange={(e) => {
                      const next = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
                      setColor(token.key, next);
                    }}
                  />
                  {token.note && <span className="color-note">{token.note}</span>}
                </div>
              </div>
            );
          })}
        </div>
        <ContrastChecks colors={theme.colors} />
        <p className="hint">
          A hex mező csak teljes, 6 jegyű kódot fogad el (#rrggbb) — hiányos értéket a közzététel
          elutasít. A kontraszt ellenőrzés tájékoztat: 4.5:1 alatt a szöveg nehezen olvasható.
        </p>
      </Group>

      <Group title="Betűtípusok" note={`${FONT_ROLES.length} szerep · ${FONTS.length} választható betű`}>
        {FONT_ROLES.map((role) => (
          <fieldset className="font-role" key={role.key}>
            <legend>
              {role.label} <span>{role.desc}</span>
            </legend>
            <div className="font-options" role="radiogroup" aria-label={role.label}>
              {FONTS.map((font) => {
                const active = theme.fonts[role.key as FontRoleKey] === font.id;
                return (
                  <label
                    key={font.id}
                    className={`font-option${active ? " active" : ""}`}
                    style={{ fontFamily: `var(${font.cssVar}), Georgia, serif` }}
                  >
                    <input
                      type="radio"
                      name={`font-${role.key}`}
                      checked={active}
                      onChange={() =>
                        mutate((d) => {
                          d.theme.fonts[role.key] = font.id;
                        })
                      }
                    />
                    <span className="font-option-name">
                      {font.label}
                      {font.kind === "sans" ? " · sans" : ""}
                    </span>
                    <span className="font-option-sample">Árvíztűrő tükörfúrógép</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </Group>

      <button
        type="button"
        className="link-a"
        onClick={() =>
          mutate((d) => {
            d.theme = structuredClone(DEFAULT_THEME);
          })
        }
      >
        Visszaállítás az alapértelmezett stílusra
      </button>
    </>
  );
}
