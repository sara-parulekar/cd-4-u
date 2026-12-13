// The unsent mixtape, kept in this browser so a reload or closed tab loses nothing.
// Cleared (well, marked sent) once the link is copied or opened on the Send page.
const KEY = 'cdr4u:draft';

// Saved as plain JSON ('j'), not compressed: compressing a mix with photos after every change froze
// the page for seconds. Older drafts were compressed ('d'); both still load (draftData).
export function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return d && (typeof d.d === 'string' || typeof d.j === 'string') ? d : null;
  } catch { return null; }
}

/** The saved mixtape's data, from either kind of draft. */
export function draftData(draft, decompress) {
  try { return draft.j ? JSON.parse(draft.j) : decompress(draft.d); } catch { return null; }
}

export function writeDraft(json, name) {
  try { localStorage.setItem(KEY, JSON.stringify({ j: json, n: name ?? '', t: Date.now() })); return true; } catch { return false; }
}

export function clearDraft() {
  try { localStorage.removeItem(KEY); } catch { /* private mode etc. */ }
}

/** "2 hours ago" */
export function ago(t) {
  const s = Math.max(1, Math.round((Date.now() - t) / 1000));
  const units = [[60, 'second'], [60, 'minute'], [24, 'hour'], [30, 'day'], [12, 'month'], [Infinity, 'year']];
  let v = s;
  for (const [n, name] of units) {
    if (v < n) return `${v} ${name}${v === 1 ? '' : 's'} ago`;
    v = Math.floor(v / n);
  }
  return 'a while ago';
}
