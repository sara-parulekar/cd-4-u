// CASE mode editor (Phase 3): pick a surface, decorate it in the flat editor or right on
// the model with Sharpie / Fill / Text. Tray gets a material picker instead of a canvas.
import { h, button, switchControl, tabs, lcd, panel } from '../ui/components.js';
import { createLayout } from '../editor/layout.js';
import { createCaseRig } from '../three/caseRig.js';
import { buildSurfaces, TRAY_PRESETS, setTray } from '../surfaces/build.js';
import { SURFACE_DEFS, surfaceDef } from '../surfaces/defs.js';
import { loadFonts } from '../tools/fonts.js';
import { createToolPanel } from '../editor/toolPanel.js';
import { createPainter } from '../editor/painter.js';
import { createFlatEditor } from '../editor/flatEditor.js';
import { attachModelPainter } from '../editor/modelPainter.js';
import { createFocus } from '../editor/focus.js';
import { createObjectController } from '../editor/textController.js';
import '../styles/world.css';
import { defaultWorld } from '../world/state.js';
import { createWorldView, separate3D } from '../world/view.js';
import { createWorldStage3D } from '../world/stage3d.js';
import { createWorldPanels } from '../world/panels.js';
import { applyCursor, sparkleTrail } from '../world/extras.js';
import { serialize, deserialize, compress, sizeReport, packedSize } from '../tape/tape.js';
import { writeDraft, clearDraft } from '../tape/draft.js';
import { preloadPhotos } from '../tools/scan.js';
import { createPlayback } from '../world/playback.js';
import { createCaseUI, caseAsset } from './caseUI.js';
import { siteCursor } from '../ui/cursor.js';
import { createBuildUI } from './buildUI.js';
import { STAGE_CIRCLE as BUILD_CIRCLE } from './buildArt.js';
import { createPreviewUI } from './previewUI.js';
import { createSendUI } from './sendUI.js';
import { addHomeButton } from './artKit.js';
import { downloadArt } from '../tape/artExport.js';
import { cdFileName, cdFileText } from '../tape/cdFile.js';
import { MAX_BYTES } from '../tape/limits.js';
import { lookOp } from '../editor/scanLooks.js';
import { createDiscModel } from '../three/discModel.js';
import { DISC } from '../three/caseRig.js';
import { STAGE_CIRCLE } from './caseArt.js';
import { STICKERS } from '../stickers/library.js';
import { newSeed } from '../tools/util.js';
import '../styles/case-player.css';

export async function mountEditor({ app, stage, status, params, stepper, meter, friend = false, onNew }) {
  stage.camera.position.set(0, 0.35, 6.4);
  stage.controls.target.set(0, 0, 0);
  stage.controls.enablePan = false;
  stage.controls.minDistance = 2.2;
  stage.controls.maxDistance = 12;
  stage.controls.update();

  const glass = params.get('glass') === 'lite' ? 'lite' : 'physical';
  const [rig] = await Promise.all([createCaseRig(stage, { glass }), loadFonts()]);
  rig.setIdle(false); // a still case is easier to paint; the switch turns floating back on
  let painterRef = null;
  const built = buildSurfaces(stage, rig, { painting: () => !!painterRef?.active });
  const { surfaces } = built;
  const focus = createFocus({ stage, rig });

  // ---------- editor state ----------
  const state = {
    surface: 'front',
    surfaceShape: 'rect',
    tool: 'sharpie',
    tray: 'black',
    palette: 'basic',
    opts: {
      color: '#111214', color2: '#f5ec9a', color3: '#111214',
      // one remembered size per brush
      sizes: { sharpie: 10, chrome: 24, gel: 8, swoosh: 28, air: 24, pixel: 6, holo: 14, eraser: 24, stickers: 110 },
      gelMode: 'milky',
      chromeDrip: false, chromeSpikes: false,
      holoMode: 'line',
      sticker: 'star', stickerStyle: 'vinyl',
      // (image looks at higher resolution now that a mix travels as a file up to 2 MB, not a link)
      scan: null, scanRes: 240, scanMode: 'duo', scanDither: 'fs', scanContrast: 10, scanBrightness: 0, scanKnockout: true, scanSize: 360, scanRotate: 0,
      scanLook: 'copy', scanLevel: 128, thresholdRes: 512, traceRes: 512, traceDetail: 55, traceBold: false, scanCells: 64, halftoneShape: 'dot', asciiInvert: false, cleanRes: 1280, cleanQuality: 0.9, // photos keep 1280 px on their long side
      swooshFill: 'solid', swooshOutline: false, swooshDouble: false,
      airMode: 'spray', neonInline: true,
      pixelThick: false, pixelDither: false,
      eraserMode: 'rub',
      fillKind: 'color', pattern: 'stripes', patternScale: 48, grainAmount: 40,
      text: 'for you', font: 0, textSize: 72, curve: 0, rotation: 0, wrapAround: false,
      align: 'c', lineHeight: 1.2, letterSpacing: 0,
    },
  };
  const getOptions = () => ({ ...state.opts, size: state.opts.sizes[state.tool] ?? 10 });
  // the Text tool is an interactive controller: place, select, move, re-wrap, edit
  let tools = null;
  const text = createObjectController({ // text blocks + stickers: select, move, rotate, resize
    getOptions,
    // the 2 MB hard limit: an image goes down only if the tape has room for it
    fits: (opts) => !opts.scan || (lastReport?.total ?? 0) + packedSize(lookOp(opts.scan, { x: 0, y: 0 }, opts)) <= MAX_BYTES,
    onFull: () => caseUI?.tapeFull(),
    onSelect: (op) => {
      if (op?.t === 'tx') loadTextOptions(op);
      if (op?.t === 'st') loadStickerOptions(op);
      if (['im', 'ht', 'as', 'ph'].includes(op?.t)) {
        // load the image's own settings so selecting it never changes it
        Object.assign(state.opts, { scanSize: op.w, scanRotate: op.a ?? 0 });
        if (op.t === 'ht' || op.t === 'as') Object.assign(state.opts, { color: op.c, scanKnockout: !!op.ko, ...(op.c2 ? { color2: op.c2 } : {}) });
        if (op.t === 'im' && op.p.length === 2) Object.assign(state.opts, { color: op.p[0], color2: op.p[1], scanKnockout: op.ko >= 0 });
      }
      tools?.render();
      flat.refreshOverlay();
      caseUI?.flat.refreshOverlay();
      caseUI?.refresh();
      refreshInfo();
    },
  });
  const loadTextOptions = (op) => Object.assign(state.opts, {
    text: op.s, font: op.f, textSize: op.z, color: op.c, curve: op.k ?? 0, rotation: op.r ?? 0,
    wrapAround: !!op.a, align: op.al ?? 'c', lineHeight: op.lh ?? 1.2, letterSpacing: op.ls ?? 0,
  });
  const loadStickerOptions = (op) => {
    Object.assign(state.opts, { sticker: op.k, stickerStyle: op.v, color: op.c });
    state.opts.sizes.stickers = op.z;
  };
  // Stickers work as a brush: click drops a random sticker, dragging scatters more along the way.
  // Touching a placed sticker still moves / rotates / resizes it.
  function stickerBrush(objTool) {
    const drop = (surface, pt) => {
      const o = getOptions();
      const def = STICKERS[Math.floor(Math.random() * STICKERS.length)];
      surface.apply({ t: 'st', k: def.id, v: o.stickerStyle, x: Math.round(pt.x), y: Math.round(pt.y),
        a: Math.round((Math.random() * 70 - 35) * 10), z: Math.round(o.size * (0.8 + Math.random() * 0.45)), c: o.color, s: newSeed() });
    };
    return {
      begin(surface, pt) {
        const inner = objTool.begin(surface, pt);
        if (!inner) return null;
        if (inner.mode !== 'drop') return { mode: 'edit', inner };
        drop(surface, pt);
        return { mode: 'brush', last: pt };
      },
      move(session, pt, surface) {
        if (session.mode === 'edit') return objTool.move(session.inner, pt);
        if (Math.hypot(pt.x - session.last.x, pt.y - session.last.y) < getOptions().size * 0.8) return;
        session.last = pt;
        drop(surface, pt);
      },
      end(session) { return session.mode === 'edit' ? objTool.end(session.inner) : null; },
    };
  }
  const painter = createPainter({ getTool: () => state.tool, getOptions, overrides: { text: text.toolFor('text'), stickers: stickerBrush(text.toolFor('stickers')), image: text.toolFor('image') } });
  painterRef = painter;

  // ---------- left dock: surface picker + flat editor ----------
  const flat = createFlatEditor({ painter, getTool: () => state.tool, getOptions, text });
  const surfaceTabs = tabs({ items: SURFACE_DEFS.map((d) => ({ id: d.id, label: d.label })), value: state.surface, onChange: (id) => selectSurface(id) });
  const info = lcd({ label: 'Surface', text: '' });
  const undoBtn = button({ label: 'Undo', size: 'sm', onClick: () => { text.deselect(); current()?.undo(); } });
  const redoBtn = button({ label: 'Redo', size: 'sm', onClick: () => { text.deselect(); current()?.redo(); } });
  const clearBtn = button({ label: 'Clear', size: 'sm', onClick: () => { text.deselect(); current()?.apply({ t: 'clear' }); } });
  const surfaceActions = h('div', { class: 'row' }, undoBtn, redoBtn, clearBtn);
  const trayPicker = h('div', { class: 'c-swatches' });
  const trayBox = h('div', { class: 'stack' }, h('div', { class: 'c-label' }, 'Tray material'), trayPicker);
  for (const p of TRAY_PRESETS) {
    const b = h('button', { class: 'c-swatch', type: 'button', title: p.label, 'aria-label': `${p.label} tray`, style: { '--sw': p.swatch, width: '32px', height: '32px' } });
    b.addEventListener('click', () => { state.tray = p.id; setTray(rig, p.id, glass); refreshTray(); });
    b.dataset.id = p.id;
    trayPicker.append(b);
  }
  const refreshTray = () => trayPicker.querySelectorAll('.c-swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === state.tray)));
  refreshTray();

  const caseRow = h('div', { class: 'row' },
    button({ label: 'Open', size: 'sm', onClick: () => rig.ensure('open') }),
    button({ label: 'Eject', size: 'sm', onClick: () => rig.ensure('ejected') }),
    button({ label: 'Close', size: 'sm', onClick: () => rig.ensure('closed') }),
  );
  const left = panel({ title: 'Case · surfaces', children: [h('div', { class: 'stack' },
    surfaceTabs.el, info.el, flat.el, surfaceActions, trayBox,
    h('div', { class: 'c-label' }, 'Case'), caseRow,
    switchControl({ label: 'Idle float', value: false, onChange: (v) => rig.setIdle(v) }).el,
  )] });
  app.append(h('aside', { class: 'dock dock--left dock--case' }, left.el));

  // ---------- right dock: tools ----------
  tools = createToolPanel({
    state,
    text,
    onToolChange: () => { text.deselect(); flat.refreshOverlay(); },
    onOptionChange: () => { if (['text', 'stickers', 'image'].includes(state.tool)) text.updateFromOptions(); flat.refreshOverlay(); },
    fillNow: () => fillCurrent(),
  });
  const right = tools.panel;
  app.append(h('aside', { class: 'dock dock--right dock--case' }, tools.el));

  function fillCurrent() {
    const s = current();
    if (!s) return;
    const prev = state.tool;
    state.tool = 'fill';
    if (painter.begin(s, { x: s.w / 2, y: s.h / 2 })) painter.end();
    state.tool = prev;
  }

  // ---------- selection ----------
  const current = () => surfaces.get(state.surface) ?? null;
  let unwatch = null;

  function refreshInfo() {
    const d = surfaceDef(state.surface);
    const s = current();
    info.set(s ? `${d.name.toUpperCase()}\n${s.w}×${s.h}  ·  ${s.ops.length} mark${s.ops.length === 1 ? '' : 's'}` : `${d.name.toUpperCase()}\nmaterial`);
    caseUI?.refreshActions();
    undoBtn.disabled = !s?.canUndo;
    redoBtn.disabled = !s?.canRedo;
    clearBtn.disabled = !s?.ops.length;
  }

  function selectSurface(id) {
    text.deselect();
    state.surface = id;
    surfaceTabs.select(id);
    const s = current();
    unwatch?.();
    unwatch = s ? s.onChange(refreshInfo) : null;
    flat.setSurface(s);
    const isMaterial = !s;
    surfaceActions.hidden = isMaterial;
    trayBox.hidden = !isMaterial;
    right.el.hidden = isMaterial;
    refreshInfo();
    state.surfaceShape = surfaceDef(id)?.shape ?? 'rect';
    if (state.tool === 'text') tools.render(); // wrap-around only shows on the disc
    if (caseUI && state.view !== 'all') state.view = id;
    caseUI?.surfaceChanged();
    focus(caseUI && state.view === 'all' ? 'all' : id);
  }

  /** The whole-case view paints whichever surface you touch: make it the active one, quietly. */
  function setActive(id) {
    if (id === state.surface || !surfaces.get(id)) return;
    state.surface = id;
    state.surfaceShape = surfaceDef(id)?.shape ?? 'rect';
    const s = current();
    unwatch?.();
    unwatch = s ? s.onChange(refreshInfo) : null;
    flat.setSurface(s);
    refreshInfo();
  }

  // ---------- the Case page interface (case interface.svg) ----------
  let caseUI = null;
  let caseCursor = null;
  if (!friend) {
    caseUI = createCaseUI({
      state, surfaces, rig, text, painter, getOptions, current, focus,
      selectSurface, setStep: (id) => setStep(id),
      fillNow: () => fillCurrent(),
      setTray: (id) => { state.tray = id; setTray(rig, id, glass); refreshTray(); },
      toolChanged: () => { text.deselect(); flat.refreshOverlay(); caseUI?.flat.refreshOverlay(); tools.render(); caseCursor?.refresh(); },
      optionsChanged: () => {
        if (['text', 'stickers', 'image'].includes(state.tool)) text.updateFromOptions();
        flat.refreshOverlay();
        caseUI?.flat.refreshOverlay();
      },
    });
    caseCursor = siteCursor();
    caseCursor?.setSource({ tool: () => (document.body.dataset.step === 'case' ? caseUI.cursorTool() : ''), painting: () => painter.active });
  }

  attachModelPainter({
    stage, container: document.getElementById('viewport'),
    meshes: built.meshes, occluders: built.occluders, surfaces, painter,
    getSelected: () => state.surface,
    onSelect: (id) => {
      if (document.body.dataset.step === 'preview') { // click the case: open / close it (the disc may be off in the player)
        if (playback.playing || rig.busy) return;
        const away = rig.discAway, open = rig.lidDeg > 1;
        rig.hold(false);
        rig.ensure(open ? (away ? 'lid-closed' : 'closed') : (away ? 'lid-open' : 'open'));
        return;
      }
      if (document.body.dataset.step === 'world') { rig.ensure(rig.state === 'closed' ? 'open' : 'closed'); return; } if (caseUI) { if (id !== state.view) caseUI.selectView(id); } else if (id !== state.surface) selectSurface(id); },
    canPaint: () => !rig.busy && !!current() && document.body.dataset.step === 'case',
    paintAny: () => state.view === 'all',
    onActivate: (id) => setActive(id),
  });

  stage.onFrame(() => { flat.render(); caseUI?.render(); });

  // keyboard: Delete removes the selected text block, Escape lets go of it
  window.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (typing || !text.selected) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); text.remove(); }
    if (e.key === 'Escape') text.deselect();
  });

  selectSurface(state.surface);

  // ================= WORLD mode =================
  const world = defaultWorld();
  let panels = null;
  let layout = null;
  const view = createWorldView({
    world, editing: true, getInsets: () => layout?.worldInsets() ?? { left: 0, right: 0, top: 92 },
    onSelect: (mod) => { panels?.renderRight(mod); if (mod) layout?.showPane('right'); },
    onChange: (kind) => worldChanged(kind),
  });
  view.render();
  const stage3d = createWorldStage3D({ stage, rig, view, world });
  const setSparkle = sparkleTrail(window);
  panels = createWorldPanels({ world, view, onChange: (kind, mod) => worldChanged(kind, mod) });

  // ---------- the Build page (build interface.svg): playlist, liner notes, radio ----------
  const buildUI = friend ? null : createBuildUI({ world, rig, setStep: (id) => setStep(id), onChange: () => {} });
  if (friend && !document.querySelector('.cp-bg')) { // the friend has no Case page: the same background, here
    document.body.append(h('div', { class: 'cp-bg', 'aria-hidden': 'true' }, h('div', { class: 'cp-bgart' }, h('img', { src: caseAsset('screen-bg.jpg'), alt: '', draggable: 'false' }))));
    document.body.classList.add('cp-on');
  }
  // ---------- the Preview page (preview.svg): the case, the player, the playlist. Also the friend's view ----------
  const previewUI = createPreviewUI({
    world, friend, setStep: (id) => setStep(id), newMix: () => newMix(), goHome: () => goHome(),
    playback: { play: () => playback.play(), eject: () => playback.eject() },
    viewPart: (id) => viewPart(id),
    surfaceCanvas: (id) => surfaces.get(id)?.canvas ?? null,
    discInPlayer: () => rig.discAway,
    downloadArt: () => saveArt(),
  });
  // ---------- the Send page (send.svg): burn → download → email ----------
  const sendUI = friend ? null : createSendUI({
    world, setStep: (id) => setStep(id),
    getPacked: () => { const data = getData(); return { packed: compress(data), report: sizeReport(data) }; },
    onSent: () => markSent(),
    burnSpin: (v) => { sendSpin = v; },
    downloadArt: () => saveArt(),
  });
  const worldLeft = h('aside', { class: 'dock dock--left dock--world' }, panels.left.el);
  const worldRight = h('aside', { class: 'dock dock--right dock--world' }, panels.right.el);
  app.append(worldLeft, worldRight);
  layout = createLayout({ app, stage, view, isWorld: () => document.body.classList.contains('mode-world'), fitOverride: () => fitCaseCircle() });

  /** Case page: centre the case in the big circle and size it to the circle. */
  function fitCaseCircle() {
    const step = document.body.dataset.step;
    if (step === 'preview' || step === 'send') { // a fixed camera: the 3D goes into the page's frames (stage3d)
      stage.camera.clearViewOffset();
      stage.camera.zoom = 1;
      stage.camera.updateProjectionMatrix();
      return true;
    }
    const ui = step === 'case' ? caseUI : step === 'world' ? buildUI : null;
    if (!ui) return false;
    const c = ui.stageCircle(step === 'case' ? STAGE_CIRCLE : BUILD_CIRCLE);
    if (!c) return false;
    const cam = stage.camera;
    const el = document.getElementById('viewport');
    const W = el.clientWidth, H = el.clientHeight;
    cam.setViewOffset(W, H, W / 2 - c.x, H / 2 - c.y, W, H);
    cam.zoom = ((step === 'case' ? 0.72 : 0.5) * 2 * c.r * 4.03) / (2.3 * H); // the closed case ≈ 72 % of the circle (50 % on Build, so it can open)
    cam.updateProjectionMatrix();
    return true;
  }

  function applyExtras() {
    applyCursor(view.root, world.cursor);
    applyCursor(view.bg, world.cursor);
    const inWorld = document.body.classList.contains('mode-world');
    setSparkle(world.sparkle && inWorld);
    if (inWorld) document.title = world.title || 'cd-r 4 u';
  }
  function worldChanged(kind, mod) {
    if (kind === 'content' || kind === 'style') {
      if (separate3D(world)) view.render(); // e.g. a taller player now overlaps the disc display: move it clear
      else if (mod) view.renderModule(mod); // (re-rendering the panel would steal typing focus)
    }
    else if (kind === 'bg' || kind === 'theme') view.render();
    else if (kind === 'modules' || kind === 'playlist') { view.render(); panels.renderLeft(); }
    if (kind === 'playlist') {
      // headers show the mix title
      for (const m of world.modules) view.renderModule(m);
    }
    if (kind === 'extras') applyExtras();
    view.layout();
  }

  function setMode(isWorld) {
    if (document.body.classList.contains('mode-world') === isWorld && isWorld) { layout.update(); return; }
    document.body.classList.toggle('mode-world', isWorld);
    if (isWorld) {
      text.deselect();
      rig.hold(false);
      rig.ensure('closed', { flipped: false });
      stage3d.enter();
      view.render();
      document.title = world.title || 'cd-r 4 u';
    } else {
      stage3d.exit();
      view.select(null);
      document.title = 'cd-r 4 u';
      selectSurface(state.surface);
    }
    layout.update();
    applyExtras();
  }
  // ================= steps: Case → World → Preview → Send =================
  const getData = () => serialize({ surfaces, tray: state.tray, world });
  const playback = createPlayback({ stage, rig, view, world, stage3d });
  // ---------- Preview / Send: the case and the player go into the page's frames ----------
  const defaultSpin = () => Object.assign(stage3d.spin.display, { yaw: 0.35, pitch: 0.08, v: 0 });
  function enter3d(kind) {
    text.deselect();
    rig.hold(false);
    rig.setIdle(false);
    stage3d.setRects((type) => {
      if (kind !== 'preview') return null;
      if (type === 'display') {
        const c = previewUI.stageCircle();
        return c && { rect: { left: c.x - c.r, top: c.y - c.r, width: 2 * c.r, height: 2 * c.r }, fill: 0.6 };
      }
      const r = previewUI.radioRect();
      return r && { rect: r, fill: 0.86 };
    });
    if (!stage3d.active) { rig.ensure('closed'); stage3d.enter(); }
    defaultSpin();
    Object.assign(stage3d.spin.boombox, { yaw: -0.3, pitch: 0.06, v: 0 });
    partTarget = null;
  }
  function leave3d() {
    if (!stage3d.active) return;
    playback.reset({ closeCase: false });
    stage3d.setRects(null);
    stage3d.exit();
  }

  // the numbers on the Preview page: turn the case (or open it) to show one part
  const PART_VIEWS = {
    all: { yaw: 0.35, pitch: 0.08, lid: 'closed' },
    front: { yaw: 0, pitch: 0.02, lid: 'closed' },
    inside: { yaw: -0.2, pitch: 0.05, lid: 'open' },
    spineL: { yaw: Math.PI / 2, pitch: 0.05, lid: 'closed' },
    spineR: { yaw: -Math.PI / 2, pitch: 0.05, lid: 'closed' },
    back: { yaw: Math.PI, pitch: 0.05, lid: 'closed' },
    tray: { yaw: 0.8, pitch: 0.12, lid: 'open' },
    disc: { yaw: 0, pitch: 0, lid: 'ejected' },
    under: { yaw: 0, pitch: 0, lid: 'ejected', flipped: true },
  };
  let partTarget = null;
  function viewPart(id) {
    const v = PART_VIEWS[id];
    if (!v) return '3d';
    const away = rig.discAway;
    if (v.lid === 'ejected' && away) { partTarget = { yaw: 0.35, pitch: 0.08 }; return 'flat'; } // the disc is in the player
    rig.hold(v.lid === 'ejected');
    if (v.lid === 'ejected') rig.ensure('ejected', { flipped: !!v.flipped });
    else if (away) rig.ensure(v.lid === 'open' ? 'lid-open' : 'lid-closed');
    else rig.ensure(v.lid);
    partTarget = { yaw: v.yaw, pitch: v.pitch };
    return '3d';
  }
  stage.onFrame((dt) => {
    if (!partTarget || !stage3d.active) return;
    const sp = stage3d.spin.display;
    sp.v = 0;
    const turn = Math.PI * 2;
    const goal = partTarget.yaw + Math.round((sp.yaw - partTarget.yaw) / turn) * turn; // the nearest way round
    const k = 1 - Math.pow(0.02, dt);
    sp.yaw += (goal - sp.yaw) * k;
    sp.pitch += (partTarget.pitch - sp.pitch) * k;
    if (Math.abs(goal - sp.yaw) < 0.002 && Math.abs(partTarget.pitch - sp.pitch) < 0.002) partTarget = null;
  });
  // drag the case (or the player) to turn it
  document.getElementById('viewport').addEventListener('pointerdown', (e) => {
    if (document.body.dataset.step !== 'preview' || !stage3d.active || e.button !== 0) return;
    const c = previewUI.stageCircle(), r = previewUI.radioRect();
    let type = null;
    if (c && Math.hypot(e.clientX - c.x, e.clientY - c.y) < c.r) type = 'display';
    else if (r && e.clientX > r.left && e.clientX < r.left + r.width && e.clientY > r.top && e.clientY < r.top + r.height) type = 'boombox';
    if (!type) return;
    const sp = stage3d.spin[type];
    let lx = e.clientX, ly = e.clientY, lt = performance.now(), moved = 0;
    const move = (ev) => {
      const dx = ev.clientX - lx, dy = ev.clientY - ly;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 4) return;
      if (type === 'display') partTarget = null;
      const dtm = Math.max(1, performance.now() - lt);
      sp.yaw += dx * 0.012;
      sp.pitch = Math.max(-0.6, Math.min(0.6, sp.pitch + dy * 0.006));
      sp.v = (dx * 0.012) / (dtm / 1000);
      lx = ev.clientX; ly = ev.clientY; lt = performance.now();
    };
    const up = () => { window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
  });

  // the Send page's disc: the mixtape's own disc, spinning in the big circle while it burns
  let sendDisc = null;
  let sendSpin = 0;
  stage.onFrame((dt) => {
    const on = document.body.dataset.step === 'send' && stage3d.active && sendUI;
    if (!on) { if (sendDisc) sendDisc.group.visible = false; return; }
    if (!sendDisc) {
      sendDisc = createDiscModel({ glass, labelMap: surfaces.get('disc')?.texture ?? null });
      stage.scene.add(sendDisc.group);
    }
    const c = sendUI.stageCircle();
    if (!c) return;
    const { x, y, k } = stage3d.toWorld(c.x, c.y);
    sendDisc.group.visible = true;
    sendDisc.group.position.set(x, y, 0);
    sendDisc.group.scale.setScalar((c.r * 0.8 * k) / DISC.outer);
    sendDisc.group.rotation.set(-0.12, 0.1, 0);
    sendDisc.platter.rotation.z -= sendSpin * dt;
  });

  function setStep(id) {
    const prev = document.body.dataset.step;
    if (prev === 'world' && id !== 'world' && buildUI) { buildUI.leave(); rig.setIdle(caseUI?.idle ?? false); }
    if (prev === 'preview' && id !== 'preview') previewUI.leave();
    if (prev === 'send' && id !== 'send') sendUI?.leave();
    if (id === 'case' || id === 'world') leave3d();
    if (id === 'case') setMode(false);
    if (id === 'world') {
      if (buildUI) { setMode(false); text.deselect(); focus('all'); rig.setIdle(true); buildUI.enter(); } // the new Build page shows the case itself
      else setMode(true);
    }
    if (id === 'preview' || id === 'send') {
      if (document.body.classList.contains('mode-world')) setMode(false);
      if (prev !== 'preview' || id !== 'preview') playback.reset({ closeCase: false });
      enter3d(id);
    }
    document.body.dataset.step = id;
    if (id === 'preview') {
      previewUI.enter();
      document.title = world.title || 'cd-r 4 u';
      requestAnimationFrame(() => playback.play()); // after the page has laid out: the disc flies into the player
    }
    if (id === 'send') sendUI?.enter();
    caseUI?.setStep(id);
    caseCursor?.update();
    stepper?.set(id);
    status.set(id.toUpperCase());
    layout.update();
    applyExtras();
  }
  // the CD4U ball on every page: back to the home screen (the intro). The mix stays saved as the
  // draft, so the intro offers to continue it
  // "download ur mix" (Preview and Send): a folder (a .zip): the burned cd (CD4name.txt) + the cd's art as big PNGs
  function saveArt() {
    const to = (world.modules.find((m) => m.type === 'about')?.data?.to ?? '').trim();
    const from = (world.modules.find((m) => m.type === 'about')?.data?.from ?? '').trim();
    const name = cdFileName(to); // CD4maya.txt: the burned cd goes in the folder too
    const txt = cdFileText({ packed: compress(getData()), to, from });
    return downloadArt(surfaces, name.replace(/\.txt$/, ''), [{ name, blob: new Blob([txt], { type: 'text/plain' }) }]);
  }
  function goHome() {
    if (!friend) tick(true);
    saving = false;
    location.href = `${location.origin}${location.pathname}`;
  }
  if (caseUI) addHomeButton({ art: caseUI.art, W: 1397, H: 880, circle: [283.75, 71, 60], onClick: goHome });
  if (buildUI) addHomeButton({ art: buildUI.art, W: 1419, H: 881, circle: [300, 67.5, 56], onClick: goHome });
  if (sendUI) addHomeButton({ art: sendUI.art, W: 1423, H: 880, circle: [300, 67.5, 56], onClick: goHome });

  function newMix() {
    saving = false;
    if (!friend) clearDraft();
    location.href = `${location.origin}${location.pathname}`;
  }
  stepper?.onStep(setStep);

  /** Replace everything with a loaded mixtape (from a link or the saved draft). */
  async function loadTape(data) {
    const { surfaces: ops, tray, world: w } = deserialize(data);
    text.deselect();
    const all = Object.values(ops).flat();
    await preloadPhotos([...all, ...(w?.bg?.img ? [w.bg.img] : []), ...(w?.modules ?? []).flatMap((m) => (m.data?.items ?? []).map((e) => e.o).filter(Boolean))]);
    for (const [id, s] of surfaces) {
      s.ops = ops[id] ?? [];
      s.undoStack = []; s.redoStack = [];
      s.redraw();
    }
    state.tray = tray;
    setTray(rig, tray, glass);
    refreshTray();
    if (w) {
      for (const k of Object.keys(world)) delete world[k];
      Object.assign(world, defaultWorld(), structuredClone(w));
      view.render();
      panels.renderLeft();
      panels.renderRight(null);
    }
    selectSurface(state.surface);
    buildUI?.sync();
    previewUI.sync();
    applyExtras();
  }

  // ---------- autosave (the unsent mixtape) + tape meter ----------
  let lastJson = '';
  let sentJson = null;
  const blankJson = JSON.stringify(getData()); // an untouched editor is not worth saving
  let saving = false;
  let lastReport = null;
  function tick(force = false) {
    const data = getData();
    const json = JSON.stringify(data);
    if (json === lastJson && !force) return;
    lastJson = json;
    if (saving && json !== sentJson) {
      if (json === blankJson) clearDraft();
      else writeDraft(json, world.playlist?.title || world.title || ''); // (plain JSON: no slow compressing here)
    }
    lastReport = sizeReport(data);
    meter?.set(lastReport);
    caseUI?.setMeter(lastReport);
    buildUI?.setMeter(lastReport);
    sendUI?.setMeter(lastReport);
  }
  function markSent() {
    sentJson = lastJson || JSON.stringify(getData());
    clearDraft();
  }
  if (!friend) setInterval(() => tick(), 1500);

  if (friend) {
    document.body.classList.add('friend'); // main.js loads the link, then goes to 'preview'
  } else {
    setStep(params.has('world') ? 'world' : 'case');
    tick(true);
  }

  window.editor = { previewUI, sendUI, rig, surfaces, stage, state, focus, selectSurface, painter, text, world, view, stage3d, setMode, setStep, getData, loadTape, tick, playback };
  window.stage = stage;
  window.rig = rig;

  return {
    setStep, loadTape, getData,
    resume() { setStep(document.body.dataset.step || 'case'); focus(caseUI && state.view === 'all' ? 'all' : state.surface); },
    replay: () => playback.play(),
    /** Start autosaving (after the intro choice, so "new" never overwrites the old draft first). */
    startAutosave() { saving = true; tick(true); },
  };
}
