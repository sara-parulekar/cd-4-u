// Chrome component factories. Each returns a plain DOM element styled by chrome.css.
// Use these everywhere instead of hand-writing markup, so the whole app shares one skin.
import { glyph } from './glyphs.js';

/** Tiny hyperscript helper: h('div', { class: 'x', onclick }, child, 'text') */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith('--')) el.style.setProperty(sk, sv); // CSS custom properties need setProperty
        else el.style[sk] = sv;
      }
    }
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

/** Pill button. variant: 'blue' | 'mint' | undefined. size: 'sm' | 'big'. glyph: glyph name. */
export function button({ label = '', variant, size, round = false, glyph: g, title, disabled = false, onClick } = {}) {
  const cls = ['c-btn', variant && `c-btn--${variant}`, size && `c-btn--${size}`, round && 'c-btn--round']
    .filter(Boolean).join(' ');
  const el = h('button', { class: cls, type: 'button', title: title ?? (round ? label : undefined), 'aria-label': round ? label : undefined, disabled });
  if (g) el.append(glyph(g, { size: round ? 30 : 18 }));
  if (label && !round) el.append(h('span', {}, label));
  if (onClick) el.addEventListener('click', onClick);
  return el;
}

/** Range slider with label + LCD value readout. Returns { el, input, set(v) }. */
export function slider({ label, min = 0, max = 100, step = 1, value = 50, format = (v) => v, onInput } = {}) {
  const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  const readout = h('div', { class: 'c-lcd', style: { minWidth: '54px', padding: '3px 6px', fontSize: '12px', textAlign: 'right' } });
  const sync = () => {
    const v = Number(input.value);
    input.style.setProperty('--fill', `${((v - min) / (max - min)) * 100}%`);
    readout.textContent = format(v);
  };
  input.addEventListener('input', () => { sync(); onInput?.(Number(input.value)); });
  sync();
  const el = h('div', { class: 'c-slider' }, label && h('div', { class: 'c-label' }, label), h('div', { class: 'c-slider__row' }, input, readout));
  return { el, input, set(v) { input.value = v; sync(); } };
}

/** Two-option capsule toggle (e.g. CASE | WORLD). Returns { el, get(), set(bool) }. */
export function toggle({ options = ['Off', 'On'], value = false, big = false, label, onChange } = {}) {
  const el = h('button', { class: `c-toggle${big ? ' c-toggle--big' : ''}`, type: 'button', role: 'switch', 'aria-checked': String(value), 'aria-label': label ?? options.join(' / ') },
    h('span', { class: 'c-toggle__knob' }), h('span', { class: 'c-toggle__opt' }, options[0]), h('span', { class: 'c-toggle__opt' }, options[1]));
  const api = {
    el,
    get: () => el.getAttribute('aria-checked') === 'true',
    set(v) { el.setAttribute('aria-checked', String(!!v)); },
  };
  el.addEventListener('click', () => { api.set(!api.get()); onChange?.(api.get()); });
  return api;
}

/** Small on/off switch with a text label beside it. Returns { el, get(), set(bool) }. */
export function switchControl({ label, value = false, onChange } = {}) {
  const sw = h('button', { class: 'c-toggle c-switch', type: 'button', role: 'switch', 'aria-checked': String(value), 'aria-label': label },
    h('span', { class: 'c-toggle__knob' }));
  const api = {
    el: h('label', { style: { display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' } }, sw, h('span', { class: 'c-label' }, label)),
    get: () => sw.getAttribute('aria-checked') === 'true',
    set(v) { sw.setAttribute('aria-checked', String(!!v)); },
  };
  sw.addEventListener('click', (e) => { e.preventDefault(); api.set(!api.get()); onChange?.(api.get()); });
  return api;
}

/** Segmented tabs. items: [{ id, label }]. Returns { el, select(id) }. */
export function tabs({ items, value = items[0]?.id, onChange } = {}) {
  const el = h('div', { class: 'c-tabs', role: 'tablist' });
  const btns = items.map((it) => {
    const b = h('button', { class: 'c-tab', role: 'tab', type: 'button', 'aria-selected': String(it.id === value) }, it.label);
    b.addEventListener('click', () => { api.select(it.id); onChange?.(it.id); });
    el.append(b);
    return [it.id, b];
  });
  const api = { el, select(id) { for (const [bid, b] of btns) b.setAttribute('aria-selected', String(bid === id)); } };
  return api;
}

/** LCD readout. Returns { el, set(text), setLabel(text) }. */
export function lcd({ label, text = '', big = false, dark = false } = {}) {
  const lab = h('div', { class: 'c-lcd__label' }, label ?? '');
  const body = h('pre', { class: big ? 'c-lcd__big' : '' }, text);
  const el = h('div', { class: `c-lcd${dark ? ' c-lcd--dark' : ''}` }, label && lab, body);
  return { el, set(t) { body.textContent = t; }, setLabel(t) { lab.textContent = t; } };
}

/** Skinned panel with title grip and rivets. Returns { el, body }. */
export function panel({ title = '', glass = false, children = [] } = {}) {
  const body = h('div', { class: 'c-panel__body' }, ...children);
  const el = h('section', { class: `c-panel c-rivets${glass ? ' c-panel--glass' : ''}` },
    h('div', { class: 'c-panel__title' }, h('span', {}, title), h('span', { class: 'grip' })),
    h('span', { class: 'rivet-b' }),
    body);
  return { el, body };
}

/** The blurry grainy monochrome backdrop. Call once. */
export function mountBackdrop(parent = document.body) {
  const el = h('div', { class: 'c-backdrop', 'aria-hidden': 'true' }, h('div', { class: 'c-backdrop__blur' }), h('div', { class: 'c-backdrop__grain' }));
  parent.prepend(el);
  return el;
}

export const PALETTE = ['#111214', '#f4f2ec', '#9aa2ab', '#c0262d', '#ff7bc0', '#e8b923', '#3e8d68', '#5fb4f0', '#1d5f9e', '#7a52c7'];

/** Colour beads + a custom picker. Returns { el, get(), set(hex) }. */
export function swatches({ value = PALETTE[0], colors = PALETTE, label, onChange } = {}) {
  let current = value;
  const beads = colors.map((c) => {
    const b = h('button', { class: 'c-swatch', type: 'button', title: c, 'aria-label': `Colour ${c}`, style: { '--sw': c } });
    b.addEventListener('click', () => api.set(c, true));
    return [c, b];
  });
  const picker = h('input', { type: 'color', value, 'aria-label': 'Custom colour' });
  picker.addEventListener('input', () => api.set(picker.value, true));
  const custom = h('label', { class: 'c-swatch c-swatch--custom', title: 'Custom colour' }, picker);
  const row = h('div', { class: 'c-swatches' }, ...beads.map(([, b]) => b), custom);
  const api = {
    el: h('div', { class: 'stack', style: { gap: '6px' } }, label && h('div', { class: 'c-label' }, label), row),
    get: () => current,
    /** Swap the bead colours (e.g. when a palette preset is picked). */
    setColors(list) {
      for (const [, b] of beads) b.remove();
      beads.length = 0;
      for (const c of list) {
        const b = h('button', { class: 'c-swatch', type: 'button', title: c, 'aria-label': `Colour ${c}`, style: { '--sw': c } });
        b.addEventListener('click', () => api.set(c, true));
        row.insertBefore(b, custom);
        beads.push([c, b]);
      }
      api.set(current);
    },
    set(c, emit = false) {
      current = c.toLowerCase();
      let matched = false;
      for (const [bc, b] of beads) { const on = bc.toLowerCase() === current; matched ||= on; b.setAttribute('aria-pressed', String(on)); }
      custom.setAttribute('aria-pressed', String(!matched));
      custom.style.background = matched ? '' : current;
      if (emit) onChange?.(current);
    },
  };
  api.set(value);
  return api;
}

/** Text field. Returns { el, input }. */
export function textField({ label, value = '', placeholder = '', maxLength = 120, onInput } = {}) {
  const input = h('input', { class: 'c-input', type: 'text', value, placeholder, maxlength: maxLength, 'aria-label': label });
  input.addEventListener('input', () => onInput?.(input.value));
  return { el: h('div', { class: 'stack', style: { gap: '6px' } }, label && h('div', { class: 'c-label' }, label), input), input };
}

/** Select box. options: [{ value, label }]. Returns { el, select }. */
export function selectBox({ label, options, value, onChange } = {}) {
  const select = h('select', { class: 'c-input', 'aria-label': label },
    ...options.map((o) => h('option', { value: o.value, selected: String(o.value) === String(value) }, o.label)));
  select.addEventListener('change', () => onChange?.(select.value));
  return { el: h('div', { class: 'stack', style: { gap: '6px' } }, label && h('div', { class: 'c-label' }, label), select), select };
}
