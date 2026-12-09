// A standalone CD (the same disc as in the jewel case, built the same way) for the intro:
// iridescent data side, printed label side, clear hub, metal rim.
import * as THREE from 'three';
import * as M from './materials.js';
import { DISC, MM } from './caseRig.js';

/** The printed label: the cd 4 u logo (an image, when given) on white lacquer (drawn on a canvas). */
export function introLabelTexture(logo = null) {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2;
  const r = (mm) => (mm / 60) * (S / 2); // disc mm → canvas px (outer radius = 60 mm)
  // lacquer + a faint printed silver wash towards the rim
  const wash = g.createRadialGradient(cx, cx, r(17), cx, cx, r(60));
  wash.addColorStop(0, '#fbfbf9');
  wash.addColorStop(0.75, '#f2f3f2');
  wash.addColorStop(1, '#dfe3e7');
  g.fillStyle = wash;
  g.fillRect(0, 0, S, S);
  // thin rings, like a CD-R print
  g.strokeStyle = 'rgba(29,95,158,.55)';
  for (const [mm, w] of [[57.5, 3], [55.5, 1.2], [21, 1.2]]) { g.lineWidth = w; g.beginPath(); g.arc(cx, cx, r(mm), 0, Math.PI * 2); g.stroke(); }
  // brand: the cd 4 u logo across the top half
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (logo) {
    const w = r(62), hgt = (w * logo.naturalHeight) / logo.naturalWidth;
    g.drawImage(logo, cx - w / 2, cx - r(33) - hgt / 2, w, hgt);
  }
  // writing lines, like the ones you fill in with a marker
  g.strokeStyle = 'rgba(29,33,39,.25)';
  g.lineWidth = 2;
  for (const y of [28, 36]) { const half = Math.sqrt(r(52) ** 2 - r(y) ** 2) * 0.82; g.beginPath(); g.moveTo(cx - half, cx + r(y)); g.lineTo(cx + half, cx + r(y)); g.stroke(); }
  g.fillStyle = 'rgba(29,33,39,.55)';
  g.font = `${r(2.4)}px "Share Tech Mono", monospace`;
  g.fillText('TO:', cx - r(30), cx + r(25.5));
  g.fillText('FROM:', cx - r(29), cx + r(33.5));
  g.fillText('80 MIN  ·  700 MB  ·  RECORDABLE', cx, cx + r(46));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * The disc. Returns { group, platter } — spin the platter about z.
 * silver: both sides bare metal, no label. tint: colour for that metal (hex), with a bluer sheen
 * and a dark grey hub like the frame (the intro uses it to match the page).
 */
export function createDiscModel({ glass = 'physical', labelMap = null, silver = false, tint = null } = {}) {
  const mats = { data: M.discDataSide(), label: silver ? M.discDataSide() : M.discLabelSide(), edge: M.discEdge(), plastic: M.clearPlastic(glass) };
  if (tint != null) {
    for (const m of [mats.data, mats.label]) {
      m.color.setHex(tint);
      m.roughness = 0.2;
      m.iridescence = 0.25; // a faint sheen, mostly chrome
      m.iridescenceThicknessRange = [260, 330]; // thin film → cool blues
      m.envMapIntensity = 1.25;
    }
    mats.edge.color.setHex(0x3a4658);
    mats.plastic.dispose();
    mats.plastic = new THREE.MeshStandardMaterial({ color: 0x484848, metalness: 0.7, roughness: 0.3 }); // dark grey hub, like the frame
  }
  if (labelMap) { mats.label.map = labelMap; mats.label.needsUpdate = true; }
  const seg = 128;
  const group = new THREE.Group();
  const platter = new THREE.Group();
  group.add(platter);
  const label = new THREE.Mesh(new THREE.RingGeometry(DISC.hub, silver ? DISC.outer : DISC.outer - 0.6 * MM, seg, 1), mats.label);
  label.position.z = DISC.thick / 2;
  const data = new THREE.Mesh(new THREE.RingGeometry(DISC.hub, DISC.outer, seg, 1), mats.data);
  data.rotation.x = Math.PI;
  data.position.z = -DISC.thick / 2;
  const hubTop = new THREE.Mesh(new THREE.RingGeometry(DISC.hole, DISC.hub, 64, 1), mats.plastic);
  hubTop.position.z = DISC.thick / 2;
  const hubBottom = hubTop.clone();
  hubBottom.rotation.x = Math.PI;
  hubBottom.position.z = -DISC.thick / 2;
  const rimGeo = new THREE.CylinderGeometry(DISC.outer, DISC.outer, DISC.thick, seg, 1, true);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, mats.edge);
  const holeGeo = new THREE.CylinderGeometry(DISC.hole, DISC.hole, DISC.thick, 48, 1, true);
  holeGeo.rotateX(Math.PI / 2);
  const holeMat = mats.edge.clone();
  holeMat.side = THREE.BackSide;
  const holeWall = new THREE.Mesh(holeGeo, holeMat);
  platter.add(label, data, hubTop, hubBottom, rim, holeWall);
  return {
    group, platter, radius: DISC.outer,
    /**
     * Restyle both faces. look: { map (texture or null), color, metalness, roughness, iridescence }.
     * The intro uses it for Sara's background art and the shuffle button's colours.
     */
    setFace(look) {
      for (const m of [mats.data, mats.label]) {
        m.map = look.map ?? null;
        m.color.setHex(look.color ?? 0xffffff);
        m.metalness = look.metalness ?? 1;
        m.roughness = look.roughness ?? 0.2;
        m.iridescence = look.iridescence ?? 0;
        m.needsUpdate = true;
      }
    },
    dispose() {
      group.traverse((o) => { o.geometry?.dispose(); });
      for (const m of [mats.data, mats.label]) m.map = null; // face art belongs to the caller
      for (const m of [...Object.values(mats), holeMat]) { m.map?.dispose(); m.dispose(); }
    },
  };
}
