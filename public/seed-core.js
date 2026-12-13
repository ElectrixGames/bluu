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
  // m: the voxel model builder, c: its colors, e: glow. Odds are "1 in N" before luck.
  // z: only grows in that zone (its exclusive set). a: idle animation (sway by default; pulse, float, bob, spin, flick, swing).
  const P = (n, o, r, m, c, e, z, a) => ({ name: n, odds: o, rar: r, m, c, e: e || 0, z: z == null ? -1 : z, a: a || 'sway' });
  const PLANTS = [
    P('Sprout', 2, 'Common', 'sprout', ['#62c94a', '#8a5a36', '#9af07a']),
    P('Grass Tuft', 3, 'Common', 'tuft', ['#4fbf3a', '#7bdc5a', '#d8e86a']),
    P('Daisy', 4, 'Common', 'daisy', ['#ffffff', '#ffd21f', '#4caf3c']),
    P('Clover', 5, 'Common', 'clover', ['#3fb34f', '#2a8a3a', '#ffffff']),
    P('Fern', 6, 'Common', 'fern', ['#3a9a3a', '#5cc24c', '#6a4a2a']),
    P('Bamboo', 8, 'Common', 'bamboo', ['#8fcf4a', '#5aa83a', '#d8e88a']),
    P('Cactus', 10, 'Common', 'cactus', ['#3e9b4a', '#ff7ab0', '#2e7a3a']),
    P('Tulip', 14, 'Uncommon', 'tulip', ['#ff4d6d', '#3e9b3a', '#ffd21f']),
    P('Dandelion', 20, 'Uncommon', 'dandelion', ['#f4f4f4', '#ffd21f', '#4caf3c']),
    P('Rose Bush', 28, 'Uncommon', 'bush', ['#2f8a3a', '#e8283c', '#1f6a2a']),
    P('Lavender', 38, 'Uncommon', 'lavender', ['#9a6cff', '#5a9a4a', '#c8a8ff']),
    P('Pumpkin Vine', 50, 'Uncommon', 'pumpkin', ['#ff8a1f', '#3e8a2a', '#6a4a2a']),
    P('Corn Stalk', 70, 'Uncommon', 'corn', ['#6ab63a', '#ffd84a', '#d8c060']),
    P('Sunflower', 100, 'Uncommon', 'sunflower', ['#ffcc1f', '#6a3a1a', '#4caf3c']),
    P('Blueberry Bush', 150, 'Rare', 'bush', ['#2f7a4a', '#3a5aff', '#1f5a3a']),
    P('Bonsai', 220, 'Rare', 'bonsai', ['#3e9a4a', '#7a4a2a', '#c8643a']),
    P('Palm Tree', 320, 'Rare', 'palm', ['#3ec24a', '#a8743a', '#8a5a2a']),
    P('Blue Spruce', 450, 'Rare', 'spruce', ['#5aa0c8', '#6a4a2a', '#ffffff']),
    P('Cherry Blossom', 650, 'Rare', 'blossom', ['#ffb0d0', '#6a3a2a', '#ff7ab0']),
    P('Frost Lily', 850, 'Rare', 'lily', ['#bfeaff', '#ffffff', '#4ab0c8']),
    P('Snap Trap', 1000, 'Rare', 'trap', ['#5ac03a', '#e8283c', '#ffffff']),
    P('Crystal Fern', 1600, 'Epic', 'crystalfern', ['#7ef0ff', '#3ab8d8', '#e0fcff'], 0.45, -1, 'pulse'),
    P('Glowcap Mushroom', 2500, 'Epic', 'mushroom', ['#3affc8', '#e8f0e0', '#9affea'], 0.55, -1, 'pulse'),
    P('Desert Rose', 4000, 'Epic', 'desertrose', ['#ff8a6a', '#3e9b4a', '#ffd0a0']),
    P('Ice Pine', 7000, 'Epic', 'spruce', ['#d8f4ff', '#5a7a9a', '#bfefff'], 0.15),
    P('Amber Maple', 12000, 'Epic', 'maple', ['#ff9a1f', '#7a3a1a', '#ffcf4a']),
    P('Pitcher Plant', 25000, 'Epic', 'pitcher', ['#8a2a8a', '#5ac03a', '#ff6ad8']),
    P('Lava Bloom', 40000, 'Legendary', 'lavabloom', ['#ff4a1a', '#ffcf3a', '#2a1a1a'], 0.8, -1, 'float'),
    P('Thunder Oak', 60000, 'Legendary', 'oak', ['#4a5ac8', '#4a3a3a', '#ffe94a'], 0.2, -1, 'pulse'),
    P('Aurora Fern', 90000, 'Legendary', 'aurora', ['#3affb0', '#6a8aff', '#d070ff'], 0.6, -1, 'pulse'),
    P('Sunstone Tulip', 130000, 'Legendary', 'tulip', ['#ffb01f', '#e8a020', '#fff0a0'], 0.7, -1, 'pulse'),
    P('Coral Bloom', 180000, 'Legendary', 'coral', ['#ff6a8a', '#ffa07a', '#ff3a6a']),
    P('Phoenix Palm', 250000, 'Legendary', 'palm', ['#ff6a1a', '#ffcf3a', '#c83a1a'], 0.6, -1, 'float'),
    P('Star Lotus', 400000, 'Mythic', 'lotus', ['#ffe6ff', '#ff8ad8', '#4ad0ff'], 0.6, -1, 'float'),
    P('Cloud Willow', 650000, 'Mythic', 'willow', ['#f4f8ff', '#b8c8e8', '#ffffff'], 0.3, -1, 'swing'),
    P('Moonpetal', 1e6, 'Mythic', 'moon', ['#cfd8ff', '#5a6ab8', '#fff8c8'], 0.7, -1, 'pulse'),
    P('Dragonfruit Tree', 1.6e6, 'Mythic', 'fruittree', ['#3ac07a', '#ff2a8a', '#5a3a2a']),
    P('Comet Vine', 2.5e6, 'Mythic', 'comet', ['#6ad8ff', '#ffffff', '#2a4a8a'], 0.8, -1, 'float'),
    P('Void Orchid', 5e6, 'Divine', 'orchid', ['#2a0a4a', '#c04aff', '#ffffff'], 0.7, -1, 'pulse'),
    P('Celestial Sequoia', 9e6, 'Divine', 'sequoia', ['#ffe08a', '#c8a060', '#ffffff'], 0.5, -1, 'float'),
    P('Prism Rose', 16e6, 'Divine', 'prism', ['#ffffff', '#8affff', '#ff8aff'], 0.9, -1, 'spin'),
    P('Halo Lily', 28e6, 'Divine', 'halo', ['#ffffff', '#ffe066', '#bfe8ff'], 0.9, -1, 'bob'),
    P('World Tree', 50e6, 'Divine', 'worldtree', ['#5ad04a', '#8a6a4a', '#ffe066'], 0.3, -1, 'float'),
    P('Glitch Tree', 1e9, 'Secret', 'glitch', ['#ff2ad8', '#2affff', '#0a0a12'], 1, -1, 'flick'),
    P('Null Sprout', 1e10, 'Secret', 'null', ['#0a0a12', '#ffffff', '#ff2a4a'], 1, -1, 'bob'),
    // ---- zone-only sets: these grow only where they are found (z = the zone) ----
    // Meadow
    P('Buttercup', 6, 'Common', 'cup', ['#ffe03a', '#ff9a1a', '#4caf3c'], 0, 0),
    P('Bluebell', 18, 'Uncommon', 'bell', ['#5a7aff', '#bcd0ff', '#3e9b3a'], 0, 0),
    P('Mossy Stump', 35, 'Uncommon', 'stump', ['#5ac04a', '#7a4f2a', '#d8b080'], 0, 0),
    P('Bee Balm', 240, 'Rare', 'balm', ['#ff3a8a', '#ffd21f', '#3e9b3a'], 0, 0, 'float'),
    P('Meadow Queen', 3000, 'Epic', 'queen', ['#ffffff', '#ffcf1f', '#4caf3c'], 0.3, 0, 'pulse'),
    // Birch Woods
    P('Toadstool Ring', 9, 'Common', 'shroomring', ['#e8283c', '#ffffff', '#f0e8d8'], 0, 1),
    P('Birch Sapling', 24, 'Uncommon', 'sapling', ['#9ad84a', '#eeeae0', '#3a3a3a'], 0, 1),
    P('Foxglove', 90, 'Uncommon', 'foxglove', ['#d05ad8', '#fff0ff', '#3e9b3a'], 0, 1),
    P('Owl Oak', 900, 'Rare', 'owltree', ['#4fae3a', '#7a4f2a', '#b08a5a'], 0, 1, 'bob'),
    P('Silver Birch', 15000, 'Epic', 'birchtree', ['#d8e8f0', '#f4f4f4', '#9ff0ff'], 0.4, 1, 'pulse'),
    // Sunflower Fields
    P('Wheat Sheaf', 7, 'Common', 'wheat', ['#e8c860', '#c8a040', '#8a6a2a'], 0, 2),
    P('Poppy', 16, 'Uncommon', 'poppy', ['#ff3a2a', '#1a1a1a', '#4caf3c'], 0, 2),
    P('Strawberry Patch', 60, 'Uncommon', 'berry', ['#ff2a4a', '#ffe066', '#3e9b3a'], 0, 2),
    P('Giant Sunflower', 500, 'Rare', 'sunflower', ['#ffb01f', '#4a2a10', '#3e8a2a'], 0, 2, 'swing'),
    P('Honey Hive Bush', 8000, 'Epic', 'hive', ['#3e9b3a', '#ffb81f', '#6a4a1a'], 0.2, 2, 'float'),
    // Desert Mesa
    P('Tumbleweed', 8, 'Common', 'tumble', ['#c8a060', '#8a6a3a', '#e8d090'], 0, 3, 'spin'),
    P('Barrel Cactus', 30, 'Uncommon', 'barrel', ['#3e9b4a', '#ff5a8a', '#f0f0d0'], 0, 3),
    P('Aloe', 160, 'Rare', 'aloe', ['#6ac08a', '#ff8a3a', '#d8f0c8'], 0, 3),
    P('Sand Lily', 2000, 'Epic', 'lily', ['#ffd8a0', '#ff8a5a', '#c8a060'], 0.2, 3),
    P('Mirage Palm', 70000, 'Legendary', 'palm', ['#7af0ff', '#e8c878', '#c8a060'], 0.5, 3, 'pulse'),
    // Frost Pines
    P('Snowdrop', 12, 'Common', 'snowdrop', ['#ffffff', '#7ad84a', '#3e8a4a'], 0, 4),
    P('Frostberry Bush', 45, 'Uncommon', 'bush', ['#3a7a6a', '#9fe6ff', '#2a5a5a'], 0.1, 4),
    P('Icicle Fern', 700, 'Rare', 'icicle', ['#5ac0a0', '#dff8ff', '#3a6a5a'], 0.3, 4, 'pulse'),
    P('Winter Rose', 6000, 'Epic', 'rose', ['#bfe8ff', '#ffffff', '#3a6a5a'], 0.2, 4),
    P('Glacier Heart', 150000, 'Legendary', 'heart', ['#7ad8ff', '#e8f8ff', '#3aa0d8'], 0.7, 4, 'pulse'),
    // Crystal Caves
    P('Quartz Sprout', 40, 'Uncommon', 'quartz', ['#f0e8ff', '#c8b0ff', '#5a4a7a'], 0.4, 5, 'pulse'),
    P('Geode Bloom', 400, 'Rare', 'geode', ['#c07aff', '#8a7a6a', '#ff8ad8'], 0.5, 5),
    P('Amethyst Bush', 5000, 'Epic', 'gembush', ['#a05aff', '#e0c0ff', '#3a2a5a'], 0.5, 5, 'pulse'),
    P('Diamond Lily', 120000, 'Legendary', 'diamond', ['#e8ffff', '#7af0ff', '#4a8a9a'], 0.8, 5, 'float'),
    P('Prism Cluster', 700000, 'Mythic', 'cluster', ['#ff8aff', '#8affff', '#ffff8a'], 0.8, 5, 'pulse'),
    // Mushroom Grove
    P('Puffball', 20, 'Uncommon', 'puff', ['#f0e8d8', '#d8c8a8', '#a08a6a'], 0, 6, 'bob'),
    P('Spotted Cap', 300, 'Rare', 'mushroom', ['#ff5aa8', '#f0e8d8', '#ffffff'], 0.2, 6),
    P('Jelly Shroom', 3500, 'Epic', 'jelly', ['#5affd8', '#c8fff0', '#ff8ad8'], 0.6, 6, 'bob'),
    P('Spore King', 200000, 'Legendary', 'sporeking', ['#8a5ad0', '#f0e8d8', '#ffe066'], 0.5, 6, 'float'),
    P('Dreamcap', 1.2e6, 'Mythic', 'dreamcap', ['#ff9ad0', '#9ad0ff', '#d0ff9a'], 0.6, 6, 'float'),
    // Volcano
    P('Ash Fern', 60, 'Uncommon', 'fern', ['#5a5a5a', '#8a8a8a', '#2a2a2a'], 0, 7),
    P('Cinder Cactus', 800, 'Rare', 'cactus', ['#3a2a2a', '#ff6a1a', '#ffcf3a'], 0.3, 7, 'pulse'),
    P('Magma Lotus', 20000, 'Epic', 'lotus', ['#ff5a1a', '#ffcf3a', '#2a1a1a'], 0.7, 7, 'float'),
    P('Obsidian Rose', 300000, 'Legendary', 'rose', ['#1a1a2a', '#ff3a1a', '#3a2a3a'], 0.4, 7, 'pulse'),
    P('Inferno Tree', 3e6, 'Mythic', 'infernotree', ['#ff4a1a', '#ffd23a', '#1a1010'], 0.9, 7, 'float'),
    // Sky Islands
    P('Cloud Puff', 150, 'Rare', 'cloudplant', ['#ffffff', '#9fd8ff', '#8ac06a'], 0.2, 8, 'bob'),
    P('Wind Chime Vine', 2500, 'Epic', 'chime', ['#d8e0e8', '#7ad84a', '#8a6a4a'], 0.3, 8, 'swing'),
    P('Feather Palm', 80000, 'Legendary', 'feather', ['#ffffff', '#c8a878', '#9fd8ff'], 0.2, 8, 'swing'),
    P('Skybloom', 900000, 'Mythic', 'skybloom', ['#ffb0e0', '#fff0a0', '#6fd24a'], 0.6, 8, 'float'),
    P('Thunderhead', 8e6, 'Divine', 'thunder', ['#5a6a8a', '#4a3a3a', '#ffe94a'], 0.6, 8, 'pulse'),
    // Void Rift
    P('Void Fern', 1200, 'Epic', 'fern', ['#3a1a6a', '#c04aff', '#1a0a2a'], 0.5, 9, 'pulse'),
    P('Shadow Lily', 100000, 'Legendary', 'lily', ['#2a1a3a', '#8a4aff', '#120a1a'], 0.5, 9),
    P('Rift Orchid', 1.5e6, 'Mythic', 'orchid', ['#1a0a30', '#4affd8', '#ff4ad8'], 0.8, 9, 'pulse'),
    P('Black Hole Bloom', 12e6, 'Divine', 'blackhole', ['#05020c', '#ff9a3a', '#3a1a6a'], 0.9, 9, 'spin'),
    P('Eclipse Tree', 40e6, 'Divine', 'eclipse', ['#05020c', '#fff0c0', '#2a1a3a'], 0.9, 9, 'pulse'),
    // Glitch End
    P('Pixel Flower', 2000, 'Epic', 'pixel', ['#ff2ad8', '#ffe066', '#2affff'], 0.6, 10, 'flick'),
    P('Error Bush', 180000, 'Legendary', 'errorbush', ['#ff2ad8', '#0a0a12', '#ffe94a'], 0.7, 10, 'flick'),
    P('Lag Spike', 2e6, 'Mythic', 'lagspike', ['#2affff', '#ff2ad8', '#ffffff'], 0.9, 10, 'flick'),
    P('Missing Texture', 20e6, 'Divine', 'missing', ['#ff00ff', '#0a0a0a', '#8a8a8a'], 0.6, 10, 'spin'),
    P('Stack Overflow', 3e9, 'Secret', 'overflow', ['#2affff', '#ff2ad8', '#ffffff'], 1, 10, 'flick'),
    // Candy Coast
    P('Gumdrop Bush', 3000, 'Epic', 'gumdrop', ['#ff5a8a', '#5ad8ff', '#ffd21f'], 0.3, 11, 'bob'),
    P('Lollipop Tree', 60000, 'Legendary', 'lollipop', ['#ff4a8a', '#ffffff', '#f4f0e8'], 0.3, 11, 'spin'),
    P('Candy Cane Vine', 500000, 'Mythic', 'cane', ['#ff2a3a', '#ffffff', '#3ac06a'], 0.3, 11),
    P('Cotton Candy Cloud', 6e6, 'Divine', 'cotton', ['#ffb0d8', '#b0d8ff', '#f4f0e8'], 0.5, 11, 'bob'),
    P('Sugar Crown', 2e9, 'Secret', 'crown', ['#ffd0e8', '#ff7ab0', '#ffe066'], 1, 11, 'bob'),
    // Deep Ocean
    P('Sea Kelp', 5000, 'Epic', 'kelp', ['#3a8a4a', '#6ac05a', '#c8a03a'], 0.1, 12, 'swing'),
    P('Anemone', 90000, 'Legendary', 'anemone', ['#ff6ab0', '#ff9a5a', '#ffe0f0'], 0.5, 12, 'swing'),
    P('Pearl Clam', 800000, 'Mythic', 'clam', ['#8aa0c8', '#ffffff', '#3a5a8a'], 0.6, 12, 'pulse'),
    P('Abyss Lantern', 10e6, 'Divine', 'lantern', ['#1a3a5a', '#7affe8', '#0a1a2a'], 0.9, 12, 'bob'),
    P('Leviathan Coral', 5e9, 'Secret', 'leviathan', ['#2affc8', '#1a4a8a', '#ffe066'], 1, 12, 'swing'),
    // Clockwork Ruins
    P('Gear Sprout', 8000, 'Epic', 'gear', ['#c8963a', '#6a4a2a', '#e8d8a0'], 0.2, 13, 'spin'),
    P('Brass Bloom', 150000, 'Legendary', 'brass', ['#e8a03a', '#a0703a', '#fff0c0'], 0.4, 13, 'pulse'),
    P('Pendulum Willow', 1.2e6, 'Mythic', 'pendulum', ['#8a9a5a', '#6a5a3a', '#ffcf3a'], 0.3, 13, 'swing'),
    P('Clocktower Tree', 15e6, 'Divine', 'clocktree', ['#fff8e0', '#6a5a4a', '#2a2a2a'], 0.6, 13, 'pulse'),
    P('Time Lotus', 8e9, 'Secret', 'timelotus', ['#ffe8a0', '#4ad0ff', '#c8963a'], 1, 13, 'bob'),
    // Aurora Peaks
    P('Polar Fern', 12000, 'Epic', 'fern', ['#3affb0', '#9fd8ff', '#2a5a5a'], 0.5, 14, 'pulse'),
    P('Northern Lily', 200000, 'Legendary', 'lily', ['#c8ffe8', '#d070ff', '#3a6a7a'], 0.6, 14, 'pulse'),
    P('Aurora Willow', 2e6, 'Mythic', 'willow', ['#3affb0', '#6a5a7a', '#d070ff'], 0.7, 14, 'swing'),
    P('Starlight Pine', 25e6, 'Divine', 'spruce', ['#2a3a6a', '#3a2a2a', '#fff8c8'], 0.6, 14, 'float'),
    P('Borealis Crown', 1.2e10, 'Secret', 'borealis', ['#3affb0', '#d070ff', '#4ad0ff'], 1, 14, 'bob'),
    // The Singularity
    P('Gravity Well', 300000, 'Legendary', 'gravitywell', ['#120a24', '#c04aff', '#8a8aa0'], 0.6, 15, 'spin'),
    P('Quasar Bloom', 3e6, 'Mythic', 'quasar', ['#ffffff', '#4ad0ff', '#2a1a4a'], 1, 15, 'pulse'),
    P('Dark Matter Tree', 30e6, 'Divine', 'darkmatter', ['#0a0612', '#7a4aff', '#ffffff'], 0.8, 15, 'float'),
    P('Cosmic Seedling', 60e6, 'Divine', 'cosmic', ['#ff8ad8', '#4ad0ff', '#7ad84a'], 0.9, 15, 'spin'),
    P('The First Seed', 3e10, 'Secret', 'firstseed', ['#fff0c0', '#ffffff', '#7ad84a'], 1, 15, 'bob'),
  ];
  PLANTS.forEach((p, i) => { p.id = i; p.r = RAR[p.rar]; });
  const BY_ODDS = PLANTS.slice().sort((a, b) => b.odds - a.odds);   // rarest first

  /* ---------- mutations ---------- */
  // chance: 1 in N per throw. value: multiplies $/s. Each one is rolled on its own and they stack.
  // zones / weather: if set, it only drops in those zones or during that weather (weather boosts are in WEATHER).
  // New mutations go at the end: a plant is saved as [plant, bits], so the order must never change.
  const MUTS = [
    { k: 'Big', n: 8, v: 2, col: '#9adf6a', scale: 1.5, desc: 'Grows half again as big.' },
    { k: 'Golden', n: 40, v: 5, col: '#ffcf1f', desc: 'Solid gold.' },
    { k: 'Frozen', n: 80, v: 4, col: '#9fe6ff', zones: [4, 14], weather: ['snow'], desc: 'Only in Frost Pines, Aurora Peaks or while it snows.' },
    { k: 'Molten', n: 120, v: 6, col: '#ff5a1a', zones: [7], weather: ['meteor'], desc: 'Only in the Volcano or during a meteor shower.' },
    { k: 'Rainbow', n: 400, v: 15, col: '#ff6ad8', desc: 'Every colour at once.' },
    { k: 'Huge', n: 1000, v: 25, col: '#4aa3ff', scale: 3, desc: 'Three times as big.' },
    { k: 'Glitched', n: 50000, v: 100, col: '#2affff', desc: 'Not supposed to exist.' },
    { k: 'Electric', n: 150, v: 8, col: '#ffe94a', zones: [13], weather: ['storm'], desc: 'Only in Clockwork Ruins or during a thunderstorm.' },
    { k: 'Shadow', n: 300, v: 12, col: '#8a5ad0', zones: [9], weather: ['blood'], desc: 'Only in the Void Rift or under a blood moon.' },
    { k: 'Crystal', n: 250, v: 10, col: '#9ff0ff', zones: [5, 14], desc: 'Only in Crystal Caves or Aurora Peaks.' },
    { k: 'Celestial', n: 2000, v: 40, col: '#b8a8ff', zones: [8, 15], weather: ['meteor'], desc: 'Only in Sky Islands, The Singularity or during a meteor shower.' },
    { k: 'Corrupted', n: 5000, v: 60, col: '#ff2a4a', zones: [10, 15], weather: ['blood'], desc: 'Only in Glitch End, The Singularity or under a blood moon.' },
    { k: 'Ancient', n: 10000, v: 80, col: '#d8c890', zones: [3, 13], desc: 'Only in Desert Mesa or Clockwork Ruins.' },
  ];
  MUTS.forEach((m, i) => { m.bit = 1 << i; m.i = i; });
  const MUT = {}; MUTS.forEach(m => { MUT[m.k] = m; });
  const mutNames = (bits) => MUTS.filter(m => bits & m.bit).map(m => m.k);

  /* ---------- weather: every few minutes the canyon gets some, and it boosts certain mutations ---------- */
  // boost: that mutation is N times as likely. allow: mutations that can drop anywhere while it lasts.
  const WEATHER = {
    rain: { name: 'Rain', icon: '🌧️', col: '#6ab0ff', desc: 'Rainbow mutations are 3x as likely!', boost: { Rainbow: 3 } },
    snow: { name: 'Snowfall', icon: '❄️', col: '#cfefff', desc: 'Frozen can drop in every zone, 2x as often!', boost: { Frozen: 2 } },
    storm: { name: 'Thunderstorm', icon: '⛈️', col: '#ffe94a', desc: 'Electric can drop in every zone, 2x as often!', boost: { Electric: 2 } },
    sun: { name: 'Sunbeams', icon: '☀️', col: '#ffcf1f', desc: 'Golden mutations are 3x as likely!', boost: { Golden: 3 } },
    meteor: { name: 'Meteor Shower', icon: '☄️', col: '#ff8a3a', desc: 'Celestial and Molten can drop in every zone!', boost: { Celestial: 2 } },
    blood: { name: 'Blood Moon', icon: '🌑', col: '#ff3a4a', desc: 'Shadow and Corrupted can drop in every zone, 2x as often!', boost: { Shadow: 2, Corrupted: 2 } },
  };
  const WEATHER_DUR = 180, WEATHER_GAP = [240, 420];   // 3 minutes of weather, then 4 to 7 minutes of clear sky
  // can mutation m drop here, now? and how much likelier is it?
  const mutCan = (m, zone, w) => (!m.zones && !m.weather) || (m.zones && m.zones.indexOf(zone) >= 0) || (m.weather && m.weather.indexOf(w) >= 0);
  const mutBoost = (m, w) => (w && WEATHER[w] && WEATHER[w].boost[m.k]) || 1;

  /* ---------- zones down the canyon ---------- */
  // each zone is longer and luckier than the last. s: where it starts (blocks from the launch strip).
  const Z = (name, len, luck, v) => ({ name, len, luck, ...v });
  const ZONES = [
    Z('Meadow', 40, 1, { gnd: '#6fd24a', wall: '#9a6a3e', top: '#5cc23a', skyT: '#3f8fe8', skyH: '#bfe4ff', fog: '#cbe8ff', props: ['oak', 'flower', 'bush'] }),
    Z('Birch Woods', 50, 1.5, { gnd: '#86d65a', wall: '#8f6a48', top: '#7cd24a', skyT: '#4a98ea', skyH: '#d0ecff', fog: '#d6eeff', props: ['birch', 'flower', 'mushroomS'] }),
    Z('Sunflower Fields', 60, 2, { gnd: '#a8d84a', wall: '#a8783a', top: '#c8d83a', skyT: '#4aa0f0', skyH: '#fff0c0', fog: '#fff4d6', props: ['sunflower', 'flower', 'hay'] }),
    Z('Desert Mesa', 75, 3, { gnd: '#f0c878', wall: '#d0703a', top: '#e8a858', skyT: '#5aa8e8', skyH: '#ffe0b0', fog: '#ffe6c0', props: ['cactus', 'rock', 'skull'] }),
    Z('Frost Pines', 90, 5, { gnd: '#eef6ff', wall: '#8a9ab0', top: '#ffffff', skyT: '#6a9ad8', skyH: '#e8f2ff', fog: '#eaf2ff', props: ['pine', 'snowman', 'ice'], fx: 'snow' }),
    Z('Crystal Caves', 110, 8, { gnd: '#4a3a7a', wall: '#3a2a5a', top: '#6a4ab0', skyT: '#1a1040', skyH: '#5a3a9a', fog: '#3a2a6a', props: ['crystal', 'crystal', 'rock'], dark: 0.55 }),
    Z('Mushroom Grove', 130, 12, { gnd: '#5ac8a8', wall: '#6a4a8a', top: '#8a5ad0', skyT: '#4a3a9a', skyH: '#ff9ad0', fog: '#e8a8d8', props: ['shroom', 'shroom', 'mushroomS'], dark: 0.2 }),
    Z('Volcano', 155, 20, { gnd: '#3a2a2a', wall: '#2a1a1a', top: '#4a2a1a', skyT: '#3a0a0a', skyH: '#ff6a2a', fog: '#8a3a1a', props: ['lava', 'rock', 'ember'], dark: 0.35, fx: 'ember' }),
    Z('Sky Islands', 185, 35, { gnd: '#f4fbff', wall: '#c8e4ff', top: '#ffffff', skyT: '#3aa0ff', skyH: '#e0f6ff', fog: '#e8f8ff', props: ['cloud', 'island', 'flower'] }),
    Z('Void Rift', 220, 60, { gnd: '#1a1030', wall: '#120a24', top: '#3a1a6a', skyT: '#05020c', skyH: '#2a0a4a', fog: '#1a0a30', props: ['voidspike', 'crystal', 'orb'], dark: 0.6, stars: 1, fx: 'star' }),
    Z('Glitch End', 260, 100, { gnd: '#0a0a12', wall: '#14141f', top: '#ff2ad8', skyT: '#000000', skyH: '#1a0a2a', fog: '#0a0612', props: ['glitch', 'glitch', 'orb'], dark: 0.65, stars: 1, glitch: 1 }),
    // late game
    Z('Candy Coast', 300, 160, { gnd: '#ffe0ee', wall: '#ff8ab8', top: '#fff4f8', skyT: '#ff9ad8', skyH: '#fff0c8', fog: '#ffe8f0', props: ['lolli', 'cane', 'gumdrop'], band: ['#ffffff', 0], fx: 'candy' }),
    Z('Deep Ocean', 340, 250, { gnd: '#e8d8a8', wall: '#1a4a7a', top: '#2a6a9a', skyT: '#02162e', skyH: '#1a6a9a', fog: '#0a3a6a', props: ['kelp', 'coralP', 'clamP'], dark: 0.45, band: ['#2a8ab8', 0.15], fx: 'bubble' }),
    Z('Clockwork Ruins', 380, 400, { gnd: '#8a7a6a', wall: '#6a5a4a', top: '#c8963a', skyT: '#4a3a2a', skyH: '#e8b878', fog: '#c8a070', props: ['gearP', 'pipe', 'pillar'], dark: 0.2, band: ['#c8963a', 0.1], fx: 'spark' }),
    Z('Aurora Peaks', 430, 650, { gnd: '#e8f4ff', wall: '#5a6a8a', top: '#f4faff', skyT: '#04102a', skyH: '#2a8a7a', fog: '#1a3a4a', props: ['pine', 'icespire', 'ice'], dark: 0.4, stars: 1, aurora: 1, band: ['#9fe6ff', 0.25], fx: 'snow' }),
    Z('The Singularity', 500, 1000, { gnd: '#0a0612', wall: '#05020c', top: '#7a4aff', skyT: '#000000', skyH: '#2a0a3a', fog: '#05020c', props: ['ringP', 'shard', 'orb'], dark: 0.7, stars: 1, band: ['#7a4aff', 0.9], fx: 'star' }),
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
  const comboMult = (streak, max) => Math.min(max || 1.5, 1 + 0.1 * streak);   // perfects in a row before this one: x1.1, x1.2 … x1.5
  const perfectAt = (perk) => (perk && perk.perfect) || PERFECT;
  const throwPowerFull = (acc, strength, streak, perk) => throwPower(acc, strength) * (acc >= perfectAt(perk) ? PERFECT_BOOST * comboMult(streak, perk && perk.combo) : 1);

  /* ---------- the flight: an arc down the canyon, extended by boost rings ---------- */
  // The server picks the base distance and where the rings float; the client steers the seed left and right and
  // reports which rings it flew through; both sides then work out the same path (and so the same landing spot).
  const LAUNCH = { z: -1, y: 2.2 }, RING_BONUS = 0.08, RING_R = 2.2;
  const arcH = (len) => Math.min(70, 6 + len * 0.16);
  // rings sit on the arc at fraction f of the way, at sideways position x
  function makeRings(rnd, base, extra) {
    const n = Math.min(5, (base < 22 ? 0 : base < 60 ? 1 : base < 150 ? 2 : base < 400 ? 3 : 4) + (extra || 0)), out = [];
    for (let i = 0; i < n; i++) out.push({ f: +(0.2 + (i + 0.15 + rnd() * 0.7) * (0.6 / n)).toFixed(3), x: +((rnd() - 0.5) * 9).toFixed(2) });
    return out;
  }
  // hits: indexes of rings flown through, in order. Each hit starts a new, longer arc from that ring.
  // rb: ring boosts x (a seed perk). bn: extra bounces on landing, +3% distance each.
  function flightPath(base, rings, hits, rb, bn) {
    const segs = [{ z0: LAUNCH.z, y0: LAUNCH.y, z1: base, H: arcH(base - LAUNCH.z), f0: 0 }], pts = [];
    for (let k = 0; k < rings.length; k++) {
      const s = segs[segs.length - 1], r = rings[k], u = Math.max(0.02, (r.f - s.f0) / (1 - s.f0));
      const pt = { z: s.z0 + (s.z1 - s.z0) * u, y: s.y0 + (0.3 - s.y0) * u + 4 * s.H * u * (1 - u), x: r.x, seg: segs.length - 1, u };
      pts.push(pt);
      if (hits.indexOf(k) >= 0) { const z1 = Math.min(CANYON - 3, s.z1 + base * RING_BONUS * (rb || 1)); segs.push({ z0: pt.z, y0: pt.y, z1, H: Math.min(40, 2 + (z1 - pt.z) * 0.1), f0: r.f, boost: 1 }); }
    }
    const end = segs[segs.length - 1].z1;
    return { segs, rings: pts, end, dist: Math.min(CANYON - 3, end * (1 + 0.03 * (bn || 0))) };
  }
  const segPos = (s, u) => ({ z: s.z0 + (s.z1 - s.z0) * u, y: s.y0 + (0.3 - s.y0) * u + 4 * s.H * u * (1 - u) });

  /* ---------- seeds (bought once, kept forever) ---------- */
  // trail: how it looks flying. perk: late seeds do something extra (the server applies it):
  //   dist: base distance x, ring: extra boost rings, rb: ring boosts x, bn: extra bounces (+3% distance each),
  //   perfect: the PERFECT band starts lower (wider), combo: highest combo, mut: mutations x as likely, rr: rings this much bigger
  const S = (name, luck, cost, col, acc, shape, trail, perk) => ({ name, luck, cost, col, acc, shape, trail, perk: perk || null });
  const SEEDS = [
    S('Plain Seed', 1, 0, '#8a5a36', '#c89a6a', 'oval', 'dust'),
    S('Pebble Seed', 1.3, 500, '#9aa0a8', '#d8dce0', 'round', 'pebble'),
    S('Acorn Seed', 1.7, 9000, '#a8682a', '#6a3a1a', 'acorn', 'leaf'),
    S('Clover Seed', 2.2, 150000, '#3ac04a', '#8af07a', 'round', 'clover'),
    S('Honey Seed', 3, 2.2e6, '#ffb81f', '#fff0a0', 'drop', 'honey'),
    S('Frost Seed', 4, 33e6, '#9fe6ff', '#ffffff', 'spike', 'snow'),
    S('Amethyst Seed', 5.5, 500e6, '#a05aff', '#e0c0ff', 'gem', 'gem'),
    S('Spore Seed', 7.5, 7.5e9, '#3affc8', '#ff6ad8', 'acorn', 'spore'),
    S('Ember Seed', 10, 110e9, '#ff5a1a', '#ffd23a', 'drop', 'fire', { text: 'Hot start: +5% throw distance', dist: 1.05 }),
    S('Cloud Seed', 14, 1.7e12, '#ffffff', '#9fd8ff', 'round', 'cloud', { text: 'Bouncy: +1 bounce (+3% distance)', bn: 1 }),
    S('Comet Seed', 19, 25e12, '#4ad0ff', '#ffffff', 'spike', 'comet', { text: '+1 boost ring every throw', ring: 1 }),
    S('Void Seed', 25, 380e12, '#2a0a4a', '#c04aff', 'gem', 'void', { text: 'Wider PERFECT band', perfect: 0.9 }),
    S('Prism Seed', 32, 5.6e15, '#ffffff', '#ff8aff', 'gem', 'prism', { text: 'Boost rings push 50% further', rb: 1.5 }),
    S('Glitch Seed', 40, 85e15, '#0a0a12', '#2affff', 'spike', 'glitch', { text: 'Mutations 1.5x as likely', mut: 1.5 }),
    S('Candy Seed', 52, 1.3e18, '#ff7ab0', '#ffffff', 'round', 'candy', { text: '+2 bounces (+6% distance)', bn: 2 }),
    S('Pearl Seed', 66, 2e19, '#f0f4ff', '#9fd8ff', 'round', 'bubble', { text: 'Bigger boost rings, +1 ring', rr: 1.35, ring: 1 }),
    S('Cog Seed', 84, 3e20, '#c8963a', '#5a4a3a', 'gem', 'spark', { text: 'Wider PERFECT band, combo up to x1.75', perfect: 0.9, combo: 1.75 }),
    S('Aurora Seed', 105, 4.5e21, '#3affb0', '#d070ff', 'spike', 'aurora', { text: 'Mutations 2x as likely', mut: 2 }),
    S('Nebula Seed', 130, 7e22, '#5a2aa0', '#ff8ad8', 'drop', 'nebula', { text: '+10% distance, +1 ring, rings push 50% further', dist: 1.1, ring: 1, rb: 1.5 }),
    S('Singularity Seed', 160, 1e24, '#05020c', '#ffffff', 'gem', 'singularity', { text: 'All of it: +10% distance, +2 bounces, +1 ring, wide PERFECT, mutations 2x', dist: 1.1, bn: 2, ring: 1, rb: 1.5, perfect: 0.9, combo: 1.75, mut: 2, rr: 1.35 }),
  ];

  const perkOf = (i) => (SEEDS[i] && SEEDS[i].perk) || {};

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
  // slots 18-23 (1.4) sit in the fence extension on the side facing the middle: 2 across, 3 deep
  const slotPos = (plot, k) => {
    const P = HUB.plots[plot];
    if (k >= 18) { const j = k - 18; return { x: P.x - P.side * (9.4 + (j % 2) * 2.5), z: P.z + (Math.floor(j / 2) - 1) * 2.8 }; }
    return { x: P.x + ((k % 6) - 2.5) * 2.5 * -P.side, z: P.z + (Math.floor(k / 6) - 1) * 2.8 };
  };

  /* ---------- the garden ---------- */
  const SLOTS0 = 6, SLOTS_MAX = 24;   // 18 fit inside the fence; the last 6 need the bigger fence (1.4)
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
  // zone-only plants are skipped outside their zone. weather: the current weather key. mutLuck: a seed perk.
  function roll(luck, zone, rnd, weather, mutLuck) {
    rnd = rnd || Math.random;
    let plant = PLANTS[0];
    for (const p of BY_ODDS) { if (p.odds <= 2) break; if (p.z >= 0 && p.z !== zone) continue; if (rnd() < Math.min(1, luck / p.odds)) { plant = p; break; } }
    let bits = 0;
    for (const m of MUTS) {
      if (!mutCan(m, zone, weather)) continue;
      if (rnd() < Math.min(1, mutBoost(m, weather) * (mutLuck || 1) / m.n)) bits |= m.bit;
    }
    if ((bits & MUTS[0].bit) && (bits & MUTS[5].bit)) bits &= ~MUTS[0].bit;   // Huge beats Big
    return [plant.id, bits];
  }
  // money per second from a garden
  function incomeOf(garden) { let s = 0; for (const g of garden || []) if (g) s += valueOf(g.p, g.m); return s; }


  /* ---------- 1.4: progression ---------- */
  // pull-up bars come in five tiers. need: strength to use one. mult: strength per rep x
  const BAR_TIERS = [
    { name: 'Wood Bar', need: 0, mult: 1, post: '#a8743a', bar: '#6a4422', glow: 0 },
    { name: 'Iron Bar', need: 2500, mult: 2, post: '#7a828c', bar: '#3a424c', glow: 0 },
    { name: 'Gold Bar', need: 150000, mult: 4, post: '#ffcf3a', bar: '#e8a010', glow: 0.35 },
    { name: 'Crystal Bar', need: 8e6, mult: 8, post: '#9fe6ff', bar: '#c79aff', glow: 0.7 },
    { name: 'Cosmic Bar', need: 4e8, mult: 16, post: '#2a1a5a', bar: '#ff6ad8', glow: 1 },
  ];
  HUB.bars = [{ x: -27, z: -16, tier: 0 }, { x: -20, z: -16, tier: 0 }, { x: -13, z: -16, tier: 1 }, { x: -27, z: -23.5, tier: 2 }, { x: -20, z: -23.5, tier: 3 }, { x: -13, z: -23.5, tier: 4 }];
  HUB.eggs = { x: -20, z: -60 }; HUB.altar = { x: 20, z: -60 };
  // the rhythm ring: a rep on the beat counts twice
  const BEAT = 0.5, BEAT_WIN = 0.12;
  // the weight belt: +25% strength per rep for each level
  const BELT_MAX = 10, beltCost = (l) => Math.round(2500 * Math.pow(9, l)), beltMult = (l) => 1 + 0.25 * (l || 0);

  // pets: hatched from eggs. kind: what they boost. amt: +amt (0.1 = +10%). Shiny: x1.5, Huge: x3. ids never change (append only).
  const PET_KINDS = { luck: { icon: '🍀', name: 'Luck' }, money: { icon: '💵', name: 'Money' }, str: { icon: '💪', name: 'Strength' }, dist: { icon: '📏', name: 'Throw distance' } };
  const PT = (name, r, kind, amt, shape, c1, c2) => ({ name, r: RAR[r], kind, amt, shape, c1, c2 });
  const PETS = [
    PT('Puddle Pup', 'Common', 'money', 0.05, 'pup', '#c8a070', '#ffffff'),
    PT('Clover Bunny', 'Common', 'luck', 0.05, 'bunny', '#f0f0f0', '#6ad84a'),
    PT('Pebble Mole', 'Uncommon', 'str', 0.1, 'mole', '#6a5a50', '#ffb0b0'),
    PT('Petal Bee', 'Rare', 'dist', 0.03, 'bee', '#ffd23a', '#2a2a2a'),
    PT('Sunny Chick', 'Epic', 'luck', 0.15, 'chick', '#ffe85a', '#ff9a2a'),
    PT('Moss Fox', 'Uncommon', 'money', 0.15, 'fox', '#5aa04a', '#f0f0d0'),
    PT('Burrow Squirrel', 'Rare', 'str', 0.25, 'squirrel', '#b06a2a', '#f0d0a0'),
    PT('Fern Fawn', 'Rare', 'luck', 0.2, 'deer', '#c08a50', '#ffffff'),
    PT('Dusk Owl', 'Epic', 'dist', 0.06, 'owl', '#5a4a8a', '#ffd23a'),
    PT('Glimmer Moth', 'Legendary', 'money', 0.4, 'moth', '#e8e0ff', '#7affd0'),
    PT('Geode Turtle', 'Rare', 'str', 0.5, 'turtle', '#5ac08a', '#b45cff'),
    PT('Prism Cat', 'Epic', 'luck', 0.4, 'cat', '#ffffff', '#ff8aff'),
    PT('Frost Wisp', 'Epic', 'dist', 0.09, 'wisp', '#bfefff', '#ffffff'),
    PT('Amethyst Drake', 'Legendary', 'money', 1, 'dragon', '#a05aff', '#e0c0ff'),
    PT('Shard Golem', 'Mythic', 'str', 2, 'golem', '#7ad8ff', '#3a4a6a'),
    PT('Comet Pup', 'Epic', 'dist', 0.12, 'pup', '#4ad0ff', '#ffffff'),
    PT('Nebula Jelly', 'Legendary', 'luck', 0.8, 'jelly', '#ff8ad8', '#7a4aff'),
    PT('Star Whale', 'Legendary', 'money', 2, 'whale', '#2a3a8a', '#ffe85a'),
    PT('Void Kitsune', 'Mythic', 'luck', 1.5, 'fox', '#1a0a2a', '#c04aff'),
    PT('Galaxy Drake', 'Divine', 'dist', 0.25, 'dragon', '#0a0a2a', '#ff6ad8'),
    PT('Gem Slime', 'Rare', 'luck', 0.3, 'slime', '#3affb0', '#ffffff'),
    PT('Ruby Finch', 'Epic', 'money', 0.6, 'bird', '#ff2a4a', '#ffd0d0'),
    PT('Topaz Hare', 'Legendary', 'str', 1.2, 'bunny', '#ffb81f', '#fff0a0'),
    PT('Diamond Unicorn', 'Mythic', 'luck', 1.2, 'unicorn', '#e8f4ff', '#9fd8ff'),
  ];
  PETS.forEach((p, i) => { p.id = i; });
  // eggs: cost in money (or gems). pets: [petId, weight]
  const EGGS = [
    { name: 'Garden Egg', cost: 2500, col: '#f0e0b0', spot: '#6ad84a', pets: [[0, 40], [1, 35], [2, 18], [3, 6], [4, 1]] },
    { name: 'Forest Egg', cost: 3e6, col: '#6ab04a', spot: '#a8743a', pets: [[5, 40], [6, 28], [7, 22], [8, 8], [9, 2]] },
    { name: 'Crystal Egg', cost: 8e9, col: '#bfe8ff', spot: '#b45cff', pets: [[10, 42], [11, 30], [12, 20], [13, 7], [14, 1]] },
    { name: 'Cosmic Egg', cost: 4e13, col: '#2a1a5a', spot: '#ff8ad8', pets: [[15, 45], [16, 30], [17, 18], [18, 6], [19, 1]] },
    { name: 'Gem Egg', gems: 60, col: '#3affb0', spot: '#ffffff', pets: [[20, 50], [21, 32], [22, 15], [23, 3]] },
  ];
  const SHINY = 40, HUGE = 400, PET_MAX = 60, PET_SLOTS0 = 3, PET_SLOTS_MAX = 6, petSlotGems = (have) => [100, 250, 500][have - PET_SLOTS0] || 0;
  const petPower = (q) => { const P = PETS[q.k]; return P ? P.amt * (q.s ? 1.5 : 1) * (q.h ? 3 : 1) : 0; };
  function rollEgg(e, rnd) {
    rnd = rnd || Math.random; const E = EGGS[e]; let tot = 0; for (const [, w] of E.pets) tot += w;
    let x = rnd() * tot, k = E.pets[0][0]; for (const [id, w] of E.pets) { if (x < w) { k = id; break; } x -= w; }
    return { k, s: rnd() < 1 / SHINY ? 1 : 0, h: rnd() < 1 / HUGE ? 1 : 0 };
  }
  // the total boost of a kind from your equipped pets: 1 + the sum of their amounts
  function petBoost(P, kind) {
    let s = 0; if (!P || !P.pets) return 1; const eq = P.petEq || [];
    for (const q of P.pets) if (eq.indexOf(q.u) >= 0 && PETS[q.k] && PETS[q.k].kind === kind) s += petPower(q);
    return 1 + s;
  }

  // garden upgrades: expand the fence (room for 6 more slots), sprinklers, fertiliser and decorations
  const SLOTS_BASE = 18, FENCE_COST = 5e9;
  const SPR_MAX = 5, sprCost = (l) => Math.round(50000 * Math.pow(25, l)), sprMult = (l) => 1 + 0.1 * (l || 0);
  const FERT = { mult: 2, dur: 600 }, fertCost = (ips) => Math.max(10000, Math.round(ips * 600));
  const DECOS = [
    { k: 'path', name: 'Stone Path', icon: '🪨', cost: 20000 },
    { k: 'flowers', name: 'Flower Border', icon: '🌷', cost: 400000 },
    { k: 'lamps', name: 'Glow Lamps', icon: '🏮', cost: 6e6 },
    { k: 'picket', name: 'White Picket Fence', icon: '🤍', cost: 9e7 },
    { k: 'arch', name: 'Rose Arch', icon: '🌹', cost: 2e9 },
    { k: 'fountain', name: 'Fountain', icon: '⛲', cost: 5e11 },
  ];

  // rebirth: reset money and seeds for a permanent boost and the Phoenix Seed
  const rebirthCost = (r) => 1e10 * Math.pow(30, r || 0);
  const rebirthMoney = (r) => 1 + 0.5 * (r || 0), rebirthLuck = (r) => 1 + 0.25 * (r || 0);
  const REBIRTH_SEED = SEEDS.length;
  SEEDS.push(Object.assign(S('Phoenix Seed', 3, 0, '#ff7a1a', '#fff0a0', 'drop', 'phoenix', { text: 'Reborn: +1 boost ring and +1 bounce', ring: 1, bn: 1 }), { rb: true }));
  const buyable = (i) => SEEDS[i] && !SEEDS[i].rb;
  const topSeed = (owned) => { let t = 0; for (const i of owned || []) if (buyable(i) && i > t) t = i; return t; };

  // zones: find 3 of a zone's 5 own plants for +5% luck, all 5 for +10% more and that zone's seed trail
  const ZONE_PLANTS = ZONES.map((Z, z) => PLANTS.filter(p => p.z === z).map(p => p.id));
  const zoneFound = (index, z) => ZONE_PLANTS[z].filter(id => index && index[id]).length;
  const zoneDone = (index, z) => ZONE_PLANTS[z].length > 0 && zoneFound(index, z) === ZONE_PLANTS[z].length;
  function zoneLuck(index) { let b = 1; ZONES.forEach((Z, z) => { const n = zoneFound(index, z); if (n >= 3) b += 0.05; if (zoneDone(index, z)) b += 0.1; }); return b; }

  // potions (from quests or the gem shop): 2x for 10 minutes
  const POTIONS = { luck: { name: 'Luck Potion', icon: '🧪', col: '#7cf27c', gems: 15 }, money: { name: 'Money Potion', icon: '💰', col: '#4fe08a', gems: 15 }, str: { name: 'Strength Potion', icon: '🥤', col: '#c78bff', gems: 15 } };
  const POTION_DUR = 600;

  // quests: 3 a day from this list, 1 a week from the next. k: what counts.
  const QUESTS = [
    { k: 'throw', n: 30, text: 'Throw 30 seeds' }, { k: 'rep', n: 200, text: 'Do 200 pull-ups' }, { k: 'perfect', n: 10, text: 'Land 10 PERFECT throws' },
    { k: 'ring', n: 25, text: 'Fly through 25 boost rings' }, { k: 'rare', n: 5, text: 'Find 5 Rare or better plants' }, { k: 'epic', n: 1, text: 'Find an Epic or better plant' },
    { k: 'sell', n: 20, text: 'Sell 20 plants' }, { k: 'mut', n: 3, text: 'Find 3 mutated plants' }, { k: 'hatch', n: 3, text: 'Hatch 3 eggs' },
    { k: 'beat', n: 60, text: 'Do 60 pull-ups on the beat' }, { k: 'new', n: 2, text: 'Find 2 plants new to your Index' }, { k: 'throw', n: 60, text: 'Throw 60 seeds' },
  ];
  const WEEKLY = [
    { k: 'throw', n: 400, text: 'Throw 400 seeds' }, { k: 'rep', n: 3000, text: 'Do 3,000 pull-ups' }, { k: 'legend', n: 1, text: 'Find a Legendary or better plant' },
    { k: 'hatch', n: 25, text: 'Hatch 25 eggs' }, { k: 'mut', n: 25, text: 'Find 25 mutated plants' },
  ];
  const Q_REWARDS = [{ lucky: 2, text: '2 Lucky Throws' }, { pot: 1, text: 'A potion' }, { gems: 15, text: '15 gems' }];
  const W_REWARD = { gems: 100, lucky: 5, pot: 3, text: '100 gems, 5 Lucky Throws, 3 potions' };
  const dayOf = (t) => Math.floor(t / 86400000), weekOf = (t) => Math.floor((dayOf(t) + 3) / 7);
  // the same quests for everyone on the same day
  function questsFor(day) { const out = []; let h = (day * 2654435761) >>> 0; while (out.length < 3) { h = (h * 1103515245 + 12345) >>> 0; const i = (h >>> 8) % QUESTS.length; if (out.indexOf(i) < 0 && !out.some(j => QUESTS[j].k === QUESTS[i].k)) out.push(i); } return out; }
  const potionOf = (day, n) => ['luck', 'money', 'str'][(day + n) % 3];

  // achievements: s = the stat, v = how much. Some give a title you can show over your head. ids never change.
  const A = (name, desc, s, v, gems, title) => ({ name, desc, s, v, gems, title: title || null });
  const ACHS = [
    A('First Fling', 'Throw your first seed', 'throws', 1, 5), A('Warmed Up', 'Throw 100 seeds', 'throws', 100, 10), A('Slinger', 'Throw 1,000 seeds', 'throws', 1000, 25, 'Slinger'),
    A('Arm of Legend', 'Throw 10,000 seeds', 'throws', 10000, 75, 'Arm of Legend'), A('First Rep', 'Do a pull-up', 'reps', 1, 5), A('Gym Rat', 'Do 1,000 pull-ups', 'reps', 1000, 15),
    A('Iron Grip', 'Do 10,000 pull-ups', 'reps', 10000, 40, 'Iron Grip'), A('Unbreakable', 'Do 100,000 pull-ups', 'reps', 100000, 100, 'Unbreakable'), A('On Beat', 'Do 100 pull-ups on the beat', 'beat', 100, 15),
    A('Drummer', 'Do 2,500 pull-ups on the beat', 'beat', 2500, 50, 'Drummer'), A('Bullseye', 'Land a PERFECT throw', 'perfect', 1, 5), A('Sharpshooter', 'Land 500 PERFECT throws', 'perfect', 500, 40, 'Sharpshooter'),
    A('Ring Runner', 'Fly through 100 boost rings', 'rings', 100, 15), A('Ring Master', 'Fly through 2,000 boost rings', 'rings', 2000, 50, 'Ring Master'), A('Far Out', 'Throw 500 m', 'dist', 500, 10),
    A('Long Haul', 'Throw 1,500 m', 'dist', 1500, 30), A('Edge of the World', 'Throw 3,000 m', 'dist', 3000, 80, 'World\'s Edge'), A('Green Thumb', 'Find 25 kinds of plant', 'index', 25, 10),
    A('Botanist', 'Find 60 kinds of plant', 'index', 60, 30, 'Botanist'), A('Encyclopedia', 'Find 100 kinds of plant', 'index', 100, 80, 'Encyclopedia'), A('Lucky Find', 'Find a 1 in 10K plant', 'best', 1e4, 10),
    A('Rare Air', 'Find a 1 in 1M plant', 'best', 1e6, 30, 'Rare Air'), A('One in a Billion', 'Find a 1 in 1B plant', 'best', 1e9, 100, 'One in a Billion'), A('Mutant', 'Find 10 mutated plants', 'mut', 10, 10),
    A('Gene Splicer', 'Find 250 mutated plants', 'mut', 250, 40, 'Gene Splicer'), A('Pocket Money', 'Earn $1M in total', 'earned', 1e6, 10), A('Tycoon', 'Earn $1T in total', 'earned', 1e12, 40, 'Tycoon'),
    A('Seed Baron', 'Earn $1Qi in total', 'earned', 1e18, 100, 'Seed Baron'), A('Shopper', 'Own the Honey Seed', 'seed', 5, 10), A('Collector', 'Own the Comet Seed', 'seed', 11, 40),
    A('Singular', 'Own the Singularity Seed', 'seed', 20, 150, 'Singular'), A('Strongling', 'Reach 10K strength', 'str', 1e4, 10), A('Powerhouse', 'Reach 10M strength', 'str', 1e7, 40, 'Powerhouse'),
    A('Titan', 'Reach 1B strength', 'str', 1e9, 100, 'Titan'), A('Egg Cracker', 'Hatch 10 eggs', 'hatch', 10, 10), A('Pet Whisperer', 'Hatch 200 eggs', 'hatch', 200, 50, 'Pet Whisperer'),
    A('Sparkle', 'Hatch a Shiny pet', 'shiny', 1, 25, 'Sparkly'), A('Big Friend', 'Hatch a Huge pet', 'huge', 1, 60, 'Huge Fan'), A('Reborn', 'Rebirth once', 'rb', 1, 30, 'Reborn'),
    A('Phoenix', 'Rebirth 5 times', 'rb', 5, 100, 'Phoenix'), A('Zone Keeper', 'Complete a zone\'s set', 'zones', 1, 20), A('Cartographer', 'Complete 8 zones\' sets', 'zones', 8, 80, 'Cartographer'),
    A('Seller', 'Sell 100 plants', 'sold', 100, 10), A('Merchant', 'Sell 5,000 plants', 'sold', 5000, 40, 'Merchant'), A('Questing', 'Finish 25 quests', 'quests', 25, 30, 'Quester'),
  ];
  ACHS.forEach((a, i) => { a.id = i; });
  function statOf(P, s) {
    const st = P.st || {};
    switch (s) {
      case 'throws': return P.throws || 0; case 'index': return indexFound(P.index); case 'best': return P.best ? P.best.total : 0;
      case 'seed': return topSeed(P.seeds && P.seeds.owned); case 'str': return P.strength || 0; case 'rb': return P.rb || 0;
      case 'zones': { let n = 0; for (let z = 0; z < ZONES.length; z++) if (zoneDone(P.index, z)) n++; return n; }
      default: return st[s] || 0;
    }
  }

  /* ---------- 1.5: playing together ---------- */
  const SERVER_LUCK = { mult: 1.5, dur: 60 };   // someone finds a Legendary or better: everyone on the server, for a minute
  const TRADE_MAX = 8, TRADE_WAIT = 5;          // up to 8 plants and 8 pets a side; 5 seconds after both accept

  return { HUB, onStrip, slotPos, fmt, money, parseNum, odds, RARITIES, RAR, PLANTS, MUTS, MUT, mutNames, WEATHER, WEATHER_DUR, WEATHER_GAP, mutCan, mutBoost, ZONES, CANYON, zoneAt, powerOf, throwPower, distOf, strengthFor, repsNeed,
    PERFECT, PERFECT_BOOST, comboMult, perfectAt, perkOf, throwPowerFull, LAUNCH, RING_BONUS, RING_R, arcH, makeRings, flightPath, segPos, FAST_AFTER: 50, COOLDOWN: 1800, SEEDS, SLOTS0, SLOTS_MAX, slotCost, INV_MAX, FREE_LUCK, LUCKY_THROW, EVENTS, DAILY, INDEX_STEPS, indexFound, indexBonus, describe, valueOf, sellPrice, cutTier, roll, incomeOf,
    BAR_TIERS, BEAT, BEAT_WIN, BELT_MAX, beltCost, beltMult, PET_KINDS, PETS, EGGS, SHINY, HUGE, PET_MAX, PET_SLOTS0, PET_SLOTS_MAX, petSlotGems, petPower, rollEgg, petBoost,
    SLOTS_BASE, FENCE_COST, SPR_MAX, sprCost, sprMult, FERT, fertCost, DECOS, rebirthCost, rebirthMoney, rebirthLuck, REBIRTH_SEED, buyable, topSeed,
    ZONE_PLANTS, zoneFound, zoneDone, zoneLuck, POTIONS, POTION_DUR, QUESTS, WEEKLY, Q_REWARDS, W_REWARD, dayOf, weekOf, questsFor, potionOf, ACHS, statOf, SERVER_LUCK, TRADE_MAX, TRADE_WAIT };
});
