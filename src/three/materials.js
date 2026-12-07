// Materials for the jewel case and disc, plus the small procedural textures they use.
// All textures are drawn on canvases at startup, so nothing extra is downloaded.
import * as THREE from 'three';
import { mulberry32 } from '../lib/random.js';

/** Canvas helper: draw(ctx, size) then wrap as a non-colour (data) texture. */
function dataTexture(size, draw, { repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace; // these hold numbers, not colours
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// ---------- textures ----------

/** Fine scratches + a couple of fingerprint smudges, as a roughness map (green channel). */
function scratchRoughnessMap(seed = 7) {
  const r = mulberry32(seed);
  return dataTexture(512, (ctx, s) => {
    ctx.fillStyle = 'rgb(14,14,14)'; // base roughness ≈ 0.055
    ctx.fillRect(0, 0, s, s);
    // hairline scratches, mostly in one direction like real handling marks
    for (let i = 0; i < 260; i++) {
      const x = r() * s, y = r() * s, len = 10 + r() ** 3 * 160, a = -0.5 + r() * 0.5 + (r() < 0.25 ? Math.PI / 2 : 0);
      ctx.strokeStyle = `rgba(120,120,120,${0.08 + r() * 0.25})`;
      ctx.lineWidth = 0.5 + r() * 0.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
    }
    // fingerprint smudges: soft blobs of concentric ridges
    for (let f = 0; f < 3; f++) {
      const cx = r() * s, cy = r() * s, rad = 18 + r() * 22;
      for (let k = 0; k < 14; k++) {
        ctx.strokeStyle = `rgba(90,90,90,${0.05 + r() * 0.05})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(cx, cy, rad * (k / 14), rad * 1.3 * (k / 14), r(), 0, Math.PI * 2); ctx.stroke();
      }
    }
  }, { repeat: true });
}

/**
 * Anisotropy map for the disc's data side. Each texel points along the circle through it
 * (the groove direction), so highlights stretch into the radial "light bars" a real CD shows.
 * Encoding (three.js): R,G = direction in tangent space mapped to 0–255, B = strength.
 * Disc UVs are planar (u→+x, v→+y), so tangent space = the disc's own x/y.
 */
function grooveAnisotropyMap() {
  return dataTexture(256, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let py = 0; py < s; py++) {
      for (let px = 0; px < s; px++) {
        const x = (px + 0.5) / s * 2 - 1;
        const y = 1 - (py + 0.5) / s * 2; // canvas is flipped onto the texture (flipY)
        const len = Math.hypot(x, y) || 1;
        const tx = -y / len, ty = x / len; // tangential direction
        const i = (py * s + px) * 4;
        img.data[i] = (tx * 0.5 + 0.5) * 255;
        img.data[i + 1] = (ty * 0.5 + 0.5) * 255;
        img.data[i + 2] = 255;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

/** Radial iridescence thickness bands: slightly uneven rings, like the dye layer of a CD-R. */
function iridescenceRingsMap(seed = 3) {
  const r = mulberry32(seed);
  return dataTexture(512, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (let i = 0; i <= 24; i++) {
      const v = Math.round(110 + 90 * Math.sin(i * 0.9 + r() * 0.6) * (0.6 + r() * 0.4));
      g.addColorStop(i / 24, `rgb(${v},${v},${v})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

/** Soft round shadow for under the floating case. */
export function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ---------- materials ----------

const scratches = () => (scratchRoughnessMap.cached ??= scratchRoughnessMap());

/**
 * Clear jewel-case plastic.
 *  'physical' — real transmission (refracts what's behind it). Best look.
 *  'lite'     — plain alpha blending + clearcoat. Fallback if a browser renders transmission badly.
 */
export function clearPlastic(mode = 'physical', { tint = 0xffffff } = {}) {
  const common = {
    color: tint,
    roughness: 1, // the scratch map supplies the actual values (≈0.05 with scratches)
    roughnessMap: scratches(),
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.1,
    side: THREE.FrontSide,
  };
  if (mode === 'lite') {
    return new THREE.MeshPhysicalMaterial({ ...common, transparent: true, opacity: 0.12, depthWrite: false });
  }
  return new THREE.MeshPhysicalMaterial({
    ...common,
    transmission: 1,
    thickness: 0.03, // ≈ 2 mm of plastic
    ior: 1.49, // polystyrene
    attenuationColor: new THREE.Color(0xe8f1f4),
    attenuationDistance: 1.5,
    specularIntensity: 1,
  });
}

export function blackTrayPlastic() {
  return new THREE.MeshPhysicalMaterial({
    color: 0x141518, roughness: 0.42, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.5, envMapIntensity: 0.8,
    side: THREE.DoubleSide, // the GLB tray is single-sided; without this it vanishes from behind
  });
}

/** Placeholder paper for the existing cover plane until Phase 3 adds the real inserts. */
export function paperPlaceholder() {
  // double-sided: the GLB's cover plane faces into the case
  return new THREE.MeshStandardMaterial({ color: 0xdcdad4, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
}

/** The shiny data side: metal + thin-film iridescence + groove-direction anisotropy. */
export function discDataSide() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xdfe3e8,
    metalness: 1,
    roughness: 0.22,
    anisotropy: 0.9,
    anisotropyMap: grooveAnisotropyMap(),
    iridescence: 0.85,
    iridescenceIOR: 1.35,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 520,
    iridescenceThicknessMap: iridescenceRingsMap(),
    envMapIntensity: 1.5,
  });
}

/** Top (label) side: printable silvery-white lacquer. Phase 3 gives it a canvas texture. */
export function discLabelSide() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xf1f1ee, roughness: 0.62, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.55,
  });
}

/** The thin rim of the disc. */
export function discEdge() {
  return new THREE.MeshStandardMaterial({ color: 0xbfc5cc, roughness: 0.3, metalness: 0.8 });
}
