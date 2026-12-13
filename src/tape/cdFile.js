// A "burned cd": the mixtape as a small text file someone can email and drop onto the intro's disc.
// It holds a short note for whoever opens it, then the same code a mixtape link carries after #.
//
//   cd-r 4 u · a mixtape for maya, from sara
//   to play it: open https://…/cd-4-u/ and drag this file onto the cd.
//
//   --- cd ---
//   v1~for-maya~N4Ig…
//   --- end ---
import { parseHash, makeHash } from './tape.js';

const CODE = /v\d+~[a-z0-9-]*~[A-Za-z0-9+\-$]+/;

/** The file's text for a packed mixtape. */
export function cdFileText({ packed, to = '', from = '' }) {
  const who = [to && `for ${to}`, from && `from ${from}`].filter(Boolean).join(', ');
  const home = `${location.origin}${location.pathname}`;
  const code = makeHash(packed, to ? `for ${to}` : 'mixtape');
  const lines = code.match(/.{1,76}/g); // wrapped, so email apps don't mangle one giant line
  return [`cd-r 4 u · a mixtape${who ? ` ${who}` : ''}`, `to play it: open ${home} and drag this file onto the cd.`, '',
    '--- cd ---', ...lines, '--- end ---', ''].join('\n');
}

/** A file name like CD4maya.txt (the name as they typed it, minus anything a file name can't hold); CD4U.txt with no name */
export const cdFileName = (to) => `CD4${String(to ?? '').trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'U'}.txt`;

/**
 * Read a burned cd (or anything with a mixtape link / code in it).
 * Returns { hash, name, data } or { error: 'empty' | 'broken' | 'newer' }.
 */
export function readCdText(text) {
  const t = String(text ?? '');
  // the code may be wrapped over several lines: join the part between the markers first
  const block = /---\s*cd\s*---([\s\S]*?)---\s*end\s*---/i.exec(t);
  const flat = (block ? block[1] : t).replace(/\s+/g, '');
  const m = CODE.exec(flat) ?? CODE.exec(t.replace(/\s+/g, ''));
  if (!m) return { error: 'empty' };
  const res = parseHash(`#${m[0]}`);
  if (!res) return { error: 'empty' };
  if (res.error) return res;
  return { hash: m[0], name: res.name, data: res.data };
}
