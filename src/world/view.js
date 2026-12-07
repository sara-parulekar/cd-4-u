// The world page as DOM: background layer + a fixed-width stage of modules, scaled to fit.
// In editing mode modules can be selected, dragged (snapped to a 10 px grid) and resized.
import { h } from '../ui/components.js';
import { STAGE_W, MODULE_TYPES } from './state.js';
import { buildModule, isStage3D } from './modules.js';
import { renderBackground } from './background.js';

const GRID = 10;
const snap = (v) => Math.round(v / GRID) * GRID;
const MIN = { w: 120, h: 60 };
const GAP = 10; // the disc display and the boombox always keep at least this much space around them

// The 3D windows (disc display, boombox) never overlap anything: the 3D is drawn on a layer
// behind the modules, so anything on top of it would hide or cut through the case / player.
const hits = (a, b) => a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP;
function blockedAt(world, mod, r) {
  return world.modules.some((o) => o !== mod && (isStage3D(o) || isStage3D(mod)) && hits(r, o));
}
/** Push anything that ended up on top of a 3D window (e.g. a player that got taller) down below it. */
export function separate3D(world) {
  let moved = false;
  for (let pass = 0; pass < 30; pass++) {
    let changed = false;
    for (const a of world.modules) {
      for (const b of world.modules) {
        if (a === b || !(isStage3D(a) || isStage3D(b)) || !hits(a, b)) continue;
        // move whichever sits lower (or comes later) below the other
        const [top, low] = a.y < b.y || (a.y === b.y && world.modules.indexOf(a) < world.modules.indexOf(b)) ? [a, b] : [b, a];
        low.y = snap(top.y + top.h + GAP);
        changed = moved = true;
      }
    }
    if (!changed) break;
  }
  return moved;
}

export function createWorldView({ world, editing = false, onSelect, onChange, getInsets = () => ({ left: 0, right: 0, top: 0 }) }) {
  const bg = h('div', { class: 'world-bg', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'world-stage' });
  const sizer = h('div', { class: 'world-sizer' }, stage); // holds the scaled height for scrolling
  const root = h('div', { class: `world${editing ? ' world--editing' : ''}` }, sizer);
  document.body.prepend(bg);
  document.body.append(root);

  let selected = null;
  let scale = 1;
  const els = new Map(); // module id → element

  // ---------- layout: fit the fixed-width stage between the side panels ----------
  function layout() {
    const ins = getInsets();
    const avail = (root.clientWidth || window.innerWidth) - ins.left - ins.right - 32;
    scale = Math.min(1, avail / STAGE_W);
    const height = Math.max(...world.modules.map((m) => m.y + m.h), 400) + 80;
    stage.style.width = `${STAGE_W}px`;
    stage.style.height = `${height}px`;
    stage.style.transform = `scale(${scale})`;
    stage.style.setProperty('--unscale', String(1 / scale)); // keeps the edit border a constant thickness on screen
    stage.style.left = `${ins.left + 16 + Math.max(0, (avail - STAGE_W * scale) / 2)}px`;
    stage.style.top = `${ins.top}px`;
    sizer.style.height = `${height * scale + ins.top + 40}px`;
  }

  // ---------- rendering ----------
  function renderModule(mod) {
    const old = els.get(mod.id);
    const el = buildModule(mod, world, { editing });
    el.setAttribute('aria-selected', String(selected === mod.id));
    if (editing) {
      el.append(h('div', { class: 'wm__grip' }, `⠿ ${MODULE_TYPES[mod.type]?.label ?? mod.type}`), h('div', { class: 'wm__resize', title: 'Resize' }));
      wireEditing(el, mod);
    }
    if (old) old.replaceWith(el); else stage.append(el);
    els.set(mod.id, el);
    return el;
  }

  function render() {
    renderBackground(bg, world.bg);
    for (const id of [...els.keys()]) if (!world.modules.some((m) => m.id === id)) { els.get(id).remove(); els.delete(id); }
    // DOM order = stacking order = modules array order
    if (editing) separate3D(world);
    world.modules.forEach((m) => { const el = renderModule(m); stage.append(el); });
    layout();
  }

  // ---------- editing: select, drag, resize ----------
  function select(id) {
    selected = id;
    for (const [mid, el] of els) el.setAttribute('aria-selected', String(mid === id));
    onSelect?.(world.modules.find((m) => m.id === id) ?? null);
  }

  function wireEditing(el, mod) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const onResize = e.target.classList.contains('wm__resize');
      const onSpin = e.target.classList.contains('wm-stage3d'); // 3D modules: body drag spins, grip/frame drags
      if (selected !== mod.id) select(mod.id);
      if (onSpin) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const start = { x: e.clientX, y: e.clientY, mx: mod.x, my: mod.y, mw: mod.w, mh: mod.h };
      const fixedH = mod.type === 'marquee';
      const minH = mod.type === 'spotify' ? 120 : MIN.h; // Spotify's player needs ~80 px of its own
      const move = (ev) => {
        const dx = (ev.clientX - start.x) / scale, dy = (ev.clientY - start.y) / scale;
        const want = { x: mod.x, y: mod.y, w: mod.w, h: mod.h };
        if (onResize) {
          want.w = Math.min(Math.max(MIN.w, snap(start.mw + dx)), STAGE_W - mod.x);
          if (!fixedH) want.h = Math.max(minH, snap(start.mh + dy));
        } else {
          want.x = Math.max(0, Math.min(STAGE_W - mod.w, snap(start.mx + dx)));
          want.y = Math.max(0, snap(start.my + dy));
        }
        // try the full move, then sliding along one axis, so it glides along the edge of a 3D window
        const tries = onResize
          ? [want, { ...want, h: mod.h }, { ...want, w: mod.w }]
          : [want, { ...want, y: mod.y }, { ...want, x: mod.x }];
        const ok = tries.find((r) => !blockedAt(world, mod, r));
        el.classList.toggle('wm--blocked', ok !== want);
        if (ok) Object.assign(mod, ok);
        Object.assign(el.style, { left: `${mod.x}px`, top: `${mod.y}px`, width: `${mod.w}px`, height: `${mod.h}px` });
      };
      const up = () => {
        el.classList.remove('wm--blocked');
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        if (mod.w !== start.mw || mod.h !== start.mh) renderModule(mod); // drips, collage etc. depend on size
        if (mod.x !== start.mx || mod.y !== start.my || mod.w !== start.mw || mod.h !== start.mh) { layout(); onChange?.('layout'); }
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  }
  // click on empty stage → deselect
  stage.addEventListener('pointerdown', (e) => { if (e.target === stage) select(null); });

  window.addEventListener('resize', layout);


  return {
    root, stage, bg,
    render, renderModule, layout, select,
    get selected() { return world.modules.find((m) => m.id === selected) ?? null; },
    get scale() { return scale; },
    elementOf: (id) => els.get(id),
    /** Screen rect of a module's body (for placing 3D objects inside it). */
    bodyRect(id) { const el = els.get(id); return el ? el.querySelector('.wm__body').getBoundingClientRect() : null; },
    setVisible(v) { root.hidden = !v; bg.hidden = !v; },
    /** Editing on (drag, resize, select, frame) or off (exactly what the friend sees). */
    setEditing(v) {
      if (editing === v) return;
      editing = v;
      root.classList.toggle('world--editing', v);
      selected = null;
      render();
    },
    get editing() { return editing; },
  };
}
