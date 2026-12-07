// The sticker library: original shapes drawn from SVG path data on a 100×100 box.
// Stored in tapes by id only. Only ever append (or keep ids stable).
//   fill: drawn as a solid shape   ·   line: drawn as line-art (like flat screen-print figures)

export const STICKERS = [
  { id: 'star', label: 'Star', fill: 'M50 6l12 30l32 2l-25 20l9 32l-28-18l-28 18l9-32l-25-20l32-2z' },
  { id: 'heart', label: 'Heart', fill: 'M50 88C22 68 8 54 8 36C8 22 19 12 32 12c8 0 14 4 18 11c4-7 10-11 18-11c13 0 24 10 24 24c0 18-14 32-42 52z' },
  { id: 'sparkle', label: 'Sparkle', fill: 'M50 4c4 26 12 38 46 46c-34 8-42 20-46 46c-4-26-12-38-46-46c34-8 42-20 46-46z' },
  { id: 'twinkle', label: 'Twinkles', fill: 'M34 10c3 18 8 25 30 30c-22 5-27 12-30 30c-3-18-8-25-30-30c22-5 27-12 30-30zM76 52c2 11 5 15 18 18c-13 3-16 7-18 18c-2-11-5-15-18-18c13-3 16-7 18-18z' },
  { id: 'daisy', label: 'Daisy', fill: 'M50 8a14 14 0 0 1 13 19a14 14 0 0 1 19 13a14 14 0 0 1-6 22a14 14 0 0 1-9 23a14 14 0 0 1-22 4a14 14 0 0 1-22-4a14 14 0 0 1-9-23a14 14 0 0 1-6-22a14 14 0 0 1 19-13a14 14 0 0 1 13-19zM50 38a12 12 0 1 0 .1 0z' },
  { id: 'butterfly', label: 'Butterfly', fill: 'M48 30C38 10 10 6 8 24c-2 14 12 22 26 24c-16 4-26 14-20 26c6 10 22 6 34-12zM52 30C62 10 90 6 92 24c2 14-12 22-26 24c16 4 26 14 20 26c-6 10-22 6-34-12zM47 28h6v46h-6z' },
  { id: 'bolt', label: 'Bolt', fill: 'M58 4L18 56h26L36 96l46-56H54z' },
  { id: 'moon', label: 'Moon', fill: 'M62 8A44 44 0 1 0 92 70A36 36 0 1 1 62 8z' },
  { id: 'smile', label: 'Smiley', fill: 'M50 6a44 44 0 1 1-.1 0zM36 32a6 8 0 1 0 .1 0zM64 32a6 8 0 1 0 .1 0zM26 56c6 16 18 22 24 22s18-6 24-22c-8 6-16 8-24 8s-16-2-24-8z' },
  { id: 'flame', label: 'Flame', fill: 'M50 4c6 18 30 30 30 58a30 30 0 0 1-60 0c0-14 8-22 14-30c0 10 4 16 10 18c-6-16 0-32 6-46z' },
  { id: 'disc', label: 'Mini CD', fill: 'M50 6a44 44 0 1 1-.1 0zM50 40a10 10 0 1 0 .1 0z' },
  { id: 'tape', label: 'Cassette', fill: 'M8 22h84a6 6 0 0 1 6 6v46a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6zM16 32v20h68V32zM32 42a6 6 0 1 0 .1 0zM68 42a6 6 0 1 0 .1 0zM26 80l6-12h36l6 12z' },
  { id: 'bubble', label: 'Speech', fill: 'M14 12h72a10 10 0 0 1 10 10v40a10 10 0 0 1-10 10H46L24 90l4-18H14A10 10 0 0 1 4 62V22a10 10 0 0 1 10-10z', text: 'hi!' },
  { id: 'burst', label: 'New!', fill: 'M50 2l9 15l17-6l-1 18l17 5l-10 15l10 15l-17 5l1 18l-17-6l-9 15l-9-15l-17 6l1-18l-17-5l10-15l-10-15l17-5l-1-18l17 6z', text: 'NEW' },
  // line-art figures (flat one-colour, like screen-printed spot illustrations)
  { id: 'planet', label: 'Planet', line: 'M50 26a24 24 0 1 1-.1 0zM8 60c10 10 60-2 84-30c4-6-6-8-18-4M26 62c-12 6-18 10-18 14c0 6 30 2 62-18M38 40a4 4 0 1 0 .1 0M58 54a3 3 0 1 0 .1 0' },
  { id: 'satellite', label: 'Satellite', line: 'M40 40l20 20M34 46l14-14l20 20l-14 14zM8 30l18-18l14 14l-18 18zM60 74l18-18l14 14l-18 18zM14 24l12 12M20 18l12 12M66 68l12 12M72 62l12 12M54 64l-8 18M44 82a6 6 0 1 0 .1 0' },
  { id: 'astronaut', label: 'Astronaut', line: 'M50 8a18 18 0 1 1-.1 0zM40 22c2-6 18-6 20 0c2 6-2 10-10 10s-12-4-10-10zM34 44h32l4 30H30zM34 50l-14 12l6 8M66 50l14-10l4-10M38 74l-4 18h12l2-18M58 74l4 18h-12M42 56h16v8H42z' },
  { id: 'comet', label: 'Comet', line: 'M78 22a10 10 0 1 1-.1 0zM70 36L18 88M74 42L30 92M64 30L10 80M84 20l6-6M86 30l8-2' },
  { id: 'eye', label: 'Eye', line: 'M6 50c12-20 28-30 44-30s32 10 44 30c-12 20-28 30-44 30S18 70 6 50zM50 36a14 14 0 1 0 .1 0zM50 46a4 4 0 1 0 .1 0M50 8v8M24 14l5 7M76 14l-5 7' },
  // washi tape strip: a translucent band with torn ends (drawn specially)
  { id: 'washi', label: 'Tape strip', tape: true },
];

export const stickerById = (id) => STICKERS.find((s) => s.id === id) ?? STICKERS[0];

const cache = new Map();
export function pathOf(def) {
  const key = def.id;
  if (!cache.has(key)) {
    cache.set(key, {
      fill: def.fill ? new Path2D(def.fill) : null,
      line: def.line ? new Path2D(def.line) : null,
    });
  }
  return cache.get(key);
}
