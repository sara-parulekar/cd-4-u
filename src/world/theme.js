// Module styles. Every look is a combination of the same small settings; presets are
// full sets of them. The page theme picks a preset and stores only what differs from it;
// each module stores only what differs from the page. Short keys and ids: this goes in
// the share link.
import { fontCss, fontWeight, fontStyle } from '../tools/fonts.js';
import { hashString } from '../lib/random.js';

// ---------- the settings ----------
export const SURFACES = [
  ['flat', 'Flat'], ['grad', 'Gradient'], ['aqua', 'Aqua gel'], ['frost', 'Frosted glass'], ['chrome', 'Chrome'],
  ['beige', 'Hardware'], ['bevel', 'Win98'], ['lcd', 'LCD'], ['paper', 'Paper'], ['dark', 'Dark skin'],
];
export const BORDERS = [['none', 'None'], ['hair', 'Hairline'], ['thick', 'Thick'], ['bevel', 'Bevel'], ['inset', 'Sunken'], ['rim', 'Glossy rim'], ['double', 'Double']];
export const SHADOWS = [['none', 'None'], ['soft', 'Soft'], ['hard', 'Hard'], ['glow', 'Glow'], ['deep', 'Deep']];
export const HEADERS = [
  ['none', 'None'], ['text', 'Text'], ['pill', 'Pill'], ['bar', 'Bar'], ['ribbon', 'Ribbon'], ['tab', 'Tab'],
  ['win', 'Win98'], ['aqua', 'Candy'], ['lcd', 'LCD'], ['black', 'Label'], ['chip', 'Chip'],
];
export const BUTTONS = [['none', 'None'], ['lights', 'Lights'], ['orbs', 'Orbs'], ['win', '_ □ ✕'], ['x', '✕'], ['knob', 'Knob']];
export const CASES = [['', 'As typed'], ['u', 'UPPER'], ['l', 'lower']];
export const EFFECTS = [['', 'None'], ['gloss', 'Gloss'], ['outline', 'Outline'], ['shadow', 'Shadow']];
export const SIZES = [['s', 'S'], ['m', 'M'], ['l', 'L']];
export const INSIDES = [['open', 'Open'], ['panel', 'Panel'], ['screen', 'Screen'], ['bubbles', 'Bubbles']];
export const PHOTO_FRAMES = [['none', 'None'], ['thick', 'Outline'], ['rim', 'White rim'], ['polaroid', 'Polaroid'], ['tile', 'File tile'], ['check', 'Select ✓']];
export const CAPTIONS = [['plain', 'Plain'], ['pill', 'Glossy pill'], ['file', 'Filename']];
export const DECOS = [['r', 'Rivets'], ['s', 'Scanlines'], ['d', 'Droplets'], ['p', 'Drips'], ['f', 'Floaties'], ['g', 'Grille']];
export const MOTIONS = [['', 'None'], ['lift', 'Hover lift'], ['shim', 'Shimmer'], ['bob', 'Bob']];
export const COLOURS = [['c1', 'Base'], ['c2', 'Base 2'], ['ink', 'Text'], ['acc', 'Accent'], ['hd', 'Title bar'], ['hd2', 'Title bar 2'], ['ht', 'Title text'], ['bc', 'Border'], ['sc', 'Screen']];

// ---------- presets ----------
const BASE = {
  sf: 'chrome', c1: '#eef1f4', c2: '#b9c0c8', ink: '#1d2127', acc: '#5fb4f0', hd: '#ffffff', hd2: '#9fd0f5', ht: '#1d2127',
  bc: '#3a4048', sc: '#b9d6be', r: 16, bd: 'rim', sh: 'soft', hs: 'pill', wb: 'none', ub: 0,
  hf: 0, bf: 0, tc: 'u', te: '', ts: 'm', in: 'open', pfm: 'rim', cp: 'plain', dc: '', mo: '',
};
const P = (label, o) => ({ label, ...BASE, ...o });
export const PRESETS = {
  chrome: P('Chrome', {}),
  lcd: P('LCD', { sf: 'lcd', c1: '#d4e6d8', c2: '#9db4a4', ink: '#17301f', acc: '#3e8d68', hd: '#bcd3c1', ht: '#17301f', bc: '#3a4048', r: 10, bd: 'inset', hs: 'lcd', hf: 9, bf: 7 }),
  plain: P('Plain', { sf: 'flat', c1: '#ffffff', ink: '#1d2127', hd: '#5fb4f0', hd2: '#5fb4f0', ht: '#ffffff', bc: '#6b7280', r: 2, bd: 'hair', hs: 'bar', hf: 2, bf: 1, tc: 'l' }),
  glass: P('Glass', { sf: 'frost', c1: '#ffffff', c2: '#dfe8f2', ink: '#ffffff', ht: '#ffffff', bc: '#ffffff', r: 16, hs: 'text', hf: 0, bf: 1 }),
  club: P('Club Window', { sf: 'aqua', c1: '#eef3ff', c2: '#a7b6f4', ink: '#1f2a6b', acc: '#e0245e', hd: '#5b8cf0', hd2: '#b8d4ff', ht: '#ffffff', bc: '#7f93e6', r: 14, bd: 'rim', sh: 'glow', hs: 'ribbon', wb: 'orbs', ub: 1, hf: 2, bf: 1, tc: 'u', in: 'panel', pfm: 'thick' }),
  shelf: P('Shelf', { sf: 'flat', c1: '#ffffff', c2: '#e9eef5', ink: '#123a8c', acc: '#1f6fe0', hd: '#e9f3ff', hd2: '#8fc0ff', ht: '#1d5fe0', bc: '#c8d2de', r: 8, bd: 'hair', hs: 'aqua', hf: 9, bf: 1, tc: 'u', te: 'gloss', pfm: 'rim', cp: 'pill' }),
  slime: P('Slime', { sf: 'grad', c1: '#b6f26a', c2: '#3fae1c', ink: '#0f2a05', acc: '#f5e23a', hd: '#6fd92f', hd2: '#2b8f0f', ht: '#f5e23a', bc: '#ffffff', r: 4, bd: 'rim', sh: 'deep', hs: 'bar', hf: 2, bf: 1, tc: '', te: 'gloss', pfm: 'rim', dc: 'p' }),
  win98: P('Win98', { sf: 'bevel', c1: '#c0c0c0', c2: '#dfdfdf', ink: '#000080', acc: '#000080', hd: '#000080', hd2: '#1084d0', ht: '#ffffff', bc: '#000000', r: 0, bd: 'bevel', sh: 'none', hs: 'win', wb: 'win', ub: 1, hf: 1, bf: 10, tc: '', ts: 'l', in: 'panel', pfm: 'tile', cp: 'file', dc: 's' }),
  scene: P('Scene', { sf: 'flat', c1: '#a35cf0', c2: '#8a3fe0', ink: '#ffffff', acc: '#ff3fa4', hd: '#141018', hd2: '#141018', ht: '#ffffff', bc: '#141018', r: 0, bd: 'none', sh: 'hard', hs: 'black', hf: 2, bf: 2, tc: 'l', ts: 'l', pfm: 'none' }),
  messenger: P('Aqua Messenger', { sf: 'aqua', c1: '#ffffff', c2: '#c9d6ff', ink: '#1b2f8a', acc: '#c8f04a', hd: '#3d63d6', hd2: '#9fb6ff', ht: '#ffffff', bc: '#8aa2ee', r: 22, bd: 'rim', hs: 'aqua', wb: 'lights', hf: 2, bf: 1, tc: '', in: 'bubbles', pfm: 'check', cp: 'file', dc: 'f' }),
  sim: P('Sim Menu', { sf: 'aqua', c1: '#9a9eff', c2: '#4b4fd6', ink: '#ffffff', acc: '#3a3fc4', hd: '#7c81f6', hd2: '#4b4fd6', ht: '#ffffff', bc: '#ffffff', r: 26, bd: 'rim', sh: 'glow', hs: 'chip', wb: 'knob', hf: 1, bf: 1, tc: '' }),
  aero: P('Aero', { sf: 'frost', c1: '#ffffff', c2: '#bfe6ff', ink: '#ffffff', acc: '#3fbf3a', hd: '#ffffff', hd2: '#bfe6ff', ht: '#ffffff', bc: '#ffffff', r: 16, bd: 'rim', hs: 'text', hf: 1, bf: 1, tc: '', te: 'shadow', dc: 'd' }),
  signal: P('Soft Signal', { sf: 'beige', c1: '#ece6d2', c2: '#d3caac', ink: '#2f3a1c', acc: '#ff5fa2', hd: '#d8d0b4', hd2: '#c7bd9c', ht: '#3c4a22', bc: '#8f876c', sc: '#b4cc78', r: 8, bd: 'rim', sh: 'deep', hs: 'text', hf: 7, bf: 7, in: 'screen', pfm: 'thick', dc: 'rg' }),
  skin: P('Skin Player', { sf: 'dark', c1: '#30343a', c2: '#0d0e10', ink: '#cfe0cf', acc: '#3dff6a', hd: '#3a3e44', hd2: '#1a1c1f', ht: '#3dff6a', bc: '#9aa3ac', sc: '#a8bca8', r: 28, bd: 'rim', sh: 'deep', hs: 'text', wb: 'x', hf: 0, bf: 7, tc: 'l', in: 'screen', pfm: 'thick' }),
};
export const PRESET_ORDER = ['chrome', 'lcd', 'plain', 'glass', 'club', 'shelf', 'slime', 'win98', 'scene', 'messenger', 'sim', 'aero', 'signal', 'skin'];
export const SETTING_KEYS = Object.keys(BASE);

// ---------- resolving ----------
const strip = (o) => { const { p, ...rest } = o ?? {}; return rest; };
/** The page theme, fully resolved. */
export const pageStyle = (world) => ({ ...BASE, ...(PRESETS[world.theme?.p] ?? PRESETS.chrome), ...strip(world.theme) });
/** What a module's overrides sit on: the page style, or its own preset if one was picked for it (st.pp). */
export const moduleBase = (world, mod) => (mod?.st?.pp && PRESETS[mod.st.pp] ? { ...BASE, ...PRESETS[mod.st.pp] } : pageStyle(world));
/** A module's style: (page preset ← page tweaks) or its own preset ← module overrides. */
export const moduleStyle = (world, mod) => {
  const { pp, ...own } = mod?.st ?? {};
  return { ...moduleBase(world, mod), ...own };
};

/** Keep only the keys of `full` that differ from `base` (what gets stored). */
export function diff(full, base) {
  const out = {};
  for (const k of SETTING_KEYS) if (full[k] !== undefined && full[k] !== base[k]) out[k] = full[k];
  return out;
}

/** Put a resolved style on a module element: data attributes + CSS custom properties. */
export function applyStyle(el, st) {
  for (const k of ['sf', 'bd', 'sh', 'hs', 'wb', 'tc', 'te', 'ts', 'in', 'pfm', 'cp', 'mo']) el.dataset[k] = st[k] || 'none';
  el.dataset.dc = (st.dc || '').split('').join(' ');
  for (const [k] of COLOURS) el.style.setProperty(`--${k}`, st[k]);
  el.style.setProperty('--r', st.r >= 30 ? '999px' : `${st.r}px`);
  el.style.setProperty('--hfont', fontCss(st.hf));
  el.style.setProperty('--bfont', fontCss(st.bf));
  el.style.setProperty('--hweight', fontWeight(st.hf));
  el.style.setProperty('--hstyle', fontStyle(st.hf));
  el.style.setProperty('--bweight', fontWeight(st.bf));
  el.style.setProperty('--bstyle', fontStyle(st.bf));
}

/** Seeded random for a module (decorations, collage), never Math.random. */
export const moduleSeed = (mod) => hashString(mod.id) || 1;
