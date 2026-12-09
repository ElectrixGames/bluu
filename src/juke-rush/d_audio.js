/* ============================================================
   SOUND: everything is synthesized (no files to load)
   ============================================================ */
const SFX = {
  ac: null, master: null, vol: 0.8, noiseBuf: null, beatT: 0, drumT: 0, step: 0, windG: null,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    this.master = this.ac.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ac.destination);
    const n = this.ac.sampleRate, b = this.noiseBuf = this.ac.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  },
  t() { return this.ac.currentTime; },
  tone(f, dur, o) {
    if (!this.ac) return; o = o || {}; const t = this.t() + (o.at || 0), g = this.ac.createGain(), os = this.ac.createOscillator();
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t + (o.a || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    os.connect(g); g.connect(o.dest || this.master); os.start(t); os.stop(t + dur + 0.05);
  },
  noise(dur, o) {
    if (!this.ac) return; o = o || {}; const t = this.t() + (o.at || 0), s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t + dur); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t + (o.a || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  play(k, v) {
    if (!this.ac) return; v = v == null ? 1 : v;
    switch (k) {
      case 'juke': this.noise(0.22, { f: 900, fto: 3500, q: 2, v: 0.25 * v }); this.tone(500, 0.12, { to: 900, type: 'triangle', v: 0.08 * v }); break;
      case 'brake': this.noise(0.3, { f: 2600, fto: 1200, q: 5, v: 0.22 * v }); this.tone(1800, 0.2, { to: 1400, type: 'sawtooth', v: 0.03 * v }); break;
      case 'lunge': this.noise(0.25, { f: 400, fto: 2400, q: 1.5, v: 0.3 * v }); break;
      case 'miss': this.tone(300, 0.25, { to: 120, type: 'triangle', v: 0.15 * v }); break;
      case 'bonk': this.tone(700, 0.18, { to: 180, type: 'sine', v: 0.5 * v }); this.tone(1400, 0.08, { type: 'square', v: 0.06 * v }); this.noise(0.08, { f: 3000, v: 0.15 * v }); break;
      case 'boom': this.tone(140, 0.6, { to: 35, type: 'sine', v: 0.7 * v }); this.noise(0.5, { ft: 'lowpass', f: 1500, fto: 100, v: 0.45 * v }); break;
      case 'horn': for (const f of [440, 554, 659]) this.tone(f, 0.55, { type: 'sawtooth', v: 0.08 * v, a: 0.02 }); break;
      case 'coin': this.tone(988, 0.08, { type: 'square', v: 0.07 * v }); this.tone(1319, 0.22, { type: 'square', v: 0.07 * v, at: 0.07 }); break;
      case 'coinBig': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.16, { type: 'square', v: 0.07 * v, at: i * 0.05 })); break;
      case 'ankle': this.noise(0.12, { f: 2500, q: 0.7, v: 0.5 * v }); this.tone(220, 0.15, { to: 90, type: 'square', v: 0.15 * v }); this.noise(1.2, { f: 700, fto: 1100, q: 0.5, v: 0.18 * v, a: 0.25, at: 0.1 }); [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', v: 0.12 * v, at: 0.15 + i * 0.07 })); break;
      case 'revive': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, { type: 'sine', v: 0.15 * v, at: i * 0.06 })); break;
      case 'down': this.tone(500, 0.5, { to: 90, type: 'triangle', v: 0.25 * v }); break;
      case 'safe': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.35, { type: 'square', v: 0.06 * v, at: i * 0.08 })); this.noise(0.6, { f: 5000, q: 0.5, v: 0.05 * v, a: 0.1 }); break;
      case 'beep': this.tone(660, 0.12, { type: 'square', v: 0.08 * v }); break;
      case 'go': this.tone(1320, 0.4, { type: 'square', v: 0.09 * v }); this.tone(660, 0.4, { type: 'square', v: 0.06 * v }); break;
      case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', v: 0.15 * v, at: i * 0.1 })); break;
      case 'lose': [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', v: 0.13 * v, at: i * 0.14 })); break;
      case 'ability': this.tone(300, 0.3, { to: 1200, type: 'sawtooth', v: 0.06 * v }); this.noise(0.25, { f: 1500, fto: 4000, v: 0.12 * v }); break;
      case 'boost': this.tone(200, 0.4, { to: 900, type: 'sawtooth', v: 0.08 * v }); this.noise(0.4, { f: 600, fto: 3000, v: 0.15 * v }); break;
      case 'laser': this.tone(1200, 0.2, { to: 300, type: 'sawtooth', v: 0.07 * v }); break;
      case 'event': this.tone(220, 0.8, { to: 440, type: 'sawtooth', v: 0.08 * v, a: 0.1 }); this.tone(330, 0.8, { to: 660, type: 'sawtooth', v: 0.06 * v, a: 0.1 }); break;
      case 'tele': this.tone(400, 0.25, { to: 800, type: 'square', v: 0.05 * v }); break;
      case 'click': this.tone(900, 0.05, { type: 'square', v: 0.05 * v }); break;
      case 'hook': this.noise(0.3, { f: 3000, fto: 800, q: 3, v: 0.2 * v }); this.tone(900, 0.1, { type: 'square', v: 0.05 * v, at: 0.25 }); break;
      case 'level': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.18, { type: 'square', v: 0.06 * v, at: i * 0.08 })); break;
    }
  },
  // the closer the chaser, the faster the heart and the busier the drums
  update(dt, danger, active) {
    if (!this.ac) return;
    if (!active) { this.beatT = 0; return; }
    if (danger > 0.05) {
      this.beatT -= dt;
      if (this.beatT <= 0) {
        const iv = lerp(1.0, 0.33, danger); this.beatT = iv;
        this.tone(58, 0.16, { to: 40, v: 0.35 * (0.4 + danger * 0.6) }); this.tone(52, 0.14, { to: 36, v: 0.28 * (0.4 + danger * 0.6), at: 0.17 * iv / 0.6 });
      }
    }
    // chase drums
    if (danger > 0.3) {
      this.drumT -= dt;
      if (this.drumT <= 0) {
        const bpm = lerp(120, 175, danger); this.drumT = 60 / bpm / 2; const s = this.step++ % 8;
        if (s === 0 || s === 4 || (danger > 0.7 && s === 6)) this.tone(90, 0.12, { to: 45, v: 0.18 * danger });
        if (s === 2 || s === 6) this.noise(0.1, { f: 1800, q: 0.8, v: 0.09 * danger });
        this.noise(0.03, { f: 8000, q: 1, v: 0.035 * danger });
      }
    }
  },
  wind(on) {
    if (!this.ac) return;
    if (on && !this.windG) { const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.6; g.gain.value = 0; g.gain.linearRampToValueAtTime(0.15, this.t() + 1); s.connect(f); f.connect(g); g.connect(this.master); s.start(); this.windG = { s, g }; }
    else if (!on && this.windG) { const w = this.windG; this.windG = null; w.g.gain.linearRampToValueAtTime(0, this.t() + 1); w.s.stop(this.t() + 1.1); }
  },
};
