/* ============================================================
   SOUND: everything is synthesized (no files to load)
   ============================================================ */
const SFX = {
  ac: null, master: null, vol: 0.8, noiseBuf: null,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    this.master = this.ac.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ac.destination);
    const n = this.ac.sampleRate, b = this.noiseBuf = this.ac.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  },
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; },
  t() { return this.ac.currentTime; },
  tone(f, dur, o) {
    if (!this.ac) return; o = o || {}; const t = this.t() + (o.at || 0), g = this.ac.createGain(), os = this.ac.createOscillator();
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t + (o.a || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    os.connect(g); g.connect(this.master); os.start(t); os.stop(t + dur + 0.05);
  },
  noise(dur, o) {
    if (!this.ac) return; o = o || {}; const t = this.t() + (o.at || 0), s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = o.ft || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t); if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t + dur); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v || 0.3, t + (o.a || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  arp(notes, step, o) { notes.forEach((f, i) => this.tone(f, o.dur || 0.2, { ...o, at: (o.at || 0) + i * step })); },
  play(k, v) {
    if (!this.ac) return; v = v == null ? 1 : v;
    switch (k) {
      case 'click': this.tone(880, 0.05, { type: 'square', v: 0.05 * v }); break;
      case 'open': this.tone(520, 0.08, { type: 'triangle', v: 0.08 * v }); this.tone(780, 0.1, { type: 'triangle', v: 0.08 * v, at: 0.05 }); break;
      case 'deny': this.tone(200, 0.18, { type: 'square', v: 0.07 * v }); this.tone(150, 0.2, { type: 'square', v: 0.07 * v, at: 0.1 }); break;
      case 'aim': this.tone(330, 0.15, { to: 660, type: 'triangle', v: 0.1 * v }); break;
      case 'throw': this.noise(0.45, { f: 500, fto: 3000, q: 2, v: 0.35 * v }); this.tone(220, 0.3, { to: 520, type: 'triangle', v: 0.12 * v }); break;
      case 'zone': this.arp([660, 880, 1320], 0.07, { type: 'triangle', v: 0.1 * v, dur: 0.25 }); break;
      case 'land': this.noise(0.3, { ft: 'lowpass', f: 900, fto: 120, v: 0.5 * v }); this.tone(90, 0.25, { to: 45, v: 0.35 * v }); break;
      case 'sprout': this.tone(300, 0.35, { to: 900, type: 'sine', v: 0.16 * v }); this.noise(0.15, { f: 3000, q: 3, v: 0.06 * v, at: 0.25 }); break;
      case 'reveal0': this.arp([523, 659, 784], 0.06, { type: 'triangle', v: 0.12 * v, dur: 0.22 }); break;
      case 'reveal1': this.arp([523, 659, 784, 1047], 0.07, { type: 'triangle', v: 0.14 * v, dur: 0.3 }); break;
      case 'reveal2': this.arp([392, 523, 659, 784, 1047, 1319], 0.07, { type: 'square', v: 0.07 * v, dur: 0.4 }); this.noise(0.8, { f: 6000, q: 0.6, v: 0.05 * v, a: 0.1 }); break;
      case 'new': this.arp([1047, 1319, 1568], 0.05, { type: 'square', v: 0.05 * v, dur: 0.15 }); break;
      case 'cash': for (let i = 0; i < 6; i++) this.tone(1200 + Math.random() * 900, 0.08, { type: 'square', v: 0.045 * v, at: i * 0.05 }); break;
      case 'buy': this.arp([523, 659, 784, 1047], 0.07, { type: 'square', v: 0.07 * v, dur: 0.2 }); break;
      case 'plant': this.noise(0.12, { ft: 'lowpass', f: 700, v: 0.25 * v }); this.tone(440, 0.15, { to: 660, type: 'triangle', v: 0.1 * v, at: 0.05 }); break;
      case 'rep': this.tone(260 + Math.random() * 30, 0.09, { to: 420, type: 'triangle', v: 0.12 * v }); this.noise(0.05, { f: 2400, q: 2, v: 0.04 * v }); break;
      case 'level': this.arp([523, 659, 784, 1047, 1319], 0.06, { type: 'square', v: 0.08 * v, dur: 0.3 }); this.tone(130, 0.5, { to: 260, type: 'sawtooth', v: 0.06 * v }); break;
      case 'luck': this.tone(600, 0.5, { to: 1200, type: 'sine', v: 0.12 * v }); this.arp([784, 988, 1175], 0.08, { type: 'triangle', v: 0.08 * v, at: 0.2 }); break;
      case 'event': this.tone(220, 0.9, { to: 440, type: 'sawtooth', v: 0.07 * v, a: 0.1 }); this.tone(330, 0.9, { to: 660, type: 'sawtooth', v: 0.05 * v, a: 0.1 }); break;
      case 'flex': this.arp([880, 1109, 1319, 1760], 0.06, { type: 'square', v: 0.05 * v, dur: 0.3 }); break;
      // cutscene sounds
      case 'swoop': this.noise(1.2, { f: 300, fto: 4000, q: 1.5, v: 0.2 * v, a: 0.4 }); this.tone(110, 1.2, { to: 440, type: 'sawtooth', v: 0.05 * v, a: 0.3 }); break;
      case 'sting': this.tone(110, 1.2, { to: 40, type: 'sine', v: 0.7 * v }); this.noise(0.6, { ft: 'lowpass', f: 3000, fto: 100, v: 0.4 * v }); this.arp([523, 659, 784, 1047, 1319, 1568], 0.04, { type: 'triangle', v: 0.09 * v, dur: 0.9 }); break;
      case 'glitch': for (let i = 0; i < 6; i++) { this.noise(0.04, { f: 400 + Math.random() * 6000, q: 6, v: 0.25 * v, at: i * 0.05 }); this.tone(60 + Math.random() * 1200, 0.04, { type: 'square', v: 0.05 * v, at: i * 0.05 + 0.02 }); } break;
      case 'mega': [262, 330, 392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.9, { type: 'sawtooth', v: 0.045 * v, at: i * 0.08 })); this.tone(55, 2, { to: 30, v: 0.4 * v }); break;
    }
  },
};
