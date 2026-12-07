// The world: everything about the mixtape's MySpace-style page, as plain data
// (Phase 6 saves this object in the URL, so keep it small and stable).
//
// Layout uses a fixed design width (STAGE_W px). Module positions are in those px, and the
// stage is scaled to fit the window, so the friend sees exactly the same arrangement.

export const STAGE_W = 1000;

/** Module types: label, default size, singleton (only one allowed), default content. */
export const MODULE_TYPES = {
  display: { label: 'Disc display', w: 300, h: 300, single: true, data: {} },
  boombox: { label: 'Boombox', w: 360, h: 260, single: true, data: {} },
  spotify: { label: 'Spotify player', w: 420, h: 182, single: true, data: {} },
  tracklist: { label: 'Tracklist', w: 300, h: 300, data: { title: 'side A', tracks: '1. intro\n2. night bus\n3. orbit\n4. glass\n5. home' } },
  note: { label: 'A note for you', w: 300, h: 200, data: { title: 'a note for you', text: 'made this on the way home. play it loud.' } },
  about: { label: 'About this mix', w: 300, h: 200, data: { title: 'about this mix', from: '', to: '', date: '', mood: '' } },
  glyphs: { label: 'Glyph cluster', w: 240, h: 180, data: { items: ['sparkle', 'star', 'heart', 'disc', 'twinkle'], seed: 7 } },
  marquee: { label: 'Marquee', w: 1000, h: 44, data: { text: '✶ a mixtape for you ✶ press play ✶', speed: 40 } },
  photos: { label: 'Photos', w: 320, h: 320, data: { title: 'pics', items: [], layout: 'grid', cols: 2, gap: 8 } },
};


let counter = 0;
export const moduleId = () => `m${Date.now().toString(36).slice(-4)}${(counter++).toString(36)}`;

export function newModule(type, at = {}) {
  const T = MODULE_TYPES[type];
  return {
    id: moduleId(), type,
    x: at.x ?? 40, y: at.y ?? 40, w: T.w, h: T.h,
    st: {}, // style overrides (only what differs from the page's Module style)
    data: structuredClone(T.data),
  };
}

/** A starter world so the page isn't empty. */
export function defaultWorld() {
  const m = (type, x, y, extra = {}) => ({ ...newModule(type, { x, y }), ...extra });
  return {
    title: 'a mixtape for you',
    playlist: { id: '', title: '' },
    bg: { kind: 'blur', c: '#8d9298', c2: '#2a2e33', pattern: 'check', tile: 48, across: 1, fit: 'fill', seed: 3 },
    theme: { p: 'chrome' }, // Module style: a preset + page-wide tweaks
    cursor: 'default',
    sparkle: 1,
    modules: [
      m('marquee', 0, 0),
      m('about', 30, 70),
      m('display', 350, 70, { w: 280, h: 300 }),
      m('boombox', 640, 70, { w: 340, h: 250 }),
      m('spotify', 350, 390, { w: 270, h: 182 }),
      m('tracklist', 30, 290),
      m('note', 640, 340, { w: 330, h: 180 }),
      m('glyphs', 700, 540),
    ],
  };
}
