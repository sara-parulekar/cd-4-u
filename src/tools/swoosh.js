// SWOOSH — the tapered Y2K ribbon from early-2000s CD booklets.
// Width swells in the middle and tapers to points at both ends; fast strokes get longer,
// thinner tails. Fill: solid, gradient along its length, or chrome. Optional outline and
// a second thinner "double" ribbon alongside.
// Op: { t: 'sw', w, c, c2, f: 'solid'|'grad'|'chrome', o: outline 0/1, d: double 0/1, s, p }
import { mix } from './util.js';
import { strokeTool, points, resample } from './stroke.js';

function ribbon(pts, maxW, expo, shift = 0) {
  const N = pts.length;
  const left = [], right = [];
  for (let i = 0; i < N; i++) {
    const a = pts[Math.max(0, i - 2)], b = pts[Math.min(N - 1, i + 2)];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    const t = N === 1 ? 0.5 : i / (N - 1);
    const half = (maxW / 2) * Math.pow(Math.sin(Math.PI * t), expo);
    const cx = pts[i].x + nx * shift, cy = pts[i].y + ny * shift;
    left.push([cx + nx * half, cy + ny * half]);
    right.push([cx - nx * half, cy - ny * half]);
  }
  return left.concat(right.reverse());
}

function trace(ctx, poly) {
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function fillStyle(ctx, op, pts) {
  if (op.f === 'grad') {
    const a = pts[0], b = pts[pts.length - 1];
    const g = ctx.createLinearGradient(a.x, a.y, b.x + 0.01, b.y);
    g.addColorStop(0, op.c);
    g.addColorStop(1, op.c2 ?? op.c);
    return g;
  }
  if (op.f === 'chrome') {
    const ys = pts.map((p) => p.y);
    const y0 = Math.min(...ys) - op.w, y1 = Math.max(...ys) + op.w;
    const g = ctx.createLinearGradient(0, y0, 0, y1 + 0.01);
    g.addColorStop(0, mix('#ffffff', op.c, 0.1));
    g.addColorStop(0.42, mix('#aeb5bd', op.c, 0.3));
    g.addColorStop(0.5, mix('#30353c', op.c, 0.2));
    g.addColorStop(0.58, mix('#eef1f4', op.c, 0.1));
    g.addColorStop(1, mix('#7d858e', op.c, 0.3));
    return g;
  }
  return op.c;
}

function geometry(op) {
  const raw = points(op);
  const pts = resample(raw, 3);
  const avgV = raw.reduce((a, p) => a + p.v, 0) / Math.max(1, raw.length);
  const expo = 0.45 + Math.min(avgV, 10) * 0.07; // fast → thinner, longer tails
  return { pts, expo };
}

const ribbonsOf = (op, pts, expo, k = 1) => {
  const list = [ribbon(pts, op.w * k, expo)];
  if (op.d) list.push(ribbon(pts, op.w * 0.32 * k, expo * 1.2, op.w * 0.72));
  return list;
};

function render(ctx, op, surface) {
  const { pts, expo } = geometry(op);
  if (pts.length < 3) return;
  ctx.save();
  ctx.lineJoin = 'round';
  // with real materials, chrome is a flat tinted mirror here; the 3D lighting shades it
  const fill = op.f === 'chrome' && surface?.layer && ctx === surface.ctx ? mix('#e9edf1', op.c, 0.25) : fillStyle(ctx, op, pts);
  const ribbons = ribbonsOf(op, pts, expo);
  for (const poly of ribbons) {
    trace(ctx, poly);
    ctx.fillStyle = fill;
    ctx.fill();
    if (op.o) {
      ctx.strokeStyle = op.c2 ?? '#111214';
      ctx.lineWidth = Math.max(1.5, op.w * 0.05);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Material: a chrome swoosh is a rounded bead of metal (nested ribbons = a dome profile). */
function material(layer, op) {
  if (op.f !== 'chrome') return false;
  const { pts, expo } = geometry(op);
  if (pts.length < 3) return true;
  const { mctx } = layer;
  mctx.save();
  const N = 28;
  for (let k = 0; k <= N; k++) {
    const wf = 1 - (k / N) * 0.94;
    const hgt = Math.round(Math.sqrt(1 - wf * wf) * 210);
    mctx.fillStyle = `rgb(${hgt},22,255)`;
    for (const poly of ribbonsOf(op, pts, expo, wf)) { trace(mctx, poly); mctx.fill(); }
  }
  if (op.o) { // the outline is ink, not metal
    mctx.strokeStyle = 'rgb(0,217,0)';
    mctx.lineWidth = Math.max(1.5, op.w * 0.05);
    for (const poly of ribbonsOf(op, pts, expo)) { trace(mctx, poly); mctx.stroke(); }
  }
  mctx.restore();
  return true;
}

const tool = strokeTool({
  make: (o) => ({ t: 'sw', w: o.size, c: o.color, c2: o.color2, f: o.swooshFill, o: o.swooshOutline ? 1 : 0, d: o.swooshDouble ? 1 : 0 }),
  render,
});

export const swoosh = { ...tool, material };
