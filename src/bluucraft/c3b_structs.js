/* ============================================================
   STRUCTURES: villages, desert temples, igloos, ruined towers, ruined portals, wells,
   dungeons and mineshafts underground, Ember fortresses and Void spires.
   Every structure is planned from the world seed, so all chunks (and all players) agree on it.
   Loot chests are filled the first time someone opens (or breaks) them.
   ============================================================ */
const STRUCT = {
  CELL: 112, UCELL: 56, MCELL: 160, ECELL: 96, VCELL: 128,
  // which structure (if any) lives in grid cell (rx, rz)
  plan(gen, kind, rx, rz) {
    const key = kind + rx + ',' + rz; gen._plans = gen._plans || new Map();
    if (gen._plans.has(key)) return gen._plans.get(key);
    const R = rng(hash3(rx, kind.length * 31, rz, gen.seed) * 4294967296 >>> 0);
    let p = null;
    if (kind === 'over') {
      if (R() < 0.85) {
        const C = this.CELL, x = rx * C + 20 + Math.floor(R() * (C - 40)), z = rz * C + 20 + Math.floor(R() * (C - 40)), col = gen.column(x, z), r = R();
        if (col.h > SEA + 1) {
          let type = null;
          if (col.biome === 0 || col.biome === 1) type = r < 0.42 ? 'village' : r < 0.62 ? 'tower' : r < 0.78 ? 'portal' : r < 0.9 ? 'well' : null;
          else if (col.biome === 2) type = r < 0.45 ? 'temple' : r < 0.7 ? 'well' : r < 0.85 ? 'portal' : null;
          else if (col.biome === 3) type = r < 0.4 ? 'igloo' : r < 0.65 ? 'village' : r < 0.85 ? 'tower' : null;
          else if (col.biome === 4) type = r < 0.45 ? 'tower' : r < 0.75 ? 'portal' : null;
          if (type === 'well' && col.biome !== 2) type = 'tower';
          if (type) p = { type, x, z, h: col.h, biome: col.biome, seed: (R() * 4294967296) >>> 0, r: { village: 36, temple: 12, igloo: 7, tower: 6, portal: 7, well: 4 }[type] };
        }
      }
    } else if (kind === 'dungeon') {
      if (R() < 0.55) { const C = this.UCELL, x = rx * C + 8 + Math.floor(R() * (C - 16)), z = rz * C + 8 + Math.floor(R() * (C - 16)), col = gen.column(x, z), y = 8 + Math.floor(R() * 20); if (col.h > y + 8) p = { type: 'dungeon', x, z, y, seed: (R() * 4294967296) >>> 0, r: 6 }; }
    } else if (kind === 'mine') {
      if (R() < 0.6) { const C = this.MCELL, x = rx * C + 40 + Math.floor(R() * (C - 80)), z = rz * C + 40 + Math.floor(R() * (C - 80)), col = gen.column(x, z), y = 12 + Math.floor(R() * 14); if (col.h > y + 10) p = { type: 'mine', x, z, y, seed: (R() * 4294967296) >>> 0, r: 58 }; }
    } else if (kind === 'ember') {
      if (R() < 0.7) { const C = this.ECELL, x = rx * C + 32 + Math.floor(R() * (C - 64)), z = rz * C + 32 + Math.floor(R() * (C - 64)); p = { type: 'fortress', x, z, y: 38 + Math.floor(R() * 10), axis: R() < 0.5 ? 0 : 1, seed: (R() * 4294967296) >>> 0, r: 40 }; }
    } else if (kind === 'void') {
      const C = this.VCELL, x = rx * C + 24 + Math.floor(R() * (C - 48)), z = rz * C + 24 + Math.floor(R() * (C - 48));
      if (Math.hypot(x, z) > 140 && gen.n3.n2(x / 70, z / 70) > 0.58) p = { type: 'spire', x, z, y: 44 + Math.round(gen.n4.n2(x / 20, z / 20) * 4), seed: (R() * 4294967296) >>> 0, r: 6 };
    }
    gen._plans.set(key, p); return p;
  },
  // stamp every structure that touches this chunk
  stamp(gen, b, cx, cz) {
    const x0 = cx * 16, z0 = cz * 16;
    const W = this.writer(gen, b, cx, cz);
    const run = (kind, C) => {
      for (let rx = Math.floor((x0 - 64) / C); rx <= Math.floor((x0 + 80) / C); rx++) for (let rz = Math.floor((z0 - 64) / C); rz <= Math.floor((z0 + 80) / C); rz++) {
        const p = this.plan(gen, kind, rx, rz); if (!p) continue;
        if (p.x + p.r < x0 || p.x - p.r > x0 + 15 || p.z + p.r < z0 || p.z - p.r > z0 + 15) continue;
        this[p.type](W, p, rng(p.seed));
      }
    };
    if (gen.dim === DIM_OVER) { run('mine', this.MCELL); run('dungeon', this.UCELL); run('over', this.CELL); }
    else if (gen.dim === DIM_EMBER) run('ember', this.ECELL);
    else run('void', this.VCELL);
  },
  writer(gen, b, cx, cz) {
    const inC = (x, y, z) => { const ax = x - cx * 16, az = z - cz * 16; return ax >= 0 && ax < 16 && az >= 0 && az < 16 && y > 0 && y < CH ? cidx(ax, y, az) : -1; };
    gen._h = gen._h || new Map();
    return {
      set(x, y, z, id) { const i = inC(x, y, z); if (i >= 0 && b[i] !== B.bedrock) b[i] = id; },
      soft(x, y, z, id) { const i = inC(x, y, z); if (i >= 0 && (b[i] === 0 || BLOCKS[b[i]].replace)) b[i] = id; },
      get(x, y, z) { const i = inC(x, y, z); return i >= 0 ? b[i] : null; },
      fill(x0, y0, z0, x1, y1, z1, id) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, id); },
      h(x, z) { const k = x + ',' + z; let v = gen._h.get(k); if (v == null) { v = gen.column(x, z).h; if (gen._h.size > 20000) gen._h.clear(); gen._h.set(k, v); } return v; },
    };
  },

  /* ---------- overworld structures ---------- */
  village(W, p, R) {
    const snowy = p.biome === 3, wood = snowy ? B.planks_spruce : B.planks_oak, log = snowy ? B.log_spruce : B.log_oak;
    const cy = W.h(p.x, p.z);
    // the well in the middle
    W.fill(p.x - 2, cy - 4, p.z - 2, p.x + 1, cy, p.z + 1, B.cobble); W.fill(p.x - 1, cy - 3, p.z - 1, p.x, cy, p.z, B.water);
    W.fill(p.x - 2, cy + 1, p.z - 2, p.x + 1, cy + 4, p.z + 1, 0);
    for (const [dx, dz] of [[-2, -2], [1, -2], [-2, 1], [1, 1]]) W.fill(p.x + dx, cy + 1, p.z + dz, p.x + dx, cy + 2, p.z + dz, log);
    W.fill(p.x - 2, cy + 3, p.z - 2, p.x + 1, cy + 3, p.z + 1, wood); W.set(p.x, cy + 4, p.z, B.lantern);
    // houses in a ring, with gravel paths to the well
    const n = 4 + Math.floor(R() * 3), a0 = R() * 6.28;
    for (let i = 0; i < n; i++) {
      const ang = a0 + i / n * Math.PI * 2 + (R() - 0.5) * 0.4, d = (i % 2 ? 22 : 14) + R() * 4;
      const hx = Math.round(p.x + Math.cos(ang) * d), hz = Math.round(p.z + Math.sin(ang) * d);
      const w = R() < 0.5 ? 5 : 7, dp = R() < 0.5 ? 5 : 7, kind = R();
      // door faces the well
      const dx = p.x - hx, dz = p.z - hz, side = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 1) : (dz > 0 ? 4 : 5);
      this.path(W, p.x, p.z, hx + Math.sign(dx) * ((w >> 1) + 1) * (side < 2 ? 1 : 0), hz + Math.sign(dz) * ((dp >> 1) + 1) * (side >= 4 ? 1 : 0));
      if (kind < 0.18) this.farm(W, hx, hz, R); else this.house(W, hx, hz, w, dp, side, wood, log, R, snowy);
    }
    // lamp posts
    for (let i = 0; i < 3; i++) { const ang = R() * 6.28, d = 8 + R() * 6, lx = Math.round(p.x + Math.cos(ang) * d), lz = Math.round(p.z + Math.sin(ang) * d), ly = W.h(lx, lz); if (ly <= SEA) continue; W.fill(lx, ly + 1, lz, lx, ly + 3, lz, log); W.set(lx, ly + 4, lz, B.lantern); }
  },
  path(W, x0, z0, x1, z1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let i = 3; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), z = Math.round(z0 + (z1 - z0) * i / n), y = W.h(x, z); if (y <= SEA) continue; W.set(x, y, z, B.gravel); W.set(x, y + 1, z, 0); }
  },
  house(W, cx, cz, w, d, side, wood, log, R, snowy) {
    const h = W.h(cx, cz); if (h <= SEA) return;
    const x0 = cx - (w >> 1), x1 = cx + (w >> 1), z0 = cz - (d >> 1), z1 = cz + (d >> 1);
    W.fill(x0, h - 4, z0, x1, h, z1, B.cobble);                     // foundation and floor
    W.fill(x0 + 1, h, z0 + 1, x1 - 1, h, z1 - 1, wood);
    W.fill(x0 - 1, h + 1, z0 - 1, x1 + 1, h + 9, z1 + 1, 0);       // clear the space (trees, hills)
    for (let y = h + 1; y <= h + 3; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const edgeX = x === x0 || x === x1, edgeZ = z === z0 || z === z1; if (!edgeX && !edgeZ) continue;
      let id = edgeX && edgeZ ? log : wood;
      if (y === h + 2 && !(edgeX && edgeZ) && ((edgeX && Math.abs(z - cz) === 1) || (edgeZ && Math.abs(x - cx) === 1))) id = B.glass;
      W.set(x, y, z, id);
    }
    // the door
    const [ddx, ddz] = side === 0 ? [x1, cz] : side === 1 ? [x0, cz] : side === 4 ? [cx, z1] : [cx, z0];
    W.set(ddx, h + 1, ddz, 0); W.set(ddx, h + 2, ddz, 0);
    // roof: two steps and a ridge
    W.fill(x0 - 1, h + 4, z0 - 1, x1 + 1, h + 4, z1 + 1, wood);
    W.fill(x0, h + 5, z0, x1, h + 5, z1, wood);
    if (w >= d) W.fill(x0 + 1, h + 6, cz, x1 - 1, h + 6, cz, log); else W.fill(cx, h + 6, z0 + 1, cx, h + 6, z1 - 1, log);
    // furniture
    const ins = [[x0 + 1, z0 + 1], [x1 - 1, z0 + 1], [x0 + 1, z1 - 1], [x1 - 1, z1 - 1]].filter(([x, z]) => Math.abs(x - ddx) + Math.abs(z - ddz) > 2);
    const pick = () => ins.splice(Math.floor(R() * ins.length), 1)[0];
    let s = pick(); if (s) W.set(s[0], h + 1, s[1], B.chest_loot);
    s = pick(); if (s) W.set(s[0], h + 1, s[1], R() < 0.5 ? B.craft_table : B.furnace);
    s = pick(); if (s) { W.set(s[0], h + 1, s[1], R() < 0.5 ? B.bookshelf : B.hay); }
    W.set(cx, h + 3, cz, B.lantern);
    if (R() < 0.6) W.set(cx + (ddx === x0 || ddx === x1 ? 0 : 1), h + 1, cz + (ddx === x0 || ddx === x1 ? 1 : 0), [B.wool_red, B.wool_yellow, B.wool_green, B.wool_pink][Math.floor(R() * 4)]);
  },
  farm(W, cx, cz, R) {
    const h = W.h(cx, cz); if (h <= SEA) return;
    W.fill(cx - 4, h + 1, cz - 3, cx + 4, h + 4, cz + 3, 0);
    for (let x = cx - 4; x <= cx + 4; x++) for (let z = cz - 3; z <= cz + 3; z++) {
      const edge = x === cx - 4 || x === cx + 4 || z === cz - 3 || z === cz + 3;
      W.fill(x, h - 2, z, x, h - 1, z, B.dirt);
      if (edge) W.set(x, h, z, B.log_oak);
      else if (z === cz) W.set(x, h, z, B.water);
      else { W.set(x, h, z, B.dirt); W.set(x, h + 1, z, B.wheat_crop); }
    }
    W.set(cx + 5, h + 1, cz - 3, B.hay); W.set(cx + 5, h + 1, cz - 2, B.hay); W.set(cx + 5, h + 2, cz - 3, B.hay);
  },
  temple(W, p, R) {
    const h = W.h(p.x, p.z), cx = p.x, cz = p.z;
    W.fill(cx - 11, h - 3, cz - 11, cx + 11, h, cz + 11, B.sandstone);
    for (let k = 1; k <= 10; k++) for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) {
      const m = Math.max(Math.abs(dx), Math.abs(dz)), x = cx + dx, z = cz + dz, y = h + k;
      if (m > 10 - k + 1) { W.set(x, y, z, 0); continue; }
      if (m > 10 - k) { W.set(x, y, z, k % 3 === 0 ? B.cut_sandstone : B.sandstone); continue; }
      if (m <= 4 && k <= 5) W.set(x, y, z, 0);                       // the hall inside
      else W.set(x, y, z, B.sandstone);
    }
    for (const k of [2, 5, 8]) for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === 11 - k) W.set(cx + dx, h + k, cz + dz, B.terra_orange);
    // entrance on the south side
    W.fill(cx - 1, h + 1, cz + 4, cx + 1, h + 3, cz + 11, 0);
    W.fill(cx - 2, h + 1, cz + 11, cx + 2, h + 4, cz + 11, 0);
    // floor pattern
    for (let d = -4; d <= 4; d++) { W.set(cx + d, h, cz, B.terra_orange); W.set(cx, h, cz + d, B.terra_orange); }
    W.set(cx, h, cz, B.terra_white); W.set(cx, h + 5, cz, B.lantern);
    // the hidden chamber below, reached through a hole in the middle of the floor
    W.fill(cx - 4, h - 9, cz - 4, cx + 4, h - 1, cz + 4, B.sandstone);
    W.fill(cx - 3, h - 8, cz - 3, cx + 3, h - 4, cz + 3, 0);
    W.fill(cx, h - 3, cz, cx, h, cz, 0);
    W.fill(cx - 3, h - 9, cz - 3, cx + 3, h - 9, cz + 3, B.cut_sandstone);
    for (const [dx, dz] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) W.set(cx + dx, h - 8, cz + dz, B.chest_loot_rare);
    W.set(cx, h - 9, cz, B.hay);   // something soft to land on
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) W.set(cx + dx, h - 5, cz + dz, B.cobweb);
  },
  well(W, p) {
    const h = W.h(p.x, p.z), x = p.x, z = p.z;
    W.fill(x - 2, h - 3, z - 2, x + 2, h, z + 2, B.sandstone); W.fill(x, h - 2, z, x, h, z, B.water);
    W.fill(x - 2, h + 1, z - 2, x + 2, h + 4, z + 2, 0);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) W.fill(x + dx, h + 1, z + dz, x + dx, h + 2, z + dz, B.cut_sandstone);
    W.fill(x - 1, h + 3, z - 1, x + 1, h + 3, z + 1, B.cut_sandstone);
  },
  igloo(W, p, R) {
    const h = W.h(p.x, p.z), cx = p.x, cz = p.z;
    for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) for (let dy = 0; dy <= 5; dy++) {
      const d = Math.hypot(dx, dy * 1.2, dz), x = cx + dx, z = cz + dz, y = h + 1 + dy;
      if (d <= 2.7) W.set(x, y, z, 0); else if (d <= 3.7) W.set(x, y, z, B.snow);
    }
    W.fill(cx - 3, h, cz - 3, cx + 3, h, cz + 3, B.wool);
    W.fill(cx, h + 1, cz + 2, cx, h + 2, cz + 5, 0);
    for (const s of [-1, 1]) W.fill(cx + s, h + 1, cz + 3, cx + s, h + 3, cz + 4, B.snow); W.fill(cx, h + 3, cz + 3, cx, h + 3, cz + 4, B.snow);
    W.set(cx - 2, h + 1, cz - 1, B.chest_loot); W.set(cx + 2, h + 1, cz - 1, B.furnace); W.set(cx + 1, h + 1, cz - 2, B.craft_table);
    W.set(cx - 1, h + 1, cz - 2, B.wool_red); W.set(cx, h + 4, cz, B.lantern);
  },
  tower(W, p, R) {
    const h = W.h(p.x, p.z), cx = p.x, cz = p.z, H = 12 + Math.floor(R() * 5);
    const brick = () => { const r = R(); return r < 0.25 ? B.mossy_bricks : r < 0.45 ? B.cracked_bricks : r < 0.55 ? B.mossy_cobble : B.stonebricks; };
    W.fill(cx - 3, h - 2, cz - 3, cx + 3, h, cz + 3, B.cobble);
    for (let y = h + 1; y <= h + H; y++) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const d = Math.hypot(dx, dz), x = cx + dx, z = cz + dz;
      if (d <= 2.4) W.set(x, y, z, 0);
      else if (d <= 3.4) { if (y > h + H - 3 && R() < 0.4) W.set(x, y, z, 0); else W.set(x, y, z, (y - h) % 4 === 2 && (dx === 0 || dz === 0) ? 0 : brick()); }
    }
    W.fill(cx, h + 1, cz + 3, cx, h + 2, cz + 3, 0);   // doorway
    // spiral steps up the inside
    for (let y = h + 1; y < h + H - 1; y++) { const a = (y - h) * 0.95; W.set(cx + Math.round(Math.cos(a) * 2), y, cz + Math.round(Math.sin(a) * 2), brick()); }
    // a broken floor at the top with the chest
    const ty = h + H - 1, ea = (ty - h) * 0.95, ex = Math.round(Math.cos(ea) * 2), ez = Math.round(Math.sin(ea) * 2);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.hypot(dx, dz) <= 2.4 && !(Math.abs(dx - ex) <= 1 && Math.abs(dz - ez) <= 1) && R() < 0.85) W.set(cx + dx, ty, cz + dz, brick());
    W.set(cx - ex, ty + 1, cz - ez, B.chest_loot); W.set(cx - ex, ty, cz - ez, B.stonebricks);
    for (let i = 0; i < 4; i++) W.soft(cx + Math.round((R() - 0.5) * 4), h + 2 + Math.floor(R() * (H - 4)), cz + Math.round((R() - 0.5) * 4), B.cobweb);
  },
  portal(W, p, R) {
    const h = W.h(p.x, p.z), cx = p.x, cz = p.z, ax = R() < 0.5;
    for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) { const d = Math.hypot(dx, dz); if (d < 5 - R() * 1.5) { const x = cx + dx, z = cz + dz, y = W.h(x, z); if (Math.abs(y - h) < 3) W.set(x, y, z, R() < 0.6 ? B.cinderrock : R() < 0.5 ? B.ashsand : B.obsidian); } }
    W.fill(cx - 2, h + 1, cz - 2, cx + 2, h + 6, cz + 2, 0);
    // a 4x5 frame with some pieces missing
    const put = (i, y) => { if (R() < 0.78) W.set(cx + (ax ? i : 0), y, cz + (ax ? 0 : i), B.obsidian); else if (y === h + 1) W.set(cx + (ax ? i : 0), y, cz + (ax ? 0 : i), B.cinderrock); };
    for (let i = -1; i <= 2; i++) { put(i, h + 1); put(i, h + 5); }
    for (let y = h + 2; y <= h + 4; y++) { put(-1, y); put(2, y); }
    W.set(cx + (ax ? 0 : 3), h + 1, cz + (ax ? 3 : 0), B.chest_loot_rare);
    if (R() < 0.5) W.set(cx + (ax ? 2 : -3), h + 1, cz + (ax ? -3 : 2), B.gold_block);
  },

  /* ---------- underground ---------- */
  dungeon(W, p, R) {
    const { x: cx, y: fy, z: cz } = p, hx = 3 + (R() < 0.5 ? 1 : 0), hz = 3;
    for (let x = cx - hx - 1; x <= cx + hx + 1; x++) for (let z = cz - hz - 1; z <= cz + hz + 1; z++) for (let y = fy - 1; y <= fy + 4; y++) {
      const wall = x === cx - hx - 1 || x === cx + hx + 1 || z === cz - hz - 1 || z === cz + hz + 1 || y === fy - 1 || y === fy + 4;
      W.set(x, y, z, wall ? (R() < 0.45 ? B.mossy_cobble : B.cobble) : 0);
    }
    W.set(cx - hx, fy, cz, B.chest_loot_rare); if (R() < 0.6) W.set(cx + hx, fy, cz + 1, B.chest_loot_rare);
    for (const [dx, dz] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]]) if (R() < 0.6) W.set(cx + dx, fy + 3, cz + dz, B.cobweb);
    W.set(cx, fy + 3, cz, B.lantern);
    // a short tunnel out so caves and mineshafts can find it
    const dir = R() < 0.5 ? 1 : -1; for (let k = hz + 1; k <= hz + 8; k++) { W.set(cx, fy, cz + dir * k, 0); W.set(cx, fy + 1, cz + dir * k, 0); }
  },
  mine(W, p, R) {
    const y = p.y;
    const corridor = (x, z, dx, dz, len) => {
      for (let i = 0; i < len; i++) {
        const cx = x + dx * i, cz = z + dz * i;
        if (W.h(cx, cz) < y + 6) return;   // don't break out into the sky or the sea
        for (let s = -1; s <= 1; s++) {
          const px = cx + (dz ? s : 0), pz = cz + (dx ? s : 0);
          for (let k = 0; k < 3; k++) W.set(px, y + k, pz, 0);
          const below = W.get(px, y - 1, pz); if (below === 0 || below === B.water || below === B.lava) W.set(px, y - 1, pz, B.planks_oak);
          const hr = hash3(px, y, pz, p.seed);
          if (s !== 0 && hr < 0.03) W.set(px, y + 2, pz, B.cobweb);
          if (s !== 0 && hr > 0.996 && i % 4 !== 0) W.set(px, y, pz, B.chest_loot_rare);
        }
        if (i % 4 === 0) {   // wooden supports
          for (const s of [-1, 1]) { const px = cx + (dz ? s : 0), pz = cz + (dx ? s : 0); W.set(px, y, pz, B.log_oak); W.set(px, y + 1, pz, B.log_oak); }
          for (let s = -1; s <= 1; s++) W.set(cx + (dz ? s : 0), y + 2, cz + (dx ? s : 0), B.planks_oak);
          if (hash3(cx, y + 7, cz, p.seed) < 0.35) W.set(cx, y, cz, B.torch);
        }
      }
    };
    const L = 26 + Math.floor(R() * 24);
    corridor(p.x - L, p.z, 1, 0, L * 2);
    for (let i = -L + 6; i < L - 4; i += 10 + Math.floor(R() * 6)) { const len = 10 + Math.floor(R() * 18); if (R() < 0.75) corridor(p.x + i, p.z + 2, 0, 1, len); if (R() < 0.75) corridor(p.x + i, p.z - 2, 0, -1, len); }
  },

  /* ---------- other dimensions ---------- */
  fortress(W, p, R) {
    const { x: cx, y, z: cz } = p, L = 34, along = (i, s, yy, id) => p.axis ? W.set(cx + s, yy, cz + i, id) : W.set(cx + i, yy, cz + s, id);
    for (let i = -L; i <= L; i++) {
      for (let s = -2; s <= 2; s++) { along(i, s, y, B.ember_bricks); for (let k = 1; k <= 4; k++) along(i, s, y + k, Math.abs(s) === 2 && k === 1 ? B.ember_bricks : 0); }
      if (i % 6 === 0) { along(i, -2, y + 2, B.glowshard); along(i, 2, y + 2, B.glowshard); }
      if (i % 10 === 0) for (let yy = 20; yy < y; yy++) for (let s = -1; s <= 1; s++) for (let t = -1; t <= 1; t++) along(i + t, s, yy, B.ember_bricks);
    }
    // a tower at each end with a chest inside
    for (const e of [-L, L]) {
      for (let yy = y; yy <= y + 7; yy++) for (let a = -3; a <= 3; a++) for (let s = -3; s <= 3; s++) { const wall = Math.abs(a) === 3 || Math.abs(s) === 3 || yy === y || yy === y + 7; along(e + a, s, yy, wall ? B.ember_bricks : 0); }
      for (let k = 1; k <= 3; k++) for (let s = -1; s <= 1; s++) along(e - Math.sign(e) * 3, s, y + k, 0);
      along(e + Math.sign(e) * 2, 0, y + 1, B.chest_loot_epic); along(e, 0, y + 6, B.glowshard);
      for (let yy = 20; yy < y; yy++) for (let a = -2; a <= 2; a++) for (let s = -2; s <= 2; s++) along(e + a, s, yy, B.ember_bricks);
    }
  },
  spire(W, p, R) {
    const { x: cx, y: base, z: cz } = p, H = 16 + Math.floor(R() * 6);
    for (let y = base - 3; y <= base + H; y++) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const d = Math.hypot(dx, dz), x = cx + dx, z = cz + dz;
      if (y <= base) { if (d <= 3.4) W.set(x, y, z, B.void_bricks); continue; }
      if (d <= 2.3) W.set(x, y, z, 0); else if (d <= 3.4) W.set(x, y, z, (y - base) % 5 === 3 && (dx === 0 || dz === 0) ? B.glass : B.void_bricks);
    }
    W.fill(cx, base + 1, cz + 3, cx, base + 2, cz + 3, 0);
    for (let y = base + 1; y < base + H - 1; y++) { const a = (y - base) * 0.95; W.set(cx + Math.round(Math.cos(a) * 2), y, cz + Math.round(Math.sin(a) * 2), B.void_bricks); }
    const ty = base + H, ea = (ty - 1 - base) * 0.95, ex = Math.round(Math.cos(ea) * 2), ez = Math.round(Math.sin(ea) * 2);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.hypot(dx, dz) <= 2.4 && !(Math.abs(dx - ex) <= 1 && Math.abs(dz - ez) <= 1)) W.set(cx + dx, ty, cz + dz, B.void_bricks);
    W.set(cx - ex, ty + 1, cz - ez, B.chest_loot_epic); W.set(cx, ty + 4, cz, B.lantern);
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) W.fill(cx + dx, ty, cz + dz, cx + dx, ty + 3, cz + dz, B.void_bricks);
  },

  /* ---------- loot ---------- */
  // [item, min, max, weight, extra data]
  LOOT: {
    common: { n: [4, 7], t: [[286, 1, 3, 8], [273, 1, 3, 6], [287, 2, 7, 6], [257, 2, 8, 8], [258, 1, 4, 6], [56, 4, 12, 6], [275, 1, 4, 5], [262, 1, 3, 4], [264, 1, 3, 5], [259, 1, 2, 3], [268, 2, 8, 4], [20, 4, 12, 4], [281, 1, 4, 4], [277, 1, 3, 2], [278, 1, 3, 2], [304, 1, 1, 2], [276, 1, 1, 1]] },
    rare: { n: [5, 8], t: [[258, 2, 6, 8], [259, 1, 4, 6], [260, 1, 2, 3], [284, 1, 1, 2], [276, 1, 1, 3], [268, 4, 12, 5], [32, 1, 4, 3], [272, 3, 9, 5], [42, 1, 3, 3], [267, 2, 6, 5], [286, 1, 3, 5], [257, 3, 10, 6], [308, 1, 1, 2], [310, 1, 1, 1], [270, 1, 2, 2], [275, 2, 6, 4]] },
    epic: { n: [6, 9], t: [[260, 2, 5, 8], [284, 1, 2, 5], [259, 3, 8, 6], [258, 4, 10, 6], [271, 1, 2, 4], [270, 2, 4, 5], [315, 1, 1, 2, { ench: { sharp: 2 } }], [312, 1, 1, 2, { ench: { eff: 2 } }], [72, 1, 1, 1], [276, 1, 1, 3], [268, 8, 16, 4], [32, 2, 6, 3]] },
  },
  lootFor(kind, x, y, z, seed) {
    const T = this.LOOT[kind] || this.LOOT.common, R = rng((hash3(x, y, z, seed) * 4294967296) >>> 0), items = new Array(27).fill(null);
    const total = T.t.reduce((s, e) => s + e[3], 0), n = T.n[0] + Math.floor(R() * (T.n[1] - T.n[0] + 1));
    for (let k = 0; k < n; k++) {
      let r = R() * total, e = T.t[0]; for (const c of T.t) { r -= c[3]; if (r <= 0) { e = c; break; } }
      let slot = Math.floor(R() * 27), tries = 0; while (items[slot] && tries++ < 30) slot = Math.floor(R() * 27);
      if (items[slot]) continue;
      items[slot] = { id: e[0], n: Math.min(stackOf(e[0]), e[1] + Math.floor(R() * (e[2] - e[1] + 1))), data: e[4] ? JSON.parse(JSON.stringify(e[4])) : null };
    }
    return items;
  },
};
