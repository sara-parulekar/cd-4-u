// LIQUID CHROME PEN — strokes that behave like poured mercury.
//
// Each stroke is a tube of varying radius (slow = fat, fast = thin), with pooled blobs where
// you pause and at both ends, plus optional seeded drips and spikes. Chrome strokes FUSE with
// earlier chrome strokes they touch: their signed distance fields are blended with a smooth
// minimum, so necks thicken where curves meet and enclosed gaps stay open as rounded holes.
//
// Ordering rule: chrome-pen op k re-renders the fused shape of itself + every earlier chrome-pen
// op it touches (directly or through a chain), at op k's place in the op order, but only
// inside op k's own area and fillet zone. Ink drawn between keeps its place elsewhere.
//
// Output: a tinted albedo on the colour canvas + metal/height in the material layer (the 3D
// case then reflects the environment). Without a material layer (previews, disc underside),
// the chrome is shaded into the colour canvas instead.
//
// Op: { t: 'cp', w, c: tint, dr: drip 0/1, sp: spikes 0/1, s, p }
import { mulberry32 } from '../lib/random.js';
import { mix, hexToRgb } from './util.js';
import { strokeTool, points, resample } from './stroke.js';
import { envLookup } from '../surfaces/materialMap.js';

// ---------- geometry: a stroke → round-capped segments with radii (surface px) ----------
const GEO = new WeakMap();

function geometry(op) {
  let g = GEO.get(op);
  if (g) return g;
  const step = Math.max(2, op.w * 0.15);
  const raw = points(op);
  const pts = resample(raw, step);
  const r = mulberry32(op.s);
  const base = op.w / 2;
  // speed → radius, smoothed like a liquid that swells and thins
  const rad = [];
  let cur = base;
  for (const p of pts) {
    const target = base * Math.min(1.35, Math.max(0.42, 1.35 - p.v * 0.09));
    cur += (target - cur) * 0.3;
    rad.push(cur);
  }
  // taper the very tips a little (tendril ends), then pool at the ends below
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const e = Math.min(i, n - 1 - i);
    if (e < 4) rad[i] *= 0.7 + e * 0.075;
  }
  const segs = [];
  const seg = (ax, ay, ar, bx, by, br) => segs.push([ax, ay, ar, bx, by, br]);
  if (n === 1) seg(pts[0].x, pts[0].y, base * 0.9, pts[0].x, pts[0].y, base * 0.9);
  for (let i = 1; i < n; i++) seg(pts[i - 1].x, pts[i - 1].y, rad[i - 1], pts[i].x, pts[i].y, rad[i]);
  // pools: both ends and slow points bulge (seeded size)
  raw.forEach((p, i) => {
    if (i === 0 || i === raw.length - 1 || p.v <= 1) {
      const pr = base * (0.82 + r() * 0.22) * (i === 0 || i === raw.length - 1 ? 1.0 : 0.92);
      seg(p.x, p.y, pr, p.x, p.y, pr);
    }
  });
  // drips: hang down from the underside of mostly-horizontal parts
  if (op.dr && n > 4) {
    const count = Math.max(1, Math.round(n / Math.max(6, 40 / step)));
    for (let k = 0; k < count; k++) {
      const i = 2 + Math.floor(r() * (n - 4));
      const a = pts[i - 1], b = pts[i + 1];
      const tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
      if (Math.abs(ty / tl) > 0.55 || r() < 0.35) continue; // steep parts don't drip
      const len = rad[i] * (2.5 + r() * 7);
      let x = pts[i].x, y = pts[i].y + rad[i] * 0.4, pr = rad[i] * 0.5;
      const wob = (r() - 0.5) * 0.25;
      const stepsD = Math.max(3, Math.round(len / 3));
      for (let j = 1; j <= stepsD; j++) {
        const t = j / stepsD;
        const nx = x + wob * 3 * Math.sin(t * 3), ny = y + len / stepsD;
        const nr = rad[i] * (0.5 - 0.32 * t);
        seg(x, y, pr, nx, ny, nr);
        x = nx; y = ny; pr = nr;
      }
      const bulb = rad[i] * (0.32 + r() * 0.18);
      seg(x, y + bulb * 0.6, bulb, x, y + bulb * 0.6, bulb); // the droplet
    }
  }
  // spikes: small curved thorns along the outer edge
  if (op.sp && n > 4) {
    const every = Math.max(3, Math.round((op.w * 1.6) / step));
    for (let i = 2; i < n - 2; i += every) {
      if (r() < 0.25) continue;
      const a = pts[i - 1], b = pts[i + 1];
      const tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
      const side = r() < 0.5 ? 1 : -1;
      let dx = (-ty / tl) * side, dy = (tx / tl) * side; // outward normal
      const len = op.w * (0.6 + r() * 1.2), bend = (r() - 0.5) * 1.4;
      let x = pts[i].x + dx * rad[i] * 0.7, y = pts[i].y + dy * rad[i] * 0.7, pr = rad[i] * 0.38;
      const stepsS = 6;
      for (let j = 1; j <= stepsS; j++) {
        const ang = (bend / stepsS);
        const ndx = dx * Math.cos(ang) - dy * Math.sin(ang), ndy = dx * Math.sin(ang) + dy * Math.cos(ang);
        dx = ndx; dy = ndy;
        const nx = x + dx * (len / stepsS), ny = y + dy * (len / stepsS), nr = Math.max(0.6, rad[i] * 0.38 * (1 - j / stepsS));
        seg(x, y, pr, nx, ny, nr);
        x = nx; y = ny; pr = nr;
      }
    }
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [ax, ay, ar, bx, by, br] of segs) {
    x0 = Math.min(x0, ax - ar, bx - br); y0 = Math.min(y0, ay - ar, by - br);
    x1 = Math.max(x1, ax + ar, bx + br); y1 = Math.max(y1, ay + ar, by + br);
  }
  g = { segs, box: [x0, y0, x1, y1], k: Math.max(8, op.w * 1.15) }; // k = how far fusing reaches
  GEO.set(op, g);
  return g;
}

// ---------- does stroke A touch stroke B (within fusing distance)? ----------
function distPointSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return [Math.hypot(px - ax - dx * t, py - ay - dy * t), t];
}
function touches(A, B) {
  const reach = Math.max(A.k, B.k);
  const [a0, a1, a2, a3] = A.box, [b0, b1, b2, b3] = B.box;
  if (a0 - reach > b2 || b0 - reach > a2 || a1 - reach > b3 || b1 - reach > a3) return false;
  for (const s of A.segs) {
    const sx0 = Math.min(s[0], s[3]) - s[2] - reach, sx1 = Math.max(s[0], s[3]) + s[2] + reach;
    const sy0 = Math.min(s[1], s[4]) - s[2] - reach, sy1 = Math.max(s[1], s[4]) + s[2] + reach;
    for (const q of B.segs) {
      if (Math.max(q[0], q[3]) + q[2] < sx0 || Math.min(q[0], q[3]) - q[2] > sx1) continue;
      if (Math.max(q[1], q[4]) + q[2] < sy0 || Math.min(q[1], q[4]) - q[2] > sy1) continue;
      // closest approach of the two segments (endpoint tests are enough at this sampling density)
      const tests = [[s[0], s[1], q], [s[3], s[4], q], [q[0], q[1], s], [q[3], q[4], s]];
      for (const [px, py, o] of tests) {
        const [d, t] = distPointSeg(px, py, o[0], o[1], o[3], o[4]);
        const ro = o[2] + (o[5] - o[2]) * t;
        const rp = o === q ? (px === s[0] ? s[2] : s[5]) : (px === q[0] ? q[2] : q[5]);
        if (d - ro - rp < reach) return true;
      }
    }
  }
  return false;
}

/** This op + earlier chrome-pen ops it touches, directly or through a chain. */
function fusedGroup(op, earlier) {
  const A = geometry(op);
  const pool = earlier.filter((o) => o.t === 'cp' && o !== op).map((o) => ({ o, g: geometry(o) }));
  const group = [{ o: op, g: A }];
  const frontier = [A];
  while (frontier.length) {
    const cur = frontier.pop();
    for (let i = pool.length - 1; i >= 0; i--) {
      if (touches(cur, pool[i].g)) { group.push(pool[i]); frontier.push(pool[i].g); pool.splice(i, 1); }
    }
  }
  return group;
}

// ---------- signed distance fields at field resolution (half the surface) ----------
const BIG = 1e9;
function strokeSDF(buf, g, bx, by, bw, bh, sc) {
  buf.fill(BIG);
  for (const [ax0, ay0, ar0, bx0, by0, br0] of g.segs) {
    const ax = ax0 * sc - bx, ay = ay0 * sc - by, bxx = bx0 * sc - bx, byy = by0 * sc - by;
    const ar = ar0 * sc, br = br0 * sc, pad = Math.max(ar, br) + g.k * sc + 2;
    const xs = Math.max(0, Math.floor(Math.min(ax, bxx) - pad)), xe = Math.min(bw - 1, Math.ceil(Math.max(ax, bxx) + pad));
    const ys = Math.max(0, Math.floor(Math.min(ay, byy) - pad)), ye = Math.min(bh - 1, Math.ceil(Math.max(ay, byy) + pad));
    const dx = bxx - ax, dy = byy - ay, l2 = dx * dx + dy * dy;
    for (let y = ys; y <= ye; y++) {
      for (let x = xs; x <= xe; x++) {
        const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
        const d = Math.hypot(x - ax - dx * t, y - ay - dy * t) - (ar + (br - ar) * t);
        const i = y * bw + x;
        if (d < buf[i]) buf[i] = d;
      }
    }
  }
}
const smin = (a, b, k) => {
  if (a >= BIG) return b;
  if (b >= BIG) return a;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

// ---------- final render ----------
function render(ctx, op, surface, index) {
  const sw = surface?.w ?? ctx.canvas.width, sh = surface?.h ?? ctx.canvas.height;
  const layer = surface?.layer && ctx === surface.ctx ? surface.layer : null;
  const fw = layer ? layer.mw : Math.ceil(sw / 2), fh = layer ? layer.mh : Math.ceil(sh / 2);
  const sc = fw / sw; // surface px → field px
  const earlier = surface?.ops ? (index == null ? surface.ops : surface.ops.slice(0, index)) : [];
  const group = fusedGroup(op, earlier);
  const A = group[0].g;
  // work only around this stroke + its fillet zone
  const pad = A.k * 2 + 4;
  const bx = Math.max(0, Math.floor(A.box[0] * sc - pad)), by = Math.max(0, Math.floor(A.box[1] * sc - pad));
  const ex = Math.min(fw, Math.ceil(A.box[2] * sc + pad)), ey = Math.min(fh, Math.ceil(A.box[3] * sc + pad));
  const bw = ex - bx, bh = ey - by;
  if (bw <= 0 || bh <= 0) return;
  const own = new Float32Array(bw * bh), acc = new Float32Array(bw * bh), tmp = new Float32Array(bw * bh);
  strokeSDF(own, A, bx, by, bw, bh, sc);
  acc.set(own);
  for (let gi = 1; gi < group.length; gi++) {
    strokeSDF(tmp, group[gi].g, bx, by, bw, bh, sc);
    const k = Math.max(A.k, group[gi].g.k) * sc;
    for (let i = 0; i < acc.length; i++) acc[i] = smin(acc[i], tmp[i], k);
  }
  // height: rounded, bulbous where thick, thin at tapered tips
  const hs = Math.max(2, (op.w / 2) * sc * 0.9);
  const zone = A.k * sc; // fillets never reach further than this past the new stroke
  const H = new Float32Array(bw * bh), cover = new Float32Array(bw * bh);
  for (let i = 0; i < acc.length; i++) {
    const d = acc[i];
    if (d >= 1) continue;
    const region = Math.min(1, Math.max(0, (zone + 1.5 - own[i]) / 1.5)); // only our area + fillets
    if (region <= 0) continue;
    cover[i] = Math.min(1, Math.max(0, 0.5 - d)) * region;
    H[i] = 1 - Math.exp(-Math.max(0, -d) / hs);
  }
  const tint = op.c ?? '#ffffff';
  const albedo = hexToRgb(mix('#f2f4f7', tint, 0.3));
  // colour: albedo (with real materials) or baked chrome shading (without)
  const tile = document.createElement('canvas');
  tile.width = bw; tile.height = bh;
  const tctx = tile.getContext('2d');
  const img = tctx.createImageData(bw, bh);
  const o = img.data;
  const light = { x: 0.35, y: -0.45 };
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const i = y * bw + x, a = cover[i];
      if (a <= 0) continue;
      let r0 = albedo[0], g0 = albedo[1], b0 = albedo[2];
      if (!layer) {
        const hx = (H[i + (x < bw - 1 ? 1 : 0)] - H[i - (x > 0 ? 1 : 0)]) * 3.5;
        const hy = (H[i + (y < bh - 1 ? bw : 0)] - H[i - (y > 0 ? bw : 0)]) * 3.5;
        let nx = -hx, ny = hy, nz = 1;
        const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        const e = envLookup(2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1, light);
        r0 = Math.min(255, r0 * e); g0 = Math.min(255, g0 * e); b0 = Math.min(255, b0 * e);
      }
      o[i * 4] = r0; o[i * 4 + 1] = g0; o[i * 4 + 2] = b0; o[i * 4 + 3] = a * 255;
    }
  }
  tctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tile, bx / sc, by / sc, bw / sc, bh / sc);
  ctx.restore();
  // material: metal + height, blended by coverage
  if (layer) {
    const m = layer.mctx.getImageData(bx, by, bw, bh);
    const md = m.data;
    for (let i = 0; i < cover.length; i++) {
      const a = cover[i];
      if (a <= 0) continue;
      const j = i * 4;
      md[j] = md[j] * (1 - a) + H[i] * 255 * a;
      md[j + 1] = md[j + 1] * (1 - a) + 16 * a;
      md[j + 2] = md[j + 2] * (1 - a) + 255 * a;
    }
    layer.mctx.putImageData(m, bx, by);
    surface.matDirty = true;
  }
}

// ---------- cheap live preview while drawing (layered strokes) ----------
function preview(ctx, op) {
  const pts = points(op);
  if (!pts.length) return;
  const w = op.w, tint = op.c ?? '#ffffff';
  const pass = (style, k, ox, oy) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = Math.max(1, w * k);
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x + ox * w, p.y + oy * w) : ctx.moveTo(p.x + ox * w, p.y + oy * w)));
    ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  pass(mix('#262b31', tint, 0.18), 1.05, 0, 0);
  pass(mix('#9aa2ab', tint, 0.35), 0.9, 0, 0);
  pass(mix('#e4e8ec', tint, 0.2), 0.45, -0.1, -0.12);
  ctx.restore();
}

export const chromePen = strokeTool({
  make: (o) => ({ t: 'cp', w: o.size, c: o.color, ...(o.chromeDrip ? { dr: 1 } : {}), ...(o.chromeSpikes ? { sp: 1 } : {}) }),
  render,
  preview,
});
