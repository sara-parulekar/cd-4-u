// Choreography for picking a surface: put the case in the right pose (lid open,
// disc out, disc flipped…) and glide the camera to look straight at that surface.
import * as THREE from 'three';
import { ease } from '../lib/tween.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Rig-space camera views. The lid at 115° puts its inside page around (−1.67, 0, 1.0), facing (0.91, 0, 0.42).
function views(rig) {
  const D = rig.discDock.position.clone().add(rig.ejectTarget); // where the ejected disc floats
  return {
    all: { pose: 'closed', cam: V(3.4, 1.7, 5.3), target: V(0, 0, 0) }, // the whole case, three-quarter view
    front: { pose: 'closed', cam: V(0, 0.35, 6.4), target: V(0, 0, 0) },
    inside: { pose: 'open', cam: V(2.4, 0.4, 3.4), target: V(-1.45, 0, 0.95) },
    back: { pose: 'closed', cam: V(0, 0.35, -6.4), target: V(0, 0, 0) },
    spineL: { pose: 'closed', cam: V(-4.4, 0.25, 0.35), target: V(-1, 0, 0) },
    spineR: { pose: 'closed', cam: V(4.4, 0.25, 0.35), target: V(1, 0, 0) },
    disc: { pose: 'ejected', flipped: false, hold: true, cam: D.clone().add(V(-0.2, 0.15, 4.8)), target: D.clone().add(V(-0.2, 0, 0)) },
    under: { pose: 'ejected', flipped: true, hold: true, cam: D.clone().add(V(-0.2, 0.15, 4.8)), target: D.clone().add(V(-0.2, 0, 0)) },
    tray: { pose: 'ejected', cam: V(0.9, 0.4, 6.4), target: V(0.9, 0, 0.3) },
  };
}

export function createFocus({ stage, rig }) {
  const V_ = views(rig);
  let token = 0;

  function moveCamera(cam, target, duration = 0.95) {
    const c0 = stage.camera.position.clone(), t0 = stage.controls.target.clone();
    // convert rig-space points to world (the rig may be floating)
    const c1 = rig.rig.localToWorld(cam.clone()), t1 = rig.rig.localToWorld(target.clone());
    return rig.tweener.tween({
      duration, ease: ease.inOutCubic,
      onUpdate: (k) => {
        stage.camera.position.lerpVectors(c0, c1, k);
        stage.controls.target.lerpVectors(t0, t1, k);
      },
    });
  }

  return async function focus(id) {
    const v = V_[id];
    if (!v) return;
    const my = ++token;
    rig.hold(!!v.hold);
    rig.ensure(v.pose, { flipped: !!v.flipped });
    // glide the camera while the case moves; disc views start a beat later so the disc leads
    if (v.pose === 'ejected' && id !== 'tray' && rig.state !== 'ejected') await rig.tweener.wait(0.9);
    if (my !== token) return;
    await moveCamera(v.cam, v.target, 1.3);
  };
}
