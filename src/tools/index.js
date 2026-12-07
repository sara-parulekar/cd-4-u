// Tool registry + the op dispatcher used when replaying a surface.
// Op type codes are short because they end up in the share URL:
//   sh sharpie · cp chrome pen · gel gel pen · sw swoosh · ab airbrush · px pixel
//   ho holo foil · st sticker · im photocopy/threshold/trace bitmap · ht halftone · as ascii
//   ph clean photo · er eraser · fill · tx text · clear
import * as sharpie from './sharpie.js';
import * as fill from './fill.js';
import * as text from './text.js';
import { chromePen } from './chromePen.js';
import { gel } from './gel.js';
import { swoosh } from './swoosh.js';
import { airbrush } from './airbrush.js';
import { pixel } from './pixel.js';
import { makeEraser } from './eraser.js';
import { holo } from './holo.js';
import { sticker } from './sticker.js';
import { scanTool, replayHalftone, replayAscii, replayPhoto } from './scan.js';
import { paintMaterial, stampMaterial, clearHolo, setHoloAll, PAPER } from '../surfaces/materialMap.js';

const eraser = makeEraser();

export const TOOLS = { sharpie, chrome: chromePen, gel, swoosh, air: airbrush, pixel, holo, eraser, fill, text, stickers: sticker, image: scanTool };

const REPLAY = {
  sh: sharpie.replay,
  cp: chromePen.replay,
  gel: gel.replay,
  sw: swoosh.replay,
  ab: airbrush.replay,
  px: pixel.replay,
  ho: holo.replay,
  st: sticker.replay,
  im: scanTool.replay,
  ht: replayHalftone,
  as: replayAscii,
  ph: replayPhoto,
  er: eraser.replay,
  fill: fill.replay,
  tx: text.replay,
};

/** Draw one saved op onto a surface's colour canvas. index = its position in surface.ops. */
export function drawOp(ctx, op, surface, index) {
  if (op.t === 'clear') {
    if (ctx === surface?.ctx) return surface.paintBase();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, surface.w, surface.h); // as a material mask: covers all
    return;
  }
  const fn = REPLAY[op.t];
  if (fn) fn(ctx, op, surface, index);
  else console.warn('unknown op', op);
}

// Ops that write their own material (return true when handled).
const MATERIAL = {
  cp: () => true, // the liquid chrome pen draws colour + material together
  fill: (layer, op) => fill.material(layer, op),
  sw: (layer, op) => swoosh.material(layer, op),
  gel: (layer, op) => gel.material(layer, op),
  ho: (layer, op) => holo.material(layer, op),
  st: (layer, op) => sticker.material(layer, op),
};

/** Update the surface's material layer for an op (default: it's matte ink on paper). */
export function drawOpMaterial(surface, op, index) {
  const layer = surface.layer;
  if (!layer) return;
  if (op.t === 'clear') { paintMaterial(layer, PAPER); setHoloAll(layer, false); return; }
  if (op.t === 'fill') { fill.material(layer, op); setHoloAll(layer, op.k === 'holo'); return; } // holo fill = real foil
  const draw = (ctx) => drawOp(ctx, op, surface, index);
  // anything drawn over foil wipes the foil under it (the holo pen adds foil instead)
  if (op.t !== 'ho') clearHolo(layer, draw);
  if (MATERIAL[op.t]?.(layer, op, surface)) return;
  stampMaterial(layer, draw, PAPER);
}
