// Movable objects (text blocks, stickers and pasted images) as an interactive controller, used by the
// painter in place of a brush for the Text and Stickers tools.
//
//  Text:      click empty space → place a block · drag on empty space → place with a wrap width
//  Stickers:  click empty space → drop a sticker (it tumbles and lands a little off, as before)
//  Images:    a stamp: every click pastes the current image on top of everything (even on itself),
//             and the new one is selected. Drag the selected one to move it (a click on it stamps
//             again); Shift-click an older image to pick it back up. (No image chosen yet: clicks select.)
//  All:       click an existing one → select it; the panel loads its settings for editing
//             drag inside → move · ↔ handle → wrap width (text) / size (sticker, image)
//             ↻ handle → rotate · × handle or Delete key → delete
//
// While you drag or edit in the panel, the op is updated live (fast re-render from a cached
// base); each finished interaction is recorded once in the surface's history, so undo steps
// back through edits.
import { makeOp, bounds as textBounds, hit as textHit, layout } from '../tools/text.js';
import { sticker } from '../tools/sticker.js';
import { scanTool } from '../tools/scan.js';

// Shift held: the Photo tool picks up an image instead of stamping a new one
let shiftDown = false;
if (typeof window !== 'undefined') {
  const track = (e) => { shiftDown = e.shiftKey; };
  window.addEventListener('keydown', track, true);
  window.addEventListener('keyup', track, true);
  window.addEventListener('pointerdown', track, true);
  window.addEventListener('blur', () => { shiftDown = false; });
}

const TEXT_KEYS = ['s', 'f', 'z', 'c', 'k', 'a', 'r', 'al', 'lh', 'ls'];

// ---------- per-type behaviour ----------
const ADAPTERS = {
  tx: {
    bounds: (s, op) => textBounds(s.ctx, op, s),
    hit: (s, op, pt, slack) => textHit(s.ctx, op, s, pt, slack),
    canResize: (op, b) => b.straight && !op.a,
    canRotate: (op, b) => b.straight,
    resize: (op, w) => ({ ...op, bw: Math.max(op.z, Math.round(w)) }),
    rotation: (op) => op.r ?? 0,
    rotate: (op, deg) => ({ ...op, r: deg }),
    fromOptions(s, op, opts) {
      const fresh = makeOp(s, { x: op.x, y: op.y }, opts, { id: op.id, bw: op.bw });
      if (!fresh) return null; // empty text: keep the old block until they type something
      const next = { ...op };
      for (const k of TEXT_KEYS) { if (k in fresh) next[k] = fresh[k]; else delete next[k]; }
      return next;
    },
  },
  st: {
    bounds: (s, op) => ({ cx: op.x, cy: op.y, w: op.z * 0.95, h: op.z * 0.95, rot: ((op.a / 10) * Math.PI) / 180, straight: true }),
    hit(s, op, pt, slack = 4) {
      const b = ADAPTERS.st.bounds(s, op);
      const c = Math.cos(-b.rot), sn = Math.sin(-b.rot);
      const lx = (pt.x - b.cx) * c - (pt.y - b.cy) * sn, ly = (pt.x - b.cx) * sn + (pt.y - b.cy) * c;
      return Math.abs(lx) <= b.w / 2 + slack && Math.abs(ly) <= b.h / 2 + slack;
    },
    canResize: () => true,
    canRotate: () => true,
    resize: (op, w) => ({ ...op, z: Math.max(24, Math.round(w / 0.95)) }),
    rotation: (op) => op.a / 10,
    rotate: (op, deg) => ({ ...op, a: Math.round(deg * 10) }),
    fromOptions: (s, op, opts) => ({ ...op, k: opts.sticker, v: opts.stickerStyle, c: opts.color, z: opts.size }),
  },
};

// pasted images: photocopy / threshold / trace bitmaps ('im'), halftone ('ht'), ascii ('as'), clean photo ('ph')
const imageHeight = (op) => (op.t === 'ht' ? (op.w / op.gw) * op.gh : op.t === 'as' ? (op.w / op.gw / 0.55) * op.gh : (op.w * op.bh) / op.bw);
const IMAGE = {
  bounds: (s, op) => ({ cx: op.x, cy: op.y, w: op.w, h: imageHeight(op), rot: (((op.a ?? 0) * Math.PI) / 180), straight: true }),
  hit(s, op, pt, slack = 4) {
    const b = IMAGE.bounds(s, op);
    const c = Math.cos(-b.rot), sn = Math.sin(-b.rot);
    const lx = (pt.x - b.cx) * c - (pt.y - b.cy) * sn, ly = (pt.x - b.cx) * sn + (pt.y - b.cy) * c;
    return Math.abs(lx) <= b.w / 2 + slack && Math.abs(ly) <= b.h / 2 + slack;
  },
  canResize: () => true,
  canRotate: () => true,
  resize: (op, w) => ({ ...op, w: Math.max(24, Math.round(w)) }), // height follows (proportions kept)
  rotation: (op) => op.a ?? 0,
  rotate: (op, deg) => ({ ...op, a: deg }),
  fromOptions(s, op, opts) {
    const next = { ...op, w: Math.round(opts.scanSize) };
    if (opts.scanRotate) next.a = opts.scanRotate; else delete next.a; // no rotation = no key (like a fresh paste)
    if (op.t === 'ht' || op.t === 'as') {
      next.c = opts.color;
      if (opts.scanKnockout) { next.ko = 1; delete next.c2; } else { delete next.ko; next.c2 = opts.color2; }
    }
    if (op.t === 'im' && op.p.length === 2) { // two-colour bitmaps (2-tone, threshold, trace) take new ink/paper
      next.p = [opts.color, opts.color2];
      next.ko = opts.scanKnockout ? 1 : -1;
    }
    return next;
  },
};
for (const t of ['im', 'ht', 'as', 'ph']) ADAPTERS[t] = IMAGE;

const TOOL_TYPES = { text: ['tx'], stickers: ['st'], image: ['im', 'ht', 'as', 'ph'] };

export function createObjectController({ getOptions, onSelect, fits = () => true, onFull = () => {} }) {
  /** Paste the current image at pt, if the tape has room for it (2 MB hard limit). */
  const stamp = (surface, pt) => {
    const opts = getOptions();
    if (!fits(opts)) { onFull(); return null; }
    return scanTool.begin(surface, pt, opts);
  };
  let sel = null; // { surface, i, before (op when this edit began) }
  let pendingTimer = 0;
  let placing = null; // { x0, y0, x1, y1 } while dragging out a new text block
  let handleR = 18; // handle radius in surface px (the flat editor sets this from its zoom)

  const opOf = () => (sel ? sel.surface.ops[sel.i] : null);
  const adapter = (op) => ADAPTERS[op?.t];

  function select(surface, i) {
    if (sel && (sel.surface !== surface || sel.i !== i)) deselect();
    if (sel) return;
    sel = { surface, i, before: surface.ops[i] };
    surface.beginEdit(i); // cache everything underneath once…
    surface.renderEdit(); // …then draw it and everything above it
    onSelect?.(surface.ops[i]);
  }

  /** Record the pending edit (if any) as one undo step. */
  function flush() {
    clearTimeout(pendingTimer);
    pendingTimer = 0;
    if (!sel) return;
    const now = opOf();
    if (now && now !== sel.before && JSON.stringify(now) !== JSON.stringify(sel.before)) {
      sel.surface.replaceOp(sel.i, now, { record: true, before: sel.before });
      sel.before = now;
    }
  }

  function deselect() {
    if (!sel) return;
    flush();
    sel.surface.endEdit();
    sel = null;
    onSelect?.(null);
  }

  function update(next) {
    if (!sel) return;
    sel.surface.replaceOp(sel.i, next, { record: false });
    sel.surface.renderEdit();
  }

  /** Panel edits apply to the selected object (debounced into one undo step). */
  function updateFromOptions() {
    const op = opOf();
    if (!op) return;
    const next = adapter(op).fromOptions(sel.surface, op, getOptions());
    if (!next || JSON.stringify(next) === JSON.stringify(op)) return; // nothing actually changed
    update(next);
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(flush, 700);
  }

  function remove() {
    if (!sel) return;
    flush();
    const { surface, i } = sel;
    surface.endEdit();
    sel = null;
    surface.deleteOp(i);
    onSelect?.(null);
  }

  /** Where the handles are (surface px). */
  function handles(surface) {
    const op = opOf();
    if (!op || sel.surface !== surface) return null;
    const A = adapter(op);
    const b = A.bounds(surface, op);
    const c = Math.cos(b.rot), s = Math.sin(b.rot);
    const at = (lx, ly) => ({ x: b.cx + lx * c - ly * s, y: b.cy + lx * s + ly * c });
    return {
      box: b,
      width: A.canResize(op, b) ? at(b.w / 2 + handleR * 0.9, 0) : null,
      rotate: A.canRotate(op, b) ? at(b.w / 2, -b.h / 2 - handleR * 2.2) : null,
      del: at(-b.w / 2 - handleR * 0.4, -b.h / 2 - handleR * 0.4),
      r: handleR,
    };
  }
  const near = (p, q, r) => q && Math.hypot(p.x - q.x, p.y - q.y) <= r * 1.3;

  /** The painter tool for 'text' or 'stickers'. */
  function toolFor(kind) {
    const types = TOOL_TYPES[kind];
    return {
      begin(surface, pt) {
        flush(); // a pending panel edit becomes its own undo step
        const cur = opOf();
        const hs = types.includes(cur?.t) ? handles(surface) : null;
        // the selected one's handles come first (they stick out past its edges)
        if (hs) {
          const A = adapter(cur);
          if (near(pt, hs.del, hs.r)) { remove(); return null; }
          if (near(pt, hs.width, hs.r)) {
            const b = hs.box, c = Math.cos(-b.rot), s = Math.sin(-b.rot);
            return { mode: 'width', surface, lx0: (pt.x - b.cx) * c - (pt.y - b.cy) * s, w0: b.w };
          }
          if (near(pt, hs.rotate, hs.r)) return { mode: 'rotate', surface, start: A.rotation(cur), a0: Math.atan2(pt.y - hs.box.cy, pt.x - hs.box.cx) };
        }
        // images stamp: a click pastes a new copy on top, unless it's on the selected one (that moves)
        // or Shift is held (that picks up the image under the pointer)
        if (kind === 'image' && getOptions().scan && !shiftDown) {
          const onSel = cur && types.includes(cur.t) && adapter(cur).hit(surface, cur, pt, hs ? hs.r * 0.5 : 4);
          if (onSel) return { mode: 'move', surface, last: pt, start: pt, stamp: true }; // a drag moves it, a click stamps another on it
          deselect();
          const inner = stamp(surface, pt);
          return inner ? { mode: 'paste', surface, inner } : null;
        }
        // click an existing one: the top-most one under the pointer wins (not the selected one
        // underneath it). Clicking the selected one again just moves it
        for (let i = surface.ops.length - 1; i >= 0; i--) {
          const op = surface.ops[i];
          if (!types.includes(op.t)) continue;
          const isSel = sel && sel.surface === surface && sel.i === i;
          if (ADAPTERS[op.t].hit(surface, op, pt, isSel && hs ? hs.r * 0.5 : 4)) {
            if (!isSel) select(surface, i);
            return { mode: 'move', surface, last: pt };
          }
        }
        deselect();
        if (kind === 'image') { // paste the current scan, then select it for tweaking
          const inner = stamp(surface, pt);
          return inner ? { mode: 'paste', surface, inner } : null;
        }
        if (kind === 'stickers') {
          const inner = sticker.begin(surface, pt, getOptions());
          return inner ? { mode: 'drop', surface, inner } : null;
        }
        placing = { x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y };
        return { mode: 'place', surface };
      },
      move(session, pt) {
        const op = opOf();
        if (session.mode === 'place') { placing.x1 = pt.x; placing.y1 = pt.y; return; }
        if (session.mode === 'drop' || session.mode === 'paste' || !op) return;
        const A = adapter(op);
        if (session.mode === 'move') {
          if (session.stamp && !session.moved && Math.hypot(pt.x - session.start.x, pt.y - session.start.y) < 4) return; // still a click
          session.moved = true;
          const dx = pt.x - session.last.x, dy = pt.y - session.last.y;
          session.last = pt;
          update({ ...op, x: Math.round(op.x + dx), y: Math.round(op.y + dy) });
        }
        if (session.mode === 'width') {
          const b = A.bounds(session.surface, op);
          const c = Math.cos(-b.rot), s = Math.sin(-b.rot);
          const lx = (pt.x - b.cx) * c - (pt.y - b.cy) * s;
          // the box stays centred, so each px of drag grows it by 2
          update(A.resize(op, session.w0 + (lx - session.lx0) * 2));
        }
        if (session.mode === 'rotate') {
          const a = Math.atan2(pt.y - op.y, pt.x - op.x);
          const deg = Math.round(session.start + ((a - session.a0) * 180) / Math.PI);
          update(A.rotate(op, ((deg + 540) % 360) - 180));
        }
      },
      end(session) {
        if (session.mode === 'drop') return sticker.end(session.inner, session.surface); // commits when it lands
        if (session.mode === 'paste') {
          const s = session.surface;
          s.commit(session.inner.op);
          select(s, s.ops.length - 1);
          return null;
        }
        if (session.mode === 'move' && session.stamp && !session.moved) { // a click on the selected image: stamp a copy right there
          const s = session.surface;
          deselect();
          const inner = stamp(s, session.start);
          if (inner) { s.commit(inner.op); select(s, s.ops.length - 1); }
          return null;
        }
        if (session.mode !== 'place') { flush(); onSelect?.(opOf(), { sync: true }); return null; }
        const s = session.surface, p = placing;
        placing = null;
        const dragged = Math.abs(p.x1 - p.x0) > 12;
        const opts = getOptions();
        let op;
        if (dragged) {
          const bw = Math.abs(p.x1 - p.x0);
          op = makeOp(s, { x: (p.x0 + p.x1) / 2, y: p.y0 }, opts, { bw });
          if (op) op.y = Math.round(p.y0 + layout(s.ctx, op).H / 2); // top edge where the drag started
        } else op = makeOp(s, { x: p.x0, y: p.y0 }, opts);
        if (!op) return null;
        s.apply(op);
        select(s, s.ops.length - 1); // ready to tweak straight away
        return null; // already committed
      },
    };
  }

  return {
    toolFor,
    deselect,
    /** (kept for callers: images always stamp now) */
    armImage() {},
    remove,
    updateFromOptions,
    handles,
    get selected() { return opOf(); },
    get selection() { return sel; },
    get placing() { return placing; },
    setHandleRadius(r) { handleR = r; },
  };
}

// kept for older imports
export const createTextController = createObjectController;
