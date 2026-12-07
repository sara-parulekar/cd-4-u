// Shared machinery for stroke-based brushes.
//
// Two kinds of brush:
//  • incremental — each new segment can be drawn on its own (marker, gel, airbrush spray).
//    Live drawing and replay run the same code in the same order → identical pixels.
//  • whole-stroke — the look depends on the entire stroke (neon tube merges its loops,
//    swoosh tapers both ends, chrome pours as one blob). While you draw, a quick preview is
//    drawn over a snapshot of the canvas; on release the snapshot is restored and the final
//    render runs once. Replay runs that same final render → identical pixels.
import { newSeed } from './util.js';

const MIN_STEP = 1.5; // px between stored points
const PREVIEW_MS = 14; // throttle for whole-stroke previews

/** Append a point if it moved far enough. v = speed bucket 0–15. Returns true if added. */
export function pushPoint(session, pt) {
  const d = Math.hypot(pt.x - session.last.x, pt.y - session.last.y);
  if (d < MIN_STEP) return false;
  session.op.p.push(Math.round(pt.x), Math.round(pt.y), Math.min(15, Math.round(d / 3)));
  session.last = pt;
  return true;
}

/** Points array [x,y,v,…] → [{x,y,v}] */
export function points(op) {
  const out = [];
  for (let i = 0; i < op.p.length; i += 3) out.push({ x: op.p[i], y: op.p[i + 1], v: op.p[i + 2] });
  return out;
}

/** Trace a smooth path through the points (quadratic curves through midpoints). */
export function smoothPath(ctx, pts, dx = 0, dy = 0) {
  ctx.beginPath();
  if (!pts.length) return;
  ctx.moveTo(pts[0].x + dx, pts[0].y + dy);
  if (pts.length === 1) { ctx.lineTo(pts[0].x + dx + 0.01, pts[0].y + dy); return; }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x + dx, pts[i].y + dy, mx + dx, my + dy);
  }
  const l = pts[pts.length - 1];
  ctx.lineTo(l.x + dx, l.y + dy);
}

/** Resample a stroke at even spacing (keeps nearest speed). */
export function resample(pts, step = 3) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    let t = step - carry;
    while (t <= len) {
      const k = t / len;
      out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, v: k < 0.5 ? a.v : b.v });
      t += step;
    }
    carry = len - (t - step);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// ---------- soft dot sprites (cheap blur that works in every browser) ----------
const sprites = new Map();
/** A radial soft dot of hex `color`, radius r (px), as a cached canvas. */
export function softDot(color, r) {
  const R = Math.max(2, Math.round(r));
  const key = `${color}|${R}`;
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = R * 2;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(R, R, 0, R, R, R);
  const n = parseInt(color.slice(1, 7), 16);
  const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.45, `rgba(${rgb},0.45)`);
  grad.addColorStop(1, `rgba(${rgb},0)`); // same colour at alpha 0 → clean falloff
  g.fillStyle = grad;
  g.fillRect(0, 0, R * 2, R * 2);
  if (sprites.size > 200) sprites.clear();
  sprites.set(key, c);
  return c;
}

/**
 * Build a tool from a spec.
 *   make(opts)            → op fields (without s/p)
 *   draw(ctx, op, from)   → incremental segments from index `from` (from=0: also the first dab)
 *   finish(ctx, op)       → optional end-of-stroke flourish for incremental brushes
 *   render(ctx, op, surface, index) → whole-stroke final render (if no `draw`)
 *   preview(ctx, op)      → cheaper live version of render (defaults to render)
 */
export function strokeTool({ make, draw, finish, render, preview }) {
  const live = preview ?? render;
  return {
    begin(surface, pt, opts) {
      const op = { ...make(opts), s: newSeed(), p: [Math.round(pt.x), Math.round(pt.y), 0] };
      if (draw) draw(surface.ctx, op, 0, surface);
      else { surface.saveSnapshot(); live(surface.ctx, op, surface); }
      surface.touch();
      return { op, last: pt, t: 0 };
    },
    move(session, pt, surface) {
      if (!pushPoint(session, pt)) return;
      const { op } = session;
      if (draw) {
        draw(surface.ctx, op, op.p.length / 3 - 1, surface);
      } else {
        const now = performance.now();
        if (now - session.t < PREVIEW_MS) return;
        session.t = now;
        surface.restoreSnapshot();
        live(surface.ctx, op, surface);
      }
      surface.touch();
    },
    end(session, surface) {
      const { op } = session;
      if (draw) finish?.(surface.ctx, op, surface);
      else { surface.restoreSnapshot(); render(surface.ctx, op, surface); surface.dropSnapshot(); }
      surface.touch();
      return op;
    },
    replay(ctx, op, surface, index) {
      if (draw) { draw(ctx, op, 0, surface); finish?.(ctx, op, surface); } else render(ctx, op, surface, index);
    },
  };
}
