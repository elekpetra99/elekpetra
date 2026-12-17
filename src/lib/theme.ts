// Theme tokens: the palette and the typefaces the site is allowed to wear.
//
// Pure data + CSS-variable mapping, shared by the public layout (build time),
// the client provider (draft preview) and the admin editor; no JSX here.
//
// Every font in FONTS is loaded once in src/app/layout.tsx as a CSS variable
// (--font-<id>); roles point at one of them through --font-display / --font-body
// / --font-ui, which is what globals.css actually uses.

export type FontId = "cormorant" | "crimson" | "playfair" | "ebgaramond" | "lora" | "jost";

export const FONTS: { id: FontId; label: string; cssVar: string; kind: "serif" | "sans" }[] = [
  { id: "cormorant", label: "Cormorant Garamond", cssVar: "--font-cormorant", kind: "serif" },
  { id: "crimson", label: "Crimson Pro", cssVar: "--font-crimson", kind: "serif" },
  { id: "playfair", label: "Playfair Display", cssVar: "--font-playfair", kind: "serif" },
  { id: "ebgaramond", label: "EB Garamond", cssVar: "--font-ebgaramond", kind: "serif" },
  { id: "lora", label: "Lora", cssVar: "--font-lora", kind: "serif" },
  { id: "jost", label: "Jost", cssVar: "--font-jost", kind: "sans" },
];

export type FontRoleKey = "display" | "body" | "ui";

export const FONT_ROLES: { key: FontRoleKey; label: string; desc: string; cssVar: string; fallback: string }[] = [
  {
    key: "display",
    label: "Címsorok",
    desc: "A hero név, szekciócímek, kártyák címei, logó",
    cssVar: "--font-display",
    fallback: "Georgia, serif",
  },
  {
    key: "body",
    label: "Szöveg",
    desc: "Bekezdések, listák, feliratok, űrlap szöveg",
    cssVar: "--font-body",
    fallback: "Georgia, serif",
  },
  {
    key: "ui",
    label: "Gombok és navigáció",
    desc: "Menüpontok, gombok, nyelvválasztó",
    cssVar: "--font-ui",
    fallback: "Georgia, serif",
  },
];

export type ColorKey =
  | "cream"
  | "creamDark"
  | "stone"
  | "warmGray"
  | "charcoal"
  | "nearBlack"
  | "burgundy"
  | "burgundyLight"
  | "burgundyDark";

export const COLOR_TOKENS: { key: ColorKey; label: string; cssVar: string; note?: string }[] = [
  { key: "cream", label: "Háttér", cssVar: "--cream", note: "Az oldal alap háttere" },
  { key: "creamDark", label: "Szekció háttér", cssVar: "--cream-dark", note: "A váltakozó szekciók háttere" },
  { key: "stone", label: "Vonalak", cssVar: "--stone", note: "Elválasztók, keretek" },
  { key: "warmGray", label: "Halvány szöveg", cssVar: "--warm-gray", note: "Lábléc, segédszöveg, alcímek" },
  { key: "charcoal", label: "Sötét kiegészítő", cssVar: "--charcoal" },
  { key: "nearBlack", label: "Fő szövegszín", cssVar: "--near-black" },
  { key: "burgundy", label: "Kiemelés", cssVar: "--burgundy", note: "Gombok, linkek, akcentus" },
  { key: "burgundyLight", label: "Kiemelés — világos", cssVar: "--burgundy-light" },
  { key: "burgundyDark", label: "Kiemelés — sötét", cssVar: "--burgundy-dark", note: "Gomb hover" },
];

export type Theme = {
  colors: Record<ColorKey, string>;
  fonts: Record<FontRoleKey, FontId>;
};

export const DEFAULT_THEME: Theme = {
  colors: {
    cream: "#faf6f0",
    creamDark: "#f4ede6",
    stone: "#e6dcd2",
    warmGray: "#71675d",
    charcoal: "#43302e",
    nearBlack: "#221614",
    burgundy: "#8a1f2b",
    burgundyLight: "#a8555f",
    burgundyDark: "#5f1219",
  },
  fonts: { display: "cormorant", body: "crimson", ui: "crimson" },
};

export const HEX = /^#[0-9a-fA-F]{6}$/;

export const isFontId = (value: unknown): value is FontId =>
  typeof value === "string" && FONTS.some((f) => f.id === value);

/** CSS custom properties for a theme, ready for element.style or setProperty. */
export function themeToCssVars(theme: Theme): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const token of COLOR_TOKENS) {
    const value = theme.colors?.[token.key];
    if (typeof value === "string" && HEX.test(value)) vars[token.cssVar] = value;
  }
  for (const role of FONT_ROLES) {
    const id = theme.fonts?.[role.key];
    const font = FONTS.find((f) => f.id === id) ?? FONTS[0];
    vars[role.cssVar] = `var(${font.cssVar}, ${role.fallback})`;
  }
  return vars;
}
