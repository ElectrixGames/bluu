/* ============================================================
   INVENTORY, CRAFTING, FURNACE, CHEST, ENCHANTING (dark glass screens) + HUD
   ============================================================ */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const INV = {
  s: new Array(36).fill(null), sel: 0, cursor: null, ver: 0,
  held() { return this.s[this.sel]; },
  // add items; returns how many did NOT fit
  add(id, n, data) {
    const max = stackOf(id); this.ver++;
    if (!data) for (let i = 0; i < 36 && n > 0; i++) { const s = this.s[i]; if (s && s.id === id && !s.data && s.n < max) { const k = Math.min(n, max - s.n); s.n += k; n -= k; } }
    for (let i = 0; i < 36 && n > 0; i++) if (!this.s[i]) { const k = Math.min(n, max); this.s[i] = { id, n: k, data: data ? JSON.parse(JSON.stringify(data)) : null }; n -= k; }
    return n;
  },
  count(id) { let n = 0; for (const s of this.s) if (s && s.id === id) n += s.n; return n; },
  take(id, n) { for (let i = 35; i >= 0 && n > 0; i--) { const s = this.s[i]; if (s && (typeof id === 'function' ? id(s.id) : s.id === id)) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) this.s[i] = null; } } this.ver++; return n === 0; },
  useHeld(n) { const s = this.held(); if (!s) return; s.n -= n; if (s.n <= 0) this.s[this.sel] = null; this.ver++; },
  wear(n) {
    const s = this.held(); if (!s || G.creative) return; const it = ITEMS[s.id]; if (!it || !it.dur) return;
    s.data = s.data || {}; s.data.dmg = (s.data.dmg || 0) + n; this.ver++;
    if (s.data.dmg >= it.dur) { this.s[this.sel] = null; AUD.toolBreak(); G.msg('Your ' + it.name + ' broke!'); }
  },
  drop(all) {
    const s = this.held(); if (!s) return; const n = all ? s.n : 1, [dx, dy, dz] = lookDir(), p = G.p;
    ENTS.dropItem(p.x, p.y + 1.4, p.z, s.id, n, s.data, [dx * 6, dy * 6 + 2, dz * 6]); ENTS.list[ENTS.list.length - 1].pick = 1.5;
    s.n -= n; if (s.n <= 0) this.s[this.sel] = null; this.ver++;
  },
};
const ENCH_NAMES = { eff: 'Efficiency', sharp: 'Sharpness', kb: 'Knockback' };
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const CREATIVE_TABS = {
  Building: [3, 4, 69, 27, 20, 21, 22, 17, 18, 19, 7, 26, 68, 2, 1, 6, 66, 10, 9, 32, 70, 71, 72, 11, 12, 13, 14, 15, 16, 8, 75, 92, 76, 80, 81, 77, 78, 79, 89, 90, 91, 82, 83, 84, 85, 86, 87],
  Nature: [23, 24, 25, 61, 62, 63, 64, 65, 73, 95, 88, 33, 34, 35, 36, 5, 54, 55, 273, 287],
  Ores: [28, 29, 30, 31, 67, 257, 258, 259, 260, 262, 256, 267, 269, 274, 270, 271, 275, 281, 277, 278, 282, 283, 279, 280, 285],
  Circuits: [272, 57, 58, 59, 60, 44, 46, 47, 49, 42, 56],
  Utility: [37, 38, 40, 41, 52, 261, 276, 268, 284, 286, 263, 264, 265, 266, 273, ...Array.from({ length: 16 }, (_, i) => 300 + i)],
};
const UI = {
  open: null, grid: [], gw: 2, tab: 'Building', at: null, book: false,
  isOpen() { return !!this.open; },
  show(kind) {
    this.open = kind; $('inv').classList.add('on'); document.exitPointerLock && document.exitPointerLock();
    INPUT.left = INPUT.right = false; for (const k in KEYS) KEYS[k] = false;
    this.render();
  },
  openInventory() { this.gw = 2; this.grid = new Array(4).fill(null); this.show(G.creative ? 'creative' : 'inv'); },
  openCraft(n) { this.gw = 3; this.grid = new Array(9).fill(null); this.show('craft'); },
  openFurnace(x, y, z) { this.at = [x, y, z]; const m = G.dim.metaAt(x, y, z) || {}; m.slots = m.slots || [null, null, null]; m.by = NET.on ? NET.me : 0; G.dim.setMeta(x, y, z, m); this.show('furnace'); },
  openChest(x, y, z) {
    const lid = G.dim.get(x, y, z); if (BLOCKS[lid].loot) { const items = STRUCT.lootFor(BLOCKS[lid].loot, x, y, z, G.dim.gen.seed); G.setBlock(G.dim, x, y, z, B.chest); G.dim.setMeta(x, y, z, { f: G.p ? (Math.abs(Math.sin(G.p.yaw)) > Math.abs(Math.cos(G.p.yaw)) ? (Math.sin(G.p.yaw) > 0 ? 0 : 1) : (Math.cos(G.p.yaw) > 0 ? 4 : 5)) : 4, items }); G.dim.touch(x, y, z); }
    this.at = [x, y, z]; const m = G.dim.metaAt(x, y, z) || {}; m.items = m.items || new Array(27).fill(null); G.dim.setMeta(x, y, z, m); AUD.chest(true); this.show('chest'); },
  openEnchant() { this.ench = null; this.show('enchant'); },
  close() {
    if (!this.open) return;
    // anything left in the crafting grid or on the cursor goes back to your inventory
    for (const s of this.grid) if (s) { const left = INV.add(s.id, s.n, s.data); if (left) ENTS.dropItem(G.p.x, G.p.y + 1.4, G.p.z, s.id, left, s.data); }
    this.grid = [];
    if (this.ench) { const left = INV.add(this.ench.id, this.ench.n, this.ench.data); this.ench = null; }
    if (INV.cursor) { const c = INV.cursor; const left = INV.add(c.id, c.n, c.data); if (left) ENTS.dropItem(G.p.x, G.p.y + 1.4, G.p.z, c.id, left, c.data); INV.cursor = null; }
    if (this.open === 'chest') AUD.chest(false);
    this.open = null; this.at = null; $('inv').classList.remove('on'); $('tip').style.display = 'none'; $('cursorItem').style.display = 'none';
    INV.ver++; G.lockPointer();
  },
  slotHTML(k, s, cls) {
    let inner = '';
    if (s) {
      const ic = iconCanvas(s.id), it = ITEMS[s.id], ench = s.data && s.data.ench && Object.keys(s.data.ench).length;
      inner = '<img src="' + ic.url + '" draggable="false"' + (ench ? ' class="glint"' : '') + '>' + (s.n > 1 ? '<b>' + s.n + '</b>' : '');
      if (it && it.dur && s.data && s.data.dmg) { const f = 1 - s.data.dmg / it.dur; inner += '<i class="dur"><i style="width:' + (f * 100) + '%;background:hsl(' + (f * 120) + ',90%,50%)"></i></i>'; }
    }
    return '<div class="slot ' + (cls || '') + '" data-k="' + k + '">' + inner + '</div>';
  },
  invRows() {
    let h = '<div class="sgrid">'; for (let i = 9; i < 36; i++) h += this.slotHTML('inv:' + i, INV.s[i]); h += '</div><div class="sgrid hb">';
    for (let i = 0; i < 9; i++) h += this.slotHTML('inv:' + i, INV.s[i]); return h + '</div>';
  },
  craftOut() { const r = findRecipe(this.grid.map(s => s ? s.id : 0), this.gw, this.gw); return r ? { id: r.out, n: r.n } : null; },
  render() {
    const k = this.open; if (!k) return;
    let h = '';
    if (k === 'inv' || k === 'craft') {
      const out = this.craftOut();
      h += '<div class="ptitle">' + (k === 'craft' ? 'Crafting Table' : 'Inventory') + '<button class="rbtn" data-act="book">📖 Recipes</button></div>';
      h += '<div class="craftrow"><div class="cgrid g' + this.gw + '">' + this.grid.map((s, i) => this.slotHTML('grid:' + i, s)).join('') + '</div><div class="arrow">➜</div>' + this.slotHTML('out', out, 'big') + '</div>';
      if (this.book) h += this.bookHTML();
      h += this.invRows();
    } else if (k === 'creative') {
      h += '<div class="ptitle">Creative<span class="tabs">' + Object.keys(CREATIVE_TABS).map(t => '<button class="tab ' + (t === this.tab ? 'on' : '') + '" data-tab="' + t + '">' + t + '</button>').join('') + '</span></div>';
      h += '<div class="sgrid cre">' + CREATIVE_TABS[this.tab].map(id => this.slotHTML('cre:' + id, { id, n: 1 })).join('') + '</div>';
      h += '<div class="dim small">Click an item to grab a stack. Drop items here to delete them.</div><div class="sgrid hb">' + Array.from({ length: 9 }, (_, i) => this.slotHTML('inv:' + i, INV.s[i])).join('') + '</div>';
    } else if (k === 'furnace') {
      const m = G.dim.metaAt(...this.at) || {}, sl = m.slots || [null, null, null], prog = (m.cook || 0) / 10, fuel = m.burnMax ? (m.burn || 0) / m.burnMax : 0;
      h += '<div class="ptitle">Furnace</div><div class="furn"><div class="fcol">' + this.slotHTML('fur:0', sl[0]) + '<div class="flame"><i style="height:' + (fuel * 100) + '%"></i></div>' + this.slotHTML('fur:1', sl[1]) + '</div><div class="farrow"><i style="width:' + (prog * 100) + '%"></i></div>' + this.slotHTML('fur:2', sl[2], 'big') + '</div>';
      h += '<div class="dim small" style="text-align:center">Top: what to cook · Bottom: fuel (coal, wood, planks, sticks)</div>' + this.invRows();
    } else if (k === 'chest') {
      const m = G.dim.metaAt(...this.at) || {}, it = m.items || [];
      h += '<div class="ptitle">Chest</div><div class="sgrid">' + Array.from({ length: 27 }, (_, i) => this.slotHTML('chest:' + i, it[i])).join('') + '</div><div class="ptitle sm">Inventory</div>' + this.invRows();
    } else if (k === 'enchant') {
      const s = this.ench, it = s && ITEMS[s.id], opts = [];
      if (it && it.tool) { const e = (s.data && s.data.ench) || {}; const add = (key, max) => { const lvl = (e[key] || 0) + 1; if (lvl <= max) opts.push({ key, lvl, cost: lvl * 3 + (key === 'kb' ? 1 : 0) }); }; if (it.tool !== 'sword') add('eff', 3); if (it.tool === 'sword' || it.tool === 'axe') { add('sharp', 3); add('kb', 2); } }
      h += '<div class="ptitle">Enchanting Table</div><div class="ench">' + this.slotHTML('ench', s, 'big') + '<div class="eopts">' + (s ? (opts.length ? opts.map(o => '<button class="eopt" data-ench="' + o.key + '"' + (G.p.lvl >= o.cost || G.creative ? '' : ' disabled') + '><span>' + ENCH_NAMES[o.key] + ' ' + ROMAN[o.lvl] + '</span><b>' + o.cost + ' levels</b></button>').join('') : '<div class="dim">This can\'t be enchanted any further.</div>') : '<div class="dim">Put a tool or sword here.<br>You have <b style="color:#9dff5a">' + G.p.lvl + '</b> levels.</div>') + '</div></div>' + this.invRows();
    }
    $('invBody').innerHTML = h;
    this.drawCursor();
  },
  bookHTML() {
    const seen = new Set(), list = [];
    for (const r of RECIPES) { if (seen.has(r.out)) continue; seen.add(r.out); const need = this.needOf(r); const fits = r.list ? r.list.length <= this.gw * this.gw : (r.pat.length <= this.gw && Math.max(...r.pat.map(s => s.length)) <= this.gw); if (!fits) continue; const have = need.every(([w, n]) => this.haveCount(w) >= n); list.push({ r, have }); }
    list.sort((a, b) => b.have - a.have);
    return '<div class="book">' + list.map(({ r, have }) => '<div class="bk ' + (have ? '' : 'no') + '" data-recipe="' + RECIPES.indexOf(r) + '" title="' + esc(nameOf(r.out)) + '"><img src="' + iconCanvas(r.out).url + '">' + (r.n > 1 ? '<b>' + r.n + '</b>' : '') + '</div>').join('') + '</div>';
  },
  needOf(r) { const m = new Map(); const add = (w) => m.set(w, (m.get(w) || 0) + 1); if (r.list) r.list.forEach(add); else for (const row of r.pat) for (const ch of row) if (ch !== ' ') add(r.key[ch]); return [...m.entries()]; },
  haveCount(w) { let n = 0; for (const s of INV.s) if (s && matches(w, s.id)) n += s.n; for (const s of this.grid) if (s && matches(w, s.id)) n += s.n; return n; },
  // fill the grid from your inventory for a recipe from the book
  fillRecipe(r) {
    for (const s of this.grid) if (s) INV.add(s.id, s.n, s.data); this.grid = this.grid.map(() => null);
    const need = this.needOf(r); if (!need.every(([w, n]) => this.haveCount(w) >= n)) { this.render(); return toast('You need more materials for ' + nameOf(r.out)); }
    const put = (i, w) => { for (let k = 0; k < 36; k++) { const s = INV.s[k]; if (s && matches(w, s.id)) { this.grid[i] = { id: s.id, n: 1, data: null }; s.n--; if (!s.n) INV.s[k] = null; return; } } };
    if (r.list) r.list.forEach((w, i) => put(i, w));
    else r.pat.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ' ') put(y * this.gw + x, r.key[ch]); }));
    INV.ver++; this.render();
  },
  // where a slot key points
  ref(k) {
    const [t, n] = k.split(':'), i = +n;
    if (t === 'inv') return { arr: INV.s, i };
    if (t === 'grid') return { arr: this.grid, i };
    if (t === 'fur') { const m = G.dim.metaAt(...this.at); return { arr: m.slots, i, fur: true }; }
    if (t === 'chest') { const m = G.dim.metaAt(...this.at); return { arr: m.items, i }; }
    return null;
  },
  click(k, btn, shift) {
    AUD.click(0.4);
    if (k === 'out') return this.takeCraft(shift);
    if (k === 'ench') { const c = INV.cursor; if (c && !(ITEMS[c.id] && ITEMS[c.id].tool) && !this.ench) return; const tmp = this.ench; this.ench = c; INV.cursor = tmp; return this.render(); }
    if (k.startsWith('cre:')) { const id = +k.slice(4); if (INV.cursor) INV.cursor = null; else INV.cursor = { id, n: shift ? 1 : stackOf(id), data: null }; return this.render(); }
    const r = this.ref(k); if (!r) return;
    const s = r.arr[r.i], c = INV.cursor;
    if (r.fur && r.i === 2) { if (s && (!c || (c.id === s.id && c.n + s.n <= stackOf(s.id)))) { if (c) c.n += s.n; else INV.cursor = s; r.arr[2] = null; } return this.after(); }
    if (shift && s) { this.quickMove(k, r); return this.after(); }
    if (btn === 2) {   // right click: split or drop one
      if (!c && s) { const h = Math.ceil(s.n / 2); INV.cursor = { id: s.id, n: h, data: s.data }; s.n -= h; if (!s.n) r.arr[r.i] = null; }
      else if (c && (!s || (s.id === c.id && !s.data && !c.data && s.n < stackOf(s.id)))) { if (s) s.n++; else r.arr[r.i] = { id: c.id, n: 1, data: c.data }; c.n--; if (!c.n) INV.cursor = null; }
      return this.after();
    }
    if (c && s && c.id === s.id && !c.data && !s.data) { const k2 = Math.min(c.n, stackOf(s.id) - s.n); s.n += k2; c.n -= k2; if (!c.n) INV.cursor = null; }
    else { r.arr[r.i] = c || null; INV.cursor = s || null; }
    this.after();
  },
  after() { INV.ver++; if (this.at && NET.on) { const m = G.dim.metaAt(...this.at); NET.sendMeta(G.dim.d, this.at.join(','), m); } this.render(); },
  quickMove(k, r) {
    const s = r.arr[r.i]; r.arr[r.i] = null;
    let target;
    if (k.startsWith('inv:')) {
      if (this.open === 'chest') target = G.dim.metaAt(...this.at).items;
      else if (this.open === 'furnace') { const m = G.dim.metaAt(...this.at); const slot = FUEL[s.id] && !SMELT[s.id] ? 1 : 0; if (!m.slots[slot]) { m.slots[slot] = s; return; } if (m.slots[slot].id === s.id) { const k2 = Math.min(s.n, stackOf(s.id) - m.slots[slot].n); m.slots[slot].n += k2; s.n -= k2; if (!s.n) return; } r.arr[r.i] = s; return; }
      else { const hot = r.i < 9; const rng2 = hot ? [9, 36] : [0, 9]; for (let i = rng2[0]; i < rng2[1] && s.n; i++) { const t = INV.s[i]; if (t && t.id === s.id && !t.data && !s.data && t.n < stackOf(t.id)) { const k2 = Math.min(s.n, stackOf(t.id) - t.n); t.n += k2; s.n -= k2; } } for (let i = rng2[0]; i < rng2[1] && s.n; i++) if (!INV.s[i]) { INV.s[i] = { id: s.id, n: s.n, data: s.data }; s.n = 0; } if (s.n) r.arr[r.i] = s; return; }
    } else target = INV.s;
    for (let i = 0; i < target.length && s.n; i++) { const t = target[i]; if (t && t.id === s.id && !t.data && !s.data && t.n < stackOf(t.id)) { const k2 = Math.min(s.n, stackOf(t.id) - t.n); t.n += k2; s.n -= k2; } }
    for (let i = 0; i < target.length && s.n; i++) if (!target[i]) { target[i] = { id: s.id, n: s.n, data: s.data }; s.n = 0; }
    if (s.n) r.arr[r.i] = s;
  },
  takeCraft(shift) {
    let times = shift ? 64 : 1, made = 0;
    while (times-- > 0) {
      const out = this.craftOut(); if (!out) break;
      const it = ITEMS[out.id], data = it && it.dur ? { dmg: 0 } : null;
      if (shift) { if (INV.add(out.id, out.n, data)) break; }
      else { const c = INV.cursor; if (c && (c.id !== out.id || c.data || c.n + out.n > stackOf(out.id))) break; if (c) c.n += out.n; else INV.cursor = { id: out.id, n: out.n, data }; }
      for (let i = 0; i < this.grid.length; i++) { const s = this.grid[i]; if (s) { s.n--; if (!s.n) this.grid[i] = null; } }
      made++;
    }
    if (made) AUD.craft();
    this.after();
  },
  enchant(key) {
    const s = this.ench; if (!s) return; s.data = s.data || {}; s.data.ench = s.data.ench || {};
    const lvl = (s.data.ench[key] || 0) + 1, cost = lvl * 3 + (key === 'kb' ? 1 : 0);
    if (!G.creative) { if (G.p.lvl < cost) return; G.p.lvl -= cost; G.p.xp = 0; }
    s.data.ench[key] = lvl; AUD.enchant(); FX.spark(G.p.x, G.p.y + 1.2, G.p.z, [0.75, 0.4, 1, 1], 20, 3, 0.12);
    toast('✨ ' + ENCH_NAMES[key] + ' ' + ROMAN[lvl] + ' on ' + nameOf(s.id));
    this.render();
  },
  drawCursor() {
    const c = INV.cursor, el = $('cursorItem');
    if (!c) { el.style.display = 'none'; return; }
    el.style.display = 'block'; el.innerHTML = '<img src="' + iconCanvas(c.id).url + '">' + (c.n > 1 ? '<b>' + c.n + '</b>' : '');
  },
};
// mouse handling for slots
document.addEventListener('mousedown', (e) => {
  if (!UI.open) return;
  const s = e.target.closest('.slot'); const b = e.target.closest('[data-act],[data-tab],[data-recipe],[data-ench]');
  if (b) { e.preventDefault(); if (b.dataset.act === 'book') { UI.book = !UI.book; UI.render(); } if (b.dataset.tab) { UI.tab = b.dataset.tab; UI.render(); } if (b.dataset.recipe) UI.fillRecipe(RECIPES[+b.dataset.recipe]); if (b.dataset.ench && !b.disabled) UI.enchant(b.dataset.ench); return; }
  if (s) { e.preventDefault(); UI.click(s.dataset.k, e.button, e.shiftKey); return; }
  if (e.target.id === 'inv' && INV.cursor && UI.open === 'creative') { INV.cursor = null; UI.render(); }
  else if (e.target.id === 'inv' && INV.cursor) { const c = INV.cursor; ENTS.dropItem(G.p.x, G.p.y + 1.4, G.p.z, c.id, c.n, c.data); INV.cursor = null; UI.render(); }
});
document.addEventListener('contextmenu', (e) => { if (UI.open || document.pointerLockElement) e.preventDefault(); });
document.addEventListener('mousemove', (e) => {
  const el = $('cursorItem'); el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px';
  if (!UI.open) return;
  const s = e.target.closest('.slot, .bk'); const tip = $('tip');
  let item = null;
  if (s && s.dataset.k) { const k = s.dataset.k; if (k === 'out') item = UI.craftOut(); else if (k === 'ench') item = UI.ench; else if (k.startsWith('cre:')) item = { id: +k.slice(4) }; else { const r = UI.ref(k); item = r && r.arr[r.i]; } }
  else if (s && s.dataset.recipe) { const r = RECIPES[+s.dataset.recipe]; item = { id: r.out, recipe: r }; }
  if (!item) { tip.style.display = 'none'; return; }
  let t = '<b>' + esc(nameOf(item.id)) + '</b>';
  const it = ITEMS[item.id];
  if (item.data && item.data.ench) for (const k in item.data.ench) t += '<div style="color:#c69cff">' + ENCH_NAMES[k] + ' ' + ROMAN[item.data.ench[k]] + '</div>';
  if (it && it.dur) t += '<div class="dim">Durability ' + (it.dur - ((item.data && item.data.dmg) || 0)) + ' / ' + it.dur + '</div>';
  if (it && it.food) t += '<div class="dim">Restores ' + it.food / 2 + ' 🍗</div>';
  if (item.recipe) t += '<div class="dim">Needs: ' + UI.needOf(item.recipe).map(([w, n]) => n + '× ' + ({ planks: 'Planks', leaves: 'Leaves', wool: 'Wool' }[w] || nameOf(w))).join(', ') + '</div>';
  tip.innerHTML = t; tip.style.display = 'block'; tip.style.left = (e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 10) + 'px';
});

/* ---------- furnaces keep cooking even when the screen is closed ---------- */
function tickFurnaces(dt) {
  for (const [k, m] of G.dim.meta) {
    if (!m.slots) continue;
    if (NET.on && m.by !== NET.me && !(m.by == null && NET.isAuth(G.dim.d))) continue;
    const [x, y, z] = k.split(',').map(Number), id = G.dim.get(x, y, z); if (id !== B.furnace && id !== B.furnace_lit) continue;
    const before = NET.on ? JSON.stringify(m.slots) : '';
    const [inp, fuel, out] = m.slots, res = inp && SMELT[inp.id];
    const canCook = res && (!out || (out.id === res && out.n < stackOf(res)));
    if ((m.burn || 0) <= 0 && canCook && fuel && FUEL[fuel.id]) { m.burn = m.burnMax = FUEL[fuel.id]; fuel.n--; if (!fuel.n) m.slots[1] = null; }
    if ((m.burn || 0) > 0) { m.burn -= dt; if (canCook) { m.cook = (m.cook || 0) + dt; if (m.cook >= 10) { m.cook = 0; inp.n--; if (!inp.n) m.slots[0] = null; if (out) out.n++; else m.slots[2] = { id: res, n: 1, data: null }; } } else m.cook = 0; }
    else m.cook = Math.max(0, (m.cook || 0) - dt * 2);
    const lit = (m.burn || 0) > 0;
    if (lit !== (id === B.furnace_lit)) { G.setBlock(G.dim, x, y, z, lit ? B.furnace_lit : B.furnace, true); G.dim.setMeta(x, y, z, m); }
    else if (NET.on && JSON.stringify(m.slots) !== before) NET.sendMeta(G.dim.d, k, m);
    if (lit && Math.random() < dt * 3) FX.puff(x + 0.5, y + 1.05, z + 0.5, 1, [0.5, 0.5, 0.5, 0.6], 0.3, 1, 0.25);
  }
  if (UI.open === 'furnace') { UI._ft = (UI._ft || 0) + dt; if (UI._ft > 0.25) { UI._ft = 0; UI.render(); } }
}

/* ---------- HUD ---------- */
const HUD = {
  ver: -1, last: {},
  init() {
    $('hotbar').innerHTML = Array.from({ length: 9 }, (_, i) => '<div class="hs" data-h="' + i + '"></div>').join('');
    $('hotbar').addEventListener('touchstart', (e) => { const h = e.target.closest('[data-h]'); if (h) { e.preventDefault(); INV.sel = +h.dataset.h; INV.ver++; } }, { passive: false });
  },
  update() {
    const p = G.p;
    if (INV.ver !== this.ver) {
      this.ver = INV.ver;
      [...$('hotbar').children].forEach((el, i) => { const s = INV.s[i], it = s && ITEMS[s.id]; el.className = 'hs' + (i === INV.sel ? ' sel' : ''); el.innerHTML = s ? '<img src="' + iconCanvas(s.id).url + '"' + (s.data && s.data.ench && Object.keys(s.data.ench).length ? ' class="glint"' : '') + '>' + (s.n > 1 ? '<b>' + s.n + '</b>' : '') + (it && it.dur && s.data && s.data.dmg ? '<i class="dur"><i style="width:' + ((1 - s.data.dmg / it.dur) * 100) + '%;background:hsl(' + ((1 - s.data.dmg / it.dur) * 120) + ',90%,50%)"></i></i>' : '') : ''; });
      const h = INV.held(); if (h && h.id !== this.lastHeld) { const el = $('heldName'); el.textContent = nameOf(h.id); el.classList.remove('fade'); void el.offsetWidth; el.classList.add('fade'); } this.lastHeld = h && h.id;
    }
    const surv = !G.creative;
    $('bars').style.display = surv ? '' : 'none';
    const hp = Math.max(0, Math.ceil(p.hp)), food = Math.ceil(p.food);
    if (hp !== this.last.hp || p.hurtT > 0) { this.last.hp = hp; $('hearts').innerHTML = Array.from({ length: 10 }, (_, i) => '<i class="' + (hp >= (i + 1) * 2 ? 'f' : hp === i * 2 + 1 ? 'h' : 'e') + (p.hurtT > 0.3 ? ' hit' : '') + '"></i>').join(''); }
    if (food !== this.last.food) { this.last.food = food; $('food').innerHTML = Array.from({ length: 10 }, (_, i) => '<i class="' + (food >= (i + 1) * 2 ? 'f' : food === i * 2 + 1 ? 'h' : 'e') + '"></i>').join(''); }
    const air = Math.ceil(p.air); if (air !== this.last.air) { this.last.air = air; $('air').innerHTML = p.air < 10 ? Array.from({ length: 10 }, (_, i) => '<i class="' + (air > i ? 'f' : 'e') + '"></i>').join('') : ''; }
    const need = xpNeed(p.lvl); $('xpfill').style.width = (p.xp / need * 100) + '%'; $('xplvl').textContent = p.lvl > 0 ? p.lvl : ''; $('xpbar').style.display = surv ? '' : 'none';
    const w = BOSS.wyrm; $('boss').style.display = w && G.dim.d === DIM_VOID ? 'block' : 'none'; if (w) $('bossfill').style.width = (w.hp / w.max * 100) + '%';
    $('dmg').style.opacity = p.hurtT > 0 ? p.hurtT * 1.2 : 0;
    $('water').style.opacity = p.headLiquid === B.water ? 0.45 : p.headLiquid === B.lava ? 0.85 : 0; $('water').style.background = p.headLiquid === B.lava ? 'rgba(255,90,20,.8)' : 'rgba(30,70,200,.5)';
    $('portalfx').style.opacity = Math.min(0.8, p.portalT / 2.5);
  },
};
function xpNeed(l) { return l < 16 ? 2 * l + 7 : l < 31 ? 5 * l - 38 : 9 * l - 158; }
function toast(t, sec) { const el = document.createElement('div'); el.className = 'msg'; el.textContent = t; $('msgs').appendChild(el); setTimeout(() => el.classList.add('out'), (sec || 3.5) * 1000); setTimeout(() => el.remove(), (sec || 3.5) * 1000 + 600); while ($('msgs').children.length > 5) $('msgs').firstChild.remove(); }
