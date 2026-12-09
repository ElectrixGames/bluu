/* ============================================================
   WORLD: chunks, the 3 world generators, block access, raycast
   ============================================================ */
const SEA = 30;
const cidx = (x, y, z) => x + (z << 4) + (y << 8);
const ckey = (cx, cz) => cx + ',' + cz;
const BIOMES = ['Plains', 'Forest', 'Desert', 'Snowy Taiga', 'Badlands'];
const VOID_PILLARS = (() => { const a = []; for (let i = 0; i < 10; i++) { const ang = i / 10 * Math.PI * 2; a.push({ x: Math.round(Math.cos(ang) * 34), z: Math.round(Math.sin(ang) * 34), r: 2 + (i % 3), top: 62 + ((i * 7) % 5) * 4 }); } return a; })();
const VOID_ARRIVE = { x: 72, y: 47, z: 0 };

class Gen {
  constructor(seed, dim) {
    this.seed = seed; this.dim = dim;
    this.n1 = new Noise(seed); this.n2 = new Noise(seed + 101); this.n3 = new Noise(seed + 202); this.n4 = new Noise(seed + 303); this.n5 = new Noise(seed + 404);
    this.legacy = new Set();   // chunks saved before structures existed are generated without them
  }
  /* --- overworld biome + height for a column --- */
  column(x, z) {
    const N = this.n1, temp = this.n2.fbm2(x / 700, z / 700, 2) * 1.6, moist = this.n3.fbm2(x / 520 + 40, z / 520, 2) * 1.6;
    const hills = N.fbm2(x / 140, z / 140, 4), detail = N.n2(x / 32, z / 32);
    const wTaiga = smooth(clamp((-temp - 0.15) / 0.3, 0, 1)), hot = smooth(clamp((temp - 0.15) / 0.3, 0, 1));
    const wBad = hot * smooth(clamp((moist - 0.0) / 0.3, 0, 1)), wDes = hot - wBad, wPl = Math.max(0, 1 - wTaiga - hot);
    const hPl = 35 + hills * 9 + detail * 2;
    const hDes = 34 + hills * 4 + Math.abs(this.n4.n2(x / 22, z / 46)) * 5;
    const ridge = Math.pow(1 - Math.abs(this.n4.n2(x / 230, z / 230)), 3);
    const hTai = 37 + hills * 12 + ridge * 34;
    let hb = 36 + Math.max(0, hills + 0.25) * 34; hb = Math.floor(hb / 4) * 4 + (detail > 0.6 ? 1 : 0);
    let h = (hPl * wPl + hDes * wDes + hTai * wTaiga + hb * wBad) / Math.max(0.001, wPl + wDes + wTaiga + wBad);
    h = clamp(Math.round(h), 4, CH - 14);
    let biome = 0, best = wPl;
    if (wDes > best) { biome = 2; best = wDes; } if (wTaiga > best) { biome = 3; best = wTaiga; } if (wBad > best) { biome = 4; best = wBad; }
    if (biome === 0 && moist > 0.12) biome = 1;
    return { h, biome, moist };
  }
  /* --- low resolution 3D noise grid, read back with interpolation (fast caves) --- */
  grid3(cx, cz, noise, sx, sy, sz, ox) {
    const gx = 5, gy = (CH >> 2) + 1, g = new Float32Array(gx * gy * gx);
    for (let i = 0; i < gx; i++) for (let k = 0; k < gx; k++) for (let j = 0; j < gy; j++) g[(i * gx + k) * gy + j] = noise.n3((cx * 16 + i * 4) / sx + (ox || 0), (j * 4) / sy, (cz * 16 + k * 4) / sz);
    return (x, y, z) => {
      const fx = x / 4, fy = y / 4, fz = z / 4, x0 = fx | 0, y0 = fy | 0, z0 = fz | 0, tx = fx - x0, ty = fy - y0, tz = fz - z0;
      const at = (a, b, c) => g[((x0 + a) * gx + z0 + c) * gy + Math.min(gy - 1, y0 + b)];
      const c00 = lerp(at(0, 0, 0), at(1, 0, 0), tx), c10 = lerp(at(0, 1, 0), at(1, 1, 0), tx), c01 = lerp(at(0, 0, 1), at(1, 0, 1), tx), c11 = lerp(at(0, 1, 1), at(1, 1, 1), tx);
      return lerp(lerp(c00, c10, ty), lerp(c01, c11, ty), tz);
    };
  }
  chunk(cx, cz) {
    const b = new Uint8Array(CS * CS * CH);
    if (this.dim === DIM_EMBER) this.ember(b, cx, cz); else if (this.dim === DIM_VOID) this.voidIsles(b, cx, cz); else this.over(b, cx, cz);
    if (!this.legacy.has(ckey(cx, cz))) STRUCT.stamp(this, b, cx, cz);
    return b;
  }
  over(b, cx, cz) {
    const cols = [];
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) cols.push(this.column(cx * 16 + x, cz * 16 + z));
    const caveA = this.grid3(cx, cz, this.n4, 26, 16, 26), caveB = this.grid3(cx, cz, this.n5, 26, 16, 26), cheese = this.grid3(cx, cz, this.n3, 70, 34, 70, 9);
    const R = rng(Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ this.seed);
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const { h, biome } = cols[z * 16 + x], wx = cx * 16 + x, wz = cz * 16 + z;
      const beach = h <= SEA + 1 && biome !== 4;
      for (let y = 0; y < CH; y++) {
        let id = 0;
        if (y === 0 || (y < 3 && hash3(wx, y, wz, this.seed) < 0.5)) id = B.bedrock;
        else if (y <= h) {
          const depth = h - y;
          if (biome === 2) id = depth < 4 ? B.sand : depth < 9 ? B.sandstone : B.stone;
          else if (biome === 4) { const band = [B.terra_orange, B.terra, B.terra_yellow, B.terra_brown, B.terra_red, B.terra_white, B.terra_orange, B.terra_red][(y + ((this.n2.n2(wx / 40, wz / 40) * 3) | 0)) & 7]; id = depth < 12 ? band : B.stone; if (depth === 0 && h > 44) id = B.terra_orange; }
          else if (beach && depth < 4) id = depth < 3 ? B.sand : B.sandstone;
          else if (biome === 3) id = depth === 0 ? (h > 66 ? B.snow : (h > SEA ? B.snowgrass : B.dirt)) : depth < 4 ? (h > 70 ? B.stone : B.dirt) : B.stone;
          else id = depth === 0 ? (h >= SEA ? B.grass : B.dirt) : depth < 4 ? B.dirt : B.stone;
          if (id === B.grass && h < SEA) id = B.dirt;
          // caves
          if (y > 2 && y < h - 1 || (y >= h - 1 && h > SEA + 3 && y > 2)) {
            const a = caveA(x, y, z), c = caveB(x, y, z);
            const worm = a * a + c * c < 0.0105, big = cheese(x, y, z) > 0.56 && y < h - 6;
            if ((worm || big) && !(h <= SEA + 2 && y > SEA - 6)) id = y <= 9 ? B.lava : 0;
          }
        } else if (y <= SEA) id = (biome === 3 && y === SEA) ? B.ice : B.water;
        b[cidx(x, y, z)] = id;
      }
    }
    // ores and blobs
    const vein = (id, n, y0, y1, size, inside) => { for (let i = 0; i < n; i++) { let x = R() * 16, y = y0 + R() * (y1 - y0), z = R() * 16; for (let k = 0; k < size; k++) { const ix = x | 0, iy = y | 0, iz = z | 0; if (ix >= 0 && ix < 16 && iz >= 0 && iz < 16 && iy > 0 && iy < CH) { const c = cidx(ix, iy, iz); if (inside.includes(b[c])) b[c] = id; } x += R() * 2 - 1; y += R() * 2 - 1; z += R() * 2 - 1; } } };
    const ST = [B.stone];
    vein(B.ore_coal, 18, 6, 72, 9, ST); vein(B.ore_iron, 11, 5, 52, 6, ST); vein(B.ore_gold, 3, 4, 30, 6, ST); vein(B.ore_diamond, 2, 3, 15, 4, ST);
    vein(B.ore_spark, 5, 4, 18, 6, ST); vein(B.gravel, 4, 5, 60, 12, ST); vein(B.dirt, 3, 10, 60, 10, ST); vein(B.obsidian, 2, 3, 11, 5, [B.stone, B.lava]);
    if (cols.some(c => c.biome === 4)) vein(B.ore_gold, 6, 30, 70, 5, [B.terra, B.terra_orange, B.terra_red, B.terra_yellow, B.terra_brown, B.terra_white, B.stone]);
    // trees and plants (look a little past the edges so trees cross chunk borders)
    for (let wz = cz * 16 - 3; wz < cz * 16 + 19; wz++) for (let wx = cx * 16 - 3; wx < cx * 16 + 19; wx++) {
      const r = hash3(wx, 7, wz, this.seed); if (r > 0.12) continue;
      const lx = wx - cx * 16, lz = wz - cz * 16, inside = lx >= 0 && lx < 16 && lz >= 0 && lz < 16;
      const col = inside ? cols[lz * 16 + lx] : this.column(wx, wz), h = col.h, bi = col.biome;
      if (h < SEA + 1) continue;
      const top = inside ? b[cidx(lx, h, lz)] : (bi === 2 ? B.sand : bi === 3 ? B.snowgrass : B.grass);
      const set = (x, y, z, id, soft) => { const ax = x - cx * 16, az = z - cz * 16; if (ax < 0 || ax > 15 || az < 0 || az > 15 || y <= 0 || y >= CH) return; const c = cidx(ax, y, az); if (soft && b[c]) return; b[c] = id; };
      const r2 = hash3(wx, 9, wz, this.seed);
      if (bi === 1 || bi === 0) {
        if (top !== B.grass) continue;
        const dens = bi === 1 ? 0.05 : 0.005;
        if (r < dens) {
          const birch = bi === 1 && r2 < 0.35, th = (birch ? 5 : 4) + ((r2 * 3) | 0), log = birch ? B.log_birch : B.log_oak, lf = birch ? B.leaves_birch : B.leaves_oak;
          for (let dy = -2; dy <= 1; dy++) { const rad = dy < 0 ? 2 : 1; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) { if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy === 1 || hash3(wx + dx, dy, wz + dz, 5) < 0.5)) continue; set(wx + dx, h + th + dy, wz + dz, lf, true); } }
          for (let y = 1; y <= th; y++) set(wx, h + y, wz, log);
          set(wx, h, wz, B.dirt);
        } else if (inside && r < 0.11 && bi === 0) set(wx, h + 1, wz, r < 0.012 ? (r2 < 0.5 ? B.flower_red : B.flower_yellow) : B.tallgrass, true);
        else if (inside && r < 0.06 && bi === 1) set(wx, h + 1, wz, r < 0.056 ? B.tallgrass : B.flower_red, true);
      } else if (bi === 3) {
        if (top !== B.snowgrass && top !== B.grass) continue;
        if (r < 0.035) {
          const th = 6 + ((r2 * 4) | 0);
          for (let y = 1; y <= th; y++) set(wx, h + y, wz, B.log_spruce);
          for (let dy = 0; dy < th - 1; dy++) { const yy = h + th + 1 - dy, rad = dy === 0 ? 0 : (dy % 2 ? 1 : 2) - (dy > th - 3 ? 1 : 0); for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) if (Math.abs(dx) + Math.abs(dz) <= rad + 1) set(wx + dx, yy, wz + dz, B.leaves_spruce, true); }
          set(wx, h + th + 2, wz, B.leaves_spruce, true);
        } else if (inside && r < 0.07) set(wx, h + 1, wz, B.snow_layer, true);
      } else if (bi === 2) {
        if (top !== B.sand) continue;
        if (r < 0.006) { const th = 1 + ((r2 * 3) | 0); for (let y = 1; y <= th; y++) set(wx, h + y, wz, B.cactus); }
        else if (inside && r < 0.014) set(wx, h + 1, wz, B.deadbush, true);
      } else if (bi === 4) { if (inside && r < 0.01) set(wx, h + 1, wz, B.deadbush, true); }
    }
  }
  ember(b, cx, cz) {
    const A = this.grid3(cx, cz, this.n1, 44, 28, 44), Bn = this.grid3(cx, cz, this.n2, 16, 14, 16), G = this.grid3(cx, cz, this.n3, 10, 10, 10);
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const wx = cx * 16 + x, wz = cz * 16 + z;
      for (let y = 0; y < CH; y++) {
        let id;
        if (y === 0 || y === CH - 1 || (y < 4 && hash3(wx, y, wz, this.seed) < 0.6) || (y > CH - 5 && hash3(wx, y, wz, this.seed + 1) < 0.6)) id = B.bedrock;
        else {
          const v = A(x, y, z) + Bn(x, y, z) * 0.35 - Math.abs(y - 46) / 70 + 0.25;
          id = v > 0.28 ? 0 : B.cinderrock;
          if (!id && y <= 22) id = B.lava;
        }
        b[cidx(x, y, z)] = id;
      }
      // decorate: ashsand floors, glowshards hanging from ceilings, gravel
      for (let y = CH - 3; y > 1; y--) {
        const c = cidx(x, y, z), id = b[c];
        if (id === B.cinderrock && b[cidx(x, y + 1, z)] === 0 && y > 22) { if (this.n4.n2(wx / 18, wz / 18) > 0.35) { b[c] = B.ashsand; if (b[cidx(x, y - 1, z)] === B.cinderrock) b[cidx(x, y - 1, z)] = B.ashsand; } else if (this.n5.n2(wx / 12 + 9, wz / 12) > 0.6) b[c] = B.gravel; }
        if (id === B.cinderrock && b[cidx(x, y - 1, z)] === 0 && G(x, y, z) > 0.45) { const len = 1 + (hash3(wx, y, wz, 3) * 4 | 0); for (let k = 0; k < len && y - k > 23; k++) if (b[cidx(x, y - k, z)] === 0 || k === 0) b[cidx(x, y - k, z)] = B.glowshard; }
      }
    }
  }
  voidIsles(b, cx, cz) {
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const wx = cx * 16 + x, wz = cz * 16 + z, r = Math.hypot(wx, wz);
      // main island
      if (r < 64) {
        const k = 1 - (r / 64) * (r / 64), top = 48 + Math.round(this.n1.n2(wx / 30, wz / 30) * 2 * k), bot = 48 - Math.round(k * 24 + this.n2.n2(wx / 12, wz / 12) * 3 * k);
        for (let y = Math.max(1, bot); y <= top; y++) b[cidx(x, y, z)] = B.voidstone;
      }
      // little outer islands
      if (r > 110) {
        const v = this.n3.n2(wx / 70, wz / 70);
        if (v > 0.45) { const k = (v - 0.45) / 0.55, top = 44 + Math.round(this.n4.n2(wx / 20, wz / 20) * 4), th = Math.round(k * 22); for (let y = top - th; y <= top; y++) if (y > 0) b[cidx(x, y, z)] = B.voidstone; }
      }
      for (const p of VOID_PILLARS) { const d = Math.hypot(wx - p.x, wz - p.z); if (d <= p.r + 0.3) for (let y = 30; y <= p.top; y++) b[cidx(x, y, z)] = B.obsidian; }
      // arrival platform (5x5 obsidian floating near the island)
      if (Math.abs(wx - VOID_ARRIVE.x) <= 2 && Math.abs(wz - VOID_ARRIVE.z) <= 2) { b[cidx(x, VOID_ARRIVE.y, z)] = B.obsidian; for (let y = VOID_ARRIVE.y + 1; y < VOID_ARRIVE.y + 4; y++) b[cidx(x, y, z)] = 0; }
    }
  }
}

/* ---------- chunk + dimension containers ---------- */
class Chunk {
  constructor(cx, cz, blocks) { this.cx = cx; this.cz = cz; this.b = blocks; this.mesh = null; this.dirty = true; this.edited = false; }
}
class Dim {
  constructor(world, d) {
    this.world = world; this.d = d; this.gen = new Gen(world.seed + d * 1000, d);
    this.gen.legacy = new Set((world.legacy && world.legacy[d]) || []);
    this.chunks = new Map(); this.edits = new Map();   // edits: chunk key -> Uint8Array (player changes are kept here)
    this.meta = new Map();   // "x,y,z" -> extra block data (facing, lever on, chests, furnaces, note pitch ...)
    this.power = new Map();  // sparkdust power levels
    this.pending = new Map(); // multiplayer: block changes for chunks that aren't loaded yet
    this.snap = new Map();    // multiplayer: the host's saved changes, unpacked when a chunk loads
  }
  chunkAt(cx, cz, make) {
    const k = ckey(cx, cz); let c = this.chunks.get(k);
    if (!c && make) {
      const e = this.edits.get(k), s = !e && this.snap.get(k);
      c = new Chunk(cx, cz, e ? e : s ? rleApply(this.gen.chunk(cx, cz), s) : this.gen.chunk(cx, cz)); if (e || s) { c.edited = true; this.edits.set(k, c.b); this.snap.delete(k); }
      const pend = this.pending.get(k);
      if (pend) { for (const [i, id] of pend) c.b[i] = id; this.pending.delete(k); c.edited = true; this.edits.set(k, c.b); }
      this.chunks.set(k, c);
      // circuits inside this chunk need to be known again
      if (c.edited) for (let i = 0; i < c.b.length; i++) if (CIRC_IDS.has(c.b[i])) { this.circ = this.circ || new Set(); this.circ.add((cx * 16 + (i & 15)) + ',' + (i >> 8) + ',' + (cz * 16 + ((i >> 4) & 15))); }
    }
    return c;
  }
  get(x, y, z) {
    if (y < 0) return B.bedrock; if (y >= CH) return 0;
    const c = this.chunks.get(ckey(x >> 4, z >> 4)); if (!c) return 0;
    return c.b[cidx(x & 15, y, z & 15)];
  }
  // set a block and remember the change; returns the old id
  set(x, y, z, id, noMesh) {
    if (y < 0 || y >= CH) return 0;
    const c = this.chunkAt(x >> 4, z >> 4, true), i = cidx(x & 15, y, z & 15), old = c.b[i];
    if (old === id) return old;
    c.b[i] = id; c.edited = true; this.edits.set(ckey(c.cx, c.cz), c.b);
    if (!noMesh) this.touch(x, y, z, BLOCKS[id].light || BLOCKS[old].light || (isOpaque(id) !== isOpaque(old)));
    return old;
  }
  // mark chunks that need a new mesh (neighbours too when the change is on an edge or changes light)
  touch(x, y, z, light) {
    const r = light ? 15 : 1;
    const cx0 = (x - r) >> 4, cx1 = (x + r) >> 4, cz0 = (z - r) >> 4, cz1 = (z + r) >> 4;
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) { const c = this.chunks.get(ckey(cx, cz)); if (c) { c.dirty = true; if (cx === x >> 4 && cz === z >> 4) c.urgent = true; } }
  }
  metaAt(x, y, z) { return this.meta.get(x + ',' + y + ',' + z); }
  setMeta(x, y, z, v) { const k = x + ',' + y + ',' + z; if (v == null) this.meta.delete(k); else this.meta.set(k, v); if (typeof NET !== 'undefined' && NET.on) NET.sendMeta(this.d, k, v); }
  // highest solid block in a column (generates the chunk if needed)
  top(x, z) { this.chunkAt(x >> 4, z >> 4, true); for (let y = CH - 1; y > 0; y--) { const id = this.get(x, y, z); if (isSolid(id) || BLOCKS[id].kind === 'liquid') return y; } return 0; }
}

/* ---------- DDA voxel raycast ---------- */
function raycast(dim, ox, oy, oz, dx, dy, dz, maxD, hitLiquid) {
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
  const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
  const tdx = Math.abs(1 / dx), tdy = Math.abs(1 / dy), tdz = Math.abs(1 / dz);
  let tx = dx ? ((sx > 0 ? x + 1 - ox : ox - x) * tdx) : Infinity, ty = dy ? ((sy > 0 ? y + 1 - oy : oy - y) * tdy) : Infinity, tz = dz ? ((sz > 0 ? z + 1 - oz : oz - z) * tdz) : Infinity;
  let face = -1, t = 0;
  for (let i = 0; i < 256 && t <= maxD; i++) {
    const id = dim.get(x, y, z), bk = BLOCKS[id];
    if (id && (bk.kind !== 'liquid' || hitLiquid) && bk.kind !== 'portal' && bk.kind !== 'voidportal') {
      // thin blocks: check their real shape
      const sh = shapeOf(dim, x, y, z, id);
      if (!sh || rayBox(ox, oy, oz, dx, dy, dz, x + sh[0], y + sh[1], z + sh[2], x + sh[3], y + sh[4], z + sh[5]) != null) return { x, y, z, id, face, t, px: x + (face === 0 ? 1 : face === 1 ? -1 : 0), py: y + (face === 2 ? 1 : face === 3 ? -1 : 0), pz: z + (face === 4 ? 1 : face === 5 ? -1 : 0) };
    }
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; face = sx > 0 ? 1 : 0; }
    else if (ty < tz) { y += sy; t = ty; ty += tdy; face = sy > 0 ? 3 : 2; }
    else { z += sz; t = tz; tz += tdz; face = sz > 0 ? 5 : 4; }
  }
  return null;
}
function rayBox(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
  let tmin = -Infinity, tmax = Infinity;
  for (const [o, d, a, b] of [[ox, dx, x0, x1], [oy, dy, y0, y1], [oz, dz, z0, z1]]) {
    if (Math.abs(d) < 1e-9) { if (o < a || o > b) return null; continue; }
    let t1 = (a - o) / d, t2 = (b - o) / d; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return null;
  }
  return tmax < 0 ? null : Math.max(0, tmin);
}
// the visible/selectable box of a block (in 0..1 units), null means a full cube
function shapeOf(dim, x, y, z, id) {
  const k = BLOCKS[id].kind;
  if (k === 'cross') return id === B.snow_layer ? [0, 0, 0, 1, 0.125, 1] : [0.15, 0, 0.15, 0.85, 0.8, 0.85];
  if (k === 'torch') return [0.4, 0, 0.4, 0.6, 0.65, 0.6];
  if (k === 'flat') return [0, 0, 0, 1, 0.06, 1];
  if (k === 'plate') return [0.06, 0, 0.06, 0.94, 0.07, 0.94];
  if (k === 'lever' || k === 'button') { const m = dim.metaAt(x, y, z) || {}; return attachBox(m.face == null ? 2 : m.face, k === 'lever' ? [0.3, 0.7, 0.2] : [0.32, 0.68, 0.12]); }
  if (k === 'head') { const m = dim.metaAt(x, y, z) || {}; return headBox(m.f == null ? 2 : m.f); }
  if (k === 'cactus') return [0.0625, 0, 0.0625, 0.9375, 1, 0.9375];
  return null;
}
// a small box stuck to face f of the block below/behind it (face = which side of the support it is on)
function attachBox(face, s) {
  const [a, b, d] = s;
  switch (face) {
    case 2: return [a, 0, a, b, d, b]; case 3: return [a, 1 - d, a, b, 1, b];
    case 0: return [0, a, a, d, b, b]; case 1: return [1 - d, a, a, 1, b, b];
    case 4: return [a, a, 0, b, b, d]; default: return [a, a, 1 - d, b, b, 1];
  }
}
function headBox(f) { const t = 0.25; return f === 0 ? [1 - t, 0, 0, 1, 1, 1] : f === 1 ? [0, 0, 0, t, 1, 1] : f === 2 ? [0, 1 - t, 0, 1, 1, 1] : f === 3 ? [0, 0, 0, 1, t, 1] : f === 4 ? [0, 0, 1 - t, 1, 1, 1] : [0, 0, 0, 1, 1, t]; }
const FACE_DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
