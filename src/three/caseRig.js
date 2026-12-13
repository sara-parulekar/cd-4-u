// The jewel case rig: loads the GLB, orients it, adds hinge pivots and a procedural disc,
// assigns materials, and exposes the animations (idle, open, eject, close).
//
// Scene graph (rig space: +Y up, +Z toward the camera, hinge on the left):
//
//   rig                      ← idle float/sway is applied here
//   ├─ model                 ← turns the GLB so its front faces +Z, centred on the tray
//   │   └─ GLB scene
//   │        └─ Case_Back_2  (base: tray, shell, hinge bar)
//   │             └─ lidPivot  ← sits on the hinge line; rotate .y to open
//   │                  └─ Case_Front_0 (lid shell + cover plane)
//   ├─ discDock              ← where the disc sits in the tray
//   │   └─ disc              ← moves during eject; disc.spin turns the platter
//   │        └─ platter       ← label / data side / hub / rim meshes
//   └─ shadow (sibling of rig, stays on the "floor")
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createTweener, ease, lerp } from '../lib/tween.js';
import * as M from './materials.js';

const MODEL_URL = `${import.meta.env.BASE_URL}models/case.glb`;

// Measured from the GLB in Phase 1 (GLB world units; 1 unit ≈ 64.2 mm):
const TRAY_CENTER = new THREE.Vector3(-0.1, 1.045, 0.539); // rosette centre; x = tray surface
const TRAY_SURFACE_X = -0.098; // where the disc rests
export const MM = 1 / 64.17; // millimetres → units

// Real CD dimensions (mm): 120 Ø, 15 Ø hole, clear hub to ~33 Ø, 1.2 thick
export const DISC = { outer: 60 * MM, hole: 7.5 * MM, hub: 16.5 * MM, thick: 1.2 * MM };

export const LID_OPEN_DEG = 115;

export async function createCaseRig(stage, { glass = 'physical' } = {}) {
  const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
  const glb = gltf.scene;

  // ---------- orientation: front (+X in the file) → +Z, tray centre → origin ----------
  const rig = new THREE.Group();
  rig.name = 'rig';
  const model = new THREE.Group();
  model.name = 'model';
  model.rotation.y = -Math.PI / 2; // file +X → +Z, file +Z (hinge side) → −X (left)
  const offset = new THREE.Group();
  offset.position.set(-TRAY_CENTER.x, -TRAY_CENTER.y, -TRAY_CENTER.z);
  offset.add(glb);
  model.add(offset);
  rig.add(model);
  stage.scene.add(rig);
  rig.updateMatrixWorld(true);

  const get = (name) => {
    const o = glb.getObjectByName(name);
    if (!o) throw new Error(`GLB is missing "${name}"`);
    return o;
  };
  const parts = {
    base: get('Case_Back_2'),
    tray: get('Object_4'),
    trayDetail: get('Object_8'),
    baseShell: get('Object_5'),
    hingeBar: get('Object_6'),
    lid: get('Case_Front_0'),
    lidShell: get('Object_10'),
    cover: get('Object_11'),
  };
  // not used: the invisible stray quad and the GLB's own photo-textured disc
  get('Object_7').visible = false;
  get('CD_1').visible = false;

  // ---------- lid hinge pivot ----------
  // The lid's origin already sits on the hinge; the hinge axis is the file's Y axis.
  const hingeWorld = parts.lid.getWorldPosition(new THREE.Vector3());
  const lidPivot = new THREE.Group();
  lidPivot.name = 'lidPivot';
  parts.base.add(lidPivot);
  lidPivot.position.copy(parts.base.worldToLocal(hingeWorld.clone()));
  lidPivot.updateMatrixWorld(true);
  lidPivot.attach(parts.lid);
  // The file was exported with the lid ~34° open. Measure that angle in the base's own frame
  // (its parents only translate), so that setLid(0) means flush closed.
  const zInBase = new THREE.Vector3(0, 0, 1).applyQuaternion(parts.lid.quaternion);
  const exportedOpenRad = Math.atan2(-zInBase.x, zInBase.z);
  const setLid = (deg) => { lidPivot.rotation.y = exportedOpenRad - THREE.MathUtils.degToRad(deg); };

  // ---------- procedural disc ----------
  const discDock = new THREE.Group();
  discDock.name = 'discDock';
  // tray surface in rig space: file x → rig z after the -90° turn
  discDock.position.set(0, 0, TRAY_SURFACE_X - TRAY_CENTER.x + DISC.thick / 2 + 0.002);
  rig.add(discDock);

  const disc = new THREE.Group();
  disc.name = 'disc';
  const platter = new THREE.Group();
  disc.add(platter);
  discDock.add(disc);

  const mats = {
    plastic: M.clearPlastic(glass),
    hingePlastic: M.clearPlastic(glass, { tint: 0xd4dbe0 }),
    tray: M.blackTrayPlastic(),
    data: M.discDataSide(),
    label: M.discLabelSide(),
    edge: M.discEdge(),
  };
  const seg = 128;
  const label = new THREE.Mesh(new THREE.RingGeometry(DISC.hub, DISC.outer - 0.6 * MM, seg, 1), mats.label);
  label.position.z = DISC.thick / 2;
  label.name = 'discLabel';
  const data = new THREE.Mesh(new THREE.RingGeometry(DISC.hub, DISC.outer, seg, 1), mats.data);
  data.rotation.x = Math.PI; // face −Z (the underside)
  data.position.z = -DISC.thick / 2;
  data.name = 'discData';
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
  const holeWall = new THREE.Mesh(holeGeo, mats.edge);
  holeWall.material = mats.edge.clone();
  holeWall.material.side = THREE.BackSide;
  platter.add(label, data, hubTop, hubBottom, rim, holeWall);
  // a white label "ring" printed just inside the hub, like most CDs
  const labelLine = new THREE.Mesh(new THREE.RingGeometry(DISC.hub + 1 * MM, DISC.hub + 1.6 * MM, 96, 1),
    new THREE.MeshBasicMaterial({ color: 0x9aa2ab }));
  labelLine.position.z = DISC.thick / 2 + 0.0004;
  platter.add(labelLine);

  // ---------- materials onto the GLB ----------
  parts.baseShell.material = mats.plastic;
  parts.lidShell.material = mats.plastic;
  parts.hingeBar.material = mats.hingePlastic;
  parts.tray.material = mats.tray;
  parts.trayDetail.material = mats.tray;
  parts.cover.visible = false; // replaced by our own insert planes (surfaces/build.js)

  const setGlass = (mode) => {
    const next = M.clearPlastic(mode);
    const nextHinge = M.clearPlastic(mode, { tint: 0xd4dbe0 });
    for (const mesh of [parts.baseShell, parts.lidShell, hubTop, hubBottom]) mesh.material = next;
    parts.hingeBar.material = nextHinge;
    mats.plastic.dispose(); mats.hingePlastic.dispose();
    mats.plastic = next; mats.hingePlastic = nextHinge;
  };

  // ---------- floor shadow ----------
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.4),
    new THREE.MeshBasicMaterial({ map: M.shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.55;
  stage.scene.add(shadow);

  // ---------- animation state ----------
  const tw = createTweener();
  const anim = {
    lidDeg: 0,
    discOut: false, // disc has left the tray
    flipped: false, // disc turned over to show its data side
    hold: false, // disc held still (no spin, no bob) for painting
    spinSpeed: 0, // radians/second of the platter
    idle: true,
    idleAmount: 1, // eased in/out when idle is toggled
    busy: false,
    away: false, // the disc has been handed to something else (the boombox in the friend's view)
  };
  setLid(0);

  const ejectTarget = new THREE.Vector3(2.15, 0.15, 0.9); // in front of and to the right of the case
  const liftZ = 0.3;

  // Actions queue up and run one after another, so rapid clicks never fight each other.
  let queue = Promise.resolve();
  let pending = 0;
  const run = (fn) => {
    pending++;
    anim.busy = true;
    const p = queue.then(fn).catch((e) => console.error(e)).finally(() => { if (--pending === 0) anim.busy = false; });
    queue = p;
    return p;
  };

  const tweenLid = (to, duration, e) => {
    const from = anim.lidDeg;
    return tw.tween({ duration, ease: e, onUpdate: (k) => { anim.lidDeg = lerp(from, to, k); setLid(anim.lidDeg); } });
  };
  const tweenSpin = (to, duration, e = ease.inOutSine) => {
    const from = anim.spinSpeed;
    return tw.tween({ duration, ease: e, onUpdate: (k) => { anim.spinSpeed = lerp(from, to, k); } });
  };
  /** Stop spinning and turn the label to the next upright position. */
  const settleSpin = async (duration = 0.6) => {
    anim.spinSpeed = 0;
    const turn = Math.PI * 2;
    const a0 = platter.rotation.z;
    const a1 = Math.floor(a0 / turn - 0.15) * turn; // the platter turns in the −z direction
    await tw.tween({ duration, ease: ease.outCubic, onUpdate: (k) => { platter.rotation.z = lerp(a0, a1, k); } });
    platter.rotation.z = 0;
  };

  // ---- building blocks (only call inside run) ----
  const steps = {
    async openLid() {
      if (anim.lidDeg >= LID_OPEN_DEG - 1) return;
      await tweenLid(Math.max(anim.lidDeg, 4), 0.12, ease.outCubic); // small "unlatch" pop
      await tweenLid(LID_OPEN_DEG, 1.0, (t) => ease.outBack(t, 0.9)); // swing with a gentle overshoot
    },
    async closeLid() {
      if (anim.lidDeg <= 0.5) return;
      await tweenLid(-1.5, 0.85, ease.inOutCubic);
      await tweenLid(0, 0.18, ease.outCubic); // soft snap
    },
    async ejectDisc() {
      if (anim.discOut) return;
      const start = disc.position.clone();
      const lifted = new THREE.Vector3(0, 0, liftZ);
      if (!anim.hold) tweenSpin(9, 1.4, ease.inCubic);
      await tw.tween({ duration: 0.6, ease: ease.outCubic, onUpdate: (k) => disc.position.lerpVectors(start, lifted, k) });
      // fly toward the camera on a slight arc, tilting into the turn
      await tw.tween({
        duration: 1.15, ease: ease.inOutCubic,
        onUpdate: (k) => {
          disc.position.lerpVectors(lifted, ejectTarget, k);
          disc.position.y += Math.sin(k * Math.PI) * 0.35;
          disc.rotation.y = Math.sin(k * Math.PI) * -0.45;
          disc.rotation.x = Math.sin(k * Math.PI) * 0.2 + (anim.flipped ? Math.PI : 0);
        },
      });
      anim.discOut = true;
      if (anim.hold) await settleSpin();
      else tweenSpin(1.1, 1.6);
    },
    async dockDisc() {
      if (!anim.discOut) return;
      if (anim.flipped) await steps.flip(false);
      const from = disc.position.clone();
      const lifted = new THREE.Vector3(0, 0, liftZ);
      tweenSpin(6, 0.5);
      await tw.tween({
        duration: 1.0, ease: ease.inOutCubic,
        onUpdate: (k) => {
          disc.position.lerpVectors(from, lifted, k);
          disc.position.y += Math.sin(k * Math.PI) * 0.25;
          disc.rotation.y = Math.sin(k * Math.PI) * 0.35;
        },
      });
      // spin down so the label rests upright, and settle into the tray
      anim.spinSpeed = 0;
      const turn = Math.PI * 2;
      const a0 = platter.rotation.z;
      const a1 = Math.floor(a0 / turn - 0.35) * turn;
      await tw.tween({
        duration: 0.75, ease: ease.outCubic,
        onUpdate: (k) => {
          platter.rotation.z = lerp(a0, a1, k);
          disc.position.z = lerp(liftZ, 0, ease.inOutCubic(k));
        },
      });
      platter.rotation.z = 0;
      disc.position.set(0, 0, 0);
      disc.rotation.set(0, 0, 0);
      anim.discOut = false;
    },
    /** Turn the floating disc over (about its horizontal axis, so artwork stays upright). */
    async flip(on) {
      if (!anim.discOut || anim.flipped === on) return;
      const from = disc.rotation.x, to = on ? Math.PI : 0;
      await tw.tween({ duration: 0.7, ease: ease.inOutCubic, onUpdate: (k) => { disc.rotation.x = lerp(from, to, k); } });
      anim.flipped = on;
    },
  };

  const actions = {
    open: () => run(() => steps.openLid()),
    eject: () => run(async () => { await steps.openLid(); await steps.ejectDisc(); }),
    close: () => run(async () => { await steps.dockDisc(); await steps.closeLid(); }),
    /** Get the case into a pose: 'closed' | 'open' (disc in tray) | 'ejected'. */
    ensure: (state, { flipped = false } = {}) => run(async () => {
      if (state === 'closed') { await steps.dockDisc(); await steps.closeLid(); }
      if (state === 'open') { await steps.dockDisc(); await steps.openLid(); }
      // just the lid (the disc is elsewhere, e.g. in the Preview page's player)
      if (state === 'lid-open') await steps.openLid();
      if (state === 'lid-closed') await steps.closeLid();
      if (state === 'ejected') { await steps.openLid(); await steps.ejectDisc(); await steps.flip(flipped); }
    }),
    /** Hold the disc still for painting (true) or let it spin again (false). */
    hold: (on) => run(async () => {
      if (anim.hold === on) return;
      anim.hold = on;
      if (!anim.discOut) return;
      if (on) await settleSpin();
      else tweenSpin(1.1, 1.2);
    }),
  };

  // ---------- per-frame update ----------
  const baseY = 0;
  stage.onFrame((dt, t) => {
    tw.update(dt);
    const sdt = dt * tw.speed;
    // idle float + slow sway (eased in/out when toggled)
    anim.idleAmount += ((anim.idle ? 1 : 0) - anim.idleAmount) * Math.min(1, sdt * 2);
    const a = anim.idleAmount;
    rig.position.y = baseY + Math.sin(t * 0.9) * 0.06 * a;
    rig.rotation.y = Math.sin(t * 0.23) * 0.42 * a;
    rig.rotation.x = Math.sin(t * 0.41 + 1) * 0.05 * a;
    rig.rotation.z = Math.sin(t * 0.33 + 2) * 0.025 * a;
    // disc spin + gentle bob while floating out of the case
    // (not while the disc is held for painting: an eject's spin-up that's still easing in mustn't win)
    if (anim.hold && !anim.away) anim.spinSpeed = 0;
    else platter.rotation.z -= anim.spinSpeed * sdt;
    if (anim.discOut && !anim.away && !anim.hold && !anim.busy) disc.position.y = ejectTarget.y + Math.sin(t * 1.3) * 0.04;
    // shadow follows the float
    shadow.position.x = rig.position.x;
    const lift = rig.position.y - baseY;
    shadow.material.opacity = 0.85 - lift * 2;
    shadow.scale.setScalar(1 + lift * 0.6);
  });

  return {
    rig, model, glb, parts, disc, platter, lidPivot, discDock, mats, shadow, tweener: tw,
    surfaces: { discLabel: label, discData: data },
    get state() { return anim.discOut ? 'ejected' : anim.lidDeg > 1 ? 'open' : 'closed'; },
    get flipped() { return anim.flipped; },
    ejectTarget,
    get busy() { return anim.busy; },
    get lidDeg() { return anim.lidDeg; },
    setIdle(on) { anim.idle = on; },
    /** Hand the disc to someone else (it keeps its place in the scene graph until they move it). */
    releaseDisc() { anim.away = true; anim.discOut = true; anim.spinSpeed = 0; return disc; },
    get discAway() { return anim.away; },
    /** Put the disc straight back in the tray (no animation). */
    takeBackDisc() {
      discDock.add(disc);
      disc.position.set(0, 0, 0);
      disc.rotation.set(0, 0, 0);
      disc.scale.setScalar(1);
      platter.rotation.z = 0;
      anim.away = false; anim.discOut = false; anim.flipped = false; anim.spinSpeed = 0;
    },
    setGlass,
    setSpeed(s) { tw.speed = s; },
    ...actions,
  };
}
