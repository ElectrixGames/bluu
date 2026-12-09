/* ============================================================
   CHARACTERS, COINS AND EFFECTS (all drawn as instanced boxes)
   ============================================================ */
const COL = {}; const C = (h) => COL[h] || (COL[h] = hex(h));
const SHIRTS = ['#3a86ff', '#ff006e', '#fb5607', '#8338ec', '#06d6a0', '#ffbe0b', '#ef476f', '#118ab2', '#e76f51', '#2a9d8f', '#9b5de5', '#f15bb5'];
const SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0673c'];
const hashId = (id) => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
let ALPHA_PASS = false;
function P(m, col, emit, a) { if (a != null && a < 0.99) { DEFER.push([m, col, emit, a]); return; } GL.push(m, col, emit, 1); }
const DEFER = [];
function flushAlpha() { GL.alphaStart = GL.instN; for (const d of DEFER) GL.push(d[0], d[1], d[2], d[3]); DEFER.length = 0; }
// a box centered at local (ox,oy,oz) under the transform "base"
function part(base, ox, oy, oz, sx, sy, sz, col, emit, a) { P(R3.mul(base, R3.mul(R3.t(ox, oy, oz), R3.s(sx, sy, sz))), C(col), emit, a); }
// a limb hanging from a pivot, swung forward/back by "ang"
function limb(base, px, py, pz, sx, sy, sz, ang, col, emit, a, side) { P(R3.mul(base, R3.mul(R3.t(px, py, pz), R3.mul(R3.rx(ang), R3.mul(R3.rz(side || 0), R3.mul(R3.t(0, -sy / 2, 0), R3.s(sx, sy, sz)))))), C(col), emit, a); }

function drawChar(o) {
  const chaser = o.role === 'chaser', down = o.role === 'downed', sc = chaser ? 1.15 : 1;
  let base = R3.mul(R3.t(o.x, o.y, o.z), R3.ry(o.yaw));
  if (down) base = R3.mul(base, R3.mul(R3.t(0, 0.6, 0), R3.rx(-Math.PI / 2)));
  if (o.lean) base = R3.mul(base, R3.rz(o.lean));
  if (o.stun) base = R3.mul(base, R3.rz(Math.sin(o.t * 30) * 0.08));
  base = R3.mul(base, R3.s(sc, sc, sc));
  const a = o.alpha, sw = o.run, ph = o.phase, leg = Math.sin(ph) * 0.9 * sw, arm = -Math.sin(ph) * 0.8 * sw;
  const bob = Math.abs(Math.cos(ph)) * 0.25 * sw;
  base = R3.mul(base, R3.t(0, bob, 0));
  if (chaser) return drawChaser(o, base, a, leg, arm);
  const h = hashId(o.id), shirt = SHIRTS[h % SHIRTS.length], skin = SKINS[(h >> 4) % SKINS.length], pants = ['#2b2d42', '#264653', '#3d405b', '#463f3a'][(h >> 8) % 4];
  const hero = o.hero;
  limb(base, -0.45, 2, 0, 0.8, 2, 0.8, leg, pants, 0, a); limb(base, 0.45, 2, 0, 0.8, 2, 0.8, -leg, pants, 0, a);
  part(base, 0, 2.85, 0, 1.9, 1.7, 1, hero ? '#ffd166' : shirt, hero ? 0.25 : 0, a);
  limb(base, -1.25, 3.6, 0, 0.6, 1.7, 0.6, o.revive ? -1.3 : arm, skin, 0, a, 0.12); limb(base, 1.25, 3.6, 0, 0.6, 1.7, 0.6, o.revive ? -1.3 : -arm, skin, 0, a, -0.12);
  part(base, 0, 4.4, 0, 1.3, 1.3, 1.3, skin, 0, a);
  part(base, -0.3, 4.5, -0.66, 0.18, 0.28, 0.05, '#111', 0, a); part(base, 0.3, 4.5, -0.66, 0.18, 0.28, 0.05, '#111', 0, a);
  part(base, 0, 4.12, -0.66, 0.45, 0.1, 0.05, '#7a2e2e', 0, a);
  // cap in the shirt color
  part(base, 0, 5.12, 0.05, 1.4, 0.35, 1.4, shirt, 0, a); part(base, 0, 4.98, -0.85, 1.1, 0.12, 0.6, shirt, 0, a);
  if (hero) part(base, 0, 5.6, 0, 0.5, 0.5, 0.5, '#ffd166', 1, a);
}
function drawChaser(o, base, a, leg, arm) {
  const cos = o.costume || 'dino', eye = o.glow ? '#ff2a2a' : '#111', eyeE = o.glow ? 1 : 0;
  const k = { dino: ['#4caf50', '#81c784', '#2e7d32'], shark: ['#6d8fa8', '#eef3f6', '#4e6c84'], alien: ['#39ff88', '#b8ffd6', '#1fae5a'], yeti: ['#f2f4f7', '#ffffff', '#c9d2dc'] }[cos] || ['#4caf50', '#81c784', '#2e7d32'];
  const fluffy = cos === 'yeti' ? 1.15 : 1, glow = cos === 'alien' ? 0.25 : 0;
  limb(base, -0.5, 2, 0, 0.95 * fluffy, 2, 0.95 * fluffy, leg, k[2], glow, a); limb(base, 0.5, 2, 0, 0.95 * fluffy, 2, 0.95 * fluffy, -leg, k[2], glow, a);
  part(base, 0, 2.9, 0, 2.1 * fluffy, 1.9, 1.3 * fluffy, k[0], glow, a);
  part(base, 0, 2.8, -0.62 * fluffy, 1.3, 1.3, 0.1, k[1], glow, a);   // belly
  // arms: the right one swings the foam bop bat
  const swing = o.lunge ? -2.2 + o.lungeK * 2.8 : o.tele ? -2.6 : arm * 0.6 - 0.4;
  limb(base, -1.35, 3.7, 0, 0.7 * fluffy, 1.8, 0.7 * fluffy, arm, k[0], glow, a, 0.15);
  const armM = R3.mul(base, R3.mul(R3.t(1.35, 3.7, 0), R3.rx(swing)));
  P(R3.mul(armM, R3.mul(R3.t(0, -0.9, 0), R3.s(0.7 * fluffy, 1.8, 0.7 * fluffy))), C(k[0]), glow, a);
  P(R3.mul(armM, R3.mul(R3.t(0, -2.6, -0.2), R3.s(0.45, 2.2, 0.45))), C('#ff9f1c'), 0.15, a);    // bat handle
  P(R3.mul(armM, R3.mul(R3.t(0, -4.2, -0.2), R3.s(0.8, 1.6, 0.8))), C('#ff6b35'), 0.2, a);    // foam end
  // heads
  if (cos === 'dino') {
    part(base, 0, 4.55, 0.05, 1.5, 1.4, 1.5, k[0], 0, a); part(base, 0, 4.35, -1.05, 1.3, 0.9, 1.1, k[0], 0, a);
    part(base, 0, 3.98, -1.05, 1.2, 0.25, 1.05, '#ffffff', 0, a);
    part(base, -0.45, 4.95, -0.72, 0.28, 0.32, 0.05, eye, eyeE, a); part(base, 0.45, 4.95, -0.72, 0.28, 0.32, 0.05, eye, eyeE, a);
    for (let i = 0; i < 4; i++) part(base, 0, 5.3 - i * 0.75, 0.75 + i * 0.12, 0.2, 0.55, 0.55, '#ffb703', 0, a);
    part(base, 0, 2.3, 1.2, 0.9, 0.8, 1.6, k[0], 0, a); part(base, 0, 2.0, 2.2, 0.6, 0.6, 1.0, k[2], 0, a);
  } else if (cos === 'shark') {
    part(base, 0, 4.6, 0, 1.6, 1.6, 1.7, k[0], 0, a); part(base, 0, 4.15, -0.86, 1.3, 0.5, 0.05, '#ffffff', 0, a);
    for (let i = -2; i <= 2; i++) part(base, i * 0.25, 4.32, -0.88, 0.14, 0.18, 0.05, '#ffffff', 0, a);
    part(base, -0.55, 4.95, -0.86, 0.26, 0.26, 0.05, eye, eyeE, a); part(base, 0.55, 4.95, -0.86, 0.26, 0.26, 0.05, eye, eyeE, a);
    P(R3.mul(base, R3.mul(R3.t(0, 5.7, 0.2), R3.mul(R3.rx(-0.5), R3.s(0.2, 1.4, 1)))), C(k[2]), 0, a);
    part(base, 0, 2.6, 1.0, 0.4, 1.4, 1.2, k[2], 0, a);
  } else if (cos === 'alien') {
    part(base, 0, 4.7, 0, 1.6, 1.8, 1.5, k[0], 0.3, a);
    part(base, -0.42, 4.85, -0.77, 0.55, 0.7, 0.05, o.glow ? '#ff2a2a' : '#0a0a14', o.glow ? 1 : 0, a); part(base, 0.42, 4.85, -0.77, 0.55, 0.7, 0.05, o.glow ? '#ff2a2a' : '#0a0a14', o.glow ? 1 : 0, a);
    for (const s of [-1, 1]) { P(R3.mul(base, R3.mul(R3.t(s * 0.45, 6, 0), R3.mul(R3.rz(-s * 0.3), R3.s(0.12, 1.2, 0.12)))), C(k[2]), 0, a); part(base, s * 0.65, 6.65, 0, 0.36, 0.36, 0.36, '#ff3df0', 1, a); }
  } else {
    part(base, 0, 4.65, 0, 1.9, 1.7, 1.8, k[0], 0, a); part(base, 0, 4.55, -0.92, 1.3, 1.1, 0.05, '#8fb6d9', 0, a);
    part(base, -0.35, 4.8, -0.95, 0.24, 0.24, 0.05, eye, eyeE, a); part(base, 0.35, 4.8, -0.95, 0.24, 0.24, 0.05, eye, eyeE, a);
    part(base, 0, 4.25, -0.95, 0.6, 0.15, 0.05, '#ffffff', 0, a);
    for (const s of [-1, 1]) P(R3.mul(base, R3.mul(R3.t(s * 0.8, 5.65, 0), R3.mul(R3.rz(s * 0.5), R3.s(0.28, 0.7, 0.28)))), C('#d9d2c0'), 0, a);
  }
}
function shadow(x, y, z, r) { P(R3.mul(R3.t(x, y + 0.04, z), R3.s(r * 2, 0.02, r * 2)), C('#000000'), 0, 0.28); }

/* ---------- particles ---------- */
const PARTS = [];
function puff(x, y, z, n, col, o) {
  o = o || {};
  for (let i = 0; i < n; i++) {
    if (PARTS.length > 900) PARTS.shift();
    const sp = o.sp == null ? 6 : o.sp;
    PARTS.push({ x: x + (Math.random() - 0.5) * (o.spread || 1), y: y + (Math.random() - 0.5) * (o.spread || 1), z: z + (Math.random() - 0.5) * (o.spread || 1), vx: (Math.random() - 0.5) * sp + (o.vx || 0), vy: Math.random() * sp * (o.up == null ? 1 : o.up) + (o.vy || 0), vz: (Math.random() - 0.5) * sp + (o.vz || 0), life: 0, max: (o.life || 0.7) * (0.6 + Math.random() * 0.6), s: (o.size || 0.35) * (0.6 + Math.random() * 0.7), col: Array.isArray(col) ? col[(Math.random() * col.length) | 0] : col, e: o.emit || 0, g: o.grav == null ? 14 : o.grav, spin: Math.random() * 6 });
  }
}
function drawParts(dt) {
  for (let i = PARTS.length - 1; i >= 0; i--) {
    const p = PARTS[i]; p.life += dt; if (p.life >= p.max) { PARTS.splice(i, 1); continue; }
    p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.1) { p.y = 0.1; p.vy *= -0.3; p.vx *= 0.8; p.vz *= 0.8; }
    const k = 1 - p.life / p.max, s = p.s * (0.4 + k * 0.6);
    P(R3.mul(R3.t(p.x, p.y, p.z), R3.mul(R3.ry(p.spin + p.life * 4), R3.s(s, s, s))), C(p.col), p.e, k < 0.35 ? k / 0.35 : 1);
  }
}
const RAINBOW = ['#ff4d6d', '#ffb703', '#ffe66d', '#7cf27c', '#5ad1ff', '#9b5de5'];
function trailPuff(kind, x, y, z) {
  if (kind === 'snow') puff(x, y + 0.6, z, 1, ['#ffffff', '#dff3ff'], { sp: 1.5, up: 0.5, life: 0.9, size: 0.3, grav: 1 });
  else if (kind === 'ember') puff(x, y + 0.6, z, 1, ['#ff7a3d', '#ffb703', '#ff4d3d'], { sp: 1.5, up: 1.4, life: 0.7, size: 0.28, emit: 1, grav: -3 });
  else if (kind === 'rainbow') puff(x, y + 1, z, 1, RAINBOW[((performance.now() / 90) | 0) % 6], { sp: 0.4, up: 0.2, life: 0.8, size: 0.5, emit: 0.6, grav: 0 });
}
function drawCoin(x, z, v, t) {
  const y = 1.4 + Math.sin(t * 3 + x) * 0.25, big = v > 1, s = big ? 1.5 : 1;
  const m = R3.mul(R3.t(x, y, z), R3.ry(t * 3 + z));
  P(R3.mul(m, R3.s(1.1 * s, 1.1 * s, 0.22)), C(big ? '#ff6b35' : '#ffc300'), big ? 0.6 : 0.35);
  P(R3.mul(m, R3.s(0.75 * s, 0.75 * s, 0.26)), C(big ? '#ffd166' : '#fff1a8'), 0.5);
  shadow(x, 0, z, 0.45 * s);
}
