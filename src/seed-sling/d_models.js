/* ============================================================
   MODELS: the blocky player, every plant and seed (built from boxes in code),
   mutation looks, particles, and a little 2D drawer for icons in the menus
   ============================================================ */
const COL = {}; const C = (h) => typeof h !== 'string' ? h : COL[h] || (COL[h] = hex(h));
const hashId = (id) => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function P(m, col, emit, a) { if (a != null && a < 0.99) { DEFER.push([m, col, emit, a]); return; } GL.push(m, col, emit, 1); }
const DEFER = [];
function flushAlpha() { GL.alphaStart = GL.instN; for (const d of DEFER) GL.push(d[0], d[1], d[2], d[3]); DEFER.length = 0; }
function part(base, ox, oy, oz, sx, sy, sz, col, emit, a) { P(R3.mul(base, R3.mul(R3.t(ox, oy, oz), R3.s(sx, sy, sz))), C(col), emit, a); }
function limb(base, px, py, pz, sx, sy, sz, ang, col, emit, a, side) { P(R3.mul(base, R3.mul(R3.t(px, py, pz), R3.mul(R3.rx(ang), R3.mul(R3.rz(side || 0), R3.mul(R3.t(0, -sy / 2, 0), R3.s(sx, sy, sz)))))), C(col), emit, a); }

/* ---------- particles ---------- */
const PARTS = [];
function puff(x, y, z, n, col, o) {
  o = o || {};
  for (let i = 0; i < n; i++) {
    if (PARTS.length > (QUALITY.low ? 350 : 900)) PARTS.shift();
    const sp = o.sp == null ? 6 : o.sp;
    PARTS.push({ x: x + (Math.random() - 0.5) * (o.spread || 1), y: y + (Math.random() - 0.5) * (o.spread || 1), z: z + (Math.random() - 0.5) * (o.spread || 1), vx: (Math.random() - 0.5) * sp + (o.vx || 0), vy: Math.random() * sp * (o.up == null ? 1 : o.up) + (o.vy || 0), vz: (Math.random() - 0.5) * sp + (o.vz || 0), life: 0, max: (o.life || 0.7) * (0.6 + Math.random() * 0.6), s: (o.size || 0.35) * (0.6 + Math.random() * 0.7), col: Array.isArray(col) ? col[(Math.random() * col.length) | 0] : col, e: o.emit || 0, g: o.grav == null ? 14 : o.grav, spin: Math.random() * 6, drag: o.drag || 0 });
  }
}
function drawParts(dt) {
  for (let i = PARTS.length - 1; i >= 0; i--) {
    const p = PARTS[i]; p.life += dt; if (p.life >= p.max) { PARTS.splice(i, 1); continue; }
    if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
    p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const k = 1 - p.life / p.max, s = p.s * (0.4 + k * 0.6);
    P(R3.mul(R3.t(p.x, p.y, p.z), R3.mul(R3.ry(p.spin + p.life * 4), R3.s(s, s, s))), C(p.col), p.e, k < 0.35 ? k / 0.35 : 1);
  }
}
// leaves that drift down through the air near the camera
const LEAVES = [];
function drawLeaves(dt, cx, cz, cols) {
  while (LEAVES.length < (QUALITY.low ? 18 : 34)) LEAVES.push({ x: cx + (Math.random() - 0.5) * 50, y: 6 + Math.random() * 14, z: cz + (Math.random() - 0.3) * 60, ph: Math.random() * 9, c: cols[(Math.random() * cols.length) | 0] });
  for (let i = LEAVES.length - 1; i >= 0; i--) {
    const l = LEAVES[i]; l.ph += dt; l.y -= dt * 1.2; l.x += Math.sin(l.ph * 1.3) * dt * 1.4; l.z += dt * 0.6;
    if (l.y < 0 || Math.abs(l.x - cx) > 40 || Math.abs(l.z - cz) > 60) { LEAVES.splice(i, 1); continue; }
    P(R3.mul(R3.t(l.x, l.y, l.z), R3.mul(R3.ry(l.ph), R3.mul(R3.rz(Math.sin(l.ph * 2) * 0.8), R3.s(0.32, 0.05, 0.22)))), C(l.c), 0);
  }
}

/* ---------- the player: a blocky character ---------- */
const SHIRTS = ['#3fb6ff', '#ff5a6e', '#4fd66a', '#a05aff', '#ff9a3a', '#20c8b0', '#ffcf3a', '#ff7ab0', '#5a7aff', '#e8e8f0'];
const HAIRS = ['#2a1a10', '#6a3a1a', '#f0c048', '#1a1a2a', '#c83a1a', '#3a4aff', '#e8e8e8'];
function drawAvatar(o) {
  const h = hashId(o.name || o.id), shirt = SHIRTS[h % SHIRTS.length], skin = ['#ffd6a8', '#e8b080', '#b07848', '#7a4a2a', '#ffe0c0'][(h >>> 4) % 5], pants = ['#2a3a5a', '#3a3a3a', '#5a4a3a', '#1a5a8a'][(h >>> 7) % 4], hair = HAIRS[(h >>> 9) % HAIRS.length];
  const a = o.alpha == null ? 1 : o.alpha;
  if (o.pose === 'hang') return drawHanging(o, shirt, skin, pants, hair, h, a);
  let base = R3.mul(R3.t(o.x, o.y, o.z), R3.ry(o.yaw));
  const sw = o.run || 0, ph = o.phase || 0;
  let leg = Math.sin(ph) * 0.8 * sw, armL = -Math.sin(ph) * 0.7 * sw, armR = -armL, legL = leg, legR = -leg;
  let lift = Math.abs(Math.cos(ph)) * 0.06 * sw;
  // the overhand throw: the arm swings back and up behind you, then whips over the top and down in front
  if (o.pose === 'throw') { const k = o.k || 0; armR = k < 0.5 ? lerp(0, -2.5, Math.sin(k / 0.5 * Math.PI / 2)) : lerp(3.78, 1.0, Math.pow((k - 0.5) / 0.5, 0.6)); armL = k < 0.5 ? lerp(0, 1.1, k / 0.5) : lerp(1.1, -0.4, (k - 0.5) / 0.5); legL = 0.35 * Math.min(1, k * 2); legR = -0.25 * Math.min(1, k * 2); }
  if (o.pose === 'cheer') { armL = armR = Math.PI * 0.9 + Math.sin(o.t * 12) * 0.2; }
  base = R3.mul(base, R3.t(0, lift, 0)); if (o.lean) base = R3.mul(base, R3.rx(-o.lean));
  limb(base, -0.17, 0.76, 0, 0.32, 0.76, 0.34, legL, pants, 0, a); limb(base, 0.17, 0.76, 0, 0.32, 0.76, 0.34, legR, pants, 0, a);
  part(base, -0.17, 0.05, -0.04, 0.34, 0.12, 0.42, '#2a2a2a', 0, a); part(base, 0.17, 0.05, -0.04, 0.34, 0.12, 0.42, '#2a2a2a', 0, a);
  part(base, 0, 1.1, 0, 0.7, 0.7, 0.38, shirt, 0, a);
  part(base, 0, 1.43, 0, 0.72, 0.06, 0.4, C(shirt).map(v => v * 0.8), 0, a);
  limb(base, -0.48, 1.4, 0, 0.26, 0.66, 0.28, armL, shirt, 0, a, 0.05); limb(base, 0.48, 1.4, 0, 0.26, 0.66, 0.28, armR, shirt, 0, a, -0.05);
  // hands
  P(R3.mul(base, R3.mul(R3.t(-0.48, 1.4, 0), R3.mul(R3.rx(armL), R3.mul(R3.rz(0.05), R3.mul(R3.t(0, -0.72, 0), R3.s(0.24, 0.16, 0.26)))))), C(skin), 0, a);
  P(R3.mul(base, R3.mul(R3.t(0.48, 1.4, 0), R3.mul(R3.rx(armR), R3.mul(R3.rz(-0.05), R3.mul(R3.t(0, -0.72, 0), R3.s(0.24, 0.16, 0.26)))))), C(skin), 0, a);
  part(base, 0, 1.72, 0, 0.5, 0.5, 0.5, skin, 0, a);
  part(base, -0.11, 1.75, -0.252, 0.07, 0.11, 0.02, '#1a1a1a', 0, a); part(base, 0.11, 1.75, -0.252, 0.07, 0.11, 0.02, '#1a1a1a', 0, a);
  part(base, 0, 1.6, -0.252, 0.16, 0.04, 0.02, '#8a3a2a', 0, a);
  // hair or a cap
  if ((h >>> 12) & 1) { part(base, 0, 2.0, 0.02, 0.54, 0.12, 0.54, shirt, 0, a); part(base, 0, 1.96, -0.3, 0.5, 0.06, 0.2, shirt, 0, a); }
  else { part(base, 0, 1.99, 0.03, 0.54, 0.14, 0.56, hair, 0, a); part(base, 0, 1.8, 0.24, 0.54, 0.34, 0.1, hair, 0, a); }
  if (o.seed != null) {   // holding your seed while you aim
    const m = R3.mul(base, R3.mul(R3.t(0.48, 1.4, 0), R3.mul(R3.rx(armR), R3.t(0, -0.85, 0))));
    drawSeedAt(m, o.seed, 0.5, o.t);
  }
}

// a box from point p to point q (in the body's own space), w thick
function seg(base, p, q, w, d, col, a) {
  const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 0.01;
  P(R3.mul(base, R3.mul(R3.t((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), R3.mul(R3.rz(Math.atan2(-dx, dy)), R3.s(w, len + w * 0.5, d)))), C(col), 0, a);
}
// hanging from the pull-up bar. o.barY: the bar's height. o.k: 0 = arms straight, 1 = chin over the bar.
// The hands stay on the bar; the body rises and the elbows bend out to the sides.
function drawHanging(o, shirt, skin, pants, hair, h, a) {
  const k = clamp(o.k || 0, 0, 1), barY = o.barY || 3.69, by = barY - 2.18 + k * 0.78;   // chin (1.55 up) clears the bar at k=1
  const base = R3.mul(R3.t(o.x, by, o.z), R3.mul(R3.ry(o.yaw), R3.rx(-0.06 + k * 0.08)));
  const handY = barY - by, swing = Math.sin((o.t || 0) * 2.2) * 0.06 * (1 - k);
  // legs dangle, knees come up a little as you pull
  limb(base, -0.17, 0.76, 0, 0.32, 0.76, 0.34, 0.12 + swing + k * 0.25, pants, 0, a); limb(base, 0.17, 0.76, 0, 0.32, 0.76, 0.34, 0.08 - swing + k * 0.3, pants, 0, a);
  for (const sx of [-0.17, 0.17]) P(R3.mul(base, R3.mul(R3.t(sx, 0.76, 0), R3.mul(R3.rx(0.1 + k * 0.28), R3.mul(R3.t(0, -0.72, -0.04), R3.s(0.34, 0.12, 0.42))))), C('#2a2a2a'), 0, a);
  part(base, 0, 1.1, 0, 0.7, 0.7, 0.38, shirt, 0, a);
  part(base, 0, 1.43, 0, 0.72, 0.06, 0.4, C(shirt).map(v => v * 0.8), 0, a);
  // arms: shoulder -> elbow -> hand on the bar (two-bone, elbows pushed outward)
  for (const s of [-1, 1]) {
    const S = [s * 0.46, 1.38, 0], H = [s * 0.76, handY - 0.04, 0.3], up = 0.42, lo = 0.4;
    const dx = H[0] - S[0], dy = H[1] - S[1], d = Math.min(up + lo - 0.001, Math.hypot(dx, dy)), mx = (S[0] + H[0]) / 2, my = (S[1] + H[1]) / 2;
    const off = Math.sqrt(Math.max(0, up * up - (d / 2) * (d / 2))), nx = -dy / (Math.hypot(dx, dy) || 1), ny = dx / (Math.hypot(dx, dy) || 1);
    const sg = nx * s * 0.7 - ny * 0.7 >= 0 ? 1 : -1, E = [mx + nx * off * sg, my + ny * off * sg, 0.1];
    seg(base, S, E, 0.26, 0.28, shirt, a); seg(base, E, H, 0.24, 0.26, shirt, a);
    part(base, H[0], H[1] - 0.08, 0.3, 0.26, 0.22, 0.32, skin, 0, a);
  }
  // head, face (towards the camera), hair or cap
  part(base, 0, 1.72, 0, 0.5, 0.5, 0.5, skin, 0, a);
  const strain = k > 0.6;
  part(base, -0.11, 1.75, -0.252, 0.07, strain ? 0.04 : 0.11, 0.02, '#1a1a1a', 0, a); part(base, 0.11, 1.75, -0.252, 0.07, strain ? 0.04 : 0.11, 0.02, '#1a1a1a', 0, a);
  part(base, 0, 1.6, -0.252, strain ? 0.2 : 0.16, strain ? 0.07 : 0.04, 0.02, '#8a3a2a', 0, a);
  if ((h >>> 12) & 1) { part(base, 0, 2.0, 0.02, 0.54, 0.12, 0.54, shirt, 0, a); part(base, 0, 1.96, -0.3, 0.5, 0.06, 0.2, shirt, 0, a); }
  else { part(base, 0, 1.99, 0.03, 0.54, 0.14, 0.56, hair, 0, a); part(base, 0, 1.8, 0.24, 0.54, 0.34, 0.1, hair, 0, a); }
}

/* ---------- plant models: lists of boxes in voxel units (1 = 0.2 blocks), cached ---------- */
const VOX = 0.2;
function MB() {
  const L = [];
  const api = {
    // box centered at x,z, bottom at y; optional tilt rz/rx and turn ry (radians)
    b(x, y, z, sx, sy, sz, col, e, ry, rz, rx) {
      let m = R3.t(x, y + sy / 2, z);
      if (ry) m = R3.mul(m, R3.ry(ry)); if (rz) m = R3.mul(m, R3.rz(rz)); if (rx) m = R3.mul(m, R3.rx(rx));
      if (rz || rx) m = R3.mul(R3.t(x, y, z), R3.mul(R3.ry(ry || 0), R3.mul(R3.rz(rz || 0), R3.mul(R3.rx(rx || 0), R3.t(0, sy / 2, 0)))));
      L.push({ m: R3.mul(m, R3.s(sx, sy, sz)), c: C(col), e: e || 0 });
    },
    stem(x, z, y0, h, col, w) { api.b(x, y0, z, w || 1, h, w || 1, col); },
    // a chunky leafy ball
    blob(x, y, z, r, col, col2, e) {
      api.b(x, y - r * 0.7, z, r * 2, r * 1.4, r * 1.4, col, e); api.b(x, y - r * 0.7, z, r * 1.4, r * 1.4, r * 2, col, e);
      api.b(x, y - r, z, r * 1.3, r * 2, r * 1.3, col2 || col, e); api.b(x, y + r * 0.6, z, r * 0.9, r * 0.5, r * 0.9, col2 || col, e);
    },
    // a flat leaf sticking out at angle a around the stem, tilted up by t
    leaf(x, y, z, a, len, col, t, w, e) { api.b(x + Math.sin(a) * len * 0.45, y, z + Math.cos(a) * len * 0.45, w || 1.2, 0.5, len, col, e, a, 0, -(t == null ? 0.35 : t)); },
    // a ring of petals around a center
    petals(x, y, z, n, len, col, tilt, w, e) { for (let i = 0; i < n; i++) api.leaf(x, y, z, i / n * Math.PI * 2, len, col, tilt, w, e); },
    list: L,
  };
  return api;
}
const PLANT_BUILD = {
  sprout(b, c) { b.stem(0, 0, 0, 4, c[0]); b.leaf(0, 4, 0, 1.2, 3, c[0], 0.4, 1.6); b.leaf(0, 4, 0, 4.4, 3, c[0], 0.4, 1.6); b.b(0, -0.2, 0, 3, 0.6, 3, c[1]); },
  tuft(b, c) { for (let i = 0; i < 7; i++) { const a = i * 0.9; b.b(Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2, 0.7, 3 + (i % 3) * 1.4, 0.7, i % 2 ? c[0] : c[1], 0, a, Math.sin(a * 3) * 0.3); } },
  daisy(b, c) { b.stem(0, 0, 0, 6, c[2]); b.leaf(0, 2, 0, 0.6, 2.5, c[2], 0.2); b.petals(0, 6, 0, 8, 2.6, c[0], 0.05, 1); b.b(0, 5.8, 0, 1.4, 0.8, 1.4, c[1]); },
  clover(b, c) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; b.stem(Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0, 2.5 + i * 0.4, c[1], 0.6); b.b(Math.sin(a) * 2.2, 2.5 + i * 0.4, Math.cos(a) * 2.2, 2.4, 0.6, 2.4, c[0], 0, a); } },
  fern(b, c) { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.leaf(0, 0.3, 0, a, 6, i % 2 ? c[0] : c[1], 0.75, 1.6); } b.b(0, 0, 0, 1, 2, 1, c[1]); },
  bamboo(b, c) {
    [[0, 0, 13], [1.6, 0.8, 10], [-1.2, 1, 8]].forEach(([x, z, h]) => { for (let y = 0; y < h; y += 2.5) { b.b(x, y, z, 1.1, 2.3, 1.1, c[0]); b.b(x, y + 2.3, z, 1.3, 0.25, 1.3, c[1]); } b.leaf(x, h * 0.7, z, x + 1, 4, c[1], 0.3, 1); b.leaf(x, h, z, x + 3, 4, c[1], 0.15, 1); });
  },
  cactus(b, c) { b.b(0, 0, 0, 2.4, 9, 2.4, c[0]); b.b(1.8, 3, 0, 1.6, 1.4, 1.6, c[0]); b.b(2.4, 3, 0, 1.4, 4, 1.4, c[0]); b.b(-1.8, 4.5, 0, 1.6, 1.4, 1.6, c[0]); b.b(-2.4, 4.5, 0, 1.4, 3, 1.4, c[0]); b.b(0, 9, 0, 1.4, 1, 1.4, c[1], 0.2); },
  tulip(b, c, e) { b.stem(0, 0, 0, 7, c[1]); b.leaf(0, 1, 0, 0.3, 3.5, c[1], 0.9, 1.4); b.leaf(0, 1, 0, 3.4, 3.5, c[1], 0.9, 1.4); for (let i = 0; i < 4; i++) b.b(Math.sin(i * 1.57) * 0.9, 7, Math.cos(i * 1.57) * 0.9, 1.4, 3.2, 1.4, c[0], e, i * 1.57, 0.25); b.b(0, 7, 0, 1.4, 2.4, 1.4, c[0], e); },
  dandelion(b, c) { b.stem(0, 0, 0, 7, c[2], 0.6); b.leaf(0, 0.5, 0, 1, 3, c[2], 0.3); b.leaf(0, 0.5, 0, 4, 3, c[2], 0.3); b.b(0, 7, 0, 1, 1, 1, c[1]); for (let i = 0; i < 14; i++) { const a = i * 2.4, t = (i % 5) / 5 * Math.PI - Math.PI / 2; b.b(Math.cos(a) * Math.cos(t) * 2, 7.5 + Math.sin(t) * 2, Math.sin(a) * Math.cos(t) * 2, 0.7, 0.7, 0.7, c[0]); } },
  bush(b, c) { b.blob(0, 3, 0, 3, c[0], c[2]); for (let i = 0; i < 9; i++) { const a = i * 2.1, y = 1.5 + (i % 3) * 1.6; b.b(Math.sin(a) * 3, y, Math.cos(a) * 3, 1.1, 1.1, 1.1, c[1]); } },
  lavender(b, c) { for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.sin(a) * 1.2, z = Math.cos(a) * 1.2, h = 6 + (i % 2) * 2; b.stem(x, z, 0, h, c[1], 0.5); for (let y = h - 3; y < h + 1; y++) b.b(x, y, z, 0.9, 0.8, 0.9, c[0]); } b.blob(0, 1, 0, 1.4, c[1]); },
  pumpkin(b, c) { b.b(0, 0, 0, 5, 3.6, 5, c[0]); b.b(0, 0, 0, 5.6, 3, 3.6, c[0]); b.b(0, 0, 0, 3.6, 3, 5.6, c[0]); b.b(0, 3.6, 0, 0.8, 1.4, 0.8, c[2]); b.leaf(0, 3.2, 0, 1, 3, c[1], 0.1, 2); b.leaf(-3, 0.2, 2, 4, 5, c[1], 0, 0.6); b.b(-4, 0, 3, 2, 0.5, 2, c[1]); },
  corn(b, c) { b.b(0, 0, 0, 1.2, 13, 1.2, c[0]); for (let i = 0; i < 5; i++) b.leaf(0, 2 + i * 2, 0, i * 2.2, 4.5, c[0], 0.2 - i * 0.05, 1.2); b.b(1, 6, 0, 1.4, 3.4, 1.4, c[1], 0, 0, -0.3); b.b(-1, 8, 0.4, 1.4, 3, 1.4, c[1], 0, 0, 0.3); for (let i = 0; i < 3; i++) b.b(0, 13 + i * 0.6, 0, 0.4, 1.4, 0.4, '#d8c060', 0, i, 0.4); },
  sunflower(b, c) { b.stem(0, 0, 0, 14, c[2], 1); b.leaf(0, 4, 0, 1, 4, c[2], 0.2, 2); b.leaf(0, 8, 0, 4, 4, c[2], 0.2, 2); const m = 14; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.b(Math.cos(a) * 3, m + Math.sin(a) * 3, -0.2, 1.6, 1.6, 0.6, c[0], 0, 0, a); } b.b(0, m - 2.2, -0.4, 4.4, 4.4, 1, c[1]); },
  bonsai(b, c) { b.b(0, 0, 0, 6, 2, 4, '#c8643a'); b.b(0, 2, 0, 1.4, 4, 1.4, c[1], 0, 0, 0.3); b.b(1.4, 5, 0, 1.2, 3, 1.2, c[1], 0, 0, -0.5); b.blob(-1.5, 7, 0, 2.2, c[0]); b.blob(3, 8.5, 0, 2.4, c[0]); },
  palm(b, c, e) { for (let i = 0; i < 7; i++) b.b(i * 0.35, i * 2.4, 0, 1.6, 2.2, 1.6, i % 2 ? c[1] : c[2], 0, 0, -0.06); const tx = 2.4, ty = 17; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.b(tx + Math.sin(a) * 3, ty - 0.6, Math.cos(a) * 3, 1.6, 0.6, 6, c[0], e, a, 0, 0.35); } b.b(tx, ty - 1.2, 0, 1.2, 1.2, 1.2, '#6a4a1a'); b.b(tx + 0.9, ty - 1.6, 0.5, 1.2, 1.2, 1.2, '#6a4a1a'); },
  spruce(b, c, e) { b.b(0, 0, 0, 1.6, 4, 1.6, c[1]); for (let i = 0; i < 5; i++) { const w = 9 - i * 1.6; b.b(0, 3 + i * 2.6, 0, w, 2.6, w, c[0], e); b.b(0, 3 + i * 2.6 + 2.2, 0, w * 0.7, 0.5, w * 0.7, '#ffffff', e * 0.5); } b.b(0, 16, 0, 1.2, 2, 1.2, c[0], e); },
  blossom(b, c) { b.b(0, 0, 0, 1.8, 7, 1.8, c[1]); b.b(1.4, 6, 0, 1.2, 3, 1.2, c[1], 0, 0, -0.6); b.b(-1.4, 6, 0, 1.2, 3, 1.2, c[1], 0, 0, 0.6); b.blob(0, 11, 0, 4, c[0], c[2]); b.blob(3, 9.5, 1, 2.4, c[2], c[0]); b.blob(-3, 9.5, -1, 2.4, c[0]); },
  lily(b, c) { b.b(0, 0, 0, 6, 0.4, 6, c[2]); b.stem(0, 0, 0.4, 3, c[2], 0.6); b.petals(0, 3.4, 0, 6, 3, c[0], 0.8, 1.4); b.petals(0, 3.4, 0, 6, 2, c[1], 1.2, 1); b.b(0, 3.2, 0, 1, 1.4, 1, '#ffe066', 0.4); },
  trap(b, c) { b.stem(0, 0, 0, 5, c[0], 0.8); for (const s of [-1, 1]) { b.b(s * 1.2, 5, 0, 3.6, 0.8, 3.6, c[0], 0, 0, s * 0.7); b.b(s * 1.2, 5.3, 0, 3, 0.4, 3, c[1], 0, 0, s * 0.7); for (let i = -1; i <= 1; i++) b.b(s * 2.4, 6.8, i * 1.1, 0.4, 1, 0.4, c[2], 0, 0, s * 0.7); } b.leaf(0, 0.5, 0, 0, 3, c[0], 0.1, 1.6); b.leaf(0, 0.5, 0, 3, 3, c[0], 0.1, 1.6); },
  crystalfern(b, c, e) { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; b.b(Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4, 1, 5 + (i % 3) * 2.4, 1, i % 2 ? c[0] : c[1], e, a, 0.35); } b.b(0, 0, 0, 1.6, 9, 1.6, c[0], e); },
  mushroom(b, c, e) { b.b(0, 0, 0, 2.4, 6, 2.4, c[1]); b.b(0, 6, 0, 8, 2, 8, c[0], e); b.b(0, 8, 0, 5.6, 1.4, 5.6, c[0], e); for (let i = 0; i < 5; i++) b.b(Math.sin(i * 1.3) * 2.6, 8.6, Math.cos(i * 1.3) * 2.6, 1, 0.5, 1, c[2], 1); b.b(2.6, 0, 1.6, 1, 3, 1, c[1]); b.b(2.6, 3, 1.6, 2.4, 1, 2.4, c[0], e); },
  desertrose(b, c) { b.b(0, 0, 0, 2, 5, 2, c[1]); b.b(0, 4, 0, 3.4, 2.4, 3.4, c[1]); for (let i = 0; i < 5; i++) { const a = i * 1.26; b.stem(Math.sin(a) * 1.2, Math.cos(a) * 1.2, 6, 3, '#8a6a4a', 0.5); b.petals(Math.sin(a) * 1.6, 9, Math.cos(a) * 1.6, 5, 1.4, c[0], 0.4, 1); b.b(Math.sin(a) * 1.6, 9, Math.cos(a) * 1.6, 0.7, 0.7, 0.7, c[2]); } },
  maple(b, c) { b.b(0, 0, 0, 2, 9, 2, c[1]); b.b(1.6, 7, 0, 1.2, 4, 1.2, c[1], 0, 0, -0.7); b.blob(0, 13, 0, 4.8, c[0], c[2]); b.blob(3.4, 11, 1.4, 2.8, c[2], c[0]); b.blob(-3.4, 11.5, -1, 3, c[0]); for (let i = 0; i < 4; i++) b.b(Math.sin(i * 2) * 3, 0, Math.cos(i * 2) * 3, 1.2, 0.3, 1.2, c[2]); },
  pitcher(b, c) { b.leaf(0, 0.3, 0, 0, 4, '#4a9a3a', 0.1, 2); b.leaf(0, 0.3, 0, 3, 4, '#4a9a3a', 0.1, 2); [[0, 0, 8], [2.6, 1, 6], [-2.4, -1, 5.5]].forEach(([x, z, h]) => { b.b(x, 0, z, 2.2, h, 2.2, c[1]); b.b(x, h * 0.4, z, 2.6, h * 0.6, 2.6, c[0]); b.b(x, h, z, 3, 0.6, 3, c[2], 0.3); b.b(x, h + 0.6, z - 0.6, 3, 1.6, 0.4, c[0], 0, 0, 0, -0.4); }); },
  lavabloom(b, c, e) { b.b(0, 0, 0, 5, 1.6, 5, c[2]); b.b(0, 1.6, 0, 1.2, 4, 1.2, '#4a2a1a'); b.petals(0, 5.6, 0, 7, 3.4, c[0], 0.6, 1.6, e); b.petals(0, 5.8, 0, 5, 2.2, c[1], 1, 1.2, e); b.b(0, 5.4, 0, 1.6, 1.6, 1.6, '#fff0a0', 1); },
  oak(b, c, e) { b.b(0, 0, 0, 2.6, 9, 2.6, c[1]); b.b(2, 6, 0, 1.4, 4, 1.4, c[1], 0, 0, -0.8); b.b(-2, 7, 0.5, 1.4, 4, 1.4, c[1], 0, 0, 0.8); b.blob(0, 13, 0, 5, c[0]); b.blob(4, 11, 0, 3, c[0]); b.blob(-4, 11.5, 1, 3, c[0]); b.b(0.6, 17, 0, 0.8, 3, 0.8, c[2], 1, 0, 0.4); b.b(-0.4, 19.5, 0, 0.8, 2.4, 0.8, c[2], 1, 0, -0.4); },
  aurora(b, c, e) { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; b.leaf(0, 0.4, 0, a, 7 + (i % 3), c[i % 3], 0.9, 1.4, e); } b.b(0, 0, 0, 1.4, 6, 1.4, c[0], e); b.b(0, 6, 0, 2, 2, 2, c[2], 1); },
  coral(b, c) { const br = (x, y, z, h, a, d) => { b.b(x, y, z, 1.2, h, 1.2, c[d % 3], 0, 0, a); if (d < 3) { const ex = x + Math.sin(-a) * h, ey = y + Math.cos(a) * h; br(ex, ey, z, h * 0.7, a + 0.6, d + 1); br(ex, ey, z, h * 0.7, a - 0.6, d + 1); } }; br(0, 0, 0, 4, 0, 0); br(0.5, 0, 1, 3, 0.4, 1); b.b(0, 0, 0, 5, 0.8, 5, '#f0d8b0'); },
  lotus(b, c, e) { b.b(0, 0, 0, 9, 0.5, 9, '#3a9a6a'); b.petals(0, 0.6, 0, 8, 4, c[0], 0.5, 2.2, e * 0.5); b.petals(0, 0.8, 0, 6, 3, c[1], 0.9, 1.8, e); b.b(0, 0.8, 0, 1.6, 2, 1.6, '#ffe066', 1); for (let i = 0; i < 5; i++) { const a = i * 1.26; b.b(Math.sin(a) * 2.4, 6 + Math.sin(i) * 0.6, Math.cos(a) * 2.4, 0.6, 0.6, 0.6, c[2], 1, a, 0.7); } b.b(0, 7, 0, 0.9, 0.9, 0.9, c[2], 1, 0.6, 0.7); },
  willow(b, c, e) { b.b(0, 0, 0, 2.4, 11, 2.4, c[1]); b.blob(0, 14, 0, 5, c[0], c[2], e); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.b(Math.sin(a) * 5, 5, Math.cos(a) * 5, 0.8, 8, 0.8, c[2], e); } },
  moon(b, c, e) { b.stem(0, 0, 0, 9, c[1], 0.8); b.leaf(0, 2, 0, 1, 3, c[1], 0.3, 1.6); b.petals(0, 9, 0, 6, 3.2, c[0], 0.3, 2, e); b.b(0, 9, 0, 2, 1, 2, c[2], 1); b.b(0, 14, 0, 3.4, 3.4, 0.8, c[2], 1); b.b(1.2, 14.6, 0, 2.2, 2.6, 0.9, '#2a2a5a', 0); },
  fruittree(b, c) { b.b(0, 0, 0, 2.4, 10, 2.4, c[2]); b.blob(0, 14, 0, 5, c[0]); b.blob(-3.6, 11.5, 1, 2.8, c[0]); for (let i = 0; i < 8; i++) { const a = i * 0.8; b.b(Math.sin(a) * 4.6, 10 + (i % 3) * 2.2, Math.cos(a) * 4.6, 1.8, 2.2, 1.8, c[1]); b.b(Math.sin(a) * 4.6, 12.2 + (i % 3) * 2.2, Math.cos(a) * 4.6, 0.5, 0.8, 0.5, c[0]); } },
  comet(b, c, e) { let x = 0, z = 0; for (let i = 0; i < 12; i++) { const a = i * 0.7; x = Math.sin(a) * 2; z = Math.cos(a) * 2; b.b(x, i * 1.3, z, 1, 1.4, 1, c[2], 0); if (i % 3 === 1) b.leaf(x, i * 1.3, z, a, 2.4, c[0], 0.2, 1, e); } b.b(x, 16, z, 2.4, 2.4, 2.4, c[1], 1, 0.7, 0.7); b.b(x, 16, z - 2.4, 1.4, 1.4, 3.2, c[0], 1, 0.2, 0.2); },
  orchid(b, c, e) { b.b(0, 0, 0, 4, 2, 4, '#1a0a2a'); b.stem(0, 0, 2, 9, '#3a1a5a', 0.6); b.b(0.8, 10, 0, 1, 4, 1, '#3a1a5a', 0, 0, -0.8); for (const [x, y] of [[0, 11], [2.6, 12.6], [4.2, 11.2]]) { b.petals(x, y, 0, 5, 2.4, c[1], -0.3, 1.6, e); b.b(x, y - 0.6, 0, 1.2, 1.2, 1.2, c[2], 1); b.b(x, y - 1.6, 0, 1.6, 1, 1.6, c[0], e); } },
  sequoia(b, c, e) { b.b(0, 0, 0, 3.6, 20, 3.6, c[1]); for (let i = 0; i < 4; i++) b.b(0, 6 + i * 4, 0, 8 - i, 3, 8 - i, c[0], e * 0.6); b.b(0, 22, 0, 4, 3, 4, c[0], e); for (let i = 0; i < 8; i++) b.b(Math.sin(i) * 4, 6 + i * 2.4, Math.cos(i) * 4, 0.8, 0.8, 0.8, c[2], 1); b.b(0, 25.5, 0, 1.6, 1.6, 1.6, c[2], 1, 0.8, 0.8); },
  prism(b, c, e) { b.stem(0, 0, 0, 8, '#b8ffff', 0.8); b.leaf(0, 2, 0, 1, 3, '#b8ffff', 0.3, 1.4, e); for (let i = 0; i < 3; i++) b.petals(0, 8 + i * 0.6, 0, 5, 3 - i * 0.7, c[i], 0.4 + i * 0.4, 1.8 - i * 0.3, e); for (let i = 0; i < 4; i++) b.b(Math.sin(i * 1.57) * 4.5, 10 + i, Math.cos(i * 1.57) * 4.5, 0.9, 1.8, 0.9, c[1 + (i % 2)], 1, i, 0.8); },
  halo(b, c, e) { b.stem(0, 0, 0, 8, '#a8d8a0', 0.8); b.petals(0, 8, 0, 6, 3, c[0], 0.7, 1.8, e); b.b(0, 8, 0, 1.2, 1.6, 1.2, c[1], 1); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; b.b(Math.cos(a) * 3.6, 13.5, Math.sin(a) * 3.6, 1.6, 0.5, 0.9, c[1], 1, -a); } b.leaf(0, 1, 0, 2, 3, '#a8d8a0', 0.4, 1.6); },
  worldtree(b, c, e) { b.b(0, 0, 0, 4.4, 15, 4.4, c[1]); for (let i = 0; i < 4; i++) b.b(Math.sin(i * 1.57) * 2.6, 0, Math.cos(i * 1.57) * 2.6, 1.6, 2, 3.6, c[1], 0, i * 1.57, 0, -0.4); b.blob(0, 20, 0, 7, c[0]); b.blob(6, 16, 0, 4, c[0]); b.blob(-6, 16.6, 1, 4, c[0]); b.blob(0, 17, 6, 3.6, c[0]); for (let i = 0; i < 10; i++) b.b(Math.sin(i * 2.4) * 6, 14 + (i % 4) * 2.4, Math.cos(i * 2.4) * 6, 0.9, 0.9, 0.9, c[2], 1); },
  glitch(b, c, e) { b.b(0, 0, 0, 2.6, 12, 2.6, c[2]); for (let i = 0; i < 26; i++) { const a = i * 2.39996, r = 1.5 + (i % 5) * 1.1; b.b(Math.cos(a) * r, 11 + (i % 7) * 1.2, Math.sin(a) * r, 1.8, 1.8, 1.8, i % 3 === 0 ? c[1] : i % 3 === 1 ? c[0] : c[2], i % 3 === 2 ? 0 : 1); } },
  null(b, c) { b.b(0, 0, 0, 1.2, 6, 1.2, c[0]); b.b(0, 6, 0, 3.2, 3.2, 3.2, c[0]); b.b(0, 6.9, -1.7, 0.6, 0.6, 0.2, c[2], 1); b.b(0.9, 7.1, -1.7, 0.6, 0.9, 0.2, c[1], 1); b.leaf(0, 3, 0, 1.2, 3, c[0], 0.4, 1.4); b.leaf(0, 3, 0, 4.3, 3, c[0], 0.4, 1.4); },
};
const PLANT_SCALE = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7];   // rarer plants are a little bigger
const MODEL_CACHE = new Map();
function plantModel(pid) {
  let m = MODEL_CACHE.get(pid); if (m) return m;
  const p = SS.PLANTS[pid], b = MB(); (PLANT_BUILD[p.m] || PLANT_BUILD.sprout)(b, p.c, p.e);
  m = b.list; let h = 0; for (const x of m) h = Math.max(h, x.m[7] + (Math.abs(x.m[4]) + Math.abs(x.m[5]) + Math.abs(x.m[6])) * 0.5);
  m.h = h * VOX * PLANT_SCALE[p.r.i]; MODEL_CACHE.set(pid, m); return m;
}
const mutScale = (bits) => (bits & SS.MUTS[5].bit) ? 3 : (bits & SS.MUTS[0].bit) ? 1.5 : 1;
const plantHeight = (pid, bits) => plantModel(pid).h * mutScale(bits);
// a plant at (x,y,z). grow: 0..1 as it sprouts. Mutations change its colors and add effects.
const GOLD = hex('#ffcf1f'), ICE = hex('#bfefff'), MOLT = hex('#2a1210'), LAVA = hex('#ff6a1a');
function drawPlant(x, y, z, pid, bits, t, grow, yaw) {
  const p = SS.PLANTS[pid], list = plantModel(pid), g = grow == null ? 1 : grow;
  const sc = VOX * PLANT_SCALE[p.r.i] * mutScale(bits) * (0.15 + 0.85 * easeOutBack(g)), sway = Math.sin(t * 1.6 + x * 0.7 + z) * 0.03;
  let base = R3.mul(R3.t(x, y, z), R3.mul(R3.ry(yaw || 0), R3.mul(R3.rz(sway), R3.s(sc, sc, sc))));
  const golden = bits & SS.MUTS[1].bit, frozen = bits & SS.MUTS[2].bit, molten = bits & SS.MUTS[3].bit, rainbow = bits & SS.MUTS[4].bit, glitched = bits & SS.MUTS[6].bit;
  let i = 0;
  for (const bx of list) {
    let c = bx.c, e = bx.e, m = bx.m;
    if (golden) { c = mix3(c, GOLD, 0.65); e = Math.max(e, 0.12); }
    if (molten) { const k = 0.5 + 0.5 * Math.sin(t * 3 + i); c = (i % 3 === 0) ? LAVA : mix3(c, MOLT, 0.7); e = (i % 3 === 0) ? 0.6 + 0.4 * k : e; }
    if (frozen) { c = mix3(c, ICE, 0.55); }
    if (rainbow) { const h = ((t * 0.25 + bx.m[7] * 0.05 + i * 0.03) % 1 + 1) % 1; c = mix3(c, hsl(h, 0.9, 0.6), 0.7); e = Math.max(e, 0.25); }
    if (glitched) { if (((t * 8 + i * 3) | 0) % 9 === 0) { c = (i & 1) ? C('#ff2ad8') : C('#2affff'); e = 1; m = R3.mul(R3.t((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2), m); } }
    P(R3.mul(base, m), c, e);
    if (frozen && (i % 2 === 0)) P(R3.mul(base, R3.mul(m, R3.s(1.25, 1.12, 1.25))), ICE, 0.25, 0.32);
    i++;
  }
  // sparkles
  if (g >= 1 && Math.random() < (golden ? 0.18 : 0) + (rainbow ? 0.25 : 0) + (glitched ? 0.3 : 0) + (frozen ? 0.08 : 0) + (molten ? 0.15 : 0)) {
    const hgt = plantHeight(pid, bits), col = rainbow ? ['#ff6ad8', '#ffd24a', '#4fe08a', '#4aa3ff'] : glitched ? ['#ff2ad8', '#2affff', '#ffffff'] : golden ? ['#fff0a0', '#ffcf1f'] : molten ? ['#ff6a1a', '#ffcf3a'] : ['#ffffff', '#bfefff'];
    puff(x + (Math.random() - 0.5) * hgt * 0.6, y + Math.random() * hgt, z + (Math.random() - 0.5) * hgt * 0.6, 1, col, { sp: 0.5, up: 0.5, life: 0.9, size: 0.12, emit: 1, grav: molten ? -2 : -0.6 });
  }
}
function hsl(h, s, l) { const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }
const easeOutBack = (t) => { t = clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

/* ---------- seed models ---------- */
const SEED_CACHE = new Map();
function seedModel(i) {
  let m = SEED_CACHE.get(i); if (m) return m;
  const S = SS.SEEDS[i], b = MB(), c = S.col, a = S.acc;
  switch (S.shape) {
    case 'oval': b.b(0, 0, 0, 3, 4.4, 3, c); b.b(0, 0.6, 0, 3.6, 3.2, 3.6, c); b.b(0, 0.4, 0, 0.5, 4, 3.7, a); b.leaf(0, 4.4, 0, 0.8, 2, '#5ac03a', 0.5, 1); b.leaf(0, 4.4, 0, 3.9, 2, '#5ac03a', 0.5, 1); break;
    case 'round': b.b(0, 0, 0, 3.4, 3.4, 3.4, c); b.b(0, 0.6, 0, 4, 2.2, 4, c); b.b(0.8, 2.6, -1.4, 1, 1, 1, a); b.b(-1, 1.4, -1.7, 0.9, 0.9, 0.9, a); break;
    case 'acorn': b.b(0, 0, 0, 3, 3.6, 3, c); b.b(0, 0.5, 0, 3.4, 2.4, 3.4, c); b.b(0, 3.2, 0, 4, 1.6, 4, a); b.b(0, 4.8, 0, 0.6, 1.2, 0.6, a); break;
    case 'drop': b.b(0, 0, 0, 3.6, 2.6, 3.6, c); b.b(0, 2.6, 0, 2.6, 1.6, 2.6, c); b.b(0, 4.2, 0, 1.4, 1.2, 1.4, c); b.b(0.8, 1.6, -1.6, 0.9, 1.2, 0.5, a, 0.5); break;
    case 'spike': b.b(0, 0, 0, 3.2, 3.2, 3.2, c); for (let k = 0; k < 4; k++) b.b(Math.sin(k * 1.57) * 1.8, 1, Math.cos(k * 1.57) * 1.8, 1, 2.4, 1, a, 0.4, k * 1.57, 0.6); b.b(0, 3.2, 0, 1, 2.2, 1, a, 0.4); break;
    case 'gem': b.b(0, 0, 0, 2.6, 2.6, 2.6, c, 0.3, 0.785, 0, 0.6); b.b(0, 0.6, 0, 2.2, 2.2, 2.2, a, 0.5, 0, 0.785, 0.785); break;
  }
  m = b.list; SEED_CACHE.set(i, m); return m;
}
function drawSeedAt(base, i, s, t) {
  const sc = s * VOX, m = R3.mul(base, R3.mul(R3.ry(t * 3), R3.s(sc, sc, sc)));
  for (const bx of seedModel(i)) P(R3.mul(m, bx.m), bx.c, Math.max(bx.e, i >= 8 ? 0.3 : 0));
}

/* ---------- 2D icons for the menus: the same boxes, drawn flat ---------- */
const ICON_CACHE = new Map();
function drawModel2D(ctx, list, w, h, ang, opt) {
  opt = opt || {};
  const ca = Math.cos(ang), sa = Math.sin(ang), tilt = 0.42, ct = Math.cos(tilt), st = Math.sin(tilt);
  const view = (x, y, z) => { const rx = x * ca + z * sa, rz = -x * sa + z * ca; return [rx, y * ct - rz * st, y * st + rz * ct]; };
  const faces = []; let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  const LN = [0.45, 0.8, -0.4];
  for (const bx of list) {
    const m = bx.m, corner = (a, b, c) => [m[0] * a + m[1] * b + m[2] * c + m[3], m[4] * a + m[5] * b + m[6] * c + m[7], m[8] * a + m[9] * b + m[10] * c + m[11]];
    for (const [n, q] of GL.CUBE) {
      const nw = [m[0] * n[0] + m[1] * n[1] + m[2] * n[2], m[4] * n[0] + m[5] * n[1] + m[6] * n[2], m[8] * n[0] + m[9] * n[1] + m[10] * n[2]], nl = Math.hypot(...nw) || 1;
      const nv = view(nw[0] / nl, nw[1] / nl, nw[2] / nl); if (nv[2] > -0.02) continue;   // facing away
      const pts = q.map(c => view(...corner(c[0], c[1], c[2])));
      let d = 0; for (const p of pts) { d += p[2]; minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      const lit = 0.55 + 0.45 * Math.max(0, (nw[0] * LN[0] + nw[1] * LN[1] + nw[2] * LN[2]) / nl);
      faces.push({ pts, d: d / 4, c: bx.c, lit: bx.e > 0.5 ? 1.1 : lit, sil: opt.sil });
    }
  }
  faces.sort((a, b) => b.d - a.d);
  const sc = Math.min(w / (maxX - minX || 1), h / (maxY - minY || 1)) * (opt.fill || 0.86), ox = w / 2 - (minX + maxX) / 2 * sc, oy = h / 2 + (minY + maxY) / 2 * sc;
  ctx.lineJoin = 'round';
  for (const f of faces) {
    ctx.beginPath(); f.pts.forEach((p, i) => { const X = ox + p[0] * sc, Y = oy - p[1] * sc; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath();
    if (f.sil) { ctx.fillStyle = '#1b2233'; ctx.fill(); continue; }
    const c = f.c.map(v => Math.min(255, Math.round(v * f.lit * 255)));
    ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 0.6; ctx.stroke();
  }
}
// a cached picture of a plant (or its silhouette) for the menus
function plantIcon(pid, bits, size, sil) {
  const k = pid + ':' + (bits || 0) + ':' + size + ':' + (sil ? 1 : 0); let u = ICON_CACHE.get(k); if (u) return u;
  const cv = document.createElement('canvas'); cv.width = cv.height = size * 2; const ctx = cv.getContext('2d');
  let list = plantModel(pid);
  if (bits) {   // tint the icon like the 3D model
    const golden = bits & SS.MUTS[1].bit, frozen = bits & SS.MUTS[2].bit, molten = bits & SS.MUTS[3].bit, rainbow = bits & SS.MUTS[4].bit, glitched = bits & SS.MUTS[6].bit;
    list = list.map((bx, i) => { let c = bx.c, e = bx.e; if (golden) c = mix3(c, GOLD, 0.65); if (molten) c = i % 3 === 0 ? LAVA : mix3(c, MOLT, 0.7); if (frozen) c = mix3(c, ICE, 0.55); if (rainbow) c = mix3(c, hsl((i * 0.07) % 1, 0.9, 0.6), 0.7); if (glitched && i % 4 === 0) { c = i % 8 ? C('#ff2ad8') : C('#2affff'); e = 1; } return { m: bx.m, c, e }; });
  }
  drawModel2D(ctx, list, size * 2, size * 2, 0.7, { sil });
  u = cv.toDataURL(); ICON_CACHE.set(k, u); return u;
}
