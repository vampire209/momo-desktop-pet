/*
 * Live2D Cubism 4/5 character renderer for Yuki (Rice) & Mao.
 *
 * Primary renderer: PixiJS 6 + pixi-live2d-display Cubism 4 bundle.
 * Models load lazily per character so starting on Momo avoids WebGL completely,
 * and a broken/missing model only affects that character instead of breaking all.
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

  // Reset Rice's magic-circle VFX parameters after motions evaluate so the pet
  // stays a crisp, unclipped desktop companion.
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

  // Leave idle empty so Rice's native EyeBlink group handles natural blinking.
  const RICE_OVERRIDES = {
    idle: {},
    happy: { ParamEyeLOpen: 0.56, ParamEyeROpen: 0.56 },
    blush: { ParamEyeLOpen: 0.78, ParamEyeROpen: 0.78 },
    surprised: { ParamEyeLOpen: 1, ParamEyeROpen: 1, ParamEyeBallY: 0.42 },
    sleep: { ParamEyeLOpen: 0, ParamEyeROpen: 0 },
    starry: { ParamEyeLOpen: 1, ParamEyeROpen: 1, ParamEyeBallY: 0.18 },
    pout: { ParamEyeLOpen: 0.56, ParamEyeROpen: 0.56 }
  };

  const SIZE_FACTORS = { small: 0.86, medium: 1, large: 1.08 };

  function clamp(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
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

  function destroyModelSafe(model) {
    if (!model) return;
    try {
      model.autoUpdate = false;
    } catch (_error) {}
    try {
      if (model.parent) model.parent.removeChild(model);
    } catch (_error) {}
    try {
      model.destroy({ children: true, texture: true, baseTexture: true });
    } catch (_error) {
      try {
        model.destroy();
      } catch (_err) {}
    }
  }

  function withTimeout(promise, ms, message, onLateResolve) {
    let settled = false;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error(message || 'Live2D load timed out'));
      }, ms);
      promise.then(
        (value) => {
          clearTimeout(timer);
          if (settled) {
            if (typeof onLateResolve === 'function') onLateResolve(value);
            return;
          }
          settled = true;
          resolve(value);
        },
        (error) => {
          clearTimeout(timer);
          if (settled) return;
          settled = true;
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
      this.active = opts.active !== false;
      this.dragVelocity = 0;
      this.destroyed = false;
      this.ready = false;
      this.failed = false;
      this.models = {};
      this.loadingPromises = {};
      this.failedModels = {};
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
      this._landUntil = 0;
      this.vibe = false;
      this.resolution = Math.min(window.devicePixelRatio || 1, 2);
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
          tilt: { value: 0, velocity: 0, target: 0, setTarget() {}, update() {}, kick() {} },
          bob: { value: 0, velocity: 0, target: 0, setTarget() {}, update() {}, kick() {} },
          squash: { value: 0, velocity: 0, target: 0, setTarget() {}, update() {}, kick() {} },
          pat: { value: 0, velocity: 0, target: 0, setTarget() {}, update() {}, kick() {} }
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

      this.resolution = Math.min(window.devicePixelRatio || 1, 2);
      try {
        this.app = new this.PIXI.Application({
          view: this.canvas,
          width: this.width,
          height: this.height,
          backgroundAlpha: 0,
          antialias: true,
          autoDensity: true,
          resolution: this.resolution,
          powerPreference: 'default',
          clearBeforeRender: true
        });
        this.app.stage.eventMode = 'none';
        if (this.app.renderer && this.app.renderer.background) {
          this.app.renderer.background.alpha = 0;
        }

        const priority = this.PIXI.UPDATE_PRIORITY ? this.PIXI.UPDATE_PRIORITY.NORMAL : undefined;
        this.app.ticker.add(() => this.tick(), null, priority);

        // Load only the requested character first so startup is fast and isolated.
        await this.ensureModel(this.character);
        if (this.destroyed) return this;

        this.ready = true;
        this.switchTo(this.character, { force: true });
        this.host.classList.add('live2d-ready');
        if (this.loadingElement) this.loadingElement.hidden = true;
        if (!this.active) this.setActive(false);

        this.idleTimer = setInterval(() => {
          if (!this.destroyed && this.active && this.activeModel && performance.now() - this.lastMotionAt > 6500) {
            this.triggerMotion('Idle', true);
          }
        }, 7500);
        return this;
      } catch (error) {
        this.destroy();
        throw error;
      }
    }

    async ensureModel(id) {
      if (!MODEL_DEFS[id]) throw new Error(`Unknown Live2D character: ${id}`);
      if (this.destroyed || !this.app) throw new Error('Live2D renderer is destroyed');
      if (this.models[id]) return this.models[id];
      if (this.loadingPromises[id]) return this.loadingPromises[id];

      const def = MODEL_DEFS[id];
      const url = new URL(def.url, document.baseURI).href;
      if (this.loadingElement && this.active) this.loadingElement.hidden = false;

      const promise = (async () => {
        try {
          const model = await withTimeout(
            this.Live2DModel.from(url, {
              autoInteract: false,
              autoUpdate: false,
              idleMotionGroup: 'Idle'
            }),
            16000,
            `Timed out loading ${def.name}`,
            (lateModel) => destroyModelSafe(lateModel)
          );
          if (this.destroyed || !this.app) {
            destroyModelSafe(model);
            throw new Error('Live2D renderer destroyed during model load');
          }
          model.interactive = false;
          model.visible = false;
          model.autoUpdate = false;
          model.anchor.set(0.5, 0.96);
          model.internalModel.on('beforeModelUpdate', () => {
            if (this.activeModel === model && !this.destroyed) this.applyParameterOverrides();
          });
          this.app.stage.addChild(model);
          this.models[id] = model;
          delete this.failedModels[id];
          this.measureModel(id, model);
          return model;
        } catch (error) {
          this.failedModels[id] = error && error.message ? error.message : String(error);
          throw error;
        } finally {
          delete this.loadingPromises[id];
          if (this.loadingElement && !Object.keys(this.loadingPromises).length) {
            this.loadingElement.hidden = true;
          }
        }
      })();

      this.loadingPromises[id] = promise;
      return promise;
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

    resize(forceResolution) {
      if (this.destroyed || !this.app) return;
      const width = this.host.clientWidth || this.width;
      const height = this.host.clientHeight || this.height;
      const nextRes = Math.min(window.devicePixelRatio || 1, 2);
      if (!width || !height) return;
      const sizeChanged = width !== this.width || height !== this.height;
      const resChanged = forceResolution || Math.abs(nextRes - this.resolution) > 0.01;
      if (!sizeChanged && !resChanged) return;
      this.width = width;
      this.height = height;
      this.resolution = nextRes;
      if (resChanged && this.app.renderer) {
        this.app.renderer.resolution = nextRes;
      }
      this.app.renderer.resize(width, height);
      for (const id of Object.keys(this.models)) {
        const layout = this.layouts[id];
        if (!layout) continue;
        layout.fit = this.computeFit(id, layout.originalWidth, layout.originalHeight);
        this.applyLayout(id);
      }
    }

    setModelAutoUpdate(model, enabled) {
      if (!model) return;
      const next = Boolean(enabled);
      if (Boolean(model.autoUpdate) !== next) {
        model.autoUpdate = next;
      }
    }

    switchTo(character, options) {
      const opts = options || {};
      if (!MODEL_DEFS[character]) character = 'yuki';
      if (!opts.force && character === this.character && this.activeModel) return true;
      const next = this.models[character];
      if (!next) return false;
      for (const model of Object.values(this.models)) {
        if (model !== next) {
          model.visible = false;
          this.setModelAutoUpdate(model, false);
        }
      }
      this.character = character;
      this.activeModel = next;
      next.visible = true;
      this.setModelAutoUpdate(next, this.active);
      this.host.dataset.character = character;
      this.host.dataset.expression = this.expression;
      this.applyLayout(character);
      this.applyCurrentExpression();
      this.triggerMotion('Idle', true);
      return true;
    }

    setActive(active) {
      const next = Boolean(active);
      this.active = next;
      if (!this.app || this.destroyed) return;
      if (next) {
        this.lastTick = performance.now();
        if (this.app.ticker && !this.app.ticker.started) this.app.ticker.start();
        for (const model of Object.values(this.models)) {
          this.setModelAutoUpdate(model, model === this.activeModel);
        }
      } else {
        if (this.app.ticker && this.app.ticker.started) this.app.ticker.stop();
        for (const model of Object.values(this.models)) {
          this.setModelAutoUpdate(model, false);
        }
      }
    }

    async setCharacter(character) {
      if (!MODEL_DEFS[character]) return false;
      if (character === this.character && this.activeModel && this.models[character]) return true;
      await this.ensureModel(character);
      if (this.destroyed) return false;
      const switched = this.switchTo(character, { force: true });
      if (switched) this.triggerMotion('TapBody');
      return switched;
    }

    setScale(size) {
      if (!SIZE_FACTORS[size] && size !== 'medium') return;
      this.scale = SIZE_FACTORS[size] ? size : 'medium';
      for (const id of Object.keys(this.models)) this.applyLayout(id);
    }

    setAccessory(accessory) {
      if (ACCESSORIES.includes(accessory)) this.accessory = accessory;
    }

    setFacing(direction) {
      this.facing = direction < 0 ? -1 : 1;
      if (this.activeModel) this.applyLayout(this.character);
    }

    setGaze(x, y) {
      if (!this.activeModel || !this.active) return;
      const nx = clamp(x, -1, 1) * 0.88;
      const ny = clamp(-y, -1, 1) * 0.88;
      try {
        this.activeModel.internalModel.focusController.focus(nx, ny);
        this.lastFocus = { x: nx, y: ny };
      } catch (_error) {}
    }

    setCursorFocus(clientX, clientY) {
      if (!this.activeModel || !this.active) return;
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
      if (!this.activeModel || this.destroyed || !this.active) return;
      const now = performance.now();
      if (!force && now - this.lastMotionAt < 700) return;
      this.lastMotionAt = now;
      const model = this.activeModel;
      try {
        const result = model.motion(group);
        if (result && typeof result.catch === 'function') result.catch(() => {});
      } catch (_error) {}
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
      if (this.pose !== 'drag') {
        this.pose = 'land';
        this._landUntil = performance.now() + 380;
      }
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
      if (this.destroyed || !this.ready || !this.active || !this.activeModel) return;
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
        failedModels: Object.assign({}, this.failedModels),
        active: this.active,
        resolution: this.resolution,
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
      this.active = false;
      if (this.expressionTimer) clearTimeout(this.expressionTimer);
      if (this.idleTimer) clearInterval(this.idleTimer);
      window.removeEventListener('resize', this.onWindowResize);
      this.canvas.removeEventListener('webglcontextlost', this.onContextLost, false);
      for (const model of Object.values(this.models)) {
        destroyModelSafe(model);
      }
      this.models = {};
      this.loadingPromises = {};
      try {
        if (this.app) this.app.destroy(true, { children: true, texture: true, baseTexture: true });
      } catch (_error) {}
      this.app = null;
      this.activeModel = null;
    }
  }

  window.Live2DCharacter = Live2DCharacter;
  window.Live2DModels = MODEL_DEFS;
})();
