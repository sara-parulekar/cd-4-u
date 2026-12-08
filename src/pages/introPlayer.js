// The intro's media-player skin: a dark chrome body with a screen cut out of it (the 3D disc
// spins behind the cut-out), a big blue dial on the right that starts the app, a small "new"
// button when there's an unsent mixtape, and a strip for the tagline.
//
// Two layers, drawn at exactly the same size and position:
//   back  (behind the three.js canvas): the backdrop + the inside of the screen
//   front (in front of the canvas):     the body, with the screen as a hole, and the buttons
// so the disc shows through the screen and the body hides anything outside it.
// Coordinates are in a 1000 × 640 box; the CSS (styles/intro-player.css) uses the same numbers as %.
import { h } from '../ui/components.js';

const svg = (markup) => {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstChild;
};

// screen opening
const SX = 115, SY = 135, SW = 545, SH = 360, SR = 38;
const SCREEN = `x="${SX}" y="${SY}" width="${SW}" height="${SH}" rx="${SR}"`;
// the body's parts (one metal surface)
const SHAPES = `
  <rect x="70" y="95" width="640" height="445" rx="70"/>
  <rect x="26" y="210" width="96" height="220" rx="48"/>
  <ellipse cx="690" cy="300" rx="130" ry="175"/>
  <circle cx="800" cy="300" r="185"/>
  <rect x="600" y="36" width="250" height="84" rx="42"/>
  <rect x="96" y="512" width="560" height="78" rx="39"/>
  <circle cx="790" cy="525" r="58"/>`;

function ticks() {
  let s = '';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r0 = i % 5 ? 131 : 125, r1 = 138;
    s += `<line x1="${(800 + Math.cos(a) * r0).toFixed(1)}" y1="${(300 + Math.sin(a) * r0).toFixed(1)}" x2="${(800 + Math.cos(a) * r1).toFixed(1)}" y2="${(300 + Math.sin(a) * r1).toFixed(1)}"/>`;
  }
  return s;
}

function frontSvg() {
  return svg(`<svg class="ip-body" viewBox="0 0 1000 640" aria-hidden="true">
  <defs>
    <linearGradient id="ipMetal" gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="600">
      <stop offset="0" stop-color="#aeb6c1"/><stop offset=".07" stop-color="#6b737e"/><stop offset=".3" stop-color="#3a4049"/>
      <stop offset=".52" stop-color="#22262c"/><stop offset=".56" stop-color="#4a515b"/><stop offset=".82" stop-color="#2a2f36"/>
      <stop offset="1" stop-color="#7d8692"/>
    </linearGradient>
    <linearGradient id="ipSheenG" gradientUnits="userSpaceOnUse" x1="0" y1="40" x2="300" y2="420">
      <stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <filter id="ipBevel" x="-5%" y="-5%" width="110%" height="110%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="7" result="b"/>
      <feSpecularLighting in="b" surfaceScale="6" specularConstant="1.2" specularExponent="26" lighting-color="#d8e8ff" result="s">
        <fePointLight x="320" y="-260" z="420"/>
      </feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in" result="si"/>
      <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="b2"/>
      <feOffset in="b2" dy="-4" result="o"/>
      <feComposite in="SourceAlpha" in2="o" operator="out" result="rim"/>
      <feFlood flood-color="#000" flood-opacity=".55"/><feComposite in2="rim" operator="in" result="rimc"/>
      <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="rimc"/><feMergeNode in="si"/></feMerge>
    </filter>
    <mask id="ipHole" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="640">
      <rect width="1000" height="640" fill="#fff"/><rect ${SCREEN} fill="#000"/>
    </mask>
    <clipPath id="ipScreenClip"><rect ${SCREEN}/></clipPath>
    <linearGradient id="ipGlass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="ipChromeText" gradientUnits="userSpaceOnUse" x1="0" y1="168" x2="0" y2="216">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#cfd8e3"/><stop offset=".5" stop-color="#5d6875"/>
      <stop offset=".62" stop-color="#9aa7b6"/><stop offset="1" stop-color="#eef3f8"/>
    </linearGradient>
    <radialGradient id="ipRecess" cx=".5" cy=".45" r=".55">
      <stop offset=".7" stop-color="#151c2c"/><stop offset="1" stop-color="#03050a"/>
    </radialGradient>
    <radialGradient id="ipRing" cx=".5" cy=".5" r=".5">
      <stop offset=".6" stop-color="#06123a"/><stop offset=".86" stop-color="#1a47c4"/><stop offset=".97" stop-color="#5d95ff"/><stop offset="1" stop-color="#0b1d55"/>
    </radialGradient>
    <linearGradient id="ipGel" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#0d2b85"/><stop offset=".45" stop-color="#3a7bff"/><stop offset="1" stop-color="#0d2b85"/>
    </linearGradient>
    <radialGradient id="ipKnob" cx=".4" cy=".3" r=".75">
      <stop offset="0" stop-color="#c7cfd8"/><stop offset=".5" stop-color="#4b525c"/><stop offset="1" stop-color="#16191e"/>
    </radialGradient>
  </defs>

  <!-- body -->
  <g filter="url(#ipBevel)"><g mask="url(#ipHole)" fill="url(#ipMetal)">${SHAPES}</g></g>
  <g mask="url(#ipHole)" fill="url(#ipSheenG)" opacity=".6">${SHAPES}</g>

  <!-- screen bezel + glass -->
  <rect ${SCREEN} fill="none" stroke="#06080c" stroke-width="12"/>
  <rect ${SCREEN} fill="none" stroke="#4f86ff" stroke-width="2.5" opacity=".9"/>
  <g clip-path="url(#ipScreenClip)">
    <path d="M${SX} ${SY} H${SX + SW} V${SY + 120} C ${SX + 380} ${SY + 70} ${SX + 160} ${SY + 150} ${SX} ${SY + 170} Z" fill="url(#ipGlass)"/>
  </g>
  <text x="${SX + SW / 2}" y="212" text-anchor="middle" font-family="Michroma, sans-serif" font-size="50" letter-spacing="6"
    fill="url(#ipChromeText)" stroke="#0c1326" stroke-width="1.2" paint-order="stroke">cd-r 4 u</text>

  <!-- left gel pad -->
  <rect x="44" y="238" width="54" height="164" rx="27" fill="#05070b"/>
  <rect x="48" y="242" width="46" height="156" rx="23" fill="url(#ipGel)"/>
  <rect x="55" y="248" width="32" height="40" rx="16" fill="#fff" opacity=".35"/>
  <path d="M78 306 L62 320 L78 334" fill="none" stroke="#dbe8ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>

  <!-- top pod: three small knobs -->
  ${[[668, 78, 19], [725, 78, 25], [782, 78, 19]].map(([x, y, r]) => `
    <circle cx="${x}" cy="${y}" r="${r + 5}" fill="#06080c"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="url(#ipKnob)" stroke="${r > 20 ? '#4f86ff' : '#0a0c10'}" stroke-width="${r > 20 ? 2.5 : 1}"/>
    <ellipse cx="${x - r * 0.15}" cy="${y - r * 0.45}" rx="${r * 0.55}" ry="${r * 0.28}" fill="#fff" opacity=".35"/>`).join('')}
  <path d="M660 80 h16" stroke="#0b0d12" stroke-width="3" stroke-linecap="round"/>
  <rect x="716" y="70" width="18" height="16" rx="3" fill="none" stroke="#8fb6ff" stroke-width="2.5"/>
  <path d="M776 72 l12 12 M788 72 l-12 12" stroke="#0b0d12" stroke-width="3" stroke-linecap="round"/>

  <!-- the dial around the big button -->
  <circle cx="800" cy="300" r="160" fill="url(#ipRecess)" stroke="#05070b" stroke-width="4"/>
  <circle cx="800" cy="300" r="146" fill="url(#ipRing)"/>
  <g stroke="#a9c8ff" stroke-width="2" opacity=".55">${ticks()}</g>
  <g fill="#c4dbff" opacity=".9">
    <path d="M672 290 l-14 10 l14 10z M688 290 l-14 10 l14 10z M654 290 h4 v20 h-4z"/>
    <path d="M928 290 l14 10 l-14 10z M912 290 l14 10 l-14 10z M942 290 h4 v20 h-4z"/>
    <path d="M790 164 l10 -12 l10 12z M790 168 h20 v4 h-20z"/>
    <path d="M791 428 h6 v18 h-6z M803 428 h6 v18 h-6z"/>
  </g>
  <circle cx="800" cy="300" r="98" fill="#03060f"/>

  <!-- tagline strip -->
  <rect x="120" y="534" width="510" height="42" rx="21" fill="#03050b" stroke="#4f86ff" stroke-width="1.5" stroke-opacity=".8"/>
  <rect x="124" y="537" width="502" height="12" rx="6" fill="#fff" opacity=".06"/>

  <!-- small button recess -->
  <circle cx="790" cy="525" r="38" fill="#05070b"/>
</svg>`);
}

function backSvg() {
  // the inside of the screen: deep blue glow, a band of light where the disc floats, a field of digits
  let digits = '';
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 46; i++) {
    const x = SX + 12 + rnd() * (SW - 24), y = SY + 20 + rnd() * (SH - 40);
    const size = 9 + rnd() * 16;
    const str = Array.from({ length: 2 + Math.floor(rnd() * 5) }, () => (rnd() > 0.5 ? '1' : '0')).join('');
    digits += `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" font-size="${size.toFixed(0)}" opacity="${(0.08 + rnd() * 0.22).toFixed(2)}">${str}</text>`;
  }
  const cx = SX + SW / 2;
  return svg(`<svg class="ip-body" viewBox="0 0 1000 640" aria-hidden="true">
  <defs>
    <radialGradient id="ipScr" gradientUnits="userSpaceOnUse" cx="${cx}" cy="352" r="330">
      <stop offset="0" stop-color="#2a63d6"/><stop offset=".35" stop-color="#0f2c78"/><stop offset=".75" stop-color="#050d2a"/><stop offset="1" stop-color="#02040c"/>
    </radialGradient>
    <clipPath id="ipScrClip"><rect ${SCREEN}/></clipPath>
    <filter id="ipSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
  </defs>
  <rect ${SCREEN} fill="url(#ipScr)"/>
  <g clip-path="url(#ipScrClip)">
    <g fill="#8fbaff" font-family="Share Tech Mono, monospace">${digits}</g>
    <g stroke="#5f93ff" stroke-opacity=".18" stroke-width="1.2">
      ${Array.from({ length: 15 }, (_, i) => `<line x1="${cx}" y1="352" x2="${SX - 200 + i * ((SW + 400) / 14)}" y2="${SY + SH + 10}"/>`).join('')}
    </g>
    <ellipse cx="${cx}" cy="360" rx="250" ry="26" fill="#7fb0ff" opacity=".35" filter="url(#ipSoft)"/>
  </g>
</svg>`);
}

/** Falling columns of 0s and 1s behind the player. */
function rain() {
  const el = h('div', { class: 'ip-rain', 'aria-hidden': 'true' });
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 44; i++) {
    const size = 11 + Math.round(rnd() ** 2 * 34);
    const col = Array.from({ length: 70 }, () => (rnd() > 0.5 ? '1' : '0')).join('');
    el.append(h('i', { style: {
      left: `${(i / 44) * 100 + rnd() * 1.5}%`, fontSize: `${size}px`,
      opacity: (0.12 + rnd() * 0.5).toFixed(2), animationDuration: `${(26 + rnd() * 40).toFixed(1)}s`,
      animationDelay: `${(-rnd() * 60).toFixed(1)}s`,
    } }, col + col));
  }
  return el;
}

const PLAY = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M13 8 L33 20 L13 32 Z" fill="#fff" stroke="#0a2378" stroke-width="1.5" stroke-linejoin="round"/></svg>';

export function buildPlayer({ draft, ago }) {
  const goLabel = draft ? 'Continue your unsent mixtape' : 'Burn a new mixtape';
  const goBtn = h('button', { class: 'ip-go', type: 'button', disabled: true, 'aria-label': goLabel, title: goLabel });
  goBtn.innerHTML = PLAY;
  const newBtn = draft
    ? h('button', { class: 'ip-new', type: 'button', disabled: true, 'aria-label': 'Burn a new mixtape', title: 'Burn a new mixtape' }, 'new')
    : null;
  const stripText = h('span', {}, 'warming up the burner…');
  const strip = h('div', { class: 'ip-strip' }, stripText);
  const spot = h('div', { class: 'intro__spot ip-spot', 'aria-label': 'A CD: drag to spin it', role: 'img' });
  const draftLine = draft ? h('div', { class: 'ip-draft' }, `continue · ${draft.n ? `${draft.n} · ` : ''}edited ${ago(draft.t)}`) : '';

  const front = h('div', { class: 'ip' }, frontSvg(), spot, draftLine, strip, goBtn,
    newBtn ?? h('span', { class: 'ip-new ip-new--idle', 'aria-hidden': 'true' }));
  const back = h('div', { class: 'ip ip--back' }, backSvg());
  return {
    front, back, rain: rain(), goBtn, newBtn, spot,
    setStrip: (t) => { stripText.textContent = t; },
  };
}
