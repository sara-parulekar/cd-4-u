// A tiny tween runner. Every animation in the app is code: a duration, an easing curve,
// and an onUpdate(t) callback receiving eased progress 0→1. Tweens return Promises, so
// sequences read top-to-bottom with await.
//
// The runner is ticked from the three.js render loop (stage.onFrame), so everything pauses
// together when the tab is hidden, and `speed` can slow the whole thing down for checking easing.

export const ease = {
  linear: (t) => t,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outQuint: (t) => 1 - (1 - t) ** 5,
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  /** overshoots a little past 1 and settles; s controls how much */
  outBack: (t, s = 1.2) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2,
};

export const lerp = (a, b, t) => a + (b - a) * t;

export function createTweener() {
  const active = new Set();
  const api = {
    speed: 1,
    /** Advance all running tweens. Call once per frame with seconds elapsed. */
    update(dt) {
      for (const tw of [...active]) {
        tw.elapsed += dt * api.speed;
        const p = Math.min(tw.elapsed / tw.duration, 1);
        tw.onUpdate(tw.ease(p), p);
        if (p >= 1) { active.delete(tw); tw.resolve(); }
      }
    },
    /** Run a tween. duration in seconds. Resolves when finished. */
    tween({ duration, ease: e = ease.inOutCubic, onUpdate }) {
      return new Promise((resolve) => {
        if (duration <= 0) { onUpdate(1, 1); resolve(); return; }
        active.add({ duration, ease: e, onUpdate, elapsed: 0, resolve });
      });
    },
    /** Stop everything now (pending awaits resolve, so sequences can check whether to go on). */
    cancelAll() { for (const tw of [...active]) { active.delete(tw); tw.resolve(); } },
    /** Wait without animating anything. */
    wait(duration) { return api.tween({ duration, onUpdate: () => {} }); },
    get busy() { return active.size > 0; },
  };
  return api;
}
