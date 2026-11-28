/* ============================================================
   JUKE RUSH CORE: maps, movement, tagging, the round, bots.
   Used by the Bluu server (juke.js) and by the page for offline practice.
   Units are "studs": a player is about 5 tall. x = across the arena, z = along it (0 = start, len = safe zone).
   ============================================================ */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.JR = f(); })(this, function () {
  const TICK = 1 / 30, ROUND = 90, HEAD = 3, VOTE = 15, PODIUM = 7, DOWN_T = 6, REVIVE_T = 2.5, R = 1.3, H = 5;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; s ^= s >>> 12; return (s >>> 0) / 4294967296; }; }

  /* ---------- shop: abilities, consumables, looks ---------- */
  const ABIL = {
    wall:   { role: 'runner', name: 'Pop-up Wall', price: 400, cd: 8, desc: 'A wall pops up behind you for 5 seconds.' },
    decoy:  { role: 'runner', name: 'Decoy Buddy', price: 700, cd: 12, desc: 'A copy of you sprints ahead for 6 seconds.' },
    cloak:  { role: 'runner', name: 'Fade Cloak', price: 1000, cd: 25, desc: 'Turn almost invisible for 4 seconds.' },
    rocket: { role: 'chaser', name: 'Rocket Shoes', price: 850, cd: 10, desc: 'Blast forward at high speed for 2 seconds.' },
    reach:  { role: 'chaser', name: 'Long Reach', price: 900, cd: 12, desc: 'Your bop bat reaches twice as far for 5 seconds.' },
    hook:   { role: 'chaser', name: 'Grapple Hook', price: 1200, cd: 14, desc: 'Fire a hook 15 studs ahead that pulls a runner 6 studs closer.' },
  };
  const CONSUM = { adren: { name: 'Adrenaline', price: 60, desc: '+20% speed and sharper turns for 5 seconds.' }, rescue: { name: 'Rescue Kit', price: 150, desc: 'Get back up instantly when you are downed.' } };
  const COSTUMES = { dino: { name: 'Foam Dino', price: 0 }, shark: { name: 'Big Shark', price: 600 }, alien: { name: 'Neon Alien', price: 900 }, yeti: { name: 'Fluffy Yeti', price: 1200 } };
  const TRAILS = { none: { name: 'No trail', price: 0 }, snow: { name: 'Snowflakes', price: 300 }, ember: { name: 'Ember Sparks', price: 500 }, rainbow: { name: 'Rainbow', price: 800 } };
  const SOUNDS = { bonk: { name: 'Cartoon Bonk', price: 0 }, boom: { name: 'Big Boom', price: 250 }, horn: { name: 'Air Horn', price: 400 } };
  const TITLES = [[1, 'Rookie Runner'], [5, 'Valley Sprinter'], [10, 'Swift Dodger'], [20, 'Ankle Breaker'], [30, 'Shadow Step'], [40, 'Untouchable'], [50, 'Grand Juke Master']];
  const titleOf = (lvl) => { let t = TITLES[0][1]; for (const [l, n] of TITLES) if (lvl >= l) t = n; return t; };
  const xpNeed = (lvl) => 100 + lvl * 40;
  const QUESTS = [{ id: 'survive', name: 'Survive 3 rounds as a runner', goal: 3, gems: 120 }, { id: 'ankle', name: 'Land 5 Ankle Breakers', goal: 5, gems: 150 }, { id: 'revive', name: 'Revive 2 downed teammates', goal: 2, gems: 100 }, { id: 'tags', name: 'Tag 6 runners', goal: 6, gems: 120 }, { id: 'coins', name: 'Collect 60 coins in rounds', goal: 60, gems: 80 }];
  const STREAK = (n) => n >= 4 ? 2 : n === 3 ? 1.5 : n === 2 ? 1.25 : 1;
  const BOT_NAMES = ['Zippy', 'Swerve', 'Dodgeball', 'Quickstep', 'Noodle', 'Turbo', 'Skidmark', 'Blink', 'Pivot', 'Scramble', 'Juker', 'Slider', 'Fumble', 'Hopper', 'Wiggles', 'Dash'];

  /* ---------- the 3 maps (built from boxes) ---------- */
  const MAPS = { frost: 'Frost Canyon', suburb: 'Suburbia Street', neon: 'Neon Tunnel' };
  function buildMap(id) {
    const r = rng({ frost: 11, suburb: 22, neon: 33 }[id] || 1), boxes = [], deco = [], lasers = [], pads = [], coinSpots = [];
    const L = id === 'suburb' ? 340 : id === 'neon' ? 300 : 320, W = id === 'neon' ? 56 : 80, hw = W / 2;
    const box = (x0, y0, z0, x1, y1, z1, kind, col, extra) => { const b = Object.assign({ x0: Math.min(x0, x1), y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1, z1: Math.max(z0, z1), kind, col }, extra || {}); boxes.push(b); return b; };
    const clear = (x, z, rad) => Math.abs(z) < 16 || z > L - 18 || boxes.some(b => x > b.x0 - rad && x < b.x1 + rad && z > b.z0 - rad && z < b.z1 + rad);
    // side walls (tall, solid)
    const wallCol = id === 'frost' ? '#cfe3f2' : id === 'suburb' ? '#e8e0cc' : '#14102a';
    box(-hw - 6, 0, -10, -hw, 24, L + 14, 'wall', wallCol); box(hw, 0, -10, hw + 6, 24, L + 14, 'wall', wallCol);
    box(-hw, 0, -10, hw, 24, -4, 'wall', wallCol); box(-hw, 0, L + 8, hw, 24, L + 14, 'wall', wallCol);
    if (id === 'frost') {
      for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * (W - 12), z = 22 + r() * (L - 50), s = 2.5 + r() * 4; if (clear(x, z, s + 3)) continue; box(x - s, 0, z - s, x + s, s * 1.4 + r() * 2, z + s, 'rock', '#8a96a6'); }
      for (let i = 0; i < 16; i++) { const x = (r() - 0.5) * (W - 10), z = 24 + r() * (L - 54), w = 4 + r() * 6; if (clear(x, z, w + 2)) continue; box(x - w, 0, z - 1.5, x + w, 2.4, z + 1.5, 'low', '#f4f8fb'); }
      for (let i = 0; i < 14; i++) { const x = (r() - 0.5) * (W - 8), z = 20 + r() * (L - 40); if (clear(x, z, 2)) continue; deco.push({ k: 'crystal', x, z, s: 1 + r() * 1.5 }); }
      for (let i = 0; i < 40; i++) deco.push({ k: 'pine', x: (r() < 0.5 ? -1 : 1) * (hw + 4 + r() * 10), z: r() * L, s: 0.8 + r() * 0.8 });
    } else if (id === 'suburb') {
      // houses along both sides, cars, fences, trash cans
      for (let z = 10; z < L - 10; z += 22) for (const side of [-1, 1]) deco.push({ k: 'house', x: side * (hw + 9), z: z + r() * 4, s: 1, c: ['#d98c6a', '#9ab7d6', '#e8d27a', '#a8c98a', '#d6a6c9'][(r() * 5) | 0] });
      for (let i = 0; i < 14; i++) { const z = 26 + i * ((L - 60) / 14) + r() * 6, x = (r() < 0.5 ? -1 : 1) * (6 + r() * (hw - 14)); if (clear(x, z, 3)) continue; const col = ['#d23a3a', '#3a6ad2', '#f2f2f2', '#2a2a2a', '#e8c23a'][(r() * 5) | 0]; box(x - 3, 0, z - 6, x + 3, 4.2, z + 6, 'car', col); }
      for (let i = 0; i < 12; i++) { const z = 30 + r() * (L - 70), x = (r() - 0.5) * (W - 16), w = 6 + r() * 8; if (clear(x, z, 3)) continue; box(x - w, 0, z - 0.4, x + w, 2.6, z + 0.4, 'low', '#ffffff', { fence: 1 }); }
      for (let i = 0; i < 18; i++) { const z = 20 + r() * (L - 50), x = (r() - 0.5) * (W - 10); if (clear(x, z, 2)) continue; box(x - 1.2, 0, z - 1.2, x + 1.2, 2.8, z + 1.2, 'low', '#4f6f4a', { can: 1 }); }
    } else {
      // neon tunnel: pillars, laser gates that slide sideways, boost pads
      for (let z = 30; z < L - 30; z += 34) {
        const gap = (r() - 0.5) * (W - 20); for (const side of [-1, 1]) { const x = gap + side * (8 + r() * 4); box(x - 2, 0, z - 2, x + 2, 24, z + 2, 'pillar', '#2a1f55'); }
        lasers.push({ z: z + 14, w: 16 + r() * 8, period: 3 + r() * 2.5, phase: r() * 6.28 });
      }
      for (let i = 0; i < 9; i++) { const z = 22 + i * ((L - 60) / 9) + r() * 6, x = (r() - 0.5) * (W - 16); pads.push({ x, z, w: 3, d: 4 }); }
      for (let i = 0; i < 10; i++) { const z = 40 + r() * (L - 80), x = (r() - 0.5) * (W - 14), w = 3 + r() * 5; if (clear(x, z, 3)) continue; box(x - w, 0, z - 1, x + w, 2.2, z + 1, 'low', '#3df0ff', { glow: 1 }); }
    }
    for (let i = 0; i < 70; i++) { const x = (r() - 0.5) * (W - 8), z = 16 + r() * (L - 40); if (boxes.some(b => b.kind !== 'wall' && x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1)) continue; coinSpots.push([x, z, r() < 0.12 ? 6 : 1]); }
    return { id, name: MAPS[id], L, W, boxes, deco, lasers, pads, coinSpots, ice: id === 'frost', safeZ: L - 14 };
  }
  const laserX = (l, t) => Math.sin(t * 6.283 / l.period + l.phase);

  /* ---------- movement (the same code runs in your browser and for bots on the server) ---------- */
  function newBody(id, name, bot) { return { id, name, bot: !!bot, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, role: 'lobby', ground: true, jukeCd: 0, jukeT: 0, jukeAt: -9, jukeDir: 0, brakeCd: 0, brakeAt: -9, plant: 0, lungeCd: 0, lungeT: 0, recover: 0, abilCd: 0, cloak: 0, rocket: 0, reach: 0, adren: 0, slow: 0, boost: 0, downT: 0, reviveT: 0, hero: false, coins: 0, tags: 0, escape: 0, ankles: 0, revives: 0, stun: 0, telegraph: 0, look: null }; }
  // what limits speed right now
  function maxSpeed(b) {
    if (b.role === 'downed' || b.role === 'spec' || b.stun > 0) return 0;
    let s = b.role === 'chaser' ? 18.5 : 17.5;
    if (b.adren > 0) s *= 1.2; if (b.recover > 0) s *= 0.5; if (b.slow > 0) s *= 0.5;
    return s;
  }
  // inp: { mx, mz } world-space move direction (length 0..1), yaw (facing), juke/brake/lunge (pressed this step), strafe (-1/0/1)
  function step(b, inp, dt, map, t, wind) {
    for (const k of ['jukeCd', 'brakeCd', 'plant', 'lungeCd', 'lungeT', 'recover', 'abilCd', 'cloak', 'rocket', 'reach', 'adren', 'slow', 'boost', 'stun', 'telegraph', 'jukeT']) if (b[k] > 0) b[k] = Math.max(0, b[k] - dt);
    if (b.role === 'downed' || b.role === 'spec') { b.vx = b.vz = 0; return null; }
    let ev = null;
    if (inp.yaw != null) b.yaw = inp.yaw;
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
    // instant stop
    if (inp.brake && b.brakeCd <= 0 && b.role !== 'lobby_') { b.vx = 0; b.vz = 0; b.plant = 0.22; b.brakeCd = 1; b.brakeAt = t; ev = 'brake'; }
    // juke: a quick sideways burst
    if (inp.juke && b.role !== 'chaser' && b.jukeCd <= 0) {
      const s = inp.strafe || b.jukeDir || 1, rx = Math.cos(b.yaw) * s, rz = -Math.sin(b.yaw) * s;
      const along = b.vx * fx + b.vz * fz;
      b.vx = rx * 30 + fx * Math.max(0, along) * 0.6; b.vz = rz * 30 + fz * Math.max(0, along) * 0.6;
      b.jukeCd = 2.5; b.jukeT = 0.3; b.jukeAt = t; b.jukeDir = s; ev = 'juke';
    }
    // chaser lunge
    if (inp.lunge && b.role === 'chaser' && b.lungeCd <= 0 && b.recover <= 0) { b.lungeT = 0.3; b.lungeCd = 1.3; b.lungeHit = false; b.vx = fx * 34; b.vz = fz * 34; ev = 'lunge'; }
    const wasLunge = b.lungeT > 0;
    // run with momentum: speed builds up, turning around takes effort (ice is slippery)
    const ice = map && map.ice ? 1 : 0;
    if (b.rocket > 0) { b.vx = fx * 36; b.vz = fz * 36; }
    else if (b.lungeT <= 0 && b.jukeT <= 0.12 && b.boost <= 0) {
      const ms = maxSpeed(b), tx = inp.mx * ms, tz = inp.mz * ms, has = Math.hypot(inp.mx, inp.mz) > 0.05;
      const sharp = b.adren > 0 ? 1.5 : 1;
      let acc = (ice ? 15 : 30) * sharp;
      if (has && b.vx * tx + b.vz * tz < 0) acc = (ice ? 20 : 48) * sharp;       // reversing
      if (!has) acc = ice ? 7 : 34;
      if (b.plant > 0) acc = 0;
      const dx = tx - b.vx, dz = tz - b.vz, dl = Math.hypot(dx, dz), stepA = acc * dt;
      if (dl <= stepA) { b.vx = tx; b.vz = tz; } else { b.vx += dx / dl * stepA; b.vz += dz / dl * stepA; }
    }
    if (wind) { b.vx += wind * dt * 9; }
    // laser gates slow you, boost pads launch you
    if (map) {
      for (const l of map.lasers) { const cx = laserX(l, t) * (map.W / 2 - l.w / 2); if (Math.abs(b.z - l.z) < 1.2 && Math.abs(b.x - cx) < l.w / 2 && b.y < 4) { if (b.slow <= 0) ev = ev || 'laser'; b.slow = 1.5; } }
      for (const p of map.pads) if (Math.abs(b.x - p.x) < p.w && Math.abs(b.z - p.z) < p.d && b.boost <= 0 && b.role !== 'lobby') { b.boost = 0.55; b.vz = (b.role === 'chaser' && b.vz < 0 ? -1 : 1) * 34; ev = ev || 'boost'; }
    }
    // gravity and moving with collisions
    b.vy -= 50 * dt;
    move(b, dt, map);
    if (wasLunge && b.lungeT <= 0 && !b.lungeHit) { b.recover = 0.6; ev = ev || 'miss'; }
    return ev;
  }
  function move(b, dt, map) {
    let nx = b.x + b.vx * dt, nz = b.z + b.vz * dt, ny = b.y + b.vy * dt;
    let ground = 0;
    if (map) for (const o of map.boxes) {
      if (nx + R <= o.x0 || nx - R >= o.x1 || nz + R <= o.z0 || nz - R >= o.z1) continue;
      if (b.y >= o.y1 - 0.4) { ground = Math.max(ground, o.y1); continue; }              // standing on top
      if (o.y1 - b.y <= 3.4 && o.kind !== 'wall' && o.kind !== 'pillar' && Math.hypot(b.vx, b.vz) > 4) { if (b.ground) { b.vy = 15; ny = b.y + b.vy * dt; } ground = Math.max(ground, b.y); continue; }   // hop over low things
      // push out the short way
      const px = Math.min(nx + R - o.x0, o.x1 - (nx - R)), pz = Math.min(nz + R - o.z0, o.z1 - (nz - R));
      if (px < pz) { nx = nx < (o.x0 + o.x1) / 2 ? o.x0 - R : o.x1 + R; b.vx = 0; } else { nz = nz < (o.z0 + o.z1) / 2 ? o.z0 - R : o.z1 + R; b.vz = 0; }
    }
    if (map && map.walls) for (const o of map.walls) {   // pop-up walls block only chasers
      if (b.role !== 'chaser') continue;
      if (nx + R <= o.x0 || nx - R >= o.x1 || nz + R <= o.z0 || nz - R >= o.z1) continue;
      const px = Math.min(nx + R - o.x0, o.x1 - (nx - R)), pz = Math.min(nz + R - o.z0, o.z1 - (nz - R));
      if (px < pz) { nx = nx < (o.x0 + o.x1) / 2 ? o.x0 - R : o.x1 + R; b.vx = 0; } else { nz = nz < (o.z0 + o.z1) / 2 ? o.z0 - R : o.z1 + R; b.vz = 0; }
    }
    b.x = nx; b.z = nz;
    if (ny <= ground) { ny = ground; b.vy = 0; b.ground = true; } else b.ground = false;
    b.y = ny;
    // safe zone holds you in once you're there
    if (map && b.role === 'safe') b.z = Math.max(b.z, map.safeZ + 1);
  }

  /* ---------- the game (a whole server room) ---------- */
  class Game {
    constructor(opt) {
      this.opt = Object.assign({ minPlayers: 6, maxPlayers: 16, bots: true }, opt || {});
      this.players = new Map(); this.phase = 'vote'; this.t = VOTE; this.clock = 0; this.votes = {}; this.mapIds = ['frost', 'suburb', 'neon'];
      this.map = buildMap('frost'); this.coins = new Map(); this.walls = []; this.decoys = []; this.hooks = []; this.event = null; this.out = []; this.nextBot = 1; this.round = 0; this.results = null; this.nextCoin = 1; this.roundT = 0;
    }
    emit(m, to) { this.out.push({ m, to: to == null ? null : to }); }
    add(id, name, bot) {
      const b = newBody(id, name, bot); b.role = this.phase === 'round' ? 'spec' : 'lobby'; this.players.set(id, b); this.place(b, 'lobby');
      if (bot) { const R = Math.random, ra = ['wall', 'decoy', 'cloak'], ca = ['rocket', 'reach', 'hook'], co = Object.keys(COSTUMES), tr = Object.keys(TRAILS); b.equip = { runner: R() < 0.6 ? ra[(R() * 3) | 0] : null, chaser: R() < 0.6 ? ca[(R() * 3) | 0] : null, costume: co[(R() * co.length) | 0], sound: 'bonk' }; b.inv = { adren: R() < 0.4 ? 1 : 0, rescue: R() < 0.25 ? 1 : 0 }; b.look = [b.equip.costume, tr[(R() * tr.length) | 0], 1 + ((R() * 30) | 0)]; }
      this.emit({ k: 'join', id, name });
      return b;
    }
    remove(id) { const b = this.players.get(id); if (!b) return; this.players.delete(id); this.emit({ k: 'leave', id, name: b.name }); }
    humans() { return [...this.players.values()].filter(p => !p.bot); }
    place(b, where) {
      const m = this.map;
      if (where === 'runner') { b.x = (Math.random() - 0.5) * (m.W - 14); b.z = 3 + Math.random() * 8; b.yaw = Math.PI; }
      else if (where === 'chaser') { b.x = (Math.random() - 0.5) * 20; b.z = m.L * 0.5 + (Math.random() - 0.5) * 10; b.yaw = 0; }
      else { b.x = (Math.random() - 0.5) * 20; b.z = -40 + Math.random() * 10; b.yaw = Math.PI; }
      b.y = 0; b.vx = b.vz = b.vy = 0;
      if (!b.bot) this.emit({ k: 'tp', x: b.x, y: 0, z: b.z, yaw: b.yaw }, b.id);
    }
    vote(id, mapId) { if (this.phase !== 'vote' || !MAPS[mapId]) return; this.votes[id] = mapId; this.emit({ k: 'votes', v: this.tally() }); }
    tally() { const v = { frost: 0, suburb: 0, neon: 0 }; for (const k in this.votes) if (this.players.has(+k) || this.players.has(k)) v[this.votes[k]]++; return v; }
    fillBots() {
      if (!this.opt.bots) return;
      const n = this.players.size, want = Math.max(this.opt.minPlayers, Math.min(this.opt.maxPlayers, n));
      for (let i = n; i < want; i++) { const id = 'b' + this.nextBot++, used = new Set([...this.players.values()].map(p => p.name)), nm = BOT_NAMES.find(n => !used.has(n)) || 'Bot' + this.nextBot; this.add(id, nm, true); }
      // too many bots while humans join: drop some
      const bots = [...this.players.values()].filter(p => p.bot); while (this.players.size > this.opt.maxPlayers && bots.length) this.remove(bots.pop().id);
    }
    startRound() {
      const v = this.tally(); let best = this.mapIds[(Math.random() * 3) | 0], bv = -1; for (const k of this.mapIds) if (v[k] > bv || (v[k] === bv && Math.random() < 0.5)) { bv = v[k]; best = k; }
      this.map = buildMap(best); this.map.walls = this.walls = [];
      this.fillBots();
      const all = [...this.players.values()]; for (let i = all.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [all[i], all[j]] = [all[j], all[i]]; }
      const nCh = Math.max(1, Math.round(all.length * 0.15));
      all.forEach((b, i) => { Object.assign(b, newBody(b.id, b.name, b.bot), { look: b.look, inv: b.inv, prof: b.prof, equip: b.equip }); b.role = i < nCh ? 'chaser' : 'runner'; this.place(b, b.role); b.startRole = b.role; b.downs = 0; b.used = {}; });
      this.coins.clear(); for (const [x, z, v] of this.map.coinSpots) this.coins.set(this.nextCoin++, { x, z, v });
      this.decoys = []; this.hooks = []; this.event = null; this.heroOffered = false; this.heroId = null;
      this.phase = 'round'; this.t = ROUND + HEAD; this.roundT = 0; this.round++; this.votes = {};
      this.emit({ k: 'round', map: best, n: this.round, coins: [...this.coins.entries()].map(([id, c]) => [id, +c.x.toFixed(1), +c.z.toFixed(1), c.v]) });
    }
    // a player reports their own position (server checks it isn't impossibly fast)
    report(id, s) {
      const b = this.players.get(id); if (!b || b.bot) return;
      if (b.role === 'downed' || b.role === 'spec') return;
      if (b.role === 'chaser' && this.phase === 'round' && this.t > ROUND) return;   // chasers wait for the head start
      const dt = Math.max(0.03, (this.clock - (b.lastRep || this.clock - 0.05))); b.lastRep = this.clock;
      const dist = Math.hypot(s.x - b.x, s.z - b.z), allow = (b.rocket > 0 || b.boost > 0 ? 40 : b.lungeT > 0 || b.jukeT > 0 ? 36 : 24) * dt + 3 + (this.event && this.event.k === 'wind' ? 2 : 0);
      if (dist > allow && this.phase === 'round') { b.strikes = (b.strikes || 0) + 1; this.emit({ k: 'tp', x: b.x, y: b.y, z: b.z }, id); return; }   // rubber-band
      b.x = s.x; b.y = s.y; b.z = s.z; b.vx = s.vx || 0; b.vz = s.vz || 0; b.yaw = s.yaw || 0;
      if (this.phase === 'round' && b.role === 'safe') b.z = Math.max(b.z, this.map.safeZ + 1);
    }
    // actions with cooldowns, checked here so nobody can spam them
    act(id, k, arg) {
      const b = this.players.get(id); if (!b) return;
      if (this.phase !== 'round' && !(this.phase === 'vote' && (k === 'juke' || k === 'brake'))) return;
      const t = this.clock;
      if (k === 'juke' && b.role === 'runner' && b.jukeCd <= 0) { b.jukeCd = 2.4; b.jukeAt = t; b.jukeT = 0.3; this.emit({ k: 'fx', f: 'juke', id }); }
      else if (k === 'brake' && (b.role === 'runner' || b.role === 'chaser') && b.brakeCd <= 0) { b.brakeCd = 0.9; b.brakeAt = t; this.emit({ k: 'fx', f: 'brake', id }); }
      else if (k === 'lunge' && b.role === 'chaser' && b.lungeCd <= 0 && b.recover <= 0 && this.t <= ROUND) { b.lungeCd = 1.25; b.lungeT = 0.3; b.lungeHit = false; b.lungeFrom = [b.x, b.z]; this.emit({ k: 'fx', f: 'lunge', id }); }
      else if (k === 'ability') this.ability(b);
      else if (k === 'adren' && b.inv && b.inv.adren > 0 && !b.used.adren && b.role === 'runner') { b.inv.adren--; b.used.adren = 1; b.adren = 5; this.emit({ k: 'fx', f: 'adren', id }); this.emit({ k: 'inv', inv: b.inv }, id); }
      else if (k === 'rescue' && b.role === 'downed' && b.inv && b.inv.rescue > 0 && !b.used.rescue) { b.inv.rescue--; b.used.rescue = 1; this.revive(b, null); this.emit({ k: 'inv', inv: b.inv }, id); }
      else if (k === 'revive') { b.reviving = arg ? this.clock : 0; }
      else if (k === 'hero' && this.heroOffered === id && !this.heroId) { this.heroId = id; b.hero = true; this.emit({ k: 'hero', id, name: b.name }); }
    }
    ability(b) {
      const a = b.equip && b.equip[b.role], A = ABIL[a]; if (!A || A.role !== b.role || b.abilCd > 0 || this.t > ROUND) return;
      b.abilCd = A.cd; const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
      if (a === 'wall') { const cx = b.x - fx * 4, cz = b.z - fz * 4, w = 6; this.walls.push({ x0: cx - w, x1: cx + w, z0: cz - 0.6, z1: cz + 0.6, y1: 8, t: 5, by: b.id }); }
      else if (a === 'decoy') this.decoys.push({ id: b.id, name: b.name, x: b.x, z: b.z, y: 0, vx: fx * 17, vz: fz * 17, yaw: b.yaw, t: 6 });
      else if (a === 'cloak') b.cloak = 4;
      else if (a === 'rocket') b.rocket = 2;
      else if (a === 'reach') b.reach = 5;
      else if (a === 'hook') this.hooks.push({ by: b.id, x: b.x, z: b.z, ox: b.x, oz: b.z, vx: fx * 45, vz: fz * 45, t: 15 / 45 });
      this.emit({ k: 'fx', f: 'ability', a, id: b.id, cd: A.cd });
    }
    down(r, by) {
      if (r.role !== 'runner') return;
      r.role = 'downed'; r.downT = DOWN_T; r.vx = r.vz = 0; r.downs++;
      if (by) { by.tags++; by.lungeHit = true; }
      this.emit({ k: 'down', id: r.id, by: by ? by.id : null, snd: by && by.equip ? by.equip.sound : 'bonk' });
    }
    revive(r, by) { r.role = 'runner'; r.downT = 0; r.reviveT = 0; r.cloak = 1.5; if (by) by.revives++; this.emit({ k: 'revive', id: r.id, by: by ? by.id : null }); }
    convert(r) { r.role = 'chaser'; r.hero = false; r.recover = 1; this.emit({ k: 'convert', id: r.id }); }
    tick(dt, inputsFor) {
      this.clock += dt;
      if (this.phase === 'vote') {
        this.t -= dt;
        for (const b of this.players.values()) { if (b.bot && Math.random() < dt * 0.4 && !this.votes[b.id]) this.votes[b.id] = this.mapIds[(Math.random() * 3) | 0]; if (b.bot) this.botLobby(b, dt); }
        if (this.t <= 0) { if (this.humans().length || this.opt.solo) this.startRound(); else this.t = VOTE; }
        return;
      }
      if (this.phase === 'podium') { this.t -= dt; if (this.t <= 0) { this.phase = 'vote'; this.t = VOTE; for (const b of this.players.values()) { b.role = 'lobby'; this.place(b, 'lobby'); } this.emit({ k: 'vote', maps: this.mapIds }); } return; }
      // ---- the round ----
      this.t -= dt; this.roundT += dt; const live = this.t <= ROUND, t = this.clock, m = this.map;
      // the mid-round event, 45 seconds in
      if (!this.event && live && ROUND - this.t >= 45) {
        const k = ['wind', 'surge', 'fog'][(Math.random() * 3) | 0];
        this.event = { k, t: k === 'fog' ? 12 : k === 'wind' ? 14 : 0, dir: Math.random() < 0.5 ? -1 : 1 };
        if (k === 'surge') { const add = []; for (let i = 0; i < 18; i++) { const id = this.nextCoin++, c = { x: (Math.random() - 0.5) * 24, z: m.L * 0.45 + (Math.random() - 0.5) * 30, v: 6 }; this.coins.set(id, c); add.push([id, +c.x.toFixed(1), +c.z.toFixed(1), 6]); } this.emit({ k: 'coins', add }); }
        this.emit({ k: 'event', e: k, dir: this.event.dir });
      }
      if (this.event && this.event.t > 0) { this.event.t -= dt; if (this.event.t <= 0) this.emit({ k: 'eventEnd', e: this.event.k }); }
      const wind = this.event && this.event.k === 'wind' && this.event.t > 0 ? this.event.dir : 0;
      // bots and pop-up walls, decoys, hooks
      for (const w of this.walls) w.t -= dt; this.walls = this.walls.filter(w => w.t > 0); m.walls = this.walls;
      for (const d of this.decoys) { d.t -= dt; d.x += d.vx * dt; d.z += d.vz * dt; if (Math.abs(d.x) > m.W / 2 - 2) d.vx *= -1; } this.decoys = this.decoys.filter(d => d.t > 0 && d.z < m.safeZ);
      for (const h of this.hooks) {
        h.t -= dt; h.x += h.vx * dt; h.z += h.vz * dt;
        for (const r of this.players.values()) if (r.role === 'runner' && Math.hypot(r.x - h.x, r.z - h.z) < 2) {
          const by = this.players.get(h.by); if (!by) break; const dx = by.x - r.x, dz = by.z - r.z, d = Math.hypot(dx, dz) || 1, k2 = Math.min(6, d - 2);
          r.x += dx / d * k2; r.z += dz / d * k2; this.emit({ k: 'tp', x: r.x, y: r.y, z: r.z, pulled: 1 }, r.id); this.emit({ k: 'fx', f: 'hooked', id: r.id }); h.t = 0; break;
        }
      }
      this.hooks = this.hooks.filter(h => h.t > 0);
      for (const b of this.players.values()) {
        if (b.bot) { const inp = live || b.role === 'runner' ? this.botThink(b, dt) : { mx: 0, mz: 0 }; const ev = step(b, inp, dt, m, t, wind); if (ev === 'lunge') { b.lungeFrom = [b.x, b.z]; this.emit({ k: 'fx', f: 'lunge', id: b.id }); } if (ev === 'juke' || ev === 'brake') this.emit({ k: 'fx', f: ev, id: b.id }); }
        else { for (const k of ['jukeCd', 'brakeCd', 'lungeCd', 'lungeT', 'recover', 'abilCd', 'cloak', 'rocket', 'reach', 'adren', 'jukeT']) if (b[k] > 0) b[k] = Math.max(0, b[k] - dt); if (b.lungeT <= 0 && b.lungeFrom && !b.lungeHit) { b.lungeFrom = null; } }
        if (!live && b.role === 'chaser' && b.bot) { b.vx = b.vz = 0; }
      }
      if (!live) return;
      if (this.t > ROUND - dt * 1.5 && !this.released) { this.released = true; this.emit({ k: 'go' }); }
      // tagging: a chaser close enough to a runner downs them
      for (const c of this.players.values()) {
        if (c.role !== 'chaser') continue;
        const reach = (c.lungeT > 0 ? 4.4 : 3.1) * (c.reach > 0 ? 2 : 1);
        for (const r of this.players.values()) {
          if (r.role !== 'runner' || r.z >= m.safeZ) continue;
          if (Math.hypot(r.x - c.x, r.z - c.z) < reach && Math.abs(r.y - c.y) < 4) { this.down(r, c); }
        }
        // a lunge that missed: anyone who juked or stopped close by just broke an ankle
        if (c.lungeFrom && c.lungeT <= 0) {
          if (!c.lungeHit) for (const r of this.players.values()) if (r.role === 'runner' && Math.hypot(r.x - c.x, r.z - c.z) < 10 && (t - r.jukeAt < 0.9 || t - r.brakeAt < 0.9)) { r.ankles++; r.coins += 10; this.emit({ k: 'ankle', id: r.id, by: c.id }); if (c.bot) c.stun = 1.2; }
          c.lungeFrom = null;
        }
      }
      // downed runners: get revived by a teammate holding E nearby, or become chasers
      for (const r of this.players.values()) {
        if (r.role !== 'downed') continue;
        r.downT -= dt;
        let helper = null; for (const h of this.players.values()) if (h.role === 'runner' && Math.hypot(h.x - r.x, h.z - r.z) < 6 && (h.reviving || (h.bot && h.botRevive === r.id))) { helper = h; break; }
        if (helper) { r.reviveT += dt; if (r.reviveT >= REVIVE_T) { this.revive(r, helper); continue; } } else r.reviveT = Math.max(0, r.reviveT - dt * 2);
        if (r.bot && r.inv && r.inv.rescue > 0 && !r.used.rescue) { r.inv.rescue--; r.used.rescue = 1; this.revive(r, null); continue; }
        if (r.downT <= 0) this.convert(r);
      }
      // coins (runners grab them)
      for (const [cid, c] of this.coins) for (const r of this.players.values()) if (r.role === 'runner' && Math.hypot(r.x - c.x, r.z - c.z) < 2.4) { r.coins += c.v; this.coins.delete(cid); this.emit({ k: 'coin', cid, id: r.id, v: c.v }); break; }
      // reaching the safe zone
      for (const r of this.players.values()) if (r.role === 'runner' && r.z >= m.safeZ) { r.role = 'safe'; r.escape = this.roundT - HEAD; this.emit({ k: 'safe', id: r.id, t: +r.escape.toFixed(1), hero: r.hero }); if (r.hero) return this.end('hero'); }
      // the hero offer: the last runner left on the field can choose to go for it
      const field = [...this.players.values()].filter(p => p.role === 'runner'), downed = [...this.players.values()].filter(p => p.role === 'downed');
      const caught = [...this.players.values()].filter(p => p.startRole === 'runner' && p.role === 'chaser').length;
      if (field.length === 1 && !this.heroOffered && caught + downed.length >= 2) { this.heroOffered = field[0].id; this.emit({ k: 'heroOffer', id: field[0].id }); if (field[0].bot) this.act(field[0].id, 'hero'); }
      if (!field.length && !downed.length) return this.end('done');
      if (this.t <= 0) return this.end('time');
    }
    end(why) {
      const all = [...this.players.values()], runners = all.filter(p => p.startRole === 'runner');
      const safe = all.filter(p => p.role === 'safe'), hero = why === 'hero';
      const runnersWin = hero || safe.length > runners.length / 2;
      const rows = all.map(p => {
        const win = p.startRole === 'chaser' ? !runnersWin : (hero ? true : p.role === 'safe');
        return { id: p.id, name: p.name, bot: p.bot, start: p.startRole, end: p.role, win, coins: p.coins, tags: p.tags, ankles: p.ankles, revives: p.revives, escape: p.role === 'safe' ? p.escape : null, survived: p.startRole === 'runner' && (p.role === 'safe' || hero) };
      });
      const mvp = [];
      const by = (f, dir) => rows.filter(f).sort(dir)[0];
      const mc = by(r => r.coins > 0, (a, b) => b.coins - a.coins), mt = by(r => r.tags > 0, (a, b) => b.tags - a.tags), fe = by(r => r.escape != null, (a, b) => a.escape - b.escape);
      if (mc) mvp.push({ id: mc.id, name: mc.name, what: 'Most coins', v: mc.coins }); if (mt) mvp.push({ id: mt.id, name: mt.name, what: 'Most tags', v: mt.tags }); if (fe) mvp.push({ id: fe.id, name: fe.name, what: 'Fastest escape', v: fe.escape.toFixed(1) + 's' });
      this.results = { why, runnersWin, rows, mvp, hero: hero ? this.heroId : null };
      this.phase = 'podium'; this.t = PODIUM; this.released = false;
      for (const p of all) { p.hx = p.hz = null; }
      this.emit({ k: 'end', r: this.results });
    }
    /* ---------- bots ---------- */
    botLobby(b, dt) { b.botT = (b.botT || 0) - dt; if (b.botT <= 0) { b.botT = 1 + Math.random() * 3; b.bdx = Math.random() - 0.5; b.bdz = Math.random() - 0.5; } step(b, { mx: b.bdx * 0.5, mz: b.bdz * 0.5, yaw: Math.atan2(-b.bdx, -b.bdz) }, dt, null, this.clock); if (Math.hypot(b.x, b.z + 35) > 18) { b.bdx = -b.x * 0.05; b.bdz = (-35 - b.z) * 0.05; } }
    // steer around boxes by testing a few directions ahead
    botSteer(b, dx, dz) {
      const m = this.map, L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      const blocked = (x, z) => m.boxes.some(o => o.y1 - b.y > 3.4 && x > o.x0 - R - 0.5 && x < o.x1 + R + 0.5 && z > o.z0 - R - 0.5 && z < o.z1 + R + 0.5) || Math.abs(x) > m.W / 2 - 2;
      for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9]) {
        const c = Math.cos(a), s = Math.sin(a), rx = dx * c - dz * s, rz = dx * s + dz * c;
        if (!blocked(b.x + rx * 4, b.z + rz * 4) && !blocked(b.x + rx * 8, b.z + rz * 8)) return [rx, rz];
      }
      return [dx, dz];
    }
    botThink(b, dt) {
      const m = this.map, live = this.t <= ROUND, inp = { mx: 0, mz: 0, yaw: b.yaw };
      const go = (dx, dz, sp) => { const [sx, sz] = this.botSteer(b, dx, dz); inp.mx = sx * (sp || 1); inp.mz = sz * (sp || 1); inp.yaw = Math.atan2(-sx, -sz); };
      b.skill = b.skill || 0.55 + Math.random() * 0.4;
      if (b.role === 'chaser') {
        if (!live) return inp;
        // chase the closest visible runner (or a decoy), leading the target a little
        let best = null, bd = 1e9;
        for (const r of this.players.values()) { if (r.role !== 'runner' || r.z >= m.safeZ) continue; if (r.cloak > 0 && Math.hypot(r.x - b.x, r.z - b.z) > 8) continue; const d = Math.hypot(r.x - b.x, r.z - b.z); if (d < bd) { bd = d; best = r; } }
        for (const d of this.decoys) { const dd = Math.hypot(d.x - b.x, d.z - b.z); if (dd < bd * 0.8) { bd = dd; best = d; } }
        if (!best) { go(-b.x, m.L * 0.5 - b.z, 0.4); return inp; }
        const lead = Math.min(0.6, bd / 30);
        const tx = best.x + (best.vx || 0) * lead, tz = best.z + (best.vz || 0) * lead;
        go(tx - b.x, tz - b.z);
        // wind up, then lunge
        if (bd < 7.5 && b.lungeCd <= 0 && b.recover <= 0 && b.stun <= 0) { if (!b.telegraph && !b.wind) { b.wind = 1; b.telegraph = 0.35 / b.skill; this.emit({ k: 'fx', f: 'tele', id: b.id }); } else if (b.telegraph <= 0 && b.wind) { b.wind = 0; inp.lunge = true; } }
        if (b.ability !== false && b.equip && b.abilCd <= 0 && bd > 12 && bd < 28 && Math.random() < dt * 0.5) this.ability(b);
        return inp;
      }
      if (b.role === 'runner') {
        if (!live) { inp.yaw = Math.PI; return inp; }
        // help downed friends if it's safe
        b.botRevive = null;
        let threat = null, td = 1e9;
        for (const c of this.players.values()) if (c.role === 'chaser') { const d = Math.hypot(c.x - b.x, c.z - b.z); if (d < td) { td = d; threat = c; } }
        for (const r of this.players.values()) if (r.role === 'downed' && Math.hypot(r.x - b.x, r.z - b.z) < 14 && td > 16) { b.botRevive = r.id; go(r.x - b.x, r.z - b.z, Math.hypot(r.x - b.x, r.z - b.z) > 3 ? 1 : 0); return inp; }
        // run for the far end, curving away from chasers and grabbing nearby coins
        let dx = 0, dz = 1;
        if (threat && td < 26) { const ax = b.x - threat.x, az = b.z - threat.z, k = (26 - td) / 26; dx += ax / td * k * 1.6; dz += az / td * k * 0.6; if (threat.z > b.z && td < 18) dx += (b.x > threat.x ? 1 : -1) * 1.2; }
        if (Math.abs(b.x) > m.W / 2 - 8) dx -= Math.sign(b.x) * 0.8;
        let coin = null, cd = 9; for (const c of this.coins.values()) { const d = Math.hypot(c.x - b.x, c.z - b.z); if (d < cd && c.z > b.z) { cd = d; coin = c; } }
        if (coin && (!threat || td > 20)) { dx += (coin.x - b.x) / cd * 0.6; }
        go(dx, dz);
        // juke or stop when a chaser lunges (better bots time it well)
        if (threat && td < 9 && (threat.lungeT > 0 || threat.telegraph > 0) && Math.random() < b.skill * 0.6) { if (b.jukeCd <= 0) { inp.juke = true; inp.strafe = Math.random() < 0.5 ? -1 : 1; } else if (b.brakeCd <= 0 && Math.random() < 0.5) inp.brake = true; }
        if (b.equip && b.equip.runner && b.abilCd <= 0 && threat && td < 12 && Math.random() < dt * 2) this.ability(b);
        if (b.inv && b.inv.adren > 0 && !b.used.adren && threat && td < 14 && Math.random() < dt) this.act(b.id, 'adren');
        return inp;
      }
      return inp;
    }
    // what everyone sees: compact snapshot
    snap() {
      const P = [];
      for (const b of this.players.values()) P.push([b.id, b.name, b.role, +b.x.toFixed(2), +b.y.toFixed(2), +b.z.toFixed(2), +b.yaw.toFixed(2), +(b.vx || 0).toFixed(1), +(b.vz || 0).toFixed(1), (b.cloak > 0 ? 1 : 0) | (b.lungeT > 0 ? 2 : 0) | (b.jukeT > 0 ? 4 : 0) | (b.hero ? 8 : 0) | (b.telegraph > 0 ? 16 : 0) | (b.stun > 0 ? 32 : 0) | (b.rocket > 0 ? 64 : 0) | (b.reach > 0 ? 128 : 0) | (b.adren > 0 ? 256 : 0), +(b.downT || 0).toFixed(1), +(b.reviveT || 0).toFixed(1), b.look || null, b.bot ? 1 : 0]);
      return { k: 'snap', ph: this.phase, t: +this.t.toFixed(2), c: +this.clock.toFixed(2), p: P, w: this.walls.map(w => [+w.x0.toFixed(1), +w.x1.toFixed(1), +w.z0.toFixed(1), +w.z1.toFixed(1), +w.t.toFixed(1)]), d: this.decoys.map(d => [d.id, +d.x.toFixed(1), +d.z.toFixed(1), +d.yaw.toFixed(2)]), h: this.hooks.map(h => [+h.x.toFixed(1), +h.z.toFixed(1), +h.ox.toFixed(1), +h.oz.toFixed(1)]), map: this.map.id, ev: this.event && this.event.t > 0 ? [this.event.k, this.event.dir] : null, v: this.phase === 'vote' ? this.tally() : null };
    }
  }
  return { TICK, ROUND, HEAD, VOTE, PODIUM, DOWN_T, REVIVE_T, R, H, ABIL, CONSUM, COSTUMES, TRAILS, SOUNDS, TITLES, QUESTS, MAPS, STREAK, titleOf, xpNeed, buildMap, laserX, newBody, step, maxSpeed, Game, clamp };
});
