// The top bar: wordmark, the four steps (Case → World → Preview → Send), the tape meter,
// and a status LCD (shown only while loading).
import { h } from './components.js';
import { glyph } from './glyphs.js';
import { lcd } from './components.js';

export const STEPS = [
  { id: 'case', label: 'Case' },
  { id: 'world', label: 'World' },
  { id: 'preview', label: 'Preview' },
  { id: 'send', label: 'Send' },
];

export function mountTopbar(app) {
  // ---------- steps ----------
  let onStep = null;
  let current = 'case';
  const buttons = STEPS.map((s, i) => {
    const b = h('button', { class: 'step', type: 'button', 'data-step': s.id },
      h('span', { class: 'step__n' }, String(i + 1)), h('span', { class: 'step__label' }, s.label));
    b.addEventListener('click', () => onStep?.(s.id));
    return b;
  });
  const stepper = {
    el: h('nav', { class: 'stepper', 'aria-label': 'Steps' }, ...buttons),
    set(id) {
      current = id;
      const at = STEPS.findIndex((s) => s.id === id);
      buttons.forEach((b, i) => {
        b.setAttribute('aria-current', i === at ? 'step' : 'false');
        b.classList.toggle('step--done', i < at);
      });
    },
    get: () => current,
    onStep: (fn) => { onStep = fn; },
  };
  stepper.set('case');

  // ---------- tape meter ----------
  const fill = h('div', { class: 'tape__fill' });
  const label = h('div', { class: 'tape__label' }, 'TAPE');
  const pop = h('div', { class: 'tape__pop', hidden: true, role: 'dialog', 'aria-label': 'Tape details' });
  const meterBtn = h('button', { class: 'tape', type: 'button', 'aria-label': 'Tape meter: how long the link is', 'aria-expanded': 'false' },
    h('span', { class: 'tape__reel' }), h('div', { class: 'tape__track' }, fill, h('i', { class: 'tape__mark' })), label);
  const meterEl = h('div', { class: 'tape-wrap' }, meterBtn, pop);
  meterBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    pop.hidden = !pop.hidden;
    meterBtn.setAttribute('aria-expanded', String(!pop.hidden));
  });
  document.addEventListener('pointerdown', (e) => { if (!meterEl.contains(e.target)) { pop.hidden = true; meterBtn.setAttribute('aria-expanded', 'false'); } });
  const meter = {
    el: meterEl,
    /** r = sizeReport() */
    set(r) {
      const { total, level, parts, suggestions, kb } = r;
      // the bar: 0 → comfortable size fills 70 %, comfortable → hard cap the last 30 %
      const COMF = 8 * 1024, HARD = 30 * 1024;
      const f = total <= COMF ? (total / COMF) * 0.7 : 0.7 + Math.min(1, (total - COMF) / (HARD - COMF)) * 0.3;
      fill.style.width = `${(f * 100).toFixed(1)}%`;
      meterEl.dataset.level = level;
      label.textContent = kb(total);
      pop.replaceChildren(
        h('div', { class: 'tape__title' }, level === 'over' ? 'Tape is full' : level === 'warn' ? 'Tape is getting long' : 'Tape'),
        h('p', {}, level === 'over'
          ? `This mixtape is ${kb(total)}, over the ${kb(HARD)} limit, so it can’t be sent yet. Lighten the parts below.`
          : level === 'warn'
            ? `${kb(total)}: it still works, but the link is getting long (best under ${kb(COMF)}). Some apps may struggle with it.`
            : `${kb(total)} of a comfortable ${kb(COMF)}. Everything you make is packed into the link you send.`),
        ...(suggestions.length ? [h('div', { class: 'tape__sub' }, 'Try this'), h('ul', { class: 'tape__tips' }, ...suggestions.map((s) => h('li', {}, s.text)))] : []),
        h('div', { class: 'tape__sub' }, 'What’s on the tape'),
        h('ul', { class: 'tape__parts' }, ...parts.slice(0, 8).map((p) => h('li', {}, h('span', {}, p.label), h('b', {}, kb(p.bytes))))),
      );
    },
  };

  const status = lcd({ text: 'LOADING…', dark: true });
  status.el.classList.add('topbar__status');
  app.append(h('header', { class: 'topbar' },
    h('div', { class: 'wordmark' }, glyph('disc', { size: 30 }), 'cd-r 4 u'),
    stepper.el, meterEl, status.el,
  ));
  return { stepper, meter, status };
}
