// The Preview step (03 preview), from Sara's preview.svg + preview buttons.svg (reference/assets/preview).
// No customising: the frame is fixed. This is also exactly what the friend sees (minus build / send).
//
//   top left   << build · the radio's transport (back, play / pause, next) and its progress bar
//   top        the CD4U ball: home (the intro). "click to make a new mix <<<": start over (the sender is warned)
//   top right  send >>
//   left       "view ur cd" + the numbers 1–8: look at one part of the case (1 front · 2 inside ·
//              3 spine L · 4 disc · 5 spine R · 6 tray · 7 under · 8 back); the black screen: the playlist
//   centre     the 3D case. Click it to open / close it, drag to turn it
//   right      liner notes · to · from (read only) · the note, in the black orb
//   bottom     the 3D cd player (the disc flies in from the case when the page opens). Pause ejects the cd,
//              play puts it back in · "download ur mix": a folder (.zip) with the burned cd (.txt) + the art as big PNGs
import { h } from '../ui/components.js';
import { ART_W, ART_H, BOX, POLY, STAGE_CIRCLE, RADIO_RECT, RIGHT_ORB, SCREEN, SCREEN_RADIUS } from './previewArt.js';
import { createArtKit } from './artKit.js';
import { createRadio } from './buildUI.js';
import { MODULE_TYPES } from '../world/state.js';

const SAMPLE_NOTE = MODULE_TYPES.note.data.text;
const PARTS = ['front', 'inside', 'spineL', 'disc', 'spineR', 'tray', 'under', 'back'];
const PART_NAMES = { front: 'the front', inside: 'the inside', spineL: 'the left spine', disc: 'the disc', spineR: 'the right spine', tray: 'the tray', under: 'the disc’s underside', back: 'the back' };
const circleBox = ([cx, cy, r]) => [cx - r, cy - r, r * 2, r * 2];

/**
 * api: { world, friend, setStep(id), newMix(), playback, viewPart(id) → 'flat' | '3d', surfaceCanvas(id),
 *        discInPlayer(), downloadArt() }
 */
export function createPreviewUI(api) {
  const { world, friend } = api;
  const kit = createArtKit({ dir: 'preview', W: ART_W, H: ART_H, BOX, POLY, cls: 'pv' });
  const { art, layer, img, place, button } = kit;
  const root = h('div', { class: 'pv-root' }, art);
  // the player's black square sits under the 3D canvas, so the cd player shows on it
  const back = h('div', { class: 'pv' });
  back.append(img('square'));
  const backRoot = h('div', { class: 'pv-back' }, back);
  document.body.append(backRoot, root);

  // ---------- artwork, back → front ----------
  button('eject', { label: 'Download ur mix: the .txt + the cd art as PNGs', onClick: () => saveArt() });
  button('rew', { label: 'Back to the start of the track', onClick: () => radio.restart() });
  button('fwd', { label: 'Next track', onClick: () => radio.next() });
  const playBtn = button('play', { label: 'Play', onClick: () => playPause() });
  const radioFill = layer(img('radio-fill', BOX['radio-fill'], 'bp-radio-fill'));
  const nums = PARTS.map((id, i) => button(`n${i + 1}`, { label: `${i + 1}: view ${PART_NAMES[id]}`, onClick: () => view(id) }));
  const viewBtn = button('view', { label: 'View ur cd: the whole case', onClick: () => view('all') });
  layer(img('blobs'));
  const logo = button('logo', { label: 'Home', onClick: () => api.goHome() }); // the CD4U ball: home, like on every page
  layer(img('under'));
  // the screen (the playlist) and the orb (the note) sit on the artwork, under the frame's bezels
  const screen = layer(place(h('div', { class: 'bp-screen' }), SCREEN));
  screen.style.borderRadius = `${(SCREEN_RADIUS / SCREEN[2]) * 100}% / ${(SCREEN_RADIUS / SCREEN[3]) * 100}%`;
  const orb = layer(place(h('div', { class: 'cp-orb pv-orb' }), circleBox(RIGHT_ORB)));
  const noteEl = h('div', { class: 'pv-note' });
  orb.append(noteEl);
  // a flat look at the disc's faces, while the disc is away in the player
  const flat = layer(place(h('div', { class: 'pv-flat', hidden: true, title: 'Back to the whole case' }), circleBox([STAGE_CIRCLE[0], STAGE_CIRCLE[1], STAGE_CIRCLE[2] * 0.78])));
  const flatCanvas = h('canvas', { width: 1024, height: 1024 });
  flat.append(flatCanvas);
  flat.addEventListener('click', () => view('all'));
  layer(img('frame'));
  layer(img('logotext'));
  const logoTextHi = layer(img('logotext-hi', BOX['logotext-hi'], 'cp-hi'));
  const buildBtn = button('build', { label: '<< build', onClick: () => api.setStep('world') });
  const sendBtn = button('send', { label: 'send >>', onClick: () => api.setStep('send') });
  const glyphPlay = layer(img('glyph-play'));
  const glyphPause = layer(img('glyph-pause', BOX['glyph-pause'], 'bp-hidden'));
  layer(img('glyphs'));
  const now = layer(place(h('div', { class: 'bp-now pv-now', 'aria-live': 'polite' }), [252, 26, 410, 24]));
  // "click to make a new mix <<<" (the pill under the frame) does the same as the ball
  const newPill = button('newmix', { label: 'Click to make a new mix', image: false, hi: false });
  newPill.hit.addEventListener('click', () => askNew());
  for (const b of [logo]) {
    b.hit.addEventListener('pointerenter', () => { logo.hi.classList.add('is-hover'); logoTextHi.classList.add('is-hover'); });
    b.hit.addEventListener('pointerleave', () => { logo.hi.classList.remove('is-hover'); logoTextHi.classList.remove('is-hover'); });
  }
  if (friend) for (const b of [buildBtn, sendBtn]) b.show(false);
  const text = kit.text();

  // ---------- "make a new mix": back to the intro (the sender is warned first) ----------
  const pop = h('div', { class: 'cp-pop pv-pop', hidden: true },
    h('b', {}, 'make a new mix?'),
    h('span', {}, 'this one isn’t saved anywhere once you leave. burn + send it first if you want to keep it.'),
    h('div', { class: 'pv-pop__row' },
      h('button', { type: 'button', class: 'pv-pop__btn', onclick: () => { pop.hidden = true; } }, 'keep this one'),
      h('button', { type: 'button', class: 'pv-pop__btn pv-pop__btn--go', onclick: () => api.newMix() }, 'start over')));
  art.append(place(pop, [860, 100, 250, 96]));
  function askNew() {
    if (friend) { api.newMix(); return; }
    pop.hidden = !pop.hidden;
  }
  document.addEventListener('pointerdown', (e) => {
    if (!pop.hidden && !pop.contains(e.target) && e.target !== newPill.hit) pop.hidden = true;
  });

  // ---------- looking at the parts ----------
  let part = 'all';
  function view(id) {
    part = id;
    viewBtn.on(id === 'all');
    nums.forEach((b, i) => b.on(PARTS[i] === id));
    const how = api.viewPart(id);
    flat.hidden = how !== 'flat';
    if (how === 'flat') drawFlat(id);
  }
  function drawFlat(id) {
    const src = api.surfaceCanvas(id);
    const g = flatCanvas.getContext('2d');
    g.clearRect(0, 0, 1024, 1024);
    if (!src) return;
    g.save();
    g.beginPath();
    g.arc(512, 512, 512, 0, Math.PI * 2);
    g.arc(512, 512, 512 * (7.5 / 60), 0, Math.PI * 2, true); // the centre hole
    g.clip('evenodd');
    g.drawImage(src, 0, 0, 1024, 1024);
    g.restore();
  }

  // ---------- play / pause: the cd goes in and out with the music ----------
  // pause → the music stops and the cd ejects back to the case; play → the cd goes back in and plays.
  // (with no playlist, the button just takes the cd out / puts it in)
  let busy = false, musicOn = false, radioReady = false, glyphTick = 0; // (the glyph follows the cd as it flies in)
  async function playPause() {
    if (busy) return;
    busy = true;
    const inPlayer = api.discInPlayer();
    const on = radioReady ? musicOn : inPlayer;
    if (on) {
      radio.pause();
      if (part === 'disc' || part === 'under') view('all');
      if (inPlayer) await api.playback.eject();
    } else {
      radio.play(); // straight away, while the click still counts as the user's: the cd flies in meanwhile
      if (part !== 'all') view('all');
      if (!inPlayer) await api.playback.play();
    }
    busy = false;
    showGlyph();
  }
  function showGlyph() {
    const on = radioReady ? musicOn : api.discInPlayer();
    glyphPlay.classList.toggle('bp-hidden', on);
    glyphPause.classList.toggle('bp-hidden', !on);
    playBtn.hit.title = on ? 'Pause (ejects the cd)' : 'Play (puts the cd in)';
    playBtn.hit.setAttribute('aria-label', playBtn.hit.title);
  }

  // ---------- download ur mix: the art ----------
  let saving = false;
  async function saveArt() {
    if (saving) return;
    saving = true;
    now.textContent = 'saving the cd art …';
    try { await api.downloadArt(); now.textContent = 'saved the cd art'; } catch (e) { console.warn(e); now.textContent = 'couldn’t save the art'; }
    saving = false;
  }

  // ---------- the radio (the playlist on the screen, driven by the transport) ----------
  const PLAYER_W = 250;
  const PLAYER_H = Math.round(PLAYER_W * (SCREEN[3] / SCREEN[2]));
  const listWrap = h('div', { class: 'bp-list' });
  listWrap.style.width = `${PLAYER_W}px`;
  listWrap.style.height = `${PLAYER_H}px`;
  const listEmpty = h('div', { class: 'bp-list-empty' }, h('b', {}, 'tracklist'), h('span', {}, friend ? 'no playlist on this one' : 'add a spotify playlist on the build page'));
  const shield = h('div', { class: 'bp-shield', title: 'Play / pause', 'data-cursor': 'hand' });
  shield.addEventListener('click', () => playPause());
  screen.append(listEmpty, listWrap, shield);
  new ResizeObserver(() => screen.style.setProperty('--bp-k', (screen.clientWidth / PLAYER_W).toFixed(4))).observe(screen);
  const radio = createRadio({
    mount: listWrap,
    onState: ({ playing, position, duration, title, ready }) => {
      musicOn = playing;
      radioReady = ready;
      showGlyph();
      const f = duration ? Math.min(1, position / duration) : 0;
      radioFill.style.clipPath = `inset(0 ${(100 - (3 + f * 96)).toFixed(1)}% 0 0)`;
      const t = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
      now.textContent = !ready ? (world.playlist?.id ? 'tuning in …' : '')
        : `${playing ? '▸ ' : ''}${title || world.playlist?.title || 'the playlist'}${duration ? `   ${t(position)} / ${t(duration)}` : ''}`;
      listEmpty.hidden = ready;
    },
    onNeedLink: () => {},
  });

  // ---------- the words: to · from · the note ----------
  const fit = (el, s) => {
    if (!el) return;
    el.textContent = s || '???';
    el.style.fontSize = `${Math.min(10, 100 / Math.max(1, (s || '???').length * 0.78))}px`;
  };
  function sync() {
    const about = world.modules.find((x) => x.type === 'about')?.data ?? {};
    const n = world.modules.find((x) => x.type === 'note')?.data ?? {};
    text.ready.then(() => {
      fit(text.el('pv-to'), (about.to ?? '').trim());
      fit(text.el('pv-from'), (about.from ?? '').trim());
      if (friend) for (const id of ['pv-build', 'pv-send']) text.el(id)?.remove();
    });
    const note = n.text && n.text !== SAMPLE_NOTE ? n.text : '';
    noteEl.textContent = note || (friend ? '' : 'no liner notes yet');
    noteEl.classList.toggle('is-empty', !note);
    if (world.playlist?.id) radio.load(world.playlist.id);
  }

  return {
    root, backRoot, art,
    enter() { sync(); showGlyph(); clearInterval(glyphTick); glyphTick = setInterval(showGlyph, 400); part = 'all'; viewBtn.on(true); nums.forEach((b) => b.on(false)); flat.hidden = true; pop.hidden = true; },
    leave() { clearInterval(glyphTick); radio.pause(); flat.hidden = true; pop.hidden = true; },
    sync,
    /** Where the big circle and the player's square are on screen (px). */
    stageCircle: () => kit.circleOnScreen(STAGE_CIRCLE),
    radioRect: () => kit.rectOnScreen(RADIO_RECT),
  };
}
