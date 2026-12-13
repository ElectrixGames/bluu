/* ============================================================
   SEED SLING CORE: plants, rarities, mutations, zones, seeds, odds, values and the throw math.
   Shared by the Bluu server (seed.js) and the game page, so both always agree.
   ============================================================ */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.SS = f(); })(this, function () {
  /* ---------- number formatting: 2.1K, 22M, 220B, 1Qa ---------- */
  const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function fmt(n) {
    if (!isFinite(n)) return '∞'; if (n < 0) return '-' + fmt(-n);
    if (n < 1000) return n < 10 && n % 1 ? (Math.round(n * 10) / 10).toString() : String(Math.round(n));
    let i = 0; while (n >= 999.95 && i < UNITS.length - 1) { n /= 1000; i++; }
    const s = n >= 100 ? Math.round(n).toString() : n >= 10 ? (Math.round(n * 10) / 10).toString() : (Math.round(n * 100) / 100).toString();
    return s.replace(/\.0+$/, '') + UNITS[i];
  }
  const money = (n) => '$' + fmt(n);
  function parseNum(s) { const m = String(s).trim().match(/^([\d.]+)\s*([a-zA-Z]*)$/); if (!m) return NaN; const i = UNITS.findIndex(u => u.toLowerCase() === m[2].toLowerCase()); return i < 0 ? NaN : parseFloat(m[1]) * Math.pow(1000, i); }
  const odds = (n) => '1 in ' + fmt(n);

  /* ---------- rarities ---------- */
  // base: what one plant of this rarity earns per second, before the √odds scaling
  const RARITIES = [
    { k: 'Common', col: '#a9c49a', base: 1 },
    { k: 'Uncommon', col: '#4fd66a', base: 13 },
    { k: 'Rare', col: '#45a6ff', base: 240 },
    { k: 'Epic', col: '#b45cff', base: 7100 },
    { k: 'Legendary', col: '#ffc531', base: 240000 },
    { k: 'Mythic', col: '#ff4f8b', base: 4.2e6 },
    { k: 'Divine', col: '#fff6c8', base: 1.2e8 },
    { k: 'Secret', col: '#ffffff', base: 5e9 },
  ];
  const RAR = {}; RARITIES.forEach((r, i) => { r.i = i; RAR[r.k] = r; });

  /* ---------- plants ---------- */
  // m: the voxel model builder, c: its colors. Odds are "1 in N" before luck.
  const P = (n, o, r, m, c, e) => ({ name: n, odds: o, rar: r, m, c, e: e || 0 });
  const PLANTS = [
    P('Sprout', 2, 'Common', 'sprout', ['#62c94a', '#8a5a36']),
    P('Grass Tuft', 3, 'Common', 'tuft', ['#4fbf3a', '#7bdc5a']),
    P('Daisy', 4, 'Common', 'daisy', ['#ffffff', '#ffd21f', '#4caf3c']),
    P('Clover', 5, 'Common', 'clover', ['#3fb34f', '#2a8a3a']),
    P('Fern', 6, 'Common', 'fern', ['#3a9a3a', '#5cc24c']),
    P('Bamboo', 8, 'Common', 'bamboo', ['#8fcf4a', '#5aa83a']),
    P('Cactus', 10, 'Common', 'cactus', ['#3e9b4a', '#ff7ab0']),
    P('Tulip', 14, 'Uncommon', 'tulip', ['#ff4d6d', '#3e9b3a']),
    P('Dandelion', 20, 'Uncommon', 'dandelion', ['#f4f4f4', '#ffd21f', '#4caf3c']),
    P('Rose Bush', 28, 'Uncommon', 'bush', ['#2f8a3a', '#e8283c', '#1f6a2a']),
    P('Lavender', 38, 'Uncommon', 'lavender', ['#9a6cff', '#5a9a4a']),
    P('Pumpkin Vine', 50, 'Uncommon', 'pumpkin', ['#ff8a1f', '#3e8a2a', '#6a4a2a']),
    P('Corn Stalk', 70, 'Uncommon', 'corn', ['#6ab63a', '#ffd84a']),
    P('Sunflower', 100, 'Uncommon', 'sunflower', ['#ffcc1f', '#6a3a1a', '#4caf3c']),
    P('Blueberry Bush', 150, 'Rare', 'bush', ['#2f7a4a', '#3a5aff', '#1f5a3a']),
    P('Bonsai', 220, 'Rare', 'bonsai', ['#3e9a4a', '#7a4a2a']),
    P('Palm Tree', 320, 'Rare', 'palm', ['#3ec24a', '#a8743a', '#8a5a2a']),
    P('Blue Spruce', 450, 'Rare', 'spruce', ['#5aa0c8', '#6a4a2a']),
    P('Cherry Blossom', 650, 'Rare', 'blossom', ['#ffb0d0', '#6a3a2a', '#ff7ab0']),
    P('Frost Lily', 850, 'Rare', 'lily', ['#bfeaff', '#ffffff', '#4ab0c8']),
    P('Snap Trap', 1000, 'Rare', 'trap', ['#5ac03a', '#e8283c', '#ffffff']),
    P('Crystal Fern', 1600, 'Epic', 'crystalfern', ['#7ef0ff', '#3ab8d8'], 0.45),
    P('Glowcap Mushroom', 2500, 'Epic', 'mushroom', ['#3affc8', '#e8f0e0', '#9affea'], 0.55),
    P('Desert Rose', 4000, 'Epic', 'desertrose', ['#ff8a6a', '#3e9b4a', '#ffd0a0']),
    P('Ice Pine', 7000, 'Epic', 'spruce', ['#d8f4ff', '#5a7a9a'], 0.15),
    P('Amber Maple', 12000, 'Epic', 'maple', ['#ff9a1f', '#7a3a1a', '#ffcf4a']),
    P('Pitcher Plant', 25000, 'Epic', 'pitcher', ['#8a2a8a', '#5ac03a', '#ff6ad8']),
    P('Lava Bloom', 40000, 'Legendary', 'lavabloom', ['#ff4a1a', '#ffcf3a', '#2a1a1a'], 0.8),
    P('Thunder Oak', 60000, 'Legendary', 'oak', ['#4a5ac8', '#4a3a3a', '#ffe94a'], 0.2),
    P('Aurora Fern', 90000, 'Legendary', 'aurora', ['#3affb0', '#6a8aff', '#d070ff'], 0.6),
    P('Sunstone Tulip', 130000, 'Legendary', 'tulip', ['#ffb01f', '#e8a020'], 0.7),
    P('Coral Bloom', 180000, 'Legendary', 'coral', ['#ff6a8a', '#ffa07a', '#ff3a6a']),
    P('Phoenix Palm', 250000, 'Legendary', 'palm', ['#ff6a1a', '#ffcf3a', '#c83a1a'], 0.6),
    P('Star Lotus', 400000, 'Mythic', 'lotus', ['#ffe6ff', '#ff8ad8', '#4ad0ff'], 0.6),
    P('Cloud Willow', 650000, 'Mythic', 'willow', ['#f4f8ff', '#b8c8e8', '#ffffff'], 0.3),
    P('Moonpetal', 1e6, 'Mythic', 'moon', ['#cfd8ff', '#5a6ab8', '#fff8c8'], 0.7),
    P('Dragonfruit Tree', 1.6e6, 'Mythic', 'fruittree', ['#3ac07a', '#ff2a8a', '#5a3a2a']),
    P('Comet Vine', 2.5e6, 'Mythic', 'comet', ['#6ad8ff', '#ffffff', '#2a4a8a'], 0.8),
    P('Void Orchid', 5e6, 'Divine', 'orchid', ['#2a0a4a', '#c04aff', '#ffffff'], 0.7),
    P('Celestial Sequoia', 9e6, 'Divine', 'sequoia', ['#ffe08a', '#c8a060', '#ffffff'], 0.5),
    P('Prism Rose', 16e6, 'Divine', 'prism', ['#ffffff', '#8affff', '#ff8aff'], 0.9),
    P('Halo Lily', 28e6, 'Divine', 'halo', ['#ffffff', '#ffe066', '#bfe8ff'], 0.9),
    P('World Tree', 50e6, 'Divine', 'worldtree', ['#5ad04a', '#8a6a4a', '#ffe066'], 0.3),
    P('Glitch Tree', 1e9, 'Secret', 'glitch', ['#ff2ad8', '#2affff', '#0a0a12'], 1),
    P('Null Sprout', 1e10, 'Secret', 'null', ['#0a0a12', '#ffffff', '#ff2a4a'], 1),
  ];
  PLANTS.forEach((p, i) => { p.id = i; p.r = RAR[p.rar]; });
  const BY_ODDS = PLANTS.slice().sort((a, b) => b.odds - a.odds);   // rarest first

  /* ---------- mutations ---------- */
  // chance: 1 in N per throw. value: multiplies $/s. zones: only rolls in those zones. Each one is rolled on its own and they stack.
  const MUTS = [
    { k: 'Big', n: 8, v: 2, col: '#9adf6a', scale: 1.5 },
    { k: 'Golden', n: 40, v: 5, col: '#ffcf1f' },
    { k: 'Frozen', n: 80, v: 4, col: '#9fe6ff', minZone: 4 },
    { k: 'Molten', n: 120, v: 6, col: '#ff5a1a', zone: 7 },
    { k: 'Rainbow', n: 400, v: 15, col: '#ff6ad8' },
    { k: 'Huge', n: 1000, v: 25, col: '#4aa3ff', scale: 3 },
    { k: 'Glitched', n: 50000, v: 100, col: '#2affff' },
  ];
  MUTS.forEach((m, i) => { m.bit = 1 << i; m.i = i; });
  const mutNames = (bits) => MUTS.filter(m => bits & m.bit).map(m => m.k);

  /* ---------- zones down the canyon ---------- */
  // each zone is longer and luckier than the last. s: where it starts (blocks from the launch strip).
  const Z = (name, len, luck, v) => ({ name, len, luck, ...v });
  const ZONES = [
    Z('Meadow', 40, 1, { gnd: '#6fd24a', wall: '#9a6a3e', top: '#5cc23a', skyT: '#3f8fe8', skyH: '#bfe4ff', fog: '#cbe8ff', props: ['oak', 'flower', 'bush'] }),
    Z('Birch Woods', 50, 1.5, { gnd: '#86d65a', wall: '#8f6a48', top: '#7cd24a', skyT: '#4a98ea', skyH: '#d0ecff', fog: '#d6eeff', props: ['birch', 'flower', 'mushroomS'] }),
    Z('Sunflower Fields', 60, 2, { gnd: '#a8d84a', wall: '#a8783a', top: '#c8d83a', skyT: '#4aa0f0', skyH: '#fff0c0', fog: '#fff4d6', props: ['sunflower', 'flower', 'hay'] }),
    Z('Desert Mesa', 75, 3, { gnd: '#f0c878', wall: '#d0703a', top: '#e8a858', skyT: '#5aa8e8', skyH: '#ffe0b0', fog: '#ffe6c0', props: ['cactus', 'rock', 'skull'] }),
    Z('Frost Pines', 90, 5, { gnd: '#eef6ff', wall: '#8a9ab0', top: '#ffffff', skyT: '#6a9ad8', skyH: '#e8f2ff', fog: '#eaf2ff', props: ['pine', 'snowman', 'ice'] }),
    Z('Crystal Caves', 110, 8, { gnd: '#4a3a7a', wall: '#3a2a5a', top: '#6a4ab0', skyT: '#1a1040', skyH: '#5a3a9a', fog: '#3a2a6a', props: ['crystal', 'crystal', 'rock'], dark: 0.55 }),
    Z('Mushroom Grove', 130, 12, { gnd: '#5ac8a8', wall: '#6a4a8a', top: '#8a5ad0', skyT: '#4a3a9a', skyH: '#ff9ad0', fog: '#e8a8d8', props: ['shroom', 'shroom', 'mushroomS'], dark: 0.2 }),
    Z('Volcano', 155, 20, { gnd: '#3a2a2a', wall: '#2a1a1a', top: '#4a2a1a', skyT: '#3a0a0a', skyH: '#ff6a2a', fog: '#8a3a1a', props: ['lava', 'rock', 'ember'], dark: 0.35 }),
    Z('Sky Islands', 185, 35, { gnd: '#f4fbff', wall: '#c8e4ff', top: '#ffffff', skyT: '#3aa0ff', skyH: '#e0f6ff', fog: '#e8f8ff', props: ['cloud', 'island', 'flower'] }),
    Z('Void Rift', 220, 60, { gnd: '#1a1030', wall: '#120a24', top: '#3a1a6a', skyT: '#05020c', skyH: '#2a0a4a', fog: '#1a0a30', props: ['voidspike', 'crystal', 'orb'], dark: 0.6, stars: 1 }),
    Z('Glitch End', 260, 100, { gnd: '#0a0a12', wall: '#14141f', top: '#ff2ad8', skyT: '#000000', skyH: '#1a0a2a', fog: '#0a0612', props: ['glitch', 'glitch', 'orb'], dark: 0.65, stars: 1, glitch: 1 }),
  ];
  let acc = 0; ZONES.forEach((z, i) => { z.i = i; z.s = acc; acc += z.len; z.e = acc; });
  const CANYON = acc;   // total length
  const zoneAt = (d) => { for (let i = ZONES.length - 1; i >= 0; i--) if (d >= ZONES[i].s) return i; return 0; };

  /* ---------- strength and the throw ---------- */
  const powerOf = (strength) => 1 + strength / 100;                  // the "+N" next to the meter is strength/100
  const throwPower = (acc, strength) => Math.max(0.15, Math.min(1, acc)) * powerOf(strength);
  const distOf = (power) => Math.min(CANYON - 3, 38 * Math.pow(power, 0.34));
  const strengthFor = (d) => (Math.pow(d / 38, 1 / 0.34) - 1) * 100;  // strength needed to reach distance d with a perfect throw
  const repsNeed = (lvl) => Math.ceil(3 * Math.pow(1.35, lvl - 1));

  /* ---------- the meter's PERFECT zone and perfect streaks ---------- */
  const PERFECT = 0.93, PERFECT_BOOST = 1.25;                         // the gold band at the top of the meter: +25% power
  const comboMult = (streak) => Math.min(1.5, 1 + 0.1 * streak);     // perfects in a row before this one: x1.1, x1.2 … x1.5
  const throwPowerFull = (acc, strength, streak) => throwPower(acc, strength) * (acc >= PERFECT ? PERFECT_BOOST * comboMult(streak) : 1);

  /* ---------- the flight: an arc down the canyon, extended by boost rings ---------- */
  // The server picks the base distance and where the rings float; the client steers the seed left and right and
  // reports which rings it flew through; both sides then work out the same path (and so the same landing spot).
  const LAUNCH = { z: -1, y: 2.2 }, RING_BONUS = 0.08, RING_R = 2.2;
  const arcH = (len) => Math.min(70, 6 + len * 0.16);
  // rings sit on the arc at fraction f of the way, at sideways position x
  function makeRings(rnd, base) {
    const n = base < 22 ? 0 : base < 60 ? 1 : base < 150 ? 2 : base < 400 ? 3 : 4, out = [];
    for (let i = 0; i < n; i++) out.push({ f: +(0.2 + (i + 0.15 + rnd() * 0.7) * (0.6 / n)).toFixed(3), x: +((rnd() - 0.5) * 9).toFixed(2) });
    return out;
  }
  // hits: indexes of rings flown through, in order. Each hit starts a new, longer arc from that ring.
  function flightPath(base, rings, hits) {
    const segs = [{ z0: LAUNCH.z, y0: LAUNCH.y, z1: base, H: arcH(base - LAUNCH.z), f0: 0 }], pts = [];
    for (let k = 0; k < rings.length; k++) {
      const s = segs[segs.length - 1], r = rings[k], u = Math.max(0.02, (r.f - s.f0) / (1 - s.f0));
      const pt = { z: s.z0 + (s.z1 - s.z0) * u, y: s.y0 + (0.3 - s.y0) * u + 4 * s.H * u * (1 - u), x: r.x, seg: segs.length - 1, u };
      pts.push(pt);
      if (hits.indexOf(k) >= 0) { const z1 = Math.min(CANYON - 3, s.z1 + base * RING_BONUS); segs.push({ z0: pt.z, y0: pt.y, z1, H: Math.min(40, 2 + (z1 - pt.z) * 0.1), f0: r.f, boost: 1 }); }
    }
    return { segs, rings: pts, dist: segs[segs.length - 1].z1 };
  }
  const segPos = (s, u) => ({ z: s.z0 + (s.z1 - s.z0) * u, y: s.y0 + (0.3 - s.y0) * u + 4 * s.H * u * (1 - u) });

  /* ---------- seeds (bought once, kept forever) ---------- */
  const S = (name, luck, cost, col, acc, shape) => ({ name, luck, cost, col, acc, shape });
  const SEEDS = [
    S('Plain Seed', 1, 0, '#8a5a36', '#c89a6a', 'oval'),
    S('Pebble Seed', 1.3, 500, '#9aa0a8', '#d8dce0', 'round'),
    S('Acorn Seed', 1.7, 9000, '#a8682a', '#6a3a1a', 'acorn'),
    S('Clover Seed', 2.2, 150000, '#3ac04a', '#8af07a', 'round'),
    S('Honey Seed', 3, 2.2e6, '#ffb81f', '#fff0a0', 'drop'),
    S('Frost Seed', 4, 33e6, '#9fe6ff', '#ffffff', 'spike'),
    S('Amethyst Seed', 5.5, 500e6, '#a05aff', '#e0c0ff', 'gem'),
    S('Spore Seed', 7.5, 7.5e9, '#3affc8', '#ff6ad8', 'acorn'),
    S('Ember Seed', 10, 110e9, '#ff5a1a', '#ffd23a', 'drop'),
    S('Cloud Seed', 14, 1.7e12, '#ffffff', '#9fd8ff', 'round'),
    S('Comet Seed', 19, 25e12, '#4ad0ff', '#ffffff', 'spike'),
    S('Void Seed', 25, 380e12, '#2a0a4a', '#c04aff', 'gem'),
    S('Prism Seed', 32, 5.6e15, '#ffffff', '#ff8aff', 'gem'),
    S('Glitch Seed', 40, 85e15, '#0a0a12', '#2affff', 'spike'),
  ];

  /* ---------- the hub layout (shared so the server can check where you are) ---------- */
  // the canyon runs along +z from z=0; the hub is the walled square behind it.
  const HUB = {
    x0: -56, x1: 56, z0: -72, z1: -0.5,
    strip: { x0: -3, x1: 3, z0: -10, z1: 0 },           // the yellow launch strip
    spawn: { x: 0, z: -26 },
    bars: [{ x: -30, z: -16 }, { x: -23, z: -16 }, { x: -16, z: -16 }],
    shop: { x: -14, z: -38 }, sell: { x: 14, z: -38 }, board: { x: 0, z: -50 },
    plots: [],
  };
  for (let i = 0; i < 12; i++) HUB.plots.push({ x: (i < 6 ? -1 : 1) * 45, z: -64.5 + (i % 6) * 11.6, side: i < 6 ? -1 : 1 });
  const onStrip = (x, z) => x >= HUB.strip.x0 - 0.6 && x <= HUB.strip.x1 + 0.6 && z >= HUB.strip.z0 - 0.6;
  // where garden slot k sits in a plot (6 across, 3 deep)
  const slotPos = (plot, k) => { const P = HUB.plots[plot]; return { x: P.x + ((k % 6) - 2.5) * 2.5 * -P.side, z: P.z + (Math.floor(k / 6) - 1) * 2.8 }; };

  /* ---------- the garden ---------- */
  const SLOTS0 = 6, SLOTS_MAX = 18;
  const slotCost = (have) => Math.round(1500 * Math.pow(8, have - SLOTS0));
  const INV_MAX = 300;

  /* ---------- boosts and events ---------- */
  const FREE_LUCK = { mult: 2, dur: 600, every: 1800 };
  const LUCKY_THROW = 10;
  const EVENTS = {
    luck: { name: '2x Luck', desc: 'Every throw is twice as lucky!', col: '#7cf27c', icon: '🍀' },
    money: { name: '2x Money', desc: 'Gardens earn double!', col: '#4fe08a', icon: '💵' },
    power: { name: '2x Strength', desc: 'Every pull-up counts double!', col: '#c78bff', icon: '💪' },
  };
  const DAILY = [
    { k: 'cash', mins: 5, text: '5 minutes of earnings' },
    { k: 'lucky', n: 1, text: '1 Lucky Throw' },
    { k: 'str', dur: 600, text: '2x Strength for 10 minutes' },
    { k: 'lucky', n: 2, text: '2 Lucky Throws' },
    { k: 'cash', mins: 15, text: '15 minutes of earnings' },
    { k: 'luck', dur: 900, text: '2x Luck for 15 minutes' },
    { k: 'lucky', n: 3, text: '3 Lucky Throws' },
  ];

  /* ---------- the index: a little luck for finding everything ---------- */
  const INDEX_STEPS = [[0.25, 1.1], [0.5, 1.25], [0.75, 1.5], [1, 2]];
  function indexFound(index) { let n = 0; for (const p of PLANTS) if (index && index[p.id]) n++; return n; }
  function indexBonus(index) { const f = indexFound(index) / PLANTS.length; let b = 1; for (const [at, m] of INDEX_STEPS) if (f >= at - 1e-9) b = m; return b; }

  /* ---------- describing, valuing and rolling a plant ---------- */
  // stored as [plantId, mutationBits]
  function describe(pid, bits) {
    const p = PLANTS[pid] || PLANTS[0], muts = mutNames(bits || 0);
    let total = p.odds, val = p.r.base * Math.sqrt(p.odds);
    for (const m of MUTS) if (bits & m.bit) { total *= m.n; val *= m.v; }
    return { plant: p, muts, total, value: val, rar: p.r, name: (muts.length ? muts.join(' ') + ' ' : '') + p.name };
  }
  const valueOf = (pid, bits) => describe(pid, bits).value;
  const sellPrice = (pid, bits) => Math.ceil(valueOf(pid, bits) * 30);   // 30 seconds of what it would earn planted
  // cutscene tiers: like Rune Mines. 0 = just the reveal, 1 = short cutscene, 2 = glitch + announced to every server, 3 = mega rainbow
  function cutTier(d) { if (d.total >= 1e9) return 3; if (d.total >= 1e6) return 2; if (d.rar.i >= RAR.Epic.i || d.total >= 1e4) return 1; return 0; }
  // the server rolls every plant. luck multiplies every plant's chance; rarest is tried first.
  function roll(luck, zone, rnd) {
    rnd = rnd || Math.random;
    let plant = PLANTS[0];
    for (const p of BY_ODDS) { if (p.odds <= 2) break; if (rnd() < Math.min(1, luck / p.odds)) { plant = p; break; } }
    let bits = 0;
    for (const m of MUTS) {
      if (m.minZone != null && zone < m.minZone) continue; if (m.zone != null && zone !== m.zone) continue;
      if (rnd() < 1 / m.n) bits |= m.bit;
    }
    if ((bits & MUTS[0].bit) && (bits & MUTS[5].bit)) bits &= ~MUTS[0].bit;   // Huge beats Big
    return [plant.id, bits];
  }
  // money per second from a garden
  function incomeOf(garden) { let s = 0; for (const g of garden || []) if (g) s += valueOf(g.p, g.m); return s; }

  return { HUB, onStrip, slotPos, fmt, money, parseNum, odds, RARITIES, RAR, PLANTS, MUTS, mutNames, ZONES, CANYON, zoneAt, powerOf, throwPower, distOf, strengthFor, repsNeed,
    PERFECT, PERFECT_BOOST, comboMult, throwPowerFull, LAUNCH, RING_BONUS, RING_R, arcH, makeRings, flightPath, segPos, FAST_AFTER: 50, COOLDOWN: 1800, SEEDS, SLOTS0, SLOTS_MAX, slotCost, INV_MAX, FREE_LUCK, LUCKY_THROW, EVENTS, DAILY, INDEX_STEPS, indexFound, indexBonus, describe, valueOf, sellPrice, cutTier, roll, incomeOf };
});
