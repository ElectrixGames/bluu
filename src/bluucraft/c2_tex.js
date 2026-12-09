/* ============================================================
   TEXTURES: every block and item is painted here as 16x16 pixel art (our own designs)
   ============================================================ */
const ATLAS_N = 32, ATLAS_PX = ATLAS_N * 16;
const TEX = { idx: {}, n: 0, canvas: null, ctx: null, img: null, icons: {}, iconPx: {} };
function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function shade(c, k) { return [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)]; }
function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
// a painter for one 16x16 tile
function Painter(seed) {
  const px = new Uint8ClampedArray(16 * 16 * 4), r = rng(seed * 7919 + 13);
  const P = {
    r, px,
    set(x, y, c, a) { if (x < 0 || y < 0 || x > 15 || y > 15) return; const i = (y * 16 + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = a == null ? 255 : a; },
    get(x, y) { const i = (y * 16 + x) * 4; return [px[i], px[i + 1], px[i + 2], px[i + 3]]; },
    fill(c, a) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, c, a); },
    noise(c, amt, a) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, shade(c, 1 + (r() - 0.5) * amt), a); },
    palette(pal, a) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, hex(pal[(r() * pal.length) | 0]), a); },
    speck(c, n, size) { for (let i = 0; i < n; i++) { const x = (r() * 16) | 0, y = (r() * 16) | 0; P.set(x, y, c); if (size > 1 && r() < 0.6) P.set(x + 1, y, c); if (size > 1 && r() < 0.4) P.set(x, y + 1, c); } },
    clusters(cols, n) { for (let i = 0; i < n; i++) { let x = 1 + (r() * 13) | 0, y = 1 + (r() * 13) | 0; const k = 2 + (r() * 3) | 0; for (let j = 0; j < k; j++) { P.set(x, y, hex(cols[(r() * cols.length) | 0])); x += (r() * 3 | 0) - 1; y += (r() * 3 | 0) - 1; } } },
    rect(x0, y0, w, h, c, a) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) P.set(x, y, c, a); },
    frame(c) { for (let i = 0; i < 16; i++) { P.set(i, 0, c); P.set(i, 15, c); P.set(0, i, c); P.set(15, i, c); } },
    clear() { px.fill(0); },
  };
  return P;
}
const TEXDEF = {};
function tex(name, fn) { TEXDEF[name] = fn; }
const stoneBase = (P, c) => { P.palette(c || ['#7d7d7d', '#858585', '#777777', '#8c8c8c', '#717171']); for (let i = 0; i < 9; i++) { const x = (P.r() * 14) | 0, y = (P.r() * 16) | 0, l = 2 + (P.r() * 3) | 0; for (let j = 0; j < l; j++) P.set(x + j, y, hex('#6a6a6a')); } };
const dirtBase = (P) => { P.palette(['#7a5536', '#83603f', '#6e4b2f', '#8a6544', '#755033']); P.speck(hex('#5c3f28'), 10, 1); P.speck(hex('#9a7856'), 6, 1); };
tex('dirt', dirtBase);
tex('grass_top', (P) => { P.palette(['#5c9e39', '#66a83f', '#579634', '#6db146', '#4f8e2f']); P.speck(hex('#7cc254'), 14, 1); P.speck(hex('#477f2a'), 10, 1); });
tex('grass_side', (P) => { dirtBase(P); for (let x = 0; x < 16; x++) { const d = 3 + ((P.r() * 3) | 0); for (let y = 0; y < d; y++) P.set(x, y, hex(['#5c9e39', '#66a83f', '#579634'][(P.r() * 3) | 0])); P.set(x, d, hex('#4a7f2c')); } });
tex('stone', (P) => stoneBase(P));
tex('cobble', (P) => {
  P.fill(hex('#5d5d5d'));
  const pts = []; for (let i = 0; i < 9; i++) pts.push([P.r() * 16, P.r() * 16, 0.85 + P.r() * 0.35]);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let d1 = 99, d2 = 99, k = 1; for (const p of pts) for (const ox of [-16, 0, 16]) for (const oy of [-16, 0, 16]) { const d = Math.hypot(x - p[0] - ox, y - p[1] - oy); if (d < d1) { d2 = d1; d1 = d; k = p[2]; } else if (d < d2) d2 = d; }
    if (d2 - d1 < 1.1) P.set(x, y, hex('#4a4a4a')); else P.set(x, y, shade(hex('#8a8a8a'), k * (1 - d1 * 0.035) + (P.r() - 0.5) * 0.1));
  }
});
tex('bedrock', (P) => P.palette(['#2b2b2b', '#4d4d4d', '#1c1c1c', '#5e5e5e', '#3a3a3a', '#111111']));
tex('sand', (P) => { P.palette(['#e0d39c', '#d8ca8f', '#e6daa6', '#d3c487', '#ddd09a']); P.speck(hex('#c4b479'), 8, 1); });
tex('gravel', (P) => { P.palette(['#857f7b', '#6f6a67', '#9b9590', '#5d5856', '#8e8783']); P.clusters(['#4e4a48', '#a7a19b'], 8); });
tex('sandstone', (P) => { P.palette(['#dccd93', '#d6c68b', '#e0d29b']); for (const y of [0, 5, 10, 15]) for (let x = 0; x < 16; x++) P.set(x, y, hex('#c2b277')); for (let x = 0; x < 16; x += 3) P.set(x, 7, hex('#cfbf84')); });
tex('sandstone_top', (P) => { P.palette(['#e0d29b', '#dccd93', '#e5d8a4']); P.frame(hex('#cdbd82')); });
tex('snow', (P) => { P.palette(['#f4f8fb', '#eaf1f6', '#ffffff', '#e1eaf1']); P.speck(hex('#d3dee8'), 6, 1); });
tex('snowgrass_side', (P) => { dirtBase(P); for (let x = 0; x < 16; x++) { const d = 3 + ((P.r() * 4) | 0); for (let y = 0; y < d; y++) P.set(x, y, hex(['#f4f8fb', '#eaf1f6', '#ffffff'][(P.r() * 3) | 0])); } });
tex('ice', (P) => { P.palette(['#9fc8f2', '#aad0f6', '#94bfeb'], 200); for (let i = 0; i < 4; i++) { let x = (P.r() * 16) | 0, y = (P.r() * 16) | 0; for (let j = 0; j < 6; j++) { P.set(x, y, hex('#d9ecff'), 230); x++; y += P.r() < 0.5 ? 1 : 0; } } });
const terra = (c) => (P) => { const b = hex(c); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, shade(b, 1 + (P.r() - 0.5) * 0.08)); };
tex('terra', terra('#9a5a42')); tex('terra_orange', terra('#a9562a')); tex('terra_red', terra('#8e3b2e')); tex('terra_yellow', terra('#b8853a')); tex('terra_brown', terra('#5a3c2a')); tex('terra_white', terra('#cfb3a5'));
const bark = (c1, c2, c3) => (P) => { for (let x = 0; x < 16; x++) { const base = P.r() < 0.3 ? c2 : c1; for (let y = 0; y < 16; y++) P.set(x, y, shade(hex(base), 1 + (P.r() - 0.5) * 0.15)); } for (let i = 0; i < 10; i++) { const x = (P.r() * 16) | 0, y = (P.r() * 14) | 0; P.set(x, y, hex(c3)); P.set(x, y + 1, hex(c3)); } };
tex('log_oak', bark('#6b5133', '#5a4329', '#3f2f1c'));
tex('log_spruce', bark('#3e2c1a', '#33241500'.slice(0, 7), '#22180e'));
tex('log_birch', (P) => { P.palette(['#e6e3dc', '#dedad1', '#efece6']); for (let i = 0; i < 12; i++) { const x = (P.r() * 14) | 0, y = (P.r() * 16) | 0, l = 1 + (P.r() * 3) | 0; for (let j = 0; j < l; j++) P.set(x + j, y, hex('#2b2b28')); } });
const rings = (c1, c2, bk) => (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); P.set(x, y, d > 6.5 ? hex(bk) : (Math.floor(d) % 2 ? hex(c1) : hex(c2))); } };
tex('log_oak_top', rings('#b0894f', '#9c7843', '#5a4329')); tex('log_birch_top', rings('#d9c48e', '#c7b07a', '#e6e3dc')); tex('log_spruce_top', rings('#8a6a42', '#795c39', '#3e2c1a'));
const planks = (c) => (P) => { const b = hex(c); for (let y = 0; y < 16; y++) { const row = y >> 2, off = (row * 5) % 16; for (let x = 0; x < 16; x++) { let k = 1 + (P.r() - 0.5) * 0.1 + ((x + off) % 16 < 1 ? -0.2 : 0); if (y % 4 === 3) k = 0.72; P.set(x, y, shade(b, k)); } } };
tex('planks_oak', planks('#a8844f')); tex('planks_birch', planks('#d4c38c')); tex('planks_spruce', planks('#6f5233'));
const leaves = (pal, holes) => (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (P.r() < holes) P.set(x, y, [0, 0, 0], 0); else P.set(x, y, hex(pal[(P.r() * pal.length) | 0])); } };
tex('leaves_oak', leaves(['#3d7a26', '#4a8a2e', '#356c21', '#57993a'], 0.16));
tex('leaves_birch', leaves(['#6a9a3e', '#7aab4a', '#5d8b35', '#86b555'], 0.16));
tex('leaves_spruce', leaves(['#2e5a34', '#386640', '#26502c', '#41704a'], 0.12));
tex('glass', (P) => { P.clear(); P.frame(hex('#dff4ff')); for (let i = 1; i < 15; i++) { P.set(i, 1, hex('#bfe7fa'), 160); } for (let i = 0; i < 4; i++) P.set(4 + i, 3 + i, hex('#ffffff'), 200); for (let i = 0; i < 2; i++) P.set(9 + i, 3 + i, hex('#ffffff'), 180); });
tex('bricks', (P) => { P.fill(hex('#9a9089')); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const row = y >> 2, off = row % 2 ? 4 : 0; if (y % 4 === 3 || (x + off) % 8 === 7) continue; P.set(x, y, shade(hex('#9c4a37'), 1 + (P.r() - 0.5) * 0.18)); } });
const ore = (cols) => (P) => { stoneBase(P); P.clusters(cols, 5); };
tex('ore_coal', ore(['#1d1d1d', '#2d2d2d', '#111111']));
tex('ore_iron', ore(['#d8af93', '#c49378', '#e6c3aa']));
tex('ore_gold', ore(['#fcee4b', '#e8c62f', '#fff58e']));
tex('ore_diamond', ore(['#5decf5', '#3ac7d6', '#a7fbff']));
tex('ore_spark', ore(['#ff2b2b', '#d10f0f', '#ff7a7a']));
tex('obsidian', (P) => { P.palette(['#14101e', '#1d1629', '#0e0b15', '#251c36']); P.speck(hex('#3c2c5c'), 8, 2); P.speck(hex('#5d3f8f'), 3, 1); });
tex('cinderrock', (P) => { P.palette(['#6e2727', '#7c2d2d', '#5f2020', '#873636', '#661f24']); P.speck(hex('#4a1515'), 12, 2); });
tex('ashsand', (P) => { P.palette(['#4f3b30', '#5a4537', '#45332a', '#634c3d']); for (let i = 0; i < 5; i++) { const x = (P.r() * 13) | 0, y = (P.r() * 13) | 0; P.set(x, y, hex('#2e221b')); P.set(x + 1, y + 1, hex('#2e221b')); P.set(x + 2, y, hex('#2e221b')); } });
tex('glowshard', (P) => { P.palette(['#f2c24e', '#e7a93c', '#ffd97a', '#c98a2e']); for (let i = 0; i < 16; i += 4) for (let j = 0; j < 16; j++) P.set((i + (j >> 2)) % 16, j, hex('#8a5a22')); P.speck(hex('#fff3c4'), 10, 1); });
tex('voidstone', (P) => { P.palette(['#d6cfe3', '#cbc3db', '#ded8ea', '#c2bad3']); for (let i = 0; i < 7; i++) { const x = (P.r() * 14) | 0, y = (P.r() * 14) | 0; P.set(x, y, hex('#a89ebd')); P.set(x + 1, y, hex('#b5abc9')); P.set(x, y + 1, hex('#b5abc9')); } });
tex('craft_top', (P) => { planks('#a8844f')(P); P.frame(hex('#5a4329')); for (let i = 2; i < 14; i++) { P.set(i, 7, hex('#5a4329')); P.set(7, i, hex('#5a4329')); } P.rect(3, 3, 3, 3, hex('#7a7a7a')); P.rect(10, 10, 3, 2, hex('#c7c7c7')); });
tex('craft_side', (P) => { planks('#a8844f')(P); P.rect(0, 0, 16, 3, hex('#7a5a33')); P.rect(3, 6, 1, 7, hex('#4d3820')); P.rect(2, 5, 4, 2, hex('#9a9a9a')); P.rect(10, 6, 1, 7, hex('#4d3820')); P.rect(9, 5, 3, 3, hex('#b5b5b5')); });
tex('furnace_side', (P) => { P.palette(['#7a7a7a', '#727272', '#828282']); P.frame(hex('#5c5c5c')); });
tex('furnace_top', (P) => { P.palette(['#6c6c6c', '#747474', '#666666']); P.frame(hex('#555555')); });
tex('furnace_front', (P) => { TEXDEF.furnace_side(P); P.rect(4, 8, 8, 5, hex('#1a1a1a')); P.rect(4, 4, 8, 2, hex('#5a5a5a')); });
tex('furnace_front_lit', (P) => { TEXDEF.furnace_side(P); P.rect(4, 8, 8, 5, hex('#2a1208')); for (let x = 4; x < 12; x++) { const h = 1 + (P.r() * 4) | 0; for (let y = 0; y < h; y++) P.set(x, 12 - y, hex(y > 2 ? '#ffe680' : y > 0 ? '#ff9a2e' : '#d9481a')); } P.rect(4, 4, 8, 2, hex('#5a5a5a')); });
tex('chest_side', (P) => { planks('#9a6b35')(P); P.frame(hex('#4a3015')); P.rect(0, 6, 16, 1, hex('#4a3015')); });
tex('chest_top', (P) => { planks('#9a6b35')(P); P.frame(hex('#4a3015')); });
tex('chest_front', (P) => { TEXDEF.chest_side(P); P.rect(7, 5, 2, 4, hex('#c9c9c9')); P.set(7, 8, hex('#7a7a7a')); P.set(8, 8, hex('#7a7a7a')); });
tex('enchant_top', (P) => { P.palette(['#8c1f2f', '#9a2436', '#7d1a28']); P.frame(hex('#2a1f3d')); P.rect(6, 5, 4, 6, hex('#e8e0c8')); P.rect(7, 5, 1, 6, hex('#b8ad8f')); P.set(2, 2, hex('#4bd2e0')); P.set(13, 2, hex('#4bd2e0')); P.set(2, 13, hex('#4bd2e0')); P.set(13, 13, hex('#4bd2e0')); });
tex('enchant_side', (P) => { TEXDEF.obsidian(P); P.rect(0, 0, 16, 4, hex('#8c1f2f')); for (let x = 0; x < 16; x += 2) P.set(x, 4, hex('#6c1724')); });
tex('tnt_side', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, shade(hex(x % 4 === 3 ? '#a3261c' : '#cc3a2a'), 1 + (P.r() - 0.5) * 0.1)); P.rect(0, 5, 16, 6, hex('#ece6d8')); const T = [[1, 6], [2, 6], [3, 6], [2, 7], [2, 8], [2, 9], [6, 6], [6, 7], [6, 8], [6, 9], [7, 7], [8, 8], [9, 6], [9, 7], [9, 8], [9, 9], [12, 6], [13, 6], [14, 6], [13, 7], [13, 8], [13, 9]]; for (const [x, y] of T) P.set(x, y, hex('#1a1a1a')); });
tex('tnt_top', (P) => { P.palette(['#cc3a2a', '#b83224']); P.rect(6, 6, 4, 4, hex('#ece6d8')); P.rect(7, 7, 2, 2, hex('#2a2a2a')); });
tex('tnt_bottom', (P) => { P.palette(['#cc3a2a', '#b83224']); });
tex('sparkdust', (P) => { P.clear(); for (let i = 0; i < 16; i++) { if (P.r() < 0.85) P.set(i, 7, [235, 235, 235]); if (P.r() < 0.85) P.set(i, 8, [200, 200, 200]); if (P.r() < 0.85) P.set(7, i, [235, 235, 235]); if (P.r() < 0.85) P.set(8, i, [200, 200, 200]); } for (let i = 0; i < 10; i++) P.set(5 + (P.r() * 6) | 0, 5 + (P.r() * 6) | 0, [255, 255, 255]); });
tex('lamp', (P) => { P.fill(hex('#4a2f1c')); for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) if (x % 5 && y % 5) P.set(x, y, shade(hex('#7a5a3a'), 1 + (P.r() - 0.5) * 0.2)); });
tex('lamp_on', (P) => { P.fill(hex('#6a4a2a')); for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) if (x % 5 && y % 5) P.set(x, y, mixc(hex('#fff1b8'), hex('#ffc85a'), P.r())); });
tex('piston_side', (P) => { stoneBase(P, ['#7a7a7a', '#727272', '#828282']); P.rect(0, 0, 16, 4, hex('#a8844f')); P.rect(0, 3, 16, 1, hex('#6b5133')); });
tex('piston_front', (P) => { planks('#a8844f')(P); P.frame(hex('#6b5133')); });
tex('piston_front_sticky', (P) => { TEXDEF.piston_front(P); for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) if (P.r() < 0.85) P.set(x, y, hex(['#6fcf5a', '#5bb84a', '#86e070'][(P.r() * 3) | 0])); });
tex('piston_back', (P) => { stoneBase(P, ['#7a7a7a', '#727272', '#828282']); P.rect(6, 6, 4, 4, hex('#3a3a3a')); });
tex('noteblock', (P) => { planks('#8a5a35')(P); P.frame(hex('#4a3015')); P.rect(9, 3, 1, 8, hex('#2a1a0a')); P.rect(6, 9, 4, 3, hex('#2a1a0a')); P.rect(10, 3, 2, 2, hex('#2a1a0a')); });
tex('portal_ember', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = Math.sin(x * 0.8 + y * 0.4) + Math.cos(y * 0.9 - x * 0.3); P.set(x, y, mixc(hex('#5a1aa8'), hex('#c06bff'), (v + 2) / 4), 190); } });
tex('portal_void', (P) => { P.fill(hex('#06040c')); for (let i = 0; i < 14; i++) P.set((P.r() * 16) | 0, (P.r() * 16) | 0, hex(['#ffffff', '#9fe8ff', '#c9a6ff', '#4be0c0'][(P.r() * 4) | 0])); });
tex('rift_side', (P) => { P.palette(['#5f8f86', '#6a9a90', '#57857c']); P.rect(0, 0, 16, 4, hex('#d6cfe3')); P.frame(hex('#3f625b')); });
tex('rift_top', (P) => { P.palette(['#6a9a90', '#5f8f86']); P.frame(hex('#3f625b')); P.rect(5, 5, 6, 6, hex('#1d2f2b')); });
tex('rift_top_eye', (P) => { TEXDEF.rift_top(P); P.rect(5, 5, 6, 6, hex('#2bd6a8')); P.rect(7, 6, 2, 4, hex('#0a1f1a')); P.set(6, 6, hex('#bfffee')); });
tex('water', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, mixc(hex('#2f5fd8'), hex('#4a7ff0'), (Math.sin(x * 0.7 + y * 0.3) + 1) / 2 * 0.6 + P.r() * 0.2), 170); });
tex('lava', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = (Math.sin(x * 0.9 + y * 0.5) + Math.cos(y * 0.8 - x * 0.4)) / 4 + 0.5; P.set(x, y, mixc(hex('#c8380f'), hex('#ffb02e'), clamp(v + (P.r() - 0.5) * 0.3, 0, 1))); } });
tex('torch', (P) => { P.clear(); P.rect(7, 6, 2, 10, hex('#6b5133')); P.rect(7, 3, 2, 3, hex('#ffd34a')); P.set(7, 2, hex('#fff1a8')); P.set(8, 3, hex('#ff8a1e')); });
tex('spark_torch', (P) => { P.clear(); P.rect(7, 6, 2, 10, hex('#6b5133')); P.rect(7, 3, 2, 3, hex('#ff2b2b')); P.set(7, 2, hex('#ff9a9a')); });
tex('lever', (P) => { TEXDEF.cobble(P); });
tex('button', (P) => { stoneBase(P); });
tex('tallgrass', (P) => { P.clear(); for (let i = 0; i < 9; i++) { let x = 1 + (P.r() * 14) | 0; const h = 6 + (P.r() * 9) | 0; for (let y = 15; y > 15 - h; y--) { P.set(x, y, hex(['#5c9e39', '#4f8e2f', '#6db146'][(P.r() * 3) | 0])); if (P.r() < 0.25) x += P.r() < 0.5 ? 1 : -1; } } });
tex('flower_red', (P) => { P.clear(); P.rect(7, 8, 2, 8, hex('#3f7f2a')); P.set(6, 11, hex('#4f8e2f')); P.set(9, 12, hex('#4f8e2f')); P.rect(5, 3, 6, 5, hex('#d9262b')); P.rect(6, 2, 4, 7, hex('#e63b3b')); P.rect(7, 4, 2, 2, hex('#ffd34a')); });
tex('flower_yellow', (P) => { P.clear(); P.rect(7, 8, 2, 8, hex('#3f7f2a')); P.set(9, 11, hex('#4f8e2f')); P.rect(5, 4, 6, 4, hex('#f2d22e')); P.rect(6, 3, 4, 6, hex('#ffe45c')); P.rect(7, 5, 2, 2, hex('#c98a1e')); });
tex('deadbush', (P) => { P.clear(); const br = (x, y, dx, n) => { for (let i = 0; i < n; i++) { P.set(x, y, hex('#7a5a33')); y--; x += i % 2 ? dx : 0; } }; br(7, 15, 0, 6); br(7, 11, 1, 5); br(7, 12, -1, 5); br(8, 9, 1, 3); });
tex('cactus_side', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, shade(hex(x % 4 === 1 ? '#2f6e2a' : '#3f8a36'), 1 + (P.r() - 0.5) * 0.1)); for (let i = 0; i < 6; i++) P.set((P.r() * 16) | 0, (P.r() * 16) | 0, hex('#e8e0b0')); });
tex('cactus_top', (P) => { P.palette(['#4a9a40', '#3f8a36']); P.frame(hex('#2f6e2a')); P.rect(6, 6, 4, 4, hex('#6fbf5a')); });
tex('wool', (P) => { P.palette(['#eeeeee', '#e4e4e4', '#f6f6f6', '#dcdcdc']); for (let i = 0; i < 6; i++) { const x = (P.r() * 14) | 0, y = (P.r() * 14) | 0; P.set(x, y, hex('#cfcfcf')); P.set(x + 1, y + 1, hex('#cfcfcf')); } });
tex('stonebricks', (P) => { stoneBase(P, ['#7d7d7d', '#858585', '#787878']); for (let x = 0; x < 16; x++) { P.set(x, 7, hex('#555555')); P.set(x, 15, hex('#555555')); } for (let y = 0; y < 8; y++) { P.set(15, y, hex('#555555')); P.set(7, y + 8, hex('#555555')); } });
const metal = (c, d) => (P) => { P.palette([c, shade(hex(c), 1.05).map(v => v | 0).reduce((s, v) => s + v.toString(16).padStart(2, '0'), '#'), shade(hex(c), 0.95).map(v => v | 0).reduce((s, v) => s + v.toString(16).padStart(2, '0'), '#')]); P.frame(hex(d)); for (let i = 2; i < 6; i++) P.set(i, 2, [255, 255, 255]); };
tex('iron_block', metal('#d8d8d8', '#9a9a9a')); tex('gold_block', metal('#f5d43a', '#c79a1e')); tex('diamond_block', metal('#6fe8e8', '#2fa8b0'));
for (let i = 0; i < 10; i++) tex('crack' + i, (P) => {
  P.clear(); const r = rng(77), n = 2 + i * 3;
  for (let k = 0; k < n; k++) { let x = 8 + ((r() - 0.5) * (i + 2)) | 0, y = 8 + ((r() - 0.5) * (i + 2)) | 0; for (let j = 0; j < 3 + i / 2; j++) { P.set(x, y, [0, 0, 0], 170); x += (r() * 3 | 0) - 1; y += (r() * 3 | 0) - 1; } }
});
tex('white', (P) => P.fill([255, 255, 255]));
tex('xp', (P) => { P.clear(); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 6) P.set(x, y, d < 3 ? hex('#e8ff8a') : hex('#7cd83a')); } });
tex('star', (P) => { P.clear(); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 7) P.set(x, y, [255, 255, 255], (1 - d / 7) * 255); } });
tex('smoke', (P) => { P.clear(); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 7) P.set(x, y, [200, 200, 200], (1 - d / 7) * 200 * (0.7 + P.r() * 0.3)); } });
tex('rain', (P) => { P.clear(); P.rect(7, 0, 1, 16, [160, 190, 255], 180); });
tex('flake', (P) => { P.clear(); P.rect(6, 6, 4, 4, [255, 255, 255]); P.rect(7, 4, 2, 8, [255, 255, 255]); P.rect(4, 7, 8, 2, [255, 255, 255]); });
tex('note', (P) => { P.clear(); P.rect(9, 2, 2, 9, [255, 255, 255]); P.rect(5, 9, 5, 4, [255, 255, 255]); P.rect(11, 2, 3, 2, [255, 255, 255]); });
tex('beam', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, [255, 255, 255], (1 - Math.abs(x - 7.5) / 8) * 255); });

// --- blocks added for structures and new recipes ---
const mossy = (P) => { for (let i = 0; i < 40; i++) { const x = (P.r() * 16) | 0, y = (P.r() * 16) | 0; P.set(x, y, hex(['#4f7a2e', '#5f8f36', '#3f6a24'][(P.r() * 3) | 0])); if (P.r() < 0.5) P.set(x + 1, y, hex('#4f7a2e')); } };
tex('mossy_cobble', (P) => { TEXDEF.cobble(P); mossy(P); });
tex('mossy_bricks', (P) => { TEXDEF.stonebricks(P); mossy(P); });
tex('cracked_bricks', (P) => { TEXDEF.stonebricks(P); let x = 3, y = 0; for (let i = 0; i < 16; i++) { P.set(x, y, hex('#3a3a3a')); y++; x += P.r() < 0.4 ? 1 : P.r() < 0.3 ? -1 : 0; } x = 12; y = 4; for (let i = 0; i < 9; i++) { P.set(x, y, hex('#3a3a3a')); y++; x += P.r() < 0.5 ? -1 : 0; } });
tex('bookshelf', (P) => { planks('#a8844f')(P); const cols = ['#8c1f2f', '#2f5aa8', '#3f7f2a', '#c9a227', '#6a3a8a', '#d06a2a', '#2a2a2a']; for (const sy of [1, 9]) { P.rect(0, sy - 1, 16, 1, hex('#5a4329')); for (let x = 1; x < 15;) { const w = 1 + (P.r() < 0.3 ? 1 : 0), c = hex(cols[(P.r() * cols.length) | 0]), h = 5 + (P.r() * 2 | 0); P.rect(x, sy + 6 - h, w, h, c); P.set(x, sy + 7 - h, shade(c, 1.4)); x += w + (P.r() < 0.2 ? 1 : 0); } P.rect(0, sy + 6, 16, 1, hex('#5a4329')); } });
tex('hay_side', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, shade(hex(['#c9a227', '#d8b23a', '#b8921e'][(P.r() * 3) | 0]), 1)); for (const y of [3, 12]) { P.rect(0, y, 16, 2, hex('#8a3a1e')); } for (let i = 0; i < 20; i++) P.set((P.r() * 16) | 0, (P.r() * 16) | 0, hex('#e8cc5a')); });
tex('hay_top', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); P.set(x, y, hex(d > 6.5 ? '#b8921e' : (Math.floor(d) % 2 ? '#d8b23a' : '#c9a227'))); } });
tex('lantern', (P) => { P.fill(hex('#2a2a30')); P.rect(2, 2, 12, 12, hex('#ffd27a')); P.rect(4, 4, 8, 8, hex('#fff3c4')); P.rect(6, 6, 4, 4, hex('#ffffff')); for (let i = 0; i < 16; i += 5) { P.rect(i, 0, 1, 16, hex('#2a2a30')); P.rect(0, i, 16, 1, hex('#2a2a30')); } });
tex('smooth_stone', (P) => { P.palette(['#a0a0a0', '#9a9a9a', '#a6a6a6']); P.frame(hex('#7a7a7a')); });
tex('cut_sandstone', (P) => { P.palette(['#dccd93', '#d6c68b', '#e0d29b']); P.frame(hex('#c2b277')); P.rect(2, 7, 12, 2, hex('#cfbf84')); });
const woolC = (c) => (P) => { const b = hex(c); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) P.set(x, y, shade(b, 1 + (P.r() - 0.5) * 0.14)); for (let i = 0; i < 6; i++) { const x = (P.r() * 14) | 0, y = (P.r() * 14) | 0; P.set(x, y, shade(b, 0.85)); P.set(x + 1, y + 1, shade(b, 0.85)); } };
tex('wool_red', woolC('#b8302c')); tex('wool_yellow', woolC('#f0c83a')); tex('wool_orange', woolC('#e8822a')); tex('wool_black', woolC('#1e1e22')); tex('wool_green', woolC('#4f7f2a')); tex('wool_pink', woolC('#f09ab8'));
tex('cobweb', (P) => { P.clear(); const c = [235, 235, 240]; for (let i = 0; i < 16; i++) { P.set(i, i, c, 200); P.set(15 - i, i, c, 200); P.set(7, i, c, 170); P.set(i, 8, c, 170); } for (const r of [3, 6]) for (let a = 0; a < 24; a++) { const t = a / 24 * Math.PI * 2; P.set((7.5 + Math.cos(t) * r) | 0, (7.5 + Math.sin(t) * r) | 0, c, 150); } });
tex('coal_block', (P) => { P.palette(['#1c1c1e', '#242426', '#161618', '#2c2c2e']); P.speck(hex('#3a3a3e'), 10, 1); });
tex('ember_bricks', (P) => { P.fill(hex('#2a0e10')); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const row = y >> 2, off = row % 2 ? 4 : 0; if (y % 4 === 3 || (x + off) % 8 === 7) continue; P.set(x, y, shade(hex('#5a1a1e'), 1 + (P.r() - 0.5) * 0.25)); } });
tex('void_bricks', (P) => { P.fill(hex('#a89ebd')); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const off = (y >> 3) % 2 ? 4 : 0; if (y % 8 === 7 || (x + off) % 8 === 7) continue; P.set(x, y, shade(hex('#d6cfe3'), 1 + (P.r() - 0.5) * 0.1)); } });
tex('wheat_crop', (P) => { P.clear(); for (let i = 0; i < 6; i++) { const x = 1 + i * 2 + ((P.r() * 2) | 0); for (let y = 15; y > 4; y--) P.set(x, y, hex(y > 9 ? '#6a8a2a' : '#c9a227')); P.set(x - 1, 6, hex('#d8b23a')); P.set(x + 1, 7, hex('#d8b23a')); P.set(x, 4, hex('#e8cc5a')); } });

/* ---------- item icons: small pixel drawings ---------- */
const ICONDEF = {};
function icon(name, fn) { ICONDEF[name] = fn; }
const pxs = (P, rows, pal) => rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.' && pal[ch]) P.set(x, y, hex(pal[ch])); }));
icon('stick', (P) => { for (let i = 0; i < 11; i++) { P.set(3 + i, 13 - i, hex('#6b5133')); P.set(4 + i, 13 - i, hex('#8a6a42')); } });
icon('coal', (P) => pxs(P, ['', '', '', '.....kkkk', '....kkgkkk', '...kkkkkgk', '...kgkkkkkk', '...kkkkgkk', '....kkkkkk', '.....kgkk', '......kk'], { k: '#232323', g: '#4a4a4a' }));
const ingot = (c, d, l) => (P) => pxs(P, ['', '', '', '', '', '.......llll', '.....lcccccd', '...lccccccdd', '..cccccccdd', '..dddddddd'], { c, d, l });
icon('iron', ingot('#d8d8d8', '#8f8f8f', '#ffffff')); icon('gold', ingot('#f5d43a', '#b78a12', '#fff3a0'));
icon('diamond', (P) => pxs(P, ['', '', '', '....llllll', '...lcccccdd', '..lccllccdd', '..dccccccdd', '...dccccdd', '....dccdd', '.....ddd', '......d'], { c: '#5decf5', d: '#2fa8b0', l: '#c9ffff' }));
icon('flint', (P) => pxs(P, ['', '', '.....kk', '....kggk', '...kgggk', '...kggggk', '..kgglggk', '..kggggggk', '..kgggggk', '...kgggk', '....kkk'], { k: '#1a1a1a', g: '#3c3c3c', l: '#6a6a6a' }));
icon('striker', (P) => { pxs(P, ['', '', '..ddddd', '.d.....d', '.d......d', '..d.....d', '...dd...d', '.....d.d', '......d'], { d: '#8f8f8f' }); pxs(P, ['', '', '', '', '', '', '', '', '', '', '.........kk', '........kggk', '........kggk', '.........kk'], { k: '#1a1a1a', g: '#4a4a4a' }); });
const meat = (c, f, d) => (P) => pxs(P, ['', '', '', '.......ff', '.....fccccf', '....fccdcccf', '...fccccccdcf', '...fcdccccccf', '....fcccccdf', '.....fccccf..ww', '......ffff..www', '.............ww'], { c, f, d, w: '#f0ead8' });
icon('ham', meat('#e8888a', '#c25a5c', '#f4b0b0')); icon('ham_cooked', meat('#a8643a', '#6e3a1e', '#c88a5a'));
icon('mutton', meat('#d85a5a', '#a83a3a', '#f0a0a0')); icon('mutton_cooked', meat('#8a4a2a', '#5a2a14', '#b06a40'));
icon('bone', (P) => { for (let i = 0; i < 9; i++) { P.set(4 + i, 11 - i, hex('#eee8d5')); P.set(5 + i, 11 - i, hex('#d8d0b8')); } for (const [x, y] of [[3, 11], [3, 12], [4, 12], [13, 2], [13, 3], [12, 2]]) P.set(x, y, hex('#eee8d5')); });
icon('arrow', (P) => { for (let i = 0; i < 10; i++) P.set(3 + i, 12 - i, hex('#8a6a42')); pxs(P, ['', '..........ggg', '...........gg', '..........g.g'], { g: '#bfbfbf' }); pxs(P, ['', '', '', '', '', '', '', '', '', '', '', '..f', '.fff', '..f'], { f: '#e8e8e8' }); });
icon('goo', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, (y - 8.5) * 1.2); if (d < 5.5) P.set(x, y, d < 2 ? hex('#a8f08a') : hex('#5fbf4a')); } P.set(6, 6, [255, 255, 255]); });
icon('ember_pearl', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 5.5) P.set(x, y, mixc(hex('#ffcf5a'), hex('#d0461a'), d / 5.5)); } P.set(6, 5, [255, 255, 255]); });
icon('void_eye', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 5.8) P.set(x, y, d < 2.4 ? hex('#0a1f1a') : mixc(hex('#7affdc'), hex('#1e8f74'), d / 5.8)); } P.rect(7, 4, 2, 8, hex('#0a1f1a')); P.set(6, 5, [255, 255, 255]); });
icon('spark', (P) => { for (let i = 0; i < 14; i++) P.set(4 + ((P.r() * 8) | 0), 5 + ((P.r() * 7) | 0), hex(['#ff2b2b', '#c80f0f', '#ff7a7a'][(P.r() * 3) | 0])); P.rect(6, 8, 4, 3, hex('#d81a1a')); });
icon('apple', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, (y - 9) * 1.1); if (d < 5.2) P.set(x, y, d < 2 ? hex('#ff5a5a') : hex('#d4231f')); } P.rect(8, 2, 1, 3, hex('#6b5133')); P.rect(9, 3, 2, 1, hex('#4f8e2f')); P.set(6, 7, [255, 255, 255]); });
icon('powder', (P) => { for (let i = 0; i < 40; i++) { const a = P.r() * Math.PI * 2, d = Math.sqrt(P.r()) * 5; P.set((7.5 + Math.cos(a) * d * 1.2) | 0, (10 + Math.sin(a) * d * 0.7) | 0, hex(['#5a5a5a', '#3a3a3a', '#7a7a7a'][(P.r() * 3) | 0])); } });
icon('string', (P) => { let x = 3, y = 3; for (let i = 0; i < 22; i++) { P.set(x, y, hex('#f0f0f0')); x += i % 3 === 2 ? 0 : 1; y += i % 2 ? 1 : 0; if (x > 13) x = 13; if (y > 13) y = 13; } });
icon('bow', (P) => pxs(P, ['', '.........www', '........w..bs', '.......w...bs', '......w....b.s', '.....w.....b.s', '....w.....b..s', '...w.....b...s', '..w.....b....s', '..w....b.....s', '..w...b....s', '..ww.b....s', '...wbbbsss', '..b.ww', '.b..'], { w: '#8a6a42', b: '#6b5133', s: '#e8e8e8' }));
const dyeIcon = (c, d) => (P) => pxs(P, ['', '', '', '......dd', '.....dccd', '....dcccdd', '...dcccccd', '...dccccccd', '...dccccccd', '....dccccd', '.....dddd'], { c, d });
icon('dye_red', dyeIcon('#d9262b', '#8a1414')); icon('dye_yellow', dyeIcon('#f2d22e', '#a88a12')); icon('dye_black', dyeIcon('#2a2a2e', '#0a0a0c')); icon('dye_green', dyeIcon('#4f8e2f', '#2a5a14'));
icon('bonemeal', dyeIcon('#f4f0e4', '#b8b0a0')); icon('dye_orange', dyeIcon('#f0882a', '#a04a10')); icon('dye_pink', dyeIcon('#f4a0c0', '#b0587a'));
icon('golden_apple', (P) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, (y - 9) * 1.1); if (d < 5.2) P.set(x, y, d < 2 ? hex('#fff3a0') : hex('#f5c62a')); } P.rect(8, 2, 1, 3, hex('#6b5133')); P.rect(9, 3, 2, 1, hex('#4f8e2f')); P.set(5, 7, [255, 255, 255]); });
icon('ember_brick', (P) => pxs(P, ['', '', '', '', '', '....lllllll', '...lcccccccd', '..lcccccccdd', '..cccccccdd', '..ddddddddd'], { c: '#7a2a2a', d: '#3a1010', l: '#a04a3a' }));
icon('bread', (P) => pxs(P, ['', '', '', '', '....lllllll', '...lcclcclcd', '..lccccccccd', '..cccccccccd', '..ddddddddd', '...ddddddd'], { c: '#c98a3a', d: '#8a5a1e', l: '#e8b05a' }));
icon('wheat', (P) => { for (let i = 0; i < 3; i++) { const x = 5 + i * 2; for (let y = 6; y < 15; y++) P.set(x + (y > 11 ? 1 - i : 0), y, hex('#8a9a2a')); for (let y = 2; y < 7; y++) { P.set(x, y, hex('#d8b23a')); if (y % 2) P.set(x - 1, y, hex('#e8cc5a')); else P.set(x + 1, y, hex('#c9a227')); } } });
const MATC = { wood: ['#a8844f', '#6b5133'], stone: ['#8a8a8a', '#5a5a5a'], iron: ['#e0e0e0', '#9a9a9a'], diamond: ['#5decf5', '#2fa8b0'] };
const handle = (P) => { for (let i = 0; i < 9; i++) { P.set(3 + i, 13 - i, hex('#6b5133')); P.set(4 + i, 13 - i, hex('#8a6a42')); } };
for (const m of MATS) {
  const [c, d] = MATC[m];
  icon('tool_pick_' + m, (P) => { handle(P); pxs(P, ['', '....cccccc', '...cdddddcc', '..cd.....dcc', '..c.......dc', '.c.........c', '.c.........c'], { c: d, d: c }); for (const [x, y] of [[4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 3], [11, 4], [12, 5], [12, 6], [13, 7], [13, 8]]) P.set(x, y, hex(c)); });
  icon('tool_axe_' + m, (P) => { handle(P); pxs(P, ['', '........cc', '.......cddc', '......cdddd', '......cdddd', '.......cdd', '........c'], { c: d, d: c }); });
  icon('tool_shovel_' + m, (P) => { handle(P); pxs(P, ['', '..........ccc', '.........cdddc', '.........cdddc', '..........cddc', '...........cc'], { c: d, d: c }); });
  icon('tool_sword_' + m, (P) => { for (let i = 0; i < 10; i++) { P.set(5 + i, 10 - i, hex(c)); P.set(5 + i, 11 - i, hex(d)); P.set(6 + i, 10 - i, hex(d)); } pxs(P, ['', '', '', '', '', '', '', '', '', '', '...k..k', '....kk', '...kkk', '..kk', '.kk'], { k: '#4a3520' }); P.set(14, 1, [255, 255, 255]); });
}

/* ---------- build the atlas ---------- */
function buildAtlas() {
  const cv = document.createElement('canvas'); cv.width = cv.height = ATLAS_PX;
  const ctx = cv.getContext('2d'); const img = ctx.createImageData(ATLAS_PX, ATLAS_PX);
  let n = 0;
  for (const name of Object.keys(TEXDEF)) {
    const P = Painter(n + 1); TEXDEF[name](P);
    const tx = (n % ATLAS_N) * 16, ty = ((n / ATLAS_N) | 0) * 16;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const s = (y * 16 + x) * 4, d = ((ty + y) * ATLAS_PX + tx + x) * 4; for (let k = 0; k < 4; k++) img.data[d + k] = P.px[s + k]; }
    TEX.idx[name] = n++;
  }
  ctx.putImageData(img, 0, 0);
  TEX.canvas = cv; TEX.ctx = ctx; TEX.img = img; TEX.n = n;
  // item icon pixel data
  let k = 0;
  for (const name of Object.keys(ICONDEF)) { const P = Painter(500 + k++); P.clear(); ICONDEF[name](P); TEX.iconPx[name] = P.px; }
}
const texOf = (name) => TEX.idx[name] != null ? TEX.idx[name] : TEX.idx.stone;
// which tile a block face uses. face: 0 +x,1 -x,2 +y(top),3 -y(bottom),4 +z,5 -z. front = the facing side (meta)
function faceTex(id, face, facing) {
  const t = BLOCKS[id].tex;
  if (t.all) return texOf(t.all);
  if (face === 2) return texOf(t.top); if (face === 3) return texOf(t.bottom);
  if (t.front && facing != null && face === facing) return texOf(t.front);
  if (t.back && facing != null && face === (facing ^ 1)) return texOf(t.back);
  if (t.front && facing != null && (facing === 2 || facing === 3)) { if (face === facing) return texOf(t.front); }
  return texOf(t.side);
}
// a 32x32 canvas picture for UI slots
function iconCanvas(id) {
  if (TEX.icons[id]) return TEX.icons[id];
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  if (id < 256) {
    const b = BLOCKS[id];
    if (['cross', 'torch', 'flat', 'lever', 'button'].includes(b.kind) || b.tex.all === 'sparkdust') {
      const t = faceTex(id, 4, 4); c.drawImage(TEX.canvas, (t % ATLAS_N) * 16, ((t / ATLAS_N) | 0) * 16, 16, 16, 0, 0, 32, 32);
    } else {
      // little isometric cube: top, left, right faces
      const face = (fi, k, tf) => { const t = faceTex(id, fi, 4); const sx = (t % ATLAS_N) * 16, sy = ((t / ATLAS_N) | 0) * 16; c.save(); c.setTransform(...tf); c.drawImage(TEX.canvas, sx, sy, 16, 16, 0, 0, 16, 16); c.fillStyle = 'rgba(0,0,0,' + k + ')'; c.fillRect(0, 0, 16, 16); c.restore(); };
      face(2, 0, [0.88, 0.44, -0.88, 0.44, 16, 2]);
      face(4, 0.18, [0.88, 0.44, 0, 0.98, 2, 9]);
      face(0, 0.38, [0.88, -0.44, 0, 0.98, 16, 16]);
    }
  } else {
    const it = ITEMS[id], px = TEX.iconPx[it.icon];
    if (px) { const im = c.createImageData(16, 16); im.data.set(px); const t = document.createElement('canvas'); t.width = t.height = 16; t.getContext('2d').putImageData(im, 0, 0); c.drawImage(t, 0, 0, 32, 32); }
  }
  TEX.icons[id] = cv; cv.url = cv.toDataURL(); return cv;
}
