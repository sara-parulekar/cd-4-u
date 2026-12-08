// The intro screen: Sara's media player (pages/introPlayer.js) with a real 3D silver disc in its round recess.
//  - the big dial starts a new mixtape
//  - the continue bar and the small round button open the unsent mixtape (dim when there isn't one)
//  - the three small buttons at the top spin the disc three different ways
//  - dragging the disc spins it by hand
//
// The disc is drawn by the app's one three.js stage (no second WebGL context): while the
// intro is up the canvas sits between the player's back layer (background + body) and its
// front layer (buttons), the camera only sees the intro layer, and the disc is placed over the
// drag area in the round recess.
import { h } from '../ui/components.js';
import { createDiscModel } from '../three/discModel.js';
import { buildPlayer, introAsset } from './introPlayer.js';
import { ease } from '../lib/tween.js';
import '../styles/intro-player.css';

const LAYER = 7; // camera layer for the intro disc (the case lives on layer 0)
const CAM_Z = 6.4;
const TAU = Math.PI * 2;
const REST_PITCH = 0; // face-on, sitting in the round recess

export function mountIntro({ draft, stage, glass }) {
  let resolve;
  const choice = new Promise((r) => { resolve = r; });
  const player = buildPlayer({ draft });
  const { dial, spins, cont, spot } = player;
  const bg = h('div', { class: 'intro-bg intro-bg--player', 'aria-hidden': 'true' }, player.back);
  const el = h('div', { class: 'intro intro--3d intro--player', role: 'dialog', 'aria-label': 'cd-r 4 u' }, player.front);
  document.body.append(bg, el);
  document.body.classList.add('intro-on');

  // dial + continue work once the editor has loaded (ready())
  dial.disabled = true;
  for (const b of cont) b.disabled = true;
  dial.addEventListener('click', () => resolve('new'));
  if (draft) for (const b of cont) b.addEventListener('click', () => resolve('continue'));

  // ---------- the 3D disc ----------
  const { THREE, camera, controls } = stage;
  const disc = createDiscModel({ glass, silver: true, tint: 0x7c93ba }); // silver-blue on both sides, no label
  // both faces carry the page's background art (public/intro/disc.jpg); until it loads, plain silver-blue
  new THREE.TextureLoader().load(introAsset('disc.jpg'), (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    disc.setFaceMap(tex);
  });
  disc.group.traverse((o) => o.layers.set(LAYER));
  stage.scene.add(disc.group);
  const savedLayers = camera.layers.mask;
  camera.layers.set(LAYER);
  controls.enabled = false;

  // orientation: drag turns the whole disc; left alone it settles face-on in the recess
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let yaw = 0, pitch = REST_PITCH, vYaw = 0, vPitch = 0;
  const IDLE = 0;
  let dragging = false, last = null;
  spot.addEventListener('pointerdown', (e) => {
    endTrick();
    dragging = true;
    last = { x: e.clientX, y: e.clientY, t: performance.now() };
    spot.setPointerCapture(e.pointerId);
    spot.classList.add('is-dragging');
  });
  spot.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const now = performance.now();
    const dt = Math.max(1, now - last.t) / 1000;
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    yaw += dx * 0.012;
    pitch = Math.max(-1.2, Math.min(1.2, pitch + dy * 0.008));
    vYaw = (dx * 0.012) / dt;
    vPitch = (dy * 0.008) / dt;
    last = { x: e.clientX, y: e.clientY, t: now };
  });
  const up = () => { dragging = false; spot.classList.remove('is-dragging'); };
  spot.addEventListener('pointerup', up);
  spot.addEventListener('pointercancel', up);

  // ---------- the three spins ----------
  // spin:   spins round fast like a coin on a table, then slows down
  // flip:   tumbles end over end twice
  // wobble: rocks around its rim like a coin settling on a table
  const TRICKS = { spin: 2.4, flip: 1.5, wobble: 3.2 }; // seconds
  let trick = null; // { kind, t, yaw0, pitch0 }
  let roll = 0; // extra tilt for the wobble
  function startTrick(kind) {
    if (reduce) return;
    endTrick();
    trick = { kind, t: 0, yaw0: yaw, pitch0: pitch };
  }
  function endTrick() {
    if (!trick) return;
    // keep angles small so the settle-back doesn't unwind whole turns
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    pitch = Math.atan2(Math.sin(pitch), Math.cos(pitch));
    if (Math.abs(pitch) > Math.PI / 2) { pitch -= Math.sign(pitch) * Math.PI; yaw += Math.PI; } // same look, upright
    roll = 0;
    trick = null;
  }
  for (const { kind, el: b } of spins) b.addEventListener('click', () => startTrick(kind));

  function runTrick(dt) {
    trick.t += dt;
    const { kind, t } = trick;
    const k = Math.min(1, t / TRICKS[kind]);
    if (kind === 'spin') {
      // four turns round the vertical axis, fast then slowing
      yaw = trick.yaw0 + ease.outCubic(k) * 4 * TAU;
      pitch = trick.pitch0 * (1 - k);
    } else if (kind === 'flip') {
      pitch = trick.pitch0 + ease.inOutCubic(k) * 2 * TAU;
      yaw += 0.2 * dt;
    } else if (kind === 'wobble') {
      // tilt shrinks while it rocks faster and faster, then settles flat-ish
      const tilt = 0.75 * (1 - k) ** 1.6;
      const phase = 3 * t + 9 * t * t / TRICKS.wobble;
      pitch = REST_PITCH + tilt * Math.cos(phase);
      roll = tilt * Math.sin(phase);
    }
    if (k >= 1) { endTrick(); vYaw = IDLE; vPitch = 0; }
  }

  const frame = (dt, t) => {
    // the camera only looks at the intro while it's up
    camera.position.set(0, 0, CAM_Z);
    camera.lookAt(0, 0, 0);
    camera.clearViewOffset();
    if (camera.zoom !== 1) { camera.zoom = 1; camera.updateProjectionMatrix(); }
    controls.target.set(0, 0, 0);
    // place + size the disc over the drag area in the recess. The disc stays at the origin and
    // the view is shifted instead, so the camera looks straight at it (seen off to the side, its
    // perspective made it look off-centre in the round recess).
    const r = spot.getBoundingClientRect();
    const cr = stage.renderer.domElement.getBoundingClientRect();
    if (r.width && cr.height) {
      const vis = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const k = vis / cr.height; // world units per css px
      const sx = r.left + r.width / 2 - cr.left, sy = r.top + r.height / 2 - cr.top;
      camera.setViewOffset(cr.width, cr.height, cr.width / 2 - sx, cr.height / 2 - sy, cr.width, cr.height);
      disc.group.position.set(0, 0, 0);
      disc.group.scale.setScalar((Math.min(r.width, r.height) * k * 0.5) / disc.radius);
    }
    if (trick && !dragging) runTrick(dt);
    else if (!dragging) {
      // momentum → back to the idle turn
      vYaw *= Math.exp(-dt * 3);
      vPitch *= Math.exp(-dt * 3);
      yaw += vYaw * dt;
      pitch += vPitch * dt;
      // settle back face-on (either side: both are silver)
      const yawRest = Math.round(yaw / Math.PI) * Math.PI;
      yaw += (yawRest - yaw) * Math.min(1, dt * 1.4);
      pitch += (REST_PITCH - pitch) * Math.min(1, dt * 1.4);
    }
    const sway = reduce || trick || dragging ? 0 : 1; // a slight tilt so the reflections move
    disc.group.rotation.set(pitch + sway * 0.07 * Math.sin(t * 0.5), yaw + sway * 0.07 * Math.sin(t * 0.37), roll);
    disc.platter.rotation.z -= dt * (reduce ? 0 : 0.6); // the disc turning on its own axis
  };
  let off = stage.onFrame(frame);

  function close() {
    off();
    stage.scene.remove(disc.group);
    disc.dispose();
    camera.layers.mask = savedLayers;
    camera.clearViewOffset();
    controls.enabled = true;
    document.body.classList.remove('intro-on');
    el.classList.add('intro--out');
    bg.classList.add('intro--out');
    setTimeout(() => { el.remove(); bg.remove(); }, 450);
  }

  return {
    choice,
    /** The editor has loaded: buttons work now. Re-register the frame callback so it runs after the editor's. */
    ready() {
      off(); off = stage.onFrame(frame);
      dial.disabled = false;
      for (const b of cont) b.disabled = false;
      dial.focus({ focusVisible: false });
    },
    close,
  };
}
