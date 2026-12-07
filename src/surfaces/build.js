// Builds every decoratable surface onto the case rig:
// thin paper planes with clean 0–1 UVs placed just inside the plastic, plus the disc's
// label and data sides, each backed by its own canvas texture. Also the tray material presets.
import * as THREE from 'three';
import { SURFACE_DEFS } from './defs.js';
import { Surface } from './surface.js';
import * as M from '../three/materials.js';

/**
 * A plane whose +X / +Y axes point along xAxis / yAxis (in the parent's space).
 * PlaneGeometry's UVs are already clean: u runs along +X, v along +Y.
 */
function orientedPlane(w, h, xAxis, yAxis, pos, material) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
  mesh.position.copy(pos);
  return mesh;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/**
 * A printed surface: colour from the canvas, plus roughness / metalness / bumps from the
 * surface's material layer. Paper gets a little self-light from its own print so dark artwork
 * keeps its contrast under the plastic; that self-light is switched off wherever the material
 * is metal, so chrome only shows real reflections of the environment.
 */
export function surfaceMaterial(surface, { clearcoat = 0 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    map: surface.texture,
    color: 0xd8d8d8,
    emissive: 0xffffff, emissiveMap: surface.texture, emissiveIntensity: 0.32,
    roughness: 1, metalness: 1, // the material map supplies the real values per pixel
    roughnessMap: surface.matTexture, metalnessMap: surface.matTexture,
    normalMap: surface.normalTexture, normalScale: new THREE.Vector2(1.4, 1.4),
    envMapIntensity: 1.0,
    clearcoat, clearcoatRoughness: 0.3,
    // holo foil: iridescence only where the foil mask says so
    iridescence: 1, iridescenceIOR: 1.35, iridescenceThicknessMinimum: 120, iridescenceThicknessMaximum: 720,
    iridescenceMap: surface.holoTexture, iridescenceThicknessMap: surface.holoTexture,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= ( 1.0 - metalnessFactor ); // metal: reflections only',
    );
  };
  m.customProgramCacheKey = () => 'surface-paper-v2';
  return m;
}

export function buildSurfaces(stage, rig, { painting = () => false } = {}) {
  const anisotropy = Math.min(8, stage.renderer.capabilities.getMaxAnisotropy());
  const surfaces = new Map();
  for (const def of SURFACE_DEFS) if (def.kind !== 'material') surfaces.set(def.id, new Surface(def, { anisotropy }));
  const S = (id) => surfaces.get(id);
  const meshes = new Map(); // mesh → surface id

  // ---- inserts inside the lid (lid's own frame; numbers measured from the GLB) ----
  // Lid frame: −Z runs from the hinge to the opening edge, −X is "up", +Y faces out.
  // The old cover plane sat at y = 0.048 spanning x ±0.992, z −2.192…−0.199.
  const front = orientedPlane(1.993, 1.984, V(0, 0, -1), V(-1, 0, 0), V(0, 0.0462, -1.1955), surfaceMaterial(S('front')));
  const inside = orientedPlane(1.993, 1.984, V(0, 0, 1), V(-1, 0, 0), V(0, 0.0436, -1.1955), surfaceMaterial(S('inside')));
  rig.parts.lid.add(front, inside);

  // ---- tray card + spines (rig space: +Z toward the camera, case back at z −0.054) ----
  const back = orientedPlane(1.88, 1.84, V(-1, 0, 0), V(0, 1, 0), V(-0.001, 0, -0.04), surfaceMaterial(S('back')));
  // spines run top→bottom (canvas left = top), letters face the viewer's right, like real spines
  const spineR = orientedPlane(1.84, 0.082, V(0, -1, 0), V(0, 0, -1), V(1.0015, 0, -0.011), surfaceMaterial(S('spineR')));
  const spineL = orientedPlane(1.84, 0.082, V(0, -1, 0), V(0, 0, 1), V(-1.0035, 0, -0.011), surfaceMaterial(S('spineL')));
  rig.rig.add(back, spineR, spineL);

  // ---- disc: label (top) and data side (underneath) already exist on the rig ----
  const { discLabel, discData } = rig.surfaces;
  discLabel.material.dispose();
  discLabel.material = surfaceMaterial(S('disc'), { clearcoat: 0.25 });
  discData.material.map = S('under').texture; // multiplies the metal: ink tints the rainbow
  discData.material.needsUpdate = true;

  meshes.set(front, 'front');
  meshes.set(inside, 'inside');
  meshes.set(back, 'back');
  meshes.set(spineR, 'spineR');
  meshes.set(spineL, 'spineL');
  meshes.set(discLabel, 'disc');
  meshes.set(discData, 'under');
  meshes.set(rig.parts.tray, 'tray');
  meshes.set(rig.parts.trayDetail, 'tray');

  // things that block the pointer (clear plastic is deliberately not here)
  const occluders = [...rig.platter.children.filter((m) => m !== discLabel && m !== discData)];

  // re-upload textures once per frame, only for surfaces that changed
  stage.onFrame(() => {
    for (const s of surfaces.values()) {
      if (s.dirty) { s.texture.needsUpdate = true; s.dirty = false; }
      if (!painting()) s.flushMaterial(); // normals rebuild after a stroke, not during it
    }
  });

  return { surfaces, meshes, occluders, inserts: { front, inside, back, spineL, spineR } };
}

// ---------- tray material presets ----------
export const TRAY_PRESETS = [
  { id: 'black', label: 'Black', swatch: '#141518' },
  { id: 'clear', label: 'Clear', swatch: '#e8f0f3' },
  { id: 'smoke', label: 'Smoke', swatch: '#5b6168' },
  { id: 'white', label: 'White', swatch: '#f1f1ee' },
  { id: 'ice', label: 'Ice', swatch: '#a9d8f5' },
  { id: 'mint', label: 'Mint', swatch: '#a6e8c4' },
  { id: 'chrome', label: 'Chrome', swatch: '#c9cfd6' },
];

export function trayMaterial(id, glass = 'physical') {
  const opaque = (color, extra = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.4, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.4, side: THREE.DoubleSide, ...extra });
  switch (id) {
    case 'clear': return M.clearPlastic(glass, { tint: 0xf2f7f9 });
    case 'smoke': { const m = M.clearPlastic(glass, { tint: 0x6b7178 }); if (glass === 'lite') m.opacity = 0.55; return m; }
    case 'ice': { const m = M.clearPlastic(glass, { tint: 0x9fd2f2 }); if (glass === 'lite') m.opacity = 0.45; return m; }
    case 'white': return opaque(0xf1f1ee, { roughness: 0.5 });
    case 'mint': return opaque(0xa6e8c4, { roughness: 0.35 });
    case 'chrome': return opaque(0xd5dae0, { metalness: 1, roughness: 0.16 });
    default: return M.blackTrayPlastic();
  }
}

export function setTray(rig, id, glass) {
  const m = trayMaterial(id, glass);
  for (const part of [rig.parts.tray, rig.parts.trayDetail]) {
    if (part.material !== m) part.material.dispose?.();
    part.material = m;
  }
}
