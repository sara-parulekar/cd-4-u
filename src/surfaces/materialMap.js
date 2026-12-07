// Material maps: what each pixel of a surface is MADE of, not just its colour.
//
// Every surface (except the disc's metal underside) has a half-resolution material canvas,
// packed the way three.js reads it:
//   R = height (bumps → normal map)   G = roughness   B = metalness
// Ops draw in surface coordinates; the material context is pre-scaled to match.
// A normal map is derived from the height channel whenever the surface changes.
// Nothing here is stored in the tape: it is all rebuilt from the ops on replay.

export const PAPER = [0, 217, 0]; // flat, rough, not metal
export const CHROME_FLAT = [0, 20, 255]; // flat mirror

export const rgb = ([r, g, b]) => `rgb(${r},${g},${b})`;

/** Create the material + normal canvases for a surface. */
export function createMaterialLayer(w, h) {
  const mw = Math.max(1, Math.ceil(w / 2)), mh = Math.max(1, Math.ceil(h / 2));
  const mat = document.createElement('canvas');
  mat.width = mw; mat.height = mh;
  const mctx = mat.getContext('2d', { willReadFrequently: true });
  mctx.setTransform(mw / w, 0, 0, mh / h, 0, 0); // draw in surface coordinates
  const normal = document.createElement('canvas');
  normal.width = mw; normal.height = mh;
  const scratch = document.createElement('canvas');
  scratch.width = mw; scratch.height = mh;
  const sctx = scratch.getContext('2d');
  // holo foil: R = iridescence amount, G = film thickness (varies across the surface → rainbow bands)
  const holo = document.createElement('canvas');
  holo.width = mw; holo.height = mh;
  const hctx = holo.getContext('2d', { willReadFrequently: true });
  hctx.setTransform(mw / w, 0, 0, mh / h, 0, 0);
  return { mat, mctx, normal, scratch, sctx, holo, hctx, mw, mh, data: null, normals: null, holoData: null, holoUsed: false };
}

/** Coverage mask of drawFn on the scratch canvas, tinted with fillStyle. Returns the scratch canvas. */
function mask(layer, drawFn, fillStyle) {
  const { sctx, scratch, mctx, mw, mh } = layer;
  sctx.save();
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1;
  sctx.clearRect(0, 0, mw, mh);
  sctx.setTransform(mctx.getTransform());
  drawFn(sctx);
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = 'source-in';
  sctx.globalAlpha = 1;
  sctx.fillStyle = fillStyle;
  sctx.fillRect(0, 0, mw, mh);
  sctx.restore();
  return scratch;
}

/** Foil goes on wherever drawFn paints. */
export function stampHolo(layer, drawFn) {
  const { sctx, mw, mh, hctx } = layer;
  // thickness varies diagonally across the surface so the foil shows rainbow bands
  const g = sctx.createLinearGradient(0, 0, mw, mh);
  for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `rgb(255,${i % 2 ? 230 : 60},0)`);
  const m = mask(layer, drawFn, g);
  hctx.save();
  hctx.setTransform(1, 0, 0, 1, 0, 0);
  hctx.globalCompositeOperation = 'source-over';
  hctx.drawImage(m, 0, 0);
  hctx.restore();
  layer.holoUsed = true;
}

/** Ink/paint wipes foil underneath it. */
export function clearHolo(layer, drawFn) {
  if (!layer.holoUsed) return;
  const m = mask(layer, drawFn, '#000');
  const { hctx } = layer;
  hctx.save();
  hctx.setTransform(1, 0, 0, 1, 0, 0);
  hctx.globalCompositeOperation = 'destination-out';
  hctx.drawImage(m, 0, 0);
  hctx.restore();
}

/** Whole surface foil on/off (fills, clear). */
export function setHoloAll(layer, on) {
  const { hctx, mw, mh } = layer;
  hctx.save();
  hctx.setTransform(1, 0, 0, 1, 0, 0);
  hctx.clearRect(0, 0, mw, mh);
  if (on) {
    const g = hctx.createLinearGradient(0, 0, mw, mh);
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgb(255,${i % 2 ? 230 : 60},0)`);
    hctx.fillStyle = g;
    hctx.fillRect(0, 0, mw, mh);
    layer.holoUsed = true;
  }
  hctx.restore();
}

export function paintMaterial(layer, [r, g, b] = PAPER) {
  const { mctx, mw, mh } = layer;
  mctx.save();
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.globalCompositeOperation = 'source-over';
  mctx.globalAlpha = 1;
  mctx.fillStyle = `rgb(${r},${g},${b})`;
  mctx.fillRect(0, 0, mw, mh);
  mctx.restore();
}

/**
 * Stamp a material wherever an op paints. The op is drawn once more onto a scratch canvas,
 * whose coverage (alpha) becomes the mask: soft edges blend the materials softly.
 */
export function stampMaterial(layer, drawFn, material) {
  const m = mask(layer, drawFn, rgb(material));
  const { mctx } = layer;
  mctx.save();
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.globalCompositeOperation = 'source-over';
  mctx.globalAlpha = 1;
  mctx.drawImage(m, 0, 0);
  mctx.restore();
}

/**
 * Rebuild the normal map from the height channel (blur → Sobel). Also caches the raw
 * material pixels and normals for the flat editor's chrome shading.
 */
export function rebuildNormals(layer, strength = 3.2) {
  const { mctx, normal, mw, mh } = layer;
  const img = mctx.getImageData(0, 0, mw, mh);
  const d = img.data;
  const n = mw * mh;
  // height channel → float, then two separable box-blur passes to smooth stepped edges
  let hgt = new Float32Array(n);
  for (let i = 0; i < n; i++) hgt[i] = d[i * 4] / 255;
  hgt = boxBlur(hgt, mw, mh, 2);
  hgt = boxBlur(hgt, mw, mh, 1);
  const out = normal.getContext('2d').createImageData(mw, mh);
  const o = out.data;
  const normals = new Float32Array(n * 3);
  const H = (x, y) => hgt[Math.min(mh - 1, Math.max(0, y)) * mw + Math.min(mw - 1, Math.max(0, x))];
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const gx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
      const gy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
      // canvas y runs down; tangent-space +Y runs up the texture
      let nx = -gx * strength, ny = gy * strength, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = y * mw + x;
      normals[i * 3] = nx; normals[i * 3 + 1] = ny; normals[i * 3 + 2] = nz;
      o[i * 4] = (nx * 0.5 + 0.5) * 255;
      o[i * 4 + 1] = (ny * 0.5 + 0.5) * 255;
      o[i * 4 + 2] = (nz * 0.5 + 0.5) * 255;
      o[i * 4 + 3] = 255;
    }
  }
  normal.getContext('2d').putImageData(out, 0, 0);
  layer.data = d;
  layer.normals = normals;
  layer.holoData = layer.holoUsed ? layer.hctx.getImageData(0, 0, mw, mh).data : null;
  let metal = !!layer.holoData;
  for (let i = 2; !metal && i < d.length; i += 16) if (d[i] > 5) metal = true;
  layer.hasMetal = metal;
}

function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(src.length), dst = new Float32Array(src.length);
  const span = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += src[y * w + Math.min(w - 1, Math.max(0, x + k))];
      tmp[y * w + x] = s / span;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x];
      dst[y * w + x] = s / span;
    }
  }
  return dst;
}

// ---------- chrome shading without WebGL (flat editor, tile previews, disc underside) ----------

/**
 * A procedural studio environment, looked up by reflection direction:
 * bright sky above, a dark horizon band, a mid floor, and a hot light that follows `light`.
 * Returns brightness 0…~1.4.
 */
export function envLookup(rx, ry, rz, light = { x: 0.35, y: -0.45 }) {
  // ry > 0 is "up" here
  const horizon = 0.12 + light.y * 0.25;
  const t = ry - horizon;
  let v;
  if (t > 0) v = 0.62 + 0.38 * Math.min(1, t * 2.2); // sky
  else v = 0.42 - 0.12 * Math.min(1, -t * 3); // floor
  v -= 0.5 * Math.exp(-((t / 0.06) ** 2)); // dark horizon band
  v += 0.25 * Math.exp(-(((rx - light.x * 0.8) / 0.12) ** 2)) * (ry > -0.2 ? 1 : 0.3); // tall light strip
  // hot specular spot
  const lx = light.x, ly = -light.y, lz = 0.85;
  const ll = Math.hypot(lx, ly, lz);
  const dot = (rx * lx + ry * ly + rz * lz) / ll;
  v += Math.pow(Math.max(0, dot), 60) * 1.1;
  return Math.max(0.05, v);
}

/**
 * Shade metal pixels of an RGBA buffer (w×h, surface-space mapping via sx, sy) using the
 * material layer's normals. Non-metal pixels are left alone.
 */
export function shadeMetal(pixels, w, h, layer, light) {
  if (!layer?.normals) return;
  const { mw, mh, data, normals } = layer;
  for (let y = 0; y < h; y++) {
    const my = Math.min(mh - 1, Math.floor((y / h) * mh));
    for (let x = 0; x < w; x++) {
      const mx = Math.min(mw - 1, Math.floor((x / w) * mw));
      const mi = my * mw + mx;
      const metal = data[mi * 4 + 2] / 255;
      const foil = layer.holoData ? layer.holoData[mi * 4 + 3] / 255 * (layer.holoData[mi * 4] / 255) : 0;
      if (metal < 0.02 && foil < 0.02) continue;
      // fake perspective so flat chrome still sweeps across the view
      const px = (x / w - 0.5) * 0.35, py = (y / h - 0.5) * 0.35;
      const nx = normals[mi * 3] + px, ny = normals[mi * 3 + 1] - py, nz = normals[mi * 3 + 2];
      // reflect view (0,0,-1) about n
      const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
      const rough = data[mi * 4 + 1] / 255;
      const e = envLookup(rx, ry, rz, light) * (1 - rough * 0.5) + rough * 0.25;
      const i = (y * w + x) * 4;
      const k = Math.max(metal, foil);
      let tr = 1, tg = 1, tb = 1;
      if (foil > 0) {
        // thin-film rainbow: hue follows the reflection direction + film thickness
        const th = layer.holoData[mi * 4 + 1] / 255;
        const hue = (rx * 1.6 + ry * 1.1 + th * 2.2 + (light.x + light.y) * 1.5) * Math.PI;
        tr = 1 + foil * 0.55 * Math.cos(hue);
        tg = 1 + foil * 0.55 * Math.cos(hue - 2.09);
        tb = 1 + foil * 0.55 * Math.cos(hue + 2.09);
      }
      pixels[i] = pixels[i] * (1 - k) + Math.min(255, pixels[i] * e * tr) * k;
      pixels[i + 1] = pixels[i + 1] * (1 - k) + Math.min(255, pixels[i + 1] * e * tg) * k;
      pixels[i + 2] = pixels[i + 2] * (1 - k) + Math.min(255, pixels[i + 2] * e * tb) * k;
    }
  }
}
