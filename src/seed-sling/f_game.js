/* ============================================================
   THE GAME: connection, walking, the throw (meter, flight, sprout), the pull-up bar,
   other players and their gardens, and the camera
   ============================================================ */
// the Bluu login token (saved by the home page as JSON, sometimes as a bare string)
const TOKEN = (() => { try { const v = localStorage.getItem('arenaclash.token'); try { return v && v[0] === '"' ? JSON.parse(v) : v; } catch (e) { return v; } } catch (e) { return null; } })();
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
const IS_TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const G = {
  net: null, myId: null, name: 'Guest', dev: false, guest: true, prof: null, ready: false, started: false, plot: 0, clockOff: 0,
  others: new Map(), me: { x: SS.HUB.spawn.x, z: SS.HUB.spawn.z, yaw: Math.PI, vx: 0, vz: 0, phase: 0, run: 0 },
  mode: 'walk', modeT: 0, camYaw: Math.PI, camPitch: 0.38, camDist: 13, cam: null, ev: null, evAt: 0, nextEv: 0, nextEvAt: 0, top: null, panel: null,
  aim: null, fly: null, sprout: null, bar: null, flyers: [], lastThrowAt: 0, sendT: 0, prompt: null, shake: 0,
  settings: store.get('seedsling.settings', { sfx: 0.8, shadows: true, sens: 1 }),
  pend: null,   // a throw sent to the server that hasn't been answered yet
};
SFX.vol = G.settings.sfx; QUALITY.shadows = G.settings.shadows !== false; if (G.settings.low != null) setLowGraphics(G.settings.low);
const nowS = () => Date.now() + G.clockOff;   // the server's clock

/* ---------- connecting ---------- */
class Net {
  constructor() {
    const ws = this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + (location.host || 'localhost') + '/ws/seed');
    this.open = false; this.q = [];
    // messages wait in q until the server has welcomed us (anything sent before that would be dropped)
    ws.onopen = () => { this.open = true; ws.send(JSON.stringify({ t: 'hello', token: TOKEN, name: store.get('seedsling.name', null), guest: store.get('seedsling.guest', null) })); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (er) { return; } if (m.k === 'welcome') this.in = true; try { onMsg(m); } catch (er) { console.error(er); } if (m.k === 'welcome') this.flush(); };
    ws.onclose = () => { const was = this.open; this.open = this.in = false; G.ready = false; if (was) toast('Disconnected. Reconnecting…'); setTimeout(() => { G.net = new Net(); }, was ? 1500 : 3000); };
  }
  flush() { for (const m of this.q) this.ws.send(JSON.stringify(m)); this.q = []; }
  send(m) { if (this.open && this.in) this.ws.send(JSON.stringify(m)); else if (m.t !== 'p' && this.q.length < 20) this.q.push(m); }
}
const send = (m) => G.net && G.net.send(m);

/* ---------- messages ---------- */
function onMsg(m) {
  if (m.now) G.clockOff = m.now - Date.now();
  switch (m.k) {
    case 'hi': G.name = m.name; G.dev = m.dev; G.guest = m.guest; setProf(m.prof); if (m.away > 0) G.awayMoney = m.away; break;
    case 'welcome': {
      G.myId = m.id; G.plot = m.plot; G.ready = true; G.others.clear();
      for (const p of m.players) addOther(p);
      $('feed').innerHTML = ''; for (const f of m.feed) addFeed(f);
      setEvent(m.ev, true); if (m.top) G.top = m.top; G.nextEv = m.nextEv; G.nextEvAt = performance.now();
      $('splashStatus').textContent = 'Ready!'; $('playBtn').disabled = false;
      if (G.pend) { G.pend.at = performance.now(); G.pend.tries++; G.net.q.push(G.pend.msg); }   // reconnected mid-throw: ask again
      break;
    }
    case 'prof': setProf(m.prof); break;
    case 'm': if (G.prof) G.prof.money = m.money; break;
    case 's': {
      const t = performance.now() / 1000;
      for (const [id, x, z, yaw, mv, st] of m.p) { if (id === G.myId) continue; const o = G.others.get(id); if (!o) continue; o.buf.push({ t, x, z, yaw }); if (o.buf.length > 8) o.buf.shift(); o.mv = mv; o.st = st; }
      break;
    }
    case 'pinfo': addOther(m.p); break;
    case 'gone': G.others.delete(m.id); break;
    case 'feed': addFeed(m); break;
    case 'res': onThrowResult(m); break;
    case 'othrow': { const o = G.others.get(m.id); if (o) G.flyers.push({ x: o.x || 0, z: -2, dist: m.dist, t: 0, T: flightTime(m.dist), p: m.p, m: m.m, seed: o.seed || 0, lx: ((hashId(m.dist) % 100) / 100 - 0.5) * 4.5 }); break; }
    case 'rep': onRep(m); break;
    case 'onbar': startBar(m.i); break;
    case 'planted': SFX.play('plant'); if (m.slot === -1) toast('🌱 Your best plants are now in your garden.'); break;
    case 'sold': SFX.play('cash'); bigPop('+' + SS.money(m.money), '#4fe08a'); break;
    case 'fx': SFX.play(m.f === 'luck' ? 'luck' : 'buy'); bigPop(m.text, m.f === 'luck' ? '#7cf27c' : '#ffd24a'); break;
    case 'err': SFX.play('deny'); toast(m.m); break;
    case 'deny': {
      if (m.tid && (!G.pend || G.pend.msg.tid !== m.tid)) break;   // about a throw we already gave up on
      SFX.play('deny'); G.pend = null; netBox(null);
      toast(m.why === 'cooldown' ? 'Catch your breath! Throw again in a moment.' : m.why === 'strip' ? 'Step onto the yellow strip to throw.' : 'That throw didn\'t go through. Try again!');
      if (G.mode === 'aim' || G.mode === 'wind') backToHub(); break;
    }
    case 'event': setEvent(m.ev); if (m.nextEv != null) { G.nextEv = m.nextEv; G.nextEvAt = performance.now(); } break;
    case 'flex': flexBanner(m); break;
    case 'top': G.top = m.top; break;
    case 'tp': if (G.mode === 'walk') { G.me.x = m.x; G.me.z = m.z; } break;   // mid-throw the client owns the camera; the server only checks the strip
  }
}
function addOther(p) {
  if (p.id === G.myId) { G.plot = p.plot; return; }
  let o = G.others.get(p.id); if (!o) { o = { buf: [], x: SS.HUB.spawn.x, z: SS.HUB.spawn.z, yaw: 0, phase: 0, run: 0, k: 0 }; G.others.set(p.id, o); }
  Object.assign(o, p);
}
function setProf(p) {
  G.prof = p; if (G.guest) store.set('seedsling.guest', p);
  renderHUD(); refreshPanel();
}
function setEvent(ev, quiet) {
  const was = G.ev; G.ev = ev; G.evAt = performance.now();
  if (ev && !quiet && (!was || was.k !== ev.k)) { const E = SS.EVENTS[ev.k]; showBanner(E.icon + ' ' + E.name.toUpperCase() + '!', E.desc + ' (5 minutes)', E.col, 5000); SFX.play('event'); }
  if (!ev && was) toast(SS.EVENTS[was.k].name + ' is over.');
}
const evLeft = () => G.ev ? G.ev.t - (performance.now() - G.evAt) / 1000 : 0;
const boostLeft = (k) => G.prof ? Math.max(0, ((G.prof.boosts[k] || 0) - nowS()) / 1000) : 0;
// every luck multiplier (the zone one comes from where the seed lands)
function luckParts(lucky) {
  const P = G.prof; if (!P) return { seed: 1, free: 1, event: 1, lucky: 1, index: 1 };
  return { seed: SS.SEEDS[P.seeds.eq].luck, free: boostLeft('luck') > 0 ? SS.FREE_LUCK.mult : 1, event: G.ev && G.ev.k === 'luck' && evLeft() > 0 ? 2 : 1, lucky: lucky ? SS.LUCKY_THROW : 1, index: SS.indexBonus(P.index) };
}
const luckNow = () => { const L = luckParts(G.prof && G.prof.useLucky && G.prof.lucky > 0); return L.seed * L.free * L.event * L.lucky * L.index; };
const strMult = () => (G.ev && G.ev.k === 'power' && evLeft() > 0 ? 2 : 1) * (boostLeft('str') > 0 ? 2 : 1);
const moneyMult = () => (G.ev && G.ev.k === 'money' && evLeft() > 0 ? 2 : 1);

/* ---------- walking around the hub ---------- */
const keys = {};
function moveMe(dt) {
  const me = G.me, H = SS.HUB;
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz += 1; if (keys.KeyS || keys.ArrowDown) iz -= 1; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (STICK.on) { ix += STICK.x; iz += -STICK.y; }
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  // camera-relative: forward is where the camera looks
  const fx = -Math.sin(G.camYaw), fz = -Math.cos(G.camYaw), rx = -fz, rz = fx;
  const wx = (fx * iz + rx * ix), wz = (fz * iz + rz * ix), sp = 9;
  me.vx = lerp(me.vx, wx * sp, Math.min(1, dt * 12)); me.vz = lerp(me.vz, wz * sp, Math.min(1, dt * 12));
  let nx = me.x + me.vx * dt, nz = me.z + me.vz * dt; const R = 0.45;
  for (const b of HUBW.boxes) {
    if (nx > b.x0 - R && nx < b.x1 + R && nz > b.z0 - R && nz < b.z1 + R) {
      const px = Math.min(nx - (b.x0 - R), b.x1 + R - nx), pz = Math.min(nz - (b.z0 - R), b.z1 + R - nz);
      if (px < pz) nx = nx - (b.x0 - R) < b.x1 + R - nx ? b.x0 - R : b.x1 + R; else nz = nz - (b.z0 - R) < b.z1 + R - nz ? b.z0 - R : b.z1 + R;
    }
  }
  me.x = clamp(nx, H.x0 + R, H.x1 - R); me.z = clamp(nz, H.z0 + R, H.z1);
  const spd = Math.hypot(me.vx, me.vz);
  if (spd > 0.5) me.yaw = Math.atan2(me.vx, me.vz) + Math.PI;
  me.run = Math.min(1, spd / sp); me.phase += dt * spd * 1.25;
  // stepping onto the launch strip always starts a throw (or says why it can't yet)
  if (G.mode === 'walk' && SS.onStrip(me.x, me.z) && me.z > H.strip.z0 - 0.3) {
    if (!G.ready) { if (!moveMe.warned) { moveMe.warned = 1; netBox('Reconnecting…'); } }
    else if (performance.now() - G.lastThrowAt > 2500) { moveMe.warned = 0; startAim(); }
  } else if (moveMe.warned && G.mode === 'walk') { moveMe.warned = 0; if (G.ready) netBox(null); }
  // what's nearby to use (E)
  let pr = null;
  if (G.mode === 'walk') {
    const d = (x, z) => Math.hypot(me.x - x, me.z - z);
    if (d(H.shop.x, H.shop.z + 2.6) < 4) pr = { id: 'shop', text: 'Seed Shop' };
    else if (d(H.sell.x, H.sell.z + 2.6) < 4) pr = { id: 'sell', text: 'Sell Plants' };
    else H.bars.forEach((b, i) => { if (!pr && d(b.x, b.z) < 2.8) pr = { id: 'bar', i, text: 'Train Strength' }; });
    const pl = H.plots[G.plot]; if (!pr && pl && Math.abs(me.x - pl.x) < 9 && Math.abs(me.z - pl.z) < 6) pr = { id: 'plants', text: 'My Garden' };
  }
  if ((pr && pr.id + pr.i) !== (G.prompt && G.prompt.id + G.prompt.i)) { G.prompt = pr; $('prompt').classList.toggle('hide', !pr); if (pr) $('promptTxt').textContent = pr.text; }
}
function usePrompt() {
  const pr = G.prompt; if (!pr || G.mode !== 'walk') return; SFX.init();
  if (pr.id === 'bar') send({ t: 'bar', i: pr.i }); else openPanel(pr.id);
}

/* ---------- the throw ---------- */
const METER_SPEED = 2.4;   // how fast the white marker bounces
function startAim() {
  if (!G.ready || !G.prof) return;
  // stay where you stepped on (the server checks you're on the strip), just lined up with the canyon
  const me = G.me; G.mode = 'aim'; G.modeT = 0; me.x = clamp(me.x, -2.2, 2.2); me.z = clamp(me.z, -9.6, -1.5); me.vx = me.vz = 0; me.yaw = Math.PI;
  G.aim = { t: 0, done: false }; $('meter').classList.remove('hide'); $('meterBonus').textContent = '+' + SS.fmt(Math.round(G.prof.strength / 100));
  $('aimHint').classList.remove('hide'); netBox(null);
  SFX.play('aim'); closePanel();
}
const meterPos = () => 0.5 - 0.5 * Math.cos(G.aim.t * METER_SPEED * Math.PI);
let throwId = (Math.random() * 1e6) | 0;
function tapThrow() {
  if (G.mode !== 'aim' || G.aim.done) return;
  const acc = meterPos(); G.aim.done = true; G.aim.acc = acc;
  const msg = { t: 'throw', tid: ++throwId, acc, lucky: !!(G.prof.useLucky && G.prof.lucky > 0) };
  G.pend = { msg, at: performance.now(), start: performance.now(), tries: 1 }; send(msg);
  G.mode = 'wind'; G.modeT = 0; G.lastThrowAt = performance.now(); SFX.play('throw');
  $('meter').classList.add('hide'); $('aimHint').classList.add('hide');
  const q = acc > 0.92 ? 'PERFECT!' : acc > 0.75 ? 'GREAT!' : acc > 0.5 ? 'GOOD' : 'WEAK…'; bigPop(q, acc > 0.92 ? '#ffd24a' : acc > 0.75 ? '#4fe08a' : '#ffffff');
}
const flightTime = (dist) => 1.4 + Math.sqrt(dist) * 0.2;
// a throw the server hasn't answered: ask again after 3 s (the server answers a repeat with the same result),
// show "Reconnecting…" while the connection is down, and give up after 15 s
function watchThrow() {
  const p = G.pend; if (!p) return; const t = performance.now();
  if (!G.net || !G.net.open || !G.net.in) netBox('Reconnecting…');
  else if (t - p.at > 3000) { p.at = t; p.tries++; send(p.msg); netBox('Waiting for the server…'); }
  if (t - p.start > 15000) { G.pend = null; netBox(null); toast('Couldn\'t reach the server. Your seed is safe: try again!'); if (G.mode === 'wind' || G.mode === 'aim') backToHub(); }
}
function netBox(text) { const b = $('netBox'); if (!text) { b.classList.add('hide'); return; } $('netTxt').textContent = text; b.classList.remove('hide'); }
function onThrowResult(m) {
  const late = !G.pend || G.pend.msg.tid !== m.tid; G.pend = null; netBox(null);
  if (late || G.mode !== 'wind') {   // the answer came after we gave up: it's already in your inventory
    const d0 = SS.describe(m.p, m.m); toast('Your last throw grew a ' + d0.name + ' (' + SS.odds(d0.total) + '). It\'s in your Plants.'); return;
  }
  const d = SS.describe(m.p, m.m);
  G.fly = { ...m, d, t: 0, u: 0, T: flightTime(m.dist), x0: G.me.x + 0.5, y0: 2.2, z0: G.me.z + 0.6, lx: (Math.random() - 0.5) * 4.5, H: Math.min(70, 6 + m.dist * 0.16), zoneSeen: 0, skip: false, wait: true };
}
function beginFlight() { G.mode = 'fly'; G.modeT = 0; G.fly.wait = false; $('skipHint').classList.remove('hide'); }
function flyPos(f, u) { return { x: lerp(f.x0, f.lx, u), y: lerp(f.y0, 0.3, u) + 4 * f.H * u * (1 - u), z: lerp(f.z0, f.dist, u) }; }
function updateFly(dt) {
  const f = G.fly; f.t += dt;
  // slow motion near the top of the arc, and tap to skip ahead
  const bump = Math.exp(-Math.pow((f.u - 0.42) / 0.1, 2)), rate = (1 / f.T) * (f.skip ? 5 : 1 - 0.6 * bump);
  f.u = Math.min(1, f.u + dt * rate);
  const p = flyPos(f, f.u); f.pos = p;
  if (Math.random() < 0.7) puff(p.x, p.y, p.z, 1, [SS.SEEDS[G.prof.seeds.eq].col, '#ffffff'], { sp: 0.6, life: 0.6, size: 0.18, grav: 1, emit: 0.4 });
  // a banner as the seed crosses into each new zone
  const zi = SS.zoneAt(p.z);
  if (zi > f.zoneSeen) { f.zoneSeen = zi; const Z = SS.ZONES[zi]; showBanner(Z.name.toUpperCase(), Z.luck + 'x LUCK', Z.top === '#ffffff' ? '#9fd8ff' : Z.top, 1600); SFX.play('zone'); }
  $('distTag').textContent = Math.max(0, Math.round(p.z)) + ' m';
  if (f.u >= 1) land();
}
function land() {
  const f = G.fly; $('skipHint').classList.add('hide'); $('distTag').textContent = '';
  G.mode = 'sprout'; G.modeT = 0; SFX.play('land'); G.shake = 0.35;
  const Z = SS.ZONES[f.zone]; puff(f.lx, 0.3, f.dist, 26, [Z.gnd, Z.wall, '#ffffff'], { sp: 6, up: 0.8, life: 0.9, size: 0.4, grav: 10, drag: 2 });
  G.sprout = { x: f.lx, z: f.dist, t: 0, d: f.d, res: f };
  setTimeout(() => SFX.play('sprout'), 350);
}
function updateSprout(dt) {
  const s = G.sprout; s.t += dt;
  if (s.t > 0.4 && !s.tagged) { s.tagged = true; const T = $('oddsTag'); T.innerHTML = `<b style="color:${s.d.total >= 1e3 ? '#ffd24a' : '#fff'}">${SS.odds(s.d.total).toUpperCase()}</b>`; T.classList.remove('hide'); }
  if (s.t > 1.7 && !s.done) {
    s.done = true; const tier = SS.cutTier(s.d);
    if (tier > 0) { G.mode = 'cut'; Cut.play(s.d, tier, () => showReveal(s.res)); } else showReveal(s.res);
  }
}
function backToHub() {
  const me = G.me; me.x = 0; me.z = -13; G.pend = null; netBox(null); me.yaw = Math.PI; me.vx = me.vz = 0; G.camYaw = Math.PI; G.camPitch = 0.38;
  G.mode = 'walk'; G.fly = null; G.sprout = null; $('oddsTag').classList.add('hide'); $('meter').classList.add('hide'); $('aimHint').classList.add('hide'); $('skipHint').classList.add('hide');
  send({ t: 'back' });   // the server moves you back too, so it never snaps you onto the strip again
}

/* ---------- the pull-up bar ---------- */
function startBar(i) {
  const b = SS.HUB.bars[i]; G.mode = 'bar'; G.modeT = 0; G.bar = { i, k: 0, reps: [], lastTap: 0, queue: 0 };
  G.me.x = b.x; G.me.z = b.z + 0.3; G.me.yaw = Math.PI; G.me.vx = G.me.vz = 0; G.cam = null;
  $('barHud').classList.remove('hide'); document.body.classList.add('onbar'); $('prompt').classList.add('hide'); renderBar(); SFX.play('open');
}
function stopBar() { if (G.mode !== 'bar') return; send({ t: 'unbar' }); G.mode = 'walk'; G.bar = null; $('barHud').classList.add('hide'); document.body.classList.remove('onbar'); G.me.z += 1.6; G.camYaw = Math.PI; }
function tapRep() {
  if (G.mode !== 'bar') return; const t = performance.now();
  if (t - G.bar.lastTap < 165) return;   // the server takes at most 6 a second
  G.bar.lastTap = t; G.bar.anim = 0; send({ t: 'rep' }); SFX.play('rep');
  const b = $('tapBtn'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
}
function onRep(m) {
  const P = G.prof; if (!P) return; P.strength = m.strength; P.barLvl = m.barLvl; P.barReps = m.barReps;
  const b = SS.HUB.bars[G.bar ? G.bar.i : 0]; popAt({ x: b.x + (Math.random() - 0.5) * 1.5, y: 4.2, z: b.z }, '+' + SS.fmt(m.gain) + ' 💪', '#ffe066');
  puff(b.x, 3.9, b.z + 0.3, 4, ['#ffffff', '#ffe066'], { sp: 2, life: 0.5, size: 0.12, emit: 1, grav: -1 });
  if (m.up) { SFX.play('level'); showBanner('LEVEL ' + m.barLvl + '!', '+' + m.barLvl + ' strength per rep', '#c78bff', 2200); puff(b.x, 3, b.z + 0.5, 40, ['#c78bff', '#ffffff', '#ffe066'], { sp: 7, life: 1, size: 0.2, emit: 1, grav: 3 }); }
  renderBar(); renderHUD();
}

/* ---------- other players: smooth positions, their seeds in the air ---------- */
function updateOthers(dt) {
  const t = performance.now() / 1000 - 0.15;
  for (const o of G.others.values()) {
    const b = o.buf; if (!b.length) continue;
    let a = b[0], c = b[b.length - 1];
    for (let i = 0; i < b.length - 1; i++) if (b[i].t <= t && b[i + 1].t >= t) { a = b[i]; c = b[i + 1]; break; }
    const k = c.t > a.t ? clamp((t - a.t) / (c.t - a.t), 0, 1) : 1;
    const nx = lerp(a.x, c.x, k), nz = lerp(a.z, c.z, k), sp = Math.hypot(nx - o.x, nz - o.z) / Math.max(dt, 0.001);
    o.x = nx; o.z = nz; o.yaw = c.yaw; o.run = lerp(o.run, Math.min(1, sp / 9), 0.2); o.phase += dt * sp * 1.25;
    if (o.bar >= 0) { const B = SS.HUB.bars[o.bar]; if (B) { o.x = B.x; o.z = B.z + 0.3; o.k = Math.max(0, Math.sin(performance.now() / 160 + o.id)); } }
  }
  for (let i = G.flyers.length - 1; i >= 0; i--) { const f = G.flyers[i]; f.t += dt; if (f.t > f.T + 2) G.flyers.splice(i, 1); }
}

/* ---------- camera ---------- */
function updateCam(dt, t) {
  const me = G.me; let eye, at, fov = 62;
  if (G.mode === 'walk') {
    const cp = Math.cos(G.camPitch), d = G.camDist;
    at = [me.x, 2.2, me.z]; eye = [me.x + Math.sin(G.camYaw) * cp * d, 2.2 + Math.sin(G.camPitch) * d, me.z + Math.cos(G.camYaw) * cp * d];
  } else if (G.mode === 'aim' || G.mode === 'wind') {
    at = [me.x * 0.5, 3.4, me.z + 32]; eye = [me.x + 1.4, 3.6, me.z - 4.2]; fov = 64;
  } else if (G.mode === 'fly' || (G.fly && G.fly.wait)) {
    const f = G.fly, p = f.pos || flyPos(f, 0), ahead = flyPos(f, Math.min(1, f.u + 0.06));
    at = [lerp(p.x, ahead.x, 0.5), lerp(p.y, ahead.y, 0.5), p.z + 6]; eye = [p.x * 0.6, Math.max(3, p.y + 3.5), p.z - 9]; fov = 70 + Math.exp(-Math.pow((f.u - 0.42) / 0.1, 2)) * -8;
  } else if (G.mode === 'sprout' || G.mode === 'reveal' || G.mode === 'cut') {
    const s = G.sprout, h = plantHeight(s.d.plant.id, s.res.m), back = 2.4 + h * 1.35;
    let ang = 0; if (G.mode === 'cut') ang = Cut.camAng();
    // look a little above the plant so it sits low in the frame, under the reveal card
    at = [s.x, h * 0.8 + 0.35, s.z]; eye = [s.x * 0.4 + Math.sin(ang) * back, h * 0.65 + 0.9, s.z - Math.cos(ang) * back]; fov = 56;
  } else if (G.mode === 'bar') {
    // in front of the bar, a little below, looking back up at you (the posts frame the shot)
    const b = SS.HUB.bars[G.bar.i]; at = [b.x, 3.05, b.z]; eye = [b.x + 0.35, 2.15, b.z + 4.6]; fov = innerWidth < innerHeight ? 70 : 58;
  }
  // smooth it, except when switching between views far apart
  const c = G.cam || (G.cam = { eye: eye.slice(), at: at.slice(), fov });
  const far = Math.hypot(c.eye[0] - eye[0], c.eye[1] - eye[1], c.eye[2] - eye[2]) > 60 || G.mode === 'bar' && G.modeT < 0.05;
  const k = far ? 1 : 1 - Math.exp(-dt * (G.mode === 'fly' ? 9 : G.mode === 'walk' ? 14 : 5));
  for (let i = 0; i < 3; i++) { c.eye[i] = lerp(c.eye[i], eye[i], k); c.at[i] = lerp(c.at[i], at[i], k); }
  c.fov = lerp(c.fov, fov + (Cut.on ? Cut.fov : 0), Math.min(1, dt * 5));
  // keep the walking camera inside the hub walls
  if (G.mode === 'walk') { c.eye[0] = clamp(c.eye[0], SS.HUB.x0 + 1, SS.HUB.x1 - 1); c.eye[2] = clamp(c.eye[2], SS.HUB.z0 + 1, 3); c.eye[1] = Math.max(0.8, c.eye[1]); }
  G.shake = Math.max(0, G.shake - dt);
  const sh = G.shake * 0.6 + (Cut.on ? Cut.shake : 0);
  return { eye: [c.eye[0] + (Math.random() - 0.5) * sh, c.eye[1] + (Math.random() - 0.5) * sh, c.eye[2]], at: c.at, fov: c.fov, focus: G.mode === 'walk' || G.mode === 'bar' || G.mode === 'aim' ? [me.x, 0, me.z + (G.mode === 'aim' ? 14 : 0)] : c.at };
}

/* ---------- input ---------- */
addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  if (!G.started) return;
  const k = e.code; keys[k] = true; SFX.init();
  if (k === 'Space') { e.preventDefault(); if (G.mode === 'aim') tapThrow(); else if (G.mode === 'bar') tapRep(); else if (G.mode === 'fly') G.fly.skip = true; else if (G.mode === 'reveal') revealGo(false); }
  if (k === 'Escape') { if (G.panel) closePanel(); else if (G.mode === 'bar') stopBar(); else if (G.mode === 'aim') { backToHub(); } }
  if (k === 'KeyE') { if (G.mode === 'bar') stopBar(); else usePrompt(); }
  if (G.mode === 'aim' && (k === 'KeyS' || k === 'ArrowDown')) backToHub();
  if (k === 'KeyI') togglePanel('index'); if (k === 'KeyP' || k === 'KeyG') togglePanel('plants'); if (k === 'KeyB') togglePanel('shop'); if (k === 'KeyR') togglePanel('rewards');
  if (k === 'Enter' && G.mode === 'reveal') revealGo(false);
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const cv = $('gl');
let drag = null;
// while aiming, a tap or click anywhere (except on a button) throws
addEventListener('pointerdown', (e) => {
  if (!G.started || G.mode !== 'aim' || (e.target.closest && e.target.closest('button,a,input,select,#panel'))) return;
  SFX.init(); e.preventDefault(); tapThrow();
}, true);
cv.addEventListener('pointerdown', (e) => {
  SFX.init(); if (!G.started || G.mode === 'aim') return;
  if (G.mode === 'fly' && G.fly.t > 0.5) { G.fly.skip = true; return; }
  if (G.mode === 'bar') { tapRep(); return; }
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.4) return;   // the left side is the joystick
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return; const s = 0.006 * (G.settings.sens || 1);
  G.camYaw -= (e.clientX - drag.x) * s; G.camPitch = clamp(G.camPitch + (e.clientY - drag.y) * s, 0.05, 1.25); drag.x = e.clientX; drag.y = e.clientY;
});
addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.id) drag = null; });
addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) drag = null; });
cv.addEventListener('wheel', (e) => { G.camDist = clamp(G.camDist + e.deltaY * 0.01, 6, 24); }, { passive: true });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
// the touch joystick
const STICK = { on: false, x: 0, y: 0, id: null };
(() => {
  const st = $('stick'), nub = $('nub');
  const set = (e) => { const r = st.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } STICK.x = dx; STICK.y = dy; nub.style.transform = `translate(${dx * 34}px,${dy * 34}px)`; };
  st.addEventListener('pointerdown', (e) => { e.preventDefault(); SFX.init(); STICK.on = true; STICK.id = e.pointerId; st.setPointerCapture(e.pointerId); set(e); });
  st.addEventListener('pointermove', (e) => { if (STICK.on && e.pointerId === STICK.id) set(e); });
  const end = (e) => { if (e.pointerId !== STICK.id) return; STICK.on = false; STICK.x = STICK.y = 0; nub.style.transform = ''; };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
})();
