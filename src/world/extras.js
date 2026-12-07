// Page extras: custom cursors, a sparkle trail, and the page title.

const svgCursor = (svg, x, y, fallback = 'auto') => `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") ${x} ${y}, ${fallback}`;
const chrome = (id) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#c9cfd6"/><stop offset=".5" stop-color="#4c535c"/><stop offset="1" stop-color="#e9edf0"/></linearGradient></defs>`;

export const CURSORS = [
  { id: 'default', label: 'Normal', css: 'auto' },
  { id: 'chrome', label: 'Chrome arrow', css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28">${chrome('a')}<path d="M3 2l18 11-8 2 5 9-4 2-5-9-6 6z" fill="url(#a)" stroke="#1d2127" stroke-width="1.2"/></svg>`, 3, 2) },
  { id: 'star', label: 'Star', css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28">${chrome('b')}<path d="M14 2l3.5 8 8.5.8-6.4 5.6 1.9 8.4L14 20.4 6.5 24.8l1.9-8.4L2 10.8l8.5-.8z" fill="url(#b)" stroke="#1d2127" stroke-width="1"/></svg>`, 14, 14) },
  { id: 'heart', label: 'Heart', css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28"><path d="M14 25C5 18 2 14 2 9.5 2 5.5 5 3 8.5 3c2.4 0 4.3 1.3 5.5 3.3C15.2 4.3 17.1 3 19.5 3 23 3 26 5.5 26 9.5 26 14 23 18 14 25z" fill="#ff7bc0" stroke="#5a1036" stroke-width="1.2"/><ellipse cx="9" cy="8" rx="3" ry="1.8" fill="#fff" opacity=".6"/></svg>`, 14, 14) },
  { id: 'disc', label: 'Disc', css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28">${chrome('c')}<circle cx="14" cy="14" r="12" fill="url(#c)" stroke="#1d2127"/><circle cx="14" cy="14" r="3" fill="#fff" stroke="#1d2127"/></svg>`, 14, 14) },
  { id: 'cross', label: 'Crosshair', css: 'crosshair' },
];

export function applyCursor(el, id) {
  el.style.cursor = CURSORS.find((c) => c.id === id)?.css ?? 'auto';
}

/** Sparkles that fall off the pointer. Returns a function to switch it on/off. */
export function sparkleTrail(target) {
  let on = false;
  let last = 0;
  const colours = ['#ffffff', '#f5ec9a', '#9fd3ff', '#ffd1e8'];
  let n = 0;
  target.addEventListener('pointermove', (e) => {
    if (!on || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const now = performance.now();
    if (now - last < 45) return;
    last = now;
    const s = document.createElement('div');
    s.className = 'sparkle-dot';
    s.style.left = `${e.clientX + ((n * 7) % 13) - 6}px`;
    s.style.top = `${e.clientY + ((n * 5) % 11) - 5}px`;
    s.style.setProperty('--sp', colours[n++ % colours.length]);
    document.body.append(s);
    s.addEventListener('animationend', () => s.remove());
  });
  return (v) => { on = !!v; };
}
