// HOLO FOIL PEN — ink that shimmers in 3D.
// The colour canvas gets a faint pastel tint (so it reads in the flat editor); the material
// layer gets a smooth, raised metal bead; the holo mask switches on iridescence there, so the
// line shifts through the rainbow as the case turns.
//   'line' a crisp foil line   ·   'fill' a fat soft stroke for filling in areas
// Op: { t: 'ho', m, w, c: tint, s, p }
import { mix, rgba } from './util.js';
import { strokeTool, points, smoothPath } from './stroke.js';
import { stampHolo } from '../surfaces/materialMap.js';

const PASTELS = ['#ffd3f1', '#d3e4ff', '#d3fff1', '#fff6c9', '#ecd3ff'];

function render(ctx, op) {
  const pts = points(op);
  if (!pts.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // pastel rainbow running along the stroke
  const a = pts[0], b = pts[pts.length - 1];
  const g = ctx.createLinearGradient(a.x, a.y, b.x + 0.01, b.y + 0.01);
  PASTELS.forEach((c, i) => g.addColorStop(i / (PASTELS.length - 1), mix(c, op.c ?? '#ffffff', 0.25)));
  if (op.m === 'fill') { ctx.shadowColor = rgba(mix('#e6ecff', op.c ?? '#ffffff', 0.25), 0.9); ctx.shadowBlur = op.w * 0.5; }
  ctx.strokeStyle = g;
  ctx.globalAlpha = op.m === 'fill' ? 0.85 : 0.95;
  ctx.lineWidth = op.w;
  smoothPath(ctx, pts);
  ctx.stroke();
  // a fine bright edge so it reads as foil, not paint
  if (op.m !== 'fill') {
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, op.w * 0.18);
    smoothPath(ctx, pts, -op.w * 0.15, -op.w * 0.18);
    ctx.stroke();
  }
  ctx.restore();
}

/** Material: smooth metal bead + foil mask. */
export function material(layer, op) {
  const pts = points(op);
  const { mctx } = layer;
  mctx.save();
  mctx.lineCap = 'round';
  mctx.lineJoin = 'round';
  const N = op.m === 'fill' ? 4 : 8;
  for (let k = 0; k <= N; k++) {
    const wf = 1 - (k / N) * 0.85;
    mctx.strokeStyle = `rgb(${Math.round(Math.sqrt(1 - wf * wf) * (op.m === 'fill' ? 60 : 130))},40,230)`;
    mctx.lineWidth = op.w * wf;
    smoothPath(mctx, pts);
    mctx.stroke();
  }
  mctx.restore();
  stampHolo(layer, (ctx) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = op.w; ctx.strokeStyle = '#fff'; smoothPath(ctx, pts); ctx.stroke(); });
  return true;
}

const tool = strokeTool({
  make: (o) => ({ t: 'ho', m: o.holoMode, w: o.size, c: o.color }),
  render,
});

export const holo = { ...tool, material };
