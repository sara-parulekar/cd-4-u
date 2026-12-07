// GEL PEN — opaque, slightly raised ink that sits on top of dark paper.
// Modes: 'milky' (pastel, chalky), 'metal' (sheen line along one edge), 'glit' (glitter flecks).
// Op: { t: 'gel', m, c: ink, g: glitter colour, w, s, p }
import { mulberry32 } from '../lib/random.js';
import { mix, rgba } from './util.js';
import { strokeTool, points, smoothPath } from './stroke.js';

function draw(ctx, op, from) {
  const { p, w, m } = op;
  const n = p.length / 3;
  const ink = m === 'metal' ? mix(op.c, '#000000', 0.22) : op.c;
  const hi = m === 'metal' ? mix(op.c, '#ffffff', 0.78) : mix(op.c, '#ffffff', 0.45);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const dab = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  if (from === 0) { ctx.fillStyle = ink; dab(p[0], p[1], w * 0.55); }
  for (let i = Math.max(1, from); i < n; i++) {
    const r = mulberry32((op.s + Math.imul(i, 2654435761)) >>> 0);
    const ax = p[(i - 1) * 3], ay = p[(i - 1) * 3 + 1], bx = p[i * 3], by = p[i * 3 + 1], v = p[i * 3 + 2];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len, ny = (bx - ax) / len; // normal
    const lw = w * (0.95 + r() * 0.1);
    // body: opaque gel
    ctx.globalAlpha = m === 'milky' ? 0.94 : 1;
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    // raised highlight: a thin lighter line riding one edge of the bead
    const off = m === 'metal' ? -0.24 : -0.18;
    const sx = nx * lw * off - lw * 0.05, sy = ny * lw * off - lw * 0.08;
    ctx.globalAlpha = m === 'metal' ? 0.9 : 0.4;
    ctx.strokeStyle = hi;
    ctx.lineWidth = Math.max(0.8, lw * (m === 'metal' ? 0.22 : 0.3));
    ctx.beginPath(); ctx.moveTo(ax + sx, ay + sy); ctx.lineTo(bx + sx, by + sy); ctx.stroke();
    // pausing leaves a little ink blob
    if (v < 1) { ctx.globalAlpha = 1; ctx.fillStyle = ink; dab(bx, by, w * 0.62); }
    // glitter: seeded flecks scattered over the bead
    if (m === 'glit') {
      const count = Math.round(len * 0.6 * (w / 8));
      for (let k = 0; k < count; k++) {
        const t = r(), spread = (r() - 0.5) * lw * 0.9;
        const gx = ax + (bx - ax) * t + nx * spread, gy = ay + (by - ay) * t + ny * spread;
        const s = 0.6 + r() * 1.6;
        ctx.globalAlpha = 0.55 + r() * 0.45;
        ctx.fillStyle = r() < 0.3 ? '#ffffff' : mix(op.g ?? '#ffffff', '#ffffff', r() * 0.5);
        ctx.fillRect(gx - s / 2, gy - s / 2, s, s);
      }
    }
  }
  ctx.restore();
}

function finish(ctx, op) {
  // the nib lifting leaves a rounder bead with a tiny highlight
  const n = op.p.length / 3;
  if (n < 2) return;
  const x = op.p[(n - 1) * 3], y = op.p[(n - 1) * 3 + 1];
  ctx.save();
  ctx.fillStyle = op.m === 'metal' ? mix(op.c, '#000000', 0.22) : op.c;
  ctx.beginPath(); ctx.arc(x, y, op.w * 0.58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgba(mix(op.c, '#ffffff', 0.8), 0.7);
  ctx.beginPath(); ctx.arc(x - op.w * 0.18, y - op.w * 0.2, op.w * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Material: metallic gel is a raised, part-metal bead; milky and glitter gel are ink. */
function material(layer, op) {
  if (op.m !== 'metal') return false;
  const pts = points(op);
  const { mctx } = layer;
  mctx.save();
  mctx.lineCap = 'round';
  mctx.lineJoin = 'round';
  const N = 8;
  for (let k = 0; k <= N; k++) {
    const wf = 1 - (k / N) * 0.85;
    mctx.strokeStyle = `rgb(${Math.round(Math.sqrt(1 - wf * wf) * 150)},80,170)`;
    mctx.lineWidth = op.w * wf;
    smoothPath(mctx, pts);
    mctx.stroke();
  }
  mctx.restore();
  return true;
}

const tool = strokeTool({
  make: (o) => ({ t: 'gel', m: o.gelMode, c: o.color, ...(o.gelMode === 'glit' ? { g: o.color2 } : {}), w: o.size }),
  draw,
  finish,
});

export const gel = { ...tool, material };
