/* ============================================================
   SPARKDUST CIRCUITS, PORTALS, THE VOID WYRM, WEATHER
   ============================================================ */
const CIRC_IDS = new Set([B.sparkdust, B.lever, B.button, B.plate, B.spark_torch, B.lamp, B.lamp_on, B.piston, B.piston_sticky, B.noteblock, B.tnt]);
const ACTUATORS = new Set([B.lamp, B.lamp_on, B.piston, B.piston_sticky, B.noteblock, B.tnt]);
const IMMOVABLE = new Set([B.bedrock, B.obsidian, B.portal_ember, B.portal_void, B.rift_frame, B.rift_frame_eye, B.chest, B.furnace, B.furnace_lit, B.enchant, B.piston_head, B.lava, B.craft_table, B.chest_loot, B.chest_loot_rare, B.chest_loot_epic]);
const CIRCUIT = {
  dirty: true, t: 0,
  note(dim, x, y, z, id, old) { if (CIRC_IDS.has(id) || CIRC_IDS.has(old)) { dim.circ = dim.circ || new Set(); const k = x + ',' + y + ',' + z; if (CIRC_IDS.has(id)) dim.circ.add(k); else dim.circ.delete(k); this.dirty = true; } },
  tick(dt) {
    const dim = G.dim; if (!dim.circ) return;
    this.t += dt; if (this.t < 0.05) return; this.t = 0;
    // buttons pop back out, pressure plates feel who is standing on them
    for (const k of dim.circ) {
      const [x, y, z] = k.split(',').map(Number), id = dim.get(x, y, z);
      if (id === B.button) { const m = dim.metaAt(x, y, z); if (m && m.on) { m.t -= 0.05; if (m.t <= 0) { m.on = false; this.dirty = true; dim.touch(x, y, z); AUD.click(0.6); if (NET.isAuth(dim.d)) dim.setMeta(x, y, z, m); } } }
      else if (id === B.plate) {
        if (!NET.isAuth(dim.d)) continue;
        let on = false;
        for (const t of NET.targets()) if (Math.floor(t.x) === x && Math.floor(t.z) === z && Math.abs(t.y - y) < 0.3) on = true;
        if (!on) for (const e of ENTS.list) if ((e.kind === 'mob' || e.kind === 'item') && Math.floor(e.x) === x && Math.floor(e.z) === z && Math.abs(e.y - y) < 0.3) { on = true; break; }
        const m = dim.metaAt(x, y, z) || {}; if (!!m.on !== on) { m.on = on; dim.setMeta(x, y, z, m); this.dirty = true; dim.touch(x, y, z); AUD.click(on ? 0.9 : 0.7); }
      }
    }
    if (!this.dirty) return; this.dirty = false;
    this.solve(dim);
  },
  isSource(dim, x, y, z) { const id = dim.get(x, y, z); if (id === B.spark_torch) return true; if (id === B.lever || id === B.button || id === B.plate) { const m = dim.metaAt(x, y, z); return !!(m && m.on); } return false; },
  solve(dim) {
    const pw = new Map(), q = [];
    // dust next to a powered source starts at 15
    for (const k of dim.circ) {
      const [x, y, z] = k.split(',').map(Number); if (dim.get(x, y, z) !== B.sparkdust) continue;
      for (const d of FACE_DIR) if (this.isSource(dim, x + d[0], y + d[1], z + d[2])) { pw.set(k, 15); q.push([x, y, z, 15]); break; }
    }
    // flood through connected dust, one less each step (also up and down one block)
    while (q.length) {
      const [x, y, z, v] = q.shift(); if (v <= 1) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
        const nx = x + dx, ny = y + dy, nz = z + dz; if (dim.get(nx, ny, nz) !== B.sparkdust) continue;
        const k = nx + ',' + ny + ',' + nz; if ((pw.get(k) || 0) >= v - 1) continue; pw.set(k, v - 1); q.push([nx, ny, nz, v - 1]);
      }
    }
    // dust that changed brightness needs a new mesh
    for (const [k, v] of pw) if ((dim.power.get(k) || 0) !== v) { const [x, y, z] = k.split(',').map(Number); dim.touch(x, y, z); }
    for (const [k] of dim.power) if (!pw.has(k)) { const [x, y, z] = k.split(',').map(Number); dim.touch(x, y, z); }
    dim.power = pw;
    // actuators (in multiplayer only one player runs these, and the results are shared)
    if (!NET.isAuth(dim.d)) return;
    for (const k of [...dim.circ]) {
      const [x, y, z] = k.split(',').map(Number), id = dim.get(x, y, z); if (!ACTUATORS.has(id)) continue;
      let on = false;
      for (const d of FACE_DIR) { const nx = x + d[0], ny = y + d[1], nz = z + d[2]; if (this.isSource(dim, nx, ny, nz) || (pw.get(nx + ',' + ny + ',' + nz) || 0) > 0) { on = true; break; } }
      const m = dim.metaAt(x, y, z) || {}; const was = !!m.pw;
      if (id === B.lamp && on) G.setBlock(dim, x, y, z, B.lamp_on, true);
      else if (id === B.lamp_on && !on) G.setBlock(dim, x, y, z, B.lamp, true);
      else if ((id === B.piston || id === B.piston_sticky) && on !== !!m.ext) { if (on) this.extend(dim, x, y, z, m, id === B.piston_sticky); else this.retract(dim, x, y, z, m, id === B.piston_sticky); }
      else if (id === B.noteblock && on && !was) { this.play(dim, x, y, z, m); }
      else if (id === B.tnt && on) { G.setBlock(dim, x, y, z, 0, true); ENTS.tnt(x, y, z); continue; }
      const m2 = dim.metaAt(x, y, z) || m; m2.pw = on; if (dim.get(x, y, z)) dim.setMeta(x, y, z, m2);
    }
  },
  play(dim, x, y, z, m) { const p = m.pitch || 0; AUD.note(p); NET.sendFx({ k: 'note', p }); FX.add({ x: x + 0.5, y: y + 1.3, z: z + 0.5, vx: 0, vy: 1, vz: 0, life: 0.8, size: 0.4, tile: texOf('note'), col: [...hsv(p / 24), 1], fade: true, bright: true }); },
  extend(dim, x, y, z, m, sticky) {
    const f = m.f == null ? 2 : m.f, d = FACE_DIR[f], chain = [];
    for (let k = 1; k <= 13; k++) {
      const nx = x + d[0] * k, ny = y + d[1] * k, nz = z + d[2] * k, id = dim.get(nx, ny, nz);
      if (ny < 1 || ny >= CH - 1) return;
      if (!id || BLOCKS[id].replace || BLOCKS[id].kind === 'cross' || id === B.water) break;
      if (IMMOVABLE.has(id) || BLOCKS[id].hard < 0 || k > 12) return;
      if ((id === B.piston || id === B.piston_sticky) && (dim.metaAt(nx, ny, nz) || {}).ext) return;
      chain.push([nx, ny, nz, id, dim.metaAt(nx, ny, nz)]);
    }
    for (let i = chain.length - 1; i >= 0; i--) { const [bx, by, bz, id, mm] = chain[i]; G.setBlock(dim, bx + d[0], by + d[1], bz + d[2], id, true); if (mm) dim.setMeta(bx + d[0], by + d[1], bz + d[2], Object.assign({}, mm)); }
    const hx = x + d[0], hy = y + d[1], hz = z + d[2];
    const old = dim.get(hx, hy, hz); if (old && BLOCKS[old].kind === 'cross' && BLOCKS[old].drop) ENTS.dropItem(hx + 0.5, hy + 0.5, hz + 0.5, BLOCKS[old].drop, 1);
    dim.setMeta(hx, hy, hz, { f, sticky }); G.setBlock(dim, hx, hy, hz, B.piston_head, true);
    m.ext = true; dim.setMeta(x, y, z, m); AUD.piston(true);
    // push the player along
    const p = G.p; for (const [bx, by, bz] of chain.concat([[hx - d[0] * 0, hy, hz]])) if (Math.floor(p.x) === bx && Math.floor(p.z) === bz && p.y < by + 1 && p.y + 1.8 > by) { p.x += d[0]; p.y += Math.max(0, d[1]); p.z += d[2]; }
  },
  retract(dim, x, y, z, m, sticky) {
    const f = m.f == null ? 2 : m.f, d = FACE_DIR[f], hx = x + d[0], hy = y + d[1], hz = z + d[2];
    if (dim.get(hx, hy, hz) === B.piston_head) { dim.setMeta(hx, hy, hz, null); G.setBlock(dim, hx, hy, hz, 0, true); }
    if (sticky) { const fx = hx + d[0], fy = hy + d[1], fz = hz + d[2], id = dim.get(fx, fy, fz); if (id && !IMMOVABLE.has(id) && BLOCKS[id].hard >= 0 && BLOCKS[id].kind !== 'liquid' && BLOCKS[id].kind !== 'cross') { const mm = dim.metaAt(fx, fy, fz); G.setBlock(dim, fx, fy, fz, 0, true); dim.setMeta(fx, fy, fz, null); G.setBlock(dim, hx, hy, hz, id, true); if (mm) dim.setMeta(hx, hy, hz, mm); } }
    m.ext = false; dim.setMeta(x, y, z, m); AUD.piston(false);
  },
};
function hsv(h) { const f = (n) => { const k = (n + h * 6) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; }

/* ---------- portals ---------- */
const PORTAL = {
  // try to light an obsidian frame around the air cell (x,y,z)
  light(dim, x, y, z) {
    for (const axis of ['x', 'z']) {
      const ax = axis === 'x' ? [1, 0] : [0, 1];
      let bx = x, by = y, bz = z;
      for (let i = 0; i < 6 && !dim.get(bx, by - 1, bz); i++) by--;
      if (dim.get(bx, by - 1, bz) !== B.obsidian) continue;
      for (let i = 0; i < 8 && !dim.get(bx - ax[0], by, bz - ax[1]); i++) { bx -= ax[0]; bz -= ax[1]; }
      if (dim.get(bx - ax[0], by, bz - ax[1]) !== B.obsidian) continue;
      let w = 0; while (w < 10 && !dim.get(bx + ax[0] * w, by, bz + ax[1] * w)) w++;
      let h = 0; while (h < 10 && !dim.get(bx, by + h, bz)) h++;
      if (w < 2 || h < 3 || w > 8 || h > 8) continue;
      let ok = true;
      for (let i = 0; i < w && ok; i++) { if (dim.get(bx + ax[0] * i, by - 1, bz + ax[1] * i) !== B.obsidian || dim.get(bx + ax[0] * i, by + h, bz + ax[1] * i) !== B.obsidian) ok = false; for (let j = 0; j < h && ok; j++) if (dim.get(bx + ax[0] * i, by + j, bz + ax[1] * i)) ok = false; }
      for (let j = 0; j < h && ok; j++) if (dim.get(bx - ax[0], by + j, bz - ax[1]) !== B.obsidian || dim.get(bx + ax[0] * w, by + j, bz + ax[1] * w) !== B.obsidian) ok = false;
      if (!ok) continue;
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const px = bx + ax[0] * i, py = by + j, pz = bz + ax[1] * i; dim.setMeta(px, py, pz, { axis }); G.setBlock(dim, px, py, pz, B.portal_ember); }
      AUD.portalOpen(); this.remember(dim, bx, by, bz);
      return true;
    }
    return false;
  },
  remember(dim, x, y, z) { const L = G.world.portals[dim.d] = G.world.portals[dim.d] || []; if (!L.some(p => Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 4 && Math.abs(p.z - z) < 4)) { L.push({ x, y, z }); NET.sendFlags({ portals: G.world.portals }); } },
  // when part of a frame breaks, the purple sheet disappears
  breakAt(dim, x, y, z) {
    const seen = new Set(), q = [];
    for (const d of FACE_DIR) if (dim.get(x + d[0], y + d[1], z + d[2]) === B.portal_ember) q.push([x + d[0], y + d[1], z + d[2]]);
    while (q.length) { const [a, b, c] = q.pop(), k = a + ',' + b + ',' + c; if (seen.has(k) || dim.get(a, b, c) !== B.portal_ember) continue; seen.add(k); G.setBlock(dim, a, b, c, 0); dim.setMeta(a, b, c, null); for (const d of FACE_DIR) q.push([a + d[0], b + d[1], c + d[2]]); }
    if (seen.size) { AUD.click(0.3); const L = G.world.portals[dim.d] || []; G.world.portals[dim.d] = L.filter(p => Math.hypot(p.x - x, p.y - y, p.z - z) > 6); }
  },
  // find (or build) a portal near x,z in the target dimension and return where to stand
  arrive(dim, tx, tz) {
    const L = G.world.portals[dim.d] || [];
    let best = null, bd = 40; for (const p of L) { const d = Math.hypot(p.x - tx, p.z - tz); if (d < bd) { bd = d; best = p; } }
    if (best) { this.loadAround(dim, best.x, best.z); if (dim.get(best.x, best.y, best.z) === B.portal_ember) return { x: best.x + 0.5, y: best.y, z: best.z + 0.5 }; }
    tx = Math.floor(tx); tz = Math.floor(tz); this.loadAround(dim, tx, tz);
    // look for a floor with room for a portal
    let spot = null;
    for (let r = 0; r < 12 && !spot; r += 2) for (let a = 0; a < 8 && !spot; a++) {
      const x = tx + Math.round(Math.cos(a / 8 * 6.28) * r), z = tz + Math.round(Math.sin(a / 8 * 6.28) * r);
      for (let y = dim.d === DIM_EMBER ? 30 : CH - 10; y > 24 && !spot; y--) {
        if (!isSolid(dim.get(x, y - 1, z)) || dim.get(x, y - 1, z) === B.lava) continue;
        let free = true; for (let i = -1; i <= 2 && free; i++) for (let j = 0; j < 4 && free; j++) for (let k = -1; k <= 1 && free; k++) if (dim.get(x + i, y + j, z + k)) free = false;
        if (free) spot = { x, y, z };
      }
    }
    if (!spot) {   // carve a little room
      spot = { x: tx, y: 40, z: tz };
      for (let i = -2; i <= 3; i++) for (let k = -2; k <= 2; k++) { for (let j = 0; j < 5; j++) G.setBlock(dim, tx + i, 40 + j, tz + k, 0); G.setBlock(dim, tx + i, 39, tz + k, dim.d === DIM_EMBER ? B.cinderrock : B.stone); }
    }
    const { x, y, z } = spot;
    for (let i = -1; i <= 2; i++) { G.setBlock(dim, x + i, y - 1, z, B.obsidian); G.setBlock(dim, x + i, y + 3, z, B.obsidian); }
    for (let j = 0; j < 3; j++) { G.setBlock(dim, x - 1, y + j, z, B.obsidian); G.setBlock(dim, x + 2, y + j, z, B.obsidian); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { dim.setMeta(x + i, y + j, z, { axis: 'x' }); G.setBlock(dim, x + i, y + j, z, B.portal_ember); }
    for (let i = -1; i <= 2; i++) for (const k of [-1, 1]) { if (!isSolid(dim.get(x + i, y - 1, z + k))) G.setBlock(dim, x + i, y - 1, z + k, B.obsidian); }
    dim.touch(x, y, z, true); dim.touch(x + 16, y, z, false); dim.touch(x - 16, y, z, false);
    this.remember(dim, x, y, z);
    return { x: x + 0.5, y, z: z + 0.5 };
  },
  loadAround(dim, x, z) { for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) dim.chunkAt((x >> 4) + dx, (z >> 4) + dz, true); },
  // an eye went into a rift frame: is a full ring of 12 eyed frames around a 3x3 hole?
  checkRift(dim, fx, fy, fz) {
    const cands = [];
    for (let i = -1; i <= 1; i++) cands.push([fx - i, fz + 2], [fx - i, fz - 2], [fx + 2, fz - i], [fx - 2, fz - i]);
    for (const [cx, cz] of cands) {
      let ok = true;
      for (let i = -1; i <= 1 && ok; i++) for (const [x, z] of [[cx + i, cz - 2], [cx + i, cz + 2], [cx - 2, cz + i], [cx + 2, cz + i]]) if (dim.get(x, fy, z) !== B.rift_frame_eye) { ok = false; break; }
      if (!ok) continue;
      for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) G.setBlock(dim, cx + i, fy, cz + k, B.portal_void);
      AUD.portalOpen(true); G.msg('A Void Portal opened!'); return true;
    }
    return false;
  },
};

/* ---------- the Void Wyrm boss and its mend crystals ---------- */
const BOSS = {
  wyrm: null, crystals: [], beamT: 0,
  enter() {
    const w = G.world; if (w.wyrmDead) { this.wyrm = null; this.crystals = []; return; }
    w.crystals = w.crystals || VOID_PILLARS.map(() => true);
    if (NET.on && !NET.isAuth(DIM_VOID) && G.dim.d !== DIM_VOID) { /* set up when we arrive */ }
    this.crystals = VOID_PILLARS.map((p, i) => ({ x: p.x + 0.5, y: p.top + 2, z: p.z + 0.5, alive: w.crystals[i], i, t: Math.random() * 6 }));
    for (const c of this.crystals) if (c.alive) G.dim.set(Math.floor(c.x), c.y - 1, Math.floor(c.z), B.bedrock, true);
    const hp = w.wyrmHp || 200;
    this.wyrm = { x: 0, y: 75, z: -45, hp, max: 200, mode: 'circle', t: 0, ang: 0, path: [], hurt: 0, flap: 0, healing: null, cd: 4, dying: 0 };
    for (let i = 0; i < 60; i++) this.wyrm.path.push([0, 75, -45]);
    G.msg('The Void Wyrm awakens!'); AUD.roar();
  },
  leave() { if (this.wyrm) G.world.wyrmHp = this.wyrm.hp; this.wyrm = null; this.crystals = []; },
  segs() { const w = this.wyrm, out = []; if (!w) return out; let dist = 0, k = 0; out.push({ x: w.x, y: w.y, z: w.z, r: 1.6 }); for (let i = 1; i < w.path.length && out.length < 12; i++) { const a = w.path[i - 1], b = w.path[i]; dist += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (dist > 2.2 * (k + 1)) { k++; out.push({ x: b[0], y: b[1], z: b[2], r: 1.5 - k * 0.08 }); } } return out; },
  hitTest(x, y, z) { for (const s of this.segs()) if (Math.hypot(s.x - x, s.y - y, s.z - z) < s.r + 0.6) return true; return false; },
  tick(dt) {
    const w = this.wyrm; if (!w || G.dim.d !== DIM_VOID) return;
    if (NET.on && !NET.isAuth(DIM_VOID)) { w.flap += dt * 6; w.hurt = Math.max(0, w.hurt - dt); for (const c of this.crystals) c.t += dt; if (w.dying && Math.random() < 0.8) FX.spark(w.x + (Math.random() - 0.5) * 6, w.y + (Math.random() - 0.5) * 4, w.z + (Math.random() - 0.5) * 6, [0.8, 0.5, 1, 1], 4, 8, 0.4); return; }
    const P = G.p; w.t += dt; w.flap += dt * (w.mode === 'dive' ? 9 : 5); w.hurt = Math.max(0, w.hurt - dt);
    for (const c of this.crystals) c.t += dt;
    if (w.dying) {
      w.dying += dt; w.y += dt * 3;
      if (Math.random() < 0.8) FX.spark(w.x + (Math.random() - 0.5) * 6, w.y + (Math.random() - 0.5) * 4, w.z + (Math.random() - 0.5) * 6, [0.8, 0.5, 1, 1], 4, 8, 0.4);
      if (w.dying > 4) { this.defeat(); }
      return;
    }
    // pick a behaviour
    w.cd -= dt;
    if (w.cd <= 0 && w.mode === 'circle') { const r = Math.random(); w.mode = r < 0.45 ? 'dive' : 'strafe'; w.cd = w.mode === 'dive' ? 4 : 6; w.shots = 0; }
    else if (w.cd <= 0) { w.mode = 'circle'; w.cd = 5 + Math.random() * 4; }
    let tx, ty, tz, sp;
    if (w.mode === 'circle') { w.ang += dt * 0.32; tx = Math.cos(w.ang) * 46; tz = Math.sin(w.ang) * 46; ty = 72 + Math.sin(w.t * 0.5) * 6; sp = 13; }
    else if (w.mode === 'dive') { tx = P.x; ty = P.y + 1; tz = P.z; sp = 19; if (Math.hypot(tx - w.x, ty - w.y, tz - w.z) < 3) { w.mode = 'circle'; w.cd = 5; } }
    else { const tg = NET.targets().filter(t => t.alive), P2 = tg.length ? tg[(Math.floor(w.t / 6)) % tg.length] : P; const a = Math.atan2(P2.z, P2.x) + 0.9; tx = Math.cos(a) * 26; tz = Math.sin(a) * 26; ty = P.y + 14; sp = 15; if (w.cd < 5.5 - w.shots * 1.2 && w.shots < 4) { w.shots++; const dx = P.x - w.x, dy = P.y + 1 - w.y, dz = P.z - w.z, D = Math.hypot(dx, dy, dz) || 1; ENTS.shoot('voidball', w.x, w.y, w.z, dx / D * 16, dy / D * 16, dz / D * 16, 'boss'); AUD.mob('wisp', 'shoot', w); } }
    // healing beams from the nearest living crystal
    w.healing = null;
    let near = null, nd = 50; for (const c of this.crystals) if (c.alive) { const d = Math.hypot(c.x - w.x, c.y - w.y, c.z - w.z); if (d < nd) { nd = d; near = c; } }
    if (near && w.hp < w.max) { w.healing = near; this.beamT += dt; if (this.beamT > 0.5) { this.beamT = 0; w.hp = Math.min(w.max, w.hp + 1); } }
    // steer smoothly
    const dx = tx - w.x, dy = ty - w.y, dz = tz - w.z, D = Math.hypot(dx, dy, dz) || 1;
    w.vx = lerp(w.vx || 0, dx / D * sp, Math.min(1, dt * 1.6)); w.vy = lerp(w.vy || 0, dy / D * sp, Math.min(1, dt * 1.6)); w.vz = lerp(w.vz || 0, dz / D * sp, Math.min(1, dt * 1.6));
    w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt; w.y = Math.max(w.y, 52);
    w.path.unshift([w.x, w.y, w.z]); if (w.path.length > 80) w.path.length = 80;
    // ramming the player
    const segs = this.segs(); for (const t of NET.targets()) { if (!t.alive) continue; for (const s of segs) { if (Math.hypot(s.x - t.x, s.y - t.y - 0.9, s.z - t.z) < s.r + 0.8) { const kx = t.x - s.x, kz = t.z - s.z, k = Math.hypot(kx, kz) || 1; NET.hurtPlayer(t, s === segs[0] ? 7 : 4, 'Void Wyrm', kx / k * 2.3, kz / k * 2.3, 10); if (w.mode === 'dive') { w.mode = 'circle'; w.cd = 5; } break; } } }
  },
  defeat() {
    const w = this.wyrm; G.world.wyrmDead = true; this.wyrm = null; G.world.wyrmHp = 0;
    explode(G.dim, w.x, w.y, w.z, 4, false, 'boss');
    ENTS.xp(G.p.x, G.p.y + 3, G.p.z, 120);
    // the exit portal appears in the middle of the island
    NET.sendFlags({ wyrmDead: true });
    const dim = G.dim, y = dim.top(0, 0) + 1;
    for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) { G.setBlock(dim, i, y - 1, k, B.bedrock); if (Math.abs(i) === 2 || Math.abs(k) === 2) G.setBlock(dim, i, y, k, B.bedrock); else G.setBlock(dim, i, y, k, B.portal_void); }
    for (let j = 1; j <= 4; j++) G.setBlock(dim, 0, y + j, 0, B.bedrock); G.setBlock(dim, 0, y + 5, 0, B.torch);
    G.msg('🏆 The Void Wyrm is defeated! An exit portal opened in the middle of the island.', 6);
    STATS.boss = 1; G.saveSoon(); AUD.victory(); Bluu.report();
  },
  draw(bt) {
    for (const c of this.crystals) {
      if (!c.alive) continue;
      const bob = Math.sin(c.t * 2) * 0.3, m = MAT.chain(MAT.t(c.x, c.y + bob, c.z), MAT.ry(c.t * 1.5), MAT.rx(0.6), MAT.rz(0.6));
      bt.box(m, -0.5, -0.5, -0.5, 0.5, 0.5, 0.5, [0.4, 1, 0.85], [2, 0]);
      bt.box(MAT.chain(MAT.t(c.x, c.y + bob, c.z), MAT.ry(-c.t), MAT.rz(0.78)), -0.75, -0.08, -0.75, 0.75, 0.08, 0.75, [0.2, 0.7, 0.6], [2, 0], null, 0.8);
    }
    const w = this.wyrm; if (!w) return;
    const segs = this.segs(), flash = w.hurt > 0 ? [1, 0.4, 0.4] : null;
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i], n = segs[Math.max(0, i - 1)], yaw = Math.atan2(-(n.x - s.x), -(n.z - s.z)) || 0, pitch = i ? Math.atan2(n.y - s.y, Math.hypot(n.x - s.x, n.z - s.z)) : Math.atan2(w.vy || 0, Math.hypot(w.vx || 1, w.vz || 0));
      const m = MAT.chain(MAT.t(s.x, s.y, s.z), MAT.ry(i ? yaw : Math.atan2(-(w.vx || 0), -(w.vz || 1))), MAT.rx(pitch));
      const r = s.r;
      const body = flash || (i % 2 ? [0.32, 0.16, 0.5] : [0.24, 0.12, 0.4]);
      bt.box(m, -r, -r * 0.8, -r * 1.1, r, r * 0.8, r * 1.1, body, [2, 0]);
      bt.box(m, -r * 0.3, r * 0.8, -r * 0.7, r * 0.3, r * 1.3, r * 0.5, [0.3, 1, 0.85], [2, 0]);
      if (i === 0) {
        bt.box(m, -1.1, -0.9, -3.4, 1.1, 0.6, -1.4, flash || [0.3, 0.15, 0.48], [2, 0]);
        bt.box(m, -0.9, -1.3, -3.2, 0.9, -0.8, -1.6, [0.18, 0.08, 0.3], [2, 0]);
        bt.box(m, -1.0, 0.1, -3.45, -0.5, 0.45, -3.2, [0.4, 1, 0.9], [2, 0]); bt.box(m, 0.5, 0.1, -3.45, 1.0, 0.45, -3.2, [0.4, 1, 0.9], [2, 0]);
        bt.box(MAT.mul(m, MAT.rx(-0.6)), -1.2, 0.8, -0.6, -0.8, 2.6, -0.2, [0.5, 1, 0.9], [2, 0]); bt.box(MAT.mul(m, MAT.rx(-0.6)), 0.8, 0.8, -0.6, 1.2, 2.6, -0.2, [0.5, 1, 0.9], [2, 0]);
      }
      if (i === 2) {   // crystal wings
        const f = Math.sin(w.flap) * 0.6;
        bt.box(MAT.mul(m, MAT.rz(0.2 + f)), r, -0.1, -1.5, r + 7, 0.15, 1.5, [0.35, 0.85, 0.8], [2, 0], null, 0.75);
        bt.box(MAT.mul(m, MAT.rz(-0.2 - f)), -r - 7, -0.1, -1.5, -r, 0.15, 1.5, [0.35, 0.85, 0.8], [2, 0], null, 0.75);
      }
    }
    if (w.healing) bt.beam([w.healing.x, w.healing.y, w.healing.z], [w.x, w.y, w.z], 0.12, [0.5, 1, 0.9, 0.85], [2, 0]);
  },
};
function bossHurt(d, fromNet) { const w = BOSS.wyrm; if (!w || w.dying || w.hurt > 0.3) return;
  if (NET.on && !NET.isAuth(DIM_VOID) && !fromNet) { NET.send({ t: 'hitWyrm', to: NET.wyrmFrom, dmg: d }); w.hurt = 0.4; return; } w.hp -= d; w.hurt = 0.5; AUD.roar(0.5); if (w.hp <= 0) { w.hp = 0; w.dying = 0.01; G.msg('The Void Wyrm is falling apart!'); } }
function crystalBreak(c) { if (!c.alive) return; c.alive = false; G.world.crystals[c.i] = false; NET.sendFlags({ crystals: G.world.crystals }); explode(G.dim, c.x, c.y, c.z, 3, false, 'crystal'); if (BOSS.wyrm && BOSS.wyrm.healing === c) bossHurt(10); }

/* ---------- weather ---------- */
const WEATHER = {
  tick(dt) {
    const w = G.weather; w.t -= dt;
    if (w.t <= 0 && !NET.isWorldAuth()) w.t = 30;
    if (w.t <= 0) { const r = Math.random(); w.rain = r < 0.3; w.storm = r < 0.08; w.t = (w.rain ? 120 + Math.random() * 180 : 300 + Math.random() * 400); if (w.rain) G.msg(w.storm ? '⛈ A thunderstorm rolls in.' : '🌧 It started raining.'); }
    w.level = clamp(w.level + (w.rain && G.dim.d === DIM_OVER ? dt : -dt) * 0.15, 0, 1);
    w.flash = Math.max(0, w.flash - dt * 2.5);
    if (w.storm && G.dim.d === DIM_OVER && w.level > 0.8 && NET.isAuth(DIM_OVER) && Math.random() < dt / 9) this.strike();
    if (w.bolt) { w.bolt.t -= dt; if (w.bolt.t <= 0) w.bolt = null; }
  },
  strike() {
    const P = G.p, x = Math.floor(P.x + (Math.random() - 0.5) * 80), z = Math.floor(P.z + (Math.random() - 0.5) * 80), dim = G.dim;
    if (!dim.chunks.get(ckey(x >> 4, z >> 4))) return;
    const y = dim.top(x, z) + 1, pts = []; let cx = x + 0.5, cz = z + 0.5;
    for (let yy = y + 60; yy > y; yy -= 4) { pts.push([cx, yy, cz]); cx += (Math.random() - 0.5) * 3; cz += (Math.random() - 0.5) * 3; }
    pts.push([x + 0.5, y, z + 0.5]);
    G.weather.bolt = { pts, t: 0.35 }; G.weather.flash = 1; NET.sendFx({ k: 'bolt', pts });
    const d = Math.hypot(x - P.x, z - P.z); setTimeout(() => AUD.thunder(d), Math.min(2500, d * 25));
    // scorch the ground a little
    const top = dim.get(x, y - 1, z); if (top === B.grass || top === B.snowgrass || top === B.tallgrass) G.setBlock(dim, x, y - 1, z, B.dirt);
    if (d < 4) G.damage(5, 'lightning');
    for (const e of ENTS.list) if (e.kind === 'mob' && Math.hypot(e.x - x, e.z - z) < 3) hurtMob(e, 5, 0, 0, 0);
  },
  draw(bt, cam) {
    const w = G.weather, P = G.p;
    if (w.level > 0.02 && G.dim.d === DIM_OVER) {
      const n = Math.floor(260 * w.level), t = G.time * 1;
      for (let i = 0; i < n; i++) {
        const h1 = hash3(i, 3, 1, 9), h2 = hash3(i, 5, 2, 9), h3 = hash3(i, 7, 3, 9);
        const x = Math.floor(P.x) + (h1 - 0.5) * 32, z = Math.floor(P.z) + (h2 - 0.5) * 32;
        const col = G.colCache(Math.floor(x), Math.floor(z)); if (!col) continue;
        const snow = col.biome === 3, desert = col.biome === 2 || col.biome === 4; if (desert) continue;
        const fallSp = snow ? 2.5 : 14, span = 24, y = P.y + 12 - ((t * fallSp + h3 * span) % span);
        if (y < col.top) { if (!snow && Math.random() < 0.02) FX.add({ x, y: col.top + 0.05, z, vx: 0, vy: 1.2, vz: 0, life: 0.18, size: 0.12, tile: texOf('rain'), col: [0.8, 0.9, 1, 0.7], fade: true, g: 0.5 }); continue; }
        const L = G.lightCached(x, y, z);
        if (snow) bt.sprite(x + Math.sin(t + i) * 0.3, y, z, 0.13, texOf('flake'), [1, 1, 1, 0.9], L, cam);
        else bt.beam([x, y, z], [x + 0.15, y - 0.9, z + 0.05], 0.012, [0.6, 0.7, 0.95, 0.55], L);
      }
    }
    if (w.bolt) for (let i = 1; i < w.bolt.pts.length; i++) bt.beam(w.bolt.pts[i - 1], w.bolt.pts[i], 0.14, [0.9, 0.95, 1, 1], [2, 0]);
  },
};
