/* ============================================================
   THE MAIN LEVELS (built from small patterns, every one proven beatable by the solver)
   ============================================================ */
const LEVELS = (function () {
  function Builder() {
    const o = [];
    const B = {
      o,
      put(t, x, y, r, p) { o.push(p ? [t, x, y, r || 0, p] : [t, x, y, r || 0]); return B; },
      block(x, y, w, h, t) { for (let i = 0; i < (w || 1); i++) for (let j = 0; j < (h || 1); j++) B.put(t || 'b', x + i, y + j); return B; },
      plate(x, y, w) { for (let i = 0; i < w; i++) B.put('p', x + i, y); return B; },
      slab(x, y, w) { for (let i = 0; i < w; i++) B.put('s', x + i, y); return B; },
      spikes(x, n, y, r) { for (let i = 0; i < n; i++) B.put('k', x + i, y || 0, r || 0); return B; },
      small(x, n, y, r) { for (let i = 0; i < n; i++) B.put('h', x + i, y || 0, r || 0); return B; },
      ceilSpikes(x, n, y) { return B.spikes(x, n, y, 2); },
      saw(x, y, big) { return B.put(big ? 'W' : 'w', x, y); },
      pad(t, x, y, r) { return B.put(t, x, y || 0, r || 0); },
      orb(t, x, y, p) { return B.put(t, x, y, 0, p); },
      portal(t, x, y, p) { return B.put(t, x, y, 0, p); },
      speed(v, x) { return B.put('v' + v, x, 4); },
      coin(x, y) { return B.put('c', x, y); },
      trig(t, x, p) { return B.put(t, x, 9, 0, p); },
      color(x, k, c, d) { return B.trig('tc', x, { k, c, d: d == null ? 0.6 : d }); },
      deco(x, y, w, h) { for (let i = 0; i < (w || 1); i++) for (let j = 0; j < (h || 1); j++) B.put('d', x + i, y + j); return B; },
      // a column on the floor and one hanging from the ceiling, leaving a gap
      gate(x, bot, top, gapLo, gapHi, w, spikesOn) {
        w = w || 1;
        if (gapLo > bot) { B.block(x, bot, w, gapLo - bot); if (spikesOn) B.spikes(x, w, gapLo); }
        if (gapHi < top) { B.block(x, gapHi, w, top - gapHi); if (spikesOn) B.ceilSpikes(x, w, gapHi - 1); }
        return B;
      },
    };
    return B;
  }

  /* ---------------- 1. STEREO PULSE (Easy, 2 stars): cube and ship, color triggers, beginner coins ---------------- */
  function stereoPulse() {
    const B = Builder();
    let x = 12;
    B.color(4, 'bg', '#1d3fb8', 0);
    // warm-up
    B.spikes(x, 1); x += 8;
    B.spikes(x, 1); x += 8;
    B.spikes(x, 2); x += 9;
    B.block(x, 0, 4, 1); B.spikes(x + 6, 2); x += 13;
    B.block(x, 0, 2, 1); B.block(x + 4, 1, 2, 1); B.block(x + 8, 2, 3, 1); B.spikes(x + 2, 2); B.spikes(x + 6, 2); B.spikes(x + 10, 6); x += 18;
    B.spikes(x, 3); x += 10;
    B.pad('py', x, 0); B.spikes(x + 2, 5); x += 12;
    // coin 1: a pad sends you up to a high ledge (the normal path stays on the floor)
    B.pad('py', x, 0); B.plate(x + 3, 3, 6); B.coin(x + 8, 5); B.spikes(x + 10, 1); x += 15;
    B.color(x - 4, 'bg', '#5b2bd1', 1.2); B.trig('tp', x - 4, { c: '#ffffff', d: 0.3, i: 0.5 });
    B.orb('oy', x + 3, 2); B.spikes(x + 1, 6); x += 12;
    B.block(x, 0, 3, 1); B.spikes(x + 3, 1); B.block(x + 4, 0, 3, 1); B.spikes(x + 7, 1); B.block(x + 8, 0, 3, 1); x += 15;
    B.spikes(x, 1); B.spikes(x + 5, 2); x += 12;
    // ship section
    B.portal('ms', x, 1); B.color(x, 'bg', '#0f6b8f', 0.8); B.color(x, 'g', '#0b4a66', 0.8); x += 8;
    for (let i = 0; i < 7; i++) { const lo = [2, 5, 3, 1, 4, 2, 5][i]; B.gate(x, 0, 10, lo, lo + 5, 1, true); x += 9; }
    B.coin(x - 5, 9);   // coin 2: near the ceiling between gates
    B.block(x, 0, 10, 3); B.spikes(x, 10, 3); B.block(x + 12, 7, 10, 3); B.ceilSpikes(x + 12, 10, 6); x += 26;
    for (let i = 0; i < 4; i++) { B.saw(x, i % 2 ? 7 : 2); x += 8; }
    x += 2;
    B.portal('mc', x, 2); B.color(x, 'bg', '#1d3fb8', 0.8); B.color(x, 'g', '#1a2f88', 0.8); x += 10;
    // second cube part
    B.spikes(x, 2); x += 9;
    B.plate(x, 1, 4); B.plate(x + 6, 2, 4); B.plate(x + 12, 1, 4); B.spikes(x, 18); x += 20;
    B.pad('pp', x, 0); B.spikes(x + 1, 2); x += 9;
    B.orb('oy', x + 3, 2); B.orb('oy', x + 8, 3); B.spikes(x + 1, 11); x += 16;
    // coin 3: take the pink orb up to a hidden upper lane
    B.orb('oy', x + 2, 2); B.plate(x + 4, 3, 8); B.coin(x + 9, 4); B.spikes(x + 6, 3); x += 15;
    B.color(x, 'bg', '#c2187a', 1); B.trig('tp', x, { c: '#ffd1ef', d: 0.4, i: 0.6 });
    B.block(x, 0, 2, 1); B.block(x + 2, 0, 2, 2); B.spikes(x + 4, 3); B.block(x + 7, 0, 3, 1); x += 14;
    B.spikes(x, 1); B.spikes(x + 4, 1); B.spikes(x + 8, 2); x += 14;
    // final ship
    B.portal('ms', x, 1); x += 8;
    for (let i = 0; i < 6; i++) { const lo = [4, 2, 5, 3, 1, 4][i]; B.gate(x, 0, 10, lo, lo + 5, 2, i % 2 === 0); x += 10; }
    B.portal('mc', x, 2); x += 8;
    B.pad('py', x, 0); B.spikes(x + 2, 5); x += 12;
    B.spikes(x, 1); B.spikes(x + 5, 1); x += 10;
    return { v: 1, name: 'Stereo Pulse', author: 'Electrix', diff: 'easy', stars: 2, speed: 1, mode: 'cube', song: { style: 0 }, colors: { bg: '#1d3fb8', g: '#1a2f88', line: '#ffffff' }, objs: B.o, len: x + 6 };
  }


  // a wave corridor: walls follow a zig-zag at 45 degrees. path(i) gives the bottom of the gap at column i
  function waveRun(B, x, n, bot, top, gap, path, spikeEvery) {
    for (let i = 0; i < n; i++) {
      const lo = Math.round(path(i)), hi = lo + gap;
      if (lo > bot) B.block(x + i, bot, 1, lo - bot, 'g');
      if (hi < top) B.block(x + i, hi, 1, top - hi, 'g');
      if (spikeEvery && i % spikeEvery === spikeEvery - 1) { if (lo > bot) B.small(x + i, 1, lo); }
    }
    return x + n;
  }
  const zig = (base, amp, len) => (i) => base + amp - Math.abs((i % (2 * len)) - len) * amp / len;

  /* ---------------- 2. CYBERNETIC WAVE (Hard, 5 stars): ball, UFO, gravity portals, speed changes, wave corridors ---------------- */
  function cyberneticWave() {
    const B = Builder();
    let x = 12;
    B.color(2, 'bg', '#0d2a4a', 0);
    B.spikes(x, 1); x += 7; B.spikes(x, 2); x += 8;
    B.orb('oy', x + 3, 2); B.spikes(x + 1, 5); x += 10;
    B.block(x, 0, 3, 1); B.spikes(x + 3, 2); B.block(x + 5, 0, 3, 2); B.spikes(x + 8, 3); x += 15;
    // ball
    B.portal('mb', x, 1); B.color(x, 'bg', '#18406b', 0.6); x += 8;
    B.spikes(x, 3); x += 8; B.ceilSpikes(x, 3, 7); x += 8; B.spikes(x, 4); x += 9; B.ceilSpikes(x, 4, 7); x += 9;
    B.block(x, 0, 6, 2); B.spikes(x, 6, 2); x += 9; B.block(x, 6, 6, 2); B.ceilSpikes(x, 6, 5); x += 9;
    B.coin(x + 1, 4);   // coin 1: in the middle of the lane, you have to time a flip through it
    B.saw(x + 4, 1); x += 9; B.saw(x, 6); x += 8; B.spikes(x, 3); x += 8;
    // UFO with gravity flips
    B.portal('gd', x - 2, 4); B.portal('mu', x, 4); B.color(x, 'bg', '#3a1d6e', 0.8); x += 8;
    x += 4;
    for (let i = 0; i < 4; i++) { const lo = [2, 4, 2, 3][i]; B.gate(x, 0, 10, lo, lo + 5, 1, true); x += 9; }
    B.portal('gu', x, 5); B.trig('tp', x, { c: '#b38cff', d: 0.3, i: 0.6 }); x += 7;
    for (let i = 0; i < 4; i++) { const lo = [4, 2, 4, 3][i]; B.gate(x, 0, 10, lo, lo + 5, 1, true); x += 9; }
    B.coin(x - 4, 9);
    B.portal('gd', x, 5); x += 7;
    for (let i = 0; i < 3; i++) { const lo = [3, 2, 4][i]; B.gate(x, 0, 10, lo, lo + 5, 1, true); x += 9; }
    // speed up into the wave
    B.speed(2, x); B.portal('mw', x + 2, 4); B.color(x + 2, 'bg', '#0a5c63', 0.4); B.color(x + 2, 'line', '#5ff7ff', 0.4); B.trig('ts', x + 2, { a: 6, d: 0.3 }); x += 8;
    x = waveRun(B, x, 40, 0, 10, 4, zig(1, 5, 5), 0);
    B.trig('tp', x, { c: '#5ff7ff', d: 0.3, i: 0.5 });
    x = waveRun(B, x, 36, 0, 10, 4, zig(2, 4, 3), 0);
    x += 3; B.coin(x + 3, 8); x += 7;
    x = waveRun(B, x, 30, 0, 10, 4, (i) => 3 + (i < 15 ? -Math.min(i, 3) : Math.min(i - 15, 4)), 0);
    x += 4;
    // fast ball with gravity portals
    B.portal('mb', x, 3); B.color(x, 'bg', '#5e1846', 0.6); B.color(x, 'line', '#ffffff', 0.6); x += 10;
    B.spikes(x, 4); x += 10; B.ceilSpikes(x, 4, 7); x += 10;
    B.portal('gu', x, 4); x += 8; B.spikes(x, 3); x += 10; B.ceilSpikes(x, 3, 7); x += 9;
    B.portal('gd', x, 4); x += 8; B.saw(x, 1); B.saw(x + 7, 6); x += 15;
    // cube finale at 2x
    B.portal('gd', x - 2, 4); B.portal('mc', x, 2); B.color(x, 'bg', '#0d2a4a', 0.6); x += 10;
    B.spikes(x, 2); x += 10; B.block(x, 0, 3, 1); B.spikes(x + 3, 3); x += 12;
    B.orb('oy', x + 4, 2); B.spikes(x + 1, 7); x += 13;
    B.spikes(x, 3); x += 12;
    return { v: 1, name: 'Cybernetic Wave', author: 'Electrix', diff: 'hard', stars: 5, speed: 1, mode: 'cube', song: { style: 1 }, colors: { bg: '#0d2a4a', g: '#0a1e3a', line: '#ffffff' }, objs: B.o, len: x + 6 };
  }

  /* ---------------- 3. SPIDER'S LAIR (Insane, 8 stars): robot, spider warps, swing, mini portals, dash orbs ---------------- */
  function spidersLair() {
    const B = Builder();
    let x = 12;
    B.color(2, 'bg', '#2a0f3d', 0); B.color(2, 'g', '#1b0a29', 0); B.color(2, 'line', '#d58cff', 0);
    // robot: tap for small hops, hold for big ones
    B.portal('mr', x, 1); x += 8;
    B.spikes(x, 1); x += 6; B.block(x, 0, 2, 3); x += 8; B.spikes(x, 2); x += 7;
    B.block(x, 0, 1, 1); B.ceilSpikes(x - 1, 3, 4); x += 6;
    B.block(x, 0, 3, 2); B.block(x + 7, 0, 3, 4); B.spikes(x + 3, 4); x += 14;
    B.spikes(x, 1); B.plate(x - 2, 3, 5); x += 8;   // low ceiling: only a small hop fits
    B.coin(x + 2, 6); B.block(x, 0, 1, 2); x += 8;  // coin 1: full-height robot jump
    // spider
    B.portal('mi', x, 1); B.portal('xm', x + 3, 4); B.color(x, 'bg', '#3d0f2f', 0.6); B.trig('tp', x, { c: '#ff6ad5', d: 0.3, i: 0.5 }); x += 8;   // the spider part plays mirrored
    B.spikes(x, 3); x += 6; B.ceilSpikes(x, 3, 7); x += 6; B.spikes(x, 4); x += 6; B.ceilSpikes(x, 4, 7); x += 7;
    B.block(x, 3, 4, 1); B.spikes(x, 6); B.ceilSpikes(x + 4, 4, 7); x += 10;     // warp up onto the floating bar, then back down
    B.spikes(x, 2); B.block(x + 4, 4, 3, 1); B.ceilSpikes(x + 7, 3, 7); B.spikes(x + 4, 3); x += 12;
    B.coin(x + 2, 4); B.saw(x + 2, 7); B.saw(x + 2, 0); x += 7;   // coin 2: the gap between two saws, hit it mid-warp
    B.spikes(x, 3); x += 6; B.ceilSpikes(x, 3, 7); B.portal('xn', x + 4, 4); x += 8;
    // mini cube with dash orbs
    B.portal('zm', x, 2); B.portal('mc', x, 2); B.color(x, 'bg', '#0f2d3d', 0.6); x += 8;
    B.spikes(x, 1); x += 5; B.spikes(x, 2); x += 6;
    B.orb('dg', x + 1, 1); B.spikes(x, 12); B.ceilSpikes(x + 2, 9, 3); B.block(x + 12, 0, 4, 1); x += 18;
    B.small(x, 2); x += 5;
    B.block(x, 5, 18, 1); B.orb('dp', x + 1, 1); B.spikes(x, 10); B.ceilSpikes(x + 12, 3, 4);  // pink dash flips you onto the roof
    B.portal('gd', x + 17, 3); x += 22;
    B.small(x, 1); x += 4; B.small(x, 2); x += 6;
    B.portal('zn', x, 1); x += 4;
    // swing at 2x
    B.speed(2, x); B.portal('mg', x + 1, 1); B.color(x + 1, 'bg', '#3d300f', 0.5); B.color(x + 1, 'line', '#ffe27a', 0.5); x += 12;
    for (let i = 0; i < 9; i++) { const lo = [2, 1, 4, 2, 4, 1, 4, 2, 3][i]; B.gate(x, 0, 10, lo, lo + 5, 1, true); x += 8; }
    B.coin(x - 3, 9);   // coin 3: hug the ceiling after the last gate
    B.saw(x + 3, 2); B.saw(x + 3, 7); x += 10;
    // fast spider
    B.portal('gd', x - 1, 4); B.portal('mi', x, 3); B.color(x, 'bg', '#3d0f2f', 0.5); B.color(x, 'line', '#ff6ad5', 0.5); B.trig('ts', x, { a: 5, d: 0.3 }); x += 10;
    for (let i = 0; i < 6; i++) { B.spikes(x, 4); x += 7; B.ceilSpikes(x, 4, 7); x += 7; }
    B.block(x, 3, 5, 2); B.spikes(x, 5); B.ceilSpikes(x, 5, 7); x += 9;
    B.spikes(x, 3); B.saw(x + 6, 7); x += 12;
    // robot with dash orbs
    B.portal('gd', x - 1, 4); B.portal('mr', x, 2); B.color(x, 'bg', '#0f2d3d', 0.5); B.color(x, 'line', '#7ae0ff', 0.5); x += 10;
    B.block(x, 0, 2, 2); B.spikes(x + 2, 3); x += 10; B.block(x, 0, 2, 3); B.spikes(x + 2, 4); x += 11;
    B.orb('dg', x + 1, 2); B.spikes(x, 14); B.ceilSpikes(x + 3, 10, 5); B.block(x + 14, 0, 3, 2); x += 20;
    B.small(x, 2); x += 6;
    // robot finale, mini
    B.portal('mr', x, 1); B.portal('zm', x, 1); B.color(x, 'bg', '#2a0f3d', 0.5); B.color(x, 'line', '#d58cff', 0.5); x += 9;
    B.small(x, 2); x += 6; B.block(x, 0, 2, 2); x += 8; B.small(x, 3); x += 7; B.block(x, 0, 2, 3); x += 9;
    B.portal('zn', x, 1); x += 5; B.spikes(x, 2); x += 10;
    return { v: 1, name: "Spider's Lair", author: 'Electrix', diff: 'insane', stars: 8, speed: 1, mode: 'cube', song: { style: 2 }, colors: { bg: '#2a0f3d', g: '#1b0a29', line: '#d58cff' }, objs: B.o, len: x + 6 };
  }

  /* ---------------- 4. NEON CORE (Extreme Demon, 10 stars): 3x/4x speed, dual cube and ball, straight-fly ship, black/green orb chains ---------------- */
  function neonCore() {
    const B = Builder();
    let x = 14;
    B.color(2, 'bg', '#050510', 0); B.color(2, 'g', '#08081a', 0); B.color(2, 'line', '#00f0ff', 0);
    B.speed(3, 6);
    // 3x cube: tight spikes
    B.spikes(x, 2); x += 10; B.spikes(x, 3); x += 11; B.block(x, 0, 3, 1); B.spikes(x + 3, 3); B.block(x + 6, 0, 2, 2); B.spikes(x + 8, 3); x += 17;
    // black orb chain: jump into the orb, slam down onto the low bar before the ceiling spikes
    B.orb('oy', x + 2, 2); B.block(x, 4, 14, 1); B.ceilSpikes(x + 6, 8, 3); B.spikes(x, 6); B.orb('ok', x + 6, 3); B.block(x + 6, 0, 8, 1); x += 18;
    B.spikes(x, 3); x += 12;
    // green orb tunnel: flip between floor and roof
    B.block(x, 6, 40, 1); B.trig('tp', x, { c: '#00f0ff', d: 0.25, i: 0.5 });
    B.orb('og', x + 3, 2); B.spikes(x + 2, 9); x += 12;
    B.orb('og', x + 3, 3); B.ceilSpikes(x + 2, 9, 5); x += 12;
    B.orb('og', x + 3, 2); B.spikes(x + 2, 9); x += 12;
    B.portal('gd', x + 2, 2); x += 10;
    B.spikes(x, 3); x += 12;
    // ship straight-fly at 3x
    B.portal('ms', x, 1); B.color(x, 'bg', '#100524', 0.4); B.color(x, 'line', '#ff2bd6', 0.4); B.trig('ts', x, { a: 6, d: 0.3 }); x += 10;
    function tunnel(x0, n, lo, gap) { for (let i = 0; i < n; i++) { B.block(x0 + i, 0, 1, lo, 'g'); B.block(x0 + i, lo + gap, 1, 10 - lo - gap, 'g'); if (i % 3 === 1) { B.small(x0 + i, 1, lo); B.small(x0 + i, 1, lo + gap - 1, 2); } } return x0 + n; }
    x = tunnel(x, 24, 4, 3); x += 6;
    x = tunnel(x, 20, 2, 3); x += 9;
    B.coin(x - 4, 7);   // coin 1: dive up to the ceiling between tunnels
    x = tunnel(x, 24, 5, 3); x += 6;
    x = tunnel(x, 16, 3, 3); x += 8;
    // dual cube at 3x
    B.portal('du', x, 4); B.portal('mc', x + 1, 4); B.color(x, 'bg', '#05200f', 0.4); B.color(x, 'line', '#3dff8b', 0.4); x += 12;
    for (let i = 0; i < 6; i++) { B.spikes(x, 2); B.ceilSpikes(x, 2, 9); x += 10; }
    B.block(x, 0, 4, 1); B.block(x, 9, 4, 1); B.spikes(x + 4, 2); B.ceilSpikes(x + 4, 2, 9); x += 14;
    B.coin(x + 4, 4); B.orb('oy', x + 3, 2); B.orb('oy', x + 3, 7); B.spikes(x + 1, 5); B.ceilSpikes(x + 1, 5, 9); x += 14;
    for (let i = 0; i < 4; i++) { B.spikes(x, 3); B.ceilSpikes(x, 3, 9); x += 11; }
    // dual ball at 4x
    B.speed(4, x); B.portal('mb', x + 1, 4); B.color(x, 'bg', '#24050a', 0.3); B.color(x, 'line', '#ff3d5a', 0.3); B.trig('ts', x + 1, { a: 8, d: 0.4 }); x += 14;
    for (let i = 0; i < 6; i++) { B.spikes(x, 3); B.ceilSpikes(x, 3, 9); B.saw(x + 9, 4 + (i % 2)); x += 16; }
    B.portal('dn', x, 4); x += 8;
    // mini wave at 3x
    B.speed(3, x); B.portal('gd', x, 4); B.portal('mw', x + 1, 4); B.portal('zm', x + 1, 4); B.color(x, 'bg', '#1a0530', 0.3); B.color(x, 'line', '#c58bff', 0.3); x += 10;
    x = waveRun(B, x, 50, 0, 10, 3, zig(1, 6, 4), 0);
    x += 3;
    x = waveRun(B, x, 40, 0, 10, 3, zig(2, 5, 6), 0);
    B.portal('zn', x + 2, 4); B.speed(4, x + 2); x += 6;
    // 4x cube finale with orb chains
    B.portal('gd', x, 2); B.portal('mc', x + 1, 2); B.color(x, 'bg', '#050510', 0.3); B.color(x, 'line', '#00f0ff', 0.3); x += 12;
    B.spikes(x, 3); x += 13;
    B.orb('oy', x + 3, 2); B.orb('or', x + 9, 3); B.spikes(x + 1, 16); x += 20;
    // black orb: bounce high off the yellow orb, then slam down onto the little block before you overshoot
    B.orb('oy', x + 3, 2); B.orb('ok', x + 8, 4); B.block(x + 11, 0, 2, 1); B.spikes(x + 1, 10); B.spikes(x + 13, 4); x += 22;
    B.coin(x + 9, 7); B.pad('pr', x + 2, 0); B.spikes(x + 4, 8); x += 24;
    B.spikes(x, 3); x += 14; B.spikes(x, 3); x += 14;
    return { v: 1, name: 'Neon Core', author: 'Electrix', diff: 'extreme', stars: 10, speed: 1, mode: 'cube', song: { style: 3 }, colors: { bg: '#050510', g: '#08081a', line: '#00f0ff' }, objs: B.o, len: x + 10 };
  }

  /* ---------------- 5. OMEGA BOSS (Demon bossfight, 10 stars): the boss fires lasers and saws, spike walls move on the beat ---------------- */
  function omegaBoss() {
    const B = Builder();
    let x = 12, g = 1;
    const beat = 4.15;   // blocks per beat at 1x (150 bpm)
    B.color(2, 'bg', '#160404', 0); B.color(2, 'g', '#0d0202', 0); B.color(2, 'line', '#ff4a3d', 0);
    const laser = (at, y0, y1, w) => B.trig('tb', at, { a: 'laser', y0, y1, w: w || 0.75, d: 0.4 });
    const fire = (at, y, n, gap, v) => B.trig('tb', at, { a: 'fire', y, n: n || 1, gap: gap || 2, v: v || 260 });
    const pulse = (at, c) => B.trig('tp', at, { c: c || '#ff4a3d', d: 0.25, i: 0.45 });
    const shake = (at, a) => B.trig('ts', at, { a: a || 6, d: 0.35 });
    // a spike wall that drops from above the ceiling (or rises from below the floor) when you reach `at`
    function dropWall(wx, fromTop, len, at, dist) {
      const gid = g++;
      for (let j = 0; j < len; j++) {
        if (fromTop) { B.put('b', wx, 10 + j, 0, { g: gid }); if (j === 0) B.put('k', wx, 9 + j + 0, 2, { g: gid }); }
        else { B.put('b', wx, -1 - j, 0, { g: gid }); if (j === 0) B.put('k', wx, -j, 0, { g: gid }); }
      }
      B.trig('tm', at, { g: gid, dx: 0, dy: fromTop ? -dist : dist, d: 0.35, e: 'out' });
    }
    // intro: the boss arrives
    B.spikes(x, 1); x += 8; B.spikes(x, 2); x += 8;
    B.trig('tb', x, { a: 'enter', y: 5, hp: 3 }); shake(x, 10); pulse(x, '#ffffff'); x += 10;
    // phase 1: ship dodging lasers and drop walls
    B.portal('ms', x, 1); B.color(x, 'bg', '#2a0606', 0.5); x += 10;
    for (let i = 0; i < 4; i++) { pulse(x + i * 2 * beat); }
    laser(x, 0, 4); x += 16;
    laser(x, 6, 10); x += 16;
    laser(x, 3, 7); x += 16;
    dropWall(x + 14, true, 6, x, 5); dropWall(x + 24, false, 6, x + 8, 5); x += 32;
    fire(x, 5, 3, 3); x += 14;
    laser(x, 0, 3); laser(x + 4, 7, 10); x += 18;
    B.coin(x + 4, 9); fire(x, 2, 2, 2); x += 16;   // coin 1: hug the ceiling while saws pass below
    dropWall(x + 12, true, 6, x, 6); dropWall(x + 16, false, 6, x + 4, 3); x += 24;
    B.trig('tb', x, { a: 'hurt' }); shake(x, 12); pulse(x, '#ffffff'); x += 8;
    // phase 2: UFO at 2x, saws from the boss
    B.speed(2, x); B.portal('mu', x + 1, 4); B.color(x, 'bg', '#2a1406', 0.5); B.color(x, 'line', '#ffb03d', 0.5); x += 12;
    for (let i = 0; i < 6; i++) { pulse(x + i * 10, '#ffb03d'); }
    fire(x, 7, 2, 2, 300); x += 12;
    fire(x, 2, 2, 2, 300); x += 12;
    laser(x, 0, 4, 0.7); x += 14;
    laser(x, 6, 10, 0.7); x += 14;
    for (let i = 0; i < 4; i++) { const lo = [2, 4, 1, 3][i]; B.gate(x, 0, 10, lo, lo + 5, 1, true); x += 10; }
    B.coin(x - 5, 1); fire(x - 8, 8, 1);   // coin 2: low under a saw
    laser(x, 3, 7, 0.8); x += 16;
    B.trig('tb', x, { a: 'hurt' }); shake(x, 12); pulse(x, '#ffffff'); x += 8;
    // phase 3: wave through crushers
    B.portal('mw', x, 4); B.color(x, 'bg', '#06142a', 0.4); B.color(x, 'line', '#3dc8ff', 0.4); x += 10;
    for (let i = 0; i < 5; i++) {
      dropWall(x + 10, true, 8, x, 4 + (i % 2)); dropWall(x + 10, false, 8, x, 2 + ((i + 1) % 2));
      pulse(x + 8, '#3dc8ff'); x += 14;
    }
    fire(x, 5, 3, 3, 320); x += 12;
    x = waveRun(B, x, 30, 0, 10, 4, zig(1, 5, 5), 0);
    B.coin(x + 4, 8); x += 3;
    x = waveRun(B, x + 6, 24, 0, 10, 4, zig(3, 3, 4), 0);
    // finale: the boss falls apart
    B.trig('tb', x, { a: 'hurt' }); B.trig('tb', x + 4, { a: 'exit' }); shake(x + 4, 16); pulse(x + 4, '#ffffff'); x += 8;
    B.portal('mc', x, 2); B.color(x, 'bg', '#160404', 0.6); B.color(x, 'line', '#ff4a3d', 0.6); x += 10;
    B.spikes(x, 2); x += 10; B.spikes(x, 3); x += 12;
    return { v: 1, name: 'Omega Boss', author: 'Electrix', diff: 'demon', stars: 10, speed: 1, mode: 'cube', song: { style: 4 }, colors: { bg: '#160404', g: '#0d0202', line: '#ff4a3d' }, objs: B.o, len: x + 8 };
  }


  /* ---------- slope helpers ---------- */
  // a hill: slopes up `h` blocks, a flat top `w` long, slopes back down
  function hill(B, x, h, w, gentle) {
    const sw = gentle ? 2 : 1, t = gentle ? 'sL' : 'sl';
    for (let j = 0; j < h; j++) { B.put(t, x + j * sw, j, 0); for (let k = 0; k < sw; k++) if (j) B.block(x + j * sw + k, 0, 1, j); }
    const top = x + h * sw; B.block(top, 0, w, h);
    for (let j = 0; j < h; j++) { const cx = top + w + j * sw; B.put(t, cx, h - 1 - j, 1); for (let k = 0; k < sw; k++) if (h - 1 - j) B.block(cx + k, 0, 1, h - 1 - j); }
    return top + w + h * sw;
  }
  // a diagonal tunnel for the wave: `path` lists the floor height at each column (steps of 1, or 2 when steep)
  function tube(B, x, bot, top, gap, path, steep) {
    const t = steep ? 'sS' : 'sl', st = steep ? 2 : 1;
    for (let i = 0; i < path.length - 1; i++) {
      const f = path[i], n = path[i + 1], cx = x + i;
      if (n > f) { B.put(t, cx, f, 0); if (f > bot) B.block(cx, bot, 1, f - bot, 'g'); B.put(t, cx, f + gap, 2); if (f + gap + st < top) B.block(cx, f + gap + st, 1, top - f - gap - st, 'g'); }
      else if (n < f) { B.put(t, cx, n, 1); if (n > bot) B.block(cx, bot, 1, n - bot, 'g'); B.put(t, cx, n + gap, 3); if (n + gap + st < top) B.block(cx, n + gap + st, 1, top - n - gap - st, 'g'); }
      else { if (f > bot) B.block(cx, bot, 1, f - bot, 'g'); if (f + gap < top) B.block(cx, f + gap, 1, top - f - gap, 'g'); }
    }
    return x + path.length - 1;
  }
  const zz = (start, seq) => { const p = [start]; for (const [d, n] of seq) for (let i = 0; i < n; i++) p.push(p[p.length - 1] + d); return p; };

  /* ---------------- 6. SLOPE RUSH (Normal, 4 stars): cube and ball on hills and ramps ---------------- */
  function slopeRush() {
    const B = Builder();
    let x = 12;
    B.color(2, 'bg', '#1d7a4a', 0); B.color(2, 'g', '#0f4a2c', 0); B.color(2, 'line', '#b6ff8a', 0);
    B.spikes(x, 1); x += 8;
    x = hill(B, x, 1, 4) + 4;
    x = hill(B, x, 2, 5) + 3; B.spikes(x, 2); x += 8;
    // jump off the top of a hill over a spike pit
    const h1 = hill(B, x, 2, 2); B.spikes(h1 - 2, 3, 0); x = h1 + 6;
    // rolling gentle hills
    x = hill(B, x, 1, 2, true) + 1; x = hill(B, x, 1, 3, true) + 1; B.coin(x - 6, 4); x = hill(B, x, 2, 3, true) + 4;   // coin 1: jump at the top of the big hill
    B.trig('tp', x, { c: '#b6ff8a', d: 0.3, i: 0.5 });
    B.spikes(x, 2); x += 9;
    // a hill with a spike on top
    const h2 = x; x = hill(B, x, 2, 6); B.spikes(h2 + 4, 1, 2); x += 6;
    // ball: floor and ceiling ramps
    B.portal('mb', x, 1); B.color(x, 'bg', '#126a6e', 0.6); x += 8;
    B.put('b', x, 7, 0); B.put('sl', x + 1, 7, 3); x += 6;
    x = hill(B, x, 2, 3) + 2;
    for (let i = 0; i < 4; i++) { B.put('sl', x + i, 7 - i, 3); B.block(x + i, 8 - i, 1, i + 0, 'b'); }
    B.block(x + 4, 4, 3, 4); x += 10;
    B.spikes(x, 3); x += 8; B.ceilSpikes(x, 3, 7); B.coin(x + 1, 5); x += 8;   // coin 2: flip through the middle
    x = hill(B, x, 1, 4) + 6;
    // back to cube for the finale with a pad up a ramp
    B.portal('gd', x - 1, 4); B.portal('mc', x, 4); B.color(x, 'bg', '#1d7a4a', 0.6); x += 8;
    x = hill(B, x, 3, 3) + 2;
    B.pad('py', x, 0); B.spikes(x + 2, 5); B.plate(x + 4, 2, 4); B.coin(x + 6, 4); x += 14;   // coin 3: up on the ledge
    x = hill(B, x, 1, 3) + 4; B.spikes(x, 1); x += 8; B.spikes(x, 2); x += 10;
    return { v: 1, name: 'Slope Rush', author: 'Electrix', diff: 'normal', stars: 4, speed: 1, mode: 'cube', song: { style: 1 }, colors: { bg: '#1d7a4a', g: '#0f4a2c', line: '#b6ff8a' }, objs: B.o, len: x + 8 };
  }

  /* ---------------- 7. MINI WAVE MAYHEM (Insane, 8 stars): wave and mini wave through sloped tunnels ---------------- */
  function miniWaveMayhem() {
    const B = Builder();
    let x = 12;
    B.color(2, 'bg', '#2a0a4a', 0); B.color(2, 'line', '#ff6af0', 0);
    B.spikes(x, 1); x += 8; B.spikes(x, 2); x += 10;
    // wave through 45 degree tunnels
    B.portal('mw', x, 4); B.color(x, 'bg', '#3a0a5a', 0.5); x += 6;
    x = tube(B, x, 0, 10, 3, zz(1, [[0, 4], [1, 5], [0, 2], [-1, 4], [0, 2], [1, 3], [-1, 5], [0, 3]]));
    B.trig('tp', x, { c: '#ff6af0', d: 0.3, i: 0.5 });
    x = tube(B, x, 0, 10, 3, zz(0, [[0, 3], [1, 6], [-1, 3], [1, 2], [-1, 5], [0, 4]]));
    B.coin(x - 2, 2);   // coin 1: end of the second tunnel
    x += 4;
    // mini wave: steep tunnels
    B.portal('zm', x, 4); B.color(x, 'bg', '#0a2a5a', 0.4); B.color(x, 'line', '#6af0ff', 0.4); B.trig('ts', x, { a: 5, d: 0.3 }); x += 6;
    x = tube(B, x, 0, 10, 3, zz(0, [[0, 3], [2, 3], [0, 3], [-2, 3], [0, 3], [2, 2], [-2, 2], [0, 3]]), true);
    B.coin(x - 1, 1);   // coin 2
    x = tube(B, x, 0, 10, 3, zz(0, [[0, 2], [2, 3], [-2, 1], [2, 1], [-2, 3], [0, 4]]), true);
    x += 3; B.portal('zn', x, 4); x += 4;
    // faster wave finale
    B.speed(2, x); B.color(x, 'bg', '#4a0a2a', 0.4); B.color(x, 'line', '#ffb03d', 0.4); x += 4;
    x = tube(B, x, 0, 10, 4, zz(1, [[0, 4], [1, 4], [-1, 4], [1, 3], [-1, 3], [0, 4], [1, 4], [0, 3]]));
    B.coin(x - 3, 7);   // coin 3
    x = tube(B, x, 0, 10, 4, zz(5, [[-1, 4], [0, 3], [1, 2], [-1, 2], [0, 4]]));
    B.portal('mc', x + 2, 2); B.color(x + 2, 'bg', '#2a0a4a', 0.6); x += 10;
    B.spikes(x, 2); x += 10;
    return { v: 1, name: 'Mini Wave Mayhem', author: 'Electrix', diff: 'insane', stars: 8, speed: 1, mode: 'cube', song: { style: 3 }, colors: { bg: '#2a0a4a', g: '#1a0630', line: '#ff6af0' }, objs: B.o, len: x + 8 };
  }

  return { Builder, list: [stereoPulse, cyberneticWave, spidersLair, neonCore, omegaBoss, slopeRush, miniWaveMayhem], waveRun, zig, hill, tube };
})();
if (typeof module !== 'undefined') module.exports = LEVELS;
