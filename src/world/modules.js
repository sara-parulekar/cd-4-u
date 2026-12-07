// What's inside each world module. Pure DOM from the module's data.
import { h } from '../ui/components.js';
import { glyph, GLYPHS } from '../ui/glyphs.js';
import { STICKERS } from '../stickers/library.js';
import { drawSticker } from '../tools/sticker.js';
import { mulberry32 } from '../lib/random.js';
import { MODULE_TYPES } from './state.js';
import { embedUrl } from './spotify.js';
import { moduleStyle, applyStyle, moduleSeed } from './theme.js';
import { opCanvas } from '../editor/scanLooks.js';
import { preloadPhotos } from '../tools/scan.js';
import { hashString } from '../lib/random.js';

/** Header text shown on a module (MySpace-style title strip). */
export function headerOf(mod, world) {
  const d = mod.data;
  switch (mod.type) {
    case 'tracklist': return d.title || 'tracklist';
    case 'note': return d.title || 'a note for you';
    case 'about': return d.title || 'about this mix';
    case 'spotify': return world.playlist.title || 'now playing';
    case 'display': return world.playlist.title || 'the disc';
    case 'boombox': return 'play';
    case 'photos': return d.title || 'pics';
    default: return MODULE_TYPES[mod.type]?.label ?? mod.type;
  }
}

export const isStage3D = (mod) => mod.type === 'display' || mod.type === 'boombox';
export const hasHeader = (mod) => mod.type !== 'marquee' && mod.type !== 'glyphs';

export function renderBody(mod, world, { editing, st, seed }) {
  const d = mod.data;
  switch (mod.type) {
    case 'photos': return photoBody(mod, st, seed, editing);
    case 'spotify': {
      if (!world.playlist.id) return h('div', { class: 'wm-empty' }, editing ? 'Paste a Spotify playlist link in the World panel' : 'no playlist yet');
      const frame = h('iframe', {
        src: embedUrl(world.playlist.id), loading: 'lazy', title: 'Spotify playlist',
        allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture',
        style: { width: '100%', height: '100%', minHeight: '80px', border: '0', borderRadius: '12px', display: 'block' },
      });
      return h('div', { class: 'wm-spotify' }, frame, editing ? h('div', { class: 'wm-shield', title: 'Click Preview to try the player' }) : '');
    }
    case 'tracklist': {
      const lines = String(d.tracks ?? '').split('\n').filter((l) => l.trim());
      return h('ol', { class: 'wm-tracks' }, ...lines.map((l) => h('li', {}, l.replace(/^\s*\d+[.)]\s*/, ''))));
    }
    case 'note': return h('div', { class: 'wm-note' }, d.text ?? '');
    case 'about': {
      const rows = [['mix', world.playlist.title], ['from', d.from], ['to', d.to], ['date', d.date], ['mood', d.mood]].filter(([, v]) => v);
      return h('dl', { class: 'wm-about' }, ...(rows.length ? rows : [['from', '…'], ['to', '…']]).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
    }
    case 'glyphs': return glyphCluster(mod, st);
    case 'marquee': {
      const text = (d.text || ' ') + ' ';
      const track = h('div', { class: 'wm-marquee__track', style: { animationDuration: `${Math.max(4, 600 / (d.speed || 40))}s` } },
        ...Array.from({ length: 6 }, () => h('span', {}, text)));
      return h('div', { class: 'wm-marquee' }, track);
    }
    case 'display':
    case 'boombox':
      return h('div', { class: 'wm-stage3d', 'data-stage': mod.type }, editing ? h('span', { class: 'wm-stage3d__hint' }, 'drag to spin') : '');
    default: return h('div');
  }
}

/** A seeded scatter of chrome glyphs and stickers. */
function glyphCluster(mod, st) {
  const wrap = h('div', { class: 'wm-glyphs' });
  const r = mulberry32(mod.data.seed ?? 1);
  const items = mod.data.items ?? [];
  items.forEach((id, i) => {
    const size = 40 + r() * 50;
    const x = 8 + r() * 80, y = 8 + r() * 70, rot = (r() - 0.5) * 50;
    let el;
    if (GLYPHS[id]) el = glyph(id, { size, tint: ['steel', 'blue', 'mint'][i % 3] });
    else {
      const def = STICKERS.find((s) => s.id === id);
      if (!def) return;
      el = h('canvas', { width: 128, height: 128, style: { width: `${size}px`, height: `${size}px` } });
      drawSticker(el.getContext('2d'), { k: id, v: i % 2 ? 'chrome' : 'vinyl', x: 64, y: 64, a: 0, z: 100, c: st?.acc ?? '#5fb4f0', s: (mod.data.seed ?? 1) + i });
    }
    el.style.position = 'absolute';
    el.style.left = `${x}%`;
    el.style.top = `${y}%`;
    el.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    wrap.append(el);
  });
  return wrap;
}

// =====================================================================================
// The whole module: frame + title bar + buttons + address bar + decorations + body.
// Every look comes from the resolved style (theme.js) as data attributes and CSS vars.
// =====================================================================================
const slug = (t) => String(t).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mix';

export function buildModule(mod, world, { editing = false } = {}) {
  const st = moduleStyle(world, mod);
  const seed = moduleSeed(mod);
  const el = h('section', {
    class: `wm${isStage3D(mod) ? ' wm--stage3d' : ''}`, 'data-id': mod.id, 'data-type': mod.type,
    'aria-label': MODULE_TYPES[mod.type]?.label,
    style: { left: `${mod.x}px`, top: `${mod.y}px`, width: `${mod.w}px`, height: `${mod.h}px`, '--bob': `${(seed % 1000) / -400}s` },
  });
  applyStyle(el, st);
  const frameless = isStage3D(mod) && !!mod.data.frameless;
  if (frameless) { // just the 3D object, floating on the background
    el.classList.add('wm--frameless');
    el.append(h('div', { class: 'wm__body' }, renderBody(mod, world, { editing, st, seed })));
    return el;
  }
  if (isStage3D(mod)) el.append(h('div', { class: 'wm-ring' })); // the surface as a frame only
  el.append(decorations(st, seed, mod));
  const titled = hasHeader(mod);
  if (titled && (st.hs !== 'none' || st.wb !== 'none')) el.append(header(mod, world, st, seed));
  if (titled && st.ub) el.append(h('div', { class: 'wm__url' }, h('span', { class: 'wm__nav' }, '← → ⟳'), h('span', { class: 'wm__field' }, `mixtape/${slug(headerOf(mod, world))}`)));
  el.append(h('div', { class: 'wm__body' }, renderBody(mod, world, { editing, st, seed })));
  return el;
}

function header(mod, world, st, seed) {
  const title = st.hs === 'none' ? '' : h('span', { class: 'wm__title', 'data-text': headerOf(mod, world) }, headerOf(mod, world));
  const btns = buttons(st.wb);
  const head = h('div', { class: 'wm__head' }, st.wb === 'lights' ? btns : '', title, st.wb !== 'lights' ? btns : '');
  if (st.dc.includes('p')) head.append(drips(mod.w, seed));
  return head;
}

function buttons(wb) {
  if (!wb || wb === 'none') return '';
  const n = { lights: 3, orbs: 3, win: 3, x: 1, knob: 1 }[wb] ?? 0;
  const labels = wb === 'win' ? ['_', '□', '×'] : wb === 'x' ? ['×'] : [];
  return h('span', { class: `wm__btns wm__btns--${wb}`, 'aria-hidden': 'true' }, ...Array.from({ length: n }, (_, i) => h('i', {}, labels[i] ?? '')));
}

/** Slime drips hanging off the bottom of the title bar (seeded, so the friend sees the same drips). */
function drips(w, seed) {
  const r = mulberry32(seed);
  const y = 6;
  let d = `M0 0 H${w} V${y}`;
  let x = w;
  while (x > 0) {
    const nx = Math.max(0, x - (10 + r() * 26));
    if (r() < 0.6 && x - nx > 12) {
      const cx = (x + nx) / 2, rad = 2.5 + r() * 3, len = 6 + r() * 18;
      const by = y + len;
      d += ` L${(cx + rad + 3).toFixed(1)} ${y} Q${(cx + rad).toFixed(1)} ${y} ${(cx + rad).toFixed(1)} ${(y + 3).toFixed(1)} L${(cx + rad).toFixed(1)} ${by.toFixed(1)}`
        + ` A${rad.toFixed(1)} ${rad.toFixed(1)} 0 0 1 ${(cx - rad).toFixed(1)} ${by.toFixed(1)} L${(cx - rad).toFixed(1)} ${(y + 3).toFixed(1)} Q${(cx - rad).toFixed(1)} ${y} ${(cx - rad - 3).toFixed(1)} ${y}`;
    }
    d += ` L${nx.toFixed(1)} ${y}`;
    x = nx;
  }
  d += ' Z';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'wm__drips');
  svg.setAttribute('viewBox', `0 0 ${w} 30`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.innerHTML = `<path d="${d}"/><path class="hl" d="M0 1 H${w}"/>`;
  return svg;
}

const FLOATY = {
  star: '<path d="M12 1l2.6 7.4L22 11l-7.4 2.6L12 21l-2.6-7.4L2 11l7.4-2.6z"/>',
  heart: '<path d="M12 21C5 15.5 2 12.5 2 8.5 2 5.5 4.3 3 7.2 3c2 0 3.6 1.1 4.8 2.8C13.2 4.1 14.8 3 16.8 3 19.7 3 22 5.5 22 8.5c0 4-3 7-10 12.5z"/>',
  cloud: '<path d="M6.5 19C3.5 19 1 16.8 1 14c0-2.5 2-4.6 4.6-4.9C6.3 5.6 9.2 3 12.6 3c3.6 0 6.5 2.7 6.9 6.2 2 .5 3.5 2.3 3.5 4.4 0 2.7-2.2 5.4-5 5.4z"/>',
};

function decorations(st, seed, mod) {
  const deco = h('div', { class: 'wm__deco', 'aria-hidden': 'true' });
  const clip = h('div', { class: 'wm__clip' });
  deco.append(clip);
  const r = mulberry32(seed ^ 0x9e37);
  const dc = st.dc || '';
  if (dc.includes('s')) clip.append(h('div', { class: 'wm-scan' }));
  if (dc.includes('g')) clip.append(h('div', { class: 'wm-grille' }));
  if (st.mo === 'shim') clip.append(h('div', { class: 'wm-shine' }));
  if (dc.includes('d')) {
    for (let i = 0; i < 9; i++) {
      const s = 5 + r() * 15;
      clip.append(h('span', { class: 'wm-drop', style: { left: `${4 + r() * 90}%`, top: `${6 + r() * 86}%`, width: `${s}px`, height: `${s * (1 + r() * 0.25)}px` } }));
    }
  }
  if (dc.includes('r')) for (const c of ['tl', 'tr', 'bl', 'br']) deco.append(h('span', { class: `wm-rivet wm-rivet--${c}` }));
  if (dc.includes('f')) {
    const kinds = ['star', 'cloud', 'heart', 'star'];
    const spots = [[-4, -6], [102, 12], [96, 104], [-6, 70]];
    spots.forEach(([x, y], i) => {
      if (r() < 0.55) return; // only a couple per module
      const k = kinds[(i + (seed % 3)) % kinds.length];
      const size = (k === 'cloud' ? 30 : 15) + r() * 9;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', `wm-floaty wm-floaty--${k}`);
      svg.innerHTML = FLOATY[k];
      Object.assign(svg.style, { left: `${x + (r() - 0.5) * 6}%`, top: `${y + (r() - 0.5) * 6}%`, width: `${size}px`, height: `${size}px`, transform: `translate(-50%, -50%) rotate(${(r() - 0.5) * 30}deg)` });
      deco.append(svg);
    });
  }
  return deco;
}

// ---------- Photos module ----------
const photoUrls = new Map();
const decoded = new Set();
function photoUrl(op) {
  const key = hashString(JSON.stringify(op));
  if (!photoUrls.has(key)) { if (photoUrls.size > 80) photoUrls.clear(); photoUrls.set(key, opCanvas(op).toDataURL('image/png')); }
  return photoUrls.get(key);
}
function photoImg(op) {
  const img = h('img', { alt: '', draggable: 'false', class: op.t === 'im' ? 'pixelated' : '' });
  if (op.t === 'ph' && !decoded.has(op.j)) preloadPhotos([op]).then(() => { decoded.add(op.j); img.src = photoUrl(op); });
  else img.src = photoUrl(op);
  return img;
}

function photoBody(mod, st, seed, editing) {
  const d = mod.data;
  const items = (d.items ?? []).filter((e) => e?.o);
  if (!items.length) return h('div', { class: 'wm-empty' }, editing ? 'Select this module, then add photos in the Module panel' : '');
  const layout = d.layout ?? 'grid';
  const r = mulberry32(seed ^ 0x51ed);
  const capOf = (e, i) => e.c || (st.cp === 'file' ? `${slug(d.title || 'pic')}_${i + 1}.jpg` : '');
  const fig = (e, i) => {
    const cap = capOf(e, i);
    return h('figure', { class: 'wm-photo' },
      h('div', { class: 'wm-photo__img' }, photoImg(e.o), st.pfm === 'check' && r() < 0.45 ? h('span', { class: 'wm-photo__check' }, '✓') : ''),
      cap ? h('figcaption', {}, cap) : '');
  };
  const gap = `${d.gap ?? 8}px`;
  if (layout === 'single') return h('div', { class: 'wm-photos wm-photos--single' }, fig(items[0], 0));
  if (layout === 'collage') {
    const n = items.length;
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
    return h('div', { class: 'wm-photos wm-photos--collage' }, ...items.map((e, i) => {
      const f = fig(e, i);
      const cw = 100 / cols, chh = 100 / rows;
      Object.assign(f.style, {
        left: `${(i % cols) * cw + cw / 2 + (r() - 0.5) * cw * 0.35}%`,
        top: `${Math.floor(i / cols) * chh + chh / 2 + (r() - 0.5) * chh * 0.3}%`,
        width: `${cw * 0.98}%`, height: `${chh * 0.98}%`,
        transform: `translate(-50%, -50%) rotate(${((r() - 0.5) * 16).toFixed(1)}deg)`, zIndex: String(1 + Math.floor(r() * n)),
      });
      return f;
    }));
  }
  const cols = layout === 'strip' ? items.length : Math.max(1, Math.min(4, d.cols ?? 2));
  return h('div', { class: `wm-photos wm-photos--grid`, style: { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap } }, ...items.map(fig));
}
