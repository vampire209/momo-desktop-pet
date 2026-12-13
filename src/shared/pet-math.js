/*
 * PetMath — dependency-free motion helpers shared by the renderer and the
 * automated smoke tests. Exported as a CommonJS module in Node and attached
 * to `window.PetMath` in the browser/Electron renderer.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PetMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TAU = Math.PI * 2;

  function clamp(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function damp(current, target, smoothing, dt) {
    const t = 1 - Math.pow(clamp(smoothing, 0, 0.999999), Math.max(0, dt) * 60);
    return current + (target - current) * t;
  }

  function randomRange(min, max, random) {
    const r = typeof random === 'function' ? random() : Math.random();
    return min + (max - min) * r;
  }

  function pickWeighted(items, random) {
    if (!Array.isArray(items) || items.length === 0) return null;
    const r = typeof random === 'function' ? random() : Math.random();
    let total = 0;
    for (const item of items) total += Math.max(0, Number(item.weight) || 0);
    if (total <= 0) return items[0].value !== undefined ? items[0].value : items[0];
    let cursor = r * total;
    for (const item of items) {
      cursor -= Math.max(0, Number(item.weight) || 0);
      if (cursor <= 0) return item.value !== undefined ? item.value : item;
    }
    const last = items[items.length - 1];
    return last.value !== undefined ? last.value : last;
  }

  /**
   * Semi-implicit spring integrator. Steps are sub-divided so a long frame
   * (tab wake-up, GC pause) can never explode the simulation.
   */
  class Spring {
    constructor(value, options) {
      const opts = options || {};
      this.value = Number(value) || 0;
      this.velocity = Number(opts.velocity) || 0;
      this.target = this.value;
      this.stiffness = Number(opts.stiffness) || 180;
      this.damping = Number(opts.damping) || 17;
      this.mass = Number(opts.mass) || 1;
      this.epsilon = Number(opts.epsilon) || 0.0005;
    }

    setTarget(target) {
      this.target = Number(target) || 0;
      return this;
    }

    set(value) {
      this.value = Number(value) || 0;
      this.velocity = 0;
      return this;
    }

    kick(velocity) {
      this.velocity += Number(velocity) || 0;
      return this;
    }

    update(dt) {
      let remaining = clamp(dt, 0, 0.1);
      const maxStep = 1 / 240;
      while (remaining > 0) {
        const step = Math.min(maxStep, remaining);
        const force = (this.target - this.value) * this.stiffness;
        const damping = this.velocity * this.damping;
        const acceleration = (force - damping) / this.mass;
        this.velocity += acceleration * step;
        this.value += this.velocity * step;
        remaining -= step;
      }
      if (Math.abs(this.target - this.value) < this.epsilon && Math.abs(this.velocity) < this.epsilon) {
        this.value = this.target;
        this.velocity = 0;
      }
      return this.value;
    }
  }

  /**
   * Parabolic toss for the transparent desktop window. Position values are
   * top-left screen coordinates, `size` is the window size. Returns the new
   * body plus collision flags used by squash-and-stretch landing.
   */
  function stepBallistic(body, dt, bounds, options) {
    const opts = options || {};
    const gravity = opts.gravity === undefined ? 2400 : opts.gravity;
    const restitution = opts.restitution === undefined ? 0.62 : opts.restitution;
    const wallRestitution = opts.wallRestitution === undefined ? 0.72 : opts.wallRestitution;
    const width = Number(body.width) || 360;
    const height = Number(body.height) || 440;
    let x = Number(body.x) || 0;
    let y = Number(body.y) || 0;
    let vx = Number(body.vx) || 0;
    let vy = Number(body.vy) || 0;
    const step = Math.min(clamp(dt, 0, 0.05), 0.05);
    const floor = bounds.bottom - height;
    const right = bounds.right - width;
    let bouncedX = false;
    let bouncedFloor = false;
    let landed = false;

    vy += gravity * step;
    x += vx * step;
    y += vy * step;

    if (x < bounds.left) {
      x = bounds.left;
      vx = Math.abs(vx) * wallRestitution;
      bouncedX = true;
    } else if (x > right) {
      x = right;
      vx = -Math.abs(vx) * wallRestitution;
      bouncedX = true;
    }

    if (y < bounds.top) {
      y = bounds.top;
      vy = Math.abs(vy) * wallRestitution;
      bouncedFloor = true;
    }

    if (y > floor) {
      y = floor;
      if (Math.abs(vy) > 95) {
        vy = -Math.abs(vy) * restitution;
        bouncedFloor = true;
      } else {
        vy = 0;
        vx *= 0.82;
        landed = true;
      }
    }

    return {
      x,
      y,
      vx,
      vy,
      bouncedX,
      bouncedFloor,
      landed,
      impact: Math.abs(vy) + Math.abs(vx) * 0.2
    };
  }

  function degreesToRadians(degrees) {
    return (Number(degrees) || 0) * Math.PI / 180;
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const p = clamp(t, 0, 1) - 1;
    return 1 + c3 * p * p * p + c1 * p * p;
  }

  function fbmBlink(time) {
    return (Math.sin(time * 2.1) + Math.sin(time * 3.7 + 1.3) * 0.5 + 1.5) / 3;
  }

  return {
    TAU,
    clamp,
    lerp,
    damp,
    randomRange,
    pickWeighted,
    Spring,
    stepBallistic,
    degreesToRadians,
    easeOutBack,
    fbmBlink
  };
});
