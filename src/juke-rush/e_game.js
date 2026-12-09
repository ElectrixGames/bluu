/* ============================================================
   THE GAME IN YOUR BROWSER: connection, your runner, everyone else, camera, input
   ============================================================ */
const TOKEN = (() => { try { return (function () { var v = localStorage.getItem('arenaclash.token'); try { return v && v[0] === '"' ? JSON.parse(v) : v; } catch (e) { return v; } })(); } catch (e) { return null; } })();
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
const IS_TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const G = {
  net: null, mode: null, myId: null, name: 'Guest', guest: true, prof: null, inRoom: false, code: null,
  phase: 'menu', t: 0, clock: 0, clockAt: 0, mapId: 'frost', map: null, mesh: null, lobbyMesh: null,
  others: new Map(), coins: new Map(), walls: [], decoys: [], hooks: [], ev: null, votes: null, myVote: null, round: 0,
  me: null, myRole: 'lobby', roundCoins: 0, sendT: 0, results: null, heroOffer: false, spec: null, specOn: false, safeAt: 0,
  camYaw: Math.PI, camPitch: 0.28, camDist: 12, shake: 0, tilt: 0, fov: 72, danger: 0, menuT: 0, reviving: false, paused: false,
};

/* ---------- connecting ---------- */
class OnlineNet {
  constructor() {
    this.q = []; this.open = false;
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + (location.host || 'localhost') + '/ws/juke';
    const ws = this.ws = new WebSocket(url);
    ws.onopen = () => { this.open = true; this.send({ t: 'hello', token: TOKEN, name: store.get('jukerush.name', null), guest: store.get('jukerush.guest', null) }); for (const m of this.q) ws.send(JSON.stringify(m)); this.q = []; };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (er) { return; } onMsg(m); };
    ws.onclose = () => { this.open = false; if (G.mode === 'online') { toast('Lost connection to the server.'); leaveRoom(true); } setTimeout(() => { if (G.net === this || !G.net) { G.net = new OnlineNet(); } }, 2500); };
  }
  send(m) { if (this.open) this.ws.send(JSON.stringify(m)); else this.q.push(m); }
}
// Practice: the whole game runs right here, with bots
class LocalHost {
  constructor() {
    const g = this.g = new JR.Game({ solo: true, minPlayers: 8, maxPlayers: 8 });
    const b = g.add(1, G.name, false); const P = G.prof;
    b.equip = Object.assign({}, P.equip); b.inv = Object.assign({}, P.inv); b.look = [P.equip.costume, P.equip.trail, P.lvl];
    g.t = 6; g.fillBots();
    this.n = 0; this.iv = setInterval(() => this.tick(), 1000 / 30);
    setTimeout(() => { onMsg({ k: 'welcome', id: 1, code: null, phase: g.phase, map: g.map.id, maps: g.mapIds, round: 0, coins: [], chat: [{ k: 'chat', sys: 1, text: 'Practice vs bots. Rounds here don\'t earn coins or gems.' }], quests: G.prof.quests }); this.flush(); }, 0);
  }
  tick() {
    // catch up if the browser was busy, so game time keeps pace with real time
    const g = this.g, now = performance.now(); this.acc = Math.min(0.25, (this.acc || 0) + (now - (this.last || now)) / 1000); this.last = now;
    let n = 0; while (this.acc >= JR.TICK && n < 8) { this.acc -= JR.TICK; g.tick(JR.TICK); this.flush(); n++; }
    if (n && ++this.n % 2 === 0) onMsg(JSON.parse(JSON.stringify(g.snap())));
  }
  flush() { const out = this.g.out; this.g.out = []; for (const o of out) if (o.to == null || o.to === 1) onMsg(JSON.parse(JSON.stringify(o.m))); }
  send(m) {
    const g = this.g;
    if (m.t === 's') g.report(1, m); else if (m.t === 'a') { g.act(1, m.k, m.on); this.flush(); } else if (m.t === 'vote') { g.vote(1, m.map); this.flush(); }
    else if (m.t === 'chat') onMsg({ k: 'chat', name: G.name, text: String(m.text).slice(0, 80) });
    else if (m.t === 'leave') this.stop();
  }
  stop() { clearInterval(this.iv); }
}
function send(m) { if (G.mode === 'practice' && G.local) G.local.send(m); else if (G.net) G.net.send(m); }
function startOnline(how, code) {
  SFX.init(); stopLocal(); G.mode = 'online';
  if (how === 'quick') G.net.send({ t: 'quick' }); else if (how === 'create') G.net.send({ t: 'create' }); else G.net.send({ t: 'join', code });
}
function startPractice() { SFX.init(); stopLocal(); G.mode = 'practice'; G.local = new LocalHost(); }
function stopLocal() { if (G.local) { G.local.stop(); G.local = null; } }
function leaveRoom(quiet) {
  if (G.mode === 'online' && !quiet) send({ t: 'leave' }); stopLocal();
  G.mode = null; G.inRoom = false; G.phase = 'menu'; G.others.clear(); G.coins.clear(); SFX.wind(false);
  showMenu(true); if (document.pointerLockElement) document.exitPointerLock();
}

/* ---------- messages from the game ---------- */
function onMsg(m) {
  switch (m.k) {
    case 'hi': G.name = m.name; G.guest = m.guest; setProf(m.prof); $('mInfo').textContent = (m.online || 0) + ' playing Juke Rush right now' + (m.guest ? ' · Playing as a guest: log in on Bluu to save your progress on any device.' : ''); break;
    case 'prof': setProf(m.prof); break;
    case 'err': toast(m.m); break;
    case 'welcome': {
      G.myId = m.id; G.code = m.code; G.inRoom = true; G.phase = m.phase; G.round = m.round; G.mapIds = m.maps;
      setMap(m.map); G.coins.clear(); for (const [id, x, z, v] of m.coins) G.coins.set(id, { x, z, v });
      G.me = JR.newBody(m.id, G.name, false); G.me.role = m.phase === 'round' ? 'spec' : 'lobby'; G.me.z = -35; G.me.yaw = Math.PI; G.camYaw = Math.PI;
      G.myRole = G.me.role; G.myVote = null; G.results = null; G.roundCoins = 0;
      $('chatLog').innerHTML = ''; for (const c of m.chat || []) addChat(c);
      if (m.code) addChat({ sys: 1, text: 'Private room code: ' + m.code + '. Share it with friends!' });
      showMenu(false); showVote(G.phase === 'vote'); $('podium').classList.add('hide');
      if (G.phase === 'round') banner('Round in progress', 'You\'ll join the next round. Watch for now!', 2500);
      break;
    }
    case 'snap': onSnap(m); break;
    case 'tp': if (G.me) { G.me.x = m.x; G.me.y = m.y; G.me.z = m.z; if (m.yaw != null) { G.me.yaw = m.yaw; G.camYaw = m.yaw; } G.me.vx = G.me.vz = 0; if (m.pulled) { SFX.play('hook'); G.shake = 0.4; } } break;
    case 'round': {
      setMap(m.map); G.round = m.n; G.coins.clear(); for (const [id, x, z, v] of m.coins) G.coins.set(id, { x, z, v });
      G.phase = 'round'; G.roundCoins = 0; G.results = null; G.heroOffer = false; G.specOn = false; G.spec = null; G.ev = null; G.lastBeep = 99;
      const keep = G.me; G.me = JR.newBody(G.myId, G.name, false); if (keep) { G.me.x = keep.x; G.me.z = keep.z; G.me.yaw = keep.yaw; G.camYaw = keep.yaw; } G.me.role = 'runner';
      showVote(false); $('podium').classList.add('hide'); $('hero').classList.add('hide');
      G.pendingRole = true; SFX.wind(false);
      break;
    }
    case 'go': banner('GO!', G.myRole === 'chaser' ? 'Bop every runner you can!' : 'Run for the green safe zone!', 1200); SFX.play('go'); break;
    case 'fx': onFx(m); break;
    case 'down': {
      const v = nameOf(m.id), by = nameOf(m.by); SFX.play(m.snd || 'bonk', volAt(m.id)); feed('👾 ' + by + ' bopped ' + v);
      const o = posOf(m.id); if (o) { puff(o.x, 3, o.z, 14, ['#ffd166', '#ffffff', '#ff4d6d'], { sp: 9, life: 0.7, size: 0.4, emit: 0.6 }); }
      if (m.id === G.myId) { banner('BOPPED!', 'Hang on: a teammate can revive you', 1800); G.shake = 0.6; SFX.play('down'); }
      if (m.by === G.myId) { popTxt('BOP! +5', '#ff9aab'); G.shake = 0.3; }
      break;
    }
    case 'revive': { const o = posOf(m.id); if (o) puff(o.x, 2, o.z, 18, ['#7cf27c', '#ffffff'], { sp: 6, life: 0.8, emit: 0.8 }); SFX.play('revive', volAt(m.id)); if (m.by) feed('💚 ' + nameOf(m.by) + ' revived ' + nameOf(m.id)); else feed('🩹 ' + nameOf(m.id) + ' used a Rescue Kit'); if (m.id === G.myId) banner('BACK UP!', 'Go go go!', 1200); if (m.by === G.myId) popTxt('REVIVE!', '#7cf27c'); break; }
    case 'convert': feed('😈 ' + nameOf(m.id) + ' joined the chasers'); if (m.id === G.myId) { banner('YOU\'RE A CHASER!', 'Bop the runners before they escape', 2200); SFX.play('lose', 0.6); } break;
    case 'safe': { feed('🏁 ' + nameOf(m.id) + ' made it! (' + m.t + 's)'); if (m.id === G.myId) { banner(m.hero ? 'HERO!!!' : 'SAFE!', m.hero ? 'You saved every runner!' : 'You escaped in ' + m.t + 's', 2200); SFX.play('safe'); G.safeAt = performance.now(); } else SFX.play('coin', 0.3); break; }
    case 'coin': { const c = G.coins.get(m.cid); G.coins.delete(m.cid); if (m.id === G.myId) { G.roundCoins += m.v; SFX.play(m.v > 1 ? 'coinBig' : 'coin'); if (c) puff(c.x, 1.4, c.z, 8, ['#ffc300', '#fff1a8'], { sp: 5, life: 0.5, emit: 0.8, size: 0.3 }); } break; }
    case 'coins': for (const [id, x, z, v] of m.add) G.coins.set(id, { x, z, v }); break;
    case 'ankle': {
      feed('🦴 ' + nameOf(m.id) + ' broke ' + nameOf(m.by) + '\'s ankles!');
      if (m.id === G.myId) { const a = $('ankle'); a.classList.remove('on'); void a.offsetWidth; a.classList.add('on'); SFX.play('ankle'); G.shake = 0.5; G.roundCoins += 10; popTxt('+10', '#ffd166'); }
      else if (m.by === G.myId) { banner('JUKED!', 'Ouch. Get back up and try again', 1100); }
      break;
    }
    case 'event': {
      G.ev = [m.e, m.dir]; SFX.play('event');
      if (m.e === 'wind') { banner('BLIZZARD!', 'A huge gust is pushing everyone ' + (m.dir > 0 ? 'left' : 'right'), 2200); SFX.wind(true); }
      else if (m.e === 'surge') banner('EMBER SURGE!', 'Big +6 coins just appeared mid-field', 2200);
      else banner('BLACKOUT!', 'Fog rolls in… watch for glowing red eyes', 2200);
      break;
    }
    case 'eventEnd': if (m.e === 'wind') SFX.wind(false); G.ev = null; break;
    case 'heroOffer': if (m.id === G.myId) { G.heroOffer = true; $('hero').classList.remove('hide'); SFX.play('event'); } else feed('⭐ ' + nameOf(m.id) + ' is the last runner!'); break;
    case 'hero': $('hero').classList.add('hide'); G.heroOffer = false; banner('⭐ HERO RUN ⭐', nameOf(m.id) + ' is going for it! Escape and all runners win', 2200); break;
    case 'end': onEnd(m.r); break;
    case 'paid': onPaid(m); break;
    case 'inv': if (G.prof) { G.prof.inv = m.inv; } break;
    case 'chat': addChat(m); break;
    case 'votes': G.votes = m.v; updateVote(); break;
    case 'vote': G.phase = 'vote'; G.myVote = null; showVote(true); break;
    case 'join': case 'leave': break;
    case 'top': renderTop(m.list); break;
  }
}
function setMap(id) {
  if (G.map && G.mapId === id && G.mesh) return;
  G.mapId = id; G.map = JR.buildMap(id); G.map.walls = [];
  if (G.mesh) GL.gl.deleteVertexArray(G.mesh.vao);
  G.mesh = buildMapMesh(G.map);
}
function onSnap(m) {
  const now = performance.now() / 1000;
  G.phase = m.ph; G.t = m.t; G.clock = m.c; G.clockAt = now; G.ev = m.ev; if (m.v) { G.votes = m.v; updateVote(); }
  if (m.map !== G.mapId) setMap(m.map);
  const seen = new Set();
  for (const r of m.p) {
    const [id, name, role, x, y, z, yaw, vx, vz, fl, downT, reviveT, look, bot] = r; seen.add(id);
    if (id === G.myId) {
      const was = G.myRole; G.myRole = role; G.me.role = role; G.myFlags = fl; G.myDownT = downT; G.myReviveT = reviveT;
      G.me.cloak = fl & 1 ? 1 : 0; G.me.hero = !!(fl & 8);
      if (was !== role) onRoleChange(was, role);
      if (role === 'downed' || role === 'spec') { G.me.x = x; G.me.y = y; G.me.z = z; }
      if (G.pendingRole && G.phase === 'round') { G.pendingRole = false; announceRole(); }
      continue;
    }
    let o = G.others.get(id); if (!o) { o = { id, buf: [], phase: Math.random() * 6, x, y, z, yaw, trailT: 0 }; G.others.set(id, o); }
    o.name = name; o.role = role; o.fl = fl; o.downT = downT; o.reviveT = reviveT; o.look = look; o.bot = bot;
    o.buf.push({ c: m.c, x, y, z, yaw, vx, vz }); if (o.buf.length > 12) o.buf.shift();
  }
  for (const id of G.others.keys()) if (!seen.has(id)) G.others.delete(id);
  G.walls = m.w; G.decoys = m.d; G.hooks = m.h;
  if (G.map) G.map.walls = G.walls.map(w => ({ x0: w[0], x1: w[1], z0: w[2], z1: w[3], y1: 8 }));
  if (G.phase === 'round' && G.t <= JR.ROUND + 3.2 && G.t > JR.ROUND) { const s = Math.ceil(G.t - JR.ROUND); if (s !== G.lastBeep && s <= 3) { G.lastBeep = s; if (s > 0) { SFX.play('beep'); banner(String(s), G.myRole === 'chaser' ? 'Runners are getting a head start…' : 'Head start! Run!', 700); } } }
}
function announceRole() {
  if (G.myRole === 'chaser') banner('YOU\'RE A CHASER', 'Bop runners with your foam bat. Wait for the head start…', 2600);
  else if (G.myRole === 'runner') banner('YOU\'RE A RUNNER', 'Juke the chasers and reach the green safe zone!', 2600);
}
function onRoleChange(was, role) {
  if (role === 'safe' || role === 'downed') { G.me.vx = G.me.vz = 0; }
  if (role !== 'runner') { if (G.reviving) { G.reviving = false; send({ t: 'a', k: 'revive', on: false }); } }
}
function onFx(m) {
  const mine = m.id === G.myId, o = posOf(m.id), v = mine ? 1 : volAt(m.id);
  if (m.f === 'juke') { if (!mine) SFX.play('juke', v); if (o) puff(o.x, 0.4, o.z, 8, '#ffffff', { sp: 4, up: 0.4, life: 0.4, size: 0.4 }); }
  else if (m.f === 'brake') { if (!mine) SFX.play('brake', v); if (o) puff(o.x, 0.3, o.z, 10, '#d8d0c8', { sp: 5, up: 0.3, life: 0.45, size: 0.45 }); }
  else if (m.f === 'lunge') { if (!mine) SFX.play('lunge', v); const x = G.others.get(m.id); if (x) x.lungeAt = performance.now(); }
  else if (m.f === 'tele') { SFX.play('tele', v * 0.7); const x = G.others.get(m.id); if (x) x.teleAt = performance.now(); }
  else if (m.f === 'ability') {
    SFX.play('ability', v); if (o) puff(o.x, 2.5, o.z, 16, ['#5ad1ff', '#9b5de5', '#ffffff'], { sp: 7, life: 0.6, emit: 0.8 });
    if (mine) { G.me.abilCd = m.cd; if (m.a === 'rocket') { G.me.rocket = 2; SFX.play('boost'); } if (m.a === 'reach') G.me.reach = 5; if (m.a === 'cloak') G.me.cloak = 4; }
    const A = JR.ABIL[m.a]; if (A && !mine && v > 0.3) feed('✨ ' + nameOf(m.id) + ' used ' + A.name);
  }
  else if (m.f === 'adren') { if (mine) { G.me.adren = 5; G.usedAdren = true; SFX.play('boost'); } if (o) puff(o.x, 2.5, o.z, 14, ['#ff4d6d', '#ffd166'], { sp: 6, life: 0.6, emit: 1 }); }
  else if (m.f === 'hooked') { const x = posOf(m.id); if (x) puff(x.x, 2.5, x.z, 10, '#c0c0c0', { sp: 5 }); }
}
const nameOf = (id) => id == null ? '?' : id === G.myId ? 'You' : (G.others.get(id) || {}).name || 'Someone';
function posOf(id) { if (id === G.myId) return G.me; const o = G.others.get(id); return o ? { x: o.x, y: o.y, z: o.z } : null; }
function volAt(id) { const p = posOf(id), c = G.camEye; if (!p || !c) return 0.5; const d = Math.hypot(p.x - c[0], p.z - c[2]); return Math.max(0.08, Math.min(1, 1.3 - d / 60)); }

/* ---------- input ---------- */
const keys = {}; const pressed = {};
const mouse = { dx: 0, dy: 0, drag: false };
const touch = { mx: 0, mz: 0, id: null, camId: null, cx: 0, cy: 0 };
let chatOpen = false;
addEventListener('keydown', (e) => {
  if (chatOpen) { if (e.key === 'Enter') { const v = $('chatIn').value.trim(); if (v) send({ t: 'chat', text: v }); closeChat(); } else if (e.key === 'Escape') closeChat(); return; }
  if (e.target && e.target.tagName === 'INPUT') return;
  if (G.inRoom && (e.key === 'Enter' || e.key === '/')) { e.preventDefault(); openChat(); return; }
  const k = e.code; if (!keys[k]) pressed[k] = true; keys[k] = true;
  if (k === 'Space' || k.startsWith('Arrow')) e.preventDefault();
  if (k === 'Escape' && G.inRoom && !G.paused && !document.pointerLockElement) setPause(true);
  if (k === 'KeyH' && G.heroOffer) goHero();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function openChat() { chatOpen = true; const i = $('chatIn'); i.classList.remove('hide'); i.value = ''; setTimeout(() => i.focus(), 0); if (document.pointerLockElement) { G.chatUnlock = true; document.exitPointerLock(); } }
function closeChat() { chatOpen = false; const i = $('chatIn'); i.blur(); i.classList.add('hide'); }
const cv = $('gl');
cv.addEventListener('mousedown', (e) => {
  SFX.init();
  if (!G.inRoom || IS_TOUCH) return;
  if (e.button === 0 && !document.pointerLockElement && cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (er) { } }
  if (e.button === 0 && document.pointerLockElement) pressed.Mouse0 = true;
  if (e.button === 2) mouse.drag = true;
});
addEventListener('mouseup', (e) => { if (e.button === 2) mouse.drag = false; });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (document.pointerLockElement === cv || mouse.drag) { mouse.dx += e.movementX; mouse.dy += e.movementY; } });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.inRoom && !chatOpen && !G.chatUnlock && !G.paused) setPause(true); G.chatUnlock = false; });
addEventListener('wheel', (e) => { if (G.inRoom) G.camDist = Math.max(6, Math.min(22, G.camDist + Math.sign(e.deltaY) * 1.2)); }, { passive: true });
// touch: left stick moves, drag anywhere else turns the camera
function setupTouch() {
  $('touch').classList.remove('hide');
  const st = $('stick'), nub = $('nub');
  const upd = (t) => { const r = st.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } touch.mx = dx; touch.mz = -dy; nub.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; };
  st.addEventListener('touchstart', (e) => { e.preventDefault(); SFX.init(); const t = e.changedTouches[0]; touch.id = t.identifier; upd(t); }, { passive: false });
  st.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === touch.id) upd(t); }, { passive: false });
  const end = (e) => { for (const t of e.changedTouches) if (t.identifier === touch.id) { touch.id = null; touch.mx = touch.mz = 0; nub.style.transform = ''; } };
  st.addEventListener('touchend', end); st.addEventListener('touchcancel', end);
  cv.addEventListener('touchstart', (e) => { SFX.init(); for (const t of e.changedTouches) if (touch.camId == null) { touch.camId = t.identifier; touch.cx = t.clientX; touch.cy = t.clientY; } }, { passive: true });
  cv.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === touch.camId) { mouse.dx += (t.clientX - touch.cx) * 1.6; mouse.dy += (t.clientY - touch.cy) * 1.6; touch.cx = t.clientX; touch.cy = t.clientY; } }, { passive: true });
  cv.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === touch.camId) touch.camId = null; });
  const hold = (id, k) => { const b = $(id); b.addEventListener('touchstart', (e) => { e.preventDefault(); SFX.init(); if (!keys[k]) pressed[k] = true; keys[k] = true; b.style.filter = 'brightness(1.5)'; }, { passive: false }); const up = (e) => { e.preventDefault(); keys[k] = false; b.style.filter = ''; }; b.addEventListener('touchend', up); b.addEventListener('touchcancel', up); };
  hold('tMain', 'Space'); hold('tBrake', 'ShiftLeft'); hold('tAbil', 'KeyQ'); hold('tAdren', 'KeyF'); hold('tRevive', 'KeyE');
  $('tMenu').onclick = () => setPause(true);
}
let padPrev = [];
function readPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; const p = pads && [...pads].find(x => x && x.connected); if (!p) return null;
  const dz = (v) => Math.abs(v) < 0.15 ? 0 : v, b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
  const now = p.buttons.map(x => x.pressed), edge = (i) => now[i] && !padPrev[i]; padPrev = now;
  return { mx: dz(p.axes[0]), mz: -dz(p.axes[1]), lx: dz(p.axes[2] || 0), ly: dz(p.axes[3] || 0), a: edge(0), b: edge(1), x: edge(2), y: edge(3), lb: b(4), start: edge(9), hero: edge(5) };
}
function goHero() { send({ t: 'a', k: 'hero' }); $('hero').classList.add('hide'); G.heroOffer = false; }

/* ---------- your runner, every frame ---------- */
function myInput(dt) {
  const pad = readPad();
  let f = 0, r = 0;
  if (!chatOpen) { if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1; if (keys.KeyD || keys.ArrowRight) r += 1; if (keys.KeyA || keys.ArrowLeft) r -= 1; }
  f += touch.mz; r += touch.mx; if (pad) { f += pad.mz; r += pad.mx; }
  const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
  // turn the camera
  const sens = 0.0032;
  G.camYaw -= mouse.dx * sens; G.camPitch = Math.max(-0.1, Math.min(1.0, G.camPitch + mouse.dy * sens * 0.8)); mouse.dx = mouse.dy = 0;
  if (pad) { G.camYaw -= pad.lx * dt * 3.2; G.camPitch = Math.max(-0.1, Math.min(1.0, G.camPitch + pad.ly * dt * 1.8)); }
  if (!document.pointerLockElement && !IS_TOUCH && !mouse.drag) { if (keys.KeyJ) G.camYaw += dt * 2.5; if (keys.KeyL) G.camYaw -= dt * 2.5; }
  const y = G.camYaw, fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
  const inp = { mx: fx * f + rx * r, mz: fz * f + rz * r, yaw: y, strafe: r > 0.3 ? 1 : r < -0.3 ? -1 : 0 };
  const main = pressed.Space || pressed.Mouse0 || (pad && pad.a), brake = pressed.ShiftLeft || pressed.ShiftRight || pressed.AltLeft || (pad && pad.b);
  if (G.myRole === 'chaser') inp.lunge = main; else inp.juke = main;
  inp.brake = brake;
  inp.ability = pressed.KeyQ || (pad && pad.x); inp.adren = pressed.KeyF || (pad && pad.y);
  inp.hold = keys.KeyE || (pad && pad.lb); inp.rescue = pressed.KeyR || (pressed.KeyE && G.myRole === 'downed') || (pad && pad.lb && G.myRole === 'downed');
  if (pad && pad.start) setPause(!G.paused); if (pad && pad.hero && G.heroOffer) goHero();
  G.specL = pressed.ArrowLeft || pressed.KeyZ; G.specR = pressed.ArrowRight || pressed.KeyX;
  for (const k in pressed) pressed[k] = false;
  return inp;
}
function updateMe(dt) {
  const me = G.me; if (!me) return;
  const inp = myInput(dt); if (G.paused) { inp.mx = inp.mz = 0; inp.juke = inp.lunge = inp.brake = false; }
  const role = G.myRole, live = G.phase === 'round' && G.t <= JR.ROUND, sclock = G.clock + (performance.now() / 1000 - G.clockAt);
  if (G.phase === 'vote' || G.phase === 'podium' || role === 'lobby') {
    me.role = 'lobby'; JR.step(me, inp, dt, null, sclock, 0);
    me.x = Math.max(-26, Math.min(26, me.x)); me.z = Math.max(-60, Math.min(-12, me.z));
  } else if (role === 'runner' || role === 'chaser' || role === 'safe') {
    me.role = role; const frozen = role === 'chaser' && !live;
    if (frozen) { inp.mx = inp.mz = 0; inp.lunge = false; }
    const wind = G.ev && G.ev[0] === 'wind' ? G.ev[1] : 0;
    const ev = JR.step(me, inp, dt, G.map, sclock, wind);
    if (ev === 'juke' || ev === 'brake' || ev === 'lunge') { send({ t: 'a', k: ev }); SFX.play(ev); if (ev === 'juke') { G.tilt = (inp.strafe || me.jukeDir || 1) * 0.09; puff(me.x, 0.4, me.z, 8, '#ffffff', { sp: 4, up: 0.4, life: 0.4, size: 0.4 }); } if (ev === 'brake') { G.shake = 0.15; puff(me.x, 0.3, me.z, 10, '#d8d0c8', { sp: 5, up: 0.3, life: 0.45, size: 0.45 }); } if (ev === 'lunge') { G.lungeAt = performance.now(); G.shake = 0.12; } }
    if (ev === 'miss') SFX.play('miss');
    if (ev === 'boost') { SFX.play('boost'); G.shake = 0.2; }
    if (ev === 'laser') { SFX.play('laser'); G.shake = 0.2; }
    if (inp.ability && live) send({ t: 'a', k: 'ability' });
    if (inp.adren && role === 'runner' && live) send({ t: 'a', k: 'adren' });
    if (role === 'safe') me.z = Math.max(me.z, G.map.safeZ + 1);
  } else { me.vx = me.vz = 0; }
  if (role === 'downed' && inp.rescue) send({ t: 'a', k: 'rescue' });
  // reviving a teammate: hold E near them
  let near = null;
  if (role === 'runner') for (const o of G.others.values()) if (o.role === 'downed' && Math.hypot(o.x - me.x, o.z - me.z) < 5) { near = o; break; }
  const want = !!(near && inp.hold);
  if (want !== G.reviving) { G.reviving = want; send({ t: 'a', k: 'revive', on: want }); }
  G.reviveNear = near;
  // tell the server where we are, 20 times a second
  G.sendT -= dt; if (G.sendT <= 0 && G.inRoom) { G.sendT = 0.05; if (role !== 'downed' && role !== 'spec') send({ t: 's', x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), vx: +me.vx.toFixed(2), vz: +me.vz.toFixed(2), yaw: +me.yaw.toFixed(3) }); }
  // walking animation and trail
  const sp = Math.hypot(me.vx, me.vz); me.anim = (me.anim || 0) + dt * (4 + sp * 0.55); me.sp = sp;
  me.trailT = (me.trailT || 0) - dt; const tr = G.prof && G.prof.equip.trail;
  if (tr && tr !== 'none' && sp > 6 && me.trailT <= 0 && role !== 'chaser') { me.trailT = 0.04; trailPuff(tr, me.x, me.y, me.z); }
}
// everyone else: shown a little in the past so movement looks smooth
function updateOthers(dt) {
  const rc = G.clock + (performance.now() / 1000 - G.clockAt) - 0.12;
  for (const o of G.others.values()) {
    const b = o.buf; if (!b.length) continue;
    let a = b[0], c = b[b.length - 1];
    for (let i = 0; i < b.length - 1; i++) if (b[i].c <= rc && b[i + 1].c >= rc) { a = b[i]; c = b[i + 1]; break; }
    let k = c.c > a.c ? (rc - a.c) / (c.c - a.c) : 1; k = Math.max(0, Math.min(1.4, k));
    if (rc > c.c) { const ex = Math.min(0.2, rc - c.c); o.x = c.x + c.vx * ex; o.z = c.z + c.vz * ex; o.y = c.y; }
    else { o.x = lerp(a.x, c.x, k); o.y = lerp(a.y, c.y, k); o.z = lerp(a.z, c.z, k); }
    let dy = c.yaw - a.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; o.yaw = a.yaw + dy * Math.min(1, k);
    const sp = Math.hypot(c.vx, c.vz); o.sp = sp; o.phase += dt * (4 + sp * 0.55);
    o.trailT -= dt; const tr = o.look && o.look[1];
    if (tr && tr !== 'none' && sp > 6 && o.trailT <= 0 && o.role === 'runner' && !(o.fl & 1)) { o.trailT = 0.06; trailPuff(tr, o.x, o.y, o.z); }
  }
}

/* ---------- camera ---------- */
function camera(dt, t) {
  const me = G.me;
  G.shake = Math.max(0, G.shake - dt * 1.8); G.tilt *= Math.pow(0.02, dt);
  if (!G.inRoom || !me) {   // menu flyover
    G.menuT += dt; const L = G.map ? G.map.L : 300, z = (G.menuT * 9) % (L - 40) + 10;
    return { eye: [Math.sin(G.menuT * 0.2) * 22, 16, z - 18], at: [0, 3, z + 20], fov: 70 };
  }
  if (G.phase === 'podium') return { eye: [0, 7.5, -35], at: [0, 6, -53.5], fov: 60 };
  let tgt = me;
  const watching = (G.myRole === 'spec' || (G.myRole === 'safe' && G.specOn)) && G.phase === 'round';
  if (watching) { const list = specList(); if (list.length) { if (!list.some(o => o.id === G.spec)) G.spec = list[0].id; tgt = G.others.get(G.spec) || me; } }
  const yaw = G.camYaw, pitch = G.camPitch, dist = G.camDist;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const sp = tgt === me ? (me.sp || 0) : (tgt.sp || 0);
  const fovT = 70 + Math.max(0, Math.min(1, (sp - 8) / 24)) * 14 + (me.rocket > 0 && tgt === me ? 6 : 0);
  G.fov = lerp(G.fov, fovT, 1 - Math.pow(0.02, dt));
  const hy = tgt.y + 3.4;
  let eye = [tgt.x - fx * dist * Math.cos(pitch), hy + Math.sin(pitch) * dist + 1, tgt.z - fz * dist * Math.cos(pitch)];
  // keep the camera out of tall walls
  if (G.map && G.phase === 'round') { const hw = G.map.W / 2 - 1; eye[0] = Math.max(-hw, Math.min(hw, eye[0])); eye[2] = Math.max(-8, eye[2]); }
  if (G.shake > 0) { const s = G.shake * 0.6; eye = [eye[0] + (Math.random() - 0.5) * s, eye[1] + (Math.random() - 0.5) * s, eye[2] + (Math.random() - 0.5) * s]; }
  const rx = Math.cos(yaw), rz = -Math.sin(yaw), tl = G.tilt;
  return { eye, at: [tgt.x + fx * 4, hy, tgt.z + fz * 4], fov: G.fov, up: [rx * Math.sin(tl), Math.cos(tl), rz * Math.sin(tl)] };
}
function specList() { return [...G.others.values()].filter(o => o.role === 'runner' || o.role === 'downed').sort((a, b) => String(a.id).localeCompare(String(b.id))); }
function specCycle(d) { const l = specList(); if (!l.length) return; let i = l.findIndex(o => o.id === G.spec); i = (i + d + l.length) % l.length; G.spec = l[i].id; }

/* ---------- drawing the world ---------- */
function envNow() {
  const base = G.inRoom && (G.phase === 'vote' || G.phase === 'podium') ? ENV.lobby : ENV[G.mapId] || ENV.frost; const e = Object.assign({}, base);
  if (!G.inRoom) return e;
  const fog = G.ev && G.ev[0] === 'fog';
  G.fogK = lerp(G.fogK || 0, fog ? 1 : 0, 0.03);
  if (G.fogK > 0.01) { const k = G.fogK, f = hex('#1b1833'); e.fog = e.fog.map((v, i) => lerp(v, f[i], k)); e.hor = e.hor.map((v, i) => lerp(v, f[i], k)); e.top = e.top.map((v, i) => lerp(v, f[i] * 0.6, k)); e.fogR = [lerp(e.fogR[0], 8, k), lerp(e.fogR[1], 65, k)]; e.sunC = e.sunC.map(v => v * (1 - k * 0.6)); e.stars = Math.max(e.stars || 0, k); }
  return e;
}
function drawWorld(dt, t) {
  GL.begin(); const me = G.me, sclock = G.clock + (performance.now() / 1000 - G.clockAt), map = G.map;
  const fog = G.ev && G.ev[0] === 'fog';
  // lasers and pop-up walls
  if (map) for (const l of map.lasers) {
    const cx = JR.laserX(l, sclock) * (map.W / 2 - l.w / 2);
    P(R3.mul(R3.t(cx, 1.6, l.z), R3.s(l.w, 0.35, 0.35)), C('#ff2a4a'), 1); P(R3.mul(R3.t(cx, 3.2, l.z), R3.s(l.w, 0.2, 0.2)), C('#ff6a7a'), 1);
    for (const s of [-1, 1]) P(R3.mul(R3.t(cx + s * l.w / 2, 2, l.z), R3.s(0.6, 4, 0.6)), C('#3a2a6a'), 0.3);
  }
  for (const w of G.walls) { const k = Math.min(1, (5 - w[4]) * 6), h = 8 * k; P(R3.mul(R3.t((w[0] + w[1]) / 2, h / 2, (w[2] + w[3]) / 2), R3.s(w[1] - w[0], h, w[3] - w[2])), C('#5ad1ff'), 0.6, 0.55); }
  for (const h of G.hooks) { const n = 10; for (let i = 0; i <= n; i++) { const k = i / n; P(R3.mul(R3.t(lerp(h[2], h[0], k), 3.2, lerp(h[3], h[1], k)), R3.s(0.18, 0.18, 0.18)), C(i === n ? '#ffd166' : '#b0b0b0'), i === n ? 0.8 : 0); } }
  // coins
  if (G.phase === 'round') for (const c of G.coins.values()) { if (me && Math.abs(c.z - me.z) > 160) continue; drawCoin(c.x, c.z, c.v, t); }
  // characters
  const myCloak = me && me.cloak > 0;
  const chars = [];
  if (me && G.inRoom && G.myRole !== 'spec') chars.push({ id: G.myId, x: me.x, y: me.y, z: me.z, yaw: me.yaw, role: G.phase === 'round' ? G.myRole : 'runner', run: Math.min(1, (me.sp || 0) / 12), phase: me.anim || 0, costume: G.prof && G.prof.equip.costume, alpha: myCloak ? 0.35 : 1, lunge: me.lungeT > 0, lungeK: 1 - me.lungeT / 0.3, hero: me.hero, glow: fog, lean: me.jukeT > 0 ? -(me.jukeDir || 1) * 0.25 : 0, t });
  for (const o of G.others.values()) {
    if (o.role === 'spec') continue; if (G.phase === 'round' && (o.role === 'lobby')) continue;
    if (G.phase !== 'round' && G.phase !== 'vote' && G.phase !== 'podium') continue;
    const cloak = o.fl & 1, now = performance.now();
    chars.push({ id: o.id, x: o.x, y: o.y, z: o.z, yaw: o.yaw, role: G.phase === 'round' ? o.role : 'runner', run: Math.min(1, (o.sp || 0) / 12), phase: o.phase, costume: o.look && o.look[0], alpha: cloak ? 0.12 : 1, lunge: !!(o.fl & 2), lungeK: o.lungeAt ? Math.min(1, (now - o.lungeAt) / 300) : 1, tele: !!(o.fl & 16), hero: !!(o.fl & 8), stun: !!(o.fl & 32), glow: fog, lean: o.fl & 4 ? 0.2 : 0, t, revive: false });
  }
  for (const d of G.decoys) { const o = G.others.get(d[0]); chars.push({ id: d[0], x: d[1], y: 0, z: d[2], yaw: d[3], role: 'runner', run: 1, phase: t * 12, alpha: 0.85, t }); }
  if (G.phase === 'podium' && G.results) {
    // MVPs stand on the podium; everyone else hidden
    chars.length = 0; const spots = [[0, 3], [-6, 2], [6, 1.3]];
    G.results.mvp.slice(0, 3).forEach((m, i) => { const o = m.id === G.myId ? { look: [G.prof && G.prof.equip.costume] } : G.others.get(m.id) || {}; const ch = (G.results.rows.find(r => r.id === m.id) || {}).end === 'chaser'; chars.push({ id: m.id, x: spots[i][0], y: spots[i][1], z: -53.5, yaw: Math.PI + Math.sin(t * 2 + i) * 0.2, role: ch ? 'chaser' : 'runner', run: 0.4, phase: t * 6 + i, costume: o.look && o.look[0], alpha: 1, t }); });
  }
  for (const c of chars) { drawChar(c); if (c.alpha > 0.5) shadow(c.x, c.y > 0.1 ? c.y : 0, c.z, c.role === 'chaser' ? 1.6 : 1.3); if (c.role === 'downed') for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2.1; P(R3.mul(R3.t(c.x + Math.cos(a) * 1.2, 2.2, c.z + Math.sin(a) * 1.2), R3.mul(R3.ry(a), R3.s(0.35, 0.35, 0.1))), C('#ffd166'), 1); } }
  if (G.phase === 'vote' && G.inRoom) drawVoteBoards(t);
  // wind streaks
  if (G.ev && G.ev[0] === 'wind' && me && Math.random() < 0.8) for (let i = 0; i < 3; i++) puff(me.x - G.ev[1] * 30 + (Math.random() - 0.5) * 10, 1 + Math.random() * 8, me.z + (Math.random() - 0.3) * 50, 1, '#ffffff', { vx: -G.ev[1] * 40, sp: 1, up: 0, life: 1.4, size: 0.25, grav: 0, spread: 20 });
  drawParts(dt);
  flushAlpha();
  G.chars = chars;
  const cam = camera(dt, t); G.camEye = cam.eye;
  GL.frame(cam, envNow(), [G.mesh, G.inRoom ? G.lobbyMesh : null], t);
}
// floating map boards in the lobby
function drawVoteBoards(t) {
  const ids = G.mapIds || ['frost', 'suburb', 'neon'], cols = { frost: ['#cfe8ff', '#5ad1ff'], suburb: ['#7cc46a', '#e8d27a'], neon: ['#2a1f55', '#ff3df0'] };
  ids.forEach((id, i) => {
    const x = (i - 1) * 14, z = -20, n = G.votes ? G.votes[id] || 0 : 0;
    P(R3.mul(R3.t(x, 6 + Math.sin(t * 1.5 + i) * 0.3, z), R3.s(10, 5.5, 0.4)), C(cols[id][0]), 0.3);
    P(R3.mul(R3.t(x, 6 + Math.sin(t * 1.5 + i) * 0.3, z - 0.25), R3.s(8, 1, 0.2)), C(cols[id][1]), 1);
    for (let k = 0; k < n; k++) P(R3.mul(R3.t(x - 4 + k * 1.1, 2.6, z), R3.s(0.8, 0.8, 0.8)), C('#ffd166'), 0.8);
    P(R3.mul(R3.t(x, 0.08, z + 4), R3.s(9, 0.12, 6)), C(G.myVote === id ? '#ffd166' : cols[id][1]), 0.5, 0.6);
  });
}
