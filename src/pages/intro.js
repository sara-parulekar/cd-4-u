// The intro screen: a real 3D disc you can grab and spin, the title, and either
// "Burn a new mixtape" or "Continue your unsent mixtape" (only when one is saved).
//
// The disc is drawn by the app's one three.js stage (no second WebGL context): while the
// intro is up the canvas sits between the intro's backdrop and its text, the camera only
// sees the intro layer, and the disc is placed over an empty spot in the layout.
import { h } from '../ui/components.js';
import { ago } from '../tape/draft.js';
import { createDiscModel, introLabelTexture } from '../three/discModel.js';

const LAYER = 7; // camera layer for the intro disc (the case lives on layer 0)
const CAM_Z = 6.4;

export function mountIntro({ draft, stage, glass }) {
  let resolve;
  const choice = new Promise((r) => { resolve = r; });
  const newBtn = h('button', { class: 'c-btn c-btn--blue intro__btn', type: 'button', disabled: true }, 'Burn a new mixtape');
  const contBtn = draft ? h('button', { class: 'c-btn intro__btn', type: 'button', disabled: true },
    h('span', {}, 'Continue your unsent mixtape'),
    h('small', {}, `${draft.n ? `${draft.n} · ` : ''}edited ${ago(draft.t)}`)) : null;
  const note = h('div', { class: 'intro__note' }, 'warming up the burner…');
  const spot = h('div', { class: 'intro__spot', 'aria-label': 'A CD: drag to spin it', role: 'img' }, h('span', { class: 'intro__hint' }, 'drag to spin'));
  const bg = h('div', { class: 'intro-bg', 'aria-hidden': 'true' });
  const el = h('div', { class: 'intro intro--3d', role: 'dialog', 'aria-label': 'cd-r 4 u' },
    h('div', { class: 'intro__inner' },
      spot,
      h('h1', { class: 'intro__title' }, 'cd-r 4 u'),
      h('p', { class: 'intro__tag' }, 'burn a cd for a friend'),
      h('div', { class: 'intro__btns' }, newBtn, contBtn ?? ''),
      note,
      h('p', { class: 'intro__how' }, 'decorate a case  ✶  build a page  ✶  send a link'),
    ));
  document.body.append(bg, el);
  document.body.classList.add('intro-on');
  newBtn.addEventListener('click', () => resolve('new'));
  contBtn?.addEventListener('click', () => resolve('continue'));

  // ---------- the 3D disc ----------
  const { THREE, camera, controls } = stage;
  const label = introLabelTexture();
  document.fonts?.ready.then(() => { const t = introLabelTexture(); disc.platter.children[0].material.map = t; label.dispose(); });
  const disc = createDiscModel({ glass, labelMap: label });
  disc.group.traverse((o) => o.layers.set(LAYER));
  stage.scene.add(disc.group);
  const savedLayers = camera.layers.mask;
  camera.layers.set(LAYER);
  controls.enabled = false;

  // orientation: drag turns the whole disc; idle it turns slowly so both sides show
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let yaw = -0.35, pitch = 0.18, vYaw = reduce ? 0 : 0.35, vPitch = 0;
  const IDLE = reduce ? 0 : 0.35; // rad/s
  let dragging = false, last = null;
  spot.addEventListener('pointerdown', (e) => {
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

  const tmp = new THREE.Vector3();
  const frame = (dt, t) => {
    // the camera only looks at the intro while it's up
    camera.position.set(0, 0, CAM_Z);
    camera.lookAt(0, 0, 0);
    camera.clearViewOffset();
    if (camera.zoom !== 1) { camera.zoom = 1; camera.updateProjectionMatrix(); }
    controls.target.set(0, 0, 0);
    // place + size the disc over the empty spot in the layout
    const r = spot.getBoundingClientRect();
    const cr = stage.renderer.domElement.getBoundingClientRect();
    if (r.width && cr.height) {
      const vis = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const k = vis / cr.height; // world units per css px
      disc.group.position.set((r.left + r.width / 2 - cr.left - cr.width / 2) * k, -(r.top + r.height / 2 - cr.top - cr.height / 2) * k, 0);
      disc.group.scale.setScalar((Math.min(r.width, r.height) * k * 0.5) / disc.radius);
    }
    // momentum → back to the idle turn
    if (!dragging) {
      vYaw += (IDLE - vYaw) * Math.min(1, dt * 1.2);
      vPitch *= Math.exp(-dt * 3);
      yaw += vYaw * dt;
      pitch += vPitch * dt;
      pitch += (0.18 - pitch) * Math.min(1, dt * 0.8); // settle back to a slight tilt
    }
    disc.group.rotation.set(pitch, yaw, Math.sin(t * 0.6) * (reduce ? 0 : 0.05));
    disc.platter.rotation.z -= dt * (reduce ? 0 : 0.6); // the disc turning on its own axis (the rainbow moves)
    tmp.set(0, 0, 0);
  };
  let off = stage.onFrame(frame);

  function close() {
    off();
    stage.scene.remove(disc.group);
    disc.dispose();
    camera.layers.mask = savedLayers;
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
      newBtn.disabled = false; if (contBtn) contBtn.disabled = false; note.textContent = '';
      (contBtn ?? newBtn).focus();
    },
    close,
  };
}
