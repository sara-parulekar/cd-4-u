// ERASER — paints the surface's paper colour back in.
//   'rub'      a normal round eraser
//   'dissolve' KidPix-style: removes in a seeded scatter of pixel blocks
// Op: { t: 'er', m, w, s, p }   (paper colour comes from the surface, so it isn't stored)
import { mulberry32 } from '../lib/random.js';
import { strokeTool } from './stroke.js';

function draw(ctx, op, from, paper) {
  const { p, w } = op;
  const n = p.length / 3;
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = paper;
  ctx.lineCap = ctx.lineJoin = 'round';
  if (op.m === 'dissolve') {
    const block = Math.max(2, Math.round(w / 8));
    for (let i = Math.max(0, from); i < n; i++) {
      const r = mulberry32((op.s + Math.imul(i, 2654435761)) >>> 0);
      const x = p[i * 3], y = p[i * 3 + 1];
      const count = Math.round((w * w) / (block * block) * 0.35);
      for (let k = 0; k < count; k++) {
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * w * 0.6;
        const bx = Math.floor((x + Math.cos(a) * d) / block) * block, by = Math.floor((y + Math.sin(a) * d) / block) * block;
        ctx.fillRect(bx, by, block, block);
      }
    }
  } else {
    ctx.lineWidth = w;
    if (from === 0) { ctx.beginPath(); ctx.arc(p[0], p[1], w / 2, 0, Math.PI * 2); ctx.fill(); }
    for (let i = Math.max(1, from); i < n; i++) {
      ctx.beginPath();
      ctx.moveTo(p[(i - 1) * 3], p[(i - 1) * 3 + 1]);
      ctx.lineTo(p[i * 3], p[i * 3 + 1]);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// the eraser needs the surface's paper colour, so it wraps strokeTool with that context
export function makeEraser() {
  let paper = '#ffffff';
  const base = strokeTool({ make: (o) => ({ t: 'er', m: o.eraserMode, w: o.size }), draw: (ctx, op, from) => draw(ctx, op, from, paper) });
  return {
    begin(surface, pt, opts) { paper = surface.def.base; return base.begin(surface, pt, opts); },
    move(session, pt, surface) { paper = surface.def.base; base.move(session, pt, surface); },
    end: (session, surface) => base.end(session, surface),
    replay(ctx, op, surface) { paper = surface?.def.base ?? '#ffffff'; draw(ctx, op, 0, paper); },
  };
}
