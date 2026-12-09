// The flat editor: the selected surface shown as a dieline (square insert, ring disc,
// long strip spine). Drawing here edits the same canvas the 3D model uses, live.
import { h } from '../ui/components.js';
import { makeOp as makeTextOp, replay as replayText } from '../tools/text.js';
import { shadeMetal } from '../surfaces/materialMap.js';

const MAX_W = 262; // fallback width that fits the dock
const MAX_H = 300;
const STRIP_SCALE = 0.62; // strips are long; show them bigger and let the well scroll sideways

export function createFlatEditor({ painter, getTool, getOptions, text, fit }) {
  const view = h('canvas', { class: 'flat__view', 'aria-label': 'Flat surface editor' });
  const overlay = h('canvas', { class: 'overlay', 'aria-hidden': 'true' });
  const stack = h('div', { class: 'flat__stack' }, view, overlay);
  const well = h('div', { class: 'flat__well' }, stack);
  const el = h('div', { class: 'flat' }, well);
  const vctx = view.getContext('2d', { willReadFrequently: true });
  const movable = () => ['text', 'stickers', 'image'].includes(getTool()); // tools with selectable objects // chrome shading reads pixels back
  const octx = overlay.getContext('2d');

  let surface = null;
  let scale = 1; // css px per surface px
  let dpr = 1;
  let seen = -1;
  let hover = null;

  function setSurface(s) {
    surface = s;
    seen = -1;
    el.hidden = !s;
    if (!s) return;
    const strip = s.def.shape === 'strip';
    const avail = well.clientWidth ? well.clientWidth - 22 : MAX_W;
    scale = fit ? fit(s) : strip ? STRIP_SCALE : Math.min(avail / s.w, MAX_H / s.h);
    well.classList.toggle('flat__well--strip', strip && !fit);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(s.w * scale), ch = Math.round(s.h * scale);
    for (const c of [view, overlay]) {
      c.width = Math.round(cw * dpr);
      c.height = Math.round(ch * dpr);
      c.style.width = `${cw}px`;
      c.style.height = `${ch}px`;
    }
    drawOverlay();
    render();
  }

  // the chrome "studio light" follows the pointer a little
  let light = { x: 0.35, y: -0.45 };
  let lightDirty = false;

  /** Copy the surface canvas into the view when it has changed (called every frame),
   *  then light any metal with the material layer's normals so chrome isn't flat here either. */
  function render() {
    if (!surface) return;
    const metal = surface.layer?.hasMetal;
    if (surface.version === seen && !(lightDirty && metal)) return;
    seen = surface.version;
    if (movable()) drawOverlay(); // selection box follows edits
    lightDirty = false;
    vctx.imageSmoothingQuality = 'high';
    vctx.drawImage(surface.canvas, 0, 0, view.width, view.height);
    if (metal) {
      const img = vctx.getImageData(0, 0, view.width, view.height);
      shadeMetal(img.data, view.width, view.height, surface.layer, light);
      vctx.putImageData(img, 0, 0);
    }
  }

  /** Dieline + hover preview, in surface pixels. */
  function drawOverlay() {
    if (!surface) return;
    const { w, h: H, def } = surface;
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, overlay.width, overlay.height);
    octx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    const px = 1 / scale; // one css pixel, in surface px
    octx.lineWidth = px;
    octx.setLineDash([4 * px, 3 * px]);
    octx.strokeStyle = 'rgba(29,95,158,0.9)';
    if (def.shape === 'ring') {
      const cx = w / 2, cy = H / 2, R = w / 2, r = R * def.inner;
      // dim everything that isn't printable disc
      octx.fillStyle = 'rgba(48,54,62,0.55)';
      octx.beginPath();
      octx.rect(0, 0, w, H);
      octx.arc(cx, cy, R, 0, Math.PI * 2, true);
      octx.fill();
      octx.beginPath();
      octx.arc(cx, cy, r, 0, Math.PI * 2);
      octx.fill();
      for (const rr of [R - 2 * px, r]) { octx.beginPath(); octx.arc(cx, cy, rr, 0, Math.PI * 2); octx.stroke(); }
    } else {
      const inset = def.shape === 'strip' ? 2 * px : Math.round(w * 0.03); // safe area
      octx.strokeRect(inset, inset, w - inset * 2, H - inset * 2);
    }
    octx.setLineDash([]);
    if (!movable()) return;
    text?.setHandleRadius(9 / scale);
    const hs = text?.handles(surface);
    const pl = text?.placing;
    if (hs) drawSelection(hs, px);
    else if (pl) {
      // dragging out a new block: show its width
      octx.strokeStyle = 'rgba(29,95,158,0.95)';
      octx.setLineDash([5 * px, 4 * px]);
      octx.strokeRect(Math.min(pl.x0, pl.x1), pl.y0, Math.abs(pl.x1 - pl.x0), Math.max(getOptions().textSize, Math.abs(pl.y1 - pl.y0)));
      octx.setLineDash([]);
    } else if (hover && getTool() === 'text') {
      // ghost preview of what a click would place
      const op = makeTextOp(surface, hover, getOptions());
      if (op) { octx.globalAlpha = 0.45; replayText(octx, op, surface); octx.globalAlpha = 1; }
    }
  }

  function drawSelection(hs, px) {
    const { box: b, r } = hs;
    octx.save();
    octx.translate(b.cx, b.cy);
    octx.rotate(b.rot);
    octx.strokeStyle = 'rgba(29,95,158,0.95)';
    octx.lineWidth = 1.5 * px;
    octx.setLineDash([5 * px, 3 * px]);
    octx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    octx.setLineDash([]);
    octx.restore();
    const knob = (p, label) => {
      if (!p) return;
      octx.fillStyle = '#ffffff';
      octx.strokeStyle = '#1d5f9e';
      octx.lineWidth = 1.5 * px;
      octx.beginPath(); octx.arc(p.x, p.y, r * 0.75, 0, Math.PI * 2); octx.fill(); octx.stroke();
      octx.fillStyle = '#1d5f9e';
      octx.font = `${r}px sans-serif`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillText(label, p.x, p.y + px);
    };
    knob(hs.width, '↔');
    knob(hs.rotate, '↻');
    knob(hs.del, '×');
  }

  const toSurface = (e) => {
    const r = view.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * surface.w, y: ((e.clientY - r.top) / r.height) * surface.h };
  };

  view.addEventListener('pointerdown', (e) => {
    if (!surface || e.button !== 0) return;
    e.preventDefault();
    if (painter.begin(surface, toSurface(e))) view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove', (e) => {
    if (!surface) return;
    if (!painter.active && surface.layer?.hasMetal) {
      const r = view.getBoundingClientRect();
      light = { x: ((e.clientX - r.left) / r.width - 0.5) * 1.1 + 0.1, y: ((e.clientY - r.top) / r.height - 0.5) * 1.1 - 0.2 };
      lightDirty = true;
    }
    if (painter.active) {
      // use every coalesced sample for smooth fast strokes
      const events = e.getCoalescedEvents?.() ?? [e];
      for (const ev of events.length ? events : [e]) painter.move(toSurface(ev));
      if (movable()) drawOverlay();
    } else if (movable()) {
      hover = toSurface(e);
      drawOverlay();
    }
  });
  const finish = () => { painter.end(); drawOverlay(); };
  view.addEventListener('pointerup', finish);
  view.addEventListener('pointercancel', finish);
  view.addEventListener('pointerleave', () => { if (hover) { hover = null; drawOverlay(); } });

  // re-fit when the panel changes width (window resized / layout switched)
  let lastW = 0;
  new ResizeObserver(() => {
    const w = well.clientWidth;
    if (surface && w && Math.abs(w - lastW) > (fit ? 1 : 8)) { lastW = w; setSurface(surface); }
  }).observe(well);

  return { el, setSurface, render, refreshOverlay: drawOverlay };
}
