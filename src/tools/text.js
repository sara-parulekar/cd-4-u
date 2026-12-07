// TEXT — multi-line blocks: straight (with rotation), curved along an arc, or wrapped
// around the centre of the disc. Lines break on Return and, if the block has a width,
// words wrap inside it. Placed blocks stay editable (see editor/textController.js).
//
// Op: { t: 'tx', id, x, y (block centre), s (may contain \n), f: font index, z: size px, c: colour,
//       bw: wrap width px (0 = none), al: 'l'|'c'|'r', lh: line height ×size, ls: letter spacing px,
//       k: curve −100…100, a: 1 = wrap around the surface centre, r: rotation degrees }
import { canvasFont } from './fonts.js';
import { newSeed } from './util.js';

export function fontCss(op) {
  return canvasFont(op.f, op.z);
}

const LH = (op) => (op.lh ?? 1.2) * op.z;
const LS = (op) => op.ls ?? 0;
const AL = (op) => op.al ?? 'c';

/** Width of a string with letter spacing (ctx.font must be set). */
function measure(ctx, str, ls) {
  if (!str) return 0;
  return ctx.measureText(str).width + (ls ? ls * ([...str].length - 1) : 0);
}

/** Break the text into lines: hard breaks on \n, soft wrapping at bw (if set). */
export function layout(ctx, op) {
  ctx.save();
  ctx.font = fontCss(op);
  const ls = LS(op), bw = op.bw ?? 0;
  const lines = [];
  for (const para of String(op.s).split('\n')) {
    if (!bw) { lines.push(para); continue; }
    let line = '';
    for (const word of para.split(/(\s+)/)) {
      if (!word) continue;
      const next = line + word;
      if (measure(ctx, next.trimEnd(), ls) <= bw || !line.trim()) {
        // a single word wider than the box gets broken by characters
        if (measure(ctx, next.trimEnd(), ls) > bw && !line.trim()) {
          let chunk = '';
          for (const ch of next) {
            if (measure(ctx, chunk + ch, ls) > bw && chunk) { lines.push(chunk); chunk = ''; }
            chunk += ch;
          }
          line = chunk;
        } else line = next;
      } else {
        lines.push(line.trimEnd());
        line = word.trimStart();
      }
    }
    lines.push(line.trimEnd());
  }
  const widths = lines.map((l) => measure(ctx, l, ls));
  ctx.restore();
  const W = bw || Math.max(1, ...widths);
  return { lines, widths, W, H: lines.length * LH(op), lineH: LH(op) };
}

/** Draw a line starting at x (left edge), centred vertically on y. */
function drawLine(ctx, text, x, y, ls) {
  if (!ls) { ctx.textAlign = 'left'; ctx.fillText(text, x, y); return; }
  ctx.textAlign = 'left';
  for (const ch of text) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + ls; }
}

/** Characters along a circle centred at (cx, cy), starting at angle a0. flip = upright along the bottom. */
function arcLine(ctx, text, cx, cy, R, a0, flip, ls, collect) {
  let a = a0;
  for (const ch of text) {
    const half = ctx.measureText(ch).width / 2 / R;
    a += flip ? -half : half;
    const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    if (collect) collect.push([x, y]);
    else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(flip ? a - Math.PI / 2 : a + Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    }
    a += (flip ? -half : half) + (flip ? -ls / R : ls / R);
  }
}

/** Arc geometry for curved / wrapped blocks: per line {cx, cy, R, start, flip}. */
function arcs(ctx, op, L, W, H) {
  const out = [];
  const align = AL(op);
  const place = (i, cx, cy, R, mid, flip) => {
    const lw = L.widths[i] / R, bwA = L.W / R; // line and block angles
    let start;
    if (align === 'l') start = flip ? mid + bwA / 2 : mid - bwA / 2;
    else if (align === 'r') start = flip ? mid - bwA / 2 + lw : mid + bwA / 2 - lw;
    else start = flip ? mid + lw / 2 : mid - lw / 2;
    out.push({ cx, cy, R, start, flip });
  };
  if (op.a) {
    const cx = W / 2, cy = H / 2;
    const R0 = Math.max(op.z * 0.6, Math.hypot(op.x - cx, op.y - cy));
    const mid = Math.atan2(op.y - cy, op.x - cx);
    const flip = Math.sin(mid) > 0.2; // lower half reads upright
    L.lines.forEach((_, i) => place(i, cx, cy, Math.max(op.z * 0.5, R0 - i * L.lineH), mid, flip)); // rings step inward
  } else {
    const sweep = (Math.abs(op.k) / 100) * Math.PI; // 100 → half circle for the widest line
    const R0 = L.W / Math.max(0.05, sweep);
    const top = op.y - L.H / 2 + L.lineH / 2;
    L.lines.forEach((_, i) => {
      if (op.k > 0) place(i, op.x, top + R0, Math.max(op.z * 0.5, R0 - i * L.lineH), -Math.PI / 2, false); // arch ∩
      else place(i, op.x, top - R0, R0 + i * L.lineH, Math.PI / 2, true); // smile ∪
    });
  }
  return out;
}

export function replay(ctx, op, surface) {
  const W = surface?.w ?? ctx.canvas.width, H = surface?.h ?? ctx.canvas.height;
  const L = layout(ctx, op);
  ctx.save();
  ctx.font = fontCss(op);
  ctx.fillStyle = op.c;
  ctx.textBaseline = 'middle';
  if (op.a || op.k) {
    arcs(ctx, op, L, W, H).forEach((g, i) => arcLine(ctx, L.lines[i], g.cx, g.cy, g.R, g.start, g.flip, LS(op)));
  } else {
    ctx.translate(op.x, op.y);
    ctx.rotate(((op.r ?? 0) * Math.PI) / 180);
    const al = AL(op);
    L.lines.forEach((line, i) => {
      const y = -L.H / 2 + L.lineH * (i + 0.5);
      const x = al === 'l' ? -L.W / 2 : al === 'r' ? L.W / 2 - L.widths[i] : -L.widths[i] / 2;
      drawLine(ctx, line, x, y, LS(op));
    });
  }
  ctx.restore();
}

/**
 * The block's outline for selection and hit-testing, in surface px:
 * { cx, cy, w, h, rot (radians), straight }
 */
export function bounds(ctx, op, surface) {
  const L = layout(ctx, op);
  if (!op.a && !op.k) return { cx: op.x, cy: op.y, w: L.W, h: L.H, rot: ((op.r ?? 0) * Math.PI) / 180, straight: true };
  const W = surface?.w ?? ctx.canvas.width, H = surface?.h ?? ctx.canvas.height;
  const pts = [];
  ctx.save();
  ctx.font = fontCss(op);
  arcs(ctx, op, L, W, H).forEach((g, i) => arcLine(ctx, L.lines[i], g.cx, g.cy, g.R, g.start, g.flip, LS(op), pts));
  ctx.restore();
  if (!pts.length) pts.push([op.x, op.y]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const pad = op.z * 0.6;
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, rot: 0, straight: false };
}

/** Point in block? (with a little slack) */
export function hit(ctx, op, surface, pt, slack = 6) {
  const b = bounds(ctx, op, surface);
  const dx = pt.x - b.cx, dy = pt.y - b.cy;
  const c = Math.cos(-b.rot), s = Math.sin(-b.rot);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= b.w / 2 + slack && Math.abs(ly) <= b.h / 2 + slack;
}

/** Short stable id so edits can target a block. */
export const newId = () => (newSeed() % 36 ** 4).toString(36).padStart(4, '0');

/** Build a text op from the panel's options at pt (also used for the hover preview). */
export function makeOp(surface, pt, opts, extra = {}) {
  const text = (opts.text ?? '').replace(/\s+$/, '');
  if (!text.trim()) return null;
  const z = Math.max(6, Math.min(opts.textSize, Math.round(surface.h * 0.82)));
  const op = { t: 'tx', id: extra.id ?? newId(), x: Math.round(pt.x), y: Math.round(pt.y), s: text, f: opts.font, z, c: opts.color };
  if (extra.bw) op.bw = Math.round(extra.bw);
  if ((opts.align ?? 'c') !== 'c') op.al = opts.align;
  if (opts.lineHeight && opts.lineHeight !== 1.2) op.lh = Math.round(opts.lineHeight * 100) / 100;
  if (opts.letterSpacing) op.ls = opts.letterSpacing;
  if (opts.wrapAround && surface.def.shape === 'ring') op.a = 1;
  else if (opts.curve) op.k = opts.curve;
  if (!op.a && !op.k && opts.rotation) op.r = opts.rotation;
  return op;
}
