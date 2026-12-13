// The Send step (04 send), from Sara's send.svg + send buttons.svg (reference/assets/send).
// Three steps, and each one's buttons light up as you get to it:
//   A  burn the cd: starts by itself. The disc spins up in the big circle while a ring fills
//      round it from the A ball; burning = packing the mixtape into a small .txt file
//   B  download .txt file: lights up once the burn is done ("download ur mix" = a folder: the .txt + the cd art as PNGs)
//   C  attach & send thru ur email: lights up once you've downloaded either. Type their email, then
//      "open my email" opens your own email app with the message written (subject "a cd 4 u");
//      you attach the file and send it
import { h } from '../ui/components.js';
import { ART_W, ART_H, BOX, POLY, STAGE_CIRCLE } from './sendArt.js';
import { createArtKit } from './artKit.js';
import { cdFileText, cdFileName } from '../tape/cdFile.js';

const SITE = 'https://sara-parulekar.github.io/cd-4-u/';
const SUBJECT = 'a cd 4 u';
import { MAX_BYTES, MAX_LABEL } from '../tape/limits.js';
const BURN_TIME = 3.6; // seconds
const A_BALL = [875.25, 197.75]; // the A on the circle's edge: the ring starts there

/** The email, typed out (plain text: every email app shows it the same). */
export function emailBody({ from, fileName }) {
  return [
    '        .-""""""-.',
    '      .\'  .----.  \'.',
    '     /   /  ()  \\   \\',
    '     \\   \\      /   /',
    '      \'.  \'----\'  .\'',
    '        \'-......-\'',
    '',
    `a cd from ${from || 'a friend'}`,
    '',
    'to play it:',
    `  1. download the attached file${fileName ? ` (${fileName})` : ''}`,
    `  2. go to ${SITE}`,
    '  3. drag the file onto the cd',
    '',
    '- cd-r 4 u',
  ].join('\n');
}

/** api: { world, setStep(id), getPacked() → { packed, report }, onSent(), burnSpin(speed), downloadArt() } */
export function createSendUI(api) {
  const { world } = api;
  const kit = createArtKit({ dir: 'send', W: ART_W, H: ART_H, BOX, POLY, cls: 'sd' });
  const { art, layer, img, place, button } = kit;
  const root = h('div', { class: 'sd-root' }, art);
  document.body.append(root);

  // ---------- artwork, back → front ----------
  const A = [], B = [], C = [];
  B.push(button('dlmix', { label: 'Download ur mix: the .txt + the cd art as PNGs', onClick: () => saveArt() }));
  layer(img('fields'));
  C.push(button('open', { label: 'Open my email', onClick: () => openEmail() }));
  A.push(button('ballA', { label: 'A: burn the cd', onClick: () => burn() }));
  A.push(button('ballA2', { label: 'A: burning', onClick: () => burn() }));
  B.push(button('ballDl', { label: 'Download ur mix: the .txt + the cd art as PNGs', onClick: () => saveArt() }));
  C.push(button('ballC', { label: 'C: send it thru ur email', onClick: () => openEmail() }));
  B.push(button('ballB', { label: 'B: download the .txt file', onClick: () => download() }));
  A.push(button('burn', { label: 'Burn the cd', onClick: () => burn() }));
  B.push(button('dltxt', { label: 'Download .txt file', onClick: () => download() }));
  C.push(button('attach', { label: 'Attach & send thru ur email', onClick: () => openEmail() }));
  const emailLbl = button('emaillbl', { label: 'Email ur mix', onClick: () => emailIn.focus() });
  const howBtn = button('how', { label: 'How to send', onClick: () => { help.hidden = !help.hidden; } });
  // after the email opens: a blue glow pulses behind the CD4U ball (home), the next place to go
  const HOME = [289.5, 67.5, 58];
  const homeGlow = layer(place(h('div', { class: 'sd-homeglow', 'aria-hidden': 'true' }), [HOME[0] - HOME[2] * 3, HOME[1] - HOME[2] * 3, HOME[2] * 6, HOME[2] * 6]));
  layer(img('under'));
  layer(img('ballB', BOX['ringC-hi'])); // the empty ring by "attach & send" gets a ball (C), like the others
  const ringC = layer(img('ringC-hi', BOX['ringC-hi'], 'cp-hi'));
  const frameImg = layer(img('frame'));
  const navs = {};
  for (const [name, step, label] of [['nav-case', 'case', '01 case'], ['nav-world', 'world', '02 build'], ['nav-preview', 'preview', '03 preview'], ['nav-send', 'send', '04 send']]) {
    navs[name] = button(name, { label, onClick: () => api.setStep(step) });
  }
  navs['nav-send'].on(true);
  layer(img('rings'));
  const meterFill = layer(img('meter-fill', BOX['meter-fill'], 'cp-meter-fill'));
  layer(img('track'));
  const meterPop = h('div', { class: 'cp-pop', hidden: true });
  const meterBtn = button('meter-pill', { label: 'Tape: how big the mixtape is', hi: false, onClick: () => { meterPop.hidden = !meterPop.hidden; } });
  layer(img('meter-ring'));
  const text = kit.text();

  // the burn ring, round the inside of the big circle, starting at the A ball
  const [cx, cy, R] = STAGE_CIRCLE;
  const r = R - 9;
  const a0 = Math.atan2(A_BALL[1] - cy, A_BALL[0] - cx);
  const NS = 'http://www.w3.org/2000/svg';
  const ringSvg = document.createElementNS(NS, 'svg');
  ringSvg.setAttribute('viewBox', `${cx - R} ${cy - R} ${2 * R} ${2 * R}`);
  ringSvg.setAttribute('class', 'sd-ring');
  ringSvg.innerHTML = `<defs><filter id="sd-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(120,170,255,.12)" stroke-width="5"/>
    <circle class="sd-ring__glow" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1a8cff" stroke-width="9" filter="url(#sd-glow)" pathLength="100" stroke-dasharray="0 100" transform="rotate(${(a0 * 180) / Math.PI} ${cx} ${cy})"/>
    <circle class="sd-ring__bar" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#9fd2ff" stroke-width="4" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(${(a0 * 180) / Math.PI} ${cx} ${cy})"/>`;
  // under the frame, so the circle's chrome bezel sits over the ring's glow
  art.insertBefore(place(h('div', { class: 'sd-ringwrap' }, ringSvg), [cx - R, cy - R, 2 * R, 2 * R]), frameImg);
  const ringParts = [...ringSvg.querySelectorAll('.sd-ring__glow, .sd-ring__bar')];
  const status = layer(place(h('div', { class: 'sd-status', 'aria-live': 'polite' }), [cx - 150, cy + R - 74, 300, 22]));

  // the email: who it goes to (typed under "enter email:")
  const emailIn = layer(place(h('input', { class: 'bp-field sd-email', type: 'email', placeholder: 'their email', spellcheck: 'false', autocomplete: 'email', 'aria-label': 'Their email' }), [1141, 250.4, 92, 12]));
  emailIn.style.transform = "rotate(-.864deg)"; // on the line of "enter email:", inside the dark shape
  emailIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && step >= 2) openEmail(); });
  emailIn.addEventListener('focus', () => emailLbl.on(true));
  emailIn.addEventListener('blur', () => emailLbl.on(false));

  // how 2 send
  const help = h('div', { class: 'cp-pop sd-help', hidden: true },
    h('b', {}, 'how 2 send'),
    h('span', {}, 'A · the cd burns by itself: ur mix gets packed into one small .txt file'),
    h('span', {}, 'B · download it'),
    h('span', {}, 'C · type their email and press open my email. ur email app opens with the message written: attach the file and send'),
    h('span', { class: 'cp-pop__part' }, 'they drag the file onto the cd at the site and it plays'));
  art.append(place(help, [268, 112, 250, 128]), place(meterPop, [1075, 700, 300, 104]));
  document.addEventListener('pointerdown', (e) => {
    if (!help.hidden && !help.contains(e.target) && e.target !== howBtn.hit) help.hidden = true;
    if (!meterPop.hidden && !meterPop.contains(e.target) && e.target !== meterBtn.hit) meterPop.hidden = true;
  });

  // ---------- the steps ----------
  let step = 0; // 0 burning · 1 burned (download) · 2 downloaded (email)
  let file = null; // { text, name }
  let burnT = 0, raf = 0;
  function show() {
    const lit = [A, B, C];
    lit.forEach((group, i) => group.forEach((b) => {
      b.on(i <= step); // reached: the light version; not yet: the normal art (not darkened, so it still reads)
      b.enable(i <= step);
    }));
    ringC.classList.toggle('is-on', step >= 2);
  }
  const about = () => world.modules.find((x) => x.type === 'about')?.data ?? {};
  function burn() {
    if (raf) return; // already burning
    if (lastReport && lastReport.total > MAX_BYTES) { // the hard limit: too full to burn
      step = 0; file = null; show(); setRing(0);
      A.forEach((b) => b.on(false));
      status.textContent = `tape is full: over ${MAX_LABEL}. remove something, then burn`;
      return;
    }
    cancelAnimationFrame(raf);
    step = 0;
    file = null;
    burnT = 0;
    show();
    let last = performance.now();
    const frame = (now) => {
      burnT = Math.min(1, burnT + (now - last) / 1000 / BURN_TIME);
      last = now;
      setRing(burnT);
      api.burnSpin(2 + 22 * Math.sin(Math.min(1, burnT * 1.25) * Math.PI / 2));
      status.textContent = `burning ${Math.round(burnT * 100)}%`;
      if (burnT < 1) { raf = requestAnimationFrame(frame); return; }
      raf = 0;
      done();
    };
    raf = requestAnimationFrame(frame);
  }
  function done() {
    const { to = '', from = '' } = about();
    const { packed } = api.getPacked();
    file = { text: cdFileText({ packed, to: to.trim(), from: from.trim() }), name: cdFileName(to.trim()) };
    api.burnSpin(3);
    step = 1;
    show();
    status.textContent = `burned · ${file.name} · ${Math.max(1, Math.round(new Blob([file.text]).size / 1024))} KB`;
  }
  function setRing(f) { for (const c of ringParts) c.setAttribute('stroke-dasharray', `${(f * 100).toFixed(2)} 100`); }

  function download() {
    if (!file) return;
    const url = URL.createObjectURL(new Blob([file.text], { type: 'text/plain' }));
    const a = h('a', { href: url, download: file.name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    api.onSent();
    if (step < 2) { step = 2; show(); }
    status.textContent = `downloaded ${file.name}`;
  }

  // "download ur mix": a folder with the .txt + the cd art as PNGs. Either download moves you on to C
  let savingArt = false;
  async function saveArt() {
    if (savingArt) return;
    savingArt = true;
    const was = status.textContent;
    status.textContent = 'saving the cd art …';
    try {
      await api.downloadArt();
      // the folder has the .txt in it too, so it counts as downloading the cd: on to C (email)
      api.onSent();
      if (step < 2) { step = 2; show(); }
      status.textContent = 'saved ur mix · now email it';
    } catch (e) { console.warn(e); status.textContent = was; }
    savingArt = false;
  }

  function openEmail() {
    if (step < 2 || !file) return;
    const to = emailIn.value.trim();
    if (to && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { emailIn.focus(); status.textContent = 'that email doesn’t look right'; return; }
    const { from = '' } = about();
    const body = emailBody({ from: from.trim(), fileName: file.name });
    location.href = `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;
    status.textContent = `now attach ${file.name} and send it`;
    homeGlow.classList.add('is-on');
  }

  // ---------- tape meter ----------
  let lastReport = null;
  function setMeter(rep) {
    lastReport = rep;
    const f = Math.min(1, rep.total / MAX_BYTES);
    meterFill.style.clipPath = `inset(0 ${(100 - (3 + f * 95)).toFixed(1)}% 0 0)`;
    meterFill.classList.toggle('is-empty', rep.total <= 0);
    meterBtn.normal.classList.toggle('bp-red', rep.total >= MAX_BYTES);
    const t = text.el('sd-meter');
    if (t) t.textContent = `${rep.kb(rep.total)} / ${MAX_LABEL}`;
    meterPop.replaceChildren(
      h('b', {}, rep.total >= MAX_BYTES ? 'tape is full' : 'tape'),
      h('span', {}, `${rep.kb(rep.total)} of ${MAX_LABEL}. everything you made is packed into the burned cd.`),
      ...rep.parts.slice(0, 3).map((p) => h('span', { class: 'cp-pop__part' }, `${p.label.toLowerCase()} · ${rep.kb(p.bytes)}`)));
  }
  text.ready.then(() => { if (lastReport) setMeter(lastReport); });
  show();

  return {
    root, art, setMeter,
    enter() { homeGlow.classList.remove('is-on'); help.hidden = true; setRing(0); status.textContent = ''; cancelAnimationFrame(raf); raf = 0; burn(); },
    leave() { cancelAnimationFrame(raf); raf = 0; api.burnSpin(0); },
    stageCircle: () => kit.circleOnScreen(STAGE_CIRCLE),
    /** testing */
    get step() { return step; },
    get file() { return file; },
  };
}
