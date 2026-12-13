// Shared bits for the pages built from Sara's SVG artboards (Preview, Send): each piece of artwork is
// an image at its place on the artboard (in the SVG's stacking order); buttons are invisible hit areas
// clipped to the piece's visible outline, with the light version fading in on hover / when on.
import { h } from '../ui/components.js';

export function createArtKit({ dir, W, H, BOX, POLY, cls }) {
  const asset = (name) => `${import.meta.env.BASE_URL}${dir}/${name}`;
  const pct = (v, of) => `${(v / of) * 100}%`;
  const place = (el, [x, y, w, hh]) => {
    Object.assign(el.style, { left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(hh, H) });
    return el;
  };
  const img = (name, box = BOX[name], extra = '') => place(h('img', { class: `cp-img ${extra}`, src: asset(`${name}.webp`), alt: '', draggable: 'false', decoding: 'async' }), box);

  const art = h('div', { class: cls });
  const hits = h('div', { class: 'cp-hits' });
  art.append(hits);
  const layer = (el) => { art.insertBefore(el, hits); return el; };

  /**
   * A button: its image (unless image: false), its light version (hi: name, or false), and a hit area.
   * Returns { normal, hi, hit, on(v), dim(v), enable(v) }.
   */
  function button(name, { onClick, label, hi = `${name}-hi`, image = true, hitBox = BOX[name], poly = POLY[name] } = {}) {
    const b = {};
    if (image) b.normal = layer(img(name, BOX[name], 'cp-btn'));
    if (hi) b.hi = layer(img(hi, BOX[hi] ?? BOX[name], 'cp-hi cp-hi--hover'));
    const hit = place(h('button', { class: 'cp-hit', type: 'button', 'aria-label': label, title: label }), hitBox);
    if (poly) hit.style.clipPath = `polygon(${poly.map(([x, y]) => `${x}% ${y}%`).join(',')})`;
    const els = () => [b.normal, b.hi].filter(Boolean);
    const set = (c, on) => els().forEach((el) => el.classList.toggle(c, on));
    hit.addEventListener('pointerenter', () => set('is-hover', true));
    hit.addEventListener('pointerleave', () => { set('is-hover', false); set('is-down', false); });
    hit.addEventListener('pointerdown', (e) => { if (e.button === 0) set('is-down', true); });
    hit.addEventListener('pointerup', () => set('is-down', false));
    hit.addEventListener('click', (e) => onClick?.(e));
    hits.append(hit);
    Object.assign(b, {
      hit,
      on(v) { set('is-on', !!v); },
      dim(v) { set('is-off', !!v); },
      enable(v) { hit.classList.toggle('is-off', !v); hit.disabled = !v; },
      show(v) { els().forEach((el) => { el.hidden = !v; }); hit.hidden = !v; },
    });
    return b;
  }

  /** Live text (Michroma): the artboard's text.svg, laid over everything. */
  function text() {
    const wrap = layer(h('div', { class: 'cp-text' }));
    const ready = fetch(asset('text.svg')).then((r) => r.text()).then((svg) => { wrap.innerHTML = svg; return wrap; }).catch(() => wrap);
    return { wrap, ready, el: (id) => wrap.querySelector(`#${id}`) };
  }

  /** Where a circle [cx, cy, r] of the artboard is on screen (px). */
  function circleOnScreen([cx, cy, r]) {
    const b = art.getBoundingClientRect();
    if (!b.width) return null;
    const k = b.width / W;
    return { x: b.left + cx * k, y: b.top + cy * k, r: r * k };
  }
  function rectOnScreen([x, y, w, hh]) {
    const b = art.getBoundingClientRect();
    if (!b.width) return null;
    const k = b.width / W;
    return { left: b.left + x * k, top: b.top + y * k, width: w * k, height: hh * k };
  }
  return { art, hits, layer, img, place, button, text, asset, circleOnScreen, rectOnScreen };
}

/**
 * The CD4U ball as a home button: a round click area over the logo, and the logo's lit letters
 * (from preview buttons.svg) fading in on hover. circle = [cx, cy, r] of the ball on the artboard.
 */
export function addHomeButton({ art, W, H, circle: [cx, cy, r], onClick }) {
  const pct = (v, of) => `${(v / of) * 100}%`;
  // the lit "CD4U" sits in the preview's ball (centre 775.5, 114.25, r 106) at this offset and size
  const k = r / 106;
  const box = [cx - 75 * k, cy - 60.25 * k, 136.5 * k, 117.5 * k];
  const hi = h('img', { class: 'cp-img cp-hi cp-home-hi', src: `${import.meta.env.BASE_URL}preview/logotext-hi.webp`, alt: '', draggable: 'false' });
  Object.assign(hi.style, { left: pct(box[0], W), top: pct(box[1], H), width: pct(box[2], W), height: pct(box[3], H) });
  const hit = h('button', { class: 'cp-hit cp-home', type: 'button', 'aria-label': 'Home', title: 'Home' });
  Object.assign(hit.style, { left: pct(cx - r, W), top: pct(cy - r, H), width: pct(2 * r, W), height: pct(2 * r, H), borderRadius: '50%' });
  hit.addEventListener('pointerenter', () => hi.classList.add('is-hover'));
  hit.addEventListener('pointerleave', () => hi.classList.remove('is-hover'));
  hit.addEventListener('click', () => onClick());
  art.append(hi, hit);
  return { hi, hit };
}
