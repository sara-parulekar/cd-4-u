// 3D inside world modules. One fixed camera looks at the z = 0 plane; every frame each 3D
// object is placed so it sits inside its module's on-screen box. Because placement comes
// from the module's live screen rect, it stays aligned while you scroll, drag or resize.
//   'display' module → the jewel case (the existing case rig)
//   'boombox' module → the CD player (loaded on first use)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CAM_Z = 10;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The CD player (all numbers in the model's own space, read from tools/inspect-glb.mjs):
// the door Lid_LP hinges on its bottom front edge (y 0.101, z 0.43) and drops ~60° toward
// the viewer. Behind the door is the CD well (spindle at x 0.45, y 1.02, ⌀ ≈ 1.5): the body face is
// at z ≈ 0.62 and the window glass at 0.65–0.66 (measured by raycasting), so the disc sits in
// that gap, seen through the tinted window and hidden behind the door's opaque right side.
const DOOR_HINGE = V(0, 0.101, 0.43);
const SPINDLE = V(0.45, 1.02, 0.628);
const DISC_FIT = 1.5 / (2 * 0.935); // disc ⌀ in the player (model units) ÷ disc ⌀ in the case rig

function rigBoombox(model) {
  model.updateMatrixWorld(true);
  // The window is "TransparentMAT": metal 1 / rough 1 at 52 % opacity, which some GPUs render as
  // nearly opaque dark grey. Make it tinted acrylic instead, so the disc behind it always shows.
  model.traverse((o) => {
    if (o.isMesh && o.material?.name === 'TransparentMAT') {
      o.material.metalness = 0;
      o.material.roughness = 0.12;
      o.material.opacity = 0.42;
      o.material.depthWrite = false;
      o.material.needsUpdate = true;
      o.renderOrder = 10; // always last: over the disc and its shadow
    }
  });
  const lid = model.getObjectByName('Lid_LP');
  // the door's solid panel is drawn in the see-through pass, after the disc (renderOrder 5) and
  // before the glass (10), so it always covers the disc where it's in front of it (see playback.js)
  lid?.traverse((o) => {
    if (o.isMesh && o.material?.name !== 'TransparentMAT') {
      o.material = o.material.clone();
      o.material.transparent = true;
      o.material.opacity = 1;
      o.renderOrder = 5;
    }
  });
  const hinge = new THREE.Group();
  hinge.name = 'doorHinge';
  hinge.position.copy(DOOR_HINGE);
  model.add(hinge);
  hinge.updateMatrixWorld(true);
  if (lid) hinge.attach(lid); // keeps the door where it is, now turning about the hinge
  // buttons press straight down (worked out in each button's parent space)
  const press = (name) => {
    const node = model.getObjectByName(name);
    if (!node) return null;
    const a = node.getWorldPosition(new THREE.Vector3());
    const pa = node.parent.worldToLocal(a.clone());
    const pb = node.parent.worldToLocal(a.clone().add(V(0, -0.028, 0)));
    return { node, rest: node.position.clone(), delta: pb.sub(pa) };
  };
  const spindle = new THREE.Group();
  spindle.name = 'spindle';
  spindle.position.copy(SPINDLE);
  spindle.scale.setScalar(DISC_FIT);
  model.add(spindle);
  const wheel = model.getObjectByName('Vol_Wheel');
  return { hinge, spindle, wheel, wheelRest: wheel?.rotation.clone(), eject: press('Buttons_Eject_LP'), play: press('Button_PlayPause_NoSmooth') };
}
const BOOMBOX_URL = `${import.meta.env.BASE_URL}models/radio_cd_player.glb`;

export function createWorldStage3D({ stage, rig, view, world }) {
  const holders = {
    display: new THREE.Group(),
    boombox: new THREE.Group(),
  };
  holders.display.name = 'worldDisplay';
  holders.boombox.name = 'worldBoombox';
  const spin = { display: { yaw: 0.35, pitch: 0.08, v: 0 }, boombox: { yaw: -0.3, pitch: 0.06, v: 0 } };
  let active = false;
  let saved = null; // camera pose from Case mode
  let boombox = null;
  let boomboxLoading = null;
  // The Preview page puts the case and the player into its own frames instead of the page's
  // modules: rects(type) → { rect (screen px), fill } or null (not shown).
  let rects = null;

  function loadBoombox() {
    boomboxLoading ??= new GLTFLoader().loadAsync(BOOMBOX_URL).then((gltf) => {
      const model = gltf.scene;
      const parts = rigBoombox(model); // door hinge, buttons, a spindle for the disc
      // centre it on its body (antenna excluded) so it sits nicely in the box
      const body = model.getObjectByName('RadioBody_LP') ?? model;
      const box = new THREE.Box3().setFromObject(body);
      const c = box.getCenter(new THREE.Vector3());
      model.position.sub(c);
      const wrap = new THREE.Group();
      wrap.add(model);
      wrap.userData.size = box.getSize(new THREE.Vector3());
      wrap.userData.parts = parts;
      boombox = wrap;
      holders.boombox.add(wrap);
      return wrap;
    }).catch((e) => { console.warn('boombox failed to load', e); });
    return boomboxLoading;
  }

  /** Screen px → world units at z = 0, for the current camera and canvas. */
  function toWorld(px, py) {
    const r = stage.renderer.domElement.getBoundingClientRect(); // the canvas may not start at the window's corner
    const vis = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(stage.camera.fov / 2));
    const k = vis / r.height;
    return { x: (px - r.left - r.width / 2) * k, y: -(py - r.top - r.height / 2) * k, k };
  }

  function place(type, objSize) {
    const holder = holders[type];
    let rect, fillOverride = null;
    if (rects) { const r = rects(type); rect = r?.rect; fillOverride = r?.fill ?? null; }
    else { const mod = world.modules.find((m) => m.type === type); rect = mod && view.bodyRect(mod.id); }
    if (!rect || rect.width < 4 || !objSize) { holder.visible = false; return; }
    const { x, y, k } = toWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
    holder.visible = true;
    // an open case is wider (the lid swings out to the left): fit that, and keep it centred
    const open = type === 'display' ? Math.min(1, rig.lidDeg / 90) : 0;
    const w = objSize.x * (1 + 0.75 * open);
    const fill = fillOverride ?? (type === 'display' ? 0.9 : 0.8); // the case a little larger, so its disc reads at the player's scale
    const s = Math.min((rect.width * fill * k) / w, (rect.height * fill * k) / objSize.y);
    holder.position.set(x + (objSize.x * 0.6 * open * s) / 2, y, 0);
    holder.scale.setScalar(s);
    const sp = spin[type];
    // open: turn toward an open-book view, so the booklet and the tray both face the viewer
    holder.rotation.set(sp.pitch, sp.yaw - open * 0.8, 0);
  }

  // drag inside a 3D module to spin what's in it (with a little momentum)
  view.root.addEventListener('pointerdown', (e) => {
    const t = e.target.closest?.('.wm-stage3d');
    if (!t || e.button !== 0) return;
    const type = t.dataset.stage;
    const sp = spin[type];
    e.preventDefault();
    t.setPointerCapture(e.pointerId);
    let last = e.clientX, lastY = e.clientY, lastT = performance.now();
    const move = (ev) => {
      const dt = Math.max(1, performance.now() - lastT);
      const dx = ev.clientX - last;
      sp.yaw += dx * 0.012;
      sp.pitch = THREE.MathUtils.clamp(sp.pitch + (ev.clientY - lastY) * 0.006, -0.6, 0.6);
      sp.v = (dx * 0.012) / (dt / 1000);
      last = ev.clientX; lastY = ev.clientY; lastT = performance.now();
    };
    const up = () => { t.removeEventListener('pointermove', move); t.removeEventListener('pointerup', up); };
    t.addEventListener('pointermove', move);
    t.addEventListener('pointerup', up);
  });

  stage.onFrame((dt) => {
    if (!active) return;
    // hold the camera still (a Case-mode camera glide may still be finishing)
    stage.camera.position.set(0, 0, CAM_Z);
    stage.controls.target.set(0, 0, 0);
    stage.camera.lookAt(0, 0, 0);
    for (const sp of Object.values(spin)) { sp.yaw += sp.v * dt; sp.v *= Math.pow(0.04, dt); }
    place('display', CASE_SIZE);
    if (rects ? !!rects('boombox') : world.modules.some((m) => m.type === 'boombox')) {
      if (!boombox) loadBoombox();
      place('boombox', boombox?.userData.size);
    } else holders.boombox.visible = false;
  });

  // the case rig measures about 2.2 × 2.0 (lid wider than the base)
  const CASE_SIZE = new THREE.Vector3(2.3, 2.1, 0.2);

  return {
    get active() { return active; },
    /** Enter World mode: fixed camera, case into its module. */
    enter() {
      if (active) return;
      active = true;
      saved = { pos: stage.camera.position.clone(), target: stage.controls.target.clone(), enabled: stage.controls.enabled };
      stage.controls.enabled = false;
      stage.camera.clearViewOffset(); // Case mode shifts/zooms the view to sit between the panels
      stage.camera.zoom = 1;
      stage.camera.updateProjectionMatrix();
      stage.camera.position.set(0, 0, CAM_Z);
      stage.camera.lookAt(0, 0, 0);
      stage.controls.target.set(0, 0, 0);
      stage.scene.add(holders.display, holders.boombox);
      holders.display.add(rig.rig);
      rig.shadow.visible = false;
    },
    /** Back to Case mode: everything as it was. */
    exit() {
      if (!active) return;
      active = false;
      stage.scene.add(rig.rig);
      rig.rig.position.set(0, 0, 0);
      holders.display.removeFromParent();
      holders.boombox.removeFromParent();
      rig.shadow.visible = true;
      stage.camera.position.copy(saved.pos);
      stage.controls.target.copy(saved.target);
      stage.controls.enabled = saved.enabled;
      stage.controls.update();
    },
    holders,
    loadBoombox,
    /** fn(type) → { rect, fill } | null, or null for the page's own modules. */
    setRects(fn) { rects = fn; },
    toWorld,
    get usesRects() { return !!rects; },
    get boombox() { return boombox; },
    spin, // { display: { yaw, pitch, v }, boombox: … } (drag-to-spin state)
  };
}
