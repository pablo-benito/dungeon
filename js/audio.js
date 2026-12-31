// Procedural WebAudio engine. No external files.
// Everything is wrapped in try/catch: if the browser blocks audio, the game keeps working.
const midi = (semi) => 73.42 * Math.pow(2, semi / 12); // D2 as the root

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.ambBus = null;
    this.noiseBuf = null;
    this.muted = false;
    this.ready = false;
    this.scene = 'menu';
    this.floor = 0;
    this.ducked = false;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.lastAlert = 0;
    this.chords = [
      { root: 0, notes: [0, 3, 7, 12, 15, 12, 7, 3] },      // D minor
      { root: -4, notes: [0, 4, 7, 12, 16, 12, 7, 4] },     // B-flat major
      { root: 3, notes: [0, 4, 7, 12, 16, 12, 7, 4] },      // F major
      { root: -2, notes: [0, 4, 7, 12, 16, 12, 7, 4] },     // C major
    ];
  }

  init() {
    if (this.ctx) {
      this.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.62;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5;
      comp.attack.value = 0.004; comp.release.value = 0.22;
      this.master.connect(comp);
      comp.connect(c.destination);

      this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
      this.musicBus = c.createGain(); this.musicBus.gain.value = 0.52; this.musicBus.connect(this.master);
      this.ambBus = c.createGain(); this.ambBus.gain.value = 0.62; this.ambBus.connect(this.master);

      // Reusable white-noise buffer.
      const len = Math.floor(c.sampleRate * 1.2);
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      this.ready = true;
      this._buildAmbient();
      this.resume();
      this.configureScene(this.scene);
      this.nextTime = c.currentTime + 0.15;
      this.timer = setInterval(() => this._tick(), 70);
      c.addEventListener('statechange', () => { if (c.state === 'running' && this.nextTime < c.currentTime) this.nextTime = c.currentTime + 0.1; });
    } catch (err) {
      this.ready = false;
      this.ctx = null;
    }
  }

  resume() {
    try {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (err) { /* silent */ }
  }

  setMuted(m) {
    this.muted = !!m;
    try {
      if (this.master && this.ctx) {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.62, this.ctx.currentTime, 0.03);
      }
    } catch (err) { /* silent */ }
  }

  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  setScene(scene, floor = this.floor) {
    this.scene = scene;
    this.floor = floor;
    if (this.ready) this.configureScene(scene);
  }

  configureScene(scene) {
    try {
      if (!this.ready) return;
      const c = this.ctx, t = c.currentTime;
      const musicVol = scene === 'boss' ? 0.66 : scene === 'menu' ? 0.42 : 0.52;
      this.musicBus.gain.setTargetAtTime(this.ducked ? musicVol * 0.35 : musicVol, t, 0.25);
      const ambVol = scene === 'menu' ? 0.72 : 0.58;
      this.ambBus.gain.setTargetAtTime(this.ducked ? ambVol * 0.5 : ambVol, t, 0.4);
      this.step = 0;
      this.nextTime = t + 0.1;
    } catch (err) { /* silent */ }
  }

  setDucked(v) {
    this.ducked = !!v;
    if (this.ready) this.configureScene(this.scene);
  }

  _buildAmbient() {
    try {
      const c = this.ctx;
      // Underground wind: filtered noise with slow oscillation.
      const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 170; bp.Q.value = 0.7;
      const ng = c.createGain(); ng.gain.value = 0.055;
      src.connect(bp); bp.connect(ng); ng.connect(this.ambBus); src.start();
      const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
      const lfoG = c.createGain(); lfoG.gain.value = 55;
      lfo.connect(lfoG); lfoG.connect(bp.frequency); lfo.start();

      // Low drone in D.
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 210; lp.Q.value = 1.2;
      lp.connect(this.ambBus);
      const drone = (freq, type, g, detune = 0) => {
        const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
        const gg = c.createGain(); gg.gain.value = g;
        o.connect(gg); gg.connect(lp); o.start();
      };
      drone(36.71, 'sawtooth', 0.055, -4);
      drone(55.0, 'triangle', 0.07, 3);
      drone(73.42, 'sine', 0.045, 0);
      const dl = c.createOscillator(); dl.frequency.value = 0.11;
      const dlg = c.createGain(); dlg.gain.value = 60;
      dl.connect(dlg); dlg.connect(lp.frequency); dl.start();
    } catch (err) { /* silent */ }
  }

  _tick() {
    try {
      if (!this.ready || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (this.nextTime < now - 0.25) this.nextTime = now + 0.05;
      const bpm = this.scene === 'boss' ? 112 : this.scene === 'menu' ? 70 : 88;
      const stepDur = 30 / bpm; // eighth notes
      let guard = 0;
      while (this.nextTime < now + 0.24 && guard++ < 12) {
        this._scheduleStep(this.step, this.nextTime, stepDur);
        this.step++;
        this.nextTime += stepDur;
      }
    } catch (err) { /* silent */ }
  }

  _scheduleStep(step, t, stepDur) {
    const scene = this.scene;
    const bar = Math.floor(step / 8);
    const idx = step % 8;
    const chord = this.chords[bar % 4];
    const trans = Math.pow(2, this.floor / 12);
    const root = midi(chord.root) * 0.5 * trans; // one octave down for the bass
    const mb = this.musicBus;
    if (scene === 'menu') {
      if (idx === 0 || idx === 4) this._tone(root, 1.9, { type: 'sine', vol: 0.085, dest: mb, attack: 0.35, when: t });
      if (idx % 2 === 0) {
        const note = root * 4 * Math.pow(2, chord.notes[idx] / 12);
        this._tone(note, 1.1, { type: 'sine', vol: 0.032, dest: mb, attack: 0.08, when: t });
      }
      if (idx === 2 || idx === 6) this._tone(root * 2 * Math.pow(2, chord.notes[idx] / 12), 0.9, { type: 'triangle', vol: 0.02, dest: mb, when: t });
    } else if (scene === 'explore') {
      if (idx === 0 || idx === 3 || idx === 4 || idx === 6) {
        this._tone(root * (idx === 3 ? 1.5 : 1), 0.42, { type: 'sawtooth', vol: 0.075, dest: mb, when: t, cutoff: 360 });
      }
      const n = root * 4 * Math.pow(2, chord.notes[idx] / 12);
      this._tone(n, 0.34, { type: 'triangle', vol: idx % 2 === 0 ? 0.038 : 0.025, dest: mb, when: t });
      if (idx === 0) this._tone(root * 8, 1.2, { type: 'sine', vol: 0.014, dest: mb, when: t, attack: 0.2 });
    } else if (scene === 'boss') {
      // Pulsing bass, tense arpeggio and deep percussion.
      this._tone(root * (idx % 4 === 2 ? 1.5 : 1), 0.26, { type: 'sawtooth', vol: idx % 2 === 0 ? 0.09 : 0.055, dest: mb, when: t, cutoff: 440 });
      const n = root * 4 * Math.pow(2, chord.notes[idx] / 12);
      this._tone(n, 0.22, { type: 'triangle', vol: 0.04, dest: mb, when: t });
      if (idx === 0 || idx === 4) this._kick(t, 0.22, mb);
      if (idx === 2 || idx === 6) this._noise(t, 0.07, { vol: 0.045, type: 'highpass', freq: 5200, dest: mb });
      if (idx === 0) this._tone(root * 8, 1.5, { type: 'sawtooth', vol: 0.014, dest: mb, when: t, attack: 0.3, cutoff: 900 });
    }
    // Occasional cave drip.
    if (step % 16 === 11) {
      const f = 1100 + (bar % 3) * 140;
      this._tone(f, 0.22, { type: 'sine', vol: 0.022, to: f * 0.62, dest: this.ambBus, when: t + 0.05 });
    }
  }

  _tone(freq, dur, { type = 'sine', vol = 0.1, to = null, attack = 0.008, dest = null, when = 0, cutoff = 0, vibrato = 0 } = {}) {
    const c = this.ctx;
    const t = when || c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    if (vibrato) {
      const v = c.createOscillator(); v.frequency.value = 5.5;
      const vg = c.createGain(); vg.gain.value = vibrato;
      v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + dur + 0.05);
    }
    const a = Math.min(attack, dur * 0.85);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (cutoff) {
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.8;
      o.connect(f); node = f;
    }
    node.connect(g); g.connect(dest || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.04);
  }

  _noise(when, dur, { vol = 0.15, type = 'lowpass', freq = 800, q = 0.8, to = null, dest = null, attack = 0.005 } = {}) {
    const c = this.ctx;
    const t = when || c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
    const g = c.createGain();
    const a = Math.min(attack, dur * 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || this.sfxBus);
    src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.04);
  }

  _kick(when, vol, dest) {
    this._tone(120, 0.22, { type: 'sine', vol, to: 42, dest, when, attack: 0.004 });
    this._noise(when, 0.08, { vol: vol * 0.35, type: 'lowpass', freq: 260, dest });
  }

  play(name) {
    if (!this.ready || !this.ctx) return;
    try {
      if (this.ctx.state === 'suspended') this.resume();
      const t = this.ctx.currentTime + 0.005;
      const sb = this.sfxBus;
      switch (name) {
        case 'swing':
          this._noise(t, 0.15, { vol: 0.16, type: 'bandpass', freq: 1500, q: 1.4, to: 420, dest: sb });
          this._tone(310, 0.09, { type: 'triangle', vol: 0.035, to: 150, when: t, dest: sb });
          break;
        case 'hit':
          this._noise(t, 0.09, { vol: 0.28, type: 'lowpass', freq: 900, to: 220, dest: sb });
          this._tone(150, 0.13, { type: 'sine', vol: 0.26, to: 58, when: t, dest: sb });
          break;
        case 'crit':
          this._noise(t, 0.12, { vol: 0.34, type: 'bandpass', freq: 1400, to: 300, q: 1.1, dest: sb });
          this._tone(170, 0.16, { type: 'sine', vol: 0.28, to: 55, when: t, dest: sb });
          this._tone(1180, 0.2, { type: 'triangle', vol: 0.12, to: 1750, when: t, dest: sb });
          break;
        case 'kill':
          this._tone(190, 0.34, { type: 'sawtooth', vol: 0.13, to: 48, when: t, dest: sb, cutoff: 700 });
          this._noise(t, 0.3, { vol: 0.17, type: 'lowpass', freq: 760, to: 160, dest: sb });
          break;
        case 'hurt':
          this._tone(240, 0.26, { type: 'sawtooth', vol: 0.16, to: 82, when: t, dest: sb, cutoff: 900 });
          this._noise(t, 0.16, { vol: 0.22, type: 'lowpass', freq: 1000, to: 300, dest: sb });
          break;
        case 'coin':
          this._tone(1318, 0.09, { type: 'triangle', vol: 0.11, when: t, dest: sb });
          this._tone(1760, 0.15, { type: 'triangle', vol: 0.1, when: t + 0.055, dest: sb });
          break;
        case 'potion':
          for (let i = 0; i < 3; i++) this._tone(300 + i * 90, 0.12, { type: 'sine', vol: 0.1, to: 560 + i * 80, when: t + i * 0.075, dest: sb });
          this._tone(523, 0.35, { type: 'sine', vol: 0.06, when: t + 0.24, dest: sb });
          break;
        case 'altarHeal':
          [392, 523.25, 659.25, 783.99].forEach((f, i) => this._tone(f, 0.5, { type: 'sine', vol: 0.085, when: t + i * 0.06, dest: sb, attack: 0.03 }));
          this._tone(1046.5, 0.7, { type: 'triangle', vol: 0.045, when: t + 0.26, dest: sb });
          this._noise(t, 0.6, { vol: 0.04, type: 'highpass', freq: 5200, dest: sb, attack: 0.12 });
          break;
        case 'altarTrap':
          this._noise(t, 0.3, { vol: 0.28, type: 'lowpass', freq: 1200, to: 180, dest: sb });
          this._tone(146.8, 0.4, { type: 'sawtooth', vol: 0.16, to: 62, when: t, dest: sb, cutoff: 600 });
          this._tone(311.1, 0.32, { type: 'square', vol: 0.08, to: 98, when: t + 0.02, dest: sb, cutoff: 700 });
          break;
        case 'dash':
          this._noise(t, 0.2, { vol: 0.2, type: 'bandpass', freq: 1700, q: 1.1, to: 330, dest: sb });
          this._tone(520, 0.14, { type: 'sine', vol: 0.05, to: 980, when: t, dest: sb });
          break;
        case 'levelup':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            this._tone(f, 0.5, { type: 'triangle', vol: 0.12, when: t + i * 0.085, dest: sb });
            this._tone(f * 2, 0.4, { type: 'sine', vol: 0.04, when: t + i * 0.085, dest: sb });
          });
          this._noise(t, 0.8, { vol: 0.05, type: 'highpass', freq: 5000, dest: sb, attack: 0.15 });
          break;
        case 'bossRoar':
          this._tone(92, 1.15, { type: 'sawtooth', vol: 0.24, to: 42, when: t, dest: sb, cutoff: 420, vibrato: 14, attack: 0.08 });
          this._noise(t, 1.1, { vol: 0.24, type: 'lowpass', freq: 520, to: 110, dest: sb, attack: 0.1 });
          this._tone(140, 0.9, { type: 'square', vol: 0.07, to: 70, when: t + 0.05, dest: sb, cutoff: 500 });
          break;
        case 'slam':
          this._noise(t, 0.5, { vol: 0.42, type: 'lowpass', freq: 520, to: 70, dest: sb });
          this._tone(92, 0.55, { type: 'sine', vol: 0.42, to: 30, when: t, dest: sb });
          this._tone(180, 0.2, { type: 'square', vol: 0.09, to: 60, when: t, dest: sb, cutoff: 500 });
          break;
        case 'bone':
          this._noise(t, 0.16, { vol: 0.12, type: 'bandpass', freq: 2300, q: 2, to: 700, dest: sb });
          this._tone(640, 0.14, { type: 'triangle', vol: 0.07, to: 280, when: t, dest: sb });
          break;
        case 'summon':
          this._tone(146, 0.65, { type: 'triangle', vol: 0.15, to: 294, when: t, dest: sb, attack: 0.08 });
          this._tone(440, 0.6, { type: 'sine', vol: 0.07, to: 880, when: t + 0.05, dest: sb, attack: 0.1 });
          this._noise(t, 0.55, { vol: 0.1, type: 'bandpass', freq: 500, to: 1800, q: 1.8, dest: sb, attack: 0.1 });
          break;
        case 'chest':
          this._tone(130, 0.22, { type: 'square', vol: 0.06, to: 90, when: t, dest: sb, cutoff: 520 });
          [392, 523.25, 659.25, 783.99].forEach((f, i) => this._tone(f, 0.4, { type: 'triangle', vol: 0.09, when: t + 0.16 + i * 0.07, dest: sb }));
          break;
        case 'stairs':
          this._noise(t, 0.7, { vol: 0.16, type: 'bandpass', freq: 900, to: 180, q: 1.1, dest: sb, attack: 0.1 });
          [146.8, 196, 293.7].forEach((f, i) => this._tone(f, 0.85, { type: 'sine', vol: 0.09, when: t + i * 0.08, dest: sb, attack: 0.08 }));
          break;
        case 'alert':
          if (this.ctx.currentTime - this.lastAlert < 0.12) break;
          this.lastAlert = this.ctx.currentTime;
          this._tone(740, 0.09, { type: 'triangle', vol: 0.055, to: 920, when: t, dest: sb });
          break;
        case 'telegraph':
          this._tone(220, 0.22, { type: 'sawtooth', vol: 0.035, to: 330, when: t, dest: sb, cutoff: 700, attack: 0.04 });
          break;
        case 'sealed':
          this._tone(110, 0.25, { type: 'square', vol: 0.09, when: t, dest: sb, cutoff: 420 });
          this._tone(98, 0.28, { type: 'square', vol: 0.08, when: t + 0.09, dest: sb, cutoff: 380 });
          break;
        case 'levelReady':
          this._tone(880, 0.2, { type: 'triangle', vol: 0.08, when: t, dest: sb });
          this._tone(1174.7, 0.32, { type: 'triangle', vol: 0.08, when: t + 0.08, dest: sb });
          break;
        case 'dashReady':
          this._tone(660, 0.1, { type: 'sine', vol: 0.025, to: 880, when: t, dest: sb });
          break;
        case 'ui':
          this._tone(620, 0.07, { type: 'triangle', vol: 0.075, to: 820, when: t, dest: sb });
          break;
        case 'defeat':
          [293.66, 233.08, 185, 146.83, 110].forEach((f, i) => this._tone(f, 1.2, { type: 'sawtooth', vol: 0.11, when: t + i * 0.22, dest: sb, cutoff: 600, attack: 0.05 }));
          this._noise(t, 1.8, { vol: 0.12, type: 'lowpass', freq: 360, to: 80, dest: sb, attack: 0.2 });
          break;
        case 'victory':
          [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((f, i) => {
            this._tone(f, 1.6, { type: 'triangle', vol: 0.1, when: t + i * 0.13, dest: sb, attack: 0.03 });
            this._tone(f * 0.5, 1.9, { type: 'sine', vol: 0.09, when: t + i * 0.13, dest: sb, attack: 0.08 });
          });
          [1046.5, 1318.5, 1568, 2093].forEach((f, i) => this._tone(f, 0.6, { type: 'sine', vol: 0.05, when: t + 0.85 + i * 0.09, dest: sb }));
          this._noise(t, 1.6, { vol: 0.05, type: 'highpass', freq: 6000, dest: sb, attack: 0.4 });
          break;
        case 'equip':
          this._tone(392, 0.12, { type: 'triangle', vol: 0.09, when: t, dest: sb });
          this._tone(587.33, 0.2, { type: 'triangle', vol: 0.1, when: t + 0.07, dest: sb });
          this._tone(783.99, 0.3, { type: 'sine', vol: 0.08, when: t + 0.14, dest: sb });
          break;
        case 'upgrade':
          [659.25, 880, 1174.7].forEach((f, i) => this._tone(f, 0.45, { type: 'triangle', vol: 0.11, when: t + i * 0.07, dest: sb }));
          this._noise(t, 0.5, { vol: 0.05, type: 'highpass', freq: 4200, dest: sb, attack: 0.04 });
          break;
        case 'portal':
          this._tone(196, 1.0, { type: 'sine', vol: 0.12, to: 392, when: t, dest: sb, attack: 0.15 });
          this._tone(293.66, 1.0, { type: 'triangle', vol: 0.08, to: 587.33, when: t + 0.1, dest: sb, attack: 0.15 });
          break;
        default: break;
      }
    } catch (err) { /* nunca romper el juego por audio */ }
  }
}
