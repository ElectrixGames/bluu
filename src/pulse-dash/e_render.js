/* ============================================================
   RENDERER: canvas drawing for the world, icons, trails, particles and effects
   ============================================================ */
const U = PD.U;
const rgb = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')';
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const hsl = (h, s, l, a) => 'hsla(' + h + ',' + s + '%,' + l + '%,' + (a == null ? 1 : a) + ')';
const ORB_COL = { oy: '#ffe14a', op: '#ff5fd2', or: '#ff4040', ob: '#3dbbff', og: '#3dff6e', ok: '#16161c', dg: '#3dff6e', dp: '#ff5fd2' };
const PAD_COL = { py: '#ffe14a', pp: '#ff5fd2', pr: '#ff4040', pb: '#3dbbff' };
const PORTAL_COL = { mc: '#5fff5f', ms: '#ff5fd2', mb: '#ff4a3d', mu: '#ff9d2b', mw: '#3df0ff', mr: '#e8e8f0', mi: '#a46bff', mg: '#c8ff3d', gd: '#3dbbff', gu: '#ffe14a', zm: '#ff5fd2', zn: '#5fff5f', du: '#ff9d2b', dn: '#3dbbff', xm: '#ff9d2b', xn: '#3dbbff', te: '#3dbbff', tx: '#ff9d2b' };
const MODE_ICON = { cube: '■', ship: '➤', ball: '●', ufo: '◓', wave: '◣', robot: '⬢', spider: '✱', swing: '◆' };

const R = {
  cv: null, cx: null, W: 0, H: 0, dpr: 1, k: 1, camX: 0, camB: -75, Vw: 600, Vh: 330, mir: 0, t: 0,
  parts: [], trails: [], waves: [], ghosts: [], hitTrail: [], bg: [], rcols: null, rdyn: [], solidSet: null, lv: null,
  showHit: false, hitTrailOn: false, low: false, railVis: null, shake: 0, flash: 0, flashCol: [255, 255, 255],
  init(cv) {
    this.cv = cv; this.cx = cv.getContext('2d');
    let s = 7; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 26; i++) this.bg.push({ x: rnd() * 3000, y: rnd(), size: 40 + rnd() * 160, type: i % 3, rot: rnd() * 6, vr: (rnd() - 0.5) * 0.4, depth: 0.08 + rnd() * 0.3 });
    addEventListener('resize', () => this.resize()); this.resize();
  },
  resize() {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.W = this.cv.width = Math.round(innerWidth * this.dpr); this.H = this.cv.height = Math.round(innerHeight * this.dpr);
  },
  // build per-column lists of everything that gets drawn
  prep(lv) {
    this.lv = lv; this.rcols = new Map(); this.rdyn = []; this.solidSet = new Set(); this.parts = []; this.trails = []; this.waves = []; this.ghosts = []; this.hitTrail = []; this.railVis = null;
    for (const o of lv.objs) {
      if (o.def.kind === 'trigger' || o.t === 'sp') continue;
      if (o.g) { this.rdyn.push(o); continue; }
      const c = Math.floor(o.x / U); if (!this.rcols.has(c)) this.rcols.set(c, []); this.rcols.get(c).push(o);
      if ((o.t === 'b' || o.t === 'g') && !o.g) this.solidSet.add(Math.floor(o.x / U) + ',' + Math.floor(o.y / U));
    }
  },
  resetFx() { this.parts = []; this.trails = []; this.waves = []; this.ghosts = []; this.hitTrail = []; },

  /* ---------- camera ---------- */
  camera(sim, dt, snap) {
    const s = sim.s, P = s.players, p = P[0];
    const z = s.cam.z || 1;
    this.Vh = 330 / z; this.k = this.H / this.Vh; this.Vw = this.W / this.k;
    this.camX = p.x - this.Vw * 0.32;
    let target;
    const rails = s.rails;
    if (rails) target = (rails.bot + rails.top) / 2 * U - this.Vh / 2;
    else {
      target = this.camB;
      const hi = this.Vh * 0.6, lo = this.Vh * 0.32;
      if (p.y - target > hi) target = p.y - hi;
      if (p.y - target < lo) target = p.y - lo;
      target = Math.max(-75, target);
    }
    target += (s.cam.oy || 0) * U;
    this.camB = snap ? target : this.camB + (target - this.camB) * Math.min(1, dt * (rails ? 5 : 7));
    // rails slide in
    const want = rails ? { bot: rails.bot * U, top: rails.top * U } : { bot: 0, top: null };
    if (!this.railVis || snap) this.railVis = { bot: want.bot, top: want.top == null ? this.camB + this.Vh + 200 : want.top };
    const rv = this.railVis, tTop = want.top == null ? this.camB + this.Vh + 200 : want.top;
    rv.bot += (want.bot - rv.bot) * Math.min(1, dt * 9); rv.top += (tTop - rv.top) * Math.min(1, dt * 9);
    // mirror slides
    this.mir += ((s.mirror ? 1 : 0) - this.mir) * Math.min(1, dt * 4);
    if (snap) this.mir = s.mirror ? 1 : 0;
  },
  worldT(extraX, extraY) {   // canvas transform that draws in world units with y up
    const k = this.k, m = 1 - 2 * this.mir, W = this.W;
    const e = -this.camX * k + (extraX || 0), f = this.H + this.camB * k + (extraY || 0);
    this.cx.setTransform(k * m, 0, 0, -k, W / 2 + (e - W / 2) * m, f);
  },
  toScr(wx, wy) { const k = this.k, m = 1 - 2 * this.mir; const x = (wx - this.camX) * k; return [this.W / 2 + (x - this.W / 2) * m, this.H - (wy - this.camB) * k]; },

  /* ---------- background ---------- */
  drawBg(col, bass, t) {
    const c = this.cx, W = this.W, H = this.H; c.setTransform(1, 0, 0, 1, 0, 0);
    const top = mix(col, [255, 255, 255], 0.12), bot = mix(col, [0, 0, 0], 0.45);
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, rgb(top)); gr.addColorStop(1, rgb(bot));
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    // light grid
    const gs = 60 * this.k, off = -((this.camX * 0.5 * this.k) % gs);
    c.strokeStyle = 'rgba(255,255,255,' + (0.035 + bass * 0.07) + ')'; c.lineWidth = 1 * this.dpr; c.beginPath();
    for (let x = off; x < W; x += gs) { c.moveTo(x, 0); c.lineTo(x, H); }
    const oy = ((this.camB * 0.5 * this.k) % gs + gs) % gs;
    for (let y = oy; y < H; y += gs) { c.moveTo(0, y); c.lineTo(W, y); }
    c.stroke();
    // big floating shapes that pulse with the bass
    const span = 3000 * this.k * 0.6;
    for (const b of this.bg) {
      let x = (b.x * this.k * 0.6 - this.camX * this.k * b.depth) % span; if (x < -300 * this.dpr) x += span;
      if (x > W + 300 * this.dpr) continue;
      const y = b.y * H * 0.85, sz = b.size * this.dpr * (1 + bass * 0.35 * (b.depth * 3)) * (this.H / 900 / this.dpr + 0.4);
      c.save(); c.translate(x, y); c.rotate(b.rot + t * b.vr);
      c.strokeStyle = 'rgba(255,255,255,' + (0.06 + bass * 0.16 * b.depth * 3) + ')'; c.lineWidth = (2 + bass * 3) * this.dpr;
      c.fillStyle = 'rgba(255,255,255,' + (0.02 + bass * 0.04) + ')';
      c.beginPath();
      if (b.type === 0) c.rect(-sz / 2, -sz / 2, sz, sz);
      else if (b.type === 1) c.arc(0, 0, sz / 2, 0, Math.PI * 2);
      else { c.moveTo(0, -sz / 2); c.lineTo(sz / 2, sz / 2); c.lineTo(-sz / 2, sz / 2); c.closePath(); }
      c.fill(); c.stroke(); c.restore();
    }
  },
  drawGround(gcol, lcol, bass) {
    const c = this.cx, rv = this.railVis, k = this.k;
    const x0 = this.camX - 40, x1 = this.camX + this.Vw + 40;
    // floor
    const drawRail = (y, down) => {
      this.worldT();
      const far = down ? this.camB - 40 : this.camB + this.Vh + 40;
      c.fillStyle = rgb(mix(gcol, [0, 0, 0], 0.15));
      c.fillRect(x0, Math.min(y, far), x1 - x0, Math.abs(far - y));
      // tiles
      c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2 / k * this.dpr; c.beginPath();
      const t0 = Math.floor(x0 / 90) * 90;
      for (let x = t0; x < x1; x += 90) { c.rect(x + 3, down ? y - 87 : y + 3, 84, 84); }
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,.04)'; for (let x = t0; x < x1; x += 180) c.fillRect(x + 3, down ? y - 87 : y + 3, 84, 84);
      // glowing line that fades at the edges of the screen
      c.setTransform(1, 0, 0, 1, 0, 0);
      const [, sy] = this.toScr(0, y), W = this.W;
      const g = c.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, rgb(lcol, 0)); g.addColorStop(0.5, rgb(lcol, 0.95)); g.addColorStop(1, rgb(lcol, 0));
      c.fillStyle = g; c.fillRect(0, sy - 1.5 * this.dpr, W, 3 * this.dpr);
      const g2 = c.createLinearGradient(0, 0, W, 0);
      g2.addColorStop(0, rgb(lcol, 0)); g2.addColorStop(0.5, rgb(lcol, 0.25 + bass * 0.3)); g2.addColorStop(1, rgb(lcol, 0));
      c.fillStyle = g2; c.fillRect(0, sy - (down ? 0 : 10 * this.dpr), W, 10 * this.dpr);
    };
    if (rv.bot > this.camB - 40) drawRail(rv.bot, true);
    if (rv.top < this.camB + this.Vh + 40) drawRail(rv.top, false);
  },

  /* ---------- objects ---------- */
  objColor(s) { return s ? s.col.obj : [255, 255, 255]; },
  drawObjects(sim, editor) {
    const c = this.cx, lv = this.lv, s = sim ? sim.s : null;
    const c0 = Math.floor((this.camX - 120) / U), c1 = Math.ceil((this.camX + this.Vw + 120) / U);
    const oc = s ? s.col.obj : [255, 255, 255], lc = s ? s.col.line : [255, 255, 255];
    this.worldT();
    const list = [];
    for (let i = c0; i <= c1; i++) { const a = this.rcols.get(i); if (a) for (const o of a) list.push(o); }
    for (const o of this.rdyn) { const q = sim ? sim.pos(o) : o; if (q.x > this.camX - 200 && q.x < this.camX + this.Vw + 200) list.push(o); }
    const order = { deco: 0, solid: 1, hazard: 2, saw: 2, pad: 3, orb: 4, coin: 5, portal: 6, speed: 6, mark: 6 };
    list.sort((a, b) => (order[a.def.kind] || 0) - (order[b.def.kind] || 0));
    for (const o of list) {
      const q = sim ? sim.pos(o) : o;
      if (o.def.kind === 'coin' && s && (s.coins & (1 << o.ci)) && !editor) continue;
      if (s && o.g && s.off[o.g] && !editor) continue;
      const ga = s && o.g && s.alpha[o.g] != null && !editor ? s.alpha[o.g] : 1; if (ga <= 0.01) continue; c.globalAlpha = ga;
      if (s && s.rails && o.def.kind === 'portal' && o.t !== 'te' && !o.r) {   // in a corridor a portal fills it from floor to ceiling
        const col = PORTAL_COL[o.t] || '#fff', g = c.createLinearGradient(q.x - 10, 0, q.x + 10, 0);
        g.addColorStop(0, rgb(PD.hexRGB(col), 0)); g.addColorStop(0.5, rgb(PD.hexRGB(col), 0.28 + Math.sin(this.t * 8) * 0.06)); g.addColorStop(1, rgb(PD.hexRGB(col), 0));
        c.fillStyle = g; c.fillRect(q.x - 10, s.rails.bot * U, 20, (s.rails.top - s.rails.bot) * U);
      }
      this.drawObj(o.t, q.x, q.y, o.r, o.p, oc, lc, !!o.g, o, editor); c.globalAlpha = 1;
    }
  },
  drawObj(t, x, y, r, p, oc, lc, dyn, o, editor) {
    const c = this.cx, d = PD.OBJ[t], T = this.t; if (!d) return;
    if (d.kind === 'slope') {   // triangles are drawn without rotating: r picks which corner is solid
      const b = d.box, x0 = x + b[0], x1 = x + b[2], y0 = y + b[1], y1 = y + b[3], R = r & 3;
      const pts = R === 0 ? [[x0, y0], [x1, y0], [x1, y1]] : R === 1 ? [[x0, y0], [x1, y0], [x0, y1]] : R === 2 ? [[x0, y0], [x0, y1], [x1, y1]] : [[x0, y1], [x1, y1], [x1, y0]];
      const edge = R === 0 ? [[x0, y0], [x1, y1]] : R === 1 ? [[x0, y1], [x1, y0]] : R === 2 ? [[x0, y0], [x1, y1]] : [[x0, y1], [x1, y0]];
      c.save(); c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath();
      c.fillStyle = 'rgba(4,6,16,.72)'; c.fill(); c.strokeStyle = rgb(oc, 0.5); c.lineWidth = 1.5; c.stroke();
      c.beginPath(); c.moveTo(edge[0][0], edge[0][1]); c.lineTo(edge[1][0], edge[1][1]); c.strokeStyle = rgb(oc, 0.95); c.lineWidth = 2.6; c.lineCap = 'round'; c.stroke();
      if (!this.low) { c.strokeStyle = rgb(lc, 0.25); c.lineWidth = 8; c.stroke(); }
      c.restore(); return;
    }
    c.save(); c.translate(x, y); c.rotate(-r * Math.PI / 2);
    if (t === 'ds' || t === 'dx' || t === 'dw') {
      c.strokeStyle = rgb(oc, 0.35); c.fillStyle = rgb(lc, 0.08); c.lineWidth = 1.6; c.beginPath();
      if (t === 'ds') { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + T * 0.6, rr = i % 2 ? 5 : 13; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); }
      else if (t === 'dx') { c.moveTo(-11, -11); c.lineTo(11, 11); c.moveTo(-11, 11); c.lineTo(11, -11); }
      else { for (let i = 0; i <= 30; i++) { const xx = -15 + i, yy = Math.sin(i / 30 * Math.PI * 2 + T * 3) * 6; i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } }
      c.stroke(); c.restore(); return;
    }
    if (t === 'X') {
      c.fillStyle = 'rgba(40,4,8,.85)'; c.fillRect(-13, -13, 26, 26); c.strokeStyle = '#ff3d4d'; c.lineWidth = 2.4; c.strokeRect(-13, -13, 26, 26);
      c.beginPath(); c.moveTo(-8, -8); c.lineTo(8, 8); c.moveTo(-8, 8); c.lineTo(8, -8); c.stroke();
      if (!this.low) { c.shadowColor = '#ff3d4d'; c.shadowBlur = 12 + Math.sin(T * 6) * 4; c.strokeRect(-13, -13, 26, 26); }
      c.restore(); return;
    }
    if (t === 'kt') {
      c.fillStyle = 'rgba(4,6,16,.85)'; c.strokeStyle = rgb(oc, 0.9); c.lineWidth = 1.6; c.lineJoin = 'round';
      for (let i = 0; i < 4; i++) { const cx = -11 + i * 7.3; c.beginPath(); c.moveTo(cx - 4, -15); c.lineTo(cx + (i % 2 ? 1 : -1), -15 + 8 + (i % 2) * 2); c.lineTo(cx + 4, -15); c.closePath(); c.fill(); c.stroke(); }
      c.restore(); return;
    }
    if (t === 'K' || t === 'kc') {
      const h = t === 'K' ? 41 : 30;
      c.beginPath(); c.moveTo(-14, -15); c.lineTo(0, -15 + h); c.lineTo(14, -15); c.closePath();
      if (t === 'kc') { const g = c.createLinearGradient(0, -15, 0, 15); g.addColorStop(0, rgb(lc, 0.55)); g.addColorStop(1, 'rgba(255,255,255,.85)'); c.fillStyle = g; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(0, -15); c.lineTo(0, 15); c.moveTo(-7, -15); c.lineTo(0, 15); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.stroke(); if (!this.low) { c.shadowColor = rgb(lc, 1); c.shadowBlur = 12; c.stroke(); } }
      else { c.fillStyle = 'rgba(4,6,16,.85)'; c.fill(); c.strokeStyle = rgb(oc, 0.95); c.lineWidth = 2.2; c.lineJoin = 'round'; c.stroke(); c.beginPath(); c.moveTo(-6, -13); c.lineTo(0, 10); c.lineTo(6, -13); c.strokeStyle = rgb(oc, 0.3); c.lineWidth = 1.2; c.stroke(); }
      c.restore(); return;
    }
    const lw = 2.2;
    if (d.kind === 'solid' || t === 'd' || t === 'dl') {
      const b = d.box || [-15, -15, 15, 15];
      const deco = d.kind === 'deco';
      c.fillStyle = deco ? 'rgba(255,255,255,.05)' : 'rgba(4,6,16,.72)';
      if (t === 'dl') { c.fillStyle = rgb(oc, 0.06); c.fillRect(-6, -15, 12, 30); c.strokeStyle = rgb(oc, 0.25); c.lineWidth = 1.5; c.strokeRect(-6, -15, 12, 30); c.restore(); return; }
      c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
      // edges (skip the ones touching a neighbour block so walls look like one shape)
      const full = (t === 'b' || t === 'g') && !dyn && r === 0 && !editor;
      const cx0 = Math.floor(x / U), cy0 = Math.floor(y / U), S = this.solidSet;
      const has = (dx, dy) => full && S.has((cx0 + dx) + ',' + (cy0 + dy));
      c.strokeStyle = rgb(oc, deco ? 0.25 : 0.95); c.lineWidth = lw; c.lineCap = 'square';
      c.beginPath();
      if (!has(0, 1)) { c.moveTo(b[0], b[3]); c.lineTo(b[2], b[3]); }
      if (!has(0, -1)) { c.moveTo(b[0], b[1]); c.lineTo(b[2], b[1]); }
      if (!has(-1, 0)) { c.moveTo(b[0], b[1]); c.lineTo(b[0], b[3]); }
      if (!has(1, 0)) { c.moveTo(b[2], b[1]); c.lineTo(b[2], b[3]); }
      c.stroke();
      if (!this.low && !deco) { c.strokeStyle = rgb(oc, 0.16); c.lineWidth = 7; c.stroke(); }
      if (t === 'g') { c.strokeStyle = rgb(lc, 0.18); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-15, -15); c.lineTo(15, 15); c.moveTo(-15, 15); c.lineTo(15, -15); c.stroke(); }
      else if (t === 'b') { c.strokeStyle = rgb(oc, 0.12); c.lineWidth = 1; c.strokeRect(-9, -9, 18, 18); }
      else if (t === 'bb') { c.strokeStyle = rgb(oc, 0.28); c.lineWidth = 1.2; c.beginPath(); for (const yy of [-5, 5]) { c.moveTo(-15, yy); c.lineTo(15, yy); } c.moveTo(0, 5); c.lineTo(0, 15); c.moveTo(-8, -5); c.lineTo(-8, 5); c.moveTo(8, -5); c.lineTo(8, 5); c.moveTo(0, -15); c.lineTo(0, -5); c.stroke(); }
      else if (t === 'bm') { c.fillStyle = rgb(oc, 0.08); c.fillRect(-12, -12, 24, 24); c.fillStyle = rgb(oc, 0.6); for (const [xx, yy] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) { c.beginPath(); c.arc(xx, yy, 1.8, 0, Math.PI * 2); c.fill(); } }
      else if (t === 'bl') { c.strokeStyle = rgb(lc, 0.9); c.lineWidth = 2; c.strokeRect(-10, -10, 20, 20); if (!this.low) { c.shadowColor = rgb(lc, 1); c.shadowBlur = 14 + Math.sin(T * 4 + x) * 5; c.strokeRect(-10, -10, 20, 20); c.shadowBlur = 0; } }
      else if (t === 'bc') { c.fillStyle = rgb(oc, 0.14); c.fillRect(-15, -15, 15, 15); c.fillRect(0, 0, 15, 15); }
    } else if (d.kind === 'hazard') {
      const h = t === 'h' ? 15 : 30;
      c.beginPath(); c.moveTo(-14, -15); c.lineTo(0, -15 + h); c.lineTo(14, -15); c.closePath();
      c.fillStyle = 'rgba(4,6,16,.85)'; c.fill();
      c.strokeStyle = rgb(oc, 0.95); c.lineWidth = lw; c.lineJoin = 'round'; c.stroke();
      c.beginPath(); c.moveTo(-6, -13); c.lineTo(0, -15 + h * 0.5); c.lineTo(6, -13); c.strokeStyle = rgb(oc, 0.3); c.lineWidth = 1.2; c.stroke();
    } else if (d.kind === 'saw') {
      const rr = d.r, n = t === 'W' ? 14 : t === 'sw' ? 7 : 10;
      c.rotate(T * (t === 'W' ? -3 : -5));
      c.beginPath();
      for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, rad = i % 2 ? rr * 0.78 : rr; c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
      c.closePath(); c.fillStyle = 'rgba(8,8,16,.9)'; c.fill(); c.strokeStyle = rgb(oc, 0.95); c.lineWidth = lw; c.stroke();
      c.beginPath(); c.arc(0, 0, rr * 0.42, 0, Math.PI * 2); c.strokeStyle = rgb(oc, 0.5); c.stroke();
      c.beginPath(); c.arc(0, 0, rr * 0.12, 0, Math.PI * 2); c.fillStyle = rgb(oc, 0.8); c.fill();
    } else if (d.kind === 'pad') {
      const col = PAD_COL[t];
      if (!this.low) { c.shadowColor = col; c.shadowBlur = 14; }
      c.beginPath(); c.ellipse(0, -15, 13, 7, 0, 0, Math.PI); c.fillStyle = col; c.fill();
      c.shadowBlur = 0;
      c.globalAlpha = 0.35 + 0.25 * Math.sin(T * 8 + x); c.fillStyle = col;
      for (let i = 0; i < 3; i++) { const yy = -10 + ((T * 30 + i * 9) % 26); c.fillRect(-9 + i * 8, yy, 2.5, 2.5); }
      c.globalAlpha = 1;
    } else if (d.kind === 'orb') {
      const col = ORB_COL[t], pul = 1 + Math.sin(T * 6 + x * 0.01) * 0.06;
      if (t === 'dg' || t === 'dp') {
        c.rotate(-((p && +p.a) || 0) * Math.PI / 180);
        if (!this.low) { c.shadowColor = col; c.shadowBlur = 18; }
        c.beginPath(); c.arc(0, 0, 12 * pul, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.shadowBlur = 0;
        c.strokeStyle = col; c.lineWidth = 2.5;
        for (let i = 0; i < 3; i++) { const ox = ((T * 40 + i * 9) % 27) - 4; c.globalAlpha = 1 - (ox + 4) / 27; c.beginPath(); c.moveTo(14 + ox, 8); c.lineTo(20 + ox, 0); c.lineTo(14 + ox, -8); c.stroke(); }
        c.globalAlpha = 1;
      } else {
        c.save(); c.rotate(T * 2.2); c.strokeStyle = t === 'ok' ? '#fff' : col; c.lineWidth = 2.2; c.setLineDash([5, 4]); c.beginPath(); c.arc(0, 0, 17 * pul, 0, Math.PI * 2); c.stroke(); c.restore(); c.setLineDash([]);
        if (!this.low) { c.shadowColor = t === 'ok' ? '#000' : col; c.shadowBlur = 16; }
        c.beginPath(); c.arc(0, 0, 11, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.shadowBlur = 0;
        if (t === 'ok') { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; c.stroke(); }
        c.beginPath(); c.arc(-3.5, 3.5, 3.5, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
      }
    } else if (d.kind === 'coin') {
      const sx = Math.cos(T * 3 + x);
      c.scale(Math.max(0.15, Math.abs(sx)), 1);
      if (!this.low) { c.shadowColor = '#ffd23d'; c.shadowBlur = 16; }
      const g = c.createRadialGradient(-4, 4, 2, 0, 0, 15); g.addColorStop(0, '#fff8d0'); g.addColorStop(0.5, '#ffd23d'); g.addColorStop(1, '#b07800');
      c.beginPath(); c.arc(0, 0, 14, 0, Math.PI * 2); c.fillStyle = g; c.fill(); c.shadowBlur = 0;
      c.strokeStyle = '#fff3b0'; c.lineWidth = 1.6; c.stroke();
      c.beginPath(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 3.4 : 8; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.strokeStyle = '#8a5a00'; c.lineWidth = 1.4; c.stroke();
    } else if (d.kind === 'portal' || t === 'tx') {
      const col = PORTAL_COL[t] || '#fff';
      if (!this.low) { c.shadowColor = col; c.shadowBlur = 20; }
      c.lineWidth = 5; c.strokeStyle = col;
      c.beginPath(); c.ellipse(0, 0, 12, 44, 0, 0, Math.PI * 2); c.stroke();
      c.shadowBlur = 0; c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(0, 0, 7, 36, 0, 0, Math.PI * 2); c.stroke();
      const gg = c.createLinearGradient(-12, 0, 12, 0); gg.addColorStop(0, rgb(PD.hexRGB(col), 0)); gg.addColorStop(0.5, rgb(PD.hexRGB(col), 0.35)); gg.addColorStop(1, rgb(PD.hexRGB(col), 0));
      c.fillStyle = gg; c.beginPath(); c.ellipse(0, 0, 12, 44, 0, 0, Math.PI * 2); c.fill();
      // little spinning bits
      for (let i = 0; i < 4; i++) { const a = T * 2 + i * Math.PI / 2; c.fillStyle = col; c.fillRect(Math.cos(a) * 14 - 2, Math.sin(a) * 46 - 2, 4, 4); }
      // label
      const lab = d.mode ? MODE_ICON[d.mode] : ({ gd: '▼', gu: '▲', zm: '•', zn: '●', du: '⧉', dn: '▢', xm: '⇄', xn: '⇆', te: '⤒', tx: '⤓' })[t];
      if (lab) { c.save(); c.scale(1, -1); c.fillStyle = '#fff'; c.font = '900 16px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lab, 0, -58); c.restore(); }
    } else if (d.kind === 'speed') {
      const n = d.v + 1, col = ['#ff9d2b', '#3dbbff', '#3dff6e', '#ff5fd2', '#ff4040'][d.v];
      if (!editor && !this.showSpeed) { /* speed portals are visible */ }
      if (!this.low) { c.shadowColor = col; c.shadowBlur = 14; }
      c.strokeStyle = col; c.lineWidth = 4; c.lineJoin = 'round';
      for (let i = 0; i < n; i++) { const ox = (i - (n - 1) / 2) * 9; c.beginPath(); c.moveTo(ox - 5, 22); c.lineTo(ox + 6, 0); c.lineTo(ox - 5, -22); c.stroke(); }
      c.shadowBlur = 0;
    }
    c.restore();
    if (editor) this.drawEditorExtras(t, x, y, r, p, o);
  },
  drawEditorExtras(t, x, y, r, p, o) {
    const c = this.cx, d = PD.OBJ[t];
    if (d.kind === 'trigger' || t === 'sp') {
      const col = t === 'sp' ? '#3dff6e' : ({ tc: '#ff5fd2', tz: '#3df0ff', tp: '#ffffff', ts: '#ff9d2b', tm: '#a46bff', tb: '#ff4040', ta: '#9ad8ff', tt: '#ffd23d', tr: '#3dffb0', ti: '#ff7ad8', tf: '#8a8aa8' })[t];
      c.save(); c.translate(x, y);
      c.fillStyle = 'rgba(0,0,0,.6)'; c.strokeStyle = col; c.lineWidth = 2;
      if (t === 'sp') { c.beginPath(); c.moveTo(-12, -14); c.lineTo(14, 0); c.lineTo(-12, 14); c.closePath(); c.fill(); c.stroke(); }
      else { c.fillRect(-14, -14, 28, 28); c.strokeRect(-14, -14, 28, 28); }
      c.setLineDash([4, 6]); c.globalAlpha = 0.35; c.beginPath(); c.moveTo(0, -15 - y); c.lineTo(0, 400); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      c.scale(1, -1); c.fillStyle = col; c.font = '800 9px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const lab = t === 'sp' ? 'START' : ({ tc: 'COLOR', tz: 'CAM', tp: 'PULSE', ts: 'SHAKE', tm: 'MOVE', tb: 'BOSS', ta: 'ALPHA', tt: 'TOGGLE', tr: 'ROTATE', ti: 'INVERT', tf: 'FADE' })[t];
      c.fillText(lab, 0, t === 'sp' ? 24 : 0);
      if ((t === 'tm' || t === 'ta' || t === 'tt') && p) { c.fillText('G' + (p.g || 1), 0, 22); }
      if (t === 'tc' && p) { c.fillStyle = p.c || '#fff'; c.fillRect(-10, 16, 20, 6); }
      c.restore();
    }
    if (o && o.p && o.p.g && d.kind !== 'trigger') { c.save(); c.translate(x, y); c.scale(1, -1); c.fillStyle = '#c9a8ff'; c.font = '800 9px Inter'; c.textAlign = 'center'; c.fillText('G' + o.p.g, 0, 3); c.restore(); }
  },

  /* ---------- the player's icon (our own designs, drawn with shapes) ---------- */
  // ctx is set so 1 unit = 1 world unit with y up; size = half-size of the icon
  icon(c, mode, look, size, rot, extra) {
    const c1 = look.c1, c2 = look.c2, glow = look.glow && !this.low;
    c.save(); c.rotate(rot || 0);
    if (extra && extra.flip) c.scale(1, -1);
    if (glow) { c.shadowColor = c1; c.shadowBlur = size * 0.9; }
    const s = size;
    const cube = (sz) => this.cubeFace(c, look.skin | 0, c1, c2, sz);
    if (mode === 'cube') cube(s);
    else if (mode === 'ship') {
      c.beginPath(); c.moveTo(s * 1.15, -s * 0.15); c.lineTo(-s * 0.95, -s * 0.75); c.lineTo(-s * 0.7, -s * 0.15); c.lineTo(-s * 1.05, s * 0.15); c.lineTo(s * 0.1, s * 0.05); c.closePath();
      c.fillStyle = c1; c.fill(); c.shadowBlur = 0; c.lineWidth = s * 0.1; c.strokeStyle = 'rgba(0,0,0,.85)'; c.stroke();
      c.beginPath(); c.moveTo(s * 0.7, -s * 0.2); c.lineTo(-s * 0.6, -s * 0.55); c.lineTo(-s * 0.45, -s * 0.25); c.closePath(); c.fillStyle = c2; c.fill();
      c.save(); c.translate(-s * 0.2, s * 0.45); cube(s * 0.45); c.restore();
    } else if (mode === 'ball') {
      c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fillStyle = c1; c.fill(); c.shadowBlur = 0; c.lineWidth = s * 0.12; c.strokeStyle = 'rgba(0,0,0,.85)'; c.stroke();
      const n = 3 + (look.skin % 4);
      c.strokeStyle = c2; c.lineWidth = s * 0.2;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3); c.lineTo(Math.cos(a) * s * 0.78, Math.sin(a) * s * 0.78); c.stroke(); }
      c.beginPath(); c.arc(0, 0, s * 0.28, 0, Math.PI * 2); c.fillStyle = c2; c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = s * 0.08; c.stroke();
    } else if (mode === 'ufo') {
      const sq = extra && extra.squash || 0;
      c.scale(1 + sq * 0.15, 1 - sq * 0.15);
      c.save(); c.translate(0, s * 0.15); cube(s * 0.5); c.restore();
      c.beginPath(); c.ellipse(0, s * 0.2, s * 0.62, s * 0.62, 0, 0, Math.PI); c.fillStyle = 'rgba(160,230,255,.28)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = s * 0.07; c.stroke();
      c.beginPath(); c.ellipse(0, -s * 0.28, s * 1.08, s * 0.42, 0, 0, Math.PI * 2); c.fillStyle = c1; c.fill(); c.shadowBlur = 0; c.lineWidth = s * 0.1; c.strokeStyle = 'rgba(0,0,0,.85)'; c.stroke();
      c.fillStyle = c2; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * s * 0.36, -s * 0.3, s * 0.09, 0, Math.PI * 2); c.fill(); }
    } else if (mode === 'wave') {
      c.beginPath(); c.moveTo(s * 1.05, 0); c.lineTo(-s * 0.85, s * 0.8); c.lineTo(-s * 0.45, 0); c.lineTo(-s * 0.85, -s * 0.8); c.closePath();
      c.fillStyle = c1; c.fill(); c.shadowBlur = 0; c.lineWidth = s * 0.13; c.strokeStyle = 'rgba(0,0,0,.85)'; c.stroke();
      c.beginPath(); c.moveTo(s * 0.45, 0); c.lineTo(-s * 0.45, s * 0.38); c.lineTo(-s * 0.2, 0); c.lineTo(-s * 0.45, -s * 0.38); c.closePath(); c.fillStyle = c2; c.fill();
    } else if (mode === 'robot') {
      const ph = extra && extra.legs || 0, air = extra && !extra.grounded;
      c.shadowBlur = 0;
      const legA = air ? 0.5 : Math.sin(ph * 2.2) * 0.6, legB = air ? -0.3 : -Math.sin(ph * 2.2) * 0.6;
      const leg = (ox, a, back) => { c.save(); c.translate(ox, -s * 0.25); c.rotate(a); c.fillStyle = back ? mix2(c1) : c1; c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = s * 0.08; c.beginPath(); c.rect(-s * 0.14, -s * 0.75, s * 0.28, s * 0.75); c.fill(); c.stroke(); c.fillStyle = c2; c.fillRect(-s * 0.28, -s * 0.85, s * 0.5, s * 0.16); c.restore(); };
      leg(-s * 0.3, legB, true); leg(s * 0.3, legA, false);
      c.beginPath(); c.rect(-s * 0.55, -s * 0.35, s * 1.1, s * 0.45); c.fillStyle = c2; c.fill(); c.lineWidth = s * 0.08; c.strokeStyle = 'rgba(0,0,0,.85)'; c.stroke();
      if (glow) { c.shadowColor = c1; c.shadowBlur = size * 0.9; }
      c.save(); c.translate(0, s * 0.42); cube(s * 0.58); c.restore();
    } else if (mode === 'spider') {
      const ph = extra && extra.legs || 0;
      c.shadowBlur = 0;
      for (let i = 0; i < 4; i++) {
        const side = i < 2 ? -1 : 1, k2 = i % 2, a = Math.sin(ph * 2.5 + i * 1.7) * 0.25;
        c.save(); c.translate(side * s * 0.35, -s * 0.05); c.rotate(side * (0.7 + k2 * 0.45) + a);
        c.strokeStyle = k2 ? mix2(c1) : c1; c.lineWidth = s * 0.17; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, 0); c.lineTo(side * s * 0.1, -s * 0.55); c.lineTo(side * s * 0.45, -s * 0.85); c.stroke(); c.restore();
      }
      if (glow) { c.shadowColor = c1; c.shadowBlur = size * 0.9; }
      c.beginPath(); c.ellipse(0, -s * 0.05, s * 0.72, s * 0.4, 0, 0, Math.PI * 2); c.fillStyle = c2; c.fill(); c.shadowBlur = 0; c.lineWidth = s * 0.08; c.strokeStyle = 'rgba(0,0,0,.85)'; c.stroke();
      c.save(); c.translate(0, s * 0.32); cube(s * 0.5); c.restore();
    } else if (mode === 'swing') {
      c.beginPath(); c.moveTo(0, s); c.quadraticCurveTo(s * 0.55, s * 0.55, s * 0.95, 0); c.quadraticCurveTo(s * 0.55, -s * 0.55, 0, -s); c.quadraticCurveTo(-s * 0.55, -s * 0.55, -s * 0.95, 0); c.quadraticCurveTo(-s * 0.55, s * 0.55, 0, s);
      c.fillStyle = c1; c.fill(); c.shadowBlur = 0; c.lineWidth = s * 0.1; c.strokeStyle = 'rgba(0,0,0,.85)'; c.stroke();
      for (const side of [-1, 1]) { c.beginPath(); c.moveTo(side * s * 0.45, s * 0.75); c.lineTo(side * s * 1.05, s * 0.95); c.lineTo(side * s * 0.75, s * 0.4); c.closePath(); c.moveTo(side * s * 0.45, -s * 0.75); c.lineTo(side * s * 1.05, -s * 0.95); c.lineTo(side * s * 0.75, -s * 0.4); c.closePath(); c.fillStyle = c2; c.fill(); c.stroke(); }
      c.save(); cube(s * 0.45); c.restore();
    }
    c.restore();
    function mix2(h) { const v = PD.hexRGB(h); return rgb(mix(v, [0, 0, 0], 0.35)); }
  },
  // 8 original icon faces
  cubeFace(c, skin, c1, c2, s) {
    c.beginPath(); c.rect(-s, -s, s * 2, s * 2); c.fillStyle = c1; c.fill();
    c.shadowBlur = 0;
    c.lineWidth = s * 0.13; c.strokeStyle = 'rgba(0,0,0,.88)'; c.lineJoin = 'miter';
    const st = () => { c.lineWidth = s * 0.1; c.strokeStyle = 'rgba(0,0,0,.85)'; c.stroke(); };
    c.fillStyle = c2;
    switch (skin) {
      case 0: c.beginPath(); c.rect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1); c.fill(); st(); c.beginPath(); c.rect(-s * 0.2, -s * 0.2, s * 0.4, s * 0.4); c.fillStyle = c1; c.fill(); st(); break;
      case 1: c.beginPath(); c.rect(-s * 0.72, s * 0.08, s * 1.44, s * 0.42); c.fill(); st(); c.beginPath(); c.rect(-s * 0.4, -s * 0.55, s * 0.8, s * 0.16); c.fill(); st(); break;
      case 2: c.beginPath(); c.moveTo(0, s * 0.7); c.lineTo(s * 0.7, 0); c.lineTo(0, -s * 0.7); c.lineTo(-s * 0.7, 0); c.closePath(); c.fill(); st(); c.beginPath(); c.arc(0, 0, s * 0.18, 0, Math.PI * 2); c.fillStyle = c1; c.fill(); st(); break;
      case 3: c.lineWidth = s * 0.16; c.strokeStyle = c2; c.beginPath(); c.moveTo(-s * 0.7, s * 0.5); c.lineTo(-s * 0.1, s * 0.5); c.lineTo(-s * 0.1, -s * 0.2); c.moveTo(s * 0.7, -s * 0.5); c.lineTo(s * 0.25, -s * 0.5); c.lineTo(s * 0.25, s * 0.15); c.stroke();
        for (const [px, py] of [[-s * 0.1, -s * 0.25], [s * 0.25, s * 0.2], [-s * 0.6, s * 0.5], [s * 0.6, -s * 0.5]]) { c.beginPath(); c.arc(px, py, s * 0.16, 0, Math.PI * 2); c.fillStyle = c2; c.fill(); st(); } break;
      case 4: c.beginPath(); c.moveTo(s * 0.15, s * 0.8); c.lineTo(-s * 0.45, -s * 0.05); c.lineTo(-s * 0.02, -s * 0.05); c.lineTo(-s * 0.2, -s * 0.8); c.lineTo(s * 0.48, s * 0.12); c.lineTo(s * 0.05, s * 0.12); c.closePath(); c.fill(); st(); break;
      case 5: for (const rr of [0.7, 0.42]) { c.beginPath(); c.arc(0, 0, s * rr, 0, Math.PI * 2); c.fillStyle = rr > 0.5 ? c2 : c1; c.fill(); st(); } c.beginPath(); c.arc(0, 0, s * 0.15, 0, Math.PI * 2); c.fillStyle = c2; c.fill(); break;
      case 6: c.beginPath(); c.moveTo(-s, s); c.lineTo(s, -s); c.lineTo(s, s); c.closePath(); c.fill(); c.beginPath(); c.rect(-s * 0.35, -s * 0.35, s * 0.7, s * 0.7); c.fillStyle = 'rgba(0,0,0,.25)'; c.fill(); st(); break;
      case 7: { const hx = (rr) => { c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); }; hx(s * 0.75); c.fill(); st(); hx(s * 0.35); c.fillStyle = c1; c.fill(); st(); break; }
    }
    c.beginPath(); c.rect(-s, -s, s * 2, s * 2); c.lineWidth = s * 0.14; c.strokeStyle = 'rgba(0,0,0,.9)'; c.stroke();
    c.beginPath(); c.rect(-s * 0.86, s * 0.62, s * 1.72, s * 0.22); c.fillStyle = 'rgba(255,255,255,.18)'; c.fill();
  },

  /* ---------- players, trails, particles ---------- */
  drawPlayers(sim, look, dt) {
    const c = this.cx, s = sim.s;
    s.players.forEach((p, i) => {
      if (!p.alive) return;
      const L = i === 0 ? look : Object.assign({}, look, { c1: look.c2, c2: look.c1 });
      const size = 15 * (p.mini ? PD.MINI : 1);
      // trail history
      const tr = this.trails[i] || (this.trails[i] = []);
      tr.push({ x: p.x, y: p.y, t: this.t }); while (tr.length && this.t - tr[0].t > 0.28) tr.shift();
      if (p.mode === 'wave') { const w = this.waves[i] || (this.waves[i] = []); const last = w[w.length - 1]; if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 3) w.push({ x: p.x, y: p.y }); while (w.length && w[0].x < this.camX - 300) w.shift(); }
      else this.waves[i] = [];
      this.worldT();
      this.drawTrail(tr, look, size, p, i);
      if (p.mode === 'wave') this.drawWave(this.waves[i], L, size);
      if (p.dash) { c.save(); c.translate(p.x, p.y); c.globalAlpha = 0.5 + Math.random() * 0.3; const g = c.createLinearGradient(-60, 0, 10, 0); g.addColorStop(0, 'rgba(255,120,30,0)'); g.addColorStop(1, 'rgba(255,220,80,.9)'); c.fillStyle = g; c.beginPath(); c.ellipse(-20, 0, 42, size * 1.3, 0, 0, Math.PI * 2); c.fill(); c.restore(); if (Math.random() < 0.7) this.spark(p.x - 10, p.y + (Math.random() - 0.5) * 20, -200, (Math.random() - 0.5) * 80, '#ffb03d', 0.3, 4); }
      if (p.mode === 'swing' && Math.random() < 0.6) this.spark(p.x - size * 0.8, p.y + (Math.random() < 0.5 ? 1 : -1) * size * 0.8, -120, 0, '#ff9d2b', 0.25, 3);
      if (p.mode === 'ship' && p.held && Math.random() < 0.8) this.spark(p.x - size * 1.1, p.y - size * 0.1 * p.gs, -160 - Math.random() * 80, (Math.random() - 0.5) * 60, L.c2, 0.3, 3.5);
      c.save(); c.translate(p.x, p.y);
      this.icon(c, p.mode, L, size, (p.mode === 'cube' || p.mode === 'ball') ? -p.rot : p.rot, { flip: p.gs < 0 && p.mode !== 'cube' && p.mode !== 'ball' && p.mode !== 'wave', legs: p.legs, grounded: p.grounded, squash: p.squash });
      c.restore();
      if (p.mode === 'ship' || p.mode === 'wave') { /* rotation handled in icon */ }
      if (this.hitTrailOn) { this.hitTrail.push({ x: p.x, y: p.y, h: PD.half(p) }); if (this.hitTrail.length > 400) this.hitTrail.shift(); }
    });
  },
  drawTrail(tr, look, size, p, i) {
    const c = this.cx, kind = look.trail || 'standard';
    if (tr.length < 2 || p.mode === 'wave') return;
    if (kind === 'ghost') {
      for (let j = 0; j < tr.length; j += 4) { const q = tr[j], a = (j / tr.length) * 0.35; c.save(); c.globalAlpha = a; c.translate(q.x, q.y); this.icon(c, p.mode, Object.assign({}, look, { glow: false }), size, (p.mode === 'cube' || p.mode === 'ball') ? -p.rot : p.rot, {}); c.restore(); }
      return;
    }
    if (kind === 'fire') { if (Math.random() < 0.9) this.spark(p.x - size, p.y + (Math.random() - 0.5) * size, -60 - Math.random() * 60, 20 + Math.random() * 40, Math.random() < 0.5 ? '#ff7a1a' : '#ffd23d', 0.4, 4 + Math.random() * 3, true); }
    c.lineCap = 'round';
    for (let j = 1; j < tr.length; j++) {
      const a = j / tr.length, q0 = tr[j - 1], q1 = tr[j];
      c.strokeStyle = kind === 'rainbow' ? hsl((this.t * 220 + j * 14) % 360, 100, 60, a * 0.8) : kind === 'fire' ? 'rgba(255,' + (120 + a * 100 | 0) + ',40,' + a * 0.6 + ')' : rgb(PD.hexRGB(look.c2), a * 0.7);
      c.lineWidth = size * 0.55 * a;
      c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.stroke();
    }
  },
  drawWave(w, L, size) {
    if (!w || w.length < 2) return;
    const c = this.cx; c.lineJoin = 'miter'; c.lineCap = 'butt';
    c.beginPath(); c.moveTo(w[0].x, w[0].y); for (let i = 1; i < w.length; i++) c.lineTo(w[i].x, w[i].y);
    if (!this.low) { c.shadowColor = L.c1; c.shadowBlur = 12; }
    c.strokeStyle = L.c1; c.lineWidth = size * 0.55; c.stroke();
    c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = size * 0.18; c.stroke();
  },
  spark(x, y, vx, vy, col, life, size, rise) { if (this.parts.length > 700) return; this.parts.push({ x, y, vx, vy, life, max: life, col, size, kind: 'sq', g: rise ? -150 : 0, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 }); },
  ring(x, y, col, r0, r1, life, w) { this.parts.push({ x, y, col, r0, r1, life, max: life, kind: 'ring', w: w || 4 }); },
  burst(x, y, col, n, sp, life, size) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = sp * (0.3 + Math.random() * 0.7); this.spark(x, y, Math.cos(a) * v, Math.sin(a) * v, col, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8)); } },
  beam(x, y0, y1, col) { this.parts.push({ kind: 'beam', x, y0, y1, col, life: 0.35, max: 0.35 }); },
  drawParts(dt) {
    const c = this.cx; this.worldT();
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const q = this.parts[i]; q.life -= dt; if (q.life <= 0) { this.parts.splice(i, 1); continue; }
      const a = q.life / q.max;
      if (q.kind === 'ring') { const r = q.r0 + (q.r1 - q.r0) * (1 - a * a); c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.strokeStyle = q.col; c.globalAlpha = a; c.lineWidth = q.w * a + 0.5; c.stroke(); c.globalAlpha = 1; continue; }
      if (q.kind === 'beam') { c.globalAlpha = a; const g = c.createLinearGradient(q.x - 14, 0, q.x + 14, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, q.col); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(q.x - 14, Math.min(q.y0, q.y1), 28, Math.abs(q.y1 - q.y0)); c.globalAlpha = 1; continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= (q.g || 0) * dt; q.vx *= 1 - dt * 1.5; q.vy *= 1 - dt * 1.5; q.rot += q.vr * dt;
      c.globalAlpha = Math.min(1, a * 1.4); c.fillStyle = q.col;
      c.save(); c.translate(q.x, q.y); c.rotate(q.rot); c.fillRect(-q.size / 2, -q.size / 2, q.size, q.size); c.restore();
    }
    c.globalAlpha = 1;
  },

  /* ---------- boss, lasers, shots ---------- */
  drawBoss(sim) {
    const s = sim.s, b = s.boss, c = this.cx; this.worldT();
    for (const sh of s.shots) { c.save(); c.translate(sh.x, sh.y); c.rotate(this.t * 9); c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 8 : 12; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = '#1a0505'; c.fill(); c.strokeStyle = '#ff4a3d'; c.lineWidth = 2; c.stroke(); c.restore(); }
    const bx = this.camX + this.Vw * 0.86;
    for (const l of s.lasers) {
      const t = s.t - l.t0, active = t >= l.w && t <= l.w + l.d, warn = t < l.w;
      if (warn) {
        const blink = Math.floor(t * 14) % 2 ? 0.55 : 0.2;
        c.fillStyle = 'rgba(255,60,60,' + blink * 0.25 + ')'; c.fillRect(this.camX - 20, l.y0, bx - this.camX + 20, l.y1 - l.y0);
        c.strokeStyle = 'rgba(255,90,90,' + blink + ')'; c.lineWidth = 2; c.setLineDash([10, 8]); c.strokeRect(this.camX - 20, l.y0, bx - this.camX + 20, l.y1 - l.y0); c.setLineDash([]);
      } else if (active) {
        const k = 1 - (t - l.w) / l.d;
        if (!this.low) { c.shadowColor = '#ff3030'; c.shadowBlur = 30; }
        c.fillStyle = 'rgba(255,60,60,' + (0.55 + k * 0.4) + ')'; c.fillRect(this.camX - 20, l.y0, bx - this.camX + 20, l.y1 - l.y0);
        c.shadowBlur = 0; c.fillStyle = 'rgba(255,240,240,' + (0.6 * k + 0.3) + ')'; const m = (l.y0 + l.y1) / 2, h = (l.y1 - l.y0) * 0.28; c.fillRect(this.camX - 20, m - h / 2, bx - this.camX + 20, h);
      }
    }
    if (!b) return;
    const gone = b.gone ? Math.min(1, (s.t - b.gone) / 0.9) : 0;
    if (gone >= 1) return;
    const enter = Math.min(1, (s.t - b.t0) / 1.2), x = bx + (1 - ease3(enter)) * 300, y = b.y + Math.sin(this.t * 1.8) * 20;
    const hit = s.t - b.hit < 0.3, mood = s.t - b.mood < 0.35, R0 = 62 * (1 + (this.bassV || 0) * 0.15) * (1 - gone * 0.5);
    c.save(); c.translate(x, y); c.globalAlpha = 1 - gone;
    if (!this.low) { c.shadowColor = hit ? '#fff' : '#ff3030'; c.shadowBlur = 40; }
    for (let i = 0; i < 3; i++) {
      c.save(); c.rotate(this.t * (i % 2 ? -0.8 : 0.6) * (1 + i * 0.4) + gone * 6);
      const n = [6, 3, 4][i], r = R0 * [1.25, 0.95, 0.6][i];
      c.beginPath(); for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath();
      c.strokeStyle = hit ? '#ffffff' : ['#ff4a3d', '#ffb03d', '#ff3dc8'][i]; c.lineWidth = 5 - i; c.stroke();
      if (i === 2) { c.fillStyle = 'rgba(30,0,0,.85)'; c.fill(); }
      c.restore();
    }
    c.shadowBlur = 0;
    // the eye looks at the player
    const p = s.players[0], ang = Math.atan2(p.y - y, p.x - x), er = R0 * 0.3;
    c.beginPath(); c.arc(0, 0, er, 0, Math.PI * 2); c.fillStyle = mood ? '#ff3030' : '#fff'; c.fill();
    c.beginPath(); c.arc(Math.cos(ang) * er * 0.45, Math.sin(ang) * er * 0.45, er * 0.42, 0, Math.PI * 2); c.fillStyle = '#100'; c.fill();
    // health pips
    c.scale(1, -1); for (let i = 0; i < 3; i++) { c.fillStyle = i < b.hp ? '#ff4a3d' : 'rgba(255,255,255,.2)'; c.fillRect(-26 + i * 19, R0 * 1.5, 14, 6); }
    c.restore();
    function ease3(k) { return 1 - Math.pow(1 - k, 3); }
  },

  /* ---------- debug hitboxes ---------- */
  drawHitboxes(sim) {
    const c = this.cx, s = sim.s; this.worldT(); c.lineWidth = 1.5 / this.k * this.dpr;
    const c0 = Math.floor((this.camX - 60) / U), c1 = Math.ceil((this.camX + this.Vw + 60) / U), seen = new Set();
    const list = [];
    for (let i = c0; i <= c1; i++) { const a = this.lv.cols.get(i); if (a) for (const o of a) if (!seen.has(o.id)) { seen.add(o.id); list.push(o); } }
    for (const o of this.lv.dyn) list.push(o);
    for (const o of list) {
      const q = sim.pos(o), d = o.def;
      if (d.kind === 'saw') { c.strokeStyle = '#ff3030'; c.beginPath(); c.arc(q.x, q.y, d.r * 0.72, 0, Math.PI * 2); c.stroke(); continue; }
      if (d.kind === 'orb' || d.kind === 'coin') { c.strokeStyle = d.kind === 'coin' ? '#ffd23d' : '#3dff6e'; c.beginPath(); c.arc(q.x, q.y, d.r, 0, Math.PI * 2); c.stroke(); continue; }
      if (!d.box) continue;
      const b = PD.rotBox(d.box, o.r);
      c.strokeStyle = d.kind === 'hazard' ? '#ff3030' : d.kind === 'solid' ? 'rgba(80,140,255,.9)' : '#3dff6e';
      c.strokeRect(q.x + b[0], q.y + b[1], b[2] - b[0], b[3] - b[1]);
    }
    if (this.hitTrailOn) { c.strokeStyle = 'rgba(61,240,255,.35)'; for (const h of this.hitTrail) c.strokeRect(h.x - h.h, h.y - h.h, h.h * 2, h.h * 2); }
    for (const p of s.players) {
      const h = PD.half(p); c.strokeStyle = '#3df0ff'; c.strokeRect(p.x - h, p.y - h, h * 2, h * 2);
      const ci = p.mode === 'wave' ? h - 1 : (p.mini ? 3 : 5); c.strokeStyle = '#ffe14a'; c.strokeRect(p.x - ci, p.y - ci, ci * 2, ci * 2);
    }
    for (const l of s.lasers) { c.strokeStyle = '#ff3030'; c.strokeRect(this.camX, l.y0 + 3, this.Vw, l.y1 - l.y0 - 6); }
    for (const b of s.shots) { c.strokeStyle = '#ff3030'; c.beginPath(); c.arc(b.x, b.y, 11, 0, Math.PI * 2); c.stroke(); }
  },

  /* ---------- the whole frame ---------- */
  frame(sim, look, dt, opts) {
    opts = opts || {};
    this.t += dt;
    const s = sim.s, c = this.cx;
    this.camera(sim, dt, opts.snap);
    const bass = Math.max(AUD.bass || 0, (AUD.beatPulse || 0) * 0.35) * (opts.menu ? 0.7 : 1); this.bassV = bass;
    // screen shake from shake triggers and deaths
    let sx = 0, sy = 0;
    if (s.shake) { const k = 1 - (s.t - s.shake.t0) / s.shake.d; if (k > 0) { const a = s.shake.a * k * k * this.dpr; sx += (Math.random() - 0.5) * 2 * a; sy += (Math.random() - 0.5) * 2 * a; } }
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 3); const a = this.shake * 14 * this.dpr; sx += (Math.random() - 0.5) * a; sy += (Math.random() - 0.5) * a; }
    this.drawBg(s.col.bg, bass, this.t);
    const wt = this.worldT.bind(this);
    this.worldT = (ex, ey) => wt((ex || 0) + sx, (ey || 0) + sy);
    this.drawObjects(sim, false);
    this.drawGround(s.col.g, s.col.line, bass);
    if (opts.attempt && !opts.menu) {
      const [ax, ay] = this.toScr(opts.attemptX + 210, 140);
      if (ax > -400 && ax < this.W + 400) { c.setTransform(1, 0, 0, 1, sx, sy); c.font = '900 ' + Math.round(34 * this.dpr * this.H / 900 / this.dpr * 1.2 + 12 * this.dpr) + 'px "Exo 2", Inter'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.9)'; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 8; c.fillText(opts.attempt, ax, ay); c.shadowBlur = 0; }
    }
    if (opts.checkpoints) { this.worldT(); for (const cp of opts.checkpoints) { c.save(); c.translate(cp.x, cp.y); c.rotate(Math.PI / 4); c.fillStyle = 'rgba(61,255,110,.85)'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.fillRect(-7, -7, 14, 14); c.strokeRect(-7, -7, 14, 14); c.restore(); } }
    if (opts.path) { this.worldT(); c.strokeStyle = 'rgba(61,255,110,.5)'; c.lineWidth = 2; c.beginPath(); opts.path.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke(); }
    if (!s.dead || opts.showDead) this.drawPlayers(sim, look, dt);
    this.drawBoss(sim);
    this.drawParts(dt);
    if (this.showHit) this.drawHitboxes(sim);
    this.worldT = wt;
    // pulse trigger and flashes
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (s.pulse) { const k = 1 - (s.t - s.pulse.t0) / s.pulse.d; if (k > 0) { c.fillStyle = rgb(s.pulse.c, k * s.pulse.i * 0.45); c.fillRect(0, 0, this.W, this.H); } }
    if (this.flash > 0) { c.fillStyle = rgb(this.flashCol, this.flash * 0.5); c.fillRect(0, 0, this.W, this.H); this.flash = Math.max(0, this.flash - dt * 3); }
    // soft vignette
    if (s.fade > 0.001) { c.fillStyle = 'rgba(0,0,0,' + Math.min(1, s.fade) + ')'; c.fillRect(0, 0, this.W, this.H); }
    // camera rotation and color invert are done on the canvas itself (cheap)
    const rot = s.cam.rot || 0, inv = s.inv ? Math.max(0, 1 - (s.t - s.inv.t0) / s.inv.d) : 0;
    const tf = rot ? 'rotate(' + rot.toFixed(2) + 'deg) scale(' + (1 + Math.abs(Math.sin(rot * Math.PI / 180)) * 0.45).toFixed(3) + ')' : '', fl = inv > 0 ? 'invert(' + inv.toFixed(2) + ') hue-rotate(' + (inv * 180).toFixed(0) + 'deg)' : '';
    if (this.cv.style.transform !== tf) this.cv.style.transform = tf; if (this.cv.style.filter !== fl) this.cv.style.filter = fl;
    if (!this.low) { const g = c.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.35, this.W / 2, this.H / 2, this.H * 0.95); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = g; c.fillRect(0, 0, this.W, this.H); }
  },
};
