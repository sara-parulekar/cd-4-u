// The font set for text on the case and in the world (Module style title/text fonts).
// Stored in mixtapes by index: once links exist, only ever append to this list.
// Michroma is first: the default everywhere.
export const FONTS = [
  { family: 'Michroma', label: 'Michroma', fallback: 'sans-serif' },
  { family: 'DM Sans', label: 'DM Sans', fallback: 'sans-serif' },
  { family: 'DM Sans', label: 'DM Sans Bold', weight: 800, fallback: 'sans-serif' },
  { family: 'PT Serif', label: 'PT Serif', fallback: 'serif' },
  { family: 'PT Serif', label: 'PT Serif Bold', weight: 700, fallback: 'serif' },
  { family: 'PT Serif', label: 'PT Serif Italic', style: 'italic', fallback: 'serif' },
  { family: 'PT Serif', label: 'PT Serif Bold Italic', weight: 700, style: 'italic', fallback: 'serif' },
  { family: 'Xanh Mono', label: 'Xanh Mono', fallback: 'monospace' },
  { family: 'Xanh Mono', label: 'Xanh Mono Italic', style: 'italic', fallback: 'monospace' },
  { family: 'Sixtyfour', label: 'Sixtyfour', fallback: 'monospace' },
  { family: 'Doto', label: 'Doto', weight: 700, fallback: 'monospace' },
  { family: 'Stick No Bills', label: 'Stick No Bills', weight: 600, fallback: 'sans-serif' },
  { family: 'Alien Block', label: 'Alien Block', fallback: 'sans-serif' },
  { family: 'Astloch', label: 'Astloch', fallback: 'cursive' },
  { family: 'Astloch', label: 'Astloch Bold', weight: 700, fallback: 'cursive' },
  { family: 'UnifrakturMaguntia', label: 'Unifraktur Maguntia', fallback: 'cursive' },
  { family: 'Rye', label: 'Rye', fallback: 'serif' },
  { family: 'Estonia', label: 'Estonia', fallback: 'cursive' },
  { family: 'Miss Fajardose', label: 'Miss Fajardose', fallback: 'cursive' },
];

const pick = (i) => FONTS[i] ?? FONTS[0];
/** CSS font-family value for a FONTS index. */
export const fontCss = (i) => { const f = pick(i); return `"${f.family}", ${f.fallback}`; };
export const fontWeight = (i) => pick(i).weight ?? 400;
export const fontStyle = (i) => pick(i).style ?? 'normal';
/** Canvas `ctx.font` string. */
export const canvasFont = (i, px) => { const f = pick(i); return `${f.style ?? 'normal'} ${f.weight ?? 400} ${px}px "${f.family}", ${f.fallback}`; };

/** Make sure every font is ready before any canvas text is drawn or replayed. */
export function loadFonts() {
  if (!document.fonts?.load) return Promise.resolve();
  return Promise.all(FONTS.map((f, i) => document.fonts.load(canvasFont(i, 48)).catch(() => null)));
}
