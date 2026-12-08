// Desktop only. The site is a fixed composition, so phones, tablets and small windows get a
// single screen saying so instead of a squeezed layout.
//  - Touch devices (no hover, coarse pointer): the app never starts.
//  - A desktop window that's too small (under 1024 × 600): the same screen covers the app
//    (styles/intro-player.css) and goes away again when the window is made bigger.
import { h } from './ui/components.js';
import { introAsset } from './pages/introPlayer.js';

const TOUCH = '(hover: none) and (pointer: coarse)';

/** Adds the "only available on desktop" screen. Returns true if the app shouldn't start at all. */
export function mountDesktopGate() {
  // absolute URL: a relative url() inside a CSS variable resolves against the built stylesheet
  // (assets/…), not the page, so on GitHub Pages it pointed at a file that doesn't exist
  const bg = new URL(introAsset('background.jpg'), document.baseURI).href;
  document.documentElement.style.setProperty('--ip-bg', `url("${bg}")`);
  const touch = matchMedia(TOUCH).matches;
  const el = h('div', { class: `desktop-only${touch ? ' is-on' : ''}`, role: 'alert' },
    h('img', { src: introAsset('cd4u.png'), alt: 'cd 4 u' }),
    h('p', {}, 'only available on desktop'));
  document.body.append(el);
  return touch;
}
