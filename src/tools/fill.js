// FILL — covers the whole surface with a flat colour, chrome, grain, holographic foil or a pattern.
//
// Op: { t: 'fill', k: kind, c: colour, c2: second colour, pt: pattern id, sc: scale, s: seed }
// Everything random comes from the seed, so the friend's browser draws the same grain.
import { mulberry32 } from '../lib/random.js';
import { newSeed, mix } from './util.js';
import { paintMaterial, PAPER, CHROME_FLAT } from '../surfaces/materialMap.js';

export const FILL_KINDS = [
  { id: 'color', label: 'Color' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'grain', label: 'Grain' },
  { id: 'holo', label: 'Holo' },
  { id: 'pattern', label: 'Pattern' },
];
export const PATTERNS = [
  { id: 'stripes', label: 'Stripes' },
  { id: 'check', label: 'Check' },
  { id: 'dots', label: 'Dots' },
  { id: 'grid', label: 'Grid' },
  { id: 'stars', label: 'Stars' },
];

export function replay(ctx, op, surface) {
  const W = surface?.w ?? ctx.canvas.width, H = surface?.h ?? ctx.canvas.height;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  // on a surface with real materials, chrome is just a tinted mirror: the 3D lighting does the rest
  if (op.k === 'chrome' && surface?.layer && ctx === surface.ctx) chromeAlbedo(ctx, op, W, H);
  else ({ color, chrome, grain, holo, pattern })[op.k]?.(ctx, op, W, H);
  ctx.restore();
}

function chromeAlbedo(ctx, op, W, H) {
  ctx.fillStyle = mix('#eef1f4', op.c, 0.3);
  ctx.fillRect(0, 0, W, H);
}

/** Material: chrome = a mirror sheet with soft seeded liquid ripples; everything else = paper. */
export function material(layer, op) {
  if (op.k === 'holo') { paintMaterial(layer, [0, 60, 200]); return true; } // glossy foil sheet
  if (op.k !== 'chrome') { paintMaterial(layer, PAPER); return true; }
  paintMaterial(layer, CHROME_FLAT);
  const { mctx } = layer;
  const W = layer.mw * 2, H = layer.mh * 2;
  const r = mulberry32(op.s);
  mctx.save();
  mctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const y = r() * H, amp = (0.04 + r() * 0.14) * H, lw = (0.02 + r() * 0.06) * Math.min(W, H) + 4;
    const hgt = Math.round(50 + r() * 120);
    mctx.strokeStyle = `rgb(${hgt},20,255)`;
    mctx.shadowColor = mctx.strokeStyle;
    mctx.shadowBlur = lw * 0.6;
    mctx.lineWidth = lw;
    mctx.beginPath();
    mctx.moveTo(-W * 0.1, y);
    mctx.bezierCurveTo(W * 0.3, y - amp, W * 0.6, y + amp, W * 1.1, y - amp * 0.4);
    mctx.stroke();
  }
  mctx.restore();
  return true;
}

function color(ctx, op, W, H) {
  ctx.fillStyle = op.c;
  ctx.fillRect(0, 0, W, H);
}

/** Liquid chrome: a tinted horizon gradient plus a few soft seeded highlight ribbons. */
function chrome(ctx, op, W, H) {
  const t = op.c;
  const g = ctx.createLinearGradient(0, 0, W * 0.25, H);
  g.addColorStop(0, mix('#ffffff', t, 0.08));
  g.addColorStop(0.3, mix('#c9ced5', t, 0.3));
  g.addColorStop(0.47, mix('#3f454d', t, 0.25));
  g.addColorStop(0.53, mix('#eef1f4', t, 0.12));
  g.addColorStop(0.78, mix('#8a929b', t, 0.3));
  g.addColorStop(1, mix('#ffffff', t, 0.1));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const r = mulberry32(op.s);
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const y = r() * H, amp = (0.04 + r() * 0.12) * H, lw = (0.01 + r() * 0.04) * Math.min(W, H) + 2;
    ctx.strokeStyle = r() < 0.6 ? 'rgba(255,255,255,0.55)' : 'rgba(30,34,40,0.35)';
    ctx.lineWidth = lw;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = lw * 1.5;
    ctx.beginPath();
    ctx.moveTo(-W * 0.1, y);
    ctx.bezierCurveTo(W * 0.3, y - amp, W * 0.6, y + amp, W * 1.1, y - amp * 0.4);
    ctx.stroke();
  }
}

/** Film grain over a base colour. sc = amount 1–100. */
function grain(ctx, op, W, H) {
  // (made on its own canvas, then drawn in: works on a bigger, scaled copy too, e.g. the art download)
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  color(g, op, W, H);
  const img = g.getImageData(0, 0, W, H);
  const d = img.data;
  const r = mulberry32(op.s);
  const amt = (op.sc ?? 40) * 1.6;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() + r() - 1) * amt; // triangular noise looks more like film
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  ctx.drawImage(c, 0, 0, W, H);
}

/** Holographic foil: pastel rainbow sweeps + a sheen band + seeded glitter. */
function holo(ctx, op, W, H) {
  const hues = ['#ffd3f1', '#d3e4ff', '#d3fff1', '#fff6c9', '#ecd3ff', '#cff9ff', '#ffd3f1'];
  const g = ctx.createLinearGradient(0, 0, W, H);
  hues.concat(hues).forEach((c, i, a) => g.addColorStop(i / (a.length - 1), mix(c, op.c, 0.15)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'overlay';
  const g2 = ctx.createLinearGradient(W, 0, 0, H * 0.7);
  for (let i = 0; i <= 8; i++) g2.addColorStop(i / 8, i % 2 ? 'rgba(255,255,255,0.9)' : 'rgba(120,130,160,0.6)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  const r = mulberry32(op.s);
  const count = Math.round((W * H) / 900);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`;
    const s = 0.6 + r() * 1.6;
    ctx.fillRect(r() * W, r() * H, s, s);
  }
}

/** Repeating patterns in two colours. sc = cell size in px. */
function pattern(ctx, op, W, H) {
  const fg = op.c, bg = op.c2 ?? '#f3f1ea', s = Math.max(4, op.sc ?? 48);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = fg;
  ctx.strokeStyle = fg;
  switch (op.pt) {
    case 'stripes':
      ctx.lineWidth = s / 2;
      for (let x = -H; x < W + H; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke(); }
      break;
    case 'check':
      for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) if (((x / s) + (y / s)) % 2 === 0) ctx.fillRect(x, y, s, s);
      break;
    case 'dots':
      for (let y = s / 2, row = 0; y < H + s; y += s * 0.87, row++)
        for (let x = (row % 2) * s / 2; x < W + s; x += s) { ctx.beginPath(); ctx.arc(x, y, s * 0.22, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'grid':
      ctx.lineWidth = Math.max(1, s / 16);
      for (let x = 0; x <= W; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y <= H; y += s) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      break;
    case 'stars': {
      const r = mulberry32(op.s);
      for (let y = 0; y < H + s; y += s) for (let x = 0; x < W + s; x += s) {
        const cx = x + (r() - 0.5) * s * 0.6, cy = y + (r() - 0.5) * s * 0.6, R = s * (0.12 + r() * 0.16);
        star(ctx, cx, cy, R);
      }
      break;
    }
  }
}

function star(ctx, x, y, R) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? R * 0.28 : R;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

// ---------- interactive session: one click fills ----------
export function begin(surface, pt, opts) {
  const op = { t: 'fill', k: opts.fillKind, c: opts.color, c2: opts.color2, s: newSeed() };
  if (opts.fillKind === 'pattern') { op.pt = opts.pattern; op.sc = opts.patternScale; }
  if (opts.fillKind === 'grain') op.sc = opts.grainAmount;
  replay(surface.ctx, op, surface);
  surface.touch();
  return { op };
}
export const end = (session) => session.op;

