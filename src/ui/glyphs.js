// Original chrome emblem glyphs: a thin chrome ring with a liquid-metal symbol inside.
// Drawn as SVG with gradients so they stay crisp at any size. Referenced by name only
// (later the sticker library reuses these by id, so they cost a few bytes in the URL).

const SVGNS = 'http://www.w3.org/2000/svg';
let uid = 0;

// Each symbol is SVG path data on a 100×100 canvas, centred at 50,50, fitting inside r≈30.
export const GLYPHS = {
  // a disc with a centre hole and a liquid drip running off its edge
  disc: 'M50 22a28 28 0 1 1 0 56a28 28 0 1 1 0-56zm0 21a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM74 64c4 6 5 12 1 15c-4 2-7-2-6-6c1-3 3-5 5-9z',
  // four-pointed spark whose arms swell like poured mercury
  spark: 'M50 18c3 16 7 24 32 32c-25 8-29 16-32 32c-3-16-7-24-32-32c25-8 29-16 32-32z',
  // heart built from two drops meeting at a bead
  heart: 'M50 78C30 64 22 54 22 42c0-9 7-16 15-16c6 0 10 3 13 9c3-6 7-9 13-9c8 0 15 7 15 16c0 12-8 22-28 36zm0-8a4 4 0 1 0 0 .1z',
  // play triangle with melted rounded corners
  play: 'M38 26c-4-2-8 0-8 5v38c0 5 4 7 8 5l34-19c4-2 4-8 0-10z',
  // flame-drop for BURN
  burn: 'M50 16c4 14 22 22 22 40a22 22 0 0 1-44 0c0-10 6-15 10-22c1 7 4 11 8 12c-3-10 0-20 4-30zm0 44c-5 5-8 8-8 12a8 8 0 0 0 16 0c0-4-3-7-8-12z',
  // paper-plane arrow for SEND
  send: 'M20 50L80 24L64 80L50 58zM50 58l30-34L44 54z',
  // eye with liquid iris for PREVIEW
  eye: 'M16 50c8-14 20-22 34-22s26 8 34 22c-8 14-20 22-34 22S24 64 16 50zm34-12a12 12 0 1 0 0 24a12 12 0 1 0 0-24z',
  // three-line wave for SOUND / playlist
  wave: 'M20 40c8-8 12 8 20 0s12-8 20 0s12 8 20 0v6c-8 8-12-8-20 0s-12 8-20 0s-12-8-20 0zm0 16c8-8 12 8 20 0s12-8 20 0s12 8 20 0v6c-8 8-12-8-20 0s-12 8-20 0s-12-8-20 0z',
  // five-point star with blobbed tips
  star: 'M50 18l9 21l23 2l-17 15l5 22l-20-12l-20 12l5-22l-17-15l23-2z',
  // hinge/case outline for CASE mode
  case: 'M28 24h44a4 4 0 0 1 4 4v44a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4V28a4 4 0 0 1 4-4zm6 6v40h32V30zM30 30v40',
  // ---- tool tray ----
  marker: 'M30 66L60 36L70 46L40 76zM60 36L67 29a4 4 0 0 1 6 0l4 4a4 4 0 0 1 0 6L70 46zM28 70L36 78L24 82z',
  drop: 'M50 16C58 32 72 44 72 59a22 22 0 0 1-44 0C28 44 42 32 50 16zM42 52a6 9 -20 1 0 .1 0z',
  gel: 'M32 64L58 38L66 46L40 72zM58 38L64 28L76 40L66 46zM28 68L36 76L25 79zM74 60l3 7l7 3l-7 3l-3 7l-3-7l-7-3l7-3z',
  swoosh: 'M16 66C30 42 60 28 86 30C64 36 44 50 32 70C26 72 19 71 16 66zM30 76C46 64 64 58 80 58C66 62 52 70 42 80C37 81 32 80 30 76z',
  spray: 'M34 42h26v38H34zM40 30h14v12H40zM70 28a3 3 0 1 0 .1 0zM79 22a2.5 2.5 0 1 0 .1 0zM79 36a2.5 2.5 0 1 0 .1 0zM86 29a2 2 0 1 0 .1 0zM74 44a2 2 0 1 0 .1 0z',
  pixel: 'M22 64h12v12H22zM34 52h12v12H34zM46 40h12v12H46zM58 28h12v12H58zM34 64h12v12H34zM70 28h8v8h-8z',
  holo: 'M50 18L78 46L50 82L22 46zM50 30L36 46L50 70L64 46z',
  text: 'M26 26H74V38H57V76H43V38H26z',
  bucket: 'M28 44L52 26L74 52L50 72zM72 60c4 6 6 10 6 13a6 6 0 0 1-12 0c0-3 2-7 6-13z',
  sticker: 'M26 24H74V58L58 74H26zM58 74V60a2 2 0 0 1 2-2H74z',
  image: 'M22 28H78V74H22zM28 68L42 50L52 60L60 52L72 68zM62 36a5 5 0 1 0 .1 0z',
  eraser: 'M26 60L54 32L76 54L48 82H36zM36 50L58 72',
  // globe-ish world for WORLD mode
  world: 'M50 20a30 30 0 1 1 0 60a30 30 0 1 1 0-60zm0 5c-7 7-10 16-10 25s3 18 10 25c7-7 10-16 10-25s-3-18-10-25zM22 46h56v8H22z',
};

/**
 * Create a chrome glyph <svg>.
 * @param {string} name   key of GLYPHS
 * @param {object} opts   { size=40, tint='steel'|'blue'|'mint', ring=true }
 */
export function glyph(name, { size = 40, tint = 'steel', ring = true } = {}) {
  const id = `g${++uid}`;
  const tints = {
    steel: ['#ffffff', '#c9cfd6', '#4c535c', '#e9edf0'],
    blue: ['#f2fbff', '#8fd0ff', '#1d5f9e', '#c7ecff'],
    mint: ['#f5fff9', '#a6e8c4', '#2f7656', '#dcfbe9'],
  }[tint] ?? [];
  const [hi, mid, lo, rim] = tints;
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <defs>
      <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${mid}"/>
        <stop offset=".5" stop-color="${lo}"/><stop offset=".75" stop-color="${rim}"/><stop offset="1" stop-color="${lo}"/>
      </linearGradient>
      <linearGradient id="${id}s" x1=".2" y1="0" x2=".8" y2="1">
        <stop offset="0" stop-color="${hi}"/><stop offset=".38" stop-color="${mid}"/>
        <stop offset=".52" stop-color="${lo}"/><stop offset=".62" stop-color="${mid}"/><stop offset="1" stop-color="${hi}"/>
      </linearGradient>
      <filter id="${id}f" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.4"/><feOffset dy="1.6"/>
        <feComponentTransfer><feFuncA type="linear" slope=".45"/></feComponentTransfer>
        <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    ${ring ? `<circle cx="50" cy="50" r="44" fill="none" stroke="url(#${id}r)" stroke-width="5"/>
              <circle cx="50" cy="50" r="40.5" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1"/>` : ''}
    <path d="${GLYPHS[name] ?? GLYPHS.disc}" fill="url(#${id}s)" fill-rule="evenodd"
          stroke="rgba(30,34,40,.55)" stroke-width="1" filter="url(#${id}f)"/>
    <ellipse cx="42" cy="34" rx="9" ry="4" fill="#fff" opacity=".55" transform="rotate(-20 42 34)"/>`;
  return svg;
}
