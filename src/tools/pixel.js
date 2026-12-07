// PIXEL PEN — MS Paint energy. Hard, aliased pixels on a chunky grid, no anti-aliasing.
// Optional dither fade: the ends of the stroke break up into a Bayer checkerboard.
// Op: { t: 'px', c, z: cell size, k: thick 0/1, d: dither 0/1, s, p }
import { strokeTool, points } from './stroke.js';

// 4×4 Bayer matrix (0–15)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Grid cells along the stroke (Bresenham between points), without consecutive repeats. */
function cells(op) {
  const z = op.z;
  const pts = points(op).map((p) => [Math.floor(p.x / z), Math.floor(p.y / z)]);
  const out = [];
  const add = (x, y) => { const l = out[out.length - 1]; if (!l || l[0] !== x || l[1] !== y) out.push([x, y]); };
  if (pts.length) add(...pts[0]);
  for (let i = 1; i < pts.length; i++) {
    let [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      add(x0, y0);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  return out;
}

function render(ctx, op) {
  const z = op.z;
  const list = cells(op);
  const n = list.length;
  const fade = Math.max(3, Math.floor(n * 0.22));
  ctx.save();
  ctx.fillStyle = op.c;
  list.forEach(([gx, gy], i) => {
    if (op.d) {
      const edge = Math.min(i, n - 1 - i) / fade; // 0 at the ends → 1 inside
      if (edge < 1 && BAYER[(gx & 3) + ((gy & 3) << 2)] / 16 >= edge) return;
    }
    ctx.fillRect(gx * z, gy * z, z, z);
    if (op.k) { ctx.fillRect((gx + 1) * z, gy * z, z, z); ctx.fillRect(gx * z, (gy + 1) * z, z, z); ctx.fillRect((gx + 1) * z, (gy + 1) * z, z, z); }
  });
  ctx.restore();
}

export const pixel = strokeTool({
  make: (o) => ({ t: 'px', c: o.color, z: o.size, k: o.pixelThick ? 1 : 0, d: o.pixelDither ? 1 : 0 }),
  render,
});

/** The classic 16-colour palette (Windows / MS Paint). */
export const PALETTE_16 = ['#000000', '#808080', '#800000', '#808000', '#008000', '#008080', '#000080', '#800080',
  '#ffffff', '#c0c0c0', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff'];
