// The Build step (02 build), from Sara's "build interface.svg" (reference/assets/build/SVG).
// No customising here any more: paste the playlist, see the finished case, write the liner notes,
// and play the playlist on the radio while you work.
//
// Same approach as the Case page (pages/caseUI.js): the artboard keeps its proportions and scales
// to fit the window; each piece of artwork is an image at its place, in the SVG's stacking order,
// so the blue buttons tuck under the chrome frame; invisible buttons are clipped to what's visible.
//
//   left   the blue orb: paste a Spotify playlist link · the black screen: the playlist itself
//          (Spotify's own player, framed by the screen's chrome bezel)
//   centre the finished case, floating. Drag to turn it, click it to open / close it
//   right  liner notes · to · from · the note itself, typed into the black orb (280 characters)
//   bottom the radio (play / pause, back to the start, next track, progress + what's playing)
//          and the tape meter
// The playlist, to, from and note are saved into the mixtape's page (world), so Preview and the
// friend's view show them.
import { h } from '../ui/components.js';
import { ART_W, ART_H, BOX, POLY, RIGHT_ORB, SCREEN, SCREEN_RADIUS } from './buildArt.js';
import { parsePlaylist, fetchPlaylistInfo } from '../world/spotify.js';
import { newModule, MODULE_TYPES } from '../world/state.js';

// the starter page's sample note: shown as an empty note here, so you write your own
const SAMPLE_NOTE = MODULE_TYPES.note.data.text;

export const buildAsset = (name) => `${import.meta.env.BASE_URL}build/${name}`;
const NOTE_MAX = 280;
import { MAX_BYTES, MAX_LABEL } from '../tape/limits.js'; // the tape meter: a burned cd holds up to 2 MB

const pct = (v, of) => `${(v / of) * 100}%`;
function place(el, [x, y, w, hh]) {
  Object.assign(el.style, { left: pct(x, ART_W), top: pct(y, ART_H), width: pct(w, ART_W), height: pct(hh, ART_H) });
  return el;
}
const img = (name, box = BOX[name], cls = '') => place(h('img', { class: `cp-img ${cls}`, src: buildAsset(`${name}.webp`), alt: '', draggable: 'false', decoding: 'async' }), box);
const circleBox = ([cx, cy, r]) => [cx - r, cy - r, r * 2, r * 2];


/** api: { world, rig, setStep(id), onChange() } */
export function createBuildUI(api) {
  const { world } = api;

  // ---------- DOM ----------
  const art = h('div', { class: 'bp' });
  const hits = h('div', { class: 'cp-hits' });
  const root = h('div', { class: 'bp-root' }, art);
  art.append(hits);
  document.body.append(root);
  const layer = (el) => { art.insertBefore(el, hits); return el; };

  const btns = {};
  function button(name, { onClick, label, hi = true, focus = null }) {
    const b = { normal: layer(img(name, BOX[name], 'cp-btn')) };
    if (hi) b.hi = layer(img(`${name}-hi`, BOX[name], 'cp-hi cp-hi--hover'));
    const hit = place(h('button', { class: 'cp-hit', type: 'button', 'aria-label': label, title: label }), BOX[name]);
    if (POLY[name]) hit.style.clipPath = `polygon(${POLY[name].map(([x, y]) => `${x}% ${y}%`).join(',')})`;
    const set = (cls, on) => { b.normal.classList.toggle(cls, on); b.hi?.classList.toggle(cls, on); };
    hit.addEventListener('pointerenter', () => set('is-hover', true));
    hit.addEventListener('pointerleave', () => { set('is-hover', false); set('is-down', false); });
    hit.addEventListener('pointerdown', (e) => { if (e.button === 0) set('is-down', true); });
    hit.addEventListener('pointerup', () => set('is-down', false));
    hit.addEventListener('click', (e) => (focus ? focus.focus() : onClick?.(e)));
    hits.append(hit);
    b.hit = hit;
    b.on = (v) => { b.hi?.classList.toggle('is-on', !!v); b.normal.classList.toggle('is-on', !!v); };
    btns[name] = b;
    return b;
  }

  // ---- artwork, back → front (as in the SVG) ----
  // Layer 1: the blue pieces under the frame
  const pasteBtn = button('paste', { label: 'Paste a Spotify playlist link' });
  const noteBtn = button('lbl-note', { label: 'Liner notes' });
  const toBtn = button('to', { label: 'Who it’s for' });
  const fromBtn = button('from', { label: 'Who it’s from' });
  // radio: next / back (they brighten on hover)
  button('fwd', { label: 'Next track', hi: false, onClick: () => radio.next() });
  button('rew', { label: 'Back to the start of the track', hi: false, onClick: () => radio.restart() });
  layer(img('under'));
  // the screen's and the orb's contents sit on them, under the frame (so the bezel overlaps their edges)
  const screen = layer(place(h('div', { class: 'bp-screen' }), SCREEN));
  screen.style.borderRadius = `${(SCREEN_RADIUS / SCREEN[2]) * 100}% / ${(SCREEN_RADIUS / SCREEN[3]) * 100}%`;
  const rightOrb = layer(place(h('div', { class: 'cp-orb bp-orb bp-orb--right' }), circleBox(RIGHT_ORB)));
  layer(img('frame'));
  for (const [name, step, label] of [['nav-case', 'case', '01 case'], ['nav-world', 'world', '02 build'], ['nav-preview', 'preview', '03 preview'], ['nav-send', 'send', '04 send']]) {
    button(name, { label, onClick: () => api.setStep(step) });
  }
  btns['nav-world'].on(true);
  layer(img('rings'));
  const meterFill = layer(img('meter-fill', BOX['meter-fill'], 'cp-meter-fill'));
  layer(img('track'));
  const pop = h('div', { class: 'cp-pop', hidden: true });
  const meterBtn = button('meter-pill', { label: 'Tape: how big the mixtape is', hi: false, onClick: () => { pop.hidden = !pop.hidden; } });
  layer(img('meter-ring'));
  // the radio's progress: the blue bar fills under the glass as the track plays
  const radioFill = layer(img('radio-fill', BOX['radio-fill'], 'bp-radio-fill'));
  layer(img('radio-glass'));
  const playBtn = button('play', { label: 'Play', hi: false, onClick: () => radio.toggle() });
  const glyphPlay = layer(img('glyph-play'));
  const glyphPause = layer(img('glyph-pause', BOX['glyph-pause'], 'bp-hidden'));
  layer(img('glyphs'));
  layer(img('glyph-back'));
  const now = layer(place(h('div', { class: 'bp-now', 'aria-live': 'polite' }), [128, 815.5, 388, 20]));

  // live text (Michroma)
  const textWrap = layer(h('div', { class: 'cp-text' }));
  let meterText = null;
  fetch(buildAsset('text.svg')).then((r) => r.text()).then((svg) => {
    textWrap.innerHTML = svg;
    meterText = textWrap.querySelector('#bp-meter');
    if (lastReport) setMeter(lastReport);
  }).catch(() => {});
  art.append(place(pop, [1080, 700, 300, 104]));

  // ---------- the to / from / note fields ----------
  const mod = (type) => {
    let m = world.modules.find((x) => x.type === type);
    if (!m) { m = newModule(type); world.modules.push(m); }
    return m;
  };
  const changed = () => api.onChange();
  const field = (box, attrs, cls) => layer(place(h('input', { class: `bp-field ${cls}`, type: 'text', spellcheck: 'false', autocomplete: 'off', ...attrs }), box));
  const toIn = field([1078, 255, 92, 14], { placeholder: '???', maxlength: 24, 'aria-label': 'To' }, 'bp-field--to');
  const fromIn = field([1245, 255, 100, 14], { placeholder: '???', maxlength: 24, 'aria-label': 'From' }, 'bp-field--from');
  btns.to.hit.addEventListener('click', () => toIn.focus());
  btns.from.hit.addEventListener('click', () => fromIn.focus());
  toIn.addEventListener('input', () => { mod('about').data.to = toIn.value; changed(); });
  fromIn.addEventListener('input', () => { mod('about').data.from = fromIn.value; changed(); });

  const note = h('textarea', { class: 'bp-note', maxlength: NOTE_MAX, placeholder: 'dear …', spellcheck: 'false', 'aria-label': 'Liner notes' });
  const count = h('div', { class: 'bp-count' });
  rightOrb.append(note, count);
  btns['lbl-note'].hit.addEventListener('click', () => note.focus());
  note.addEventListener('input', () => { mod('note').data.text = note.value; count.textContent = `${note.value.length} / ${NOTE_MAX}`; changed(); });
  for (const el of [toIn, fromIn, note]) el.addEventListener('keydown', (e) => e.stopPropagation()); // typing isn't a shortcut
  note.addEventListener('focus', () => noteBtn.on(true));
  note.addEventListener('blur', () => noteBtn.on(false));
  toIn.addEventListener('focus', () => toBtn.on(true));
  toIn.addEventListener('blur', () => toBtn.on(false));
  fromIn.addEventListener('focus', () => fromBtn.on(true));
  fromIn.addEventListener('blur', () => fromBtn.on(false));

  // ---------- the playlist ----------
  const link = layer(place(h('textarea', { class: 'bp-link', rows: 2, placeholder: 'paste\nspotify link here', spellcheck: 'false', 'aria-label': 'Spotify playlist link' }), [146, 296, 148, 48]));
  btns.paste.hit.addEventListener('click', () => link.focus());
  link.addEventListener('focus', () => { pasteBtn.on(true); link.select(); });
  link.addEventListener('blur', () => { pasteBtn.on(false); showLink(); });
  link.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); link.blur(); } });
  link.addEventListener('paste', () => setTimeout(() => takeLink(), 0));
  link.addEventListener('change', () => takeLink());
  let linkError = false;
  function showLink() {
    if (document.activeElement === link) return;
    link.value = linkError ? 'that’s not a\nplaylist link' : world.playlist?.id ? `${world.playlist.title || 'playlist'}\n✓ loaded` : '';
    link.classList.toggle('is-error', linkError);
  }
  async function takeLink() {
    const id = parsePlaylist(link.value);
    linkError = !id && !!link.value.trim();
    if (!id) { showLink(); return; }
    world.playlist = { id, title: world.playlist?.id === id ? world.playlist.title : '' };
    changed();
    link.blur();
    showLink();
    radio.load(id);
    const info = await fetchPlaylistInfo(id);
    if (info?.title && world.playlist.id === id) { world.playlist.title = info.title; changed(); showLink(); }
  }

  // the black screen: Spotify's own player (real tracks); our radio drives the same player.
  // It's built 250 px wide (Spotify's narrow layout) and as tall as the screen's shape, then scaled to fit.
  const PLAYER_W = 250;
  const PLAYER_H = Math.round(PLAYER_W * (SCREEN[3] / SCREEN[2]));
  const listWrap = h('div', { class: 'bp-list' });
  listWrap.style.width = `${PLAYER_W}px`;
  listWrap.style.height = `${PLAYER_H}px`;
  const listEmpty = h('div', { class: 'bp-list-empty' }, h('b', {}, 'ur tracklist'), h('span', {}, 'paste a spotify playlist link above and it shows up here'));
  // The player is a page from Spotify, so this page can't see the mouse over it: the cursor would
  // freeze and the system arrow would show. A clear pane on top keeps the chrome cursor; clicking
  // the screen plays / pauses (the radio buttons do the rest).
  const shield = h('div', { class: 'bp-shield', title: 'Play / pause', 'data-cursor': 'hand' });
  shield.addEventListener('click', () => radio.toggle());
  screen.append(listEmpty, listWrap, shield);
  new ResizeObserver(() => screen.style.setProperty('--bp-k', (screen.clientWidth / PLAYER_W).toFixed(4))).observe(screen);

  // ---------- the radio ----------
  const radio = createRadio({
    mount: listWrap,
    onState: ({ playing, position, duration, title, ready }) => {
      glyphPlay.classList.toggle('bp-hidden', playing);
      glyphPause.classList.toggle('bp-hidden', !playing);
      playBtn.hit.title = playing ? 'Pause' : 'Play';
      playBtn.hit.setAttribute('aria-label', playBtn.hit.title);
      const f = duration ? Math.min(1, position / duration) : 0;
      radioFill.style.clipPath = `inset(0 ${(100 - (4 + f * 94)).toFixed(1)}% 0 0)`;
      const t = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
      now.textContent = !ready ? (world.playlist?.id ? 'tuning in …' : 'paste a playlist to play it here')
        : `${playing ? '▸ ' : ''}${title || world.playlist?.title || 'ur playlist'}${duration ? `   ${t(position)} / ${t(duration)}` : ''}`;
      listEmpty.hidden = ready;
    },
    onNeedLink: () => { link.focus(); },
  });

  // ---------- tape meter ----------
  let lastReport = null;
  function setMeter(r) {
    lastReport = r;
    const f = Math.min(1, r.total / MAX_BYTES);
    meterFill.style.clipPath = `inset(0 ${(100 - (3 + f * 95)).toFixed(1)}% 0 0)`;
    meterFill.classList.toggle('is-empty', r.total <= 0);
    const full = r.total >= MAX_BYTES;
    meterBtn.normal.classList.toggle('bp-red', full);
    if (meterText) meterText.textContent = `${r.kb(r.total)} / ${MAX_LABEL}`;
    pop.replaceChildren(
      h('b', {}, full ? 'tape is full' : 'tape'),
      h('span', {}, `${r.kb(r.total)} of ${MAX_LABEL}. everything you make is packed into the burned cd.`),
      ...r.parts.slice(0, 3).map((p) => h('span', { class: 'cp-pop__part' }, `${p.label.toLowerCase()} · ${r.kb(p.bytes)}`)),
    );
  }
  document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !pop.contains(e.target) && e.target !== meterBtn.hit) pop.hidden = true; });

  /** Fill the fields from the mixtape (on entering the page, or after loading a draft). */
  function sync() {
    const about = world.modules.find((x) => x.type === 'about')?.data ?? {};
    const n = world.modules.find((x) => x.type === 'note')?.data ?? {};
    if (document.activeElement !== toIn) toIn.value = about.to ?? '';
    if (document.activeElement !== fromIn) fromIn.value = about.from ?? '';
    if (document.activeElement !== note) note.value = n.text && n.text !== SAMPLE_NOTE ? n.text : '';
    count.textContent = `${note.value.length} / ${NOTE_MAX}`;
    showLink();
    if (world.playlist?.id) radio.load(world.playlist.id);
  }

  return {
    root, art, setMeter, sync,
    enter() { sync(); },
    leave() { radio.pause(); },
    /** Where the big circle is on screen (px), for centring the 3D case in it. */
    stageCircle(circle) {
      const b = art.getBoundingClientRect();
      if (!b.width) return null;
      const k = b.width / ART_W;
      return { x: b.left + circle[0] * k, y: b.top + circle[1] * k, r: circle[2] * k };
    },
  };
}

/**
 * The radio: Spotify's embed (via its iFrame API), shown in the tracklist orb and driven by the
 * radio buttons. Spotify has no "next track" call, so next jumps to the end of the track and the
 * playlist moves on by itself. What's playing comes from the track's public oEmbed title.
 */
// Spotify's iFrame API, loaded once and shared by every radio (Build and Preview each have one)
let apiPromise = null;
function spotifyApi() {
  apiPromise ??= new Promise((resolve) => {
    window.onSpotifyIframeApiReady = (IFrameAPI) => resolve(IFrameAPI);
    document.head.append(h('script', { src: 'https://open.spotify.com/embed/iframe-api/v1', async: true }));
  });
  return apiPromise;
}
export function createRadio({ mount, onState, onNeedLink }) {
  let ctl = null, api = null, wanted = null, loaded = null, making = false;
  const st = { playing: false, position: 0, duration: 0, title: '', ready: false };
  const emit = () => onState({ ...st });
  emit();

  function loadApi() {
    spotifyApi().then((a) => { api = a; if (wanted) make(wanted); });
  }
  const titles = new Map();
  async function titleOf(uri) {
    if (!uri) return '';
    if (titles.has(uri)) return titles.get(uri);
    const id = uri.split(':').pop();
    try {
      const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${id}`)}`);
      const j = r.ok ? await r.json() : null;
      titles.set(uri, j?.title ?? '');
    } catch { titles.set(uri, ''); }
    return titles.get(uri);
  }
  function make(id) {
    const uri = `spotify:playlist:${id}`;
    if (ctl) { ctl.loadUri(uri); loaded = id; return; }
    if (making) return; // the player is on its way; it loads `wanted` when it's ready
    making = true;
    const el = h('div');
    mount.replaceChildren(el);
    api.createController(el, { uri, width: '100%', height: '100%' }, (c) => {
      ctl = c;
      loaded = id;
      if (wanted && wanted !== id) { c.loadUri(`spotify:playlist:${wanted}`); loaded = wanted; }
      c.addListener('ready', () => { st.ready = true; emit(); });
      c.addListener('playback_update', async (e) => {
        const d = e.data ?? {};
        st.playing = !d.isPaused;
        st.position = d.position ?? 0;
        st.duration = d.duration ?? 0;
        if (d.playingURI && d.playingURI !== st.uri) { st.uri = d.playingURI; st.title = await titleOf(d.playingURI); }
        emit();
      });
    });
  }
  return {
    load(id) {
      if (id === loaded) return;
      wanted = id;
      emit();
      if (api) make(id);
      else loadApi();
    },
    toggle() { if (!ctl) { onNeedLink(); return; } ctl.togglePlay(); },
    pause() { if (ctl && st.playing) ctl.pause(); },
    play() { if (ctl && !st.playing) ctl.resume(); },
    get loaded() { return loaded; },
    restart() { if (ctl) ctl.seek(0); },
    next() { if (ctl && st.duration) ctl.seek(Math.max(0, Math.floor(st.duration / 1000) - 1)); },
  };
}
