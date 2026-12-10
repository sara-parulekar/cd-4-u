// The custom chrome cursor (reference/assets/case/cursor 2.svg), with a blue gradient trail,
// a blue glow while the mouse is held down, and chrome sparkles when you click a button.
//
//   tool icon · over a surface you can paint (the flat editor, or the case where it paints)
//   pointer   · over the background (the 3D area you can drag to turn the case)
//   grabbing  · while dragging to turn the case
//   arrow     · everywhere else
import { h } from './components.js';
import { CURSORS } from '../pages/caseArt.js';

const TRAIL_MS = 260;

let current = null;
/** The one cursor for the whole site (created in main.js). */
export const siteCursor = () => current;

export function createCursor({ asset, active = () => true, tool = () => '', painting = () => false }) {
  const box = h('div', { class: 'cc', 'aria-hidden': 'true' });
  const glow = h('i', { class: 'cc-glow' });
  box.append(glow);
  const imgs = {};
  for (const [id, c] of Object.entries(CURSORS)) {
    const im = h('img', { src: asset(`c-${id}.webp`), alt: '', draggable: 'false' });
    Object.assign(im.style, { width: `${c.w}px`, height: `${c.h}px`, left: `${-c.hot[0]}px`, top: `${-c.hot[1]}px`, display: 'none' });
    imgs[id] = im;
    box.append(im);
  }
  const fx = h('canvas', { class: 'cc-trail', 'aria-hidden': 'true' });
  const ctx = fx.getContext('2d');
  document.body.append(fx, box);

  let shown = null;
  let x = -100, y = -100, down = false, on = false, inside = false, target = null, orbiting = false;
  const pts = [];
  const sparks = [];

  // the 3D area you can drag to turn something: the case's canvas, or the intro's cd drive
  const isStage = (el) => (el?.tagName === 'CANVAS' && !!el.closest?.('#viewport')) || !!el?.closest?.('.ip-spot');
  function pick() {
    if (orbiting) return 'grabbing';
    const t = tool();
    if (painting()) return imgs[t] ? t : 'arrow';
    if (target?.classList?.contains('flat__view')) return imgs[t] ? t : 'arrow';
    if (isStage(target)) return target.dataset.over === 'paint' && imgs[t] ? t : 'pointer';
    return 'arrow';
  }
  function show() {
    const want = on && inside ? pick() : null;
    box.classList.toggle('is-down', on && inside && down);
    if (want === shown) return;
    if (shown) imgs[shown].style.display = 'none';
    if (want) imgs[want].style.display = 'block';
    shown = want;
  }
  function update() {
    const was = on;
    on = active();
    document.body.classList.toggle('cc-on', on);
    if (!on && was) { pts.length = 0; sparks.length = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
    show();
  }

  // capture phase: painting on the case stops its events before they bubble up to the window
  window.addEventListener('pointermove', (e) => {
    inside = true;
    if (active() !== on) update();
    x = e.clientX; y = e.clientY;
    target = e.target;
    box.style.transform = `translate(${x}px, ${y}px)`;
    if (on) {
      const evs = e.getCoalescedEvents?.() ?? [];
      for (const ev of evs.length ? evs : [e]) pts.push({ x: ev.clientX, y: ev.clientY, t: performance.now() });
      kick();
    }
    show();
  }, { passive: true, capture: true });
  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    down = true;
    target = e.target;
    // a drag on the background turns the case (a drag on a paintable surface paints instead)
    orbiting = isStage(e.target) && e.target.dataset.over !== 'paint' && (!e.target.closest?.('.ip-spot') || e.target.dataset.cursor !== 'hand');
    if (on && e.target.closest?.('button, .cp-wheel, .cp-overview, .cp-prev.is-click')) burst(e.clientX, e.clientY);
    show();
  }, true);
  const release = () => { down = false; orbiting = false; show(); };
  window.addEventListener('pointerup', release, true);
  window.addEventListener('pointercancel', release, true);
  window.addEventListener('blur', release);
  document.documentElement.addEventListener('mouseleave', () => { inside = false; show(); });

  // ---------- trail + sparkles ----------
  let raf = 0;
  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fx.width = Math.round(innerWidth * dpr); fx.height = Math.round(innerHeight * dpr);
    fx.style.width = `${innerWidth}px`; fx.style.height = `${innerHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  window.addEventListener('resize', size);
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  function burst(bx, by) {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const sp = 60 + Math.random() * 110;
      sparks.push({ x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, r: 3 + Math.random() * 4.5,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 8, t0: performance.now(), life: 450 + Math.random() * 300 });
    }
    kick();
  }
  function star(sx, sy, r, rot, alpha) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(40, 150, 255, .9)';
    ctx.shadowBlur = 6;
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#aeb6c0'); g.addColorStop(0.55, '#6c747e'); g.addColorStop(1, '#f2f5f8');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 ? r * 0.28 : r;
      const a = (i / 8) * Math.PI * 2;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  let last = performance.now();
  function frame() {
    raf = 0;
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    while (pts.length && now - pts[0].t > TRAIL_MS) pts.shift();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (pts.length > 1) {
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const life = 1 - (now - b.t) / TRAIL_MS; // 1 = newest
        const k = i / pts.length;
        ctx.strokeStyle = `rgba(0, 110, 255, ${0.22 * life})`; // soft wide glow
        ctx.lineWidth = 2 + 10 * k * life;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = `rgba(${Math.round(90 + 120 * k)}, ${Math.round(190 + 50 * k)}, 255, ${0.55 * life})`; // brighter core
        ctx.lineWidth = 1 + 3 * k * life;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      const t = (now - s.t0) / s.life;
      if (t >= 1) { sparks.splice(i, 1); continue; }
      s.vx *= 0.92; s.vy = s.vy * 0.92 + 160 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt;
      star(s.x, s.y, s.r * (1 - t * 0.5), s.rot, 1 - t * t);
    }
    if (pts.length || sparks.length) kick();
  }

  update();
  current = {
    update, refresh: show,
    /** The editor tells the cursor which tool is picked and whether a stroke is going. */
    setSource(src) { if (src.tool) tool = src.tool; if (src.painting) painting = src.painting; show(); },
  };
  return current;
}
