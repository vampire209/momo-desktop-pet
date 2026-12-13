/*
 * Save-state schema, sanitisation and affection progression. Used by the
 * Electron main process and by the smoke-test suite.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PetSave = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CHARACTERS = ['yuki', 'momo', 'mao'];
  const ACCESSORIES = ['catEars', 'ribbon', 'starClip', 'headphones'];
  const SCALES = ['small', 'medium', 'large'];
  const XP_PER_LEVEL = 100;

  const DEFAULT_STATE = Object.freeze({
    version: 1,
    character: 'yuki',
    accessory: 'catEars',
    scale: 'medium',
    affection: 0,
    level: 1,
    mood: 72,
    highScore: 0,
    soundEnabled: true,
    clickThrough: false,
    position: null
  });

  function finiteInt(value, fallback, min, max) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return fallback;
    if (min !== undefined && n < min) return min;
    if (max !== undefined && n > max) return max;
    return n;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function levelFromAffection(affection) {
    const xp = Math.max(0, finiteInt(affection, 0));
    return Math.max(1, Math.floor(xp / XP_PER_LEVEL) + 1);
  }

  function xpIntoLevel(affection) {
    const xp = Math.max(0, finiteInt(affection, 0));
    return xp % XP_PER_LEVEL;
  }

  function xpProgress(affection) {
    return clamp(xpIntoLevel(affection) / XP_PER_LEVEL, 0, 1);
  }

  function normalizePosition(position) {
    if (!position || typeof position !== 'object') return null;
    const x = Math.round(Number(position.x));
    const y = Math.round(Number(position.y));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x: clamp(x, -10000, 20000), y: clamp(y, -10000, 20000) };
  }

  function normalizeState(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const affection = Math.max(0, finiteInt(source.affection, 0));
    return {
      version: 1,
      character: CHARACTERS.includes(source.character) ? source.character : 'yuki',
      accessory: ACCESSORIES.includes(source.accessory) ? source.accessory : 'catEars',
      scale: SCALES.includes(source.scale) ? source.scale : 'medium',
      affection,
      level: levelFromAffection(affection),
      mood: clamp(finiteInt(source.mood, DEFAULT_STATE.mood), 0, 100),
      highScore: Math.max(0, finiteInt(source.highScore, 0)),
      soundEnabled: source.soundEnabled === undefined ? true : Boolean(source.soundEnabled),
      clickThrough: Boolean(source.clickThrough),
      position: normalizePosition(source.position)
    };
  }

  function mergeState(current, patch) {
    const base = normalizeState(current);
    if (!patch || typeof patch !== 'object') return base;
    return normalizeState(Object.assign({}, base, patch, {
      // These are not user-settable through a patch.
      version: 1
    }));
  }

  function addAffection(state, amount, moodAmount) {
    const base = normalizeState(state);
    const beforeLevel = base.level;
    const affection = Math.max(0, base.affection + finiteInt(amount, 0));
    const mood = clamp(base.mood + finiteInt(moodAmount, 0), 0, 100);
    const level = levelFromAffection(affection);
    return {
      state: Object.assign({}, base, { affection, mood, level }),
      leveledUp: level > beforeLevel,
      gained: affection - base.affection
    };
  }

  function awardHighScore(state, score) {
    const base = normalizeState(state);
    const candidate = Math.max(0, finiteInt(score, 0));
    const isNewRecord = candidate > base.highScore;
    return {
      state: Object.assign({}, base, { highScore: isNewRecord ? candidate : base.highScore }),
      isNewRecord
    };
  }

  return {
    CHARACTERS,
    ACCESSORIES,
    SCALES,
    XP_PER_LEVEL,
    DEFAULT_STATE,
    levelFromAffection,
    xpIntoLevel,
    xpProgress,
    normalizePosition,
    normalizeState,
    mergeState,
    addAffection,
    awardHighScore
  };
});
