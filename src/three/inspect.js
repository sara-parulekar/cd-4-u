// Phase 1 debug view: load the GLB, log its structure, and let you click/isolate parts.
// Also includes a quick hinge sanity check (lid-angle slider) so we can confirm the
// pivot before building the real rig in Phase 2.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MODEL_URL = `${import.meta.env.BASE_URL}models/case.glb`;

// Disc is 1.870 units across in the file; a real CD is 120 mm → 1 unit ≈ 64.2 mm.
export const MM_PER_UNIT = 120 / 1.87;

// What each node actually is (names as three.js reports them: spaces become underscores)
//  (identified by geometry; the file's names are generic).
export const ROLES = {
  Case_Back_2: 'BASE group (parent of everything)',
  Object_4: 'TRAY — dark disc holder with centre rosette',
  Object_5: 'BASE shell — clear back wall',
  Object_6: 'HINGE BAR — dark strip on hinge edge',
  Object_7: 'UNUSED — tiny invisible quad (alpha 0)',
  Object_8: 'TRAY DETAIL — finger cut-outs + hub teeth',
  Case_Front_0: 'LID group (origin = hinge)',
  Object_10: 'LID — clear front cover shell',
  Object_11: 'FRONT INSERT — existing cover art plane',
  CD_1: 'DISC group',
  Object_13: 'DISC — data/label surface',
  Object_14: 'DISC HUB — clear centre ring',
};

export async function loadAndInspect(stage, url = MODEL_URL) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = gltf.scene;
  stage.scene.add(root);
  root.updateMatrixWorld(true);

  // ---- console report ----
  const meshes = [];
  const lines = [];
  console.groupCollapsed('%c[GLB] node hierarchy', 'font-weight:bold');
  root.traverse((o) => {
    let depth = 0; for (let p = o.parent; p && p !== root.parent; p = p.parent) depth++;
    const pad = '  '.repeat(depth);
    if (o.isMesh) {
      const box = new THREE.Box3().setFromObject(o);
      const size = box.getSize(new THREE.Vector3());
      const uvs = Object.keys(o.geometry.attributes).filter((k) => k.startsWith('uv'));
      const info = {
        name: o.name, role: ROLES[o.name] ?? '?', material: o.material.name,
        verts: o.geometry.attributes.position.count, uvs,
        sizeMM: size.toArray().map((v) => Math.round(v * MM_PER_UNIT)),
        min: box.min.toArray().map((v) => +v.toFixed(3)), max: box.max.toArray().map((v) => +v.toFixed(3)),
      };
      meshes.push({ object: o, info, box });
      console.log(`${pad}▣ ${o.name}`, info);
      lines.push(`${pad}${o.name}  ${o.material.name}`);
    } else {
      console.log(`${pad}○ ${o.name || '(unnamed)'}`);
      lines.push(`${pad}${o.name || '(group)'}`);
    }
  });
  console.groupEnd();
  console.table(meshes.map((m) => ({ ...m.info, uvs: m.info.uvs.join(',') || 'NONE', sizeMM: m.info.sizeMM.join('×') })));
  console.log('[GLB] materials', [...new Set(meshes.map((m) => m.object.material))].map((m) => ({
    name: m.name, color: '#' + m.color.getHexString(), metalness: m.metalness, roughness: m.roughness,
    opacity: m.opacity, transparent: m.transparent, map: !!m.map,
  })));

  // ---- hinge test (jewel case only: its lid group sits on the hinge) ----
  const lid = root.getObjectByName('Case_Front_0'); // three.js turns spaces in node names into underscores
  let setLidAngle = () => {}, exportedOpenDeg = 0, hingePoint = new THREE.Vector3();
  if (lid) {
    hingePoint = lid.getWorldPosition(new THREE.Vector3());
    const lidZ = new THREE.Vector3().setFromMatrixColumn(lid.matrixWorld, 2).normalize();
    exportedOpenDeg = THREE.MathUtils.radToDeg(Math.atan2(-lidZ.x, lidZ.z));
    const pivot = new THREE.Group();
    pivot.name = 'LidPivot (debug)';
    lid.parent.add(pivot);
    pivot.position.copy(lid.parent.worldToLocal(hingePoint.clone()));
    pivot.updateMatrixWorld(true);
    pivot.attach(lid);
    setLidAngle = (deg) => { pivot.rotation.y = THREE.MathUtils.degToRad(exportedOpenDeg - deg); };
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      hingePoint.clone().add(new THREE.Vector3(0, -1.4, 0)), hingePoint.clone().add(new THREE.Vector3(0, 1.4, 0)),
    ]);
    const hingeLine = new THREE.Line(axisGeo, new THREE.LineBasicMaterial({ color: 0x5fb4f0, depthTest: false }));
    hingeLine.renderOrder = 10;
    stage.scene.add(hingeLine);
  }

  // ---- helpers ----
  const sceneBox = new THREE.Box3().setFromObject(root);
  const center = sceneBox.getCenter(new THREE.Vector3());
  const radius = sceneBox.getSize(new THREE.Vector3()).length() / 2;
  stage.controls.target.copy(center);
  stage.camera.position.copy(center).add(new THREE.Vector3(radius * 1.6, radius * 0.6, radius * 1.4));
  stage.camera.near = radius / 100; stage.camera.far = radius * 50; stage.camera.updateProjectionMatrix();

  const axes = new THREE.AxesHelper(1);
  axes.visible = false;
  stage.scene.add(axes);
  const boxHelper = new THREE.Box3Helper(new THREE.Box3(), 0x2f7656);
  boxHelper.visible = false;
  stage.scene.add(boxHelper);

  // ---- picking ----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let selected = null;
  const select = (mesh) => {
    selected = mesh;
    if (mesh) { boxHelper.box.setFromObject(mesh); boxHelper.visible = true; }
    else boxHelper.visible = false;
  };
  const pick = (ev) => {
    const r = stage.renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, stage.camera);
    const hit = raycaster.intersectObjects(meshes.filter((m) => m.object.visible).map((m) => m.object), false)[0];
    return hit ?? null;
  };

  return {
    root, meshes, lines, hingePoint, exportedOpenDeg, setLidAngle, hasLid: !!lid, axes, pick, select,
    get selected() { return selected; },
    refreshBox() { if (selected) boxHelper.box.setFromObject(selected); },
    setWireframe(on) { for (const m of meshes) m.object.material.wireframe = on; },
    isolate(mesh) { for (const m of meshes) m.object.visible = !mesh || m.object === mesh; },
  };
}
