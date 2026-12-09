// The intro, built from Sara's "Asset 19.svg" (reference/assets/intro). Its layers are exported
// to public/intro as full-artboard images, stacked in the same order as in her file:
//   back layer (behind the three.js canvas)
//     back.webp        background, body, dark section, screen, pill, dial ball, droplet
//     (pill / droplet hover) their lighter images, under the frame like the originals
//     (dial hover)     the dial's lighter image, right over the ball, so the frame's shadow
//                      and the dial ring stay on top of it
//     bar-base.webp    the continue bar
//     spin-mid.webp    the middle spin button (sits under the frame)
//   the 3D disc (the canvas), in the screen's circle
//   front layer
//     frame.webp       the frame, with its shadow falling on the disc
//     spin-left/right  the side spin buttons (on top of the frame)
//     dial-ring.webp   the dial's ring + arrows (hidden while the dial is hovered, so only its lit version shows)
//     top.webp         CD4U, the big ring and the two bubbles
//     bar-text.webp    "continue where i left off"
//     round.webp       the round continue button, ring.webp its silver ring
//     text.svg         "about" and "how it works" (live text in Michroma)
//     invisible hit areas + the disc's drag area
// Hovering a hit area fades in that button's lighter image; pressing nudges it down.
// Positions are in the artboard's own units (1366 × 726.37) and become % here.
import { h } from '../ui/components.js';

export const ART_W = 1366, ART_H = 726.37;
const BASE = `${import.meta.env.BASE_URL}intro/`;
export const introAsset = (name) => `${BASE}${name}`;

// [x, y, w, h] in artboard units
const BOX = {
  disc: [450, 242, 232, 232], // the screen's circle: centre (566, 358), radius ≈ 126
  dial: [851.5, 241.8, 128, 128],
  dialLight: [850.55, 240.8, 132.7, 132.7], // the lit dial, scaled so its rings line up with the normal dial's
  spinMid: [778.4, 180.6, 30.7, 30.7],
  spinLeft: [738.5, 199.8, 20.5, 20.5], // moved 1.6 right, 1.5 down from the file to sit in its socket
  spinRight: [826.1, 203.5, 20.5, 20.5],
  bar: [487.6, 499.5, 266.2, 25],
  round: [806, 521.4, 46.1, 46.1],
  pill: [359.15, 255.59, 74.6, 169], // left pill: shuffles the disc face
  drop: [753.07, 347.43, 128, 93.75], // right droplet (its image box; only the part right of x 828 shows)
  dropHit: [828, 350, 53, 88], // the visible end of the droplet: ejects the disc
};

const place = (el, [x, y, w, hgt]) => {
  Object.assign(el.style, {
    left: `${(x / ART_W) * 100}%`, top: `${(y / ART_H) * 100}%`,
    width: `${(w / ART_W) * 100}%`, height: `${(hgt / ART_H) * 100}%`,
  });
  return el;
};
const img = (name, cls = 'ip-layer') => h('img', { src: introAsset(name), alt: '', draggable: 'false', class: cls });
const light = (name, box) => place(img(name, 'ip-light'), box);

/** A clickable spot: an invisible <button> over the artwork. parts = images that press / dim, glow = hover image. */
function hitArea(box, label, { parts = [], glow = null, hide = [], pill = false } = {}) {
  const hit = place(h('button', { class: `ip-hit${pill ? ' ip-hit--pill' : ''}`, type: 'button', 'aria-label': label, title: label }), box);
  const set = (cls, on) => { for (const el of [...parts, glow, ...hide]) el?.classList.toggle(cls, on); };
  for (const el of hide) el.classList.add('ip-hide-on-hover');
  hit.addEventListener('pointerenter', () => { if (!hit.disabled) set('is-hover', true); });
  hit.addEventListener('pointerleave', () => { set('is-hover', false); set('is-down', false); });
  hit.addEventListener('focus', () => { if (hit.matches(':focus-visible')) set('is-hover', true); });
  hit.addEventListener('blur', () => set('is-hover', false));
  hit.addEventListener('pointerdown', () => { if (!hit.disabled) set('is-down', true); });
  hit.addEventListener('pointerup', () => set('is-down', false));
  return hit;
}

export function buildPlayer({ draft }) {
  // artwork
  const barBase = img('bar-base.webp'), barText = img('bar-text.webp');
  const spinMid = img('spin-mid.webp'), spinLeft = img('spin-left.webp'), spinRight = img('spin-right.webp');
  const round = img('round.webp');
  const dialRing = img('dial-ring.webp');
  const glow = {
    spinMid: light('blue-hi.webp', BOX.spinMid), spinLeft: light('blue-hi.webp', BOX.spinLeft), spinRight: light('blue-hi.webp', BOX.spinRight),
    dial: light('dial-hi.webp', BOX.dialLight), bar: light('bar-hi.webp', BOX.bar), round: light('round-hi.webp', BOX.round),
    pill: light('pill-hi.webp', BOX.pill), drop: light('drop-hi.webp', BOX.drop),
  };
  // in the SVG the droplet is clipped to x ≥ 828.11, so its lit version is too
  glow.drop.style.clipPath = `inset(0 0 0 ${((828.11 - BOX.drop[0]) / BOX.drop[2]) * 100}%)`;
  const text = h('div', { class: 'ip-text-wrap' });
  fetch(introAsset('text.svg')).then((r) => r.text()).then((svg) => { text.innerHTML = svg; }).catch(() => {});

  // hit areas
  const dial = hitArea(BOX.dial, 'Burn a new mixtape', { glow: glow.dial, hide: [dialRing] });
  const spins = [
    { kind: 'spin', el: hitArea(BOX.spinMid, 'Spin', { parts: [spinMid], glow: glow.spinMid }) },
    { kind: 'flip', el: hitArea(BOX.spinLeft, 'Flip', { parts: [spinLeft], glow: glow.spinLeft }) },
    { kind: 'wobble', el: hitArea(BOX.spinRight, 'Wobble', { parts: [spinRight], glow: glow.spinRight }) },
  ];
  const shuffle = hitArea(BOX.pill, 'Disc: blue (press for the next one)', { glow: glow.pill, pill: true });
  const eject = hitArea(BOX.dropHit, 'Eject the disc', { glow: glow.drop });
  const contLabel = draft ? 'Continue where I left off' : 'Nothing to continue yet';
  const bar = hitArea(BOX.bar, contLabel, { parts: [barBase, barText], glow: glow.bar, pill: true });
  const roundHit = hitArea(BOX.round, contLabel, { parts: [round], glow: glow.round });
  if (!draft) {
    for (const el of [barBase, barText, round]) el.classList.add('ip-dim');
    for (const el of [bar, roundHit]) el.classList.add('ip-hit--off');
  }

  const spot = place(h('div', { class: 'intro__spot ip-spot', 'aria-label': 'A CD: drag to spin it', role: 'img' }), BOX.disc);

  const back = h('div', { class: 'ip' }, img('back.webp'), glow.dial, glow.pill, glow.drop, barBase, spinMid, glow.spinMid);
  const front = h('div', { class: 'ip' },
    img('frame.webp'), spinLeft, glow.spinLeft, spinRight, glow.spinRight,
    dialRing, img('top.webp'), barText, glow.bar,
    round, glow.round, img('ring.webp'), text,
    spot, dial, ...spins.map((s) => s.el), bar, roundHit, shuffle, eject);

  return { front, back, spot, dial, spins, cont: [bar, roundHit], shuffle, eject };
}
