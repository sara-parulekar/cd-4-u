// Step 4: Send. Packs the mixtape into its link, lets you name it, copy it, or open it
// the way your friend will. (Phase 8 adds the burn animation before the link appears.)
import { h, button } from '../ui/components.js';
import { makeLink, slugify, HARD_BYTES } from '../tape/tape.js';

export function createSendPage({ getPacked, world, onSent, onNew, onBack }) {
  const nameInput = h('input', { class: 'c-input', type: 'text', maxLength: 40, 'aria-label': 'Name in the link', placeholder: 'night-bus-mix' });
  const linkBox = h('textarea', { class: 'c-input c-textarea send__link', rows: 4, readOnly: true, 'aria-label': 'Your mixtape link' });
  const sizeLine = h('div', { class: 'send__size' });
  const msg = h('div', { class: 'send__msg', role: 'status' });
  const tips = h('ul', { class: 'tape__tips' });
  let link = '';
  let over = false;

  const copyBtn = button({ label: 'Copy link', variant: 'blue', onClick: async () => {
    if (over) return;
    let ok = false;
    try { await navigator.clipboard.writeText(link); ok = true; } catch {
      linkBox.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
    }
    msg.textContent = ok ? 'Copied! Paste it to your friend.' : 'Couldn’t copy automatically: the link is selected, press Cmd/Ctrl + C.';
    if (ok) onSent();
  } });
  const openBtn = button({ label: 'Open it like your friend will', onClick: () => { if (!over) { window.open(link, '_blank', 'noopener'); onSent(); } } });
  let armed = false;
  const newBtn = button({ label: 'Make another mixtape', size: 'sm', onClick: () => {
    if (!armed) { // two clicks, so a stray one can't wipe the mixtape
      armed = true; refreshNewLabel();
      setTimeout(() => { armed = false; refreshNewLabel(); }, 4000);
      return;
    }
    onNew();
  } });
  const refreshNewLabel = () => { newBtn.querySelector('span').textContent = armed ? 'Click again to start fresh' : 'Make another mixtape'; };
  const backBtn = button({ label: '← Keep editing', size: 'sm', onClick: () => onBack() });

  const el = h('div', { class: 'send', hidden: true, role: 'dialog', 'aria-label': 'Send your mixtape' },
    h('div', { class: 'c-panel send__panel' },
      h('div', { class: 'send__disc', 'aria-hidden': 'true' }),
      h('h2', { class: 'send__title' }, 'Your mixtape is ready'),
      h('p', { class: 'send__lede' }, 'Everything you made is packed into this one link. Send it to a friend: it opens straight into your page, with the case and the music.'),
      h('label', { class: 'stack send__field' }, h('span', { class: 'c-label' }, 'Name in the link'), nameInput),
      linkBox, sizeLine, tips,
      h('div', { class: 'row send__actions' }, copyBtn, openBtn),
      msg,
      h('div', { class: 'row send__foot' }, backBtn, newBtn),
    ));
  document.body.append(el);

  function update() {
    const { packed, report } = getPacked();
    link = makeLink(packed, world.slug || nameInput.placeholder);
    linkBox.value = link;
    over = report.total > HARD_BYTES;
    sizeLine.textContent = `${link.length.toLocaleString()} characters · ${report.kb(report.total)}${report.level === 'warn' ? ' · long, but it works' : ''}`;
    el.dataset.level = report.level;
    copyBtn.disabled = over;
    openBtn.disabled = over;
    tips.replaceChildren(...(over || report.level === 'warn' ? report.suggestions.map((s) => h('li', {}, s.text)) : []));
    if (over) msg.textContent = 'This mixtape is too big to fit in a link. Lighten the parts above, then come back.';
  }
  nameInput.addEventListener('input', () => { world.slug = nameInput.value.trim() ? slugify(nameInput.value) : ''; update(); });

  return {
    open() {
      nameInput.placeholder = slugify(world.playlist?.title || world.title || 'mixtape');
      nameInput.value = world.slug ?? '';
      msg.textContent = '';
      armed = false; refreshNewLabel();
      update();
      el.hidden = false;
    },
    close() { el.hidden = true; },
  };
}
