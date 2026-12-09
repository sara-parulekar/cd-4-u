// Paint directly on the 3D case: raycast the pointer, read the UV of the hit, and feed
// canvas-pixel points to the painter. Clicking another surface selects it; dragging
// anywhere else orbits the camera as usual.
import * as THREE from 'three';

export function attachModelPainter({ stage, container, meshes, occluders, surfaces, painter, getSelected, onSelect, canPaint, paintAny, onActivate }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const canvas = stage.renderer.domElement;
  const targets = [...meshes.keys(), ...occluders];

  const cast = (e, list = targets) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, stage.camera);
    return raycaster.intersectObjects(list.filter(visibleInScene), false)[0] ?? null;
  };
  const surfaceIdOf = (hit) => (hit ? meshes.get(hit.object) ?? null : null);
  const toPx = (uv, s) => ({ x: uv.x * s.w, y: (1 - uv.y) * s.h });

  let painting = null; // { mesh, surface, pointerId }
  let down = null; // for click-to-select

  // capture phase on the container runs before OrbitControls sees the event
  container.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const hit = cast(e);
    const id = surfaceIdOf(hit);
    const s = id && surfaces.get(id);
    const any = s && id !== getSelected() && paintAny?.(); // overview: paint whichever surface is under the pointer
    if (any) onActivate?.(id);
    if (s && (id === getSelected() || any) && canPaint() && hit.uv && painter.begin(s, toPx(hit.uv, s))) {
      e.stopPropagation();
      e.preventDefault();
      painting = { mesh: hit.object, surface: s, pointerId: e.pointerId };
      container.setPointerCapture(e.pointerId);
      return;
    }
    down = { x: e.clientX, y: e.clientY, id };
  }, { capture: true });

  container.addEventListener('pointermove', (e) => {
    if (painting) {
      e.stopPropagation();
      const events = e.getCoalescedEvents?.() ?? [e];
      for (const ev of events.length ? events : [e]) {
        const hit = cast(ev, [painting.mesh]);
        if (hit?.uv) painter.move(toPx(hit.uv, painting.surface));
      }
      return;
    }
    if (e.buttons) return;
    // hover cursor: crosshair over the selected surface, pointer over other surfaces
    const id = surfaceIdOf(cast(e));
    canvas.style.cursor = id && (id === getSelected() || paintAny?.()) && canPaint() ? 'crosshair' : id ? 'pointer' : 'grab';
    canvas.dataset.over = id && (id === getSelected() || paintAny?.()) && canPaint() ? 'paint' : id ? 'pick' : '';
  }, { capture: true });

  const up = (e) => {
    if (painting) {
      e.stopPropagation();
      painter.end();
      container.releasePointerCapture?.(painting.pointerId);
      painting = null;
      return;
    }
    if (down && down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) onSelect(down.id);
    down = null;
  };
  container.addEventListener('pointerup', up, { capture: true });
  container.addEventListener('pointercancel', up, { capture: true });
}

function visibleInScene(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
