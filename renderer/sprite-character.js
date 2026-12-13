/*
 * Momo — studio-grade transparent Q-version artwork with procedural 60fps
 * breathing, gaze tilt, hops, squash & stretch and drag physics.
 *
 * The PNG already contains her pink hair, cat-ear headband and strawberry pin,
 * so no vector accessory overlay is ever drawn on top of the artwork.
 */
(function () {
  'use strict';

  const SPRITE_VARIANTS = {
    idle: '../assets/sprites/momo_chibi.png',
    happy: '../assets/sprites/momo_happy.png',
    sleep: '../assets/sprites/momo_sleep.png',
    pout: '../assets/sprites/momo_pout.png'
  };
  const EXPRESSION_TO_VARIANT = {
    idle: 'idle',
    happy: 'happy',
    blush: 'happy',
    starry: 'happy',
    surprised: 'idle',
    sleep: 'sleep',
    pout: 'pout'
  };
  const SPRITE_URL = SPRITE_VARIANTS.idle;
  const EXPRESSIONS = ['idle', 'happy', 'blush', 'surprised', 'sleep', 'starry', 'pout'];
  const SIZE_FACTORS = { small: 0.82, medium: 0.93, large: 1.015 };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number(value) || 0));
  }

  class SpriteCharacter {
    constructor(host, image, options) {
      const opts = options || {};
      this.host = host;
      this.image = image;
      this.options = opts;
      this.character = 'momo';
      this.expression = 'idle';
      this.pose = 'idle';
      this.scale = 'medium';
      this.accessory = 'catEars';
      this.facing = 1;
      this.vibe = false;
      this.dragging = false;
      this.dragVelocity = 0;
      this.gazeX = 0;
      this.gazeY = 0;
      this.time = 0;
      this.lastFrame = 0;
      this.raf = null;
      this.active = false;
      this.destroyed = false;
      this.expressionTimer = null;
      this.action = null;
      this.actionUntil = 0;
      this.landUntil = 0;
      this.lastLook = { x: 0, y: 0 };
      this.loadedVariants = {};
      this.currentVariant = 'idle';

      const Spring = (window.PetMath && window.PetMath.Spring);
      const makeSpring = (value, stiffness, damping) => Spring
        ? new Spring(value, { stiffness, damping })
        : { value, velocity: 0, target: value, setTarget(v) { this.target = v; }, update() { this.value = this.target; }, kick(v) { this.velocity += v; } };

      this.springs = {
        tilt: makeSpring(0, 120, 15),
        bob: makeSpring(0, 150, 12),
        squash: makeSpring(0, 160, 9),
        pat: makeSpring(0, 180, 10),
        gazeX: makeSpring(0, 190, 22),
        gazeY: makeSpring(0, 190, 22)
      };
    }

    static async create(options) {
      const instance = new SpriteCharacter(options.host, options.image, options);
      await instance.load();
      return instance;
    }

    load() {
      if (!this.image) return Promise.reject(new Error('Momo sprite element is missing'));
      const src = new URL(SPRITE_URL, document.baseURI).href;
      return new Promise((resolve, reject) => {
        const succeed = () => {
          if (!this.image.naturalWidth || !this.image.naturalHeight) {
            reject(new Error('Momo sprite is empty'));
            return;
          }
          this.loadedVariants.idle = src;
          this.host.classList.add('sprite-ready');
          this.preloadVariants();
          resolve();
        };
        const fail = () => reject(new Error('Momo sprite failed to load'));
        this.image.addEventListener('load', succeed, { once: true });
        this.image.addEventListener('error', fail, { once: true });
        this.image.src = src;
        if (this.image.complete) {
          if (this.image.naturalWidth > 0) succeed();
          else if (this.image.src) fail();
        }
      });
    }

    setActive(active) {
      this.active = Boolean(active);
      if (this.active) {
        this.update(1 / 60);
        if (!this.raf) this.start();
      } else if (this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = null;
      }
    }

    start() {
      if (this.raf || this.destroyed) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        if (this.destroyed || !this.active) {
          this.raf = null;
          return;
        }
        const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
        this.lastFrame = now;
        this.update(dt);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    setCharacter(character) {
      // This renderer is the dedicated high-resolution Momo artwork.
      if (character === 'momo') this.character = 'momo';
    }

    preloadVariants() {
      for (const [key, rel] of Object.entries(SPRITE_VARIANTS)) {
        if (key === 'idle' || this.loadedVariants[key]) continue;
        const href = new URL(rel, document.baseURI).href;
        const pre = new Image();
        pre.onload = () => {
          if (this.destroyed || !pre.naturalWidth) return;
          this.loadedVariants[key] = href;
          this.applyVariantForExpression();
        };
        pre.onerror = () => {};
        pre.src = href;
      }
    }

    applyVariantForExpression() {
      if (!this.image) return;
      const desired = EXPRESSION_TO_VARIANT[this.expression] || 'idle';
      const nextKey = this.loadedVariants[desired] ? desired : 'idle';
      const nextSrc = this.loadedVariants[nextKey];
      if (nextSrc && this.currentVariant !== nextKey) {
        this.currentVariant = nextKey;
        this.image.src = nextSrc;
      }
    }

    setExpression(expression, options) {
      const opts = options || {};
      const next = EXPRESSIONS.includes(expression) ? expression : 'idle';
      this.expression = next;
      this.host.dataset.expression = next;
      this.applyVariantForExpression();
      if (this.expressionTimer) {
        clearTimeout(this.expressionTimer);
        this.expressionTimer = null;
      }
      if (opts.holdMs) {
        this.expressionTimer = setTimeout(() => {
          this.expressionTimer = null;
          this.setExpression(opts.fallback || 'idle');
        }, Math.max(250, Number(opts.holdMs) || 1600));
      }
    }

    setPose(pose) {
      this.pose = ['idle', 'walk', 'sit', 'drag', 'land'].includes(pose) ? pose : 'idle';
      this.dragging = this.pose === 'drag';
      if (this.pose === 'land') this.landUntil = performance.now() + 380;
    }

    setScale(scale) {
      if (SIZE_FACTORS[scale]) this.scale = scale;
    }

    setAccessory(accessory) {
      // Preserve the saved preference, but never draw vector overlays on the
      // finished studio artwork.
      this.accessory = accessory;
    }

    setFacing(direction) {
      this.facing = direction < 0 ? -1 : 1;
    }

    setGaze(x, y) {
      this.gazeX = clamp(x, -1, 1);
      this.gazeY = clamp(y, -1, 1);
    }

    setCursorFocus(clientX, clientY) {
      const rect = this.host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.gazeX = clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      this.gazeY = clamp(((clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      this.lastLook = { x: this.gazeX, y: this.gazeY };
    }

    pat() {
      this.springs.pat.kick(-7);
      this.springs.bob.kick(-42);
      this.springs.squash.kick(4.2);
    }

    land(force) {
      const impact = clamp(force || 1, 0.35, 1.8);
      this.springs.squash.kick(5.2 * impact);
      this.springs.bob.kick(92 * impact);
      this.pose = 'land';
      this.landUntil = performance.now() + 380;
    }

    setDragging(velocityX) {
      this.dragging = true;
      this.pose = 'drag';
      this.dragVelocity = clamp(velocityX, -1800, 1800);
    }

    clap(duration) {
      this.action = 'clap';
      this.actionUntil = performance.now() + (Number(duration) || 1400);
      this.springs.bob.kick(-24);
      this.springs.squash.kick(2.4);
    }

    wave(duration) {
      this.action = 'wave';
      this.actionUntil = performance.now() + (Number(duration) || 1600);
      this.springs.tilt.kick(-3);
    }

    setVibe(active) {
      this.vibe = Boolean(active);
      this.host.classList.toggle('vibe', this.vibe);
    }

    update(dt) {
      if (!this.image) return;
      const now = performance.now();
      this.time += dt;
      if (this.action && now > this.actionUntil) this.action = null;
      if (this.pose === 'land' && now > this.landUntil) this.pose = 'idle';

      const S = this.springs;
      S.gazeX.setTarget(this.gazeX * 1.35);
      S.gazeY.setTarget(this.gazeY);
      S.gazeX.update(dt);
      S.gazeY.update(dt);

      let targetTilt = Math.sin(this.time * 0.8) * 0.8 + S.gazeX.value * 1.8;
      let targetBob = Math.sin(this.time * 1.35) * 1.3;
      let targetSquash = 0;
      let extraY = 0;
      let extraScale = 1;

      if (this.pose === 'walk') {
        targetBob = -Math.abs(Math.sin(this.time * 8)) * 7.2;
        targetTilt += Math.sin(this.time * 8) * 2.4 * this.facing;
        extraScale = 1 + Math.sin(this.time * 16) * 0.008;
      } else if (this.pose === 'sit') {
        extraY = 10;
        targetBob = Math.sin(this.time * 1.1) * 1;
        targetTilt *= 0.6;
      } else if (this.pose === 'drag') {
        targetTilt = clamp(this.dragVelocity * 0.014, -14, 14) + Math.sin(this.time * 9) * 2;
        targetBob = -4 + Math.abs(Math.sin(this.time * 9)) * 2.2;
      } else if (this.pose === 'land') {
        extraY = 3;
        targetSquash = 1;
      }
      if (this.action === 'clap') {
        targetBob += -Math.abs(Math.sin(this.time * 12)) * 5;
        targetTilt += Math.sin(this.time * 7) * 1.8;
      } else if (this.action === 'wave') {
        targetTilt += Math.sin(this.time * 5.5) * 2.8 - 1.5;
      }
      if (this.vibe) {
        targetTilt += Math.sin(this.time * 3.4) * 2.2;
        targetBob += Math.sin(this.time * 3.4) * 2;
      }

      const pat = S.pat.value;
      targetTilt += Math.sin(this.time * 19) * pat * 1.3;
      targetBob += Math.sin(this.time * 23) * pat * 2;

      S.tilt.setTarget(targetTilt);
      S.bob.setTarget(targetBob);
      S.squash.setTarget(targetSquash);
      S.pat.setTarget(0);
      S.tilt.update(dt);
      S.bob.update(dt);
      S.squash.update(dt);
      S.pat.update(dt);

      const squash = S.squash.value;
      const baseScale = SIZE_FACTORS[this.scale] || 0.93;
      const breath = Math.sin(this.time * 1.65) * 0.008;
      const scaleX = baseScale * extraScale * (1 + breath + Math.max(0, squash) * 0.012);
      const scaleY = baseScale * extraScale * (1 - breath - Math.max(0, squash) * 0.016);
      const gazeShift = S.gazeX.value * 2.4;
      const look = S.gazeY.value * 1.2;
      const transform = [
        `translate(${gazeShift.toFixed(2)}px, ${(S.bob.value + extraY + look).toFixed(2)}px)`,
        `rotate(${S.tilt.value.toFixed(2)}deg)`,
        `scale(${(scaleX * this.facing).toFixed(4)}, ${scaleY.toFixed(4)})`
      ].join(' ');
      this.lastTransform = transform;
      this.image.style.transform = transform;
      this.image.style.transformOrigin = '50% 100%';
    }

    getDebugInfo() {
      return {
        renderer: 'sprite',
        asset: 'assets/sprites/momo_chibi.png',
        width: this.image ? this.image.naturalWidth : 0,
        height: this.image ? this.image.naturalHeight : 0,
        scale: this.scale,
        expression: this.expression,
        variant: this.currentVariant,
        variants: Object.keys(this.loadedVariants)
      };
    }

    destroy() {
      this.destroyed = true;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = null;
      if (this.expressionTimer) clearTimeout(this.expressionTimer);
      if (this.image) {
        this.image.style.transform = '';
        this.image.removeAttribute('src');
      }
    }
  }

  window.SpriteCharacter = SpriteCharacter;
})();
