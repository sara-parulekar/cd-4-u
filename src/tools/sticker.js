// STICKERS — dropped, not placed. A seeded little 2D physics sim makes the sticker tumble,
// bounce once and skid, landing a bit off from where you aimed. The landing pose is computed
// once when you drop it and stored (rounded) in the op, so replay never depends on how a
// browser does floating-point maths: same tape → same landing everywhere.
//
// Op: { t: 'st', k: sticker id, v: 'vinyl'|'flat'|'chrome', x, y, a: angle in 0.1°, z: size px, c, s }
import { mulberry32 } from '../lib/random.js';
import { mix, newSeed, rgba } from './util.js';
import { stickerById, pathOf } from '../stickers/library.js';
import { stampMaterial } from '../surfaces/materialMap.js';

// ---------- drawing ----------
/** Draw a sticker centred at (x, y), rotated by deg, size z. lift > 0 = still in the air (animation). */
export function drawSticker(ctx, op, { x = op.x, y = op.y, deg = op.a / 10, lift = 0 } = {}) {
  const def = stickerById(op.k);
  const P = pathOf(def);
  const z = op.z * (1 + lift * 0.55);
  const sc = z / 100;
  const r = mulberry32(op.s);
  ctx.save();
  // shadow: big and soft while falling, a thin edge once stuck down
  const sh = lift > 0 ? { ox: lift * op.z * 0.22, oy: lift * op.z * 0.32, blur: 6 + lift * op.z * 0.25, a: 0.28 - lift * 0.1 }
    : { ox: op.z * 0.012, oy: op.z * 0.02, blur: op.z * 0.03, a: op.v === 'flat' ? 0 : 0.35 };
  ctx.translate(x, y);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.scale(sc, sc);
  ctx.translate(-50, -50);
  if (def.tape) drawTape(ctx, op, r, sh, sc);
  else if (op.v === 'flat') drawFlat(ctx, def, P, op, sh, sc);
  else drawVinyl(ctx, def, P, op, sh, sc);
  ctx.restore();
}

function shadowOn(ctx, sh, sc) {
  if (!sh.a) return;
  ctx.shadowColor = `rgba(0,0,0,${sh.a})`;
  ctx.shadowBlur = sh.blur;
  ctx.shadowOffsetX = sh.ox;
  ctx.shadowOffsetY = sh.oy;
  void sc;
}
function shadowOff(ctx) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }

/** Die-cut vinyl: white border, glossy colour (or chrome), little highlight. */
function drawVinyl(ctx, def, P, op, sh, sc) {
  const chrome = op.v === 'chrome';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // die-cut white border (the sticker backing), with the drop shadow
  shadowOn(ctx, sh, sc);
  ctx.strokeStyle = chrome ? '#d8dde2' : '#fbfbf8';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 12;
  if (P.fill) { ctx.stroke(P.fill); ctx.fill(P.fill); }
  if (P.line) { ctx.lineWidth = 16; ctx.stroke(P.line); }
  shadowOff(ctx);
  // the printed face
  let face = op.c;
  if (chrome) {
    const g = ctx.createLinearGradient(0, 0, 30, 100);
    g.addColorStop(0, mix('#ffffff', op.c, 0.1)); g.addColorStop(0.45, mix('#aab1b9', op.c, 0.3));
    g.addColorStop(0.5, mix('#2f343b', op.c, 0.2)); g.addColorStop(0.58, mix('#f1f3f5', op.c, 0.1)); g.addColorStop(1, mix('#868e97', op.c, 0.3));
    face = g;
  }
  ctx.fillStyle = face;
  ctx.strokeStyle = face;
  if (P.fill) ctx.fill(P.fill, 'evenodd');
  if (P.line) { ctx.lineWidth = 5; ctx.stroke(P.line); }
  if (def.text) label(ctx, def.text, chrome ? '#111214' : '#ffffff');
  // gloss: a soft highlight across the upper left
  if (P.fill && !chrome) {
    ctx.save();
    ctx.clip(P.fill, 'evenodd');
    const g = ctx.createLinearGradient(0, 0, 60, 60);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.45, 'rgba(255,255,255,0.08)'); g.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 100, 100);
    ctx.restore();
  }
}

/** Flat screen-print style: one colour, no border. */
function drawFlat(ctx, def, P, op, sh, sc) {
  shadowOn(ctx, sh, sc);
  ctx.fillStyle = op.c;
  ctx.strokeStyle = op.c;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (P.fill) ctx.fill(P.fill, 'evenodd');
  if (P.line) { ctx.lineWidth = 4.5; ctx.stroke(P.line); }
  shadowOff(ctx);
  if (def.text) label(ctx, def.text, mix(op.c, '#ffffff', 0.85));
}

function label(ctx, text, color) {
  ctx.fillStyle = color;
  ctx.font = '22px "Michroma", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 50, 46);
}

/** Washi tape: a translucent band with seeded torn ends and faint stripes. */
function drawTape(ctx, op, r, sh, sc) {
  const top = 34, bot = 66;
  const tear = (x0, dir) => {
    const pts = [];
    for (let y = top; y <= bot; y += 4) pts.push([x0 + dir * (r() * 4), y]);
    return pts;
  };
  const left = tear(2, 1), right = tear(98, -1);
  ctx.beginPath();
  left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  right.slice().reverse().forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  shadowOn(ctx, { ...sh, a: sh.a * 0.4 }, sc);
  ctx.fillStyle = rgba(op.c, op.v === 'chrome' ? 0.85 : 0.55);
  ctx.fill();
  shadowOff(ctx);
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  for (let x = -40; x < 140; x += 10) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + 32, bot); ctx.stroke(); }
  ctx.restore();
}

export function replay(ctx, op) { drawSticker(ctx, op); }

/** Material: vinyl = glossy raised plastic, chrome = metal, flat = ink, tape = satin. */
export function material(layer, op) {
  const def = stickerById(op.k);
  const m = def.tape ? [10, 120, 0] : op.v === 'chrome' ? [70, 20, 255] : op.v === 'vinyl' ? [45, 45, 0] : null;
  if (!m) return false; // flat stickers are ink on paper (default)
  stampMaterial(layer, (ctx) => drawSticker(ctx, { ...op, v: op.v === 'flat' ? 'flat' : op.v }), m);
  return true;
}

// ---------- the drop ----------
const DT = 1 / 60, STEPS = 48;

/** Seeded tumble: start at the aim point in the air, fall, bounce once, skid to a stop. */
export function simulate(aim, z, seed) {
  const r = mulberry32(seed);
  let x = aim.x, y = aim.y, h = 1, vh = 0;
  let vx = (r() - 0.5) * z * 1.4, vy = (r() - 0.5) * z * 1.4;
  let a = (r() - 0.5) * 50, va = (r() - 0.5) * 760;
  let bounced = false;
  const frames = [];
  for (let i = 0; i < STEPS; i++) {
    vh -= 7.5 * DT;
    h += vh * DT;
    if (h <= 0) {
      h = 0;
      if (!bounced) { vh = -vh * 0.28; bounced = true; } else vh = 0;
      vx *= 0.55; vy *= 0.55; va *= 0.5; // contact scrubs speed
    }
    if (h === 0 && bounced && vh === 0) { vx *= 0.82; vy *= 0.82; va *= 0.8; }
    x += vx * DT; y += vy * DT; a += va * DT;
    frames.push({ x, y, a, h });
  }
  const last = frames[frames.length - 1];
  last.h = 0;
  return { frames, pose: { x: Math.round(last.x), y: Math.round(last.y), a: Math.round(last.a * 10) } };
}

let busy = false;
export const sticker = {
  get busy() { return busy; },
  begin(surface, pt, opts) {
    if (busy) return null;
    const s = newSeed();
    const z = opts.size;
    const { frames, pose } = simulate(pt, z, s);
    const op = { t: 'st', k: opts.sticker, v: opts.stickerStyle, x: pose.x, y: pose.y, a: pose.a, z, c: opts.color, s };
    return { op, frames };
  },
  end(session, surface) {
    const { op, frames } = session;
    busy = true;
    surface.saveSnapshot();
    const t0 = performance.now();
    const step = () => {
      const i = Math.min(frames.length - 1, Math.floor((performance.now() - t0) / (DT * 1000)));
      surface.restoreSnapshot();
      if (i < frames.length - 1) {
        const f = frames[i];
        drawSticker(surface.ctx, op, { x: f.x, y: f.y, deg: f.a, lift: f.h });
        surface.touch();
        requestAnimationFrame(step);
      } else {
        drawSticker(surface.ctx, op); // the stored landing pose
        surface.commit(op);
        busy = false;
      }
    };
    requestAnimationFrame(step);
    return null; // committed when it lands
  },
  replay,
  material,
};
