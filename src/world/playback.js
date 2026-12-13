// The friend's view in motion (also what Preview shows):
//   1. the page's modules drop in one after another
//   2. the jewel case opens; the disc lifts out of the tray, spinning
//   3. the boombox's Eject button presses in and its door drops open on the bottom hinge;
//      the disc flies over the page (above every module)
//   4. it comes down from the top of the player into place
//   5. the door closes over it, Play presses in, the disc keeps turning behind the window
//   6. "now playing" shows in the boombox; the Spotify player gets a "press play" cue
//      (browsers block autoplay, so the friend presses play themselves)
// prefers-reduced-motion: no flight or door swing; everything simply fades into place.
import * as THREE from 'three';
import { createTweener, ease, lerp } from '../lib/tween.js';
import { h } from '../ui/components.js';

const DOOR_OPEN = THREE.MathUtils.degToRad(60);
// With the door dropped open, the disc goes in from the top: it lines up above the player,
// upright in the plane just behind where the window glass sits, slides straight down into
// place, and then the door closes over it.
// SLOT_ABOVE is that start height, in spindle units (the window's top edge is ≈ 1.2 above the spindle).
const SLOT_ABOVE = 2.35;
const PLAY_SPIN = 2.6; // rad/s, the disc turning behind the window

// Behind the door the disc sits in a very thin gap between the player's face and the window glass.
// The face isn't flat (the spindle and laser slot stick out a little), and the glass and door curve
// and sweep close to the disc, so plain depth testing makes them cut jagged holes in it. So while
// the disc is in the player it is layered instead of depth-tested, in this fixed order:
//   player body → disc's shadow → disc → door's solid panel → window glass
// (body opaque; the rest in the see-through pass by renderOrder 1 / 2–4 / 5 / 10). The disc
// covers the face, the door's panel covers the disc, the glass tints it: correct at every door
// angle. Only while the player faces the viewer; turned well away, normal depth testing hides the
// disc inside the body, as it should.
const FACING_DOT = 0.25; // cos of how far the player may turn before going back to normal depth Once the door is shut the disc is also
// clipped at the window's right edge (x 0.51 in the player's model space; past it the door's panel
// is opaque, but its inner edge is bevelled and would let slivers of the disc show).
const SEAM_X = 0.51;
export function createPlayback({ stage, rig, view, world, stage3d }) {
  const tw = createTweener();
  const seam = new THREE.Plane();
  let clipModel = null; // the player model while the disc is clipped at the seam
  const nrm = new THREE.Vector3(), pt = new THREE.Vector3(), nm = new THREE.Matrix3();
  function setClip(model) {
    clipModel = model;
    stage.renderer.localClippingEnabled = true;
    rig.disc.traverse((o) => {
      if (!o.isMesh || o.material === rig.mats.plastic) return;
      o.material.clippingPlanes = model ? [seam] : null;
      o.material.needsUpdate = true;
    });
    if (shadow) { shadow.material.clippingPlanes = model ? [seam] : null; shadow.material.needsUpdate = true; }
  }
  // a soft shadow under the disc on the player's face, so even a blank white label reads as a disc
  let shadow = null;
  function discShadow() {
    if (shadow) return shadow;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.18, 'rgba(0,0,0,.18)');
    grad.addColorStop(0.82, 'rgba(0,0,0,.30)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    shadow.renderOrder = 1;
    return shadow;
  }
  let inPlayer = false;
  function setInPlayer(on, spindle) {
    if (inPlayer === on) return;
    inPlayer = on;
    if (on && spindle) {
      const sh = discShadow();
      const r = rig.disc.children[0]?.children.find((m) => m.geometry?.type === 'CylinderGeometry')?.geometry.parameters.radiusTop ?? 0.935;
      sh.scale.setScalar(r * 1.07);
      sh.position.set(0.02, -0.035, -0.006); // a touch below-right, just behind the disc and in front of the face
      spindle.add(sh);
    } else shadow?.removeFromParent();
    // the clear hub shares its material with the case, so in the player it gets its own copy and is
    // layered + clipped like the rest of the disc (otherwise its ring pokes through the closing door)
    rig.disc.traverse((o) => {
      if (!o.isMesh) return;
      if (on && o.material === rig.mats.plastic) {
        o.userData.hubMat = o.material;
        const m = o.material.clone();
        m.transmission = 0; m.opacity = 0.55;
        o.material = m;
      } else if (!on && o.userData.hubMat) {
        o.material.dispose();
        o.material = o.userData.hubMat;
        delete o.userData.hubMat;
      }
    });
    rig.disc.traverse((o) => {
      if (!o.isMesh || o.material === rig.mats.plastic) return;
      o.material.depthWrite = !on;
      // drawn in the see-through pass, after the shadow and before the window glass (renderOrder 10)
      o.material.transparent = on;
      o.material.needsUpdate = true;
      o.renderOrder = on ? 2 + (o.geometry.type === 'RingGeometry' ? 1 : 0) + (o.material.isMeshBasicMaterial ? 1 : 0) : 0;
    });
    if (!on) setLayered(false);
    facing = null;
  }
  let layered = false;
  function setLayered(on) {
    if (layered === on) return;
    layered = on;
    rig.disc.traverse((o) => { if (o.isMesh && o.material !== rig.mats.plastic) o.material.depthTest = !on; });
    if (shadow) shadow.material.depthTest = !on;
  }
  let facing = null;
  const fwd = new THREE.Vector3(), toCam = new THREE.Vector3(), here = new THREE.Vector3();
  function updateFacing() {
    const model = rig.disc.parent?.parent; // spindle → player model
    if (!inPlayer || !model) return;
    model.updateWorldMatrix(true, false);
    fwd.set(0, 0, 1).transformDirection(model.matrixWorld);
    here.setFromMatrixPosition(rig.disc.parent.matrixWorld);
    toCam.copy(stage.camera.position).sub(here).normalize();
    const f = fwd.dot(toCam) > FACING_DOT;
    if (f !== facing) { facing = f; setLayered(f); }
  }

  let token = 0;
  let spin = 0; // platter speed while the disc is in the player
  let playing = false;
  const extras = new Set(); // DOM bits we added (chips, cues)

  stage.onFrame((dt) => {
    tw.update(dt);
    if (spin && rig.discAway) rig.platter.rotation.z -= spin * dt;
    updateFacing();
    if (shadow?.parent) { // the shadow follows the disc down the slot and fades in as it settles
      const y = rig.disc.position.y;
      shadow.position.y = y - 0.035;
      shadow.material.opacity = Math.max(0, Math.min(1, 1 - y / 0.8));
    }
    if (clipModel) { // the seam plane follows the player as it moves / gets spun
      clipModel.updateWorldMatrix(true, false);
      nm.getNormalMatrix(clipModel.matrixWorld);
      nrm.set(-1, 0, 0).applyMatrix3(nm).normalize();
      pt.set(SEAM_X, 1, 0.6).applyMatrix4(clipModel.matrixWorld);
      seam.setFromNormalAndCoplanarPoint(nrm, pt);
    }
  });

  const wait = (s) => tw.wait(s);
  const has = (type) => (stage3d.usesRects ? true : world.modules.some((m) => m.type === type));
  const modEl = (type) => { const m = world.modules.find((x) => x.type === type); return m ? view.elementOf(m.id) : null; };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- boombox moves ----------
  const parts = () => stage3d.boombox?.userData.parts ?? null;
  const setDoor = (a) => { const p = parts(); if (p) p.hinge.rotation.x = a; };
  const door = (to, duration, e) => {
    const p = parts();
    if (!p) return Promise.resolve();
    const from = p.hinge.rotation.x;
    return tw.tween({ duration, ease: e, onUpdate: (k) => setDoor(lerp(from, to, k)) });
  };
  const press = async (b) => {
    if (!b) return;
    await tw.tween({ duration: 0.12, ease: ease.outCubic, onUpdate: (k) => b.node.position.copy(b.rest).addScaledVector(b.delta, k) });
    await tw.tween({ duration: 0.2, ease: ease.outCubic, onUpdate: (k) => b.node.position.copy(b.rest).addScaledVector(b.delta, 1 - k) });
  };

  function addChip(el, cls, text) {
    if (!el) return;
    const chip = h('div', { class: cls }, text);
    el.append(chip);
    extras.add(chip);
  }
  function finish() {
    playing = false;
    const title = world.playlist?.title || world.title || 'your mixtape';
    addChip(modEl('boombox')?.querySelector('.wm__body'), 'wm-nowplaying', `▸ PLAYING · ${title}`);
    const sp = modEl('spotify');
    if (sp && world.playlist?.id) { sp.classList.add('wm--cue'); addChip(sp, 'wm-cue', '▶ press play'); }
  }

  /** Put everything back the way the editor expects it. */
  function reset({ closeCase = true } = {}) {
    token++;
    playing = false;
    tw.cancelAll();
    spin = 0;
    document.body.classList.remove('disc-flight');
    view.root.classList.remove('world--enter', 'world--waiting');
    for (const el of extras) el.remove();
    extras.clear();
    document.querySelectorAll('.wm--cue').forEach((el) => el.classList.remove('wm--cue'));
    setInPlayer(false);
    if (clipModel) setClip(null);
    if (rig.discAway) rig.takeBackDisc();
    const p = parts();
    if (p) {
      setDoor(0);
      for (const b of [p.eject, p.play]) if (b) b.node.position.copy(b.rest);
      if (p.wheel && p.wheelRest) p.wheel.rotation.copy(p.wheelRest);
    }
    if (closeCase) rig.ensure('closed');
  }

  async function play() {
    reset({ closeCase: false });
    const my = token;
    const alive = () => my === token;
    playing = true;
    const hasDisplay = has('display'), hasBoombox = has('boombox');
    view.root.classList.add('world--waiting'); // hidden until the player has loaded
    const bb = hasBoombox ? await stage3d.loadBoombox() : null;
    view.root.classList.remove('world--waiting');
    if (!alive()) return;
    // 1. modules drop in
    view.root.querySelectorAll('.wm').forEach((el, i) => el.style.setProperty('--i', String(i)));
    view.root.classList.add('world--enter');
    setTimeout(() => { if (alive()) view.root.classList.remove('world--enter'); }, 2600);
    const p = bb?.userData.parts;

    if (reduced()) {
      if (hasDisplay) await rig.ensure('open');
      if (!alive()) return;
      if (p) {
        const disc = rig.releaseDisc();
        p.spindle.add(disc);
        disc.position.set(0, 0, 0); disc.rotation.set(0, 0, 0); disc.scale.setScalar(1);
        setInPlayer(true, p.spindle);
        setClip(p.spindle.parent);
      }
      finish();
      return;
    }

    await wait(0.5);
    if (!alive()) return;
    // 2. the case opens (booklet visible for a beat)
    if (hasDisplay) { await rig.ensure('open'); await wait(0.5); }
    if (!alive()) return;
    if (!p) { // no player on the page: the disc just floats up out of its case
      if (hasDisplay) await rig.ensure('ejected');
      if (alive()) finish();
      return;
    }

    const disc = rig.releaseDisc();
    spin = 0;
    document.body.classList.add('disc-flight'); // from here the disc is drawn above the page's modules
    // lift out of the tray, spinning up (still in the case's space); Eject, and the door drops open
    const lift = hasDisplay ? tw.tween({ duration: 0.6, ease: ease.outCubic, onUpdate: (k) => { disc.position.z = lerp(0, 0.4, k); spin = 9 * k; } }) : Promise.resolve();
    await Promise.all([lift, (async () => { await wait(0.15); await press(p.eject); await door(DOOR_OPEN, 0.75, (t) => ease.outBack(t, 1.1)); })()]);
    if (!alive()) return;

    // 3. the flight, to just above the player's top, already upright in the slot's plane
    stage.scene.attach(disc);
    const from = { p: disc.position.clone(), q: disc.quaternion.clone(), s: disc.scale.x };
    const tp = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3();
    const target = () => {
      p.spindle.updateWorldMatrix(true, false);
      p.spindle.matrixWorld.decompose(tp, tq, ts);
      return { pos: p.spindle.localToWorld(new THREE.Vector3(0, SLOT_ABOVE, 0)), q: tq, s: ts.x };
    };
    if (!hasDisplay) { const t0 = target(); disc.position.copy(t0.pos).add(new THREE.Vector3(-3, 3, 2)); from.p.copy(disc.position); from.q.copy(t0.q); from.s = t0.s; }
    await tw.tween({
      duration: 1.5, ease: ease.inOutCubic,
      onUpdate: (k) => {
        const t = target();
        disc.position.lerpVectors(from.p, t.pos, k);
        disc.position.y += Math.sin(k * Math.PI) * 0.6;
        disc.position.z += Math.sin(k * Math.PI) * 1.2; // toward the viewer at the top of the arc
        disc.quaternion.slerpQuaternions(from.q, t.q, k);
        disc.rotateY(Math.sin(k * Math.PI) * 0.5); // banking into the turn
        disc.scale.setScalar(lerp(from.s, t.s, k) * (1 + Math.sin(k * Math.PI) * 0.15));
      },
    });
    if (!alive()) return;

    // 4. it drops into the slot on top and slides down behind the window glass
    p.spindle.attach(disc);
    disc.position.set(0, SLOT_ABOVE, 0);
    disc.quaternion.identity();
    disc.scale.setScalar(1);
    setInPlayer(true, p.spindle);
    await tw.tween({
      duration: 1.0, ease: (t) => ease.outBack(t, 0.6),
      onUpdate: (k) => { disc.position.y = lerp(SLOT_ABOVE, 0, k); spin = lerp(9, 4, k); },
    });
    document.body.classList.remove('disc-flight');
    if (!alive()) return;

    // 5. the door closes over it, Play
    // the last few degrees: the door's panel now covers the disc's right side, so trim the disc
    // at the window edge before the panel's bevelled inner edge can let a sliver show
    const watch = stage.onFrame(() => { if (p.hinge.rotation.x < 0.2 && !clipModel) setClip(p.spindle.parent); });
    // shuts with a little outward bounce (never past closed: the window would sink into the body)
    await door(0, 0.5, ease.inCubic);
    await door(0.03, 0.08, ease.outCubic);
    await door(0, 0.1, ease.inCubic);
    watch();
    if (!alive()) return;
    if (!clipModel) setClip(p.spindle.parent);
    await press(p.play);
    tw.tween({ duration: 1.2, ease: ease.inOutSine, onUpdate: (k) => { spin = lerp(4, PLAY_SPIN, k); } });
    if (alive()) finish();
  }

  /**
   * Take the disc back out (the Preview page's eject): Eject presses, the door drops open, the disc
   * rises out of the slot, flies back over to the open case and settles into its tray.
   */
  async function eject() {
    const p = parts();
    if (!p || !rig.discAway || rig.disc.parent !== p.spindle) { reset({ closeCase: false }); return; }
    token++;
    const my = token;
    const alive = () => my === token;
    tw.cancelAll();
    playing = true;
    for (const el of extras) el.remove();
    extras.clear();
    const disc = rig.disc;
    if (reduced()) { reset({ closeCase: false }); await rig.ensure('lid-open'); playing = false; return; }
    const caseOpen = rig.ensure('lid-open');
    await press(p.eject);
    if (!alive()) return;
    if (clipModel) setClip(null);
    await door(DOOR_OPEN, 0.6, (t) => ease.outBack(t, 1.1));
    if (!alive()) return;
    const s0 = spin;
    await tw.tween({ duration: 0.7, ease: ease.inOutCubic, onUpdate: (k) => { disc.position.y = lerp(0, SLOT_ABOVE, k); spin = lerp(s0, 7, k); } });
    if (!alive()) return;
    setInPlayer(false);
    document.body.classList.add('disc-flight');
    stage.scene.attach(disc);
    door(0, 0.5, ease.inCubic);
    await caseOpen;
    if (!alive()) return;
    const from = { p: disc.position.clone(), q: disc.quaternion.clone(), s: disc.scale.x };
    const tp = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3();
    const target = () => {
      rig.discDock.updateWorldMatrix(true, false);
      rig.discDock.matrixWorld.decompose(tp, tq, ts);
      return { pos: rig.discDock.localToWorld(new THREE.Vector3(0, 0, 0.4)), q: tq, s: ts.x };
    };
    await tw.tween({
      duration: 1.4, ease: ease.inOutCubic,
      onUpdate: (k) => {
        const t = target();
        disc.position.lerpVectors(from.p, t.pos, k);
        disc.position.y += Math.sin(k * Math.PI) * 0.6;
        disc.position.z += Math.sin(k * Math.PI) * 1.2;
        disc.quaternion.slerpQuaternions(from.q, t.q, k);
        disc.rotateY(-Math.sin(k * Math.PI) * 0.5);
        disc.scale.setScalar(lerp(from.s, t.s, k) * (1 + Math.sin(k * Math.PI) * 0.15));
        spin = lerp(7, 2, k);
      },
    });
    if (!alive()) return;
    rig.discDock.attach(disc);
    const z0 = disc.position.z;
    await tw.tween({ duration: 0.45, ease: ease.outCubic, onUpdate: (k) => { disc.position.z = lerp(z0, 0, k); spin = lerp(2, 0, k); } });
    if (!alive()) return;
    document.body.classList.remove('disc-flight');
    spin = 0;
    rig.takeBackDisc();
    playing = false;
  }

  /** Testing: the disc on the spindle with the door at angle a (radians), no animation. */
  async function pose(a, { clip = a === 0, y = 0 } = {}) {
    reset({ closeCase: false });
    const bb = await stage3d.loadBoombox();
    const p = bb.userData.parts;
    const disc = rig.releaseDisc();
    p.spindle.add(disc);
    disc.position.set(0, 0, 0); disc.rotation.set(0, 0, 0); disc.scale.setScalar(1);
    setInPlayer(true, p.spindle);
    if (clip) setClip(p.spindle.parent);
    setDoor(a);
    disc.position.y = y;
  }

  return { play, reset, pose, eject, get inPlayer() { return inPlayer; }, setSpeed: (k) => { tw.speed = k; rig.setSpeed(k); }, get playing() { return playing; } };
}
