/*
 * Live2D Cubism 4 character renderer for Momo & Yuki.
 *
 * Primary renderer: PixiJS 6 + pixi-live2d-display Cubism 4 bundle.
 * Both official offline models are preloaded so character switching is instant.
 * If WebGL, PixiJS, the Cubism runtime or either model fails, `create()` rejects
 * and app.js cleanly continues with the hand-authored SVG fallback.
 */
(function () {
  'use strict';

  const EXPRESSIONS = ['idle', 'happy', 'blush', 'surprised', 'sleep', 'starry', 'pout'];
  const ACCESSORIES = ['catEars', 'ribbon', 'starClip', 'headphones'];
  const MODEL_DEFS = {
    yuki: {
      name: 'Rice',
      url: '../assets/live2d/Rice/Rice.model3.json',
      expressionPrefix: null,
      // Rice's source canvas is very wide with transparent effect margins.
      // Fit by height and shift the art left so her visible body is centred.
      fitMode: 'height',
      fitFactor: 1.287,
      offsetXRatio: -0.235,
      offsetY: 36
    },
    mao: {
      name: 'Mao',
      url: '../assets/live2d/Mao/Mao.model3.json',
      expressionPrefix: 'exp_',
      // Mao's source canvas is a tall portrait with transparent headroom.
      fitMode: 'contain',
      fitFactor: 1.287,
      offsetXRatio: 0,
      offsetY: 34
    }
  };

  const FIT_PROFILES = Object.fromEntries(Object.entries(MODEL_DEFS).map(([id, def]) => [id, {
    mode: def.fitMode,
    factor: def.fitFactor,
    offsetXRatio: def.offsetXRatio,
    offsetY: def.offsetY
  }]));

  const MAO_EXPRESSION_MAP = {
    idle: 'exp_01',
    happy: 'exp_02',
    blush: 'exp_06',
    surprised: 'exp_07',
    sleep: 'exp_03',
    starry: 'exp_04',
    pout: 'exp_08'
  };

  const MAO_OVERRIDES = {
    idle: {},
    happy: {},
    blush: {},
    surprised: {},
    sleep: { ParamEyeLOpen: 0, ParamEyeROpen: 0 },
    starry: {},
    pout: {}
  };

  // Rice has no .exp3 expression files; we drive her expressive eye, head and
  // magical-girl aura parameters directly, then layer fitting motions on top.
  // Rice's TapBody motions carry an elaborate magic-circle performance. Reset
  // every effect parameter after the motion has evaluated so the pet stays a
  // clean desktop companion instead of a clipped VFX demo.
  const RICE_EFFECT_DEFAULTS = {
    ParamMagicAOn: 0,
    ParamMagicALight: 0,
    ParamMagicARotation: 0,
    ParamMagicBMove: 0,
    ParamMagicBOn: 0,
    ParamMagicBRotation: 0,
    ParamMagicBX: 0,
    ParamMagicPowersA: 0,
    ParamMagicPowersBOn: 0,
    ParamMagicPowersBSize: 0,
    ParamMagicPowersBThicknesses: 0,
    ParamHandLightAOn: 0,
    ParamHandLightASize: 0,
    ParamHandLightBOn: 0,
    ParamHandLightBSize: 0,
    ParamCharge01On: 0,
    ParamCharge01: 0,
    ParamEffectAX: 0,
    ParamEffectAY: 0,
    ParamEffectBX: 0,
    ParamEffectBY: 0,
    ParamFlameOn: 0,
    ParamFlame: 0,
    ParamFlameShaking: 0,
    ParamFlameX: 0,
    ParamFlameY: 0
  };

  // Rice has no .exp3 expression files; eye shapes are gently parameterised
  // while her bundled TapBody/Idle motions supply the body language.
  const RICE_OVERRIDES = {
    idle: { ParamEyeLOpen: 1, ParamEyeROpen: 1 },
    happy: { ParamEyeLOpen: 0.56, ParamEyeROpen: 0.56 },
    blush: { ParamEyeLOpen: 0.78, ParamEyeROpen: 0.78 },
    surprised: { ParamEyeLOpen: 1, ParamEyeROpen: 1, ParamEyeBallY: 0.42 },
    sleep: { ParamEyeLOpen: 0, ParamEyeROpen: 0 },
    starry: { ParamEyeLOpen: 1, ParamEyeROpen: 1, ParamEyeBallY: 0.18 },
    pout: { ParamEyeLOpen: 0.56, ParamEyeROpen: 0.56 }
  };

  const SIZE_FACTORS = { small: 0.86, medium: 1, large: 1.08 };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number(value) || 0));
  }

  function expressionClass(expression) {
    return EXPRESSIONS.includes(expression) ? expression : 'idle';
  }

  function glInfo(app) {
    try {
      const gl = app && app.renderer && app.renderer.gl;
      if (!gl) return null;
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      if (debug) {
        return {
          renderer: gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
          vendor: gl.getParameter(debug.UNMASKED_VENDOR_WEBGL)
        };
      }
      return {
        renderer: gl.getParameter(gl.RENDERER),
        vendor: gl.getParameter(gl.VENDOR)
      };
    } catch (_error) {
      return null;
    }
  }

  function withTimeout(promise, ms, message) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(message || 'Live2D load timed out')), ms);
      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (error) => {
          clearTimeout(timer);
          reject(error);
        }
      );
    });
  }

  class Live2DCharacter {
    constructor(host, canvas, options) {
      const opts = options || {};
      this.host = host;
      this.canvas = canvas;
      this.loadingElement = opts.loadingElement || null;
      this.onFailure = typeof opts.onFailure === 'function' ? opts.onFailure : null;
      this.character = MODEL_DEFS[opts.character] ? opts.character : 'yuki';
      this.accessory = ACCESSORIES.includes(opts.accessory) ? opts.accessory : 'catEars';
      this.scale = SIZE_FACTORS[opts.scale] ? opts.scale : 'medium';
      this.expression = 'idle';
      this.pose = 'idle';
      this.facing = 1;
      this.active = true;
      this.dragVelocity = 0;
      this.destroyed = false;
      this.ready = false;
      this.failed = false;
      this.models = {};
      this.layouts = {};
      this.baseFit = {};
      this.parameterOverrides = {};
      this.activeModel = null;
      this.app = null;
      this.PIXI = null;
      this.Live2DModel = null;
      this.expressionTimer = null;
      this.idleTimer = null;
      this.lastMotionAt = 0;
      this.lastExpressionMotionAt = 0;
      this.lastTick = performance.now();
      this.time = 0;
      this.action = null;
      this.actionUntil = 0;
      this.vibe = false;
      this.accessoryFollow = null;
      this.headMotion = { x: 0, y: 0, z: 0 };
      this.width = Math.max(280, Math.round(opts.width || host.clientWidth || 380));
      this.height = Math.max(260, Math.round(opts.height || host.clientHeight || 322));
      this.springs = this.createSprings();
      this.onContextLost = (event) => {
        if (event && event.preventDefault) event.preventDefault();
        if (this.destroyed) return;
        this.fail('webgl-context-lost');
      };
      this.onWindowResize = () => this.resize();
      this.canvas.addEventListener('webglcontextlost', this.onContextLost, false);
      window.addEventListener('resize', this.onWindowResize, { passive: true });
    }

    createSprings() {
      const Spring = (window.PetMath && window.PetMath.Spring);
      if (!Spring) {
        return {
          tilt: { value: 0, velocity: 0, target: 0, update() {} },
          bob: { value: 0, velocity: 0, target: 0, update() {} },
          squash: { value: 0, velocity: 0, target: 0, update() {} },
          pat: { value: 0, velocity: 0, target: 0, update() {} }
        };
      }
      return {
        tilt: new Spring(0, { stiffness: 120, damping: 14 }),
        bob: new Spring(0, { stiffness: 130, damping: 13 }),
        squash: new Spring(0, { stiffness: 150, damping: 9 }),
        pat: new Spring(0, { stiffness: 170, damping: 10 })
      };
    }

    static async create(options) {
      const instance = new Live2DCharacter(options.host, options.canvas, options);
      await instance.init();
      return instance;
    }

    async init() {
      if (!window.PIXI || !window.PIXI.live2d || !window.PIXI.live2d.Live2DModel) {
        throw new Error('PIXI.live2d.Live2DModel is unavailable');
      }
      if (!window.Live2DCubismCore) throw new Error('Live2DCubismCore is unavailable');

      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
        probe.getContext('webgl', { failIfMajorPerformanceCaveat: false });
      if (!gl) throw new Error('WebGL is unavailable');
      try {
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      } catch (_error) {}

      this.PIXI = window.PIXI;
      this.Live2DModel = this.PIXI.live2d.Live2DModel;
      if (typeof this.Live2DModel.registerTicker === 'function' && this.PIXI.Ticker) {
        this.Live2DModel.registerTicker(this.PIXI.Ticker);
      }

      const resolution = Math.min(window.devicePixelRatio || 1, 2);
      try {
        this.app = new this.PIXI.Application({
          view: this.canvas,
          width: this.width,
          height: this.height,
          backgroundAlpha: 0,
          antialias: true,
          autoDensity: true,
          resolution,
          powerPreference: 'high-performance',
          clearBeforeRender: true
        });
        this.app.stage.eventMode = 'none';
        if (this.app.renderer && this.app.renderer.background) {
          this.app.renderer.background.alpha = 0;
        }

        const baseUrl = document.baseURI;
        const entries = Object.entries(MODEL_DEFS);
        const loaded = await Promise.all(entries.map(async ([id, def]) => {
          const url = new URL(def.url, baseUrl).href;
          const model = await withTimeout(
            this.Live2DModel.from(url, {
              autoInteract: false,
              autoUpdate: true,
              idleMotionGroup: 'Idle'
            }),
            16000,
            `Timed out loading ${def.name}`
          );
          model.interactive = false;
          model.visible = false;
          model.anchor.set(0.5, 0.96);
          model.internalModel.on('beforeModelUpdate', () => {
            if (this.activeModel === model && !this.destroyed) this.applyParameterOverrides();
          });
          this.app.stage.addChild(model);
          return [id, model];
        }));

        for (const [id, model] of loaded) {
          this.models[id] = model;
          this.measureModel(id, model);
        }
        if (!this.models[this.character]) throw new Error('The requested Live2D model is unavailable');
        const priority = this.PIXI.UPDATE_PRIORITY ? this.PIXI.UPDATE_PRIORITY.NORMAL : undefined;
        this.app.ticker.add(() => this.tick(), null, priority);
        this.ready = true;
        this.switchTo(this.character, { force: true });
        this.host.classList.add('live2d-ready');
        if (this.loadingElement) this.loadingElement.hidden = true;
        this.idleTimer = setInterval(() => {
          if (!this.destroyed && this.activeModel && performance.now() - this.lastMotionAt > 6500) {
            this.triggerMotion('Idle', true);
          }
        }, 7500);
        return this;
      } catch (error) {
        this.destroy();
        throw error;
      }
    }

    measureModel(id, model) {
      const internal = model.internalModel;
      const width = Number(internal.originalWidth) || Number(model.width) || 2;
      const height = Number(internal.originalHeight) || Number(model.height) || 2;
      const profile = FIT_PROFILES[id] || { mode: 'contain', factor: 0.84, offsetXRatio: 0 };
      this.baseFit[id] = this.computeFit(id, width, height);
      this.layouts[id] = {
        originalWidth: width,
        originalHeight: height,
        fit: this.baseFit[id],
        profile
      };
      this.applyLayout(id);
    }

    computeFit(id, originalWidth, originalHeight) {
      const profile = FIT_PROFILES[id] || { mode: 'contain', factor: 0.84 };
      const availableWidth = Math.max(180, this.width - 12);
      const availableHeight = Math.max(240, this.height - 12);
      const contain = Math.min(availableWidth / originalWidth, availableHeight / originalHeight);
      const byHeight = availableHeight / originalHeight;
      const base = profile.mode === 'height' ? byHeight : contain;
      return base * (profile.factor || 0.84);
    }

    applyLayout(id) {
      const model = this.models[id];
      const layout = this.layouts[id];
      if (!model || !layout) return;
      const factor = SIZE_FACTORS[this.scale] || 1;
      const scale = layout.fit * factor;
      const displayHeight = layout.originalHeight * scale;
      const profile = layout.profile || {};
      const baseX = this.width / 2 + this.width * (profile.offsetXRatio || 0);
      const baseY = this.height - 4 - displayHeight * 0.04 + (profile.offsetY || 0) * factor;
      layout.scaleValue = scale;
      layout.baseX = baseX;
      layout.baseY = baseY;
      model.scale.set(scale * this.facing, scale);
      model.rotation = 0;
      model.position.set(baseX, baseY);
    }

    resize() {
      if (this.destroyed || !this.app) return;
      const width = this.host.clientWidth || this.width;
      const height = this.host.clientHeight || this.height;
      if (!width || !height) return;
      if (width === this.width && height === this.height) return;
      this.width = width;
      this.height = height;
      this.app.renderer.resize(width, height);
      for (const id of Object.keys(this.models)) {
        const layout = this.layouts[id];
        if (!layout) continue;
        layout.fit = this.computeFit(id, layout.originalWidth, layout.originalHeight);
        this.applyLayout(id);
      }
    }

    switchTo(character, options) {
      const opts = options || {};
      if (!MODEL_DEFS[character]) character = 'yuki';
      if (!opts.force && character === this.character && this.activeModel) return;
      const next = this.models[character];
      if (!next) return;
      if (this.activeModel && this.activeModel !== next) {
        this.activeModel.visible = false;
        this.activeModel.autoUpdate = false;
      }
      this.character = character;
      this.activeModel = next;
      next.visible = true;
      next.autoUpdate = true;
      this.host.dataset.character = character;
      this.host.dataset.expression = this.expression;
      this.applyLayout(character);
      this.applyCurrentExpression();
      this.triggerMotion('Idle', true);
    }

    setActive(active) {
      this.active = Boolean(active);
      if (!this.app) return;
      if (this.active) {
        if (this.app.ticker) this.app.ticker.start();
        if (this.activeModel) this.activeModel.autoUpdate = true;
      } else {
        if (this.app.ticker) this.app.ticker.stop();
        if (this.activeModel) this.activeModel.autoUpdate = false;
      }
    }

    setCharacter(character) {
      if (!MODEL_DEFS[character] || character === this.character) return;
      this.switchTo(character);
      this.triggerMotion('TapBody');
    }

    setScale(size) {
      if (!SIZE_FACTORS[size] && size !== 'medium') return;
      this.scale = SIZE_FACTORS[size] ? size : 'medium';
      for (const id of Object.keys(this.models)) this.applyLayout(id);
    }

    setAccessory(accessory) {
      // Accessory preferences are retained for data compatibility, but no
      // vector art is ever layered over the official Live2D models.
      if (ACCESSORIES.includes(accessory)) this.accessory = accessory;
    }

    setFacing(direction) {
      this.facing = direction < 0 ? -1 : 1;
      if (this.activeModel) this.applyLayout(this.character);
    }

    setGaze(x, y) {
      if (!this.activeModel) return;
      const nx = clamp(x, -1, 1) * 0.88;
      const ny = clamp(-y, -1, 1) * 0.88;
      try {
        this.activeModel.internalModel.focusController.focus(nx, ny);
        this.lastFocus = { x: nx, y: ny };
      } catch (_error) {}
    }

    /**
     * Feeds the real desktop cursor position into Live2D's model.focus().
     * Coordinates are canvas-local CSS pixels; Pixi/live2d handles the rest.
     * A normalized follow-up makes the eye/head sweep cover the whole desktop
     * rather than only the model's radial hit region.
     */
    setCursorFocus(clientX, clientY) {
      if (!this.activeModel) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      try {
        this.activeModel.focus(x, y);
      } catch (_error) {}
      const nx = clamp((x / Math.max(1, rect.width)) * 2 - 1, -1, 1) * 0.88;
      const ny = clamp((y / Math.max(1, rect.height)) * 2 - 1, -1, 1) * 0.88;
      try {
        this.activeModel.internalModel.focusController.focus(nx, -ny);
        this.lastFocus = { x: nx, y: ny };
      } catch (_error) {}
    }

    setExpression(expression, options) {
      const opts = options || {};
      const next = expressionClass(expression);
      this.expression = next;
      this.host.dataset.expression = next;
      if (this.expressionTimer) {
        clearTimeout(this.expressionTimer);
        this.expressionTimer = null;
      }
      this.applyCurrentExpression();
      if (next !== 'idle' && next !== 'sleep') this.triggerExpressionMotion();
      if (opts.holdMs) {
        this.expressionTimer = setTimeout(() => {
          this.expressionTimer = null;
          this.setExpression(opts.fallback || 'idle');
        }, Math.max(250, Number(opts.holdMs) || 1600));
      }
    }

    applyCurrentExpression() {
      if (!this.activeModel) return;
      const character = this.character;
      const expr = expressionClass(this.expression);
      this.host.dataset.expression = expr;
      if (character === 'mao') {
        this.parameterOverrides = Object.assign({}, MAO_OVERRIDES[expr] || {});
        const expressionName = MAO_EXPRESSION_MAP[expr] || 'exp_01';
        try {
          const result = this.activeModel.expression(expressionName);
          if (result && typeof result.catch === 'function') result.catch(() => {});
        } catch (_error) {}
      } else {
        this.parameterOverrides = Object.assign(
          {},
          RICE_EFFECT_DEFAULTS,
          RICE_OVERRIDES[expr] || {}
        );
      }
    }

    triggerExpressionMotion() {
      const now = performance.now();
      if (now - this.lastExpressionMotionAt < 900) return;
      this.lastExpressionMotionAt = now;
      this.triggerMotion('TapBody');
    }

    triggerMotion(group, force) {
      if (!this.activeModel || this.destroyed) return;
      const now = performance.now();
      if (!force && now - this.lastMotionAt < 700) return;
      this.lastMotionAt = now;
      const model = this.activeModel;
      try {
        const result = model.motion(group);
        if (result && typeof result.catch === 'function') result.catch(() => {});
      } catch (_error) {}
      // Some Live2D motion states reset the expression when they start. Put
      // the current expression back once the motion has actually begun.
      setTimeout(() => {
        if (!this.destroyed && this.activeModel === model) this.applyCurrentExpression();
      }, 80);
    }

    applyParameterOverrides() {
      if (!this.activeModel || this.destroyed) return;
      const core = this.activeModel.internalModel && this.activeModel.internalModel.coreModel;
      if (!core) return;
      for (const [id, value] of Object.entries(this.parameterOverrides)) {
        try {
          core.setParameterValueById(id, value);
        } catch (_error) {}
      }
    }

    setPose(pose) {
      this.pose = ['idle', 'walk', 'sit', 'drag', 'land'].includes(pose) ? pose : 'idle';
      if (this.pose === 'drag') this.triggerMotion('TapBody');
    }

    setDragging(velocityX) {
      this.dragVelocity = clamp(velocityX, -1800, 1800);
      if (this.pose !== 'drag') {
        this.pose = 'drag';
        this.triggerMotion('TapBody');
      }
    }

    pat() {
      this.springs.pat.kick(-6);
      this.springs.bob.kick(-38);
      this.springs.squash.kick(3.4);
      this.triggerMotion('TapBody', true);
    }

    land(force) {
      const impact = clamp(force || 1, 0.4, 1.8);
      this.springs.squash.kick(4.2 * impact);
      this.springs.bob.kick(88 * impact);
      this.triggerMotion('TapBody', true);
      if (this.pose !== 'drag') this.pose = 'land';
      setTimeout(() => {
        if (!this.destroyed && this.pose === 'land') this.pose = 'idle';
      }, 380);
    }

    clap(duration) {
      this.action = 'clap';
      this.actionUntil = performance.now() + (Number(duration) || 1500);
      this.triggerMotion('TapBody', true);
    }

    wave(duration) {
      this.action = 'wave';
      this.actionUntil = performance.now() + (Number(duration) || 1600);
      this.triggerMotion('TapBody', true);
    }

    setVibe(active) {
      this.vibe = Boolean(active);
      this.host.classList.toggle('vibe', this.vibe);
      if (this.vibe) this.triggerMotion('TapBody');
    }

    tick() {
      if (this.destroyed || !this.ready || !this.activeModel) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTick) / 1000));
      this.lastTick = now;
      this.time += dt;
      if (this.action && now > this.actionUntil) this.action = null;
      if (this.pose === 'land' && now > (this._landUntil || 0)) this.pose = 'idle';

      const springs = this.springs;
      let targetTilt = Math.sin(this.time * 0.8) * 1.2;
      let targetBob = Math.sin(this.time * 1.6) * 1.8;
      let targetSquash = 0;
      let extraY = 0;

      if (this.pose === 'walk') {
        targetBob = -Math.abs(Math.sin(this.time * 7)) * 5.2;
        targetTilt = Math.sin(this.time * 7) * 2.2 * this.facing;
      } else if (this.pose === 'sit') {
        extraY = 9;
        targetBob = Math.sin(this.time * 1.2) * 1.2;
        targetTilt = Math.sin(this.time * 0.9) * 1.5;
      } else if (this.pose === 'drag') {
        targetTilt = clamp(this.dragVelocity * 0.012, -12, 12) + Math.sin(this.time * 8.2) * 2;
        targetBob = -4 + Math.abs(Math.sin(this.time * 8.2)) * 2.5;
      }
      if (this.action === 'clap') {
        targetTilt += Math.sin(this.time * 9) * 2;
        targetBob += Math.abs(Math.sin(this.time * 9)) * -4;
      } else if (this.action === 'wave') {
        targetTilt += Math.sin(this.time * 5.5) * 3;
      }
      if (this.vibe) {
        targetTilt += Math.sin(this.time * 3.1) * 2.8;
        targetBob += Math.sin(this.time * 3.1) * 2;
      }

      const patEnergy = springs.pat.value;
      targetTilt += Math.sin(this.time * 20) * patEnergy * 1.5;
      targetBob += Math.sin(this.time * 24) * patEnergy * 2.5;

      springs.tilt.setTarget(targetTilt);
      springs.bob.setTarget(targetBob);
      springs.squash.setTarget(targetSquash);
      springs.pat.setTarget(0);
      springs.tilt.update(dt);
      springs.bob.update(dt);
      springs.squash.update(dt);
      springs.pat.update(dt);

      const layout = this.layouts[this.character];
      const model = this.activeModel;
      if (!layout || !model) return;
      const squash = springs.squash.value;
      const scale = layout.fit * (SIZE_FACTORS[this.scale] || 1);
      const sx = scale * this.facing * (1 + Math.max(0, squash) * 0.012);
      const sy = scale * (1 - Math.max(0, squash) * 0.014);
      model.scale.set(sx, sy);
      model.rotation = (springs.tilt.value * Math.PI) / 180;
      model.position.set(layout.baseX, layout.baseY + extraY + springs.bob.value);
    }

    refreshAccessoryPosition() {
      if (!this.accessoryFollow || !this.activeModel) return;
      const core = this.activeModel.internalModel && this.activeModel.internalModel.coreModel;
      let angleX = 0;
      let angleY = 0;
      let angleZ = 0;
      try {
        if (core) {
          angleX = Number(core.getParameterValueById('ParamAngleX')) || 0;
          angleY = Number(core.getParameterValueById('ParamAngleY')) || 0;
          angleZ = Number(core.getParameterValueById('ParamAngleZ')) || 0;
        }
      } catch (_error) {}
      this.headMotion.x = angleX * 0.6;
      this.headMotion.y = -angleY * 0.35;
      this.headMotion.z = angleZ * 0.12;
      this.accessoryFollow.setAttribute(
        'transform',
        `translate(${this.headMotion.x.toFixed(2)} ${this.headMotion.y.toFixed(2)}) rotate(${this.headMotion.z.toFixed(2)} 190 150)`
      );
    }

    accessoryTheme() {
      return (window.ChibiThemes && window.ChibiThemes[this.character]) || {
        line: '#5b394b',
        lineSoft: '#956079',
        hairGloss: '#ffffff',
        hairBase: '#ef6ba3',
        hairMid: '#ffadd1',
        bow: '#d93c71',
        bowLight: '#ff8eaf',
        gold: '#ffd873',
        goldLine: '#c98a25',
        accent: '#ff7fae',
        outfit: '#fff7ee',
        outfitDeep: '#c95d82'
      };
    }

    buildAccessoryOverlay() {
      if (!this.accessoryHost) return;
      const t = this.accessoryTheme();
      const p = this.character === 'yuki' ? 'y' : 'm';
      this.accessoryHost.innerHTML = `
        <svg viewBox="0 0 380 456" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="live-acc-fur-${p}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${t.hairGloss}"/>
              <stop offset="48%" stop-color="${t.hairMid}"/>
              <stop offset="100%" stop-color="${t.hairBase}"/>
            </linearGradient>
            <linearGradient id="live-acc-bow-${p}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${t.bowLight}"/>
              <stop offset="55%" stop-color="${t.bow}"/>
              <stop offset="100%" stop-color="${t.outfitDeep}"/>
            </linearGradient>
            <linearGradient id="live-acc-gold-${p}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#fff8c9"/>
              <stop offset="55%" stop-color="${t.gold}"/>
              <stop offset="100%" stop-color="${t.goldLine}"/>
            </linearGradient>
          </defs>
          <g class="live-acc-offset">
          <g class="live-acc-follow">
            <g class="live-acc live-acc-catEars">
              <path d="M128 100 C123 78 129 55 145 42 C159 57 168 77 169 97 C158 88 141 89 128 100 Z" fill="url(#live-acc-fur-${p})" stroke="${t.line}" stroke-width="2.6" stroke-linejoin="round"/>
              <path d="M137 89 C134 72 138 59 145 49 C152 61 158 74 159 87 C152 83 145 84 137 89 Z" fill="${t.blush || t.bowLight}" opacity=".58"/>
              <path d="M252 100 C257 78 251 55 235 42 C221 57 212 77 211 97 C222 88 239 89 252 100 Z" fill="url(#live-acc-fur-${p})" stroke="${t.line}" stroke-width="2.6" stroke-linejoin="round"/>
              <path d="M243 89 C246 72 242 59 235 49 C228 61 222 74 221 87 C228 83 235 84 243 89 Z" fill="${t.blush || t.bowLight}" opacity=".58"/>
              <path d="M122 102 C150 78 230 78 258 102" fill="none" stroke="${t.line}" stroke-width="6" stroke-linecap="round" opacity=".78"/>
              <path d="M122 102 C150 78 230 78 258 102" fill="none" stroke="${t.hairGloss}" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>
              <path d="M146 49 C150 59 154 70 155 81 M234 49 C230 59 226 70 225 81" fill="none" stroke="${t.hairGloss}" stroke-width="1.4" opacity=".65" stroke-linecap="round"/>
            </g>
            <g class="live-acc live-acc-ribbon">
              <g transform="translate(274 102) rotate(13)">
                <path d="M0 0 C-22 -16 -37 -5 -32 9 C-27 21 -11 17 -2 7 Z" fill="url(#live-acc-bow-${p})" stroke="${t.line}" stroke-width="1.8"/>
                <path d="M3 0 C25 -16 40 -5 35 9 C30 21 14 17 5 7 Z" fill="url(#live-acc-bow-${p})" stroke="${t.line}" stroke-width="1.8"/>
                <path d="M-2 6 C-9 17 -16 23 -24 26 L-15 10 Z" fill="${t.bow}" stroke="${t.line}" stroke-width="1.2"/>
                <path d="M3 6 C10 17 17 23 25 26 L16 10 Z" fill="${t.bow}" stroke="${t.line}" stroke-width="1.2"/>
                <circle cx="1" cy="4" r="4.7" fill="${t.bowLight}" stroke="${t.line}" stroke-width="1.4"/>
                <path d="M-18 -4 C-13 -2 -8 1 -4 4 M20 -4 C15 -2 10 1 6 4" fill="none" stroke="${t.hairGloss}" stroke-width="1.3" opacity=".65" stroke-linecap="round"/>
              </g>
            </g>
            <g class="live-acc live-acc-starClip">
              <g transform="translate(277 83) rotate(16)">
                <path d="${starPath(0, 0, 14, 4.6)}" fill="url(#live-acc-gold-${p})" stroke="${t.goldLine}" stroke-width="1.4"/>
                <circle cx="0" cy="0" r="2.8" fill="#fffceb"/>
              </g>
              <g transform="translate(294 98) rotate(-8) scale(.62)">
                <path d="${starPath(0, 0, 14, 4.6)}" fill="url(#live-acc-gold-${p})" stroke="${t.goldLine}" stroke-width="1.4"/>
              </g>
              <g transform="translate(257 67) rotate(-22) scale(.44)">
                <path d="${starPath(0, 0, 14, 4.6)}" fill="url(#live-acc-gold-${p})" stroke="${t.goldLine}" stroke-width="1.4"/>
              </g>
            </g>
            <g class="live-acc live-acc-headphones">
              <path d="M138 118 C126 62 154 40 190 40 C226 40 254 62 242 118" fill="none" stroke="${t.line}" stroke-width="9" stroke-linecap="round"/>
              <path d="M138 118 C126 62 154 40 190 40 C226 40 254 62 242 118" fill="none" stroke="${t.hairBase}" stroke-width="5.2" stroke-linecap="round" opacity=".92"/>
              <path d="M149 81 C157 56 170 48 185 47" fill="none" stroke="${t.hairGloss}" stroke-width="1.8" stroke-linecap="round" opacity=".72"/>
              <g transform="translate(138 124) rotate(-6)">
                <rect x="-13" y="-19" width="26" height="41" rx="12" fill="${t.hairBase}" stroke="${t.line}" stroke-width="2.2"/>
                <rect x="-7" y="-12" width="14" height="27" rx="7" fill="${t.outfit}" stroke="${t.outfitDeep}" stroke-width="1.3"/>
                <path d="${starPath(0, 1.5, 5, 1.5)}" fill="${t.gold}" stroke="${t.goldLine}" stroke-width=".7"/>
              </g>
              <g transform="translate(242 124) rotate(6)">
                <rect x="-13" y="-19" width="26" height="41" rx="12" fill="${t.hairBase}" stroke="${t.line}" stroke-width="2.2"/>
                <rect x="-7" y="-12" width="14" height="27" rx="7" fill="${t.outfit}" stroke="${t.outfitDeep}" stroke-width="1.3"/>
                <path d="${starPath(0, 1.5, 5, 1.5)}" fill="${t.gold}" stroke="${t.goldLine}" stroke-width=".7"/>
              </g>
            </g>
          </g>
          </g>
        </svg>`;
      this.accessoryFollow = this.accessoryHost.querySelector('.live-acc-follow');
      this.accessoryOffset = this.accessoryHost.querySelector('.live-acc-offset');
      const profile = FIT_PROFILES[this.character] || {};
      if (this.accessoryOffset) {
        const sizeFactor = SIZE_FACTORS[this.scale] || 1;
        const s = (Number(profile.accessoryScale) || 1) * sizeFactor;
        const dy = (Number(profile.accessoryOffsetY) || 0) * sizeFactor;
        this.accessoryOffset.setAttribute(
          'transform',
          `translate(190 150) translate(0 ${dy.toFixed(2)}) scale(${s.toFixed(3)}) translate(-190 -150)`
        );
      }
      ACCESSORIES.forEach((name) => this.host.classList.remove('acc-' + name));
      this.host.classList.add('acc-' + this.accessory);
      this.refreshAccessoryPosition();
    }

    fail(reason) {
      if (this.failed || this.destroyed) return;
      this.failed = true;
      console.warn('[Momo] Live2D unavailable, switching to SVG fallback:', reason);
      if (this.onFailure) {
        try {
          this.onFailure(reason);
        } catch (error) {
          console.warn('[Momo] Live2D fallback callback failed:', error && error.message);
        }
      }
    }

    getDebugInfo() {
      return {
        renderer: 'live2d',
        library: window.PIXI && window.PIXI.live2d ? 'pixi-live2d-display' : 'none',
        pixi: window.PIXI ? window.PIXI.VERSION : null,
        models: Object.fromEntries(Object.keys(MODEL_DEFS).map((id) => [id, Boolean(this.models[id])])),
        sizes: Object.fromEntries(Object.entries(this.layouts).map(([id, layout]) => [id, {
          originalWidth: layout.originalWidth,
          originalHeight: layout.originalHeight,
          fit: Number(layout.fit.toFixed(4))
        }])),
        current: this.character,
        gl: glInfo(this.app)
      };
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      if (this.expressionTimer) clearTimeout(this.expressionTimer);
      if (this.idleTimer) clearInterval(this.idleTimer);
      window.removeEventListener('resize', this.onWindowResize);
      this.canvas.removeEventListener('webglcontextlost', this.onContextLost, false);
      for (const model of Object.values(this.models)) {
        try {
          model.destroy();
        } catch (_error) {}
      }
      this.models = {};
      try {
        if (this.app) this.app.destroy(true, { children: true, texture: false, baseTexture: false });
      } catch (_error) {}
      this.app = null;
      this.activeModel = null;
    }
  }

  function starPath(cx, cy, outer, inner) {
    const o = Number(outer) || 10;
    const i = inner === undefined ? o * 0.3 : Number(inner);
    return [
      'M', cx, cy - o,
      'Q', cx + i, cy - i, cx + o, cy,
      'Q', cx + i, cy + i, cx, cy + o,
      'Q', cx - i, cy + i, cx - o, cy,
      'Q', cx - i, cy - i, cx, cy - o,
      'Z'
    ].join(' ');
  }

  window.Live2DCharacter = Live2DCharacter;
  window.Live2DModels = MODEL_DEFS;
})();
