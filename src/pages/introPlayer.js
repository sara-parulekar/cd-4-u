// The intro's media player, built from Sara's artwork (originals in reference/assets/intro,
// web copies in public/intro). Two layers, drawn at exactly the same size and position:
//   back  (behind the three.js canvas): the background + the screen
//   front (in front of the canvas):     the player body with the screen cut out, and the buttons
// so the 3D disc shows on the screen and the body hides anything outside it.
//
// Every position is in the artwork's own pixels (the 3480 × 2304 mockup) and becomes a % here.
import { h } from '../ui/components.js';

export const ART_W = 3480, ART_H = 2304;
const BASE = `${import.meta.env.BASE_URL}intro/`;
export const introAsset = (name) => `${BASE}${name}`;

// [x, y, w, h] in mockup pixels
const BOX = {
  screen: [338, 384, 2105, 1389],
  disc: [865, 553, 1050, 1050], // the drag area; the disc is drawn to fit it
  dial: [2501, 469, 661, 661],
  spinTop: [2120, 158, 153, 153],
  spinRight: [2362, 261, 109, 109],
  spinLeft: [1942, 247, 106, 106],
  bar: [645, 1776, 1361, 131],
  round: [2243, 1830, 181, 181],
};

const place = (el, [x, y, w, hgt]) => {
  Object.assign(el.style, {
    left: `${(x / ART_W) * 100}%`, top: `${(y / ART_H) * 100}%`,
    width: `${(w / ART_W) * 100}%`, height: `${(hgt / ART_H) * 100}%`,
  });
  return el;
};
const img = (name, cls = '') => h('img', { src: introAsset(name), alt: '', draggable: 'false', class: cls });

/** A button made of a default image and a lighter one that fades in on hover. */
function artButton(box, base, light, label) {
  const b = h('button', { class: 'ip-btn', type: 'button', 'aria-label': label, title: label },
    img(base, 'ip-btn__base'), img(light, 'ip-btn__light'));
  return place(b, box);
}

export function buildPlayer({ draft }) {
  const dial = artButton(BOX.dial, 'dial.webp', 'dial-hi.webp', 'Burn a new mixtape');
  const spins = [
    { kind: 'spin', el: artButton(BOX.spinTop, 'blue.webp', 'blue-hi.webp', 'Spin') },
    { kind: 'flip', el: artButton(BOX.spinLeft, 'blue.webp', 'blue-hi.webp', 'Flip') },
    { kind: 'wobble', el: artButton(BOX.spinRight, 'black.webp', 'black-hi.webp', 'Wobble') },
  ];
  const contLabel = draft ? 'Continue where I left off' : 'Nothing to continue yet';
  const bar = artButton(BOX.bar, 'bar.webp', 'bar-hi.webp', contLabel);
  const round = artButton(BOX.round, 'round.webp', 'round-hi.webp', contLabel);
  const cont = [bar, round];
  for (const b of cont) b.classList.toggle('ip-btn--dim', !draft);
  dial.classList.add('ip-btn--dial');
  bar.classList.add('ip-btn--pill');

  const spot = place(h('div', { class: 'intro__spot ip-spot', 'aria-label': 'A CD: drag to spin it', role: 'img' }), BOX.disc);

  const front = h('div', { class: 'ip' },
    img('body.webp', 'ip-layer'), spot, dial, ...spins.map((s) => s.el), bar, round);
  const back = h('div', { class: 'ip' }, place(img('screen.webp', 'ip-part'), BOX.screen));

  return { front, back, dial, spins, cont, spot };
}
