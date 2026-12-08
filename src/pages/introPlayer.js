// The intro's media player, built from Sara's artwork (originals in reference/assets/intro,
// web copies in public/intro). Stacked like her file:
//   back layer (behind the three.js canvas):
//     under.webp   toplayer1 (body) + toplayer2 (dark section) + the blue pill and droplet
//     buttons      dial, the three spin buttons, the continue bar (default + lighter hover image)
//     panel.webp   the circle / cd4u panel from "top 2", with toplayer3's shadow taken out
//   the 3D disc (the canvas), in the circle
//   front layer:
//     frame.webp   toplayer3 as-is, so its shadow falls on the buttons and the disc
//     round button on the black ball, with its silver ring over it
//     invisible hit areas + the disc's drag area: hovering or pressing one lights up / presses
//     the artwork underneath
//
// Every position is in the artwork's own pixels (the 3480 × 2304 mockup) and becomes a % here.
import { h } from '../ui/components.js';

export const ART_W = 3480, ART_H = 2304;
const BASE = `${import.meta.env.BASE_URL}intro/`;
export const introAsset = (name) => `${BASE}${name}`;

// [x, y, w, h] in mockup pixels
const BOX = {
  disc: [513, 466, 1180, 1180], // inside the round recess (centre 1103, 1056); the disc is drawn to fit it
  dial: [2501, 469, 661, 661],
  spinTop: [2120, 158, 153, 153],
  spinRight: [2355, 266, 109, 109],
  spinLeft: [1928, 243, 110, 110],
  bar: [645, 1776, 1361, 131],
  round: [2243, 1830, 181, 181],
  ring: [2174, 1758, 356, 356], // the silver ring around the round button (its centre lines up with the button's)
};

const place = (el, [x, y, w, hgt]) => {
  Object.assign(el.style, {
    left: `${(x / ART_W) * 100}%`, top: `${(y / ART_H) * 100}%`,
    width: `${(w / ART_W) * 100}%`, height: `${(hgt / ART_H) * 100}%`,
  });
  return el;
};
const img = (name, cls = '') => h('img', { src: introAsset(name), alt: '', draggable: 'false', class: cls });

/**
 * One button: its artwork (default + lighter hover image) goes in the back layer, an invisible
 * hit area goes in the front layer. Returns { art, hit }; hit is the real <button>.
 */
function artButton(box, base, light, label, { pill = false } = {}) {
  const art = place(h('div', { class: 'ip-art', 'aria-hidden': 'true' }, img(base), img(light, 'ip-art__light')), box);
  const hit = place(h('button', { class: `ip-hit${pill ? ' ip-hit--pill' : ''}`, type: 'button', 'aria-label': label, title: label }), box);
  hit.addEventListener('pointerenter', () => { if (!hit.disabled) art.classList.add('is-hover'); });
  hit.addEventListener('pointerleave', () => art.classList.remove('is-hover', 'is-down'));
  hit.addEventListener('focus', () => { if (hit.matches(':focus-visible')) art.classList.add('is-hover'); });
  hit.addEventListener('blur', () => art.classList.remove('is-hover'));
  hit.addEventListener('pointerdown', () => { if (!hit.disabled) art.classList.add('is-down'); });
  hit.addEventListener('pointerup', () => art.classList.remove('is-down'));
  return { art, hit };
}

export function buildPlayer({ draft }) {
  const dial = artButton(BOX.dial, 'dial.webp', 'dial-hi.webp', 'Burn a new mixtape');
  const spins = [
    { kind: 'spin', ...artButton(BOX.spinTop, 'blue.webp', 'blue-hi.webp', 'Spin') },
    { kind: 'flip', ...artButton(BOX.spinLeft, 'blue.webp', 'blue-hi.webp', 'Flip') },
    { kind: 'wobble', ...artButton(BOX.spinRight, 'black.webp', 'black-hi.webp', 'Wobble') },
  ];
  const contLabel = draft ? 'Continue where I left off' : 'Nothing to continue yet';
  const bar = artButton(BOX.bar, 'bar.webp', 'bar-hi.webp', contLabel, { pill: true });
  const round = artButton(BOX.round, 'round.webp', 'round-hi.webp', contLabel);
  for (const b of [bar, round]) {
    b.art.classList.toggle('ip-art--dim', !draft);
    b.hit.classList.toggle('ip-hit--off', !draft);
  }

  const spot = place(h('div', { class: 'intro__spot ip-spot', 'aria-label': 'A CD: drag to spin it', role: 'img' }), BOX.disc);

  const back = h('div', { class: 'ip' },
    img('under.webp', 'ip-layer'),
    dial.art, ...spins.map((s) => s.art), bar.art,
    img('panel.webp', 'ip-layer'));
  const front = h('div', { class: 'ip' },
    img('frame.webp', 'ip-layer'),
    round.art,
    place(img('ring.webp', 'ip-part'), BOX.ring),
    spot, dial.hit, ...spins.map((s) => s.hit), bar.hit, round.hit);

  return {
    front, back, spot,
    dial: dial.hit,
    spins: spins.map(({ kind, hit }) => ({ kind, el: hit })),
    cont: [bar.hit, round.hit],
  };
}
