/* ============================================================
   MULTIPLAYER: rooms with codes, public worlds, other players, shared blocks/items/mobs
   ============================================================ */
const NET = {
  on: false, ws: null, me: 0, name: '', room: null, isHost: false, auth: { dims: new Set(), world: false },
  players: new Map(), rmobs: new Map(), applying: false, setQ: [[], [], []], sendT: 0, mobT: 0, worldT: 0, pdataT: 0, nid: 1, wyrmFrom: 0, pending: null, onHi: null, publics: [],
  isAuth(d) { return !this.on || this.auth.dims.has(d); },
  isWorldAuth() { return !this.on || this.auth.world; },
  send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); },
  connect(then) {
    if (this.ws && this.ws.readyState <= 1) { if (this.ws.readyState === 1) then && then(); else this.pending = then; return; }
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + (location.host || 'localhost') + '/ws/craft';
    let ws; try { ws = this.ws = new WebSocket(url); } catch (e) { toast('Could not connect to Bluu.'); return; }
    this.pending = then;
    ws.onopen = () => { let tok = null; try { tok = (function () { var v = localStorage.getItem('arenaclash.token'); try { return v && v[0] === '"' ? JSON.parse(v) : v; } catch (e) { return v; } })(); } catch (e) {} this.send({ t: 'hello', token: tok, name: localStorage.getItem('bc.name') || '' }); };
    ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } try { this.handle(m); } catch (err) { console.error(err); } };
    ws.onclose = () => { const was = this.on; this.ws = null; if (was) this.lost(); };
    ws.onerror = () => { if (!this.on) $('mpStatus').textContent = 'Could not reach the Bluu server.'; };
  },
  lost() {
    const host = this.isHost; this.reset();
    if (!G.running) return;
    if (host) toast('⚠ Lost connection: your friends were disconnected. You can keep playing alone.', 6);
    else { toast('⚠ Lost connection to the world.', 6); quitToTitle(true); }
  },
  reset() { this.on = false; this.room = null; this.isHost = false; this.players.clear(); this.rmobs.clear(); this.auth = { dims: new Set(), world: false }; this.setQ = [[], [], []]; TAGS.clear(); $('mpBadge').style.display = 'none'; },
  leave() { if (this.on) this.send({ t: 'leave', pdata: this.isHost ? null : this.pdata() }); this.reset(); },
  /* ---------- hosting and joining ---------- */
  host(pvp) {
    this.connect(() => {
      // share the world as it is: only the changes from the generated world
      G.save();
      let snap = null; try { const d = JSON.parse(localStorage.getItem('bc.w.' + G.world.id)); snap = { dims: d.dims, legacy: (G.world && G.world.legacy) || (d.world.sv ? d.world.legacy : Object.fromEntries(Object.keys(d.dims).map(k => [k, Object.keys(d.dims[k].edits || {})]))) }; } catch (e) {}
      const w = G.world;
      this.send({ t: 'host', name: w.name, seed: w.seed, mode: w.mode, diff: w.difficulty, pvp: !!pvp, snap, flags: { wyrmDead: !!w.wyrmDead, crystals: w.crystals || null, portals: w.portals || {} }, pdata: w.players || {} });
    });
  },
  join(code) { this.connect(() => this.send({ t: 'join', code })); },
  handle(m) {
    switch (m.t) {
      case 'hi': this.name = m.name; this.publics = m.publics; if (this.onHi) this.onHi(); if (this.pending) { const f = this.pending; this.pending = null; f(); } return;
      case 'list': this.publics = m.publics; if (this.onHi) this.onHi(); return;
      case 'err': toast('⚠ ' + m.m, 5); $('mpStatus').textContent = m.m; return;
      case 'hosting': this.isHost = true; this.on = true; this.room = Object.assign(this.room || {}, { code: m.code }); UI_MP.showCode(m.code); $('mpBadge').style.display = 'block'; $('mpBadge').textContent = '🌐 ' + m.code; return;
      case 'welcome': return this.welcome(m);
      case 'room': this.room = Object.assign(this.room || {}, m.room); toast(m.room.pvp ? '⚔ PvP is now ON' : '🛡 PvP is now OFF'); return;
      case 'auth': this.auth = { dims: new Set(m.dims), world: !!m.world }; CIRCUIT.dirty = true; return;
      case 'pj': this.players.set(m.p.id, this.mkPlayer(m.p)); toast('👋 ' + m.p.name + ' joined'); AUD.pop(); return;
      case 'pl': this.players.delete(m.id); TAGS.remove(m.id); for (const [k, r] of this.rmobs) if (r.owner === m.id) this.rmobs.delete(k); toast(m.name + ' left'); return;
      case 'pd': { const p = this.players.get(m.id); if (p) p.dim = m.d; return; }
      case 'ps': for (const s of m.l) { if (s[0] === this.me) continue; let p = this.players.get(s[0]); if (!p) continue; p.dim = s[1]; this.feed(p, s); } return;
      case 'closed': toast('🚪 ' + m.m, 6); this.reset(); if (G.running && !this.isHost) quitToTitle(true); return;
      case 'set': this.applySets(m.d, m.c); return;
      case 'meta': this.applyMeta(m.d, m.k, m.v); return;
      case 'chat': CHAT.add(m.from, m.m); return;
      case 'mobs': return this.feedMobs(m);
      case 'hitMob': { const e = ENTS.list.find(x => x.kind === 'mob' && x.nid === m.nid); if (e) { e.lastHit = m.from; hurtMob(e, m.dmg, m.kx, m.kz, m.kb, true); } return; }
      case 'hurt': if (m.pvp && !(this.room && this.room.pvp)) return; G.damage(m.dmg, m.pvp ? m.fromName : m.src); G.p.vx += (m.kx || 0) * 6; G.p.vz += (m.kz || 0) * 6; G.p.vy = Math.max(G.p.vy, m.ky || 4); if (!G.p.alive && m.pvp) $('deathCause').textContent = 'You were defeated by ' + m.fromName + '.'; return;
      case 'gift': if (m.xp) G.addXp(m.xp); return;
      case 'fx': return this.fx(m);
      case 'world': if (m.time != null && !this.auth.world) { G.time = m.time; G.weather.rain = !!m.rain; G.weather.storm = !!m.storm; } if (m.flags) this.applyFlags(m.flags); return;
      case 'wyrm': return this.feedWyrm(m.w, m.from);
      case 'hitWyrm': bossHurt(m.dmg, true); return;
      case 'item': return this.addItem(m.it);
      case 'itemGone': { const i = ENTS.list.findIndex(e => e.iid === m.iid); if (i >= 0) ENTS.list.splice(i, 1); if (m.by === this.me && m.it) { const left = INV.add(m.it.id, m.it.n, m.it.data); AUD.pop(); if (left) { this.applying = false; ENTS.dropItem(G.p.x, G.p.y + 1, G.p.z, m.it.id, left, m.it.data); } } return; }
      case 'pdata': G.world.players = G.world.players || {}; G.world.players[m.name] = m.pdata; return;
    }
  },
  welcome(m) {
    this.me = m.you; this.name = m.name; this.on = true; this.room = m.room;
    this.players.clear(); for (const p of m.players) this.players.set(p.id, this.mkPlayer(p));
    if (this.isHost) return;   // the host already has the world open
    // build the shared world from the seed + everybody's changes
    TITLE.stop();
    G.world = { id: 'mp:' + m.room.code, name: m.room.name, seed: m.room.seed, mode: m.room.mode, difficulty: m.room.diff, portals: (m.room.flags && m.room.flags.portals) || {}, wyrmDead: !!(m.room.flags && m.room.flags.wyrmDead), crystals: m.room.flags && m.room.flags.crystals, mp: true, legacy: m.legacy || (m.snap && m.snap.legacy) || {} };
    G.dims = []; G.dim = null; G.p = null; G.time = 300;
    if (m.snap && m.snap.dims) for (const k in m.snap.dims) { const dim = G.dimension(+k), dd = m.snap.dims[k]; for (const ck in dd.edits) dim.snap.set(ck, dd.edits[ck]); for (const [mk, mv] of dd.meta || []) dim.meta.set(mk, mv); dim.circ = new Set(dd.circ || []); }
    for (let d = 0; d < 3; d++) {
      if (!m.edits[d].length && !m.meta[d].length) continue;
      const dim = G.dimension(d);
      for (const [k, id] of m.edits[d]) { const [x, y, z] = k.split(',').map(Number); this.pend(dim, x, y, z, id); }
      for (const [k, v] of m.meta[d]) { dim.meta.set(k, v); const [x, y, z] = k.split(',').map(Number); this.trackCirc(dim, x, y, z, v); }
    }
    INV.s = new Array(36).fill(null); INV.sel = 0;
    const pd = m.pdata;
    if (pd && pd.inv) INV.s = pd.inv.concat(new Array(36).fill(null)).slice(0, 36);
    else if (G.world.mode === 'creative') [3, 4, 69, 20, 17, 26, 56, 37, 38].forEach((id, i) => INV.s[i] = { id, n: 64, data: null });
    G.enter(pd && pd.dim ? pd.dim : DIM_OVER, pd && pd.x != null ? { x: pd.x, y: pd.y, z: pd.z } : null);
    if (pd) Object.assign(G.p, { hp: pd.hp || 20, food: pd.food == null ? 20 : pd.food, xp: pd.xp || 0, lvl: pd.lvl || 0, yaw: pd.yaw || 0 });
    for (const it of m.items) this.addItem(it);
    $('mpBadge').style.display = 'block'; $('mpBadge').textContent = '🌐 ' + m.room.name + (m.room.public ? '' : ' · ' + m.room.code);
    startGame();
    toast('🌐 Joined ' + m.room.name + (m.room.host ? ' (hosted by ' + m.room.host + ')' : '') + '. Press T to chat, Tab to see players.', 6);
  },
  trackCirc(dim, x, y, z) { /* circuits are rebuilt from blocks when chunks load */ },
  pend(dim, x, y, z, id) { const k = ckey(x >> 4, z >> 4); let a = dim.pending.get(k); if (!a) dim.pending.set(k, a = []); a.push([cidx(x & 15, y, z & 15), id]); },
  /* ---------- blocks ---------- */
  queueSet(d, x, y, z, id) { this.setQ[d].push([x, y, z, id]); },
  flushSets() { for (let d = 0; d < 3; d++) if (this.setQ[d].length) { const c = this.setQ[d]; this.setQ[d] = []; for (let i = 0; i < c.length; i += 500) this.send({ t: 'set', d, c: c.slice(i, i + 500) }); } },
  applySets(d, list) {
    const dim = G.dimension(d); this.applying = true;
    try {
      for (const [x, y, z, id] of list) {
        if (dim === G.dim && dim.chunks.get(ckey(x >> 4, z >> 4))) { const old = dim.get(x, y, z); if (old !== id && id === 0 && G.dim === dim) FX.debris(x, y, z, old, 8); G.setBlock(dim, x, y, z, id); }
        else this.pend(dim, x, y, z, id);
      }
    } finally { this.applying = false; }
  },
  sendMeta(d, k, v) { if (this.on && !this.applying) this.send({ t: 'meta', d, k, v: v == null ? null : v }); },
  applyMeta(d, k, v) {
    const dim = G.dimension(d); this.applying = true;
    try { if (v == null) dim.meta.delete(k); else dim.meta.set(k, v); } finally { this.applying = false; }
    const [x, y, z] = k.split(',').map(Number);
    if (dim === G.dim) { dim.touch(x, y, z); CIRCUIT.dirty = true; if (UI.open && UI.at && UI.at.join(',') === k) UI.render(); }
  },
  applyFlags(f) {
    const w = G.world; if (!w) return;
    if (f.portals) w.portals = f.portals;
    if (f.crystals) { w.crystals = f.crystals; for (const c of BOSS.crystals) c.alive = !!f.crystals[c.i]; }
    if (f.wyrmDead && !w.wyrmDead) { w.wyrmDead = true; if (BOSS.wyrm) { BOSS.wyrm = null; G.msg('🏆 The Void Wyrm was defeated!', 6); AUD.victory(); STATS.boss = 1; } }
  },
  sendFlags(f) { if (this.on) this.send({ t: 'world', flags: f }); },
  /* ---------- items on the ground ---------- */
  addItem(it) {
    if (it.d !== G.dim.d) return;
    if (ENTS.list.some(e => e.iid === it.iid)) return;
    ENTS.list.push({ kind: 'item', iid: it.iid, id: it.id, n: it.n, data: it.data, x: it.x, y: it.y, z: it.z, vx: it.vx, vy: it.vy, vz: it.vz, w: 0.25, h: 0.25, t: 0, pick: it.pick || 0.5, age: 0 });
  },
  /* ---------- other players ---------- */
  mkPlayer(p) { return { id: p.id, name: p.name, dim: p.dim, host: p.host, x: 0, y: -999, z: 0, yaw: 0, pitch: 0, held: 0, f: 0, hp: 20, tx: 0, ty: -999, tz: 0, walk: 0, t: 0, swing: 0, seen: 0 }; },
  feed(p, s) {
    const first = p.ty === -999;
    p.tx = s[2]; p.ty = s[3]; p.tz = s[4]; p.tyaw = s[5]; p.pitch = s[6]; p.held = s[7]; const f = s[8]; if ((f & 2) && !(p.f & 2)) p.swing = 0.3; p.f = f; p.hp = s[9]; p.seen = performance.now();
    if (first) { p.x = p.tx; p.y = p.ty; p.z = p.tz; p.yaw = p.tyaw; }
  },
  tickPlayers(dt) {
    for (const p of this.players.values()) {
      if (p.ty === -999) continue;
      const k = Math.min(1, dt * 12), ox = p.x, oz = p.z;
      p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; p.z += (p.tz - p.z) * k;
      let da = p.tyaw - p.yaw; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; p.yaw += da * k;
      const sp = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-3); p.speed = sp; p.walk += sp * dt * 2.4; p.t += dt; p.swing = Math.max(0, p.swing - dt);
    }
  },
  sendState() {
    const p = G.p; if (!p) return;
    const f = (p.alive ? 0 : 1) | (p.swing > 0.2 ? 2 : 0) | (p.fly ? 4 : 0) | (p.sprint ? 8 : 0);
    const h = INV.held();
    this.send({ t: 's', x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(3), pitch: +p.pitch.toFixed(3), held: h ? h.id : 0, f, hp: Math.round(p.hp), d: G.dim.d });
  },
  pdata() { const p = G.p; return p ? { inv: INV.s, x: p.x, y: p.y, z: p.z, yaw: p.yaw, hp: p.alive ? p.hp : 20, food: p.food, xp: p.xp, lvl: p.lvl, dim: G.dim.d } : null; },
  // everyone a mob could chase or hurt, in my dimension
  targets() {
    const out = [{ x: G.p.x, y: G.p.y, z: G.p.z, alive: G.p.alive && !G.creative, me: true, p: G.p }];
    if (this.on) for (const p of this.players.values()) if (p.dim === G.dim.d && p.ty !== -999 && !(p.f & 1) && this.room.mode !== 'creative') out.push({ x: p.x, y: p.y, z: p.z, alive: true, id: p.id, p });
    return out;
  },
  hurtPlayer(t, dmg, src, kx, kz, ky, pvp) {
    if (t.me) { G.damage(dmg, src); G.p.vx += kx * 6; G.p.vz += kz * 6; G.p.vy = Math.max(G.p.vy, ky == null ? 4 : ky); }
    else this.send({ t: 'hurt', to: t.id, dmg, src, kx, kz, ky, pvp: !!pvp });
  },
  /* ---------- mobs: each player simulates the mobs that spawned near them, everyone sees all of them ---------- */
  sendMobs() {
    const TYPES = Object.keys(MOB), l = [];
    for (const e of ENTS.list) if (e.kind === 'mob') { if (!e.nid) e.nid = this.nid++; l.push([e.nid, TYPES.indexOf(e.type), +e.x.toFixed(2), +e.y.toFixed(2), +e.z.toFixed(2), +e.yaw.toFixed(2), Math.ceil(e.hp), +(e.fuse || 0).toFixed(2), (e.dead ? 1 : 0) | (e.hurt > 0.2 ? 2 : 0) | (e.aim ? 4 : 0) | (e.swing ? 8 : 0) | (e.mouth ? 16 : 0)]); }
    this.send({ t: 'mobs', l });
  },
  feedMobs(m) {
    if (m.d !== G.dim.d) return;
    const TYPES = Object.keys(MOB), seen = new Set(), now = performance.now();
    for (const s of m.l) {
      const k = m.from + ':' + s[0]; seen.add(k);
      let r = this.rmobs.get(k);
      const type = TYPES[s[1]]; if (!type) continue;
      if (!r) { const md = MODELS[type]; r = { kind: 'mob', remote: true, owner: m.from, nid: s[0], type, x: s[2], y: s[3], z: s[4], yaw: s[5], w: md.w, h: md.h, walk: 0, t: 0, hurt: 0, dead: 0, deadT: 0 }; this.rmobs.set(k, r); }
      r.tx = s[2]; r.ty = s[3]; r.tz = s[4]; r.tyaw = s[5]; r.hp = s[6]; r.fuse = s[7]; const b = s[8];
      if (b & 1 && !r.dead) { r.dead = 1; r.deadT = 0; } if (b & 2) r.hurt = Math.max(r.hurt, 0.3); r.aim = !!(b & 4); r.swing = b & 8 ? 0.3 : 0; r.mouth = b & 16 ? 0.3 : 0; r.seen = now;
    }
    for (const [k, r] of this.rmobs) if (r.owner === m.from && !seen.has(k)) this.rmobs.delete(k);
  },
  tickMobs(dt) {
    const now = performance.now();
    for (const [k, r] of this.rmobs) {
      if (now - r.seen > 1500) { this.rmobs.delete(k); continue; }
      const kk = Math.min(1, dt * 10), ox = r.x, oz = r.z;
      r.x += (r.tx - r.x) * kk; r.y += (r.ty - r.y) * kk; r.z += (r.tz - r.z) * kk; r.yaw += (r.tyaw - r.yaw) * kk;
      r.vx = (r.x - ox) / Math.max(dt, 1e-3); r.vz = (r.z - oz) / Math.max(dt, 1e-3);
      r.walk += Math.hypot(r.vx, r.vz) * dt * 2.2; r.t += dt; r.hurt = Math.max(0, r.hurt - dt); if (r.dead) r.deadT += dt;
    }
  },
  /* ---------- effects other players should see/hear ---------- */
  fx(m) {
    if (m.k === 'boom') explodeFx(m.x, m.y, m.z, m.p);
    else if (m.k === 'tnt') ENTS.list.push({ kind: 'tnt', visual: true, x: m.x, y: m.y, z: m.z, vx: 0, vy: 3, vz: 0, w: 0.98, h: 0.98, fuse: m.f, t: 0 });
    else if (m.k === 'proj') { const e = ENTS.shoot(m.kind, m.x, m.y, m.z, m.vx, m.vy, m.vz, 'visual'); e.visual = true; }
    else if (m.k === 'bolt') { G.weather.bolt = { pts: m.pts, t: 0.35 }; G.weather.flash = 1; const d = Math.hypot(m.pts[m.pts.length - 1][0] - G.p.x, m.pts[m.pts.length - 1][2] - G.p.z); setTimeout(() => AUD.thunder(d), Math.min(2500, d * 25)); }
    else if (m.k === 'break') { FX.debris(m.x, m.y, m.z, m.id, 12); AUD.brk(m.id); }
    else if (m.k === 'note') { AUD.note(m.p); }
    else if (m.k === 'sound' && AUD[m.s]) AUD[m.s]();
  },
  sendFx(m) { if (this.on && !this.applying) { m.t = 'fx'; this.send(m); } },
  /* ---------- the boss: the player who runs the Void Isles shares where the wyrm is ---------- */
  sendWyrm() { const w = BOSS.wyrm; if (!w) return; this.send({ t: 'wyrm', w: [+w.x.toFixed(2), +w.y.toFixed(2), +w.z.toFixed(2), Math.round(w.hp), w.healing ? w.healing.i : -1, w.dying ? 1 : 0, +(w.vx || 0).toFixed(2), +(w.vy || 0).toFixed(2), +(w.vz || 0).toFixed(2), this.me] }); },
  feedWyrm(s, from) {
    if (G.dim.d !== DIM_VOID || G.world.wyrmDead) return;
    if (!BOSS.wyrm) BOSS.enter();
    const w = BOSS.wyrm; if (!w) return;
    this.wyrmFrom = s[9];
    w.remote = true; w.x = s[0]; w.y = s[1]; w.z = s[2]; if (s[3] < w.hp) w.hurt = 0.4; w.hp = s[3]; w.healing = s[4] >= 0 ? BOSS.crystals[s[4]] : null; w.dying = s[5] ? (w.dying || 0.01) : 0; w.vx = s[6]; w.vy = s[7]; w.vz = s[8];
    w.path.unshift([w.x, w.y, w.z]); if (w.path.length > 80) w.path.length = 80;
  },
  /* ---------- 10 times a second ---------- */
  tick(dt) {
    if (!this.on) return;
    this.tickPlayers(dt); this.tickMobs(dt);
    this.sendT += dt; if (this.sendT >= 0.1) { this.sendT = 0; this.sendState(); this.flushSets(); }
    this.mobT += dt; if (this.mobT >= 0.1) { this.mobT = 0; this.sendMobs(); if (BOSS.wyrm && this.isAuth(DIM_VOID) && G.dim.d === DIM_VOID) this.sendWyrm(); }
    this.worldT += dt; if (this.worldT >= 5 && this.auth.world) { this.worldT = 0; this.send({ t: 'world', time: G.time, rain: G.weather.rain, storm: G.weather.storm }); }
    this.pdataT += dt; if (this.pdataT >= 20 && !this.isHost) { this.pdataT = 0; this.send({ t: 'pdata', pdata: this.pdata() }); }
  },
};

/* ---------- other players' look: our own explorer design (beanie, hoodie, sneakers) ---------- */
MODELS.player = { w: 0.6, h: 1.8, parts: [
  { p: [0, 12, 0], b: [-4, 0, -2, 4, 12, 2], c: '#2f6fe0' }, { p: [0, 12, 0], b: [-4.1, 7, -2.1, 4.1, 8, 2.1], c: '#3df0ff' }, { p: [0, 12, 0], b: [-2, 4, -2.2, 2, 7, -2.05], c: '#24489e' },
  { p: [0, 24, 0], b: [-4, 0, -4, 4, 8, 4], c: '#c8956c', a: 'look' }, { p: [0, 24, 0], b: [-4.3, 5.5, -4.3, 4.3, 9, 4.3], c: '#1f8f84', a: 'look' }, { p: [0, 24, 0], b: [-1, 9, -1, 1, 10.5, 1], c: '#ffd23d', a: 'look' },
  { p: [0, 24, 0], b: [-2.6, 3, -4.1, -1.2, 4.4, -3.95], c: '#1a1a24', a: 'look' }, { p: [0, 24, 0], b: [1.2, 3, -4.1, 2.6, 4.4, -3.95], c: '#1a1a24', a: 'look' }, { p: [0, 24, 0], b: [-1.5, 1, -4.1, 1.5, 1.6, -3.95], c: '#8a5a40', a: 'look' },
  { p: [-6, 22, 0], b: [-2, -12, -2, 2, 0, 2], c: '#2f6fe0', a: 'armA' }, { p: [-6, 22, 0], b: [-2.05, -12, -2.05, 2.05, -9, 2.05], c: '#c8956c', a: 'armA' },
  { p: [6, 22, 0], b: [-2, -12, -2, 2, 0, 2], c: '#2f6fe0', a: 'armP' }, { p: [6, 22, 0], b: [-2.05, -12, -2.05, 2.05, -9, 2.05], c: '#c8956c', a: 'armP' },
  { p: [-2, 12, 0], b: [-2, -12, -2, 2, 0, 2], c: '#3a3f4f', a: 'legA' }, { p: [2, 12, 0], b: [-2, -12, -2, 2, 0, 2], c: '#3a3f4f', a: 'legB' },
  { p: [-2, 12, 0], b: [-2.05, -12, -2.3, 2.05, -10, 2.05], c: '#f2f2f2', a: 'legA' }, { p: [2, 12, 0], b: [-2.05, -12, -2.3, 2.05, -10, 2.05], c: '#f2f2f2', a: 'legB' },
] };
for (const p of MODELS.player.parts) p.col = C(p.c);
function drawRemotePlayer(bt, rp) {
  const md = MODELS.player, L = G.lightCached(rp.x, rp.y + 1, rp.z), sp = Math.min(1, (rp.speed || 0) / 4), sw = Math.sin(rp.walk * 1.5) * 0.8 * sp;
  const dead = rp.f & 1, base = MAT.chain(MAT.t(rp.x, rp.y, rp.z), MAT.ry(rp.yaw), MAT.rz(dead ? Math.PI / 2 : 0), MAT.s(1 / 16, 1 / 16, 1 / 16));
  const swing = rp.swing > 0 ? Math.sin((1 - rp.swing / 0.3) * Math.PI) : 0;
  for (const part of md.parts) {
    let r = MAT.id();
    if (part.a === 'legA') r = MAT.rx(sw); else if (part.a === 'legB') r = MAT.rx(-sw); else if (part.a === 'armA') r = MAT.rx(-sw * 0.8);
    else if (part.a === 'armP') r = MAT.rx(sw * 0.8 - swing * 1.6 - (rp.held ? 0.3 : 0)); else if (part.a === 'look') r = MAT.rx(clamp(-rp.pitch, -1.2, 1.2));
    const mm = MAT.chain(base, MAT.t(part.p[0], part.p[1], part.p[2]), r), b = part.b;
    bt.box(mm, b[0], b[1], b[2], b[3], b[4], b[5], part.col, L);
  }
  // what they are holding
  if (rp.held) {
    const arm = MAT.chain(base, MAT.t(6, 22, 0), MAT.rx(sw * 0.8 - swing * 1.6 - 0.3), MAT.t(0, -11, -2));
    if (rp.held < 256 && BLOCKS[rp.held] && !['cross', 'torch', 'flat', 'lever', 'button'].includes(BLOCKS[rp.held].kind)) bt.box(arm, -2.5, -2.5, -2.5, 2.5, 2.5, 2.5, [1, 1, 1], L, [0, 1, 2, 3, 4, 5].map(f => faceTex(rp.held, f, 4)));
    else if (rp.held >= 256 && ITEMS[rp.held]) { const v = itemVoxels(rp.held), k = 0.55, m2 = MAT.mul(arm, MAT.chain(MAT.ry(Math.PI / 2), MAT.rx(-0.8), MAT.t(-3 * k, -2 * k, 0))); for (const q of v) bt.box(m2, q[0] * k, q[1] * k, -k / 2, (q[0] + 1) * k, (q[1] + 1) * k, k / 2, [q[2], q[3], q[4]], L); }
  }
}
/* ---------- name tags above heads (HTML labels) ---------- */
const TAGS = {
  els: new Map(),
  clear() { for (const el of this.els.values()) el.remove(); this.els.clear(); },
  remove(id) { const el = this.els.get(id); if (el) { el.remove(); this.els.delete(id); } },
  update(vp) {
    const W = innerWidth, H = innerHeight, live = new Set();
    if (NET.on && G.running) for (const p of NET.players.values()) {
      if (p.dim !== G.dim.d || p.ty === -999) continue;
      const x = p.x, y = p.y + 2.15, z = p.z;
      const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      if (cw <= 0.1) continue;
      const d = Math.hypot(x - G.p.x, z - G.p.z); if (d > 64) continue;
      let el = this.els.get(p.id); if (!el) { el = document.createElement('div'); el.className = 'ntag'; $('tags').appendChild(el); this.els.set(p.id, el); }
      el.textContent = p.name + (p.host ? ' ★' : ''); el.style.transform = 'translate(-50%,-100%) translate(' + ((cx / cw * 0.5 + 0.5) * W) + 'px,' + ((0.5 - cy / cw * 0.5) * H) + 'px) scale(' + clamp(1.4 - d / 40, 0.6, 1.2) + ')';
      live.add(p.id);
    }
    for (const [id, el] of this.els) if (!live.has(id)) { el.remove(); this.els.delete(id); }
  },
};
/* ---------- chat (T) and the player list (Tab) ---------- */
const CHAT = {
  open: false,
  show() { if (!NET.on) return; this.open = true; const i = $('chatIn'); i.style.display = 'block'; i.value = ''; setTimeout(() => i.focus(), 0); document.exitPointerLock && document.exitPointerLock(); for (const k in KEYS) KEYS[k] = false; },
  hide() { this.open = false; $('chatIn').style.display = 'none'; $('chatIn').blur(); G.lockPointer(); },
  add(from, m) { toast((from ? from + ': ' : '') + m, 8); },
};
$('chatIn').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.code === 'Enter') { const t = $('chatIn').value.trim(); if (t) NET.send({ t: 'chat', m: t }); CHAT.hide(); }
  else if (e.code === 'Escape') CHAT.hide();
});
function playerList(show) {
  const el = $('plist'); if (!show || !NET.on) { el.style.display = 'none'; return; }
  const rows = [[NET.name + ' (you)', DIM_NAMES[G.dim.d]]].concat([...NET.players.values()].map(p => [p.name + (p.host ? ' ★ host' : ''), DIM_NAMES[p.dim] || '']));
  el.innerHTML = '<b>' + esc(NET.room.name) + (NET.room.public ? '' : ' · code ' + esc(NET.room.code || '')) + ' · ' + rows.length + '/16' + (NET.room.pvp ? ' · ⚔ PvP' : '') + '</b>' + rows.map(r => '<div><span>' + esc(r[0]) + '</span><i>' + esc(r[1]) + '</i></div>').join('');
  el.style.display = 'block';
}
/* ---------- multiplayer menus ---------- */
const UI_MP = {
  open() {
    showScreen('mp'); $('mpStatus').textContent = 'Connecting…'; $('mpPublic').innerHTML = '';
    NET.onHi = () => { $('mpStatus').textContent = 'Connected as ' + NET.name; this.fill(); };
    NET.connect(() => { NET.send({ t: 'list' }); });
  },
  fill() { $('mpPublic').innerHTML = NET.publics.map(p => '<div class="witem"><div class="g"><b>' + esc(p.name) + '</b><span>' + (p.mode === 'creative' ? 'Creative' : 'Survival') + ' · ' + p.n + '/' + p.max + ' playing · always online</span></div><button class="btn small primary" data-join="' + p.code + '"' + (p.n >= p.max ? ' disabled' : '') + '>Join</button></div>').join(''); },
  showCode(code) { $('hostCode').textContent = code; $('hostBox').style.display = 'block'; $('hostStart').style.display = 'none'; $('pHost').textContent = '🌐 Sharing: ' + code; },
};
