/* ============================================================
   CHARACTERS, GEMS, PARTICLES
   ============================================================ */
const COL = {}; const C = (h) => COL[h] || (COL[h] = hex(h));
const hashId = (id) => { let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
let ALPHA_PASS = false;
function P(m, col, emit, a) { if (a != null && a < 0.99) { DEFER.push([m, col, emit, a]); return; } GL.push(m, col, emit, 1); }
const DEFER = [];
function flushAlpha() { GL.alphaStart = GL.instN; for (const d of DEFER) GL.push(d[0], d[1], d[2], d[3]); DEFER.length = 0; }
// a box centered at local (ox,oy,oz) under the transform "base"
function part(base, ox, oy, oz, sx, sy, sz, col, emit, a) { P(R3.mul(base, R3.mul(R3.t(ox, oy, oz), R3.s(sx, sy, sz))), C(col), emit, a); }
// a limb hanging from a pivot, swung forward/back by "ang"
function limb(base, px, py, pz, sx, sy, sz, ang, col, emit, a, side) { P(R3.mul(base, R3.mul(R3.t(px, py, pz), R3.mul(R3.rx(ang), R3.mul(R3.rz(side || 0), R3.mul(R3.t(0, -sy / 2, 0), R3.s(sx, sy, sz)))))), C(col), emit, a); }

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
    p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; 
    const k = 1 - p.life / p.max, s = p.s * (0.4 + k * 0.6);
    P(R3.mul(R3.t(p.x, p.y, p.z), R3.mul(R3.ry(p.spin + p.life * 4), R3.s(s, s, s))), C(p.col), p.e, k < 0.35 ? k / 0.35 : 1);
  }
}
// a blocky miner (about 1.75 tall)
const SHIRTS = ['#0d69ac', '#c4281c', '#4b974b', '#6b327c', '#da8541', '#1b2a35', '#e8bac8', '#00a2ff', '#ffb000', '#4a4a4a'];
function drawMiner(o) {
  const h = hashId(o.id), shirt = SHIRTS[h % SHIRTS.length], skin = '#f5cd30', pants = ['#a2c84a', '#27467d', '#3a3a3a', '#7b5a3a'][(h >> 5) % 4];
  let base = R3.mul(R3.t(o.x, o.y, o.z), R3.ry(o.yaw));
  const sw = o.run, ph = o.phase, leg = Math.sin(ph) * 0.8 * sw, arm = -Math.sin(ph) * 0.7 * sw, a = o.alpha == null ? 1 : o.alpha;
  base = R3.mul(base, R3.t(0, Math.abs(Math.cos(ph)) * 0.06 * sw, 0));
  limb(base, -0.16, 0.74, 0, 0.3, 0.74, 0.3, leg, pants, 0, a); limb(base, 0.16, 0.74, 0, 0.3, 0.74, 0.3, -leg, pants, 0, a);
  part(base, 0, 1.06, 0, 0.64, 0.64, 0.32, shirt, 0, a);
  // left arm (the gauntlet goes here)
  limb(base, -0.45, 1.36, 0, 0.26, 0.64, 0.26, arm, skin, 0, a, 0.06);
  if (o.gaunt) { const G = RM.GAUNTLETS.find(g => g.id === o.gaunt); if (G) P(R3.mul(base, R3.mul(R3.t(-0.45, 1.36, 0), R3.mul(R3.rx(arm), R3.mul(R3.rz(0.06), R3.mul(R3.t(0, -0.48, 0), R3.s(0.34, 0.3, 0.34)))))), C(G.col), 0.5, a); }
  // right arm swings the pickaxe
  const swing = o.swingK != null ? (o.swingK < 0.35 ? -2.6 * (o.swingK / 0.35) : -2.6 + (o.swingK - 0.35) / 0.65 * 2.9) : -arm * 0.5 - 0.3;
  const am = R3.mul(base, R3.mul(R3.t(0.45, 1.36, 0), R3.rx(swing)));
  P(R3.mul(am, R3.mul(R3.t(0, -0.32, 0), R3.s(0.26, 0.64, 0.26))), C(skin), 0, a);
  if (o.tool !== false) {
    const pk = RM.PICKAXES[o.pick || 0];
    P(R3.mul(am, R3.mul(R3.t(0, -0.62, -0.32), R3.mul(R3.rx(Math.PI / 2), R3.s(0.08, 0.8, 0.08)))), C('#7a5230'), 0, a);
    P(R3.mul(am, R3.mul(R3.t(0, -0.62, -0.72), R3.s(0.1, 0.12, 0.12))), C(pk.col), 0.15, a);
    P(R3.mul(am, R3.mul(R3.t(0, -0.4, -0.72), R3.mul(R3.rx(0.35), R3.s(0.08, 0.5, 0.1)))), C(pk.col), o.pick >= 7 ? 0.6 : 0.1, a);
    P(R3.mul(am, R3.mul(R3.t(0, -0.84, -0.72), R3.mul(R3.rx(-0.35), R3.s(0.08, 0.5, 0.1)))), C(pk.col), o.pick >= 7 ? 0.6 : 0.1, a);
  }
  part(base, 0, 1.58, 0, 0.42, 0.42, 0.42, skin, 0, a);
  part(base, -0.09, 1.62, -0.212, 0.06, 0.1, 0.02, '#111', 0, a); part(base, 0.09, 1.62, -0.212, 0.06, 0.1, 0.02, '#111', 0, a);
  part(base, 0, 1.5, -0.212, 0.16, 0.035, 0.02, '#111', 0, a);
  // a mining helmet with a lamp
  part(base, 0, 1.83, 0.01, 0.48, 0.14, 0.48, '#ffcc00', 0, a); part(base, 0, 1.8, -0.26, 0.12, 0.1, 0.06, '#fff6c8', 1, a);
  // trophies float in a ring above your head
  const tro = o.tro || [];
  tro.forEach(([g, b], i) => { const an = o.t * 1.4 + i * Math.PI * 2 / tro.length; drawGem(o.x + Math.cos(an) * 0.9, o.y + 2.35 + Math.sin(o.t * 2 + i) * 0.08, o.z + Math.sin(an) * 0.9, g, b, 0.32, o.t); });
}
// a little 3D gem: two crossed, tilted boxes that glow
function drawGem(x, y, z, g, b, s, t) {
  const G = RM.GEMS[g], d = RM.describe(g, b || 0), col = C(G.col), m = R3.mul(R3.t(x, y, z), R3.ry(t * 1.6 + x));
  P(R3.mul(m, R3.mul(R3.rz(Math.PI / 4), R3.mul(R3.rx(Math.PI / 4), R3.s(s, s, s)))), col, 0.6);
  P(R3.mul(m, R3.mul(R3.ry(Math.PI / 4), R3.mul(R3.rz(Math.PI / 4), R3.s(s * 0.8, s * 0.8, s * 0.8)))), col.map(v => Math.min(1, v * 1.3)), 0.8);
  if (d.muts.length && Math.random() < 0.15) puff(x, y, z, 1, RM.MUTS.find(mm => mm.k === d.muts[0]).col, { sp: 0.6, up: 0.6, life: 0.6, size: 0.08, emit: 1, grav: -1 });
}
// thin outline around the block you're aiming at
function drawSelection(cx, cy, cz, col) {
  const e = 0.03, c = C(col || '#ffffff');
  for (const [x0, y0, z0, x1, y1, z1] of [[0, 0, 0, 1, e, e], [0, 1 - e, 0, 1, 1, e], [0, 0, 1 - e, 1, e, 1], [0, 1 - e, 1 - e, 1, 1, 1], [0, 0, 0, e, 1, e], [1 - e, 0, 0, 1, 1, e], [0, 0, 1 - e, e, 1, 1], [1 - e, 0, 1 - e, 1, 1, 1], [0, 0, 0, e, e, 1], [1 - e, 0, 0, 1, e, 1], [0, 1 - e, 0, e, 1, 1], [1 - e, 1 - e, 0, 1, 1, 1]])
    P(R3.mul(R3.t(cx + (x0 + x1) / 2 - 0.0, cy + (y0 + y1) / 2, cz + (z0 + z1) / 2), R3.s(x1 - x0 + 0.004, y1 - y0 + 0.004, z1 - z0 + 0.004)), c, 0.9);
}
