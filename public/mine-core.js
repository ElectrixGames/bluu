/* ============================================================
   RUNE MINES CORE: layers, gems, silhouettes, mutations, odds, prices.
   Shared by the Bluu server (mine.js) and the game page, so both always agree.
   ============================================================ */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.RM = f(); })(this, function () {
  /* ---------- number formatting: 2.1K, 22M, 220B, 1Qa ---------- */
  const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function fmt(n) {
    if (!isFinite(n)) return '∞'; if (n < 1000) return String(Math.round(n));
    let i = 0; while (n >= 1000 && i < UNITS.length - 1) { n /= 1000; i++; }
    const s = n >= 100 ? Math.round(n).toString() : n >= 10 ? (Math.round(n * 10) / 10).toString() : (Math.round(n * 100) / 100).toString();
    return s.replace(/\.0+$/, '') + UNITS[i];
  }
  function parseNum(s) { const m = String(s).trim().match(/^([\d.]+)\s*([a-zA-Z]*)$/); if (!m) return NaN; const i = UNITS.findIndex(u => u.toLowerCase() === m[2].toLowerCase()); return i < 0 ? NaN : parseFloat(m[1]) * Math.pow(1000, i); }
  const odds = (n) => '1 in ' + fmt(n);

  /* ---------- gem silhouettes (SVG paths in a 100x100 box) ---------- */
  function poly(n, r1, r2, rot) { const p = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + (rot || -Math.PI / 2), r = i % 2 ? r2 : r1; p.push((50 + Math.cos(a) * r).toFixed(1) + ' ' + (50 + Math.sin(a) * r).toFixed(1)); } return 'M' + p.join(' L') + 'Z'; }
  const circle = (r, cx, cy) => { cx = cx || 50; cy = cy || 50; return `M${cx} ${cy - r} A${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}Z`; };
  const SHAPES = {
    hexagon: 'M30 4 L70 4 L90 50 L70 96 L30 96 L10 50Z',
    oval: 'M50 6 C80 6 88 30 88 50 C88 72 80 94 50 94 C20 94 12 72 12 50 C12 30 20 6 50 6Z',
    pear: 'M50 4 C64 22 86 44 86 64 C86 84 70 96 50 96 C30 96 14 84 14 64 C14 44 36 22 50 4Z',
    emerald: 'M30 6 L70 6 L86 22 L86 78 L70 94 L30 94 L14 78 L14 22Z',
    cluster: 'M50 2 L61 28 L59 94 L41 94 L39 28Z M24 22 L36 44 L38 94 L22 94 L14 46Z M76 22 L86 46 L78 94 L62 94 L64 44Z',
    trillion: 'M50 6 L94 84 Q50 98 6 84Z',
    octagon: 'M32 4 L68 4 L96 32 L96 68 L68 96 L32 96 L4 68 L4 32Z',
    teardrop: 'M50 2 C50 2 84 44 84 64 C84 84 69 97 50 97 C31 97 16 84 16 64 C16 44 50 2 50 2Z',
    marquise: 'M50 2 C78 22 88 40 88 50 C88 60 78 78 50 98 C22 78 12 60 12 50 C12 40 22 22 50 2Z',
    orb: circle(45),
    cabochon: 'M50 14 C84 14 96 32 96 50 C96 70 84 86 50 86 C16 86 4 70 4 50 C4 32 16 14 50 14Z M30 30 C40 24 52 24 58 28 C48 30 38 36 32 44Z',
    princess: 'M50 2 L98 50 L50 98 L2 50Z',
    skycluster: 'M18 66 C4 66 4 46 20 44 C20 26 40 22 48 34 C56 16 82 20 80 42 C96 42 96 66 80 66Z M32 66 L40 96 L48 66Z M54 66 L62 90 L70 66Z',
    crescent: 'M62 4 A46 46 0 1 0 62 96 A38 38 0 0 1 62 4Z',
    star: poly(5, 48, 20),
    diamond: 'M22 8 L78 8 L98 36 L50 96 L2 36Z M22 8 L36 36 L50 8 L64 36 L78 8',
    heart: 'M50 92 C20 70 4 52 4 32 C4 16 16 6 30 6 C40 6 47 12 50 22 C53 12 60 6 70 6 C84 6 96 16 96 32 C96 52 80 70 50 92Z',
    shield: 'M50 2 L92 14 C92 56 76 82 50 98 C24 82 8 56 8 14Z',
    feather: 'M82 4 C40 8 16 44 18 78 L8 94 L14 98 L26 84 C62 86 92 50 82 4Z',
    crest: 'M18 32 L28 10 L40 26 L50 4 L60 26 L72 10 L82 32 L82 60 C82 80 64 92 50 98 C36 92 18 80 18 60Z',
    ammonite: 'M50 4 A46 46 0 1 1 4 50 L26 50 A24 24 0 1 0 50 26 L50 38 A12 12 0 1 1 38 50 L50 50Z',
    triceratops: 'M14 44 C14 12 86 12 86 44 L80 54 L94 22 L88 60 L68 66 L63 84 L55 97 L45 97 L37 84 L32 66 L12 60 L6 22 L20 54Z M38 58 A5 5 0 1 0 38.1 58Z M62 58 A5 5 0 1 0 62.1 58Z M50 30 L54 40 L46 40Z',
    trex: 'M6 42 C6 22 30 10 56 12 C80 14 96 28 96 46 L96 58 L84 60 L82 70 L64 68 L60 82 L40 84 L26 78 L24 66 L8 60Z M68 26 A7 7 0 1 0 68.1 26Z M30 60 L36 66 L42 60 L48 66 L54 60',
    crown: 'M6 86 L6 28 L28 50 L38 12 L50 42 L62 8 L72 50 L94 24 L94 86Z M40 86 L46 66 L54 74 L58 86Z',
    galaxy: 'M50 50 C50 28 82 24 88 44 C92 62 70 80 50 78 C24 76 10 52 18 30 C26 14 46 8 62 12 C40 16 26 30 30 46 C34 62 58 66 66 52 C72 40 58 32 50 40Z',
    hourglass: 'M16 4 L84 4 L84 12 L56 46 L56 54 L84 88 L84 96 L16 96 L16 88 L44 54 L44 46 L16 12Z',
    eclipse: circle(46) + ' ' + circle(30, 56, 46),
    fang: 'M24 2 L76 2 C80 40 70 72 42 98 C48 70 40 40 24 2Z',
    seraph: poly(6, 48, 22) + ' ' + circle(10),
    vortex: poly(12, 48, 34, 0) + ' ' + circle(18),
    infinity: 'M50 50 C40 26 6 24 6 50 C6 76 40 74 50 50 C60 26 94 24 94 50 C94 76 60 74 50 50Z M50 50 C44 38 22 36 22 50 C22 64 44 62 50 50 C56 38 78 36 78 50 C78 64 56 62 50 50Z',
  };

  /* ---------- the layers, top to bottom ---------- */
  // n: layer number shown to players ('???' for the hidden one). odds: the signature gem. shape: its silhouette.
  // stones: the three gemstones that also appear in this layer (named after the layer's cut, like "Ruby Diamond").
  const L = [
    { n: 1, name: 'Dirt', odds: 200, shape: 'hexagon', cut: 'Hexagon', sig: 'Earthen Hexagon', col: '#8a5a36', col2: '#6e4528', glow: '#c99561', stones: ['Quartz', 'Agate', 'Jasper'] },
    { n: 2, name: 'Stone', odds: 650, shape: 'oval', cut: 'Oval', sig: 'Granite Oval', col: '#8d8f95', col2: '#74767c', glow: '#cfd3dc', stones: ['Onyx', 'Garnet', 'Citrine'] },
    { n: 3, name: 'Clay Rock', odds: 2100, shape: 'pear', cut: 'Pear', sig: 'Terracotta Pear', col: '#b9714c', col2: '#9b5a3a', glow: '#ff9d6b', stones: ['Carnelian', 'Peridot', 'Amethyst'] },
    { n: 4, name: 'Basalt', odds: 6900, shape: 'emerald', cut: 'Emerald Cut', sig: 'Basalt Emerald Cut', col: '#4a4d55', col2: '#3a3c43', glow: '#7fd9a0', stones: ['Hematite', 'Jade', 'Topaz'] },
    { n: 5, name: 'Magma Rock', odds: 23000, shape: 'cluster', cut: 'Cluster', sig: 'Magma Cluster', col: '#5a2a20', col2: '#ff5a1f', glow: '#ff7a2a', stones: ['Sunstone', 'Fire Opal', 'Spinel'] },
    { n: 6, name: 'Obsidian Vein', odds: 75000, shape: 'trillion', cut: 'Trillion', sig: 'Obsidian Trillion', col: '#231d2e', col2: '#3a2f4d', glow: '#b07cff', stones: ['Jet', 'Iolite', 'Tanzanite'] },
    { n: 7, name: 'Frost Stone', odds: 240000, shape: 'octagon', cut: 'Octagon', sig: 'Glacial Octagon', col: '#a9d4ec', col2: '#86b8d8', glow: '#bff0ff', stones: ['Moonstone', 'Celestine', 'Aquamarine'] },
    { n: 8, name: 'Amber Rock', odds: 780000, shape: 'teardrop', cut: 'Teardrop', sig: 'Amber Teardrop', col: '#c98a2b', col2: '#a86d1c', glow: '#ffc24a', stones: ['Heliodor', 'Imperial Topaz', 'Honey Opal'] },
    { n: 9, name: 'Jade Hollow', odds: 2500000, shape: 'marquise', cut: 'Marquise', sig: 'Jade Marquise', col: '#3f7a5a', col2: '#2f6248', glow: '#6dffb0', stones: ['Chrysoprase', 'Nephrite', 'Tsavorite'] },
    { n: 10, name: 'Crimson Rock', odds: 8300000, shape: 'orb', cut: 'Orb', sig: 'Crimson Orb', col: '#7a1f2a', col2: '#5e1620', glow: '#ff3b5c', stones: ['Bloodstone', 'Rhodolite', 'Red Beryl'] },
    { n: 11, name: 'Crystal Rock', odds: 27000000, shape: 'cabochon', cut: 'Cabochon', sig: 'Crystal Cabochon', col: '#b6a8e0', col2: '#9b8cc9', glow: '#e6dcff', stones: ['Fluorite', 'Kunzite', 'Opal'] },
    { n: 12, name: 'Mossy Deep', odds: 88000000, shape: 'princess', cut: 'Princess', sig: 'Moss Princess', col: '#4b6b2f', col2: '#3a5524', glow: '#b6ff5c', stones: ['Prehnite', 'Vesuvianite', 'Demantoid'] },
    { n: 13, name: 'Sky Stone', odds: 290000000, shape: 'skycluster', cut: 'Sky Cluster', sig: 'Heavenly Sky Cluster', col: '#7fb8f0', col2: '#5f9ad6', glow: '#d4f0ff', stones: ['Larimar', 'Blue Topaz', 'Sapphire'] },
    { n: 14, name: 'Bone Rock', odds: 940000000, shape: 'crescent', cut: 'Crescent', sig: 'Bone Crescent Moon', col: '#ddd3b8', col2: '#c4b998', glow: '#fff6d8', stones: ['Howlite', 'Pearl', 'Selenite'] },
    { n: 15, name: 'Starfall Rock', odds: 3100000000, shape: 'star', cut: 'Star', sig: 'Fallen Star', col: '#2b2d5a', col2: '#40438a', glow: '#ffe37a', stones: ['Star Sapphire', 'Starlite', 'Labradorite'] },
    { n: 16, name: 'Core Rock', odds: 10e9, shape: 'diamond', cut: 'Diamond', sig: 'Core Brilliant Diamond', col: '#6b3a1f', col2: '#ff8a2a', glow: '#ffd27a', stones: ['Malachite', 'Aquamarine', 'Ruby'] },
    { n: 17, name: 'Soulstone', odds: 12e9, shape: 'heart', cut: 'Heart', sig: 'Soul Heart', col: '#3a2a5e', col2: '#5a3f8e', glow: '#ff7af0', stones: ['Rhodochrosite', 'Morganite', 'Pink Diamond'] },
    { n: 18, name: 'Ironheart', odds: 15e9, shape: 'shield', cut: 'Shield', sig: 'Ironheart Shield', col: '#5a5f66', col2: '#7a3a2a', glow: '#ff9a6a', stones: ['Pyrite', 'Sphene', 'Alexandrite'] },
    { n: 19, name: 'Phoenix Ash', odds: 18e9, shape: 'feather', cut: 'Feather', sig: 'Phoenix Feather', col: '#3d3330', col2: '#ff6a2a', glow: '#ffb03a', stones: ['Fire Agate', 'Padparadscha', 'Painite'] },
    { n: 20, name: 'Gilded Abyss', odds: 21e9, shape: 'crest', cut: 'Crest', sig: 'Ornate Gilded Crest', col: '#3a3020', col2: '#d4a838', glow: '#ffe066', stones: ['Golden Beryl', 'Imperial Jade', 'Musgravite'] },
    { n: 21, name: 'Ammonite Shelf', odds: 21.5e9, shape: 'ammonite', cut: 'Spiral', sig: 'Ancient Ammonite', col: '#8a7a5a', col2: '#6f6246', glow: '#7affea', stones: ['Ammolite', 'Grandidierite', 'Benitoite'] },
    { n: 22, name: 'Dino Graveyard', odds: 22e9, shape: 'triceratops', cut: 'Skull', sig: 'Triceratops Skull', col: '#6b5a44', col2: '#e8dcc0', glow: '#ffe9b0', stones: ['Fossil Amber', 'Taaffeite', 'Jeremejevite'] },
    { n: '???', name: '???', odds: 66.6e9, shape: 'trex', cut: 'Relic', sig: 'T-Rex Skull', col: '#1a120c', col2: '#3a1a10', glow: '#ff2a1a', stones: ['Primal Bone', 'Blood Amber', 'Rex Fang'], hidden: true },
    { n: 23, name: 'Void Obsidian', odds: 1.2e12, shape: 'crown', cut: 'Crown', sig: 'Shattered Void Crown', col: '#120d1c', col2: '#3b1d63', glow: '#a45cff', abyssal: true, stones: ['Void Opal', 'Null Spinel', 'Umbral Onyx'] },
    { n: 24, name: 'Astral Nebula', odds: 3.5e12, shape: 'galaxy', cut: 'Galaxy', sig: 'Spiral Galaxy', col: '#1c1440', col2: '#6b3fd0', glow: '#ff7aff', abyssal: true, stones: ['Nebula Quartz', 'Stardust Beryl', 'Cosmic Iolite'] },
    { n: 25, name: 'Chrono Quartz', odds: 9.8e12, shape: 'hourglass', cut: 'Hourglass', sig: 'Chrono Hourglass', col: '#2a2a1a', col2: '#d8c070', glow: '#fff0a0', abyssal: true, stones: ['Time Crystal', 'Epoch Topaz', 'Paradox Gem'] },
    { n: 26, name: 'Blood Eclipse', odds: 25e12, shape: 'eclipse', cut: 'Eclipse', sig: 'Eclipse Ring', col: '#2a0a0e', col2: '#8a1020', glow: '#ff2040', abyssal: true, stones: ['Eclipse Garnet', 'Crimson Void', 'Bloodmoon Ruby'] },
    { n: 27, name: 'Leviathan Trench', odds: 75e12, shape: 'fang', cut: 'Fang', sig: 'Sea Serpent Fang', col: '#06202a', col2: '#0f6a7a', glow: '#3affe8', abyssal: true, stones: ['Abyssal Pearl', 'Trench Sapphire', 'Kraken Eye'] },
    { n: 28, name: 'Celestial Forge', odds: 210e12, shape: 'seraph', cut: 'Seraph Star', sig: 'Six-Winged Seraph Star', col: '#3a2a10', col2: '#ffcf5a', glow: '#fffbe0', abyssal: true, stones: ['Halo Topaz', 'Seraphinite', 'Divine Beryl'] },
    { n: 29, name: 'Singularity Core', odds: 650e12, shape: 'vortex', cut: 'Vortex', sig: 'Black Hole Vortex', col: '#050508', col2: '#2a1a4a', glow: '#c08aff', abyssal: true, stones: ['Event Horizon', 'Graviton Gem', 'Dark Matter'] },
    { n: 30, name: 'Omega Terminus', odds: 1e15, shape: 'infinity', cut: 'Emblem', sig: 'Cosmic Infinity Emblem', col: '#0a0a12', col2: '#ffffff', glow: '#ffffff', abyssal: true, stones: ['Omega Opal', 'Alpha Prism', 'Infinite Crystal'] },
  ];
  // gem colors for the named stones (others get a color from the layer)
  const STONE_COL = { Quartz: '#f2eef5', Agate: '#c9845a', Jasper: '#b5462e', Onyx: '#2a2a30', Garnet: '#9a1b2c', Citrine: '#f2b630', Carnelian: '#d9572b', Peridot: '#9ad13a', Amethyst: '#9b5de5', Hematite: '#5b5f66', Jade: '#3fb27f', Topaz: '#f5a742', Sunstone: '#ff8a3d', 'Fire Opal': '#ff5a2a', Spinel: '#e0305a', Jet: '#1b1b22', Iolite: '#5a5ad6', Tanzanite: '#6a4cff', Moonstone: '#d8e6f5', Celestine: '#a8d4ff', Aquamarine: '#5ad1e6', 'Imperial Topaz': '#ff9f40', Amber: '#ffb020', Chrysoprase: '#7ee0a0', Nephrite: '#4a9a6a', Tsavorite: '#2ad16a', Bloodstone: '#3a5a3a', Rhodolite: '#c02a6a', 'Red Beryl': '#e02a3a', Fluorite: '#a07cff', Kunzite: '#f0a0e0', Opal: '#e8f4ff', Prehnite: '#c8ec90', Demantoid: '#40d040', Larimar: '#6ad0f0', 'Blue Topaz': '#40b0ff', Sapphire: '#2a5aff', Howlite: '#f4f4f0', Pearl: '#fff8f0', Selenite: '#eef2ff', Vesuvianite: '#7a9a3a', Starlite: '#ffe9a0', Heliodor: '#ffe040', 'Honey Opal': '#ffb848', 'Omega Opal': '#e0e8ff', 'Star Sapphire': '#3a6aff', Labradorite: '#4a8aa0', Malachite: '#1fa060', Ruby: '#ff1a4a', 'Pink Diamond': '#ffa8d8', Rhodochrosite: '#ff6a8a', Morganite: '#ffb0c0', Pyrite: '#d0b050', Sphene: '#c0e040', Alexandrite: '#7a4aa0', 'Fire Agate': '#c0501a', Padparadscha: '#ff9a7a', Painite: '#a0302a', 'Golden Beryl': '#ffd040', 'Imperial Jade': '#20c070', Musgravite: '#8a8aa0', Ammolite: '#3affc0', Grandidierite: '#60e0d0', Benitoite: '#4a6aff', 'Fossil Amber': '#e0a030', Taaffeite: '#d080c0', Jeremejevite: '#80d0ff' };

  // build the gem list for every layer: a common shard, 3 gemstones and the signature gem
  const EXP = [0.12, 0.3, 0.5, 0.75, 1];
  L.forEach((l, i) => {
    l.i = i; l.key = String(l.n); l.rows = l.hidden ? 3 : 6;
    l.gems = [];
    const names = [l.name === '???' ? 'Fossil Dust' : l.name.split(' ')[0] + ' Shard', ...l.stones.map(s => s + ' ' + l.cut), l.sig];
    names.forEach((nm, k) => {
      let o = Math.max(2, Math.round(Math.pow(l.odds, EXP[k]) / (k === 0 ? 1 : 1)));
      if (o >= 1000) { const p = Math.pow(10, Math.floor(Math.log10(o)) - 1); o = Math.round(o / p) * p; }   // tidy numbers like 2.1K
      if (k === 4) o = l.odds;
      const col = k === 0 ? l.col2 : k === 4 ? l.glow : STONE_COL[l.stones[k - 1]] || l.glow;
      l.gems.push({ id: i * 5 + k, layer: i, k, name: nm, odds: o, col, shape: l.shape });
    });
  });
  const GEMS = []; L.forEach(l => GEMS.push(...l.gems));
  const HIDDEN = L.findIndex(l => l.hidden);

  /* ---------- the mine itself: a 16x16 shaft, each layer 6 blocks thick ---------- */
  const W = 16, X0 = -8, Z0 = -8;
  let r = 0; for (const l of L) { l.r0 = r; r += l.rows; l.r1 = r; }
  const ROWS = r;
  const rowLayer = new Int16Array(ROWS); for (const l of L) for (let y = l.r0; y < l.r1; y++) rowLayer[y] = l.i;
  const idx = (x, z, y) => (y * W + z) * W + x;
  const cellOf = (i) => ({ x: i % W, z: ((i / W) | 0) % W, y: (i / (W * W)) | 0 });
  // the elevator shaft in one corner: a little room on every layer with an unbreakable floor
  const isShaft = (x, z) => x < 3 && z < 3;
  function cellKind(x, z, y) {   // 0 air, 1 ore block, 2 unbreakable
    if (isShaft(x, z)) { const l = L[rowLayer[y]]; if (l.hidden) return 2; return y === l.r1 - 1 ? 2 : 0; }
    return 1;
  }
  // block toughness and the elevator's stop for each layer
  const blockHP = (li) => Math.ceil(4 * Math.pow(1.17, li));
  const layerStopY = (li) => -(L[li].r1 - 1);   // standing height in the elevator room

  /* ---------- mutations (stackable) ---------- */
  const MUTS = [
    { k: 'Shiny', m: 10, col: '#fff4a8' },
    { k: 'Inferno', m: 25, col: '#ff6a2a' },
    { k: 'Frozen', m: 50, col: '#9ae6ff' },
    { k: 'Colossal', m: 100, col: '#7cf27c' },
    { k: 'Rex', m: 500, col: '#ff3b3b' },
    { k: 'Abyssal', m: 1000, col: '#b07cff', deep: true },
  ];
  /* ---------- rarity tiers ---------- */
  const TIERS = { Common: '#cfd6e0', Rare: '#4aa3ff', Epic: '#b45cff', Celestial: '#ffd24a', Abyssal: '#ff3df0', Secret: '#ffffff' };
  const TIER_ORDER = ['Common', 'Rare', 'Epic', 'Celestial', 'Abyssal', 'Secret'];
  function tierOf(total, layer, muts) {
    if (total >= 1e9 || L[layer].hidden) return 'Secret';
    if (L[layer].abyssal || (muts && muts.includes('Abyssal'))) return 'Abyssal';
    if (total >= 1e7) return 'Celestial';
    if (total >= 1e5) return 'Epic';
    if (total >= 1e3) return 'Rare';
    return 'Common';
  }
  // a mined gem as stored: [gemId, mutationBits]
  function describe(gemId, bits) {
    const g = GEMS[gemId], muts = MUTS.filter((m, i) => bits & (1 << i)).map(m => m.k);
    let total = g.odds; for (const m of MUTS) if (muts.includes(m.k)) total *= m.m;
    return { gem: g, layer: L[g.layer], muts, total, name: (muts.length ? muts.join(' ') + ' ' : '') + g.name, tier: tierOf(total, g.layer, muts) };
  }
  const cutsceneWorthy = (d) => d.total >= 1e4;   // cutscenes for 1 in 10K or rarer (no matter the layer); the white glitch + message only from 1 in 1M
  const secretText = (d) => d.total >= 1e6;   // the white glitch cutscene and "Nobody was ever supposed to find this." for 1 in 1M or rarer, on any layer

  /* ---------- rolling a gem (the server does this) ---------- */
  // luck multiplies every gem's chance; mut multiplies mutation chances; ev: event boosts per mutation name
  function roll(li, luck, mut, ev, rnd) {
    rnd = rnd || Math.random; ev = ev || {};
    const l = L[li]; let gem = l.gems[0];
    for (let k = 4; k >= 1; k--) { const g = l.gems[k]; if (rnd() < Math.min(1, luck / g.odds)) { gem = g; break; } }
    let bits = 0;
    MUTS.forEach((m, i) => { if (m.deep && !l.abyssal) return; const c = Math.min(0.9, (mut / m.m) * (ev[m.k] || 1)); if (rnd() < c) bits |= 1 << i; });
    return [gem.id, bits];
  }
  // sell price: rarer gems and deeper layers pay more
  const valueOf = (gemId, bits, coinMult) => { const d = describe(gemId, bits); return Math.ceil(Math.pow(d.total, 0.55) * Math.pow(1.3, d.gem.layer) * (coinMult || 1)); };

  /* ---------- shops ---------- */
  const PICKAXES = [
    { name: 'Wooden Pickaxe', dmg: 1, spd: 2.5, cost: 0, col: '#a0703a' },
    { name: 'Stone Pickaxe', dmg: 2, spd: 2.7, cost: 150, col: '#8d8f95' },
    { name: 'Iron Pickaxe', dmg: 4, spd: 3, cost: 1200, col: '#d8d8e0' },
    { name: 'Gold Pickaxe', dmg: 7, spd: 3.4, cost: 9000, col: '#ffd24a' },
    { name: 'Diamond Pickaxe', dmg: 12, spd: 3.8, cost: 60000, col: '#5ae0ff' },
    { name: 'Obsidian Pickaxe', dmg: 22, spd: 4.2, cost: 400000, col: '#5a3a8a' },
    { name: 'Magma Pickaxe', dmg: 40, spd: 4.6, cost: 3e6, col: '#ff5a1f' },
    { name: 'Celestial Pickaxe', dmg: 75, spd: 5, cost: 25e6, col: '#fff0a0' },
    { name: 'Void Pickaxe', dmg: 140, spd: 5.5, cost: 250e6, col: '#a45cff' },
    { name: 'Omega Pickaxe', dmg: 260, spd: 6, cost: 3e9, col: '#ffffff' },
  ];
  const POUCHES = [{ cap: 5, cost: 0 }, { cap: 15, cost: 400 }, { cap: 50, cost: 5000 }, { cap: 250, cost: 75000 }, { cap: 1000, cost: 1.5e6 }, { cap: 5000, cost: 40e6 }];
  const POTIONS = {
    luck1: { name: 'Luck Potion I', luck: 2, dur: 300, cost: 300, col: '#7cf27c' },
    luck2: { name: 'Luck Potion II', luck: 5, dur: 300, cost: 25000, col: '#4aa3ff' },
    luck3: { name: 'Luck Potion III', luck: 10, dur: 300, cost: 1.5e6, col: '#ffd24a' },
    mut: { name: 'Mutation Elixir', mut: 2, dur: 300, cost: 60000, col: '#ff3df0' },
  };
  // relic gauntlets: sacrifice gems from one layer + coins
  const GAUNTLETS = [
    { id: 'stone', name: 'Stone Gauntlet', layer: 1, need: 10, coins: 500, luck: 0.1, speed: 0.05, mut: 0.02, col: '#8d8f95' },
    { id: 'frost', name: 'Frostbite Gauntlet', layer: 6, need: 10, coins: 50000, luck: 0.25, speed: 0.1, mut: 0.05, col: '#9ae6ff' },
    { id: 'crimson', name: 'Crimson Gauntlet', layer: 9, need: 8, coins: 600000, luck: 0.5, speed: 0.15, mut: 0.08, col: '#ff3b5c' },
    { id: 'sky', name: 'Skyforged Gauntlet', layer: 12, need: 8, coins: 6e6, luck: 1, speed: 0.2, mut: 0.1, col: '#7fb8f0' },
    { id: 'soul', name: 'Soulbound Gauntlet', layer: 16, need: 6, coins: 60e6, luck: 2, speed: 0.25, mut: 0.15, col: '#ff7af0' },
    { id: 'fossil', name: 'Fossil Gauntlet', layer: 21, need: 5, coins: 400e6, luck: 3.5, speed: 0.3, mut: 0.2, col: '#e8dcc0' },
    { id: 'void', name: 'Void Gauntlet', layer: 23, need: 5, coins: 4e9, luck: 6, speed: 0.4, mut: 0.25, col: '#a45cff' },
    { id: 'omega', name: 'Omega Gauntlet', layer: 30, need: 3, coins: 1e12, luck: 15, speed: 0.6, mut: 0.4, col: '#ffffff' },
  ];
  // passes and boosts (bought with coins on Bluu)
  const PASSES = {
    vip: { name: 'VIP', desc: '+50% luck forever', cost: 1.5e6, icon: '👑' },
    speed: { name: '2x Mining Speed', desc: 'Swing your pickaxe twice as fast', cost: 4e6, icon: '⚡' },
    autosell: { name: 'Instant Auto-Sell', desc: 'Sell gems the moment you mine them (keeps anything at or above your keep tier)', cost: 800000, icon: '💰' },
    trophy: { name: '+2 Trophy Slots', desc: 'Show off 3 trophy gems at once', cost: 1e6, icon: '🏆' },
  };
  const PRODUCTS = {
    serverluck: { name: 'Server Luck Boost', desc: '2x luck for everyone in your server for 30 minutes', cost: 8e6, icon: '🍀' },
    superpack: { name: 'Super Luck Potion Pack', desc: '3 Luck Potion III', cost: 3.5e6, icon: '🧪' },
  };
  const rebirthCost = (n) => 500000 * Math.pow(8, n);
  const maxLayerFor = (reb) => { let m = HIDDEN; for (const l of L) if (l.abyssal && l.n - 22 <= reb) m = Math.max(m, l.i); return m; };   // deepest layer you may mine

  /* ---------- events ---------- */
  const EVENTS = {
    meteor: { name: 'Meteor Shower', desc: '3x Inferno and Colossal mutations', col: '#ff6a2a', muts: { Inferno: 3, Colossal: 3 } },
    zero: { name: 'Absolute Zero', desc: '4x Frozen mutations, icy bonus blocks with 4x luck', col: '#9ae6ff', muts: { Frozen: 4 }, ice: true },
    rift: { name: 'Prehistoric Rift', desc: 'A rift opens to Layer 22 for everyone, 5x Rex mutations', col: '#ff3b3b', muts: { Rex: 5 }, rift: true },
    abyss: { name: 'Abyssal Convergence', desc: '3x Abyssal mutations in Layers 23-30', col: '#b07cff', muts: { Abyssal: 3 } },
    surge: { name: '2x Global Luck Surge', desc: 'Double luck for everyone', col: '#7cf27c', luck: 2 },
  };
  const iceCell = (i, seed) => ((Math.imul(i ^ seed, 2654435761) >>> 0) % 14) === 0;

  return { fmt, parseNum, odds, SHAPES, LAYERS: L, GEMS, HIDDEN, W, X0, Z0, ROWS, rowLayer, idx, cellOf, isShaft, cellKind, blockHP, layerStopY, MUTS, TIERS, TIER_ORDER, tierOf, describe, cutsceneWorthy, secretText, roll, valueOf, PICKAXES, POUCHES, POTIONS, GAUNTLETS, PASSES, PRODUCTS, rebirthCost, maxLayerFor, EVENTS, iceCell };
});
