/* ============================================================
   MAGIC CIRCLE CUTSCENE for rare pulls
   ============================================================ */
const Cut = {
  cv: null, ctx: null, on: false, t: 0, d: null, cb: null, runes: null, cam: { fov: 0, shake: 0 },
  init() { this.cv = $('cut'); this.ctx = this.cv.getContext('2d'); this.cv.addEventListener('pointerdown', () => { if (this.on && this.t > this.revealAt + 0.6) this.t = Math.max(this.t, this.dur - 0.35); }); },
  // procedural rune glyphs: a few strokes each, the same every time
  glyphs() {
    if (this.runes) return this.runes; const r = mulberry(99), out = [];
    for (let i = 0; i < 32; i++) { const g = []; const n = 2 + ((r() * 3) | 0); for (let k = 0; k < n; k++) g.push([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]); g.push([0, -1, 0, 1]); out.push(g); }
    return this.runes = out;
  },
  play(d, done) {
    this.d = d; this.cb = done; this.on = true; this.t = 0;
    // 1 in 1M or rarer: the glitching white circle and the message. 1 in 1B or rarer: rainbow everything
    this.secret = RM.secretText(d); this.typed = this.secret; this.mega = d.total >= 1e9;
    this.revealAt = this.mega ? 6.8 : this.secret ? 5.8 : 3.8; this.dur = this.revealAt + (this.mega ? 3.2 : 2.6);
    this.sparks = []; this.cracks = null; this.pulseT = 0; this.tick = 0;
    this.col = d.tier === 'Secret' ? '#ffffff' : RM.TIERS[d.tier] === '#cfd6e0' ? d.layer.glow : RM.TIERS[d.tier];
    this.path = new Path2D(RM.SHAPES[d.gem.shape]);
    this.flashes = d.muts.slice(); this.lastRune = 0; this.typedN = 0; this.dropped = false;
    this.cv.classList.remove('hide'); this.resize();
    SFX.humLen = this.revealAt; SFX.play('hum');
    if (this.secret) SFX.play('glitch');
  },
  resize() { const dpr = Math.min(2, devicePixelRatio || 1); this.cv.width = innerWidth * dpr; this.cv.height = innerHeight * dpr; this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); },
  update(dt) {
    if (!this.on) { this.cam.fov *= 0.9; this.cam.shake *= 0.9; return; }
    this.t += dt; if (this.mega) this.col = `hsl(${(this.t * 140) % 360},100%,66%)`;
    const t = this.t, w = innerWidth, h = innerHeight, x = this.ctx, d = this.d, R = Math.min(w * 0.4, h * 0.31), cx = w / 2, cy = h * 0.5;
    const pre = t < this.revealAt, k = Math.min(1, t / 0.6);
    // the 3D camera zooms in and shakes as it builds
    this.cam.fov = pre ? -18 * Math.min(1, t / this.revealAt) : -18 + Math.min(1, (t - this.revealAt) * 3) * 26;
    this.cam.shake = pre ? 0.04 + 0.18 * Math.pow(t / this.revealAt, 2) * (this.secret ? 2.5 : 1) : Math.max(0, 0.5 - (t - this.revealAt));
    if (pre && t - this.lastRune > 0.18) { this.lastRune = t; SFX.play('rune', 0.6); }
    x.save(); x.clearRect(0, 0, w, h);
    const shake = pre ? (this.secret ? 9 : 4) * Math.pow(t / this.revealAt, 2) : Math.max(0, 14 - (t - this.revealAt) * 30);
    x.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const inverted = this.secret && pre;
    // backdrop
    const g = x.createRadialGradient(cx, cy, R * 0.2, cx, cy, Math.max(w, h) * 0.75);
    if (inverted) { const b = Math.min(1, t / 1.2); g.addColorStop(0, `rgba(255,255,255,${b})`); g.addColorStop(1, `rgba(220,220,230,${b})`); }
    else { g.addColorStop(0, this.colA(0.3 * k)); g.addColorStop(0.5, `rgba(8,6,20,${0.84 * k})`); g.addColorStop(1, `rgba(0,0,0,${0.96 * k})`); }
    x.fillStyle = g; x.fillRect(-20, -20, w + 40, h + 40);
    // light beams
    x.globalAlpha = 0.18 * k; x.fillStyle = inverted ? '#000' : this.col;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + t * 0.25; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, Math.max(w, h), a, a + 0.06); x.closePath(); x.fill(); }
    x.globalAlpha = 1;
    // the spinning circles
    const ringK = easeOut(Math.min(1, Math.max(0, (t - 0.15) / 0.9)));
    const rings = () => this.rings(x, cx, cy, R * ringK, t, inverted ? '#000' : this.col);
    if (inverted) {   // chromatic split
      x.globalAlpha = 0.65; x.save(); x.translate(5 + Math.sin(t * 40) * 3, 0); this.rings(x, cx, cy, R * ringK, t, '#ff0040'); x.restore();
      x.save(); x.translate(-5 - Math.sin(t * 37) * 3, 0); this.rings(x, cx, cy, R * ringK, t, '#00d8ff'); x.restore(); x.globalAlpha = 1; rings();
    } else rings();
    // tilted orbit rings, like the circle is spinning in 3D
    if (ringK > 0.05) for (const [tilt, sp, rr] of [[0.6, 0.7, 1.12], [-0.9, -0.5, 1.22], [2.1, 1.1, 0.82]]) {
      x.save(); x.translate(cx, cy); x.rotate(tilt + t * 0.15); x.scale(1, 0.3); x.strokeStyle = inverted ? '#000' : this.col; x.shadowColor = x.strokeStyle; x.shadowBlur = 12; x.lineWidth = 2; x.globalAlpha = 0.7 * ringK;
      x.beginPath(); x.arc(0, 0, R * rr * ringK, 0, Math.PI * 2); x.stroke();
      for (let i = 0; i < 3; i++) { const a = t * sp * 2 + i * 2.1; x.beginPath(); x.arc(Math.cos(a) * R * rr * ringK, Math.sin(a) * R * rr * ringK, 5, 0, Math.PI * 2); x.fillStyle = inverted ? '#000' : '#fff'; x.fill(); }
      x.restore();
    }
    x.globalAlpha = 1;
    // heartbeat pulses that speed up
    if (pre) { const iv = Math.max(0.25, 0.9 - t / this.revealAt * 0.65); this.pulseT += dt; if (this.pulseT > iv) { this.pulseT = 0; this.pulses = (this.pulses || []).concat([t]); } }
    this.pulses = (this.pulses || []).filter(p0 => t - p0 < 0.9);
    for (const p0 of this.pulses) { const a = (t - p0) / 0.9; x.beginPath(); x.arc(cx, cy, R * (0.4 + a * 0.9), 0, Math.PI * 2); x.strokeStyle = inverted ? `rgba(0,0,0,${0.5 * (1 - a)})` : this.colA(0.6 * (1 - a)); x.lineWidth = 3 * (1 - a) + 1; x.stroke(); }
    // lightning arcs in the last moments
    if (pre && t > this.revealAt - 1.6 && Math.random() < 0.7) {
      x.save(); x.strokeStyle = inverted ? '#000' : '#fff'; x.shadowColor = inverted ? '#000' : this.col; x.shadowBlur = 18; x.lineWidth = 2;
      for (let n = 0; n < (this.mega ? 4 : 2); n++) { const a = Math.random() * Math.PI * 2; let px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R; x.beginPath(); x.moveTo(px, py); for (let s = 1; s <= 7; s++) { const k2 = 1 - s / 7 * 0.72; px = cx + Math.cos(a) * R * k2 + (Math.random() - 0.5) * 24; py = cy + Math.sin(a) * R * k2 + (Math.random() - 0.5) * 24; x.lineTo(px, py); } x.stroke(); }
      x.restore(); if (Math.random() < 0.08) SFX.play('glitch', 0.25);
    }
    // the gem: a dark silhouette until the reveal
    const S = R * 0.62 * (pre ? 0.7 + 0.3 * easeOut(Math.min(1, Math.max(0, t - 0.6))) + Math.sin(t * 8) * 0.015 : 1 + 0.08 * Math.max(0, 1 - (t - this.revealAt) * 2));
    x.save(); x.translate(cx - S / 2, cy - S / 2); x.scale(S / 100, S / 100);
    if (pre) { x.shadowColor = inverted ? '#000' : this.col; x.shadowBlur = 30 + Math.sin(t * 6) * 10; x.fillStyle = inverted ? '#000' : '#05040a'; x.fill(this.path, 'evenodd'); }
    else {
      const gg = x.createLinearGradient(0, 0, 100, 100); gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.35, d.gem.col); gg.addColorStop(1, shade(d.gem.col, 0.45));
      x.shadowColor = this.secret ? '#ffffff' : d.gem.col; x.shadowBlur = 50; x.fillStyle = gg; x.fill(this.path, 'evenodd');
      x.shadowBlur = 0; x.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4); x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.stroke(this.path); x.globalAlpha = 1;
      // a shine sweeping across
      x.save(); x.clip(this.path, 'evenodd'); const sx = ((t - this.revealAt) * 140) % 260 - 80; x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx + 18, 0); x.lineTo(sx - 12, 100); x.lineTo(sx - 30, 100); x.fill(); x.restore();
    }
    x.restore();
    // words
    const font = (sz, wt) => `${wt || 900} ${sz}px Montserrat, 'Builder Sans', system-ui, sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const ink = inverted ? '#000' : '#fff';
    const oddsY = cy + R + Math.min(44, R * 0.2), lblY = oddsY + Math.min(36, R * 0.17);
    if (t > 0.7) {
      x.globalAlpha = Math.min(1, (t - 0.7) * 3);
      x.font = font(Math.min(64, R * 0.3)); x.fillStyle = ink; x.shadowColor = inverted ? 'transparent' : this.col; x.shadowBlur = 20;
      // the odds count up as the circle charges
      let shown = d.total; if (pre) { const e = easeOut(Math.min(1, Math.max(0, (t - 0.7) / (this.revealAt - 1.0)))); shown = Math.pow(10, Math.log10(d.total) * e); if (RM.fmt(shown) !== this.lastShown) { this.lastShown = RM.fmt(shown); if (t - this.tick > 0.05) { this.tick = t; SFX.play('type', 0.6); } } }
      const oddsTxt = d.layer.hidden && pre ? '1 in ???' : RM.odds(shown); x.fillText(oddsTxt, cx, oddsY);
      x.shadowBlur = 0; x.font = font(Math.min(22, R * 0.1), 800); x.fillStyle = inverted ? '#333' : this.colA(0.95);
      x.fillText(d.layer.hidden ? 'LAYER ??? • ???' : 'LAYER ' + d.layer.n + ' • ' + d.layer.name.toUpperCase(), cx, lblY); x.globalAlpha = 1;
    }
    // mutation flashes
    const fs = this.typed ? 1.4 : 1.7;
    if (pre && this.flashes.length) {
      const per = Math.min(0.45, (this.revealAt - fs - 0.3) / this.flashes.length), i = Math.floor((t - fs) / per);
      if (t > fs && i >= 0 && i < this.flashes.length) {
        const m = RM.MUTS.find(mm => mm.k === this.flashes[i]), lt = (t - fs - i * per) / per;
        x.save(); x.translate(cx, cy); x.scale(1.4 - 0.4 * easeOut(Math.min(1, lt * 3)), 1); x.globalAlpha = lt < 0.8 ? 1 : (1 - lt) * 5;
        x.font = font(Math.min(110, w * 0.14)); x.fillStyle = m.col; x.shadowColor = m.col; x.shadowBlur = 40; x.fillText(m.k.toUpperCase(), 0, 0);
        x.lineWidth = 3; x.strokeStyle = inverted ? '#000' : '#fff'; x.strokeText(m.k.toUpperCase(), 0, 0); x.restore();
        if (Math.floor((t - dt - fs) / per) !== i) SFX.play('flash', 0.6);
      }
    }
    // "Nobody was ever supposed to find this."
    if (this.typed && pre && t > 1.4) {
      const msg = 'Nobody was ever supposed to find this.', n = Math.min(msg.length, Math.floor((t - 1.4) / 0.075));
      if (n > this.typedN) { this.typedN = n; SFX.play('type'); }
      x.font = `700 ${Math.min(30, w * 0.045)}px 'Courier New', monospace`; x.fillStyle = '#000';
      const jitter = Math.random() < 0.15 ? (Math.random() - 0.5) * 8 : 0;
      x.fillText(msg.slice(0, n) + (Math.floor(t * 3) % 2 ? '▌' : ''), cx + jitter, Math.max(30, cy - R - 40));
    }
    // glitch slices on secret pulls
    if (this.secret && pre && Math.random() < 0.6) {
      for (let i = 0; i < 4; i++) { const sy = Math.random() * h, sh = 4 + Math.random() * 30, off = (Math.random() - 0.5) * 60; x.drawImage(this.cv, 0, sy * (this.cv.height / h), this.cv.width, sh * (this.cv.height / h), off, sy, w, sh); }
      if (Math.random() < 0.08) SFX.play('glitch', 0.5);
    }
    // the drop
    if (!pre && !this.dropped) {
      this.dropped = true; SFX.play('drop'); if (this.mega) setTimeout(() => SFX.play('drop', 0.8), 180);
      const n = this.mega ? 240 : this.secret ? 160 : 100;
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 200 + Math.random() * (this.mega ? 1100 : 750); this.sparks.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: 1.2 + Math.random() * 1.2, t: 0, c: this.mega ? `hsl(${Math.random() * 360},100%,65%)` : Math.random() < 0.5 ? d.gem.col : (this.secret ? '#ffffff' : RM.TIERS[d.tier]) }); }
      if (this.secret) { this.cracks = []; for (let i = 0; i < (this.mega ? 16 : 9); i++) { const a = i / (this.mega ? 16 : 9) * Math.PI * 2 + Math.random() * 0.3, pts = [[0, 0]]; let r = 0; while (r < Math.max(w, h)) { r += 30 + Math.random() * 60; pts.push([Math.cos(a + (Math.random() - 0.5) * 0.25) * r, Math.sin(a + (Math.random() - 0.5) * 0.25) * r]); } this.cracks.push(pts); } }
    }
    if (!pre) {
      const rt = t - this.revealAt;
      // shockwave rings
      for (const [delay, wdt] of [[0, 10], [0.12, 5], [0.25, 3]]) { const a = rt - delay; if (a > 0 && a < 1) { x.beginPath(); x.arc(cx, cy, R * (0.6 + a * 3.2), 0, Math.PI * 2); x.strokeStyle = this.mega ? `hsla(${(t * 300 + delay * 400) % 360},100%,70%,${1 - a})` : (this.secret ? `rgba(255,255,255,${1 - a})` : this.colA(1 - a)); x.lineWidth = wdt * (1 - a) + 1; x.stroke(); } }
      // the screen cracks on 1 in 1M+ pulls
      if (this.cracks && rt < 2.2) { x.save(); x.translate(cx, cy); x.strokeStyle = `rgba(255,255,255,${Math.min(1, 2.2 - rt) * 0.8})`; x.lineWidth = 2; x.shadowColor = '#fff'; x.shadowBlur = 8; for (const c of this.cracks) { x.beginPath(); c.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke(); } x.restore(); }
    }
    // sparks flying out
    for (const s of this.sparks) { s.t += dt; s.vy += 420 * dt; s.vx *= 0.985; s.x += s.vx * dt; s.y += s.vy * dt; const a = Math.max(0, 1 - s.t / s.life); if (a <= 0) continue; x.globalAlpha = a; x.strokeStyle = s.c; x.lineWidth = 3; x.beginPath(); x.moveTo(s.x, s.y); x.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03); x.stroke(); }
    x.globalAlpha = 1;
    if (!pre) {
      const rt = t - this.revealAt, fl = Math.max(0, 1 - rt * 2.2);
      x.fillStyle = `rgba(255,255,255,${fl})`; x.fillRect(-20, -20, w + 40, h + 40);
      x.globalAlpha = Math.min(1, rt * 3);
      x.font = font(Math.min(56, w * 0.07)); x.fillStyle = '#fff'; x.shadowColor = d.gem.col; x.shadowBlur = 24;
      x.fillText(d.name, cx, cy - R - Math.min(34, w * 0.045));
      x.font = font(Math.min(26, w * 0.045), 900); x.fillStyle = RM.TIERS[d.tier]; x.shadowColor = RM.TIERS[d.tier];
      x.fillText(d.tier.toUpperCase() + (this.secret ? ' ✦' : ''), cx, cy - R - Math.min(34, w * 0.045) - Math.min(44, w * 0.065));
      x.shadowBlur = 0; x.globalAlpha = 1;
      if (rt > 0.8) { x.font = font(14, 700); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillText('Tap to continue', cx, h - 26); }
    }
    // fade out at the end
    if (t > this.dur - 0.35) { this.cv.style.opacity = Math.max(0, (this.dur - t) / 0.35); } else this.cv.style.opacity = 1;
    x.restore();
    if (t >= this.dur) { this.on = false; this.cv.classList.add('hide'); this.cv.style.opacity = 1; const cb = this.cb; this.cb = null; if (cb) cb(); }
  },
  colA(a) { if (this.mega) return `hsla(${(this.t * 140) % 360},100%,66%,${a})`; return hexA(this.col, a); },
  rings(x, cx, cy, R, t, col) {
    if (R < 2) return; const G = this.glyphs();
    x.save(); x.strokeStyle = col; x.fillStyle = col; x.shadowColor = col; x.shadowBlur = 14; x.lineCap = 'round';
    const ring = (r, lw) => { x.lineWidth = lw; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke(); };
    const runeRing = (r, n, sz, spin) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; x.save(); x.rotate(a); x.translate(0, -r); x.lineWidth = 1.6; x.beginPath(); for (const [a1, b1, a2, b2] of G[(i * 7 + n) % G.length]) { x.moveTo(a1 * sz * 0.5, b1 * sz); x.lineTo(a2 * sz * 0.5, b2 * sz); } x.stroke(); x.restore(); } };
    const star = (r, n, skip) => { x.lineWidth = 1.5; x.beginPath(); for (let i = 0; i <= n; i++) { const a = (i * skip) / n * Math.PI * 2 - Math.PI / 2; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); };
    x.translate(cx, cy);
    // outer ring with runes
    x.save(); x.rotate(t * 0.35); ring(R, 2.5); ring(R * 0.9, 1.2); runeRing(R * 0.95, 28, R * 0.035); x.restore();
    // hexagram
    x.save(); x.rotate(-t * 0.5); star(R * 0.86, 6, 2); x.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; x.moveTo(Math.cos(a) * R * 0.86 + 6, Math.sin(a) * R * 0.86); x.arc(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86, 6, 0, Math.PI * 2); } x.stroke(); x.restore();
    // middle dashed ring with runes going the other way
    x.save(); x.rotate(t * 0.9); x.setLineDash([R * 0.04, R * 0.03]); ring(R * 0.68, 2); x.setLineDash([]); runeRing(R * 0.6, 18, R * 0.04); ring(R * 0.53, 1); x.restore();
    // inner pentagram
    x.save(); x.rotate(-t * 1.4); star(R * 0.48, 5, 2); ring(R * 0.48, 1.5); x.restore();
    // orbiting sparks
    for (let i = 0; i < 8; i++) { const a = t * 1.8 + i / 8 * Math.PI * 2, r = R * (0.75 + 0.05 * Math.sin(t * 3 + i)); x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, 2.5, 0, Math.PI * 2); x.fill(); }
    x.restore();
  },
};
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
function hexA(h, a) { const c = hex(h); return `rgba(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0},${a})`; }
function shade(h, k) { const c = hex(h); return `rgb(${(c[0] * 255 * k) | 0},${(c[1] * 255 * k) | 0},${(c[2] * 255 * k) | 0})`; }
// an SVG picture of a gem silhouette (for the index, pouch and reveal labels)
function gemSVG(g, known, size, glow) {
  const G = RM.GEMS[g], s = size || 44, id = 'g' + g + (known ? 'k' : 'u') + Math.random().toString(36).slice(2, 6);
  if (!known) return `<svg width="${s}" height="${s}" viewBox="0 0 100 100"><path d="${RM.SHAPES[G.shape]}" fill="#0b0a14" fill-rule="evenodd" stroke="rgba(255,255,255,.18)" stroke-width="2"/></svg>`;
  return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" style="filter:drop-shadow(0 0 ${glow ? 8 : 4}px ${G.col})"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${G.col}"/><stop offset="1" stop-color="${shade(G.col, 0.5)}"/></linearGradient></defs><path d="${RM.SHAPES[G.shape]}" fill="url(#${id})" fill-rule="evenodd" stroke="rgba(255,255,255,.7)" stroke-width="1.5"/></svg>`;
}
