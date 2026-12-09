/* ============================================================
   BLUUCRAFT CORE: math, noise, blocks, items, recipes, textures
   ============================================================ */
'use strict';
const CS = 16, CH = 96;               // chunk size and world height
const DIM_OVER = 0, DIM_EMBER = 1, DIM_VOID = 2;
const DIM_NAMES = ['Overworld', 'Emberdeep', 'Void Isles'];

/* ---------- tiny math ---------- */
const M4 = {
  persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; },
  view(x, y, z, yaw, pitch) {   // camera at (x,y,z) looking along yaw (around y) and pitch
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // forward f = (-sin(yaw)cos(p), sin(p), -cos(yaw)cos(p)); right r = (cos yaw, 0, -sin yaw); up u = r x f
    const fx = -sy * cp, fy = sp, fz = -cy * cp, rx = cy, ry = 0, rz = -sy;
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
    const o = new Float32Array(16);
    o[0] = rx; o[4] = ry; o[8] = rz; o[12] = -(rx * x + ry * y + rz * z);
    o[1] = ux; o[5] = uy; o[9] = uz; o[13] = -(ux * x + uy * y + uz * z);
    o[2] = -fx; o[6] = -fy; o[10] = -fz; o[14] = (fx * x + fy * y + fz * z);
    o[15] = 1; return o;
  },
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

/* ---------- seeded random + simplex noise ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; s ^= s >>> 12; return (s >>> 0) / 4294967296; }; }
function hash3(x, y, z, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
class Noise {
  constructor(seed) {
    const r = rng(seed), p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
    this.p = new Uint8Array(512); for (let i = 0; i < 512; i++) this.p[i] = p[i & 255];
  }
  n2(x, y) {
    const F2 = 0.3660254, G2 = 0.2113249, p = this.p;
    const s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G2;
    const x0 = x - (i - t), y0 = y - (j - t), i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    const g = (h, a, b) => { h &= 7; const u = h < 4 ? a : b, v = h < 4 ? b : a; return ((h & 1) ? -u : u) + ((h & 2) ? -2 * v : 2 * v); };
    let n = 0, q;
    q = 0.5 - x0 * x0 - y0 * y0; if (q > 0) { q *= q; n += q * q * g(p[ii + p[jj]], x0, y0); }
    q = 0.5 - x1 * x1 - y1 * y1; if (q > 0) { q *= q; n += q * q * g(p[ii + i1 + p[jj + j1]], x1, y1); }
    q = 0.5 - x2 * x2 - y2 * y2; if (q > 0) { q *= q; n += q * q * g(p[ii + 1 + p[jj + 1]], x2, y2); }
    return 40 * n;
  }
  n3(x, y, z) {
    const F3 = 1 / 3, G3 = 1 / 6, p = this.p;
    const s = (x + y + z) * F3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s), t = (i + j + k) * G3;
    const x0 = x - (i - t), y0 = y - (j - t), z0 = z - (k - t);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
    else { if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } }
    const G = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
    const ii = i & 255, jj = j & 255, kk = k & 255;
    const c = (h, a, b, d) => { const g = G[h % 12]; return g[0] * a + g[1] * b + g[2] * d; };
    let n = 0;
    const pts = [[x0, y0, z0, 0, 0, 0], [x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, i1, j1, k1], [x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, i2, j2, k2], [x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3, 1, 1, 1]];
    for (const q of pts) { let tt = 0.6 - q[0] * q[0] - q[1] * q[1] - q[2] * q[2]; if (tt > 0) { tt *= tt; n += tt * tt * c(p[ii + q[3] + p[jj + q[4] + p[kk + q[5]]]], q[0], q[1], q[2]); } }
    return 32 * n;
  }
  fbm2(x, y, oct, lac, gain) { let a = 1, f = 1, s = 0, t = 0; for (let i = 0; i < oct; i++) { s += a * this.n2(x * f, y * f); t += a; a *= gain || 0.5; f *= lac || 2; } return s / t; }
}

/* ---------- blocks ----------
   kind: 'cube' solid block, 'leaves', 'glass', 'liquid', 'cross' (plants), 'torch', 'flat' (dust, plates), 'lever', 'button', 'portal', 'slabx' (piston head) */
const B = {}, BLOCKS = [];
function blk(id, key, name, o) {
  const b = Object.assign({ id, key, name, kind: 'cube', solid: true, opaque: true, hard: 1, tool: null, tier: 0, light: 0, drop: id, tex: key, xp: 0 }, o);
  if (typeof b.tex === 'string') b.tex = { all: b.tex };
  BLOCKS[id] = b; B[key] = id; return b;
}
blk(0, 'air', 'Air', { solid: false, opaque: false, kind: 'air', drop: 0 });
blk(1, 'grass', 'Grass Block', { tex: { top: 'grass_top', bottom: 'dirt', side: 'grass_side' }, hard: 0.9, tool: 'shovel', drop: 2 });
blk(2, 'dirt', 'Dirt', { hard: 0.75, tool: 'shovel' });
blk(3, 'stone', 'Stone', { hard: 2.2, tool: 'pick', tier: 1, drop: 4 });
blk(4, 'cobble', 'Cobblestone', { hard: 2.6, tool: 'pick', tier: 1 });
blk(5, 'bedrock', 'Bedrock', { hard: -1 });
blk(6, 'sand', 'Sand', { hard: 0.75, tool: 'shovel' });
blk(7, 'sandstone', 'Sandstone', { tex: { top: 'sandstone_top', bottom: 'sandstone_top', side: 'sandstone' }, hard: 1.6, tool: 'pick', tier: 1 });
blk(8, 'snowgrass', 'Snowy Grass', { tex: { top: 'snow', bottom: 'dirt', side: 'snowgrass_side' }, hard: 0.9, tool: 'shovel', drop: 2 });
blk(9, 'ice', 'Ice', { kind: 'glass', opaque: false, hard: 0.6, tool: 'pick', drop: 0, trans: true });
blk(10, 'snow', 'Snow Block', { hard: 0.4, tool: 'shovel' });
blk(11, 'terra', 'Terracotta', { hard: 2, tool: 'pick', tier: 1 });
blk(12, 'terra_orange', 'Orange Terracotta', { hard: 2, tool: 'pick', tier: 1 });
blk(13, 'terra_red', 'Red Terracotta', { hard: 2, tool: 'pick', tier: 1 });
blk(14, 'terra_yellow', 'Yellow Terracotta', { hard: 2, tool: 'pick', tier: 1 });
blk(15, 'terra_brown', 'Brown Terracotta', { hard: 2, tool: 'pick', tier: 1 });
blk(16, 'terra_white', 'White Terracotta', { hard: 2, tool: 'pick', tier: 1 });
blk(17, 'log_oak', 'Oak Log', { tex: { top: 'log_oak_top', bottom: 'log_oak_top', side: 'log_oak' }, hard: 2.4, tool: 'axe' });
blk(18, 'log_birch', 'Birch Log', { tex: { top: 'log_birch_top', bottom: 'log_birch_top', side: 'log_birch' }, hard: 2.4, tool: 'axe' });
blk(19, 'log_spruce', 'Spruce Log', { tex: { top: 'log_spruce_top', bottom: 'log_spruce_top', side: 'log_spruce' }, hard: 2.4, tool: 'axe' });
blk(20, 'planks_oak', 'Oak Planks', { hard: 2, tool: 'axe' });
blk(21, 'planks_birch', 'Birch Planks', { hard: 2, tool: 'axe' });
blk(22, 'planks_spruce', 'Spruce Planks', { hard: 2, tool: 'axe' });
blk(23, 'leaves_oak', 'Oak Leaves', { kind: 'leaves', opaque: false, hard: 0.3, drop: 0 });
blk(24, 'leaves_birch', 'Birch Leaves', { kind: 'leaves', opaque: false, hard: 0.3, drop: 0 });
blk(25, 'leaves_spruce', 'Spruce Leaves', { kind: 'leaves', opaque: false, hard: 0.3, drop: 0 });
blk(26, 'glass', 'Glass', { kind: 'glass', opaque: false, hard: 0.45, drop: 0 });
blk(27, 'bricks', 'Bricks', { hard: 3, tool: 'pick', tier: 1 });
blk(28, 'ore_coal', 'Coal Ore', { tex: 'ore_coal', hard: 3, tool: 'pick', tier: 1, drop: 257, xp: 1 });
blk(29, 'ore_iron', 'Iron Ore', { hard: 3.2, tool: 'pick', tier: 2 });
blk(30, 'ore_gold', 'Gold Ore', { hard: 3.2, tool: 'pick', tier: 3 });
blk(31, 'ore_diamond', 'Diamond Ore', { hard: 3.5, tool: 'pick', tier: 3, drop: 260, xp: 5 });
blk(32, 'obsidian', 'Obsidian', { hard: 18, tool: 'pick', tier: 3 });
blk(33, 'cinderrock', 'Cinderrock', { hard: 0.6, tool: 'pick', tier: 1 });
blk(34, 'ashsand', 'Ashsand', { hard: 0.75, tool: 'shovel', slow: 0.45 });
blk(35, 'glowshard', 'Glowshard', { hard: 0.5, light: 15 });
blk(36, 'voidstone', 'Voidstone', { hard: 3, tool: 'pick', tier: 1 });
blk(37, 'craft_table', 'Crafting Table', { tex: { top: 'craft_top', bottom: 'planks_oak', side: 'craft_side' }, hard: 2.5, tool: 'axe', use: 'craft' });
blk(38, 'furnace', 'Furnace', { tex: { top: 'furnace_top', bottom: 'furnace_top', side: 'furnace_side', front: 'furnace_front' }, hard: 3.5, tool: 'pick', tier: 1, use: 'furnace', facing: true });
blk(39, 'furnace_lit', 'Lit Furnace', { tex: { top: 'furnace_top', bottom: 'furnace_top', side: 'furnace_side', front: 'furnace_front_lit' }, hard: 3.5, tool: 'pick', tier: 1, use: 'furnace', facing: true, light: 13, drop: 38 });
blk(40, 'chest', 'Chest', { tex: { top: 'chest_top', bottom: 'chest_top', side: 'chest_side', front: 'chest_front' }, hard: 2.5, tool: 'axe', use: 'chest', facing: true });
blk(41, 'enchant', 'Enchanting Table', { tex: { top: 'enchant_top', bottom: 'obsidian', side: 'enchant_side' }, hard: 5, tool: 'pick', tier: 1, use: 'enchant', light: 7 });
blk(42, 'tnt', 'TNT', { tex: { top: 'tnt_top', bottom: 'tnt_bottom', side: 'tnt_side' }, hard: 0.05 });
blk(43, 'sparkdust', 'Sparkdust', { kind: 'flat', solid: false, opaque: false, hard: 0.05, drop: 272 });
blk(44, 'lamp', 'Spark Lamp', { hard: 0.6 });
blk(45, 'lamp_on', 'Spark Lamp (on)', { hard: 0.6, light: 15, drop: 44 });
blk(46, 'piston', 'Piston', { tex: { top: 'piston_side', bottom: 'piston_side', side: 'piston_side', front: 'piston_front', back: 'piston_back' }, hard: 1.5, tool: 'pick', facing6: true });
blk(47, 'piston_sticky', 'Sticky Piston', { tex: { top: 'piston_side', bottom: 'piston_side', side: 'piston_side', front: 'piston_front_sticky', back: 'piston_back' }, hard: 1.5, tool: 'pick', facing6: true });
blk(48, 'piston_head', 'Piston Head', { kind: 'head', opaque: false, hard: 1.5, drop: 0, tex: { all: 'piston_front' } });
blk(49, 'noteblock', 'Note Block', { hard: 0.8, tool: 'axe' });
blk(50, 'portal_ember', 'Ember Portal', { kind: 'portal', solid: false, opaque: false, hard: -1, light: 11, drop: 0, trans: true });
blk(51, 'portal_void', 'Void Portal', { kind: 'voidportal', solid: false, opaque: false, hard: -1, light: 15, drop: 0 });
blk(52, 'rift_frame', 'Rift Frame', { tex: { top: 'rift_top', bottom: 'voidstone', side: 'rift_side' }, hard: -1, light: 1 });
blk(53, 'rift_frame_eye', 'Rift Frame (eye)', { tex: { top: 'rift_top_eye', bottom: 'voidstone', side: 'rift_side' }, hard: -1, light: 4, drop: 52 });
blk(54, 'water', 'Water', { kind: 'liquid', solid: false, opaque: false, hard: -1, drop: 0, trans: true });
blk(55, 'lava', 'Lava', { kind: 'liquid', solid: false, opaque: false, hard: -1, drop: 0, light: 15 });
blk(56, 'torch', 'Torch', { kind: 'torch', solid: false, opaque: false, hard: 0.01, light: 14 });
blk(57, 'spark_torch', 'Spark Torch', { kind: 'torch', solid: false, opaque: false, hard: 0.01, light: 7, power: true });
blk(58, 'lever', 'Lever', { kind: 'lever', solid: false, opaque: false, hard: 0.4, use: 'lever' });
blk(59, 'button', 'Stone Button', { kind: 'button', solid: false, opaque: false, hard: 0.4, use: 'button' });
blk(60, 'plate', 'Pressure Plate', { kind: 'plate', solid: false, opaque: false, hard: 0.4, tex: 'stone' });
blk(61, 'tallgrass', 'Tall Grass', { kind: 'cross', solid: false, opaque: false, hard: 0.01, drop: 0, replace: true });
blk(62, 'flower_red', 'Red Flower', { kind: 'cross', solid: false, opaque: false, hard: 0.01 });
blk(63, 'flower_yellow', 'Yellow Flower', { kind: 'cross', solid: false, opaque: false, hard: 0.01 });
blk(64, 'deadbush', 'Dead Bush', { kind: 'cross', solid: false, opaque: false, hard: 0.01, drop: 256, replace: true });
blk(65, 'cactus', 'Cactus', { kind: 'cactus', opaque: false, tex: { top: 'cactus_top', bottom: 'cactus_top', side: 'cactus_side' }, hard: 0.4, hurt: 1 });
blk(66, 'gravel', 'Gravel', { hard: 0.9, tool: 'shovel' });
blk(67, 'ore_spark', 'Spark Ore', { hard: 3.2, tool: 'pick', tier: 2, drop: 272, xp: 2, count: [3, 5] });
blk(68, 'wool', 'Wool', { hard: 0.8 });
blk(69, 'stonebricks', 'Stone Bricks', { hard: 2.4, tool: 'pick', tier: 1 });
blk(70, 'iron_block', 'Block of Iron', { hard: 5, tool: 'pick', tier: 2 });
blk(71, 'gold_block', 'Block of Gold', { hard: 4, tool: 'pick', tier: 3 });
blk(72, 'diamond_block', 'Block of Diamond', { hard: 6, tool: 'pick', tier: 3 });
blk(73, 'snow_layer', 'Snow', { kind: 'cross', solid: false, opaque: false, hard: 0.1, drop: 0, replace: true, tex: 'snow' });
// blocks added with structures and new recipes
const LOOT_TEX = { top: 'chest_top', bottom: 'chest_top', side: 'chest_front' };
blk(74, 'chest_loot', 'Chest', { tex: LOOT_TEX, hard: 2.5, tool: 'axe', use: 'chest', drop: 40, loot: 'common' });
blk(75, 'mossy_cobble', 'Mossy Cobblestone', { hard: 2.6, tool: 'pick', tier: 1 });
blk(76, 'cracked_bricks', 'Cracked Stone Bricks', { hard: 2.4, tool: 'pick', tier: 1 });
blk(77, 'bookshelf', 'Bookshelf', { tex: { top: 'planks_oak', bottom: 'planks_oak', side: 'bookshelf' }, hard: 1.5, tool: 'axe' });
blk(78, 'hay', 'Hay Bale', { tex: { top: 'hay_top', bottom: 'hay_top', side: 'hay_side' }, hard: 0.5 });
blk(79, 'lantern', 'Lantern Block', { hard: 1.2, tool: 'pick', light: 15 });
blk(80, 'smooth_stone', 'Smooth Stone', { hard: 2.4, tool: 'pick', tier: 1 });
blk(81, 'cut_sandstone', 'Cut Sandstone', { tex: { top: 'sandstone_top', bottom: 'sandstone_top', side: 'cut_sandstone' }, hard: 1.6, tool: 'pick', tier: 1 });
blk(82, 'wool_red', 'Red Wool', { hard: 0.8 });
blk(83, 'wool_yellow', 'Yellow Wool', { hard: 0.8 });
blk(84, 'wool_orange', 'Orange Wool', { hard: 0.8 });
blk(85, 'wool_black', 'Black Wool', { hard: 0.8 });
blk(86, 'wool_green', 'Green Wool', { hard: 0.8 });
blk(87, 'wool_pink', 'Pink Wool', { hard: 0.8 });
blk(88, 'cobweb', 'Cobweb', { kind: 'cross', solid: false, opaque: false, hard: 2, tool: 'sword', drop: 275 });
blk(89, 'coal_block', 'Block of Coal', { hard: 3, tool: 'pick', tier: 1 });
blk(90, 'ember_bricks', 'Ember Bricks', { hard: 2.5, tool: 'pick', tier: 1 });
blk(91, 'void_bricks', 'Void Bricks', { hard: 3, tool: 'pick', tier: 1 });
blk(92, 'mossy_bricks', 'Mossy Stone Bricks', { hard: 2.4, tool: 'pick', tier: 1 });
blk(93, 'chest_loot_rare', 'Chest', { tex: LOOT_TEX, hard: 2.5, tool: 'axe', use: 'chest', drop: 40, loot: 'rare' });
blk(94, 'chest_loot_epic', 'Chest', { tex: LOOT_TEX, hard: 2.5, tool: 'axe', use: 'chest', drop: 40, loot: 'epic' });
blk(95, 'wheat_crop', 'Wheat Crops', { kind: 'cross', solid: false, opaque: false, hard: 0.01, drop: 287, count: [1, 3] });
const isSolid = (id) => BLOCKS[id] ? BLOCKS[id].solid : false;
const isOpaque = (id) => BLOCKS[id] ? BLOCKS[id].opaque : false;

/* ---------- items (ids >= 256) ---------- */
const ITEMS = [], I = {};
function item(id, key, name, o) { const it = Object.assign({ id, key, name, stack: 64, icon: key }, o); ITEMS[id] = it; I[key] = id; return it; }
item(256, 'stick', 'Stick');
item(257, 'coal', 'Coal', { fuel: 80 });
item(258, 'iron', 'Iron Ingot');
item(259, 'gold', 'Gold Ingot');
item(260, 'diamond', 'Diamond');
item(261, 'striker', 'Spark Striker', { stack: 1, dur: 64 });
item(262, 'flint', 'Flint');
item(263, 'ham', 'Raw Ham', { food: 3 });
item(264, 'ham_cooked', 'Cooked Ham', { food: 8 });
item(265, 'mutton', 'Raw Mutton', { food: 2 });
item(266, 'mutton_cooked', 'Cooked Mutton', { food: 6 });
item(267, 'bone', 'Bone');
item(268, 'arrow', 'Arrow');
item(269, 'goo', 'Shambler Goo');
item(270, 'ember_pearl', 'Ember Pearl', { stack: 16 });
item(271, 'void_eye', 'Void Eye', { stack: 16 });
item(272, 'spark', 'Sparkdust', { place: 43 });
item(273, 'apple', 'Apple', { food: 4 });
item(274, 'powder', 'Blast Powder');
item(275, 'string', 'String');
item(276, 'bow', 'Bow', { stack: 1, dur: 240, bow: true });
item(277, 'dye_red', 'Red Dye'); item(278, 'dye_yellow', 'Yellow Dye'); item(279, 'dye_black', 'Black Dye'); item(280, 'dye_green', 'Green Dye');
item(281, 'bonemeal', 'Bone Meal'); item(282, 'dye_orange', 'Orange Dye'); item(283, 'dye_pink', 'Pink Dye');
item(284, 'golden_apple', 'Golden Apple', { food: 10, heal: 8 });
item(285, 'ember_brick', 'Ember Brick');
item(286, 'bread', 'Bread', { food: 5 });
item(287, 'wheat', 'Wheat');
const MATS = ['wood', 'stone', 'iron', 'diamond'], MAT_NAMES = ['Wooden', 'Stone', 'Iron', 'Diamond'];
const TOOLS = ['pick', 'axe', 'shovel', 'sword'], TOOL_NAMES = ['Pickaxe', 'Axe', 'Shovel', 'Sword'];
const DUR = [60, 132, 251, 1562], SPEED = [2, 4, 6, 8], SWORD_DMG = [4, 5, 6, 7], AXE_DMG = [3, 4, 5, 6];
MATS.forEach((m, mi) => TOOLS.forEach((t, ti) => item(300 + mi * 4 + ti, m + '_' + t, MAT_NAMES[mi] + ' ' + TOOL_NAMES[ti], { stack: 1, tool: t, tier: mi + 1, dur: DUR[mi], speed: SPEED[mi], dmg: t === 'sword' ? SWORD_DMG[mi] : t === 'axe' ? AXE_DMG[mi] : mi + 2, icon: 'tool_' + t + '_' + m })));
const isBlockItem = (id) => id > 0 && id < 256 && BLOCKS[id];
const nameOf = (id) => id < 256 ? (BLOCKS[id] ? BLOCKS[id].name : '?') : (ITEMS[id] ? ITEMS[id].name : '?');
const stackOf = (id) => id < 256 ? 64 : (ITEMS[id] ? ITEMS[id].stack : 64);
const FUEL = { 89: 800, 78: 20, 77: 15, 276: 15, 257: 80, 20: 15, 21: 15, 22: 15, 17: 15, 18: 15, 19: 15, 256: 5, 37: 15, 40: 15, 49: 15 };
const SMELT = { 3: 80, 69: 76, 33: 285, 65: 280, 29: 258, 30: 259, 6: 26, 4: 3, 263: 264, 265: 266, 17: 257, 18: 257, 19: 257, 65: 0, 7: 0 };
delete SMELT[7];

/* ---------- recipes ----------
   shaped: pattern rows + key map. 'P' accepts any planks, 'L' any log. Shapeless: list. */
const RECIPES = [];
function shaped(pat, key, out, n) { RECIPES.push({ pat, key, out, n: n || 1 }); }
function shapeless(list, out, n) { RECIPES.push({ list, out, n: n || 1 }); }
const PLANKS = [20, 21, 22], LOGS = [17, 18, 19];
shapeless([17], 20, 4); shapeless([18], 21, 4); shapeless([19], 22, 4);
shaped(['P', 'P'], { P: 'planks' }, 256, 4);
shaped(['PP', 'PP'], { P: 'planks' }, 37);
shaped(['CCC', 'C C', 'CCC'], { C: 4 }, 38);
shaped(['PPP', 'P P', 'PPP'], { P: 'planks' }, 40);
shaped(['C', 'S'], { C: 257, S: 256 }, 56, 4);
shaped(['R', 'S'], { R: 272, S: 256 }, 57);
shaped(['S', 'C'], { S: 256, C: 4 }, 58);
shaped(['T'], { T: 3 }, 59);
shaped(['TT'], { T: 3 }, 60);
shaped(['PPP', 'CIC', 'CRC'], { P: 'planks', C: 4, I: 258, R: 272 }, 46);
shaped(['G', 'P'], { G: 269, P: 46 }, 47);
shaped([' R ', 'RGR', ' R '], { R: 272, G: 35 }, 44);
shaped(['PPP', 'PRP', 'PPP'], { P: 'planks', R: 272 }, 49);
shaped(['XSX', 'SXS', 'XSX'], { X: 274, S: 6 }, 42);
shaped([' D ', 'DOD', 'OOO'], { D: 260, O: 32 }, 41);
shaped(['SS', 'SS'], { S: 3 }, 69, 4);
shaped(['SGS', 'OOO'], { S: 69, G: 35, O: 32 }, 52, 2);
shaped(['TT', 'TT'], { T: 11 }, 27, 4);
shaped(['III', 'III', 'III'], { I: 258 }, 70); shaped(['III', 'III', 'III'], { I: 259 }, 71); shaped(['III', 'III', 'III'], { I: 260 }, 72);
shapeless([70], 258, 9); shapeless([71], 259, 9); shapeless([72], 260, 9);
shapeless([258, 262], 261);
shapeless([270, 272], 271);
shaped(['WW', 'WW'], { W: 68 }, 68, 1);
RECIPES.pop();
const MAT_KEYS = ['planks', 4, 258, 260];
MATS.forEach((m, mi) => {
  const M = MAT_KEYS[mi], base = 300 + mi * 4;
  shaped(['MMM', ' S ', ' S '], { M, S: 256 }, base + 0);
  shaped(['MM', 'MS', ' S'], { M, S: 256 }, base + 1);
  shaped(['M', 'S', 'S'], { M, S: 256 }, base + 2);
  shaped(['M', 'M', 'S'], { M, S: 256 }, base + 3);
});
// new recipes
shaped(['SS', 'SS'], { S: 6 }, 7);                                   // sandstone from sand
shaped(['SS', 'SS'], { S: 7 }, 81, 4);                               // cut sandstone
shapeless([4, 'leaves'], 75); shapeless([69, 'leaves'], 92);         // mossy cobblestone and bricks
shaped(['PPP', 'SSS', 'PPP'], { P: 'planks', S: 256 }, 77);          // bookshelf
shaped([' I ', 'ITI', ' I '], { I: 258, T: 56 }, 79);                // lantern block
shaped(['CCC', 'CCC', 'CCC'], { C: 257 }, 89); shapeless([89], 257, 9);   // coal block
shaped(['BB', 'BB'], { B: 285 }, 90);                                // ember bricks
shaped(['VV', 'VV'], { V: 36 }, 91, 4);                              // void bricks
shaped(['WWW', 'WWW', 'WWW'], { W: 287 }, 78); shapeless([78], 287, 9);   // hay bale
shaped(['WWW'], { W: 287 }, 286);                                    // bread
shaped(['SS', 'SS'], { S: 275 }, 68);                                // wool from string
shaped([' SX', 'S X', ' SX'], { S: 256, X: 275 }, 276);              // bow
shaped(['F', 'S', 'X'], { F: 262, S: 256, X: 275 }, 268, 4);         // arrows
shaped(['GGG', 'GAG', 'GGG'], { G: 259, A: 273 }, 284);              // golden apple
shapeless([62], 277, 2); shapeless([63], 278, 2); shapeless([257], 279, 2); shapeless([267], 281, 3);   // dyes and bone meal
shapeless([277, 278], 282, 2); shapeless([277, 281], 283, 2);
[[277, 82], [278, 83], [282, 84], [279, 85], [280, 86], [283, 87], [281, 68]].forEach(([d, w]) => shapeless(['wool', d], w));   // dye any wool
const WOOLS = [68, 82, 83, 84, 85, 86, 87], LEAVES = [23, 24, 25];
const matches = (want, id) => want === 'planks' ? PLANKS.includes(id) : want === 'logs' ? LOGS.includes(id) : want === 'leaves' ? LEAVES.includes(id) : want === 'wool' ? WOOLS.includes(id) : want === id;
// grid: array of ids (0 empty), w x h
function findRecipe(grid, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1; const items = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = grid[y * w + x]; if (v) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); items.push(v); } }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  for (const r of RECIPES) {
    if (r.list) { if (r.list.length !== items.length) continue; const left = items.slice(); let ok = true; for (const want of r.list) { const k = left.findIndex(v => matches(want, v)); if (k < 0) { ok = false; break; } left.splice(k, 1); } if (ok) return r; continue; }
    const ph = r.pat.length, pw = Math.max(...r.pat.map(s => s.length));
    if (ph !== bh || pw !== bw) continue;
    for (const mir of [false, true]) {
      let ok = true;
      for (let y = 0; y < bh && ok; y++) for (let x = 0; x < bw && ok; x++) {
        const ch = (r.pat[y][mir ? pw - 1 - x : x] || ' '), v = grid[(y0 + y) * w + x0 + x];
        if (ch === ' ') { if (v) ok = false; } else if (!v || !matches(r.key[ch], v)) ok = false;
      }
      if (ok) return r;
    }
  }
  return null;
}
