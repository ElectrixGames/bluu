/* ============================================================
   LEVEL EDITOR: grid placing, select/move/copy/rotate, triggers, start positions, playtest, share codes
   ============================================================ */
const PAL = {
  blocks: ['b', 'g', 'bb', 'bm', 'bl', 'bc', 's', 'p', 'sl', 'sL', 'sS', 'd', 'dl', 'ds', 'dx', 'dw'],
  hazards: ['k', 'h', 'K', 'kt', 'kc', 'X', 'sw', 'w', 'W'],
  orbs: ['py', 'pp', 'pr', 'pb', 'oy', 'op', 'or', 'ob', 'og', 'ok', 'dg', 'dp'],
  portals: ['mc', 'ms', 'mb', 'mu', 'mw', 'mr', 'mi', 'mg', 'gd', 'gu', 'zm', 'zn', 'du', 'dn', 'xm', 'xn', 'te', 'tx', 'v0', 'v1', 'v2', 'v3', 'v4'],
  triggers: ['tc', 'tz', 'tp', 'ts', 'tm', 'ta', 'tt', 'tr', 'ti', 'tf', 'tb'],
  coins: ['c', 'sp'],
};
const CAT_NAMES = { blocks: 'Blocks', hazards: 'Hazards', orbs: 'Orbs & pads', portals: 'Portals', triggers: 'Triggers', coins: 'Coins & start' };
const ED = {
  L: null, cid: null, tool: 'build', cat: 'blocks', pick: 'b', rot: 0, sel: new Set(), camX: -60, camY: -90, zoom: 2, undoS: [], redoS: [], clip: null,
  drag: null, hover: null, path: null, ver: false, dirty: false, touches: null, lvCache: null, spaceDown: false,
  newLevel() {
    const id = 'c' + Date.now().toString(36);
    return { v: 1, id, name: 'My Level', author: (Bluu.me && Bluu.me.username) || 'Guest', diff: 'normal', stars: 0, speed: 1, mode: 'cube', song: { style: 5 }, colors: { bg: '#1d3fb8', g: '#1a2f88', line: '#ffffff', obj: '#ffffff' }, objs: [] };
  },
  open(entry) {
    this.L = PD.clone(entry ? entry.L : this.newLevel()); this.cid = this.L.id = entry ? entry.id : this.L.id;
    this.ver = !!(entry && entry.verified); this.dirty = !entry;
    this.sel.clear(); this.undoS = []; this.redoS = []; this.path = null;
    this.zoom = Math.max(R.H / 560, 36 * R.dpr / 30); this.camX = -60;
    UI.show('editor'); G.state = 'editor'; menuScene.on = false;
    this.buildPalette(); this.refresh(); this.props();
    this.camY = -(($('edBottom').offsetHeight || 110) + 60) * R.dpr / this.zoom;   // ground sits just above the object bar
  },
  back(path) { this.path = path && path.length ? path : null; UI.show('editor'); G.state = 'editor'; this.refresh(); this.props(); },
  refresh() { this.lvCache = PD.load(this.L); R.prep(this.lvCache); },
  changed() { this.ver = false; this.dirty = true; this.refresh(); this.props(); },
  snapshot() { this.undoS.push(JSON.stringify(this.L.objs)); if (this.undoS.length > 80) this.undoS.shift(); this.redoS = []; },
  undo() { if (!this.undoS.length) return; this.redoS.push(JSON.stringify(this.L.objs)); this.L.objs = JSON.parse(this.undoS.pop()); this.sel.clear(); this.changed(); },
  redo() { if (!this.redoS.length) return; this.undoS.push(JSON.stringify(this.L.objs)); this.L.objs = JSON.parse(this.redoS.pop()); this.sel.clear(); this.changed(); },

  /* ---------- palette ---------- */
  buildPalette() {
    $('edTabs').innerHTML = Object.keys(PAL).map(k => '<button data-cat="' + k + '" class="' + (k === this.cat ? 'on' : '') + '">' + CAT_NAMES[k] + '</button>').join('');
    $('edPal').innerHTML = PAL[this.cat].map(t => '<button data-t="' + t + '" title="' + PD.OBJ[t].name + '" class="' + (t === this.pick ? 'on' : '') + '"><canvas width="88" height="88"></canvas></button>').join('');
    [...$('edPal').querySelectorAll('canvas')].forEach((c, i) => this.drawThumb(c, PAL[this.cat][i]));
  },
  drawThumb(cnv, t) {
    const ctx = cnv.getContext('2d'), save = R.cx; R.cx = ctx;
    const big = t === 'W' || PD.OBJ[t].kind === 'portal' || t === 'tx', sc = big ? 0.85 : 2;
    ctx.setTransform(sc, 0, 0, -sc, 44, 44); ctx.clearRect(-100, -100, 200, 200);
    R.drawObj(t, 0, 0, 0, Object.assign({}, PD.OBJ[t].def || {}), [255, 255, 255], [255, 255, 255], false, null, true);
    R.cx = save;
  },

  /* ---------- coordinates ---------- */
  toWorld(px, py) { const d = R.dpr; return [this.camX + px * d / this.zoom, this.camY + (R.H - py * d) / this.zoom]; },
  // with grid snap off you can place between the gridlines (quarter-block steps)
  cellAt(px, py) { const [x, y] = this.toWorld(px, py); if (this.free) return [Math.round((x / PD.U - 0.5) * 4) / 4, Math.round((y / PD.U - 0.5) * 4) / 4]; return [Math.floor(x / PD.U), Math.floor(y / PD.U)]; },
  objsAt(cx, cy) { return this.L.objs.filter(o => Math.abs(o[1] - cx) < 0.5 && Math.abs(o[2] - cy) < 0.5); },
  toggleFree() { this.free = !this.free; toast(this.free ? 'Free placing: objects go between the gridlines' : 'Snapping to the grid'); const b = $('edFree'); if (b) b.classList.toggle('on', this.free); },

  /* ---------- editing ---------- */
  place(cx, cy) {
    if (cy < -1 || cy > 120) return;
    const t = this.pick, d = PD.OBJ[t];
    if (this.L.objs.some(o => o[0] === t && Math.abs(o[1] - cx) < 0.01 && Math.abs(o[2] - cy) < 0.01)) return;
    // only one solid per cell (replace), keep decorations stacked
    const p = d.def ? Object.assign({}, d.def) : t === 'sp' ? { m: 'cube', v: 1, gs: 1 } : (t === 'dg' || t === 'dp') ? { a: 0 } : null;
    const o = p ? [t, cx, cy, this.rot, p] : [t, cx, cy, this.rot];
    this.L.objs.push(o); this.sel.clear(); this.sel.add(o);
  },
  eraseAt(cx, cy) { const a = this.objsAt(cx, cy); if (!a.length) return false; const o = a[a.length - 1]; this.L.objs.splice(this.L.objs.indexOf(o), 1); this.sel.delete(o); return true; },
  // turn things by 90 or 45 degrees. A selection of several objects turns as one piece around its middle.
  canHalf(t) { const k = PD.OBJ[t].kind; return k === 'solid' || k === 'hazard' || k === 'deco' || k === 'saw'; },
  rotateSel(step) {
    step = step || 1;
    if (!this.sel.size) { this.rot = (((this.rot || 0) + step) % 4 + 4) % 4; if (!this.canHalf(this.pick)) this.rot = Math.round(this.rot) % 4; toast('Placing rotated ' + this.rot * 90 + '°'); return; }
    this.snapshot();
    const sel = [...this.sel], piv = this.pivot(sel); if (!this.free) { const fx = piv[0] - Math.floor(piv[0]); piv[1] = Math.round(piv[1] - fx) + fx; }   // keep grid objects on the grid after a turn
    const a = -step * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
    for (const o of sel) {
      const t = o[0], d = PD.OBJ[t];
      if (d.kind === 'slope') { if (step % 1) continue; o[3] = ((o[3] | 0) + (step > 0 ? 1 : 3)) & 3; }   // slopes only turn in quarter steps
      else { let r = (+o[3] || 0) + step; if (step % 1 && !this.canHalf(t)) r = Math.round(r); o[3] = ((r % 4) + 4) % 4; }
      if (sel.length > 1) { const dx = o[1] + 0.5 - piv[0], dy = o[2] + 0.5 - piv[1]; o[1] = this.snapPos(piv[0] + dx * c - dy * s - 0.5); o[2] = this.snapPos(piv[1] + dx * s + dy * c - 0.5); }
    }
    this.changed();
  },
  pivot(sel) { const xs = sel.map(o => o[1] + 0.5), ys = sel.map(o => o[2] + 0.5); return [Math.round((Math.min(...xs) + Math.max(...xs)) / 2 * 2) / 2, Math.round((Math.min(...ys) + Math.max(...ys)) / 2 * 2) / 2]; },
  snapPos(v) { return this.free ? Math.round(v * 4) / 4 : (Math.abs(v - Math.round(v)) < 0.01 ? Math.round(v) : Math.round(v * 4) / 4); },
  // mirror the selection left-right (h) or up-down (v), as one piece
  flipSel(h) {
    if (!this.sel.size) return toast('Select something to flip first'); this.snapshot();
    const sel = [...this.sel], piv = this.pivot(sel);
    for (const o of sel) {
      const d = PD.OBJ[o[0]], r = +o[3] || 0;
      if (d.kind === 'slope') o[3] = h ? [1, 0, 3, 2][r & 3] : [2, 3, 0, 1][r & 3];
      else o[3] = h ? ((4 - r) % 4) : ((((2 - r) % 4) + 4) % 4);
      if (o[4] && o[4].a != null && (o[0] === 'dg' || o[0] === 'dp')) o[4].a = h ? o[4].a : -o[4].a;
      if (h) o[1] = this.snapPos(2 * piv[0] - (o[1] + 0.5) - 0.5 - ((d.box && d.box[2] > 15 && !(r % 2)) ? (d.box[2] - 15) / PD.U : 0));
      else o[2] = this.snapPos(2 * piv[1] - (o[2] + 0.5) - 0.5 - ((d.box && d.box[3] > 15 && !(r % 2)) ? (d.box[3] - 15) / PD.U : 0));
    }
    this.changed();
  },
  deleteSel() { if (!this.sel.size) return; this.snapshot(); this.L.objs = this.L.objs.filter(o => !this.sel.has(o)); this.sel.clear(); this.changed(); },
  copySel() { if (!this.sel.size) return; this.clip = JSON.parse(JSON.stringify([...this.sel])); toast('Copied ' + this.clip.length + ' object' + (this.clip.length > 1 ? 's' : '')); },
  paste() {
    if (!this.clip || !this.clip.length) return;
    this.snapshot();
    const minX = Math.min(...this.clip.map(o => o[1])), maxX = Math.max(...this.clip.map(o => o[1]));
    const [cx] = this.hover || [maxX + 1]; const dx = (this.hover ? cx : maxX + 1) - minX;
    this.sel.clear();
    for (const c of this.clip) { const o = JSON.parse(JSON.stringify(c)); o[1] += dx; this.L.objs.push(o); this.sel.add(o); }
    this.changed();
  },
  nudge(dx, dy) { if (!this.sel.size) return; this.snapshot(); const k = this.free ? 0.25 : 1; for (const o of this.sel) { o[1] = this.snapPos(o[1] + dx * k); o[2] = this.snapPos(o[2] + dy * k); } this.changed(); },

  /* ---------- mouse and touch ---------- */
  mouse(kind, e) {
    if (kind === 'down') {
      const pan = e.button === 1 || e.button === 2 || this.spaceDown;
      if (pan) { this.drag = { pan: true, x: e.clientX, y: e.clientY, cx: this.camX, cy: this.camY }; return; }
      this.pointerDown(e.clientX, e.clientY, e.shiftKey);
    } else if (kind === 'move') {
      this.hover = this.cellAt(e.clientX, e.clientY);
      if (!this.drag) return;
      if (this.drag.pan) { this.camX = this.drag.cx - (e.clientX - this.drag.x) * R.dpr / this.zoom; this.camY = this.drag.cy + (e.clientY - this.drag.y) * R.dpr / this.zoom; return; }
      this.pointerMove(e.clientX, e.clientY);
    } else if (kind === 'up') { if (this.drag && !this.drag.pan) this.pointerUp(); this.drag = null; }
  },
  pointerDown(px, py, shift) {
    const [cx, cy] = this.cellAt(px, py);
    if (this.tool === 'build') { this.snapshot(); this.place(cx, cy); this.drag = { paint: true, last: cx + ',' + cy }; this.changed(); }
    else if (this.tool === 'erase') { this.snapshot(); this.eraseAt(cx, cy); this.drag = { erase: true }; this.changed(); }
    else {
      const hit = this.objsAt(cx, cy), top = hit[hit.length - 1];
      if (top && this.sel.has(top) && !shift) { this.snapshot(); this.drag = { move: true, sx: cx, sy: cy, dx: 0, dy: 0 }; return; }
      if (top) { if (!shift) this.sel.clear(); if (this.sel.has(top)) this.sel.delete(top); else this.sel.add(top); this.snapshot(); this.drag = { move: true, sx: cx, sy: cy, dx: 0, dy: 0 }; this.props(); return; }
      if (!shift) this.sel.clear();
      this.drag = { box: true, x0: cx, y0: cy, x1: cx, y1: cy }; this.props();
    }
  },
  pointerMove(px, py) {
    const [cx, cy] = this.cellAt(px, py), d = this.drag;
    if (d.paint) { const k = cx + ',' + cy; if (k !== d.last) { d.last = k; this.place(cx, cy); this.refresh(); } }
    else if (d.erase) { if (this.eraseAt(cx, cy)) this.refresh(); }
    else if (d.move) { const ndx = cx - d.sx, ndy = cy - d.sy; if (ndx !== d.dx || ndy !== d.dy) { for (const o of this.sel) { o[1] += ndx - d.dx; o[2] += ndy - d.dy; } d.dx = ndx; d.dy = ndy; this.refresh(); } }
    else if (d.box) { d.x1 = cx; d.y1 = cy; }
  },
  pointerUp() {
    const d = this.drag; if (!d) return;
    if (d.box) { const x0 = Math.min(d.x0, d.x1), x1 = Math.max(d.x0, d.x1), y0 = Math.min(d.y0, d.y1), y1 = Math.max(d.y0, d.y1); for (const o of this.L.objs) if (o[1] >= x0 && o[1] <= x1 && o[2] >= y0 && o[2] <= y1) this.sel.add(o); }
    if (d.move && !d.dx && !d.dy) this.undoS.pop();
    if (d.paint || d.erase || (d.move && (d.dx || d.dy))) this.changed(); else this.props();
  },
  wheel(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) {
      const [wx, wy] = this.toWorld(e.clientX, e.clientY), f = Math.exp(-e.deltaY * 0.0015);
      this.zoom = Math.max(0.35, Math.min(6, this.zoom * f));
      this.camX = wx - e.clientX * R.dpr / this.zoom; this.camY = wy - (R.H - e.clientY * R.dpr) / this.zoom;
    } else { this.camX += (e.deltaX + (e.shiftKey ? 0 : e.deltaY)) * R.dpr / this.zoom; if (e.shiftKey) this.camY -= e.deltaY * R.dpr / this.zoom; }
  },
  touch(kind, e) {
    const T = [...e.touches];
    if (kind === 'start') {
      if (T.length >= 2) { if (this.drag && !this.drag.pan) this.pointerUp(); const a = T[0], b = T[1]; this.drag = { pinch: true, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), mx: (a.clientX + b.clientX) / 2, my: (a.clientY + b.clientY) / 2, z: this.zoom, cx: this.camX, cy: this.camY }; return; }
      this.hover = this.cellAt(T[0].clientX, T[0].clientY); this.pointerDown(T[0].clientX, T[0].clientY, false);
    } else if (kind === 'move') {
      if (this.drag && this.drag.pinch && T.length >= 2) {
        const a = T[0], b = T[1], d = this.drag, nd = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), mx = (a.clientX + b.clientX) / 2, my = (a.clientY + b.clientY) / 2;
        const wx = d.cx + d.mx * R.dpr / d.z, wy = d.cy + (R.H - d.my * R.dpr) / d.z;
        this.zoom = Math.max(0.35, Math.min(6, d.z * nd / d.d));
        this.camX = wx - mx * R.dpr / this.zoom; this.camY = wy - (R.H - my * R.dpr) / this.zoom;
        return;
      }
      if (this.drag && !this.drag.pinch && T.length === 1) { this.hover = this.cellAt(T[0].clientX, T[0].clientY); this.pointerMove(T[0].clientX, T[0].clientY); }
    } else if (kind === 'end') { if (this.drag && !this.drag.pinch) this.pointerUp(); if (!T.length) this.drag = null; }
  },
  key(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    const ctl = e.ctrlKey || e.metaKey;
    if (e.code === 'Space') { this.spaceDown = e.type !== 'keyup'; e.preventDefault(); return; }
    if (ctl && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); return; }
    if (ctl && e.code === 'KeyY') { e.preventDefault(); this.redo(); return; }
    if (ctl && e.code === 'KeyC') { this.copySel(); return; }
    if (ctl && e.code === 'KeyV') { this.paste(); return; }
    if (ctl && e.code === 'KeyD') { e.preventDefault(); this.copySel(); this.paste(); return; }
    if (ctl && e.code === 'KeyA') { e.preventDefault(); this.L.objs.forEach(o => this.sel.add(o)); this.props(); return; }
    if (ctl && e.code === 'KeyS') { e.preventDefault(); this.save(); return; }
    if (e.code === 'Delete' || e.code === 'Backspace') { this.deleteSel(); return; }
    if (e.code === 'KeyR') { this.rotateSel(e.shiftKey ? 0.5 : 1); return; }
    if (e.code === 'KeyQ') { this.rotateSel(e.shiftKey ? -0.5 : -1); return; }
    if (e.code === 'KeyG') { this.toggleFree(); return; }
    if (e.code === 'KeyF') { this.flipSel(!e.shiftKey); return; }
    if (e.code === 'Digit1') this.setTool('build'); if (e.code === 'Digit2') this.setTool('select'); if (e.code === 'Digit3') this.setTool('erase');
    const n = e.shiftKey ? 5 : 1;
    if (e.code === 'ArrowLeft') { e.preventDefault(); this.sel.size ? this.nudge(-n, 0) : this.camX -= 90 * n / 2; }
    if (e.code === 'ArrowRight') { e.preventDefault(); this.sel.size ? this.nudge(n, 0) : this.camX += 90 * n / 2; }
    if (e.code === 'ArrowUp') { e.preventDefault(); this.sel.size ? this.nudge(0, n) : this.camY += 90 * n / 2; }
    if (e.code === 'ArrowDown') { e.preventDefault(); this.sel.size ? this.nudge(0, -n) : this.camY -= 90 * n / 2; }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') this.zoom = Math.min(6, this.zoom * 1.2);
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.zoom = Math.max(0.35, this.zoom / 1.2);
    if (e.code === 'Escape') { this.sel.clear(); this.props(); }
    if (e.code === 'Enter') this.test(false);
  },
  setTool(t) { this.tool = t; document.querySelectorAll('#edTop [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); },

  /* ---------- properties panel ---------- */
  props() {
    const box = $('edProps'), sel = [...this.sel];
    if (!sel.length) { box.classList.remove('on'); return; }
    box.classList.add('on');
    if (sel.length > 1) {
      box.innerHTML = '<h3>' + sel.length + ' objects</h3><div class="fl"><label class="f">Group ID (for move triggers)<input type="number" min="0" max="999" id="pg" value="' + ((sel[0][4] && sel[0][4].g) || '') + '"></label><div class="row"><button class="btn small" id="pRot">⟳ 90°</button><button class="btn small" id="pRot45">⟳ 45°</button><button class="btn small" id="pFh">⇋</button><button class="btn small" id="pFv">⇅</button><button class="btn small" id="pDel">🗑</button></div></div>';
      $('pg').onchange = () => { this.snapshot(); const g = +$('pg').value | 0; for (const o of sel) { if (PD.OBJ[o[0]].kind === 'trigger') continue; o[4] = Object.assign(o[4] || {}, { g }); if (!g) delete o[4].g; } this.changed(); };
      $('pRot').onclick = () => this.rotateSel(); if ($('pRot45')) $('pRot45').onclick = () => this.rotateSel(0.5); if ($('pFh')) { $('pFh').onclick = () => this.flipSel(true); $('pFv').onclick = () => this.flipSel(false); } $('pDel').onclick = () => this.deleteSel();
      return;
    }
    const o = sel[0], t = o[0], d = PD.OBJ[t], p = o[4] || {};
    const f = [];
    const num = (k, lab, step, def) => f.push('<label class="f">' + lab + '<input type="number" step="' + (step || 1) + '" data-k="' + k + '" value="' + (p[k] != null ? p[k] : def != null ? def : '') + '"></label>');
    const sel1 = (k, lab, opts, def) => f.push('<label class="f">' + lab + '<select data-k="' + k + '">' + opts.map(v => '<option value="' + v[0] + '"' + (String(p[k] != null ? p[k] : def) === String(v[0]) ? ' selected' : '') + '>' + v[1] + '</option>').join('') + '</select></label>');
    const col = (k, lab) => f.push('<label class="f">' + lab + '<input type="color" data-k="' + k + '" value="' + (p[k] || '#ffffff') + '"></label>');
    if (t === 'tc') { sel1('k', 'Changes', [['bg', 'Background'], ['g', 'Ground'], ['line', 'Ground line'], ['obj', 'Blocks & spikes']], 'bg'); col('c', 'Color'); num('d', 'Fade time (s)', 0.1, 0.5); }
    else if (t === 'tz') { num('z', 'Zoom (0.65 wide – 1.35 close)', 0.05, 1); num('oy', 'Move view up/down (blocks)', 0.5, 0); num('d', 'Time (s)', 0.1, 0.6); }
    else if (t === 'tp') { col('c', 'Flash color'); num('d', 'Time (s)', 0.05, 0.35); num('i', 'Strength (0–1)', 0.1, 0.6); }
    else if (t === 'ts') { num('a', 'Strength', 1, 8); num('d', 'Time (s)', 0.05, 0.4); }
    else if (t === 'tm') { num('g', 'Group ID to move', 1, 1); num('dx', 'Move right (blocks)', 0.5, 0); num('dy', 'Move up (blocks)', 0.5, -3); num('d', 'Time (s)', 0.05, 0.5); sel1('e', 'Easing', [['io', 'Smooth'], ['lin', 'Linear'], ['in', 'Ease in'], ['out', 'Ease out'], ['bounce', 'Bounce']], 'io'); }
    else if (t === 'tb') { sel1('a', 'Boss action', [['enter', 'Boss enters'], ['laser', 'Fire laser'], ['fire', 'Fire saws'], ['move', 'Move boss'], ['hurt', 'Boss takes a hit'], ['exit', 'Boss explodes']], 'laser'); num('y0', 'Laser bottom (blocks)', 0.5, 3); num('y1', 'Laser top (blocks)', 0.5, 5); num('w', 'Warning time (s)', 0.05, 0.7); num('d', 'Laser time (s)', 0.05, 0.35); num('y', 'Height for saws / boss (blocks)', 0.5, 5); num('n', 'Saw count', 1, 1); num('gap', 'Saw spacing (blocks)', 0.5, 2); num('v', 'Saw speed', 10, 260); num('hp', 'Boss health', 1, 3); }
    else if (t === 'ta') { num('g', 'Group ID', 1, 1); num('o', 'See-through (0 hidden – 1 solid)', 0.1, 0.3); num('d', 'Fade time (s)', 0.05, 0.5); }
    else if (t === 'tt') { num('g', 'Group ID', 1, 1); sel1('on', 'Turn the group', [[0, 'Off (gone: no collisions)'], [1, 'On (back again)']], 0); }
    else if (t === 'tr') { num('a', 'Tilt the camera (degrees)', 5, 10); num('d', 'Time (s)', 0.05, 0.6); }
    else if (t === 'ti') { num('d', 'Flash time (s)', 0.05, 0.5); }
    else if (t === 'tf') { num('o', 'Darkness (0 none – 1 black)', 0.1, 0.6); num('d', 'Time (s)', 0.05, 0.5); }
    else if (d.kind === 'slope') f.push('<div class="dim" style="font-size:12px">Rotate to choose the corner: floor up, floor down, ceiling up, ceiling down. Cubes and balls run along slopes, and the wave slides on them (use the steep slope for the mini wave).</div>');
    else if (t === 'dg' || t === 'dp') num('a', 'Dash angle (degrees, up is positive)', 5, 0);
    else if (d.mode && PD.FLIGHT[d.mode]) { num('h', 'Corridor height (blocks, blank = auto)', 1, ''); num('b', 'Corridor bottom (blocks, blank = auto)', 1, ''); }
    else if (t === 'sp') { sel1('m', 'Mode', PD.MODES.map(m => [m, m[0].toUpperCase() + m.slice(1)]), 'cube'); sel1('v', 'Speed', PD.SPEED_NAMES.map((n, i) => [i, n]), 1); sel1('gs', 'Gravity', [[1, 'Normal'], [-1, 'Upside down']], 1); sel1('mini', 'Size', [['', 'Normal'], ['1', 'Mini']], ''); sel1('dual', 'Dual', [['', 'Off'], ['1', 'On']], ''); }
    if (d.kind !== 'trigger') num('g', 'Group ID (for move triggers)', 1, '');
    box.innerHTML = '<h3>' + d.name + '</h3><div class="dim" style="font-size:12px;margin:-6px 0 10px">Block ' + o[1] + ', ' + o[2] + ' · rotated ' + Math.round((+o[3] || 0) * 90) + '°</div><div class="fl">' + f.join('') + '<div class="row"><button class="btn small" id="pRot">⟳ 90°</button><button class="btn small" id="pRot45">⟳ 45°</button><button class="btn small" id="pFh">⇋</button><button class="btn small" id="pFv">⇅</button><button class="btn small" id="pDel">🗑</button></div></div>';
    box.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => {
      this.snapshot();
      const k = inp.dataset.k, v = inp.value, q = o[4] = o[4] || {};
      if (v === '' || v == null) delete q[k];
      else if (inp.type === 'number') q[k] = +v;
      else if (k === 'v' || k === 'gs' || k === 'on') q[k] = +v;
      else if (k === 'mini' || k === 'dual') { if (v) q[k] = true; else delete q[k]; }
      else q[k] = v;
      if (k === 'g' && !q.g) delete q.g;
      if (!Object.keys(q).length) o.length = 4;
      this.changed();
    });
    $('pRot').onclick = () => this.rotateSel(); if ($('pRot45')) $('pRot45').onclick = () => this.rotateSel(0.5); if ($('pFh')) { $('pFh').onclick = () => this.flipSel(true); $('pFv').onclick = () => this.flipSel(false); } $('pDel').onclick = () => this.deleteSel();
  },

  /* ---------- drawing ---------- */
  frame(dt) {
    R.t += dt;
    const c = R.cx, L = this.L, k = this.zoom;
    R.k = k; R.camX = this.camX; R.camB = this.camY; R.mir = 0; R.Vw = R.W / k; R.Vh = R.H / k;
    R.drawBg(PD.hexRGB(L.colors.bg), 0, R.t);
    R.worldT();
    // grid
    const x0 = Math.floor(this.camX / 30) * 30, x1 = this.camX + R.Vw, y0 = Math.floor(this.camY / 30) * 30, y1 = this.camY + R.Vh;
    c.lineWidth = 1 / k * R.dpr; c.strokeStyle = 'rgba(255,255,255,.07)'; c.beginPath();
    if (k > 0.6) { for (let x = x0; x < x1; x += 30) { c.moveTo(x, y0); c.lineTo(x, y1); } for (let y = y0; y < y1; y += 30) { c.moveTo(x0, y); c.lineTo(x1, y); } }
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.beginPath(); for (let x = Math.floor(this.camX / 300) * 300; x < x1; x += 300) { c.moveTo(x, y0); c.lineTo(x, y1); } c.stroke();
    // ground
    R.railVis = { bot: 0, top: this.camY + R.Vh + 500 };
    R.drawGround(PD.hexRGB(L.colors.g), PD.hexRGB(L.colors.line), 0);
    R.worldT();
    // objects (everything, triggers too)
    const oc = PD.hexRGB(L.colors.obj || '#ffffff'), lc = PD.hexRGB(L.colors.line);
    const vis = L.objs.filter(o => (o[1] + 2) * 30 > this.camX - 60 && o[1] * 30 < x1 + 60);
    const order = { deco: 0, solid: 1, hazard: 2, saw: 2, pad: 3, orb: 4, coin: 5, portal: 6, speed: 6, mark: 6, trigger: 7 };
    vis.sort((a, b) => (order[PD.OBJ[a[0]].kind] || 0) - (order[PD.OBJ[b[0]].kind] || 0));
    for (const o of vis) R.drawObj(o[0], (o[1] + 0.5) * 30, (o[2] + 0.5) * 30, o[3] | 0, o[4] || {}, oc, lc, false, { p: o[4] || {} }, true);
    // teleport links
    const lv = this.lvCache;
    c.setLineDash([6, 6]); c.strokeStyle = 'rgba(255,157,43,.6)'; c.lineWidth = 2;
    for (const o of lv.objs) if (o.t === 'te') { c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.exitX, o.exitY); c.stroke(); }
    c.setLineDash([]);
    // end line
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(lv.endX, -60); c.lineTo(lv.endX, 2000); c.stroke();
    // last playtest path
    if (this.path) { c.strokeStyle = 'rgba(61,255,110,.7)'; c.lineWidth = 2.5; c.beginPath(); this.path.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke(); }
    // selection
    c.strokeStyle = '#3df0ff'; c.lineWidth = 2.5; c.fillStyle = 'rgba(61,240,255,.12)';
    for (const o of this.sel) { c.fillRect(o[1] * 30, o[2] * 30, 30, 30); c.strokeRect(o[1] * 30, o[2] * 30, 30, 30); }
    if (this.drag && this.drag.box) { const d = this.drag; c.setLineDash([5, 4]); c.strokeRect(Math.min(d.x0, d.x1) * 30, Math.min(d.y0, d.y1) * 30, (Math.abs(d.x1 - d.x0) + 1) * 30, (Math.abs(d.y1 - d.y0) + 1) * 30); c.setLineDash([]); }
    // ghost of what you'd place
    if (this.hover && this.tool === 'build' && matchMedia('(hover:hover)').matches) { c.globalAlpha = 0.45; R.drawObj(this.pick, (this.hover[0] + 0.5) * 30, (this.hover[1] + 0.5) * 30, this.rot, PD.OBJ[this.pick].def || {}, oc, lc, false, null, true); c.globalAlpha = 1; }
    if (this.hover && this.tool === 'erase') { c.strokeStyle = '#ff4a5a'; c.strokeRect(this.hover[0] * 30, this.hover[1] * 30, 30, 30); }
    const h = this.hover || [0, 0];
    $('edInfo').innerHTML = 'Block ' + h[0] + ', ' + h[1] + ' · ' + L.objs.length + ' objects · ' + Math.round(PD.songTime(lv, lv.endX)) + 's long' + (this.ver ? ' · <span style="color:#9dff3d">verified</span>' : '') + '<br><span class="hint" style="opacity:.7">Drag with right mouse or two fingers to move · Ctrl+wheel or pinch to zoom · R rotate (Shift+R 45°) · F flip · G grid snap · Ctrl+C/V copy</span>';
  },

  /* ---------- playtest, save, share ---------- */
  test(fromStart) {
    let start = null;
    if (fromStart) {
      const sps = this.L.objs.filter(o => o[0] === 'sp');
      const pick = [...this.sel].find(o => o[0] === 'sp') || sps.filter(o => o[1] * 30 <= this.camX + R.Vw * 0.5).pop() || sps[0];
      if (!pick) { toast('Place a Start position first (Coins & start tab).'); return; }
      const p = Object.assign({ m: 'cube', v: 1, gs: 1 }, pick[4] || {});
      start = { x: (pick[1] + 0.5) * 30, y: (pick[2] + 0.5) * 30, p };
    }
    const L = PD.clone(this.L); L.id = this.cid;
    G.play({ kind: 'test', L, cid: this.cid, start }, false);
  },
  verified() { this.ver = true; const e = SAVE.custom.find(c => c.id === this.cid); if (e && !this.dirty) { e.verified = true; save(); } },
  save(quiet) {
    let e = SAVE.custom.find(c => c.id === this.cid);
    if (!e) { e = { id: this.cid }; SAVE.custom.unshift(e); SAVE.stats.created++; }
    e.L = PD.clone(this.L); e.name = this.L.name; e.updated = Date.now(); e.verified = this.ver;
    this.dirty = false; save(); checkAch();
    if (!quiet) toast('Saved “' + this.L.name + '”');
  },
  exit() {
    const go = () => { UI.show('create'); G.state = 'menu'; menuScene.start(); UI.fillCreate(); };
    if (this.dirty) UI.modal('<h2 class="h">Save changes?</h2><div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn glass" data-m="no">Don\'t save</button><button class="btn primary" data-m="yes">Save</button></div>', (v) => { if (v === 'yes') this.save(true); if (v) go(); });
    else go();
  },
  settings() {
    const L = this.L, styles = AudioEngine.STYLES;
    UI.modal('<h2 class="h">Level settings</h2><div style="display:grid;gap:10px">' +
      '<label class="f">Name<input id="lsName" maxlength="28" value="' + esc(L.name) + '"></label>' +
      '<div class="row"><label class="f" style="flex:1">Difficulty<select id="lsDiff">' + Object.entries(DIFFS).map(([k, v]) => '<option value="' + k + '"' + (L.diff === k ? ' selected' : '') + '>' + v.n + '</option>').join('') + '</select></label>' +
      '<label class="f" style="flex:1">Song<select id="lsSong">' + styles.map((s, i) => '<option value="' + i + '"' + ((L.song && L.song.style) === i ? ' selected' : '') + '>' + s.name + '</option>').join('') + '</select></label></div>' +
      '<div class="row"><label class="f" style="flex:1">Start speed<select id="lsSpeed">' + PD.SPEED_NAMES.map((n, i) => '<option value="' + i + '"' + (L.speed === i ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>' +
      '<label class="f" style="flex:1">Start mode<select id="lsMode">' + PD.MODES.map(m => '<option' + (L.mode === m ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></label></div>' +
      '<div class="row">' + [['bg', 'Background'], ['g', 'Ground'], ['line', 'Line'], ['obj', 'Blocks']].map(([k, n]) => '<label class="f" style="flex:1">' + n + '<input type="color" id="lsC' + k + '" value="' + (L.colors[k] || '#ffffff') + '"></label>').join('') + '</div>' +
      '<div class="row"><button class="btn small glass" id="lsMp3">🎵 Use my own song file</button><button class="btn small glass" id="lsMp3x">Remove song file</button></div>' +
      '</div><div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn glass" data-m="">Cancel</button><button class="btn primary" data-m="ok">Done</button></div>', (v) => {
      if (v !== 'ok') return;
      this.snapshot();
      L.name = $('lsName').value.trim().slice(0, 28) || 'My Level'; L.diff = $('lsDiff').value; L.song = { style: +$('lsSong').value }; L.speed = +$('lsSpeed').value; L.mode = $('lsMode').value;
      for (const k of ['bg', 'g', 'line', 'obj']) L.colors[k] = $('lsC' + k).value;
      this.changed();
    });
    $('lsMp3').onclick = () => UI.pickSong('c:' + this.cid);
    $('lsMp3x').onclick = async () => { await SongDB.del('c:' + this.cid); toast('Song file removed'); };
  },
  share() {
    const code = PD.encode(Object.assign({}, this.L, { id: undefined }));
    UI.modal('<h2 class="h">Share “' + esc(this.L.name) + '”</h2><p class="dim" style="margin-top:-6px">Copy this code and send it to a friend. They can paste it in Create → Import code.</p><textarea id="shCode" rows="6" readonly>' + code + '</textarea>' +
      '<div class="row" style="justify-content:space-between;margin-top:12px"><span class="dim" style="font-size:13px">' + (this.ver ? '✓ Verified' : 'Beat it in Playtest from 0% to upload it online') + '</span><div class="row"><button class="btn glass" id="shCopy">Copy code</button><button class="btn primary" id="shUp"' + (this.ver ? '' : ' disabled') + '>🌐 Upload online</button></div></div>' +
      '<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn small glass" data-m="">Close</button></div>');
    $('shCopy').onclick = () => { $('shCode').select(); try { navigator.clipboard.writeText(code); } catch (e) { document.execCommand('copy'); } toast('Code copied'); };
    $('shUp').onclick = () => { this.save(true); Online.upload(this.L, this.cid); };
  },
};
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('edTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; ED.cat = b.dataset.cat; ED.pick = PAL[ED.cat][0]; ED.setTool('build'); ED.buildPalette(); });
$('edPal').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; ED.pick = b.dataset.t; ED.setTool('build'); $('edPal').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
document.querySelectorAll('#edTop [data-tool]').forEach(b => b.addEventListener('click', () => ED.setTool(b.dataset.tool)));
$('edUndo').onclick = () => ED.undo(); $('edRedo').onclick = () => ED.redo(); $('edRot').onclick = () => ED.rotateSel();
if ($('edRot45')) $('edRot45').onclick = () => ED.rotateSel(0.5); if ($('edFlipH')) $('edFlipH').onclick = () => ED.flipSel(true); if ($('edFlipV')) $('edFlipV').onclick = () => ED.flipSel(false); if ($('edFree')) $('edFree').onclick = () => ED.toggleFree();
$('edCopy').onclick = () => ED.copySel(); $('edPaste').onclick = () => ED.paste(); $('edDel').onclick = () => ED.deleteSel();
$('edSave').onclick = () => ED.save(); $('edExport').onclick = () => ED.share(); $('edSettings').onclick = () => ED.settings();
$('edTest').onclick = () => ED.test(false); $('edTestSP').onclick = () => ED.test(true); $('edExit').onclick = () => ED.exit();
addEventListener('keyup', (e) => { if (G.state === 'editor' && e.code === 'Space') ED.spaceDown = false; });
