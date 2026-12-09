/* ============================================================
   AUDIO: a synth that writes music on the fly (locked to your position), custom MP3s, and an analyser for the visuals
   ============================================================ */
class AudioEngine {
  constructor() {
    this.ctx = null; this.run = null; this.style = 0; this.bass = 0; this.energy = 0; this.beatPulse = 0;
    this.musicVol = 0.8; this.sfxVol = 0.8; this.custom = null; this.src = null; this.rate = 1;
    this.freq = null; this.noise = null; this.lastStep = -1;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.connect(c.destination);
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4; this.comp.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = this.musicVol;
    this.an = c.createAnalyser(); this.an.fftSize = 512; this.an.smoothingTimeConstant = 0.6;
    this.music.connect(this.an); this.an.connect(this.comp);
    this.sfx = c.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.comp);
    this.freq = new Uint8Array(this.an.frequencyBinCount);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); let s = 12345;
    for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; d[i] = (s / 4294967296) * 2 - 1; }
    this.noise = n;
  }
  setVol(m, s) { this.musicVol = m; this.sfxVol = s; if (this.music) { this.music.gain.value = m; this.sfx.gain.value = s; } }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  /* ---------- songs ---------- */
  // each style: tempo, key, chords (scale degrees), and how busy each part is
  static STYLES = [
    { name: 'Stereo Pulse', bpm: 128, root: 45, scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 5, 3, 4], arp: [0, 2, 4, 7, 4, 2, 0, 4], lead: 0.4, wave: 'square', bassPat: 'off' },
    { name: 'Cybernetic Wave', bpm: 140, root: 43, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 6, 4], arp: [0, 4, 7, 11, 7, 4, 2, 4], lead: 0.6, wave: 'sawtooth', bassPat: 'roll' },
    { name: "Spider's Lair", bpm: 132, root: 40, scale: [0, 1, 3, 5, 7, 8, 10], prog: [0, 1, 5, 4], arp: [0, 3, 0, 5, 0, 3, 7, 3], lead: 0.5, wave: 'triangle', bassPat: 'gallop' },
    { name: 'Neon Core', bpm: 174, root: 41, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 6, 5, 4], arp: [0, 7, 12, 7, 3, 7, 10, 7], lead: 0.7, wave: 'sawtooth', bassPat: 'dnb' },
    { name: 'Omega Boss', bpm: 150, root: 38, scale: [0, 1, 3, 5, 6, 8, 10], prog: [0, 0, 1, 6], arp: [0, 12, 3, 12, 6, 12, 3, 1], lead: 0.8, wave: 'square', bassPat: 'drive' },
    { name: 'Neon Drift', bpm: 120, root: 48, scale: [0, 2, 4, 7, 9], prog: [0, 3, 4, 2], arp: [0, 2, 4, 2, 3, 2, 1, 2], lead: 0.3, wave: 'triangle', bassPat: 'off' },
  ];
  // start the song at song time t0 (seconds). If a custom song is loaded it plays instead.
  start(style, t0, rate) {
    this.init(); if (!this.ctx) return;
    this.stop();
    this.style = style || 0; this.rate = rate || 1;
    const c = this.ctx, g = c.createGain(); g.connect(this.music);
    this.run = { g, startAt: c.currentTime + 0.03 - (t0 || 0) / this.rate, next: null };
    if (this.custom) {
      const s = c.createBufferSource(); s.buffer = this.custom; s.playbackRate.value = this.rate; s.connect(g);
      const off = Math.max(0, (t0 || 0) % this.custom.duration); s.loop = true; s.start(c.currentTime + 0.03, off); this.src = s;
    } else {
      const S = AudioEngine.STYLES[this.style % AudioEngine.STYLES.length], stepDur = 60 / S.bpm / 4;
      this.run.next = Math.ceil(Math.max(0, t0 || 0) / stepDur - 1e-6);
    }
  }
  stop() {
    if (!this.run) return;
    const g = this.run.g, c = this.ctx;
    try { g.gain.setTargetAtTime(0, c.currentTime, 0.02); setTimeout(() => g.disconnect(), 300); } catch (e) {}
    if (this.src) { try { this.src.stop(c.currentTime + 0.1); } catch (e) {} this.src = null; }
    this.run = null;
  }
  songTime() { if (!this.run || !this.ctx) return 0; return (this.ctx.currentTime - this.run.startAt) * this.rate; }
  // called every frame: schedules the next notes and reads the analyser
  update(dt) {
    if (this.an) {
      this.an.getByteFrequencyData(this.freq);
      let b = 0; for (let i = 1; i < 7; i++) b += this.freq[i]; b /= 6 * 255;
      let e = 0; for (let i = 7; i < 60; i++) e += this.freq[i]; e /= 53 * 255;
      this.bass += (b - this.bass) * Math.min(1, dt * 14); this.energy += (e - this.energy) * Math.min(1, dt * 8);
    }
    this.beatPulse = Math.max(0, this.beatPulse - dt * 4);
    if (!this.run || this.run.next == null || !this.ctx || this.ctx.state !== 'running') return;
    const S = AudioEngine.STYLES[this.style % AudioEngine.STYLES.length], stepDur = 60 / S.bpm / 4, c = this.ctx;
    const ahead = (c.currentTime + 0.14 - this.run.startAt) * this.rate;
    while (this.run.next * stepDur < ahead) {
      const st = this.run.next++, when = this.run.startAt + st * stepDur / this.rate;
      if (when < c.currentTime - 0.02) continue;
      this.playStep(S, st, when, stepDur / this.rate);
    }
  }
  playStep(S, st, t, sd) {
    const bar = Math.floor(st / 16), s = st % 16, sect = bar < 4 ? 0 : Math.floor((bar - 4) / 8) % 4 === 3 ? 1 : 2;   // 0 intro, 1 breakdown, 2 full
    const chord = S.prog[Math.floor(bar / 2) % S.prog.length];
    const note = (deg, oct) => { const sc = S.scale, d = deg + chord, o = Math.floor(d / sc.length); return S.root + sc[((d % sc.length) + sc.length) % sc.length] + 12 * (o + (oct || 0)); };
    const g = this.run.g;
    // drums
    const four = s % 4 === 0;
    if (S.bassPat === 'dnb') { if (s === 0 || s === 10) this.kick(t, g); if (s === 4 || s === 12) this.snare(t, g, 1); }
    else if (four && sect !== 1) this.kick(t, g);
    else if (sect === 1 && s === 0) this.kick(t, g);
    if (sect === 2 && S.bassPat !== 'dnb' && (s === 4 || s === 12)) this.snare(t, g, 0.9);
    if (sect !== 0 && s % 2 === 0) this.hat(t, g, s % 4 === 2 ? 0.5 : 0.25);
    if (sect === 2 && s === 14 && bar % 4 === 3) this.snare(t, g, 0.6);
    if (s === 0) this.beatPulse = 1;
    // bass
    if (sect !== 1) {
      const pat = { off: [2, 6, 10, 14], roll: [0, 2, 3, 6, 8, 10, 11, 14], gallop: [0, 3, 4, 7, 8, 11, 12, 15], dnb: [0, 3, 6, 10, 11], drive: [0, 2, 4, 6, 8, 10, 12, 14] }[S.bassPat] || [2, 6, 10, 14];
      if (pat.includes(s)) this.bassNote(t, g, note(0, -1), sd * (S.bassPat === 'off' ? 1.8 : 1.4));
    }
    // arpeggio
    if (bar >= 2 && s % (sect === 2 ? 1 : 2) === 0) this.arpNote(t, g, note(S.arp[s % S.arp.length] % 7, 1) + (S.arp[s % S.arp.length] >= 7 ? 0 : 0), sd * 0.9, S.wave, sect === 2 ? 0.07 : 0.05);
    // pad on chord changes
    if (s === 0 && bar % 2 === 0) for (const d of [0, 2, 4]) this.padNote(t, g, note(d, 0), sd * 32);
    // lead melody in full sections
    if (sect === 2 && S.lead > 0) {
      const h = ((bar * 7 + s * 13) ^ (bar >> 1) * 5) % 11;
      if ((s === 0 || s === 6 || s === 10 || (s === 14 && bar % 2)) && h < 9 * S.lead) this.leadNote(t, g, note([0, 2, 4, 1, 3, 5, 4][(bar + s) % 7], 1), sd * 3);
    }
  }
  env(gn, t, a, peak, dec, sus, rel, end) { const p = gn.gain; p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(peak, t + a); p.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + dec); p.setValueAtTime(Math.max(0.0001, peak * sus), end); p.exponentialRampToValueAtTime(0.0001, end + rel); }
  mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  kick(t, out) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    g.gain.setValueAtTime(1.0, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35);
  }
  snare(t, out, v) {
    const c = this.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7;
    g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * 0.5); n.stop(t + 0.2);
    const o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    og.gain.setValueAtTime(0.35 * v, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(og); og.connect(out); o.start(t); o.stop(t + 0.12);
  }
  hat(t, out, v) {
    const c = this.ctx, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = 'highpass'; f.frequency.value = 7500;
    g.gain.setValueAtTime(0.22 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * 0.5); n.stop(t + 0.06);
  }
  bassNote(t, out, m, d) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = this.mtof(m); o2.type = 'sine'; o2.frequency.value = this.mtof(m - 12);
    f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(180, t + d); f.Q.value = 6;
    this.env(g, t, 0.005, 0.32, 0.08, 0.6, 0.05, t + d);
    o.connect(f); o2.connect(g); f.connect(g); g.connect(out); o.start(t); o2.start(t); o.stop(t + d + 0.1); o2.stop(t + d + 0.1);
  }
  arpNote(t, out, m, d, wave, v) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = wave; o.frequency.value = this.mtof(m); f.type = 'lowpass'; f.frequency.value = 2600 + this.energy * 3000; f.Q.value = 3;
    this.env(g, t, 0.004, v, 0.06, 0.3, 0.04, t + d);
    o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.08);
  }
  padNote(t, out, m, d) {
    const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    this.env(g, t, 0.4, 0.035, 0.5, 0.8, 0.6, t + d);
    for (const det of [-7, 7]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = this.mtof(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + d + 0.7); }
    f.connect(g); g.connect(out);
  }
  leadNote(t, out, m, d) {
    const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3200; f.Q.value = 2;
    this.env(g, t, 0.01, 0.09, 0.1, 0.55, 0.12, t + d);
    for (const det of [-9, 0, 9]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = this.mtof(m + 12); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + d + 0.2); }
    f.connect(g); g.connect(out);
  }

  /* ---------- sound effects ---------- */
  blip(f0, f1, dur, type, v) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(v || 0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  noiseHit(dur, f, v) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, n = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; fl.type = 'lowpass'; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(120, t + dur);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(fl); fl.connect(g); g.connect(this.sfx); n.start(t); n.stop(t + dur);
  }
  sfxDeath() { this.noiseHit(0.6, 5000, 0.55); this.blip(420, 40, 0.45, 'sawtooth', 0.18); }
  sfxOrb(t) { const f = { oy: 880, op: 740, or: 1040, ob: 600, og: 700, ok: 300, dg: 950, dp: 820 }[t] || 880; this.blip(f, f * 1.6, 0.09, 'triangle', 0.12); }
  sfxPad() { this.blip(300, 1200, 0.16, 'sine', 0.16); }
  sfxPortal() { this.blip(200, 900, 0.22, 'sine', 0.1); this.noiseHit(0.25, 3000, 0.06); }
  sfxCoin() { this.blip(1320, 1320, 0.08, 'square', 0.08); setTimeout(() => this.blip(1760, 1760, 0.18, 'square', 0.08), 70); }
  sfxCheckpoint() { this.blip(660, 990, 0.12, 'triangle', 0.1); }
  sfxClick() { this.blip(700, 500, 0.04, 'square', 0.05); }
  sfxComplete() { [0, 4, 7, 12, 16].forEach((n, i) => setTimeout(() => this.blip(this.mtof(72 + n), this.mtof(72 + n), 0.25, 'triangle', 0.12), i * 90)); }
  sfxAch() { [0, 7, 12].forEach((n, i) => setTimeout(() => this.blip(this.mtof(79 + n), this.mtof(79 + n), 0.18, 'square', 0.06), i * 80)); }
  // decode a song file the player picked
  async loadFile(file) { this.init(); const buf = await file.arrayBuffer(); return await this.ctx.decodeAudioData(buf); }
}

/* a tiny IndexedDB store so custom songs survive a reload */
const SongDB = {
  db: null,
  open() { return new Promise((res) => { if (this.db) return res(this.db); try { const r = indexedDB.open('pulsedash', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs'); r.onsuccess = () => { this.db = r.result; res(this.db); }; r.onerror = () => res(null); } catch (e) { res(null); } }); },
  async put(k, v) { const db = await this.open(); if (!db) return; return new Promise(r => { const t = db.transaction('songs', 'readwrite'); t.objectStore('songs').put(v, k); t.oncomplete = r; t.onerror = r; }); },
  async get(k) { const db = await this.open(); if (!db) return null; return new Promise(r => { const q = db.transaction('songs').objectStore('songs').get(k); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); }); },
  async del(k) { const db = await this.open(); if (!db) return; return new Promise(r => { const t = db.transaction('songs', 'readwrite'); t.objectStore('songs').delete(k); t.oncomplete = r; t.onerror = r; }); },
};
