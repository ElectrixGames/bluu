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
// leaves (or snow, bubbles, embers, sparks, sweets, stars: the zone's own) drifting through the air near the camera
const LEAVES = []; let LEAF_MODE = 'leaf';
const AIR = {   // [fall speed (minus = rises), drift, size [x,y,z], glow, colours or null for the zone's]
  leaf: [1.2, 1.4, [0.32, 0.05, 0.22], 0, null], snow: [1.6, 0.8, [0.14, 0.14, 0.14], 0.3, ['#ffffff', '#eaf6ff']],
  bubble: [-1.8, 0.6, [0.2, 0.2, 0.2], 0.25, ['#bff8ff', '#e8ffff', '#9fd8ff']], ember: [-1.4, 1, [0.14, 0.14, 0.14], 1, ['#ff6a1a', '#ffcf3a']],
  spark: [3, 0.4, [0.08, 0.08, 0.08], 1, ['#ffe94a', '#ffffff', '#ff9a1a']], candy: [1.4, 1.6, [0.24, 0.05, 0.12], 0.2, ['#ff7ab0', '#ffffff', '#ffd21f', '#5ad8ff', '#7af06a']],
  star: [-0.3, 0.5, [0.1, 0.1, 0.1], 1, ['#ffffff', '#c8b8ff', '#9fd8ff']],
};
function drawLeaves(dt, cx, cz, cols, mode) {
  mode = AIR[mode] ? mode : 'leaf'; if (mode !== LEAF_MODE) { LEAF_MODE = mode; LEAVES.length = 0; }
  const A = AIR[mode], cs = A[4] || cols, up = A[0] < 0;
  while (LEAVES.length < (QUALITY.low ? 18 : 34)) LEAVES.push({ x: cx + (Math.random() - 0.5) * 50, y: up ? Math.random() * 6 : 6 + Math.random() * 14, z: cz + (Math.random() - 0.3) * 60, ph: Math.random() * 9, c: cs[(Math.random() * cs.length) | 0] });
  for (let i = LEAVES.length - 1; i >= 0; i--) {
    const l = LEAVES[i]; l.ph += dt; l.y -= dt * A[0]; l.x += Math.sin(l.ph * 1.3) * dt * A[1]; l.z += dt * 0.6;
    if (l.y < 0 || l.y > 26 || Math.abs(l.x - cx) > 40 || Math.abs(l.z - cz) > 60) { LEAVES.splice(i, 1); continue; }
    const sz = A[2], tw = mode === 'star' ? 0.5 + 0.5 * Math.sin(l.ph * 5) : 1;
    P(R3.mul(R3.t(l.x, l.y, l.z), R3.mul(R3.ry(l.ph), R3.mul(R3.rz(mode === 'leaf' || mode === 'candy' ? Math.sin(l.ph * 2) * 0.8 : 0), R3.s(sz[0] * tw, sz[1] * tw, sz[2] * tw)))), C(l.c), A[3]);
  }
}
// weather particles around the camera: rain, snow, sunbeams, meteors, embers under a blood moon
const DROPS = [], METEORS = [];
function drawWeather(dt, cx, cy, cz, k, a) {
  const want = Math.round(a * (k === 'rain' || k === 'storm' ? (QUALITY.low ? 90 : 220) : k === 'snow' ? (QUALITY.low ? 80 : 180) : k === 'blood' || k === 'sun' ? (QUALITY.low ? 25 : 60) : 0));
  if (DROPS.k !== k) { DROPS.length = 0; DROPS.k = k; }
  while (DROPS.length < want) DROPS.push({ x: cx + (Math.random() - 0.5) * 50, y: Math.random() * 30, z: cz + (Math.random() - 0.2) * 60, ph: Math.random() * 9 });
  if (DROPS.length > want) DROPS.length = want;
  const RAIN = C('#c8dcff'), SNOW = C('#ffffff'), BLOOD = C('#ff3a2a'), MOTE = C('#fff0b0');
  for (const d of DROPS) {
    d.ph += dt;
    if (k === 'rain' || k === 'storm') { d.y -= dt * 28; d.x += dt * (k === 'storm' ? 4 : 1.5); }
    else if (k === 'snow') { d.y -= dt * 2.2; d.x += Math.sin(d.ph * 1.1) * dt * 0.9; }
    else if (k === 'blood') { d.y += dt * 1.1; d.x += Math.sin(d.ph) * dt * 0.6; }
    else { d.y -= dt * 0.3; d.x += Math.sin(d.ph * 0.7) * dt * 0.4; }
    if (d.y < 0 || d.y > 30 || Math.abs(d.x - cx) > 26 || d.z - cz > 45 || d.z - cz < -15) { d.x = cx + (Math.random() - 0.5) * 50; d.z = cz + (Math.random() - 0.2) * 60; d.y = k === 'blood' ? 0 : k === 'sun' ? Math.random() * 20 : 26 + Math.random() * 4; }
    if (k === 'rain' || k === 'storm') P(R3.mul(R3.t(d.x, d.y, d.z), R3.mul(R3.rz(k === 'storm' ? -0.14 : -0.05), R3.s(0.07, 1.3, 0.07))), RAIN, 0.4, 0.6 * a);
    else if (k === 'snow') P(R3.mul(R3.t(d.x, d.y, d.z), R3.mul(R3.ry(d.ph), R3.s(0.2, 0.2, 0.2))), SNOW, 0.45);
    else if (k === 'blood') P(R3.mul(R3.t(d.x, d.y, d.z), R3.s(0.12, 0.12, 0.12)), BLOOD, 1, 0.8 * a);
    else P(R3.mul(R3.t(d.x, d.y, d.z), R3.s(0.08, 0.08, 0.08)), MOTE, 1, (0.4 + 0.4 * Math.sin(d.ph * 3)) * a);
  }
  // sunbeams: tall soft shafts of light leaning with the sun
  if (k === 'sun') for (let i = 0; i < 5; i++) { const x = cx + Math.sin(i * 2.3) * 14, z = cz + 10 + i * 9; P(R3.mul(R3.t(x, 12, z), R3.mul(R3.rz(-0.45), R3.mul(R3.rx(0.3), R3.s(2.2 + (i % 2), 34, 0.6)))), MOTE, 1, (0.07 + 0.03 * Math.sin(performance.now() / 900 + i)) * a); }
  // a blood moon hangs low over the canyon
  if (k === 'blood') { P(R3.mul(R3.t(cx + 40, 70, cz + 160), R3.s(16, 16, 2)), C('#c81a1a'), 1, 0.9 * a); P(R3.mul(R3.t(cx + 40, 70, cz + 159), R3.s(20, 20, 1)), C('#ff3a2a'), 1, 0.25 * a); }
  // meteors: streaks across the sky ahead of you
  if (k === 'meteor') {
    if (METEORS.length < 6 && Math.random() < dt * 2.5 * a) METEORS.push({ x: cx + (Math.random() - 0.5) * 120, y: 70 + Math.random() * 30, z: cz + 60 + Math.random() * 120, vx: (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 20), vy: -22 - Math.random() * 10, t: 0 });
    for (let i = METEORS.length - 1; i >= 0; i--) {
      const m = METEORS[i]; m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; if (m.t > 2.2 || m.y < 20) { METEORS.splice(i, 1); continue; }
      const ang = Math.atan2(m.vy, m.vx);
      P(R3.mul(R3.t(m.x, m.y, m.z), R3.s(0.9, 0.9, 0.9)), C('#fff0c0'), 1);
      P(R3.mul(R3.t(m.x - Math.cos(ang) * 4, m.y - Math.sin(ang) * 4, m.z), R3.mul(R3.rz(ang), R3.s(8, 0.4, 0.4))), C('#ff8a3a'), 1, 0.6 * a);
    }
  } else METEORS.length = 0;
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
  sprout(b, c) { b.stem(0, 0, 0, 4, c[0]); b.b(0, 4, 0, 0.9, 0.9, 0.9, c[2] || c[0]); b.leaf(0, 4, 0, 1.2, 3, c[0], 0.4, 1.6); b.leaf(0, 4, 0, 4.4, 3, c[0], 0.4, 1.6); b.b(0, -0.2, 0, 3, 0.6, 3, c[1]); },
  tuft(b, c) { for (let i = 0; i < 7; i++) { const a = i * 0.9; b.b(Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2, 0.7, 3 + (i % 3) * 1.4, 0.7, i % 2 ? c[0] : c[1], 0, a, Math.sin(a * 3) * 0.3); } b.b(0.4, 4.6, 0.2, 0.6, 0.6, 0.6, c[2] || c[0]); b.b(-0.6, 3.4, -0.4, 0.5, 0.5, 0.5, c[2] || c[0]); },
  daisy(b, c) { b.stem(0, 0, 0, 6, c[2]); b.leaf(0, 2, 0, 0.6, 2.5, c[2], 0.2); b.petals(0, 6, 0, 8, 2.6, c[0], 0.05, 1); b.b(0, 5.8, 0, 1.4, 0.8, 1.4, c[1]); },
  clover(b, c) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; b.stem(Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0, 2.5 + i * 0.4, c[1], 0.6); b.b(Math.sin(a) * 2.2, 2.5 + i * 0.4, Math.cos(a) * 2.2, 2.4, 0.6, 2.4, c[0], 0, a); } b.stem(0, 0, 0, 4.6, c[1], 0.4); b.b(0, 4.6, 0, 1.2, 1.2, 1.2, c[2] || c[0]); },
  fern(b, c) { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.leaf(0, 0.3, 0, a, 6, i % 2 ? c[0] : c[1], 0.75, 1.6); } b.b(0, 0, 0, 1, 2, 1, c[2] || c[1]); },
  bamboo(b, c) {
    [[0, 0, 13], [1.6, 0.8, 10], [-1.2, 1, 8]].forEach(([x, z, h]) => { for (let y = 0; y < h; y += 2.5) { b.b(x, y, z, 1.1, 2.3, 1.1, c[0]); b.b(x, y + 2.3, z, 1.3, 0.25, 1.3, c[2] || c[1]); } b.leaf(x, h * 0.7, z, x + 1, 4, c[1], 0.3, 1); b.leaf(x, h, z, x + 3, 4, c[1], 0.15, 1); });
  },
  cactus(b, c) { b.b(0, 0, 0, 2.4, 9, 2.4, c[0]); b.b(1.8, 3, 0, 1.6, 1.4, 1.6, c[0]); b.b(2.4, 3, 0, 1.4, 4, 1.4, c[0]); b.b(-1.8, 4.5, 0, 1.6, 1.4, 1.6, c[0]); b.b(-2.4, 4.5, 0, 1.4, 3, 1.4, c[0]); b.b(0, 9, 0, 1.4, 1, 1.4, c[1], 0.2); b.b(0, 0, 0, 3, 0.6, 3, c[2] || c[0]); },
  tulip(b, c, e) { b.stem(0, 0, 0, 7, c[1]); b.leaf(0, 1, 0, 0.3, 3.5, c[1], 0.9, 1.4); b.leaf(0, 1, 0, 3.4, 3.5, c[1], 0.9, 1.4); for (let i = 0; i < 4; i++) b.b(Math.sin(i * 1.57) * 0.9, 7, Math.cos(i * 1.57) * 0.9, 1.4, 3.2, 1.4, c[0], e, i * 1.57, 0.25); b.b(0, 7, 0, 1.4, 2.4, 1.4, c[0], e); b.b(0, 9.2, 0, 0.6, 0.6, 0.6, c[2] || c[0], e); },
  dandelion(b, c) { b.stem(0, 0, 0, 7, c[2], 0.6); b.leaf(0, 0.5, 0, 1, 3, c[2], 0.3); b.leaf(0, 0.5, 0, 4, 3, c[2], 0.3); b.b(0, 7, 0, 1, 1, 1, c[1]); for (let i = 0; i < 14; i++) { const a = i * 2.4, t = (i % 5) / 5 * Math.PI - Math.PI / 2; b.b(Math.cos(a) * Math.cos(t) * 2, 7.5 + Math.sin(t) * 2, Math.sin(a) * Math.cos(t) * 2, 0.7, 0.7, 0.7, c[0]); } },
  bush(b, c) { b.blob(0, 3, 0, 3, c[0], c[2]); for (let i = 0; i < 9; i++) { const a = i * 2.1, y = 1.5 + (i % 3) * 1.6; b.b(Math.sin(a) * 3, y, Math.cos(a) * 3, 1.1, 1.1, 1.1, c[1]); } },
  lavender(b, c) { for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.sin(a) * 1.2, z = Math.cos(a) * 1.2, h = 6 + (i % 2) * 2; b.stem(x, z, 0, h, c[1], 0.5); for (let y = h - 3; y < h + 1; y++) b.b(x, y, z, 0.9, 0.8, 0.9, (y + i) % 2 ? c[0] : (c[2] || c[0])); } b.blob(0, 1, 0, 1.4, c[1]); },
  pumpkin(b, c) { b.b(0, 0, 0, 5, 3.6, 5, c[0]); b.b(0, 0, 0, 5.6, 3, 3.6, c[0]); b.b(0, 0, 0, 3.6, 3, 5.6, c[0]); b.b(0, 3.6, 0, 0.8, 1.4, 0.8, c[2]); b.leaf(0, 3.2, 0, 1, 3, c[1], 0.1, 2); b.leaf(-3, 0.2, 2, 4, 5, c[1], 0, 0.6); b.b(-4, 0, 3, 2, 0.5, 2, c[1]); },
  corn(b, c) { b.b(0, 0, 0, 1.2, 13, 1.2, c[0]); for (let i = 0; i < 5; i++) b.leaf(0, 2 + i * 2, 0, i * 2.2, 4.5, c[0], 0.2 - i * 0.05, 1.2); b.b(1, 6, 0, 1.4, 3.4, 1.4, c[1], 0, 0, -0.3); b.b(-1, 8, 0.4, 1.4, 3, 1.4, c[1], 0, 0, 0.3); for (let i = 0; i < 3; i++) b.b(0, 13 + i * 0.6, 0, 0.4, 1.4, 0.4, c[2] || '#d8c060', 0, i, 0.4); },
  sunflower(b, c) { b.stem(0, 0, 0, 14, c[2], 1); b.leaf(0, 4, 0, 1, 4, c[2], 0.2, 2); b.leaf(0, 8, 0, 4, 4, c[2], 0.2, 2); const m = 14; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.b(Math.cos(a) * 3, m + Math.sin(a) * 3, -0.2, 1.6, 1.6, 0.6, c[0], 0, 0, a); } b.b(0, m - 2.2, -0.4, 4.4, 4.4, 1, c[1]); },
  bonsai(b, c) { b.b(0, 0, 0, 6, 2, 4, c[2] || '#c8643a'); b.b(0, 2, 0, 1.4, 4, 1.4, c[1], 0, 0, 0.3); b.b(1.4, 5, 0, 1.2, 3, 1.2, c[1], 0, 0, -0.5); b.blob(-1.5, 7, 0, 2.2, c[0]); b.blob(3, 8.5, 0, 2.4, c[0]); },
  palm(b, c, e) { for (let i = 0; i < 7; i++) b.b(i * 0.35, i * 2.4, 0, 1.6, 2.2, 1.6, i % 2 ? c[1] : c[2], 0, 0, -0.06); const tx = 2.4, ty = 17; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.b(tx + Math.sin(a) * 3, ty - 0.6, Math.cos(a) * 3, 1.6, 0.6, 6, c[0], e, a, 0, 0.35); } b.b(tx, ty - 1.2, 0, 1.2, 1.2, 1.2, '#6a4a1a'); b.b(tx + 0.9, ty - 1.6, 0.5, 1.2, 1.2, 1.2, '#6a4a1a'); },
  spruce(b, c, e) { b.b(0, 0, 0, 1.6, 4, 1.6, c[1]); for (let i = 0; i < 5; i++) { const w = 9 - i * 1.6; b.b(0, 3 + i * 2.6, 0, w, 2.6, w, c[0], e); b.b(0, 3 + i * 2.6 + 2.2, 0, w * 0.7, 0.5, w * 0.7, c[2] || '#ffffff', e * 0.5 + (c[2] && c[2] !== '#ffffff' ? 0.2 : 0)); } b.b(0, 16, 0, 1.2, 2, 1.2, c[0], e); },
  blossom(b, c) { b.b(0, 0, 0, 1.8, 7, 1.8, c[1]); b.b(1.4, 6, 0, 1.2, 3, 1.2, c[1], 0, 0, -0.6); b.b(-1.4, 6, 0, 1.2, 3, 1.2, c[1], 0, 0, 0.6); b.blob(0, 11, 0, 4, c[0], c[2]); b.blob(3, 9.5, 1, 2.4, c[2], c[0]); b.blob(-3, 9.5, -1, 2.4, c[0]); },
  lily(b, c) { b.b(0, 0, 0, 6, 0.4, 6, c[2]); b.stem(0, 0, 0.4, 3, c[2], 0.6); b.petals(0, 3.4, 0, 6, 3, c[0], 0.8, 1.4); b.petals(0, 3.4, 0, 6, 2, c[1], 1.2, 1); b.b(0, 3.2, 0, 1, 1.4, 1, '#ffe066', 0.4); },
  trap(b, c) { b.stem(0, 0, 0, 5, c[0], 0.8); for (const s of [-1, 1]) { b.b(s * 1.2, 5, 0, 3.6, 0.8, 3.6, c[0], 0, 0, s * 0.7); b.b(s * 1.2, 5.3, 0, 3, 0.4, 3, c[1], 0, 0, s * 0.7); for (let i = -1; i <= 1; i++) b.b(s * 2.4, 6.8, i * 1.1, 0.4, 1, 0.4, c[2], 0, 0, s * 0.7); } b.leaf(0, 0.5, 0, 0, 3, c[0], 0.1, 1.6); b.leaf(0, 0.5, 0, 3, 3, c[0], 0.1, 1.6); },
  crystalfern(b, c, e) { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; b.b(Math.sin(a) * 1.4, 0, Math.cos(a) * 1.4, 1, 5 + (i % 3) * 2.4, 1, i % 2 ? c[0] : c[1], e, a, 0.35); } b.b(0, 0, 0, 1.6, 9, 1.6, c[0], e); b.b(0, 9, 0, 1, 1, 1, c[2] || c[0], 1, 0.785, 0.785); },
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

// ---- the zone-only sets (1.3) ----
Object.assign(PLANT_BUILD, {
  cup(b, c) { b.stem(0, 0, 0, 5, c[2], 0.6); b.leaf(0, 1, 0, 0.8, 2.6, c[2], 0.3, 1.2); b.leaf(0, 1, 0, 3.9, 2.6, c[2], 0.3, 1.2); b.petals(0, 5, 0, 5, 1.9, c[0], 0.95, 1.5); b.b(0, 4.9, 0, 1.1, 0.9, 1.1, c[1]); b.stem(1.6, 0.6, 0, 3.4, c[2], 0.5); b.petals(1.6, 3.4, 0.6, 5, 1.3, c[0], 0.95, 1.1); b.b(1.6, 3.3, 0.6, 0.7, 0.6, 0.7, c[1]); },
  bell(b, c) { b.stem(0, 0, 0, 8, c[2], 0.6); b.b(1.2, 8, 0, 2.6, 0.5, 0.5, c[2]); for (let i = 0; i < 4; i++) { const x = 0.7 + i * 0.9, y = 7.6 - i * 1.3; b.b(x, y, 0, 0.3, 1, 0.3, c[2]); b.b(x, y - 1.4, 0, 1.3, 1.4, 1.3, c[0]); b.b(x, y - 1.7, 0, 1.7, 0.4, 1.7, c[1]); } b.leaf(0, 0.4, 0, 1.4, 3.4, c[2], 0.5, 1.2); b.leaf(0, 0.4, 0, 4.4, 3.4, c[2], 0.5, 1.2); },
  stump(b, c) { b.b(0, 0, 0, 5, 3, 5, c[1]); b.b(0, 0, 0, 6, 0.8, 4, c[1]); b.b(0, 3, 0, 4.4, 0.3, 4.4, c[2]); b.b(0, 3.05, 0, 2.4, 0.3, 2.4, c[1]); b.b(-1, 3.3, 0.6, 2.4, 0.6, 2.6, c[0]); b.b(1.4, 1, 2.4, 2, 1.6, 0.5, c[0]); for (let i = 0; i < 3; i++) { b.b(-2.6 + i * 0.6, 0, -2.6 + i * 0.4, 0.4, 1 + i * 0.3, 0.4, '#f0e8d8'); b.b(-2.6 + i * 0.6, 1 + i * 0.3, -2.6 + i * 0.4, 1, 0.4, 1, '#ff9a3a'); } },
  balm(b, c) { for (const [x, z, h] of [[0, 0, 7], [1.8, 0.8, 5.4], [-1.5, -0.8, 6]]) { b.stem(x, z, 0, h, c[2], 0.6); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.b(x + Math.sin(a) * 0.9, h - 0.3, z + Math.cos(a) * 0.9, 0.4, 1.8, 0.4, c[0], 0, a, 0.5); } b.b(x, h - 0.4, z, 1.2, 1, 1.2, c[1]); } b.leaf(0, 1.5, 0, 0.5, 3, c[2], 0.3, 1.6); b.leaf(0, 3, 0, 3.6, 3, c[2], 0.3, 1.6); },
  queen(b, c, e) { b.stem(0, 0, 0, 12, c[2], 0.8); for (const [y, a] of [[4, 0.5], [7, 3.6], [9.5, 1.9]]) b.leaf(0, y, 0, a, 3.4, c[2], 0.25, 1.4); for (const [x, y, z, r] of [[0, 12, 0, 2.8], [2.6, 9, 0.6, 2], [-2.4, 7.5, -0.6, 1.8]]) { if (x) b.b(x / 2, y - 0.2, z / 2, Math.abs(x), 0.4, 0.4, c[2]); b.petals(x, y, z, 10, r, c[0], 0.15, 1, e * 0.3); b.b(x, y - 0.2, z, 1.4, 0.9, 1.4, c[1], e); } for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; b.b(Math.sin(a) * 1.1, 13, Math.cos(a) * 1.1, 0.5, 1.4, 0.5, c[1], 1); } },
  shroomring(b, c) { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = Math.sin(a) * 3, z = Math.cos(a) * 3, h = 1.4 + (i % 3) * 0.8, w = 1.6 + (i % 2) * 0.6; b.b(x, 0, z, 0.6, h, 0.6, c[2]); b.b(x, h, z, w, 0.6, w, c[0]); b.b(x, h + 0.6, z, w * 0.6, 0.4, w * 0.6, c[0]); b.b(x + 0.3, h + 0.62, z, 0.35, 0.1, 0.35, c[1]); } b.b(0, 0, 0, 2, 0.3, 2, '#5aa83a'); },
  sapling(b, c) { b.b(0, 0, 0, 1, 9, 1, c[1]); for (let y = 1; y < 9; y += 1.6) b.b(0, y, 0, 1.06, 0.3, 1.06, c[2]); b.b(0.8, 5, 0, 0.5, 2, 0.5, c[1], 0, 0, -0.7); b.blob(0, 10, 0, 2.4, c[0]); b.blob(1.8, 7.4, 0, 1.2, c[0]); b.b(-1, 0, 0.6, 0.8, 0.5, 0.8, '#7a5a3a'); },
  foxglove(b, c) { b.stem(0, 0, 0, 12, c[2], 0.7); for (let i = 0; i < 7; i++) { const a = i * 2.1, y = 4.5 + i * 1.05, r = 1.1 - i * 0.08; b.b(Math.sin(a) * r, y, Math.cos(a) * r, 1.1, 1.3, 1.1, c[0], 0, a, 0.35); b.b(Math.sin(a) * (r + 0.5), y, Math.cos(a) * (r + 0.5), 0.5, 0.3, 0.5, c[1], 0, a, 0.35); } for (let i = 0; i < 5; i++) b.leaf(0, 0.4, 0, i * 1.26, 3.6, c[2], 0.2, 1.8); },
  owltree(b, c) { b.b(0, 0, 0, 2.6, 10, 2.6, c[1]); b.b(0, 5, -1.32, 1.2, 1.6, 0.1, '#2a1a10'); b.b(2.4, 8, 0, 3, 0.8, 0.8, c[1]); b.blob(0, 13, 0, 4.6, c[0]); b.blob(-3.2, 11, 1, 2.6, c[0]); b.b(3.4, 8.8, 0, 1.8, 2.2, 1.6, c[2]); b.b(3.4, 11, 0, 1.6, 1.4, 1.5, c[2]); b.b(2.9, 11.4, -0.8, 0.5, 0.5, 0.1, '#ffe066', 1); b.b(3.9, 11.4, -0.8, 0.5, 0.5, 0.1, '#ffe066', 1); b.b(3.4, 11, -0.8, 0.3, 0.3, 0.2, '#ff9a1a'); b.b(2.9, 12.4, 0, 0.4, 0.6, 0.4, c[2]); b.b(3.9, 12.4, 0, 0.4, 0.6, 0.4, c[2]); },
  birchtree(b, c, e) { b.b(0, 0, 0, 2.2, 16, 2.2, c[1]); for (let y = 1; y < 16; y += 1.8) b.b(0, y, 0, 2.26, 0.35, 2.26, '#3a3a3a'); b.b(1.6, 9, 0, 1, 4, 1, c[1], 0, 0, -0.7); b.b(-1.4, 11, 0, 1, 3.6, 1, c[1], 0, 0, 0.7); b.blob(0, 18, 0, 4.4, c[0], c[0], e); b.blob(3.4, 13.5, 0, 2.6, c[0], c[0], e); b.blob(-3.2, 15, 0.4, 2.6, c[0], c[0], e); for (let i = 0; i < 8; i++) b.b(Math.sin(i * 2.3) * 4, 13 + (i % 4) * 2, Math.cos(i * 2.3) * 4, 0.6, 0.6, 0.6, c[2], 1); },
  wheat(b, c) { for (let i = 0; i < 7; i++) { const a = i * 0.9, x = Math.sin(a) * 1.2, z = Math.cos(a) * 1.2, h = 7 + (i % 3) * 1.2; b.b(x, 0, z, 0.4, h, 0.4, c[1]); b.b(x, h, z, 0.8, 2.4, 0.8, c[0]); b.b(x, h + 2.4, z, 0.2, 1.2, 0.2, c[2]); } b.b(0, 2, 0, 2.8, 0.6, 2.8, c[2]); },
  poppy(b, c) { for (const [x, z, h] of [[0, 0, 8], [1.8, 1, 6], [-1.6, 0.6, 5]]) { b.stem(x, z, 0, h, c[2], 0.4); for (let i = 0; i < 4; i++) b.b(x + Math.sin(i * 1.57) * 0.9, h, z + Math.cos(i * 1.57) * 0.9, 2, 1.6, 0.4, c[0], 0, i * 1.57, 0, 0.5); b.b(x, h + 0.2, z, 0.9, 0.9, 0.9, c[1]); } b.leaf(0, 0.3, 0, 1, 3, c[2], 0.2, 1.4); b.leaf(0, 0.3, 0, 4, 3, c[2], 0.2, 1.4); },
  berry(b, c) { for (let i = 0; i < 6; i++) b.leaf(0, 0.3, 0, i * 1.05, 3.6, c[2], 0.15, 2); for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, r = 2.4; b.b(Math.sin(a) * r, 0, Math.cos(a) * r, 1.6, 1.8, 1.6, c[0]); b.b(Math.sin(a) * r, 1.6, Math.cos(a) * r, 1.2, 0.5, 1.2, c[2]); b.b(Math.sin(a) * r, 0.9, Math.cos(a) * r, 1.7, 0.3, 0.3, c[1]); } for (let i = 0; i < 3; i++) { const a = i * 2.1; b.stem(Math.sin(a), Math.cos(a), 0, 3, c[2], 0.3); b.petals(Math.sin(a), 3, Math.cos(a), 5, 0.9, '#ffffff', 0.2, 0.8); b.b(Math.sin(a), 2.9, Math.cos(a), 0.5, 0.4, 0.5, c[1]); } },
  hive(b, c, e) { b.blob(-1, 3, 0, 3.2, c[0]); b.b(5, 0, 0, 0.6, 9.6, 0.6, c[2]); b.b(4.1, 9, 0, 2.4, 0.6, 0.6, c[2]); b.b(3.2, 8.4, 0, 0.2, 0.6, 0.2, c[2]); for (let i = 0; i < 5; i++) { const w = [1.6, 2.6, 3.2, 2.8, 1.8][i]; b.b(3.2, 8.4 - (i + 1) * 1.1, 0, w, 1.1, w, i % 2 ? c[1] : '#e89a10', e); } b.b(3.2, 4.8, -1.45, 0.8, 0.8, 0.1, '#3a2a10'); for (let i = 0; i < 6; i++) b.b(-1 + Math.sin(i * 1.7) * 3.2, 2 + (i % 3) * 1.4, Math.cos(i * 1.7) * 3.2, 0.7, 0.7, 0.7, '#ffffff'); },
  tumble(b, c) { for (let i = 0; i < 22; i++) { const a = i * 2.39996, t = Math.acos(1 - 2 * (i + 0.5) / 22), r = 2.6; b.b(Math.sin(t) * Math.cos(a) * r, 2.1 + Math.cos(t) * r, Math.sin(t) * Math.sin(a) * r, 2.2, 0.35, 0.35, c[i % 3], 0, a, t); } b.b(0, 1.6, 0, 2, 2, 2, c[1]); },
  barrel(b, c) { b.b(0, 0, 0, 4.4, 3.6, 4.4, c[0]); b.b(0, 0.4, 0, 5, 2.8, 3.4, c[0]); b.b(0, 0.4, 0, 3.4, 2.8, 5, c[0]); b.b(0, 3.6, 0, 3, 0.8, 3, c[0]); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.b(Math.sin(a) * 2.5, 1 + (i % 3) * 0.9, Math.cos(a) * 2.5, 0.2, 0.2, 0.9, c[2], 0, a); } b.petals(0, 4.3, 0, 6, 1.2, c[1], 0.8, 0.9); b.b(0, 4.3, 0, 0.8, 0.6, 0.8, '#ffe066'); },
  aloe(b, c) { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; b.leaf(0, 0, 0, a, 4 + (i % 3), i % 2 ? c[0] : c[2], 1.05, 1.3); } b.stem(0, 0, 0, 10, '#7aa05a', 0.4); for (let i = 0; i < 6; i++) b.b(Math.sin(i * 2) * 0.5, 7.4 + i * 0.5, Math.cos(i * 2) * 0.5, 0.5, 0.9, 0.5, c[1], 0, i * 2, 0.6); b.b(0, 0, 0, 3, 0.6, 3, '#c8a060'); },
  snowdrop(b, c) { for (const [x, z, h, a] of [[0, 0, 6, 0], [1.4, 0.6, 5, 1.6], [-1.2, -0.4, 4.4, 3.4]]) { b.stem(x, z, 0, h, c[2], 0.4); b.b(x + Math.sin(a) * 0.6, h - 0.1, z + Math.cos(a) * 0.6, 0.4, 0.4, 1.4, c[2], 0, a); const hx = x + Math.sin(a) * 1.2, hz = z + Math.cos(a) * 1.2; b.b(hx, h - 0.5, hz, 0.4, 0.6, 0.4, c[1]); for (let i = 0; i < 3; i++) b.b(hx + Math.sin(i * 2.1) * 0.4, h - 2, hz + Math.cos(i * 2.1) * 0.4, 0.6, 1.6, 0.6, c[0], 0, i * 2.1, 0.25); } b.leaf(0, 0.3, 0, 0.6, 3.4, c[2], 0.9, 1); b.leaf(0, 0.3, 0, 3.8, 3.4, c[2], 0.9, 1); b.b(0, 0, 0, 3, 0.4, 3, '#ffffff'); },
  icicle(b, c, e) { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.leaf(0, 0.3, 0, a, 6, c[0], 0.6, 1.6); for (let k = 1; k < 3; k++) { const L = 1.6 - k * 0.3; b.b(Math.sin(a) * k * 2, 0.3 + 1.36 * k - L, Math.cos(a) * k * 2, 0.4, L, 0.4, c[1], e); } } b.b(0, 0, 0, 1.2, 2.4, 1.2, c[2]); b.b(0, 2.4, 0, 0.8, 1.6, 0.8, c[1], 1); },
  rose(b, c) { b.stem(0, 0, 0, 9, c[2], 0.7); b.leaf(0, 3, 0, 0.8, 3, c[2], 0.3, 1.6); b.leaf(0, 5.5, 0, 3.9, 3, c[2], 0.3, 1.6); for (let i = 0; i < 3; i++) b.b(0.4, 2 + i * 2.4, 0, 0.5, 0.3, 0.3, c[2], 0, i * 2); b.petals(0, 9, 0, 6, 2, c[0], 0.9, 1.6); b.petals(0, 9.4, 0, 5, 1.4, c[0], 1.2, 1.3); b.b(0, 9, 0, 1.8, 2.2, 1.8, c[0]); b.b(0, 10.6, 0, 1, 0.8, 1, c[1]); },
  heart(b, c, e) { b.b(0, 0, 0, 5, 1.6, 5, c[1]); b.b(0, 1.6, 0, 3.4, 1, 3.4, c[2], e * 0.3); b.b(0, 2.6, 0, 1, 2, 1, c[2]); for (const [x, y] of [[0, 0], [-1, 1], [0, 1], [1, 1], [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2], [-2, 3], [-1, 3], [0, 3], [1, 3], [2, 3], [-1, 4], [1, 4]]) b.b(x * 1.2, 4.4 + y * 1.2, 0, 1.2, 1.2, 1.6, c[0], e); for (let i = 0; i < 5; i++) b.b(Math.sin(i * 1.26) * 3, 1.6, Math.cos(i * 1.26) * 3, 0.8, 2 + (i % 2) * 1.6, 0.8, c[1], 0.4, i, 0.3); },
  quartz(b, c, e) { b.b(0, 0, 0, 4, 1, 3.4, c[2]); [[0, 0, 7, 0], [1.4, 0.4, 5, -0.35], [-1.3, -0.3, 4.4, 0.4], [0.3, 1.2, 3.4, 0.2]].forEach(([x, z, h, t], i) => { b.b(x, 0.8, z, 1.3, h, 1.3, i % 2 ? c[1] : c[0], e, 0, t); b.b(x - Math.sin(t) * h, 0.8 + Math.cos(t) * h, z, 0.8, 0.9, 0.8, c[0], 1, 0, t); }); },
  geode(b, c, e) { b.b(0, 0, 0, 7, 3, 7, c[1]); b.b(0, 0, 0, 8, 2, 5, c[1]); b.b(0, 0, 0, 5, 2, 8, c[1]); b.b(0, 2.2, 0, 5.4, 1, 5.4, '#3a2a4a'); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = (i % 3) * 0.9; b.b(Math.sin(a) * r, 2.4, Math.cos(a) * r, 0.9, 1.6 + (i % 4) * 0.9, 0.9, i % 2 ? c[0] : c[2], e, a, 0.2); } },
  gembush(b, c, e) { b.blob(0, 3.4, 0, 3.4, c[2], c[2]); for (let i = 0; i < 9; i++) { const a = i * 2.2, y = 2 + (i % 3) * 1.7; b.b(Math.sin(a) * 3.3, y, Math.cos(a) * 3.3, 1.2, 1.2, 1.2, i % 2 ? c[0] : c[1], e, a, 0.785, 0.785); } b.b(0, 7.2, 0, 1.4, 1.4, 1.4, c[0], 1, 0.4, 0.785, 0.6); },
  diamond(b, c, e) { b.stem(0, 0, 0, 9, c[2], 0.6); b.leaf(0, 2, 0, 1, 3, c[2], 0.3, 1.4); b.leaf(0, 4, 0, 4, 3, c[2], 0.3, 1.4); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.b(Math.sin(a) * 1.7, 9, Math.cos(a) * 1.7, 1.4, 1.4, 1.4, c[0], e, a, 0.785, 0.6); } b.b(0, 9.4, 0, 1.6, 1.6, 1.6, c[1], 1, 0.3, 0.785, 0.785); },
  cluster(b, c, e) { b.b(0, 0, 0, 6, 1, 6, '#3a2a5a'); for (let i = 0; i < 11; i++) { const a = i * 2.39996, r = 0.4 + (i % 4) * 0.8, h = 9 - (i % 4) * 1.8; b.b(Math.sin(a) * r, 0.8, Math.cos(a) * r, 1.2, h, 1.2, c[i % 3], e, 0, -Math.sin(a) * 0.15 * r, Math.cos(a) * 0.15 * r); } },
  puff(b, c) { b.b(0, 0, 0, 4.6, 3.8, 4.6, c[0]); b.b(0, 0.6, 0, 5.4, 2.6, 3.6, c[0]); b.b(0, 0.6, 0, 3.6, 2.6, 5.4, c[0]); b.b(0, 3.8, 0, 2.6, 0.7, 2.6, c[1]); for (let i = 0; i < 7; i++) { const a = i * 2.1; b.b(Math.sin(a) * 2.35, 1 + (i % 3) * 0.9, Math.cos(a) * 2.35, 0.5, 0.5, 0.2, c[2], 0, a); } b.b(3.2, 0, 1.4, 2, 1.6, 2, c[0]); b.b(3.2, 1.6, 1.4, 1.2, 0.4, 1.2, c[1]); },
  jelly(b, c, e) { b.b(0, 0, 0, 1.4, 5, 1.4, c[1], e * 0.5); b.b(0, 5, 0, 6, 2.2, 6, c[0], e); b.b(0, 7.2, 0, 4, 1, 4, c[0], e); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.b(Math.sin(a) * 2.6, 2.8, Math.cos(a) * 2.6, 0.4, 2.2 + (i % 2), 0.4, c[1], e); } for (let i = 0; i < 5; i++) b.b(Math.sin(i * 1.3) * 2, 7.6, Math.cos(i * 1.3) * 2, 0.7, 0.4, 0.7, c[2], 1); },
  sporeking(b, c, e) { b.b(0, 0, 0, 3, 10, 3, c[1]); b.b(0, 2, 0, 3.6, 0.6, 3.6, c[1]); b.b(0, 10, 0, 10, 2.2, 10, c[0], e * 0.4); b.b(0, 12.2, 0, 7, 1.4, 7, c[0], e * 0.4); b.b(0, 13.6, 0, 4, 0.8, 4, c[0], e * 0.4); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.b(Math.sin(a) * 1.4, 14.4, Math.cos(a) * 1.4, 0.6, 1.6 + (i % 2), 0.6, c[2], 1); } for (let i = 0; i < 8; i++) b.b(Math.sin(i * 2.3) * 3.8, 12.3, Math.cos(i * 2.3) * 3.8, 1, 0.4, 1, '#ffffff', 0.6); },
  dreamcap(b, c, e) { let y = 0; for (let i = 0; i < 4; i++) { const w = 7 - i * 1.5, h = 3 - i * 0.4; b.b(0, y, 0, 1.2, h, 1.2, '#f0e8d8'); b.b(0, y + h, 0, w, 1, w, c[i % 3], e); b.b(0, y + h + 1, 0, w * 0.6, 0.6, w * 0.6, c[(i + 1) % 3], e); y += h + 1.4; } b.b(0, y, 0, 1, 1, 1, '#ffffff', 1, 0.785, 0.785); },
  infernotree(b, c, e) { b.b(0, 0, 0, 2.6, 11, 2.6, c[2]); for (let i = 0; i < 6; i++) b.b(0, 1 + i * 1.8, -1.32, 0.6, 0.6, 0.1, c[0], 1); b.b(1.8, 7, 0, 1.2, 4, 1.2, c[2], 0, 0, -0.8); b.b(-1.8, 8, 0, 1.2, 3.6, 1.2, c[2], 0, 0, 0.8); b.blob(0, 14, 0, 4.6, c[0], c[1], e); for (let i = 0; i < 10; i++) { const a = i * 2.4; b.b(Math.sin(a) * 3, 16 + (i % 3) * 1.4, Math.cos(a) * 3, 0.9, 2.4 - (i % 3) * 0.5, 0.9, i % 2 ? c[1] : c[0], 1, a, 0.2); } },
  cloudplant(b, c, e) { b.stem(0, 0, 0, 6, c[2], 0.6); b.leaf(0, 1, 0, 1, 2.6, c[2], 0.3, 1.4); b.blob(0, 8, 0, 2.6, c[0], c[0], e); b.blob(2.2, 7.4, 0.4, 1.8, c[0], c[0], e); b.blob(-2, 7.6, -0.4, 1.8, c[0], c[0], e); for (let i = 0; i < 4; i++) b.b(-1.6 + i * 1.1, 4.4 - (i % 2) * 0.8, 0.2, 0.35, 0.8, 0.35, c[1], 0.5); },
  chime(b, c, e) { b.b(-3, 0, 0, 0.8, 12, 0.8, c[2]); b.b(0, 12, 0, 7, 0.8, 0.8, c[2]); b.b(3, 8, 0, 0.6, 4, 0.6, c[2]); for (let i = 0; i < 5; i++) { const x = -1.8 + i * 1.1, L = 2.4 + (i % 3) * 1.1; b.b(x, 11.2, 0, 0.12, 0.8, 0.12, '#5a5a5a'); b.b(x, 11.2 - L, 0, 0.6, L, 0.6, c[0], e); } for (let i = 0; i < 9; i++) b.leaf(-3 + (i % 3) * 3, 3 + i * 1.1, 0.3, i * 1.9, 2, c[1], 0.1, 1); },
  feather(b, c) { for (let i = 0; i < 6; i++) b.b(i * 0.3, i * 2.2, 0, 1.4, 2.1, 1.4, i % 2 ? c[1] : '#a08a60', 0, 0, -0.05); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; b.b(1.8 + Math.sin(a) * 3.2, 13, Math.cos(a) * 3.2, 1.8, 0.4, 7, c[0], 0, a, 0, 0.1); b.b(1.8 + Math.sin(a) * 6.4, 12.4, Math.cos(a) * 6.4, 1.2, 0.4, 1.4, c[2], 0, a, 0, 0.3); } },
  skybloom(b, c, e) { b.b(0, 0, 0, 5, 1.4, 5, c[2]); b.b(0, -0.6, 0, 3, 0.8, 3, '#9a6a3e'); for (let i = 0; i < 6; i++) b.b(Math.sin(i) * 1.6, 1.4, Math.cos(i) * 1.6, 0.4, 4 + (i % 2) * 1.6, 0.4, c[2]); b.petals(0, 8, 0, 8, 3.4, c[0], 0.25, 1.8, e * 0.6); b.petals(0, 8.4, 0, 6, 2.2, c[1], 0.6, 1.4, e); b.b(0, 8, 0, 1.6, 1.2, 1.6, '#ffffff', 1); },
  thunder(b, c, e) { b.b(0, 0, 0, 2.2, 9, 2.2, c[1]); b.blob(0, 13, 0, 4.4, c[0], c[0]); b.blob(3.6, 12, 0.6, 3, c[0]); b.blob(-3.6, 12.2, -0.4, 3, c[0]); for (const [x, y, r] of [[0.6, 8.6, 0], [-0.3, 7.2, 0.5], [0.5, 5.8, 0], [-0.4, 4.4, -0.5]]) b.b(3 + x, y, -1, 0.7, 1.6, 0.4, c[2], e, 0, r); for (let i = 0; i < 4; i++) b.b(-3 + i * 1.8, 8.4, -2.2, 0.3, 1.2, 0.3, '#9fd8ff', 0.4); },
  blackhole(b, c, e) { b.stem(0, 0, 0, 7, c[2], 0.8); b.leaf(0, 1, 0, 0.6, 3, c[2], 0.3, 1.4); b.leaf(0, 1, 0, 3.7, 3, c[2], 0.3, 1.4); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; b.b(Math.cos(a) * 3.6, 9.6 + Math.sin(a) * 0.9, Math.sin(a) * 3.6, 1.6, 0.4, 0.9, c[1], e, -a, 0.25); } b.b(0, 8.4, 0, 3, 3, 3, c[0]); b.b(0, 8.6, 0, 3.6, 2.6, 0.6, c[2], 0.6, 0.3); },
  eclipse(b, c, e) { b.b(0, 0, 0, 2.6, 13, 2.6, c[2]); b.b(1.8, 9, 0, 1.2, 4, 1.2, c[2], 0, 0, -0.8); b.b(-1.8, 9.6, 0, 1.2, 4, 1.2, c[2], 0, 0, 0.8); b.b(0, 13, 0, 10, 10, 1.6, c[0]); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; b.b(Math.cos(a) * 5.6, 17.4 + Math.sin(a) * 5.6, 0, 1.2, 1.2, 1, c[1], 1, 0, a); } for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.b(Math.cos(a) * 7.4, 17.4 + Math.sin(a) * 7.4, 0, 0.5, 1.6, 0.5, c[1], 1, 0, a - Math.PI / 2); } },
  pixel(b, c, e) { for (let y = 0; y < 7; y++) b.b(0, y, 0, 1, 1, 1, c[2], e * 0.3); b.b(1, 2, 0, 1, 1, 1, c[2]); b.b(2, 3, 0, 1, 1, 1, c[2]); b.b(-1, 4, 0, 1, 1, 1, c[2]); b.b(-2, 5, 0, 1, 1, 1, c[2]); for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { const d = Math.abs(dx) + Math.abs(dy); if (d > 2) continue; b.b(dx, 8.5 + dy, 0, 1, 1, 1.2, d === 0 ? c[1] : c[0], e); } },
  errorbush(b, c, e) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 3; k++) { if ((i === 0 || i === 3) && (j === 0 || j === 3) && k === 2) continue; const on = (i + j + k) % 2; b.b(-2.25 + i * 1.5, k * 1.5, -2.25 + j * 1.5, 1.5, 1.5, 1.5, on ? c[0] : c[1], on ? e : 0); } b.b(0, 4.6, 0, 1, 2.6, 1, c[2], 1); b.b(0, 7.8, 0, 1, 1, 1, c[2], 1); },
  lagspike(b, c, e) { for (let i = 0; i < 9; i++) { const a = i * 2.39996, r = (i % 3) * 1.1; b.b(Math.sin(a) * r, 0, Math.cos(a) * r, 1.2, 10 - (i % 3) * 2.6, 1.2, c[i % 3], e, a, 0.12 * (i % 3)); } for (let i = 0; i < 6; i++) b.b(-3 + i * 1.2, 4 + (i * 1.7) % 5, 1.5, 0.6, 0.6, 0.2, c[(i + 1) % 3], 1); },
  missing(b, c, e) { b.stem(0, 0, 0, 6, c[2], 0.8); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) { const on = (i + j + k) % 2; b.b(-1.2 + i * 2.4, 6 + j * 2.4, -1.2 + k * 2.4, 2.4, 2.4, 2.4, on ? c[0] : c[1], on ? e : 0); } b.leaf(0, 2, 0, 1, 3, c[0], 0.3, 1.4, e); b.leaf(0, 2, 0, 4.1, 3, c[1], 0.3, 1.4); },
  overflow(b, c, e) { let x = 0; for (let i = 0; i < 12; i++) { x += ((i * 7) % 3 - 1) * 0.4; const w = 3 - i * 0.12; b.b(x, i * 1.6, 0, w, 1.6, w, i % 3 === 2 ? c[2] : i % 2 ? c[0] : c[1], i % 3 === 2 ? 1 : e * 0.5, i * 0.2); } b.b(x, 19.4, 0, 1.4, 1.4, 1.4, '#ffffff', 1, 0.785, 0.785); },
  gumdrop(b, c, e) { b.blob(0, 2.4, 0, 2.6, '#3ac06a', '#5ad88a'); for (let i = 0; i < 9; i++) { const a = i * 2.3, y = 1.4 + (i % 3) * 1.6, col = c[i % 3]; b.b(Math.sin(a) * 2.8, y, Math.cos(a) * 2.8, 1.6, 1.2, 1.6, col, e); b.b(Math.sin(a) * 2.8, y + 1.2, Math.cos(a) * 2.8, 1, 0.6, 1, col, e); } b.b(0, 5.2, 0, 2, 1.6, 2, c[0], e); b.b(0, 6.8, 0, 1.2, 0.8, 1.2, c[0], e); },
  lollipop(b, c, e) { b.b(0, 0, 0, 0.8, 11, 0.8, c[2]); b.b(0, 11, 0, 8, 8, 1.4, c[0], e * 0.4); for (const s of [-1, 1]) for (let i = 0; i < 18; i++) { const a = i * 0.7 * s, r = 0.4 + i * 0.2; b.b(Math.cos(a) * r, 15 + Math.sin(a) * r - 0.45, s * 0.75, 0.9, 0.9, 0.2, c[1], 0.2); } b.b(0, 10.4, 0, 1.6, 0.6, 1.6, '#ff9ad0'); b.leaf(0, 0, 0, 1, 2, '#5ad88a', 0.2, 1.4); },
  cane(b, c) { for (let i = 0; i < 9; i++) b.b(0, i * 1.4, 0, 1.4, 1.4, 1.4, i % 2 ? c[0] : c[1]); for (let i = 0; i < 6; i++) { const a = i / 5 * Math.PI; b.b(2 - Math.cos(a) * 2, 12.6 + Math.sin(a) * 2, 0, 1.4, 1.4, 1.4, i % 2 ? c[1] : c[0]); } b.b(4, 10.2, 0, 1.4, 1.4, 1.4, c[0]); for (let i = 0; i < 6; i++) b.leaf(0, 1 + i * 1.8, 0, i * 2.4, 2.4, c[2], 0.2, 1.2); },
  cotton(b, c, e) { b.b(0, 0, 0, 0.6, 8, 0.6, c[2]); for (let i = 0; i < 7; i++) { const a = i * 2.39996, r = 1.6 + (i % 2) * 0.8; b.blob(Math.sin(a) * r, 10 + (i % 3) * 1.1, Math.cos(a) * r, 2 - (i % 3) * 0.3, i % 2 ? c[0] : c[1], i % 2 ? c[1] : c[0], e * 0.4); } },
  crown(b, c, e) { b.b(0, 0, 0, 7, 2.2, 7, c[0]); b.b(0, 2.2, 0, 5.4, 2, 5.4, c[1]); b.b(0, 4.2, 0, 3.8, 1.6, 3.8, c[0]); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.b(Math.sin(a) * 1.6, 5.8, Math.cos(a) * 1.6, 0.6, 2 + (i % 2) * 1.2, 0.6, c[2], 1, a); b.b(Math.sin(a) * 1.6, 7.8 + (i % 2) * 1.2, Math.cos(a) * 1.6, 0.8, 0.8, 0.8, ['#ff5a8a', '#5ad8ff', '#7af06a'][i % 3], 1, a, 0.785, 0.785); } for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.b(Math.sin(a) * 3.5, 1.8, Math.cos(a) * 3.5, 0.6, 0.6, 0.6, '#ffffff', 0.3); } },
  kelp(b, c) { for (const [x, z, h] of [[0, 0, 16], [1.6, 0.8, 12], [-1.4, -0.6, 14]]) { for (let y = 0; y < h; y += 1.6) { const w = Math.sin(y * 0.4 + x) * 0.6; b.b(x + w, y, z, 0.6, 1.6, 0.6, c[0]); b.b(x + w + 0.8, y + 0.4, z, 1.6, 1, 0.2, c[1], 0, 0, -0.5); if ((y / 1.6 | 0) % 3 === 2) b.b(x + w - 0.6, y + 0.6, z, 0.7, 0.7, 0.7, c[2]); } } b.b(0, 0, 0, 4, 0.6, 3, '#8a7a6a'); },
  anemone(b, c, e) { b.b(0, 0, 0, 4, 3, 4, c[1]); b.b(0, 3, 0, 4.6, 0.6, 4.6, c[1]); for (let i = 0; i < 18; i++) { const a = i * 2.39996, r = 0.5 + (i % 3) * 0.7, L = 3 + (i % 4) * 0.8; b.b(Math.sin(a) * r, 3.4, Math.cos(a) * r, 0.5, L, 0.5, c[0], e * 0.4); b.b(Math.sin(a) * r, 3.4 + L, Math.cos(a) * r, 0.7, 0.7, 0.7, c[2], 1); } },
  clam(b, c, e) { b.b(0, 0, 0, 6, 1, 5, c[2]); b.b(0, 1, 0, 7, 1.4, 6, c[0]); for (let i = 0; i < 5; i++) b.b(-2.4 + i * 1.2, 2.4, 0, 0.3, 0.3, 6, '#ffffff', 0.2); b.b(0, 2.4, 2.8, 7, 5, 1.2, c[0], 0, 0, 0, 0.55); b.b(0, 2.4, -0.6, 2.2, 2.2, 2.2, c[1], e); },
  lantern(b, c, e) { b.b(0, 0, 0, 3, 1.6, 3, c[2]); for (let i = 0; i < 8; i++) { const t = i / 8; b.b(4.2 * t * t, 1.6 + 11 * t - 4 * t * t, 0, 0.7, 1.6, 0.7, c[0], 0, 0, -t * 1.2); } b.b(4.4, 7, 0, 0.3, 1.4, 0.3, c[0]); b.b(4.4, 5, 0, 2, 2, 2, c[1], e); b.b(4.4, 5.4, 0, 2.6, 1.2, 1.2, c[1], e * 0.6); for (let i = 0; i < 5; i++) b.leaf(0, 1, 0, i * 1.26, 3.4, c[0], 0.5, 1.4); },
  leviathan(b, c, e) { b.b(0, 0, 0, 7, 1, 7, c[1]); for (let i = 0; i < 6; i++) b.b(Math.sin(i) * 2.4, 1, Math.cos(i) * 2.4, 0.6, 2 + i % 3, 0.6, c[0], e * 0.5); for (let i = 0; i < 26; i++) { const a = i * 0.55, r = 3.2 - i * 0.07; b.b(Math.cos(a) * r, 1 + i * 0.75, Math.sin(a) * r, 1.4 - i * 0.03, 1.2, 1.4 - i * 0.03, i % 4 === 0 ? c[2] : c[0], i % 4 === 0 ? 1 : e * 0.4, -a); } const ha = 14.3, hx = Math.cos(ha) * 1.4, hz = Math.sin(ha) * 1.4; b.b(hx, 20.4, hz, 2.4, 1.6, 3, c[1], 0.2, -ha); b.b(hx, 21.2, hz, 2.6, 0.5, 0.5, c[2], 1, -ha); },
  gear(b, c, e) { b.stem(0, 0, 0, 6.4, c[1], 0.8); b.leaf(0, 1.4, 0, 1, 2.6, '#6a8a4a', 0.3, 1.4); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.b(Math.cos(a) * 3, 8.4 + Math.sin(a) * 3, 0, 1.2, 1.2, 1, c[0], e); } b.b(0, 6.2, 0, 5, 4.4, 0.9, c[0], e); b.b(0, 6.6, 0, 4.2, 3.6, 1.1, c[2], e); b.b(0, 8.1, 0, 1.4, 1.4, 1.3, c[1], 0.5); },
  brass(b, c, e) { b.b(0, 0, 0, 3, 1, 3, c[1]); b.b(0, 1, 0, 1, 8, 1, c[1]); b.b(0, 4, 0, 1.4, 0.5, 1.4, c[2]); b.b(0, 6.5, 0, 1.4, 0.5, 1.4, c[2]); b.b(0.9, 3, 0, 2, 0.8, 0.8, c[1]); b.b(1.6, 3.8, 0, 0.8, 1.4, 0.8, c[1]); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.b(Math.sin(a) * 1.8, 9, Math.cos(a) * 1.8, 1.6, 0.4, 2.6, c[0], e * 0.4, a, 0, -0.5); b.b(Math.sin(a) * 1.1, 9.3, Math.cos(a) * 1.1, 0.3, 0.3, 0.3, c[2], 1); } b.b(0, 9, 0, 1.6, 1.2, 1.6, c[2], e); },
  pendulum(b, c, e) { b.b(0, 0, 0, 2.4, 11, 2.4, c[1]); b.blob(0, 14, 0, 5, c[0], c[0]); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.b(Math.sin(a) * 4.6, 6, Math.cos(a) * 4.6, 0.7, 7, 0.7, c[0]); } b.b(0, 4, -1.6, 0.3, 6, 0.3, '#5a5a5a'); b.b(0, 2.6, -1.6, 1.6, 1.6, 0.6, c[2], e); },
  clocktree(b, c, e) { b.b(0, 0, 0, 3, 12, 3, c[1]); b.b(0, 0, 0, 4.4, 1.4, 4.4, c[1]); b.b(0, 12, 0, 7, 7, 3, c[1]); b.b(0, 12.6, -1.55, 5.8, 5.8, 0.2, c[0], e); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.b(Math.sin(a) * 2.4, 15.3 + Math.cos(a) * 2.4, -1.7, 0.4, 0.4, 0.1, c[2]); } b.b(0, 15.3, -1.75, 0.3, 2, 0.1, c[2]); b.b(0.6, 15.3, -1.75, 1.5, 0.3, 0.1, c[2]); b.b(0, 19, 0, 5, 1, 2, '#6a8a4a'); b.blob(0, 21, 0, 3, '#5aa83a'); },
  timelotus(b, c, e) { b.b(0, 0, 0, 8, 0.5, 8, '#3a9a6a'); b.petals(0, 0.6, 0, 8, 3.6, c[0], 0.5, 2, e * 0.5); b.petals(0, 0.8, 0, 6, 2.6, c[2], 0.9, 1.6, e * 0.4); b.b(0, 0.6, 0, 3, 0.4, 3, c[2]); b.b(0, 1, 0, 2.6, 1, 2.6, c[1], 1); b.b(0, 2, 0, 0.8, 1.8, 0.8, c[1], 1); b.b(0, 3.8, 0, 2.6, 1, 2.6, c[1], 1); b.b(0, 4.8, 0, 3, 0.4, 3, c[2]); },
  borealis(b, c, e) { b.b(0, 0, 0, 5, 1.6, 5, '#e8f4ff'); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; for (let k = 0; k < 6; k++) b.b(Math.sin(a) * (1.6 + k * 0.3), 1.6 + k * 1.6, Math.cos(a) * (1.6 + k * 0.3), 0.5, 1.7, 2.2, c[(i + k) % 3], 1, a + k * 0.25); } b.b(0, 1.6, 0, 1.2, 8, 1.2, '#ffffff', 1); b.b(0, 9.6, 0, 1.6, 1.6, 1.6, '#ffffff', 1, 0.785, 0.785); },
  gravitywell(b, c, e) { b.b(0, 0, 0, 1, 4, 1, c[2]); b.b(0, 4, 0, 3, 3, 3, c[0]); for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + k, r = 3 + k * 1.4, s = 0.9 - k * 0.15; b.b(Math.cos(a) * r, 5.4 + Math.sin(a + k) * (0.6 + k * 0.5), Math.sin(a) * r, s, s, s, k === 0 ? c[1] : c[2], k === 0 ? e : 0, a, 0.5, 0.3); } },
  quasar(b, c, e) { b.stem(0, 0, 0, 6, c[2], 0.8); b.leaf(0, 1, 0, 1, 3, c[2], 0.3, 1.4); b.leaf(0, 1, 0, 4.1, 3, c[2], 0.3, 1.4); b.b(0, 6.4, 0, 2.6, 2.6, 2.6, c[0], 1); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.b(Math.cos(a) * 3, 7.6, Math.sin(a) * 3, 1.4, 0.3, 0.6, c[1], e, -a); } b.b(0, 9, 0, 0.6, 7, 0.6, c[1], 1); b.b(0, 9, 0, 0.3, 10, 0.3, c[0], 1); },
  darkmatter(b, c, e) { b.b(0, 0, 0, 3, 14, 3, c[0]); for (const [x, y, a] of [[2.2, 9, -0.8], [-2.2, 10, 0.8], [0, 11, 0]]) b.b(x, y, 0, 1.2, 4, 1.2, c[0], 0, 0, a); b.blob(0, 18, 0, 5.4, c[1], c[0], e); b.blob(4.6, 14.6, 0, 2.6, c[1], c[0], e); b.blob(-4.4, 15, 0.6, 2.6, c[1], c[0], e); for (let i = 0; i < 14; i++) b.b(Math.sin(i * 2.4) * 5.6, 13 + (i % 5) * 1.8, Math.cos(i * 2.4) * 5.6, 0.5, 0.5, 0.5, c[2], 1); },
  cosmic(b, c, e) { for (let k = 0; k < 2; k++) for (let i = 0; i < 20; i++) { const a = i * 0.45 + k * Math.PI, r = 0.6 + i * 0.22; b.b(Math.cos(a) * r, 3 + Math.sin(i * 0.8) * 0.2, Math.sin(a) * r, 0.7, 0.4, 0.7, c[k], e * (1 - i / 24), -a); } b.b(0, 0, 0, 1, 3, 1, '#3a2a4a'); b.stem(0, 0, 3, 3, c[2], 0.6); b.leaf(0, 6, 0, 0.8, 2.4, c[2], 0.4, 1.6, 0.5); b.leaf(0, 6, 0, 3.9, 2.4, c[2], 0.4, 1.6, 0.5); b.b(0, 2.6, 0, 1.6, 1.2, 1.6, '#ffffff', 1); },
  firstseed(b, c, e) { b.b(0, 0, 0, 6, 1, 6, '#5a3e24'); b.b(0, 1, 0, 5, 6, 5, c[0], e * 0.6); b.b(0, 2, 0, 6, 4, 4, c[0], e * 0.6); b.b(0, 2, 0, 4, 4, 6, c[0], e * 0.6); b.b(0, 7, 0, 3, 1.4, 3, c[0], e * 0.6); b.b(0, 1.2, -2.6, 0.6, 5.6, 0.3, c[1], 1); b.stem(0, 0, 8.4, 4, c[2], 0.8); b.leaf(0, 12, 0, 0.8, 4, c[2], 0.4, 2.2); b.leaf(0, 12, 0, 3.9, 4, c[2], 0.4, 2.2); b.b(0, 12.2, 0, 1, 1, 1, c[1], 1); },
});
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
// a plant at (x,y,z). grow: 0..1 as it sprouts. Each plant has a gentle idle animation; mutations change its colours and add effects.
const GOLD = hex('#ffcf1f'), ICE = hex('#bfefff'), MOLT = hex('#2a1210'), LAVA = hex('#ff6a1a');
const ELEC = hex('#fff27a'), SHADE = hex('#1a1024'), CRYS = hex('#e8b8ff'), CELE = hex('#7a6aff'), CORR = hex('#3a0008'), STONE = hex('#8a8478'), RUNE = hex('#4affd8');
const MB_ = (k) => SS.MUT[k].bit;
function drawPlant(x, y, z, pid, bits, t, grow, yaw) {
  const p = SS.PLANTS[pid], list = plantModel(pid), g = grow == null ? 1 : grow, an = p.a, ms = mutScale(bits);
  const sc = VOX * PLANT_SCALE[p.r.i] * ms * (0.15 + 0.85 * easeOutBack(g)), ph = x * 0.7 + z;
  const sway = Math.sin(t * (an === 'swing' ? 1.1 : 1.6) + ph) * (an === 'swing' ? 0.07 : 0.03);
  const bob = an === 'bob' && g >= 1 ? Math.sin(t * 2 + ph) * list.h * ms * 0.04 : 0, spin = an === 'spin' ? t * 0.6 + ph : 0;
  const pulse = an === 'pulse' ? 0.55 + 0.45 * Math.sin(t * 2.4 + ph) : 1;
  let base = R3.mul(R3.t(x, y + bob, z), R3.mul(R3.ry((yaw || 0) + spin), R3.mul(R3.rz(sway), R3.s(sc, sc, sc))));
  const has = (k) => bits & MB_(k);
  const golden = has('Golden'), frozen = has('Frozen'), molten = has('Molten'), rainbow = has('Rainbow'), glitched = has('Glitched');
  const electric = has('Electric'), shadow = has('Shadow'), crystal = has('Crystal'), celestial = has('Celestial'), corrupted = has('Corrupted'), ancient = has('Ancient');
  const flick = an === 'flick' && ((t * 6 + ph) | 0) % 11 === 0;
  let i = 0;
  for (const bx of list) {
    let c = bx.c, e = bx.e * (bx.e > 0 ? pulse : 1), m = bx.m, a = 1;
    if (flick && i % 5 === 0) { m = R3.mul(R3.t((Math.random() - 0.5) * 1.5, 0, 0), m); c = C(p.c[1]); e = 1; }
    if (ancient) { const k = 0.5 + 0.5 * Math.sin(t * 2 + i); c = i % 4 === 0 ? mix3(STONE, RUNE, 0.4 + 0.5 * k) : mix3(c, STONE, 0.78); e = i % 4 === 0 ? 0.35 + 0.6 * k : 0; }
    if (golden) { c = mix3(c, GOLD, 0.65); e = Math.max(e, 0.12); }
    if (molten) { const k = 0.5 + 0.5 * Math.sin(t * 3 + i); c = (i % 3 === 0) ? LAVA : mix3(c, MOLT, 0.7); e = (i % 3 === 0) ? 0.6 + 0.4 * k : e; }
    if (frozen) { c = mix3(c, ICE, 0.55); }
    if (shadow) { c = mix3(c, SHADE, 0.62); e *= 0.4; }
    if (celestial) { c = mix3(c, CELE, 0.35); e = Math.max(e, 0.2); }
    if (electric) { c = mix3(c, ELEC, 0.22); if (((t * 9 + i * 7) | 0) % 19 === 0) { c = ELEC; e = 1; } }
    if (rainbow) { const h = ((t * 0.25 + bx.m[7] * 0.05 + i * 0.03) % 1 + 1) % 1; c = mix3(c, hsl(h, 0.9, 0.6), 0.7); e = Math.max(e, 0.25); }
    if (crystal) { c = mix3(c, CRYS, 0.45); e = Math.max(e, 0.3); a = 0.55; }
    if (corrupted) { c = mix3(c, CORR, 0.3); if (((t * 12 + i * 5) | 0) % 7 === 0) { c = (i & 1) ? C('#000000') : C('#ff1a3a'); e = (i & 1) ? 0 : 1; m = R3.mul(R3.t((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.6, 0), m); } }
    if (glitched) { if (((t * 8 + i * 3) | 0) % 9 === 0) { c = (i & 1) ? C('#ff2ad8') : C('#2affff'); e = 1; m = R3.mul(R3.t((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2), m); } }
    P(R3.mul(base, m), c, e, a);
    if (frozen && (i % 2 === 0)) P(R3.mul(base, R3.mul(m, R3.s(1.25, 1.12, 1.25))), ICE, 0.25, 0.32);
    if (shadow && (i % 2 === 0)) P(R3.mul(base, R3.mul(m, R3.s(1.4, 1.25, 1.4))), [0.16, 0.05, 0.26], 0.15, 0.3);
    i++;
  }
  if (g < 1) return;
  const hgt = list.h * ms;
  // stars that circle a Celestial plant
  if (celestial) for (let k = 0; k < 5; k++) { const a2 = t * 1.2 + k * 1.2566, r = hgt * 0.45 + 0.3, yy = y + hgt * (0.35 + 0.25 * Math.sin(t * 1.7 + k)); P(R3.mul(R3.t(x + Math.cos(a2) * r, yy, z + Math.sin(a2) * r), R3.mul(R3.ry(t * 3 + k), R3.s(0.14, 0.14, 0.14))), k % 2 ? [1, 1, 0.85] : CELE, 1); }
  // secrets each have their own effect
  if (p.r.k === 'Secret') secretFx(p, x, y, z, hgt, t);
  // sparkles and idle particles
  const pr = (golden ? 0.18 : 0) + (rainbow ? 0.25 : 0) + (glitched ? 0.3 : 0) + (frozen ? 0.08 : 0) + (molten ? 0.15 : 0) + (electric ? 0.3 : 0) + (shadow ? 0.12 : 0) + (crystal ? 0.1 : 0) + (corrupted ? 0.2 : 0) + (ancient ? 0.06 : 0);
  if (Math.random() < pr) {
    const col = electric ? ['#fff27a', '#9fefff', '#ffffff'] : corrupted ? ['#ff1a3a', '#000000'] : shadow ? ['#3a1a5a', '#8a5ad0'] : rainbow ? ['#ff6ad8', '#ffd24a', '#4fe08a', '#4aa3ff'] : glitched ? ['#ff2ad8', '#2affff', '#ffffff'] : golden ? ['#fff0a0', '#ffcf1f'] : molten ? ['#ff6a1a', '#ffcf3a'] : crystal ? ['#aef6ff', '#ffffff'] : ancient ? ['#4affd8', '#d8c890'] : ['#ffffff', '#bfefff'];
    puff(x + (Math.random() - 0.5) * hgt * 0.6, y + Math.random() * hgt, z + (Math.random() - 0.5) * hgt * 0.6, 1, col, { sp: electric ? 3 : 0.5, up: 0.5, life: electric ? 0.25 : 0.9, size: 0.12, emit: 1, grav: molten ? -2 : shadow ? -1.2 : -0.6 });
  }
  if (an === 'float' && Math.random() < 0.06) puff(x + (Math.random() - 0.5) * hgt * 0.5, y + hgt * (0.4 + Math.random() * 0.6), z + (Math.random() - 0.5) * hgt * 0.5, 1, p.c, { sp: 0.3, up: 0.3, life: 1.6, size: 0.1, emit: 0.8, grav: -0.5 });
}
// one look per secret
function secretFx(p, x, y, z, h, t) {
  const em = (px, py, pz, s, col, a, ry) => P(R3.mul(R3.t(px, py, pz), R3.mul(R3.ry(ry || 0), R3.s(s, s, s))), C(col), 1, a);
  switch (p.m) {
    case 'glitch': for (let k = 0; k < 6; k++) { const a = t * 0.9 + k, r = h * 0.5; em(x + Math.cos(a) * r + (Math.random() < 0.1 ? Math.random() - 0.5 : 0), y + h * (0.2 + (k % 3) * 0.3), z + Math.sin(a) * r, 0.22, k % 2 ? '#ff2ad8' : '#2affff', 1, a); } break;
    case 'null': { const k = (t * 0.6) % 1, R = 0.3 + k * h * 0.8; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; em(x + Math.cos(a) * R, y + 0.05, z + Math.sin(a) * R, 0.16, '#ff2a4a', 1 - k, -a); } if (Math.random() < 0.15) puff(x, y + h * 0.6, z, 1, ['#ffffff', '#0a0a12'], { sp: 0.4, life: 1, size: 0.1, emit: 1, grav: -1 }); break; }
    case 'overflow': if (Math.random() < 0.12) puff(x + (Math.random() - 0.5) * 0.6, y + h, z, 1, p.c, { sp: 0.2, up: 0.2, life: 1.4, size: 0.3, emit: 1, grav: -2.5 }); break;
    case 'crown': for (let k = 0; k < 6; k++) { const a = t * 1.4 + k * 1.047, r = h * 0.55; em(x + Math.cos(a) * r, y + h * 0.45 + Math.sin(t * 2 + k) * 0.15, z + Math.sin(a) * r, 0.2, ['#ff5a8a', '#5ad8ff', '#7af06a', '#ffe066'][k % 4], 1, t * 2); } break;
    case 'leviathan': { if (Math.random() < 0.25) puff(x + (Math.random() - 0.5) * h * 0.4, y + Math.random() * h, z + (Math.random() - 0.5) * h * 0.4, 1, ['#bff8ff', '#ffffff'], { sp: 0.2, up: 0.2, life: 1.6, size: 0.12, emit: 0.5, grav: -2 }); const k = (t * 0.4) % 1, R = 0.4 + k * h; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; em(x + Math.cos(a) * R, y + 0.05, z + Math.sin(a) * R, 0.14, '#2affc8', 1 - k, -a); } break; }
    case 'timelotus': for (const [s, n, r] of [[1, 10, h * 0.7], [-1.4, 8, h * 0.5]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + t * s; em(x + Math.cos(a) * r, y + h * 0.5 + Math.sin(a) * r * 0.35 * s, z + Math.sin(a) * r * 0.6, 0.16, s > 0 ? '#ffe8a0' : '#4ad0ff', 1, a); } break;
    case 'borealis': for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + t * 0.5, r = h * 0.6, hh = ((t * 0.2 + i / 12) % 1); P(R3.mul(R3.t(x + Math.cos(a) * r, y + h * 0.9 + Math.sin(t + i) * 0.2, z + Math.sin(a) * r), R3.mul(R3.ry(-a), R3.s(0.08, 0.6, 0.4))), hsl(0.35 + hh * 0.5, 0.9, 0.6), 1, 0.7); } break;
    case 'firstseed': { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + t * 0.4; P(R3.mul(R3.t(x, y + h * 0.4, z), R3.mul(R3.ry(a), R3.mul(R3.rz(Math.PI / 2 - 0.25), R3.mul(R3.t(0, h * 0.55, 0), R3.s(0.08, h * 0.6, 0.08))))), C('#fff0c0'), 1, 0.45); } if (Math.random() < 0.2) puff(x, y + h * 0.4, z, 1, ['#fff0c0', '#ffffff', '#7ad84a'], { sp: 1.2, life: 1.2, size: 0.12, emit: 1, grav: -0.4 }); break; }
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
    const has = (k) => bits & MB_(k);
    list = list.map((bx, i) => {
      let c = bx.c, e = bx.e;
      if (has('Ancient')) c = i % 4 === 0 ? mix3(STONE, RUNE, 0.7) : mix3(c, STONE, 0.78);
      if (has('Golden')) c = mix3(c, GOLD, 0.65); if (has('Molten')) c = i % 3 === 0 ? LAVA : mix3(c, MOLT, 0.7); if (has('Frozen')) c = mix3(c, ICE, 0.55);
      if (has('Shadow')) c = mix3(c, SHADE, 0.62); if (has('Celestial')) c = i % 7 === 0 ? C('#ffffff') : mix3(c, CELE, 0.4); if (has('Electric')) c = i % 6 === 0 ? ELEC : mix3(c, ELEC, 0.22);
      if (has('Rainbow')) c = mix3(c, hsl((i * 0.07) % 1, 0.9, 0.6), 0.7); if (has('Crystal')) c = mix3(c, CRYS, 0.55);
      if (has('Corrupted') && i % 5 === 0) c = i % 10 ? C('#ff1a3a') : C('#000000');
      if (has('Glitched') && i % 4 === 0) { c = i % 8 ? C('#ff2ad8') : C('#2affff'); e = 1; }
      return { m: bx.m, c, e };
    });
  }
  drawModel2D(ctx, list, size * 2, size * 2, 0.7, { sil });
  u = cv.toDataURL(); ICON_CACHE.set(k, u); return u;
}

/* ---------- pets (1.4): little box animals that follow you. Front is -z, like the player. ---------- */
const PET_CACHE = new Map(), PET_FLY = new Set(['bee', 'owl', 'moth', 'wisp', 'dragon', 'jelly', 'whale', 'bird']);
function petModel(k) {
  let m = PET_CACHE.get(k); if (m) return m;
  const p = SS.PETS[k], b = MB(), c = p.c1, c2 = p.c2, K = '#141414', W = '#ffffff';
  const eyes = (y, z, w, big) => { for (const s of [-1, 1]) { b.b(s * (w || 0.7), y, z, big ? 0.8 : 0.5, big ? 0.8 : 0.6, 0.2, big ? W : K); if (big) b.b(s * (w || 0.7), y + 0.15, z - 0.12, 0.45, 0.45, 0.1, K); else b.b(s * (w || 0.7) + 0.12, y + 0.35, z - 0.05, 0.16, 0.16, 0.1, W, 0.5); } };
  const legs4 = (w, d, h, col) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.b(sx * w, 0, sz * d, 0.8, h, 0.8, col || c); };
  switch (p.shape) {
    case 'pup': legs4(0.9, 1.3, 1, c); b.b(0, 1, 0, 2.8, 2, 3.8, c); b.b(0, 1.8, -2.1, 2.8, 2.6, 2.6, c); b.b(0, 2, -3.6, 1.4, 1, 0.8, c2); b.b(0, 2.7, -4, 0.5, 0.4, 0.2, K); eyes(3, -3.42, 0.65);
      for (const s of [-1, 1]) b.b(s * 1.25, 3.4, -1.8, 0.6, 1.4, 0.8, c2, 0, 0, s * 0.5); b.b(0, 2.6, 2, 0.5, 0.5, 1.6, c, 0, 0, 0, -0.7); break;
    case 'bunny': legs4(0.8, 1, 0.8, c); b.b(0, 0.6, 0, 2.6, 2.2, 3, c); b.b(0, 2.2, -1.2, 2.4, 2.2, 2.2, c); eyes(3.2, -2.32, 0.6); b.b(0, 2.7, -2.38, 0.4, 0.3, 0.1, '#ff8aa0');
      for (const s of [-1, 1]) { b.b(s * 0.6, 4.2, -1.1, 0.6, 2.6, 0.5, c); b.b(s * 0.6, 4.5, -1.38, 0.3, 1.8, 0.1, c2); } b.b(0, 1.4, 1.6, 1, 1, 0.8, W); break;
    case 'mole': legs4(1, 1.2, 0.6, '#ffb0b0'); b.b(0, 0.5, 0, 3, 1.8, 3.6, c); b.b(0, 0.8, -2.2, 1.4, 1.1, 1, c); b.b(0, 1, -2.8, 0.7, 0.6, 0.4, c2); eyes(1.8, -1.85, 0.5); break;
    case 'bee': b.b(0, 0, 0, 2.2, 2, 3, c); for (const z of [-0.2, 0.8]) b.b(0, -0.05, z, 2.3, 2.1, 0.45, c2); b.b(0, 0.2, -1.9, 1.8, 1.7, 1, c); eyes(1, -2.42, 0.5);
      for (const s of [-1, 1]) b.b(s * 1.6, 1.8, 0, 2, 0.2, 1.4, W, 0.4, 0, s * 0.4); b.b(0, 0.6, 1.8, 0.3, 0.3, 0.8, K); break;
    case 'chick': b.b(0, 0, 0, 2.6, 2.6, 2.6, c); b.b(0, 2.4, -0.2, 2, 1.8, 2, c); b.b(0, 3, -1.4, 0.8, 0.5, 0.8, c2); eyes(3.5, -1.22, 0.55); for (const s of [-1, 1]) b.b(s * 1.4, 1, 0, 0.4, 1.4, 1.6, c, 0, 0, s * 0.2); b.b(0, 4.2, 0, 0.3, 0.6, 0.8, c2); break;
    case 'fox': legs4(0.8, 1.3, 1.1, '#2a2a2a'); b.b(0, 1.1, 0, 2.6, 2, 3.8, c); b.b(0, 1.9, -2.1, 2.6, 2.4, 2.4, c); b.b(0, 2, -3.5, 1.2, 0.9, 1, c2); b.b(0, 2.6, -4, 0.4, 0.3, 0.2, K); eyes(3, -3.32, 0.62);
      for (const s of [-1, 1]) b.b(s * 0.9, 4.2, -2, 0.9, 1.4, 0.5, c); b.b(0, 2.2, 2.4, 1.6, 1.6, 2.4, c, 0, 0, 0, -0.5); b.b(0, 3.2, 3.6, 1.2, 1.2, 1.2, c2); break;
    case 'squirrel': legs4(0.7, 0.9, 0.8, c); b.b(0, 0.6, 0, 2.2, 2.4, 2.6, c); b.b(0, 2.6, -0.8, 2.2, 2, 2, c); b.b(0, 2.6, -1.85, 1.3, 1, 0.3, c2); eyes(3.5, -1.85, 0.55);
      for (const s of [-1, 1]) b.b(s * 0.7, 4.5, -0.8, 0.5, 0.9, 0.5, c); b.b(0, 1.2, 2, 1.8, 3.6, 1.6, c, 0, 0, 0, 0.3); b.b(0, 4.4, 2.4, 1.6, 1.4, 1.6, c2); break;
    case 'deer': legs4(0.8, 1.2, 2.2, c); b.b(0, 2.2, 0, 2.4, 1.8, 3.6, c); b.b(0, 3.4, -1.8, 1.4, 2, 1.4, c); b.b(0, 4.8, -2.2, 1.8, 1.6, 2, c); b.b(0, 4.9, -3.4, 1, 0.8, 0.6, c2); eyes(5.6, -3.22, 0.6);
      for (const s of [-1, 1]) { b.b(s * 0.6, 6.2, -2.1, 0.3, 1.4, 0.3, c2, 0.2); b.b(s * 1, 7.1, -2.1, 0.9, 0.3, 0.3, c2, 0.2); } for (const z of [-0.4, 0.8]) b.b(0.9, 3.4, z, 0.1, 0.4, 0.4, W); break;
    case 'owl': b.b(0, 0, 0, 2.8, 3.4, 2.6, c); b.b(0, 0.2, -1.32, 2.2, 2.4, 0.1, '#d8c8a8'); eyes(2.4, -1.4, 0.65, 1); b.b(0, 1.9, -1.45, 0.4, 0.5, 0.2, c2); for (const s of [-1, 1]) { b.b(s * 1.6, 0.6, 0, 0.4, 2.4, 2, c, 0, 0, s * 0.15); b.b(s * 0.9, 3.4, 0, 0.5, 0.8, 0.5, c); } break;
    case 'moth': b.b(0, 0, 0, 1.2, 1.2, 3, c); b.b(0, 0.1, -1.8, 1.2, 1.1, 1, c); eyes(0.6, -2.32, 0.4); for (const s of [-1, 1]) { b.b(s * 2, 0.6, -0.4, 3, 0.2, 2.4, c, 0.3, 0, s * 0.3); b.b(s * 2.2, 0.75, -0.5, 1, 0.1, 1, c2, 0.9, 0, s * 0.3); b.b(s * 0.4, 1.2, -2.2, 0.2, 1.4, 0.2, c2, 0.5, 0, s * 0.4); } break;
    case 'turtle': legs4(1.1, 1.1, 0.7, '#5ac08a'); b.b(0, 0.6, 0, 3.4, 1.6, 3.6, c); b.b(0, 2, 0, 2.6, 0.8, 2.8, c); b.b(0, 2.8, 0, 1.4, 0.4, 1.6, c); for (const [x, z] of [[0, 0], [-0.9, -0.8], [0.9, 0.7]]) b.b(x, 2.4, z, 0.6, 0.9, 0.6, c2, 0.7);
      b.b(0, 0.8, -2.2, 1.4, 1.2, 1.4, '#5ac08a'); eyes(1.5, -2.92, 0.45); break;
    case 'cat': legs4(0.8, 1.2, 1, c); b.b(0, 1, 0, 2.4, 1.8, 3.4, c); b.b(0, 1.8, -1.9, 2.6, 2.2, 2.2, c); eyes(2.6, -3.02, 0.62); b.b(0, 2.2, -3.02, 0.3, 0.2, 0.1, '#ff8aa0');
      for (const s of [-1, 1]) b.b(s * 0.8, 4, -1.9, 0.8, 0.9, 0.5, c2, 0.3); b.b(0, 2.6, 1.8, 0.5, 2.8, 0.5, c2, 0.3, 0, 0, 0.3); break;
    case 'wisp': b.b(0, 0, 0, 2.4, 2.4, 2.4, c, 0.9); b.b(0, 0.5, 0, 3, 1.4, 1.4, c2, 0.7); b.b(0, 0.5, 0, 1.4, 1.4, 3, c2, 0.7); b.b(0, -1, 1, 1, 1.2, 1, c, 0.8); b.b(0, -1.8, 1.8, 0.6, 0.8, 0.6, c, 0.7); eyes(1.2, -1.22, 0.5); break;
    case 'dragon': legs4(0.9, 1.2, 1, c); b.b(0, 1, 0, 2.6, 2.2, 3.8, c); b.b(0, 1.4, -0.2, 1.8, 1.4, 3.2, c2); b.b(0, 2.6, -2.4, 2.2, 2, 2.4, c); b.b(0, 2.6, -3.8, 1.4, 1, 1, c); eyes(3.5, -3.62, 0.6);
      for (const s of [-1, 1]) { b.b(s * 0.6, 4.6, -2.2, 0.4, 1.2, 0.4, c2, 0.4, 0, s * -0.4); b.b(s * 2.4, 2.8, 0.2, 3.2, 0.25, 2.6, c2, 0.3, 0, s * 0.5); } b.b(0, 1.6, 2.4, 1, 1, 2.4, c, 0, 0, 0, -0.4); b.b(0, 2.6, 3.8, 0.6, 0.6, 1.2, c2, 0.4); break;
    case 'golem': for (const s of [-1, 1]) { b.b(s * 0.9, 0, 0, 1.2, 1.6, 1.2, c2); b.b(s * 2.1, 1.6, 0, 1.2, 2.6, 1.2, c2); b.b(s * 2.1, 1.2, 0, 1.4, 0.8, 1.4, c, 0.8); }
      b.b(0, 1.6, 0, 3, 3, 2.4, c2); b.b(0, 4.6, -0.2, 1.8, 1.6, 1.8, c2); b.b(0, 2.6, -1.22, 1, 1, 0.1, c, 1); b.b(0, 6.2, 0, 0.6, 1.2, 0.6, c, 1); for (const s of [-1, 1]) b.b(s * 0.45, 5.4, -1.12, 0.4, 0.3, 0.1, c, 1); break;
    case 'jelly': b.b(0, 1, 0, 3, 2, 3, c, 0.6); b.b(0, 2.8, 0, 2, 0.8, 2, c, 0.6); eyes(1.8, -1.52, 0.6); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.b(Math.sin(a) * 1, -1.4, Math.cos(a) * 1, 0.35, 2.4, 0.35, c2, 0.8); } break;
    case 'whale': b.b(0, 0, 0, 3.2, 2.8, 5.2, c); b.b(0, -0.1, -0.3, 2.4, 1, 4.4, c2); b.b(0, 1, 3.4, 1, 1, 2, c); b.b(0, 1.4, 4.4, 3, 0.4, 1, c); eyes(1.7, -2.62, 0.95);
      for (const s of [-1, 1]) b.b(s * 2, 0.4, -0.5, 1.6, 0.25, 1, c, 0, 0, s * -0.3); for (let k = 0; k < 4; k++) b.b(Math.sin(k) * 1, 3, Math.cos(k * 2) * 1.5, 0.3, 0.3, 0.3, c2, 1); break;
    case 'slime': b.b(0, 0, 0, 3, 2.6, 3, c, 0.25); b.b(0, 2.6, 0, 2, 0.6, 2, c, 0.25); b.b(-0.8, 1.6, -0.8, 0.8, 0.8, 0.8, c2, 0.8); eyes(1.4, -1.52, 0.6); break;
    case 'bird': b.b(0, 0, 0, 1.8, 1.8, 2.6, c); b.b(0, 1.2, -1, 1.6, 1.4, 1.6, c); b.b(0, 1.6, -2.1, 0.6, 0.4, 0.8, '#ffb81f'); eyes(2, -1.82, 0.55); b.b(0, 0.4, 1.6, 1.2, 0.3, 1.4, c2, 0, 0, 0, -0.4);
      for (const s of [-1, 1]) b.b(s * 1.6, 1, 0, 2, 0.2, 1.4, c2, 0, 0, s * 0.4); break;
    case 'unicorn': legs4(0.8, 1.3, 2, c); b.b(0, 2, 0, 2.4, 2, 3.8, c); b.b(0, 3.4, -1.8, 1.4, 2.2, 1.4, c); b.b(0, 5, -2.4, 1.6, 1.6, 2.4, c); eyes(5.8, -3.62, 0.6);
      b.b(0, 6.4, -3.2, 0.4, 1.8, 0.4, '#ffe85a', 0.8, 0, 0, -0.3); for (let k = 0; k < 4; k++) b.b(0, 6.2 - k * 0.8, -1.4 + k * 0.4, 0.6, 1, 0.6, hsl(k * 0.2, 0.9, 0.7)); b.b(0, 3.2, 2.2, 0.7, 2, 0.7, c2, 0.3, 0, 0, 0.5); break;
    default: b.b(0, 0, 0, 3, 3, 3, c); eyes(2, -1.52, 0.6);
  }
  m = b.list; PET_CACHE.set(k, m); return m;
}
const SHINE = hex('#fff6a0');
// a pet at (x,y,z) facing yaw. s: shiny, h: huge. hop: 0..1 how much it bounces (while walking)
function drawPet(x, y, z, yaw, k, s, h, t, hop) {
  const p = SS.PETS[k]; if (!p) return; const fly = PET_FLY.has(p.shape), sc = VOX * 0.9 * (h ? 2 : 1);
  const by = fly ? 1.3 + Math.sin(t * 3 + x) * 0.25 : Math.abs(Math.sin(t * 9 + x)) * 0.35 * (hop || 0);
  const m = R3.mul(R3.t(x, y + by * (h ? 1.5 : 1), z), R3.mul(R3.ry(yaw), R3.s(sc, sc, sc)));
  const flap = fly ? Math.sin(t * 14 + x) * 0.25 : 0;
  for (const bx of petModel(k)) {
    let mm = bx.m;
    if (flap && Math.abs(bx.m[3]) > 1.2 && Math.hypot(bx.m[1], bx.m[5], bx.m[9]) < 0.5) mm = R3.mul(R3.rz(Math.sign(bx.m[3]) * flap), mm);   // wings flap
    P(R3.mul(m, mm), s ? mix3(bx.c, SHINE, 0.35) : bx.c, Math.max(bx.e, s ? 0.25 : 0));
  }
  if (s && Math.random() < 0.06) puff(x + (Math.random() - 0.5) * 1.2, y + by + 0.8, z + (Math.random() - 0.5) * 1.2, 1, ['#fff6a0', '#ffffff'], { sp: 0.5, up: 1, life: 0.7, size: 0.12, emit: 1, grav: -1 });
  if (h && Math.random() < 0.03) puff(x, y + 0.2, z, 1, [p.r.col], { sp: 1, life: 0.8, size: 0.2, emit: 0.8, grav: -2 });
}
// a picture of a pet for the menus
function petIcon(k, s, size) {
  const key = 'pet' + k + ':' + (s ? 1 : 0) + ':' + size; let u = ICON_CACHE.get(key); if (u) return u;
  const cv = document.createElement('canvas'); cv.width = cv.height = size * 2; const ctx = cv.getContext('2d');
  let list = petModel(k); if (s) list = list.map(bx => ({ m: bx.m, c: mix3(bx.c, SHINE, 0.35), e: bx.e }));
  drawModel2D(ctx, list, size * 2, size * 2, -0.6, {}); u = cv.toDataURL(); ICON_CACHE.set(key, u); return u;
}
// pets trail behind their owner in a little fan; o.petPos keeps where each one is
const PET_OFF = [[-1.5, 1.5], [1.5, 1.5], [0, 2.6], [-2.4, 3], [2.4, 3], [0, 4]];
function updatePets(o, pets, dt, t, x, z, yaw) {
  if (!pets || !pets.length) return; o.petPos = o.petPos || [];
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  pets.forEach((q, i) => {
    const [ox, oz] = PET_OFF[i] || [0, 4], tx = x + ox * cy + oz * sy, tz = z - ox * sy + oz * cy;
    let p = o.petPos[i]; if (!p || Math.hypot(p.x - tx, p.z - tz) > 25) p = o.petPos[i] = { x: tx, z: tz, yaw, v: 0 };
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), k = Math.min(1, dt * 4);
    p.x += dx * k; p.z += dz * k; p.v = lerp(p.v, d * 4, Math.min(1, dt * 6));
    p.yaw = d > 0.3 ? Math.atan2(dx, dz) + Math.PI : lerp(p.yaw, yaw, Math.min(1, dt * 2));
    drawPet(p.x, 0, p.z, p.yaw, q[0], q[1], q[2], t, Math.min(1, p.v / 3));
  });
}

/* ---------- garden extras (1.4): the fence extension and decorations, drawn live for each plot ---------- */
const DB = (x0, y0, z0, x1, y1, z1, col, e, a) => P(R3.mul(R3.t((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), R3.s(x1 - x0, y1 - y0, z1 - z0)), C(col), e || 0, a);
function drawGardenExtras(i, deco, fence, t) {
  const pl = SS.HUB.plots[i], x0 = pl.x - 8, x1 = pl.x + 8, z0 = pl.z - 5, z1 = pl.z + 5, inner = pl.side < 0 ? x1 : x0, outer = pl.side < 0 ? x0 : x1, dir = -pl.side;
  const on = (k) => deco & (1 << SS.DECOS.findIndex(D => D.k === k));
  if (fence) {   // farmland, mounds and a fence on the side facing the middle (with its own gate)
    const ex = inner + dir * 5.6, a = Math.min(inner, ex), b = Math.max(inner, ex);
    DB(a, 0, pl.z - 4.4, b, 0.1, pl.z + 4.4, '#7a5a3a');
    for (let k = 18; k < 24; k++) { const p = SS.slotPos(i, k); DB(p.x - 0.8, 0.1, p.z - 0.8, p.x + 0.8, 0.28, p.z + 0.8, '#5a3e24'); }
    const post = (x, z) => DB(x - 0.18, 0, z - 0.18, x + 0.18, 1.3, z + 0.18, on('picket') ? '#f4f4f0' : '#a8743a');
    for (let x = a; x <= b + 0.01; x += 1.4) { post(x, pl.z - 4.4); post(x, pl.z + 4.4); }
    for (const z of [-4.4, -3, 3, 4.4]) post(ex, pl.z + z);
    const rail = on('picket') ? '#ffffff' : '#c08a4a';
    for (const y of [0.5, 1]) { DB(a, y, pl.z - 4.48, b, y + 0.18, pl.z - 4.32, rail); DB(a, y, pl.z + 4.32, b, y + 0.18, pl.z + 4.48, rail); DB(ex - 0.08, y, pl.z - 4.4, ex + 0.08, y + 0.18, pl.z - 3, rail); DB(ex - 0.08, y, pl.z + 3, ex + 0.08, y + 0.18, pl.z + 4.4, rail); }
  }
  if (on('path')) for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.35) for (const z of [z0 + 0.7, z1 - 0.7]) DB(x - 0.55, 0.1, z - 0.45, x + 0.55, 0.16, z + 0.45, (Math.floor(x) & 1) ? '#b8b4a8' : '#a8a498');
  if (on('flowers')) for (let x = x0 + 0.5; x < x1; x += 1.1) for (const z of [z0 - 0.55, z1 + 0.55]) { const c = ['#ff5a6e', '#ffd21f', '#ffffff', '#c78bff', '#ff9a3a'][Math.abs(Math.round(x * 3 + z)) % 5]; DB(x - 0.06, 0, z - 0.06, x + 0.06, 0.5, z + 0.06, '#4caf3c'); DB(x - 0.2, 0.45, z - 0.2, x + 0.2, 0.75, z + 0.2, c, 0.15); }
  if (on('lamps')) for (const [x, z] of [[x0 + 0.5, z0 + 0.5], [x1 - 0.5, z0 + 0.5], [outer - pl.side * -0.5, z1 - 0.5]]) { DB(x - 0.15, 0, z - 0.15, x + 0.15, 2.6, z + 0.15, '#2a2a2a'); DB(x - 0.35, 2.6, z - 0.35, x + 0.35, 3.2, z + 0.35, '#ffd27a', 0.9 + Math.sin(t * 2 + x) * 0.1); DB(x - 0.42, 3.2, z - 0.42, x + 0.42, 3.35, z + 0.42, '#2a2a2a'); }
  if (on('picket')) {   // the white fence over the plain one
    const w = (x, z) => { DB(x - 0.2, 0, z - 0.2, x + 0.2, 1.4, z + 0.2, '#f4f4f0'); DB(x - 0.12, 1.4, z - 0.12, x + 0.12, 1.6, z + 0.12, '#ffffff'); };
    for (let x = x0; x <= x1 + 0.01; x += 2) { w(x, z0); w(x, z1); }
    for (let z = z0; z <= z1 + 0.01; z += 2) { w(outer, z); if (Math.abs(z - pl.z) > 1.5) w(inner, z); }
    for (const y of [0.5, 1]) { DB(x0, y, z0 - 0.1, x1, y + 0.2, z0 + 0.1, '#ffffff'); DB(x0, y, z1 - 0.1, x1, y + 0.2, z1 + 0.1, '#ffffff'); DB(outer - 0.1, y, z0, outer + 0.1, y + 0.2, z1, '#ffffff'); }
  }
  if (on('arch')) {   // over the gate
    const gx = fence ? inner + dir * 5.6 : inner;
    for (const s of [-1, 1]) DB(gx - 0.2, 0, pl.z + s * 1.7 - 0.2, gx + 0.2, 3.4, pl.z + s * 1.7 + 0.2, '#f4f4f0');
    DB(gx - 0.25, 3.4, pl.z - 1.9, gx + 0.25, 3.7, pl.z + 1.9, '#f4f4f0');
    for (let k = 0; k < 12; k++) { const zz = pl.z - 1.8 + (k % 6) * 0.72, yy = k < 6 ? 3.75 : 1.2 + (k % 3) * 0.8, xx = gx + (k < 6 ? 0 : 0.25); DB(xx - 0.2, yy, zz - 0.2, xx + 0.2, yy + 0.35, zz + 0.2, k % 3 ? '#ff3a6a' : '#3a9a3a', 0.1); }
  }
  if (on('fountain')) {   // between the plot and the wall
    const fx = outer + pl.side * 1.6, fz = pl.z;
    DB(fx - 1.2, 0, fz - 1.6, fx + 1.2, 0.6, fz + 1.6, '#b8b4a8'); DB(fx - 0.9, 0.6, fz - 1.3, fx + 0.9, 0.62, fz + 1.3, '#4aa3ff', 0.3); DB(fx - 0.25, 0.6, fz - 0.25, fx + 0.25, 1.8, fz + 0.25, '#b8b4a8'); DB(fx - 0.55, 1.8, fz - 0.55, fx + 0.55, 2, fz + 0.55, '#b8b4a8');
    if (Math.random() < 0.3) puff(fx, 2.1, fz, 1, ['#9fd8ff', '#ffffff'], { sp: 1.2, up: 3, life: 0.6, size: 0.12, grav: 9, emit: 0.3 });
  }
}
