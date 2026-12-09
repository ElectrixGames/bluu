/* ============================================================
   GAME: worlds, saving, chunk streaming, day/night, rendering, menus, controls
   ============================================================ */
const SET = Object.assign({ rd: 4, fov: 75, sens: 100, music: 60, sfx: 80, res: 1, clouds: true, bob: true, mobs: true }, (() => { try { return JSON.parse(localStorage.getItem('bc.set')) || {}; } catch (e) { return {}; } })());
function saveSet() { try { localStorage.setItem('bc.set', JSON.stringify(SET)); } catch (e) {} }
const Bluu = {
  token: null,
  async api(route, body) { try { const r = await fetch('/api/' + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); return await r.json(); } catch (e) { return { ok: false }; } },
  init() { try { this.token = (function () { var v = localStorage.getItem('arenaclash.token'); try { return v && v[0] === '"' ? JSON.parse(v) : v; } catch (e) { return v; } })(); } catch (e) {} this.ping(); setInterval(() => this.ping(), 30000); },
  ping() { if (!document.hidden) this.api('craft/ping', { s: PING }); },
  report() { if (!this.token) return; const all = JSON.parse(localStorage.getItem('bc.stats') || '{}'); this.api('craft/stats', { token: this.token, stats: all }); },
};
const PING = Math.random().toString(36).slice(2, 10);

const G = {
  world: null, dims: [], dim: null, p: null, creative: false, difficulty: 2, time: 0, weather: { rain: false, storm: false, level: 0, t: 200, flash: 0, bolt: null },
  running: false, paused: false, title: true, shake: 0, lcache: new Map(), ccache: new Map(), bt: new Batch(), hb: new Batch(), fps: 0, debug: false, saveT: 0, loadingLeft: 0,
  dimension(d) { if (!this.dims[d]) this.dims[d] = new Dim(this.world, d); return this.dims[d]; },
  /* ---------- worlds ---------- */
  list() { try { return JSON.parse(localStorage.getItem('bc.worlds')) || []; } catch (e) { return []; } },
  setList(l) { try { localStorage.setItem('bc.worlds', JSON.stringify(l)); } catch (e) {} },
  newWorld(o) {
    const id = 'w' + Date.now().toString(36);
    let seed = 0; const s = String(o.seed || '').trim(); if (!s) seed = (Math.random() * 2147483647) | 0; else if (/^-?\d+$/.test(s)) seed = (+s) | 0; else { for (const ch of s) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0; }
    this.world = { id, name: o.name || 'New World', seed, mode: o.mode || 'survival', difficulty: o.difficulty == null ? 2 : o.difficulty, portals: {}, created: Date.now(), sv: 1, legacy: {} };
    this.dims = []; this.time = 60; this.weather = { rain: false, storm: false, level: 0, t: 240, flash: 0, bolt: null };
    INV.s = new Array(36).fill(null); INV.sel = 0;
    if (this.world.mode === 'creative') { [3, 4, 69, 20, 17, 26, 56, 37, 38].forEach((id, i) => INV.s[i] = { id, n: 64, data: null }); }
    const l = this.list(); l.unshift({ id, name: this.world.name, seed, mode: this.world.mode, played: Date.now() }); this.setList(l);
    this.enter(DIM_OVER, null);
    this.save();
  },
  // find a nice dry spot near 0,0
  findSpawn(dim) {
    for (let r = 0; r < 400; r += 8) for (let a = 0; a < 12; a++) {
      const x = Math.round(Math.cos(a / 12 * 6.28) * r), z = Math.round(Math.sin(a / 12 * 6.28) * r);
      const c = dim.gen.column(x, z); if (c.h > SEA + 1) { dim.chunkAt(x >> 4, z >> 4, true); const y = dim.top(x, z); const t = dim.get(x, y, z); if (BLOCKS[t].kind !== 'liquid' && !BLOCKS[t].kind.includes('leav')) return { x: x + 0.5, y: y + 1, z: z + 0.5 }; }
    }
    return { x: 0.5, y: 70, z: 0.5 };
  },
  enter(d, at) {
    // leaving a dimension: drop its meshes
    if (this.dim) { for (const c of this.dim.chunks.values()) GL.freeChunk(c); if (this.dim.d === DIM_VOID) BOSS.leave(); }
    ENTS.clear(); FX.list = [];
    const dim = this.dim = this.dimension(d);
    dim.chunks.clear();
    this.creative = this.world.mode === 'creative'; this.difficulty = this.world.difficulty;
    if (!at) { if (d === DIM_OVER) { this.world.spawn = this.world.spawn || this.findSpawn(dim); at = this.world.spawn; } else if (d === DIM_VOID) at = { x: VOID_ARRIVE.x + 0.5, y: VOID_ARRIVE.y + 1, z: VOID_ARRIVE.z + 0.5 }; else at = { x: 0.5, y: 50, z: 0.5 }; }
    if (NET.on) { NET.sendState(); }
    if (!this.p) this.p = newPlayer(at.x, at.y, at.z); else { this.p.x = at.x; this.p.y = at.y; this.p.z = at.z; this.p.vx = this.p.vy = this.p.vz = 0; this.p.fallY = at.y; }
    this.p.dim = d; this.p.portalCd = 4;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) dim.chunkAt((Math.floor(at.x) >> 4) + dx, (Math.floor(at.z) >> 4) + dz, true);
    // never spawn inside blocks
    let k = 0; while (collides(dim, this.p.x - 0.3, this.p.y, this.p.z - 0.3, this.p.x + 0.3, this.p.y + 1.8, this.p.z + 0.3) && k++ < 80) this.p.y += 1;
    this.lcache.clear(); this.ccache.clear(); CIRCUIT.dirty = true; R_.snap = true;
    if (d === DIM_VOID) BOSS.enter();
    this.loadingLeft = 1;
  },
  travelEmber() {
    const p = this.p, from = this.dim.d, to = from === DIM_EMBER ? DIM_OVER : DIM_EMBER;
    const tx = to === DIM_EMBER ? p.x / 8 : p.x * 8, tz = to === DIM_EMBER ? p.z / 8 : p.z * 8;
    AUD.portalWhoosh(); this.fade();
    const dim = this.dimension(to); this.enter(to, { x: tx, y: 60, z: tz });
    const spot = PORTAL.arrive(dim, tx, tz); p.x = spot.x; p.y = spot.y; p.z = spot.z; p.portalCd = 5; p.portalT = 0;
    this.msg(to === DIM_EMBER ? '🔥 You entered the Emberdeep' : '🌍 Back in the Overworld');
  },
  travelVoid() {
    const p = this.p; AUD.portalWhoosh(); this.fade();
    if (this.dim.d === DIM_VOID) { this.enter(DIM_OVER, null); this.msg('🌍 You escaped the Void Isles!'); }
    else { this.enter(DIM_VOID, null); this.msg('🌌 The Void Isles. Destroy the crystals and defeat the Void Wyrm!', 6); }
    p.portalCd = 4;
  },
  checkPortalBreak(dim, x, y, z) { PORTAL.breakAt(dim, x, y, z); },
  fade() { const el = $('fade'); el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 700); },
  setBlock(dim, x, y, z, id, quiet) {
    const old = dim.get(x, y, z);
    if (old !== id && (BLOCKS[old].use === 'chest' || BLOCKS[old].use === 'furnace') && !(old === B.furnace && id === B.furnace_lit) && !(old === B.furnace_lit && id === B.furnace)) { /* meta cleaned by breakBlockData */ }
    if (!id && dim.metaAt(x, y, z) && !(old === B.piston || old === B.piston_sticky || BLOCKS[old].use)) dim.setMeta(x, y, z, null);
    dim.set(x, y, z, id); CIRCUIT.note(dim, x, y, z, id, old);
    if (NET.on && !NET.applying && old !== id) NET.queueSet(dim.d, x, y, z, id);
    // sparkdust next to a change may need to reconnect
    for (const d of FACE_DIR) { const n = dim.get(x + d[0], y + d[1], z + d[2]); if (CIRC_IDS.has(n)) { CIRCUIT.dirty = true; break; } }
    this.lcache.clear();
  },
  damage(n, src) {
    const p = this.p; if (this.creative || !p.alive || n <= 0) return;
    if (p.hurtT > 0.35 && src !== 'starved' && src !== 'drowned') return;
    p.hp -= n; p.hurtT = 0.5; AUD.hurt(); this.shake = Math.max(this.shake, 0.15); p.exh += 0.1;
    if (p.hp <= 0) this.die(src);
  },
  die(src) {
    const p = this.p; p.alive = false; p.hp = 0; STATS.deaths++; this.saveStats();
    for (let i = 0; i < 36; i++) { const s = INV.s[i]; if (s) ENTS.dropItem(p.x, p.y + 1, p.z, s.id, s.n, s.data, [(Math.random() - 0.5) * 6, 4, (Math.random() - 0.5) * 6]); INV.s[i] = null; }
    ENTS.xp(p.x, p.y + 1, p.z, Math.min(100, p.lvl * 7)); p.lvl = 0; p.xp = 0; INV.ver++;
    const causes = { fell: 'fell from a high place', lava: 'tried to swim in lava', drowned: 'drowned', starved: 'starved', cactus: 'was pricked to death', explosion: 'blew up', arrow: 'was shot by a Bonehunter', void: 'fell into the void', lightning: 'was struck by lightning', fizzler: 'was blown up by a Fizzler' };
    $('deathCause').textContent = 'You ' + (causes[src] || ('were defeated by ' + (src || 'something'))) + '.';
    UI.close(); document.exitPointerLock && document.exitPointerLock(); $('death').classList.add('on');
  },
  respawn() {
    $('death').classList.remove('on');
    const p = this.p; p.hp = 20; p.food = 20; p.sat = 5; p.air = 10; p.alive = true; p.fly = false;
    if (this.dim.d !== DIM_OVER) this.enter(DIM_OVER, null); else { const s = this.world.spawn; p.x = s.x; p.y = s.y; p.z = s.z; p.vx = p.vy = p.vz = 0; p.fallY = p.y; }
    this.lockPointer();
  },
  addXp(v) { const p = this.p; p.xp += v; while (p.xp >= xpNeed(p.lvl)) { p.xp -= xpNeed(p.lvl); p.lvl++; if (p.lvl % 5 === 0) AUD.levelUp(); } },
  msg(t, s) { toast(t, s); },
  dayLight() { if (this.dim.d !== DIM_OVER) return this.dim.d === DIM_VOID ? 0.55 : 0.0; const s = Math.sin(this.time / 1200 * Math.PI * 2); return clamp(0.2 + s * 1.6, 0.18, 1) * (1 - this.weather.level * 0.35); },
  lightCached(x, y, z) { const k = (Math.floor(x) * 73856093) ^ (Math.floor(y) * 19349663) ^ (Math.floor(z) * 83492791); let v = this.lcache.get(k); if (!v) { v = lightAt(this.dim, x, y, z); this.lcache.set(k, v); if (this.lcache.size > 4000) this.lcache.clear(); } return v; },
  colCache(x, z) { const k = x * 65536 + z; let v = this.ccache.get(k); if (!v) { if (!this.dim.chunks.get(ckey(x >> 4, z >> 4))) return null; const c = this.dim.gen.column(x, z); let top = 0; for (let y = CH - 1; y > 0; y--) { const id = this.dim.get(x, y, z); if (id && id !== B.tallgrass && id !== B.snow_layer) { top = y + 1; break; } } v = { biome: c.biome, top }; this.ccache.set(k, v); if (this.ccache.size > 3000) this.ccache.clear(); } return v; },
  lockPointer() { if (!this.running || UI.open || !this.p.alive || TOUCH.on) return; const c = GL.cv; try { const r = c.requestPointerLock && c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} },

  /* ---------- saving: only the changes from the generated world are stored ---------- */
  saveSoon() { this.saveT = Math.min(this.saveT, 1); },
  saveStats() { try { const all = JSON.parse(localStorage.getItem('bc.stats') || '{}'); all.mined = (all.mined || 0) + STATS.mined; all.placed = (all.placed || 0) + STATS.placed; all.mobs = (all.mobs || 0) + STATS.mobs; all.deaths = (all.deaths || 0) + STATS.deaths; all.boss = Math.max(all.boss || 0, STATS.boss); all.worlds = this.list().length; localStorage.setItem('bc.stats', JSON.stringify(all)); STATS.mined = STATS.placed = STATS.mobs = STATS.deaths = 0; } catch (e) {} },
  save() {
    if (!this.world) return;
    if (this.world.mp) { if (NET.on) NET.send({ t: 'pdata', pdata: NET.pdata() }); return; }   // joined worlds are saved by their host / the server
    for (const dim of this.dims) if (dim) for (const k of [...dim.pending.keys(), ...dim.snap.keys()]) { const [cx, cz] = k.split(',').map(Number); const c = dim.chunkAt(cx, cz, true); if (dim !== this.dim) dim.chunks.delete(k); }
    const w = this.world, p = this.p, out = { v: 1, world: w, time: this.time, weather: { rain: this.weather.rain, storm: this.weather.storm, t: this.weather.t },
      player: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, hp: p.hp, food: p.food, sat: p.sat, xp: p.xp, lvl: p.lvl, dim: this.dim.d, fly: p.fly }, inv: INV.s, sel: INV.sel, dims: {} };
    if (BOSS.wyrm) w.wyrmHp = BOSS.wyrm.hp;
    for (const dim of this.dims) {
      if (!dim) continue;
      const ed = {};
      for (const [k, b] of dim.edits) { const [cx, cz] = k.split(',').map(Number); ed[k] = rleDiff(dim.gen.chunk(cx, cz), b); }
      out.dims[dim.d] = { edits: ed, meta: [...dim.meta.entries()], circ: dim.circ ? [...dim.circ] : [] };
    }
    try { localStorage.setItem('bc.w.' + w.id, JSON.stringify(out)); const l = this.list(), e = l.find(x => x.id === w.id); if (e) { e.played = Date.now(); e.name = w.name; this.setList(l); } }
    catch (err) { toast('⚠ Not enough browser storage to save this world. Try deleting old worlds.'); }
    this.saveStats(); Bluu.report();
  },
  load(id) {
    let d; try { d = JSON.parse(localStorage.getItem('bc.w.' + id)); } catch (e) { d = null; }
    if (!d) { toast('That world could not be loaded.'); return false; }
    this.world = d.world; this.world.portals = this.world.portals || {};
    // worlds saved before structures existed keep their explored chunks exactly as they were
    if (!this.world.sv) { this.world.legacy = {}; for (const k in d.dims) if (d.dims[k]) this.world.legacy[k] = Object.keys(d.dims[k].edits || {}); this.world.sv = 1; } this.dims = []; this.time = d.time || 0;
    this.weather = { rain: !!d.weather.rain, storm: !!d.weather.storm, level: d.weather.rain ? 1 : 0, t: d.weather.t || 200, flash: 0, bolt: null };
    for (const k in d.dims) {
      const dim = this.dimension(+k), dd = d.dims[k];
      if (!dd) continue;
      for (const ck in dd.edits) { const [cx, cz] = ck.split(',').map(Number); dim.edits.set(ck, rleApply(dim.gen.chunk(cx, cz), dd.edits[ck])); }
      dim.meta = new Map(dd.meta || []); dim.circ = new Set(dd.circ || []);
    }
    INV.s = (d.inv || []).concat(new Array(36).fill(null)).slice(0, 36); INV.sel = d.sel || 0; INV.ver++;
    const pp = d.player; this.p = null; this.enter(pp.dim || 0, { x: pp.x, y: pp.y, z: pp.z });
    Object.assign(this.p, { yaw: pp.yaw || 0, pitch: pp.pitch || 0, hp: pp.hp == null ? 20 : pp.hp, food: pp.food == null ? 20 : pp.food, sat: pp.sat || 5, xp: pp.xp || 0, lvl: pp.lvl || 0, fly: !!pp.fly });
    if (this.p.hp <= 0) { this.p.hp = 20; }
    const l = this.list(), e = l.find(x => x.id === id); if (e) { e.played = Date.now(); this.setList(l); }
    return true;
  },
};
function rleDiff(orig, b) {
  const bytes = []; let i = 0;
  while (i < b.length) { const v = b[i] === orig[i] ? 0 : b[i] + 1; let n = 1; while (i + n < b.length && n < 255 && (b[i + n] === orig[i + n] ? 0 : b[i + n] + 1) === v) n++; bytes.push(n, v); i += n; }
  let s = ''; for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode.apply(null, bytes.slice(k, k + 8192)); return btoa(s);
}
function rleApply(orig, str) {
  const s = atob(str), b = new Uint8Array(orig); let i = 0;
  for (let k = 0; k < s.length; k += 2) { const n = s.charCodeAt(k), v = s.charCodeAt(k + 1); if (v) b.fill(v - 1, i, i + n); i += n; }
  return b;
}

/* ---------- chunk streaming: generate, mesh, unload ---------- */
const R_ = { snap: false };
function streamChunks(budgetMs) {
  const dim = G.dim, p = G.p, pcx = Math.floor(p.x) >> 4, pcz = Math.floor(p.z) >> 4, rd = SET.rd, t0 = performance.now();
  // closest first
  const want = [];
  for (let dx = -rd - 1; dx <= rd + 1; dx++) for (let dz = -rd - 1; dz <= rd + 1; dz++) want.push([dx * dx + dz * dz, pcx + dx, pcz + dz, Math.max(Math.abs(dx), Math.abs(dz)) <= rd]);
  want.sort((a, b) => a[0] - b[0]);
  let gens = 0;
  for (const [, cx, cz] of want) { if (!dim.chunks.get(ckey(cx, cz))) { dim.chunkAt(cx, cz, true); gens++; if (gens >= 3 || performance.now() - t0 > budgetMs * 0.5) break; } }
  // mesh: urgent (player edits) first, then nearest dirty
  const meshable = (c) => { for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (!dim.chunks.get(ckey(c.cx + dx, c.cz + dz))) return false; return true; };
  let pending = 0;
  const urgent = [...dim.chunks.values()].filter(c => c.urgent && c.dirty);
  for (const c of urgent) if (meshable(c)) { GL.upload(c, meshChunk(dim, c.cx, c.cz)); c.dirty = c.urgent = false; }
  for (const [, cx, cz, inR] of want) {
    if (!inR) continue; const c = dim.chunks.get(ckey(cx, cz)); if (!c || !c.dirty) continue;
    if (performance.now() - t0 > budgetMs) { pending++; continue; }
    if (!meshable(c)) { pending++; continue; }
    GL.upload(c, meshChunk(dim, cx, cz)); c.dirty = false; c.urgent = false;
  }
  G.loadingLeft = pending;
  // unload far chunks (edits are kept in memory)
  for (const [k, c] of dim.chunks) if (Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz)) > rd + 3) { GL.freeChunk(c); dim.chunks.delete(k); }
}

/* ---------- sky colours for the time of day ---------- */
function environment() {
  const d = G.dim.d, t = G.time / 1200 * Math.PI * 2, sunY = Math.sin(t), rain = G.weather.level;
  const sun = [Math.cos(t), sunY, 0.25]; const sl = Math.hypot(...sun); sun[0] /= sl; sun[1] /= sl; sun[2] /= sl;
  const day = G.dayLight(), dk = clamp((sunY + 0.15) / 0.5, 0, 1), sunset = clamp(1 - Math.abs(sunY) / 0.3, 0, 1);
  let top = [lerp(0.01, 0.36, dk), lerp(0.02, 0.58, dk), lerp(0.06, 1.0, dk)], hor = [lerp(0.04, 0.66, dk), lerp(0.06, 0.8, dk), lerp(0.12, 1.0, dk)];
  hor = [lerp(hor[0], 0.98, sunset * 0.55), lerp(hor[1], 0.55, sunset * 0.45), lerp(hor[2], 0.35, sunset * 0.45)];
  const gray = (c, k) => c.map(v => lerp(v, (c[0] + c[1] + c[2]) / 3 * 0.75, k));
  top = gray(top, rain * 0.8); hor = gray(hor, rain * 0.8);
  let fog = hor.slice(), skyLight = [lerp(0.55, 1, dk), lerp(0.6, 1, dk), lerp(0.85, 1, dk)], amb = [0.035, 0.035, 0.045], stars = clamp(-sunY * 3, 0, 1) * (1 - rain);
  if (d === DIM_EMBER) { top = [0.12, 0.02, 0.02]; hor = fog = [0.24, 0.05, 0.03]; skyLight = [1, 1, 1]; amb = [0.46, 0.27, 0.22]; stars = 0; }
  if (d === DIM_VOID) { top = [0.04, 0.01, 0.07]; hor = fog = [0.06, 0.02, 0.1]; skyLight = [0.85, 0.75, 1]; amb = [0.2, 0.16, 0.26]; stars = 1; }
  const p = G.p; if (p.headLiquid === B.water) fog = [0.06, 0.15, 0.45]; if (p.headLiquid === B.lava) fog = [0.9, 0.35, 0.05];
  const far = SET.rd * 16, uw = p.headLiquid;
  return { sun, top, hor, fog, skyLight, day: d === DIM_OVER ? day : d === DIM_VOID ? 0.55 : 0, amb, stars, flash: G.weather.flash * 0.6, fogNear: uw ? 0 : d === DIM_EMBER ? far * 0.25 : far * 0.55, fogFar: uw === B.lava ? 3 : uw ? 18 : d === DIM_EMBER ? far * 0.8 : far - 2, clouds: SET.clouds && d === DIM_OVER ? dk * 0.8 + 0.2 : 0, rain };
}

/* ---------- drawing a frame ---------- */
function render(dt, titleCam) {
  const gl = GL.gl, p = G.p, env = environment(), w = GL.w, h = GL.h;
  let cx, cy, cz, yaw, pitch;
  if (titleCam) { cx = titleCam.x; cy = titleCam.y; cz = titleCam.z; yaw = titleCam.yaw; pitch = titleCam.pitch; }
  else {
    cx = p.x; cy = p.y + 1.62; cz = p.z; yaw = p.yaw; pitch = p.pitch;
    if (SET.bob && p.onGround) { cy += Math.abs(Math.sin(p.bob * 2)) * 0.06; }
    if (G.shake > 0) { yaw += (Math.random() - 0.5) * G.shake * 0.1; pitch += (Math.random() - 0.5) * G.shake * 0.1; }
    if (!p.alive) cy = p.y + 0.3;
  }
  const fov = (SET.fov + (p ? p.fov * 10 : 0) - (p && p.headLiquid ? 8 : 0)) * Math.PI / 180;
  const proj = M4.persp(fov, w / h, 0.06, 600), view = M4.view(cx, cy, cz, yaw, pitch), vp = M4.mul(proj, view);
  gl.clearColor(env.fog[0], env.fog[1], env.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  // sky
  const sky = GL.progs.sky; gl.useProgram(sky.p); gl.disable(gl.DEPTH_TEST);
  const viewR = M4.view(0, 0, 0, yaw, pitch); const inv = invert4(M4.mul(proj, viewR));
  gl.uniformMatrix4fv(sky.u.uInv, false, inv); gl.uniform3fv(sky.u.uSun, env.sun); gl.uniform3fv(sky.u.uTop, env.top); gl.uniform3fv(sky.u.uHor, env.hor);
  gl.uniform1f(sky.u.uStars, env.stars); gl.uniform1f(sky.u.uTime, G.time); gl.uniform1f(sky.u.uClouds, env.clouds); gl.uniform1f(sky.u.uDim, G.dim.d); gl.uniform3fv(sky.u.uFog, env.fog); gl.uniform1f(sky.u.uRain, env.rain);
  gl.bindVertexArray(GL.skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  // chunks (skip ones behind you)
  const ch = GL.progs.chunk; gl.useProgram(ch.p); GL.setCommon(ch, env);
  gl.uniformMatrix4fv(ch.u.uVP, false, vp); gl.uniform3f(ch.u.uCam, cx, cy, cz); gl.uniform1f(ch.u.uTime, performance.now() / 1000); gl.uniform1f(ch.u.uAlpha, 1);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, GL.atlas); gl.uniform1i(ch.u.uTex, 0);
  const fx = -Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(yaw) * Math.cos(pitch), cosH = Math.cos(fov * 0.5 * Math.max(1, w / h)) - 0.25;
  const vis = [];
  for (const c of G.dim.chunks.values()) {
    if (!c.mesh) continue;
    const mx = c.cx * 16 + 8 - cx, mz = c.cz * 16 + 8 - cz, md = Math.hypot(mx, mz);
    if (md > 24) { const dot = (mx * fx + mz * fz) / md / (Math.hypot(fx, fz) || 1); if (dot < cosH - 0.35 && Math.abs(fy) < 0.75) continue; }
    vis.push([md, c]);
  }
  for (const [, c] of vis) if (c.mesh.o) { gl.bindVertexArray(c.mesh.o.vao); gl.drawElements(gl.TRIANGLES, c.mesh.o.n, gl.UNSIGNED_INT, 0); }
  // entities, particles, weather
  const bt = G.bt; bt.reset();
  const cam = { rx: Math.cos(yaw), ry: 0, rz: -Math.sin(yaw), ux: Math.sin(yaw) * Math.sin(pitch), uy: Math.cos(pitch), uz: Math.cos(yaw) * Math.sin(pitch) };
  if (!titleCam) {
    for (const e of ENTS.list) {
      if (e.kind === 'mob') drawMob(bt, e);
      else if (e.kind === 'item') { const L = G.lightCached(e.x, e.y + 0.2, e.z), s = 0.14, bob = Math.sin(e.t * 3) * 0.08 + 0.2, spin = e.t * 1.6; const m = MAT.chain(MAT.t(e.x, e.y + bob, e.z), MAT.ry(spin)); if (e.id < 256 && !['cross', 'torch', 'flat', 'lever', 'button'].includes(BLOCKS[e.id].kind)) bt.box(m, -s, -s, -s, s, s, s, [1, 1, 1], L, [0, 1, 2, 3, 4, 5].map(f => faceTex(e.id, f, 4))); else if (e.id < 256) bt.box(m, -0.2, -0.2, -0.01, 0.2, 0.2, 0.01, [1, 1, 1], L, faceTex(e.id, 4, 4)); else { const v = itemVoxels(e.id), k = 0.026; const mm = MAT.mul(m, MAT.t(-8 * k, -6 * k, 0)); for (const q of v) bt.box(mm, q[0] * k, q[1] * k, -k / 2, (q[0] + 1) * k, (q[1] + 1) * k, k / 2, [q[2], q[3], q[4]], L); } }
      else if (e.kind === 'xp') bt.sprite(e.x, e.y + 0.15 + Math.sin(e.t * 5) * 0.05, e.z, 0.3, texOf('xp'), [1, 1, 1, 1], [2, 0], cam);
      else if (e.kind === 'tnt') { const flash = Math.floor(e.fuse * 6) % 2 ? 1.6 : 1, sc = 1 + Math.max(0, 0.4 - e.fuse) * 0.4, L = G.lightCached(e.x, e.y + 0.5, e.z); bt.box(MAT.chain(MAT.t(e.x, e.y + 0.49, e.z), MAT.s(sc, sc, sc)), -0.49, -0.49, -0.49, 0.49, 0.49, 0.49, [flash, flash, flash], L, [0, 1, 2, 3, 4, 5].map(f => faceTex(B.tnt, f))); }
      else if (e.kind === 'arrow') { const sp = Math.hypot(e.vx, e.vy, e.vz) || 1, L = G.lightCached(e.x, e.y, e.z); bt.beam([e.x, e.y, e.z], [e.x - e.vx / sp * 0.6, e.y - e.vy / sp * 0.6, e.z - e.vz / sp * 0.6], 0.03, [0.6, 0.45, 0.3, 1], L); }
      else if (e.kind === 'fireball' || e.kind === 'voidball') { const c = e.kind === 'voidball' ? [0.7, 0.3, 1] : [1, 0.55, 0.15]; bt.box(MAT.chain(MAT.t(e.x, e.y, e.z), MAT.ry(e.age * 5), MAT.rx(e.age * 3)), -0.3, -0.3, -0.3, 0.3, 0.3, 0.3, c, [2, 0]); }
    }
    BOSS.draw(bt);
    if (NET.on) { for (const rp of NET.players.values()) if (rp.dim === G.dim.d && rp.ty !== -999) drawRemotePlayer(bt, rp); for (const r of NET.rmobs.values()) drawMob(bt, r); }
    // crack overlay + selection box
    const hh = MINE.hit;
    if (hh && p.alive && !UI.open) {
      if (MINE.t > 0 && MINE.need < Infinity && !G.creative) { const st = Math.min(9, Math.floor(MINE.t / MINE.need * 10)); const e2 = 0.003; bt.box(MAT.t(hh.x, hh.y, hh.z), -e2, -e2, -e2, 1 + e2, 1 + e2, 1 + e2, [1, 1, 1], [2, 0], texOf('crack' + st), 0.9); }
      const sh = shapeOf(G.dim, hh.x, hh.y, hh.z, hh.id) || [0, 0, 0, 1, 1, 1], o = 0.002, t2 = 0.008;
      const X0 = hh.x + sh[0] - o, Y0 = hh.y + sh[1] - o, Z0 = hh.z + sh[2] - o, X1 = hh.x + sh[3] + o, Y1 = hh.y + sh[4] + o, Z1 = hh.z + sh[5] + o;
      const edges = [[[X0, Y0, Z0], [X1, Y0, Z0]], [[X0, Y1, Z0], [X1, Y1, Z0]], [[X0, Y0, Z1], [X1, Y0, Z1]], [[X0, Y1, Z1], [X1, Y1, Z1]], [[X0, Y0, Z0], [X0, Y1, Z0]], [[X1, Y0, Z0], [X1, Y1, Z0]], [[X0, Y0, Z1], [X0, Y1, Z1]], [[X1, Y0, Z1], [X1, Y1, Z1]], [[X0, Y0, Z0], [X0, Y0, Z1]], [[X1, Y0, Z0], [X1, Y0, Z1]], [[X0, Y1, Z0], [X0, Y1, Z1]], [[X1, Y1, Z0], [X1, Y1, Z1]]];
      for (const [a, b] of edges) bt.beam(a, b, t2, [0.05, 0.05, 0.05, 0.9], [2, 0]);
    }
  }
  FX.draw(bt, cam); WEATHER.draw(bt, cam);
  const en = GL.progs.ent; gl.useProgram(en.p); GL.setCommon(en, env); gl.uniformMatrix4fv(en.u.uVP, false, vp); gl.uniform3f(en.u.uCam, cx, cy, cz); gl.uniform1i(en.u.uTex, 0);
  gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  bt.draw();
  // see-through blocks (water, ice, portals) far to near
  gl.useProgram(ch.p); gl.uniform1f(ch.u.uAlpha, 0.8); gl.depthMask(false);
  vis.sort((a, b) => b[0] - a[0]);
  for (const [, c] of vis) if (c.mesh.t) { gl.bindVertexArray(c.mesh.t.vao); gl.drawElements(gl.TRIANGLES, c.mesh.t.n, gl.UNSIGNED_INT, 0); }
  gl.depthMask(true); gl.disable(gl.BLEND);
  // your hand, drawn last on top of everything
  if (!titleCam && p.alive && !G.thirdPerson) {
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const hb = G.hb; hb.reset(); drawHand(hb);
    const hp = M4.persp(70 * Math.PI / 180, w / h, 0.01, 10);
    gl.useProgram(en.p); GL.setCommon(en, Object.assign({}, env, { fogNear: 100, fogFar: 200 })); gl.uniformMatrix4fv(en.u.uVP, false, hp); gl.uniform3f(en.u.uCam, 0, 0, 0);
    gl.enable(gl.BLEND); hb.draw(); gl.disable(gl.BLEND);
  }
  gl.enable(gl.CULL_FACE);
  if (!titleCam) TAGS.update(vp);
  return env;
}
function invert4(m) {
  const inv = new Float32Array(16), a = m;
  inv[0] = a[5] * a[10] * a[15] - a[5] * a[11] * a[14] - a[9] * a[6] * a[15] + a[9] * a[7] * a[14] + a[13] * a[6] * a[11] - a[13] * a[7] * a[10];
  inv[4] = -a[4] * a[10] * a[15] + a[4] * a[11] * a[14] + a[8] * a[6] * a[15] - a[8] * a[7] * a[14] - a[12] * a[6] * a[11] + a[12] * a[7] * a[10];
  inv[8] = a[4] * a[9] * a[15] - a[4] * a[11] * a[13] - a[8] * a[5] * a[15] + a[8] * a[7] * a[13] + a[12] * a[5] * a[11] - a[12] * a[7] * a[9];
  inv[12] = -a[4] * a[9] * a[14] + a[4] * a[10] * a[13] + a[8] * a[5] * a[14] - a[8] * a[6] * a[13] - a[12] * a[5] * a[10] + a[12] * a[6] * a[9];
  inv[1] = -a[1] * a[10] * a[15] + a[1] * a[11] * a[14] + a[9] * a[2] * a[15] - a[9] * a[3] * a[14] - a[13] * a[2] * a[11] + a[13] * a[3] * a[10];
  inv[5] = a[0] * a[10] * a[15] - a[0] * a[11] * a[14] - a[8] * a[2] * a[15] + a[8] * a[3] * a[14] + a[12] * a[2] * a[11] - a[12] * a[3] * a[10];
  inv[9] = -a[0] * a[9] * a[15] + a[0] * a[11] * a[13] + a[8] * a[1] * a[15] - a[8] * a[3] * a[13] - a[12] * a[1] * a[11] + a[12] * a[3] * a[9];
  inv[13] = a[0] * a[9] * a[14] - a[0] * a[10] * a[13] - a[8] * a[1] * a[14] + a[8] * a[2] * a[13] + a[12] * a[1] * a[10] - a[12] * a[2] * a[9];
  inv[2] = a[1] * a[6] * a[15] - a[1] * a[7] * a[14] - a[5] * a[2] * a[15] + a[5] * a[3] * a[14] + a[13] * a[2] * a[7] - a[13] * a[3] * a[6];
  inv[6] = -a[0] * a[6] * a[15] + a[0] * a[7] * a[14] + a[4] * a[2] * a[15] - a[4] * a[3] * a[14] - a[12] * a[2] * a[7] + a[12] * a[3] * a[6];
  inv[10] = a[0] * a[5] * a[15] - a[0] * a[7] * a[13] - a[4] * a[1] * a[15] + a[4] * a[3] * a[13] + a[12] * a[1] * a[7] - a[12] * a[3] * a[5];
  inv[14] = -a[0] * a[5] * a[14] + a[0] * a[6] * a[13] + a[4] * a[1] * a[14] - a[4] * a[2] * a[13] - a[12] * a[1] * a[6] + a[12] * a[2] * a[5];
  inv[3] = -a[1] * a[6] * a[11] + a[1] * a[7] * a[10] + a[5] * a[2] * a[11] - a[5] * a[3] * a[10] - a[9] * a[2] * a[7] + a[9] * a[3] * a[6];
  inv[7] = a[0] * a[6] * a[11] - a[0] * a[7] * a[10] - a[4] * a[2] * a[11] + a[4] * a[3] * a[10] + a[8] * a[2] * a[7] - a[8] * a[3] * a[6];
  inv[11] = -a[0] * a[5] * a[11] + a[0] * a[7] * a[9] + a[4] * a[1] * a[11] - a[4] * a[3] * a[9] - a[8] * a[1] * a[7] + a[8] * a[3] * a[5];
  inv[15] = a[0] * a[5] * a[10] - a[0] * a[6] * a[9] - a[4] * a[1] * a[10] + a[4] * a[2] * a[9] + a[8] * a[1] * a[6] - a[8] * a[2] * a[5];
  let det = a[0] * inv[0] + a[1] * inv[4] + a[2] * inv[8] + a[3] * inv[12]; det = 1 / det;
  for (let i = 0; i < 16; i++) inv[i] *= det; return inv;
}

/* ---------- the game tick ---------- */
function gameTick(dt) {
  if (!G.p) return;
  if (G.paused && !NET.on) return;
  G.time = (G.time + dt) % 1200;
  P_.tick(dt); playerTickActions(dt);
  tickEntities(dt); spawnTick(dt); CIRCUIT.tick(dt); tickFurnaces(dt); BOSS.tick(dt); WEATHER.tick(dt); FX.update(dt);
  G.p.swing = Math.max(0, G.p.swing - dt); G.shake = Math.max(0, G.shake - dt);
  AUD.ambient(dt); AUD.musicTick(dt); NET.tick(dt);
  G.saveT -= dt; if (G.saveT <= 0) { G.saveT = 30; G.save(); }
}

/* ---------- debug overlay (F3) ---------- */
function debugText(env) {
  const p = G.p, c = G.dim.gen.column(Math.floor(p.x), Math.floor(p.z)), h = MINE.hit, [s, b] = lightAt(G.dim, p.x, p.y + 1, p.z);
  const hrs = Math.floor((G.time / 1200 * 24 + 6) % 24), mins = Math.floor((G.time / 1200 * 24 * 60) % 60);
  return ['Bluucraft · ' + G.fps + ' fps', 'XYZ: ' + p.x.toFixed(2) + ' / ' + p.y.toFixed(2) + ' / ' + p.z.toFixed(2), 'Chunk: ' + (Math.floor(p.x) >> 4) + ', ' + (Math.floor(p.z) >> 4) + ' · loaded ' + G.dim.chunks.size + (G.loadingLeft ? ' · building ' + G.loadingLeft : ''),
    'Dimension: ' + DIM_NAMES[G.dim.d] + (G.dim.d === DIM_OVER ? ' · Biome: ' + BIOMES[c.biome] : ''), 'Facing: ' + ['north', 'west', 'south', 'east'][((Math.round(p.yaw / (Math.PI / 2)) % 4) + 4) % 4], 'Light: sky ' + s + ' · block ' + b + ' · time ' + String(hrs).padStart(2, '0') + ':' + String(mins).padStart(2, '0'),
    'Weather: ' + (G.weather.storm ? 'thunderstorm' : G.weather.rain ? 'rain' : 'clear'), 'Targeted block: ' + (h ? BLOCKS[h.id].name + ' @ ' + h.x + ', ' + h.y + ', ' + h.z : 'none'), 'Entities: ' + ENTS.list.length + ' · particles ' + FX.list.length, 'Seed: ' + G.world.seed].join('\n');
}
