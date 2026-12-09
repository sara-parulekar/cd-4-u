// The KidPix-style Tools panel: a chunky tray of tools, then option tiles for whichever
// tool is picked. Mode tiles show a live preview stroke drawn by the real brush code.
import { h, panel, slider, tabs, swatches, textField, selectBox, switchControl, button } from '../ui/components.js';
import { glyph } from '../ui/glyphs.js';
import { TOOLS } from '../tools/index.js';
import { FILL_KINDS, PATTERNS } from '../tools/fill.js';
import { FONTS } from '../tools/fonts.js';
import { PALETTE_16 } from '../tools/pixel.js';
import { STICKERS } from '../stickers/library.js';
import { drawSticker } from '../tools/sticker.js';
import { LOOK_HINTS, processLook, lookOp, drawPreview as drawScanPreview, lookControls } from './scanLooks.js';

export const TRAY = [
  { id: 'sharpie', label: 'Marker', glyph: 'marker' },
  { id: 'chrome', label: 'Chrome', glyph: 'drop' },
  { id: 'gel', label: 'Gel', glyph: 'gel' },
  { id: 'swoosh', label: 'Swoosh', glyph: 'swoosh' },
  { id: 'air', label: 'Airbrush', glyph: 'spray' },
  { id: 'pixel', label: 'Pixel', glyph: 'pixel' },
  { id: 'holo', label: 'Holo', glyph: 'holo' },
  { id: 'text', label: 'Text', glyph: 'text' },
  { id: 'fill', label: 'Fill', glyph: 'bucket' },
  { id: 'stickers', label: 'Stickers', glyph: 'sticker' },
  { id: 'image', label: 'Photo', glyph: 'image' },
  { id: 'eraser', label: 'Eraser', glyph: 'eraser' },
];

export const PALETTES = [
  { id: 'night', label: 'Night bus', colors: ['#2a2a1e', '#7cc4ff', '#f5ec9a', '#b9a8f0', '#ffffff', '#111214'] },
  { id: 'gel', label: 'Milky gel', colors: ['#ffd1e8', '#c9f0ff', '#d9ffd1', '#fff3b8', '#e6d1ff', '#ffffff', '#d4af37', '#c0c0c8'] },
  { id: 'chrome', label: 'Chrome', colors: ['#f4f6f8', '#c4cad1', '#9aa2ab', '#6c747e', '#3d434b', '#1d2127'] },
  { id: 'candy', label: 'Y2K candy', colors: ['#ff5fa2', '#5fd4ff', '#b6ff5f', '#ffe45f', '#a46bff', '#ff9a3d'] },
  { id: 'basic', label: 'Basics', colors: ['#111214', '#f4f2ec', '#9aa2ab', '#c0262d', '#ff7bc0', '#e8b923', '#3e8d68', '#5fb4f0', '#1d5f9e', '#7a52c7'] },
  { id: 'vga', label: '16-colour', colors: PALETTE_16 },
];

// neon tube colour stacks: [glow/body, highlight, line]
const NEON_STACKS = [
  { id: 'night', label: 'Night bus', colors: ['#7cc4ff', '#f5ec9a', '#111214'] },
  { id: 'candy', label: 'Candy', colors: ['#ff7bc0', '#ffffff', '#3a1030'] },
  { id: 'lime', label: 'Lime', colors: ['#b6ff5f', '#ffffff', '#111214'] },
  { id: 'lav', label: 'Lavender', colors: ['#b9a8f0', '#fff6cc', '#111214'] },
  { id: 'chrome', label: 'Chrome', colors: ['#dfe4e9', '#ffffff', '#2b3036'] },
];

const DARK = '#2a2a1e', PAPER = '#f3f1ea';

/** Per-tool UI description. Functions receive the options object. */
export const CONFIG = {
  sharpie: { sizes: [4, 10, 18, 30], slots: [['color', 'Ink']], bg: PAPER },
  chrome: { sizes: [10, 20, 34, 54], slots: [['color', 'Tint']], bg: PAPER, toggles: [['chromeDrip', 'Drip'], ['chromeSpikes', 'Spikes']],
    hint: 'Slow down to make it pool. Touch an earlier chrome stroke and they fuse. The 3D case shows real reflections.' },
  gel: {
    sizes: [4, 8, 14, 22], bg: DARK,
    modes: { key: 'gelMode', items: [['milky', 'Milky'], ['metal', 'Metallic'], ['glit', 'Glitter']] },
    slots: (o) => (o.gelMode === 'glit' ? [['color', 'Ink'], ['color2', 'Glitter']] : [['color', 'Ink']]),
    hint: 'Try the Milky gel palette on a dark fill.',
  },
  swoosh: {
    sizes: [12, 28, 48, 80], bg: PAPER,
    modes: { key: 'swooshFill', items: [['solid', 'Solid'], ['grad', 'Gradient'], ['chrome', 'Chrome']] },
    toggles: [['swooshOutline', 'Outline'], ['swooshDouble', 'Double']],
    slots: [['color', 'Colour'], ['color2', 'Second']],
    hint: 'One quick flick = long thin tails.',
  },
  air: {
    sizes: [10, 24, 44, 72], bg: DARK,
    modes: { key: 'airMode', items: [['spray', 'Spray'], ['stip', 'Stipple'], ['neon', 'Neon tube'], ['burst', 'Burst']] },
    slots: (o) => (o.airMode === 'neon' ? [['color', 'Glow'], ['color2', 'Highlight'], ['color3', 'Line']]
      : o.airMode === 'burst' ? [['color', 'Glow'], ['color2', 'Rays']] : [['color', 'Colour']]),
    toggles: (o) => (o.airMode === 'neon' ? [['neonInline', 'Black inline']] : []),
    hint: (o) => (o.airMode === 'burst' ? 'Click to drop a starburst.' : o.airMode === 'neon' ? 'Write slowly in loops — they merge into one tube when you let go.' : ''),
  },
  pixel: {
    sizes: [3, 6, 10, 16], bg: PAPER, sizeLabel: 'Pixel size',
    toggles: [['pixelThick', 'Thick'], ['pixelDither', 'Dither fade']],
    slots: [['color', 'Colour']],
    hint: 'Pick the 16-colour palette for the full MS Paint look.',
  },
  holo: {
    sizes: [6, 14, 26, 48], bg: DARK,
    modes: { key: 'holoMode', items: [['line', 'Foil line'], ['fill', 'Foil fill-in']] },
    slots: [['color', 'Tint']],
    hint: 'Foil shifts colour as the case turns. Anything drawn on top wipes the foil underneath.',
  },
  eraser: { sizes: [10, 24, 48, 90], bg: PAPER, modes: { key: 'eraserMode', items: [['rub', 'Rub'], ['dissolve', 'Dissolve']] }, slots: [] },
  fill: { slots: [['color', 'Colour'], ['color2', 'Background']] },
  stickers: { sizes: [60, 110, 170, 260], slots: (o) => (o.stickerStyle === 'chrome' ? [['color', 'Tint']] : [['color', 'Colour']]) },
  image: { slots: (o) => (o.scanLook === 'clean' || (o.scanLook === 'copy' && o.scanMode === 'auto') ? [] : [['color', 'Ink'], ['color2', 'Paper']]) },
  text: { slots: [['color', 'Ink']] },
};
const val = (x, o) => (typeof x === 'function' ? x(o) : x);

/** Pick a tile background the ink shows up on: dark ink → paper, light ink → night ground. */
export function tileBg(cfg, o) {
  const hex = (o.color ?? '#000000').replace('#', '');
  const n = parseInt(hex, 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  if (cfg.bg === DARK) return lum < 0.3 ? PAPER : DARK;
  return lum > 0.8 ? DARK : PAPER;
}

// ---------- live preview tiles ----------
export function previewSurface(canvas, base) {
  const ctx = canvas.getContext('2d');
  let snap = null;
  return {
    ctx, canvas, w: canvas.width, h: canvas.height, def: { base, shape: 'rect' },
    touch() {},
    saveSnapshot() { snap = ctx.getImageData(0, 0, canvas.width, canvas.height); },
    restoreSnapshot() { if (snap) ctx.putImageData(snap, 0, 0); },
    dropSnapshot() {},
  };
}

export function drawPreview(canvas, toolId, opts, bg) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const tool = TOOLS[toolId];
  if (!tool) return;
  const W = canvas.width, H = canvas.height;
  if (toolId === 'eraser') { // something to erase
    ctx.fillStyle = '#5fb4f0';
    for (let x = -H; x < W; x += 14) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.lineTo(x + H + 6, 0); ctx.lineTo(x + 6, H); ctx.fill(); }
  }
  const surf = previewSurface(canvas, bg);
  const size = Math.max(3, Math.min(opts.size, H * 0.28));
  const o = { ...opts, size: toolId === 'pixel' ? Math.max(2, Math.round(opts.size / 2)) : size };
  if (toolId === 'air' && opts.airMode === 'burst') {
    const s = tool.begin(surf, { x: W / 2, y: H / 2 }, { ...o, size: H * 0.16 });
    if (s) tool.end(s, surf);
    return;
  }
  const s = tool.begin(surf, { x: 16, y: H / 2 }, o);
  if (!s) return;
  for (let i = 1; i <= 40; i++) {
    const t = i / 40;
    // slow down near the middle so speed-driven brushes show their pooling/bleeding
    tool.move?.(s, { x: 16 + t * (W - 32), y: H / 2 + Math.sin(t * Math.PI * 2) * H * 0.24 }, surf);
  }
  tool.end(s, surf);
}

// ---------- panel ----------
export function createToolPanel({ state, onToolChange, onOptionChange, fillNow, text: textCtl }) {
  const O = state.opts;
  const trayEl = h('div', { class: 'tray', role: 'toolbar', 'aria-label': 'Tools' });
  const body = h('div', { class: 'tool-options' });
  const p = panel({ title: 'Tools', children: [h('div', { class: 'stack' }, trayEl, body)] });

  const trayBtns = TRAY.map((t) => {
    const b = h('button', { class: 'tray__btn', type: 'button', title: t.soon ? `${t.label} — coming in the next pass` : t.label, 'aria-pressed': 'false', disabled: !!t.soon },
      glyph(t.glyph, { size: 36, ring: false }), h('span', {}, t.label));
    b.addEventListener('click', () => { state.tool = t.id; render(); onToolChange?.(t.id); });
    trayEl.append(b);
    return [t.id, b];
  });

  // shared colour state
  let activeSlot = 'color';
  let palette = PALETTES.find((pl) => pl.id === state.palette) ?? PALETTES[4];
  const sw = swatches({ value: O[activeSlot] ?? '#111214', colors: palette.colors, onChange: (c) => { O[activeSlot] = c; changed(); } });

  const tiles = [];
  function refreshTiles() { for (const fn of tiles) fn(); }
  function changed() { refreshTiles(); renderSlots(); onOptionChange?.(); }

  const slotsEl = h('div', { class: 'slots' });
  function renderSlots() {
    const slots = val(CONFIG[state.tool]?.slots ?? [], O);
    slotsEl.replaceChildren(...slots.map(([key, label]) => {
      const b = h('button', { class: 'slot', type: 'button', 'aria-pressed': String(key === activeSlot) },
        h('span', { class: 'slot__chip', style: { '--sw': O[key] } }), label);
      b.addEventListener('click', () => { activeSlot = key; sw.set(O[key]); renderSlots(); });
      return b;
    }));
    slotsEl.hidden = !slots.length;
  }

  function paletteRow() {
    return h('div', { class: 'palettes' }, ...PALETTES.map((pl) => {
      const b = h('button', { class: 'palette', type: 'button', title: pl.label, 'aria-label': `${pl.label} palette`, 'aria-pressed': String(pl.id === palette.id) },
        ...pl.colors.slice(0, 6).map((c) => h('i', { style: { background: c } })));
      b.addEventListener('click', () => { palette = pl; state.palette = pl.id; sw.setColors(pl.colors); render(); });
      return b;
    }));
  }

  function sizeRow(cfg) {
    const sizes = cfg.sizes;
    const fine = slider({ label: cfg.sizeLabel ?? 'Size', min: Math.max(1, Math.round(sizes[0] / 2)), max: Math.round(sizes[3] * 1.5), value: O.sizes[state.tool],
      format: (v) => `${v}px`, onInput: (v) => { O.sizes[state.tool] = v; markDots(); refreshTiles(); onOptionChange?.(); } });
    const dots = sizes.map((s, i) => {
      const b = h('button', { class: 'size-dot', type: 'button', title: `${['S', 'M', 'L', 'XL'][i]} · ${s}px`, 'aria-label': `Size ${['small', 'medium', 'large', 'extra large'][i]}` },
        h('i', { style: { width: `${6 + i * 5}px`, height: `${6 + i * 5}px` } }));
      b.addEventListener('click', () => { O.sizes[state.tool] = s; fine.set(s); markDots(); refreshTiles(); onOptionChange?.(); });
      return [s, b];
    });
    const markDots = () => dots.forEach(([s, b]) => b.setAttribute('aria-pressed', String(s === O.sizes[state.tool])));
    markDots();
    return h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'row' }, ...dots.map(([, b]) => b)), fine.el);
  }

  function modeTiles(cfg) {
    const { key, items } = cfg.modes;
    const wrap = h('div', { class: 'tiles' });
    for (const [id, label] of items) {
      const cv = h('canvas', { width: 192, height: 104 });
      const b = h('button', { class: 'tile', type: 'button', 'aria-pressed': String(O[key] === id) }, cv, h('span', {}, label));
      b.addEventListener('click', () => { O[key] = id; if (!val(cfg.slots, O).some(([k]) => k === activeSlot)) activeSlot = 'color'; render(); onOptionChange?.(); });
      const draw = () => { const o = { ...O, [key]: id, size: O.sizes[state.tool] }; drawPreview(cv, state.tool, o, tileBg(cfg, o)); };
      tiles.push(draw);
      draw();
      wrap.append(b);
    }
    return wrap;
  }

  function singlePreview(cfg) {
    const cv = h('canvas', { width: 560, height: 104, class: 'preview-strip' });
    const draw = () => { const o = { ...O, size: O.sizes[state.tool] }; drawPreview(cv, state.tool, o, tileBg(cfg, o)); };
    tiles.push(draw);
    draw();
    return cv;
  }

  function toggles(cfg) {
    const list = val(cfg.toggles ?? [], O);
    if (!list.length) return '';
    return h('div', { class: 'row' }, ...list.map(([key, label]) =>
      switchControl({ label, value: !!O[key], onChange: (v) => { O[key] = v; refreshTiles(); onOptionChange?.(); } }).el));
  }

  function neonStacks() {
    return h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'c-label' }, 'Tube colours'),
      h('div', { class: 'palettes' }, ...NEON_STACKS.map((st) => {
        const b = h('button', { class: 'palette palette--stack', type: 'button', title: st.label, 'aria-label': `${st.label} tube colours` },
          ...st.colors.map((c) => h('i', { style: { background: c } })));
        b.addEventListener('click', () => { [O.color, O.color2, O.color3] = st.colors; sw.set(O[activeSlot]); changed(); });
        return b;
      })));
  }

  const hintEl = (text) => (text ? h('div', { class: 'c-label', style: { lineHeight: '1.8' } }, text) : '');

  function render() {
    tiles.length = 0;
    for (const [id, b] of trayBtns) b.setAttribute('aria-pressed', String(id === state.tool));
    const cfg = CONFIG[state.tool] ?? {};
    const slots = val(cfg.slots ?? [], O);
    if (!slots.some(([k]) => k === activeSlot)) activeSlot = slots[0]?.[0] ?? 'color';
    sw.set(O[activeSlot] ?? '#111214');
    renderSlots();
    const colourBlock = slots.length ? h('div', { class: 'stack', style: { gap: '8px' } }, slotsEl, paletteRow(), sw.el) : '';
    body.replaceChildren();

    if (state.tool === 'text') return renderText(colourBlock);
    if (state.tool === 'fill') return renderFill(colourBlock);
    if (state.tool === 'stickers') return renderStickers(cfg, colourBlock);
    if (state.tool === 'image') return renderScan(colourBlock);

    body.append(
      cfg.modes ? modeTiles(cfg) : singlePreview(cfg),
      state.tool === 'air' && O.airMode === 'neon' ? neonStacks() : '',
      toggles(cfg),
      cfg.sizes ? sizeRow(cfg) : '',
      colourBlock,
      hintEl(val(cfg.hint, O)),
    );
  }

  function renderText(colourBlock) {
    const isRing = state.surfaceShape === 'ring';
    const selected = textCtl?.selected;
    // multi-line box: Return = new line; it grows to fit
    const area = h('textarea', { class: 'c-input c-textarea', rows: 2, 'aria-label': 'Text', placeholder: 'side A\nfor you' });
    area.value = O.text;
    const grow = () => { area.style.height = 'auto'; area.style.height = `${Math.min(220, area.scrollHeight + 2)}px`; };
    area.addEventListener('input', () => { O.text = area.value; grow(); onOptionChange?.(); });
    requestAnimationFrame(grow);
    const alignRow = h('div', { class: 'row' }, ...[['l', 'Left'], ['c', 'Centre'], ['r', 'Right']].map(([id, label]) => {
      const b = h('button', { class: 'align-btn', type: 'button', title: label, 'aria-label': `Align ${label.toLowerCase()}`, 'aria-pressed': String(O.align === id) },
        ...[1, 0.6, 0.85].map((w) => h('i', { style: { width: `${w * 100}%`, marginLeft: id === 'l' ? '0' : id === 'r' ? 'auto' : 'auto', marginRight: id === 'c' ? 'auto' : id === 'l' ? 'auto' : '0' } })));
      b.addEventListener('click', () => { O.align = id; alignRow.querySelectorAll('.align-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); onOptionChange?.(); });
      return b;
    }));
    body.append(
      selected ? h('div', { class: 'c-lcd', style: { fontSize: '12px' } }, 'EDITING SELECTED TEXT') : '',
      h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'c-label' }, 'Text · Return for a new line'), area),
      selectBox({ label: 'Font', value: O.font, options: FONTS.map((f, i) => ({ value: i, label: f.label })), onChange: (v) => { O.font = Number(v); onOptionChange?.(); } }).el,
      h('div', { class: 'c-label' }, 'Align'), alignRow,
      slider({ label: 'Size', min: 10, max: 220, value: O.textSize, format: (v) => `${v}px`, onInput: (v) => { O.textSize = v; onOptionChange?.(); } }).el,
      slider({ label: 'Line spacing', min: 0.7, max: 2.2, step: 0.05, value: O.lineHeight, format: (v) => `${v.toFixed(2)}×`, onInput: (v) => { O.lineHeight = v; onOptionChange?.(); } }).el,
      slider({ label: 'Letter spacing', min: -6, max: 40, step: 1, value: O.letterSpacing, format: (v) => `${v}px`, onInput: (v) => { O.letterSpacing = v; onOptionChange?.(); } }).el,
      slider({ label: 'Curve', min: -100, max: 100, step: 5, value: O.curve, format: (v) => (v === 0 ? 'flat' : `${v > 0 ? '∩' : '∪'}${Math.abs(v)}`), onInput: (v) => { O.curve = v; onOptionChange?.(); } }).el,
      slider({ label: 'Rotate', min: -180, max: 180, step: 5, value: O.rotation, format: (v) => `${v}°`, onInput: (v) => { O.rotation = v; onOptionChange?.(); } }).el,
      isRing ? switchControl({ label: 'Wrap around disc', value: O.wrapAround, onChange: (v) => { O.wrapAround = v; onOptionChange?.(); } }).el : '',
      colourBlock,
      selected ? h('div', { class: 'row' },
        button({ label: 'Done', size: 'sm', onClick: () => textCtl.deselect() }),
        button({ label: 'Delete', size: 'sm', onClick: () => textCtl.remove() })) : '',
      hintEl(selected
        ? 'Drag the box to move it, ↔ to change its width (words re-wrap), ↻ to rotate. Delete key removes it.'
        : 'Click to place, or drag to set a box width so words wrap. Click placed text to edit it.'),
    );
  }

  // ---------- stickers ----------
  function renderStickers(cfg, colourBlock) {
    const grid = h('div', { class: 'sticker-grid' });
    for (const def of STICKERS) {
      const cv = h('canvas', { width: 96, height: 96 });
      const b = h('button', { class: 'tile sticker-tile', type: 'button', title: def.label, 'aria-label': `${def.label} sticker`, 'aria-pressed': String(O.sticker === def.id) }, cv);
      const draw = () => {
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, 96, 96);
        drawSticker(ctx, { k: def.id, v: O.stickerStyle, x: 48, y: 48, a: 0, z: 70, c: O.color, s: 7 });
      };
      tiles.push(draw);
      draw();
      b.addEventListener('click', () => { O.sticker = def.id; grid.querySelectorAll('.sticker-tile').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); onOptionChange?.(); });
      grid.append(b);
    }
    const styles = h('div', { class: 'row' }, ...[['vinyl', 'Vinyl'], ['flat', 'Flat print'], ['chrome', 'Chrome']].map(([id, label]) => {
      const b = h('button', { class: 'c-btn c-btn--sm', type: 'button', 'aria-pressed': String(O.stickerStyle === id) }, label);
      b.addEventListener('click', () => { O.stickerStyle = id; render(); onOptionChange?.(); });
      return b;
    }));
    const selected = textCtl?.selected?.t === 'st';
    body.append(
      selected ? h('div', { class: 'c-lcd', style: { fontSize: '12px' } }, 'EDITING SELECTED STICKER') : '',
      grid, h('div', { class: 'c-label' }, 'Style'), styles, sizeRow(cfg), colourBlock,
      selected ? h('div', { class: 'row' },
        button({ label: 'Done', size: 'sm', onClick: () => textCtl.deselect() }),
        button({ label: 'Delete', size: 'sm', onClick: () => textCtl.remove() })) : '',
      hintEl(selected
        ? 'Drag it to move, ↻ to rotate, ↔ to resize. Changing the shape, style or colour here updates it.'
        : 'Click to drop. Stickers tumble and land a little off from where you aim. Click a placed sticker to move, rotate or resize it.'));
  }

  // ---------- photo / scan ----------
  let scanSource = null; // the uploaded image (kept in memory only; the tape stores the processed version)
  function renderScan(colourBlock) {
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const preview = h('canvas', { class: 'scan-preview', width: 240, height: 240 });
    const sizeLcd = h('div', { class: 'c-lcd', style: { fontSize: '12px' } }, 'NO IMAGE YET');
    const reprocess = () => {
      if (!scanSource) return;
      O.scan = processLook(scanSource, O, O.color, O.color2);
      // preview = the real op, drawn by the same code that draws it on the case
      const op = lookOp(O.scan, { x: 0, y: 0 }, { ...O, scanSize: 240, scanRotate: 0 });
      const { bytes, text } = drawScanPreview(preview, op);
      sizeLcd.textContent = text;
      sizeLcd.style.color = bytes > 6000 ? '#8a1f1f' : '';
      onOptionChange?.();
    };
    tiles.push(reprocess); // colour changes re-run the scan (ink/paper)
    file.addEventListener('change', () => {
      const f = file.files?.[0];
      if (!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => { scanSource = img; render(); URL.revokeObjectURL(url); };
      img.src = url;
    });
    const L = O.scanLook;
    const { looks, settings } = lookControls(O, { reprocess, rerender: () => render() });
    const imgSelected = ['im', 'ht', 'as', 'ph'].includes(textCtl?.selected?.t);
    body.append(
      imgSelected ? h('div', { class: 'c-lcd', style: { fontSize: '12px' } }, 'EDITING SELECTED IMAGE') : '',
      button({ label: scanSource ? 'Choose another image…' : 'Choose an image…', variant: 'blue', glyph: 'image', onClick: () => file.click() }), file,
      h('div', { class: 'c-label' }, 'Look'), looks,
      h('div', { class: 'scan-well' }, preview), sizeLcd,
      ...settings,
      slider({ label: 'Print size', min: 40, max: 1000, step: 10, value: O.scanSize, format: (v) => `${v}px`, onInput: (v) => { O.scanSize = v; onOptionChange?.(); } }).el,
      slider({ label: 'Rotate', min: -180, max: 180, value: O.scanRotate, format: (v) => `${v}°`, onInput: (v) => { O.scanRotate = v; onOptionChange?.(); } }).el,
      colourBlock,
      imgSelected ? h('div', { class: 'row' },
        button({ label: 'Done', size: 'sm', onClick: () => textCtl.deselect() }),
        button({ label: 'Delete', size: 'sm', onClick: () => textCtl.remove() })) : '',
      hintEl(imgSelected
        ? 'Drag it to move, ↻ to rotate, ↔ to resize. Print size, rotate and ink/paper here change it.'
        : `${LOOK_HINTS[L]} Click the surface to paste it down. Click a pasted image to move, rotate or resize it.`),
    );
    if (scanSource) reprocess();
  }

  function renderFill(colourBlock) {
    const extra = h('div', { class: 'tool-options' });
    const buildExtra = () => {
      extra.replaceChildren();
      if (O.fillKind === 'pattern') {
        extra.append(
          tabs({ items: PATTERNS, value: O.pattern, onChange: (id) => { O.pattern = id; } }).el,
          slider({ label: 'Pattern size', min: 8, max: 160, value: O.patternScale, format: (v) => `${v}px`, onInput: (v) => { O.patternScale = v; } }).el,
        );
      }
      if (O.fillKind === 'grain') extra.append(slider({ label: 'Grain', min: 5, max: 100, value: O.grainAmount, format: (v) => `${v}`, onInput: (v) => { O.grainAmount = v; } }).el);
    };
    body.append(
      tabs({ items: FILL_KINDS, value: O.fillKind, onChange: (id) => { O.fillKind = id; buildExtra(); } }).el,
      extra,
      colourBlock,
      button({ label: 'Fill surface', variant: 'blue', glyph: 'bucket', onClick: fillNow }),
      hintEl('Or click the surface. Fill covers everything under it. Background is used by patterns.'),
    );
    buildExtra();
  }

  render();
  return { el: p.el, render, panel: p };
}
