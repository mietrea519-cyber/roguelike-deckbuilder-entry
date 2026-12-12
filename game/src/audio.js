// audio.js — tiny WebAudio sound effects, synthesised, no assets.
// A soft lantern-room palette: paper cards, wooden thocks, bell tolls.

'use strict';

const SoundKit = {
  ctx: null,

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },

  tone(freq, duration, type, gain, slideTo) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    amp.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  },

  noiseBurst(duration, gain, filterFreq) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const frames = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 900;
    const amp = ctx.createGain();
    amp.gain.value = gain || 0.12;
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start();
  },

  playCard() { this.noiseBurst(0.12, 0.1, 2400); this.tone(520, 0.09, 'triangle', 0.05, 760); },
  drawCard() { this.noiseBurst(0.07, 0.05, 3200); },
  hit() { this.noiseBurst(0.16, 0.16, 700); this.tone(150, 0.18, 'square', 0.05, 70); },
  blocked() { this.tone(240, 0.12, 'triangle', 0.08, 180); },
  hurt() { this.tone(220, 0.25, 'sawtooth', 0.07, 110); },
  poisonTick() { this.tone(880, 0.14, 'sine', 0.04, 440); },
  bell() { this.tone(392, 1.1, 'sine', 0.1); this.tone(587, 0.9, 'sine', 0.05); },
  coin() { this.tone(1320, 0.09, 'square', 0.035); this.tone(1760, 0.14, 'square', 0.03); },
  victory() { [392, 494, 587, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 'triangle', 0.08), i * 140)); },
  defeat() { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => this.tone(f, 0.6, 'triangle', 0.08), i * 180)); },
};
