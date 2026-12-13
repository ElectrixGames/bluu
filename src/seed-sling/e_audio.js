/* ============================================================
   SOUND: everything is synthesized (no files to load)
   ============================================================ */
const SFX = {
  ac: null, master: null, vol: 0.8, noiseBuf: null,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    this.master = this.ac.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ac.destination);
    this.musicOut = this.ac.createGain(); this.musicOut.gain.value = 0; this.musicOut.connect(this.ac.destination); Music.start();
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
      case 'step': this.noise(0.05, { ft: 'lowpass', f: 600, v: 0.12 * v }); break;
      case 'whoosh': this.noise(0.7, { f: 300, fto: 2400, q: 0.8, v: 0.4 * v, a: 0.06 }); this.noise(0.5, { f: 1800, fto: 600, q: 1.5, v: 0.15 * v, at: 0.15 }); break;
      case 'perfect': this.tone(1568, 0.5, { type: 'sine', v: 0.2 * v }); this.tone(2093, 0.7, { type: 'sine', v: 0.14 * v, at: 0.06 }); this.tone(3136, 0.4, { type: 'triangle', v: 0.05 * v, at: 0.1 }); break;
      case 'combo': this.arp([1047, 1319, 1568, 2093].map(f => f * (1 + (v - 1) * 0.06)), 0.045, { type: 'square', v: 0.05, dur: 0.18 }); break;
      case 'ring': this.tone(660, 0.35, { to: 1760, type: 'triangle', v: 0.16 * v }); this.noise(0.4, { f: 2000, fto: 6000, q: 1, v: 0.12 * v }); this.tone(1320, 0.3, { type: 'sine', v: 0.08 * v, at: 0.08 }); break;
      case 'ringMiss': this.tone(500, 0.12, { to: 380, type: 'triangle', v: 0.05 * v }); break;
      case 'bounce': this.tone(160, 0.12, { to: 90, v: 0.25 * v }); this.noise(0.08, { ft: 'lowpass', f: 700, v: 0.2 * v }); break;
      case 'grow': this.tone(420 * v, 0.16, { to: 840 * v, type: 'sine', v: 0.13 }); this.noise(0.06, { f: 2600, q: 3, v: 0.05, at: 0.04 }); break;
      case 'tension': this.tone(80, v, { to: 320, type: 'sawtooth', v: 0.06, a: v * 0.8 }); this.noise(v, { f: 200, fto: 5000, q: 2, v: 0.12, a: v * 0.9 }); this.tone(55, v + 0.4, { type: 'sine', v: 0.3, a: 0.3 }); break;
      case 'slam': this.tone(70, 0.6, { to: 35, v: 0.6 * v }); this.noise(0.35, { ft: 'lowpass', f: 2400, fto: 120, v: 0.45 * v }); this.tone(1047, 0.5, { type: 'triangle', v: 0.08 * v, at: 0.03 }); break;
      case 'zone': this.arp([660, 880, 1320], 0.07, { type: 'triangle', v: 0.1 * v, dur: 0.25 }); break;
      case 'land': this.noise(0.3, { ft: 'lowpass', f: 900, fto: 120, v: 0.5 * v }); this.tone(90, 0.25, { to: 45, v: 0.35 * v }); break;
      case 'sprout': this.tone(300, 0.35, { to: 900, type: 'sine', v: 0.16 * v }); this.noise(0.15, { f: 3000, q: 3, v: 0.06 * v, at: 0.25 }); break;
      case 'rar': {   // the reveal sting, bigger the rarer: v = rarity index 0..7
        const r = v | 0, base = [523, 587, 659, 698, 784, 880, 988, 1047][r], n = 3 + Math.min(4, r);
        this.arp([1, 1.26, 1.5, 2, 2.52, 3, 4].slice(0, n).map(k => base * k / 2), 0.065 - r * 0.004, { type: r >= 3 ? 'square' : 'triangle', v: r >= 3 ? 0.06 : 0.12, dur: 0.25 + r * 0.08 });
        if (r >= 2) this.tone(base / 4, 0.6 + r * 0.15, { type: 'sawtooth', v: 0.05 + r * 0.01, a: 0.02 });
        if (r >= 4) this.noise(0.9, { f: 7000, q: 0.5, v: 0.06, a: 0.1 });
        break;
      }
      case 'reveal0': this.arp([523, 659, 784], 0.06, { type: 'triangle', v: 0.12 * v, dur: 0.22 }); break;
      case 'reveal1': this.arp([523, 659, 784, 1047], 0.07, { type: 'triangle', v: 0.14 * v, dur: 0.3 }); break;
      case 'reveal2': this.arp([392, 523, 659, 784, 1047, 1319], 0.07, { type: 'square', v: 0.07 * v, dur: 0.4 }); this.noise(0.8, { f: 6000, q: 0.6, v: 0.05 * v, a: 0.1 }); break;
      case 'new': this.arp([1047, 1319, 1568], 0.05, { type: 'square', v: 0.05 * v, dur: 0.15 }); break;
      case 'cash': for (let i = 0; i < 6; i++) this.tone(1200 + Math.random() * 900, 0.08, { type: 'square', v: 0.045 * v, at: i * 0.05 }); break;
      case 'buy': this.arp([523, 659, 784, 1047], 0.07, { type: 'square', v: 0.07 * v, dur: 0.2 }); break;
      case 'plant': this.noise(0.12, { ft: 'lowpass', f: 700, v: 0.25 * v }); this.tone(440, 0.15, { to: 660, type: 'triangle', v: 0.1 * v, at: 0.05 }); break;
      case 'rep': this.tone(260 + Math.random() * 30, 0.09, { to: 420, type: 'triangle', v: 0.12 * v }); this.noise(0.05, { f: 2400, q: 2, v: 0.04 * v }); break;
      case 'beat': this.tone(523 * Math.pow(1.0595, Math.min(12, v | 0)), 0.12, { type: 'square', v: 0.06 }); this.tone(1047, 0.08, { type: 'triangle', v: 0.05, at: 0.03 }); break;
      case 'tick': this.tone(1400, 0.03, { type: 'square', v: 0.025 * v }); break;
      case 'shake': this.noise(0.12, { ft: 'lowpass', f: 900, v: 0.25 * v }); this.tone(180 + Math.random() * 60, 0.08, { type: 'triangle', v: 0.08 * v }); break;
      case 'crack': this.noise(0.14, { f: 3200, q: 1.2, v: 0.35 * v }); this.tone(900, 0.06, { to: 300, type: 'square', v: 0.06 * v }); break;
      case 'hatch': { const r = v | 0; this.noise(0.4, { f: 5000, q: 0.6, v: 0.3 }); this.arp([523, 659, 784, 1047, 1319, 1568].slice(0, 3 + Math.min(3, r)), 0.07, { type: r >= 3 ? 'square' : 'triangle', v: 0.08, dur: 0.3 + r * 0.06, at: 0.05 }); break; }
      case 'ach': this.arp([784, 988, 1175, 1568], 0.08, { type: 'square', v: 0.06, dur: 0.35 }); this.tone(196, 0.6, { to: 392, type: 'sawtooth', v: 0.04 }); break;
      case 'reborn': this.tone(110, 2.2, { to: 440, type: 'sawtooth', v: 0.08, a: 0.6 }); this.noise(2, { f: 200, fto: 6000, q: 1, v: 0.18, a: 1.2 }); this.arp([262, 330, 392, 523, 659, 784, 1047], 0.09, { type: 'square', v: 0.06, dur: 0.6, at: 1.4 }); break;
      case 'level': this.arp([523, 659, 784, 1047, 1319], 0.06, { type: 'square', v: 0.08 * v, dur: 0.3 }); this.tone(130, 0.5, { to: 260, type: 'sawtooth', v: 0.06 * v }); break;
      case 'luck': this.tone(600, 0.5, { to: 1200, type: 'sine', v: 0.12 * v }); this.arp([784, 988, 1175], 0.08, { type: 'triangle', v: 0.08 * v, at: 0.2 }); break;
      case 'thunder': this.noise(1.8, { ft: 'lowpass', f: 900, fto: 60, q: 0.7, v: 0.55 * (v || 1), a: 0.02 }); this.tone(55, 1.4, { to: 32, v: 0.3 }); break;
      case 'weather': this.tone(392, 0.5, { to: 523, type: 'triangle', v: 0.08, a: 0.05 }); this.tone(523, 0.7, { to: 784, type: 'sine', v: 0.06, at: 0.15 }); this.noise(1, { f: 1500, fto: 400, q: 0.6, v: 0.12, a: 0.3 }); break;
      case 'event': this.tone(220, 0.9, { to: 440, type: 'sawtooth', v: 0.07 * v, a: 0.1 }); this.tone(330, 0.9, { to: 660, type: 'sawtooth', v: 0.05 * v, a: 0.1 }); break;
      case 'flex': this.arp([880, 1109, 1319, 1760], 0.06, { type: 'square', v: 0.05 * v, dur: 0.3 }); break;
      // cutscene sounds
      case 'swoop': this.noise(1.2, { f: 300, fto: 4000, q: 1.5, v: 0.2 * v, a: 0.4 }); this.tone(110, 1.2, { to: 440, type: 'sawtooth', v: 0.05 * v, a: 0.3 }); break;
      case 'heart': this.tone(64, 0.14, { to: 40, type: 'sine', v: 0.6 * v }); this.tone(58, 0.16, { to: 36, type: 'sine', v: 0.45 * v, at: 0.19 }); break;
      case 'sting': this.tone(110, 1.2, { to: 40, type: 'sine', v: 0.7 * v }); this.noise(0.6, { ft: 'lowpass', f: 3000, fto: 100, v: 0.4 * v }); this.arp([523, 659, 784, 1047, 1319, 1568], 0.04, { type: 'triangle', v: 0.09 * v, dur: 0.9 }); break;
      case 'glitch': for (let i = 0; i < 6; i++) { this.noise(0.04, { f: 400 + Math.random() * 6000, q: 6, v: 0.25 * v, at: i * 0.05 }); this.tone(60 + Math.random() * 1200, 0.04, { type: 'square', v: 0.05 * v, at: i * 0.05 + 0.02 }); } break;
      case 'mega': [262, 330, 392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.9, { type: 'sawtooth', v: 0.045 * v, at: i * 0.08 })); this.tone(55, 2, { to: 30, v: 0.4 * v }); break;
    }
  },
};

/* ============================================================
   MUSIC: a little band that plays forever. Layers fade in and out with where you are:
   the hub is calm (pad, bass, plucks); each canyon zone has its own key, speed and extra layers.
   ============================================================ */
const Music = {
  on: true, vol: 0.5, zone: -1, step: 0, nextT: 0, bpm: 100, key: 0, timer: null, layers: {}, want: {},
  // per zone: key (semitones from C), tempo, which layers play
  STYLE: [
    { key: 0, bpm: 100, L: ['pad', 'bass', 'pluck'] },                     // hub and Meadow
    { key: 2, bpm: 104, L: ['pad', 'bass', 'pluck', 'hat'] },              // Birch Woods
    { key: 5, bpm: 108, L: ['pad', 'bass', 'pluck', 'hat', 'kick'] },      // Sunflower Fields
    { key: 3, bpm: 96, L: ['pad', 'bass', 'hat', 'kick', 'lead'] },        // Desert Mesa
    { key: 7, bpm: 92, L: ['pad', 'bell', 'bass'] },                       // Frost Pines
    { key: 9, bpm: 100, L: ['pad', 'bell', 'arp', 'bass'] },               // Crystal Caves
    { key: 4, bpm: 110, L: ['pad', 'bass', 'arp', 'hat', 'kick'] },        // Mushroom Grove
    { key: 1, bpm: 118, L: ['drone', 'bass', 'kick', 'hat', 'lead'] },     // Volcano
    { key: 7, bpm: 104, L: ['pad', 'bell', 'arp', 'pluck'] },              // Sky Islands
    { key: 6, bpm: 90, L: ['drone', 'pad', 'bell'] },                      // Void Rift
    { key: 11, bpm: 124, L: ['drone', 'kick', 'hat', 'glitch', 'arp'] },   // Glitch End
    { key: 5, bpm: 116, L: ['pad', 'bass', 'pluck', 'bell', 'hat'] },     // Candy Coast
    { key: 8, bpm: 84, L: ['pad', 'drone', 'bell', 'bass'] },              // Deep Ocean
    { key: 10, bpm: 112, L: ['bass', 'kick', 'hat', 'pluck', 'arp'] },     // Clockwork Ruins
    { key: 2, bpm: 88, L: ['pad', 'bell', 'arp', 'drone'] },               // Aurora Peaks
    { key: 6, bpm: 100, L: ['drone', 'pad', 'lead', 'kick', 'glitch'] },   // The Singularity
  ],
  start() {
    const A = SFX.ac; if (!A || this.timer) return;
    for (const k of ['pad', 'bass', 'pluck', 'hat', 'kick', 'lead', 'bell', 'arp', 'drone', 'glitch']) { const g = A.createGain(); g.gain.value = 0; g.connect(SFX.musicOut); this.layers[k] = g; }
    this.setZone(0, true); this.nextT = A.currentTime + 0.1; this.apply();
    this.timer = setInterval(() => this.tick(), 60);
  },
  apply() { if (SFX.musicOut) SFX.musicOut.gain.setTargetAtTime(this.on ? this.vol * 0.55 : 0, SFX.ac.currentTime, 0.3); },
  setOn(on) { this.on = on; this.apply(); },
  // a dramatic silence: the music cuts out, then fades back in
  cut(sec) { if (!SFX.musicOut) return; clearTimeout(this.cutT); SFX.musicOut.gain.cancelScheduledValues(SFX.ac.currentTime); SFX.musicOut.gain.setTargetAtTime(0, SFX.ac.currentTime, 0.05); this.cutT = setTimeout(() => this.apply(), sec * 1000); },
  setVol(v) { this.vol = v; this.apply(); },
  setZone(z, now) {
    z = clamp(z | 0, 0, this.STYLE.length - 1); if (z === this.zone) return; this.zone = z;
    const S = this.STYLE[z]; this.key = S.key; this.bpm = S.bpm;
    for (const k in this.layers) this.layers[k].gain.setTargetAtTime(S.L.includes(k) ? 1 : 0, SFX.ac.currentTime, now ? 0.01 : 0.5);
  },
  // I - V - vi - IV, one chord per bar
  CH: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], PENTA: [0, 2, 4, 7, 9, 12, 14, 16],
  f(semi) { return 130.81 * Math.pow(2, (semi + this.key) / 12); },
  note(layer, f, t, dur, type, v, a) {
    const A = SFX.ac, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (a || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.layers[layer]); o.start(t); o.stop(t + dur + 0.05);
  },
  hit(layer, t, dur, f, v, ft) {
    const A = SFX.ac, s = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain(); s.buffer = SFX.noiseBuf; fl.type = ft || 'highpass'; fl.frequency.value = f;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(this.layers[layer]); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  },
  tick() {
    const A = SFX.ac; if (!A || A.state !== 'running') return;
    if (!this.on || document.hidden) { this.nextT = A.currentTime + 0.1; return; }
    const sp = 60 / this.bpm / 4;   // a 16th note
    while (this.nextT < A.currentTime + 0.25) {
      const t = this.nextT, st = this.step % 16, bar = (this.step >> 4) % 4, ch = this.CH[bar], S = this.STYLE[this.zone], has = (k) => S.L.includes(k);
      if (st === 0) for (const n of ch) { if (has('pad')) this.note('pad', this.f(n), t, sp * 16, 'triangle', 0.035, 0.4); if (has('drone')) this.note('drone', this.f(n - 12), t, sp * 16, 'sawtooth', 0.02, 0.8); }
      if (has('bass') && (st === 0 || st === 6 || st === 8 || st === 14)) this.note('bass', this.f(ch[0] - 12), t, sp * (st === 0 ? 5 : 2), 'sine', 0.16);
      if (has('kick') && st % 4 === 0) { this.note('kick', 110, t, 0.18, 'sine', 0.35); this.note('kick', 55, t + 0.01, 0.2, 'sine', 0.3); }
      if (has('hat') && st % 2 === 0) this.hit('hat', t, st % 4 === 2 ? 0.07 : 0.03, 7000, st % 4 === 2 ? 0.08 : 0.04);
      const r = Math.sin(this.step * 12.9898 + this.zone * 7.7) * 43758.5453 % 1;   // the same tune every loop
      if (has('pluck') && (st % 4 === 0 || (st % 4 === 3 && r > 0.3))) this.note('pluck', this.f(12 + this.PENTA[Math.floor(Math.abs(r) * 8)]), t, 0.3, 'triangle', 0.07);
      if (has('bell') && st % 8 === 4) this.note('bell', this.f(24 + ch[Math.floor(Math.abs(r) * 3)]), t, 1.2, 'sine', 0.05);
      if (has('arp') && st % 2 === 1) this.note('arp', this.f(24 + ch[(st >> 1) % 3] + (st > 8 ? 12 : 0)), t, 0.12, 'square', 0.018);
      if (has('lead') && (st === 0 || st === 3 || st === 6 || st === 10) && bar % 2 === 0) this.note('lead', this.f(12 + this.PENTA[(Math.floor(Math.abs(r) * 5) + bar) % 8]), t, sp * 3, 'sawtooth', 0.025, 0.02);
      if (has('glitch') && Math.abs(r) > 0.82) this.note('glitch', 200 + Math.abs(r) * 2400, t, 0.05, 'square', 0.03);
      this.nextT += sp; this.step++;
    }
  },
};
