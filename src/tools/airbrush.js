// AIRBRUSH / GLOW — soft light and texture. Modes:
//   'spray' soft core + seeded speckle overspray            (incremental)
//   'stip'  stipple: grainy dots and dashes, speed-driven   (incremental)
//   'neon'  neon tube: glow → inline → body → highlight     (whole stroke, loops merge)
//   'burst' click to place a seeded starburst               (single click)
// Op: { t: 'ab', m, w, c, c2, c3, i: inline 0/1, s, p }   (burst: p = [x, y, 0])
import { mulberry32 } from '../lib/random.js';
import { mix, rgba, newSeed } from './util.js';
import { strokeTool, points, smoothPath, softDot } from './stroke.js';

const gauss = (r) => (r() + r() + r() - 1.5) / 1.5; // ~ -1…1, bell-shaped

// ---------- spray ----------
function sprayDraw(ctx, op, from) {
  const { p, w, c } = op;
  const n = p.length / 3;
  const dot = softDot(c, w * 0.9);
  ctx.save();
  const stamp = (x, y, a) => { ctx.globalAlpha = a; ctx.drawImage(dot, x - dot.width / 2, y - dot.height / 2); };
  const speckle = (r, x, y, count) => {
    for (let k = 0; k < count; k++) {
      const ang = r() * Math.PI * 2, rad = Math.abs(gauss(r)) * w * 1.3;
      const s = 0.5 + r() * 1.6;
      ctx.globalAlpha = 0.25 + r() * 0.65;
      ctx.fillStyle = r() < 0.15 ? mix(c, '#ffffff', 0.6) : c;
      ctx.fillRect(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad, s, s);
    }
  };
  if (from === 0) { const r = mulberry32(op.s); stamp(p[0], p[1], 0.18); speckle(r, p[0], p[1], Math.round(w * 0.6)); }
  for (let i = Math.max(1, from); i < n; i++) {
    const r = mulberry32((op.s + Math.imul(i, 2654435761)) >>> 0);
    const ax = p[(i - 1) * 3], ay = p[(i - 1) * 3 + 1], bx = p[i * 3], by = p[i * 3 + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.round(len / (w * 0.3)));
    for (let k = 1; k <= steps; k++) stamp(ax + ((bx - ax) * k) / steps, ay + ((by - ay) * k) / steps, 0.09);
    speckle(r, (ax + bx) / 2, (ay + by) / 2, Math.round(len * 0.22 * (w / 16)) + 1);
  }
  ctx.restore();
}

// ---------- stipple ----------
function stipDraw(ctx, op, from) {
  const { p, w, c } = op;
  const n = p.length / 3;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = Math.max(1, from); i < n; i++) {
    const r = mulberry32((op.s + Math.imul(i, 2654435761)) >>> 0);
    const ax = p[(i - 1) * 3], ay = p[(i - 1) * 3 + 1], bx = p[i * 3], by = p[i * 3 + 1], v = p[i * 3 + 2];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    // slow = dense fine dots; fast = sparser, stretched dashes (comet trails)
    const count = Math.round((len * 0.5 * (w / 14)) / (1 + v * 0.08)) + 1;
    const dashP = Math.min(0.8, 0.15 + v * 0.06);
    for (let k = 0; k < count; k++) {
      const t = r(), spread = gauss(r) * w * 0.7;
      const x = ax + (bx - ax) * t - uy * spread, y = ay + (by - ay) * t + ux * spread;
      ctx.globalAlpha = 0.55 + r() * 0.45;
      if (r() < dashP) {
        const L = 2 + r() * (w * 0.18 + v * 0.8), j = (r() - 0.5) * 0.5;
        ctx.strokeStyle = c;
        ctx.lineWidth = 0.8 + r() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (ux + j * uy) * L, y + (uy - j * ux) * L);
        ctx.stroke();
      } else {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x, y, 0.5 + r() * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

// ---------- neon tube ----------
function neon(ctx, op, cheap) {
  const pts = points(op);
  if (!pts.length) return;
  const { w } = op;
  const glow = op.c, hi = op.c2 ?? '#f5ec9a', line = op.c3 ?? '#111214';
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pass = (style, width, dx = 0, dy = 0) => {
    smoothPath(ctx, pts, dx, dy);
    ctx.strokeStyle = style;
    ctx.lineWidth = Math.max(0.8, width);
    ctx.stroke();
  };
  if (!cheap) {
    // outer glow: one wide soft stroke so overlapping loops share a single halo
    ctx.shadowColor = glow;
    ctx.shadowBlur = w * 2.4;
    pass(rgba(glow, 0.14), w * 2.1); // wide faint haze
    ctx.shadowBlur = w * 1.2;
    pass(rgba(glow, 0.32), w * 1.35); // brighter inner halo
    ctx.shadowBlur = 0;
  }
  if (op.i) pass(line, w + Math.max(2.5, w * 0.16)); // black hairline contour on both edges
  pass(mix(glow, '#ffffff', 0.2), w); // tube body
  if (!cheap) pass(rgba(mix(glow, '#0a1a2a', 0.35), 0.55), w * 0.36, w * 0.13, w * 0.17); // inner shade
  pass(hi, Math.max(1, w * 0.13), -w * 0.17, -w * 0.19); // highlight running inside the tube
  if (op.i && !cheap) pass(line, Math.max(1, w * 0.05), w * 0.18, w * 0.2); // inner inline
  ctx.restore();
}

// ---------- burst ----------
function burst(ctx, op) {
  const x = op.p[0], y = op.p[1];
  const R = op.w * 2.4;
  const r = mulberry32(op.s);
  const c = op.c, c2 = op.c2 ?? '#ffffff';
  ctx.save();
  // soft glow
  const g = softDot(c, R * 0.9);
  ctx.globalAlpha = 0.8;
  ctx.drawImage(g, x - g.width / 2, y - g.height / 2);
  const ray = (ang, len, base, style) => {
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.moveTo(x + nx * base, y + ny * base);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.lineTo(x - nx * base, y - ny * base);
    ctx.lineTo(x - Math.cos(ang) * len * 0.15, y - Math.sin(ang) * len * 0.15);
    ctx.closePath();
    ctx.fill();
  };
  // two crossed main rays (four long arms), slightly uneven
  const a0 = r() * Math.PI;
  ctx.globalAlpha = 0.95;
  for (let k = 0; k < 4; k++) ray(a0 + (k * Math.PI) / 2 + (r() - 0.5) * 0.25, R * (1.2 + r() * 0.8), R * 0.06, c2);
  // thin minor rays
  const minor = 8 + Math.floor(r() * 8);
  for (let k = 0; k < minor; k++) { ctx.globalAlpha = 0.5 + r() * 0.5; ray(r() * Math.PI * 2, R * (0.3 + r() * 0.7), R * 0.012 + 0.6, r() < 0.5 ? '#ffffff' : c); }
  // splatter dots and radial dashes
  const dots = 30 + Math.floor(r() * 40);
  ctx.lineCap = 'round';
  for (let k = 0; k < dots; k++) {
    const ang = r() * Math.PI * 2, d = R * (0.25 + r() * 0.95);
    const px = x + Math.cos(ang) * d, py = y + Math.sin(ang) * d;
    ctx.globalAlpha = 0.5 + r() * 0.5;
    ctx.fillStyle = ctx.strokeStyle = r() < 0.4 ? '#ffffff' : r() < 0.5 ? c2 : c;
    if (r() < 0.3) { ctx.lineWidth = 0.8 + r(); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(ang) * R * 0.08, py + Math.sin(ang) * R * 0.08); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(px, py, 0.6 + r() * 2.2, 0, Math.PI * 2); ctx.fill(); }
  }
  // hot core
  ctx.globalAlpha = 1;
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = R * 0.25;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, R * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  // a few tiny 4-point sparkles nearby
  const sparks = 2 + Math.floor(r() * 4);
  for (let k = 0; k < sparks; k++) {
    const ang = r() * Math.PI * 2, d = R * (1.1 + r() * 0.8), s = R * (0.06 + r() * 0.08);
    sparkle(ctx, x + Math.cos(ang) * d, y + Math.sin(ang) * d, s, r() < 0.5 ? '#ffffff' : c2);
  }
  ctx.restore();
}

export function sparkle(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? s * 0.18 : s;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

// ---------- tool ----------
const make = (o) => ({ t: 'ab', m: o.airMode, w: o.size, c: o.color, ...(o.airMode === 'neon' || o.airMode === 'burst' ? { c2: o.color2 } : {}), ...(o.airMode === 'neon' ? { c3: o.color3, i: o.neonInline ? 1 : 0 } : {}) });
const sub = {
  spray: strokeTool({ make, draw: sprayDraw }),
  stip: strokeTool({ make, draw: stipDraw }),
  neon: strokeTool({ make, render: (ctx, op) => neon(ctx, op, false), preview: (ctx, op) => neon(ctx, op, true) }),
  burst: {
    begin(surface, pt, opts) {
      const op = { ...make(opts), s: newSeed(), p: [Math.round(pt.x), Math.round(pt.y), 0] };
      burst(surface.ctx, op);
      surface.touch();
      return { op };
    },
    end: (session) => session.op,
    replay: burst,
  },
};

export const airbrush = {
  begin(surface, pt, opts) {
    const tool = sub[opts.airMode] ?? sub.spray;
    const s = tool.begin(surface, pt, opts);
    return s && { ...s, sub: tool };
  },
  move(session, pt, surface) { session.sub.move?.(session, pt, surface); },
  end(session, surface) { return session.sub.end(session, surface); },
  replay(ctx, op) { (sub[op.m] ?? sub.spray).replay(ctx, op); },
};
