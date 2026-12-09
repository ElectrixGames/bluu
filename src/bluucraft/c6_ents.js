/* ============================================================
   ENTITIES: physics, mobs (our own creatures), items, XP, projectiles, TNT, explosions, particles
   ============================================================ */
const GRAV = 32;
// sweep an axis-aligned box through the world, stopping at solid blocks
function collides(dim, x0, y0, z0, x1, y1, z1) {
  for (let y = Math.floor(y0); y <= Math.floor(y1 - 1e-6); y++) for (let z = Math.floor(z0); z <= Math.floor(z1 - 1e-6); z++) for (let x = Math.floor(x0); x <= Math.floor(x1 - 1e-6); x++) {
    const id = dim.get(x, y, z); if (!isSolid(id)) continue;
    const sh = BLOCKS[id].kind === 'cube' || BLOCKS[id].kind === 'leaves' || BLOCKS[id].kind === 'glass' ? null : shapeOf(dim, x, y, z, id);
    if (!sh) return true;
    if (x1 > x + sh[0] && x0 < x + sh[3] && y1 > y + sh[1] && y0 < y + sh[4] && z1 > z + sh[2] && z0 < z + sh[5]) return true;
  }
  return false;
}
function moveBox(dim, e, dx, dy, dz) {
  const hw = e.w / 2;
  e.hitX = e.hitZ = false; let landed = false;
  // y first (so stepping off ledges works), then x, then z, each in small steps
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) / 0.4) || 1;
  for (let s = 0; s < steps; s++) {
    const sy = dy / steps, sx = dx / steps, sz = dz / steps;
    if (sy) { if (collides(dim, e.x - hw, e.y + sy, e.z - hw, e.x + hw, e.y + sy + e.h, e.z + hw)) { if (sy < 0) { e.y = Math.ceil(e.y + sy - 1e-4) ; landed = true; let k = 0; while (collides(dim, e.x - hw, e.y, e.z - hw, e.x + hw, e.y + e.h, e.z + hw) && k++ < 3) e.y += 0.01; } else { e.y = Math.floor(e.y + sy + e.h) - e.h - 0.001; } e.vy = 0; dy = 0; } else e.y += sy; }
    if (sx) { if (collides(dim, e.x - hw + sx, e.y, e.z - hw, e.x + hw + sx, e.y + e.h, e.z + hw)) { e.hitX = true; e.vx = 0; dx = 0; } else e.x += sx; }
    if (sz) { if (collides(dim, e.x - hw, e.y, e.z - hw + sz, e.x + hw, e.y + e.h, e.z + hw + sz)) { e.hitZ = true; e.vz = 0; dz = 0; } else e.z += sz; }
  }
  e.onGround = landed || (dy === 0 && e.vy <= 0 && collides(dim, e.x - hw, e.y - 0.02, e.z - hw, e.x + hw, e.y, e.z + hw));
  return landed;
}
function inLiquid(dim, e) { const id = dim.get(Math.floor(e.x), Math.floor(e.y + 0.4), Math.floor(e.z)); return BLOCKS[id].kind === 'liquid' ? id : 0; }

/* ---------- particles ---------- */
const FX = {
  list: [],
  add(p) { if (this.list.length < 1600) this.list.push(p); },
  debris(x, y, z, id, n) {
    const tile = faceTex(id, 4, 4);
    for (let i = 0; i < (n || 14); i++) { const s = [Math.random() * 0.75, Math.random() * 0.75]; this.add({ x: x + Math.random(), y: y + Math.random(), z: z + Math.random(), vx: (Math.random() - 0.5) * 4, vy: Math.random() * 4 + 1, vz: (Math.random() - 0.5) * 4, life: 0.6 + Math.random() * 0.5, size: 0.12 + Math.random() * 0.08, tile, sub: [s[0], s[1], s[0] + 0.25, s[1] + 0.25], g: 1, col: [1, 1, 1, 1] }); }
  },
  puff(x, y, z, n, col, spread, up, size) { for (let i = 0; i < n; i++) this.add({ x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread, z: z + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 2, vy: (up || 1) * Math.random() * 2, vz: (Math.random() - 0.5) * 2, life: 0.8 + Math.random() * 0.8, size: (size || 0.5) * (0.6 + Math.random() * 0.8), tile: texOf('smoke'), col: col || [0.8, 0.8, 0.8, 0.8], g: -0.3, fade: true, bright: !!(col && col[4]) }); },
  spark(x, y, z, col, n, sp, size) { for (let i = 0; i < n; i++) this.add({ x, y, z, vx: (Math.random() - 0.5) * sp, vy: (Math.random() - 0.5) * sp, vz: (Math.random() - 0.5) * sp, life: 0.4 + Math.random() * 0.5, size: size || 0.1, tile: texOf('star'), col, g: 0, fade: true, bright: true }); },
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.life -= dt; if (p.life <= 0) { this.list.splice(i, 1); continue; }
      p.vy -= (p.g || 0) * GRAV * 0.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.g > 0 && isSolid(G.dim.get(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)))) { p.y = Math.floor(p.y) + 1.001; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; }
    }
  },
  draw(bt, cam) {
    for (const p of this.list) {
      const a = p.fade ? Math.min(1, p.life * 2) : 1, L = p.bright ? [2, 0] : G.lightCached(p.x, p.y, p.z);
      bt.sprite(p.x, p.y, p.z, p.size * (p.grow ? 1 + (1 - p.life) * p.grow : 1), p.tile, [p.col[0], p.col[1], p.col[2], (p.col[3] == null ? 1 : p.col[3]) * a], L, cam, p.sub);
    }
  },
};

/* ---------- mob models: boxes on pivots. Each part: [pivot xyz], [box x0..z1 in pixels/16], color, animation key ---------- */
const C = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const MODELS = {
  // Hog: a bristly brown boar with tusks
  hog: { w: 0.85, h: 0.85, parts: [
    { p: [0, 7, 0], b: [-5, 0, -7, 5, 7, 8], c: '#7a4f33' }, { p: [0, 13, 0], b: [-2, 0, -6, 2, 2, 7], c: '#4a2f1d' },
    { p: [0, 9, -7], b: [-4, -3, -6, 4, 4, 0], c: '#835838', a: 'head' }, { p: [0, 9, -7], b: [-2.5, -2.5, -8, 2.5, 0.5, -6], c: '#c79a7a', a: 'head' },
    { p: [0, 9, -7], b: [-3.5, -2.5, -8.5, -2.5, 1, -7.5], c: '#f2ead8', a: 'head' }, { p: [0, 9, -7], b: [2.5, -2.5, -8.5, 3.5, 1, -7.5], c: '#f2ead8', a: 'head' },
    { p: [0, 9, -7], b: [-3, 1.5, -6.1, -1.5, 2.8, -5.9], c: '#121212', a: 'head' }, { p: [0, 9, -7], b: [1.5, 1.5, -6.1, 3, 2.8, -5.9], c: '#121212', a: 'head' },
    { p: [-3, 7, -5], b: [-1.5, -7, -1.5, 1.5, 0, 1.5], c: '#5c3b26', a: 'legA' }, { p: [3, 7, -5], b: [-1.5, -7, -1.5, 1.5, 0, 1.5], c: '#5c3b26', a: 'legB' },
    { p: [-3, 7, 6], b: [-1.5, -7, -1.5, 1.5, 0, 1.5], c: '#5c3b26', a: 'legB' }, { p: [3, 7, 6], b: [-1.5, -7, -1.5, 1.5, 0, 1.5], c: '#5c3b26', a: 'legA' },
  ] },
  // Woolly: a cream-coloured ram with big curled horns
  woolly: { w: 0.85, h: 1.2, parts: [
    { p: [0, 10, 0], b: [-5.5, 0, -7, 5.5, 9, 8], c: '#efe6cf' },
    { p: [0, 14, -7], b: [-3, -4, -5, 3, 2, 0], c: '#8a6a4a', a: 'head' }, { p: [0, 14, -7], b: [-2, -4, -6, 2, -1, -5], c: '#6e5238', a: 'head' },
    { p: [0, 14, -7], b: [-6, -2, -3, -3, 3, 1], c: '#b8a27a', a: 'head' }, { p: [0, 14, -7], b: [3, -2, -3, 6, 3, 1], c: '#b8a27a', a: 'head' },
    { p: [0, 14, -7], b: [-6, -4, -4, -4, -1, -2], c: '#a8925f', a: 'head' }, { p: [0, 14, -7], b: [4, -4, -4, 6, -1, -2], c: '#a8925f', a: 'head' },
    { p: [0, 14, -7], b: [-2.5, -0.5, -5.1, -1, 0.8, -4.9], c: '#141414', a: 'head' }, { p: [0, 14, -7], b: [1, -0.5, -5.1, 2.5, 0.8, -4.9], c: '#141414', a: 'head' },
    { p: [-3, 10, -5], b: [-1.2, -10, -1.2, 1.2, 0, 1.2], c: '#6e5238', a: 'legA' }, { p: [3, 10, -5], b: [-1.2, -10, -1.2, 1.2, 0, 1.2], c: '#6e5238', a: 'legB' },
    { p: [-3, 10, 6], b: [-1.2, -10, -1.2, 1.2, 0, 1.2], c: '#6e5238', a: 'legB' }, { p: [3, 10, 6], b: [-1.2, -10, -1.2, 1.2, 0, 1.2], c: '#6e5238', a: 'legA' },
  ] },
  // Shambler: a hunched, moss-cloaked figure with long arms and glowing teal eyes
  shambler: { w: 0.6, h: 1.85, parts: [
    { p: [0, 12, 0], b: [-4, 0, -2.5, 4, 12, 2.5], c: '#3d4a36', a: 'hunch' }, { p: [0, 12, 0], b: [-4.5, 6, -3, 4.5, 12, 3], c: '#2f3a2a', a: 'hunch' },
    { p: [0, 24, 0], b: [-3.5, 0, -3.5, 3.5, 7, 3.5], c: '#7f8c86', a: 'headH' }, { p: [0, 24, 0], b: [-4, 3, -4, 4, 8, 4], c: '#2f3a2a', a: 'headH' },
    { p: [0, 24, 0], b: [-2.5, 2.5, -3.6, -0.8, 4, -3.4], c: '#4dffe1', a: 'headH', glow: 1 }, { p: [0, 24, 0], b: [0.8, 2.5, -3.6, 2.5, 4, -3.4], c: '#4dffe1', a: 'headH', glow: 1 },
    { p: [-5.5, 22, 0], b: [-1.5, -14, -1.5, 1.5, 0, 1.5], c: '#6c7a72', a: 'armA' }, { p: [5.5, 22, 0], b: [-1.5, -14, -1.5, 1.5, 0, 1.5], c: '#6c7a72', a: 'armB' },
    { p: [-2, 12, 0], b: [-1.8, -12, -1.8, 1.8, 0, 1.8], c: '#2a2f26', a: 'legA' }, { p: [2, 12, 0], b: [-1.8, -12, -1.8, 1.8, 0, 1.8], c: '#2a2f26', a: 'legB' },
  ] },
  // Bonehunter: a hooded archer with a bone-white mask and a bow
  bonehunter: { w: 0.6, h: 1.9, parts: [
    { p: [0, 12, 0], b: [-4, 0, -2, 4, 12, 2], c: '#5a1e24' }, { p: [0, 12, 0], b: [-4.2, -4, 1.5, 4.2, 12, 2.6], c: '#3e1418' },
    { p: [0, 24, 0], b: [-3.5, 0, -3.5, 3.5, 7, 3.5], c: '#5a1e24', a: 'head' }, { p: [0, 24, 0], b: [-2.8, 0.5, -3.7, 2.8, 5.5, -3.4], c: '#ece4d0', a: 'head' },
    { p: [0, 24, 0], b: [-2, 3, -3.8, -0.8, 4.2, -3.6], c: '#121212', a: 'head' }, { p: [0, 24, 0], b: [0.8, 3, -3.8, 2, 4.2, -3.6], c: '#121212', a: 'head' },
    { p: [-5, 22, 0], b: [-1.3, -11, -1.3, 1.3, 0, 1.3], c: '#ece4d0', a: 'aimA' }, { p: [5, 22, 0], b: [-1.3, -11, -1.3, 1.3, 0, 1.3], c: '#ece4d0', a: 'aimB' },
    { p: [5, 22, 0], b: [-0.5, -13, -7, 0.5, -11, 3], c: '#6b4a2a', a: 'aimB' },
    { p: [-2, 12, 0], b: [-1.6, -12, -1.6, 1.6, 0, 1.6], c: '#2a1a14', a: 'legA' }, { p: [2, 12, 0], b: [-1.6, -12, -1.6, 1.6, 0, 1.6], c: '#2a1a14', a: 'legB' },
  ] },
  // Fizzler: a squat boulder creature with glowing orange cracks and one big eye. It swells up and bursts.
  fizzler: { w: 0.9, h: 1.1, parts: [
    { p: [0, 4, 0], b: [-6, 0, -6, 6, 12, 6], c: '#4d4a52', a: 'swell' }, { p: [0, 4, 0], b: [-6.2, 3, -2, 6.2, 4, 2], c: '#ff8a1e', a: 'swell', glow: 1 },
    { p: [0, 4, 0], b: [-2, 9, -6.2, 2, 10, 6.2], c: '#ff8a1e', a: 'swell', glow: 1 }, { p: [0, 4, 0], b: [-4, 0, -4, 4, 13.5, 4], c: '#5d5963', a: 'swell' },
    { p: [0, 4, 0], b: [-2.5, 6, -6.4, 2.5, 10, -6], c: '#ffe08a', a: 'swell', glow: 1 }, { p: [0, 4, 0], b: [-1, 7, -6.6, 1, 9, -6.3], c: '#1a0e00', a: 'swell' },
    { p: [-4, 4, -4], b: [-1.5, -4, -1.5, 1.5, 0, 1.5], c: '#3a383e', a: 'legA' }, { p: [4, 4, -4], b: [-1.5, -4, -1.5, 1.5, 0, 1.5], c: '#3a383e', a: 'legB' },
    { p: [-4, 4, 4], b: [-1.5, -4, -1.5, 1.5, 0, 1.5], c: '#3a383e', a: 'legB' }, { p: [4, 4, 4], b: [-1.5, -4, -1.5, 1.5, 0, 1.5], c: '#3a383e', a: 'legA' },
  ] },
  // Cinder Brute: a hulking charcoal golem with lava seams
  brute: { w: 0.9, h: 2.1, parts: [
    { p: [0, 14, 0], b: [-6, 0, -3.5, 6, 13, 3.5], c: '#2b2523' }, { p: [0, 14, 0], b: [-6.2, 5, -1, 6.2, 6, 1], c: '#ff5a1e', glow: 1 },
    { p: [0, 27, 0], b: [-3, 0, -3, 3, 6, 3], c: '#3a312e', a: 'head' }, { p: [0, 27, 0], b: [-2.2, 2.5, -3.2, 2.2, 3.5, -3], c: '#ffb02e', a: 'head', glow: 1 },
    { p: [-8, 26, 0], b: [-2.5, -15, -2.5, 2.5, 0, 2.5], c: '#3a312e', a: 'armA' }, { p: [8, 26, 0], b: [-2.5, -15, -2.5, 2.5, 0, 2.5], c: '#3a312e', a: 'armB' },
    { p: [-8, 26, 0], b: [-2.6, -15, -1, 2.6, -13, 1], c: '#ff5a1e', a: 'armA', glow: 1 },
    { p: [-3, 14, 0], b: [-2.2, -14, -2.2, 2.2, 0, 2.2], c: '#231e1c', a: 'legA' }, { p: [3, 14, 0], b: [-2.2, -14, -2.2, 2.2, 0, 2.2], c: '#231e1c', a: 'legB' },
  ] },
  // Ember Wisp: a floating flame orb with dark eyes and trailing tendrils
  wisp: { w: 1.2, h: 1.2, fly: true, parts: [
    { p: [0, 10, 0], b: [-6, -6, -6, 6, 6, 6], c: '#ff7a1e', glow: 1, a: 'bob' }, { p: [0, 10, 0], b: [-4, -4, -6.5, 4, 4, 6.5], c: '#ffd25a', glow: 1, a: 'bob' },
    { p: [0, 10, 0], b: [-3, 0, -6.8, -1, 2.5, -6.6], c: '#2a0a00', a: 'bob' }, { p: [0, 10, 0], b: [1, 0, -6.8, 3, 2.5, -6.6], c: '#2a0a00', a: 'bob' },
    { p: [-3, 4, 2], b: [-1, -6, -1, 1, 0, 1], c: '#ff5a1e', glow: 1, a: 'tentA' }, { p: [3, 4, 2], b: [-1, -7, -1, 1, 0, 1], c: '#ff5a1e', glow: 1, a: 'tentB' }, { p: [0, 4, -2], b: [-1, -5, -1, 1, 0, 1], c: '#ff5a1e', glow: 1, a: 'tentA' },
  ] },
};
for (const k in MODELS) for (const p of MODELS[k].parts) p.col = C(p.c);
const MOB = {
  hog: { name: 'Hog', hp: 10, speed: 1.3, passive: true, drops: [[263, 1, 3]], xp: 2, sound: 'hog' },
  woolly: { name: 'Woolly', hp: 8, speed: 1.2, passive: true, drops: [[68, 1, 1], [265, 1, 2]], xp: 2, sound: 'woolly' },
  shambler: { name: 'Shambler', hp: 20, speed: 2.4, hostile: true, dmg: 3, burns: true, drops: [[269, 0, 2]], xp: 5, sound: 'shambler' },
  bonehunter: { name: 'Bonehunter', hp: 20, speed: 2.6, hostile: true, ranged: true, burns: true, drops: [[267, 0, 2], [268, 0, 2], [275, 0, 1]], xp: 5, sound: 'bone' },
  fizzler: { name: 'Fizzler', hp: 20, speed: 2.2, hostile: true, fizz: true, drops: [[274, 0, 2]], xp: 5, sound: 'fizz' },
  brute: { name: 'Cinder Brute', hp: 24, speed: 2.4, neutral: true, dmg: 5, drops: [[259, 0, 1], [269, 0, 1]], xp: 5, sound: 'brute' },
  wisp: { name: 'Ember Wisp', hp: 10, speed: 1.6, hostile: true, flying: true, drops: [[270, 0, 1], [274, 0, 1]], xp: 5, sound: 'wisp' },
};

/* ---------- the entity list ---------- */
const ENTS = {
  list: [],
  clear() { this.list = []; },
  spawnMob(type, x, y, z) {
    const md = MODELS[type], m = MOB[type];
    const e = { kind: 'mob', type, x, y, z, vx: 0, vy: 0, vz: 0, w: md.w, h: md.h, yaw: Math.random() * 6.28, hp: m.hp, maxHp: m.hp, t: Math.random() * 10, walk: 0, hurt: 0, ai: { mode: 'wander', timer: 0 }, fuse: 0, cd: 0, burn: 0, anger: 0, dead: 0 };
    this.list.push(e); return e;
  },
  dropItem(x, y, z, id, n, data, vel) {
    if (!id || n <= 0) return;
    if (NET.on && !NET.applying) { const v = vel || [(Math.random() - 0.5) * 3, 3 + Math.random() * 2, (Math.random() - 0.5) * 3]; NET.send({ t: 'drop', id, n, data: data || null, x, y, z, vx: v[0], vy: v[1], vz: v[2], pick: vel ? 1.5 : 0.5 }); return; }
    this.list.push({ kind: 'item', id, n, data: data || null, x, y, z, vx: vel ? vel[0] : (Math.random() - 0.5) * 3, vy: vel ? vel[1] : 3 + Math.random() * 2, vz: vel ? vel[2] : (Math.random() - 0.5) * 3, w: 0.25, h: 0.25, t: 0, pick: 0.5, age: 0 });
  },
  xp(x, y, z, amount) { while (amount > 0) { const v = Math.min(amount, amount > 6 ? 5 : amount); amount -= v; this.list.push({ kind: 'xp', v, x, y, z, vx: (Math.random() - 0.5) * 3, vy: 3, vz: (Math.random() - 0.5) * 3, w: 0.25, h: 0.25, t: 0, age: 0 }); } },
  shoot(kind, x, y, z, vx, vy, vz, owner) { if (owner !== 'visual') NET.sendFx({ k: 'proj', kind, x, y, z, vx, vy, vz }); const e = { kind, x, y, z, vx, vy, vz, w: kind === 'fireball' || kind === 'voidball' ? 0.6 : 0.2, h: kind === 'fireball' || kind === 'voidball' ? 0.6 : 0.2, t: 0, owner, age: 0 }; this.list.push(e); return e; },
  tnt(x, y, z, fuse) { NET.sendFx({ k: 'tnt', x: x + 0.5, y, z: z + 0.5, f: fuse == null ? 3 : fuse }); this.list.push({ kind: 'tnt', x: x + 0.5, y, z: z + 0.5, vx: (Math.random() - 0.5), vy: 3, vz: (Math.random() - 0.5), w: 0.98, h: 0.98, fuse: fuse == null ? 3 : fuse, t: 0 }); AUD.fuse(); },
  count(f) { let n = 0; for (const e of this.list) if (f(e)) n++; return n; },
};

/* ---------- damage, death, explosions ---------- */
function hurtMob(e, dmg, kx, kz, kb, byPlayer) {
  if (e.dead || e.hurt > 0.25) return false;
  e.hp -= dmg; e.hurt = 0.45;
  const k = kb == null ? 1 : kb; e.vx += kx * 7 * k; e.vz += kz * 7 * k; e.vy = Math.max(e.vy, 4.5 * Math.min(1.4, k));
  AUD.mob(MOB[e.type].sound, 'hurt', e);
  if (byPlayer) {
    if (MOB[e.type].passive) { e.ai.mode = 'flee'; e.ai.timer = 5; }
    if (MOB[e.type].neutral) { for (const o of ENTS.list) if (o.kind === 'mob' && o.type === e.type && Math.hypot(o.x - e.x, o.z - e.z) < 18) o.anger = 30; }
  }
  if (e.hp <= 0) { e.dead = 1; e.deadT = 0; const m = MOB[e.type]; for (const [id, a, b] of m.drops) ENTS.dropItem(e.x, e.y + 0.5, e.z, id, a + Math.floor(Math.random() * (b - a + 1))); if (e.lastHit && NET.on) NET.send({ t: 'gift', to: e.lastHit, xp: m.xp }); else { ENTS.xp(e.x, e.y + 0.5, e.z, m.xp); STATS.mobs++; } }
  return true;
}
// what other players see and hear when something explodes near them
function explodeFx(x, y, z, power) {
  AUD.boom(Math.hypot(x - G.p.x, y - G.p.y, z - G.p.z), power);
  FX.puff(x, y, z, 14 + power * 6, [0.9, 0.9, 0.9, 0.9], power * 1.2, 1.5, 1.2);
  FX.spark(x, y, z, [1, 0.8, 0.3, 1], 20, power * 6, 0.25);
  G.shake = Math.max(G.shake, Math.max(0, 1 - Math.hypot(x - G.p.x, y - G.p.y, z - G.p.z) / (power * 6)) * power * 0.25);
}
function explode(dim, x, y, z, power, breaks, src) {
  NET.sendFx({ k: 'boom', x, y, z, p: power });
  AUD.boom(Math.hypot(x - G.p.x, y - G.p.y, z - G.p.z), power);
  FX.puff(x, y, z, 14 + power * 6, [0.9, 0.9, 0.9, 0.9], power * 1.2, 1.5, 1.2);
  FX.spark(x, y, z, [1, 0.8, 0.3, 1], 20, power * 6, 0.25);
  G.shake = Math.max(G.shake, Math.max(0, 1 - Math.hypot(x - G.p.x, y - G.p.y, z - G.p.z) / (power * 6)) * power * 0.25);
  if (breaks) {
    const r = power, changed = [];
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      const d = Math.hypot(dx, dy, dz); if (d > r * (0.7 + Math.random() * 0.4)) continue;
      const bx = Math.floor(x) + dx, by = Math.floor(y) + dy, bz = Math.floor(z) + dz, id = dim.get(bx, by, bz);
      if (!id) continue; const bk = BLOCKS[id];
      if (bk.hard < 0 || bk.hard >= 15 || bk.kind === 'liquid') continue;
      if (id === B.tnt) { dim.set(bx, by, bz, 0, true); ENTS.tnt(bx, by, bz, 0.5 + Math.random() * 1); changed.push([bx, by, bz]); continue; }
      breakBlockData(dim, bx, by, bz, id);
      dim.set(bx, by, bz, 0, true); changed.push([bx, by, bz]);
      if (Math.random() < 1 / power && bk.drop) ENTS.dropItem(bx + 0.5, by + 0.5, bz + 0.5, bk.drop, 1);
    }
    for (const [bx, by, bz] of changed) { dim.touch(bx, by, bz, true); if (NET.on) NET.queueSet(dim.d, bx, by, bz, dim.get(bx, by, bz)); }
    CIRCUIT.dirty = true;
  }
  // push and hurt things nearby
  const R2 = power * 2;
  for (const e of ENTS.list) {
    if (e.kind !== 'mob' && e.kind !== 'item' && e.kind !== 'tnt') continue;
    const d = Math.hypot(e.x - x, e.y + e.h / 2 - y, e.z - z); if (d > R2) continue;
    const k = 1 - d / R2, nx = (e.x - x) / (d || 1), nz = (e.z - z) / (d || 1);
    if (e.kind === 'mob' && !e.dead) hurtMob(e, Math.round(k * (power * 7 + 1)), nx * k * 1.5, nz * k * 1.5, 1.5, src === 'player');
    else { e.vx += nx * k * 10; e.vz += nz * k * 10; e.vy += k * 8; }
  }
  for (const c of BOSS.crystals) if (c.alive && Math.hypot(c.x - x, c.y - y, c.z - z) < R2) crystalBreak(c);
  if (BOSS.wyrm && BOSS.wyrm.hp > 0) { const w = BOSS.wyrm; if (Math.hypot(w.x - x, w.y - y, w.z - z) < R2 + 3) bossHurt(Math.round(power * 4)); }
  for (const t of NET.targets()) {
    if (t.me && !G.p.alive) continue;
    const pd = Math.hypot(t.x - x, t.y + 0.9 - y, t.z - z); if (pd >= R2) continue;
    const k = 1 - pd / R2; NET.hurtPlayer(t, Math.round(k * (power * 7 + 1)), src === 'fizzler' ? 'fizzler' : 'explosion', (t.x - x) / (pd || 1) * k * 2, (t.z - z) / (pd || 1) * k * 2, k * 9);
  }
}
// clean up block data (chest contents fall out, furnaces drop their items)
function breakBlockData(dim, x, y, z, id) {
  const m = dim.metaAt(x, y, z);
  if (BLOCKS[id] && BLOCKS[id].loot && !m && !G.creative) for (const s of STRUCT.lootFor(BLOCKS[id].loot, x, y, z, dim.gen.seed)) if (s) ENTS.dropItem(x + 0.5, y + 0.5, z + 0.5, s.id, s.n, s.data);
  if (m && m.items) for (const s of m.items) if (s && s.id) ENTS.dropItem(x + 0.5, y + 0.5, z + 0.5, s.id, s.n, s.data);
  if (m && m.slots) for (const s of m.slots) if (s && s.id) ENTS.dropItem(x + 0.5, y + 0.5, z + 0.5, s.id, s.n, s.data);
  if (m) dim.setMeta(x, y, z, null);
  if (id === B.piston || id === B.piston_sticky) { const f = m && m.f != null ? m.f : 2, d = FACE_DIR[f]; if (dim.get(x + d[0], y + d[1], z + d[2]) === B.piston_head) { dim.set(x + d[0], y + d[1], z + d[2], 0); dim.setMeta(x + d[0], y + d[1], z + d[2], null); } }
  if (id === B.piston_head) { const f = m && m.f != null ? m.f : 2, d = FACE_DIR[f], bx = x - d[0], by = y - d[1], bz = z - d[2], bid = dim.get(bx, by, bz); if (bid === B.piston || bid === B.piston_sticky) { const pm = dim.metaAt(bx, by, bz); if (pm) pm.ext = false; } }
  if (id === B.obsidian || id === B.portal_ember) G.checkPortalBreak(dim, x, y, z);
}

/* ---------- AI + physics for every entity ---------- */
function tickEntities(dt) {
  const dim = G.dim, P = G.p, day = G.dayLight();
  for (let i = ENTS.list.length - 1; i >= 0; i--) {
    const e = ENTS.list[i]; e.t += dt;
    if (Math.hypot(e.x - P.x, e.z - P.z) > 120 && e.kind !== 'tnt') { ENTS.list.splice(i, 1); continue; }
    if (!dim.chunks.get(ckey(Math.floor(e.x) >> 4, Math.floor(e.z) >> 4))) continue;   // frozen until its chunk loads
    if (e.kind === 'item' || e.kind === 'xp') {
      e.age += dt; e.vy -= GRAV * 0.6 * dt; e.vx *= 1 - dt * 3; e.vz *= 1 - dt * 3;
      const dx = P.x - e.x, dy = clamp(e.y, P.y + 0.2, P.y + 1.6) - e.y, dz = P.z - e.z, d = Math.hypot(dx, dy, dz);
      if (e.kind === 'xp' && d < 7 && P.alive) { e.vx += dx / d * 30 * dt; e.vy += dy / d * 40 * dt; e.vz += dz / d * 30 * dt; }
      moveBox(dim, e, e.vx * dt, e.vy * dt, e.vz * dt);
      if (e.kind === 'item' && e.iid) { e.pick -= dt; if (e.pick <= 0 && d < 1.9 && P.alive && (!e.asked || e.age - e.asked > 2)) { e.asked = e.age || 0.01; NET.send({ t: 'pick', iid: e.iid }); } if (e.age > 300) ENTS.list.splice(i, 1); }
      else if (e.kind === 'item') { e.pick -= dt; if (e.pick <= 0 && d < 1.9 && P.alive) { const left = INV.add(e.id, e.n, e.data); if (left < e.n) AUD.pop(); if (!left) { ENTS.list.splice(i, 1); continue; } e.n = left; } if (e.age > 300) ENTS.list.splice(i, 1); }
      else if (d < 0.9 && P.alive) { G.addXp(e.v); AUD.xp(); ENTS.list.splice(i, 1); }
      continue;
    }
    if (e.kind === 'tnt') {
      e.fuse -= dt; e.vy -= GRAV * dt; e.vx *= 1 - dt * 2; e.vz *= 1 - dt * 2; moveBox(dim, e, e.vx * dt, e.vy * dt, e.vz * dt);
      if (Math.random() < 0.5) FX.puff(e.x, e.y + 1.1, e.z, 1, [0.7, 0.7, 0.7, 0.7], 0.2, 1, 0.3);
      if (e.fuse <= 0) { ENTS.list.splice(i, 1); if (!e.visual) explode(dim, e.x, e.y + 0.5, e.z, 4, true, 'tnt'); }
      continue;
    }
    if (e.kind === 'arrow' || e.kind === 'fireball' || e.kind === 'voidball') {
      e.age += dt; if (e.age > 8) { ENTS.list.splice(i, 1); continue; }
      if (e.stuck) { if (e.age > 4) ENTS.list.splice(i, 1); continue; }
      if (e.kind === 'arrow') e.vy -= GRAV * 0.6 * dt;
      // move in small steps so fast arrows can't skip through you
      const sub = Math.max(1, Math.ceil(Math.hypot(e.vx, e.vy, e.vz) * dt / 0.25));
      let gone = false;
      for (let st = 0; st < sub && !gone; st++) gone = stepProjectile(e, i, dt / sub, dim, P);
      continue;
    }
    if (e.kind !== 'mob') continue;
    tickMob(e, dt, dim, P, day);
    if (e.dead && e.deadT > 1) { FX.puff(e.x, e.y + e.h / 2, e.z, 10, [0.9, 0.9, 0.9, 0.9], e.w, 1, 0.4); ENTS.list.splice(i, 1); }
  }
}
// one small step of an arrow or fireball. returns true when it was removed
function stepProjectile(e, i, dt, dim, P) {
  {
      const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt, nz = e.z + e.vz * dt;
      if (e.kind !== 'arrow') { FX.add({ x: e.x, y: e.y, z: e.z, vx: 0, vy: 0.5, vz: 0, life: 0.4, size: 0.5, tile: texOf('smoke'), col: e.kind === 'voidball' ? [0.7, 0.3, 1, 0.7] : [1, 0.5, 0.15, 0.8], fade: true, bright: true }); }
      if (e.visual) { if (isSolid(dim.get(Math.floor(nx), Math.floor(ny), Math.floor(nz)))) { ENTS.list.splice(ENTS.list.indexOf(e), 1); return true; } e.x = nx; e.y = ny; e.z = nz; return false; }
      // hit a player?
      if (e.owner !== 'player') for (const t of NET.targets()) {
        if (!t.alive || !(Math.abs(nx - t.x) < 0.5 && ny > t.y - 0.1 && ny < t.y + 1.9 && Math.abs(nz - t.z) < 0.5)) continue;
        const sp = Math.hypot(e.vx, e.vz) || 1;
        if (e.kind === 'arrow') { NET.hurtPlayer(t, 3, 'arrow', e.vx / sp * 0.5, e.vz / sp * 0.5, 3); ENTS.list.splice(ENTS.list.indexOf(e), 1); return true; }
        ENTS.list.splice(ENTS.list.indexOf(e), 1); explode(dim, e.x, e.y, e.z, e.kind === 'voidball' ? 2 : 1.5, e.kind === 'fireball', 'mob'); if (e.kind === 'voidball') NET.hurtPlayer(t, 4, 'void', 0, 0, 4); return true;
      }
      // hit a mob (deflected fireballs)?
      let hitMob = null;
      for (const m of ENTS.list) if (m.kind === 'mob' && !m.dead && m !== e.ownerEnt && Math.abs(nx - m.x) < m.w / 2 + 0.3 && ny > m.y && ny < m.y + m.h && Math.abs(nz - m.z) < m.w / 2 + 0.3) { hitMob = m; break; }
      if (!hitMob && e.owner === 'player' && e.kind === 'arrow' && NET.on) for (const m of NET.rmobs.values()) if (!m.dead && Math.abs(nx - m.x) < (m.w || 0.8) / 2 + 0.3 && ny > m.y && ny < m.y + (m.h || 1.8) && Math.abs(nz - m.z) < (m.w || 0.8) / 2 + 0.3) { ENTS.list.splice(ENTS.list.indexOf(e), 1); const sp = Math.hypot(e.vx, e.vz) || 1; NET.send({ t: 'hitMob', to: m.owner, nid: m.nid, dmg: e.dmg || 4, kx: e.vx / sp, kz: e.vz / sp, kb: 0.6 }); AUD.thunk(); return true; }
      if (hitMob && e.owner === 'player' && e.kind === 'arrow') { ENTS.list.splice(ENTS.list.indexOf(e), 1); const sp = Math.hypot(e.vx, e.vz) || 1; hurtMob(hitMob, e.dmg || 4, e.vx / sp, e.vz / sp, 0.6, true); AUD.thunk(); return true; }
      if (BOSS.wyrm && e.owner === 'player' && e.kind === 'arrow' && BOSS.hitTest(nx, ny, nz)) { ENTS.list.splice(ENTS.list.indexOf(e), 1); bossHurt(e.dmg || 4); return true; }
      if (hitMob && e.owner === 'player') { ENTS.list.splice(ENTS.list.indexOf(e), 1); explode(dim, e.x, e.y, e.z, 1.5, false, 'player'); hurtMob(hitMob, 8, e.vx * 0.05, e.vz * 0.05, 1, true); return true; }
      if (BOSS.wyrm && e.owner === 'player' && BOSS.hitTest(nx, ny, nz)) { ENTS.list.splice(ENTS.list.indexOf(e), 1); explode(dim, nx, ny, nz, 1.5, false, 'player'); bossHurt(10); return true; }
      if (isSolid(dim.get(Math.floor(nx), Math.floor(ny), Math.floor(nz)))) {
        if (e.kind === 'arrow') { e.stuck = true; e.age = 0; AUD.thunk(); return true; }
        ENTS.list.splice(ENTS.list.indexOf(e), 1); explode(dim, e.x, e.y, e.z, e.kind === 'voidball' ? 2 : 1.5, e.kind === 'fireball' && dim.d === DIM_EMBER, e.owner); return true;
      }
      e.x = nx; e.y = ny; e.z = nz; return false;
  }
}
function tickMob(e, dt, dim, P0, day) {
  let P = P0;
  const m = MOB[e.type], md = MODELS[e.type];
  e.hurt = Math.max(0, e.hurt - dt); e.cd = Math.max(0, e.cd - dt);
  if (e.dead) { e.deadT += dt; e.vy -= GRAV * dt; moveBox(dim, e, e.vx * dt, e.vy * dt, e.vz * dt); e.vx *= 0.9; e.vz *= 0.9; return; }
  // chase whoever is closest (in multiplayer that can be another player)
  let T = null, td = 1e9; for (const t of NET.targets()) { if (!t.alive) continue; const d = Math.hypot(t.x - e.x, t.z - e.z); if (d < td) { td = d; T = t; } }
  if (!T) T = { x: P.x, y: P.y, z: P.z, alive: false, me: true };
  P = T;
  const dx = P.x - e.x, dz = P.z - e.z, dist = Math.hypot(dx, dz), dy = P.y - e.y;
  const liq = inLiquid(dim, e);
  // sunlight burns shamblers and bonehunters
  if (m.burns && dim.d === DIM_OVER && day > 0.6 && !G.weather.rain && !liq) {
    const [sky] = G.lightCached(e.x, e.y + e.h, e.z);
    if (sky >= 14) { e.burn += dt; if (Math.random() < 0.6) FX.add({ x: e.x + (Math.random() - 0.5) * e.w, y: e.y + Math.random() * e.h, z: e.z + (Math.random() - 0.5) * e.w, vx: 0, vy: 1.5, vz: 0, life: 0.4, size: 0.3, tile: texOf('smoke'), col: [1, 0.55, 0.15, 0.9], fade: true, bright: true }); if (e.burn > 1) { e.burn = 0; hurtMob(e, 1, 0, 0, 0); } }
  }
  if (liq === B.lava) { e.burn += dt; if (e.burn > 0.5) { e.burn = 0; hurtMob(e, 4, 0, 0, 0); } }
  // decide where to go
  let tx = 0, tz = 0, speed = m.speed, wantJump = false;
  const sees = P.alive && dist < 24 && Math.abs(dy) < 12 && hasLOS(dim, e.x, e.y + e.h * 0.85, e.z, P.x, P.y + 1.6, P.z);
  const aggressive = (m.hostile || (m.neutral && e.anger > 0)) && sees;
  if (e.anger > 0) e.anger -= dt;
  if (m.flying) {
    // wisps drift around and spit fireballs when they can see you
    e.ai.timer -= dt;
    if (e.ai.timer <= 0) { e.ai.timer = 2 + Math.random() * 3; e.ai.dx = Math.random() - 0.5; e.ai.dz = Math.random() - 0.5; e.ai.dy = (Math.random() - 0.5) * 0.6; }
    const ground = groundBelow(dim, e.x, e.y, e.z);
    let vy = e.ai.dy; if (e.y - ground < 5) vy = 0.6; if (e.y - ground > 14) vy = -0.5;
    if (aggressive || (P.alive && dist < 40 && hasLOS(dim, e.x, e.y + 0.6, e.z, P.x, P.y + 1.6, P.z))) {
      e.yaw = Math.atan2(-dx, -dz);
      if (e.cd <= 0) { e.cd = 3 + Math.random(); const D = Math.hypot(dx, P.y + 1.4 - e.y - 0.6, dz) || 1; const f = ENTS.shoot('fireball', e.x, e.y + 0.6, e.z, dx / D * 11, (P.y + 1.4 - e.y - 0.6) / D * 11, dz / D * 11, 'mob'); f.ownerEnt = e; AUD.mob('wisp', 'shoot', e); e.mouth = 0.5; }
    } else e.yaw += (Math.atan2(-e.ai.dx, -e.ai.dz) - e.yaw) * dt;
    e.vx += (e.ai.dx * 2 - e.vx) * dt; e.vz += (e.ai.dz * 2 - e.vz) * dt; e.vy += (vy * 2 - e.vy) * dt;
    moveBox(dim, e, e.vx * dt, e.vy * dt, e.vz * dt);
    if (e.mouth) e.mouth = Math.max(0, e.mouth - dt);
    return;
  }
  if (m.passive && e.ai.mode === 'flee') { e.ai.timer -= dt; tx = -dx; tz = -dz; speed *= 1.9; if (e.ai.timer <= 0) e.ai.mode = 'wander'; }
  else if (aggressive) {
    tx = dx; tz = dz;
    if (m.ranged) {
      // keep about 8 blocks away, circle a little, shoot arrows
      e.ai.strafe = e.ai.strafe || (Math.random() < 0.5 ? 1 : -1); if (Math.random() < dt * 0.3) e.ai.strafe *= -1;
      const want = dist > 10 ? 1 : dist < 6 ? -1 : 0; tx = dx / dist * want + (-dz / dist) * e.ai.strafe * 0.7; tz = dz / dist * want + (dx / dist) * e.ai.strafe * 0.7;
      speed *= 0.8; e.aim = 1;
      if (e.cd <= 0 && dist < 16) {
        e.cd = 1.8 + Math.random() * 0.6; const sp = 20, flight = dist / sp, D = Math.hypot(dx, dz);
        const aimY = (P.y + 1.2 - (e.y + 1.5)) / flight + 0.5 * GRAV * 0.6 * flight;
        const a = ENTS.shoot('arrow', e.x, e.y + 1.5, e.z, dx / D * sp + (Math.random() - 0.5), aimY, dz / D * sp + (Math.random() - 0.5), 'mob'); a.ownerEnt = e; AUD.mob('bone', 'shoot', e);
      }
    } else if (m.fizz) {
      if (dist < 3 && Math.abs(dy) < 2.5) { if (e.fuse === 0) AUD.hiss(e); e.fuse += dt; tx = tz = 0; }
      else if (e.fuse > 0) { e.fuse = Math.max(0, e.fuse - dt * (dist > 7 ? 1 : 0.3)); }
      if (e.fuse >= 1.5) { e.dead = 1; e.deadT = 2; explode(dim, e.x, e.y + 0.5, e.z, 3, true, 'fizzler'); ENTS.list.splice(ENTS.list.indexOf(e), 1); return; }
    } else if (dist < 1.3 + e.w / 2 && Math.abs(dy) < 1.8 && e.cd <= 0) {
      e.cd = 1; e.swing = 0.35; NET.hurtPlayer(P, m.dmg, m.name, dx / dist, dz / dist, 4);
    }
    if (dist < 0.8) tx = tz = 0;
  } else {
    if (e.fuse > 0) e.fuse = Math.max(0, e.fuse - dt);
    e.aim = 0;
    e.ai.timer -= dt;
    if (e.ai.timer <= 0) { e.ai.timer = 2 + Math.random() * 5; e.ai.walk = Math.random() < 0.6; e.ai.dir = Math.random() * 6.28; }
    if (e.ai.walk) { tx = -Math.sin(e.ai.dir); tz = -Math.cos(e.ai.dir); speed *= 0.6; }
  }
  // move toward the target direction, stepping up single blocks and avoiding cliffs/lava
  const tl = Math.hypot(tx, tz);
  let mvx = 0, mvz = 0;
  if (tl > 0.01) {
    mvx = tx / tl * speed; mvz = tz / tl * speed;
    const want = Math.atan2(-tx, -tz); let da = want - e.yaw; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; e.yaw += da * Math.min(1, dt * 8);
    const ax = Math.floor(e.x + mvx / speed * 0.9), az = Math.floor(e.z + mvz / speed * 0.9), fy = Math.floor(e.y);
    const below = dim.get(ax, fy - 1, az), below2 = dim.get(ax, fy - 2, az), below3 = dim.get(ax, fy - 3, az);
    if (!aggressive && (below === B.lava || below2 === B.lava || (!isSolid(below) && !isSolid(below2) && !isSolid(below3) && BLOCKS[below].kind !== 'liquid'))) { mvx = mvz = 0; e.ai.timer = 0; }
    if (isSolid(dim.get(ax, fy, az)) && !isSolid(dim.get(ax, fy + 1, az)) && !isSolid(dim.get(ax, fy + 2, az))) wantJump = true;
    e.walk += dt * speed * 2.2;
  }
  const slow = dim.get(Math.floor(e.x), Math.floor(e.y - 0.1), Math.floor(e.z)) === B.ashsand ? 0.5 : 1;
  const acc = e.onGround ? 12 : 3;
  e.vx += (mvx * slow - e.vx) * Math.min(1, dt * acc); e.vz += (mvz * slow - e.vz) * Math.min(1, dt * acc);
  if (liq) { e.vy = Math.min(e.vy + 22 * dt, 2); e.vy -= GRAV * 0.25 * dt; }
  else e.vy -= GRAV * dt;
  if ((wantJump || (e.hitX || e.hitZ) && tl > 0.01) && e.onGround) e.vy = 8.6;
  e.vy = Math.max(e.vy, -60);
  moveBox(dim, e, e.vx * dt, e.vy * dt, e.vz * dt);
  if (e.swing) e.swing = Math.max(0, e.swing - dt);
}
function groundBelow(dim, x, y, z) { for (let yy = Math.floor(y); yy > 0; yy--) if (isSolid(dim.get(Math.floor(x), yy, Math.floor(z))) || BLOCKS[dim.get(Math.floor(x), yy, Math.floor(z))].kind === 'liquid') return yy + 1; return 0; }
function hasLOS(dim, x0, y0, z0, x1, y1, z1) {
  const d = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.ceil(d * 2);
  for (let i = 1; i < n; i++) { const t = i / n; if (OPQ[dim.get(Math.floor(lerp(x0, x1, t)), Math.floor(lerp(y0, y1, t)), Math.floor(lerp(z0, z1, t)))]) return false; }
  return true;
}

/* ---------- spawning ---------- */
let spawnT = 0;
function spawnTick(dt) {
  spawnT -= dt; if (spawnT > 0) return; spawnT = 0.8;
  const dim = G.dim, P = G.p; if (!SET.mobs || dim.d === DIM_VOID) return;
  const mobs = ENTS.list.filter(e => e.kind === 'mob');
  let hostile = mobs.filter(e => !MOB[e.type].passive).length, passive = mobs.length - hostile;
  for (const r of NET.rmobs.values()) if (Math.hypot(r.x - P.x, r.z - P.z) < 64) { if (MOB[r.type].passive) passive++; else hostile++; }
  const ang = Math.random() * 6.28, r = 20 + Math.random() * 26, x = Math.floor(P.x + Math.cos(ang) * r), z = Math.floor(P.z + Math.sin(ang) * r);
  if (!dim.chunks.get(ckey(x >> 4, z >> 4))) return;
  // look for a floor with 2 blocks of air above it
  const ys = []; for (let y = 2; y < CH - 3; y++) { const g2 = dim.get(x, y - 1, z); if (isSolid(g2) && OPQ[g2] && !dim.get(x, y, z) && !dim.get(x, y + 1, z)) ys.push(y); }
  if (!ys.length) return;
  const y = ys[(Math.random() * ys.length) | 0], [sky, blk] = lightAt(dim, x, y, z), ground = dim.get(x, y - 1, z);
  const eff = Math.max(dim.d === DIM_OVER ? sky * G.dayLight() : 0, blk);
  if (dim.d === DIM_OVER) {
    if (eff < 7 && hostile < 14 && G.difficulty > 0) { const r2 = Math.random(); ENTS.spawnMob(r2 < 0.42 ? 'shambler' : r2 < 0.72 ? 'bonehunter' : 'fizzler', x + 0.5, y, z + 0.5); }
    else if (ground === B.grass && sky > 12 && passive < 12 && Math.random() < 0.35) { const t = Math.random() < 0.5 ? 'hog' : 'woolly', n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) ENTS.spawnMob(t, x + 0.5 + i * 0.4, y, z + 0.5); }
  } else if (dim.d === DIM_EMBER && hostile < 12 && G.difficulty > 0) {
    if (Math.random() < 0.6) ENTS.spawnMob('brute', x + 0.5, y, z + 0.5);
    else { let open = true; for (let k = 0; k < 6 && open; k++) if (dim.get(x, y + k, z)) open = false; if (open) ENTS.spawnMob('wisp', x + 0.5, y + 4, z + 0.5); }
  }
  // remove hostiles that are far away during the day
  for (const e of mobs) { const d = Math.hypot(e.x - P.x, e.z - P.z); if (!MOB[e.type].passive && (d > 72 || (d > 40 && Math.random() < 0.02))) ENTS.list.splice(ENTS.list.indexOf(e), 1); }
}

/* ---------- draw a mob ---------- */
function drawMob(bt, e) {
  const md = MODELS[e.type], L = G.lightCached(e.x, e.y + e.h / 2, e.z), sw = Math.sin(e.walk * 3) * 0.7 * Math.min(1, Math.hypot(e.vx, e.vz) / 1.5);
  const deadRot = e.dead ? Math.min(1, e.deadT * 3) * Math.PI / 2 : 0;
  const base = MAT.chain(MAT.t(e.x, e.y, e.z), MAT.ry(e.yaw), MAT.rz(deadRot), MAT.s(1 / 16, 1 / 16, 1 / 16));
  const flash = e.hurt > 0.2 || e.dead ? [1, 0.35, 0.35] : null;
  const swell = e.fuse > 0 ? 1 + Math.min(1, e.fuse / 1.5) * 0.3 + Math.sin(e.fuse * 30) * 0.03 : 1, white = e.fuse > 0 && Math.floor(e.fuse * 8) % 2;
  for (const part of md.parts) {
    let r = MAT.id();
    switch (part.a) {
      case 'legA': r = MAT.rx(sw); break; case 'legB': r = MAT.rx(-sw); break;
      case 'armA': r = MAT.rx(e.type === 'shambler' ? -1.2 + sw * 0.4 + (e.swing ? -0.6 : 0) : -sw + (e.swing ? -1.4 : 0)); break;
      case 'armB': r = MAT.rx(e.type === 'shambler' ? -1.2 - sw * 0.4 + (e.swing ? -0.6 : 0) : sw); break;
      case 'aimA': r = e.aim ? MAT.chain(MAT.rx(-1.5), MAT.rz(0.2)) : MAT.rx(sw); break; case 'aimB': r = e.aim ? MAT.chain(MAT.rx(-1.5), MAT.rz(-0.4)) : MAT.rx(-sw); break;
      case 'head': r = MAT.rx(Math.sin(e.t * 0.7) * 0.15); break; case 'headH': r = MAT.rx(0.35); break; case 'hunch': r = MAT.rx(0.18); break;
      case 'swell': r = MAT.s(swell, swell, swell); break; case 'bob': r = MAT.t(0, Math.sin(e.t * 2) * 1.5, 0); if (e.mouth) r = MAT.mul(r, MAT.s(1.1, 1.1, 1.1)); break;
      case 'tentA': r = MAT.rx(Math.sin(e.t * 4) * 0.4); break; case 'tentB': r = MAT.rx(Math.cos(e.t * 4) * 0.4); break;
    }
    const mm = MAT.chain(base, MAT.t(part.p[0], part.p[1], part.p[2]), r);
    const col = white ? [1, 1, 1] : flash ? [part.col[0] * flash[0] + 0.3, part.col[1] * flash[1], part.col[2] * flash[2]] : part.col;
    const b = part.b; bt.box(mm, b[0], b[1], b[2], b[3], b[4], b[5], col, part.glow ? [2, 0] : L);
  }
}
