/* ============================================================
   AUDIO: every sound is made by the Web Audio synth (no files)
   ============================================================ */
const AUD = {
  ctx: null, master: null, sfx: null, music: null, noise: null, mt: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master); this.music = c.createGain(); this.music.connect(this.master);
    this.setVol();
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
  },
  setVol() { if (!this.ctx) return; this.sfx.gain.value = SET.sfx / 100; this.music.gain.value = SET.music / 100 * 0.5; },
  now() { return this.ctx ? this.ctx.currentTime : 0; },
  tone(f0, f1, dur, type, vol, out, delay) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  },
  noiseHit(dur, f0, f1, vol, type, q, out, delay) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + (delay || 0), s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); fl.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(out || this.sfx); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  },
  // the sound "colour" of a block: what it's made of
  mat(id) { const b = BLOCKS[id] || {}; if (b.tool === 'axe' || [20, 21, 22, 17, 18, 19, 37, 40, 49].includes(id)) return 'wood'; if ([1, 2, 8, 23, 24, 25, 61, 62, 63, 64, 68].includes(id)) return 'grass'; if ([6, 34, 66].includes(id)) return 'sand'; if ([10, 73, 9].includes(id)) return 'snow'; if ([26].includes(id)) return 'glass'; return 'stone'; },
  step(dim, p, loud) {
    const id = dim.get(Math.floor(p.x), Math.floor(p.y - 0.1), Math.floor(p.z)); if (!id || BLOCKS[id].kind === 'liquid') { if (p.inLiquid) this.noiseHit(0.25, 900, 300, 0.05, 'lowpass'); return; }
    const m = this.mat(id), v = loud ? 0.12 : 0.07;
    if (m === 'grass') this.noiseHit(0.09, 2500, 700, v, 'bandpass', 0.8);
    else if (m === 'sand' || m === 'snow') this.noiseHit(0.12, m === 'snow' ? 4000 : 1800, 600, v * 0.9, 'bandpass', 0.6);
    else if (m === 'wood') { this.tone(180, 120, 0.07, 'triangle', v * 0.9); this.noiseHit(0.05, 1500, 500, v * 0.5); }
    else { this.noiseHit(0.06, 3000, 900, v, 'bandpass', 1.5); this.tone(140, 90, 0.05, 'square', v * 0.2); }
  },
  hit(id) { const m = this.mat(id); if (m === 'wood') this.tone(220, 160, 0.06, 'triangle', 0.08); else if (m === 'stone') this.noiseHit(0.05, 3500, 1500, 0.06, 'bandpass', 2); else this.noiseHit(0.06, 2000, 600, 0.05, 'bandpass', 1); },
  brk(id) { const m = this.mat(id); if (m === 'glass') { for (let i = 0; i < 5; i++) this.tone(1800 + Math.random() * 1500, 900, 0.18, 'triangle', 0.04, null, i * 0.02); return; } this.noiseHit(0.22, m === 'stone' ? 2500 : 1600, 200, 0.18, 'lowpass'); this.tone(m === 'wood' ? 160 : 110, 60, 0.15, m === 'wood' ? 'triangle' : 'square', 0.05); },
  place(id) { const m = this.mat(id); this.noiseHit(0.08, m === 'stone' ? 2200 : 1400, 400, 0.12, 'lowpass'); this.tone(m === 'wood' ? 200 : 150, 90, 0.07, 'triangle', 0.07); },
  pop() { this.tone(500 + Math.random() * 300, 900, 0.07, 'sine', 0.08); },
  xp() { this.tone(1400 + Math.random() * 400, 1800, 0.12, 'sine', 0.05); this.tone(2100, 2400, 0.1, 'triangle', 0.02, null, 0.03); },
  swoosh() { this.noiseHit(0.16, 600, 3000, 0.07, 'bandpass', 0.7); },
  click(k) { this.tone(900 * (k || 1), 700 * (k || 1), 0.04, 'square', 0.05); },
  craft() { this.noiseHit(0.08, 2500, 800, 0.08, 'bandpass'); this.tone(600, 800, 0.08, 'triangle', 0.05, null, 0.05); },
  chest(open) { this.tone(open ? 150 : 220, open ? 220 : 120, 0.25, 'triangle', 0.1); this.noiseHit(0.2, 800, 200, 0.05); },
  eat() { this.noiseHit(0.07, 1800 + Math.random() * 800, 500, 0.08, 'bandpass', 2); },
  burp() { this.tone(160, 90, 0.25, 'sawtooth', 0.06); },
  thud() { this.noiseHit(0.2, 500, 80, 0.25); this.tone(90, 40, 0.2, 'sine', 0.2); },
  hurt() { this.tone(420, 250, 0.16, 'square', 0.08); this.tone(330, 200, 0.18, 'sawtooth', 0.05, null, 0.02); },
  toolBreak() { this.noiseHit(0.3, 4000, 600, 0.15, 'bandpass', 3); this.tone(900, 300, 0.25, 'square', 0.06); },
  strike() { this.noiseHit(0.12, 6000, 2000, 0.1, 'highpass'); },
  fuse() { this.noiseHit(1.2, 5000, 3000, 0.07, 'highpass'); },
  hiss(e) { const d = e ? Math.hypot(e.x - G.p.x, e.z - G.p.z) : 0, v = 0.25 * Math.max(0.1, 1 - d / 20); this.noiseHit(1.4, 2000, 7000, v, 'highpass', 0.8); },
  boom(dist, power) { const v = Math.min(0.8, 0.9 * Math.max(0.05, 1 - dist / 60)) * (0.6 + power * 0.1); this.noiseHit(1.6, 900, 40, v, 'lowpass'); this.tone(70, 25, 1.0, 'sine', v * 0.8); },
  thunder(dist) { const v = 0.7 * Math.max(0.15, 1 - dist / 100); this.noiseHit(3, 400, 40, v, 'lowpass'); this.noiseHit(0.4, 2500, 300, v * 0.5, 'lowpass'); },
  piston(out) { this.noiseHit(0.15, out ? 1200 : 900, 300, 0.12, 'bandpass'); this.tone(out ? 160 : 120, out ? 90 : 70, 0.12, 'square', 0.05); },
  note(p) { const f = 185 * Math.pow(2, p / 12); this.tone(f, f, 0.6, 'triangle', 0.18); this.tone(f * 2, f * 2, 0.25, 'sine', 0.05); },
  portalOpen(big) { for (let i = 0; i < 4; i++) this.tone(200 * (i + 1), 400 * (i + 1), 0.8, 'sine', 0.05, null, i * 0.06); if (big) this.noiseHit(1.5, 300, 3000, 0.12, 'bandpass'); },
  portalWhoosh() { this.noiseHit(2, 200, 4000, 0.25, 'bandpass', 0.8); this.tone(80, 400, 1.8, 'sine', 0.12); },
  enchant() { for (let i = 0; i < 6; i++) this.tone(800 + i * 220, 1200 + i * 220, 0.3, 'sine', 0.04, null, i * 0.05); },
  levelUp() { [0, 4, 7, 12].forEach((n, i) => this.tone(523 * Math.pow(2, n / 12), 523 * Math.pow(2, n / 12), 0.3, 'triangle', 0.08, null, i * 0.08)); },
  splash() { this.noiseHit(0.5, 2500, 300, 0.18, 'lowpass'); },
  thunk() { this.tone(300, 150, 0.06, 'square', 0.05); },
  roar(k) { const v = 0.3 * (k || 1); this.tone(110, 55, 1.4, 'sawtooth', v * 0.5); this.noiseHit(1.4, 700, 120, v, 'lowpass'); },
  victory() { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.tone(392 * Math.pow(2, n / 12), 392 * Math.pow(2, n / 12), 0.5, 'triangle', 0.1, null, i * 0.12)); },
  // mob voices (made up, not samples)
  mob(kind, what, e) {
    if (!this.ctx) return; const d = e ? Math.hypot(e.x - G.p.x, e.z - G.p.z) : 0; const v = Math.max(0, 1 - d / 24); if (v <= 0) return;
    if (what === 'shoot') { if (kind === 'bone') { this.noiseHit(0.12, 3000, 800, 0.08 * v, 'bandpass', 3); this.tone(500, 300, 0.08, 'triangle', 0.04 * v); } else { this.noiseHit(0.4, 400, 2000, 0.12 * v, 'bandpass'); this.tone(200, 80, 0.4, 'sawtooth', 0.06 * v); } return; }
    const f = { hog: 180, woolly: 300, shambler: 95, bone: 260, fizz: 140, brute: 70, wisp: 600 }[kind] || 200;
    if (what === 'hurt') { this.tone(f * 1.5, f, 0.2, kind === 'wisp' ? 'sine' : 'sawtooth', 0.09 * v); return; }
    if (kind === 'hog') { this.tone(f, f * 0.7, 0.18, 'sawtooth', 0.05 * v); this.noiseHit(0.15, 700, 300, 0.04 * v, 'bandpass', 4); }
    else if (kind === 'woolly') { for (let i = 0; i < 3; i++) this.tone(f, f * 0.95, 0.12, 'sawtooth', 0.03 * v, null, i * 0.11); }
    else if (kind === 'shambler') { this.tone(f, f * 0.8, 0.8, 'sawtooth', 0.05 * v); this.noiseHit(0.8, 300, 120, 0.05 * v); }
    else if (kind === 'bone') { for (let i = 0; i < 4; i++) this.tone(900 + Math.random() * 600, 600, 0.04, 'square', 0.025 * v, null, i * 0.05); }
    else if (kind === 'brute') { this.tone(f, f * 0.7, 0.6, 'sawtooth', 0.07 * v); }
    else if (kind === 'wisp') { this.tone(f, f * 1.5, 0.5, 'sine', 0.04 * v); this.tone(f * 1.25, f * 0.9, 0.5, 'sine', 0.03 * v); }
  },
  // gentle music: slow chords with a few twinkling notes, now and then
  musicTick(dt) {
    if (!this.ctx || !SET.music) return;
    this.mt -= dt; if (this.mt > 0) return;
    this.mt = 60 + Math.random() * 90;
    const c = this.ctx, t0 = c.currentTime + 0.5, d = G.dim ? G.dim.d : 0;
    const roots = d === DIM_EMBER ? [45, 44, 41, 40] : d === DIM_VOID ? [42, 46, 47, 45] : [48, 53, 55, 50, 57];
    const scale = d === DIM_EMBER ? [0, 1, 3, 5, 7, 8, 10] : [0, 2, 4, 7, 9];
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    for (let k = 0; k < 4; k++) {
      const r = roots[(Math.random() * roots.length) | 0], t = t0 + k * 7;
      for (const iv of [0, 7, 12 + (d === DIM_EMBER ? 3 : 4)]) {
        const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = mtof(r + iv); fl.type = 'lowpass'; fl.frequency.value = 900;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 2); g.gain.linearRampToValueAtTime(0.0001, t + 7.5);
        o.connect(fl); fl.connect(g); g.connect(this.music); o.start(t); o.stop(t + 8);
      }
      for (let n = 0; n < 5; n++) if (Math.random() < 0.7) { const m = r + 24 + scale[(Math.random() * scale.length) | 0], tt = t + 0.5 + n * 1.3 + Math.random() * 0.3; const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = mtof(m); g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.04, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, tt + 2); o.connect(g); g.connect(this.music); o.start(tt); o.stop(tt + 2.1); }
    }
  },
  ambient(dt) {
    if (!this.ctx) return;
    // random mob chatter nearby
    if (Math.random() < dt * 0.25) { const mobs = ENTS.list.filter(e => e.kind === 'mob' && !e.dead); if (mobs.length) { const e = mobs[(Math.random() * mobs.length) | 0]; this.mob(MOB[e.type].sound, 'idle', e); } }
    // rain hiss
    if (G.weather.level > 0.1 && G.dim.d === DIM_OVER && Math.random() < dt * 3) this.noiseHit(0.5, 6000, 3000, 0.012 * G.weather.level, 'highpass');
    if (G.dim.d === DIM_EMBER && Math.random() < dt * 0.5) this.noiseHit(1.5, 200, 60, 0.05, 'lowpass');
  },
};
