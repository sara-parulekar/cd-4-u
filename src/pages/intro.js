// The intro screen: Sara's media player (pages/introPlayer.js) with a real 3D disc in its round recess.
//  - the left pill shuffles the disc's face: Sara's blue art, light blue, silver, dark grey
//  - the right droplet ejects the disc (it rises out of the circle and flies to the open blue on the
//    left, above the about bubble) and loads it back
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
  const { dial, spins, cont, spot, shuffle, eject } = player;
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
  // the four faces the left pill cycles through
  const LOOKS = [
    { name: 'blue', map: null, color: 0xffffff, metalness: 0.55, roughness: 0.28, iridescence: 0.12 }, // Sara's background art
    { name: 'light blue', color: 0x2f7fc4, metalness: 0.7, roughness: 0.26, iridescence: 0.15 },       // like the lit buttons
    { name: 'silver', color: 0xdfe3e8, metalness: 1, roughness: 0.2, iridescence: 0.45 },
    { name: 'dark grey', color: 0x3b3e44, metalness: 0.85, roughness: 0.3, iridescence: 0.08 },
  ];
  let lookIndex = 0;
  let faceTex = null;
  new THREE.TextureLoader().load(introAsset('disc.jpg'), (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    faceTex = tex;
    LOOKS[0].map = tex;
    if (lookIndex === 0) disc.setFace(LOOKS[0]);
  });
  shuffle.addEventListener('click', () => {
    lookIndex = (lookIndex + 1) % LOOKS.length;
    disc.setFace(LOOKS[lookIndex]);
    const label = `Disc: ${LOOKS[lookIndex].name} (press for the next one)`;
    shuffle.title = label; shuffle.setAttribute('aria-label', label);
  });

  // eject: the disc rises out of the circle and flies to the open blue on the left; loading reverses it.
  // The path is a curve in artboard units (Asset 19, 1366 × 726), measured from the circle's centre
  // (566, 358): up out of the top of the circle, then over and down to (175, 300).
  let ejected = false, slide = 0, slideFrom = 0, slideT = 1;
  const SLIDE_TIME = 1.1;
  const PATH = { c: [-70, -430], end: [175 - 566, 300 - 358] }; // control point, end point
  const DISC_ART = 232; // the drag area's width in artboard units (introPlayer.js BOX.disc)
  let worldPerArt = 0;
  function setEjected(v) {
    if (v === ejected) return;
    ejected = v; slideFrom = slide; slideT = 0;
    const label = v ? 'Load the disc' : 'Eject the disc';
    eject.title = label; eject.setAttribute('aria-label', label);
  }
  eject.addEventListener('click', () => { endTrick(); setEjected(!ejected); });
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
    if (ejected) return; // nothing there to grab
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
  for (const { kind, el: b } of spins) b.addEventListener('click', () => { setEjected(false); startTrick(kind); });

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
      disc.group.position.set(0, 0, 0); // (eject moves it below; see the end of frame())
      worldPerArt = (r.width / DISC_ART) * k;
      disc.group.scale.setScalar((Math.min(r.width, r.height) * k * 0.5) / disc.radius);
    }
    // eject / load: fly the disc along the path (0 = in the circle, 1 = parked on the left)
    if (slideT < 1) {
      slideT = Math.min(1, slideT + dt / (reduce ? 0.01 : SLIDE_TIME));
      slide = slideFrom + ((ejected ? 1 : 0) - slideFrom) * ease.inOutCubic(slideT);
    }
    if (slide > 0) {
      const u = slide, b = 2 * (1 - u) * u, c = u * u; // quadratic curve (it starts at the circle, 0,0)
      const x = b * PATH.c[0] + c * PATH.end[0], y = b * PATH.c[1] + c * PATH.end[1];
      disc.group.position.set(x * worldPerArt, -y * worldPerArt, 0);
    }
    const flyTilt = Math.sin(Math.PI * slide) * 0.55; // leans into the flight, flat again when it lands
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
    disc.group.rotation.set(pitch + flyTilt + sway * 0.07 * Math.sin(t * 0.5), yaw - flyTilt * 0.6 + sway * 0.07 * Math.sin(t * 0.37), roll);
    disc.platter.rotation.z -= dt * (reduce ? 0 : 0.6); // the disc turning on its own axis
  };
  let off = stage.onFrame(frame);

  function close() {
    off();
    stage.scene.remove(disc.group);
    disc.dispose();
    faceTex?.dispose();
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
