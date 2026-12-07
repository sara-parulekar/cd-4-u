// World backgrounds. Every kind is generated from a few numbers (colours, tile size, seed),
// except an uploaded image, which is stored as the same small op the Photo tool makes
// (any look: photocopy, clean photo, threshold, trace, ASCII, halftone).
//   solid · pattern (tiled) · chrome · grain · blur (blurry monochrome "photo") · image
import { mulberry32, hashString } from '../lib/random.js';
import { mix } from '../tools/util.js';
import { preloadPhotos } from '../tools/scan.js';
import { opCanvas } from '../editor/scanLooks.js';

export const BG_KINDS = [
  { id: 'solid', label: 'Solid' },
  { id: 'pattern', label: 'Pattern' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'grain', label: 'Grain' },
  { id: 'blur', label: 'Blur photo' },
  { id: 'image', label: 'Upload' },
];
export const BG_PATTERNS = [
  { id: 'check', label: 'Check' }, { id: 'stripes', label: 'Stripes' }, { id: 'dots', label: 'Dots' },
  { id: 'grid', label: 'Grid' }, { id: 'stars', label: 'Stars' },
];

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')];
}

/** One seamless tile of a pattern, s px per cell. */
function patternTile(pt, fg, bg, s, seed) {
  const T = s * 2;
  const [c, ctx] = canvas(T, T);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, T, T);
  ctx.fillStyle = fg; ctx.strokeStyle = fg;
  if (pt === 'check') { ctx.fillRect(0, 0, s, s); ctx.fillRect(s, s, s, s); }
  if (pt === 'stripes') {
    ctx.lineWidth = s / 2;
    for (let k = -2; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(k * s, 0); ctx.lineTo(k * s + T, T); ctx.stroke(); }
  }
  if (pt === 'dots') for (const [x, y] of [[s / 2, s / 2], [s * 1.5, s * 1.5]]) { ctx.beginPath(); ctx.arc(x, y, s * 0.22, 0, Math.PI * 2); ctx.fill(); }
  if (pt === 'grid') { ctx.lineWidth = Math.max(1, s / 16); for (const p of [0, s]) { ctx.strokeRect(p + 0.5, -1, 0, T + 2); ctx.beginPath(); ctx.moveTo(0, p + 0.5); ctx.lineTo(T, p + 0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(p + 0.5, 0); ctx.lineTo(p + 0.5, T); ctx.stroke(); } }
  if (pt === 'stars') {
    const r = mulberry32(seed);
    for (let i = 0; i < 3; i++) {
      const x = r() * T, y = r() * T, R = s * (0.12 + r() * 0.18);
      for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) star(ctx, x + dx, y + dy, R); // wrap so it tiles
    }
  }
  return c;
}

function star(ctx, x, y, R) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? R * 0.28 : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}

function grainTile(seed, amount = 34) {
  const [c, ctx] = canvas(160, 160);
  const img = ctx.createImageData(160, 160);
  const r = mulberry32(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() + r() - 1) * amount * 2;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 70;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const decoded = new Set();

const urls = new Map();
function dataUrl(key, make) {
  if (!urls.has(key)) { if (urls.size > 40) urls.clear(); urls.set(key, make().toDataURL('image/png')); }
  return urls.get(key);
}

/** Paint the background into layer (a full-size div behind everything). */
export function renderBackground(layer, bg) {
  layer.replaceChildren();
  layer.removeAttribute('style');
  const s = layer.style;
  s.backgroundColor = bg.c;
  s.imageRendering = '';
  const tile = Math.max(8, bg.tile ?? 48);
  switch (bg.kind) {
    case 'pattern': {
      const url = dataUrl(`p|${bg.pattern}|${bg.c}|${bg.c2}|${tile}|${bg.seed}`, () => patternTile(bg.pattern, bg.c2, bg.c, tile, bg.seed));
      s.backgroundImage = `url(${url})`;
      s.backgroundSize = `${tile * 2}px ${tile * 2}px`;
      break;
    }
    case 'chrome':
      s.backgroundImage = `linear-gradient(170deg, ${mix('#ffffff', bg.c, 0.15)} 0%, ${mix('#c9ced5', bg.c, 0.35)} 28%, ${mix('#3f454d', bg.c2, 0.3)} 47%, ${mix('#eef1f4', bg.c, 0.15)} 53%, ${mix('#8a929b', bg.c, 0.35)} 80%, ${mix('#ffffff', bg.c, 0.15)} 100%)`;
      break;
    case 'grain': {
      const url = dataUrl(`g|${bg.seed}`, () => grainTile(bg.seed));
      s.backgroundImage = `url(${url})`;
      s.backgroundSize = '160px 160px';
      break;
    }
    case 'blur': {
      // seeded soft blobs in two tones, blurred and greyed: like a blurry monochrome photo
      const r = mulberry32(bg.seed);
      const blobs = Array.from({ length: 6 }, (_, i) => {
        const col = i % 2 ? mix(bg.c, '#ffffff', 0.55) : bg.c2;
        return `radial-gradient(${20 + r() * 25}% ${25 + r() * 25}% at ${r() * 100}% ${r() * 100}%, ${col} 0%, transparent 70%)`;
      });
      const inner = document.createElement('div');
      inner.className = 'world-bg__blur';
      inner.style.background = `${blobs.join(',')}, linear-gradient(160deg, ${mix(bg.c, '#ffffff', 0.3)}, ${mix(bg.c, '#000000', 0.25)})`;
      const grain = document.createElement('div');
      grain.className = 'world-bg__grain';
      grain.style.backgroundImage = `url(${dataUrl(`g|${bg.seed}`, () => grainTile(bg.seed))})`;
      layer.append(inner, grain);
      break;
    }
    case 'image': {
      const op = bg.img;
      if (!op?.t) break;
      // a clean photo has to be decoded before it can be drawn
      if (op.t === 'ph' && !decoded.has(op.j)) {
        preloadPhotos([op]).then(() => { decoded.add(op.j); renderBackground(layer, bg); });
        break;
      }
      const url = dataUrl(`i|${hashString(JSON.stringify(op))}`, () => opCanvas(op));
      s.backgroundImage = `url(${url})`;
      const across = Math.max(1, Math.min(12, bg.across ?? 1));
      if (across === 1) { // one image, the whole page
        s.backgroundRepeat = 'no-repeat';
        s.backgroundSize = bg.fit === 'fit' ? 'contain' : 'cover';
      } else {
        s.backgroundSize = `${100 / across}% auto`;
      }
      s.backgroundPosition = 'center';
      if (op.t === 'im') s.imageRendering = 'pixelated';
      break;
    }
    default: break; // solid
  }
}
