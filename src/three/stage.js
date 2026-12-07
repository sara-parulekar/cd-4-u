// Shared three.js stage: renderer, camera, environment, orbit controls, render loop.
// Performance rules from the brief live here: DPR capped at 2, render loop paused
// while the tab is hidden, resize handled with a ResizeObserver.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * RoomEnvironment (three's procedural studio) plus a few long, very bright strip lights.
 * The strips are what give clear plastic and chrome those crisp streak highlights
 * as the case turns. `tint` lets the playlist seed shift the reflections later.
 */
export function chromeEnvironment({ tint = 0xffffff } = {}) {
  const env = new RoomEnvironment();
  const strip = (w, h, intensity, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.rotation.set(...rot);
    env.add(m);
  };
  strip(0.5, 9, 7, [-4.2, 4, 3], [0, Math.PI / 2.6, 0.25]);   // tall strip, front-left
  strip(0.35, 9, 5, [4.6, 3, 1.5], [0, -Math.PI / 2.2, -0.2]); // tall strip, right
  strip(10, 0.4, 4, [0, 9.5, 2], [Math.PI / 2.1, 0, 0]);        // overhead bar
  strip(6, 0.25, 3, [0, -2, 6], [-0.2, 0, 0]);                  // low front kicker
  // a dark horizon band all the way round + a darker floor: chrome reads as chrome
  const band = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 1.1, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x15181c, side: THREE.BackSide }));
  band.position.y = -0.2;
  env.add(band);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7.5, 48), new THREE.MeshBasicMaterial({ color: 0x4a4f56 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.4;
  env.add(floor);
  // a soft bright sky disc overhead
  const sky = new THREE.Mesh(new THREE.CircleGeometry(5, 48),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(2.2), side: THREE.DoubleSide }));
  sky.rotation.x = Math.PI / 2;
  sky.position.y = 6.5;
  env.add(sky);
  return env;
}

export function createStage(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps printed colours truer than ACES
  renderer.toneMappingExposure = 1.0;
  container.append(renderer.domElement);
  renderer.domElement.style.touchAction = 'none'; // pointer events handle touch

  const scene = new THREE.Scene();

  // Environment map: built procedurally (no HDRI download), see chromeEnvironment() below.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(chromeEnvironment(), 0.03).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;

  // resize to container
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(container);
  resize();

  // render loop with per-frame callbacks; paused when the tab is hidden
  const callbacks = new Set();
  const timer = new THREE.Timer();
  const loop = (time) => {
    timer.update(time);
    const dt = Math.min(timer.getDelta(), 0.1);
    for (const cb of callbacks) cb(dt, timer.getElapsed());
    controls.update();
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(loop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) renderer.setAnimationLoop(null);
    else { timer.reset(); renderer.setAnimationLoop(loop); }
  });

  return {
    THREE, renderer, scene, camera, controls,
    onFrame(cb) { callbacks.add(cb); return () => callbacks.delete(cb); },
  };
}
