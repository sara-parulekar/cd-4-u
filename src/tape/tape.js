// A mixtape = one link. Everything (case marks, tray, world page) is packed as compact JSON,
// compressed with lz-string and put after the # (never sent to the web server):
//
//   …/#v1~night-bus-mix~N4Igzg…
//      │   │             └ compressed data
//      │   └ name (only for humans; ignored when loading)
//      └ format version: bump it when the data changes shape, and keep older readers working
//
// Case marks are stored as the ops that drew them (points, sizes, seeds), never as pictures,
// and replayed when the link opens. Stroke points are delta-encoded: much smaller once compressed.
import LZ from 'lz-string';

export const VERSION = 1;
export const COMFORT_BYTES = 8 * 1024; // the link stays easy to paste / share below this
export const HARD_BYTES = 30 * 1024; // never make a link longer than this

// ---------- ops ↔ compact ----------
const isIntTriples = (p) => Array.isArray(p) && p.length % 3 === 0 && p.length > 0 && p.every(Number.isInteger);

function packOp(op) {
  if (!isIntTriples(op.p)) return op;
  // x,y as differences from the previous point; the speed value stays as is
  const p = op.p;
  const d = new Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    d[i] = i ? p[i] - p[i - 3] : p[i];
    d[i + 1] = i ? p[i + 1] - p[i - 2] : p[i + 1];
    d[i + 2] = p[i + 2];
  }
  const { p: _, ...rest } = op;
  return { ...rest, pd: d };
}
function unpackOp(op) {
  if (!Array.isArray(op?.pd)) return op;
  const d = op.pd;
  const p = new Array(d.length);
  for (let i = 0; i < d.length; i += 3) {
    p[i] = i ? p[i - 3] + d[i] : d[i];
    p[i + 1] = i ? p[i - 2] + d[i + 1] : d[i + 1];
    p[i + 2] = d[i + 2];
  }
  const { pd: _, ...rest } = op;
  return { ...rest, p };
}

/** Everything that makes the mixtape, as plain data. */
export function serialize({ surfaces, tray, world }) {
  const s = {};
  for (const [id, surf] of surfaces) if (surf.ops.length) s[id] = surf.ops.map(packOp);
  return { v: VERSION, c: { s, t: tray }, w: world };
}

/** Back to ops/world (the inverse of serialize). */
export function deserialize(data) {
  const s = {};
  for (const [id, ops] of Object.entries(data?.c?.s ?? {})) s[id] = ops.map(unpackOp);
  return { surfaces: s, tray: data?.c?.t ?? 'black', world: data?.w ?? null };
}

// ---------- compress / link ----------
export const compress = (obj) => LZ.compressToEncodedURIComponent(JSON.stringify(obj));
export function decompress(str) {
  try {
    const json = LZ.decompressFromEncodedURIComponent(str);
    return json ? JSON.parse(json) : null;
  } catch { return null; }
}

export const slugify = (t) => String(t ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'mixtape';

/** The part after # for a packed mixtape. */
export const makeHash = (packed, name) => `v${VERSION}~${slugify(name)}~${packed}`;
export const makeLink = (packed, name) => `${location.origin}${location.pathname}#${makeHash(packed, name)}`;

/**
 * Read a link's hash. Returns null if it isn't a mixtape link at all,
 * { error } if it is one but can't be read, else { version, name, data }.
 */
export function parseHash(hash) {
  const m = /^#?v(\d+)~([^~]*)~(.+)$/.exec(hash ?? '');
  if (!m) return null;
  const version = Number(m[1]);
  if (version > VERSION) return { error: 'newer' };
  const data = decompress(m[3]);
  if (!data || typeof data !== 'object' || !data.w) return { error: 'broken' };
  return { version, name: m[2], data };
}

// ---------- size report: total + what's heaviest + how to lighten it ----------
const kb = (b) => `${(b / 1024).toFixed(1)} KB`;
const LOOK_NAMES = { ph: 'a Clean photo', im: 'a Photocopy / Threshold / Trace', ht: 'a Halftone', as: 'an ASCII picture' };
const SURFACE_NAMES = { front: 'case front', inside: 'inside cover', back: 'back insert', spineL: 'left spine', spineR: 'right spine', disc: 'disc', under: 'disc underside' };

// Sizing has to be cheap: it runs after every change. Compressing a whole mix with photos in it
// takes seconds, so photos (their JPEG text, 'j') are sized once each and remembered, and only the
// rest (strokes, text, settings: small) is compressed each time. Each photo is counted once, however
// many copies are stamped (the real compression stores repeats almost for free too).
const PHOTO_SIZES = new Map(); // jpeg text → compressed length
const photoSize = (j) => {
  let n = PHOTO_SIZES.get(j);
  if (n == null) {
    n = LZ.compressToEncodedURIComponent(JSON.stringify(j)).length;
    if (PHOTO_SIZES.size > 80) PHOTO_SIZES.delete(PHOTO_SIZES.keys().next().value);
    PHOTO_SIZES.set(j, n);
  }
  return n;
};
/** About the compressed length of obj (what compress(obj).length would be), quickly. */
export function packedSize(obj) {
  const photos = new Set();
  const json = JSON.stringify(obj, (k, v) => (k === 'j' && typeof v === 'string' && v.length > 2000 ? (photos.add(v), '') : v));
  let n = LZ.compressToEncodedURIComponent(json ?? '').length;
  for (const j of photos) n += photoSize(j);
  return n;
}

export function sizeReport(data) {
  const total = packedSize(data);
  const parts = [];
  const add = (label, obj, tip) => parts.push({ label, raw: packedSize(obj), tip });
  for (const [id, ops] of Object.entries(data.c.s)) {
    const photos = ops.filter((o) => o.t === 'ph').length;
    add(`The ${SURFACE_NAMES[id] ?? id} (${ops.length} mark${ops.length === 1 ? '' : 's'})`, ops,
      photos ? `It has ${photos} Clean photo${photos > 1 ? 's' : ''}: a Photocopy, Threshold or Halftone look is much smaller.`
        : 'Long, wiggly strokes and airbrush add up. Undo a few, or use Fill for big areas.');
  }
  const w = data.w;
  if (w.bg?.img?.t) add('The background image', w.bg.img, w.bg.img.t === 'ph' ? 'It’s a Clean photo: try Photocopy or Halftone.' : 'Try a lower resolution, or Halftone with fewer dots.');
  w.modules.forEach((m) => {
    if (m.type !== 'photos') return;
    (m.data.items ?? []).forEach((e, i) => {
      if (!e?.o) return;
      add(`Photo ${i + 1} in “${m.data.title || 'pics'}” (${LOOK_NAMES[e.o.t] ?? 'image'})`, e.o,
        e.o.t === 'ph' ? 'Select it and choose Photocopy, Threshold or Halftone, or lower its size.' : 'Lower its resolution, or use fewer dots / columns.');
    });
  });
  // the rest of the world (modules, text, style)
  const rest = { ...w, bg: { ...w.bg, img: undefined }, modules: w.modules.map((m) => (m.type === 'photos' ? { ...m, data: { ...m.data, items: [] } } : m)) };
  parts.push({ label: 'The world page (modules, text, style)', raw: packedSize(rest), tip: '' });
  // separate compression costs a little extra each: scale so the parts add up to the total
  const sum = parts.reduce((a, p) => a + p.raw, 0) || 1;
  for (const p of parts) p.bytes = Math.round((p.raw / sum) * total);
  parts.sort((a, b) => b.bytes - a.bytes);
  const level = total > HARD_BYTES ? 'over' : total > COMFORT_BYTES ? 'warn' : 'ok';
  // suggestions: the heaviest parts that have a tip, enough to get back under the comfortable size
  const suggestions = [];
  if (level !== 'ok') {
    let need = total - COMFORT_BYTES;
    for (const p of parts) {
      if (!p.tip || p.bytes < 300) continue;
      suggestions.push({ label: p.label, bytes: p.bytes, text: `${p.label} uses ${kb(p.bytes)}. ${p.tip}` });
      need -= p.bytes * 0.6;
      if (need <= 0 || suggestions.length >= 3) break;
    }
  }
  return { total, level, parts, suggestions, kb };
}
