/* ---------- building static meshes out of boxes ---------- */
class MeshB {
  constructor() { this.v = []; }
  // axis-aligned box with optional per-face shading and emission
  box(x0, y0, z0, x1, y1, z1, col, emit, rot) {
    const c = typeof col === 'string' ? hex(col) : col, e = emit || 0;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
    const cs = Math.cos(rot || 0), sn = Math.sin(rot || 0);
    for (const [n, q] of GL.CUBE) {
      const shade = n[1] > 0 ? 1 : n[1] < 0 ? 0.6 : n[0] ? 0.9 : 0.95;
      const nx = n[0] * cs + n[2] * sn, nz = -n[0] * sn + n[2] * cs;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const lx = q[i][0] * sx, lz = q[i][2] * sz;
        this.v.push(cx + lx * cs + lz * sn, cy + q[i][1] * sy, cz - lx * sn + lz * cs, nx, n[1], nz, c[0] * shade, c[1] * shade, c[2] * shade, e);
      }
    }
  }
  // flat quad on the ground (y), for road lines and decals
  flat(x0, z0, x1, z1, y, col, emit) { this.box(x0, y - 0.02, z0, x1, y, z1, col, emit); }
  build() { return GL.vao(new Float32Array(this.v)); }
}

/* ============================================================
   THE WORLD: the shared voxel mine (one mesh per layer) and the surface hub
   ============================================================ */
const W = RM.W, X0 = RM.X0, Z0 = RM.Z0, ROWS = RM.ROWS, CELLS = W * W * ROWS;
const MINE = {
  broken: new Uint8Array(CELLS), dmg: new Map(), meshes: [], dirty: new Set(), ice: null, maxLayer: RM.HIDDEN,
  load(b64, dmg) {
    const bin = atob(b64); this.broken.fill(0);
    for (let i = 0; i < CELLS; i++) if (bin.charCodeAt(i >> 3) & (1 << (i & 7))) this.broken[i] = 1;
    this.dmg = new Map(dmg || []); for (const l of RM.LAYERS) this.dirty.add(l.i);
  },
  solid(x, z, y) {   // cell coords; outside the shaft is bedrock (or open sky above ground)
    if (y < 0) return false;
    if (x < 0 || z < 0 || x >= W || z >= W || y >= ROWS) return true;
    const k = RM.cellKind(x, z, y); return k === 2 || (k === 1 && !this.broken[RM.idx(x, z, y)]);
  },
  breakCell(i) { if (this.broken[i]) return; this.broken[i] = 1; this.dmg.delete(i); this.touch(i); },
  touch(i) { const c = RM.cellOf(i), li = RM.rowLayer[c.y]; this.dirty.add(li); if (c.y > 0 && RM.rowLayer[c.y - 1] !== li) this.dirty.add(RM.rowLayer[c.y - 1]); if (c.y < ROWS - 1 && RM.rowLayer[c.y + 1] !== li) this.dirty.add(RM.rowLayer[c.y + 1]); },
  regen(li) { const l = RM.LAYERS[li]; for (let y = l.r0; y < l.r1; y++) for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const i = RM.idx(x, z, y); this.broken[i] = 0; this.dmg.delete(i); } this.dirty.add(li); if (li > 0) this.dirty.add(li - 1); if (li < RM.LAYERS.length - 1) this.dirty.add(li + 1); },
  // rebuild a few dirty layer meshes per frame
  update() {
    let n = 0;
    for (const li of this.dirty) { if (n++ > 3) break; this.dirty.delete(li); if (this.meshes[li]) GL.gl.deleteVertexArray(this.meshes[li].vao); this.meshes[li] = buildLayerMesh(li); }
  },
  allDirty() { for (const l of RM.LAYERS) this.dirty.add(l.i); },
};
const cellHash = (i) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// faces: normal, 4 corners (unit cube 0..1)
const FACES = [
  [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
  [[0, 1, 0], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]]], [[0, -1, 0], [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]]],
  [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
];
function buildLayerMesh(li) {
  const l = RM.LAYERS[li], v = [], col = hex(l.col), col2 = hex(l.col2), bed = hex(l.col).map(c => c * 0.45);
  const locked = li > MINE.maxLayer, iceOn = MINE.ice != null;
  const face = (fx, fy, fz, fi, c, emit) => {   // world corner of the cell + face index
    const [n, q] = FACES[fi], sh = n[1] > 0 ? 1 : n[1] < 0 ? 0.55 : n[0] ? 0.82 : 0.9;
    for (const k of [0, 1, 2, 0, 2, 3]) v.push(fx + q[k][0], fy + q[k][1], fz + q[k][2], n[0], n[1], n[2], c[0] * sh, c[1] * sh, c[2] * sh, 2 + (emit || 0));
  };
  for (let y = l.r0; y < l.r1; y++) for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const wx = X0 + x, wy = -y - 1, wz = Z0 + z, s = MINE.solid(x, z, y);
    if (s) {
      const kind = RM.cellKind(x, z, y), i = RM.idx(x, z, y), h = cellHash(i);
      let c, e = 0;
      if (kind === 2) c = hex('#4a4038');
      else {
        c = h < 0.18 ? col.map((v, k) => lerp(v, col2[k], 0.6)) : col.map(v => v * (0.9 + h * 0.2));
        if (l.abyssal && h > 0.93) { c = col2; e = 0.6; }
        if (h > 0.985) { c = hex(l.glow); e = 0.5; }   // glinting ore
        if (iceOn && RM.iceCell(i, MINE.ice)) { c = hex('#bfefff'); e = 0.35; }
        if (locked) c = c.map((v, k) => v * 0.35 + (k === 0 ? 0.12 : 0.02));
      }
      for (let fi = 0; fi < 6; fi++) {
        const n = FACES[fi][0], nx = x + n[0], ny = y - n[1], nz = z + n[2];   // rows grow downward
        if (nx < 0 || nz < 0 || nx >= W || nz >= W || ny >= ROWS) continue;
        if (ny < 0 || !MINE.solid(nx, nz, ny)) face(wx, wy, wz, fi, c, e);
      }
    } else {
      // open cells next to the edge of the shaft show the bedrock wall
      if (x === 0) face(wx - 1, wy, wz, 0, bed); if (x === W - 1) face(wx + 1, wy, wz, 1, bed);
      if (z === 0) face(wx, wy, wz - 1, 4, bed); if (z === W - 1) face(wx, wy, wz + 1, 5, bed);
      if (y === ROWS - 1) face(wx, wy - 1, wz, 2, bed);
    }
  }
  return GL.vao(new Float32Array(v));
}

/* ---------- the surface hub ---------- */
const HUB = { boxes: [], stalls: [], boards: [] };
function buildHub() {
  const mb = new MeshB(), B = HUB.boxes;
  const solidBox = (x0, y0, z0, x1, y1, z1, col, emit) => { mb.box(x0, y0, z0, x1, y1, z1, col, emit); B.push({ x0, y0, z0, x1, y1, z1 }); };
  // grass ground around the shaft, in checker tiles
  for (let x = -64; x < 64; x += 8) for (let z = -64; z < 64; z += 8) {
    if (x >= X0 - 8 && x < X0 + W && z >= Z0 - 8 && z < Z0 + W) continue;
    mb.box(x, -1, z, x + 8, 0, z + 8, ((x + z) / 8 & 1) ? '#4a9a4a' : '#52a552');
  }
  // the ground right around the hole (to the exact edge)
  mb.box(X0 - 8, -1, Z0 - 8, X0, 0, Z0 + W + 8, '#4a9a4a'); mb.box(X0 + W, -1, Z0 - 8, X0 + W + 8, 0, Z0 + W + 8, '#4a9a4a');
  mb.box(X0, -1, Z0 - 8, X0 + W, 0, Z0, '#52a552'); mb.box(X0, -1, Z0 + W, X0 + W, 0, Z0 + W + 8, '#52a552');
  // stone rim and wooden posts around the mine
  for (let i = -1; i <= W; i++) for (const [x, z] of [[X0 + i, Z0 - 1], [X0 + i, Z0 + W], [X0 - 1, Z0 + i], [X0 + W, Z0 + i]]) mb.box(x, 0, z, x + 1, 0.25, z + 1, ((i & 1) ? '#9a9a9a' : '#8a8a8a'));
  for (const [x, z] of [[X0 - 1, Z0 - 1], [X0 + W, Z0 - 1], [X0 - 1, Z0 + W], [X0 + W, Z0 + W]]) { solidBox(x + 0.2, 0, z + 0.2, x + 0.8, 4, z + 0.8, '#7a5230'); mb.box(x, 4, z, x + 1, 4.4, z + 1, '#ffd24a', 0.8); }
  // a big headframe arch over the shaft
  mb.box(X0 - 1, 7, Z0 + W / 2 - 0.4, X0 + W + 1, 7.8, Z0 + W / 2 + 0.4, '#7a5230'); for (const x of [X0 - 1, X0 + W]) solidBox(x, 0, Z0 + W / 2 - 0.4, x + 0.8, 7, Z0 + W / 2 + 0.4, '#7a5230');
  mb.box(X0 + W / 2 - 3, 7.8, Z0 + W / 2 - 0.2, X0 + W / 2 + 3, 9.6, Z0 + W / 2 + 0.2, '#2a1f55'); for (let i = 0; i < 4; i++) mb.box(X0 + W / 2 - 2.5 + i * 1.4, 8.2, Z0 + W / 2 - 0.25, X0 + W / 2 - 1.7 + i * 1.4, 9.2, Z0 + W / 2 - 0.21, ['#ff4d6d', '#ffd24a', '#5ad1ff', '#7cf27c'][i], 1);
  // the elevator cage in the corner of the shaft
  for (const [x, z] of [[X0, Z0], [X0 + 3, Z0], [X0, Z0 + 3], [X0 + 3, Z0 + 3]]) mb.box(x - 0.1, 0, z - 0.1, x + 0.1, 5, z + 0.1, '#c9a227');
  mb.box(X0 - 0.1, 5, Z0 - 0.1, X0 + 3.1, 5.3, Z0 + 3.1, '#c9a227');
  // stalls: a counter, a roof, a sign
  const stall = (id, label, icon, x, z, col, roof, yaw) => {
    const s = { id, label, icon, x, z, col };
    solidBox(x - 3, 0, z - 1, x + 3, 1.1, z + 1, '#8a5a36'); mb.box(x - 3.1, 1.1, z - 1.1, x + 3.1, 1.25, z + 1.1, col);
    for (const px of [x - 3, x + 2.6]) solidBox(px, 0, z + 1.4, px + 0.4, 3.6, z + 1.8, '#6b4528');
    for (let i = 0; i < 6; i++) mb.box(x - 3.4 + i * 1.15, 3.6, z - 1.4, x - 2.25 + i * 1.15, 3.9, z + 2.2, i % 2 ? roof : '#ffffff');
    mb.box(x - 2.4, 4, z + 1.7, x + 2.4, 5.4, z + 1.9, '#2a1f55'); mb.box(x - 2.1, 4.3, z + 1.65, x + 2.1, 5.1, z + 1.7, col, 0.8);
    HUB.stalls.push(s); return s;
  };
  stall('sell', 'Sell Stall', '💰', -20, 6, '#ffd24a', '#ff4d6d');
  stall('forge', 'Pickaxe & Pouch Forge', '⚒️', 20, 6, '#ff7a2a', '#3a3a44');
  stall('potion', 'Potion Altar', '🧪', -20, -12, '#b45cff', '#5a2a8a');
  stall('gauntlet', 'Relic Gauntlet Altar', '🧤', 20, -12, '#5ad1ff', '#1d5fa8');
  stall('shop', 'Bluu Shop', '🛒', -30, -3, '#7cf27c', '#2fbf5a');
  stall('elevator', 'Elevator', '🛗', 11, -3, '#c9a227', '#6b4528');
  // rebirth shrine
  solidBox(-3, 0, -30, 3, 1, -24, '#2a1f55'); solidBox(-1.2, 1, -28.2, 1.2, 5, -25.8, '#3b1d63');
  mb.box(-1.5, 5, -28.5, 1.5, 5.6, -25.5, '#b07cff', 0.9); mb.box(-0.6, 5.6, -27.6, 0.6, 7.4, -26.4, '#ff3df0', 1);
  HUB.stalls.push({ id: 'rebirth', label: 'Rebirth Shrine', icon: '🌌', x: 0, z: -23, col: '#b07cff' });
  // leaderboards
  [['coins', 'Top Coins', -16], ['mined', 'Most Gems Mined', 0], ['rarest', 'Rarest Pull', 16]].forEach(([id, label, x]) => {
    solidBox(x - 5, 0, -40, x + 5, 9, -39, '#1a1530'); mb.box(x - 5.2, 9, -40.2, x + 5.2, 9.5, -38.8, '#ffd24a', 0.6);
    for (const px of [x - 5, x + 4.6]) mb.box(px, 0, -39, px + 0.4, 9, -38.6, '#ffd24a', 0.3);
    HUB.boards.push({ id, label, x, y: 4.7, z: -38.9 });
  });
  // trees and rocks around the edge
  const rnd = mulberry(7);
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, d = 44 + rnd() * 16, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.8 + rnd() * 0.7;
    if (rnd() < 0.7) { solidBox(x - 0.5 * s, 0, z - 0.5 * s, x + 0.5 * s, 3 * s, z + 0.5 * s, '#7a5230'); mb.box(x - 2 * s, 3 * s, z - 2 * s, x + 2 * s, 6 * s, z + 2 * s, rnd() < 0.5 ? '#3f9a4a' : '#4caf50'); mb.box(x - 1.2 * s, 6 * s, z - 1.2 * s, x + 1.2 * s, 7.4 * s, z + 1.2 * s, '#5cc05c'); }
    else solidBox(x - 1.5 * s, 0, z - 1.2 * s, x + 1.5 * s, 1.6 * s, z + 1.2 * s, '#8d8f95');
  }
  // fence at the world edge
  for (let i = -64; i < 64; i += 2) for (const [x, z] of [[i, -64], [i, 63.6], [-64, i], [63.6, i]]) mb.box(x, 0, z, x + 0.4, 1.4, z + 0.4, '#e8dcc0');
  B.push({ x0: -70, y0: 0, z0: -70, x1: 70, y1: 5, z1: -64 }, { x0: -70, y0: 0, z0: 64, x1: 70, y1: 5, z1: 70 }, { x0: -70, y0: 0, z0: -70, x1: -64, y1: 5, z1: 70 }, { x0: 64, y0: 0, z0: -70, x1: 70, y1: 5, z1: 70 });
  return mb.build();
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- collisions: is this spot inside something solid? ---------- */
const PW = 0.3, PH = 1.8;
function solidsNear(x0, y0, z0, x1, y1, z1, out) {
  out.length = 0;
  for (let cy = Math.floor(-y1); cy <= Math.floor(-y0 - 1e-6); cy++) for (let cz = Math.floor(z0 - Z0); cz <= Math.floor(z1 - Z0 - 1e-6); cz++) for (let cx = Math.floor(x0 - X0); cx <= Math.floor(x1 - X0 - 1e-6); cx++) {
    if (cy < 0) continue;
    const inShaft = cx >= 0 && cz >= 0 && cx < W && cz < W;
    if (!inShaft && cy >= 0) { out.push({ x0: X0 + cx, y0: -cy - 1, z0: Z0 + cz, x1: X0 + cx + 1, y1: -cy, z1: Z0 + cz + 1 }); continue; }
    if (MINE.solid(cx, cz, cy)) out.push({ x0: X0 + cx, y0: -cy - 1, z0: Z0 + cz, x1: X0 + cx + 1, y1: -cy, z1: Z0 + cz + 1 });
  }
  if (y1 > 0) for (const b of HUB.boxes) if (x1 > b.x0 && x0 < b.x1 && y1 > b.y0 && y0 < b.y1 && z1 > b.z0 && z0 < b.z1) out.push(b);
  return out;
}
const _sol = [];
// move a body (x,y,z = feet center) by its velocity, sliding along walls
function moveBody(b, dt) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b.vx), Math.abs(b.vy), Math.abs(b.vz)) * dt / 0.4));
  const h = dt / steps; b.ground = false; b.hitWall = false;
  for (let s = 0; s < steps; s++) {
    // y
    let ny = b.y + b.vy * h;
    solidsNear(b.x - PW, Math.min(b.y, ny), b.z - PW, b.x + PW, Math.max(b.y, ny) + PH, b.z + PW, _sol);
    for (const o of _sol) { if (b.x + PW <= o.x0 || b.x - PW >= o.x1 || b.z + PW <= o.z0 || b.z - PW >= o.z1) continue; if (b.vy <= 0 && b.y >= o.y1 - 1e-4 && ny < o.y1) { ny = o.y1; b.vy = 0; b.ground = true; } else if (b.vy > 0 && b.y + PH <= o.y0 + 1e-4 && ny + PH > o.y0) { ny = o.y0 - PH; b.vy = 0; } }
    b.y = ny;
    // x
    let nx = b.x + b.vx * h;
    solidsNear(Math.min(b.x, nx) - PW, b.y + 0.001, b.z - PW, Math.max(b.x, nx) + PW, b.y + PH - 0.001, b.z + PW, _sol);
    for (const o of _sol) { if (b.z + PW <= o.z0 || b.z - PW >= o.z1 || b.y + PH <= o.y0 || b.y >= o.y1) continue; if (b.vx > 0 && b.x + PW <= o.x0 + 1e-4 && nx + PW > o.x0) { nx = o.x0 - PW - 1e-4; b.hitWall = true; } else if (b.vx < 0 && b.x - PW >= o.x1 - 1e-4 && nx - PW < o.x1) { nx = o.x1 + PW + 1e-4; b.hitWall = true; } }
    b.x = nx;
    // z
    let nz = b.z + b.vz * h;
    solidsNear(b.x - PW, b.y + 0.001, Math.min(b.z, nz) - PW, b.x + PW, b.y + PH - 0.001, Math.max(b.z, nz) + PW, _sol);
    for (const o of _sol) { if (b.x + PW <= o.x0 || b.x - PW >= o.x1 || b.y + PH <= o.y0 || b.y >= o.y1) continue; if (b.vz > 0 && b.z + PW <= o.z0 + 1e-4 && nz + PW > o.z0) { nz = o.z0 - PW - 1e-4; b.hitWall = true; } else if (b.vz < 0 && b.z - PW >= o.z1 - 1e-4 && nz - PW < o.z1) { nz = o.z1 + PW + 1e-4; b.hitWall = true; } }
    b.z = nz;
  }
  // stuck inside a block (it grew back)? pop up to the nearest open space
  if (solidsNear(b.x - PW + 0.05, b.y + 0.05, b.z - PW + 0.05, b.x + PW - 0.05, b.y + PH - 0.05, b.z + PW - 0.05, _sol).length) { b.y = Math.ceil(b.y + 0.01); b.vy = 0; }
}
// walk a ray through the mine's blocks; returns the first solid ore/ledge cell
function rayVoxel(o, d, maxT) {
  let x = Math.floor(o[0] - X0), y = Math.floor(o[1]), z = Math.floor(o[2] - Z0);
  const sx = Math.sign(d[0]), sy = Math.sign(d[1]), sz = Math.sign(d[2]);
  const tdx = Math.abs(1 / d[0]), tdy = Math.abs(1 / d[1]), tdz = Math.abs(1 / d[2]);
  const fr = (v, s) => s > 0 ? 1 - (v - Math.floor(v)) : v - Math.floor(v);
  let tx = d[0] ? fr(o[0] - X0, sx) * tdx : 1e9, ty = d[1] ? fr(o[1], sy) * tdy : 1e9, tz = d[2] ? fr(o[2] - Z0, sz) * tdz : 1e9, t = 0, n = [0, 0, 0];
  for (let k = 0; k < 200 && t <= maxT; k++) {
    const row = -y - 1;   // world y cell -> mine row
    if (row >= 0 && x >= 0 && z >= 0 && x < W && z < W && row < ROWS) { if (MINE.solid(x, z, row)) return { x, z, row, i: RM.idx(x, z, row), t, n, kind: RM.cellKind(x, z, row) }; }
    else if (row >= 0 && (x < -1 || z < -1 || x > W || z > W)) { if (row >= 0) return { wall: true, t, n }; }
    else if (row >= 0) return { wall: true, t, n };
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; n = [-sx, 0, 0]; } else if (ty < tz) { y += sy; t = ty; ty += tdy; n = [0, -sy, 0]; } else { z += sz; t = tz; tz += tdz; n = [0, 0, -sz]; }
  }
  return null;
}
// for the camera: how far back can it go before hitting rock or a hub building
function rayBlock(o, d, maxT) {
  const h = rayVoxel(o, d, maxT); let best = h ? h.t : maxT;
  if (o[1] > -0.5) for (const b of HUB.boxes) { const t = rayBox(o, d, b); if (t != null && t < best) best = t; }
  return best;
}
function rayBox(o, d, b) {
  let t0 = 0, t1 = 1e9;
  for (let a = 0; a < 3; a++) { const lo = [b.x0, b.y0, b.z0][a], hi = [b.x1, b.y1, b.z1][a]; if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo || o[a] > hi) return null; continue; } let ta = (lo - o[a]) / d[a], tb = (hi - o[a]) / d[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; }
  return t0;
}
