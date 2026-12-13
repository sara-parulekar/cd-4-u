// The intro screen: Sara's media player (pages/introPlayer.js, from "intro new.svg") with real 3D
// discs in its round screen.
//  - drag a burned cd (a .txt from the Send step) anywhere over the page: the drive glows; drop it
//    and the file turns into that mixtape's own 3D cd (its decorated disc label), which flies in
//    from where you dropped it and spins up. The disc that was in the drive ejects to the left.
//  - the round play button opens the inserted mixtape (the same page its link opens). With no cd
//    in, it carries on with the unsent mixtape, if there is one (dim when there's neither).
//  - the bar ("insert your cd and press play") and the empty drive open a file picker instead
//  - the left pill ejects the cd in the drive (press again to load the intro's disc back)
//  - the right droplet changes the disc's colour: Sara's blue art, light blue, silver, dark grey
//    (an inserted cd starts with its own label art)
//  - the dial starts a new mix; the three small buttons spin the disc three ways; dragging spins it
//
// The discs are drawn by the app's one three.js stage (no second WebGL context): while the
// intro is up the canvas sits between the player's back layer and its front layer, the camera
// only sees the intro layer, and the view is shifted so the drive's circle is straight ahead.
import { h } from '../ui/components.js';
import { createDiscModel } from '../three/discModel.js';
import { buildPlayer, introAsset } from './introPlayer.js';
import { ease } from '../lib/tween.js';
import { readCdText } from '../tape/cdFile.js';
import { deserialize } from '../tape/tape.js';
import { Surface } from '../surfaces/surface.js';
import { surfaceDef } from '../surfaces/defs.js';
import { preloadPhotos } from '../tools/scan.js';
import '../styles/intro-player.css';

const LAYER = 7; // camera layer for the intro discs (the case lives on layer 0)
const CAM_Z = 6.4;
const TAU = Math.PI * 2;
const REST_PITCH = 0; // face-on, sitting in the round screen
const DISC_ART = 232; // the drive's width in artboard units (introPlayer.js BOX.disc)
// places, in artboard units from the drive's centre (566, 358)
const PARK = [175 - 566, 300 - 358]; // the open blue on the left, above the about bubble
const UP_AND_OVER = [-70, -430]; // the curve's control point: up out of the top of the circle
const AWAY = [-260, -560]; // an ejected cd leaves the screen up and to the left
const BAR_TEXT = 'insert your cd and press play >>';

export function mountIntro({ draft, stage, glass }) {
  let resolve;
  const choice = new Promise((r) => { resolve = r; });
  const player = buildPlayer();
  const { dial, spins, spot, eject, colour, bar, play, setText, showText } = player;
  const bg = h('div', { class: 'intro-bg intro-bg--player', 'aria-hidden': 'true' }, player.back);
  const el = h('div', { class: 'intro intro--3d intro--player', role: 'dialog', 'aria-label': 'cd-r 4 u' }, player.front);
  const picker = h('input', { type: 'file', accept: '.txt,text/plain', hidden: true });
  el.append(picker);
  document.body.append(bg, el);
  document.body.classList.add('intro-on');

  // the dial works once the editor has loaded (ready())
  dial.disabled = true;
  dial.addEventListener('click', () => resolve('new'));

  // ---------- the 3D discs ----------
  const { THREE, camera, controls } = stage;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the four colours the droplet cycles through
  const LOOKS = [
    { name: 'blue', map: null, color: 0xffffff, metalness: 0.55, roughness: 0.28, iridescence: 0.12 }, // Sara's background art
    { name: 'light blue', color: 0x2f7fc4, metalness: 0.7, roughness: 0.26, iridescence: 0.15 },       // like the lit buttons
    { name: 'silver', color: 0xdfe3e8, metalness: 1, roughness: 0.2, iridescence: 0.45 },
    { name: 'dark grey', color: 0x3b3e44, metalness: 0.85, roughness: 0.3, iridescence: 0.08 },
  ];
  let faceTex = null;

  /** A disc on screen: its model, where it is (artboard units from the drive's centre), and any flight. */
  function makeDisc(model, looks) {
    const d = { model, looks, look: 0, pos: [0, 0], scale: 1, fly: null, spinBoost: 0, extra: null };
    model.group.traverse((o) => o.layers.set(LAYER));
    stage.scene.add(model.group);
    return d;
  }
  function removeDisc(d) {
    stage.scene.remove(d.model.group);
    d.model.dispose();
    d.extra?.dispose?.();
  }
  /** Fly along a curve (quadratic, through control point c) to `to`, growing / shrinking to `scale`. */
  function flyTo(d, to, c, { time = 1.1, scale = 1, delay = 0, done = null } = {}) {
    d.fly = { from: [...d.pos], c, to, t: -delay, time: reduce ? 0.01 : time, s0: d.scale, s1: scale, done };
  }

  const intro = makeDisc(createDiscModel({ glass, silver: true, tint: 0x7c93ba }), LOOKS);
  new THREE.TextureLoader().load(introAsset('disc.jpg'), (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    faceTex = tex;
    LOOKS[0].map = tex;
    if (intro.look === 0) intro.model.setFace(LOOKS[0]);
  });

  let inDrive = intro; // the disc in the drive (null = empty)
  let cd = null; // the inserted mixtape: { disc, hash, name }
  let introParked = false;
  let gone = []; // ejected cds, still flying off screen

  const savedLayers = camera.layers.mask;
  camera.layers.set(LAYER);
  controls.enabled = false;

  // ---------- what the words and buttons say ----------
  const pretty = (name) => (name || 'a mixtape').replace(/-/g, ' ');
  let flash = 0;
  function refresh() {
    showText('ip-insert', !cd);
    if (!flash) setText('ip-bartext', cd ? `${pretty(cd.name)} · press play >>` : BAR_TEXT);
    const canPlay = !!cd || !!draft;
    for (const p of player.playParts) p.classList.toggle('ip-dim', !canPlay);
    play.classList.toggle('ip-hit--off', !canPlay);
    const playLabel = cd ? `Play ${pretty(cd.name)}` : draft ? 'Continue where I left off' : 'Insert a cd first';
    play.title = playLabel; play.setAttribute('aria-label', playLabel);
    const ej = inDrive ? 'Eject the cd' : introParked ? 'Load the disc back' : 'Eject';
    eject.title = ej; eject.setAttribute('aria-label', ej);
    spot.dataset.cursor = inDrive ? '' : 'hand';
  }
  function say(str, ms = 2600) {
    clearTimeout(flash);
    setText('ip-bartext', str);
    flash = setTimeout(() => { flash = 0; refresh(); }, ms);
  }

  // ---------- eject / load ----------
  eject.addEventListener('click', () => {
    endTrick();
    if (inDrive === intro) { // the intro's disc goes to the left
      flyTo(intro, PARK, UP_AND_OVER);
      introParked = true;
      inDrive = null;
    } else if (inDrive && cd) { // an inserted cd leaves the screen
      ejectCd();
    } else if (introParked) { // nothing in: load the intro's disc back
      loadIntroBack();
    }
    refresh();
  });
  function loadIntroBack() {
    introParked = false;
    yaw = 0; pitch = REST_PITCH;
    flyTo(intro, [0, 0], UP_AND_OVER, { done: () => { inDrive = intro; refresh(); } });
  }
  function ejectCd() {
    const d = cd.disc;
    flyTo(d, AWAY, [-40, -380], { time: 0.9, scale: 0.6, done: () => removeDisc(d) });
    gone.push(d);
    if (inDrive === d) inDrive = null;
    cd = null;
  }

  // ---------- colour ----------
  colour.addEventListener('click', () => {
    const d = inDrive ?? (introParked ? intro : null);
    if (!d) return;
    d.look = (d.look + 1) % d.looks.length;
    d.model.setFace(d.looks[d.look]);
    const label = `Disc colour: ${d.looks[d.look].name} (press for the next one)`;
    colour.title = label; colour.setAttribute('aria-label', label);
  });

  // ---------- inserting a burned cd ----------
  async function insert(file, at = null) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { say('that’s not a cd'); return; } // a 2 MB mix + its header fits easily
    const res = readCdText(await file.text());
    if (res.error) { say(res.error === 'newer' ? 'this cd needs a newer player: reload the page' : 'that’s not a cd'); return; }
    // the mixtape's own disc label becomes the cd's face
    const { surfaces } = deserialize(res.data);
    const label = new Surface(surfaceDef('disc'));
    const ops = surfaces.disc ?? [];
    await preloadPhotos(ops).catch(() => {});
    label.ops = ops;
    label.redraw();
    label.texture.needsUpdate = true;
    const own = { name: 'its own label', map: label.texture, color: 0xffffff, metalness: 0, roughness: 0.62, iridescence: 0 };
    const disc = makeDisc(createDiscModel({ glass, labelMap: label.texture }), [own, ...LOOKS]);
    disc.extra = { dispose: () => label.texture.dispose() };
    // make room: whatever is in the drive goes first
    let delay = 0;
    if (cd) { ejectCd(); delay = 0.35; }
    if (inDrive === intro) { flyTo(intro, PARK, UP_AND_OVER); introParked = true; delay = 0.35; }
    inDrive = null;
    endTrick();
    // the file becomes the cd where it was dropped (or just above the drive), then flies in
    disc.pos = at ?? [0, -330];
    disc.scale = 0.3;
    const c = [(disc.pos[0]) * 0.5, Math.min(disc.pos[1], 0) - 160];
    cd = { disc, hash: res.hash, name: res.name };
    flyTo(disc, [0, 0], c, { time: 1.25, delay, done: () => {
      inDrive = disc;
      yaw = 0; pitch = REST_PITCH;
      disc.spinBoost = reduce ? 0 : 14; // spins up as it lands
      refresh();
    } });
    refresh();
  }
  // drag a file over the page: the drive lights up and the bar says where to drop it
  let dragDepth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
  const onEnter = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (dragDepth++ === 0) { document.body.classList.add('ip-dragging'); clearTimeout(flash); flash = 0; setText('ip-bartext', 'drop ur cd on the disc >>'); }
  };
  const onOver = (e) => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } };
  const endDrag = () => { dragDepth = 0; document.body.classList.remove('ip-dragging'); refresh(); };
  const onLeave = (e) => { if (hasFiles(e) && --dragDepth <= 0) endDrag(); };
  const onDrop = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    endDrag();
    const r = spot.getBoundingClientRect();
    const k = r.width / DISC_ART; // css px per artboard unit
    const at = [(e.clientX - (r.left + r.width / 2)) / k, (e.clientY - (r.top + r.height / 2)) / k];
    insert(e.dataTransfer.files?.[0], at);
  };
  window.addEventListener('dragenter', onEnter);
  window.addEventListener('dragover', onOver);
  window.addEventListener('dragleave', onLeave);
  window.addEventListener('drop', onDrop);
  // or choose the file: the bar, or the empty drive
  bar.addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => { insert(picker.files?.[0]); picker.value = ''; });

  // ---------- play ----------
  // The mix is handed over in this tab's session storage, not the web address: addresses have
  // length limits (Firefox ~1 MB, Safari possibly far less); the tab's storage holds a 2 MB mix.
  function playCd(hash) {
    try {
      sessionStorage.setItem('cdr4u:play', hash);
      location.href = `${location.origin}${location.pathname}?cd`;
    } catch { location.hash = hash; } // storage unavailable: the old way, through the address
  }
  play.addEventListener('click', () => {
    if (cd) playCd(cd.hash); // the page reloads as the mixtape
    else if (draft) resolve('continue');
  });

  // ---------- turning the disc in the drive ----------
  let yaw = 0, pitch = REST_PITCH, vYaw = 0, vPitch = 0;
  let dragging = false, last = null;
  // "drop ur cd file here / to play the mix" shows (with a blue glow) only while the pointer is over the drive
  spot.addEventListener('pointerenter', () => document.body.classList.add('ip-spot-hover'));
  spot.addEventListener('pointerleave', () => document.body.classList.remove('ip-spot-hover'));
  spot.addEventListener('pointerdown', (e) => {
    if (!inDrive || inDrive.fly) { if (!inDrive && !cd?.disc.fly) picker.click(); return; } // empty drive: choose a cd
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
  for (const { kind, el: b } of spins) b.addEventListener('click', () => {
    if (!inDrive && introParked && !cd) { loadIntroBack(); refresh(); } // nothing in: bring the disc back first
    startTrick(kind);
  });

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
    if (k >= 1) { endTrick(); vYaw = 0; vPitch = 0; }
  }

  const discs = () => [intro, cd?.disc].filter(Boolean);
  const frame = (dt, t) => {
    // the camera only looks at the intro while it's up
    camera.position.set(0, 0, CAM_Z);
    camera.lookAt(0, 0, 0);
    camera.clearViewOffset();
    if (camera.zoom !== 1) { camera.zoom = 1; camera.updateProjectionMatrix(); }
    controls.target.set(0, 0, 0);
    // centre the view on the drive. The discs sit around the origin and the view is shifted
    // instead, so the camera looks straight at the drive (seen off to the side, perspective
    // made the disc look off-centre in the round screen).
    const r = spot.getBoundingClientRect();
    const cr = stage.renderer.domElement.getBoundingClientRect();
    let worldPerArt = 0, base = 1;
    if (r.width && cr.height) {
      const vis = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const k = vis / cr.height; // world units per css px
      const sx = r.left + r.width / 2 - cr.left, sy = r.top + r.height / 2 - cr.top;
      camera.setViewOffset(cr.width, cr.height, cr.width / 2 - sx, cr.height / 2 - sy, cr.width, cr.height);
      worldPerArt = (r.width / DISC_ART) * k;
      base = (Math.min(r.width, r.height) * k * 0.5) / intro.model.radius;
    }
    // the disc in the drive turns: drag / momentum / tricks, settling face-on
    if (trick && !dragging) runTrick(dt);
    else if (!dragging) {
      vYaw *= Math.exp(-dt * 3);
      vPitch *= Math.exp(-dt * 3);
      yaw += vYaw * dt;
      pitch += vPitch * dt;
      const yawRest = Math.round(yaw / Math.PI) * Math.PI; // either side
      yaw += (yawRest - yaw) * Math.min(1, dt * 1.4);
      pitch += (REST_PITCH - pitch) * Math.min(1, dt * 1.4);
    }
    const sway = reduce || trick || dragging ? 0 : 1; // a slight tilt so the reflections move
    for (const d of [...discs(), ...gone]) {
      let tilt = 0;
      if (d.fly) {
        const f = d.fly;
        f.t += dt;
        const u = ease.inOutCubic(Math.max(0, Math.min(1, f.t / f.time)));
        const a = (1 - u) ** 2, b = 2 * (1 - u) * u, c = u * u;
        d.pos = [a * f.from[0] + b * f.c[0] + c * f.to[0], a * f.from[1] + b * f.c[1] + c * f.to[1]];
        d.scale = f.s0 + (f.s1 - f.s0) * u;
        tilt = Math.sin(Math.PI * u) * 0.55; // leans into the flight, flat again when it lands
        if (f.t >= f.time) { d.fly = null; f.done?.(); }
      }
      d.model.group.position.set(d.pos[0] * worldPerArt, -d.pos[1] * worldPerArt, d === inDrive ? 0 : 0.05);
      d.model.group.scale.setScalar(base * d.scale);
      if (d === inDrive && !d.fly) {
        d.model.group.rotation.set(pitch + sway * 0.07 * Math.sin(t * 0.5), yaw + sway * 0.07 * Math.sin(t * 0.37), roll);
      } else {
        d.model.group.rotation.set(tilt + 0.07 * Math.sin(t * 0.5), -tilt * 0.6 + 0.07 * Math.sin(t * 0.37), 0);
      }
      d.spinBoost *= Math.exp(-dt * 1.2);
      d.model.platter.rotation.z -= dt * ((reduce ? 0 : 0.6) + d.spinBoost); // turning on its own axis
    }
    gone = gone.filter((d) => d.fly);
  };
  let off = stage.onFrame(frame);
  refresh();

  function close() {
    off();
    window.removeEventListener('dragenter', onEnter);
    window.removeEventListener('dragover', onOver);
    window.removeEventListener('dragleave', onLeave);
    window.removeEventListener('drop', onDrop);
    document.body.classList.remove('ip-dragging');
    for (const d of [...discs(), ...gone]) removeDisc(d);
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
    /** The editor has loaded: the dial works now. Re-register the frame callback so it runs after the editor's. */
    ready() {
      off(); off = stage.onFrame(frame);
      dial.disabled = false;
      dial.focus({ focusVisible: false });
    },
    close,
  };
}
