// PHOTO / SCAN — images can't fit in a URL, so an upload becomes a tiny dithered bitmap:
// at most 96 px on its long side, 2–8 colours, Floyd–Steinberg or ordered dithering.
// The look is the point: photocopies and cheap scans taped into a CD booklet.
//
// Op: { t: 'im', x, y (centre), w: display width px, a: angle°, bw, bh: bitmap size,
//       p: palette ['#rrggbb', …], ko: index knocked out to transparent (-1 = none), d: bit-packed pixels (base64) }

// ---------- processing (runs once, in the panel) ----------

/**
 * @param {CanvasImageSource} img
 * @param {object} o { res, mode: 'duo'|'quad'|'auto', dither: 'fs'|'bayer', ink, paper, contrast (-50…50), brightness (-50…50) }
 * @returns {{ bw, bh, pal: string[], idx: Uint8Array, paperIndex: number }}
 */
export function processImage(img, o) {
  const iw = img.naturalWidth ?? img.width, ih = img.naturalHeight ?? img.height;
  const k = o.res / Math.max(iw, ih);
  const bw = Math.max(4, Math.round(iw * k)), bh = Math.max(4, Math.round(ih * k));
  const c = document.createElement('canvas');
  c.width = bw; c.height = bh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, bw, bh);
  const src = ctx.getImageData(0, 0, bw, bh).data;
  const n = bw * bh;
  // working buffer (float RGB) with brightness/contrast applied; transparent pixels become paper
  const buf = new Float32Array(n * 3);
  const cf = (259 * (o.contrast * 2.55 + 255)) / (255 * (259 - o.contrast * 2.55));
  const paperRGB = hex(o.paper);
  for (let i = 0; i < n; i++) {
    const a = src[i * 4 + 3] / 255;
    for (let ch = 0; ch < 3; ch++) {
      let v = src[i * 4 + ch] * a + paperRGB[ch] * (1 - a);
      v = cf * (v - 128) + 128 + o.brightness * 2.55;
      buf[i * 3 + ch] = Math.max(0, Math.min(255, v));
    }
  }
  // palette
  let pal;
  if (o.mode === 'auto') pal = medianCut(buf, n, 8);
  else {
    const steps = o.mode === 'quad' ? 4 : 2;
    const ink = hex(o.ink);
    // a ramp from ink to paper; pixels are matched by brightness (a duotone)
    pal = Array.from({ length: steps }, (_, i) => ink.map((v, ch) => Math.round(v + (paperRGB[ch] - v) * (i / (steps - 1)))));
    // convert buffer to grey, then place each grey on the ramp
    const grey = new Float32Array(n);
    for (let i = 0; i < n; i++) grey[i] = buf[i * 3] * 0.299 + buf[i * 3 + 1] * 0.587 + buf[i * 3 + 2] * 0.114;
    autoLevels(grey);
    for (let i = 0; i < n; i++) {
      const t = Math.max(0, Math.min(1, grey[i] / 255));
      for (let ch = 0; ch < 3; ch++) buf[i * 3 + ch] = ink[ch] + (paperRGB[ch] - ink[ch]) * t;
    }
  }
  const idx = new Uint8Array(n);
  const nearest = (r, g, b) => {
    let best = 0, bd = Infinity;
    for (let p = 0; p < pal.length; p++) {
      const d = (r - pal[p][0]) ** 2 * 0.3 + (g - pal[p][1]) ** 2 * 0.59 + (b - pal[p][2]) ** 2 * 0.11;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  };
  if (o.dither === 'bayer') {
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const spread = 255 / Math.max(2, pal.length - 1) * 0.9;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const i = y * bw + x, t = (B[(x & 3) + ((y & 3) << 2)] / 16 - 0.5) * spread;
      idx[i] = nearest(buf[i * 3] + t, buf[i * 3 + 1] + t, buf[i * 3 + 2] + t);
    }
  } else {
    // Floyd–Steinberg error diffusion
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const i = y * bw + x;
      const r = buf[i * 3], g = buf[i * 3 + 1], b = buf[i * 3 + 2];
      const p = nearest(r, g, b);
      idx[i] = p;
      const er = r - pal[p][0], eg = g - pal[p][1], eb = b - pal[p][2];
      const push = (xx, yy, f) => {
        if (xx < 0 || xx >= bw || yy >= bh) return;
        const j = (yy * bw + xx) * 3;
        buf[j] += er * f; buf[j + 1] += eg * f; buf[j + 2] += eb * f;
      };
      push(x + 1, y, 7 / 16); push(x - 1, y + 1, 3 / 16); push(x, y + 1, 5 / 16); push(x + 1, y + 1, 1 / 16);
    }
  }
  // the lightest colour is the "paper" (can be knocked out to transparent)
  let paperIndex = 0, lum = -1;
  pal.forEach((c, i) => { const l = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114; if (l > lum) { lum = l; paperIndex = i; } });
  return { bw, bh, pal: pal.map(toHex), idx, paperIndex };
}

/** Median cut: split the colour box with the widest range until there are k boxes. */
function medianCut(buf, n, k) {
  const step = Math.max(1, Math.floor(n / 4000)); // sample
  let boxes = [[]];
  for (let i = 0; i < n; i += step) boxes[0].push([buf[i * 3], buf[i * 3 + 1], buf[i * 3 + 2]]);
  while (boxes.length < k) {
    let bi = -1, bestRange = -1, bestCh = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      for (let ch = 0; ch < 3; ch++) {
        let lo = 255, hi = 0;
        for (const p of b) { lo = Math.min(lo, p[ch]); hi = Math.max(hi, p[ch]); }
        if (hi - lo > bestRange) { bestRange = hi - lo; bi = i; bestCh = ch; }
      }
    });
    if (bi < 0) break;
    const b = boxes[bi].sort((p, q) => p[bestCh] - q[bestCh]);
    const mid = b.length >> 1;
    boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
  }
  return boxes.filter((b) => b.length).map((b) => {
    const s = [0, 0, 0];
    for (const p of b) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }
    return s.map((v) => Math.round(v / b.length));
  });
}

const hex = (h) => { const v = parseInt(h.slice(1, 7), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');

// ---------- packing ----------
const bitsFor = (n) => (n <= 2 ? 1 : n <= 4 ? 2 : n <= 8 ? 3 : 4);

export function pack(idx, colors) {
  const bits = bitsFor(colors);
  const bytes = new Uint8Array(Math.ceil((idx.length * bits) / 8));
  let bit = 0;
  for (const v of idx) {
    for (let b = bits - 1; b >= 0; b--, bit++) if ((v >> b) & 1) bytes[bit >> 3] |= 0x80 >> (bit & 7);
  }
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function unpack(d, count, colors) {
  const bits = bitsFor(colors);
  const raw = atob(d);
  const idx = new Uint8Array(count);
  let bit = 0;
  for (let i = 0; i < count; i++) {
    let v = 0;
    for (let b = 0; b < bits; b++, bit++) v = (v << 1) | ((raw.charCodeAt(bit >> 3) >> (7 - (bit & 7))) & 1);
    idx[i] = v;
  }
  return idx;
}

/** Bytes this image adds to a tape (before compression), for the size readout. */
export const opBytes = (op) => JSON.stringify(op).length;

// ---------- drawing ----------
const BITMAPS = new WeakMap();
function bitmap(op) {
  let c = BITMAPS.get(op);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = op.bw; c.height = op.bh;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(op.bw, op.bh);
  const idx = unpack(op.d, op.bw * op.bh, op.p.length);
  const pal = op.p.map(hex);
  for (let i = 0; i < idx.length; i++) {
    const k = idx[i];
    if (k === op.ko) continue; // knocked-out paper stays transparent
    const [r, g, b] = pal[k] ?? [0, 0, 0];
    img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  BITMAPS.set(op, c);
  return c;
}

export function replay(ctx, op) {
  const h = (op.w * op.bh) / op.bw;
  ctx.save();
  ctx.imageSmoothingEnabled = false; // crisp, chunky photocopy pixels
  ctx.translate(op.x, op.y);
  ctx.rotate(((op.a ?? 0) * Math.PI) / 180);
  ctx.drawImage(bitmap(op), -op.w / 2, -h / 2, op.w, h);
  ctx.restore();
}

/** Build the op for the current scan at pt. */
export function makeOp(scan, pt, opts) {
  if (!scan) return null;
  const op = { t: 'im', x: Math.round(pt.x), y: Math.round(pt.y), w: Math.round(opts.scanSize), bw: scan.bw, bh: scan.bh, p: scan.pal, d: pack(scan.idx, scan.pal.length) };
  if (opts.scanRotate) op.a = opts.scanRotate;
  op.ko = opts.scanKnockout ? scan.paperIndex : -1;
  return op;
}

export const scanTool = {
  begin(surface, pt, opts) {
    const op = opts.scan?.kind ? makeLookOp(opts.scan, pt, opts) : makeOp(opts.scan, pt, opts);
    if (!op) return null;
    replayAny(surface.ctx, op, surface);
    surface.touch();
    return { op };
  },
  end: (session) => session.op,
  replay,
};

export function replayAny(ctx, op, surface) {
  if (op.t === 'ht') return replayHalftone(ctx, op);
  if (op.t === 'as') return replayAscii(ctx, op);
  if (op.t === 'ph') return replayPhoto(ctx, op, surface);
  return replay(ctx, op);
}

// =====================================================================================
// More looks. Each one turns the upload into something tiny that still reads as a picture.
//   threshold → hard black/white bitmap (same 'im' op)      trace → edges only ('im' op)
//   halftone  → brightness grid drawn as dots or lines ('ht' op)
//   ascii     → brightness grid drawn as characters ('as' op)
//   clean     → a small real-colour JPEG ('ph' op), the only look that stores real pixels
// =====================================================================================

/** Greyscale samples (0 = black … 255 = white) at gw×gh, with contrast/brightness. */
function greyGrid(img, gw, gh, o) {
  const c = document.createElement('canvas');
  c.width = gw; c.height = gh;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, gw, gh); // transparent areas read as paper
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, gw, gh);
  const d = ctx.getImageData(0, 0, gw, gh).data;
  const cf = (259 * (o.contrast * 2.55 + 255)) / (255 * (259 - o.contrast * 2.55));
  const g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  autoLevels(g);
  for (let i = 0; i < g.length; i++) g[i] = Math.max(0, Math.min(255, cf * (g[i] - 128) + 128 + o.brightness * 2.55));
  return g;
}

/** Stretch brightness so the darkest 1% → black and the brightest 1% → white (pale photos read). */
function autoLevels(g) {
  const hist = new Uint32Array(256);
  for (const v of g) hist[Math.max(0, Math.min(255, v | 0))]++;
  const cut = g.length * 0.01;
  let lo = 0, hi = 255, acc = 0;
  for (; lo < 255; lo++) { acc += hist[lo]; if (acc > cut) break; }
  acc = 0;
  for (; hi > 0; hi--) { acc += hist[hi]; if (acc > cut) break; }
  if (hi - lo < 8) return;
  const k = 255 / (hi - lo);
  for (let i = 0; i < g.length; i++) g[i] = (g[i] - lo) * k;
}
const sizeAt = (img, longSide) => {
  const iw = img.naturalWidth ?? img.width, ih = img.naturalHeight ?? img.height;
  const k = longSide / Math.max(iw, ih);
  return [Math.max(4, Math.round(iw * k)), Math.max(4, Math.round(ih * k)), iw, ih];
};

/** Threshold: a hard cut at `level`, no dithering. */
export function thresholdImage(img, o) {
  const [bw, bh] = sizeAt(img, o.res);
  const g = greyGrid(img, bw, bh, o);
  const idx = new Uint8Array(bw * bh);
  for (let i = 0; i < idx.length; i++) idx[i] = g[i] > o.level ? 1 : 0;
  return { kind: 'bitmap', bw, bh, pal: [o.ink, o.paper], idx, paperIndex: 1 };
}

/** Trace: edge lines only (Sobel), like a quick ink tracing of the photo. */
export function traceImage(img, o) {
  const [bw, bh] = sizeAt(img, o.res);
  let g = greyGrid(img, bw, bh, o);
  // soften first so we trace shapes, not noise
  const blur = new Float32Array(g.length);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < bw && yy < bh) { s += g[yy * bw + xx]; n++; }
    }
    blur[y * bw + x] = s / n;
  }
  g = blur;
  const G = (x, y) => g[Math.min(bh - 1, Math.max(0, y)) * bw + Math.min(bw - 1, Math.max(0, x))];
  const mag = new Float32Array(g.length);
  let max = 1;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const gx = G(x + 1, y - 1) + 2 * G(x + 1, y) + G(x + 1, y + 1) - G(x - 1, y - 1) - 2 * G(x - 1, y) - G(x - 1, y + 1);
    const gy = G(x - 1, y + 1) + 2 * G(x, y + 1) + G(x + 1, y + 1) - G(x - 1, y - 1) - 2 * G(x, y - 1) - G(x + 1, y - 1);
    const m = Math.hypot(gx, gy);
    mag[y * bw + x] = m;
    if (m > max) max = m;
  }
  const T = max * (0.62 - (o.detail / 100) * 0.55); // more detail → lower cut-off → more lines
  let idx = new Uint8Array(bw * bh).fill(1);
  for (let i = 0; i < idx.length; i++) if (mag[i] > T) idx[i] = 0;
  if (o.bold) { // thicken lines by one pixel
    const t = idx.slice();
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (idx[y * bw + x] !== 0) continue;
      if (x + 1 < bw) t[y * bw + x + 1] = 0;
      if (y + 1 < bh) t[(y + 1) * bw + x] = 0;
    }
    idx = t;
  }
  return { kind: 'bitmap', bw, bh, pal: [o.ink, o.paper], idx, paperIndex: 1 };
}

/** A grid of darkness levels 0 (paper) … 7 (full ink), for halftone and ASCII. */
function levelGrid(img, gw, gh, o) {
  const g = greyGrid(img, gw, gh, o);
  const lv = new Uint8Array(gw * gh);
  for (let i = 0; i < lv.length; i++) {
    const dark = o.invert ? g[i] / 255 : 1 - g[i] / 255;
    lv[i] = Math.max(0, Math.min(7, Math.round(dark * 7)));
  }
  return lv;
}

export function halftoneImage(img, o) {
  const [, , iw, ih] = sizeAt(img, 1);
  const gw = o.cells, gh = Math.max(2, Math.round((gw * ih) / iw));
  return { kind: 'grid', look: 'ht', gw, gh, lv: levelGrid(img, gw, gh, o) };
}

export function asciiImage(img, o) {
  const [, , iw, ih] = sizeAt(img, 1);
  const gw = o.cells, gh = Math.max(2, Math.round(((gw * ih) / iw) * CHAR_ASPECT));
  return { kind: 'grid', look: 'as', gw, gh, lv: levelGrid(img, gw, gh, o) };
}

/** Clean photo: a real-colour JPEG (the one look that keeps real colours). */
export function cleanImage(img, o) {
  const [bw, bh] = sizeAt(img, o.res);
  const c = document.createElement('canvas');
  c.width = bw; c.height = bh;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, bw, bh);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, bw, bh);
  const url = c.toDataURL('image/jpeg', o.quality);
  const j = url.slice(url.indexOf(',') + 1);
  remember(j, c); // the canvas itself can be drawn right away; no decode wait
  return { kind: 'photo', bw, bh, j };
}

// ---------- halftone / ascii / photo drawing ----------
const CHAR_ASPECT = 0.55; // monospace character width ÷ height
const RAMP = ' .:-+*#@'; // level 0 (paper) … 7 (ink)

function gridLevels(op) {
  let lv = LEVELS.get(op);
  if (!lv) { lv = unpack(op.d, op.gw * op.gh, 8); LEVELS.set(op, lv); }
  return lv;
}
const LEVELS = new WeakMap();

function placed(ctx, op, h, draw) {
  ctx.save();
  ctx.translate(op.x, op.y);
  ctx.rotate(((op.a ?? 0) * Math.PI) / 180);
  ctx.translate(-op.w / 2, -h / 2);
  if (!op.ko) { ctx.fillStyle = op.c2 ?? '#f3f1ea'; ctx.fillRect(0, 0, op.w, h); }
  draw();
  ctx.restore();
}

/** Halftone: dots (or a line screen) sized by darkness. */
export function replayHalftone(ctx, op) {
  const cell = op.w / op.gw, h = cell * op.gh;
  const lv = gridLevels(op);
  placed(ctx, op, h, () => {
    ctx.fillStyle = op.c;
    for (let y = 0; y < op.gh; y++) {
      for (let x = 0; x < op.gw; x++) {
        const l = lv[y * op.gw + x];
        if (!l) continue;
        if (op.sh === 'line') {
          const t = (cell * 0.95 * l) / 7;
          ctx.fillRect(x * cell, y * cell + (cell - t) / 2, cell + 0.4, t);
        } else {
          ctx.beginPath();
          ctx.arc((x + 0.5) * cell, (y + 0.5) * cell, cell * 0.58 * Math.sqrt(l / 7), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  });
}

/** ASCII: one monospace character per cell, denser characters for darker areas. */
export function replayAscii(ctx, op) {
  const cw = op.w / op.gw, ch = cw / CHAR_ASPECT, h = ch * op.gh;
  const lv = gridLevels(op);
  placed(ctx, op, h, () => {
    ctx.fillStyle = op.c;
    ctx.font = `${ch * 0.98}px "Share Tech Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = 0; y < op.gh; y++) {
      for (let x = 0; x < op.gw; x++) {
        const l = lv[y * op.gw + x];
        if (l) ctx.fillText(RAMP[l], (x + 0.5) * cw, (y + 0.5) * ch);
      }
    }
  });
}

// decoded photos, keyed by their JPEG data
const PHOTOS = new Map();
function remember(j, img) { PHOTOS.set(j, img); }
/** Decode any photos in these ops ahead of time (call before replaying a whole tape). */
export function preloadPhotos(ops) {
  return Promise.all(ops.filter((o) => o.t === 'ph' && !PHOTOS.has(o.j)).map((o) => new Promise((res) => {
    const img = new Image();
    img.onload = () => { PHOTOS.set(o.j, img); res(); };
    img.onerror = res;
    img.src = `data:image/jpeg;base64,${o.j}`;
  })));
}

export function replayPhoto(ctx, op, surface) {
  const img = PHOTOS.get(op.j);
  if (!img) { // not decoded yet: decode, then redraw the surface once
    preloadPhotos([op]).then(() => surface?.redraw?.());
    return;
  }
  const h = (op.w * op.bh) / op.bw;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high'; // a big photo shrunk onto the case stays smooth, not jaggy
  ctx.translate(op.x, op.y);
  ctx.rotate(((op.a ?? 0) * Math.PI) / 180);
  ctx.drawImage(img, -op.w / 2, -h / 2, op.w, h);
  ctx.restore();
}

/** Build an op for any look at pt. */
export function makeLookOp(scan, pt, opts) {
  if (!scan) return null;
  const base = { x: Math.round(pt.x), y: Math.round(pt.y), w: Math.round(opts.scanSize) };
  if (opts.scanRotate) base.a = opts.scanRotate;
  if (scan.kind === 'bitmap') {
    const op = { t: 'im', ...base, bw: scan.bw, bh: scan.bh, p: scan.pal, d: pack(scan.idx, scan.pal.length) };
    op.ko = opts.scanKnockout ? scan.paperIndex : -1;
    return op;
  }
  if (scan.kind === 'grid') {
    const op = { t: scan.look, ...base, gw: scan.gw, gh: scan.gh, d: pack(scan.lv, 8), c: opts.color };
    if (opts.scanKnockout) op.ko = 1; else op.c2 = opts.color2;
    if (scan.look === 'ht' && opts.halftoneShape === 'line') op.sh = 'line';
    return op;
  }
  if (scan.kind === 'photo') return { t: 'ph', ...base, bw: scan.bw, bh: scan.bh, j: scan.j };
  return null;
}
