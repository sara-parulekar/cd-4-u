// Responsive layout for both tabs. Three sizes (CSS in app.css decides which one applies):
//   wide / desktop (≥ 1100 px): panels at the sides, the case or the world page between them
//   tablet (640–1099 px): the case / world on top, both panels side by side underneath
//   phone (< 640 px): the case / world on top, one panel at a time underneath (a switch picks which)
import { tabs } from '../ui/components.js';

const STACKED = '(max-width: 1099px)';
const PHONE = '(max-width: 639px)';
const CASE_W = 2.3; // the closed case, in world units
const VIS_H = 4.03; // world units visible top-to-bottom at the default camera distance (6.4, fov 35)

export function createLayout({ app, stage, view, isWorld, fitOverride }) {
  const viewport = document.getElementById('viewport');
  const stacked = matchMedia(STACKED);
  const phone = matchMedia(PHONE);

  // ---- phone: pick which panel shows ----
  const LABELS = { case: ['Surfaces', 'Tools'], world: ['Page', 'Module'] };
  let pane = 'left';
  const sw = tabs({ items: [{ id: 'left', label: 'Surfaces' }, { id: 'right', label: 'Tools' }], value: pane, onChange: (id) => showPane(id) });
  sw.el.classList.add('pane-switch');
  app.append(sw.el);
  function showPane(id) {
    pane = id;
    document.body.dataset.pane = id;
    sw.select(id);
  }
  showPane('left');
  function relabel() {
    const [a, b] = LABELS[isWorld() ? 'world' : 'case'];
    const btns = sw.el.querySelectorAll('button');
    if (btns[0]) btns[0].textContent = a;
    if (btns[1]) btns[1].textContent = b;
  }

  const visibleDock = (side) => [...document.querySelectorAll(`.dock--${side}`)].find((d) => d.getClientRects().length > 0); // (fixed elements have no offsetParent)

  /** Case mode: centre the case in the free space between the panels and shrink it if that space is narrow. */
  function fitCase() {
    const cam = stage.camera;
    const W = viewport.clientWidth, H = viewport.clientHeight;
    if (!W || !H || isWorld()) return;
    if (fitOverride?.()) return; // the Case page centres the case in its own circle
    let freeW = W;
    if (!stacked.matches) {
      const L = visibleDock('left')?.getBoundingClientRect().right ?? 0;
      const R = visibleDock('right')?.getBoundingClientRect().left ?? W;
      freeW = R - L;
      cam.setViewOffset(W, H, W / 2 - (L + R) / 2, 0, W, H);
    } else cam.clearViewOffset();
    // largest zoom where the closed case still fits in ~85 % of the free width (never bigger than before)
    cam.zoom = Math.min(1, (0.85 * freeW * VIS_H) / (CASE_W * H));
    cam.updateProjectionMatrix();
  }

  /** World mode: space to leave around the scaled page. */
  function worldInsets() {
    const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar')) || 92;
    if (document.body.classList.contains('friend')) return { left: 0, right: 0, top: 24 };
    if (document.body.classList.contains('mode-preview')) return stacked.matches ? { left: 0, right: 0, top: 20 } : { left: 0, right: 0, top: top + 10 };
    if (stacked.matches) return { left: 0, right: 0, top: 34 }; // room for the page's label
    const L = visibleDock('left')?.getBoundingClientRect().right ?? 0;
    const R = visibleDock('right')?.getBoundingClientRect().left ?? window.innerWidth;
    return { left: L, right: window.innerWidth - R, top: top + 26 }; // + room for the page's label
  }

  function update() {
    relabel();
    if (isWorld()) view.layout(); else fitCase();
  }
  // after the canvas has resized (the stage's own observer runs first)
  new ResizeObserver(() => requestAnimationFrame(update)).observe(viewport);
  window.addEventListener('resize', () => requestAnimationFrame(update));
  stacked.addEventListener('change', update);
  phone.addEventListener('change', update);
  requestAnimationFrame(update);

  return { update, worldInsets, showPane, get pane() { return pane; } };
}
