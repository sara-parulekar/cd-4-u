// A Surface = one offscreen colour canvas + a material layer + the list of ops that drew them.
//
// The ops list is the source of truth (it's what gets saved in the URL later); the canvases
// are caches that can be redrawn from that list at any time. Tools draw incrementally while
// you work and commit an op when done. Undo/redo work on a history of actions
// (add / edit / delete), so editing an old text block is undoable too.
import * as THREE from 'three';
import { drawOp, drawOpMaterial } from '../tools/index.js';
import { createMaterialLayer, paintMaterial, rebuildNormals, setHoloAll, PAPER } from './materialMap.js';

export class Surface {
  constructor(def, { anisotropy = 4 } = {}) {
    this.def = def;
    this.id = def.id;
    this.w = def.w;
    this.h = def.h;
    this.canvas = document.createElement('canvas');
    this.canvas.width = def.w;
    this.canvas.height = def.h;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = anisotropy;

    // material layer (height / roughness / metalness) + derived normal map
    this.layer = def.material === false ? null : createMaterialLayer(def.w, def.h);
    if (this.layer) {
      this.matTexture = new THREE.CanvasTexture(this.layer.mat);
      this.matTexture.colorSpace = THREE.NoColorSpace;
      this.normalTexture = new THREE.CanvasTexture(this.layer.normal);
      this.normalTexture.colorSpace = THREE.NoColorSpace;
      this.holoTexture = new THREE.CanvasTexture(this.layer.holo);
      this.holoTexture.colorSpace = THREE.NoColorSpace;
    }

    this.ops = [];
    this.undoStack = [];
    this.redoStack = [];
    this.version = 0; // bumps on every visual change (flat editor watches this)
    this.dirty = true; // colour texture needs re-upload
    this.matDirty = true; // material layer changed → rebuild normals + re-upload
    this.listeners = new Set();
    this.paintBase();
    this.flushMaterial();
  }

  get mctx() { return this.layer?.mctx ?? null; }

  paintBase() {
    const { ctx } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.def.base;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();
    if (this.layer) { paintMaterial(this.layer, PAPER); setHoloAll(this.layer, false); this.matDirty = true; }
  }

  /** Mark the canvas changed: texture re-uploads on the next frame, flat views redraw. */
  touch() {
    this.version++;
    this.dirty = true;
  }

  /** Draw op #index (colour + material). */
  drawAt(op, index) {
    drawOp(this.ctx, op, this, index);
    this.materialFor(op, index);
  }

  /** Material pass for an op whose colour is already drawn. */
  materialFor(op, index = this.ops.length) {
    if (!this.layer) return;
    drawOpMaterial(this, op, index);
    this.matDirty = true;
  }

  /** Redraw everything from the ops list. */
  redraw() {
    this.paintBase();
    this.ops.forEach((op, i) => this.drawAt(op, i));
    this.touch();
  }

  /** Rebuild normals + upload material textures (called once per frame when needed). */
  flushMaterial() {
    if (!this.layer || !this.matDirty) return false;
    rebuildNormals(this.layer);
    this.matTexture.needsUpdate = true;
    this.normalTexture.needsUpdate = true;
    this.holoTexture.needsUpdate = true;
    this.matDirty = false;
    this.version++;
    return true;
  }

  // ---------- history ----------

  /** A tool finished an op that is already drawn on the colour canvas. */
  commit(op) {
    this.materialFor(op, this.ops.length);
    this.ops.push(op);
    this.record({ t: 'add', op });
  }

  /** Draw and commit an op (used by buttons like Clear / Fill surface). */
  apply(op) {
    this.drawAt(op, this.ops.length);
    this.ops.push(op);
    this.record({ t: 'add', op });
  }

  /** Replace op i (e.g. an edited text block). record=false for live dragging. */
  replaceOp(i, next, { record = true, before } = {}) {
    const prev = this.ops[i];
    this.ops[i] = next;
    if (record) this.record({ t: 'edit', i, before: before ?? prev, after: next });
    else { this.touch(); this.emit(); }
  }

  deleteOp(i) {
    const [op] = this.ops.splice(i, 1);
    this.record({ t: 'del', i, op });
    this.redraw();
  }

  record(action) {
    this.undoStack.push(action);
    this.redoStack.length = 0;
    this.touch();
    this.emit();
  }

  undo() {
    const a = this.undoStack.pop();
    if (!a) return;
    if (a.t === 'add') this.ops.splice(this.ops.lastIndexOf(a.op), 1);
    if (a.t === 'edit') this.ops[a.i] = a.before;
    if (a.t === 'del') this.ops.splice(a.i, 0, a.op);
    this.redoStack.push(a);
    this.redraw();
    this.emit();
  }

  redo() {
    const a = this.redoStack.pop();
    if (!a) return;
    if (a.t === 'add') { this.drawAt(a.op, this.ops.length); this.ops.push(a.op); this.touch(); }
    if (a.t === 'edit') { this.ops[a.i] = a.after; this.redraw(); }
    if (a.t === 'del') { this.ops.splice(a.i, 1); this.redraw(); }
    this.undoStack.push(a);
    this.emit();
  }

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }

  // ---------- fast re-render while editing op i (text dragging etc.) ----------

  /** Render ops before i once and keep that as the base for live edits of op i. */
  beginEdit(i) {
    this.paintBase();
    for (let k = 0; k < i; k++) this.drawAt(this.ops[k], k);
    this.editBase = { i, color: copyCanvas(this.canvas), mat: this.layer ? copyCanvas(this.layer.mat) : null, holo: this.layer ? copyCanvas(this.layer.holo) : null };
  }

  /** Restore the base, then draw op i and everything after it. */
  renderEdit() {
    const b = this.editBase;
    if (!b) return this.redraw();
    blit(this.ctx, b.color);
    if (b.mat) { blit(this.layer.mctx, b.mat); blit(this.layer.hctx, b.holo); this.matDirty = true; }
    for (let k = b.i; k < this.ops.length; k++) this.drawAt(this.ops[k], k);
    this.touch();
  }

  endEdit() { this.editBase = null; }

  // ---------- snapshots for whole-stroke brushes (live preview over a frozen copy) ----------
  saveSnapshot() {
    if (!this.snap) this.snap = copyCanvas(this.canvas);
    else blit(this.snap.getContext('2d'), this.canvas);
  }
  restoreSnapshot() { if (this.snap) blit(this.ctx, this.snap); }
  dropSnapshot() {}

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this); }
}

function copyCanvas(src) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  blit(c.getContext('2d'), src);
  return c;
}

/** Copy a canvas onto a context pixel-for-pixel, ignoring the context's transform. */
function blit(ctx, src) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'copy';
  ctx.globalAlpha = 1;
  ctx.drawImage(src, 0, 0);
  ctx.restore();
}
