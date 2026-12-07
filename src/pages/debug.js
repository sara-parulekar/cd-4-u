// Debug page (open with ?debug): the Phase 1 chrome kit gallery + GLB inspector.
import { h, button, slider, toggle, switchControl, tabs, lcd, panel } from '../ui/components.js';
import { glyph, GLYPHS } from '../ui/glyphs.js';
import { loadAndInspect, ROLES, MM_PER_UNIT } from '../three/inspect.js';

export function mountDebug({ app, stage, status, params }) {
  // ---------- right dock: component kit gallery ----------
  const kitLcd = lcd({ label: 'Tape length', text: '00:00  ▯▯▯▯▯▯▯▯▯▯  0%' });
  const kit = panel({ title: 'Chrome kit · components', children: [h('div', { class: 'stack' },
    h('div', { class: 'c-label' }, 'Buttons'),
    h('div', { class: 'row' },
      button({ label: 'Default' }), button({ label: 'Send', variant: 'blue', glyph: 'send' }),
      button({ label: 'Burn', variant: 'mint', glyph: 'burn' }), button({ label: 'Off', disabled: true }),
    ),
    h('div', { class: 'row' },
      button({ label: 'Small', size: 'sm' }), button({ label: 'Big', size: 'big', glyph: 'play' }),
      button({ label: 'Star', round: true, glyph: 'star' }), button({ label: 'Heart', round: true, glyph: 'heart' }),
    ),
    h('div', { class: 'c-label' }, 'Slider'),
    slider({ label: 'Brush size', min: 1, max: 64, value: 12, format: (v) => `${v}px`,
      onInput: (v) => kitLcd.set(`${String(Math.floor(v * 1.25)).padStart(2, '0')}:00  ${'▮'.repeat(Math.round(v / 6.4)).padEnd(10, '▯')}  ${Math.round((v / 64) * 100)}%`) }).el,
    h('div', { class: 'c-label' }, 'Toggles'),
    h('div', { class: 'row' }, toggle({ options: ['Fixed', 'Scroll'] }).el, switchControl({ label: 'Sparkle trail', value: true }).el),
    h('div', { class: 'c-label' }, 'Tabs'),
    tabs({ items: ['Front', 'Inside', 'Back', 'Spines', 'Disc', 'Under', 'Tray'].map((t) => ({ id: t, label: t })) }).el,
    h('div', { class: 'c-label' }, 'LCD readouts'),
    kitLcd.el,
    lcd({ label: 'Burn', text: '62:14', big: true, dark: true }).el,
    h('div', { class: 'c-label' }, 'Glyphs (original)'),
    h('div', { class: 'row' }, ...Object.keys(GLYPHS).map((n) => glyph(n, { size: 44, tint: n === 'send' ? 'blue' : n === 'burn' ? 'mint' : 'steel' }))),
  )] });
  app.append(h('aside', { class: 'dock dock--right' }, kit.el));

  // ---------- left dock: GLB inspector ----------
  const info = lcd({ label: 'Selected', text: 'click a part of the case' });
  const tree = lcd({ label: 'Hierarchy', dark: true });
  tree.el.querySelector('pre').classList.add('tree');
  const meshList = h('div', { class: 'mesh-list c-inset' });
  const tools = h('div', { class: 'stack' });
  const inspector = panel({ title: 'GLB inspector · case.glb', children: [h('div', { class: 'stack' }, tree.el, h('div', { class: 'c-label' }, 'Meshes'), meshList, info.el, tools)] });
  app.append(h('aside', { class: 'dock dock--left' }, inspector.el));

  const describe = (m) => {
    const { info: i } = m;
    return [
      i.name,
      i.role,
      `mat   ${i.material}`,
      `verts ${i.verts}   uv ${i.uvs.join(',') || 'NONE'}`,
      `size  ${i.sizeMM.join(' × ')} mm`,
    ].join('\n');
  };

  // ?debug&model=radio_cd_player.glb inspects another model from public/models
  const model = params?.get('model');
  loadAndInspect(stage, model ? `${import.meta.env.BASE_URL}models/${model}` : undefined).then((insp) => {
    status.set(`${insp.meshes.length} MESHES OK`);
    window.stage = stage; window.insp = insp; // for console poking
    tree.set(insp.lines.join('\n'));

    let solo = false;
    const choose = (m) => {
      insp.select(m?.object ?? null);
      info.set(m ? describe(m) : 'click a part of the case');
      meshList.querySelectorAll('.c-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.name === m?.info.name)));
      if (solo) insp.isolate(m?.object ?? null);
    };
    for (const m of insp.meshes) {
      const b = button({ label: m.info.name, size: 'sm', onClick: () => choose(m) });
      b.dataset.name = m.info.name;
      b.title = ROLES[m.info.name] ?? '';
      b.append(h('small', {}, m.info.material));
      meshList.append(b);
    }

    // click on the model to select (ignore drags used for orbiting)
    const canvas = stage.renderer.domElement;
    let down = null;
    canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
      const hit = insp.pick(e);
      choose(hit ? insp.meshes.find((m) => m.object === hit.object) : null);
      if (hit?.uv) console.log(`[pick] ${hit.object.name} uv=(${hit.uv.x.toFixed(3)}, ${hit.uv.y.toFixed(3)})`);
    });

    const lid = slider({ label: `Hinge test · lid angle (exported at ${insp.exportedOpenDeg.toFixed(0)}°)`, min: 0, max: 120, value: Math.round(insp.exportedOpenDeg),
      format: (v) => `${v}°`, onInput: (v) => { insp.setLidAngle(v); insp.refreshBox(); } });
    tools.append(
      insp.hasLid ? lid.el : '',
      h('div', { class: 'row' },
        switchControl({ label: 'Solo', onChange: (v) => { solo = v; insp.isolate(v ? insp.selected : null); } }).el,
        switchControl({ label: 'Wire', onChange: (v) => insp.setWireframe(v) }).el,
        switchControl({ label: 'Axes', onChange: (v) => { insp.axes.visible = v; } }).el,
      ),
      h('div', { class: 'c-label' }, `Scale: 1 unit ≈ ${MM_PER_UNIT.toFixed(1)} mm · blue line = hinge axis`),
    );
  }).catch((err) => {
    console.error(err);
    status.set('LOAD ERROR');
    info.set(String(err.message ?? err));
  });
}
