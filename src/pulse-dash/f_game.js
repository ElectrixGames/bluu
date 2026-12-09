/* ============================================================
   SAVE DATA, INPUT AND THE PLAY LOOP
   ============================================================ */
const AUD = new AudioEngine();
const $ = (id) => document.getElementById(id);
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const MAIN = LEVELS.list.map((f, i) => { const L = f(); L.id = 'm' + i; return L; });
const PALETTE = ['#3df0ff', '#3dbbff', '#5b7cff', '#a46bff', '#ff3dc8', '#ff5f8f', '#ff4a3d', '#ff9d2b', '#ffd23d', '#c8ff3d', '#5fff5f', '#3dff9d', '#ffffff', '#b8c2d9', '#4a5068', '#111118'];
const SKINS = [{ n: 'Core' }, { n: 'Visor', stars: 2 }, { n: 'Diamond', coins: 3 }, { n: 'Circuit', stars: 7 }, { n: 'Bolt', coins: 6 }, { n: 'Target', stars: 15 }, { n: 'Split', coins: 10 }, { n: 'Hex', stars: 35 }];
const TRAILS = [{ id: 'standard', n: 'Standard' }, { id: 'rainbow', n: 'Rainbow', stars: 5 }, { id: 'fire', n: 'Fire', coins: 5 }, { id: 'ghost', n: 'Ghost', stars: 25 }];
const DIFFS = { na: { n: 'N/A', c: '#7a7f99' }, auto: { n: 'Auto', c: '#9aa6cf' }, easy: { n: 'Easy', c: '#3dbbff' }, normal: { n: 'Normal', c: '#5fff5f' }, hard: { n: 'Hard', c: '#ffd23d' }, harder: { n: 'Harder', c: '#ff9d2b' }, insane: { n: 'Insane', c: '#ff3dc8' }, demon: { n: 'Demon', c: '#ff4a3d' }, extreme: { n: 'Extreme Demon', c: '#c13dff' } };

const SAVE = Object.assign({
  v: 1, stats: { jumps: 0, attempts: 0, deaths: 0, orbs: 0, completions: 0, onlineBeat: 0, created: 0, uploaded: 0, playTime: 0 },
  lv: {}, look: { skin: 0, c1: '#3df0ff', c2: '#ff3dc8', glow: true, trail: 'standard' }, ach: {},
  set: { mus: 80, sfx: 80, autoRetry: true, showPct: true, showHit: false, hitTrail: false, low: false, fps: false, speed: 1 },
  custom: [], liked: {}, rated: {},
}, store.get('pd.save', {}));
for (const k of ['stats', 'look', 'set']) SAVE[k] = Object.assign({ stats: { jumps: 0, attempts: 0, deaths: 0, orbs: 0, completions: 0, onlineBeat: 0, created: 0, uploaded: 0, playTime: 0 }, look: { skin: 0, c1: '#3df0ff', c2: '#ff3dc8', glow: true, trail: 'standard' }, set: { mus: 80, sfx: 80, autoRetry: true, showPct: true, showHit: false, hitTrail: false, low: false, fps: false, speed: 1 } }[k], SAVE[k] || {});
let saveTimer = 0;
function save(sync) { store.set('pd.save', SAVE); if (sync !== false) { clearTimeout(saveTimer); saveTimer = setTimeout(syncUp, 2500); } }
function lvRec(id) { return SAVE.lv[id] || (SAVE.lv[id] = { best: 0, prac: 0, coins: 0, done: false, att: 0, jumps: 0 }); }
function mainStars() { let s = 0; MAIN.forEach(L => { if (SAVE.lv[L.id] && SAVE.lv[L.id].done) s += L.stars; }); return s; }
function ratedStars() { let s = 0; for (const k in SAVE.rated || {}) s += SAVE.rated[k] | 0; return s; }
function totalStars() { return mainStars() + ratedStars(); }
function devNoclip() { return !!(Bluu.dev && SAVE.set.noclip); }
function totalCoins() { let c = 0; MAIN.forEach(L => { const r = SAVE.lv[L.id]; if (r) for (let i = 0; i < 3; i++) if (r.coins & (1 << i)) c++; }); return c; }
function unlocked(it) { return (!it.stars || totalStars() >= it.stars) && (!it.coins || totalCoins() >= it.coins); }
function reqText(it) { return it.stars ? '★ ' + it.stars : it.coins ? '◉ ' + it.coins : ''; }

/* ---------- achievements ---------- */
const ACH = [
  { id: 'jump1', n: 'First Hop', d: 'Jump for the first time', f: () => SAVE.stats.jumps >= 1 },
  { id: 'jump1k', n: 'Spring Loaded', d: 'Jump 1,000 times', f: () => SAVE.stats.jumps >= 1000 },
  { id: 'jump10k', n: 'Pogo Legend', d: 'Jump 10,000 times', f: () => SAVE.stats.jumps >= 10000 },
  { id: 'att100', n: 'Persistent', d: 'Make 100 attempts', f: () => SAVE.stats.attempts >= 100 },
  { id: 'att1k', n: 'Never Give Up', d: 'Make 1,000 attempts', f: () => SAVE.stats.attempts >= 1000 },
  ...MAIN.map((L, i) => ({ id: 'lv' + i, n: ['Tuned In', 'Wave Rider', 'Web Walker', 'Core Meltdown', 'Omega Down'][i], d: 'Beat ' + L.name, f: () => !!(SAVE.lv[L.id] && SAVE.lv[L.id].done) })),
  { id: 'coins3', n: 'Treasure Hunter', d: 'Get all 3 coins in one level', f: () => MAIN.some(L => SAVE.lv[L.id] && SAVE.lv[L.id].coins === 7) },
  { id: 'coinsall', n: 'Golden Touch', d: 'Collect all 15 secret coins', f: () => totalCoins() >= 15 },
  { id: 'stars', n: 'Star Collector', d: 'Earn every star in the main levels', f: () => mainStars() >= MAIN.reduce((a, L) => a + L.stars, 0) },
  { id: 'prac', n: 'Practice Makes Perfect', d: 'Finish a level in practice mode', f: () => Object.values(SAVE.lv).some(r => r.prac >= 100) },
  { id: 'close', n: 'So Close', d: 'Crash at 90% or higher', f: () => !!SAVE.ach._close },
  { id: 'orbs', n: 'Orb Hopper', d: 'Use 500 orbs and pads', f: () => SAVE.stats.orbs >= 500 },
  { id: 'make', n: 'Architect', d: 'Save a level in the editor', f: () => SAVE.stats.created >= 1 },
  { id: 'upload', n: 'Published', d: 'Upload a level online', f: () => SAVE.stats.uploaded >= 1 },
  { id: 'online', n: 'Explorer', d: 'Beat an online level', f: () => SAVE.stats.onlineBeat >= 1 },
];
let achQ = [], achBusy = false;
function checkAch() {
  for (const a of ACH) if (!SAVE.ach[a.id] && a.f()) { SAVE.ach[a.id] = Date.now(); achQ.push(a); }
  if (achQ.length && !achBusy) showAch();
}
function showAch() {
  const a = achQ.shift(); if (!a) { achBusy = false; return; } achBusy = true;
  $('achTxt').textContent = a.n; $('achPop').classList.add('on'); AUD.sfxAch(); save();
  setTimeout(() => { $('achPop').classList.remove('on'); setTimeout(showAch, 400); }, 2600);
}
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 2200); }

/* ---------- input: space / W / up / click / touch ---------- */
const IN = { held: false, latch: false };
function press() { AUD.init(); if (!IN.held) { IN.held = true; IN.latch = true; } }
function release() { IN.held = false; }
function tickHeld() { const h = IN.held || IN.latch; IN.latch = false; return h; }
const JUMP_KEYS = { Space: 1, KeyW: 1, ArrowUp: 1 };
addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
  if (G.state === 'play' || G.state === 'dead') {
    if (JUMP_KEYS[e.code]) { e.preventDefault(); if (!e.repeat) press(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); G.pause(); return; }
    if (e.code === 'KeyR') { G.restart(); return; }
    if (e.code === 'KeyZ' && G.practice) { G.addCheckpoint(true); return; }
    if (e.code === 'KeyX' && G.practice) { G.delCheckpoint(); return; }
    if (e.code === 'KeyH') { R.showHit = !R.showHit; SAVE.set.showHit = R.showHit; save(false); return; }
  } else if (G.state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); G.resume(); }
  else if (G.state === 'editor') ED.key(e);
  else if (e.code === 'Escape') UI.back();
});
addEventListener('keyup', (e) => { if (JUMP_KEYS[e.code]) release(); });
const cv = $('game');
cv.addEventListener('mousedown', (e) => { if (G.state === 'play' || G.state === 'dead') { if (e.button === 0) press(); } else if (G.state === 'editor') ED.mouse('down', e); });
addEventListener('mouseup', (e) => { if (e.button === 0) release(); if (G.state === 'editor') ED.mouse('up', e); });
addEventListener('mousemove', (e) => { if (G.state === 'editor') ED.mouse('move', e); });
cv.addEventListener('wheel', (e) => { if (G.state === 'editor') { e.preventDefault(); ED.wheel(e); } }, { passive: false });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('touchstart', (e) => { e.preventDefault(); if (G.state === 'play' || G.state === 'dead') press(); else if (G.state === 'editor') ED.touch('start', e); }, { passive: false });
cv.addEventListener('touchmove', (e) => { e.preventDefault(); if (G.state === 'editor') ED.touch('move', e); }, { passive: false });
cv.addEventListener('touchend', (e) => { e.preventDefault(); if (e.touches.length === 0) release(); if (G.state === 'editor') ED.touch('end', e); }, { passive: false });
cv.addEventListener('touchcancel', (e) => { release(); if (G.state === 'editor') ED.touch('end', e); });
// the whole HUD layer passes taps to the game, except its buttons
$('hud').addEventListener('touchstart', (e) => { if (e.target.closest('button')) return; e.preventDefault(); press(); }, { passive: false });
$('hud').addEventListener('touchend', (e) => { if (e.target.closest('button')) return; e.preventDefault(); if (e.touches.length === 0) release(); }, { passive: false });
addEventListener('blur', () => { release(); if (G.state === 'play') G.pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') G.pause(); });

/* ---------- the game ---------- */
const G = {
  state: 'menu', sim: null, lv: null, L: null, ref: null, practice: false, cps: [], attempt: 1, startOpt: null, acc: 0, deathT: 0, doneT: 0,
  runJumps: 0, runT: 0, lastCpT: 0, menu: null, path: [], song: null,
  look() { return SAVE.look; },
  // ref: { kind: 'main'|'custom'|'online'|'test', id, L, start }
  async play(ref, practice) {
    AUD.init();
    this.ref = ref; this.L = ref.L; this.practice = !!practice; this.cps = []; this.attempt = 1;
    this.lv = PD.load(this.L); R.prep(this.lv);
    this.startOpt = ref.start || null;
    this.ncRun = devNoclip();
    this.sim = new PD.Sim(this.lv, { start: this.startOpt, noclip: this.ncRun });
    $('ncTag').classList.toggle('on', this.ncRun);
    this.song = this.L.song || { style: 0 };
    AUD.custom = null;
    const songKey = ref.kind === 'main' ? ref.id : ref.kind === 'custom' || ref.kind === 'test' ? 'c:' + (ref.cid || '') : null;
    if (songKey) { const b = await SongDB.get(songKey); if (b) { try { AUD.custom = await AUD.ctx.decodeAudioData(b.slice(0)); } catch (e) { AUD.custom = null; } } }
    UI.show(null); $('hud').classList.add('on'); document.body.classList.add('playing');
    $('pracBtns').classList.toggle('on', this.practice); $('pracTag').classList.toggle('on', this.practice);
    $('pct').style.display = SAVE.set.showPct ? '' : 'none';
    this.spawn(true);
    this.state = 'play';
    if (ref.kind !== 'test') { const r = lvRec(this.L.id || ref.id); r.att++; save(); }
  },
  spawn(first) {
    const s0 = this.cps.length ? this.cps[this.cps.length - 1] : null;
    if (!this.cps.length) { this.ncRun = devNoclip(); this.sim.opt.noclip = this.ncRun; $('ncTag').classList.toggle('on', this.ncRun); }
    if (s0) { this.sim.restore(s0.snap); }
    else this.sim.reset(this.startOpt);
    R.resetFx(); R.shake = 0;
    const s = this.sim.s; s.ev = [];
    this.acc = 0; this.runJumps = 0; this.lastCpT = s.t; this.path = [];
    IN.latch = false;
    R.camera(this.sim, 0, true);
    const st = PD.songTime(this.lv, Math.max(0, this.sim.lead().x));
    AUD.start(this.song.style || 0, st, SAVE.set.speed || 1);
    if (!first) { this.attempt++; SAVE.stats.attempts++; }
    else SAVE.stats.attempts++;
  },
  restart() { if (this.state === 'menu' || this.state === 'editor') return; $('deathO').classList.remove('on'); $('doneO').classList.remove('on'); $('pause').classList.remove('on'); AUD.resume(); this.cps = []; this.state = 'play'; this.spawn(false); },
  pause() { if (this.state !== 'play' && this.state !== 'dead') return; this.prevState = this.state; this.state = 'pause'; release(); AUD.suspend(); UI.fillPause(); $('pause').classList.add('on'); },
  resume() { if (this.state !== 'pause') return; $('pause').classList.remove('on'); this.state = this.prevState || 'play'; release(); AUD.resume(); },
  exit() {
    $('pause').classList.remove('on'); $('deathO').classList.remove('on'); $('doneO').classList.remove('on'); $('hud').classList.remove('on'); document.body.classList.remove('playing');
    AUD.resume(); AUD.stop(); AUD.custom = null;
    const back = this.ref && this.ref.kind;
    this.state = 'menu'; this.sim = null;
    if (back === 'test') return ED.back(this.path);
    menuScene.start();
    UI.show(back === 'main' ? 'levels' : back === 'online' ? 'online' : back === 'custom' ? 'create' : 'home');
  },
  addCheckpoint(manual) {
    const s = this.sim.s; if (s.dead || s.done) return;
    const p = s.players[0];
    this.cps.push({ snap: this.sim.snapshot(), x: p.x, y: p.y }); if (this.cps.length > 300) this.cps.shift();
    this.lastCpT = s.t;
    if (manual) { AUD.sfxCheckpoint(); R.ring(p.x, p.y, '#3dff6e', 6, 40, 0.4, 3); }
  },
  delCheckpoint() { if (this.cps.length) { this.cps.pop(); AUD.sfxClick(); } },
  onEvents() {
    const s = this.sim.s, look = SAVE.look;
    for (const e of s.ev) {
      switch (e.e) {
        case 'jump': case 'flip': case 'hop': case 'swing': this.runJumps++; SAVE.stats.jumps++; if (e.e === 'flip') R.ring(e.x, e.y, look.c2, 6, 26, 0.25, 2); if (e.e === 'hop') R.burst(e.x, e.y - 12, 'rgba(255,255,255,.7)', 4, 60, 0.3, 3); break;
        case 'land': if (!R.low) for (let i = 0; i < 4; i++) R.spark(e.x + (Math.random() - 0.5) * 20, e.y, -40 - Math.random() * 60, (Math.random() * 40) * (e.y > 0 ? 1 : 1), 'rgba(255,255,255,.6)', 0.3, 3); break;
        case 'orb': SAVE.stats.orbs++; AUD.sfxOrb(e.t); R.ring(e.x, e.y, ORB_COL[e.t] === '#16161c' ? '#ffffff' : ORB_COL[e.t], 12, 48, 0.35, 4); break;
        case 'pad': SAVE.stats.orbs++; AUD.sfxPad(); for (let i = 0; i < 8; i++) R.spark(e.x + (Math.random() - 0.5) * 24, e.y - 10, (Math.random() - 0.5) * 40, 200 + Math.random() * 150, PAD_COL[e.t], 0.4, 4); break;
        case 'portal': AUD.sfxPortal(); R.ring(e.x, e.y, PORTAL_COL[e.t] || '#fff', 10, 80, 0.45, 5); R.flash = 0.25; R.flashCol = PD.hexRGB(PORTAL_COL[e.t] || '#fff'); break;
        case 'coin': AUD.sfxCoin(); R.burst(e.x, e.y, '#ffd23d', 18, 220, 0.6, 5); R.ring(e.x, e.y, '#fff3b0', 10, 60, 0.5, 4); break;
        case 'grav': R.ring(e.x, e.y, e.g > 0 ? '#3dbbff' : '#ffe14a', 8, 40, 0.3, 3); break;
        case 'spider': R.beam(e.x, e.y0, e.y1, look.c1); for (let i = 0; i < 6; i++) R.spark(e.x + (Math.random() - 0.5) * 30, e.y1, (Math.random() - 0.5) * 120, (Math.random() - 0.5) * 120, 'rgba(255,255,255,.7)', 0.3, 3); this.runJumps++; SAVE.stats.jumps++; break;
        case 'tele': R.ring(e.x, e.y0, '#3dbbff', 8, 50, 0.4, 4); R.ring(e.x, e.y1, '#ff9d2b', 8, 50, 0.4, 4); break;
        case 'dash': R.ring(e.x, e.y, '#ffb03d', 10, 60, 0.35, 5); break;
        case 'dual': R.ring(e.x, e.y, '#ff9d2b', 10, 90, 0.5, 5); break;
        case 'death': this.onDeath(e); break;
        case 'done': this.onDone(); break;
      }
    }
    s.ev.length = 0;
  },
  onDeath(e) {
    const s = this.sim.s, look = SAVE.look;
    R.burst(e.x, e.y, look.c1, 26, 420, 0.8, 7); R.burst(e.x, e.y, look.c2, 12, 300, 0.6, 5); R.ring(e.x, e.y, '#ffffff', 10, 120, 0.5, 6); R.shake = 0.5;
    AUD.sfxDeath(); AUD.stop();
    SAVE.stats.deaths++;
    const pct = Math.floor(this.sim.progress() * 100);
    if (this.ref.kind !== 'test') {
      const r = lvRec(this.L.id || this.ref.id); r.jumps += this.runJumps;
      if (this.practice) r.prac = Math.max(r.prac, pct);
      else if (!this.startOpt) { if (pct > r.best) { r.best = pct; this.newBest = pct; } }
      if (!this.practice && !this.startOpt && pct >= 90) SAVE.ach._close = 1;
    }
    checkAch(); save();
    this.state = 'dead'; this.deathT = 0;
  },
  onDone() {
    const s = this.sim.s; this.state = 'done'; this.doneT = 0;
    AUD.sfxComplete(); R.flash = 0.7; R.flashCol = [255, 255, 255];
    const p = s.players[0]; for (let i = 0; i < 4; i++) R.burst(p.x + 60, p.y, PALETTE[i * 3], 20, 500, 1, 6);
    const ref = this.ref, L = this.L, out = { firstClear: false, coins: 0, newCoins: 0, stars: 0 };
    if (this.ncRun) { toast('Noclip run: progress not saved'); }
    else if (ref.kind === 'test') { if (!this.practice && !this.startOpt) ED.verified(); }
    else {
      const r = lvRec(L.id || ref.id); r.jumps += this.runJumps;
      if (this.practice) r.prac = 100;
      else if (!this.startOpt) {
        r.best = 100; if (!r.done) { r.done = true; out.firstClear = true; if (ref.kind === 'main') out.stars = L.stars; SAVE.stats.completions++; if (ref.kind === 'online') { SAVE.stats.onlineBeat++; Online.beat(ref.id); } }
        const had = r.coins; r.coins |= s.coins; out.newCoins = popc(r.coins & ~had); out.coins = s.coins;
      }
    }
    checkAch(); save();
    this.doneInfo = out;
  },
  showDone() {
    const s = this.sim.s, out = this.doneInfo || {}, ref = this.ref, L = this.L;
    $('cTag').textContent = this.practice ? 'Practice complete' : ref.kind === 'test' ? 'Playtest' : 'Level complete';
    $('cTitle').textContent = this.practice ? 'PRACTICE CLEAR!' : 'LEVEL COMPLETE!';
    $('cName').textContent = L.name + (L.author ? ' · by ' + L.author : '');
    const t = s.t;
    $('cStats').innerHTML = '<div><b>' + this.attempt + '</b><span>Attempts</span></div><div><b>' + this.runJumps + '</b><span>Jumps</span></div><div><b>' + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '</b><span>Time</span></div>';
    const nC = this.lv.coins.length;
    $('cCoins').innerHTML = nC ? Array.from({ length: nC }, (_, i) => '<div class="coin ' + (s.coins & (1 << i) ? 'got' : '') + '"></div>').join('') : '';
    let rw = [];
    if (out.stars) rw.push('<span style="color:var(--gold)">+' + out.stars + ' ★</span>');
    if (out.newCoins) rw.push('<span style="color:var(--gold)">+' + out.newCoins + ' secret coin' + (out.newCoins > 1 ? 's' : '') + '</span>');
    if (this.practice) rw.push('<span class="dim">Beat it in normal mode to earn rewards.</span>');
    if (this.startOpt && !this.practice) rw.push('<span class="dim">Started from a start position, so this run does not count.</span>');
    if (ref.kind === 'test' && !this.practice && !this.startOpt) rw.push('<span style="color:var(--lime)">✓ Verified! You can upload this level now.</span>');
    $('cRewards').innerHTML = rw.join('<br>');
    $('cShare').style.display = 'none';
    $('cAgain').textContent = ref.kind === 'test' ? '↻ Test again' : '↻ Play again';
    $('cMenu').textContent = ref.kind === 'test' ? '🛠 Editor' : '⌂ Menu';
    $('doneO').classList.add('on');
  },
  frame(dt) {
    const s = this.sim.s;
    if (this.state === 'play') {
      this.acc += dt * (SAVE.set.speed || 1);
      let n = 0;
      while (this.acc >= PD.TICK && n < 200) {
        this.sim.step(tickHeld()); n++; this.acc -= PD.TICK;
        if (this.sim.s.ev.length) this.onEvents();
        if (this.state !== 'play') { this.acc = 0; break; }
        if (this.practice && s === this.sim.s && this.sim.s.t - this.lastCpT > 2.4) { const p = this.sim.s.players[0]; if ((p.grounded || PD.FLIGHT[p.mode]) && !p.dash) this.addCheckpoint(false); }
      }
      if (this.ref.kind === 'test' && !this.practice) { const p = this.sim.s.players[0]; const l = this.path[this.path.length - 1]; if (!l || p.x - l.x > 6) this.path.push({ x: p.x, y: p.y }); }
      SAVE.stats.playTime += dt;
    } else if (this.state === 'dead') {
      this.deathT += dt;
      const wait = this.practice ? 0.55 : 1.0;
      if (this.deathT > wait) {
        if (this.practice || SAVE.set.autoRetry || this.ref.kind === 'test') { this.state = 'play'; this.spawn(false); }
        else if (!$('deathO').classList.contains('on')) {
          const r = SAVE.lv[this.L.id || this.ref.id] || { best: 0 };
          $('dPct').textContent = Math.floor(this.sim.progress() * 100) + '%'; $('dBest').textContent = 'Best ' + (r.best || 0) + '%' + (this.newBest ? ' · New best!' : '');
          $('deathO').classList.add('on');
        }
      }
    } else if (this.state === 'done') {
      this.doneT += dt; const p = this.sim.s.players[0];
      p.x += PD.SPEEDS[this.sim.s.speed] * dt; // glide off into the light
      if (this.doneT > 1.3 && !$('doneO').classList.contains('on')) this.showDone();
    }
    // HUD
    const pr = this.sim.progress();
    $('prog').firstElementChild.style.width = (pr * 100).toFixed(1) + '%';
    $('pct').textContent = Math.floor(pr * 100) + '%';
    R.frame(this.sim, SAVE.look, dt, { attempt: 'Attempt ' + this.attempt, attemptX: this.startOpt ? this.startOpt.x : -6 * PD.U, checkpoints: this.practice ? this.cps : null, showDead: false });
  },
};
function popc(n) { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; }
$('pauseBtn').addEventListener('click', () => G.pause());
$('cpAdd').addEventListener('click', (e) => { e.stopPropagation(); G.addCheckpoint(true); });
$('cpDel').addEventListener('click', (e) => { e.stopPropagation(); G.delCheckpoint(); });

/* ---------- the animated menu background: a little autopilot run ---------- */
const menuScene = {
  sim: null, lv: null, on: false,
  build() {
    const B = LEVELS.Builder(); let x = 14, seed = 3;
    const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 60; i++) { const k = rnd(); if (k < 0.4) B.spikes(x, 1 + (rnd() * 2 | 0)); else if (k < 0.7) { B.block(x, 0, 3, 1); } else B.spikes(x, 1); x += 9 + (rnd() * 5 | 0); }
    const L = { name: 'menu', speed: 1, mode: 'cube', colors: { bg: '#1b2a9e', g: '#14207a', line: '#ffffff' }, objs: B.o, len: x + 10 };
    L.objs.push(['tc', 30, 9, 0, { k: 'bg', c: '#5b2bd1', d: 3 }], ['tc', 90, 9, 0, { k: 'bg', c: '#0f6b8f', d: 3 }], ['tc', 160, 9, 0, { k: 'bg', c: '#c2187a', d: 3 }], ['tc', 240, 9, 0, { k: 'bg', c: '#1b2a9e', d: 3 }]);
    this.lv = PD.load(L);
  },
  start() { if (!this.lv) this.build(); this.sim = new PD.Sim(this.lv); this.on = true; R.prep(this.lv); R.camera(this.sim, 0, true); },
  frame(dt) {
    if (!this.sim) this.start();
    const sim = this.sim; let acc = dt;
    while (acc > 0) {
      const p = sim.lead();
      // jump when something dangerous is just ahead
      let want = false;
      for (const o of sim.near(p.x + 18, p.x + 70)) { if ((o.def.kind === 'hazard' || o.def.kind === 'solid') && o.x > p.x + 10) { const top = o.y + (o.def.box ? o.def.box[3] : 15); if (top > p.y - 15 + 2) want = true; } }
      sim.step(want && p.grounded); sim.s.ev.length = 0; acc -= PD.TICK;
      if (sim.s.dead || sim.s.done) { this.start(); return this.frame(0); }
    }
    R.frame(sim, SAVE.look, dt, { menu: true });
  },
};
