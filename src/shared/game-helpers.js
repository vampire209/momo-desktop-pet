/*
 * Pure mini-game / UI helpers. Shared between the renderer and smoke tests.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PetGames = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const RPS_CHOICES = ['rock', 'scissors', 'paper'];
  const RPS_LABELS = { rock: '石头', scissors: '剪刀', paper: '布' };
  const RPS_EMOJI = { rock: '✊', scissors: '✌️', paper: '🖐️' };

  // Key = player choice, value = the choice that beats the player.
  const BEATS = { rock: 'paper', scissors: 'rock', paper: 'scissors' };

  function validRpsChoice(choice) {
    return RPS_CHOICES.includes(choice);
  }

  /**
   * Result from the player's perspective.
   * @returns {'win'|'lose'|'draw'}
   */
  function rpsWinner(player, pet) {
    if (!validRpsChoice(player) || !validRpsChoice(pet)) {
      throw new Error('Invalid rock-paper-scissors choice');
    }
    if (player === pet) return 'draw';
    return BEATS[player] === pet ? 'lose' : 'win';
  }

  function pickRpsPetChoice(random) {
    const r = typeof random === 'function' ? random() : Math.random();
    const index = Math.min(RPS_CHOICES.length - 1, Math.max(0, Math.floor(r * RPS_CHOICES.length)));
    return RPS_CHOICES[index];
  }

  function rpsResponse(result) {
    if (result === 'win') return { text: '呜哇！你赢了喵…下一局才不会输！', expression: 'pout', reward: 1 };
    if (result === 'lose') return { text: '诶嘿嘿，是桃桃赢啦～给你一个奖励抱抱！', expression: 'happy', reward: 3 };
    return { text: '平局！心有灵犀耶，再来一次嘛～', expression: 'blush', reward: 2 };
  }

  /**
   * Catch-the-strawberries scoring. Returns the next combo, delta score and
   * affection granted. Alarm clocks are cute but costly!
   */
  function catchItem(kind, combo) {
    const safeCombo = Math.max(0, Math.floor(Number(combo) || 0));
    if (kind === 'strawberry') {
      const nextCombo = safeCombo + 1;
      return {
        points: 10 + Math.min(10, nextCombo - 1) * 2,
        combo: nextCombo,
        affection: 0,
        cue: 'catch'
      };
    }
    if (kind === 'star') {
      const nextCombo = safeCombo + 1;
      return { points: 26 + Math.min(8, nextCombo) * 3, combo: nextCombo, affection: 1, cue: 'star' };
    }
    if (kind === 'clock') {
      return { points: -18, combo: 0, affection: 0, cue: 'clock' };
    }
    return { points: 0, combo: safeCombo, affection: 0, cue: 'none' };
  }

  const PENTATONIC_RATIOS = [
    1, 9 / 8, 5 / 4, 3 / 2, 5 / 3,
    2, 9 / 4, 5 / 2, 3, 10 / 3, 4
  ];

  function pentatonicFrequency(index, base) {
    const root = Number(base) || 523.25;
    const safe = Math.abs(Math.floor(Number(index) || 0)) % PENTATONIC_RATIOS.length;
    return root * PENTATONIC_RATIOS[safe];
  }

  function formatClock(totalSeconds) {
    const seconds = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function bubbleRadius(size, random) {
    const spread = Number(size) || 20;
    const r = typeof random === 'function' ? random() : Math.random();
    return spread * 0.55 + r * spread * 0.75;
  }

  function catchResultCopy(score, highScore, isNewRecord) {
    if (isNewRecord) return { title: '新纪录！', text: '草莓大丰收～你是最棒的！' };
    if (score >= 180) return { title: '甜度爆表！', text: '接住好多草莓，桃桃好开心！' };
    if (score >= 80) return { title: '好厉害！', text: '差一点点就破纪录啦～' };
    return { title: '再来一次嘛', text: '这次只是热身，下次一定行！' };
  }

  return {
    RPS_CHOICES,
    RPS_LABELS,
    RPS_EMOJI,
    BEATS,
    validRpsChoice,
    rpsWinner,
    pickRpsPetChoice,
    rpsResponse,
    catchItem,
    pentatonicFrequency,
    formatClock,
    bubbleRadius,
    catchResultCopy
  };
});
