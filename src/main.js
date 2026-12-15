// Entry point. Picks a page from the URL:
//   /#v1~name~…  → a mixtape link: your friend's view
//   /?cd         → a cd dropped on the intro (the mix waits in session storage): the same view
//   /            → intro → the editor (Case → World → Preview → Send)
//   /?skipintro  → straight into a new mixtape (handy while developing)
//   /?rig        → Phase 2 case rig animation test
//   /?debug      → Phase 1 chrome kit gallery + GLB inspector
import './styles/chrome.css';
import './styles/app.css';
import './styles/flow.css';
import { mountBackdrop, h } from './ui/components.js';
import { mountTopbar } from './ui/topbar.js';
import { createStage } from './three/stage.js';
import { parseHash, decompress } from './tape/tape.js';
import { readDraft, clearDraft, draftData } from './tape/draft.js';
import { mountDesktopGate } from './gate.js';
import './styles/intro-player.css';
import './styles/case-player.css';
import { createCursor } from './ui/cursor.js';

// Desktop only: on phones and tablets the "only available on desktop" screen is all there is,
// so stop here (this promise never resolves, so nothing below runs).
if (mountDesktopGate()) await new Promise(() => {});

mountBackdrop();
// the chrome cursor + trail, on every page
createCursor({ asset: (name) => `${import.meta.env.BASE_URL}case/${name}` });
const app = document.getElementById('app');
const stage = createStage(document.getElementById('viewport'));
const { stepper, meter, status } = mountTopbar(app);
const params = new URLSearchParams(location.search);
const home = `${location.origin}${location.pathname}`;
// the page is ready: show it (index.html keeps everything hidden while it starts up, so the old
// interface doesn't flash first). A frame later, so the new page has drawn.
const booted = () => requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('booting')));

// opening a different mixtape link in the same tab
window.addEventListener('hashchange', () => location.reload());

// a cd dropped on the intro arrives as ?cd, its mix in this tab's session storage (stays there, so a reload replays it)
const played = params.has('cd') ? (() => { try { return sessionStorage.getItem('cdr4u:play'); } catch { return null; } })() : null;
const link = parseHash(location.hash) ?? (played ? parseHash(played) : null);

if (params.has('debug')) {
  const { mountDebug } = await import('./pages/debug.js');
  mountDebug({ app, stage, status, params });
  booted();
} else if (params.has('rig')) {
  const { mountRigPage } = await import('./pages/rig.js');
  mountRigPage({ app, stage, status, params });
  booted();
} else if (link) {
  // ---------- your friend's view ----------
  document.body.classList.add('friend');
  if (link.error) {
    document.body.append(h('div', { class: 'intro' }, h('div', { class: 'intro__inner' },
      h('h1', { class: 'intro__title' }, 'cd-r 4 u'),
      h('p', { class: 'intro__tag' }, link.error === 'newer'
        ? 'This mixtape was made with a newer version. Try reloading the page.'
        : 'This mixtape link looks broken or cut off. Ask your friend to copy it again.'),
      h('div', { class: 'intro__btns' }, h('a', { class: 'c-btn c-btn--blue intro__btn', href: home }, 'Burn your own')))));
    booted();
  } else {
    const { mountEditor } = await import('./pages/editor.js');
    const ed = await mountEditor({ app, stage, status, params, friend: true });
    await ed.loadTape(link.data);
    ed.setStep('preview'); // the Preview page, without build / send: "click to make a new mix" leads home
    booted();
  }
} else {
  // ---------- intro → editor ----------
  const fresh = params.has('skipintro') || sessionStorage.getItem('cdr4u:fresh') === '1';
  sessionStorage.removeItem('cdr4u:fresh');
  const draft = fresh ? null : readDraft();
  const { mountIntro } = await import('./pages/intro.js');
  const intro = fresh ? null : mountIntro({ draft, stage, glass: params.get('glass') === 'lite' ? 'lite' : 'physical' });
  const { mountEditor } = await import('./pages/editor.js');
  const ed = await mountEditor({
    app, stage, status, params, stepper, meter,
    onNew: () => { // "Make another mixtape": clear everything and start over, skipping the intro
      clearDraft();
      sessionStorage.setItem('cdr4u:fresh', '1');
      location.href = home;
    },
  });
  booted();
  if (intro) {
    intro.ready();
    const choice = await intro.choice;
    if (choice === 'continue' && draft) {
      const data = draftData(draft, decompress);
      if (data) await ed.loadTape(data);
    } else clearDraft();
    intro.close();
    ed.resume(); // give the camera and layout back to the editor
  } else if (fresh) clearDraft();
  ed.startAutosave();
}
