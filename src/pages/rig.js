// Phase 2 page: the case rig with test controls for every animation.
import { h, button, slider, toggle, switchControl, lcd, panel } from '../ui/components.js';
import { createCaseRig } from '../three/caseRig.js';

export async function mountRigPage({ app, stage, status, params }) {
  // camera: front-on, slightly above, framed so the ejected disc fits on the right
  stage.camera.position.set(0.9, 0.55, 7.6);
  stage.controls.target.set(0.9, 0, 0.3);
  stage.controls.enablePan = false;
  stage.controls.minDistance = 3.2;
  stage.controls.maxDistance = 12;
  stage.controls.update();

  const glassParam = params.get('glass') === 'lite' ? 'lite' : 'physical';
  const rig = await createCaseRig(stage, { glass: glassParam });

  const readout = lcd({ label: 'Case', text: '', big: true, dark: true });
  const lidLcd = lcd({ label: 'Lid', text: '' });
  const btnOpen = button({ label: 'Open', glyph: 'case', size: 'big' });
  const btnEject = button({ label: 'Eject', glyph: 'disc', variant: 'blue', size: 'big' });
  const btnClose = button({ label: 'Close', glyph: 'play', size: 'big' });

  const refresh = () => {
    readout.set(rig.busy ? 'MOVING…' : rig.state.toUpperCase());
    lidLcd.set(`${rig.lidDeg.toFixed(0).padStart(3, ' ')}°`);
    btnOpen.disabled = rig.busy || rig.state !== 'closed';
    btnEject.disabled = rig.busy || rig.state === 'ejected';
    btnClose.disabled = rig.busy || rig.state === 'closed';
  };
  const act = (fn) => async () => { const p = fn(); refresh(); await p; refresh(); };
  btnOpen.addEventListener('click', act(rig.open));
  btnEject.addEventListener('click', act(rig.eject));
  btnClose.addEventListener('click', act(rig.close));
  stage.onFrame(() => { if (rig.busy) lidLcd.set(`${rig.lidDeg.toFixed(0).padStart(3, ' ')}°`); });

  const glass = toggle({ options: ['Physical', 'Lite'], value: glassParam === 'lite', label: 'Glass quality',
    onChange: (lite) => rig.setGlass(lite ? 'lite' : 'physical') });
  const speed = slider({ label: 'Animation speed', min: 0.1, max: 2, step: 0.05, value: 1, format: (v) => `${v.toFixed(2)}×`,
    onInput: (v) => rig.setSpeed(v) });

  const p = panel({ title: 'Case rig · test', children: [h('div', { class: 'stack' },
    readout.el,
    h('div', { class: 'row' }, btnOpen, btnEject, btnClose),
    lidLcd.el,
    switchControl({ label: 'Idle float', value: true, onChange: (v) => rig.setIdle(v) }).el,
    h('div', { class: 'c-label' }, 'Glass'),
    glass.el,
    speed.el,
    h('div', { class: 'c-label', style: { lineHeight: '1.8' } }, 'Drag to orbit · scroll to zoom'),
  )] });
  app.append(h('aside', { class: 'dock dock--left' }, p.el));

  refresh();
  status.set('RIG READY');
  // expose for console poking while we develop
  window.rig = rig;
  window.stage = stage;
}
