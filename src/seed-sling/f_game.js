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
      setEvent(m.ev, true); setWeather(m.wx, true); setSluck(m.sluck, true); G.trade = null; if (m.top) G.top = m.top; G.nextEv = m.nextEv; G.nextEvAt = performance.now();
      $('splashStatus').textContent = 'Ready!'; $('playBtn').disabled = false;
      if (G.pend) { G.pend.at = performance.now(); G.pend.tries++; G.net.q.push(G.pend.msg); }   // reconnected mid-throw: ask again (a new connection starts a fresh throw)
      // the old connection landed a seed that was in the air (it's saved): this new one can't answer for it
      if (['fly', 'land'].includes(G.mode)) { G.pend = null; toast('The connection dropped mid-flight. Your plant was saved to your Plants.'); backToHub(); }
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
    case 'go': onGo(m); break;
    case 'res': onThrowResult(m); break;
    case 'olaunch': otherLaunch(m); break;
    case 'othrow': otherLanded(m); break;
    case 'sluck': setSluck(m.sluck); break;
    case 'chat': onChat(m); break;
    case 'liked': SFX.play('new'); toast('❤️ ' + m.name + ' liked your garden! (' + SS.fmt(m.likes) + (m.likes === 1 ? ' like)' : ' likes)')); break;
    case 'tradeAsk': tradeAsk(m); break;
    case 'trade': onTrade(m); break;
    case 'tradeEnd': onTradeEnd(m); break;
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
      if (G.mode === 'aim' || G.mode === 'wind') backToHub(); if (m.why === 'cooldown') G.lastThrowAt = performance.now(); break;
    }
    case 'wx': setWeather(m.wx); break;
    case 'event': setEvent(m.ev); if (m.nextEv != null) { G.nextEv = m.nextEv; G.nextEvAt = performance.now(); } break;
    case 'flex': flexBanner(m); break;
    case 'top': G.top = m.top; break;
    case 'hatch': hatchShow(m); break;
    case 'ach': achShow(m.i); break;
    case 'qdone': SFX.play('new'); toast((m.week ? '📆 Weekly quest' : '📜 Quest') + ' complete: ' + m.text + '! Claim it in Quests.'); renderHUD(); break;
    case 'reborn': rebornShow(m.rb); break;
    case 'away': G.awayMoney = m.amt; awayShow(); break;
    case 'tp': if (G.mode === 'walk') { G.me.x = m.x; G.me.z = m.z; } break;   // mid-throw the client owns the camera; the server only checks the strip
  }
}
function addOther(p) {
  if (p.id === G.myId) { G.plot = p.plot; return; }
  let o = G.others.get(p.id); if (!o) { o = { buf: [], x: SS.HUB.spawn.x, z: SS.HUB.spawn.z, yaw: 0, phase: 0, run: 0, k: 0 }; G.others.set(p.id, o); }
  Object.assign(o, p);
}
function setProf(p) {
  G.prof = p; if (G.guest) store.set('seedsling.guest', p); profWatch(p);
  renderHUD(); refreshPanel();
}
function setEvent(ev, quiet) {
  const was = G.ev; G.ev = ev; G.evAt = performance.now();
  if (ev && !quiet && (!was || was.k !== ev.k)) { const E = SS.EVENTS[ev.k]; showBanner(E.icon + ' ' + E.name.toUpperCase() + '!', E.desc + ' (5 minutes)', E.col, 5000); SFX.play('event'); }
  if (!ev && was) toast(SS.EVENTS[was.k].name + ' is over.');
}
// weather: the same for everyone; it changes the sky, adds particles and makes some mutations likelier
function setWeather(wx, quiet) {
  const was = G.wx; G.wx = wx; G.wxAt = performance.now();
  if (wx && (!was || was.k !== wx.k)) { G.wxSince = performance.now(); const W = SS.WEATHER[wx.k]; if (!quiet) { showBanner(W.icon + ' ' + W.name.toUpperCase() + '!', W.desc + ' (3 minutes)', W.col, 5000); SFX.play('weather', wx.k); } }
  if (!wx && was) { G.wxEnd = performance.now(); G.wxLast = was.k; if (!quiet) toast(SS.WEATHER[was.k].icon + ' ' + SS.WEATHER[was.k].name + ' is over.'); }
  if (G.prof) renderHUD();
}
const wxLeft = () => G.wx ? G.wx.t - (performance.now() - G.wxAt) / 1000 : 0;
// how strong the weather looks right now (fades in and out over 4 seconds)
function wxK() {
  const n = performance.now();
  if (G.wx && wxLeft() > 0) return { k: G.wx.k, a: Math.min(1, (n - (G.wxSince || 0)) / 4000, Math.max(0, wxLeft() / 4)) };
  if (G.wxLast && G.wxEnd) { const a = 1 - (n - G.wxEnd) / 4000; if (a > 0) return { k: G.wxLast, a }; }
  return null;
}
const myPerk = () => SS.perkOf(G.prof ? G.prof.seeds.eq : 0);
const ringR = () => SS.RING_R * (myPerk().rr || 1);
const evLeft = () => G.ev ? G.ev.t - (performance.now() - G.evAt) / 1000 : 0;
const boostLeft = (k) => G.prof ? Math.max(0, ((G.prof.boosts[k] || 0) - nowS()) / 1000) : 0;
// every luck multiplier (the zone one comes from where the seed lands)
function luckParts(lucky) {
  const P = G.prof; if (!P) return { seed: 1, free: 1, event: 1, lucky: 1, index: 1, rebirth: 1, pets: 1, zones: 1, server: 1 };
  return { seed: SS.SEEDS[P.seeds.eq].luck, free: boostLeft('luck') > 0 ? SS.FREE_LUCK.mult : 1, event: G.ev && G.ev.k === 'luck' && evLeft() > 0 ? 2 : 1, lucky: lucky ? SS.LUCKY_THROW : 1, index: SS.indexBonus(P.index),
    rebirth: SS.rebirthLuck(P.rb), pets: SS.petBoost(P, 'luck'), zones: SS.zoneLuck(P.index), server: sluckLeft() > 0 ? SS.SERVER_LUCK.mult : 1 };
}
const luckTot = (L) => L.seed * L.free * L.event * L.lucky * L.index * L.rebirth * L.pets * L.zones * L.server;
const luckNow = () => luckTot(luckParts(G.prof && G.prof.useLucky && G.prof.lucky > 0));
// the same multipliers the server uses (it decides; these are for showing)
const strMult = () => { const P = G.prof; return (G.ev && G.ev.k === 'power' && evLeft() > 0 ? 2 : 1) * (boostLeft('str') > 0 ? 2 : 1) * (P ? SS.beltMult(P.belt) * SS.petBoost(P, 'str') : 1); };
const moneyMult = () => { const P = G.prof; return (G.ev && G.ev.k === 'money' && evLeft() > 0 ? 2 : 1) * (boostLeft('money') > 0 ? 2 : 1) * (boostLeft('fert') > 0 ? SS.FERT.mult : 1) * (P ? SS.sprMult(P.spr) * SS.rebirthMoney(P.rb) * SS.petBoost(P, 'money') : 1); };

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
    else if (d(H.eggs.x, H.eggs.z + 2.6) < 4) pr = { id: 'eggs', text: 'Hatch Eggs' };
    else if (d(H.altar.x, H.altar.z + 3.4) < 4.5) pr = { id: 'rebirth', text: 'Rebirth' };
    else H.bars.forEach((b, i) => { if (!pr && d(b.x, b.z) < 2.8) { const T = SS.BAR_TIERS[b.tier], ok = G.prof && G.prof.strength >= T.need; pr = { id: 'bar', i, text: ok ? T.name + ' · ' + T.mult + 'x' : '🔒 ' + T.name + ' · needs ' + SS.fmt(T.need) + ' 💪' }; } });
    const pl = H.plots[G.plot]; if (!pr && pl && Math.abs(me.x - pl.x) < 9 && Math.abs(me.z - pl.z) < 6) pr = { id: 'plants', text: 'My Garden' };
    // someone else's garden: like it (once a day each)
    if (!pr) for (const o of G.others.values()) { const q = H.plots[o.plot]; if (q && Math.abs(me.x - q.x) < 9 && Math.abs(me.z - q.z) < 6) { const done = G.prof && G.prof.lk && G.prof.lk.d === SS.dayOf(nowS()) && G.prof.lk.n.includes(o.name); pr = { id: 'like', i: o.id, text: done ? '❤️ You liked ' + o.name + '\'s garden today' : '❤️ Like ' + o.name + '\'s garden' }; break; } }
  }
  if ((pr && pr.id + pr.i + pr.text) !== (G.prompt && G.prompt.id + G.prompt.i + G.prompt.text)) { G.prompt = pr; $('prompt').classList.toggle('hide', !pr); if (pr) $('promptTxt').textContent = pr.text; }
}
function usePrompt() {
  const pr = G.prompt; if (!pr || G.mode !== 'walk') return; SFX.init();
  if (pr.id === 'like') {
    const o = G.others.get(pr.i), P = G.prof, day = SS.dayOf(nowS()); send({ t: 'like', id: pr.i });
    if (o && P && P.lk && !(P.lk.d === day && P.lk.n.includes(o.name))) { if (P.lk.d !== day) P.lk = { d: day, n: [] }; P.lk.n.push(o.name); SFX.play('buy'); bigPop('❤️', '#ff6a8a'); }
    return;
  }
  if (pr.id === 'bar') { const T = SS.BAR_TIERS[SS.HUB.bars[pr.i].tier]; if (G.prof && G.prof.strength < T.need) { SFX.play('deny'); return toast('The ' + T.name + ' needs ' + SS.fmt(T.need) + ' strength. Train on an easier bar first!'); } send({ t: 'bar', i: pr.i }); } else openPanel(pr.id);
}

/* ---------- the throw ----------
   aim (the meter) -> wind (run up the strip, overhand throw) -> fly (steer through boost rings) -> land (bounce, dig in)
   -> sprout (grows in three pops; Rare and up build tension first) -> cut (big pulls) -> reveal.
   'throw' gets back 'go' (distance, rings); 'land' (with the rings you hit) gets back 'res' (the plant). */
const METER_SPEED = 2.4;   // how fast the white marker bounces
const fastOn = () => !!(G.settings.fast && G.prof && G.prof.throws >= SS.FAST_AFTER);
function startAim() {
  if (!G.ready || !G.prof) return;
  // stay where you stepped on (the server checks you're on the strip), just lined up with the canyon
  $('banner').classList.remove('on');
  const me = G.me; G.mode = 'aim'; G.modeT = 0; me.x = clamp(me.x, -2.2, 2.2); me.z = clamp(me.z, -9.6, -1.6); me.vx = me.vz = 0; me.yaw = Math.PI; me.run = 0;
  G.aim = { t: 0, done: false }; $('meter').classList.remove('hide'); $('meterGold').style.height = ((1 - SS.perfectAt(myPerk())) * 100) + '%'; $('meterBonus').textContent = '+' + SS.fmt(Math.round(G.prof.strength / 100));
  $('aimHint').classList.remove('hide'); netBox(null); comboChip();
  SFX.play('aim'); closePanel();
}
const meterPos = () => 0.5 - 0.5 * Math.cos(G.aim.t * METER_SPEED * Math.PI);
const throwReady = () => performance.now() - G.lastThrowAt > SS.COOLDOWN + 50;
let throwId = (Math.random() * 1e6) | 0;
function tapThrow() {
  if (G.mode !== 'aim' || G.aim.done || !throwReady()) return;
  const acc = meterPos(); G.aim.done = true; G.aim.acc = acc;
  const msg = { t: 'throw', tid: ++throwId, acc, lucky: !!(G.prof.useLucky && G.prof.lucky > 0) };
  G.pend = { msg, at: performance.now(), start: performance.now(), tries: 1 }; send(msg);
  G.go = null; G.res = null; G.lastThrowAt = performance.now();
  // the run-up: from where you stand to the end of the strip, then the throw (fast throws skip the run)
  const fast = fastOn(), from = G.me.z, to = fast ? from : -1.7, run = Math.max(0, to - from);
  G.wind = { from, to, runT: fast ? 0 : Math.min(0.55, run / 15), throwT: fast ? 0.2 : 0.38, released: false, fast };
  G.mode = 'wind'; G.modeT = 0;
  $('meter').classList.add('hide'); $('aimHint').classList.add('hide');
  const perfect = acc >= SS.perfectAt(myPerk());
  if (perfect) {   // a gold flash, a ding, and the streak goes up (the server has the final say on the combo)
    G.streak = (G.streak || 0) + 1; SFX.play('perfect'); if (G.streak > 1) SFX.play('combo', G.streak);
    flash('#ffd24a', 0.55); bigPop('PERFECT!', '#ffd24a'); vibrate(30);
  } else {
    if (G.streak > 1) toast('Streak lost. Hit the gold band again!'); G.streak = 0;
    const q = acc > 0.75 ? 'GREAT!' : acc > 0.5 ? 'GOOD' : 'WEAK…'; bigPop(q, acc > 0.75 ? '#4fe08a' : '#ffffff');
  }
  comboChip();
}
// "PERFECT x1.3" next to the meter while you have a streak going
function comboChip() {
  const el = $('combo'), n = G.streak || 0;
  if (n < 1) { el.classList.add('hide'); return; }
  el.innerHTML = `🔥 ${n} PERFECT${n > 1 ? 'S' : ''} <b>x${SS.comboMult(n).toFixed(1)}</b>`; el.classList.remove('hide');
  el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
}
function updateWind(dt) {
  const w = G.wind, me = G.me, t = G.modeT;
  if (t < w.runT) { const k = t / w.runT; me.z = lerp(w.from, w.to, k); me.run = 1; me.phase += dt * 16; if ((me.phase % Math.PI) < dt * 16) SFX.play('step'); }
  else { me.z = w.to; me.run = 0; }
  if (!w.released && t >= w.runT + w.throwT * 0.6) { w.released = true; SFX.play('whoosh'); G.shake = Math.max(G.shake, 0.12); }
  if (t >= w.runT + w.throwT && G.go) beginFlight();
}
// the server's answer to 'throw': how far, and where the boost rings float
function onGo(m) {
  if (!G.pend || G.pend.msg.tid !== m.tid || G.mode !== 'wind') return;
  G.pend = null; netBox(null); G.go = m;
  if (m.streak != null) { G.streak = m.streak; comboChip(); }
}
const flightTime = (dist) => 1.4 + Math.sqrt(dist) * 0.2;
function beginFlight() {
  const g = G.go, path = SS.flightPath(g.dist, g.rings, [], g.rb, g.bn);
  G.fly = { tid: g.tid, base: g.dist, rings: g.rings, rb: g.rb || 1, bn: g.bn || 0, hits: [], path, seg: 0, u: 0, t: 0, x: clamp(G.me.x * 0.5, -2, 2), vx: 0, done: 0, trail: [], zoneSeen: 0, skip: false, fast: G.wind.fast, boostT: 0, spin: 0 };
  G.fly.pos = { x: G.fly.x, y: SS.LAUNCH.y, z: SS.LAUNCH.z };
  G.mode = 'fly'; G.modeT = 0; G.ts = 1;
  $('skipHint').classList.toggle('hide', G.fly.fast || !g.rings.length && false); $('skipBtn').classList.toggle('hide', G.fly.fast);
  $('skipHint').textContent = g.rings.length ? (IS_TOUCH ? 'Hold left or right to steer through the rings!' : 'A / D or ◀ ▶ to steer through the rings · Space to skip') : (IS_TOUCH ? '' : 'Space to skip ahead');
  Music.setZone(0);
}
const steerDir = () => (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) + (STEER.on ? STEER.dir : 0);   // +x is screen-left here
function updateFly(rdt) {
  const f = G.fly; f.t += rdt;
  // slow-motion beats ease back to full speed
  G.ts = Math.min(1, (G.ts || 1) + rdt * 1.6); const dt = rdt * G.ts;
  const seg = f.path.segs[f.seg], len = seg.z1 - seg.z0;
  const T = f.seg === 0 ? flightTime(len) : 0.5 + Math.sqrt(len) * 0.11;
  const bump = f.seg === 0 && !f.fast && !f.skip ? Math.exp(-Math.pow((f.u - 0.42) / 0.1, 2)) : 0;
  const rate = (1 / T) * (f.skip ? 5 : 1) * (f.fast ? 4 : 1) * (1 - 0.5 * bump);
  // steering (a little: enough to line up with a ring)
  const sd = clamp(steerDir(), -1, 1); f.vx = lerp(f.vx, sd * 9, Math.min(1, dt * 6)); f.x = clamp(f.x + f.vx * dt, -6.4, 6.4);
  const pu = f.u; f.u = Math.min(1, f.u + dt * rate);
  // flying through (or past) the next ring
  while (f.done < f.path.rings.length) {
    const r = f.path.rings[f.done]; if (r.seg !== f.seg || r.u > f.u) break;
    const k = f.done; f.done++;
    if (Math.abs(f.x - r.x) < ringR()) {
      f.hits.push(k); f.path = SS.flightPath(f.base, f.rings, f.hits, f.rb, f.bn); f.seg = f.path.segs.length - 1; f.u = 0; f.boostT = 1;
      SFX.play('ring'); bigPop('BOOST! +' + Math.round(f.base * SS.RING_BONUS) + 'm', '#7af0ff'); flash('#7af0ff', 0.3); G.shake = 0.25; vibrate(20);
      puff(r.x, r.y, r.z, 30, ['#7af0ff', '#ffffff', '#ffe066'], { sp: 9, life: 0.7, size: 0.25, emit: 1, grav: 0, drag: 2 });
      break;
    } else { f.missed = (f.missed || 0) + 1; SFX.play('ringMiss'); }
  }
  f.boostT = Math.max(0, f.boostT - rdt * 1.2);
  const S = f.path.segs[f.seg], q = SS.segPos(S, f.u), p = { x: f.x, y: q.y, z: q.z };
  f.pos = p; f.spin += dt * (10 + f.boostT * 20);
  f.trail.push({ x: p.x, y: p.y, z: p.z }); if (f.trail.length > 26) f.trail.shift();
  // crossing into a new zone: a slow-motion beat, a banner, a colour wash and the music changes
  const zi = SS.zoneAt(p.z);
  if (zi > f.zoneSeen) {
    f.zoneSeen = zi; const Z = SS.ZONES[zi], col = Z.top === '#ffffff' ? '#9fd8ff' : Z.top;
    if (!f.fast && !f.skip) { G.ts = 0.25; showBanner(Z.name.toUpperCase(), Z.luck + 'x LUCK', col, 1500); wash(col); }
    SFX.play('zone'); Music.setZone(zi);
  }
  $('distTag').textContent = Math.max(0, Math.round(p.z)) + 'm';
  if (f.u >= 1 && f.seg === f.path.segs.length - 1) land();
  void pu;
}
function land() {
  const f = G.fly; $('skipHint').classList.add('hide'); $('skipBtn').classList.add('hide'); G.ts = 1;
  const msg = { t: 'land', tid: f.tid, hits: f.hits };
  G.pend = { msg, at: performance.now(), start: performance.now(), tries: 1 }; send(msg);
  G.mode = 'land'; G.modeT = 0;
  // a bouncy seed (a perk) hops on from where the arc ends to where it really lands
  const extra = f.fast ? 0 : f.bn || 0;
  G.landing = { x: f.x, z: f.path.dist, z0: f.path.end, t: 0, T: (f.fast ? 0.12 : 0.62) + extra * 0.22, hop: extra * 0.22, dug: false, b1: false, b2: false, bx: 0 };
}
// bounce, bounce, dig in
function updateLand(dt) {
  const L = G.landing, f = G.fly; L.t += dt; let t = L.t;
  let y = 0.3, dz = 0, zb = L.z;
  if (L.hop > 0) {   // the extra hops first
    const k = Math.min(1, t / L.hop), n = Math.round(L.hop / 0.22), h = (k * n) % 1;
    zb = lerp(L.z0, Math.max(L.z0, L.z - 1.25), k); y = 0.3 + 1.6 * 4 * h * (1 - h);
    const b = Math.floor(k * n); if (b > L.bx && k < 1) { L.bx = b; SFX.play('bounce', 1.2); puff(L.x, 0.3, zb, 5, '#ffffff', { sp: 3, life: 0.4, size: 0.2, grav: 10 }); }
    t -= L.hop; if (t < 0) { f.pos = { x: L.x, y, z: zb }; return; }
    zb = L.z;
  }
  if (!f.fast) {
    if (t < 0.3) { const k = t / 0.3; y = 0.3 + 1.2 * 4 * k * (1 - k); dz = 0.9 * k; }
    else if (t < 0.5) { const k = (t - 0.3) / 0.2; y = 0.3 + 0.4 * 4 * k * (1 - k); dz = 0.9 + 0.35 * k; }
    else { dz = 1.25; y = 0.3 - Math.min(1, (t - 0.5) / 0.12) * 0.45; }
    if (!L.b1 && t > 0.01) { L.b1 = true; SFX.play('bounce'); puff(L.x, 0.3, L.z, 6, [SS.ZONES[SS.zoneAt(L.z)].gnd, '#ffffff'], { sp: 3, life: 0.4, size: 0.2, grav: 10 }); }
    if (!L.b2 && t > 0.3) { L.b2 = true; SFX.play('bounce', 0.6); }
  }
  f.pos = { x: L.x, y, z: zb - 1.25 + dz };
  if (!L.dug && t >= L.T - L.hop - 0.1) {
    L.dug = true; SFX.play('land'); G.shake = 0.35;
    const Z = SS.ZONES[SS.zoneAt(L.z)]; puff(L.x, 0.3, L.z, 30, [Z.gnd, Z.wall, '#ffffff'], { sp: 6.5, up: 0.9, life: 0.9, size: 0.42, grav: 12, drag: 2 });
  }
  if (t >= L.T - L.hop && G.res) startSprout();
}
function onThrowResult(m) {
  const mine = G.pend && G.pend.msg.t === 'land' && G.pend.msg.tid === m.tid;
  if (!mine || !['land', 'fly'].includes(G.mode)) {   // the answer came after we gave up: it's already in your inventory
    if (G.fly && G.fly.tid === m.tid && G.res) return;
    const d0 = SS.describe(m.p, m.m); toast('Your last throw grew a ' + d0.name + ' (' + SS.odds(d0.total) + '). It\'s in your Plants.'); return;
  }
  G.pend = null; netBox(null); G.res = m;
}
// grows in three pops; Rare and up build tension first (darkness, a beam of light, shaking), then the odds slam in
const RAR_TENSION = [0, 0, 1.1, 1.5, 1.9, 2.3, 2.7, 3.2];
function startSprout() {
  const f = G.fly, m = G.res, d = SS.describe(m.p, m.m), L = G.landing, rare = d.rar.i >= SS.RAR.Rare.i;
  G.mode = 'sprout'; G.modeT = 0;
  G.sprout = { x: L.x, z: L.z, t: 0, d, res: { ...m, lx: L.x }, rare, tension: rare ? RAR_TENSION[d.rar.i] * (SS.cutTier(d) > 0 ? 0.6 : 1) : 0, fast: f.fast && !rare && !m.first };
  if (G.sprout.fast) G.sprout.speed = 2.6;
  Music.setZone(m.zone);
}
const STAGES = [[0, 0.22, 0, 0.36], [0.42, 0.62, 0.36, 0.7], [0.82, 1.08, 0.7, 1]];   // [start, end, from, to]
function growAt(t) { for (let i = STAGES.length - 1; i >= 0; i--) { const [a, b, f0, f1] = STAGES[i]; if (t >= a) return lerp(f0, f1, easeOutBack(clamp((t - a) / (b - a), 0, 1))); } return 0; }
function updateSprout(rdt) {
  const s = G.sprout, dt = rdt * (s.speed || 1); s.t += dt; const t = s.t;
  STAGES.forEach(([a], i) => { if (t >= a && !(s['g' + i])) { s['g' + i] = 1; SFX.play('grow', 1 + i * 0.25); puff(s.x, 0.4, s.z, 5 + i * 3, ['#8ad84a', '#ffffff'], { sp: 2.5, life: 0.5, size: 0.16, grav: 6 }); } });
  if (t > 0.82 && !s.ring) { s.ring = 1; }
  if (s.fast) {   // fast throw, nothing rare: a quick popup, it goes in your bag, and you're straight back on the strip
    if (t > 1.1 && !s.done) { s.done = true; const d = s.d; bigPop('+ ' + d.name + ' · ' + SS.odds(d.total), d.rar.col); SFX.play('rar', d.rar.i); G.sprout = null; G.fly = null; G.mode = 'walk'; startAim(); }
    return;
  }
  if (!s.rare) {
    if (t > 0.4 && !s.tagged) { s.tagged = true; oddsTag(s.d, false); }
    if (t > 1.5 && !s.done) { s.done = true; showReveal(s.res); }
    return;
  }
  // Rare and up: the build-up
  const T0 = 0.25, T1 = T0 + s.tension, k = clamp((t - T0) / s.tension, 0, 1);
  if (t > T0 && !s.tens) { s.tens = 1; SFX.play('tension', s.tension); }
  if (t > T0 && t < T1) { G.shake = Math.max(G.shake, 0.04 + k * k * (0.1 + s.d.rar.i * 0.05)); dark(0.25 + k * 0.4); }
  s.beam = t > T0 ? (t < T1 ? k : Math.max(0, 1 - (t - T1) * 1.5)) : 0;
  if (t >= T1 && !s.tagged) { s.tagged = true; oddsTag(s.d, true); SFX.play('slam', 1); G.shake = 0.5; flash(s.d.rar.col, 0.6); dark(0); vibrate([40, 30, 80]); }
  if (t > T1 + 0.75 && !s.done) {
    s.done = true; const tier = SS.cutTier(s.d);
    if (tier > 0) { G.mode = 'cut'; Cut.play(s.d, tier, () => showReveal(s.res)); } else showReveal(s.res);
  }
}
function oddsTag(d, slam) {
  const T = $('oddsTag'); T.innerHTML = `<b style="color:${d.total >= 1e3 ? '#ffd24a' : '#fff'}">${SS.odds(d.total).toUpperCase()}</b>`;
  T.classList.remove('hide', 'slam'); if (slam) { void T.offsetWidth; T.classList.add('slam'); }
}
function backToHub() {
  const me = G.me; me.x = 0; me.z = -13; G.pend = null; netBox(null); me.yaw = Math.PI; me.vx = me.vz = 0; G.camYaw = Math.PI; G.camPitch = 0.38;
  G.mode = 'walk'; G.fly = null; G.sprout = null; G.go = null; G.res = null; G.ts = 1; dark(0); $('oddsTag').classList.add('hide'); $('meter').classList.add('hide'); $('aimHint').classList.add('hide'); $('skipHint').classList.add('hide'); $('skipBtn').classList.add('hide'); $('combo').classList.add('hide'); $('distTag').textContent = '';
  Music.setZone(0);
  send({ t: 'back' });   // the server moves you back too, so it never snaps you onto the strip again
}
// a throw (or landing) the server hasn't answered: ask again after 3 s (a repeat gets the same answer),
// show "Reconnecting…" while the connection is down, and give up after 15 s (the seed still lands on the server)
function watchThrow() {
  const p = G.pend; if (!p) return; const t = performance.now();
  if (!G.net || !G.net.open || !G.net.in) netBox('Reconnecting…');
  else if (t - p.at > 3000) { p.at = t; p.tries++; send(p.msg); netBox('Waiting for the server…'); }
  if (t - p.start > 15000) { G.pend = null; netBox(null); toast('Couldn\'t reach the server. Anything you grew is saved: try again!'); if (['wind', 'aim', 'fly', 'land'].includes(G.mode)) backToHub(); }
}
function netBox(text) { const b = $('netBox'); if (!text) { b.classList.add('hide'); return; } $('netTxt').textContent = text; b.classList.remove('hide'); }
const vibrate = (p) => { try { if (navigator.vibrate && IS_TOUCH) navigator.vibrate(p); } catch (e) { } };

/* ---------- the pull-up bar ---------- */
function startBar(i) {
  const b = SS.HUB.bars[i]; G.mode = 'bar'; G.modeT = 0; G.bar = { i, k: 0, reps: [], lastTap: 0, queue: 0, t0: performance.now(), beatN: 0 };
  G.me.x = b.x; G.me.z = b.z + 0.3; G.me.yaw = Math.PI; G.me.vx = G.me.vz = 0; G.cam = null;
  $('barHud').classList.remove('hide'); document.body.classList.add('onbar'); $('prompt').classList.add('hide'); renderBar(); SFX.play('open');
}
function stopBar() { if (G.mode !== 'bar') return; send({ t: 'unbar' }); G.mode = 'walk'; G.bar = null; $('barHud').classList.add('hide'); document.body.classList.remove('onbar'); G.me.z += 1.6; G.camYaw = Math.PI; }
function tapRep() {
  if (G.mode !== 'bar') return; const t = performance.now();
  if (t - G.bar.lastTap < 165) return;   // the server takes at most 6 a second
  // the rhythm ring: a tap close to the pulse counts twice (the server allows one doubled rep per beat)
  const ph = ((t - G.bar.t0) / 1000 / SS.BEAT) % 1, off = Math.min(ph, 1 - ph) * SS.BEAT, beat = off <= SS.BEAT_WIN && t - (G.bar.lastBeat || 0) > SS.BEAT * 750;
  if (beat) G.bar.lastBeat = t; else if (off > SS.BEAT_WIN * 1.6) G.bar.beatN = 0;
  G.bar.lastTap = t; G.bar.anim = 0; send({ t: 'rep', b: beat ? 1 : 0 }); SFX.play('rep');
  const b = $('tapBtn'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
}
function onRep(m) {
  const P = G.prof; if (!P) return; tutRep(); P.strength = m.strength; P.barLvl = m.barLvl; P.barReps = m.barReps; if (m.q) P.q = m.q; G.awayN = m.away;
  if (m.beat && G.bar) { G.bar.beatN = (G.bar.beatN || 0) + 1; const r = $('beatRing'); r.classList.remove('hit'); void r.offsetWidth; r.classList.add('hit'); $('beatTxt').textContent = 'ON BEAT x2' + (G.bar.beatN > 2 ? ' · ' + G.bar.beatN + ' 🔥' : ''); $('beatTxt').classList.remove('go'); void $('beatTxt').offsetWidth; $('beatTxt').classList.add('go'); SFX.play('beat', G.bar.beatN); }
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
  for (let i = G.flyers.length - 1; i >= 0; i--) { const f = G.flyers[i]; f.t += dt; if (f.goal) f.dist = lerp(f.dist, f.goal, Math.min(1, dt * 2)); if (f.t > f.T + (f.p == null ? 30 : f.life || 3)) G.flyers.splice(i, 1); }
}

/* ---------- camera ---------- */
function updateCam(dt, t) {
  const me = G.me; let eye, at, fov = 62;
  if (G.mode === 'walk') {
    const cp = Math.cos(G.camPitch), d = G.camDist;
    at = [me.x, 2.2, me.z]; eye = [me.x + Math.sin(G.camYaw) * cp * d, 2.2 + Math.sin(G.camPitch) * d, me.z + Math.cos(G.camYaw) * cp * d];
  } else if (G.mode === 'aim' || G.mode === 'wind') {
    // over the shoulder; during the throw the camera pushes in and tightens
    const w = G.mode === 'wind' ? clamp((G.modeT - G.wind.runT) / G.wind.throwT, 0, 1) : 0, run = G.mode === 'wind' ? clamp(G.modeT / Math.max(0.01, G.wind.runT), 0, 1) : 0;
    at = [me.x - 1.7 + w * 0.8, 1.6 + w * 0.6, me.z + 12]; eye = [me.x - 2.7 + w * 1.1, 4.4 - w * 0.4, me.z - 8.6 + w * 2.6 + run * 0.4]; fov = 62 - w * 8;
  } else if (G.mode === 'fly' || G.mode === 'land') {
    // chase the seed, looking a little ahead (and towards the next ring); wider and lower when boosting
    const f = G.fly, p = f.pos, S = f.path.segs[f.seg], q = SS.segPos(S, Math.min(1, f.u + 0.05));
    const r = f.path.rings[f.done], rk = r && r.z - p.z < 40 ? 0.35 : 0, bz = f.boostT;
    at = [lerp(p.x, r ? r.x : p.x, rk), lerp(p.y, q.y, 0.5), p.z + 7]; eye = [p.x * 0.7, Math.max(3, p.y + 3.2 - bz), p.z - 9 - bz * 2.5];
    fov = 70 + (f.seg === 0 && !f.fast ? Math.exp(-Math.pow((f.u - 0.42) / 0.1, 2)) * -8 : 0) + bz * 14;
    if (G.mode === 'land') { at = [p.x, 0.8, p.z + 2]; eye = [p.x * 0.6, 3.6, p.z - 7.5]; fov = 62; }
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
  const k = far ? 1 : 1 - Math.exp(-dt * (G.mode === 'fly' ? (G.fly.fast ? 16 : 9) : G.mode === 'walk' ? 14 : G.mode === 'wind' ? 10 : 5));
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
  if (k === 'Space') { e.preventDefault(); if (e.repeat) return; if (G.mode === 'aim') tapThrow(); else if (G.mode === 'bar') tapRep(); else if (G.mode === 'fly') G.fly.skip = true; else if (G.mode === 'reveal') revealGo(false); }
  if (k === 'Escape') { if (G.hatch) { if (G.hatch.done) hatchClose(); else hatchReveal(); } else if (G.panel) closePanel(); else if (G.mode === 'bar') stopBar(); else if (G.mode === 'aim') { backToHub(); } }
  if (k === 'KeyE') { if (G.mode === 'bar') stopBar(); else usePrompt(); }
  if (G.mode === 'aim' && (k === 'KeyS' || k === 'ArrowDown')) backToHub();
  if (k === 'KeyI') togglePanel('index'); if (k === 'KeyP' || k === 'KeyG') togglePanel('plants'); if (k === 'KeyB') togglePanel('shop'); if (k === 'KeyR') togglePanel('rewards'); if (k === 'KeyQ') togglePanel('quests'); if (k === 'KeyF') togglePanel('pets');
  if (k === 'Enter' && G.mode === 'reveal') revealGo(false);
  else if ((k === 'Enter' || k === 'Slash') && (G.mode === 'walk' || G.mode === 'bar') && !G.panel) { e.preventDefault(); chatOpen(); }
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
  if (G.mode === 'fly') { steerStart(e); return; }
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
// steering the seed: hold the left or right side of the screen (or drag)
const STEER = { on: false, dir: 0, id: null };
function steerStart(e) { STEER.on = true; STEER.id = e.pointerId; steerMove(e); }
function steerMove(e) { if (!STEER.on || e.pointerId !== STEER.id) return; const d = (e.clientX / innerWidth - 0.5) * 2; STEER.dir = Math.abs(d) < 0.12 ? 0 : (d < 0 ? 1 : -1); }
addEventListener('pointermove', steerMove);
const steerEnd = (e) => { if (e.pointerId === STEER.id) { STEER.on = false; STEER.dir = 0; } };
addEventListener('pointerup', steerEnd); addEventListener('pointercancel', steerEnd);
// the touch joystick
const STICK = { on: false, x: 0, y: 0, id: null, last: 0 };
(() => {
  const st = $('stick'), nub = $('nub');
  const set = (e) => { const r = st.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } STICK.x = dx; STICK.y = dy; nub.style.transform = `translate(${dx * 34}px,${dy * 34}px)`; };
  st.addEventListener('pointerdown', (e) => { e.preventDefault(); SFX.init(); STICK.on = true; STICK.last = performance.now(); STICK.id = e.pointerId; st.setPointerCapture(e.pointerId); set(e); });
  st.addEventListener('pointermove', (e) => { if (STICK.on && e.pointerId === STICK.id) set(e); });
  const end = (e) => { if (e.pointerId !== STICK.id) return; STICK.on = false; STICK.last = performance.now(); STICK.x = STICK.y = 0; nub.style.transform = ''; };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
})();
