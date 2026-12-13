// "download ur mix": a folder (a .zip) with the burned cd (the .txt) and the cd's art as big PNGs, one per printed face.
// Each face is redrawn from its saved strokes at SCALE × its normal size, so it stays sharp
// (not a blown-up copy of the 1024 px texture). The disc faces come out round, with the hole cut out.
import { drawOp } from '../tools/index.js';

const SCALE = 3;
const FILES = [ // the same numbers as the preview page's 1–8 (6, the tray, is a material, not art)
  ['front', '1-front'],
  ['inside', '2-inside'],
  ['spineL', '3-spine-left'],
  ['disc', '4-disc'],
  ['spineR', '5-spine-right'],
  ['under', '7-disc-underside'],
  ['back', '8-back'],
];

/** Draw one surface again, bigger. */
export function renderFace(surface, scale = SCALE) {
  const { def, w, h } = surface;
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.scale(scale, scale);
  const base = () => { g.save(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = def.base; g.fillRect(0, 0, w, h); g.restore(); };
  base();
  surface.ops.forEach((op, i) => {
    if (op.t === 'clear') base();
    else drawOp(g, op, surface, i);
  });
  if (def.shape === 'ring') { // round, with the centre hole
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    const R = c.width / 2, r = R * def.inner;
    g.beginPath();
    g.arc(R, c.height / 2, R, 0, Math.PI * 2);
    g.arc(R, c.height / 2, r, 0, Math.PI * 2, true);
    g.fill('evenodd');
  }
  return c;
}

/** All the faces as PNG files: [{ name, blob }]. */
export async function faceFiles(surfaces) {
  const out = [];
  for (const [id, name] of FILES) {
    const s = surfaces.get(id);
    if (!s) continue;
    const blob = await new Promise((res) => renderFace(s).toBlob(res, 'image/png'));
    if (blob) out.push({ name: `${name}.png`, blob });
    await new Promise((res) => setTimeout(res, 0)); // let the page breathe between faces
  }
  return out;
}

/** Download the faces (+ any extra files, e.g. the burned cd's .txt) as one .zip that opens into a folder. */
export async function downloadArt(surfaces, folder, extra = []) {
  const files = [...extra, ...(await faceFiles(surfaces))];
  const zip = await makeZip(files.map((f) => ({ ...f, name: `${folder}/${f.name}` })));
  const url = URL.createObjectURL(zip);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${folder}.zip`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---------- a small .zip writer (stored, no compression: PNGs are compressed already) ----------
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export async function makeZip(files) {
  const enc = new TextEncoder();
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const data = new Uint8Array(await f.blob.arrayBuffer());
    const name = enc.encode(f.name);
    const crc = crc32(data);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true);
    head.setUint16(8, 0, true); head.setUint16(10, time, true); head.setUint16(12, date, true);
    head.setUint32(14, crc, true); head.setUint32(18, data.length, true); head.setUint32(22, data.length, true);
    head.setUint16(26, name.length, true); head.setUint16(28, 0, true);
    parts.push(head, name, data);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true); cd.setUint16(12, time, true); cd.setUint16(14, date, true);
    cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true);
    cd.setUint16(28, name.length, true); cd.setUint32(42, offset, true);
    central.push(cd, name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((n, p) => n + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}
