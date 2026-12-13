/* ============================================================
   THE WORLD: the walled hub (shop, sell stand, pull-up bars, leaderboard, garden plots)
   and the long canyon with its 11 zones. All static boxes, merged into one mesh per 32x32 chunk,
   so only the chunks on screen are drawn (and only the nearby ones go into the shadow map).
   ============================================================ */
const CHUNK = 32;
class MeshB {
  constructor() { this.bk = new Map(); }
  chunk(cx, cz) {
    const k = Math.floor(cx / CHUNK) + ',' + Math.floor(cz / CHUNK); let b = this.bk.get(k);
    if (!b) { b = { v: [], bb: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] }; this.bk.set(k, b); } return b;
  }
  // axis-aligned box (optionally turned around y). pat: the blocky checker texture. noBottom: skip the face nobody sees.
  // Long boxes are cut at chunk edges (the checker follows world space, so the cuts don't show).
  box(x0, y0, z0, x1, y1, z1, col, emit, rot, pat, noBottom) {
    if (!rot) {
      const cut = (a0, a1) => { const o = []; let a = a0; while (a1 - a > 1e-6) { const nx = Math.min(a1, (Math.floor(a / CHUNK + 1e-9) + 1) * CHUNK); o.push([a, nx]); a = nx; } return o; };
      const xs = x1 - x0 > CHUNK ? cut(x0, x1) : [[x0, x1]], zs = z1 - z0 > CHUNK ? cut(z0, z1) : [[z0, z1]];
      if (xs.length > 1 || zs.length > 1) { for (const [a, b] of xs) for (const [c2, d] of zs) this.box(a, y0, c2, b, y1, d, col, emit, 0, pat, noBottom); return; }
    }
    const c = typeof col === 'string' ? C(col) : col, e = (emit || 0) + (pat ? 2 : 0);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
    const cs = Math.cos(rot || 0), sn = Math.sin(rot || 0), B = this.chunk(cx, cz), v = B.v, bb = B.bb;
    for (const [n, q] of GL.CUBE) {
      if (noBottom && n[1] < 0) continue;
      const shade = n[1] > 0 ? 1 : n[1] < 0 ? 0.6 : n[0] ? 0.86 : 0.93;
      const nx = n[0] * cs + n[2] * sn, nz = -n[0] * sn + n[2] * cs;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const lx = q[i][0] * sx, lz = q[i][2] * sz, px = cx + lx * cs + lz * sn, py = cy + q[i][1] * sy, pz = cz - lx * sn + lz * cs;
        v.push(px, py, pz, nx, n[1], nz, c[0] * shade, c[1] * shade, c[2] * shade, e);
        if (px < bb[0]) bb[0] = px; if (py < bb[1]) bb[1] = py; if (pz < bb[2]) bb[2] = pz; if (px > bb[3]) bb[3] = px; if (py > bb[4]) bb[4] = py; if (pz > bb[5]) bb[5] = pz;
      }
    }
  }
  // a box by center and size (handy for props)
  cb(x, y, z, sx, sy, sz, col, emit, rot) { this.box(x - sx / 2, y, z - sz / 2, x + sx / 2, y + sy, z + sz / 2, col, emit, rot, false, true); }
  // one mesh per chunk, each with its bounds [x0,y0,z0,x1,y1,z1]
  build() { const out = []; for (const b of this.bk.values()) { if (!b.v.length) continue; const m = GL.vao(new Float32Array(b.v)); m.b = b.bb; out.push(m); } return out; }
}
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const shade = (h, k) => C(h).map(v => Math.min(1, v * k));
const WALL_H = 14, CW = 8;   // canyon walls are 14 high; the canyon floor is 16 wide (x from -8 to 8)

/* ---------- props: little voxel things for the world ---------- */
function prop(mb, kind, x, y, z, r, Z) {
  const s = 0.8 + r() * 0.5, rot = (r() * 4 | 0) * Math.PI / 2;
  switch (kind) {
    case 'oak': { const h = 3 + r() * 2.5; mb.cb(x, y, z, 1, h, 1, '#7a4f2a'); const g = r() < 0.5 ? '#3fae3a' : '#4fc045'; mb.cb(x, y + h - 0.6, z, 4.2 * s, 2.2 * s, 4.2 * s, g); mb.cb(x, y + h + 1.2 * s, z, 2.8 * s, 1.6 * s, 2.8 * s, shade(g, 1.12)); break; }
    case 'birch': { const h = 5 + r() * 3; mb.cb(x, y, z, 0.8, h, 0.8, '#eeeae0'); for (let k = 1; k < h; k += 1.3) mb.cb(x, y + k, z, 0.84, 0.25, 0.84, '#3a3a3a'); mb.cb(x, y + h - 1, z, 3 * s, 3 * s, 3 * s, '#9ad84a'); mb.cb(x, y + h + 1.6 * s, z, 1.8 * s, 1.2 * s, 1.8 * s, '#b0e860'); break; }
    case 'pine': { mb.cb(x, y, z, 0.9, 2, 0.9, '#5a3a22'); for (let k = 0; k < 4; k++) { const w = (4.4 - k * 1) * s; mb.cb(x, y + 1.5 + k * 1.5 * s, z, w, 1.5 * s, w, '#2f6a4a'); mb.cb(x, y + 1.5 + k * 1.5 * s + 1.2 * s, z, w * 0.8, 0.35, w * 0.8, '#ffffff'); } break; }
    case 'flower': { const c = ['#ff5a6e', '#ffd21f', '#ffffff', '#a05aff', '#4aa3ff', '#ff9a3a'][(r() * 6) | 0]; for (let k = 0; k < 3; k++) { const dx = (r() - 0.5) * 1.6, dz = (r() - 0.5) * 1.6; mb.cb(x + dx, y, z + dz, 0.15, 0.7, 0.15, '#3a9a3a'); mb.cb(x + dx, y + 0.7, z + dz, 0.45, 0.3, 0.45, c); } break; }
    case 'bush': mb.cb(x, y, z, 2.2 * s, 1.2 * s, 1.8 * s, '#3a9a3a'); mb.cb(x + 0.3, y + 0.8 * s, z, 1.4 * s, 0.8 * s, 1.2 * s, '#4ab04a'); break;
    case 'mushroomS': { const c = r() < 0.5 ? '#e8283c' : '#ff9a3a'; mb.cb(x, y, z, 0.35, 0.6, 0.35, '#f0e8d8'); mb.cb(x, y + 0.6, z, 1, 0.4, 1, c); mb.cb(x + 0.2, y + 0.95, z + 0.2, 0.2, 0.08, 0.2, '#ffffff'); break; }
    case 'sunflower': { const h = 2.5 + r() * 1.5; mb.cb(x, y, z, 0.25, h, 0.25, '#4caf3c'); mb.cb(x, y + h, z, 1.6, 1.6, 0.3, '#ffcc1f', 0, rot); mb.cb(x, y + h + 0.4, z, 0.8, 0.8, 0.4, '#6a3a1a', 0, rot); break; }
    case 'hay': mb.cb(x, y, z, 2.4, 1.4, 1.6, '#e8c860', 0, rot); mb.cb(x, y + 0.6, z, 2.45, 0.2, 1.65, '#b89a40', 0, rot); break;
    case 'cactus': { const h = 2 + r() * 3; mb.cb(x, y, z, 0.9, h, 0.9, '#3e9b4a'); mb.cb(x + 0.8, y + h * 0.4, z, 0.7, 0.5, 0.6, '#3e9b4a'); mb.cb(x + 1.0, y + h * 0.4, z, 0.6, h * 0.4, 0.6, '#3e9b4a'); break; }
    case 'rock': mb.cb(x, y, z, 2 * s, 1.1 * s, 1.6 * s, Z.dark ? '#5a4a6a' : '#9a8a7a', 0, rot); mb.cb(x + 0.3, y + 0.9 * s, z, 1.2 * s, 0.6 * s, 1 * s, Z.dark ? '#6a5a7a' : '#aa9a8a', 0, rot); break;
    case 'skull': mb.cb(x, y, z, 2.6, 0.3, 0.4, '#f0e8d8', 0, rot); mb.cb(x, y, z, 0.4, 0.3, 1.6, '#f0e8d8', 0, rot); break;
    case 'snowman': mb.cb(x, y, z, 1.6, 1.4, 1.6, '#ffffff'); mb.cb(x, y + 1.4, z, 1.1, 1, 1.1, '#ffffff'); mb.cb(x, y + 2.4, z, 0.8, 0.7, 0.8, '#ffffff'); mb.cb(x, y + 2.6, z - 0.5, 0.15, 0.15, 0.4, '#ff8a1f'); break;
    case 'ice': for (let k = 0; k < 3; k++) mb.cb(x + (r() - 0.5) * 2, y, z + (r() - 0.5) * 2, 0.7, 1.5 + r() * 2.5, 0.7, '#bfefff', 0.25, r() * 3); break;
    case 'crystal': { const c = ['#c07aff', '#7ef0ff', '#ff7ad8'][(r() * 3) | 0]; for (let k = 0; k < 4; k++) mb.cb(x + (r() - 0.5) * 2, y, z + (r() - 0.5) * 2, 0.8, 1.5 + r() * 3.5, 0.8, c, 0.7, r() * 3); break; }
    case 'shroom': { const h = 4 + r() * 4, c = ['#ff5aa8', '#a05aff', '#3affc8'][(r() * 3) | 0]; mb.cb(x, y, z, 1, h, 1, '#f0e8d8'); mb.cb(x, y + h, z, 5 * s, 1, 5 * s, c, 0.2); mb.cb(x, y + h + 1, z, 3.4 * s, 0.8, 3.4 * s, c, 0.2); mb.cb(x + 1, y + h + 1.6, z, 0.6, 0.3, 0.6, '#ffffff', 0.6); break; }
    case 'lava': mb.box(x - 1.6 * s, y - 0.05, z - 1.2 * s, x + 1.6 * s, y + 0.06, z + 1.2 * s, '#ff6a1a', 0.95); mb.box(x - 1.9 * s, y - 0.05, z - 1.5 * s, x + 1.9 * s, y + 0.03, z + 1.5 * s, '#2a1a1a'); break;
    case 'ember': mb.cb(x, y, z, 1.4, 0.8, 1.4, '#2a1a1a'); mb.cb(x, y + 0.8, z, 0.6, 0.6, 0.6, '#ff8a2a', 0.9); break;
    case 'cloud': { const cy = y + 3 + r() * 6; mb.cb(x, cy, z, 4 * s, 1.4, 2.6 * s, '#ffffff', 0.15); mb.cb(x + 1.2, cy + 0.8, z, 2.4 * s, 1.2, 2 * s, '#ffffff', 0.15); break; }
    case 'island': { const cy = y + 4 + r() * 8; mb.cb(x, cy, z, 4, 1, 4, '#6fd24a'); mb.cb(x, cy - 1.4, z, 3, 1.4, 3, '#9a6a3e'); mb.cb(x, cy - 2.4, z, 1.6, 1, 1.6, '#9a6a3e'); mb.cb(x, cy + 1, z, 0.5, 1.6, 0.5, '#7a4f2a'); mb.cb(x, cy + 2.4, z, 2, 1.4, 2, '#4fc045'); break; }
    case 'voidspike': { const h = 2 + r() * 6; mb.cb(x, y, z, 1.4, h, 1.4, '#1a0a30'); mb.cb(x, y + h, z, 0.8, 1.6, 0.8, '#c04aff', 0.9); break; }
    case 'orb': mb.cb(x, y + 3 + r() * 6, z, 0.9, 0.9, 0.9, ['#c04aff', '#2affff', '#ff2ad8'][(r() * 3) | 0], 1, r() * 3); break;
    // late-game zones
    case 'lolli': { const h = 3 + r() * 4, c = ['#ff4a8a', '#5ad8ff', '#ffd21f', '#7af06a'][(r() * 4) | 0]; mb.cb(x, y, z, 0.3, h, 0.3, '#f4f0e8'); mb.cb(x, y + h, z, 2.4 * s, 2.4 * s, 0.5, c, 0.1, rot); mb.cb(x, y + h + 0.7 * s, z, 1.2 * s, 1 * s, 0.56, '#ffffff', 0.1, rot); break; }
    case 'cane': { const h = 3 + r() * 3; for (let k = 0; k < h; k += 0.6) mb.cb(x, y + k, z, 0.6, 0.6, 0.6, (k / 0.6 | 0) % 2 ? '#ff2a3a' : '#ffffff'); mb.cb(x + 0.6, y + h, z, 1.8, 0.6, 0.6, '#ff2a3a', 0, rot); mb.cb(x + 1.2, y + h - 1, z, 0.6, 1, 0.6, '#ffffff', 0, rot); break; }
    case 'gumdrop': for (let k = 0; k < 3; k++) { const c = ['#ff5a8a', '#5ad8ff', '#ffd21f', '#7af06a', '#c07aff'][(r() * 5) | 0], dx = (r() - 0.5) * 2.4, dz = (r() - 0.5) * 2.4; mb.cb(x + dx, y, z + dz, 1.2 * s, 0.8 * s, 1.2 * s, c, 0.15); mb.cb(x + dx, y + 0.8 * s, z + dz, 0.7 * s, 0.4 * s, 0.7 * s, c, 0.15); } break;
    case 'kelp': { const n = 2 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const dx = (r() - 0.5) * 2, h = 4 + r() * 8; for (let q = 0; q < h; q += 1) mb.cb(x + dx + Math.sin(q * 0.6 + k) * 0.3, y + q, z + (r() - 0.5) * 0.4, 0.35, 1, 0.35, q % 3 === 2 ? '#c8a03a' : '#3a8a4a'); } break; }
    case 'coralP': { const c = ['#ff6ab0', '#ff9a5a', '#c07aff', '#ffe066'][(r() * 4) | 0]; mb.cb(x, y, z, 1.2, 1.2, 1.2, c); for (let k = 0; k < 4; k++) mb.cb(x + (r() - 0.5) * 1.6, y + 1, z + (r() - 0.5) * 1.6, 0.4, 1 + r() * 2.4, 0.4, c, 0.1); break; }
    case 'clamP': mb.cb(x, y, z, 2 * s, 0.6, 1.6 * s, '#8aa0c8', 0, rot); mb.cb(x, y + 0.6, z, 1.6 * s, 0.4, 1.2 * s, '#6a80a8', 0, rot); mb.cb(x, y + 0.5, z, 0.5, 0.5, 0.5, '#ffffff', 0.8); break;
    case 'gearP': { const R = 1.4 + r() * 1.4, cy = y + R + 0.2, c = r() < 0.5 ? '#c8963a' : '#8a7a6a'; mb.cb(x, cy - R * 0.7, z, R * 1.4, R * 1.4, 0.5, c, 0, rot); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; mb.cb(x + Math.cos(a) * R * (rot % Math.PI ? 0 : 1), cy + Math.sin(a) * R - 0.3, z + Math.cos(a) * R * (rot % Math.PI ? 1 : 0), 0.6, 0.6, 0.6, c); } mb.cb(x, cy - 0.3, z, 0.5, 0.5, 0.7, '#3a2a1a', 0, rot); break; }
    case 'pipe': { const h = 2 + r() * 5; mb.cb(x, y, z, 0.8, h, 0.8, '#a0703a'); mb.cb(x, y + h, z, 1, 0.3, 1, '#c8963a'); mb.cb(x + 0.9, y + h - 0.5, z, 1.8, 0.6, 0.6, '#a0703a', 0, rot); if (r() < 0.4) mb.cb(x, y + h * 0.5, z - 0.45, 0.5, 0.5, 0.1, '#ffcf3a', 0.8); break; }
    case 'pillar': { const h = 2 + r() * 6; mb.cb(x, y, z, 1.4, 0.5, 1.4, '#a8a090'); mb.cb(x, y + 0.5, z, 1, h, 1, '#c8c0b0'); if (r() < 0.5) mb.cb(x, y + 0.5 + h, z, 1.4, 0.5, 1.4, '#a8a090'); else mb.cb(x + 1.4, y, z + 0.4, 1, 0.6, 2.4, '#c8c0b0', 0, rot); break; }
    case 'icespire': { const h = 4 + r() * 7; mb.cb(x, y, z, 1.6, h, 1.6, '#bfefff', 0.2, rot); mb.cb(x, y + h, z, 1, 2, 1, '#e8fbff', 0.4, rot); mb.cb(x + 1, y, z, 0.8, h * 0.5, 0.8, '#9fe6ff', 0.2); break; }
    case 'ringP': { const cy = y + 4 + r() * 8, R = 1.4 + r() * 1.6, c = r() < 0.5 ? '#7a4aff' : '#ff9a3a'; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; mb.cb(x + Math.cos(a) * R, cy + Math.sin(a) * R, z, 0.4, 0.4, 0.4, c, 0.9); } break; }
    case 'shard': { const h = 2 + r() * 6; mb.cb(x, y, z, 0.9, h, 0.9, '#05020c', 0, r() * 3); mb.cb(x, y + h, z, 0.5, 1.2, 0.5, r() < 0.5 ? '#7a4aff' : '#ffffff', 0.9, r() * 3); break; }
    case 'glitch': { const lane = y === 0, sx = Math.sign(x) || 1, big = lane ? 0.7 : 1.6; for (let k = 0; k < 4; k++) { const c = ['#ff2ad8', '#2affff', '#ffffff', '#14141f'][(r() * 4) | 0]; mb.cb(x + (lane ? sx * r() * 1.2 : (r() - 0.5) * 3), y + r() * (lane ? 2.5 : 4), z + (r() - 0.5) * 3, 0.5 + r() * big, 0.5 + r() * big, 0.5 + r() * big, c, c === '#14141f' ? 0 : 0.85); } break; }   // in the lane: smaller and kept by the walls, so they never hide a reveal
  }
}

/* ---------- the canyon, one zone at a time ---------- */
function buildZone(zi) {
  const Z = SS.ZONES[zi], mb = new MeshB(), r = rng(1000 + zi * 77), z0 = Z.s, z1 = Z.e;
  const gnd = C(Z.gnd), wall = C(Z.wall), top = C(Z.top);
  mb.box(-CW, -1, z0, CW, 0, z1, gnd, 0, 0, true);
  // a glowing line across the floor where the zone starts, and two flags on the walls
  if (zi > 0) { mb.box(-CW, 0, z0 - 0.3, CW, 0.06, z0 + 0.3, Z.top, 0.8); for (const s of [-1, 1]) { mb.cb(s * (CW + 1), WALL_H, z0, 0.3, 4, 0.3, '#ffffff'); mb.cb(s * (CW + 1) - s * 0.9, WALL_H + 2.6, z0, 1.6, 1.2, 0.15, Z.top, 0.5); } }
  for (const s of [-1, 1]) {
    // the wall, the ground on top, and grass hanging over the edge
    const xi = s * CW, xo = s * (CW + 6);
    mb.box(Math.min(xi, xo), 0, z0, Math.max(xi, xo), WALL_H - 1, z1, wall, 0, 0, true);
    mb.box(Math.min(xi, s * 70), WALL_H - 1, z0, Math.max(xi, s * 70), WALL_H, z1, top, 0, 0, true);
    for (let z = z0; z < z1; z += 2) {
      const d = 1 + Math.floor(r() * 3) * 1;
      mb.box(Math.min(xi, xi - s * 0.3), WALL_H - 1 - d, z, Math.max(xi, xi - s * 0.3), WALL_H - 1, z + 2, top, 0, 0, true);
      if (r() < 0.25) mb.box(Math.min(xi, xi - s * 0.3), WALL_H - 1 - d - 1, z, Math.max(xi, xi - s * 0.3), WALL_H - 1 - d, z + 1, top, 0, 0, true);
    }
    // stripes on the inside of the wall (the late zones each have their own)
    if (Z.band) for (let y = 1.5; y < WALL_H - 4; y += 3) mb.box(Math.min(xi, xi - s * 0.12), y, z0, Math.max(xi, xi - s * 0.12), y + 0.7, z1, Z.band[0], Z.band[1], 0, false, true);
    // props up on top
    const n = Math.round(Z.len / 3.2);
    for (let k = 0; k < n; k++) { const x = s * (CW + 2 + Math.pow(r(), 1.4) * 34), z = z0 + r() * Z.len; prop(mb, Z.props[(r() * Z.props.length) | 0], x, WALL_H, z, r, Z); }
    // a few on the canyon floor along the walls
    const m = Math.round(Z.len / 7);
    for (let k = 0; k < m; k++) { const x = s * (CW - 1.2 - r() * 1.8), z = z0 + r() * Z.len, kind = Z.props[(r() * Z.props.length) | 0]; if (['oak', 'birch', 'pine', 'shroom', 'island', 'cloud'].includes(kind)) prop(mb, r() < 0.5 ? 'flower' : 'rock', x, 0, z, r, Z); else prop(mb, kind, x, 0, z, r, Z); }
  }
  // aurora ribbons hanging in the sky
  if (Z.aurora) for (let k = 0; k < 7; k++) { const zz = z0 + 20 + k * (Z.len - 40) / 6, yy = 48 + r() * 16, c = ['#3affb0', '#4ad0ff', '#d070ff'][k % 3]; for (let q = -6; q <= 6; q++) mb.box(q * 9 - 4.5, yy + Math.sin(q * 0.7 + k) * 4, zz + Math.sin(q * 0.5) * 6, q * 9 + 4.5, yy + Math.sin(q * 0.7 + k) * 4 + 7, zz + Math.sin(q * 0.5) * 6 + 0.4, c, 0.85); }
  // the end of the canyon: the Singularity itself, a black hole with a glowing ring
  if (zi === SS.ZONES.length - 1) {
    mb.box(-CW - 6, -1, z1, CW + 6, WALL_H + 30, z1 + 4, '#05020c', 0, 0, true);
    for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2, R = 11 + (k % 2) * 1.2; mb.cb(Math.cos(a) * R * 1.4, 16 + Math.sin(a) * R, z1 - 0.4, 1.6, 1.2, 0.6, k % 4 < 2 ? '#ff9a3a' : '#ffe0a0', 0.95, a); }
    for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; mb.cb(Math.cos(a) * 7.5, 16 + Math.sin(a) * 7.5, z1 - 0.6, 0.8, 0.8, 0.4, '#7a4aff', 0.9, a); }
    for (let k = 0; k < 30; k++) mb.cb((r() - 0.5) * 60, 20 + r() * 40, z1 + 2 + r() * 20, 0.6, 0.6, 0.6, '#ffffff', 1);
  }
  const out = mb.build(); for (const m of out) m.zi = zi; return out;
}

/* ---------- the hub ---------- */
const HUBW = { boxes: [], signs: [], quads: [], occ: [] };   // occ: big solid things that hide a sign behind them
function buildHub() {
  const H = SS.HUB, mb = new MeshB(), r = rng(42), B = HUBW.boxes;
  const solid = (x0, z0, x1, z1) => B.push({ x0, z0, x1, z1 });
  const Z0 = SS.ZONES[0];
  // floor
  mb.box(H.x0, -1, H.z0, H.x1, 0, 0, C('#6fd24a'), 0, 0, true);
  // the walls around the hub, the ground on top and hanging grass
  const wall = C('#9a6a3e'), top = C('#5cc23a');
  const W = (x0, z0, x1, z1) => { mb.box(x0, 0, z0, x1, WALL_H - 1, z1, wall, 0, 0, true); mb.box(x0, WALL_H - 1, z0, x1, WALL_H, z1, top, 0, 0, true); };
  W(H.x0 - 70, H.z0 - 70, H.x1 + 70, H.z0); W(H.x0 - 70, H.z0, H.x0, 0); W(H.x1, H.z0, H.x1 + 70, 0);
  W(H.x0 - 70, 0, -CW, 6); W(CW, 0, H.x1 + 70, 6);
  // the ground beyond, behind the front wall (so the canyon rim continues)
  mb.box(-70, WALL_H - 1, 6, -CW - 6, WALL_H, 20, top, 0, 0, true); mb.box(CW + 6, WALL_H - 1, 6, 70, WALL_H, 20, top, 0, 0, true);
  const hang = (x0, z0, x1, z1, ax) => { const len = ax === 'x' ? x1 - x0 : z1 - z0; for (let k = 0; k < len; k += 2) { const d = 1 + Math.floor(r() * 3); if (ax === 'x') mb.box(x0 + k, WALL_H - 1 - d, z0, x0 + k + 2, WALL_H - 1, z1, top, 0, 0, true); else mb.box(x0, WALL_H - 1 - d, z0 + k, x1, WALL_H - 1, z0 + k + 2, top, 0, 0, true); } };
  hang(H.x0, H.z0, H.x1, H.z0 + 0.3, 'x'); hang(H.x0, H.z0, H.x0 + 0.3, 0, 'z'); hang(H.x1 - 0.3, H.z0, H.x1, 0, 'z');
  hang(H.x0, -0.3, -CW, 0, 'x'); hang(CW, -0.3, H.x1, 0, 'x');
  for (let k = 0; k < 70; k++) { const side = k % 3, x = side === 0 ? (r() - 0.5) * 220 : (side === 1 ? -1 : 1) * (H.x1 + 3 + r() * 40), z = side === 0 ? H.z0 - 3 - r() * 40 : H.z0 + r() * 90; prop(mb, ['oak', 'oak', 'birch', 'flower', 'bush'][(r() * 5) | 0], x, WALL_H, z, r, Z0); }
  // the launch strip and red arrows leading to it
  mb.box(H.strip.x0, 0, H.strip.z0, H.strip.x1, 0.12, H.strip.z1 + 2, '#ffd21f', 0, 0, true);
  mb.box(H.strip.x0 - 0.4, 0, H.strip.z0 - 0.4, H.strip.x1 + 0.4, 0.06, H.strip.z1 + 2, '#e8a010');
  for (let z = -22; z < -11; z += 3) for (const s of [-1, 1]) mb.box(-0.1 + s * 0.6 - 0.5, 0, z, 0.1 + s * 0.6 + 0.5, 0.08, z + 0.5, '#e8283c', 0.2, s * 0.6);
  // the seed shop (pink awning) and the sell stand (green awning)
  // the stands face +z, toward the spawn point, with the awning over the side you walk up to
  const stand = (x, z, awn, label) => {
    mb.box(x - 4, 0, z - 1.5, x + 4, 2, z + 1.5, '#b07a42', 0, 0, true); mb.box(x - 4.2, 2, z - 1.7, x + 4.2, 2.3, z + 1.7, '#8a5a2a');
    for (const dx of [-3.8, 3.8]) mb.box(x + dx - 0.25, 2.3, z + 1, x + dx + 0.25, 5.2, z + 1.5, '#8a5a2a');
    for (let k = 0; k < 8; k++) mb.box(x - 4.4 + k * 1.1, 5.2, z - 0.2, x - 3.3 + k * 1.1, 5.6, z + 3, k % 2 ? '#ffffff' : awn);
    mb.box(x - 4.4, 4.9, z + 2.9, x + 4.4, 5.25, z + 3.05, awn);
    mb.box(x - 2.8, 5.5, z + 0.2, x + 2.8, 7.3, z + 0.5, '#6a4422'); mb.box(x - 2.6, 5.6, z + 0.4, x + 2.6, 7.2, z + 0.6, awn);
    HUBW.quads.push({ x0: x - 2.55, x1: x + 2.55, y0: 5.65, y1: 7.15, z: z + 0.62, w: 340, h: 104, cls: 'signQ', html: label });
    solid(x - 4.2, z - 1.7, x + 4.2, z + 1.7); HUBW.occ.push([x - 4.2, 0, z - 1.7, x + 4.2, 7.3, z + 0.5], [x - 4.4, 4.9, z - 0.2, x + 4.4, 5.6, z + 3]);
  };
  stand(H.shop.x, H.shop.z, '#ff3a7a', 'SEED SHOP'); stand(H.sell.x, H.sell.z, '#22b85a', 'SELL');
  // crates of seeds on the shop counter and a coin pile on the sell stand
  for (let k = 0; k < 5; k++) { mb.cb(H.shop.x - 3 + k * 1.5, 2.3, H.shop.z, 1.1, 0.7, 1.1, '#a8743a'); mb.cb(H.shop.x - 3 + k * 1.5, 3.0, H.shop.z, 0.9, 0.2, 0.9, SS.SEEDS[k * 2].col); }
  for (let k = 0; k < 6; k++) mb.cb(H.sell.x - 2 + (k % 3) * 0.9, 2.3 + Math.floor(k / 3) * 0.3, H.sell.z + (k % 2) * 0.5, 0.7, 0.3, 0.7, '#ffcf1f', 0.2);
  // the leaderboard
  const bd = H.board; for (const dx of [-7, 7]) { mb.box(bd.x + dx - 0.4, 0, bd.z - 0.4, bd.x + dx + 0.4, 11, bd.z + 0.4, '#5a3a22'); solid(bd.x + dx - 0.5, bd.z - 0.5, bd.x + dx + 0.5, bd.z + 0.5); }
  mb.box(bd.x - 7.5, 2.5, bd.z - 0.3, bd.x + 7.5, 11, bd.z + 0.2, '#2a2f7a'); mb.box(bd.x - 7.8, 10.8, bd.z - 0.5, bd.x + 7.8, 11.6, bd.z + 0.4, '#ffb01f');
  HUBW.board = { x0: bd.x - 7.3, x1: bd.x + 7.3, y0: 2.7, y1: 10.6, z: bd.z + 0.22, w: 560, h: 303, cls: 'board', board: 1 };   // the front faces the spawn point
  HUBW.quads.push(HUBW.board); HUBW.occ.push([bd.x - 7.8, 2.5, bd.z - 0.5, bd.x + 7.8, 11.6, bd.z + 0.2]);
  // the pull-up bars: five tiers (wood, iron, gold, crystal, cosmic), each with its own posts, bar and glow
  for (const b of H.bars) {
    const T = SS.BAR_TIERS[b.tier], g = T.glow;
    for (const dx of [-1.6, 1.6]) {
      mb.box(b.x + dx - 0.35, 0, b.z - 0.35, b.x + dx + 0.35, 4, b.z + 0.35, T.post, g * 0.3, 0, true); mb.box(b.x + dx - 0.45, 4, b.z - 0.45, b.x + dx + 0.45, 4.5, b.z + 0.45, T.bar, g * 0.6);
      mb.box(b.x + dx - 0.6, 0, b.z - 0.6, b.x + dx + 0.6, 0.4, b.z + 0.6, b.tier >= 3 ? '#3a3a5a' : '#8a8a8a');
      for (const dz of [-1, 1]) mb.box(b.x + dx - 0.15, 0, b.z + dz * 0.4 - 0.15, b.x + dx + 0.15, 1.6, b.z + dz * 1.1 + 0.15, T.post, g * 0.2, 0);
      if (b.tier >= 3) mb.box(b.x + dx - 0.2, 4.5, b.z - 0.2, b.x + dx + 0.2, 5.1, b.z + 0.2, T.bar, 1);   // a crystal on top
      solid(b.x + dx - 0.45, b.z - 0.45, b.x + dx + 0.45, b.z + 0.45);
    }
    mb.box(b.x - 1.6, 3.55, b.z - 0.14, b.x + 1.6, 3.83, b.z + 0.14, T.bar, g); mb.box(b.x - 0.8, 3.5, b.z - 0.18, b.x - 0.4, 3.88, b.z + 0.18, '#3a2a1a'); mb.box(b.x + 0.4, 3.5, b.z - 0.18, b.x + 0.8, 3.88, b.z + 0.18, '#3a2a1a');
    mb.box(b.x - 2.2, 0, b.z - 1.4, b.x + 2.2, 0.05, b.z + 1.4, ['#c78bff', '#c78bff', '#ffd24a', '#7ad8ff', '#ff6ad8'][b.tier], 0.25 + g * 0.3);
  }
  HUBW.signs.push({ x: H.bars[1].x, y: 5.8, z: H.bars[1].z, text: '💪 STRENGTH', col: '#a05aff' });
  // the egg stand (yellow awning) with eggs on the counter, and the rebirth altar
  stand(H.eggs.x, H.eggs.z, '#ffb81f', 'EGGS');
  SS.EGGS.forEach((E, k) => { const x = H.eggs.x - 3.2 + k * 1.6; mb.cb(x, 2.3, H.eggs.z + 0.3, 0.8, 0.9, 0.7, E.col, E.gems ? 0.4 : 0.05); mb.cb(x, 2.5, H.eggs.z + 0.3, 1, 0.5, 0.6, E.col, E.gems ? 0.4 : 0.05); mb.cb(x + 0.15, 2.65, H.eggs.z - 0.02, 0.25, 0.2, 0.1, E.spot, 0.2); });
  { const a = H.altar;
    mb.box(a.x - 4, 0, a.z - 3, a.x + 4, 0.6, a.z + 3, '#4a3a5a', 0, 0, true); mb.box(a.x - 3, 0.6, a.z - 2.2, a.x + 3, 1.2, a.z + 2.2, '#5a4a6a');
    mb.box(a.x - 1.4, 1.2, a.z - 1.4, a.x + 1.4, 3, a.z + 1.4, '#2a1a3a'); mb.box(a.x - 1.7, 3, a.z - 1.7, a.x + 1.7, 3.4, a.z + 1.7, '#ff7a1a', 0.6);
    for (const [dx, dz] of [[-3.4, -2.4], [3.4, -2.4], [-3.4, 2.4], [3.4, 2.4]]) { mb.box(a.x + dx - 0.35, 0.6, a.z + dz - 0.35, a.x + dx + 0.35, 4.4, a.z + dz + 0.35, '#3a2a4a'); mb.box(a.x + dx - 0.45, 4.4, a.z + dz - 0.45, a.x + dx + 0.45, 5, a.z + dz + 0.45, '#ffb81f', 0.9); solid(a.x + dx - 0.4, a.z + dz - 0.4, a.x + dx + 0.4, a.z + dz + 0.4); }
    solid(a.x - 1.5, a.z - 1.5, a.x + 1.5, a.z + 1.5); HUBW.occ.push([a.x - 1.5, 0, a.z - 1.5, a.x + 1.5, 3.4, a.z + 1.5]);
    HUBW.signs.push({ x: a.x, y: 6.4, z: a.z, text: '🔥 REBIRTH', col: '#ff7a1a' });
  }
  // garden plots: farmland, a fence with a gap, slot mounds, a lamp
  H.plots.forEach((pl, i) => {
    const x0 = pl.x - 8, x1 = pl.x + 8, z0 = pl.z - 5, z1 = pl.z + 5;
    mb.box(x0, 0, z0, x1, 0.1, z1, '#7a5a3a', 0, 0, true);
    for (let k = 0; k < SS.SLOTS_MAX; k++) { const p = SS.slotPos(i, k); mb.box(p.x - 0.8, 0.1, p.z - 0.8, p.x + 0.8, 0.28, p.z + 0.8, '#5a3e24'); }
    const fence = (ax, a0, a1, c) => { for (let a = a0; a <= a1 + 0.01; a += 2) { const [px, pz] = ax === 'x' ? [a, c] : [c, a]; mb.box(px - 0.18, 0, pz - 0.18, px + 0.18, 1.3, pz + 0.18, '#a8743a'); } if (ax === 'x') { mb.box(a0, 0.5, c - 0.08, a1, 0.7, c + 0.08, '#c08a4a'); mb.box(a0, 1.0, c - 0.08, a1, 1.15, c + 0.08, '#c08a4a'); } else { mb.box(c - 0.08, 0.5, a0, c + 0.08, 0.7, a1, '#c08a4a'); mb.box(c - 0.08, 1.0, a0, c + 0.08, 1.15, a1, '#c08a4a'); } };
    const inner = pl.side < 0 ? x1 : x0, outer = pl.side < 0 ? x0 : x1;
    fence('x', x0, x1, z0); fence('x', x0, x1, z1); fence('z', z0, z1, outer); fence('z', z0, pl.z - 1.6, inner); fence('z', pl.z + 1.6, z1, inner);
    mb.box(inner - 0.3, 0, z1 - 0.3, inner + 0.3, 3.2, z1 + 0.3, '#5a3a22'); mb.box(inner - 0.45, 3.2, z1 - 0.45, inner + 0.45, 3.9, z1 + 0.45, '#ffe28a', 0.9); mb.box(inner - 0.5, 3.9, z1 - 0.5, inner + 0.5, 4.1, z1 + 0.5, '#3a2a1a');
  });
  // trees and flowers around the open middle
  for (let k = 0; k < 40; k++) { const x = (r() - 0.5) * 50, z = H.z0 + 6 + r() * 60; if (Math.abs(x) < 6 || (Math.abs(x - H.shop.x) < 7 && Math.abs(z - H.shop.z) < 5) || (Math.abs(x - H.sell.x) < 7 && Math.abs(z - H.sell.z) < 5) || Math.abs(z - H.board.z) < 3 || (x < -8 && x > -33 && z > -28 && z < -12) || (Math.abs(Math.abs(x) - 20) < 6 && Math.abs(z + 59) < 5)) continue; prop(mb, r() < 0.8 ? 'flower' : 'mushroomS', x, 0, z, r, Z0); }
  for (const [x, z] of [[-27, -69.5], [27, -69.5], [-24, -4], [24, -4], [27, -35], [-28, -47], [26, -48]]) { prop(mb, 'oak', x, 0, z, r, Z0); solid(x - 0.6, z - 0.6, x + 0.6, z + 0.6); }
  hubLampPosts(mb, solid);
  // a fountain on the right
  mb.box(20, 0, -20, 28, 0.8, -12, '#9aa0a8', 0, 0, true); mb.box(21, 0.8, -19, 27, 0.9, -13, '#4ab8ff', 0.35); mb.box(23.4, 0.8, -16.6, 24.6, 3, -15.4, '#b8bcc4'); mb.box(23, 3, -17, 25, 3.3, -15, '#4ab8ff', 0.4);
  solid(20, -20, 28, -12); HUBW.occ.push([H.x0 - 80, 0, H.z0 - 80, H.x1 + 80, WALL_H, H.z0]);
  return mb.build();
}

/* ---------- sky, sun and fog: blended between zones as the camera moves ---------- */
const SUN = (() => { const v = [0.42, 0.78, -0.46], l = Math.hypot(...v); return v.map(x => x / l); })();
function zoneEnv(zi) {
  const Z = SS.ZONES[zi], d = Z.dark || 0;
  return { top: C(Z.skyT), hor: C(Z.skyH), fog: C(Z.fog), sky: mix3(C(Z.skyT), [1, 1, 1], 0.55).map(v => v * 0.62), gnd: mix3(C(Z.gnd), [0.5, 0.45, 0.4], 0.5).map(v => v * 0.45), sunC: mix3([1.02, 0.96, 0.86], C(Z.skyH), 0.25).map(v => v * (1 - d * 0.55)), amb: 1 - d * 0.25, stars: Z.stars || 0, clouds: Z.stars ? 0 : 1 };
}
// weather changes the sky: [top, horizon, fog weight, sun x, ambient x, stars]
const WX_SKY = {
  rain: ['#56667c', '#8a96a8', 0.5, 0.45, 0.78, 0], storm: ['#262c3a', '#465064', 0.6, 0.28, 0.6, 0],
  snow: ['#8a9ab0', '#e4ecf4', 0.55, 0.7, 0.92, 0], sun: ['#3a90f0', '#fff0b0', 0.3, 1.25, 1.1, 0],
  meteor: ['#080c26', '#3a3a7a', 0.55, 0.4, 0.62, 1], blood: ['#240006', '#a01a1a', 0.6, 0.45, 0.6, 1],
};
function weatherSky(e, k, a) {
  const W = WX_SKY[k]; if (!W) return; a *= 0.85;
  e.top = mix3(e.top, C(W[0]), a); e.hor = mix3(e.hor, C(W[1]), a); e.fog = mix3(e.fog, C(W[1]), a * W[2]); e.next = mix3(e.next, C(W[1]), a);
  e.sunC = e.sunC.map(v => v * lerp(1, W[3], a)); e.amb = e.amb * lerp(1, W[4], a); if (W[5]) e.stars = Math.max(e.stars, a);
  e.sky = e.sky.map(v => v * lerp(1, W[4], a)); e.gnd = e.gnd.map(v => v * lerp(1, W[4], a));
  if (k === 'blood') { e.sunC = mix3(e.sunC, [0.9, 0.25, 0.2], a * 0.6); e.sky = mix3(e.sky, [0.5, 0.1, 0.1], a * 0.5); }
  if (k === 'meteor') e.sky = mix3(e.sky, [0.2, 0.22, 0.5], a * 0.5);
  if (k === 'storm' && G.bolt > 0) { const f = G.bolt; e.top = mix3(e.top, [0.85, 0.9, 1], f * 0.7); e.hor = mix3(e.hor, [0.95, 0.97, 1], f * 0.7); e.amb *= 1 + f * 0.8; }
}
let ENVS = null;
function envAt(z, t) {
  if (!ENVS) ENVS = SS.ZONES.map((zz, i) => zoneEnv(i));
  let zi = SS.zoneAt(Math.max(0, z)), k = 0;
  const Z = SS.ZONES[zi]; if (zi < SS.ZONES.length - 1 && z > Z.e - 30) k = (z - (Z.e - 30)) / 30;
  const a = ENVS[zi], b = ENVS[Math.min(SS.ZONES.length - 1, zi + 1)], m = (x, y) => Array.isArray(x) ? mix3(x, y, k) : lerp(x, y, k);
  const e = {}; for (const key in a) e[key] = m(a[key], b[key]);
  e.sun = SUN; e.fogR = QUALITY.low ? [60, 205] : [85, 295]; e.zone = zi;
  // the next zone's colours, glowing at the far end of the canyon to pull you onward
  const nz = SS.ZONES[zi + 1]; e.next = nz ? ENVS[zi + 1].hor : e.hor; e.nextZ = nz ? nz.s : 1e6; e.nextK = nz ? 0.6 : 0;
  if (SS.ZONES[zi].glitch && Math.random() < 0.03) { e.top = C('#ff2ad8'); e.hor = C('#2affff'); }
  const w = typeof wxK === 'function' ? wxK() : null; if (w) weatherSky(e, w.k, w.a);
  if (typeof nightK === 'function') { const n = nightK(); if (n > 0) nightSky(e, n); }
  return e;
}
