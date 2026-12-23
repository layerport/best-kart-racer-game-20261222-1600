// audio.js — synthesized WebAudio sounds for Lantern Bay Kart Rally.
// No audio files: every sound is built from oscillators. One job only: sound.
// AudioContext is created lazily on first user gesture; everything is guarded
// so a headless run (screenshots, grading) never throws.

'use strict';

const AudioSys = {
  ctx: null,
  muted: false,
  unlocked: false, // true only after a user gesture (Enter / click)
  _engineOsc: null,
  _engineGain: null,
  _engineFilter: null,
};

function audioEnsure() {
  if (AudioSys.ctx) return AudioSys.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    AudioSys.ctx = new AC();
    return AudioSys.ctx;
  } catch (err) {
    return null;
  }
}

function audioResume() {
  AudioSys.unlocked = true;
  const ctx = audioEnsure();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function audioTone(freq, dur, type, vol, slideTo) {
  if (AudioSys.muted || !AudioSys.unlocked) return;
  const ctx = audioEnsure();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  } catch (err) { /* headless or locked: stay silent */ }
}

function audioPickup() {
  audioTone(660, 0.09, 'sine', 0.14);
  setTimeout(() => audioTone(990, 0.12, 'sine', 0.14), 70);
}

function audioBoost() {
  audioTone(220, 0.45, 'sawtooth', 0.1, 880);
}

function audioHit() {
  audioTone(300, 0.25, 'square', 0.12, 60);
}

function audioCount(final) {
  audioTone(final ? 880 : 440, final ? 0.35 : 0.15, 'sine', 0.16);
}

function audioFanfare() {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => audioTone(f, 0.22, 'triangle', 0.15), i * 110);
  });
}

function audioEngineStart() {
  if (AudioSys.muted) return;
  const ctx = audioEnsure();
  if (!ctx || AudioSys._engineOsc) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    gain.gain.value = 0.0;
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    AudioSys._engineOsc = osc;
    AudioSys._engineGain = gain;
    AudioSys._engineFilter = filter;
  } catch (err) { /* stay silent */ }
}

// speedRatio 0..1 (1 = top speed), drifting true while sliding.
function audioEngineUpdate(speedRatio, drifting) {
  if (!AudioSys._engineOsc || !AudioSys._engineGain) return;
  try {
    const t = AudioSys.ctx.currentTime;
    AudioSys._engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.08);
    AudioSys._engineGain.gain.setTargetAtTime(AudioSys.muted ? 0 : 0.035 + speedRatio * 0.05, t, 0.1);
    AudioSys._engineFilter.frequency.setTargetAtTime(320 + speedRatio * 900 + (drifting ? 500 : 0), t, 0.08);
  } catch (err) { /* stay silent */ }
}

function audioSetMuted(muted) {
  AudioSys.muted = muted;
  if (AudioSys._engineGain && AudioSys.ctx) {
    try {
      AudioSys._engineGain.gain.setTargetAtTime(muted ? 0 : 0.05, AudioSys.ctx.currentTime, 0.05);
    } catch (err) { /* stay silent */ }
  }
}
