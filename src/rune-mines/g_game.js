/* ============================================================
   THE GAME: connection, your miner, mining, everyone else, camera, events
   ============================================================ */
const TOKEN = (() => { try { return (function () { var v = localStorage.getItem('arenaclash.token'); try { return v && v[0] === '"' ? JSON.parse(v) : v; } catch (e) { return v; } })(); } catch (e) { return null; } })();
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
const IS_TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
const G = {
  net: null, myId: null, name: 'Guest', dev: false, guest: true, prof: null, ready: false, started: false,
  others: new Map(), me: { x: 0, y: 0.05, z: 14, vx: 0, vy: 0, vz: 0, yaw: 0, ground: true, anim: 0 },
  camYaw: 0, camPitch: 0.42, camDist: 9, shiftLock: false, target: null, swingT: 9, swingCd: 0, reveals: [], ev: null, evAt: 0, boost: 0, boostAt: 0,
  regenSoon: new Map(), top: null, autoMine: false, panel: null, ls: new Map(), sendT: 0, mouse: { x: innerWidth / 2, y: innerHeight / 2, down: false }, queue: [], settings: store.get('runemines.settings', { sfx: 0.8, sens: 1, autoJump: true }),
};
SFX.vol = G.settings.sfx;

/* ---------- connecting ---------- */
class Net {
  constructor() {
    const ws = this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + (location.host || 'localhost') + '/ws/mine');
    this.open = false; this.q = [];
    ws.onopen = () => { this.open = true; ws.send(JSON.stringify({ t: 'hello', token: TOKEN, name: store.get('runemines.name', null), guest: store.get('runemines.guest', null) })); for (const m of this.q) ws.send(JSON.stringify(m)); this.q = []; };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (er) { return; } onMsg(m); };
    ws.onclose = () => { this.open = false; G.ready = false; toast('Disconnected. Reconnecting…'); setTimeout(() => { G.net = new Net(); }, 2500); };
  }
  send(m) { if (this.open) this.ws.send(JSON.stringify(m)); else this.q.push(m); }
}
const send = (m) => G.net && G.net.send(m);

/* ---------- messages ---------- */
function onMsg(m) {
  switch (m.k) {
    case 'hi': G.name = m.name; G.dev = m.dev; G.guest = m.guest; setProf(m.prof); break;
    case 'welcome': {
      G.myId = m.id; G.ready = true; MINE.load(m.broken, m.dmg); G.others.clear();
      for (const p of m.players) addOther(p);
      $('chatLog').innerHTML = ''; for (const c of m.chat) addChat(c);
      setEvent(m.ev); G.boost = m.boost; G.boostAt = performance.now(); if (m.top) G.top = m.top;
      G.regenSoon.clear(); for (const [li, t] of m.regen) G.regenSoon.set(li, performance.now() + t * 1000);
      $('splashStatus').textContent = 'Ready!'; $('playBtn').disabled = false;
      break;
    }
    case 'prof': setProf(m.prof); break;
    case 's': {
      const nowT = performance.now() / 1000;
      for (const [id, x, y, z, yaw, sw, mv] of m.p) { if (id === G.myId) continue; const o = G.others.get(id); if (!o) continue; o.buf.push({ t: nowT, x, y, z, yaw }); if (o.buf.length > 8) o.buf.shift(); o.sw = sw; o.mv = mv; }
      if (m.ls) { G.ls.clear(); for (const [id, coins, mined, rarest, reb] of m.ls) G.ls.set(id, { coins, mined, rarest, reb }); renderPlayerList(); }
      break;
    }
    case 'pinfo': addOther(m.p); break;
    case 'gone': G.others.delete(m.id); G.ls.delete(m.id); renderPlayerList(); break;
    case 'chat': addChat(m); break;
    case 'hp': MINE.dmg.set(m.i, m.hp); break;
    case 'gem': onMyGem(m); break;
    case 'brk': { MINE.breakCell(m.i); const d = RM.describe(m.g, m.b), c = cellCenter(m.i); blockBurst(m.i); if (RM.TIER_ORDER.indexOf(d.tier) >= 1 && dist3(c, G.me) < 40) addReveal(m.i, m.g, m.b, false, m.by); break; }
    case 'deny': SFX.play('deny'); if (m.why === 'full') { toast('🎒 Your pouch is full! Sell gems at the Sell Stall or upgrade it at the Forge.'); G.autoMine = false; updateAutoBtn(); } else if (m.why === 'locked') toast('🔒 Layer ' + RM.LAYERS[m.li].n + ' needs Rebirth ' + (RM.LAYERS[m.li].n - 22) + '.'); break;
    case 'err': SFX.play('deny'); toast(m.m); break;
    case 'sold': SFX.play('coins'); bigPop('+' + RM.fmt(m.coins) + ' coins', '#ffd24a'); toast('Sold ' + m.n + ' gem' + (m.n === 1 ? '' : 's') + ' for ' + RM.fmt(m.coins) + ' coins.'); break;
    case 'fx': SFX.play(m.f === 'drink' ? 'drink' : m.f === 'rebirth' ? 'rebirth' : 'upgrade'); bigPop(m.text, m.f === 'rebirth' ? '#b07cff' : '#7cf27c'); if (m.f === 'rebirth') { G.flash = 1; } break;
    case 'tp': G.me.x = m.x; G.me.y = m.y; G.me.z = m.z; G.me.vx = G.me.vy = G.me.vz = 0; SFX.play('tp'); break;
    case 'regenSoon': G.regenSoon.set(m.li, performance.now() + m.t * 1000); break;
    case 'regen': G.regenSoon.delete(m.li); MINE.regen(m.li); break;
    case 'event': setEvent(m.ev); break;
    case 'boost': G.boost = m.t; G.boostAt = performance.now(); showBanner('🍀 ' + m.by + ' boosted the server!', '2x luck for everyone for 30 minutes. Thank you, ' + m.by + '!', '#7cf27c', 6000); SFX.play('upgrade'); break;
    case 'flex': flexBanner(m); break;
    case 'top': G.top = m.top; break;
  }
}
function addOther(p) { let o = G.others.get(p.id); if (!o) { o = { buf: [], x: 0, y: 0, z: 0, yaw: 0, phase: 0 }; G.others.set(p.id, o); } Object.assign(o, p); if (p.id === G.myId) G.others.delete(p.id); renderPlayerList(); }
function setEvent(ev) {
  const was = G.ev; G.ev = ev; G.evAt = performance.now();
  MINE.ice = ev && ev.k === 'zero' ? ev.seed : null; if ((was && was.k === 'zero') !== (ev && ev.k === 'zero')) MINE.allDirty();
  if (ev && (!was || was.k !== ev.k)) { const E = RM.EVENTS[ev.k]; showBanner('⚡ ' + E.name.toUpperCase() + '!', E.desc, E.col, 5000); SFX.play('event'); }
  if (!ev && was) toast(RM.EVENTS[was.k].name + ' is over.');
}
function setProf(p) {
  const old = G.prof; G.prof = p; if (G.guest) store.set('runemines.guest', p);
  const ml = RM.maxLayerFor(p.reb); if (ml !== MINE.maxLayer) { MINE.maxLayer = ml; MINE.allDirty(); }
  G.swingCd = swingCd(); refreshPanel(); renderHUD();
}
function swingCd() { const P = G.prof; if (!P) return 0.4; const g = RM.GAUNTLETS.find(x => x.id === P.gaunt.eq); return 1 / (RM.PICKAXES[P.pick].spd * (1 + (g ? g.speed : 0)) * (P.passes.speed ? 2 : 1)); }
function luckNow(ice) {
  const P = G.prof; if (!P) return 1; const g = RM.GAUNTLETS.find(x => x.id === P.gaunt.eq);
  let pot = 1; for (const k in P.pot) if (RM.POTIONS[k].luck) pot = Math.max(pot, RM.POTIONS[k].luck);
  let l = (1 + 0.5 * P.reb) * (1 + 0.1 * P.done.length) * pot * (1 + (g ? g.luck : 0)) * (P.passes.vip ? 1.5 : 1);
  if (G.ev && G.ev.k === 'surge') l *= 2; if (boostLeft() > 0) l *= 2; return l;
}
function mutNow() { const P = G.prof; if (!P) return 1; const g = RM.GAUNTLETS.find(x => x.id === P.gaunt.eq); return (1 + (g ? g.mut : 0)) * (P.pot.mut > 0 ? 2 : 1); }
const boostLeft = () => G.boost - (performance.now() - G.boostAt) / 1000;
const cellCenter = (i) => { const c = RM.cellOf(i); return { x: X0 + c.x + 0.5, y: -c.y - 0.5, z: Z0 + c.z + 0.5 }; };
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/* ---------- mining ---------- */
function onMyGem(m) {
  MINE.breakCell(m.i); blockBurst(m.i); SFX.play('break');
  const d = RM.describe(m.g, m.b), tn = RM.TIER_ORDER.indexOf(d.tier), P = G.prof;
  // keep our copy of your save in step with the server (it does the same math)
  if (P) {
    P.mined++; const li = d.gem.layer; if (li > P.deepest) P.deepest = li;
    const prev = P.index[m.g]; if (prev == null || RM.describe(m.g, prev).total < d.total) P.index[m.g] = m.b;
    if (m.layerDone != null && !P.done.includes(m.layerDone)) P.done.push(m.layerDone);
    if (!P.rarest || d.total > P.rarest.total) P.rarest = { g: m.g, b: m.b, total: d.total };
    if (m.u != null) P.items.push({ u: m.u, g: m.g, b: m.b, lk: d.total >= 1e6 });
    P.coins += m.sold || 0; if (G.guest) store.set('runemines.guest', P);
    renderHUD(); if (G.panel === 'pouch' || G.panel === 'index') refreshPanel();
  }
  const show = () => { addReveal(m.i, m.g, m.b, true); if (tn >= 2) G.shake = Math.min(0.6, 0.15 * tn); SFX.play('gem' + Math.min(3, tn)); if (m.first) bigPop('NEW! ' + d.gem.name, '#ffd24a'); if (m.sold) popAt(cellCenter(m.i), '+' + RM.fmt(m.sold) + ' 💰', '#ffd24a'); if (m.deleted) popAt(cellCenter(m.i), 'auto-deleted', '#9aa'); if (m.layerDone != null) showBanner('📖 LAYER ' + RM.LAYERS[m.layerDone].n + ' COMPLETE!', '+10% luck forever', '#ffd24a', 4000); if (m.ice) popAt(cellCenter(m.i), '❄️ 4x luck!', '#bfefff'); };
  if (RM.cutsceneWorthy(d)) { G.autoMineWas = G.autoMine; G.queue.push(() => Cut.play(d, show)); } else show();
}
function addReveal(i, g, b, mine, by) {
  const c = cellCenter(i), d = RM.describe(g, b), tn = RM.TIER_ORDER.indexOf(d.tier);
  G.reveals.push({ i, ...c, g, b, d, t0: performance.now() / 1000, life: 3.5 + tn * 1.5, mine, by });
  if (G.reveals.length > 14) G.reveals.shift();
  puff(c.x, c.y, c.z, 10 + tn * 6, [RM.TIERS[d.tier], d.gem.col, '#ffffff'], { sp: 3 + tn, life: 0.8, size: 0.1, emit: 1, grav: 2 });
}
function blockBurst(i) {
  const c = cellCenter(i), l = RM.LAYERS[RM.rowLayer[RM.cellOf(i).y]];
  puff(c.x, c.y, c.z, 12, [l.col, l.col2], { sp: 4, life: 0.7, size: 0.18, grav: 18, spread: 0.8 });
}
function tryMine(t) {
  const tg = G.target, P = G.prof; if (!tg || !P || tg.kind !== 1 || tg.far) return;
  if (G.swingT < G.swingCd) return;
  const li = RM.rowLayer[tg.row]; if (li > MINE.maxLayer) { if (t - (G.lockToast || 0) > 2) { G.lockToast = t; toast('🔒 Layer ' + RM.LAYERS[li].n + ' needs Rebirth ' + (RM.LAYERS[li].n - 22) + '. Rebirth at the shrine on the surface.'); SFX.play('deny'); } return; }
  if (P.items.length >= RM.POUCHES[P.pouch].cap && !(P.passes.autosell && P.set.autoSell)) { if (t - (G.fullToast || 0) > 2.5) { G.fullToast = t; toast('🎒 Pouch full (' + P.items.length + '/' + RM.POUCHES[P.pouch].cap + ')! Sell at the Sell Stall.'); SFX.play('deny'); } return; }
  G.swingT = 0; send({ t: 'hit', i: tg.i });
  const hp = MINE.dmg.has(tg.i) ? MINE.dmg.get(tg.i) : RM.blockHP(li), left = hp - RM.PICKAXES[P.pick].dmg;
  if (left > 0) MINE.dmg.set(tg.i, left);
  SFX.play('hit', 0.8); const c = cellCenter(tg.i);
  puff(c.x + tg.n[0] * 0.5, c.y + tg.n[1] * 0.5, c.z + tg.n[2] * 0.5, 5, [RM.LAYERS[li].col, RM.LAYERS[li].col2], { sp: 3, life: 0.4, size: 0.08, grav: 14, spread: 0.4 });
  // face the block
  G.me.yaw = Math.atan2(-(c.x - G.me.x), -(c.z - G.me.z));
}

/* ---------- input ---------- */
const keys = {}, pressed = {};
let chatOpen = false;
addEventListener('keydown', (e) => {
  if (chatOpen) { if (e.key === 'Enter') { const v = $('chatIn').value.trim(); if (v) sendChat(v); closeChat(); } else if (e.key === 'Escape') closeChat(); return; }
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  if (!G.started) return;
  if (e.key === 'Enter' || e.key === '/') { e.preventDefault(); openChat(e.key === '/' ? '/' : ''); return; }
  const k = e.code; if (!keys[k]) pressed[k] = true; keys[k] = true;
  if (k === 'Space' || k === 'Tab') e.preventDefault();
  if (k === 'Escape') { if (G.panel) closePanel(); else if (G.shiftLock) setShiftLock(false); }
  if (k === 'ShiftLeft' || k === 'ShiftRight') setShiftLock(!G.shiftLock);
  if (k === 'KeyB' || k === 'Digit2') togglePanel('pouch');
  if (k === 'KeyI') togglePanel('index');
  if (k === 'KeyL') togglePanel('elevator');
  if (k === 'KeyP') togglePanel('shop');
  if (k === 'KeyR') { G.autoMine = !G.autoMine; updateAutoBtn(); }
  if (k === 'Tab') $('plist').classList.toggle('hide');
  if (k === 'KeyE' && G.prompt) openPanel(G.prompt.id);
  if (k === 'Digit1') { G.toolOut = !G.toolOut; }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; G.mouse.down = false; });
function openChat(pre) { chatOpen = true; const i = $('chatIn'); i.classList.remove('hide'); i.value = pre || ''; setTimeout(() => i.focus(), 0); if (G.shiftLock) { G.relock = true; setShiftLock(false); } }
function closeChat() { chatOpen = false; const i = $('chatIn'); i.blur(); i.classList.add('hide'); if (G.relock) { G.relock = false; } }
function sendChat(v) {
  if (v.startsWith('/testcutscene')) {
    if (!G.dev) return addChat({ sys: 1, text: 'Commands are for Bluu developers only.', col: '#9fe0ff' });
    const want = RM.parseNum(v.split(/\s+/)[1] || '220B') || 220e9; let best = RM.GEMS[0];
    for (const g of RM.GEMS) if (g.odds <= want && g.odds >= best.odds && g.k === 4) best = g;
    const d = RM.describe(best.id, 0); d.total = want; d.tier = RM.tierOf(want, best.layer, []); d.muts = want > best.odds * 40 ? ['Colossal', 'Frozen'].slice(0, want > best.odds * 1000 ? 2 : 1) : [];
    d.name = (d.muts.length ? d.muts.join(' ') + ' ' : '') + best.name; G.queue.push(() => Cut.play(d, () => addReveal(RM.idx(8, 8, 0), best.id, 0, true))); return;
  }
  send({ t: 'chat', text: v });
}
const cv = $('gl');
let drag = null;
cv.addEventListener('mousedown', (e) => {
  SFX.init(); if (!G.started || IS_TOUCH) return;
  if (e.button === 2) { drag = { x: e.clientX, y: e.clientY }; return; }
  if (e.button === 0) { if (G.shiftLock && !document.pointerLockElement) lockPointer(); G.mouse.down = true; }
});
addEventListener('mouseup', (e) => { if (e.button === 2) drag = null; if (e.button === 0) G.mouse.down = false; });
addEventListener('mousemove', (e) => {
  G.mouse.x = e.clientX; G.mouse.y = e.clientY;
  const s = 0.005 * G.settings.sens;
  if (document.pointerLockElement === cv) { G.camYaw -= e.movementX * s * 0.8; G.camPitch = clampP(G.camPitch + e.movementY * s * 0.8); }
  else if (drag) { G.camYaw -= (e.clientX - drag.x) * s; G.camPitch = clampP(G.camPitch + (e.clientY - drag.y) * s); drag.x = e.clientX; drag.y = e.clientY; }
});
cv.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (G.started && !G.panel) G.camDist = Math.max(0.5, Math.min(18, G.camDist * (e.deltaY > 0 ? 1.12 : 0.89))); }, { passive: true });
const clampP = (p) => Math.max(-1.25, Math.min(1.35, p));
function lockPointer() { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } }
function setShiftLock(on) { G.shiftLock = on; $('cross').classList.toggle('hide', !on && !IS_TOUCH); if (on) lockPointer(); else if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.shiftLock) { G.shiftLock = false; $('cross').classList.toggle('hide', !IS_TOUCH); } });
// touch: stick to walk, drag to look, buttons to jump and mine
const touch = { mx: 0, mz: 0, id: null, camId: null, cx: 0, cy: 0 };
function setupTouch() {
  $('touch').classList.remove('hide'); $('cross').classList.remove('hide');
  const st = $('stick'), nub = $('nub');
  const upd = (t) => { const r = st.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (t.clientX - cx) / (r.width / 2), dy = (t.clientY - cy) / (r.height / 2); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } touch.mx = dx; touch.mz = -dy; nub.style.transform = `translate(${dx * 36}px,${dy * 36}px)`; };
  st.addEventListener('touchstart', (e) => { e.preventDefault(); SFX.init(); const t = e.changedTouches[0]; touch.id = t.identifier; upd(t); }, { passive: false });
  st.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === touch.id) upd(t); }, { passive: false });
  const end = (e) => { for (const t of e.changedTouches) if (t.identifier === touch.id) { touch.id = null; touch.mx = touch.mz = 0; nub.style.transform = ''; } };
  st.addEventListener('touchend', end); st.addEventListener('touchcancel', end);
  cv.addEventListener('touchstart', (e) => { SFX.init(); for (const t of e.changedTouches) if (touch.camId == null) { touch.camId = t.identifier; touch.cx = t.clientX; touch.cy = t.clientY; } }, { passive: true });
  cv.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === touch.camId) { G.camYaw -= (t.clientX - touch.cx) * 0.008 * G.settings.sens; G.camPitch = clampP(G.camPitch + (t.clientY - touch.cy) * 0.008 * G.settings.sens); touch.cx = t.clientX; touch.cy = t.clientY; } }, { passive: true });
  cv.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === touch.camId) touch.camId = null; });
  const hold = (id, on, off) => { const b = $(id); b.addEventListener('touchstart', (e) => { e.preventDefault(); SFX.init(); on(); b.classList.add('on'); }, { passive: false }); const up = (e) => { e.preventDefault(); off && off(); b.classList.remove('on'); }; b.addEventListener('touchend', up); b.addEventListener('touchcancel', up); };
  hold('tJump', () => { keys.Space = true; }, () => { keys.Space = false; });
  hold('tMine', () => { G.mouse.down = true; }, () => { G.mouse.down = false; });
  G.camDist = 8;
}

/* ---------- your miner ---------- */
function updateMe(dt, t) {
  const me = G.me, frozen = Cut.on || chatOpen;
  let f = 0, r = 0;
  if (!frozen && !G.panel) { if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1; if (keys.KeyD || keys.ArrowRight) r += 1; if (keys.KeyA || keys.ArrowLeft) r -= 1; }
  if (!frozen) { f += touch.mz; r += touch.mx; }
  const pad = readPad(dt); if (pad && !frozen) { f += pad.mz; r += pad.mx; }
  const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
  const y = G.camYaw, fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
  const mx = fx * f + rx * r, mz = fz * f + rz * r, speed = 7.5;
  const k = 1 - Math.pow(me.ground ? 0.0005 : 0.05, dt);
  me.vx += (mx * speed - me.vx) * k; me.vz += (mz * speed - me.vz) * k;
  if (Math.hypot(mx, mz) > 0.1) { const want = Math.atan2(-mx, -mz); let dy = want - me.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; me.yaw += dy * Math.min(1, dt * 12); }
  if (G.shiftLock || G.camDist < 1.2) me.yaw = G.camYaw;
  const jump = (keys.Space || (pad && pad.a)) && !frozen && !G.panel;
  if (jump && me.ground) { me.vy = 9.6; SFX.play('jump', 0.5); }
  me.vy -= 30 * dt; if (me.vy < -60) me.vy = -60;
  const wasGround = me.ground, vyBefore = me.vy;
  moveBody(me, dt);
  if (me.ground && !wasGround && vyBefore < -12) SFX.play('land', 0.7);
  // walk into a 1-block step and you hop up it
  if (G.settings.autoJump && me.ground && me.hitWall && Math.hypot(mx, mz) > 0.3) { const ax = me.x + mx * 0.6, az = me.z + mz * 0.6; if (!solidsNear(ax - PW, me.y + 1.05, az - PW, ax + PW, me.y + 1.05 + PH, az + PW, _sol).length) me.vy = 9.6; }
  if (me.y < -ROWS - 5) { me.x = 0; me.y = 0.05; me.z = 14; me.vy = 0; }
  me.anim += dt * (3 + Math.hypot(me.vx, me.vz) * 1.4); me.sp = Math.hypot(me.vx, me.vz);
  // touching the rift portal during the Prehistoric Rift
  if (G.ev && G.ev.k === 'rift' && Math.hypot(me.x + 12, me.z - 22) < 2 && me.y < 3 && t - (G.riftT || 0) > 3) { G.riftT = t; send({ t: 'elevator', li: 21 }); }
  // aim and mine
  G.swingT += dt;
  aim();
  if (!frozen && !G.panel && (G.mouse.down || G.autoMine || (pad && pad.rt))) {
    if (G.autoMine && !G.mouse.down) autoTarget();
    tryMine(t);
  }
  // tell the server where you are
  G.sendT -= dt; if (G.sendT <= 0 && G.ready) { G.sendT = 0.1; send({ t: 'p', x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), yaw: +me.yaw.toFixed(2), sw: G.swingT < 0.3 ? 1 : 0, mv: me.sp > 1 ? 1 : 0 }); }
}
// find the block under the cursor (or the screen center when locked / on touch)
function aim() {
  G.target = null; if (!GL.VP || Cut.on) return;
  const inv = invert(GL.VP), sx = (G.shiftLock || IS_TOUCH) ? innerWidth / 2 : G.mouse.x, sy = (G.shiftLock || IS_TOUCH) ? innerHeight / 2 : G.mouse.y;
  const nx = sx / innerWidth * 2 - 1, ny = 1 - sy / innerHeight * 2;
  const un = (z) => { const v = [nx, ny, z, 1], o = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) o[i] += inv[k * 4 + i] * v[k]; return [o[0] / o[3], o[1] / o[3], o[2] / o[3]]; };
  const a = un(-1), b = un(1), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d); d[0] /= L; d[1] /= L; d[2] /= L;
  const h = rayVoxel(a, d, 30); if (!h || h.wall) return;
  const c = cellCenter(h.i), far = Math.hypot(c.x - G.me.x, c.y - (G.me.y + 1.5), c.z - G.me.z) > 7.2;
  G.target = { ...h, far };
}
// auto-mine: dig the block under your feet, otherwise the closest block you're facing
function autoTarget() {
  const me = G.me, cx = Math.floor(me.x - X0), cz = Math.floor(me.z - Z0), row = Math.floor(-me.y + 0.01);
  const ok = (x, z, y) => x >= 0 && z >= 0 && x < W && z < W && y >= 0 && y < ROWS && RM.cellKind(x, z, y) === 1 && MINE.solid(x, z, y) && RM.rowLayer[y] <= MINE.maxLayer;
  if (ok(cx, cz, row)) { G.target = { x: cx, z: cz, row, i: RM.idx(cx, cz, row), kind: 1, n: [0, 1, 0], far: false }; return; }
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw); let best = null, bs = 1e9;
  for (let y = row - 2; y <= row; y++) for (let z = cz - 4; z <= cz + 4; z++) for (let x = cx - 4; x <= cx + 4; x++) {
    if (!ok(x, z, y)) continue; const c = { x: X0 + x + 0.5, y: -y - 0.5, z: Z0 + z + 0.5 };
    const dx = c.x - me.x, dz = c.z - me.z, d = Math.hypot(dx, c.y - (me.y + 1), dz); if (d > 6.5) continue;
    const face = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1), sc = d - face * 1.5 + (y === row ? 0 : 0.3);
    if (sc < bs) { bs = sc; best = { x, z, row: y, i: RM.idx(x, z, y), kind: 1, n: [0, 1, 0], far: false }; }
  }
  G.target = best;
}
let padPrev = [];
function readPad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []; const p = pads && [...pads].find(x => x && x.connected); if (!p) return null;
  const dz = (v) => Math.abs(v) < 0.15 ? 0 : v, now = p.buttons.map(b => b.pressed), edge = (i) => now[i] && !padPrev[i]; padPrev = now;
  G.camYaw -= dz(p.axes[2] || 0) * dt * 3; G.camPitch = clampP(G.camPitch + dz(p.axes[3] || 0) * dt * 2);
  if (edge(3)) togglePanel('pouch'); if (edge(2)) { G.autoMine = !G.autoMine; updateAutoBtn(); } if (edge(1) && G.panel) closePanel(); if (edge(4) && G.prompt) openPanel(G.prompt.id);
  return { mx: dz(p.axes[0]), mz: -dz(p.axes[1]), a: now[0], rt: now[7] || now[5] };
}

/* ---------- other players ---------- */
function updateOthers(dt) {
  const rt = performance.now() / 1000 - 0.15;
  for (const o of G.others.values()) {
    const b = o.buf; if (!b.length) continue; let a = b[0], c = b[b.length - 1];
    for (let i = 0; i < b.length - 1; i++) if (b[i].t <= rt && b[i + 1].t >= rt) { a = b[i]; c = b[i + 1]; break; }
    const k = c.t > a.t ? Math.max(0, Math.min(1, (rt - a.t) / (c.t - a.t))) : 1;
    o.x = lerp(a.x, c.x, k); o.y = lerp(a.y, c.y, k); o.z = lerp(a.z, c.z, k);
    let dy = c.yaw - a.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; o.yaw = a.yaw + dy * k;
    o.phase += dt * (o.mv ? 13 : 3); o.swingK = o.sw ? ((performance.now() / 1000 * 3) % 1) : null;
  }
}

/* ---------- camera and lighting ---------- */
function camera(dt) {
  const me = G.me, head = [me.x, me.y + 1.55, me.z];
  const cp = Math.cos(G.camPitch), dir = [Math.sin(G.camYaw) * cp, Math.sin(G.camPitch), Math.cos(G.camYaw) * cp];
  let dist = G.camDist;
  if (dist > 1.2) { const hit = rayBlock(head, dir, dist + 0.3); dist = Math.max(0.6, Math.min(dist, hit - 0.3)); }
  G.firstPerson = dist < 1.2;
  let eye = G.firstPerson ? [head[0], head[1] + 0.05, head[2]] : [head[0] + dir[0] * dist, head[1] + dir[1] * dist, head[2] + dir[2] * dist];
  const sh = Cut.cam.shake + (G.shake || 0); G.shake = Math.max(0, (G.shake || 0) - dt);
  if (sh > 0.001) eye = eye.map(v => v + (Math.random() - 0.5) * sh);
  const at = G.firstPerson ? [head[0] - dir[0], head[1] - dir[1], head[2] - dir[2]] : head;
  return { eye, at, fov: 70 + Cut.cam.fov };
}
function envNow(t) {
  const me = G.me, depth = Math.max(0, -me.y), row = Math.floor(depth);
  const l = RM.LAYERS[Math.min(RM.LAYERS.length - 1, RM.rowLayer[Math.min(ROWS - 1, row)] || 0)];
  const surf = { top: hex('#3d8fe0'), hor: hex('#cfe8ff'), fog: hex('#cfe8ff'), fogR: [70, 220], sun: norm3([0.4, 0.85, 0.3]), sky: hex('#b8d4f0'), gnd: hex('#7a8a5a'), sunC: hex('#f4e6cc'), amb: 0.78, torch: 0 };
  const k = Math.max(0, Math.min(1, (depth - 1) / 6));   // 0 at the surface, 1 underground
  const lf = hex(l.col2).map(v => v * 0.18), lg = hex(l.glow);
  const e = { ...surf };
  e.fog = surf.fog.map((v, i) => lerp(v, lf[i], k)); e.hor = surf.hor.map((v, i) => lerp(v, lf[i], k)); e.top = surf.top.map((v, i) => lerp(v, lf[i] * 0.5, k));
  e.fogR = [lerp(70, 6, k), lerp(220, 34 + (l.abyssal ? -6 : 0), k)]; e.amb = lerp(0.78, 0.32, k); e.sky = surf.sky.map((v, i) => lerp(v, lg[i] * 0.6, k)); e.gnd = surf.gnd.map((v, i) => lerp(v, lg[i] * 0.25, k));
  e.torch = lerp(0, 1.5, k); e.light = [me.x, me.y + 2.2, me.z];
  // events tint the sky and fog
  if (G.ev) {
    const tint = hex(RM.EVENTS[G.ev.k].col), kk = 0.35 * (1 - k * 0.5);
    for (const key of ['fog', 'hor', 'top']) e[key] = e[key].map((v, i) => lerp(v, tint[i] * (key === 'top' ? 0.5 : 0.8), kk));
    if (G.ev.k === 'zero') e.fogR = [e.fogR[0] * 0.6, e.fogR[1] * 0.6];
    if (G.ev.k === 'abyss' || G.ev.k === 'rift') e.stars = 1 - k;
  }
  e.layer = l; e.depth = depth;
  return e;
}
function hsl3(h) { const f = (n) => { const k = (n + h / 30) % 12; return 0.5 - 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }
const norm3 = (v) => { const l = Math.hypot(...v); return v.map(x => x / l); };

/* ---------- drawing ---------- */
function drawWorld(dt, t) {
  GL.begin(); const me = G.me;
  // you
  const myTro = G.prof ? G.prof.trophies.map(u => G.prof.items.find(i => i.u === u)).filter(Boolean).map(i => [i.g, i.b]) : [];
  if (!G.firstPerson && G.started) drawMiner({ id: G.myId || 0, x: me.x, y: me.y, z: me.z, yaw: me.yaw, run: Math.min(1, (me.sp || 0) / 6), phase: me.anim, swingK: G.swingT < G.swingCd + 0.05 && G.swingT < 0.5 ? Math.min(1, G.swingT / Math.min(0.35, G.swingCd)) : null, pick: G.prof ? G.prof.pick : 0, gaunt: G.prof && G.prof.gaunt.eq, tro: myTro, t });
  else if (G.firstPerson) myTro.forEach(([g, b], i) => { const an = t * 1.4 + i * 2.1; drawGem(me.x + Math.cos(an) * 0.9, me.y + 2.35, me.z + Math.sin(an) * 0.9, g, b, 0.32, t); });
  for (const o of G.others.values()) { if (!o.buf.length) continue; drawMiner({ id: o.id, x: o.x, y: o.y, z: o.z, yaw: o.yaw, run: o.mv ? 1 : 0, phase: o.phase, swingK: o.swingK, pick: o.pick, gaunt: o.gaunt, tro: o.tro, t }); }
  // the block you're aiming at: outline and cracks
  const tg = G.target;
  if (tg && tg.kind === 1 && !Cut.on) {
    const wx = X0 + tg.x, wy = -tg.row - 1, wz = Z0 + tg.z, li = RM.rowLayer[tg.row], locked = li > MINE.maxLayer;
    drawSelection(wx, wy, wz, tg.far ? '#888888' : locked ? '#ff4d4d' : '#ffffff');
    const hp = MINE.dmg.get(tg.i);
    if (hp != null) { const k = 1 - hp / RM.blockHP(li); P(R3.mul(R3.t(wx + 0.5, wy + 0.5, wz + 0.5), R3.s(1.012, 1.012, 1.012)), C('#000000'), 0, 0.15 + k * 0.45); }
  }
  // other cracked blocks nearby
  for (const [i, hp] of MINE.dmg) { if (tg && tg.i === i) continue; const c = cellCenter(i); if (Math.abs(c.y - me.y) > 12) continue; const k = 1 - hp / RM.blockHP(RM.rowLayer[RM.cellOf(i).y]); P(R3.mul(R3.t(c.x, c.y, c.z), R3.s(1.01, 1.01, 1.01)), C('#000000'), 0, 0.1 + k * 0.4); }
  // reveal boxes
  const now = performance.now() / 1000;
  G.reveals = G.reveals.filter(r => now - r.t0 < r.life);
  for (const r of G.reveals) {
    const a = now - r.t0, pop = Math.min(1, a * 4), fade = Math.min(1, (r.life - a) * 2), col = RM.TIERS[r.d.tier], s = 0.62 * pop;
    P(R3.mul(R3.t(r.x, r.y + Math.sin(a * 3) * 0.05, r.z), R3.mul(R3.ry(a * 0.8), R3.s(s, s, s))), C(col), 0.7, 0.35 * fade);
    drawGem(r.x, r.y + Math.sin(a * 3) * 0.05, r.z, r.g, r.b, 0.24 * pop, a);
    const tn = RM.TIER_ORDER.indexOf(r.d.tier), rare = r.d.total >= 1e6;
    // a beam of light shoots up from Epic and rarer gems
    if (tn >= 2 || rare) { P(R3.mul(R3.t(r.x, r.y + 30, r.z), R3.s(0.22, 60, 0.22)), rare ? hsl3((now * 120) % 360) : C(col), 1, 0.55 * fade); P(R3.mul(R3.t(r.x, r.y + 30, r.z), R3.s(0.7, 60, 0.7)), rare ? hsl3((now * 120 + 60) % 360) : C(col), 1, 0.14 * fade); }
    // a shockwave ring on the ground
    if (tn >= 1 && a < 1.2) { const rr = 0.6 + a * (3 + tn * 1.5), n = 28; for (let k = 0; k < n; k++) { const an = k / n * Math.PI * 2; P(R3.mul(R3.t(r.x + Math.cos(an) * rr, r.y - 0.42, r.z + Math.sin(an) * rr), R3.mul(R3.ry(-an), R3.s(0.12, 0.06, rr * 0.24))), C(col), 1, Math.max(0, 1 - a / 1.2) * 0.9); } }
    if (Math.random() < 0.3) puff(r.x, r.y, r.z, 1, col, { sp: 0.8, up: 1, life: 0.8, size: 0.06, emit: 1, grav: -2, spread: 0.7 });
  }
  // the rune circle around the top of the mine, and floating crystals
  if (me.y > -10) {
    const rc = G.ev ? hex(RM.EVENTS[G.ev.k].col) : hex('#b45cff'), cx0 = X0 + W / 2, cz0 = Z0 + W / 2;
    for (let k = 0; k < 48; k++) { const an = k / 48 * Math.PI * 2 + t * 0.12, rr = 12.6; P(R3.mul(R3.t(cx0 + Math.cos(an) * rr, 0.04, cz0 + Math.sin(an) * rr), R3.mul(R3.ry(-an), R3.s(0.14, 0.04, 1.2))), rc, 1, 0.85); }
    for (let k = 0; k < 16; k++) { const an = k / 16 * Math.PI * 2 - t * 0.25, rr = 14.2; P(R3.mul(R3.t(cx0 + Math.cos(an) * rr, 0.05, cz0 + Math.sin(an) * rr), R3.mul(R3.ry(-an + 0.6), R3.s(0.5, 0.05, 0.12))), rc, 1, 0.8); P(R3.mul(R3.t(cx0 + Math.cos(an) * rr, 0.05, cz0 + Math.sin(an) * rr), R3.mul(R3.ry(-an - 0.6), R3.s(0.5, 0.05, 0.12))), rc, 1, 0.8); }
    const CRYS = ['#ff3df0', '#4aa3ff', '#ffd24a', '#3ddc84', '#ff6a2a', '#b45cff'];
    for (let k = 0; k < 4; k++) { const an = k / 4 * Math.PI * 2 + Math.PI / 4, rr = 15, bx = cx0 + Math.cos(an) * rr, bz = cz0 + Math.sin(an) * rr, by = 5.5 + Math.sin(t * 1.3 + k) * 0.4; const m = R3.mul(R3.t(bx, by, bz), R3.ry(t * 0.8 + k)); P(R3.mul(m, R3.mul(R3.rz(Math.PI / 4), R3.mul(R3.rx(Math.PI / 4), R3.s(0.55, 0.9, 0.55)))), C(CRYS[k]), 0.85); P(R3.mul(R3.t(bx, 0.03, bz), R3.s(1.2, 0.02, 1.2)), C(CRYS[k]), 1, 0.25); if (Math.random() < 0.05) puff(bx, by, bz, 1, CRYS[k], { sp: 0.5, up: 0.4, life: 1.2, size: 0.07, emit: 1, grav: -0.6 }); }
  }
  // glowing dust drifting in the mine
  if (me.y < -3 && Math.random() < 0.35) { const l = RM.LAYERS[RM.rowLayer[Math.min(ROWS - 1, Math.floor(-me.y))]]; puff(me.x + (Math.random() - 0.5) * 12, me.y + Math.random() * 5, me.z + (Math.random() - 0.5) * 12, 1, l.glow, { sp: 0.3, up: 0.1, life: 3, size: 0.05, emit: 1, grav: -0.15 }); }
  // events
  if (G.ev && me.y > -3) {
    if (G.ev.k === 'meteor' && Math.random() < 0.08) { const x = me.x + (Math.random() - 0.5) * 80, z = me.z + (Math.random() - 0.5) * 80; puff(x, 40, z, 1, ['#ff6a2a', '#ffd24a'], { vx: 18, vy: -30, sp: 0, up: 0, life: 1.5, size: 0.9, emit: 1, grav: 0 }); }
    if (G.ev.k === 'zero' && Math.random() < 0.9) puff(me.x + (Math.random() - 0.5) * 40, me.y + 12, me.z + (Math.random() - 0.5) * 40, 1, '#ffffff', { sp: 0.5, up: 0, vy: -2.5, life: 4, size: 0.12, grav: 0 });
    if (G.ev.k === 'surge' && Math.random() < 0.4) puff(me.x + (Math.random() - 0.5) * 20, me.y + 0.2, me.z + (Math.random() - 0.5) * 20, 1, '#7cf27c', { sp: 0.3, up: 0, vy: 2, life: 1.5, size: 0.1, emit: 1, grav: 0 });
  }
  if (G.ev && G.ev.k === 'rift') { for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + t; P(R3.mul(R3.t(-12 + Math.cos(a) * 1.6, 1.8 + Math.sin(a) * 1.6, 22), R3.s(0.3, 0.3, 0.3)), C(i % 2 ? '#ff3b3b' : '#ffb03a'), 1); } P(R3.mul(R3.t(-12, 1.8, 22), R3.s(2.6, 2.6, 0.1)), C('#2a0505'), 0.6, 0.8); }
  // particles last
  drawParts(dt);
  flushAlpha();
  const cam = camera(dt), env = envNow(t); G.env = env;
  const statics = [G.hub];
  const row = Math.floor(-me.y), myLi = RM.rowLayer[Math.max(0, Math.min(ROWS - 1, row))];
  for (let li = 0; li < RM.LAYERS.length; li++) if (Math.abs(li - myLi) <= 3 || li < 2) statics.push(MINE.meshes[li]);
  GL.frame(cam, env, statics, t);
}
