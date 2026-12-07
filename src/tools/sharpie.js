// SHARPIE — a felt marker with slight bleed.
//
// Op: { t: 'sh', c: colour, w: width px, s: seed, p: [x, y, v, x, y, v, …] }
//   v = pointer speed bucket 0–15 (slow points bleed and pool more).
// Drawing is segment by segment with a seeded wobble, so drawing live and replaying
// the op produce exactly the same pixels.
import { mulberry32 } from '../lib/random.js';
import { newSeed, rgba } from './util.js';

const MIN_STEP = 1.5; // px between stored points

/** Draw segments [from … end]. from=0 also draws the starting dot. */
export function draw(ctx, op, from = 0) {
  const { p, c, w, s } = op;
  const n = p.length / 3;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = c;
  ctx.fillStyle = c;
  ctx.shadowColor = rgba(c, 0.42);
  if (from === 0 && n > 0) {
    // the nib touching down leaves a slightly fat, bled dot
    ctx.globalAlpha = 0.88;
    ctx.shadowBlur = w * 0.9;
    ctx.beginPath();
    ctx.arc(p[0], p[1], w * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = Math.max(1, from); i < n; i++) {
    const r = mulberry32((s + Math.imul(i, 2654435761)) >>> 0);
    const v = p[i * 3 + 2];
    const slow = v < 2;
    ctx.globalAlpha = 0.86 + r() * 0.08;
    ctx.lineWidth = w * (0.93 + r() * 0.14) * (slow ? 1.08 : 1);
    ctx.shadowBlur = w * (slow ? 0.95 : 0.4);
    ctx.beginPath();
    ctx.moveTo(p[(i - 1) * 3], p[(i - 1) * 3 + 1]);
    ctx.lineTo(p[i * 3], p[i * 3 + 1]);
    ctx.stroke();
  }
  ctx.restore();
}

/** The nib lifting off: ink pools a little at the end of a stroke. */
export function drawEnd(ctx, op) {
  const { p, c, w, s } = op;
  const n = p.length / 3;
  if (n < 2) return;
  const r = mulberry32(s ^ 0x5bd1e995);
  const x = p[(n - 1) * 3], y = p[(n - 1) * 3 + 1], v = p[(n - 1) * 3 + 2];
  ctx.save();
  ctx.fillStyle = c;
  ctx.shadowColor = rgba(c, 0.5);
  ctx.shadowBlur = w * 1.1;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.arc(x + (r() - 0.5) * w * 0.2, y + (r() - 0.5) * w * 0.2, w * (v < 3 ? 0.62 : 0.5), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function replay(ctx, op) {
  draw(ctx, op, 0);
  drawEnd(ctx, op);
}

// ---------- interactive session ----------
export function begin(surface, pt, opts) {
  const op = { t: 'sh', c: opts.color, w: opts.size, s: newSeed(), p: [Math.round(pt.x), Math.round(pt.y), 0] };
  draw(surface.ctx, op, 0);
  surface.touch();
  return { op, last: pt };
}

export function move(session, pt, surface) {
  const d = Math.hypot(pt.x - session.last.x, pt.y - session.last.y);
  if (d < MIN_STEP) return;
  const { op } = session;
  op.p.push(Math.round(pt.x), Math.round(pt.y), Math.min(15, Math.round(d / 3)));
  session.last = pt;
  draw(surface.ctx, op, op.p.length / 3 - 1);
  surface.touch();
}

export function end(session, surface) {
  drawEnd(surface.ctx, session.op);
  surface.touch();
  return session.op;
}
