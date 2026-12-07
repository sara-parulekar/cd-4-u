// Controls for a Module style: preset tiles + grouped settings with "changed" dots.
// Used twice: the page's Module style (left panel) and one module's overrides (right panel).
import { h, button, slider, switchControl } from '../ui/components.js';
import { FONTS } from '../tools/fonts.js';
import {
  PRESETS, PRESET_ORDER, SURFACES, BORDERS, SHADOWS, HEADERS, BUTTONS, CASES, EFFECTS, SIZES, INSIDES,
  PHOTO_FRAMES, CAPTIONS, DECOS, MOTIONS, COLOURS, applyStyle,
} from './theme.js';

/** A tiny live module drawn with the real CSS (used as a preset tile). */
export function miniModule(style, label) {
  const el = h('div', { class: 'wm wm--mini' },
    h('div', { class: 'wm__head' }, style.wb === 'lights' ? h('span', { class: 'wm__btns wm__btns--lights' }, h('i'), h('i'), h('i')) : '',
      h('span', { class: 'wm__title' }, label), ['orbs', 'win', 'x'].includes(style.wb) ? h('span', { class: `wm__btns wm__btns--${style.wb}` }, ...(style.wb === 'x' ? [h('i', {}, '×')] : [h('i'), h('i'), h('i')])) : ''),
    h('div', { class: 'wm__body' }, h('div', { class: 'wm-mini-lines' }, h('i'), h('i'), h('i'))));
  applyStyle(el, style);
  if (style.hs === 'none') el.querySelector('.wm__head').remove();
  return el;
}

/**
 * get(): the current resolved style. base(): what it falls back to (preset or page).
 * set(key, value): change one setting. onPreset(id): a tile was clicked. reset(): clear changes.
 */
export function styleControls({ get, base, set, onPreset, reset, resetLabel, presetValue }) {
  const dots = new Map(); // key → dot element
  const refreshDots = () => {
    const cur = get(), b = base();
    for (const [k, dot] of dots) dot.hidden = cur[k] === b[k];
  };
  const dot = (key) => { const d = h('span', { class: 'st-dot', title: 'Changed from the preset' }); dots.set(key, d); return d; };
  const label = (text, ...keys) => h('div', { class: 'c-label st-label' }, text, ...keys.map(dot));
  const change = (k, v) => { set(k, v); refreshDots(); };

  const choice = (key, items) => {
    const row = h('div', { class: 'row st-row' });
    for (const [id, text] of items) {
      const b = h('button', { class: 'c-btn c-btn--sm', type: 'button', 'aria-pressed': String(get()[key] === id) }, text);
      b.addEventListener('click', () => { change(key, id); row.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
      row.append(b);
    }
    return row;
  };
  const fontSel = (key) => {
    const sel = h('select', { class: 'c-input', 'aria-label': key === 'hf' ? 'Title font' : 'Text font' },
      ...FONTS.map((f, i) => h('option', { value: i, selected: get()[key] === i }, f.label)));
    sel.addEventListener('change', () => change(key, Number(sel.value)));
    return sel;
  };
  const colours = () => h('div', { class: 'st-colours' }, ...COLOURS.map(([k, text]) => {
    const input = h('input', { type: 'color', value: get()[k], 'aria-label': text });
    input.addEventListener('input', () => change(k, input.value));
    return h('label', { class: 'st-colour' }, input, h('span', {}, text), dot(k));
  }));
  const decos = () => h('div', { class: 'row st-row' }, ...DECOS.map(([id, text]) => {
    const b = h('button', { class: 'c-btn c-btn--sm', type: 'button', 'aria-pressed': String(get().dc.includes(id)) }, text);
    b.addEventListener('click', () => {
      const cur = get().dc;
      const next = (cur.includes(id) ? cur.replace(id, '') : cur + id).split('').sort().join('');
      change('dc', next);
      b.setAttribute('aria-pressed', String(next.includes(id)));
    });
    return b;
  }));
  const group = (title, open, ...children) => {
    const d = h('details', { class: 'st-group', ...(open ? { open: true } : {}) }, h('summary', {}, title), h('div', { class: 'stack st-body' }, ...children));
    return d;
  };

  const cur = get();
  const tiles = h('div', { class: 'st-tiles' }, ...PRESET_ORDER.map((id) => {
    const t = h('button', { class: 'st-tile', type: 'button', title: PRESETS[id].label, 'aria-pressed': String(presetValue?.() === id) },
      miniModule(PRESETS[id], 'abc'), h('span', {}, PRESETS[id].label));
    t.addEventListener('click', () => onPreset(id));
    return t;
  }));

  const el = h('div', { class: 'stack st' },
    tiles,
    group('Surface & colour', true, label('Surface', 'sf'), choice('sf', SURFACES), label('Colours'), colours()),
    group('Frame', false,
      label('Corners', 'r'),
      slider({ label: '', min: 0, max: 30, value: cur.r, format: (v) => (v >= 30 ? 'pill' : `${v}px`), onInput: (v) => change('r', v) }).el,
      label('Border', 'bd'), choice('bd', BORDERS), label('Shadow', 'sh'), choice('sh', SHADOWS)),
    group('Title bar & buttons', false,
      label('Title bar', 'hs'), choice('hs', HEADERS), label('Window buttons', 'wb'), choice('wb', BUTTONS),
      h('div', { class: 'st-label' }, switchControl({ label: 'Address bar', value: !!cur.ub, onChange: (v) => change('ub', v ? 1 : 0) }).el, dot('ub'))),
    group('Type', false,
      label('Title font', 'hf'), fontSel('hf'), label('Text font', 'bf'), fontSel('bf'),
      label('Title case', 'tc'), choice('tc', CASES), label('Title effect', 'te'), choice('te', EFFECTS), label('Text size', 'ts'), choice('ts', SIZES)),
    group('Inside', false, label('Content sits', 'in'), choice('in', INSIDES)),
    group('Photo frames', false, label('Frame', 'pfm'), choice('pfm', PHOTO_FRAMES), label('Captions', 'cp'), choice('cp', CAPTIONS)),
    group('Decorations', false, label('Extras', 'dc'), decos()),
    group('Motion', false, label('Motion', 'mo'), choice('mo', MOTIONS)),
    button({ label: resetLabel, size: 'sm', onClick: reset }),
  );
  refreshDots();
  return el;
}
