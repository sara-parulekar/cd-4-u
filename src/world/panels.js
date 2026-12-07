// World mode panels. Left: the page (playlist, title, background, add modules, cursor, sparkle).
// Right: the selected module (content, its style overrides, layering, delete).
import { h, button, slider, toggle, switchControl, tabs, lcd, panel, swatches, textField, selectBox } from '../ui/components.js';
import { GLYPHS } from '../ui/glyphs.js';
import { STICKERS } from '../stickers/library.js';
import { LOOK_DEFAULTS, LOOK_HINTS, processLook, lookOp, drawPreview, lookControls, opCanvas } from '../editor/scanLooks.js';
import { preloadPhotos } from '../tools/scan.js';
import { PRESETS, pageStyle, moduleStyle, moduleBase } from './theme.js';
import { styleControls } from './styleControls.js';
import { MODULE_TYPES, newModule, STAGE_W } from './state.js';
import { BG_KINDS, BG_PATTERNS } from './background.js';
import { parsePlaylist, fetchPlaylistInfo } from './spotify.js';
import { CURSORS } from './extras.js';

export function createWorldPanels({ world, view, onChange }) {
  // ================= left: the page =================
  const left = panel({ title: 'World · page' });
  const right = panel({ title: 'Module' });
  // background image: the upload stays in memory; the page stores only the processed look
  let bgSource = null;
  const look = { ...LOOK_DEFAULTS };
  let reprocessBg = () => {};

  function renderLeft() {
    const b = left.body;
    b.replaceChildren();
    // --- playlist ---
    const status = lcd({ label: 'Playlist', text: world.playlist.id ? `✓ ${world.playlist.title || world.playlist.id}` : 'NO PLAYLIST YET' });
    const link = textField({ label: 'Spotify playlist link', value: world.playlist.id ? `https://open.spotify.com/playlist/${world.playlist.id}` : '', placeholder: 'https://open.spotify.com/playlist/…' });
    const applyLink = async () => {
      const id = parsePlaylist(link.input.value);
      if (!link.input.value.trim()) { world.playlist = { id: '', title: '' }; status.set('NO PLAYLIST YET'); onChange('playlist'); return; }
      if (!id) { status.set('✗ THAT ISN’T A PLAYLIST LINK'); return; }
      world.playlist.id = id;
      status.set('✓ LINKED · LOOKING UP TITLE…');
      onChange('playlist');
      const info = await fetchPlaylistInfo(id);
      if (info?.title && !world.playlist.title) world.playlist.title = info.title;
      status.set(`✓ ${world.playlist.title || 'LINKED (type a title below)'}`);
      renderLeft();
      onChange('playlist');
    };
    link.input.addEventListener('change', applyLink);
    link.input.addEventListener('paste', () => setTimeout(applyLink, 0));
    const mixTitle = textField({ label: 'Mix title', value: world.playlist.title, placeholder: 'night bus mix', onInput: (v) => { world.playlist.title = v; onChange('content'); } });

    // --- page ---
    const pageTitle = textField({ label: 'Page title (browser tab)', value: world.title, onInput: (v) => { world.title = v; onChange('extras'); } });

    // --- background ---
    const bg = world.bg;
    const bgExtra = h('div', { class: 'stack' });
    const buildBg = () => {
      bgExtra.replaceChildren();
      if (bg.kind === 'pattern') bgExtra.append(tabs({ items: BG_PATTERNS, value: bg.pattern, onChange: (id) => { bg.pattern = id; onChange('bg'); } }).el);
      if (bg.kind === 'pattern') bgExtra.append(slider({ label: 'Tile size', min: 12, max: 160, value: bg.tile, format: (v) => `${v}px`, onInput: (v) => { bg.tile = v; onChange('bg'); } }).el);
      if (bg.kind === 'image') {
        // the same looks and settings as the Photo tool in Case mode
        const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
        const preview = h('canvas', { class: 'scan-preview', width: 240, height: 240 });
        const sizeLcd = h('div', { class: 'c-lcd', style: { fontSize: '12px' } }, bg.img ? 'IMAGE SET · UPLOAD AGAIN TO CHANGE LOOK' : 'NO IMAGE YET');
        reprocessBg = () => {
          if (!bgSource) return;
          const scan = processLook(bgSource, look, bg.c2, bg.c); // ink = second colour, paper = colour
          const op = lookOp(scan, { x: 0, y: 0 }, { ...look, scanSize: 240, scanRotate: 0, color: bg.c2, color2: bg.c });
          const { bytes, text } = drawPreview(preview, op);
          sizeLcd.textContent = text;
          sizeLcd.style.color = bytes > 6000 ? '#8a1f1f' : '';
          delete op.x; delete op.y; delete op.w; // placement isn't needed for a background
          bg.img = op;
          onChange('bg');
        };
        file.addEventListener('change', () => {
          const f = file.files?.[0];
          if (!f) return;
          const url = URL.createObjectURL(f);
          const img = new Image();
          img.onload = () => { bgSource = img; URL.revokeObjectURL(url); buildBg(); };
          img.src = url;
        });
        const { looks, settings } = lookControls(look, { reprocess: () => reprocessBg(), rerender: () => buildBg() });
        bgExtra.append(
          button({ label: bgSource ? 'Choose another image…' : 'Choose an image…', variant: 'blue', glyph: 'image', onClick: () => file.click() }), file,
          h('div', { class: 'c-label' }, 'Look'), looks,
          h('div', { class: 'scan-well' }, preview), sizeLcd,
          ...settings,
          // biggest size = 1 tile: one copy of the image fills the whole background
          slider({ label: 'Tile size', min: 1, max: 12, value: 13 - (bg.across ?? 1),
            format: (v) => (v === 12 ? '1 · full page' : `${13 - v} across`),
            onInput: (v) => { bg.across = 13 - v; onChange('bg'); } }).el,
          toggle({ options: ['Fill', 'Fit'], label: 'Full-page image: fill the page (crops edges) or fit the whole image', value: bg.fit === 'fit', onChange: (v) => { bg.fit = v ? 'fit' : 'fill'; onChange('bg'); } }).el,
          h('div', { class: 'c-label', style: { lineHeight: '1.7' } }, 'At full page: Fill covers the whole background (edges may crop); Fit shows the whole image with paper colour around it.'),
          h('div', { class: 'c-label', style: { lineHeight: '1.7' } }, `${LOOK_HINTS[look.scanLook]} Colour is the paper, second colour is the ink.`),
        );
        if (bgSource) reprocessBg();
      }
      if (['pattern', 'grain', 'blur'].includes(bg.kind)) bgExtra.append(button({ label: 'Shuffle', size: 'sm', onClick: () => { bg.seed = (bg.seed * 1103515245 + 12345) % 2147483647; onChange('bg'); } }));
    };
    buildBg();

    // --- add modules ---
    const adds = h('div', { class: 'row' }, ...Object.entries(MODULE_TYPES).map(([type, T]) => {
      const exists = T.single && world.modules.some((m) => m.type === type);
      return button({ label: T.label, size: 'sm', disabled: exists, onClick: () => {
        const y = Math.max(0, ...world.modules.map((m) => m.y + m.h)) + 20;
        const mod = newModule(type, { x: Math.round((STAGE_W - T.w) / 2 / 10) * 10, y });
        world.modules.push(mod);
        onChange('modules');
        view.select(mod.id);
        renderLeft();
      } });
    }));

    // --- module style (the whole page) ---
    const styleBox = h('div');
    const buildStyle = () => {
      const preset = () => ({ ...PRESETS[world.theme.p] });
      styleBox.replaceChildren(styleControls({
        get: () => pageStyle(world),
        base: preset,
        presetValue: () => world.theme.p,
        set: (k, v) => { if (v === preset()[k]) delete world.theme[k]; else world.theme[k] = v; onChange('theme'); },
        onPreset: (id) => { world.theme = { p: id }; onChange('theme'); buildStyle(); },
        reset: () => { world.theme = { p: world.theme.p }; onChange('theme'); buildStyle(); },
        resetLabel: 'Reset to preset',
      }));
    };
    buildStyle();

    // --- extras ---
    const cursorRow = h('div', { class: 'row' }, ...CURSORS.map((c) => {
      const bt = h('button', { class: 'c-btn c-btn--sm', type: 'button', 'aria-pressed': String(world.cursor === c.id), style: { cursor: c.css } }, c.label);
      bt.addEventListener('click', () => { world.cursor = c.id; onChange('extras'); renderLeft(); });
      return bt;
    }));

    b.append(h('div', { class: 'stack' },
      status.el, link.el, mixTitle.el,
      h('div', { class: 'c-label' }, 'Background'),
      tabs({ items: BG_KINDS, value: bg.kind, onChange: (id) => { bg.kind = id; onChange('bg'); renderLeft(); } }).el,
      bgExtra,
      swatches({ label: bg.kind === 'image' ? 'Colour · paper' : 'Colour', value: bg.c, onChange: (c) => { bg.c = c; if (bg.kind === 'image' && bgSource) reprocessBg(); else onChange('bg'); } }).el,
      swatches({ label: bg.kind === 'image' ? 'Second colour · ink' : 'Second colour', value: bg.c2, onChange: (c) => { bg.c2 = c; if (bg.kind === 'image' && bgSource) reprocessBg(); else onChange('bg'); } }).el,
      h('div', { class: 'c-label' }, 'Add a module'), adds,
      h('div', { class: 'c-label' }, 'Module style · every module'), styleBox,
      pageTitle.el,
      h('div', { class: 'c-label' }, 'Cursor'), cursorRow,
      switchControl({ label: 'Sparkle trail', value: !!world.sparkle, onChange: (v) => { world.sparkle = v ? 1 : 0; onChange('extras'); } }).el,
    ));
  }

  // ================= right: the selected module =================
  function renderRight(mod) {
    const b = right.body;
    b.replaceChildren();
    if (!mod) {
      b.append(h('div', { class: 'c-label', style: { lineHeight: '1.8' } }, 'Click a module to edit it. Drag modules to move them; drag the blue dot to resize.'));
      return;
    }
    const d = mod.data;
    const set = (fn) => (v) => { fn(v); onChange('content', mod); };
    const fields = [];
    if (mod.type === 'tracklist') {
      fields.push(textField({ label: 'Title', value: d.title, onInput: set((v) => { d.title = v; }) }).el);
      const area = h('textarea', { class: 'c-input c-textarea', rows: 8, 'aria-label': 'Tracks, one per line' });
      area.value = d.tracks;
      area.addEventListener('input', set(() => { d.tracks = area.value; }));
      fields.push(h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'c-label' }, 'Tracks · one per line'), area));
    }
    if (mod.type === 'note') {
      fields.push(textField({ label: 'Title', value: d.title, onInput: set((v) => { d.title = v; }) }).el);
      const area = h('textarea', { class: 'c-input c-textarea', rows: 6, 'aria-label': 'Note' });
      area.value = d.text;
      area.addEventListener('input', set(() => { d.text = area.value; }));
      fields.push(h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'c-label' }, 'Note'), area));
    }
    if (mod.type === 'about') {
      for (const [k, label, ph] of [['title', 'Title', 'about this mix'], ['from', 'From', 'sara'], ['to', 'To', 'maya'], ['date', 'Date', 'december 2026'], ['mood', 'Mood', 'night bus, rain']]) {
        fields.push(textField({ label, value: d[k], placeholder: ph, onInput: set((v) => { d[k] = v; }) }).el);
      }
    }
    if (mod.type === 'marquee') {
      fields.push(textField({ label: 'Scrolling text', value: d.text, onInput: set((v) => { d.text = v; }) }).el,
        slider({ label: 'Speed', min: 10, max: 120, value: d.speed, onInput: set((v) => { d.speed = v; }) }).el);
    }
    if (mod.type === 'spotify') {
      // Spotify's player fills the box and changes layout with its height:
      // ~80 px a slim bar, ~152 px artwork + controls, 352 px and up shows the track list
      const size = (h) => { mod.h = h; delete d.tall; onChange('content', mod); view.render(); };
      fields.push(h('div', { class: 'c-label' }, 'Quick sizes'), h('div', { class: 'row' },
        button({ label: 'Slim', size: 'sm', onClick: () => size(130) }),
        button({ label: 'Compact', size: 'sm', onClick: () => size(200) }),
        button({ label: 'With tracks', size: 'sm', onClick: () => size(420) }),
      ), h('div', { class: 'c-label', style: { lineHeight: '1.7' } }, 'Or drag the blue dot to resize it any way you like. Taller players show the track list.'));
    }
    if (mod.type === 'glyphs') {
      const pool = [...Object.keys(GLYPHS).filter((g) => !['case', 'world'].includes(g)), ...STICKERS.filter((s) => !s.tape).map((s) => s.id)];
      fields.push(h('div', { class: 'c-label' }, 'Pick up to 8'), h('div', { class: 'row' }, ...pool.map((id) => {
        const bt = h('button', { class: 'c-btn c-btn--sm', type: 'button', 'aria-pressed': String(d.items.includes(id)) }, id);
        bt.addEventListener('click', () => {
          if (d.items.includes(id)) d.items = d.items.filter((x) => x !== id);
          else if (d.items.length < 8) d.items = [...d.items, id];
          bt.setAttribute('aria-pressed', String(d.items.includes(id)));
          onChange('content', mod);
        });
        return bt;
      })), button({ label: 'Shuffle', size: 'sm', onClick: () => { d.seed = (d.seed * 48271) % 2147483647 || 7; onChange('content', mod); } }));
    }
    if (mod.type === 'display' || mod.type === 'boombox') {
      fields.push(
        switchControl({ label: 'Show a frame', value: !d.frameless, onChange: (v) => { if (v) delete d.frameless; else d.frameless = 1; onChange('content', mod); renderRight(mod); } }).el,
        h('div', { class: 'c-label', style: { lineHeight: '1.8' } }, (mod.type === 'display'
          ? 'Your decorated jewel case lives here. Drag inside to spin it; drag the label above it to move it.'
          : 'The boombox that plays the disc in your friend’s view. Drag inside to spin it.')
          + ' It can’t overlap other modules, so nothing ever covers the 3D.'));
    }
    const idx = world.modules.indexOf(mod);
    if (!mod.st) mod.st = {};
    const custom = customising.has(mod.id) || Object.keys(mod.st).length > 0;
    if (mod.type === 'photos') fields.push(...photoFields(mod));
    b.append(h('div', { class: 'stack' },
      lcd({ label: 'Module', text: MODULE_TYPES[mod.type].label.toUpperCase() }).el,
      ...fields,
      h('div', { class: 'c-label' }, 'Style'),
      toggle({ options: ['Follow page', 'Customise'], label: 'Module style', value: custom, onChange: (v) => {
        if (v) customising.add(mod.id); else { customising.delete(mod.id); mod.st = {}; onChange('style', mod); }
        renderRight(mod);
      } }).el,
      custom ? styleControls({
        get: () => moduleStyle(world, mod),
        base: () => moduleBase(world, mod),
        presetValue: () => mod.st.pp,
        set: (k, v) => { if (v === moduleBase(world, mod)[k]) delete mod.st[k]; else mod.st[k] = v; onChange('style', mod); },
        onPreset: (id) => { mod.st = { pp: id }; onChange('style', mod); renderRight(mod); }, // a whole preset just for this module
        reset: () => { mod.st = {}; onChange('style', mod); renderRight(mod); },
        resetLabel: 'Reset this module',
      }) : h('div', { class: 'c-label', style: { lineHeight: '1.7' } }, 'This module uses the page’s Module style. Switch to Customise to change just this one.'),
      h('div', { class: 'c-label' }, 'Layer'),
      h('div', { class: 'row' },
        button({ label: 'Forward', size: 'sm', disabled: idx === world.modules.length - 1, onClick: () => { world.modules.splice(idx, 1); world.modules.splice(idx + 1, 0, mod); onChange('modules'); renderRight(mod); } }),
        button({ label: 'Back', size: 'sm', disabled: idx === 0, onClick: () => { world.modules.splice(idx, 1); world.modules.splice(idx - 1, 0, mod); onChange('modules'); renderRight(mod); } }),
        button({ label: 'Delete', size: 'sm', onClick: () => { world.modules.splice(world.modules.indexOf(mod), 1); onChange('modules'); view.select(null); renderLeft(); } }),
      ),
    ));
  }

  const customising = new Set(); // modules switched to Customise (even before anything changed)

  // ================= Photos module =================
  // Uploads stay in memory (so a photo's look can be changed); the page keeps only the small ops.
  const sources = new WeakMap(); // photo entry → its uploaded <img>
  const looks = new Map(); // module id → the last look used in that module (new photos start from it)
  const entryLooks = new WeakMap(); // photo entry → its own look settings
  const needsProcess = new WeakSet(); // entries whose look changed and must be re-run
  const selectedPhoto = new Map(); // module id → index
  const PHOTO_LOOK = { ...LOOK_DEFAULTS, scanRes: 48, thresholdRes: 64, traceRes: 96, scanCells: 24, cleanRes: 96, cleanQuality: 0.55, scanKnockout: false, ink: '#1d2127', paper: '#f4f2ec' };

  function photoFields(mod) {
    const d = mod.data;
    d.items ??= [];
    const look = looks.get(mod.id) ?? { ...PHOTO_LOOK };
    looks.set(mod.id, look);
    let sel = Math.min(selectedPhoto.get(mod.id) ?? 0, d.items.length - 1);
    const out = [];
    const sizeLcd = lcd({ label: 'This module', text: '' });
    const updateSize = () => {
      const bytes = JSON.stringify(mod).length;
      sizeLcd.set(`${d.items.length} PHOTO${d.items.length === 1 ? '' : 'S'} · ≈${(bytes / 1024).toFixed(1)} KB`);
      sizeLcd.el.style.color = bytes > 6000 ? '#8a1f1f' : '';
    };
    const changed = () => { onChange('content', mod); updateSize(); };

    out.push(textField({ label: 'Title', value: d.title, onInput: (v) => { d.title = v; onChange('content', mod); } }).el);
    const layoutRow = h('div', { class: 'row' }, ...[['grid', 'Grid'], ['collage', 'Collage'], ['strip', 'Strip'], ['single', 'Single']].map(([id, label]) => {
      const bt = h('button', { class: 'c-btn c-btn--sm', type: 'button', 'aria-pressed': String((d.layout ?? 'grid') === id) }, label);
      bt.addEventListener('click', () => { d.layout = id; changed(); renderRight(mod); });
      return bt;
    }));
    out.push(h('div', { class: 'c-label' }, 'Layout'), layoutRow);
    if ((d.layout ?? 'grid') === 'grid') out.push(slider({ label: 'Columns', min: 1, max: 4, value: d.cols ?? 2, onInput: (v) => { d.cols = v; changed(); } }).el);
    if (['grid', 'strip'].includes(d.layout ?? 'grid')) out.push(slider({ label: 'Gap', min: 0, max: 24, value: d.gap ?? 8, format: (v) => `${v}px`, onInput: (v) => { d.gap = v; changed(); } }).el);

    // thumbnails
    const thumbs = h('div', { class: 'ph-thumbs' });
    const drawThumbs = () => {
      thumbs.replaceChildren(...d.items.map((e, i) => {
        const t = h('button', { class: 'ph-thumb', type: 'button', 'aria-pressed': String(i === sel), title: `Photo ${i + 1}` });
        if (e.o) {
          const draw = () => { const c = opCanvas(e.o); c.className = e.o.t === 'im' ? 'pixelated' : ''; t.replaceChildren(c); };
          if (e.o.t === 'ph') preloadPhotos([e.o]).then(draw); else draw();
        }
        t.addEventListener('click', () => { sel = i; selectedPhoto.set(mod.id, i); renderRight(mod); });
        return t;
      }));
    };
    drawThumbs();
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    let replacing = false;
    file.addEventListener('change', () => {
      const f = file.files?.[0];
      file.value = '';
      if (!f) return;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        let entry;
        if (replacing && d.items[sel]) entry = d.items[sel];
        else { entry = { o: null }; d.items.push(entry); sel = d.items.length - 1; selectedPhoto.set(mod.id, sel); }
        sources.set(entry, img);
        needsProcess.add(entry);
        renderRight(mod); // shows the look controls, which process the photo
      };
      img.src = url;
    });
    const move = (dir) => {
      const j = sel + dir;
      if (j < 0 || j >= d.items.length) return;
      [d.items[sel], d.items[j]] = [d.items[j], d.items[sel]];
      sel = j; selectedPhoto.set(mod.id, sel); changed(); renderRight(mod);
    };
    out.push(h('div', { class: 'c-label' }, 'Photos · up to 9'), thumbs, h('div', { class: 'row' },
      button({ label: 'Add photo…', size: 'sm', variant: 'blue', disabled: d.items.length >= 9, onClick: () => { replacing = false; file.click(); } }),
      button({ label: 'Replace…', size: 'sm', disabled: !d.items[sel], onClick: () => { replacing = true; file.click(); } }),
      button({ label: '←', size: 'sm', disabled: sel <= 0, onClick: () => move(-1) }),
      button({ label: '→', size: 'sm', disabled: sel < 0 || sel >= d.items.length - 1, onClick: () => move(1) }),
      button({ label: 'Remove', size: 'sm', disabled: !d.items[sel], onClick: () => { d.items.splice(sel, 1); sel = Math.max(0, sel - 1); selectedPhoto.set(mod.id, sel); changed(); renderRight(mod); } }),
    ), file, sizeLcd.el);

    // the selected photo: caption + look
    const entry = d.items[sel];
    if (entry) {
      out.push(textField({ label: `Photo ${sel + 1} caption`, value: entry.c ?? '', placeholder: 'optional', maxLength: 40, onInput: (v) => { if (v) entry.c = v; else delete entry.c; changed(); } }).el);
      const src = sources.get(entry);
      if (src) {
        if (!entryLooks.has(entry)) entryLooks.set(entry, { ...look });
        const pl = entryLooks.get(entry); // this photo's own look
        const preview = h('canvas', { class: 'scan-preview', width: 240, height: 240 });
        const lcdEl = h('div', { class: 'c-lcd', style: { fontSize: '12px' } }, '');
        const reprocess = () => {
          const scan = processLook(src, pl, pl.ink, pl.paper);
          const op = lookOp(scan, { x: 0, y: 0 }, { ...pl, scanSize: 240, scanRotate: 0, color: pl.ink, color2: pl.paper });
          const { bytes, text } = drawPreview(preview, op);
          lcdEl.textContent = text;
          lcdEl.style.color = bytes > 3000 ? '#8a1f1f' : '';
          delete op.x; delete op.y; delete op.w;
          entry.o = op;
          looks.set(mod.id, { ...pl });
          changed();
          drawThumbs();
        };
        const { looks: lookRow, settings } = lookControls(pl, { reprocess, rerender: () => { needsProcess.add(entry); renderRight(mod); } });
        out.push(h('div', { class: 'c-label' }, `Photo ${sel + 1} look`), lookRow, h('div', { class: 'scan-well' }, preview), lcdEl, ...settings,
          swatches({ label: 'Ink', value: pl.ink, onChange: (c) => { pl.ink = c; reprocess(); } }).el,
          swatches({ label: 'Paper', value: pl.paper, onChange: (c) => { pl.paper = c; reprocess(); } }).el,
          h('div', { class: 'c-label', style: { lineHeight: '1.7' } }, LOOK_HINTS[pl.scanLook]));
        // a new photo (or a new look) gets processed; selecting an existing one just shows it
        if (!entry.o || needsProcess.has(entry)) { needsProcess.delete(entry); reprocess(); }
        else { const { text } = drawPreview(preview, entry.o); lcdEl.textContent = text; }
      } else {
        out.push(h('div', { class: 'c-label', style: { lineHeight: '1.7' } }, 'To change this photo’s look, use Replace… and pick the image again.'));
      }
    }
    updateSize();
    return out;
  }

  renderLeft();
  renderRight(null);
  return { left, right, renderLeft, renderRight };
}
