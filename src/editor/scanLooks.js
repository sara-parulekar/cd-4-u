// The image looks shared by the Photo tool (Case) and the uploaded background (World):
// the list of looks, their settings controls, processing, the preview and the size readout.
import { h, slider, switchControl } from '../ui/components.js';
import { processImage, makeOp, opBytes, thresholdImage, traceImage, halftoneImage, asciiImage, cleanImage, makeLookOp, replayAny } from '../tools/scan.js';

export const LOOKS = [['copy', 'Photocopy'], ['clean', 'Clean photo'], ['threshold', 'Threshold'], ['trace', 'Trace'], ['ascii', 'ASCII'], ['halftone', 'Halftone']];
export const LOOK_HINTS = {
  copy: 'A dithered photocopy in 2–8 colours.',
  clean: 'Real colours, kept small so it fits in the link. Uses the most space of any look.',
  threshold: 'Hard black and white, no dots. Bold and tiny.',
  trace: 'Only the edges, like a quick ink tracing. Pairs well with knocked-out paper.',
  ascii: 'The picture rebuilt from typed characters.',
  halftone: 'A newspaper / riso dot screen. Stays crisp at any size.',
};

/** Default look settings (the Case editor keeps these in state.opts; the World keeps its own copy). */
export const LOOK_DEFAULTS = {
  scanLook: 'copy', scanRes: 64, scanMode: 'duo', scanDither: 'fs', scanContrast: 10, scanBrightness: 0, scanKnockout: true,
  scanLevel: 128, thresholdRes: 96, traceRes: 128, traceDetail: 55, traceBold: false, scanCells: 32, halftoneShape: 'dot',
  asciiInvert: false, cleanRes: 128, cleanQuality: 0.6,
};

/** Turn an uploaded image into the chosen look. ink/paper are the two colours. */
export function processLook(source, O, ink, paper) {
  const o = { res: O.scanRes, mode: O.scanMode, dither: O.scanDither, ink, paper, contrast: O.scanContrast, brightness: O.scanBrightness };
  switch (O.scanLook) {
    case 'clean': return cleanImage(source, { res: O.cleanRes, quality: O.cleanQuality });
    case 'threshold': return thresholdImage(source, { ...o, res: O.thresholdRes, level: O.scanLevel });
    case 'trace': return traceImage(source, { ...o, res: O.traceRes, detail: O.traceDetail, bold: O.traceBold });
    case 'ascii': return asciiImage(source, { ...o, cells: O.scanCells, invert: O.asciiInvert });
    case 'halftone': return halftoneImage(source, { ...o, cells: O.scanCells, invert: false });
    default: return processImage(source, o);
  }
}

/** The op for a processed scan (any look). opts needs scanSize, scanRotate, scanKnockout, color, color2, halftoneShape. */
export const lookOp = (scan, pt, opts) => (scan?.kind ? makeLookOp(scan, pt, opts) : makeOp(scan, pt, opts));

/** Height ÷ width of an op as drawn. */
export const opAspect = (op) => (op.t === 'ht' ? op.gh / op.gw : op.t === 'as' ? op.gh / op.gw / 0.55 : op.bh / op.bw);

/** Draw an op into a preview canvas `width` wide and describe it for the size LCD. */
export function drawPreview(canvas, op, width = 240) {
  canvas.width = width;
  canvas.height = Math.max(20, Math.round(width * opAspect(op)));
  const placed = { ...op, x: width / 2, y: canvas.height / 2, w: width, a: 0 };
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  replayAny(ctx, placed, { redraw: () => drawPreview(canvas, op, width) });
  const bytes = opBytes(op);
  const what = op.t === 'ph' ? `${op.bw}×${op.bh} JPEG` : op.t === 'ht' || op.t === 'as' ? `${op.gw}×${op.gh} GRID` : `${op.bw}×${op.bh} · ${op.p.length} COLOURS`;
  return { bytes, text: `${what} · ≈${(bytes / 1024).toFixed(1)} KB` };
}

/**
 * Look picker + the settings for the current look.
 * reprocess: re-run the image with new settings. rerender: rebuild the controls (look / toner changed).
 */
export function lookControls(O, { reprocess, rerender }) {
  const choice = (key, items, after = reprocess) => h('div', { class: 'row' }, ...items.map(([id, label]) => {
    const b = h('button', { class: 'c-btn c-btn--sm', type: 'button', 'aria-pressed': String(O[key] === id) }, label);
    b.addEventListener('click', () => { O[key] = id; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); after(); });
    return b;
  }));
  const sl = (label, key, min, max, step = 1, fmt) => slider({ label, min, max, step, value: O[key], format: fmt, onInput: (v) => { O[key] = v; reprocess(); } }).el;
  const sw = (label, key) => switchControl({ label, value: O[key], onChange: (v) => { O[key] = v; reprocess(); } }).el;
  const knock = () => sw('Knock out paper', 'scanKnockout');

  const L = O.scanLook;
  const settings = [];
  if (L === 'copy') settings.push(
    h('div', { class: 'c-label' }, 'Toner'), choice('scanMode', [['duo', '2-tone'], ['quad', '4-tone'], ['auto', '8 colour']], rerender),
    h('div', { class: 'c-label' }, 'Dither'), choice('scanDither', [['fs', 'Diffuse'], ['bayer', 'Ordered']]),
    h('div', { class: 'c-label' }, 'Resolution'), choice('scanRes', [[32, '32'], [48, '48'], [64, '64'], [96, '96']]),
    sl('Contrast', 'scanContrast', -50, 60), sl('Brightness', 'scanBrightness', -50, 50), knock());
  if (L === 'clean') settings.push(
    h('div', { class: 'c-label' }, 'Size'), choice('cleanRes', [[96, '96'], [128, '128'], [160, '160'], [200, '200']]),
    sl('Quality', 'cleanQuality', 0.3, 0.9, 0.05, (v) => `${Math.round(v * 100)}%`));
  if (L === 'threshold') settings.push(
    h('div', { class: 'c-label' }, 'Resolution'), choice('thresholdRes', [[48, '48'], [64, '64'], [96, '96'], [128, '128']]),
    sl('Cut-off', 'scanLevel', 20, 235), sl('Contrast', 'scanContrast', -50, 60), knock());
  if (L === 'trace') settings.push(
    h('div', { class: 'c-label' }, 'Resolution'), choice('traceRes', [[64, '64'], [96, '96'], [128, '128'], [160, '160']]),
    sl('Detail', 'traceDetail', 0, 100), sl('Contrast', 'scanContrast', -50, 60), sw('Bold lines', 'traceBold'), knock());
  if (L === 'ascii' || L === 'halftone') settings.push(
    h('div', { class: 'c-label' }, L === 'ascii' ? 'Columns' : 'Dots across'), choice('scanCells', [[24, '24'], [32, '32'], [48, '48'], [64, '64']]),
    L === 'halftone' ? h('div', { class: 'c-label' }, 'Screen') : '',
    L === 'halftone' ? choice('halftoneShape', [['dot', 'Dots'], ['line', 'Lines']]) : '',
    sl('Contrast', 'scanContrast', -50, 60), sl('Brightness', 'scanBrightness', -50, 50),
    L === 'ascii' ? sw('Invert', 'asciiInvert') : '',
    knock());
  return { looks: choice('scanLook', LOOKS, rerender), settings };
}

/** Draw an image op (any look) on its own canvas at a size that keeps it crisp. Clean photos must be decoded first (preloadPhotos). */
export function opCanvas(op) {
  const W = op.t === 'ht' || op.t === 'as' ? op.gw * 12 : op.bw;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(W));
  c.height = Math.max(1, Math.round(W * opAspect(op)));
  replayAny(c.getContext('2d'), { ...op, x: c.width / 2, y: c.height / 2, w: c.width, a: 0 }, null);
  return c;
}
