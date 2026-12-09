/* ============================================================
   MENUS, GARAGE, STATS, SETTINGS, ONLINE LEVELS, BLUU ACCOUNT, MAIN LOOP
   ============================================================ */
function emblem(diff, stars, size) {   // our own difficulty badge: a glowing hexagon with the star count
  const d = DIFFS[diff] || DIFFS.normal, demon = diff === 'demon' || diff === 'extreme', s = size || 84;
  const hex = (r) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return (50 + Math.cos(a) * r).toFixed(1) + ',' + (50 + Math.sin(a) * r).toFixed(1); }).join(' ');
  const spikes = demon ? Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, b = a + Math.PI / 12, c2 = a + Math.PI / 6; return '<polygon points="' + [[a, 44], [b, 50], [c2, 44]].map(([q, r]) => (50 + Math.cos(q) * r).toFixed(1) + ',' + (50 + Math.sin(q) * r).toFixed(1)).join(' ') + '" fill="' + d.c + '"/>'; }).join('') : '';
  return '<svg class="emblem" style="width:' + s + 'px;height:' + s + 'px" viewBox="0 0 100 100"><defs><radialGradient id="eg' + diff + '" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="' + d.c + '" stop-opacity=".15"/></radialGradient></defs>' + spikes +
    '<polygon points="' + hex(42) + '" fill="#0a0c18" stroke="' + d.c + '" stroke-width="5" style="filter:drop-shadow(0 0 6px ' + d.c + ')"/><polygon points="' + hex(32) + '" fill="url(#eg' + diff + ')" stroke="' + d.c + '" stroke-opacity=".5" stroke-width="2"/>' +
    '<text x="50" y="' + (stars ? 50 : 58) + '" text-anchor="middle" font-family="Exo 2,Inter" font-weight="900" font-size="' + (stars ? 26 : 13) + '" fill="#fff">' + (stars ? stars : d.n.split(' ')[0].toUpperCase()) + '</text>' + (stars ? '<text x="50" y="68" text-anchor="middle" font-size="14" fill="' + '#ffd23d' + '">★</text>' : '') + '</svg>';
}
const UI = {
  cur: 'home', li: 0, gMode: 'cube',
  show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    this.cur = id;
    if (id === 'home') this.fillHome(); if (id === 'levels') this.fillLevels(); if (id === 'create') this.fillCreate();
    if (id === 'garage') this.fillGarage(); if (id === 'stats') this.fillStats(); if (id === 'settings') this.fillSettings(); if (id === 'online') Online.load();
  },
  back() { if (this.cur && this.cur !== 'home' && G.state === 'menu') { AUD.sfxClick(); this.show('home'); } },
  modal(html, cb) {
    $('modalBox').innerHTML = html; $('modal').classList.add('on');
    $('modalBox').querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { $('modal').classList.remove('on'); cb && cb(b.dataset.m); }));
  },
  closeModal() { $('modal').classList.remove('on'); },
  fillHome() {
    $('homeStars').innerHTML = '★ <b>' + totalStars() + '</b>'; $('homeCoins').innerHTML = '◉ <b>' + totalCoins() + '</b>';
    $('acct').innerHTML = Bluu.me ? '👤 ' + esc(Bluu.me.username) : '<a href="/" style="color:inherit;text-decoration:none">Guest · log in on Bluu</a>';
  },
  /* level select */
  fillLevels() {
    const L = MAIN[this.li], r = SAVE.lv[L.id] || { best: 0, prac: 0, coins: 0, att: 0 };
    const d = DIFFS[L.diff];
    $('lvCard').style.boxShadow = '0 0 0 1px ' + d.c + '55, 0 20px 60px rgba(0,0,0,.5), 0 0 60px ' + L.colors.bg + 'aa';
    $('lvCard').innerHTML = '<div class="lvtop">' + emblem(L.diff, L.stars) + '<div style="flex:1;min-width:0"><div class="tag" style="color:' + d.c + ';border-color:' + d.c + '66">' + d.n + (L.diff === 'demon' ? ' · Bossfight' : '') + '</div><h2 class="h lvname" style="margin-top:8px">' + esc(L.name) + '</h2><div class="dim" style="margin-top:6px;font-size:13px">' + (r.done ? '✓ Complete · ' : '') + r.att + ' attempts · ' + Math.round(PD.songTime(PD.load(L), PD.load(L).endX)) + 's</div></div><div class="coins">' + [0, 1, 2].map(i => '<div class="coin ' + (r.coins & (1 << i) ? 'got' : '') + '"></div>').join('') + '</div></div>' +
      '<div class="bars"><div class="bar"><i style="width:' + r.best + '%"></i><span>Normal ' + r.best + '%</span></div><div class="bar pr"><i style="width:' + r.prac + '%"></i><span>Practice ' + r.prac + '%</span></div></div>' +
      '<div class="row" style="margin-top:18px;justify-content:flex-end"><span class="dim" id="lvSongName" style="flex:1;font-size:12px"></span><button class="btn glass" id="lvPrac">◆ Practice</button><button class="btn primary" id="lvPlay" style="padding:13px 28px;font-size:17px">▶ Play</button></div>';
    $('lvDots').innerHTML = MAIN.map((_, i) => '<i class="' + (i === this.li ? 'on' : '') + '"></i>').join('');
    $('lvPlay').onclick = () => G.play({ kind: 'main', id: L.id, L }, false);
    $('lvPrac').onclick = () => G.play({ kind: 'main', id: L.id, L }, true);
    SongDB.get(L.id).then(b => { const el = $('lvSongName'); if (el) el.textContent = b ? '🎵 Playing your own song' : '🎵 ' + AudioEngine.STYLES[L.song.style].name + ' (built-in)'; });
    if (menuScene.sim) { const s = menuScene.sim.s; s.colTw.bg = { from: s.col.bg.slice(), to: PD.hexRGB(L.colors.bg), t0: s.t, d: 0.5 }; s.colTw.g = { from: s.col.g.slice(), to: PD.hexRGB(L.colors.g), t0: s.t, d: 0.5 }; }
  },
  pickSong(key) {
    const inp = $('songFile'); inp.value = '';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      if (f.size > 25e6) return toast('That file is too big (25 MB max)');
      try { const buf = await f.arrayBuffer(); AUD.init(); await AUD.ctx.decodeAudioData(buf.slice(0)); await SongDB.put(key, buf); toast('🎵 Song set: ' + f.name); if (this.cur === 'levels') this.fillLevels(); }
      catch (e) { toast('Could not read that song file'); }
    };
    inp.click();
  },
  songMenu() {
    const L = MAIN[this.li];
    this.modal('<h2 class="h">Custom song</h2><p class="dim">Pick any MP3 or WAV from your device to play during <b>' + esc(L.name) + '</b>. The background and ground will pulse to its bass. The song stays on this device only.</p><div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn glass" data-m="del">Use built-in music</button><button class="btn primary" data-m="pick">Choose file</button><button class="btn glass" data-m="">Close</button></div>', async (v) => {
      if (v === 'pick') this.pickSong(L.id);
      if (v === 'del') { await SongDB.del(L.id); toast('Back to the built-in music'); this.fillLevels(); }
    });
  },
  /* create */
  fillCreate() {
    const list = SAVE.custom;
    $('myList').innerHTML = list.length ? list.map(e => '<div class="item"><div style="font-size:24px">🛠️</div><div class="grow"><div class="t">' + esc(e.name) + '</div><div class="s">' + e.L.objs.length + ' objects · ' + (DIFFS[e.L.diff] || DIFFS.normal).n + (e.verified ? ' · <span style="color:var(--lime)">verified</span>' : '') + (e.online ? ' · 🌐 online' : '') + '</div></div><button class="btn small glass" data-a="play" data-id="' + e.id + '">▶</button><button class="btn small glass" data-a="edit" data-id="' + e.id + '">Edit</button><button class="btn small glass" data-a="del" data-id="' + e.id + '">🗑</button></div>').join('')
      : '<div class="dim" style="padding:20px;text-align:center">No levels yet. Tap <b>+ New level</b> to build your first one.</div>';
  },
  /* garage */
  fillGarage() {
    const look = SAVE.look;
    $('gModes').innerHTML = PD.MODES.map(m => '<button data-m="' + m + '" class="' + (m === this.gMode ? 'on' : '') + '">' + MODE_ICON[m] + '</button>').join('');
    $('gSkins').innerHTML = SKINS.map((s, i) => '<button class="skin ' + (look.skin === i ? 'on' : '') + '" data-s="' + i + '" title="' + s.n + '"><canvas width="96" height="96"></canvas>' + (unlocked(s) ? '' : '<div class="lock">🔒<span>' + reqText(s) + '</span></div>') + '</button>').join('');
    [...$('gSkins').querySelectorAll('canvas')].forEach((c, i) => { const x = c.getContext('2d'); x.setTransform(2.6, 0, 0, -2.6, 48, 48); const sv = R.cx; R.cx = x; R.cubeFace(x, i, look.c1, look.c2, 15); R.cx = sv; });
    const pal = (id, key) => { $(id).innerHTML = PALETTE.map(c => '<button style="background:' + c + '" data-c="' + c + '" class="' + (look[key] === c ? 'on' : '') + '"></button>').join(''); };
    pal('gC1', 'c1'); pal('gC2', 'c2');
    $('gTrail').innerHTML = TRAILS.map(t => '<button data-t="' + t.id + '" class="' + (look.trail === t.id ? 'on' : '') + '"' + (unlocked(t) ? '' : ' title="Needs ' + reqText(t) + '"') + '>' + (unlocked(t) ? '' : '🔒 ') + t.n + '</button>').join('');
    $('gGlow').classList.toggle('on', !!look.glow);
  },
  garageFrame(dt) {
    const c = $('gPrev'), x = c.getContext('2d'); R.t += 0;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 480, 480);
    const sv = R.cx; R.cx = x;
    const t = performance.now() / 1000, m = this.gMode;
    x.setTransform(6.5, 0, 0, -6.5, 240, 250);
    const rot = m === 'cube' ? -t * 1.2 : m === 'ball' ? -t * 3 : m === 'ship' || m === 'wave' ? Math.sin(t * 2) * 0.35 : 0;
    R.icon(x, m, SAVE.look, 15, rot, { legs: t * 3, grounded: true, squash: Math.max(0, Math.sin(t * 3)) * 0.5 });
    R.cx = sv;
  },
  /* stats */
  fillStats() {
    const S = SAVE.stats, h = Math.floor(S.playTime / 3600), m = Math.floor(S.playTime / 60) % 60;
    $('stGrid').innerHTML = [[totalStars() + '/' + MAIN.reduce((a, L) => a + L.stars, 0), 'Stars'], [totalCoins() + '/' + MAIN.length * 3, 'Secret coins'], [S.completions, 'Levels beaten'], [S.jumps.toLocaleString(), 'Jumps'], [S.attempts.toLocaleString(), 'Attempts'], [S.deaths.toLocaleString(), 'Crashes'], [S.orbs.toLocaleString(), 'Orbs & pads'], [S.onlineBeat, 'Online beaten'], [(h ? h + 'h ' : '') + m + 'm', 'Play time']].map(([v, l]) => '<div><b>' + v + '</b><span>' + l + '</span></div>').join('');
    $('stLv').innerHTML = MAIN.map(L => { const r = SAVE.lv[L.id] || { best: 0, prac: 0, coins: 0, att: 0 }; return '<div class="item">' + emblem(L.diff, L.stars, 44) + '<div class="grow"><div class="t">' + esc(L.name) + '</div><div class="s">Normal ' + r.best + '% · Practice ' + r.prac + '% · ' + r.att + ' attempts</div></div><div class="coins">' + [0, 1, 2].map(i => '<div class="coin ' + (r.coins & (1 << i) ? 'got' : '') + '" style="width:18px;height:18px"></div>').join('') + '</div></div>'; }).join('');
    $('stAch').innerHTML = ACH.map(a => '<div class="ach ' + (SAVE.ach[a.id] ? 'on' : '') + '"><b>' + (SAVE.ach[a.id] ? '🏆 ' : '🔒 ') + a.n + '</b><span>' + a.d + '</span></div>').join('');
    Online.top();
  },
  /* settings */
  fillSettings() {
    const S = SAVE.set;
    $('sMus').value = S.mus; $('sSfx').value = S.sfx;
    const T = [['autoRetry', 'Auto-retry'], ['showPct', 'Show percent'], ['showHit', 'Show hitboxes'], ['hitTrail', 'Hitbox trail'], ['low', 'Low detail (faster)'], ['fps', 'Show FPS']];
    $('sToggles').innerHTML = T.map(([k, n]) => '<div class="tg ' + (S[k] ? 'on' : '') + '" data-k="' + k + '">' + n + '<i></i></div>').join('');
  },
  fillPause() {
    const S = SAVE.set, id = G.L.id || G.ref.id, r = SAVE.lv[id] || { best: 0, prac: 0 };
    $('pTitle').textContent = G.L.name;
    $('pNorm').style.width = r.best + '%'; $('pNormT').textContent = 'Normal ' + r.best + '%';
    $('pPrac').style.width = r.prac + '%'; $('pPracT').textContent = 'Practice ' + r.prac + '%';
    const T = [['showHit', 'Show hitboxes'], ['hitTrail', 'Hitbox trail'], ['autoRetry', 'Auto-retry'], ['showPct', 'Show percent']].concat(Bluu.dev ? [['noclip', '👻 Noclip (dev)']] : []);
    $('pToggles').innerHTML = T.map(([k, n]) => '<div class="tg ' + (S[k] ? 'on' : '') + '" data-k="' + k + '">' + n + '<i></i></div>').join('');
    $('pSpeed').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === (S.speed || 1)));
    $('pMus').value = S.mus;
    $('pPractice').textContent = G.practice ? '◇ Normal mode' : '◆ Practice';
    $('pExit').textContent = G.ref.kind === 'test' ? '🛠 Editor' : '⌂ Menu';
  },
};
function applySettings() {
  const S = SAVE.set; AUD.setVol(S.mus / 100, S.sfx / 100);
  R.showHit = !!S.showHit; R.hitTrailOn = !!S.hitTrail; R.low = !!S.low;
  $('fps').style.display = S.fps ? 'block' : 'none'; $('pct').style.display = S.showPct ? '' : 'none';
}

/* ---------- button wiring ---------- */
document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) { AUD.init(); AUD.sfxClick(); UI.show(b.dataset.go); } });
$('goPlay').onclick = () => { AUD.init(); AUD.sfxClick(); UI.show('levels'); };
$('goCreate').onclick = () => { AUD.init(); AUD.sfxClick(); UI.show('create'); };
$('goGarage').onclick = () => { AUD.init(); AUD.sfxClick(); UI.show('garage'); };
$('goOnline').onclick = () => { AUD.init(); AUD.sfxClick(); UI.show('online'); };
$('goStats').onclick = () => { AUD.init(); AUD.sfxClick(); UI.show('stats'); };
$('goSettings').onclick = () => { AUD.init(); AUD.sfxClick(); UI.show('settings'); };
$('lvPrev').onclick = () => { UI.li = (UI.li + MAIN.length - 1) % MAIN.length; AUD.sfxClick(); UI.fillLevels(); };
$('lvNext').onclick = () => { UI.li = (UI.li + 1) % MAIN.length; AUD.sfxClick(); UI.fillLevels(); };
$('lvSong').onclick = () => UI.songMenu();
let swipe = null;
$('levels').addEventListener('touchstart', (e) => { swipe = e.touches[0].clientX; }, { passive: true });
$('levels').addEventListener('touchend', (e) => { if (swipe == null) return; const dx = e.changedTouches[0].clientX - swipe; swipe = null; if (Math.abs(dx) > 60) (dx < 0 ? $('lvNext') : $('lvPrev')).click(); }, { passive: true });
addEventListener('keydown', (e) => { if (UI.cur === 'levels' && G.state === 'menu') { if (e.code === 'ArrowLeft') $('lvPrev').click(); if (e.code === 'ArrowRight') $('lvNext').click(); if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); $('lvPlay') && $('lvPlay').click(); } } });
$('newLvl').onclick = () => ED.open(null);
$('impBtn').onclick = () => UI.modal('<h2 class="h">Import a level</h2><p class="dim" style="margin-top:-6px">Paste a level code someone shared with you.</p><textarea id="impCode" rows="6" placeholder="PD1..."></textarea><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn glass" data-m="">Cancel</button><button class="btn primary" data-m="ok">Import</button></div>', (v) => {
  if (v !== 'ok') return;
  try { const L = PD.decode($('impCode').value); L.id = 'c' + Date.now().toString(36); L.name = String(L.name || 'Imported level').slice(0, 28); L.colors = L.colors || {}; SAVE.custom.unshift({ id: L.id, name: L.name, L, verified: false, updated: Date.now() }); save(); UI.fillCreate(); toast('Imported “' + L.name + '”'); }
  catch (e) { toast('That code did not work: ' + e.message); }
});
$('myList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return; const ent = SAVE.custom.find(c => c.id === b.dataset.id); if (!ent) return;
  if (b.dataset.a === 'edit') ED.open(ent);
  if (b.dataset.a === 'play') G.play({ kind: 'custom', id: ent.id, cid: ent.id, L: Object.assign(PD.clone(ent.L), { id: ent.id }) }, false);
  if (b.dataset.a === 'del') UI.modal('<h2 class="h">Delete “' + esc(ent.name) + '”?</h2><p class="dim">This can\'t be undone. Copy its share code first if you want to keep it.</p><div class="row" style="justify-content:flex-end"><button class="btn glass" data-m="">Cancel</button><button class="btn pink" data-m="del">Delete</button></div>', (v) => { if (v === 'del') { SAVE.custom = SAVE.custom.filter(c => c !== ent); save(); UI.fillCreate(); } });
});
$('gModes').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b) return; UI.gMode = b.dataset.m; UI.fillGarage(); });
$('gSkins').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; const s = SKINS[+b.dataset.s]; if (!unlocked(s)) return toast('Unlock with ' + reqText(s)); SAVE.look.skin = +b.dataset.s; save(); UI.fillGarage(); });
$('gC1').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; SAVE.look.c1 = b.dataset.c; save(); UI.fillGarage(); });
$('gC2').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; SAVE.look.c2 = b.dataset.c; save(); UI.fillGarage(); });
$('gTrail').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; const t = TRAILS.find(x => x.id === b.dataset.t); if (!unlocked(t)) return toast('Unlock with ' + reqText(t)); SAVE.look.trail = t.id; save(); UI.fillGarage(); });
$('gGlow').onclick = () => { SAVE.look.glow = !SAVE.look.glow; save(); UI.fillGarage(); };
$('sMus').oninput = () => { SAVE.set.mus = +$('sMus').value; applySettings(); save(false); };
$('sSfx').oninput = () => { SAVE.set.sfx = +$('sSfx').value; applySettings(); save(false); };
$('pMus').oninput = () => { SAVE.set.mus = +$('pMus').value; applySettings(); save(false); };
const toggleClick = (box, refill) => $(box).addEventListener('click', (e) => { const t = e.target.closest('[data-k]'); if (!t) return; SAVE.set[t.dataset.k] = !SAVE.set[t.dataset.k]; applySettings(); save(false); refill(); });
toggleClick('sToggles', () => UI.fillSettings()); toggleClick('pToggles', () => { UI.fillPause(); if (G.sim) { const on = devNoclip(); G.sim.opt.noclip = on; if (on) G.ncRun = true; $('ncTag').classList.toggle('on', on); } });
$('pSpeed').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; SAVE.set.speed = +b.dataset.v; save(false); UI.fillPause(); if (G.sim && AUD.run) { AUD.start(G.song.style || 0, PD.songTime(G.lv, Math.max(0, G.sim.lead().x)), SAVE.set.speed); } });
$('pResume').onclick = () => G.resume();
$('pRestart').onclick = () => G.restart();
$('pPractice').onclick = () => { G.practice = !G.practice; $('pracBtns').classList.toggle('on', G.practice); $('pracTag').classList.toggle('on', G.practice); G.restart(); };
$('pExit').onclick = () => G.exit();
$('dRetry').onclick = () => { $('deathO').classList.remove('on'); G.state = 'play'; G.spawn(false); };
$('dMenu').onclick = () => G.exit();
$('cAgain').onclick = () => { $('doneO').classList.remove('on'); G.restart(); };
$('cMenu').onclick = () => G.exit();
$('sReset').onclick = () => UI.modal('<h2 class="h">Reset progress?</h2><p class="dim">This clears stars, coins, stats and achievements on this device. Your editor levels are kept.</p><div class="row" style="justify-content:flex-end"><button class="btn glass" data-m="">Cancel</button><button class="btn pink" data-m="y">Reset</button></div>', (v) => { if (v === 'y') { SAVE.lv = {}; SAVE.ach = {}; for (const k in SAVE.stats) SAVE.stats[k] = 0; save(false); UI.fillSettings(); toast('Progress reset'); } });

/* ---------- Bluu account + online levels ---------- */
const Bluu = {
  token: null, me: null, dev: false,
  async api(route, body) {
    try { const r = await fetch('/api/' + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); return await r.json(); }
    catch (e) { return { ok: false, error: 'Could not reach Bluu. Check your connection.' }; }
  },
  async init() {
    try { this.token = (function () { var v = localStorage.getItem('arenaclash.token'); try { return v && v[0] === '"' ? JSON.parse(v) : v; } catch (e) { return v; } })(); } catch (e) {}
    if (!this.token) return;
    const r = await this.api('me', { token: this.token });
    if (r.ok) { this.me = r.profile; this.dev = !!(r.profile && r.profile.dev); UI.fillHome(); syncDown(); }
  },
};
async function syncDown() {
  if (!Bluu.token) return;
  const r = await Bluu.api('dash/load', { token: Bluu.token }); if (!r.ok) return;
  Bluu.dev = !!r.dev; SAVE.rated = Object.assign({}, r.rated || {});
  const d = r.data || {};
  for (const id in d.lv || {}) { const a = lvRec(id), b = d.lv[id]; a.best = Math.max(a.best, b.best | 0); a.prac = Math.max(a.prac, b.prac | 0); a.coins |= b.coins | 0; a.done = a.done || !!b.done; a.att = Math.max(a.att, b.att | 0); }
  for (const k in d.stats || {}) if (typeof d.stats[k] === 'number') SAVE.stats[k] = Math.max(SAVE.stats[k] || 0, d.stats[k]);
  for (const k in d.ach || {}) if (!SAVE.ach[k]) SAVE.ach[k] = d.ach[k];
  SAVE.rated = Object.assign({}, r.rated || {}); Bluu.dev = !!r.dev;
  if (d.look && !store.get('pd.lookSet', false)) Object.assign(SAVE.look, d.look);
  save(false); UI.fillHome(); if (UI.cur === 'levels') UI.fillLevels();
}
function syncUp() {
  if (!Bluu.token) return;
  const lv = {}; for (const id in SAVE.lv) { const r = SAVE.lv[id]; lv[id] = { best: r.best, prac: r.prac, coins: r.coins, done: r.done, att: r.att }; }
  Bluu.api('dash/save', { token: Bluu.token, data: { lv, stats: SAVE.stats, ach: SAVE.ach, look: SAVE.look, stars: totalStars(), coins: totalCoins() } });
}
const FEAT = ['', 'Featured', 'Epic 🔥', 'Legendary 🔥🔥'];
const Online = {
  sort: 'new', q: '', cache: {}, cur: null, cpage: 0,
  async load() {
    $('onList').innerHTML = '<div class="dim">Loading…</div>';
    const r = await Bluu.api('dash/levels', { sort: this.sort, q: this.q });
    if (!r.ok) { $('onList').innerHTML = '<div class="dim">' + esc(r.error || 'Could not load levels.') + '</div>'; return; }
    if (!r.levels.length) { $('onList').innerHTML = '<div class="dim" style="padding:20px;text-align:center">' + (this.sort === 'rated' || this.sort === 'featured' ? 'Nothing rated here yet.' : 'No levels here yet. Build one in Create and upload it!') + '</div>'; return; }
    r.levels.forEach(l => this.cache[l.id] = l);
    $('onList').innerHTML = r.levels.map(l => this.row(l)).join('');
  },
  row(l) {
    const f = l.feat | 0, beat = SAVE.lv['o' + l.id] && SAVE.lv['o' + l.id].done;
    return '<div class="item olv f' + f + '" data-open="' + l.id + '">' + emblem(l.diff || 'na', l.stars | 0, 48) +
      '<div class="grow"><div class="t">' + esc(l.name) + (f ? ' <span class="fb f' + f + '">' + FEAT[f] + '</span>' : '') + '</div><div class="s">by ' + esc(l.author) + ' · ' + (l.stars ? (DIFFS[l.diff] || DIFFS.na).n + ' · <span style="color:var(--gold)">★' + l.stars + '</span>' : '<span class="dim">Unrated</span>') +
      ' · ▶ ' + l.plays + ' · ✓ ' + l.beats + ' · 💬 ' + (l.ncom | 0) + (beat ? ' · <span style="color:var(--lime)">beaten</span>' : '') + '</div></div>' +
      '<button class="btn small glass" data-like="' + l.id + '">' + (SAVE.liked[l.id] ? '💖' : '🤍') + ' ' + l.likes + '</button><button class="btn small primary" data-play="' + l.id + '">▶ Play</button></div>';
  },
  open(id) {
    const l = this.cache[id]; if (!l) return; this.cur = id; this.cpage = 0;
    const f = l.feat | 0, dev = Bluu.dev;
    const ds = ['easy', 'normal', 'hard', 'harder', 'insane', 'demon', 'extreme', 'auto'];
    UI.modal('<div class="lvm f' + f + '"><div class="row" style="gap:14px;align-items:center">' + emblem(l.diff || 'na', l.stars | 0, 86) + '<div class="grow"><h2 class="h" style="margin:0">' + esc(l.name) + '</h2><div class="dim">by <b>' + esc(l.author) + '</b></div>' +
      '<div style="margin-top:4px">' + (l.stars ? '<b style="color:' + (DIFFS[l.diff] || DIFFS.na).c + '">' + (DIFFS[l.diff] || DIFFS.na).n + '</b> · <b style="color:var(--gold)">★ ' + l.stars + ' stars</b>' : '<b style="color:#7a7f99">Rating: N/A</b> <span class="dim">(creator says ' + (DIFFS[l.req] || DIFFS.normal).n + ')</span>') + (f ? ' <span class="fb f' + f + '">' + FEAT[f] + '</span>' : '') + '</div>' +
      '<div class="dim" style="font-size:13px;margin-top:4px">▶ ' + l.plays + ' plays · ✓ ' + l.beats + ' beats · 💖 ' + l.likes + '</div></div></div>' +
      '<div class="row" style="margin:14px 0"><button class="btn primary" id="lmPlay">▶ Play</button><button class="btn glass" id="lmLike">' + (SAVE.liked[id] ? '💖' : '🤍') + ' Like</button><button class="btn glass" data-m="x">Close</button></div>' +
      (dev ? '<div class="ratebox"><div class="sub">👑 Dev rating</div><div class="row" style="flex-wrap:wrap;gap:8px"><label class="f" style="flex:1;min-width:120px">Stars<select id="rtS">' + Array.from({ length: 10 }, (_, i) => '<option' + ((l.stars | 0) === i + 1 ? ' selected' : '') + '>' + (i + 1) + '</option>').join('') + '</select></label>' +
        '<label class="f" style="flex:1;min-width:120px">Difficulty<select id="rtD">' + ds.map(d => '<option value="' + d + '"' + ((l.stars ? l.diff : l.req) === d ? ' selected' : '') + '>' + DIFFS[d].n + '</option>').join('') + '</select></label></div>' +
        '<div class="seg" id="rtF" style="margin:8px 0">' + ['Rated', 'Featured', 'Epic 🔥', 'Legendary 🔥🔥'].map((n, i) => '<button data-v="' + i + '"' + (f === i ? ' class="on"' : '') + '>' + n + '</button>').join('') + '</div>' +
        '<div class="row"><button class="btn primary small" id="rtGo">✔ Save rating</button><button class="btn glass small" id="rtNo">Unrate (N/A)</button></div></div>' : '') +
      '<div class="sub" style="margin-top:14px">Comments <span class="dim" id="cmN"></span></div>' +
      '<div class="row"><input id="cmIn" maxlength="140" placeholder="' + (Bluu.token ? 'Say something nice…' : 'Log in on Bluu to comment') + '" style="flex:1"' + (Bluu.token ? '' : ' disabled') + '><button class="btn small primary" id="cmGo">Post</button></div>' +
      '<div id="cmList" class="list" style="margin-top:8px"><div class="dim">Loading…</div></div><button class="btn small glass" id="cmMore" style="display:none;margin-top:6px">Load more</button></div>');
    $('lmPlay').onclick = () => { UI.closeModal(); this.play(id); };
    $('lmLike').onclick = async () => { await this.like(id); $('lmLike').textContent = (SAVE.liked[id] ? '💖' : '🤍') + ' Like'; };
    $('cmGo').onclick = () => this.post();
    $('cmIn').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Enter') this.post(); });
    $('cmMore').onclick = () => { this.cpage++; this.comments(true); };
    if (dev) {
      let fv = f; $('rtF').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; fv = +b.dataset.v; $('rtF').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
      $('rtGo').onclick = () => this.rate(id, +$('rtS').value, $('rtD').value, fv);
      $('rtNo').onclick = () => this.rate(id, 0, 'na', 0);
    }
    this.comments(false);
  },
  async comments(more) {
    const id = this.cur, r = await Bluu.api('dash/comments', { id, page: this.cpage });
    if (id !== this.cur || !$('cmList')) return;
    if (!r.ok) { $('cmList').innerHTML = '<div class="dim">' + esc(r.error || 'Could not load comments') + '</div>'; return; }
    const me = Bluu.me && Bluu.me.username, l = this.cache[id] || {};
    const html = r.comments.map(c => '<div class="item cm"><div class="grow"><div class="t" style="font-size:14px">' + esc(c.name) + (c.dev ? ' <span class="fb f1">👑 dev</span>' : '') + (c.own ? ' <span class="fb">creator</span>' : '') + ' <span class="dim" style="font-weight:400;font-size:12px">' + ago(c.t) + '</span></div><div style="font-size:14px;word-break:break-word">' + esc(c.text) + '</div></div>' +
      (me && (me === c.name || me === l.author || Bluu.dev) ? '<button class="btn small glass" data-dc="' + esc(c.cid) + '">🗑</button>' : '') + '</div>').join('');
    if (more) $('cmList').insertAdjacentHTML('beforeend', html); else $('cmList').innerHTML = html || '<div class="dim">No comments yet. Be the first!</div>';
    $('cmN').textContent = '(' + r.total + ')';
    $('cmMore').style.display = (this.cpage + 1) * 20 < r.total ? '' : 'none';
    $('cmList').onclick = async (e) => { const b = e.target.closest('[data-dc]'); if (!b) return; const q = await Bluu.api('dash/delcomment', { token: Bluu.token, id, cid: b.dataset.dc }); if (!q.ok) return toast(q.error || 'Could not delete'); b.closest('.cm').remove(); };
  },
  async post() {
    if (!Bluu.token) return toast('Log in on Bluu to comment');
    const t = $('cmIn').value.trim(); if (!t) return;
    const r = await Bluu.api('dash/comment', { token: Bluu.token, id: this.cur, text: t });
    if (!r.ok) return toast(r.error || 'Could not post');
    $('cmIn').value = ''; this.cpage = 0; if (this.cache[this.cur]) this.cache[this.cur].ncom = (this.cache[this.cur].ncom | 0) + 1; this.comments(false);
  },
  async rate(id, stars, diff, feat) {
    const r = await Bluu.api('dash/rate', { token: Bluu.token, id, stars, diff, feat });
    if (!r.ok) return toast(r.error || 'Could not rate');
    const l = this.cache[id]; if (l) { l.stars = r.rating ? r.rating.stars : 0; l.diff = r.rating ? r.rating.diff : 'na'; l.feat = r.rating ? r.rating.feat | 0 : 0; }
    toast(r.rating ? '⭐ Rated ' + r.rating.stars + '★ ' + (DIFFS[r.rating.diff] || DIFFS.na).n + (r.rating.feat ? ' · ' + FEAT[r.rating.feat] : '') : 'Rating removed (N/A)');
    this.open(id); this.load();
  },
  async play(id) {
    toast('Loading level…');
    const r = await Bluu.api('dash/get', { id }); if (!r.ok) return toast(r.error || 'Could not load that level');
    try { const L = PD.decode(r.level.code); L.id = 'o' + id; L.name = r.level.name; L.author = r.level.author; L.diff = r.level.diff; G.play({ kind: 'online', id, L }, false); }
    catch (e) { toast('That level is broken'); }
  },
  async like(id) {
    if (!Bluu.token) return toast('Log in on Bluu to like levels');
    const r = await Bluu.api('dash/like', { token: Bluu.token, id }); if (!r.ok) return toast(r.error || 'Could not like');
    if (r.liked) SAVE.liked[id] = 1; else delete SAVE.liked[id]; save(false); if (this.cache[id]) this.cache[id].likes = r.likes != null ? r.likes : this.cache[id].likes; this.load();
  },
  async beat(id) {
    if (!Bluu.token) return;
    const r = await Bluu.api('dash/beat', { token: Bluu.token, id });
    if (r.ok && r.stars) { SAVE.rated[id] = r.stars; save(); checkAch(); toast('⭐ +' + r.stars + ' stars from a rated level!'); }
  },
  async upload(L, cid) {
    if (!Bluu.token) return toast('Log in on Bluu first, then you can upload');
    const ent = SAVE.custom.find(c => c.id === cid);
    const r = await Bluu.api('dash/upload', { token: Bluu.token, cid, name: L.name, diff: L.diff, code: PD.encode(Object.assign({}, L, { id: undefined })) });
    if (!r.ok) return toast(r.error || 'Upload failed');
    if (ent) { ent.online = r.id; } SAVE.stats.uploaded++; save(); checkAch();
    UI.closeModal(); toast(r.updated ? '🌐 Updated your online level' : '🌐 Uploaded! It shows as N/A until it gets rated');
  },
  async top() {
    const r = await Bluu.api('dash/top', {}); if (!r.ok || !r.top || !r.top.length) return;
    const el = document.createElement('div');
    el.innerHTML = '<div class="sub">Top players on Bluu</div><div class="list">' + r.top.slice(0, 5).map((p, i) => '<div class="item"><b style="width:26px">' + (i + 1) + '</b><div class="grow"><div class="t">' + esc(p.name) + '</div></div><span style="color:var(--gold);font-weight:800">★ ' + p.stars + '</span><span class="dim">◉ ' + p.coins + '</span></div>').join('') + '</div><button class="btn small glass" onclick="Online.board()" style="margin-top:8px">🏆 Full leaderboard</button>';
    const st = $('stats').querySelector('.panel'); const old = st.querySelector('.topbox'); if (old) old.remove(); el.className = 'topbox'; st.appendChild(el);
  },
  async board(tab) {
    tab = tab || 'stars';
    UI.modal('<h2 class="h" style="text-align:center">🏆 Leaderboard</h2><div class="seg" id="lbT" style="margin:0 auto 12px;max-width:320px"><button data-t="stars"' + (tab === 'stars' ? ' class="on"' : '') + '>★ Stars</button><button data-t="creators"' + (tab === 'creators' ? ' class="on"' : '') + '>🛠 Creators</button></div><div class="list" id="lbL"><div class="dim">Loading…</div></div><div class="row" style="justify-content:center;margin-top:12px"><button class="btn glass" data-m="x">Close</button></div>');
    $('lbT').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) this.board(b.dataset.t); };
    const r = await Bluu.api(tab === 'stars' ? 'dash/top' : 'dash/creators', {});
    if (!$('lbL')) return;
    if (!r.ok || !r.top || !r.top.length) { $('lbL').innerHTML = '<div class="dim" style="text-align:center">' + (tab === 'creators' ? 'No creator points yet. Get a level rated!' : 'Nobody on the board yet.') + '</div>'; return; }
    const me = Bluu.me && Bluu.me.username, medal = ['🥇', '🥈', '🥉'];
    $('lbL').innerHTML = r.top.map((p, i) => '<div class="item' + (p.name === me ? ' me' : '') + '"><b style="width:30px;text-align:center">' + (medal[i] || i + 1) + '</b><div class="grow"><div class="t">' + esc(p.name) + '</div>' + (tab === 'creators' ? '<div class="s">' + p.levels + ' rated level' + (p.levels === 1 ? '' : 's') + '</div>' : '') + '</div>' +
      (tab === 'stars' ? '<span style="color:var(--gold);font-weight:800">★ ' + p.stars + '</span><span class="dim">◉ ' + p.coins + '</span>' : '<span style="color:#ff9d2b;font-weight:800">🛠 ' + p.cp + ' CP</span>') + '</div>').join('');
  },
};
function ago(t) { const s = Math.max(1, (Date.now() - t) / 1000 | 0); return s < 60 ? s + 's ago' : s < 3600 ? (s / 60 | 0) + 'm ago' : s < 86400 ? (s / 3600 | 0) + 'h ago' : (s / 86400 | 0) + 'd ago'; }
$('onList').addEventListener('click', (e) => { const p = e.target.closest('[data-play]'); if (p) return Online.play(p.dataset.play); const l = e.target.closest('[data-like]'); if (l) return Online.like(l.dataset.like); const o = e.target.closest('[data-open]'); if (o) Online.open(o.dataset.open); });
$('onSort').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; Online.sort = b.dataset.s; $('onSort').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); Online.load(); });
$('onGo').onclick = () => { Online.q = $('onSearch').value.trim(); Online.load(); };
$('onSearch').addEventListener('keydown', (e) => { if (e.code === 'Enter') $('onGo').click(); });
$('onBoard').onclick = () => Online.board();

/* ---------- main loop ---------- */
R.init(cv); applySettings(); menuScene.start(); UI.show('home'); Bluu.init(); checkAch();
let last = performance.now(), fpsN = 0, fpsT = 0;
function loop(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  AUD.update(dt);
  try {
    if (G.state === 'editor') ED.frame(dt);
    else if (G.state !== 'menu' && G.sim) G.frame(G.state === 'pause' ? 0 : dt);
    else { menuScene.frame(dt); if (UI.cur === 'garage') UI.garageFrame(dt); }
  } catch (err) { console.error(err); }
  if (SAVE.set.fps) { fpsN++; fpsT += dt; if (fpsT > 0.5) { $('fps').textContent = Math.round(fpsN / fpsT) + ' fps'; fpsN = 0; fpsT = 0; } }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
setInterval(() => { if (G.state === 'play') save(false); }, 15000);
const PING_ID = Math.random().toString(36).slice(2, 10);
const ping = () => { if (!document.hidden) Bluu.api('dash/ping', { s: PING_ID }); }; ping(); setInterval(ping, 30000);
</script>
</body>
</html>
