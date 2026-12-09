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
      case 'hit': this.noise(0.09, { ft: 'lowpass', f: 1400 + Math.random() * 600, v: 0.35 * v }); this.tone(140 + Math.random() * 40, 0.08, { to: 70, type: 'triangle', v: 0.25 * v }); break;
      case 'break': this.noise(0.22, { ft: 'lowpass', f: 2200, fto: 300, v: 0.45 * v }); this.tone(110, 0.15, { to: 50, type: 'square', v: 0.08 * v }); break;
      case 'gem0': this.tone(880, 0.12, { type: 'triangle', v: 0.12 * v }); break;
      case 'gem1': [784, 1047].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', v: 0.13 * v, at: i * 0.07 })); break;
      case 'gem2': [659, 880, 1175].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', v: 0.14 * v, at: i * 0.08 })); break;
      case 'gem3': [523, 784, 1047, 1568].forEach((f, i) => this.tone(f, 0.35, { type: 'sine', v: 0.18 * v, at: i * 0.09 })); this.noise(0.6, { f: 6000, q: 0.6, v: 0.05 * v, a: 0.1 }); break;
      case 'coins': for (let i = 0; i < 6; i++) this.tone(1200 + Math.random() * 900, 0.08, { type: 'square', v: 0.05 * v, at: i * 0.05 }); break;
      case 'deny': this.tone(200, 0.18, { type: 'square', v: 0.07 * v }); this.tone(150, 0.2, { type: 'square', v: 0.07 * v, at: 0.1 }); break;
      case 'click': this.tone(900, 0.05, { type: 'square', v: 0.05 * v }); break;
      case 'open': this.tone(520, 0.08, { type: 'triangle', v: 0.08 * v }); this.tone(780, 0.1, { type: 'triangle', v: 0.08 * v, at: 0.05 }); break;
      case 'upgrade': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.2, { type: 'square', v: 0.07 * v, at: i * 0.07 })); break;
      case 'drink': this.noise(0.4, { f: 600, fto: 2400, q: 4, v: 0.15 * v }); [660, 990].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', v: 0.12 * v, at: 0.3 + i * 0.1 })); break;
      case 'rebirth': [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.6, { type: 'sawtooth', v: 0.05 * v, at: i * 0.09 })); this.tone(55, 1.5, { to: 30, v: 0.4 * v }); break;
      case 'event': this.tone(220, 0.9, { to: 440, type: 'sawtooth', v: 0.08 * v, a: 0.1 }); this.tone(330, 0.9, { to: 660, type: 'sawtooth', v: 0.06 * v, a: 0.1 }); break;
      case 'jump': this.tone(300, 0.1, { to: 500, type: 'triangle', v: 0.06 * v }); break;
      case 'land': this.noise(0.06, { ft: 'lowpass', f: 600, v: 0.12 * v }); break;
      case 'tp': this.tone(200, 0.4, { to: 1200, type: 'sine', v: 0.12 * v }); this.noise(0.4, { f: 2000, fto: 5000, v: 0.08 * v }); break;
      case 'flex': [880, 1109, 1319, 1760].forEach((f, i) => this.tone(f, 0.3, { type: 'square', v: 0.05 * v, at: i * 0.06 })); break;
      // cutscene sounds
      case 'hum': { const t = this.t(), g = this.ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 * v, t + 0.8); g.gain.setValueAtTime(0.16 * v, t + (this.humLen || 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + (this.humLen || 3) + 0.3); g.connect(this.master);
        for (const f of [55, 55.6, 110.4, 165]) { const o = this.ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2, t + (this.humLen || 3)); const lp = this.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(2400, t + (this.humLen || 3)); o.connect(lp); lp.connect(g); o.start(t); o.stop(t + (this.humLen || 3) + 0.4); } break; }
      case 'drop': this.tone(120, 1.4, { to: 28, type: 'sine', v: 0.9 * v }); this.tone(60, 1.2, { to: 30, type: 'square', v: 0.1 * v }); this.noise(0.8, { ft: 'lowpass', f: 3000, fto: 80, v: 0.5 * v }); [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.9, { type: 'triangle', v: 0.09 * v, at: 0.05 + i * 0.04 })); break;
      case 'rune': this.tone(1400 + Math.random() * 800, 0.15, { type: 'sine', v: 0.05 * v }); break;
      case 'flash': this.noise(0.25, { f: 3000, fto: 800, q: 0.5, v: 0.3 * v }); this.tone(90, 0.3, { to: 40, v: 0.4 * v }); break;
      case 'glitch': for (let i = 0; i < 5; i++) { this.noise(0.04, { f: 400 + Math.random() * 6000, q: 6, v: 0.3 * v, at: i * 0.05 }); this.tone(60 + Math.random() * 1200, 0.04, { type: 'square', v: 0.06 * v, at: i * 0.05 + 0.02 }); } break;
      case 'type': this.tone(1800 + Math.random() * 300, 0.03, { type: 'square', v: 0.03 * v }); break;
    }
  },
  // gentle cave ambience: drips and a low hum, louder deeper down
  cave(dt, depth) {
    if (!this.ac) return; this.dripT = (this.dripT || 2) - dt;
    if (depth > 0.02 && this.dripT <= 0) { this.dripT = 1.5 + Math.random() * 4; this.tone(1600 + Math.random() * 1400, 0.12, { to: 700, type: 'sine', v: 0.03 * Math.min(1, depth * 3) }); }
  },
};
