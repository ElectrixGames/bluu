/* ============================================================
   PULSE DASH ENGINE: deterministic 240Hz physics (runs in the page and in node for tests)
   World units: 1 block = 30. x grows to the right, y grows UP, the ground line is y = 0.
   ============================================================ */
const PD = (function () {
  const U = 30, TICK = 1 / 240;
  const SPEEDS = [251.16, 311.58, 387.42, 468.0, 576.0];          // 0.5x 1x 2x 3x 4x  (units per second)
  const SPEED_NAMES = ['0.5x', '1x', '2x', '3x', '4x'];
  const MODES = ['cube', 'ship', 'ball', 'ufo', 'wave', 'robot', 'spider', 'swing'];
  const MINI = 0.58;
  // physics per mode. g = pull toward the floor, max = fastest fall, plus mode-specific numbers
  const PH = {
    cube:   { g: 2860, max: 810, jump: 614, mjump: 520, rot: 420 },
    ship:   { g: 1180, up: 1500, max: 390, mmax: 350, damp: 1.6 },
    ball:   { g: 2000, max: 700, flip: 230 },
    ufo:    { g: 1900, max: 640, hop: 470, mhop: 410 },
    wave:   { slope: 1, mslope: Math.tan(Math.PI / 3) },
    robot:  { g: 2860, max: 810, boost: 430, mboost: 360, hold: 0.22 },
    spider: { g: 2860, max: 810 },
    swing:  { g: 1500, max: 560 },
  };
  const FLIGHT = { ship: 10, ufo: 10, wave: 10, swing: 10, ball: 8, spider: 8 };   // rails height (blocks) when you enter these modes
  const BOTH = { ship: 1, ufo: 1, wave: 1, swing: 1, ball: 1, spider: 1 };       // modes that can slide on ceilings
  const MODE_K = { cube: 1, ship: 0.5, ball: 0.75, ufo: 0.75, wave: 0, robot: 1, spider: 0.75, swing: 0.6 };   // how strongly pads and orbs launch each mode
  const PAD = { py: 864, pp: 560, pr: 1150 };
  const ORB = { oy: 614, op: 450, or: 790 };

  /* -------- every object in the game. hitboxes are in cell-local units (-15..15), before rotation -------- */
  const OBJ = {
    // blocks
    b:  { cat: 'blocks', name: 'Block', kind: 'solid', box: [-15, -15, 15, 15] },
    s:  { cat: 'blocks', name: 'Slab', kind: 'solid', box: [-15, -15, 15, 0] },
    p:  { cat: 'blocks', name: 'Platform', kind: 'solid', box: [-15, 6, 15, 15] },
    g:  { cat: 'blocks', name: 'Grid block', kind: 'solid', box: [-15, -15, 15, 15] },
    d:  { cat: 'blocks', name: 'Deco block', kind: 'deco' },
    dl: { cat: 'blocks', name: 'Deco pillar', kind: 'deco' },
    bb: { cat: 'blocks', name: 'Brick block', kind: 'solid', box: [-15, -15, 15, 15] },
    bm: { cat: 'blocks', name: 'Metal block', kind: 'solid', box: [-15, -15, 15, 15] },
    bl: { cat: 'blocks', name: 'Glow block', kind: 'solid', box: [-15, -15, 15, 15] },
    bc: { cat: 'blocks', name: 'Checker block', kind: 'solid', box: [-15, -15, 15, 15] },
    sl: { cat: 'blocks', name: 'Slope', kind: 'slope', box: [-15, -15, 15, 15] },
    sL: { cat: 'blocks', name: 'Gentle slope (2 wide)', kind: 'slope', box: [-15, -15, 45, 15] },
    sS: { cat: 'blocks', name: 'Steep slope (mini wave)', kind: 'slope', box: [-15, -15, 15, 45] },
    ds: { cat: 'blocks', name: 'Deco star', kind: 'deco' },
    dx: { cat: 'blocks', name: 'Deco cross', kind: 'deco' },
    dw: { cat: 'blocks', name: 'Deco wave', kind: 'deco' },
    // hazards
    k:  { cat: 'hazards', name: 'Spike', kind: 'hazard', box: [-4, -15, 4, -1] },
    h:  { cat: 'hazards', name: 'Small spike', kind: 'hazard', box: [-3, -15, 3, -8] },
    w:  { cat: 'hazards', name: 'Saw', kind: 'saw', r: 24 },
    W:  { cat: 'hazards', name: 'Big saw', kind: 'saw', r: 44 },
    K:  { cat: 'hazards', name: 'Tall spike', kind: 'hazard', box: [-5, -15, 5, 26] },
    kt: { cat: 'hazards', name: 'Thorns', kind: 'hazard', box: [-13, -15, 13, -8] },
    kc: { cat: 'hazards', name: 'Crystal spike', kind: 'hazard', box: [-4, -15, 4, -1] },
    sw: { cat: 'hazards', name: 'Mini saw', kind: 'saw', r: 14 },
    X:  { cat: 'hazards', name: 'Danger block', kind: 'hazard', box: [-13, -13, 13, 13] },
    // pads and orbs
    py: { cat: 'orbs', name: 'Yellow pad', kind: 'pad', box: [-14, -15, 14, -9] },
    pp: { cat: 'orbs', name: 'Pink pad', kind: 'pad', box: [-14, -15, 14, -9] },
    pr: { cat: 'orbs', name: 'Red pad', kind: 'pad', box: [-14, -15, 14, -9] },
    pb: { cat: 'orbs', name: 'Blue pad', kind: 'pad', box: [-14, -15, 14, -9] },
    oy: { cat: 'orbs', name: 'Yellow orb', kind: 'orb', r: 18 },
    op: { cat: 'orbs', name: 'Pink orb', kind: 'orb', r: 18 },
    or: { cat: 'orbs', name: 'Red orb', kind: 'orb', r: 18 },
    ob: { cat: 'orbs', name: 'Blue orb', kind: 'orb', r: 18 },
    og: { cat: 'orbs', name: 'Green orb', kind: 'orb', r: 18 },
    ok: { cat: 'orbs', name: 'Black orb', kind: 'orb', r: 18 },
    dg: { cat: 'orbs', name: 'Green dash orb', kind: 'orb', r: 18 },
    dp: { cat: 'orbs', name: 'Pink dash orb', kind: 'orb', r: 18 },
    // portals
    mc: { cat: 'portals', name: 'Cube portal', kind: 'portal', box: [-12, -45, 12, 45], mode: 'cube' },
    ms: { cat: 'portals', name: 'Ship portal', kind: 'portal', box: [-12, -45, 12, 45], mode: 'ship' },
    mb: { cat: 'portals', name: 'Ball portal', kind: 'portal', box: [-12, -45, 12, 45], mode: 'ball' },
    mu: { cat: 'portals', name: 'UFO portal', kind: 'portal', box: [-12, -45, 12, 45], mode: 'ufo' },
    mw: { cat: 'portals', name: 'Wave portal', kind: 'portal', box: [-12, -45, 12, 45], mode: 'wave' },
    mr: { cat: 'portals', name: 'Robot portal', kind: 'portal', box: [-12, -45, 12, 45], mode: 'robot' },
    mi: { cat: 'portals', name: 'Spider portal', kind: 'portal', box: [-12, -45, 12, 45], mode: 'spider' },
    mg: { cat: 'portals', name: 'Swing portal', kind: 'portal', box: [-12, -45, 12, 45], mode: 'swing' },
    gd: { cat: 'portals', name: 'Gravity down', kind: 'portal', box: [-12, -45, 12, 45] },
    gu: { cat: 'portals', name: 'Gravity up', kind: 'portal', box: [-12, -45, 12, 45] },
    zm: { cat: 'portals', name: 'Mini portal', kind: 'portal', box: [-12, -45, 12, 45] },
    zn: { cat: 'portals', name: 'Normal size', kind: 'portal', box: [-12, -45, 12, 45] },
    du: { cat: 'portals', name: 'Dual on', kind: 'portal', box: [-12, -45, 12, 45] },
    dn: { cat: 'portals', name: 'Dual off', kind: 'portal', box: [-12, -45, 12, 45] },
    xm: { cat: 'portals', name: 'Mirror on', kind: 'portal', box: [-12, -45, 12, 45] },
    xn: { cat: 'portals', name: 'Mirror off', kind: 'portal', box: [-12, -45, 12, 45] },
    te: { cat: 'portals', name: 'Teleport in', kind: 'portal', box: [-12, -45, 12, 45] },
    tx: { cat: 'portals', name: 'Teleport out', kind: 'mark' },
    v0: { cat: 'portals', name: 'Speed 0.5x', kind: 'speed', v: 0 },
    v1: { cat: 'portals', name: 'Speed 1x', kind: 'speed', v: 1 },
    v2: { cat: 'portals', name: 'Speed 2x', kind: 'speed', v: 2 },
    v3: { cat: 'portals', name: 'Speed 3x', kind: 'speed', v: 3 },
    v4: { cat: 'portals', name: 'Speed 4x', kind: 'speed', v: 4 },
    // coins and start position
    c:  { cat: 'coins', name: 'Secret coin', kind: 'coin', r: 15 },
    sp: { cat: 'coins', name: 'Start position', kind: 'mark' },
    // triggers (invisible while playing)
    tc: { cat: 'triggers', name: 'Color', kind: 'trigger', def: { k: 'bg', c: '#2b6cff', d: 0.5 } },
    tz: { cat: 'triggers', name: 'Camera', kind: 'trigger', def: { z: 1, oy: 0, d: 0.6 } },
    tp: { cat: 'triggers', name: 'Pulse', kind: 'trigger', def: { c: '#ffffff', d: 0.35, i: 0.6 } },
    ts: { cat: 'triggers', name: 'Shake', kind: 'trigger', def: { a: 8, d: 0.4 } },
    tm: { cat: 'triggers', name: 'Move', kind: 'trigger', def: { g: 1, dx: 0, dy: -3, d: 0.5, e: 'io' } },
    tb: { cat: 'triggers', name: 'Boss', kind: 'trigger', def: { a: 'laser', y0: 3, y1: 5, w: 0.7, d: 0.35 } },
    ta: { cat: 'triggers', name: 'Alpha (fade a group)', kind: 'trigger', def: { g: 1, o: 0.3, d: 0.5 } },
    tt: { cat: 'triggers', name: 'Toggle (group on/off)', kind: 'trigger', def: { g: 1, on: 0 } },
    tr: { cat: 'triggers', name: 'Rotate camera', kind: 'trigger', def: { a: 10, d: 0.6 } },
    ti: { cat: 'triggers', name: 'Invert colors', kind: 'trigger', def: { d: 0.5 } },
    tf: { cat: 'triggers', name: 'Fade screen', kind: 'trigger', def: { o: 0.6, d: 0.5 } },
  };
  const CATS = ['blocks', 'hazards', 'orbs', 'portals', 'triggers', 'coins'];

  /* -------- small helpers -------- */
  function rotBox(b, r) {   // rotate a cell-local box by r * 90 degrees clockwise
    let [x0, y0, x1, y1] = b;
    for (let i = 0; i < (Math.floor(r) & 3); i++) { const nx0 = y0, nx1 = y1, ny0 = -x1, ny1 = -x0; x0 = nx0; x1 = nx1; y0 = ny0; y1 = ny1; }
    if (r % 1) {   // turned 45 degrees: a fair square hitbox around the turned shape
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, h = Math.SQRT1_2, ncx = (cx + cy) * h, ncy = (cy - cx) * h, e = ((x1 - x0) + (y1 - y0)) / 2 * h * 0.72;
      return [ncx - e, ncy - e, ncx + e, ncy + e];
    }
    return [x0, y0, x1, y1];
  }
  const hexRGB = (h) => { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const ease = (e, k) => e === 'lin' ? k : e === 'in' ? k * k : e === 'out' ? 1 - (1 - k) * (1 - k) : e === 'bounce' ? bounce(k) : (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  function bounce(k) { const n = 7.5625, d = 2.75; if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75; if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375; return n * (k -= 2.625 / d) * k + 0.984375; }
  const clone = (typeof structuredClone === 'function') ? (o) => structuredClone(o) : (o) => JSON.parse(JSON.stringify(o));

  /* -------- level loading: turns the JSON level into fast lookup tables -------- */
  // level JSON: { name, speed, mode, colors:{bg,g,line}, song, objs: [[type, x, y, rot, props], ...] }  (x, y in blocks, the cell's bottom-left corner)
  function load(L) {
    const lv = { L, objs: [], cols: new Map(), dyn: [], trig: [], speedX: [], coins: [], starts: [], endX: 0, tele: [] };
    let id = 0, maxX = 20;
    const raw = (L.objs || []).slice().sort((a, b) => a[1] - b[1] || a[2] - b[2]);
    for (const r of raw) {
      const def = OBJ[r[0]]; if (!def) continue;
      let rr = (((Math.round((+r[3] || 0) * 2) / 2) % 4) + 4) % 4; if (rr % 1 && !(def.kind === 'solid' || def.kind === 'hazard' || def.kind === 'deco' || def.kind === 'saw')) rr = Math.floor(rr);
      const o = { id: id++, t: r[0], def, x: (+r[1] + 0.5) * U, y: (+r[2] + 0.5) * U, r: rr, p: r[4] || {}, g: (r[4] && r[4].g) | 0 };
      if (def.kind === 'saw' && r[0] === 'W') { o.x = (r[1] + 0.5) * U; o.y = (r[2] + 0.5) * U; }
      lv.objs.push(o);
      if (def.kind !== 'trigger' && def.kind !== 'mark' && def.kind !== 'deco' && def.kind !== 'speed') maxX = Math.max(maxX, r[1] + 1);
      if (def.kind === 'trigger') { lv.trig.push(o); continue; }
      if (def.kind === 'speed') { lv.speedX.push({ x: o.x, v: def.v }); lv.trig.push(o); continue; }
      if (r[0] === 'sp') { lv.starts.push(o); continue; }
      if (r[0] === 'tx') { lv.tele.push(o); continue; }
      if (def.kind === 'deco') continue;
      if (def.kind === 'coin') lv.coins.push(o);
      o.ext = extOf(o);
      if (o.g) { lv.dyn.push(o); continue; }
      const c0 = Math.floor((o.x + o.ext[0]) / U), c1 = Math.floor((o.x + o.ext[2]) / U);
      for (let c = c0; c <= c1; c++) { if (!lv.cols.has(c)) lv.cols.set(c, []); lv.cols.get(c).push(o); }
    }
    lv.coins.forEach((o, i) => { o.ci = i; });
    // link each teleport entry to the next exit after it
    for (const o of lv.objs) if (o.t === 'te') { const ex = lv.tele.find(t => t.x >= o.x - 1) || lv.tele[lv.tele.length - 1]; o.exitY = ex ? ex.y : o.y; o.exitX = ex ? ex.x : o.x; }
    lv.trig.sort((a, b) => a.x - b.x);
    lv.endX = (L.len ? L.len : maxX + 12) * U;
    lv.speedX.sort((a, b) => a.x - b.x);
    return lv;
  }
  function extOf(o) {   // the object's reach around its center, for the spatial lookup
    const d = o.def;
    if (d.r) { const r = d.r; return [-r, -r, r, r]; }
    if (d.kind === 'slope') return d.box;
    if (d.box) return rotBox(d.box, o.r);
    return [-15, -15, 15, 15];
  }
  function songTime(lv, x) {   // seconds from the level start (x = 0 is the start line)
    let t = 0, cx = 0, v = lv.L.speed == null ? 1 : lv.L.speed;
    for (const s of lv.speedX) { if (s.x >= x) break; if (s.x > cx) { t += (s.x - cx) / SPEEDS[v]; cx = s.x; } v = s.v; }
    return t + Math.max(0, x - cx) / SPEEDS[v];
  }

  /* -------- the simulation -------- */
  function newPlayer(x, y, mode, gs, mini) {
    return { x, y, px: x, py: y, slope: -1, vy: 0, gs: gs || 1, mode: mode || 'cube', mini: !!mini, grounded: false, held: false, buf: 0, rot: 0, dash: null, rb: 0, rbT: 0, used: {}, pads: {}, gObj: -1, alive: true, squash: 0, legs: 0, jumps: 0 };
  }
  class Sim {
    constructor(lv, opt) {
      this.lv = lv; this.opt = opt || {};
      this.reset(this.opt.start);
    }
    reset(st) {
      const L = this.lv.L, c = L.colors || {};
      const sx = st ? st.x : -6 * U, sy = st ? st.y : 15;
      const p = newPlayer(sx, sy, st && st.p.m || L.mode || 'cube', st && st.p.gs || 1, st && st.p.mini);
      const s = this.s = {
        t: 0, tick: 0, speed: st && st.p.v != null ? st.p.v : (L.speed == null ? 1 : L.speed), players: [p], rails: null, ti: 0,
        gp: {}, tw: [], col: { bg: hexRGB(c.bg || '#1c3fa8'), g: hexRGB(c.g || '#1a2f88'), line: hexRGB(c.line || '#ffffff'), obj: hexRGB(c.obj || '#ffffff') }, colTw: {},
        cam: { z: 1, oy: 0, rot: 0 }, camTw: null, off: {}, alpha: {}, twv: [], inv: null, fade: 0, pulse: null, shake: null, mirror: 0, boss: null, lasers: [], shots: [], coins: 0, dead: false, done: false, deadAt: null, ev: [], dual: false,
      };
      if (FLIGHT[p.mode]) s.rails = railsAt(p.mode, sy / U, 0);
      if (st && st.p.dual) this.dualOn(st.x, st.y);
      // skip triggers before the start (but apply their final effects, so start positions look right)
      if (st) {
        while (s.ti < this.lv.trig.length && this.lv.trig[s.ti].x <= sx) { this.fire(this.lv.trig[s.ti], true); s.ti++; }
        this.finishTweens();
      }
      for (const q of s.players) { q.vy = 0; if (!FLIGHT[q.mode]) { q.y = Math.max(q.y, half(q)); } }
      return s;
    }
    snapshot() { return clone(this.s); }
    restore(snap) { this.s = clone(snap); this.s.ev = []; }
    lead() { return this.s.players[0]; }
    progress() { return Math.max(0, Math.min(1, this.lead().x / this.lv.endX)); }
    groupOff(g) { const v = this.s.gp[g]; return v || ZERO; }
    pos(o) { if (!o.g) return o; const v = this.s.gp[o.g]; return v ? { x: o.x + v.x, y: o.y + v.y } : o; }

    /* triggers ------------------------------------------------------- */
    fire(o, instant) {
      const s = this.s, p = Object.assign({}, OBJ[o.t].def || {}, o.p);
      if (o.def.kind === 'speed') { s.speed = o.def.v; return; }
      const d = instant ? 0 : Math.max(0, +p.d || 0);
      if (o.t === 'tc') { const k = p.k || 'bg'; s.colTw[k] = { from: s.col[k].slice(), to: hexRGB(p.c), t0: s.t, d }; if (!d) s.col[k] = hexRGB(p.c); }
      else if (o.t === 'tz') { s.camTw = { fz: s.cam.z, fo: s.cam.oy, z: Math.max(0.5, Math.min(1.6, +p.z || 1)), oy: +p.oy || 0, t0: s.t, d }; if (!d) { s.cam.z = s.camTw.z; s.cam.oy = s.camTw.oy; } }
      else if (o.t === 'tp') { if (!instant) s.pulse = { c: hexRGB(p.c), t0: s.t, d: +p.d || 0.3, i: p.i == null ? 0.6 : +p.i }; }
      else if (o.t === 'ts') { if (!instant) s.shake = { a: +p.a || 6, t0: s.t, d: +p.d || 0.4 }; }
      else if (o.t === 'tm') { s.tw.push({ g: p.g | 0, dx: (+p.dx || 0) * U, dy: (+p.dy || 0) * U, t0: s.t, d: Math.max(0.0001, d), e: p.e || 'io', k: 0 }); if (instant) this.stepTweens(true); }
      else if (o.t === 'tb') this.boss(p, instant);
      else if (o.t === 'tt') s.off[p.g | 0] = !(+p.on);
      else if (o.t === 'ta') this.tweenVal('a' + (p.g | 0), s.alpha[p.g | 0] == null ? 1 : s.alpha[p.g | 0], Math.max(0, Math.min(1, +p.o)), d);
      else if (o.t === 'tr') this.tweenVal('rot', s.cam.rot || 0, Math.max(-180, Math.min(180, +p.a || 0)), d);
      else if (o.t === 'tf') this.tweenVal('fade', s.fade || 0, Math.max(0, Math.min(1, +p.o)), d);
      else if (o.t === 'ti') { if (!instant) s.inv = { t0: s.t, d: Math.max(0.05, +p.d || 0.5) }; }
      if (!instant) s.ev.push({ e: 'trig', t: o.t });
    }
    boss(p, instant) {
      const s = this.s, a = p.a;
      if (a === 'enter') s.boss = { y: (+p.y || 5) * U, hp: +p.hp || 5, t0: s.t, mood: 0, hit: -9, gone: 0 };
      else if (a === 'exit') { if (s.boss) s.boss.gone = s.t; }
      else if (a === 'hurt') { if (s.boss) { s.boss.hp--; s.boss.hit = s.t; } }
      else if (a === 'move') { if (s.boss) s.boss.y = (+p.y || 5) * U; }
      else if (instant) return;
      else if (a === 'laser') { s.lasers.push({ y0: (+p.y0) * U, y1: (+p.y1) * U, t0: s.t, w: +p.w || 0.7, d: +p.d || 0.35 }); if (s.boss) s.boss.mood = s.t; }
      else if (a === 'fire') {   // a fan of saw shots that fly left across the screen
        const n = Math.max(1, Math.min(7, p.n | 0 || 1)), lx = this.lead().x;
        for (let i = 0; i < n; i++) s.shots.push({ x: lx + 560, y: ((+p.y || 5) + (i - (n - 1) / 2) * (+p.gap || 2)) * U, vx: -(+p.v || 260), t0: s.t });
        if (s.boss) s.boss.mood = s.t;
      }
    }
    // simple number tweens for alpha, camera rotation and screen fade
    tweenVal(key, from, to, d) { const s = this.s; s.twv = s.twv.filter(w => w.key !== key); if (!d) this.setVal(key, to); else s.twv.push({ key, from, to, t0: s.t, d }); }
    setVal(key, v) { const s = this.s; if (key === 'rot') s.cam.rot = v; else if (key === 'fade') s.fade = v; else s.alpha[+key.slice(1)] = v; }
    stepVals(all) { const s = this.s; for (let i = s.twv.length - 1; i >= 0; i--) { const w = s.twv[i], k = all ? 1 : Math.min(1, (s.t - w.t0) / w.d); this.setVal(w.key, w.from + (w.to - w.from) * ease('io', k)); if (k >= 1) s.twv.splice(i, 1); } }
    stepTweens(all) {
      const s = this.s;
      for (let i = s.tw.length - 1; i >= 0; i--) {
        const w = s.tw[i], k = all ? 1 : Math.min(1, (s.t - w.t0) / w.d), e = ease(w.e, k), de = e - w.k;
        if (de) { const g = s.gp[w.g] || (s.gp[w.g] = { x: 0, y: 0 }); g.x += w.dx * de; g.y += w.dy * de; w.k = e; }
        if (k >= 1) s.tw.splice(i, 1);
      }
    }
    finishTweens() { this.stepTweens(true); this.stepVals(true); const s = this.s; for (const k in s.colTw) { s.col[k] = s.colTw[k].to; delete s.colTw[k]; } if (s.camTw) { s.cam.z = s.camTw.z; s.cam.oy = s.camTw.oy; s.camTw = null; } }

    /* dual / rails ---------------------------------------------------- */
    dualOn(x, y) {
      const s = this.s; if (s.dual) return; s.dual = true;
      const a = s.players[0], b = clone(a); b.gs = -a.gs; b.used = {}; b.pads = {}; b.vy = 0; b.dash = null;
      s.players.push(b);
      if (!s.rails) s.rails = railsAt(a.mode, y / U, 0, 10);
      s.ev.push({ e: 'dual', x, y });
    }
    dualOff() { const s = this.s; if (!s.dual) return; s.dual = false; s.players.length = 1; if (!FLIGHT[s.players[0].mode]) s.rails = null; }

    /* one 240Hz tick ---------------------------------------------------- */
    step(held) {
      const s = this.s; if (s.dead || s.done) return;
      s.t += TICK; s.tick++;
      const lead = s.players[0];
      // triggers fire when the player's x reaches them
      const T = this.lv.trig;
      while (s.ti < T.length && T[s.ti].x <= lead.x) { this.fire(T[s.ti], false); s.ti++; }
      // moving groups: remember how far each group moved this tick so the player rides on it
      const before = {}; for (const g in s.gp) before[g] = s.gp[g].y;
      this.stepTweens(false); this.stepVals(false);
      this.groupDy = {}; for (const g in s.gp) this.groupDy[g] = s.gp[g].y - (before[g] || 0);
      for (const k in s.colTw) { const c = s.colTw[k], f = c.d ? Math.min(1, (s.t - c.t0) / c.d) : 1; s.col[k] = c.from.map((v, i) => v + (c.to[i] - v) * f); if (f >= 1) delete s.colTw[k]; }
      if (s.camTw) { const c = s.camTw, f = c.d ? ease('io', Math.min(1, (s.t - c.t0) / c.d)) : 1; s.cam.z = c.fz + (c.z - c.fz) * f; s.cam.oy = c.fo + (c.oy - c.fo) * f; if (f >= 1) s.camTw = null; }
      // boss shots
      for (let i = s.shots.length - 1; i >= 0; i--) { const b = s.shots[i]; b.x += b.vx * TICK; if (b.x < lead.x - 600) s.shots.splice(i, 1); }
      for (let i = s.lasers.length - 1; i >= 0; i--) { const l = s.lasers[i]; if (s.t > l.t0 + l.w + l.d + 0.2) s.lasers.splice(i, 1); }
      for (const p of s.players) { if (!s.dead) this.stepPlayer(p, held); }
      if (!s.dead && lead.x >= this.lv.endX) { s.done = true; s.ev.push({ e: 'done' }); }
    }

    stepPlayer(p, held) {
      const s = this.s, dt = TICK, M = p.mode, ph = PH[M], mini = p.mini, vx = SPEEDS[s.speed];
      p.px = p.x; p.py = p.y;
      const pressed = held && !p.held; p.held = held;
      if (pressed) p.buf = 0.08; else if (p.buf > 0) p.buf -= dt;
      // ride moving platforms
      if (p.grounded && p.gObj >= 0) { const o = this.lv.objs[p.gObj]; if (o && o.g && this.groupDy[o.g]) p.y += this.groupDy[o.g]; }
      const wasGround = p.grounded;
      // ---- velocity from the current mode ----
      if (p.dash) {
        if (!held) { p.dash = null; s.ev.push({ e: 'dashEnd', x: p.x, y: p.y }); }
        else { p.vy = Math.tan(p.dash.a) * vx * (p.dash.dir || 1); }
      }
      if (!p.dash) {
        if (M === 'cube') {
          if (p.grounded && (held || p.buf > 0)) { p.vy = mini ? ph.mjump : ph.jump; p.grounded = false; p.buf = 0; p.jumps++; s.ev.push({ e: 'jump', x: p.x, y: p.y }); }
          else { p.vy = Math.max(-ph.max, p.vy - ph.g * dt); }
        } else if (M === 'ship') {
          const mx = mini ? ph.mmax : ph.max, k = mini ? 1.2 : 1;
          p.vy += (held ? ph.up : -ph.g) * k * dt; p.vy -= p.vy * ph.damp * dt; p.vy = Math.max(-mx, Math.min(mx * (p.vy > mx ? 3 : 1), p.vy));
          if (p.vy > mx) p.vy = Math.max(mx, p.vy - 2600 * dt);
        } else if (M === 'ball') {
          if (p.grounded && p.buf > 0) { p.gs = -p.gs; p.vy = -ph.flip; p.grounded = false; p.buf = 0; p.jumps++; s.ev.push({ e: 'flip', x: p.x, y: p.y }); }
          else p.vy = Math.max(-ph.max, p.vy - ph.g * dt);
        } else if (M === 'ufo') {
          if (p.buf > 0) { p.vy = mini ? ph.mhop : ph.hop; p.buf = 0; p.grounded = false; p.squash = 1; p.jumps++; s.ev.push({ e: 'hop', x: p.x, y: p.y }); }
          else p.vy = Math.max(-ph.max, p.vy - ph.g * dt);
        } else if (M === 'wave') {
          const k = mini ? ph.mslope : ph.slope; p.vy = (held ? 1 : -1) * vx * k;
          if (pressed) p.jumps++;
        } else if (M === 'robot') {
          if (p.grounded && (held || p.buf > 0) && !p.rb) { p.rb = 1; p.rbT = 0; p.grounded = false; p.buf = 0; p.jumps++; s.ev.push({ e: 'jump', x: p.x, y: p.y }); }
          if (p.rb) { p.rbT += dt; if (!held || p.rbT > ph.hold) p.rb = 0; else p.vy = mini ? ph.mboost : ph.boost; }
          if (!p.rb) p.vy = Math.max(-ph.max, p.vy - ph.g * dt);
        } else if (M === 'spider') {
          if (p.grounded && p.buf > 0) { p.buf = 0; this.spiderWarp(p); }
          else p.vy = Math.max(-ph.max, p.vy - ph.g * dt);
        } else if (M === 'swing') {
          if (p.buf > 0) { p.gs = -p.gs; p.vy = -p.vy * 0.6; p.buf = 0; p.jumps++; s.ev.push({ e: 'swing', x: p.x, y: p.y }); }
          p.vy = Math.max(-ph.max, p.vy - ph.g * dt);
        }
      }
      // ---- move ----
      p.x += vx * dt;
      p.y += p.vy * p.gs * dt;
      // ---- solids ----
      p.grounded = false; p.gObj = -1;
      const hs = half(p);
      this.collideRails(p, hs);
      const near = this.near(p.x - 70, p.x + 70);
      const lastSlope = p.slope; p.slope = -1;
      for (const o of near) { if (o.def.kind === 'slope' && !s.dead) this.collideSlope(p, o, hs, lastSlope); }
      for (const o of near) { if (o.def.kind === 'solid' && !s.dead) this.collideSolid(p, o, hs); }
      if (s.dead) return;
      // landing effects
      if (p.grounded && !wasGround) s.ev.push({ e: 'land', x: p.x, y: p.y - hs * p.gs, i: s.players.indexOf(p) });
      if (p.grounded && p.dash) p.dash = null;
      // ---- pads, orbs, portals, coins, hazards ----
      const [bx0, by0, bx1, by1] = this.box(p, hs);
      for (const o of near) {
        const k = o.def.kind; if (k === 'solid' || k === 'slope') continue;
        const q = this.pos(o);
        if (k === 'hazard') { const b = rotBox(o.def.box, o.r); if (bx1 > q.x + b[0] && bx0 < q.x + b[2] && by1 > q.y + b[1] && by0 < q.y + b[3]) return this.die(p, o); continue; }
        if (k === 'saw') { if (circleBox(q.x, q.y, o.def.r * 0.72, bx0, by0, bx1, by1)) return this.die(p, o); continue; }
        if (k === 'orb' || k === 'coin') {
          const hit = circleBox(q.x, q.y, o.def.r, p.x - half(p, 1), p.y - half(p, 1), p.x + half(p, 1), p.y + half(p, 1));
          if (k === 'coin') { if (hit && !(s.coins & (1 << o.ci))) { s.coins |= 1 << o.ci; s.ev.push({ e: 'coin', x: q.x, y: q.y, i: o.ci }); } continue; }
          if (!hit) { if (p.used[o.id] === 1) p.used[o.id] = 2; continue; }
          if (!p.used[o.id] && p.buf > 0) { p.used[o.id] = 1; p.buf = 0; this.orb(p, o, q); }
          continue;
        }
        if (k === 'pad' || k === 'portal') {
          const b = rotBox(o.def.box, o.r), bx = (k === 'portal') ? half(p, 1) : 0;
          // inside a flying corridor, portals reach from the floor to the ceiling (so you can't fly around them)
          const full = k === 'portal' && s.rails && o.t !== 'te' && o.r % 2 === 0;
          const yLo = full ? s.rails.bot * U : q.y + b[1], yHi = full ? s.rails.top * U : q.y + b[3];
          const hit = (bx ? p.x + bx : bx1) > q.x + b[0] && (bx ? p.x - bx : bx0) < q.x + b[2] && (bx ? p.y + bx : by1) > yLo && (bx ? p.y - bx : by0) < yHi;
          if (!hit) { if (p.pads[o.id]) p.pads[o.id] = 0; continue; }
          if (p.pads[o.id]) continue; p.pads[o.id] = 1;
          if (k === 'pad') this.pad(p, o, q); else this.portal(p, o, q);
          if (s.dead) return;
        }
      }
      // boss lasers and shots
      for (const l of s.lasers) { if (s.t >= l.t0 + l.w && s.t <= l.t0 + l.w + l.d && by1 > l.y0 + 3 && by0 < l.y1 - 3) return this.die(p, null); }
      for (const b of s.shots) { if (circleBox(b.x, b.y, 11, bx0, by0, bx1, by1)) return this.die(p, null); }
      // moving off the top or bottom of the world
      if (p.y < -400 || p.y > 3600) return this.die(p, null);
      // ---- visuals that live in the sim (cheap, deterministic) ----
      if (M === 'cube') {
        if (p.grounded) { const r90 = Math.PI / 2; p.rot = Math.round(p.rot / r90) * r90; }
        else p.rot += (PH.cube.rot * Math.PI / 180) * dt * p.gs * (mini ? 1.25 : 1);
      } else if (M === 'ball') p.rot += (vx / (hs || 15)) * dt * p.gs;
      else if (M === 'ship') { const want = Math.atan2(p.vy * p.gs, vx); let dr = (want - p.rot) % (Math.PI * 2); if (dr > Math.PI) dr -= Math.PI * 2; if (dr < -Math.PI) dr += Math.PI * 2; p.rot += dr * Math.min(1, dt * 14); }   // the ship tilts smoothly
      else if (M === 'wave') p.rot = Math.atan2(p.vy * p.gs, vx);
      else if (M === 'swing') p.rot = Math.atan2(p.vy * p.gs, vx) * 0.5;
      else p.rot = 0;
      if (p.squash > 0) p.squash = Math.max(0, p.squash - dt * 5);
      p.legs += dt * (p.grounded ? vx / 30 : 0);
    }

    near(x0, x1) {   // static objects in the columns around x, plus anything on a moving group
      const out = [], seen = this._seen || (this._seen = new Set()); seen.clear();
      const c0 = Math.floor(x0 / U), c1 = Math.floor(x1 / U);
      for (let c = c0; c <= c1; c++) { const a = this.lv.cols.get(c); if (a) for (const o of a) if (!seen.has(o.id)) { seen.add(o.id); out.push(o); } }
      const off = this.s.off;
      for (const o of this.lv.dyn) { if (off[o.g]) continue; const q = this.pos(o); if (q.x + o.ext[2] >= x0 && q.x + o.ext[0] <= x1) out.push(o); }
      return out;
    }
    box(p, hs) { return [p.x - hs, p.y - hs, p.x + hs, p.y + hs]; }

    collideRails(p, hs) {
      const s = this.s, r = s.rails;
      const floor = r ? r.bot * U : 0, ceil = r ? r.top * U : Infinity;
      if (p.y - hs < floor) {
        p.y = floor + hs;
        if (p.gs > 0) { if (p.vy <= 0) { p.vy = 0; p.grounded = true; } } else if (p.vy > 0) p.vy = 0;
        if (p.gs < 0 && p.mode === 'swing') {} // swing slides
      }
      if (p.y + hs > ceil) {
        p.y = ceil - hs;
        if (p.gs < 0) { if (p.vy <= 0) { p.vy = 0; p.grounded = true; } } else if (p.vy > 0) p.vy = 0;
      }
    }
    collideSolid(p, o, hs) {
      const q = this.pos(o), b = rotBox(o.def.box, o.r);
      const L = q.x + b[0], R = q.x + b[2], B = q.y + b[1], T = q.y + b[3];
      const isWave = p.mode === 'wave';
      if (!(p.x + hs > L && p.x - hs < R && p.y + hs > B && p.y - hs < T)) return;
      const pb = p.py - hs, pt = p.py + hs;   // previous bottom / top
      const forgive = isWave ? 2 : (p.mini ? 6 : 9);
      const both = BOTH[p.mode] || this.s.dual;
      const movingDown = p.vy * p.gs <= 0.001, movingUp = p.vy * p.gs >= -0.001;
      // top surface
      const onSlope = p.slope >= 0, step = onSlope ? hs * 1.3 + 2 : 0;   // coming off a slope onto a block counts as landing on it
      if ((movingDown || onSlope) && (pb >= T - 0.01 || (p.y - hs) >= T - Math.max(forgive, step))) {
        if (p.gs > 0 || both) { p.y = T + hs; if (p.gs > 0) { p.vy = 0; p.grounded = true; p.gObj = o.id; } else if (p.vy < 0) p.vy = 0; return; }
      }
      // bottom surface
      if ((movingUp || onSlope) && (pt <= B + 0.01 || (p.y + hs) <= B + Math.max(forgive, step))) {
        if (p.gs < 0 || both) { p.y = B - hs; if (p.gs < 0) { p.vy = 0; p.grounded = true; p.gObj = o.id; } else if (p.vy > 0) p.vy = 0; return; }
      }
      // otherwise it's a crash if the inner core touches the block
      const c = isWave ? hs - 1 : (p.mini ? 3 : 5);
      if (p.x + c > L && p.x - c < R && p.y + c > B && p.y - c < T) this.die(p, o);
    }
    // slopes: r 0 = floor going up, 1 = floor going down, 2 = ceiling going up, 3 = ceiling going down
    collideSlope(p, o, hs, lastSlope) {
      const q = this.pos(o), b = o.def.box, L = q.x + b[0], R = q.x + b[2], B = q.y + b[1], T = q.y + b[3], W = R - L, H = T - B;
      if (p.x + hs <= L || p.x - hs >= R) return;
      const r = o.r & 3, floor = r < 2, rising = r === 0 || r === 2;
      const surfAt = (x) => { const u = Math.max(0, Math.min(1, (x - L) / W)); return B + H * (rising ? u : 1 - u); };
      const surf = surfAt(p.x), prev = surfAt(p.px), both = BOTH[p.mode] || this.s.dual, wave = p.mode === 'wave';
      const tol = (H / W) * SPEEDS[this.s.speed] * TICK * 1.5 + (wave ? 2.5 : (p.mini ? 6 : 9));
      const c = wave ? hs - 1 : (p.mini ? 3 : 5);
      if (floor) {
        // stay glued when running down a slope
        if (lastSlope === o.id && p.gs > 0 && p.vy <= 0 && p.y - hs > surf && p.y - hs - surf < tol * 2) p.y = surf + hs;
        if (p.y - hs > surf + 0.01 || p.y + hs < B) return;
        if ((p.py - hs) >= prev - tol && (p.gs > 0 || both)) { p.y = surf + hs; if (p.gs > 0) { if (p.vy < 0 || !wave) p.vy = Math.max(0, wave ? p.vy : 0); p.grounded = !wave; p.gObj = o.id; p.slope = o.id; } else if (p.vy < 0 && !wave) p.vy = 0; return; }
        if (p.y - c < surfAt(p.x) && p.y + c > B && p.x + c > L && p.x - c < R) this.die(p, o);
      } else {
        if (lastSlope === o.id && p.gs < 0 && p.vy <= 0 && p.y + hs < surf && surf - (p.y + hs) < tol * 2) p.y = surf - hs;
        if (p.y + hs < surf - 0.01 || p.y - hs > T) return;
        if ((p.py + hs) <= prev + tol && (p.gs < 0 || both)) { p.y = surf - hs; if (p.gs < 0) { if (!wave) p.vy = 0; p.grounded = !wave; p.gObj = o.id; p.slope = o.id; } else if (p.vy > 0 && !wave) p.vy = 0; return; }
        if (p.y + c > surfAt(p.x) && p.y - c < T && p.x + c > L && p.x - c < R) this.die(p, o);
      }
    }
    pad(p, o, q) {
      const s = this.s, K = MODE_K[p.mode] * (p.mini ? 0.85 : 1);
      s.ev.push({ e: 'pad', t: o.t, x: q.x, y: q.y });
      const flipPad = o.r === 2;   // a pad on the ceiling launches "down" in world terms
      if (o.t === 'pb') { this.setGrav(p, flipPad ? 1 : -1, true); p.vy = -380 * (MODE_K[p.mode] || 0.6); p.grounded = false; return; }
      if (p.mode === 'wave') return;
      p.vy = PAD[o.t] * K * (flipPad ? -1 : 1) * p.gs; p.grounded = false; p.dash = null; p.rb = 0;
    }
    orb(p, o, q) {
      const s = this.s, K = MODE_K[p.mode] * (p.mini ? 0.85 : 1);
      s.ev.push({ e: 'orb', t: o.t, x: q.x, y: q.y });
      p.grounded = false; p.rb = 0;
      if (o.t === 'ob') { this.setGrav(p, -p.gs, false); p.vy = -300 * Math.max(0.5, K); return; }
      if (o.t === 'og') { this.setGrav(p, -p.gs, false); p.vy = -560 * Math.max(0.6, K); return; }
      if (p.mode === 'wave') return;
      if (o.t === 'ok') { p.vy = -1000 * Math.max(0.6, K); return; }
      if (o.t === 'dg' || o.t === 'dp') {
        if (o.t === 'dp') this.setGrav(p, -p.gs, false);
        const a = (o.p.a != null ? +o.p.a : 0) * Math.PI / 180;
        p.dash = { a, dir: 1 }; p.vy = 0; s.ev.push({ e: 'dash', x: q.x, y: q.y, t: o.t });
        return;
      }
      p.vy = ORB[o.t] * K; if (p.mode === 'cube') p.jumps++;
    }
    setGrav(p, g, viaPortal) {
      if (p.gs === g) return;
      p.gs = g; p.vy = -p.vy * (viaPortal ? 0.5 : 1); p.grounded = false;
      this.s.ev.push({ e: 'grav', x: p.x, y: p.y, g });
    }
    portal(p, o, q) {
      const s = this.s, d = o.def, P = s.players;
      s.ev.push({ e: 'portal', t: o.t, x: q.x, y: q.y });
      if (d.mode) {
        if (P.every(pl => pl.mode === d.mode)) return;
        for (const pl of P) { pl.mode = d.mode; pl.vy *= 0.5; pl.dash = null; pl.rb = 0; pl.rot = 0; }
        if (FLIGHT[d.mode]) s.rails = railsAt(d.mode, q.y / U, o.p.h, o.p.b);
        else if (!s.dual) s.rails = null;
        if (s.rails) for (const pl of P) { const hs = half(pl); pl.y = Math.max(s.rails.bot * U + hs, Math.min(s.rails.top * U - hs, pl.y)); }
        return;
      }
      if (o.t === 'gd') return this.setGrav(p, 1, true);
      if (o.t === 'gu') return this.setGrav(p, -1, true);
      if (o.t === 'zm' || o.t === 'zn') { for (const pl of P) pl.mini = o.t === 'zm'; return; }
      if (o.t === 'du') return this.dualOn(q.x, q.y);
      if (o.t === 'dn') return this.dualOff();
      if (o.t === 'xm') { s.mirror = 1; return; }
      if (o.t === 'xn') { s.mirror = 0; return; }
      if (o.t === 'te') { const fy = p.y; p.y = o.exitY + (p.y - q.y); p.px = p.x; p.py = p.y; s.ev.push({ e: 'tele', x: p.x, y0: fy, y1: p.y }); }
    }
    spiderWarp(p) {
      // find the nearest surface straight "up" (against gravity) and snap onto it
      const s = this.s, hs = half(p), up = -p.gs;  // world direction we travel
      let best = up > 0 ? (s.rails ? s.rails.top * U : Infinity) : (s.rails ? s.rails.bot * U : 0);
      for (const o of this.near(p.x - hs, p.x + hs)) {
        if (o.def.kind !== 'solid') continue;
        const q = this.pos(o), b = rotBox(o.def.box, o.r), L = q.x + b[0], R = q.x + b[2];
        if (!(p.x + hs > L && p.x - hs < R)) continue;
        const B = q.y + b[1], T = q.y + b[3];
        if (up > 0 && B >= p.y + hs - 0.5 && B < best) best = B;
        if (up < 0 && T <= p.y - hs + 0.5 && T > best) best = T;
      }
      const fy = p.y;
      p.gs = -p.gs; p.vy = 0;
      if (Number.isFinite(best)) { p.y = up > 0 ? best - hs : best + hs; p.grounded = true; }
      p.jumps++;
      s.ev.push({ e: 'spider', x: p.x, y0: fy, y1: p.y });
    }
    die(p, o) {
      const s = this.s; if (s.dead) return;
      if (this.opt.noclip) { if (!s.ncT || s.t - s.ncT > 0.25) s.ev.push({ e: 'noclip', x: p.x, y: p.y }); s.ncT = s.t; s.noclipHits = (s.noclipHits || 0) + 1; if (!o) { p.y = 15 + (p.mode === 'cube' ? 0 : 60); p.vy = 0; } return; }   // developer noclip: nothing can kill you
      s.dead = true; p.alive = false; s.deadAt = { x: p.x, y: p.y, by: o ? o.t : 'boss' };
      s.ev.push({ e: 'death', x: p.x, y: p.y });
    }
  }
  const ZERO = { x: 0, y: 0 };
  function half(p, kind) { const base = p.mode === 'wave' && !kind ? (p.mini ? 4.5 : 6.5) : 15; return base * (p.mini ? MINI : 1); }
  function railsAt(mode, cy, h, b) {
    const H = +h || FLIGHT[mode] || 10;
    const bot = b != null && b !== '' ? +b : Math.max(0, Math.round(cy - H / 2));
    return { bot, top: bot + H };
  }
  function circleBox(cx, cy, r, x0, y0, x1, y1) { const nx = Math.max(x0, Math.min(cx, x1)), ny = Math.max(y0, Math.min(cy, y1)); return (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) < r * r; }

  /* -------- level codes (share levels as text) -------- */
  function encode(L) { const j = JSON.stringify(L); try { return 'PD1' + btoa(unescape(encodeURIComponent(j))); } catch (e) { return 'PD1' + Buffer.from(j, 'utf8').toString('base64'); } }
  function decode(code) {
    code = String(code || '').trim();
    if (code.startsWith('{')) return JSON.parse(code);
    if (!code.startsWith('PD1')) throw new Error('Not a Pulse Dash level code');
    const b = code.slice(3); let j;
    try { j = decodeURIComponent(escape(atob(b))); } catch (e) { j = Buffer.from(b, 'base64').toString('utf8'); }
    const L = JSON.parse(j); if (!L || !Array.isArray(L.objs)) throw new Error('Broken level code'); return L;
  }

  return { U, TICK, SPEEDS, SPEED_NAMES, MODES, MINI, PH, OBJ, CATS, FLIGHT, rotBox, hexRGB, ease, load, Sim, half, songTime, encode, decode, clone, railsAt };
})();
if (typeof module !== 'undefined') module.exports = PD;
