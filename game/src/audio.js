// audio.js — everything you hear is synthesized live with WebAudio: an engine
// hum that follows your speed, a tiny bassline, and one-shot effects. There
// are no audio files; the engine starts on the first key press or click.

const AudioEngine = {
  ctx: null,
  master: null,
  engineOsc1: null,
  engineOsc2: null,
  engineGain: null,
  engineFilter: null,
  musicTimer: 0,
  musicStep: 0,
  enabled: true,

  /** Create the context on a user gesture; safe to call repeatedly. */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 700;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 58;
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'square';
      this.engineOsc2.frequency.value = 116;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.4;
      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(g2);
      g2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc1.start();
      this.engineOsc2.start();
    } catch (err) {
      this.ctx = null;
    }
  },

  /** Engine pitch and volume follow the player's speed; quiet on the grid. */
  setEngine(speedRatio, drifting, racing) {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const target = racing ? 0.05 + speedRatio * 0.075 : 0;
    this.engineGain.gain.setTargetAtTime(target, t, 0.08);
    const base = 52 + speedRatio * 105 + (drifting ? 26 : 0);
    this.engineOsc1.frequency.setTargetAtTime(base, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(base * 2.01, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, t, 0.1);
  },

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (err) { /* audio is decoration; never break the game */ }
  },

  noise(dur, vol, filterFreq) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 1200;
      const g = this.ctx.createGain();
      g.gain.value = vol || 0.25;
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t);
    } catch (err) { /* audio is decoration; never break the game */ }
  },

  countdownBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.45 : 0.16, 'square', 0.22);
  },

  pickup() {
    this.tone(660, 0.09, 'sine', 0.22);
    setTimeout(() => this.tone(990, 0.12, 'sine', 0.22), 70);
  },

  boost() {
    this.noise(0.5, 0.3, 900);
    this.tone(220, 0.4, 'sawtooth', 0.14, 660);
  },

  shellFire() {
    this.noise(0.18, 0.22, 2400);
  },

  hit() {
    this.tone(160, 0.25, 'square', 0.28, 55);
    this.noise(0.22, 0.3, 500);
  },

  spin() {
    this.tone(700, 0.5, 'sine', 0.2, 140);
  },

  fanfare() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.28, 'triangle', 0.26), i * 130));
  },

  /** A lazy bassline: two bars of a I–vi–IV–V walk, stepped by the game loop. */
  musicStepTick(dt, racing) {
    if (!this.ctx || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.21;
    const roots = [110, 87.31, 98, 123.47];
    const bar = Math.floor(this.musicStep / 8) % 4;
    const beat = this.musicStep % 8;
    const root = roots[bar];
    if (beat === 0 || beat === 3 || beat === 6) this.tone(root, 0.2, 'triangle', 0.1);
    if (beat === 4) this.tone(root * 1.5, 0.16, 'triangle', 0.08);
    this.musicStep++;
  },
};
