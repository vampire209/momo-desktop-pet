/*
 * A tiny, 100% offline kawaii synthesizer built on the Web Audio API.
 * Every sound is generated live: no samples, no files, no network.
 */
(function () {
  'use strict';

  class CuteSynth {
    constructor(options) {
      const opts = options || {};
      this.enabled = opts.enabled !== false;
      this.volume = Number.isFinite(opts.volume) ? opts.volume : 0.2;
      this.ctx = null;
      this.master = null;
      this.compressor = null;
      this.noiseBuffer = null;
      this.lastClickAt = 0;
      this.pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return null;
        try {
          this.ctx = new AudioCtor();
          this.compressor = this.ctx.createDynamicsCompressor();
          this.compressor.threshold.value = -18;
          this.compressor.knee.value = 24;
          this.compressor.ratio.value = 4;
          this.compressor.attack.value = 0.004;
          this.compressor.release.value = 0.2;
          this.master = this.ctx.createGain();
          this.master.gain.value = this.volume;
          this.master.connect(this.compressor);
          this.compressor.connect(this.ctx.destination);
        } catch (_error) {
          this.ctx = null;
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      if (this.master) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, now, 0.03);
      }
      if (this.enabled) this.ensureContext();
    }

    setVolume(volume) {
      this.volume = Math.max(0, Math.min(0.5, Number(volume) || 0));
      if (this.master && this.enabled) {
        this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
      }
    }

    note(freq, options) {
      const ctx = this.ensureContext();
      if (!ctx || !this.enabled) return;
      const opts = options || {};
      const now = ctx.currentTime + (opts.delay || 0);
      const duration = opts.duration || 0.2;
      const attack = opts.attack || 0.008;
      const release = opts.release || duration;
      const volume = opts.volume === undefined ? 0.22 : opts.volume;
      const type = opts.type || 'sine';
      const destination = opts.destination || this.master;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.filter || 5200, now);
      filter.Q.value = opts.q || 0.6;
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), now);
      if (opts.freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqEnd), now + duration);
      }
      if (opts.detune) osc.detune.setValueAtTime(opts.detune, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(attack + 0.02, release));
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(destination);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }

    noise(options) {
      const ctx = this.ensureContext();
      if (!ctx || !this.enabled) return;
      const opts = options || {};
      if (!this.noiseBuffer) {
        const length = Math.floor(ctx.sampleRate * 0.4);
        this.noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      }
      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = opts.type || 'highpass';
      filter.frequency.value = opts.frequency || 2200;
      const gain = ctx.createGain();
      const duration = opts.duration || 0.18;
      gain.gain.setValueAtTime(opts.volume || 0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(now);
      source.stop(now + duration + 0.02);
    }

    click() {
      const now = performance.now();
      if (now - this.lastClickAt < 55) return;
      this.lastClickAt = now;
      this.note(1180, { type: 'triangle', duration: 0.06, volume: 0.1 });
      this.note(1560, { type: 'sine', duration: 0.08, volume: 0.06, delay: 0.027 });
    }

    chime(step) {
      const index = Math.abs(Math.floor(Number(step) || 0)) % this.pentatonic.length;
      this.note(this.pentatonic[index], { type: 'sine', duration: 0.8, volume: 0.19, attack: 0.007, release: 0.9 });
      this.note(this.pentatonic[index] * 2, { type: 'sine', duration: 0.5, volume: 0.055, delay: 0.01 });
    }

    sparkle() {
      const notes = [1567.98, 1760, 2093.0, 2349.32];
      notes.forEach((freq, i) => {
        this.note(freq, { type: 'sine', duration: 0.22, volume: 0.075, delay: i * 0.035 });
      });
      this.noise({ frequency: 5200, duration: 0.22, volume: 0.025 });
    }

    boing() {
      const ctx = this.ensureContext();
      if (!ctx || !this.enabled) return;
      this.note(190, {
        type: 'triangle',
        freqEnd: 430,
        duration: 0.24,
        volume: 0.18,
        attack: 0.005,
        release: 0.3
      });
      this.note(360, {
        type: 'sine',
        freqEnd: 160,
        duration: 0.3,
        volume: 0.09,
        delay: 0.035
      });
    }

    bubble(step) {
      const index = Math.abs(Math.floor(Number(step) || 0)) % this.pentatonic.length;
      this.note(this.pentatonic[index] * 1.4, {
        type: 'sine',
        freqEnd: this.pentatonic[index] * 2.2,
        duration: 0.15,
        volume: 0.13
      });
    }

    nom() {
      this.note(660, { type: 'triangle', freqEnd: 440, duration: 0.09, volume: 0.14 });
      this.note(520, { type: 'triangle', freqEnd: 340, duration: 0.12, volume: 0.11, delay: 0.09 });
      this.note(880, { type: 'sine', duration: 0.18, volume: 0.06, delay: 0.18 });
    }

    heart() {
      this.note(1046.5, { type: 'sine', duration: 0.32, volume: 0.12 });
      this.note(1318.5, { type: 'sine', duration: 0.4, volume: 0.1, delay: 0.12 });
    }

    pat() {
      this.note(783.99, { type: 'sine', duration: 0.22, volume: 0.09 });
      this.note(1046.5, { type: 'sine', duration: 0.25, volume: 0.08, delay: 0.08 });
      this.sparkle();
    }

    poke() {
      this.note(680, { type: 'triangle', freqEnd: 920, duration: 0.1, volume: 0.12 });
      this.note(1250, { type: 'sine', duration: 0.08, volume: 0.05, delay: 0.02 });
    }

    pout() {
      this.note(392, { type: 'triangle', duration: 0.18, volume: 0.13 });
      this.note(311, { type: 'triangle', duration: 0.25, volume: 0.11, delay: 0.12 });
      this.note(220, { type: 'sine', duration: 0.3, volume: 0.07, delay: 0.28 });
    }

    feed(kind) {
      const base = kind === 'boba' ? 1.0 : kind === 'pudding' ? 1.18 : 1.34;
      this.nom();
      this.note(523.25 * base, { type: 'sine', duration: 0.45, volume: 0.11, delay: 0.18 });
      this.note(659.25 * base, { type: 'sine', duration: 0.55, volume: 0.09, delay: 0.3 });
      this.sparkle();
    }

    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        this.note(freq, { type: 'triangle', duration: 0.22, volume: 0.14, delay: i * 0.075 });
      });
      this.sparkle();
    }

    lose() {
      [659.25, 523.25, 392.0].forEach((freq, i) => {
        this.note(freq, { type: 'triangle', duration: 0.25, volume: 0.11, delay: i * 0.1 });
      });
    }

    fanfare() {
      const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51];
      melody.forEach((freq, i) => {
        this.note(freq, { type: 'triangle', duration: 0.24, volume: 0.13, delay: i * 0.105 });
        this.note(freq * 2, { type: 'sine', duration: 0.18, volume: 0.04, delay: i * 0.105 });
      });
      this.sparkle();
    }

    whoosh() {
      this.noise({ frequency: 900, duration: 0.22, volume: 0.045, type: 'bandpass' });
    }

    levelUp() {
      [783.99, 987.77, 1174.66, 1567.98].forEach((freq, i) => {
        this.note(freq, { type: 'sine', duration: 0.4, volume: 0.12, delay: i * 0.08 });
      });
      this.sparkle();
    }

    clock() {
      this.note(160, { type: 'square', duration: 0.12, volume: 0.08 });
      this.note(130, { type: 'square', duration: 0.14, volume: 0.07, delay: 0.13 });
    }
  }

  window.CuteSynth = CuteSynth;
})();
