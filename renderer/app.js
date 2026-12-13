/*
 * App controller — wires the rig, AI engine, mini-games, persistence and all
 * the floating pastel UI together.
 */
(function () {
  'use strict';

  const api = window.electronAPI || null;
  const isPreview = !api;
  const Save = window.PetSave;
  const GameHelpers = window.PetGames;
  const NAMES = { yuki: '雪乃', momo: '桃桃', mao: 'Mao' };
  const EXPRESSION_NAMES = ['idle', 'happy', 'blush', 'surprised', 'sleep', 'starry', 'pout'];
  const PREVIEW_STORAGE_KEY = 'momo-yuki-preview-state-v1';
  const pageErrors = [];

  window.addEventListener('error', (event) => {
    pageErrors.push(event && event.message ? event.message : 'Unknown renderer error');
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event && event.reason;
    pageErrors.push(reason && reason.message ? reason.message : String(reason || 'Unhandled rejection'));
  });

  const SNACKS = {
    cake: {
      emoji: '🍰',
      name: '草莓蛋糕',
      affection: 6,
      mood: 10,
      momo: '草莓蛋糕！奶油软软的…桃桃要幸福得融化啦～',
      yuki: '……很甜。谢谢你，我会好好吃完的。',
      mao: '哇！是草莓蛋糕！魔法能量补充完毕，谢谢你～'
    },
    boba: {
      emoji: '🧋',
      name: '抹茶波波',
      affection: 5,
      mood: 9,
      momo: '咕噜咕噜～抹茶波波最好喝！桃桃元气充满啦！',
      yuki: '抹茶的香气…很温柔。今天也谢谢你。',
      mao: '波波在杯子里跳舞！嘿嘿，这杯魔法奶茶归我啦。'
    },
    pudding: {
      emoji: '🍮',
      name: '焦糖布丁',
      affection: 7,
      mood: 12,
      momo: '布丁晃呀晃的，好可爱！啊呜——好甜好甜！',
      yuki: '焦糖的微苦和奶香…是很认真的味道。',
      mao: '闪闪发光的布丁！我要用魔法把它变得更甜～'
    }
  };

  const panelElements = {
    snack: null,
    dressup: null,
    pomodoro: null,
    minigame: null
  };

  const dom = {};
  let state = Save.normalizeState(null);
  let sound = null;
  let character = null;
  let svgCharacter = null;
  let live2dCharacter = null;
  let spriteCharacter = null;
  let rendererMode = 'live2d';
  let live2dError = null;
  let spriteError = null;
  let engine = null;
  let minigames = null;
  let expressionObserver = null;
  let activePanel = null;
  let currentMinigameTab = 'rps';
  let speechTimer = null;
  let speechLeaveTimer = null;
  let toastTimer = null;
  let hoverSent = null;
  let lastHoverPoint = { x: 0, y: 0 };
  let pillGraceUntil = 0;
  let pillHideTimer = null;
  let previewPersistTimer = null;
  let hoverSyncTimer = null;
  let pauseTimer = null;
  let initialized = false;
  let lastSnapshotCharacter = null;

  const pomodoro = {
    duration: 1500,
    remaining: 1500,
    total: 1500,
    running: false,
    endAt: 0,
    interval: null,
    halfwayCheered: false
  };

  function $(selector) {
    return document.querySelector(selector);
  }

  function $all(selector) {
    return Array.from(document.querySelectorAll(selector));
  }

  function randomFrom(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function currentName() {
    return NAMES[state.character] || NAMES.yuki;
  }

  function cacheDom() {
    dom.stage = $('#pet-stage');
    dom.characterWrap = $('#character-wrap');
    dom.svgHost = $('#svg-host');
    dom.live2dHost = $('#live2d-host');
    dom.live2dCanvas = $('#live2d-canvas');
    dom.live2dLoading = $('#live2d-loading');
    dom.spriteHost = $('#sprite-host');
    dom.momoSprite = $('#momo-sprite');
    dom.accessorySection = $('#accessory-section');
    dom.speechBubble = $('#speech-bubble');
    dom.speechName = $('#speech-name');
    dom.speechHeart = $('#speech-heart');
    dom.speechText = $('#speech-text');
    dom.speechClose = $('#speech-close');
    dom.actionPill = $('#action-pill');
    dom.snackTray = $('#snack-tray');
    dom.dressupPanel = $('#dressup-panel');
    dom.pomodoroPanel = $('#pomodoro-panel');
    dom.minigameCard = $('#minigame-card');
    dom.effectsLayer = $('#effects-layer');
    dom.toast = $('#toast');
    dom.previewToolbar = $('#preview-toolbar');
    dom.previewExpression = $('#preview-expression');
    dom.previewAccessory = $('#preview-accessory');
    dom.affectionLevel = $('#affection-level');
    dom.affectionValue = $('#affection-value');
    dom.affectionFill = $('#affection-fill');
    dom.moodValue = $('#mood-value');
    dom.highScoreValue = $('#high-score-value');
    dom.soundToggle = $('#sound-toggle');
    dom.clickthroughToggle = $('#clickthrough-toggle');
    dom.pomodoroTime = $('#pomodoro-time');
    dom.pomodoroProgress = $('#pomodoro-progress');
    dom.pomodoroNote = $('#pomodoro-note');
    dom.pomodoroStart = $('#pomodoro-start');
    dom.pomoMood = $('#pomo-mood');
    panelElements.snack = dom.snackTray;
    panelElements.dressup = dom.dressupPanel;
    panelElements.pomodoro = dom.pomodoroPanel;
    panelElements.minigame = dom.minigameCard;
  }

  function readPreviewState() {
    try {
      const raw = window.localStorage.getItem(PREVIEW_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_error) {
      return null;
    }
  }

  function writePreviewStateSoon() {
    if (!isPreview) return;
    if (previewPersistTimer) clearTimeout(previewPersistTimer);
    previewPersistTimer = setTimeout(() => {
      previewPersistTimer = null;
      try {
        window.localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(state));
      } catch (_error) {}
    }, 160);
  }

  async function loadInitialState() {
    if (isPreview) return Save.normalizeState(readPreviewState());
    try {
      const loaded = await api.loadState();
      return Save.normalizeState(loaded);
    } catch (error) {
      console.warn('[Momo] loadState failed', error);
      return Save.normalizeState(null);
    }
  }

  function persistedPayload() {
    // Window position is owned by the main process (it knows the real,
    // work-area-clamped coordinates). Omitting it avoids stale renderer
    // position writes while the AI is walking or a toss is in flight.
    const payload = Object.assign({}, state);
    delete payload.position;
    return payload;
  }

  function persistSoon(extra) {
    if (extra) state = Save.mergeState(state, extra);
    renderUI();
    if (isPreview) {
      writePreviewStateSoon();
      return;
    }
    if (api && api.saveState) {
      let patch = persistedPayload();
      if (extra && typeof extra === 'object') {
        patch = Object.assign({}, extra);
        delete patch.position;
      }
      if (Object.keys(patch).length > 0) {
        api.saveState(patch).catch((error) => console.warn('[Momo] saveState failed', error));
      }
    }
  }

  function persistNow(extra) {
    if (extra) state = Save.mergeState(state, extra);
    if (previewPersistTimer) {
      clearTimeout(previewPersistTimer);
      previewPersistTimer = null;
    }
    if (isPreview) {
      try {
        window.localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(state));
      } catch (_error) {}
    } else if (api && api.saveState) {
      let patch = persistedPayload();
      if (extra && typeof extra === 'object') {
        patch = Object.assign({}, extra);
        delete patch.position;
      }
      if (Object.keys(patch).length > 0) {
        api.saveState(patch).catch(() => {});
      }
    }
    renderUI();
  }

  // ---------------------------------------------------------------------------
  // Character renderer selection: Live2D primary, SVG fallback
  // ---------------------------------------------------------------------------

  let windowVisible = true;
  let live2dUnavailable = false;
  let rendererSwitchSeq = 0;

  function createSvgFallback(characterId) {
    const targetId = characterId || state.character;
    const svgCharacterId = window.ChibiThemes && window.ChibiThemes[targetId]
      ? targetId
      : 'momo';
    if (!svgCharacter) {
      svgCharacter = new window.ChibiCharacter(dom.svgHost, {
        character: svgCharacterId,
        accessory: state.accessory,
        active: false
      });
    } else {
      svgCharacter.setCharacter(svgCharacterId);
    }
    svgCharacter.setScale(state.scale);
    svgCharacter.setAccessory(state.accessory);
    return svgCharacter;
  }

  async function ensureSpriteRenderer() {
    if (spriteCharacter) return spriteCharacter;
    if (!window.SpriteCharacter) {
      spriteError = 'Sprite renderer unavailable';
      return null;
    }
    try {
      const instance = await window.SpriteCharacter.create({ host: dom.spriteHost, image: dom.momoSprite });
      instance.setActive(false);
      spriteCharacter = instance;
      spriteError = null;
      return spriteCharacter;
    } catch (error) {
      spriteError = (error && error.message) || String(error);
      console.warn('[Momo] Momo sprite unavailable:', spriteError);
      return null;
    }
  }

  function waitForLive2D(options, timeoutMs) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('Live2D model load timed out'));
      }, timeoutMs || 18000);
      window.Live2DCharacter.create(options).then(
        (instance) => {
          if (settled) {
            try { instance.destroy(); } catch (_error) {}
            return;
          }
          settled = true;
          clearTimeout(timer);
          resolve(instance);
        },
        (error) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(error);
        }
      );
    });
  }

  async function ensureLive2dRenderer(targetCharacter) {
    if (live2dCharacter && !live2dCharacter.destroyed) {
      return live2dCharacter;
    }
    if (live2dUnavailable || !window.Live2DCharacter) {
      live2dError = live2dError || 'Live2D scripts unavailable';
      return null;
    }
    if (dom.live2dLoading) dom.live2dLoading.hidden = false;
    try {
      const instance = await waitForLive2D({
        host: dom.live2dHost,
        canvas: dom.live2dCanvas,
        loadingElement: dom.live2dLoading,
        character: targetCharacter === 'mao' ? 'mao' : 'yuki',
        accessory: state.accessory,
        scale: state.scale,
        active: false,
        width: dom.characterWrap.clientWidth || 380,
        height: dom.characterWrap.clientHeight || 322,
        onFailure: (reason) => handleLive2dFailure(reason)
      }, 18000);
      live2dCharacter = instance;
      live2dError = null;
      return live2dCharacter;
    } catch (error) {
      live2dError = (error && error.message) || String(error);
      console.warn('[Momo] Live2D renderer unavailable:', live2dError);
      if (live2dError.includes('WebGL') || live2dError.includes('Live2DCubismCore') || live2dError.includes('PIXI')) {
        live2dUnavailable = true;
      }
      return null;
    } finally {
      if (dom.live2dLoading) dom.live2dLoading.hidden = true;
    }
  }

  function applyRendererVisibility(mode) {
    rendererMode = mode;
    dom.characterWrap.dataset.renderer = mode;
    dom.live2dHost.hidden = mode !== 'live2d';
    dom.spriteHost.hidden = mode !== 'sprite';
    dom.svgHost.hidden = mode !== 'svg';
    if (live2dCharacter) live2dCharacter.setActive(windowVisible && mode === 'live2d');
    if (spriteCharacter) spriteCharacter.setActive(windowVisible && mode === 'sprite');
    if (svgCharacter) svgCharacter.setActive(windowVisible && mode === 'svg');
    if (dom.accessorySection) dom.accessorySection.hidden = mode !== 'svg';
  }

  async function activateCharacterRenderer(characterId) {
    const seq = ++rendererSwitchSeq;
    const id = NAMES[characterId] ? characterId : 'yuki';
    let mode = 'svg';

    if (id === 'momo') {
      const sprite = await ensureSpriteRenderer();
      if (seq !== rendererSwitchSeq) return character;
      if (sprite) {
        sprite.setCharacter('momo');
        character = sprite;
        mode = 'sprite';
      }
    } else if (id === 'yuki' || id === 'mao') {
      const live2d = await ensureLive2dRenderer(id);
      if (seq !== rendererSwitchSeq) return character;
      if (live2d) {
        try {
          const ok = await live2d.setCharacter(id);
          if (seq !== rendererSwitchSeq) return character;
          if (ok) {
            character = live2d;
            mode = 'live2d';
          }
        } catch (error) {
          live2dError = (error && error.message) || String(error);
          console.warn(`[Momo] Live2D model ${id} failed:`, live2dError);
        }
      }
    }

    if (mode === 'svg') {
      createSvgFallback(id);
      svgCharacter.setCharacter(id);
      character = svgCharacter;
    }

    applyRendererVisibility(mode);
    character.setScale(state.scale);
    character.setAccessory(state.accessory);
    if (engine) engine.character = character;
    return character;
  }

  function handleLive2dFailure(reason) {
    const wasActive = rendererMode === 'live2d';
    const previousExpression = character && EXPRESSION_NAMES.includes(character.expression)
      ? character.expression
      : 'idle';
    const previousPose = character && character.pose ? character.pose : 'idle';
    live2dError = String(reason || 'Live2D runtime failure');
    live2dUnavailable = true;
    const old = live2dCharacter;
    live2dCharacter = null;
    if (old) {
      try { old.destroy(); } catch (_error) {}
    }
    if (wasActive && initialized && engine) {
      createSvgFallback(state.character);
      character = svgCharacter;
      applyRendererVisibility('svg');
      character.setExpression(previousExpression);
      character.setPose(previousPose === 'drag' ? 'idle' : previousPose);
      engine.character = character;
      showToast('Live2D 不可用，已切换到轻量 SVG 模式');
    }
    console.warn('[Momo] Live2D renderer failure:', live2dError);
  }

  async function prepareRenderers() {
    // Lazy startup: only initialize the renderer needed by the active character.
    await activateCharacterRenderer(state.character);
    // On a fresh clone without optional Live2D files, gracefully present Momo's
    // high-res chibi sprite instead of dropping immediately to SVG if available.
    if (rendererMode === 'svg' && state.character !== 'momo') {
      const sprite = await ensureSpriteRenderer();
      if (sprite && !isPreview && !window.__smokeKeepCharacter) {
        state = Save.mergeState(state, { character: 'momo' });
        await activateCharacterRenderer('momo');
        showToast('未检测到本地 Live2D 模型，已先为你切换至粉毛桃桃');
        return;
      }
    }
    if (rendererMode === 'svg') {
      showToast('高精度资源暂不可用，已切换到 SVG 兼容模式');
    }
  }

  function characterRendererReport() {
    const debug = live2dCharacter ? live2dCharacter.getDebugInfo() : null;
    const spriteDebug = spriteCharacter ? spriteCharacter.getDebugInfo() : null;
    const pillBounds = dom.actionPill ? dom.actionPill.getBoundingClientRect() : null;
    const characterBounds = dom.characterWrap ? dom.characterWrap.getBoundingClientRect() : null;
    return {
      renderer: rendererMode,
      live2dLoaded: Boolean(live2dCharacter),
      live2dError,
      spriteLoaded: Boolean(spriteCharacter),
      spriteError,
      sprite: spriteDebug,
      expression: character ? character.expression : 'idle',
      currentCharacter: state.character,
      models: debug ? debug.models : {},
      live2d: debug,
      cubismCore: Boolean(window.Live2DCubismCore),
      live2dApi: Boolean(window.PIXI && window.PIXI.live2d && window.PIXI.live2d.Live2DModel),
      pixi: window.PIXI ? window.PIXI.VERSION : null,
      lineup: Save.CHARACTERS.slice(),
      defaultCharacter: Save.DEFAULT_STATE.character,
      layout: {
        viewport: { width: innerWidth, height: innerHeight },
        pill: pillBounds ? { top: pillBounds.top, bottom: pillBounds.bottom, height: pillBounds.height } : null,
        character: characterBounds ? { top: characterBounds.top, bottom: characterBounds.bottom, height: characterBounds.height } : null
      },
      pageErrors: pageErrors.slice()
    };
  }

  // ---------------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------------

  async function init() {
    cacheDom();
    state = await loadInitialState();
    document.body.dataset.character = state.character;
    document.body.classList.toggle('preview', isPreview);
    lastSnapshotCharacter = state.character;

    sound = new window.CuteSynth({ enabled: state.soundEnabled });
    await prepareRenderers();

    engine = new window.PetEngine({
      character,
      characterHost: dom.characterWrap,
      api,
      sound,
      getState: () => state,
      onSpeech: (text, duration) => showSpeech(text, duration),
      onEffect: (effect) => spawnEffect(effect),
      onAffection: (amount, mood) => gainAffection(amount, mood),
      onPosition: (x, y) => {
        state = Save.mergeState(state, { position: { x, y } });
        persistSoon();
      }
    });

    minigames = new window.Minigames(dom.minigameCard, {
      sound,
      getState: () => state,
      onExpression: (expression, holdMs) => {
        engine.holdExpression(expression, holdMs || 1600, 'idle');
      },
      onAffection: (amount, mood) => gainAffection(amount, mood),
      onEffect: (effect) => {
        if (!engine) return;
        const point = engine.zoneCenter('head');
        const jitterX = (Math.random() - 0.5) * 130;
        const jitterY = (Math.random() - 0.5) * 50;
        spawnEffect({
          type: effect && effect.type ? effect.type : 'sparkle',
          x: Math.max(24, Math.min(innerWidth - 24, point.x + jitterX)),
          y: Math.max(40, Math.min(innerHeight - 40, point.y + jitterY)),
          count: (effect && effect.count) || 5
        });
      },
      onHighScore: (score) => {
        const award = Save.awardHighScore(state, score);
        if (award.isNewRecord) {
          state = award.state;
          renderUI();
          persistSoon();
        }
      },
      onClose: () => {
        if (activePanel === 'minigame') closeActivePanel();
      }
    });
    minigames.setCharacter(state.character);

    bindUi();
    setupHoverDetection();
    setupTrayEvents();
    setupPreviewToolbar();
    renderUI();
    renderPomodoro();

    engine.startAI();
    startExpressionEffects();
    initialized = true;
    window.__momoDebug = {
      get state() { return state; },
      get rendererMode() { return rendererMode; },
      get renderer() { return character; },
      get engine() { return engine; },
      get live2d() { return live2dCharacter; },
      get sprite() { return spriteCharacter; },
      get svg() { return svgCharacter; },
      report: characterRendererReport
    };

    // Signal automated smoke runs. setTimeout works even when the smoke
    // BrowserWindow is intentionally hidden and rAF may be throttled.
    if (api && api.smokeReady) {
      setTimeout(() => api.smokeReady(characterRendererReport()), 700);
    }
  }

  // ---------------------------------------------------------------------------
  // UI state
  // ---------------------------------------------------------------------------

  function renderUI() {
    if (!dom.stage) return;
    document.body.dataset.character = state.character;
    const name = currentName();
    if (dom.speechName) dom.speechName.textContent = name;
    if (dom.pomoMood) dom.pomoMood.textContent = `${name}陪你专注中`;
    document.title = `${name} · Momo & Yuki 二次元桌宠`;

    $all('[data-character]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.character === state.character);
    });
    $all('[data-preview-character]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.previewCharacter === state.character);
    });
    $all('[data-accessory]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.accessory === state.accessory);
    });
    $all('[data-scale]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.scale === state.scale);
    });
    if (dom.previewAccessory) dom.previewAccessory.value = state.accessory;
    if (dom.soundToggle) dom.soundToggle.checked = state.soundEnabled;
    if (dom.clickthroughToggle) dom.clickthroughToggle.checked = state.clickThrough;

    if (dom.affectionLevel) dom.affectionLevel.textContent = `羁绊 Lv.${state.level}`;
    if (dom.affectionValue) {
      dom.affectionValue.textContent = `${Save.xpIntoLevel(state.affection)} / ${Save.XP_PER_LEVEL} XP`;
    }
    if (dom.affectionFill) {
      dom.affectionFill.style.width = `${Math.round(Save.xpProgress(state.affection) * 100)}%`;
    }
    if (dom.moodValue) dom.moodValue.textContent = String(state.mood);
    if (dom.highScoreValue) dom.highScoreValue.textContent = String(state.highScore);
    if (dom.accessorySection) dom.accessorySection.hidden = rendererMode !== 'svg';
  }

  async function updateCharacterState(options) {
    const opts = options || {};
    await activateCharacterRenderer(state.character);
    if (!character) return;
    character.setAccessory(state.accessory);
    character.setScale(state.scale);
    if (minigames) minigames.setCharacter(state.character);
    document.body.dataset.character = state.character;
    document.title = `${currentName()} · Momo & Yuki 二次元桌宠`;
    if (dom.accessorySection) dom.accessorySection.hidden = rendererMode !== 'svg';
    if (!opts.announce) character.setExpression('idle');
    if (opts.announce && engine) {
      engine.pauseAI(3600);
      character.setExpression('happy', { holdMs: 1800, fallback: 'idle' });
      const lines = {
        yuki: '雪乃在这里。请多指教。',
        momo: '桃桃登场！今天也请多指教呀～',
        mao: '魔法少女 Mao，登场！准备好见证魔法了吗？'
      };
      engine.say(lines[state.character] || lines.yuki, 2600);
      if (sound) sound.chime(state.character === 'yuki' ? 2 : 4);
      spawnEffect({ type: 'sparkle', x: engine.zoneCenter('head').x, y: engine.zoneCenter('head').y, count: 8 });
    }
  }

  function setCharacter(characterId) {
    if (!NAMES[characterId] || state.character === characterId) return;
    state = Save.mergeState(state, { character: characterId });
    renderUI();
    persistSoon({ character: characterId });
    updateCharacterState({ announce: true }).then(() => renderUI());
  }

  function setAccessory(accessory) {
    if (!window.ChibiAccessories.includes(accessory)) return;
    state = Save.mergeState(state, { accessory });
    character.setAccessory(accessory);
    if (sound) sound.click();
    renderUI();
    persistSoon();
  }

  function setScale(scale) {
    if (!Save.SCALES.includes(scale)) return;
    state = Save.mergeState(state, { scale });
    character.setScale(scale);
    if (sound) sound.click();
    renderUI();
    persistSoon();
  }

  function setSoundEnabled(enabled) {
    state = Save.mergeState(state, { soundEnabled: Boolean(enabled) });
    if (sound) {
      sound.setEnabled(Boolean(enabled));
      if (enabled) sound.chime(3);
    }
    renderUI();
    persistSoon();
  }

  function setClickThrough(enabled) {
    state = Save.mergeState(state, { clickThrough: Boolean(enabled) });
    renderUI();
    persistNow();
    if (enabled) {
      closeActivePanel();
      if (api) {
        api.setHoverState(false);
        hoverSent = false;
      }
      showToast(isPreview ? '预览模式：鼠标穿透仅作展示' : '已开启鼠标穿透，可从系统托盘再次关闭');
    } else if (api) {
      hoverSent = false;
      setTimeout(syncHoverAtLastPoint, 40);
    }
  }

  function gainAffection(amount, mood) {
    const beforeLevel = state.level;
    const result = Save.addAffection(state, amount || 0, mood || 0);
    state = result.state;
    renderUI();
    persistSoon();
    if (result.leveledUp && state.level > beforeLevel) {
      if (sound) sound.levelUp();
      engine.holdExpression('starry', 2600, 'happy');
      character.clap(2000);
      engine.say(`羁绊升级到 Lv.${state.level} 啦！谢谢你一直陪着我～`, 3800);
      celebrateConfetti(26);
      spawnEffect({ type: 'hearts', x: innerWidth / 2, y: Math.max(80, innerHeight * 0.28), count: 8 });
    }
    return result;
  }

  // ---------------------------------------------------------------------------
  // Speech / effects
  // ---------------------------------------------------------------------------

  function showSpeech(text, duration) {
    if (!text) return;
    if (speechTimer) clearTimeout(speechTimer);
    dom.speechText.textContent = text;
    dom.speechName.textContent = currentName();
    dom.speechHeart.textContent = Math.random() < 0.35 ? '✿' : '♡';
    dom.speechBubble.hidden = false;
    dom.speechBubble.classList.remove('is-leaving');
    if (speechLeaveTimer) {
      clearTimeout(speechLeaveTimer);
      speechLeaveTimer = null;
    }
    const ms = Math.max(1200, Math.min(8200, Number(duration) || 2800));
    speechTimer = setTimeout(() => hideSpeech(), ms);
    processHoverPoint(lastHoverPoint.x, lastHoverPoint.y);
  }

  function hideSpeech() {
    if (speechTimer) {
      clearTimeout(speechTimer);
      speechTimer = null;
    }
    if (!dom.speechBubble || dom.speechBubble.hidden) return;
    dom.speechBubble.classList.add('is-leaving');
    if (speechLeaveTimer) clearTimeout(speechLeaveTimer);
    speechLeaveTimer = setTimeout(() => {
      if (dom.speechBubble.classList.contains('is-leaving')) {
        dom.speechBubble.hidden = true;
        dom.speechBubble.classList.remove('is-leaving');
      }
      speechLeaveTimer = null;
    }, 170);
  }

  function showToast(text, duration) {
    if (!dom.toast) return;
    if (toastTimer) clearTimeout(toastTimer);
    dom.toast.textContent = text;
    dom.toast.hidden = false;
    toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
      toastTimer = null;
    }, duration || 2600);
  }

  function spawnEffect(effect) {
    if (!dom.effectsLayer || !effect) return;
    const type = effect.type || 'sparkle';
    const baseX = Number.isFinite(effect.x) ? effect.x : innerWidth / 2;
    const baseY = Number.isFinite(effect.y) ? effect.y : innerHeight / 2;
    const count = Math.min(34, Math.max(1, effect.count || 3));
    if (type === 'expression') {
      spawnExpressionParticles(effect.expression || 'idle', { x: baseX, y: baseY });
      return;
    }
    for (let i = 0; i < count; i++) {
      const node = document.createElement('span');
      const jitterX = (Math.random() - 0.5) * 34;
      const jitterY = (Math.random() - 0.5) * 20;
      node.className = 'fx';
      node.style.left = `${baseX + jitterX}px`;
      node.style.top = `${baseY + jitterY}px`;
      node.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 54)}px`);
      node.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 50)}deg`);
      if (type === 'hearts') {
        node.classList.add('fx-heart');
        node.textContent = Math.random() < 0.35 ? '💗' : '♥';
        node.style.animationDelay = `${i * 45}ms`;
        node.style.setProperty('--rise', `${45 + Math.random() * 45}px`);
      } else if (type === 'sparkle') {
        node.classList.add('fx-sparkle');
        node.textContent = Math.random() < 0.5 ? '✦' : '✧';
        node.style.animationDelay = `${i * 32}ms`;
        node.style.setProperty('--rise', `${24 + Math.random() * 42}px`);
      } else if (type === 'note') {
        node.classList.add('fx-note');
        node.textContent = randomFrom(['♪', '♫', '♬']);
        node.style.setProperty('--rise', `${44 + Math.random() * 45}px`);
      } else if (type === 'sweat') {
        node.classList.add('fx-sweat');
        node.textContent = '💧';
      } else if (type === 'dust') {
        node.classList.add('fx-dust');
        node.style.width = `${5 + Math.random() * 7}px`;
        node.style.height = node.style.width;
        node.style.setProperty('--fall', `${6 + Math.random() * 10}px`);
      } else if (type === 'anger') {
        node.classList.add('fx-anger');
        node.textContent = '💢';
      } else if (type === 'zzz') {
        node.classList.add('fx-zzz');
        node.textContent = 'Z';
        node.style.animationDelay = `${i * 240}ms`;
        node.style.setProperty('--rise', `${55 + Math.random() * 30}px`);
        node.style.setProperty('--dx', `${12 + Math.random() * 20}px`);
        node.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 24)}deg`);
      } else if (type === 'stars') {
        node.classList.add('fx-star');
        node.textContent = randomFrom(['✦', '✧', '★']);
        node.style.animationDelay = `${i * 100}ms`;
        node.style.setProperty('--rise', `${35 + Math.random() * 40}px`);
        node.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 80)}deg`);
      } else if (type === 'confetti') {
        node.classList.add('fx-confetti');
        const colors = ['#ff88ae', '#ffd06e', '#9bd8ff', '#c9a7ff', '#9be6c8', '#ffb4d2'];
        node.style.background = randomFrom(colors);
        node.style.setProperty('--dx', `${(Math.random() - 0.5) * 220}px`);
        node.style.setProperty('--fall', `${120 + Math.random() * 220}px`);
        node.style.setProperty('--rot', `${Math.round(Math.random() * 540 - 120)}deg`);
        node.style.animationDelay = `${Math.random() * 220}ms`;
      }
      dom.effectsLayer.appendChild(node);
      setTimeout(() => node.remove(), 2400);
    }
  }

  function celebrateConfetti(count) {
    const amount = count || 24;
    const width = innerWidth || 400;
    spawnEffect({
      type: 'confetti',
      x: width / 2,
      y: Math.max(38, (innerHeight || 480) * 0.22),
      count: amount
    });
  }

  function spawnExpressionParticles(expression, point) {
    if (!point) return;
    const center = {
      x: point.x + (Math.random() - 0.5) * 26,
      y: point.y - 22
    };
    if (expression === 'sleep') {
      spawnEffect({ type: 'zzz', x: center.x + 24, y: center.y - 16, count: 3 });
    } else if (expression === 'starry') {
      spawnEffect({ type: 'stars', x: center.x, y: center.y - 22, count: 6 });
      spawnEffect({ type: 'sparkle', x: center.x, y: center.y - 5, count: 4 });
    } else if (expression === 'happy') {
      spawnEffect({ type: 'hearts', x: center.x, y: center.y, count: 3 });
    } else if (expression === 'blush') {
      spawnEffect({ type: 'hearts', x: center.x, y: center.y + 5, count: 2 });
    } else if (expression === 'surprised') {
      spawnEffect({ type: 'sparkle', x: center.x, y: center.y, count: 4 });
    } else if (expression === 'pout') {
      spawnEffect({ type: 'anger', x: center.x + 28, y: center.y, count: 2 });
    }
  }

  function startExpressionEffects() {
    if (expressionObserver) clearInterval(expressionObserver);
    let observed = 'idle';
    let lastZzzAt = performance.now();
    const emitForExpression = (expression) => {
      if (!engine || !character) return;
      const point = engine.zoneCenter('head');
      spawnExpressionParticles(expression, point);
      if (expression === 'sleep') lastZzzAt = performance.now();
    };
    expressionObserver = setInterval(() => {
      if (!character) return;
      const expression = EXPRESSION_NAMES.includes(character.expression) ? character.expression : 'idle';
      const now = performance.now();
      if (expression !== observed) {
        observed = expression;
        emitForExpression(expression);
      } else if (expression === 'sleep' && now - lastZzzAt > 2600) {
        lastZzzAt = now;
        spawnEffect({
          type: 'zzz',
          x: engine.zoneCenter('head').x + 22,
          y: engine.zoneCenter('head').y - 28,
          count: 2
        });
      }
    }, 300);
  }

  function spawnSnackAnimation(kind) {
    const snack = SNACKS[kind];
    if (!snack || !engine) return;
    const head = engine.zoneCenter('head');
    const node = document.createElement('span');
    node.className = 'fx snack-fly';
    node.textContent = snack.emoji;
    node.style.left = `${head.x}px`;
    node.style.top = `${Math.max(44, head.y)}px`;
    node.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 16)}px`);
    dom.effectsLayer.appendChild(node);
    setTimeout(() => node.remove(), 1300);
  }

  // ---------------------------------------------------------------------------
  // Hover / click-through IPC
  // ---------------------------------------------------------------------------

  function setupHoverDetection() {
    document.addEventListener('pointermove', (event) => {
      if (!windowVisible) return;
      lastHoverPoint = { x: event.clientX, y: event.clientY };
      processHoverPoint(event.clientX, event.clientY);
    }, { passive: true });

    document.addEventListener('pointerdown', () => {
      if (sound) sound.ensureContext();
    }, { passive: true });

    if (api) {
      hoverSyncTimer = setInterval(() => {
        if (!windowVisible || state.clickThrough) return;
        if (!engine || !engine.screenInfo || !engine.screenInfo.bounds) return;
        const bounds = engine.screenInfo.bounds;
        const cursor = engine.screenInfo.cursor;
        if (!cursor) return;
        const x = cursor.x - bounds.x;
        const y = cursor.y - bounds.y;
        if (x < 0 || y < 0 || x > bounds.width || y > bounds.height) {
          applyHoverState(false);
          if (!activePanel && performance.now() >= pillGraceUntil) {
            document.body.classList.remove('pet-hover');
          }
          return;
        }
        processHoverPoint(x, y);
      }, 320);
    }

    document.addEventListener('mouseleave', () => {
      applyHoverState(false);
      schedulePillHide(350);
    });

    dom.actionPill.addEventListener('pointerenter', () => {
      clearTimeout(pillHideTimer);
      pillGraceUntil = performance.now() + 900;
      document.body.classList.add('pet-hover');
    });
    dom.actionPill.addEventListener('pointerleave', () => {
      schedulePillHide(450);
    });

    dom.characterWrap.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      pillGraceUntil = performance.now() + 2400;
      document.body.classList.add('pet-hover');
    });

    document.addEventListener('contextmenu', (event) => {
      event.preventDefault();
    });
  }

  function pointerOverPetOrPill() {
    const overPill = Boolean(dom.actionPill && dom.actionPill.matches(':hover'));
    const hit = interactiveAt(lastHoverPoint.x, lastHoverPoint.y);
    const overPet = Boolean(hit && dom.characterWrap.contains(hit));
    return overPill || overPet;
  }

  function schedulePillHide(delayMs) {
    clearTimeout(pillHideTimer);
    const wait = Math.max(120, Number(delayMs) || 650);
    pillHideTimer = setTimeout(() => {
      pillHideTimer = null;
      if (activePanel) return;
      if (performance.now() < pillGraceUntil) {
        schedulePillHide(pillGraceUntil - performance.now() + 60);
        return;
      }
      if (!pointerOverPetOrPill()) {
        document.body.classList.remove('pet-hover');
      }
    }, wait);
  }

  function interactiveAt(x, y) {
    const element = document.elementFromPoint(x, y);
    return element ? element.closest('.interactive') : null;
  }

  function processHoverPoint(x, y) {
    if (!initialized) return;
    const interactive = interactiveAt(x, y);
    const overPet = Boolean(interactive && dom.characterWrap.contains(interactive));
    const overPill = Boolean(interactive && dom.actionPill.contains(interactive));
    const overSpeech = Boolean(interactive && dom.speechBubble.contains(interactive));
    const overAnyUi = Boolean(interactive);

    if (overPet || overPill || overSpeech) {
      pillGraceUntil = performance.now() + 1000;
    }
    if (overPet || overPill || performance.now() < pillGraceUntil) {
      document.body.classList.add('pet-hover');
    } else if (!overAnyUi) {
      schedulePillHide();
    }
    if (overPet) {
      clearTimeout(pillHideTimer);
    }

    const shouldAllow = Boolean(interactive) || (engine && engine.isPointerBusy());
    applyHoverState(shouldAllow);
  }

  function applyHoverState(active) {
    if (!api) return;
    if (hoverSent === active) return;
    hoverSent = active;
    api.setHoverState(active);
  }

  function syncHoverAtLastPoint() {
    if (!initialized) return;
    processHoverPoint(lastHoverPoint.x, lastHoverPoint.y);
  }

  // ---------------------------------------------------------------------------
  // Panel management
  // ---------------------------------------------------------------------------

  function closeActivePanel(options) {
    const opts = options || {};
    if (activePanel) {
      if (activePanel === 'minigame') {
        dom.minigameCard.hidden = true;
        minigames.stopCatch();
        minigames.stopBubbles();
      } else if (panelElements[activePanel]) {
        panelElements[activePanel].hidden = true;
      }
    }
    activePanel = null;
    document.body.classList.remove('ui-open');
    dom.actionPill.classList.remove('is-pinned');
    if (engine) engine.setBusy(false);
    if (!opts.silent && initialized) {
      setTimeout(syncHoverAtLastPoint, 30);
    }
  }

  function openPanel(panel) {
    if (!panel) return;
    if (activePanel === panel) {
      closeActivePanel();
      return;
    }
    closeActivePanel({ silent: true });
    activePanel = panel;
    document.body.classList.add('ui-open');
    dom.actionPill.classList.remove('is-pinned');
    if (engine) {
      engine.setBusy(true);
      engine.pauseAI(60 * 1000);
    }
    if (panel === 'snack') {
      panelElements.snack.hidden = false;
    } else if (panel === 'dressup') {
      panelElements.dressup.hidden = false;
      renderUI();
    } else if (panel === 'pomodoro') {
      panelElements.pomodoro.hidden = false;
      renderPomodoro();
    } else if (panel === 'minigame') {
      dom.minigameCard.hidden = false;
      minigames.open(currentMinigameTab);
    }
    setTimeout(syncHoverAtLastPoint, 30);
  }

  function openMinigame(tab) {
    currentMinigameTab = tab || 'rps';
    openPanel('minigame');
  }

  // ---------------------------------------------------------------------------
  // Feeding
  // ---------------------------------------------------------------------------

  function feedSnack(kind) {
    const snack = SNACKS[kind];
    if (!snack) return;
    closeActivePanel({ silent: true });
    if (sound) sound.click();
    spawnSnackAnimation(kind);
    engine.pauseAI(5000);
    character.setExpression('happy', { holdMs: 700, fallback: 'idle' });
    setTimeout(() => {
      engine.holdExpression('starry', 2400, 'happy');
      character.clap(1500);
      if (sound) sound.feed(kind);
      spawnEffect({ type: 'hearts', x: engine.zoneCenter('head').x, y: engine.zoneCenter('head').y, count: 7 });
      spawnEffect({ type: 'sparkle', x: engine.zoneCenter('head').x, y: engine.zoneCenter('head').y, count: 5 });
      const line = snack[state.character] || snack.momo;
      engine.say(line, 3800);
      gainAffection(snack.affection, snack.mood);
      if (state.mood > 92) {
        setTimeout(() => {
          engine.holdExpression('blush', 1800, 'happy');
          engine.say('心情超好…谢谢你一直喂我好吃的。', 3000);
        }, 1900);
      }
    }, 650);
  }

  // ---------------------------------------------------------------------------
  // Pomodoro
  // ---------------------------------------------------------------------------

  function setPomodoroDuration(seconds) {
    const value = Number(seconds) || 1500;
    stopPomodoroTimer();
    pomodoro.duration = value;
    pomodoro.total = value;
    pomodoro.remaining = value;
    pomodoro.running = false;
    pomodoro.endAt = 0;
    pomodoro.halfwayCheered = false;
    $all('[data-pomodoro]').forEach((button) => {
      button.classList.toggle('is-active', Number(button.dataset.pomodoro) === value);
    });
    if (dom.pomodoroNote) dom.pomodoroNote.textContent = '选一个时长，和她一起安静地努力吧。';
    renderPomodoro();
  }

  function stopPomodoroTimer() {
    if (pomodoro.interval) {
      clearInterval(pomodoro.interval);
      pomodoro.interval = null;
    }
  }

  function renderPomodoro() {
    if (!dom.pomodoroTime) return;
    dom.pomodoroTime.textContent = GameHelpers.formatClock(pomodoro.remaining);
    if (dom.pomodoroProgress) {
      const elapsed = Math.max(0, pomodoro.total - pomodoro.remaining);
      dom.pomodoroProgress.style.width = `${Math.min(100, (elapsed / Math.max(1, pomodoro.total)) * 100)}%`;
    }
    if (dom.pomodoroStart) {
      dom.pomodoroStart.textContent = pomodoro.running
        ? '暂停一下'
        : pomodoro.remaining < pomodoro.total && pomodoro.remaining > 0
          ? '继续专注'
          : '开始专注';
    }
    $all('[data-pomodoro]').forEach((button) => {
      button.classList.toggle('is-active', Number(button.dataset.pomodoro) === pomodoro.duration);
    });
  }

  function togglePomodoro() {
    if (pomodoro.running) {
      pomodoro.remaining = Math.max(0, (pomodoro.endAt - Date.now()) / 1000);
      pomodoro.running = false;
      stopPomodoroTimer();
      if (dom.pomodoroNote) dom.pomodoroNote.textContent = '先休息一下，想继续时再叫我。';
      if (sound) sound.click();
      renderPomodoro();
      return;
    }
    if (pomodoro.remaining <= 0.05) {
      pomodoro.remaining = pomodoro.total;
      pomodoro.halfwayCheered = false;
    }
    pomodoro.running = true;
    pomodoro.endAt = Date.now() + pomodoro.remaining * 1000;
    pomodoro.interval = setInterval(updatePomodoro, 200);
    if (sound) {
      sound.chime(3);
      sound.ensureContext();
    }
    character.setExpression('happy', { holdMs: 1800, fallback: 'idle' });
    engine.pauseAI(5000);
    const minutes = Math.ceil(pomodoro.duration / 60);
    engine.say(
      state.character === 'momo'
        ? `${minutes} 分钟！桃桃陪你一起专注，加油～`
        : state.character === 'mao'
          ? `${minutes} 分钟的魔法专注时间！Mao 会替你守护桌面～`
          : `${minutes} 分钟。静下心来，我会在。`,
      3200
    );
    if (dom.pomodoroNote) dom.pomodoroNote.textContent = '专注开始啦。桌面上的小可爱会安静陪着你。';
    renderPomodoro();
  }

  function updatePomodoro() {
    if (!pomodoro.running) return;
    pomodoro.remaining = Math.max(0, (pomodoro.endAt - Date.now()) / 1000);
    if (!pomodoro.halfwayCheered && pomodoro.remaining <= pomodoro.total / 2 && pomodoro.total > 90) {
      pomodoro.halfwayCheered = true;
      if (dom.pomodoroNote) dom.pomodoroNote.textContent = '已经过了一半啦，保持呼吸，你可以的。';
      engine.say(
        state.character === 'momo'
          ? '过半啦！桃桃给你递一杯水～'
          : state.character === 'mao'
            ? '魔法时间过半！Mao 给你加一个专注 Buff～'
            : '已经一半了。做得很好，继续吧。',
        2800
      );
    }
    if (pomodoro.remaining <= 0) {
      finishPomodoro();
      return;
    }
    renderPomodoro();
  }

  function finishPomodoro() {
    stopPomodoroTimer();
    pomodoro.running = false;
    pomodoro.remaining = 0;
    pomodoro.endAt = 0;
    if (sound) sound.fanfare();
    if (engine) {
      engine.holdExpression('starry', 3000, 'happy');
      character.clap(2200);
      engine.say(
        state.character === 'momo'
          ? '专注完成！桃桃为你撒花花～好棒好棒！'
          : state.character === 'mao'
            ? '专注完成！Mao 的星星魔法为你庆祝～'
            : '时间到了。辛苦了，这次也做得很出色。',
        4200
      );
    }
    celebrateConfetti(34);
    spawnEffect({ type: 'hearts', x: innerWidth / 2, y: innerHeight * 0.34, count: 8 });
    gainAffection(6, 11);
    if (dom.pomodoroNote) dom.pomodoroNote.textContent = '完成！休息一下吧，记得奖励自己。';
    renderPomodoro();
  }

  function resetPomodoro() {
    stopPomodoroTimer();
    pomodoro.running = false;
    pomodoro.remaining = pomodoro.total;
    pomodoro.halfwayCheered = false;
    if (dom.pomodoroNote) dom.pomodoroNote.textContent = '重置好了，随时可以重新开始。';
    if (sound) sound.click();
    renderPomodoro();
  }

  // ---------------------------------------------------------------------------
  // Event bindings
  // ---------------------------------------------------------------------------

  function bindUi() {
    dom.speechClose.addEventListener('click', () => {
      if (sound) sound.click();
      hideSpeech();
    });

    $all('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        if (sound) sound.click();
        const action = button.dataset.action;
        if (action === 'feed') openPanel('snack');
        else if (action === 'game') openMinigame('rps');
        else if (action === 'pomodoro') openPanel('pomodoro');
        else if (action === 'dressup') openPanel('dressup');
      });
    });

    $('#snack-close').addEventListener('click', () => closeActivePanel());
    $all('[data-snack]').forEach((button) => {
      button.addEventListener('click', () => feedSnack(button.dataset.snack));
    });

    $('#dressup-close').addEventListener('click', () => closeActivePanel());
    $all('[data-character]').forEach((button) => {
      button.addEventListener('click', () => setCharacter(button.dataset.character));
    });
    $all('[data-accessory]').forEach((button) => {
      button.addEventListener('click', () => setAccessory(button.dataset.accessory));
    });
    $all('[data-scale]').forEach((button) => {
      button.addEventListener('click', () => setScale(button.dataset.scale));
    });
    dom.soundToggle.addEventListener('change', () => setSoundEnabled(dom.soundToggle.checked));
    dom.clickthroughToggle.addEventListener('change', () => setClickThrough(dom.clickthroughToggle.checked));
    $('#dressup-play').addEventListener('click', () => openMinigame('rps'));
    $('#dressup-snap').addEventListener('click', () => {
      if (api && api.summonToCenter) {
        closeActivePanel();
        api.summonToCenter();
        showToast('回到屏幕中央啦～');
      } else {
        showToast('浏览器预览模式中，桌宠会留在这里陪你');
      }
    });

    $('#pomodoro-close').addEventListener('click', () => closeActivePanel());
    dom.pomodoroStart.addEventListener('click', togglePomodoro);
    $('#pomodoro-reset').addEventListener('click', resetPomodoro);
    $all('[data-pomodoro]').forEach((button) => {
      button.addEventListener('click', () => {
        if (sound) sound.click();
        setPomodoroDuration(button.dataset.pomodoro);
      });
    });

    dom.actionPill.addEventListener('pointerdown', () => {
      dom.actionPill.classList.add('is-pinned');
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (activePanel) closeActivePanel();
        else if (!dom.speechBubble.hidden) hideSpeech();
      }
    });

    window.addEventListener('blur', () => {
      if (!activePanel) {
        setTimeout(syncHoverAtLastPoint, 120);
      }
    });

    // Any direct UI gesture unlocks Web Audio on Chromium.
    document.addEventListener('pointerdown', () => {
      if (sound) sound.ensureContext();
    }, { passive: true, once: true });
  }

  function setupTrayEvents() {
    if (!api) return;
    if (api.onStateSync) {
      api.onStateSync((nextState) => {
        const incoming = Save.normalizeState(nextState);
        const characterChanged = incoming.character !== state.character;
        state = incoming;
        if (characterChanged) {
          lastSnapshotCharacter = incoming.character;
          updateCharacterState({ announce: false });
        } else {
          character.setAccessory(state.accessory);
          character.setScale(state.scale);
          minigames.setCharacter(state.character);
        }
        if (sound) sound.setEnabled(state.soundEnabled);
        if (state.clickThrough) {
          closeActivePanel({ silent: true });
          document.body.classList.remove('pet-hover');
          if (api) {
            api.setHoverState(false);
            hoverSent = false;
          }
        } else {
          hoverSent = false;
        }
        renderUI();
        renderPomodoro();
      });
    }
    if (api.onTrayCommand) {
      api.onTrayCommand((command) => {
        if (!command) return;
        if (command.type === 'character' && NAMES[command.character]) {
          if (state.character !== command.character) {
            state = Save.mergeState(state, { character: command.character });
          }
          updateCharacterState({ announce: true }).then(() => renderUI());
        }
      });
    }
    if (api.onVisibilityChange) {
      api.onVisibilityChange((payload) => {
        const visible = !payload || payload.visible !== false;
        windowVisible = visible;
        applyRendererVisibility(rendererMode);
        if (engine && typeof engine.setPausedByVisibility === 'function') {
          engine.setPausedByVisibility(!visible);
        }
        if (!visible) {
          document.body.classList.remove('pet-hover');
          hoverSent = false;
        } else {
          if (live2dCharacter && typeof live2dCharacter.resize === 'function') {
            live2dCharacter.resize(true);
          }
          renderPomodoro();
        }
      });
    }
  }

  function setupPreviewToolbar() {
    if (!isPreview) return;
    $all('[data-preview-character]').forEach((button) => {
      button.addEventListener('click', () => {
        if (sound) sound.click();
        setCharacter(button.dataset.previewCharacter);
      });
    });
    if (dom.previewExpression) {
      dom.previewExpression.addEventListener('change', () => {
        const expression = dom.previewExpression.value;
        if (window.ChibiExpressions.includes(expression)) {
          engine.pauseAI(30000);
          character.setExpression(expression);
          if (sound) sound.click();
        }
      });
    }
    if (dom.previewAccessory) {
      dom.previewAccessory.addEventListener('change', () => setAccessory(dom.previewAccessory.value));
    }
    $all('[data-preview-game]').forEach((button) => {
      button.addEventListener('click', () => openMinigame(button.dataset.previewGame));
    });
    $all('[data-preview-panel]').forEach((button) => {
      button.addEventListener('click', () => openPanel(button.dataset.previewPanel));
    });
  }

  // ---------------------------------------------------------------------------
  // Cleanup / boot
  // ---------------------------------------------------------------------------

  window.addEventListener('beforeunload', () => {
    if (previewPersistTimer) clearTimeout(previewPersistTimer);
    if (hoverSyncTimer) clearInterval(hoverSyncTimer);
    if (expressionObserver) clearInterval(expressionObserver);
    if (!isPreview) {
      try {
        if (api && api.saveState) api.saveState(persistedPayload()).catch(() => {});
      } catch (_error) {}
    } else {
      try {
        localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(state));
      } catch (_error) {}
    }
    if (engine) engine.destroy();
    if (live2dCharacter) live2dCharacter.destroy();
    if (spriteCharacter) spriteCharacter.destroy();
    if (svgCharacter) svgCharacter.destroy();
    if (minigames) minigames.destroy();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
