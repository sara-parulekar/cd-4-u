// Spotify: one playlist link per tape, played with the official embed. No Web API (it needs a
// client secret a static site can't keep). The public oEmbed endpoint is tried for the title;
// if it fails or is blocked, we carry on silently with the title the user types.

const ID = /^[A-Za-z0-9]{22}$/;

/** Accepts open.spotify.com/playlist/… links (with ?si=…, /intl-xx/ etc.) and spotify:playlist: URIs. */
export function parsePlaylist(input) {
  const s = (input ?? '').trim();
  if (!s) return null;
  let m = s.match(/^spotify:playlist:([A-Za-z0-9]+)$/);
  if (!m) m = s.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?playlist\/([A-Za-z0-9]+)/i);
  if (!m && ID.test(s)) m = [s, s];
  return m && ID.test(m[1]) ? m[1] : null;
}

export const embedUrl = (id) => `https://open.spotify.com/embed/playlist/${id}?utm_source=generator&theme=0`;
export const playlistUrl = (id) => `https://open.spotify.com/playlist/${id}`;

/** Try oEmbed for the playlist's title + thumbnail. Resolves null on any failure. */
export async function fetchPlaylistInfo(id) {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(playlistUrl(id))}`, { signal: ctl.signal });
    clearTimeout(t);
    if (!res.ok) return null;
    const j = await res.json();
    return { title: j.title ?? '', thumbnail: j.thumbnail_url ?? '' };
  } catch {
    return null; // blocked by CORS, offline, etc.: fall back to the user's own title
  }
}
