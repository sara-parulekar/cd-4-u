// The Case step's interface, built from "case interface 2.svg" + "buttons interface.svg"
// (reference/assets/case). Same approach as the intro: the artboard keeps its proportions and
// scales to fit the window; every piece of the artwork is an image at its place on the artboard,
// in the artwork's own stacking order, so buttons that sit under the chrome frame stay under it.
//
// Layers (back → front):
//   .cp-bg            Asset 1 background (same as the intro)
//   #viewport         the 3D case (it may spill outside the big circle; the frame stays on top)
//   .cp               the artboard: buttons under the frame, the two orbs (flat editor on the left,
//                     tool preview on the right), the frame, the nav pills, the tape meter, live text
//   .cp-hits          invisible buttons, each clipped to its button's visible outline
import { MAX_BYTES, MAX_LABEL } from '../tape/limits.js';
import { h } from '../ui/components.js';
import { ART_W, ART_H, STATICS, BUTTONS, LEFT_ORB, RIGHT_ORB } from './caseArt.js';
import { createFlatEditor } from '../editor/flatEditor.js';
import { CONFIG, tileBg, drawPreview, previewSurface } from '../editor/toolPanel.js';
import { TOOLS } from '../tools/index.js';
import { FILL_KINDS, PATTERNS } from '../tools/fill.js';
import { FONTS, fontCss, fontWeight, fontStyle } from '../tools/fonts.js';
import { LOOKS, processLook, lookOp, drawPreview as drawScanPreview } from '../editor/scanLooks.js';
import { STICKERS } from '../stickers/library.js';
import { drawSticker } from '../tools/sticker.js';
import { TRAY_PRESETS } from '../surfaces/build.js';

export const caseAsset = (name) => `${import.meta.env.BASE_URL}case/${name}`;

// ---------- what the buttons do ----------
const SURFACE_BTNS = { 'surf-all': 'all', 'surf-front': 'front', 'surf-inside': 'inside', 'surf-spineL': 'spineL', 'surf-disc': 'disc',
  'surf-spineR': 'spineR', 'surf-tray': 'tray', 'surf-under': 'under', 'surf-back': 'back' };
const TOOL_BTNS = { 'tool-pen': 'pen', 'tool-spray': 'spray', 'tool-fill': 'fill', 'tool-photo': 'photo', 'tool-text': 'text', 'tool-stickers': 'stickers' };
const NAV_BTNS = { 'nav-case': 'case', 'nav-world': 'world', 'nav-preview': 'preview', 'nav-send': 'send' };
// each ball paints in the colour it's drawn in
const COLOURS = { 'col-white': '#f4f4f1', 'col-black': '#111214', 'col-brown': '#9a4c16', 'col-red': '#c0262d', 'col-pink': '#d0609c',
  'col-yellow': '#d8c62a', 'col-green': '#6d9a2c', 'col-navy': '#0c1458', 'col-purple': '#6a3db0', 'col-blue': '#1d6fa8' };
const LABELS = {
  'surf-all': 'Whole case', 'surf-front': 'Front', 'surf-inside': 'Inside', 'surf-spineL': 'Spine L', 'surf-disc': 'Disc', 'surf-spineR': 'Spine R',
  'surf-tray': 'Tray', 'surf-under': 'Disc underside', 'surf-back': 'Back',
  'tool-pen': 'Pens (click again for the next pen)', 'tool-spray': 'Spray (click again for the next spray)', 'tool-fill': 'Fill (click again for the next fill)',
  'tool-photo': 'Photo (click again for the next look)', 'tool-text': 'Text (click again for the next font)', 'tool-stickers': 'Stickers (click again for the next style)',
  'size-0': 'Small', 'size-1': 'Medium', 'size-2': 'Large', 'size-3': 'Extra large',
  'col-rainbow': 'Custom colour',
  'act-open': 'Open the case', 'act-eject': 'Eject the disc', 'act-close': 'Close the case', 'act-idle': 'Idle float',
  'act-undo': 'Undo', 'act-redo': 'Redo', 'act-clear': 'Clear this surface',
  'nav-case': '01 case', 'nav-world': '02 build', 'nav-preview': '03 preview', 'nav-send': '04 send',
  'meter-pill': 'Tape: how big the mixtape is',
};

// Each tool button holds a set of modes; clicking the tool again (or < >) steps through them.
const GROUPS = {
  pen: [
    { label: 'marker', tool: 'sharpie' },
    { label: 'liquid chrome', tool: 'chrome' },
    { label: 'milky gel', tool: 'gel', set: { gelMode: 'milky' } },
    { label: 'metallic gel', tool: 'gel', set: { gelMode: 'metal' } },
    { label: 'glitter gel', tool: 'gel', set: { gelMode: 'glit' } },
    { label: 'swoosh', tool: 'swoosh', set: { swooshFill: 'solid' } },
    { label: 'gradient swoosh', tool: 'swoosh', set: { swooshFill: 'grad' } },
    { label: 'chrome swoosh', tool: 'swoosh', set: { swooshFill: 'chrome' } },
    { label: 'pixel', tool: 'pixel' },
    { label: 'holo foil', tool: 'holo', set: { holoMode: 'line' } },
    { label: 'foil fill-in', tool: 'holo', set: { holoMode: 'fill' } },
    { label: 'eraser', tool: 'eraser', set: { eraserMode: 'rub' } },
    { label: 'dissolve eraser', tool: 'eraser', set: { eraserMode: 'dissolve' } },
  ],
  spray: [
    { label: 'spray', tool: 'air', set: { airMode: 'spray' } },
    { label: 'stipple', tool: 'air', set: { airMode: 'stip' } },
    { label: 'neon tube', tool: 'air', set: { airMode: 'neon' } },
    { label: 'starburst', tool: 'air', set: { airMode: 'burst' } },
  ],
  fill: [
    ...FILL_KINDS.filter((k) => k.id !== 'pattern').map((k) => ({ label: `${k.label.toLowerCase()} fill`, tool: 'fill', set: { fillKind: k.id } })),
    ...PATTERNS.map((p) => ({ label: p.label.toLowerCase(), tool: 'fill', set: { fillKind: 'pattern', pattern: p.id } })),
  ],
  photo: LOOKS.map(([id, label]) => ({ label: label.toLowerCase(), tool: 'image', set: { scanLook: id } })),
  text: FONTS.map((f, i) => ({ label: f.label.toLowerCase(), tool: 'text', set: { font: i } })),
  stickers: [
    { label: 'vinyl stickers', tool: 'stickers', set: { stickerStyle: 'vinyl' } },
    { label: 'flat print stickers', tool: 'stickers', set: { stickerStyle: 'flat' } },
    { label: 'chrome stickers', tool: 'stickers', set: { stickerStyle: 'chrome' } },
  ],
};
// the four pearls: small → extra large, per tool (key = which option they set)
const SIZES = {
  text: { key: 'textSize', sizes: [36, 72, 120, 190] },
  image: { key: 'scanSize', sizes: [140, 260, 420, 680] },
  fill: { key: 'patternScale', sizes: [24, 48, 90, 150] },
};
const sizeSpec = (tool) => SIZES[tool] ?? (CONFIG[tool]?.sizes ? { key: null, sizes: CONFIG[tool].sizes } : null);

// ---------- small helpers ----------
const pct = (v, of) => `${(v / of) * 100}%`;
function place(el, [x, y, w, hh]) {
  Object.assign(el.style, { left: pct(x, ART_W), top: pct(y, ART_H), width: pct(w, ART_W), height: pct(hh, ART_H) });
  return el;
}
const img = (name, box, cls = '') => place(h('img', { class: `cp-img ${cls}`, src: caseAsset(`${name}.webp`), alt: '', draggable: 'false', decoding: 'async' }), box);
const circleBox = ([cx, cy, r]) => [cx - r, cy - r, r * 2, r * 2];

/** The little chrome-and-blue < > keys inside the right orb. */
function arrowKey(dir) {
  const id = `cpk${dir}`;
  const chevron = dir < 0 ? 'M14.6 9.5L10 16l4.6 6.5' : 'M17.4 9.5L22 16l-4.6 6.5';
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><defs>
    <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdfdfd"/><stop offset=".45" stop-color="#9ba1a8"/><stop offset=".55" stop-color="#5d636b"/><stop offset="1" stop-color="#e6e9ec"/></linearGradient>
    <radialGradient id="${id}b" cx=".42" cy=".3" r=".8"><stop offset="0" stop-color="#7cc8ff"/><stop offset=".45" stop-color="#1b5fa8"/><stop offset="1" stop-color="#06204a"/></radialGradient>
    <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#aeb6bf"/></linearGradient></defs>
    <circle cx="16" cy="16" r="15" fill="url(#${id}r)"/><circle cx="16" cy="16" r="12" fill="url(#${id}b)"/>
    <ellipse cx="14.5" cy="10" rx="7" ry="3.2" fill="#fff" opacity=".35"/>
    <path d="${chevron}" fill="none" stroke="#04152e" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" opacity=".55" transform="translate(0 .8)"/>
    <path d="${chevron}" fill="none" stroke="url(#${id}c)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/**
 * api: { state, surfaces, rig, text, painter, current(), selectSurface(id), setActive(id), focus(id),
 *        setStep(id), fillNow(), optionsChanged(), setTray(id) }
 */
export function createCaseUI(api) {
  const { state } = api;
  const O = state.opts;
  state.view = state.view ?? state.surface;

  // ---------- DOM ----------
  const bgArt = h('div', { class: 'cp-bgart' }, h('img', { src: caseAsset('screen-bg.jpg'), alt: '', draggable: 'false' }));
  const bg = h('div', { class: 'cp-bg', 'aria-hidden': 'true' }, bgArt);
  const art = h('div', { class: 'cp' });
  const hits = h('div', { class: 'cp-hits' });
  const root = h('div', { class: 'cp-root' }, art);
  art.append(hits);
  document.body.append(bg, root);
  document.body.classList.add('cp-on');

  const layer = (el) => { art.insertBefore(el, hits); return el; };
  const staticLayer = (name) => layer(img(name, STATICS[name], 'cp-static'));

  // one button = its normal image + its light image + an invisible clipped hit area
  const btns = {};
  function button(name, { onClick, hiMode = 'hover', label } = {}) {
    const def = BUTTONS[name];
    const b = { name, def };
    if (def.box) b.normal = layer(img(name, def.box, 'cp-btn'));
    if (def.hi) b.hi = layer(img(`${name}-hi`, def.hi, `cp-hi cp-hi--${hiMode}`));
    if (def.box && onClick) {
      const hit = place(h('button', { class: 'cp-hit', type: 'button', 'aria-label': label ?? LABELS[name] ?? name, title: label ?? LABELS[name] ?? '', 'data-cursor': 'hand' }), def.box);
      if (def.poly) hit.style.clipPath = `polygon(${def.poly.map(([x, y]) => `${x}% ${y}%`).join(',')})`;
      const set = (cls, on) => { b.normal?.classList.toggle(cls, on); b.hi?.classList.toggle(cls, on); };
      hit.addEventListener('pointerenter', () => set('is-hover', true));
      hit.addEventListener('pointerleave', () => { set('is-hover', false); set('is-down', false); });
      hit.addEventListener('pointerdown', (e) => { if (e.button === 0) set('is-down', true); });
      hit.addEventListener('pointerup', () => set('is-down', false));
      hit.addEventListener('focus', () => set('is-hover', hit.matches(':focus-visible')));
      hit.addEventListener('blur', () => set('is-hover', false));
      hit.addEventListener('click', (e) => { if (!hit.classList.contains('is-off')) onClick(e); });
      hits.append(hit);
      b.hit = hit;
    }
    b.on = (v) => { b.hi?.classList.toggle('is-on', !!v); b.normal?.classList.toggle('is-on', !!v); b.hit?.setAttribute('aria-pressed', String(!!v)); };
    b.off = (v) => { b.normal?.classList.toggle('is-off', !!v); b.hi?.classList.toggle('is-off', !!v); b.hit?.classList.toggle('is-off', !!v); if (b.hit) b.hit.disabled = !!v; };
    btns[name] = b;
    return b;
  }

  // labels light up while their group is in use
  const groupOf = (name) => (name.startsWith('tool-') ? 'lbl-toolbar' : name.startsWith('size-') ? 'lbl-size' : name.startsWith('col-') ? 'lbl-color' : null);
  let flashTimer = 0;
  function lightLabel(lbl, on) { btns[lbl]?.hi?.classList.toggle('is-on', on); }
  function flashLabel(lbl) {
    for (const l of ['lbl-toolbar', 'lbl-size', 'lbl-color']) lightLabel(l, l === lbl);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { if (!hoverGroup) lightLabel(lbl, false); }, 700);
  }
  let hoverGroup = null;

  // ---- artwork order (back → front), as in the SVG ----
  // Layer 1: the buttons that tuck under the frame
  for (const name of ['surf-all', 'lbl-toolbar', 'surf-front', 'surf-tray', 'surf-under', 'surf-inside', 'surf-back', 'tool-pen', 'tool-stickers',
    'surf-spineL', 'tool-photo', 'tool-fill', 'surf-spineR', 'surf-disc', 'size-0', 'size-1', 'size-2', 'size-3', 'tool-spray', 'tool-text',
    'col-white', 'col-black', 'col-brown', 'col-red', 'col-pink', 'col-yellow', 'col-green', 'col-navy', 'col-purple', 'col-blue', 'col-rainbow']) {
    if (SURFACE_BTNS[name]) button(name, { onClick: () => selectView(SURFACE_BTNS[name]) });
    else if (TOOL_BTNS[name]) button(name, { onClick: () => pickGroup(TOOL_BTNS[name]) });
    else if (name.startsWith('size-')) button(name, { hiMode: 'select', onClick: () => pickSize(Number(name.slice(5))) });
    else if (COLOURS[name]) button(name, { hiMode: 'none', label: `Colour: ${name.slice(4)}`, onClick: () => pickColour(COLOURS[name]) });
    else if (name === 'col-rainbow') button(name, { hiMode: 'none', onClick: () => showWheel(true) });
    else if (name === 'lbl-toolbar') button(name, { hiMode: 'select' });
  }
  // black dots on the pearls: the brush sizes
  const pearlDots = [0, 1, 2, 3].map((i) => {
    const [x, y, w, hh] = BUTTONS[`size-${i}`].box;
    const d = [3.2, 5.2, 7.4, 9.8][i];
    return layer(place(h('i', { class: 'cp-dot' }), [x + w / 2 - d / 2 - 0.6, y + hh / 2 - d / 2 - 0.4, d, d]));
  });
  staticLayer('logo');
  button('lbl-color', { hiMode: 'select' });
  button('lbl-size', { hiMode: 'select' });
  staticLayer('rorb');
  button('act-open', { onClick: () => api.rig.ensure('open') });
  button('act-eject', { onClick: () => api.rig.ensure('ejected') });
  button('act-close', { onClick: () => api.rig.ensure('closed') });
  let idle = false;
  button('act-idle', { onClick: () => { idle = !idle; api.rig.setIdle(idle); btns['act-idle'].on(idle); } });
  button('act-redo', { onClick: () => { api.text.deselect(); api.current()?.redo(); } });
  button('act-undo', { onClick: () => { api.text.deselect(); api.current()?.undo(); } });
  button('act-clear', { onClick: () => { api.text.deselect(); api.current()?.apply({ t: 'clear' }); } });
  staticLayer('lorb');

  // ---- the two orbs ----
  const leftOrb = layer(place(h('div', { class: 'cp-orb cp-orb--left' }), circleBox(LEFT_ORB)));
  const rightOrb = layer(place(h('div', { class: 'cp-orb cp-orb--right' }), circleBox(RIGHT_ORB)));

  staticLayer('frame');
  for (const name of ['nav-case', 'nav-world', 'nav-preview', 'nav-send']) button(name, { onClick: () => api.setStep(NAV_BTNS[name]) });
  staticLayer('rings');
  const meterFill = layer(img('meter-fill-hi', BUTTONS['meter-fill'].hi, 'cp-meter-fill'));
  staticLayer('track');
  const meterPop = h('div', { class: 'cp-pop', hidden: true });
  button('meter-pill', { hiMode: 'select', onClick: () => { meterPop.hidden = !meterPop.hidden; } });
  staticLayer('top');

  // live text (Michroma)
  const textWrap = layer(h('div', { class: 'cp-text' }));
  let meterText = null;
  fetch(caseAsset('text.svg')).then((r) => r.text()).then((svg) => {
    textWrap.innerHTML = svg;
    meterText = textWrap.querySelector('#cp-meter');
    if (lastReport) setMeter(lastReport);
  }).catch(() => {});
  art.append(place(meterPop, [1060, 700, 300, 104]));

  // hovering a group lights its label
  for (const [name, b] of Object.entries(btns)) {
    const g = groupOf(name);
    if (!g || !b.hit) continue;
    b.hit.addEventListener('pointerenter', () => { hoverGroup = g; lightLabel(g, true); });
    b.hit.addEventListener('pointerleave', () => { hoverGroup = null; lightLabel(g, false); });
  }

  // ================= left orb: the flat editor =================
  const fit = (s) => {
    const D = leftOrb.clientWidth || 250;
    if (s.def.shape === 'ring') return (0.9 * D) / s.w;
    if (s.def.shape === 'strip') return (0.88 * D) / s.w;
    return (0.84 * D) / Math.hypot(s.w, s.h);
  };
  const flat = createFlatEditor({ painter: api.painter, getTool: () => state.tool, getOptions: api.getOptions, text: api.text, fit });
  flat.el.classList.add('cp-flat');
  const overview = createOverview();
  leftOrb.append(flat.el, overview.el);

  /** Every piece laid out flat (the "cd + case" view). Click a piece to work on it. */
  function createOverview() {
    const cv = h('canvas', { class: 'cp-overview', 'aria-label': 'All surfaces, laid out flat', 'data-cursor': 'hand' });
    const ctx = cv.getContext('2d');
    const G = 40; // gap
    const CELLS = { inside: [0, 0], front: [1024 + G, 0], back: [2 * (1024 + G), 0], disc: [1024 + G, 1024 + G], under: [2 * (1024 + G) + 256, 1024 + G + 256] };
    const STRIPS = { spineL: [0, 1024 + G + 380], spineR: [0, 1024 + G + 380 + 48 + G * 2] };
    const LW = 3 * 1024 + 2 * G, LH = 2 * 1024 + G;
    let k = 1, ox = 0, oy = 0, seen = '', hover = null;
    const rects = () => {
      const out = [];
      for (const [id, [x, y]] of Object.entries({ ...CELLS, ...STRIPS })) {
        const s = api.surfaces.get(id);
        if (s) out.push({ id, s, x, y, w: s.w, h: s.h });
      }
      return out;
    };
    function size() {
      const D = leftOrb.clientWidth || 250;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(D * dpr); cv.height = Math.round(D * dpr);
      cv.style.width = cv.style.height = `${D}px`;
      // the largest LW × LH box that fits in the circle
      const diag = Math.hypot(LW, LH);
      k = (0.9 * D * dpr) / diag;
      ox = (cv.width - LW * k) / 2; oy = (cv.height - LH * k) / 2;
      seen = '';
    }
    function draw(force = false) {
      if (cv.hidden) return;
      const list = rects();
      const key = list.map((r) => r.s.version).join(',') + (hover ?? '');
      if (key === seen && !force) return;
      seen = key;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(k, 0, 0, k, ox, oy);
      for (const r of list) {
        ctx.save();
        if (r.s.def.shape === 'ring') {
          ctx.beginPath();
          ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, Math.PI * 2);
          ctx.arc(r.x + r.w / 2, r.y + r.h / 2, (r.w / 2) * r.s.def.inner, 0, Math.PI * 2, true);
          ctx.clip();
        }
        ctx.drawImage(r.s.canvas, r.x, r.y, r.w, r.h);
        ctx.restore();
        if (hover === r.id) {
          ctx.strokeStyle = '#7cc8ff';
          ctx.lineWidth = 3 / k;
          ctx.beginPath();
          if (r.s.def.shape === 'ring') ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, Math.PI * 2);
          else ctx.rect(r.x, r.y, r.w, r.h);
          ctx.stroke();
        }
      }
    }
    const pick = (e) => {
      const b = cv.getBoundingClientRect();
      const sx = cv.width / b.width;
      const x = ((e.clientX - b.left) * sx - ox) / k, y = ((e.clientY - b.top) * sx - oy) / k;
      const pad = 24;
      return rects().find((r) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad)?.id ?? null;
    };
    cv.addEventListener('pointermove', (e) => { const id = pick(e); if (id !== hover) { hover = id; cv.dataset.cursor = id ? 'hand' : ''; draw(); } });
    cv.addEventListener('pointerleave', () => { hover = null; draw(); });
    cv.addEventListener('click', (e) => { const id = pick(e); if (id) selectView(id); });
    new ResizeObserver(() => { size(); draw(true); }).observe(leftOrb);
    return { el: cv, draw, size };
  }

  // ================= right orb: the multi-use preview =================
  const modeLabel = h('div', { class: 'cp-mode' });
  const prev = h('canvas', { class: 'cp-prev', width: 320, height: 320 });
  const wheel = h('canvas', { class: 'cp-wheel', width: 320, height: 320, hidden: true, 'aria-label': 'Colour wheel', 'data-cursor': 'hand' });
  const swatch = h('div', { class: 'cp-swatch', hidden: true });
  const area = h('textarea', { class: 'cp-textarea', rows: 3, 'aria-label': 'Text', placeholder: 'type here', hidden: true, spellcheck: 'false' });
  const hint = h('div', { class: 'cp-hint' });
  const prevK = h('button', { class: 'cp-key cp-key--l', type: 'button', 'aria-label': 'Previous', 'data-cursor': 'hand' });
  const nextK = h('button', { class: 'cp-key cp-key--r', type: 'button', 'aria-label': 'Next', 'data-cursor': 'hand' });
  prevK.innerHTML = arrowKey(-1);
  nextK.innerHTML = arrowKey(1);
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
  rightOrb.append(modeLabel, prev, wheel, swatch, area, hint, prevK, nextK, file);

  // ---------- tool state ----------
  const modeIndex = { pen: 0, spray: 0, fill: 0, photo: 0, text: 0, stickers: 0 };
  let group = 'pen';
  let wheelOn = false;
  let scanSource = null;

  function applyMode() {
    const m = GROUPS[group][modeIndex[group]];
    state.tool = m.tool;
    if (m.set) Object.assign(O, m.set);
    if (group === 'photo') reprocess();
  }
  function pickGroup(g) {
    showWheel(false);
    if (g === group) modeIndex[g] = (modeIndex[g] + 1) % GROUPS[g].length; // click again: next mode
    if (g === 'stickers') previewSeed += 3; // a fresh handful in the preview
    group = g;
    applyMode();
    flashLabel('lbl-toolbar');
    api.toolChanged();
    refresh();
  }
  function step(dir) {
    if (isTray()) {
      const i = TRAY_PRESETS.findIndex((p) => p.id === state.tray);
      api.setTray(TRAY_PRESETS[(i + dir + TRAY_PRESETS.length) % TRAY_PRESETS.length].id);
      refresh();
      return;
    }
    const n = GROUPS[group].length;
    modeIndex[group] = (modeIndex[group] + dir + n) % n;
    applyMode();
    api.toolChanged();
    refresh();
  }
  prevK.addEventListener('click', () => step(-1));
  nextK.addEventListener('click', () => step(1));

  /** Which pearl is lit: the preset the size is set to, or -1 for a custom size (or no sizes). */
  function sizeIndex() {
    const spec = sizeSpec(state.tool);
    if (!spec) return -1;
    const v = sizeNow(spec);
    return spec.sizes.findIndex((x) => Math.abs(x - v) < 0.5);
  }
  const sizeNow = (spec) => (spec.key ? O[spec.key] : O.sizes[state.tool]) ?? spec.sizes[1];

  // ---------- a custom size: drag up / down (or scroll) on the brush preview in the right orb ----------
  // up = bigger. Ranges a bit past the pearls both ways; the size shows in the orb while it changes.
  const sizeTip = h('div', { class: 'cp-sizetip', 'aria-live': 'polite' });
  rightOrb.append(sizeTip);
  let tipTimer = 0;
  const sizeRange = (spec) => [Math.max(1, Math.round(spec.sizes[0] / 3)), Math.round(spec.sizes[3] * 2)];
  const canSize = () => !isTray() && !wheelOn && !!sizeSpec(state.tool);
  function setCustomSize(v) {
    const spec = sizeSpec(state.tool);
    if (!spec) return;
    const [lo, hi] = sizeRange(spec);
    const n = Math.round(Math.min(hi, Math.max(lo, v)));
    if (spec.key) O[spec.key] = n; else O.sizes[state.tool] = n;
    sizeTip.textContent = `${n} px`;
    sizeTip.classList.add('is-on');
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => sizeTip.classList.remove('is-on'), 900);
    api.optionsChanged(); // a selected text / image resizes with it
    refresh();
  }
  let sizeDrag = null, dragged = false;
  prev.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !canSize()) return;
    sizeDrag = { y: e.clientY, v0: sizeNow(sizeSpec(state.tool)), id: e.pointerId };
    dragged = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!sizeDrag || e.pointerId !== sizeDrag.id) return;
    const dy = sizeDrag.y - e.clientY; // up = bigger
    if (!dragged && Math.abs(dy) < 4) return;
    if (!dragged) { dragged = true; try { prev.setPointerCapture(e.pointerId); } catch {} }
    setCustomSize(sizeDrag.v0 * Math.pow(1.015, dy));
  });
  const endDrag = () => { sizeDrag = null; };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  // a drag isn't a click (the photo preview opens the file picker on click, the fill preview fills)
  prev.addEventListener('click', (e) => { if (dragged) { e.stopImmediatePropagation(); dragged = false; } }, true);
  rightOrb.addEventListener('wheel', (e) => {
    if (!canSize() || e.target === area) return;
    e.preventDefault();
    const steps = Math.max(-4, Math.min(4, -e.deltaY / 40)); // trackpads send many small steps, mice a few big ones
    setCustomSize(sizeNow(sizeSpec(state.tool)) * Math.pow(1.06, steps));
  }, { passive: false });
  function pickSize(i) {
    const spec = sizeSpec(state.tool);
    flashLabel('lbl-size');
    if (!spec) return;
    if (spec.key) O[spec.key] = spec.sizes[i]; else O.sizes[state.tool] = spec.sizes[i];
    api.optionsChanged();
    refresh();
  }
  function pickColour(c) {
    O.color = c;
    showWheel(false, true);
    flashLabel('lbl-color');
    if (group === 'photo') reprocess();
    api.optionsChanged();
    refresh();
  }

  // ---------- colour wheel (the rainbow ball) ----------
  let wheelPt = null;
  function drawWheel() {
    const W = wheel.width, R = W / 2;
    const ctx = wheel.getContext('2d');
    const im = ctx.createImageData(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x - R, dy = y - R, r = Math.hypot(dx, dy) / R;
      if (r > 1) continue;
      const [cr, cg, cb] = wheelColour(Math.atan2(dy, dx), r);
      const i = (y * W + x) * 4;
      im.data[i] = cr; im.data[i + 1] = cg; im.data[i + 2] = cb;
      im.data[i + 3] = r > 0.985 ? Math.round((1 - r) / 0.015 * 255) : 255;
    }
    ctx.putImageData(im, 0, 0);
    if (wheelPt) {
      ctx.lineWidth = 3; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.arc(wheelPt.x, wheelPt.y, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#000';
      ctx.beginPath(); ctx.arc(wheelPt.x, wheelPt.y, 11, 0, Math.PI * 2); ctx.stroke();
    }
  }
  function showWheel(on, keep = false) {
    wheelOn = on;
    if (on) { flashLabel('lbl-color'); drawWheel(); }
    if (!on && !keep && !Object.values(COLOURS).includes(O.color)) { /* keep the custom colour */ }
    refresh();
  }
  let wheelDrag = false;
  const wheelPick = (e) => {
    const b = wheel.getBoundingClientRect();
    const R = wheel.width / 2;
    let x = ((e.clientX - b.left) / b.width) * wheel.width - R, y = ((e.clientY - b.top) / b.height) * wheel.width - R;
    const r = Math.min(1, Math.hypot(x, y) / R);
    const a = Math.atan2(y, x);
    wheelPt = { x: R + Math.cos(a) * r * R, y: R + Math.sin(a) * r * R };
    const [cr, cg, cb] = wheelColour(a, r);
    O.color = `#${[cr, cg, cb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    drawWheel();
    if (group === 'photo') reprocess();
    api.optionsChanged();
    markColours();
  };
  wheel.addEventListener('pointerdown', (e) => { wheelDrag = true; wheel.setPointerCapture(e.pointerId); wheelPick(e); });
  wheel.addEventListener('pointermove', (e) => { if (wheelDrag) wheelPick(e); });
  wheel.addEventListener('pointerup', () => { wheelDrag = false; refresh(); });

  // ---------- text / photo / fill inputs ----------
  area.addEventListener('input', () => { O.text = area.value; api.optionsChanged(); });
  area.addEventListener('keydown', (e) => e.stopPropagation()); // Delete/Backspace edit the text, not the selection
  prev.addEventListener('click', () => {
    if (group === 'photo' && state.tool === 'image') file.click();
    else if (state.tool === 'fill' && !isTray()) api.fillNow();
  });
  file.addEventListener('change', () => {
    const f = file.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => { scanSource = im; reprocess(); api.text.armImage?.(); URL.revokeObjectURL(url); refresh(); };
    im.src = url;
    file.value = '';
  });
  let scanText = '';
  function reprocess() {
    if (!scanSource) return;
    O.scan = processLook(scanSource, O, O.color, O.color2);
    api.optionsChanged();
  }

  // ---------- drawing the preview ----------
  const PAPER = '#f3f1ea';
  function drawBrushPreview() {
    const ctx = prev.getContext('2d');
    const W = prev.width;
    if (state.tool === 'stickers') {
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, W);
      const z = Math.min(150, Math.max(60, O.sizes.stickers * 0.6));
      const picks = [[0.32, 0.36, -14], [0.68, 0.4, 18], [0.5, 0.7, 6]];
      picks.forEach(([x, y, a], i) => {
        const def = STICKERS[(previewSeed + i * 7) % STICKERS.length];
        drawSticker(ctx, { k: def.id, v: O.stickerStyle, x: x * W, y: y * W, a: a * 10, z, c: O.color, s: 11 + i });
      });
      return;
    }
    if (state.tool === 'fill') {
      const surf = previewSurface(prev, PAPER);
      ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, W);
      const sess = TOOLS.fill.begin(surf, { x: W / 2, y: W / 2 }, { ...O, size: 10, patternScale: O.patternScale * 0.5 });
      const op = sess && TOOLS.fill.end(sess, surf);
      if (op) TOOLS.fill.replay(ctx, op, surf);
      return;
    }
    const cfg = CONFIG[state.tool] ?? {};
    const size = O.sizes[state.tool] ?? 10;
    const o = { ...O, size };
    drawPreview(prev, state.tool, o, tileBg(cfg, o));
  }
  let previewSeed = 0;
  function drawPhotoPreview() {
    const ctx = prev.getContext('2d');
    const W = prev.width;
    ctx.fillStyle = O.scan ? PAPER : '#0b1830'; ctx.fillRect(0, 0, W, W);
    if (!O.scan) { scanText = ''; return; }
    const op = lookOp(O.scan, { x: 0, y: 0 }, { ...O, scanSize: 240, scanRotate: 0 });
    const tmp = document.createElement('canvas');
    const { text: t } = drawScanPreview(tmp, op, 240);
    scanText = t;
    const k = Math.min((W * 0.72) / tmp.width, (W * 0.72) / tmp.height);
    ctx.drawImage(tmp, (W - tmp.width * k) / 2, (W - tmp.height * k) / 2, tmp.width * k, tmp.height * k);
  }

  const isTray = () => state.view === 'tray';
  function refresh() {
    const tray = isTray();
    const m = GROUPS[group][modeIndex[group]];
    // which tool button is lit
    for (const [name, g] of Object.entries(TOOL_BTNS)) btns[name].on(!tray && g === group);
    // which surface is lit
    for (const [name, id] of Object.entries(SURFACE_BTNS)) btns[name].on(state.view === id);
    // pearls (grey = selected)
    const si = tray ? -1 : sizeIndex();
    for (let i = 0; i < 4; i++) btns[`size-${i}`].on(i === si);
    pearlDots.forEach((d, i) => { d.classList.toggle('is-dim', tray || !sizeSpec(state.tool)); d.classList.toggle('is-on', i === si); });
    markColours();
    // the orb
    const showText = !tray && !wheelOn && state.tool === 'text';
    const showPhoto = !tray && !wheelOn && state.tool === 'image';
    wheel.hidden = !wheelOn;
    swatch.hidden = !tray || wheelOn;
    area.hidden = !showText;
    prev.hidden = wheelOn || tray || showText;
    prevK.hidden = nextK.hidden = wheelOn;
    prev.classList.toggle('is-click', showPhoto || (!tray && state.tool === 'fill'));
    prev.dataset.cursor = prev.classList.contains('is-click') ? 'hand' : '';
    if (wheelOn) {
      modeLabel.textContent = 'custom color';
      hint.textContent = 'click or drag to pick';
    } else if (tray) {
      const p = TRAY_PRESETS.find((t) => t.id === state.tray) ?? TRAY_PRESETS[0];
      modeLabel.textContent = `${p.label.toLowerCase()} tray`;
      swatch.style.setProperty('--sw', p.swatch);
      hint.textContent = '< > tray material';
    } else if (showText) {
      modeLabel.textContent = m.label;
      area.value = O.text;
      Object.assign(area.style, { fontFamily: fontCss(O.font), fontWeight: fontWeight(O.font), fontStyle: fontStyle(O.font), color: O.color,
        background: tileBg({ bg: PAPER }, O) === PAPER ? 'radial-gradient(circle at 50% 30%, #ffffff, #e9e6dc 75%)' : '' });
      hint.textContent = 'click the case to place';
    } else if (showPhoto) {
      drawPhotoPreview();
      modeLabel.textContent = m.label;
      hint.textContent = O.scan ? (scanText.toLowerCase() || 'click to stamp · shift-click picks one up') : 'click to choose an image';
    } else {
      drawBrushPreview();
      modeLabel.textContent = m.label;
      hint.textContent = state.tool === 'fill' ? 'click here or the case to fill' : state.tool === 'stickers' ? 'click or drag on the case' : 'drag or scroll here to resize';
    }
    rightOrb.dataset.tool = state.tool;
  }
  function markColours() {
    const custom = !Object.values(COLOURS).includes(O.color);
    for (const [name, c] of Object.entries(COLOURS)) btns[name].on(!wheelOn && O.color === c);
    btns['col-rainbow'].on(wheelOn || custom);
  }

  // ---------- views ----------
  function selectView(id) {
    flashLabel(null);
    if (id === 'all') {
      state.view = 'all';
      api.text.deselect();
      flat.el.hidden = true;
      overview.el.hidden = false;
      overview.size();
      overview.draw(true);
      api.focus('all');
    } else {
      state.view = id;
      api.selectSurface(id); // calls surfaceChanged() below
    }
    refresh();
  }

  // ---------- tape meter ----------
  let lastReport = null;
  function setMeter(r) {
    lastReport = r;
    const f = Math.min(1, r.total / MAX_BYTES);
    meterFill.style.clipPath = `inset(0 ${(100 - (3 + f * 95)).toFixed(1)}% 0 0)`;
    meterFill.classList.toggle('is-empty', r.total <= 0);
    const full = r.total >= MAX_BYTES;
    btns['meter-pill'].on(full);
    if (meterText) meterText.textContent = `${r.kb(r.total)} / ${MAX_LABEL}`;
    btns['meter-pill'].hit.title = `${r.kb(r.total)} of ${MAX_LABEL}`;
    meterPop.replaceChildren(
      h('b', {}, full ? 'tape is full' : 'tape'),
      h('span', {}, `${r.kb(r.total)} of ${MAX_LABEL}. everything you make is packed into the burned cd.`),
      ...r.parts.slice(0, 3).map((p) => h('span', { class: 'cp-pop__part' }, `${p.label.toLowerCase()} · ${r.kb(p.bytes)}`)),
    );
  }
  document.addEventListener('pointerdown', (e) => { if (!meterPop.hidden && !meterPop.contains(e.target) && e.target !== btns['meter-pill'].hit) meterPop.hidden = true; });
  /** An image didn't fit on the tape (2 MB): say so, by the meter and in the orb. */
  let fullTimer = 0;
  function tapeFull() {
    meterPop.replaceChildren(
      h('b', {}, 'tape is full'),
      h('span', {}, `that image won’t fit: a cd holds ${MAX_LABEL}. try a smaller look (photocopy, halftone), or remove something first.`));
    meterPop.hidden = false;
    hint.textContent = `no room on the tape (${MAX_LABEL})`;
    clearTimeout(fullTimer);
    fullTimer = setTimeout(() => { meterPop.hidden = true; refresh(); }, 4000);
  }

  // ---------- undo / redo / clear availability ----------
  function refreshActions() {
    const s = api.current();
    const live = state.view !== 'tray' && !!s;
    btns['act-undo'].off(!live || !s.canUndo);
    btns['act-redo'].off(!live || !s.canRedo);
    btns['act-clear'].off(!live || !s.ops.length);
  }

  // first paint
  previewSeed = Math.floor(Math.random() * STICKERS.length);
  applyMode();
  btns['nav-case'].on(true);

  return {
    root, bg, art, flat, overview,
    get idle() { return idle; },
    tapeFull,
    refresh, refreshActions, setMeter, selectView,
    /** The editor picked a surface (from a button, or by clicking the 3D case). */
    surfaceChanged() {
      const s = api.current();
      if (state.view !== 'all') {
        const single = !!s && state.view !== 'tray';
        flat.el.hidden = !single;
        overview.el.hidden = single;
        if (single) flat.setSurface(s);
        else { overview.size(); overview.draw(true); }
      }
      refreshActions();
      refresh();
    },
    render() { if (!flat.el.hidden) flat.render(); overview.draw(); },
    /** Which tool icon the cursor shows over a paintable surface ('' = none, e.g. the tray). */
    cursorTool: () => (isTray() || wheelOn ? '' : group),
    setStep(id) { for (const [name, s] of Object.entries(NAV_BTNS)) btns[name].on(s === id); },
    /** Where the big circle is on screen (px), for centring the 3D case in it. */
    stageCircle(circle) {
      const b = art.getBoundingClientRect();
      if (!b.width) return null;
      const k = b.width / ART_W;
      return { x: b.left + circle[0] * k, y: b.top + circle[1] * k, r: circle[2] * k };
    },
  };
}

/** Colour wheel: hue around the circle; white in the middle → pure colour → toward black at the rim. */
function wheelColour(angle, r) {
  const hue = ((angle * 180) / Math.PI + 360) % 360;
  const [pr, pg, pb] = hsl(hue, 1, 0.5);
  let c;
  if (r < 0.55) { const t = r / 0.55; c = [255 + (pr - 255) * t, 255 + (pg - 255) * t, 255 + (pb - 255) * t]; }
  else { const t = ((r - 0.55) / 0.45) * 0.85; c = [pr * (1 - t), pg * (1 - t), pb * (1 - t)]; }
  return c.map((v) => Math.round(Math.max(0, Math.min(255, v))));
}
function hsl(hh, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + hh / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
