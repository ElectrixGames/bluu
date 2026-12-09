/* ============================================================
   HUD, PANELS, LABELS and the main loop
   ============================================================ */
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => el.style.opacity = 0, 3000); }
function showBanner(big, small, col, ms) { const el = $('banner'); el.innerHTML = `<b style="color:${col || '#fff'}">${esc(big)}</b>${small ? '<small>' + esc(small) + '</small>' : ''}`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(showBanner.h); showBanner.h = setTimeout(() => el.classList.remove('on'), ms || 2500); }
function bigPop(t, col) { const d = document.createElement('div'); d.className = 'bigPop'; d.textContent = t; d.style.color = col || '#fff'; $('pops').appendChild(d); setTimeout(() => d.remove(), 1600); }
function popAt(p, t, col) { const s = GL.proj(p.x, p.y + 0.8, p.z); if (!s) return; const d = document.createElement('div'); d.className = 'popAt'; d.textContent = t; d.style.color = col; d.style.left = s[0] + 'px'; d.style.top = s[1] + 'px'; $('pops').appendChild(d); setTimeout(() => d.remove(), 1300); }
function addChat(m) {
  const log = $('chatLog'), d = document.createElement('div');
  if (m.sys) { d.textContent = m.text; d.style.color = m.col || '#ffd24a'; } else d.innerHTML = '<b>' + esc(m.name) + (m.dev ? ' 🛠' : '') + ':</b> ' + esc(m.text);
  log.appendChild(d); while (log.children.length > 8) log.firstChild.remove(); setTimeout(() => { d.style.opacity = 0.0; }, 14000);
}
function flexBanner(m) {
  const d = RM.describe(m.g, m.b), el = document.createElement('div'); el.className = 'flexMsg';
  el.innerHTML = `🌍 <span style="color:#9fe0ff">${esc(m.name)}</span> just found <span style="color:${RM.TIERS[d.tier]}">${esc(d.name)}</span> · ${RM.odds(d.total)} ${d.layer.hidden ? '· ???' : '· Layer ' + d.layer.n}`;
  el.style.borderColor = RM.TIERS[d.tier]; $('flex').appendChild(el); setTimeout(() => el.remove(), 11500); SFX.play('flex');
}

/* ---------- HUD ---------- */
const TIER_EMOJI = { Common: '⚪', Rare: '🔵', Epic: '🟣', Celestial: '🟡', Abyssal: '🌌', Secret: '✦' };
function renderHUD() {
  const P = G.prof; if (!P) return;
  $('hCoins').textContent = RM.fmt(P.coins); $('hMined').textContent = RM.fmt(P.mined);
  $('pickName').textContent = RM.PICKAXES[P.pick].name.replace(' Pickaxe', '');
  const cap = RM.POUCHES[P.pouch].cap; $('pouchN').textContent = P.items.length + '/' + cap; $('slot2').classList.toggle('full', P.items.length >= cap);
  $('lLuck').textContent = '🍀 x' + fmtMult(luckNow()); $('lMut').textContent = '✨ x' + fmtMult(mutNow());
}
const fmtMult = (v) => v >= 100 ? RM.fmt(v) : (Math.round(v * 100) / 100).toString();
const fmtT = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
let hudT = 0;
function hudTick(dt) {
  const P = G.prof; if (!P) return;
  for (const k in P.pot) P.pot[k] = Math.max(0, P.pot[k] - dt);   // shown counting down (the server keeps the real timers)
  hudT -= dt; if (hudT > 0) return; hudT = 0.25;
  renderHUD();
  $('pots').innerHTML = Object.entries(P.pot).filter(([, v]) => v > 0).map(([k, v]) => `<div class="pot" style="background:${RM.POTIONS[k].col}33;border-color:${RM.POTIONS[k].col}">🧪 ${RM.POTIONS[k].name} ${fmtT(v)}</div>`).join('');
  // events, server boost, layers growing back
  const chips = [];
  if (G.ev) { const E = RM.EVENTS[G.ev.k], left = G.ev.t - (performance.now() - G.evAt) / 1000; chips.push(`<div class="evChip" style="background:${E.col};color:#111">⚡ ${E.name} · ${fmtT(left)}</div>`); }
  if (boostLeft() > 0) chips.push(`<div class="evChip" style="background:#3ddc84;color:#111">🍀 Server Luck x2 · ${fmtT(boostLeft())}</div>`);
  for (const [li, at] of G.regenSoon) { const s = (at - performance.now()) / 1000; if (s > 0) chips.push(`<div class="evChip glass">⛏️ Layer ${RM.LAYERS[li].n} grows back in ${Math.ceil(s)}s</div>`); }
  $('evBar').innerHTML = chips.join('');
  // depth meter
  const me = G.me, row = Math.floor(-me.y), surface = me.y > -0.5;
  const l = surface ? null : RM.LAYERS[RM.rowLayer[Math.min(ROWS - 1, row)]];
  const f = surface ? 0 : Math.min(1, row / ROWS); $('depthMe').style.top = (f * 100) + '%';
  const lbl = $('depthLbl'); lbl.style.top = (f * 100) + '%'; $('depthLbl').style.position = 'absolute';
  lbl.innerHTML = surface ? 'SURFACE<small>The hub</small>' : (l.hidden ? 'LAYER ???<small>???</small>' : 'LAYER ' + l.n + '<small>' + esc(l.name) + (l.i > MINE.maxLayer ? ' · 🔒 Rebirth ' + (l.n - 22) : '') + '</small>');
  $('depth').style.height = $('depthBar').offsetHeight + 'px';
}
function renderPlayerList() {
  const rows = [{ id: G.myId, name: G.name, me: true }, ...[...G.others.values()].map(o => ({ id: o.id, name: o.name, dev: o.dev }))];
  $('plBody').innerHTML = rows.map(r => {
    const s = r.me && G.prof ? { coins: G.prof.coins, mined: G.prof.mined, rarest: G.prof.rarest ? [G.prof.rarest.g, G.prof.rarest.b] : null, reb: G.prof.reb } : G.ls.get(r.id) || {};
    const rd = s.rarest ? RM.describe(s.rarest[0], s.rarest[1]) : null;
    return `<tr class="${r.me ? 'me' : ''}"><td>${s.reb ? '<span style="color:#d8b8ff">[' + s.reb + ']</span> ' : ''}${esc(r.name)}${r.dev ? ' 🛠' : ''}</td><td>${RM.fmt(s.coins || 0)}</td><td>${RM.fmt(s.mined || 0)}</td><td style="color:${rd ? RM.TIERS[rd.tier] : '#888'}">${rd ? RM.fmt(rd.total) : '-'}</td></tr>`;
  }).join('');
}
function updateAutoBtn() { $('autoBtn').classList.toggle('on', G.autoMine); }
$('autoBtn').onclick = () => { G.autoMine = !G.autoMine; updateAutoBtn(); SFX.play('click'); };
$('slot2').onclick = () => togglePanel('pouch');
$('slot1').onclick = () => { G.autoMine = false; updateAutoBtn(); };
document.querySelectorAll('.sb').forEach(b => b.onclick = () => togglePanel(b.dataset.p));
$('prompt').onclick = () => { if (G.prompt) openPanel(G.prompt.id); };

/* ---------- labels that float in the world ---------- */
const pool = { rv: [], tag: [], hit: null, board: [] };
function getEl(list, i, cls) { let el = list[i]; if (!el) { el = list[i] = document.createElement('div'); el.className = cls; $('labels').appendChild(el); } el.style.display = ''; return el; }
function labels() {
  let n = 0; const now = performance.now() / 1000;
  for (const r of G.reveals) {
    const p = GL.proj(r.x, r.y + 0.75, r.z); if (!p || p[2] > 40) continue; const el = getEl(pool.rv, n++, 'rv');
    const html = `<div class="tier t-${r.d.tier}${r.d.total >= 1e6 ? ' mega' : ''}" style="color:${RM.TIERS[r.d.tier]}">${TIER_EMOJI[r.d.tier]} ${r.d.tier}</div><div class="nm" style="text-shadow:0 0 10px ${r.d.gem.col},0 2px 3px #000">${esc(r.d.name)}</div><div class="od">${RM.odds(r.d.total)}</div>${r.mine ? '' : '<div class="by">' + esc((G.others.get(r.by) || {}).name || '') + '</div>'}`;
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
    const a = now - r.t0, sc = Math.max(0.55, Math.min(1.25, 7 / p[2])) * Math.min(1, a * 5);
    el.style.opacity = Math.min(1, (r.life - a) * 2); el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%) scale(${sc})`;
  }
  for (let i = n; i < pool.rv.length; i++) pool.rv[i].style.display = 'none';
  // name tags
  n = 0;
  for (const o of G.others.values()) {
    if (!o.buf.length) continue; const p = GL.proj(o.x, o.y + 2.25 + (o.tro && o.tro.length ? 0.5 : 0), o.z); if (!p || p[2] > 45) continue;
    const el = getEl(pool.tag, n++, 'ntag'); const html = esc(o.name) + (o.dev ? ' 🛠' : '') + (o.reb ? `<small>🌌 Rebirth ${o.reb}</small>` : '');
    if (el._h !== html) { el.innerHTML = html; el._h = html; } el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%) scale(${Math.max(0.6, Math.min(1.1, 10 / p[2]))})`;
  }
  for (let i = n; i < pool.tag.length; i++) pool.tag[i].style.display = 'none';
  // hits left on the block you're aiming at
  if (!pool.hit) { pool.hit = document.createElement('div'); pool.hit.className = 'hits'; $('labels').appendChild(pool.hit); }
  const tg = G.target, P = G.prof;
  if (tg && tg.kind === 1 && !tg.far && P && !Cut.on) {
    const li = RM.rowLayer[tg.row], hp = MINE.dmg.has(tg.i) ? MINE.dmg.get(tg.i) : RM.blockHP(li), c = cellCenter(tg.i);
    const p = GL.proj(c.x + tg.n[0] * 0.55, c.y + tg.n[1] * 0.55 + 0.1, c.z + tg.n[2] * 0.55);
    if (p) { pool.hit.style.display = ''; const locked = li > MINE.maxLayer; pool.hit.textContent = locked ? '🔒' : String(Math.ceil(hp / RM.PICKAXES[P.pick].dmg)); pool.hit.style.color = locked ? '#ff4d4d' : '#fff'; pool.hit.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`; } else pool.hit.style.display = 'none';
  } else pool.hit.style.display = 'none';
  // leaderboards on the surface
  HUB.boards.forEach((b, i) => {
    const el = getEl(pool.board, i, 'board'); const a = GL.proj(b.x - 4.8, b.y + 4, b.z), c = GL.proj(b.x + 4.8, b.y + 4, b.z);
    if (!a || !c || G.me.y < -3 || a[2] > 70 || c[0] < a[0]) { el.style.display = 'none'; return; }
    const top = G.top && G.top[b.id] || [];
    const rows = top.length ? top.map((r, k) => b.id === 'rarest' ? (() => { const d = RM.describe(r[1], r[2]); return `<div><span>#${k + 1}</span><b>${esc(r[0])}</b><span style="color:${RM.TIERS[d.tier]}">${RM.fmt(d.total)}</span></div>`; })() : `<div><span>#${k + 1}</span><b>${esc(r[0])}</b><span>${RM.fmt(r[1])}</span></div>`).join('') : '<div class="empty">Log in on Bluu and be the first!</div>';
    const html = `<h3>${b.label}</h3>${rows}`; if (el._h !== html) { el.innerHTML = html; el._h = html; }
    const s = (c[0] - a[0]) / 400; el.style.transform = `translate(${a[0]}px,${a[1]}px) scale(${s})`;
  });
  // the "E" prompt at stalls and in the elevator room
  let pr = null; const me = G.me;
  if (me.y > -1) { for (const s of HUB.stalls) if (Math.hypot(me.x - s.x, me.z - s.z) < 4.6) pr = s; }
  else { const cx = Math.floor(me.x - X0), cz = Math.floor(me.z - Z0); if (RM.isShaft(cx, cz)) pr = { id: 'elevator', label: 'Elevator', icon: '🛗' }; }
  G.prompt = pr; $('prompt').classList.toggle('hide', !pr || !!G.panel); if (pr) $('promptTxt').textContent = pr.icon + ' ' + pr.label;
}

/* ---------- panels ---------- */
const TITLES = { pouch: '🎒 Gem Pouch', index: '📖 Gem Index', elevator: '🛗 Elevator', shop: '🛒 Bluu Shop', settings: '⚙️ Settings', sell: '💰 Sell Stall', forge: '⚒️ Pickaxe & Pouch Forge', potion: '🧪 Potion Altar', gauntlet: '🧤 Relic Gauntlet Altar', rebirth: '🌌 Rebirth Shrine' };
let IDX_LAYER = 0, POUCH_TAB = 'gems';
function openPanel(id) { G.panel = id; $('panel').classList.remove('hide'); $('panelTitle').textContent = TITLES[id]; SFX.play('open'); G.mouse.down = false; if (G.shiftLock) setShiftLock(false); refreshPanel(); }
function closePanel() { G.panel = null; $('panel').classList.add('hide'); }
function togglePanel(id) { if (G.panel === id) closePanel(); else openPanel(id); }
$('panelX').onclick = closePanel; $('panel').addEventListener('pointerdown', (e) => { if (e.target.id === 'panel') closePanel(); });
const nearStall = (id) => HUB.stalls.some(s => s.id === id && Math.hypot(G.me.x - s.x, G.me.z - s.z) < 6) && G.me.y > -1;
function refreshPanel() {
  const id = G.panel, P = G.prof, B = $('panelBody'); if (!id || !P) return;
  const keep = B.scrollTop; let h = '';
  const coinTxt = (n) => `<span style="display:inline-flex;gap:5px;align-items:center"><i class="coinI" style="width:14px;height:14px"></i>${RM.fmt(n)}</span>`;
  if (id === 'pouch') {
    const cap = RM.POUCHES[P.pouch].cap, items = P.items.map(it => ({ it, d: RM.describe(it.g, it.b) })).sort((a, b) => b.d.total - a.d.total);
    h += `<div class="tabs"><button class="${POUCH_TAB === 'gems' ? 'on' : ''}" onclick="POUCH_TAB='gems';refreshPanel()">Gems (${P.items.length}/${cap})</button><button class="${POUCH_TAB === 'pots' ? 'on' : ''}" onclick="POUCH_TAB='pots';refreshPanel()">Potions</button></div>`;
    if (POUCH_TAB === 'pots') h += potionCards(false);
    else {
      const slots = P.passes.trophy ? 3 : 1;
      h += `<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;flex-wrap:wrap"><div style="flex:1;color:var(--dim);font-size:13px">🔒 Locked gems never get sold. ⭐ Trophies float above your head (${P.trophies.length}/${slots} slots).</div>${nearStall('sell') ? `<button class="btn gold sm" onclick="send({t:'sell'})">Sell all unlocked</button>` : '<span style="color:var(--dim);font-size:12px">Sell at the Sell Stall on the surface</span>'}</div>`;
      if (!items.length) h += '<div style="text-align:center;color:var(--dim);padding:30px">Your pouch is empty. Go mine some blocks!</div>';
      h += '<div class="grid">' + items.slice(0, 240).map(({ it, d }) => { const tro = P.trophies.includes(it.u); return `<div class="card" style="border-color:${tro ? '#ffd24a' : 'transparent'}">${it.lk ? '<span class="lk">🔒</span>' : ''}${tro ? '<span class="tro">⭐</span>' : ''}${gemSVG(it.g, true, 52)}<div class="tier" style="color:${RM.TIERS[d.tier]}">${d.tier}</div><div class="nm">${esc(d.name)}</div><div class="od">${RM.odds(d.total)}</div><div class="od">${coinTxt(RM.valueOf(it.g, it.b, 1 + 0.25 * P.reb))}</div><div class="row"><button class="${it.lk ? 'on' : ''}" title="Lock" onclick="send({t:'lock',u:${it.u}})">🔒</button><button class="${tro ? 'on' : ''}" title="Trophy" onclick="send({t:'trophy',u:${it.u}})">⭐</button><button title="Delete" ${it.lk ? 'disabled style="opacity:.3"' : ''} onclick="send({t:'del',u:${it.u}})">🗑</button></div></div>`; }).join('') + '</div>';
      if (items.length > 240) h += `<div style="text-align:center;color:var(--dim);margin-top:10px">…and ${items.length - 240} more</div>`;
    }
  } else if (id === 'index') {
    const disc = (g) => P.index[g.id] != null, hiddenSeen = RM.LAYERS[RM.HIDDEN].gems.some(disc);
    h += `<div style="color:var(--dim);font-size:13px;margin-bottom:10px">Find every gem in a layer for a permanent <b style="color:#ffd24a">+10% luck</b>. Layers complete: <b style="color:#fff">${P.done.length}</b></div><div class="layers">` +
      RM.LAYERS.map(l => (l.hidden && !hiddenSeen) ? `<button class="${IDX_LAYER === l.i ? 'on' : ''}" onclick="IDX_LAYER=${l.i};refreshPanel()">???</button>` : `<button class="${IDX_LAYER === l.i ? 'on' : ''} ${P.done.includes(l.i) ? 'done' : ''}" onclick="IDX_LAYER=${l.i};refreshPanel()" style="${l.abyssal ? 'color:#d8b8ff' : ''}">${l.n}</button>`).join('') + '</div>';
    const l = RM.LAYERS[IDX_LAYER], hidden = l.hidden && !hiddenSeen;
    h += `<div class="big" style="background:linear-gradient(90deg,${l.col2}55,transparent)"><div class="ic">${gemSVG(l.gems[4].id, disc(l.gems[4]), 60)}</div><div class="info"><b>${hidden ? 'Layer ???' : 'Layer ' + l.n + ' • ' + esc(l.name)}</b><span>${hidden ? 'Nobody knows what is down here.' : l.gems.filter(disc).length + ' of 5 found' + (P.done.includes(l.i) ? ' · ✅ complete (+10% luck)' : '') + (l.abyssal ? ' · Abyssal layer (Rebirth ' + (l.n - 22) + ')' : '')}</span></div></div><div class="grid">`;
    h += l.gems.map(g => { const k = disc(g), d = k ? RM.describe(g.id, P.index[g.id]) : null; return `<div class="card">${gemSVG(g.id, k, 64, true)}<div class="nm">${k ? esc(g.name) : '???'}</div><div class="od">${hidden && !k ? '1 in ???' : RM.odds(g.odds)}</div>${k ? `<div class="tier" style="color:${RM.TIERS[d.tier]}">Best: ${esc(d.muts.length ? d.muts.join(' ') : 'Normal')}</div><div class="od">${RM.odds(d.total)}</div>` : '<div class="od" style="opacity:.5">Not found yet</div>'}</div>`; }).join('') + '</div>';
  } else if (id === 'elevator') {
    const rift = G.ev && G.ev.k === 'rift';
    h += `<div style="color:var(--dim);font-size:13px;margin-bottom:10px">Reach a layer by digging down to unlock its elevator stop. Use the elevator anytime, or stand in the elevator shaft in the mine.</div>`;
    h += `<div class="elev"><div class="sw" style="background:#62c063"></div><b>Surface</b><button class="btn sm green" onclick="send({t:'surface'});closePanel()">Go</button></div>`;
    for (const l of RM.LAYERS) {
      if (l.hidden) continue; const ok = l.i <= P.deepest || (rift && l.i === 21), locked = l.i > MINE.maxLayer;
      h += `<div class="elev" style="${rift && l.i === 21 ? 'box-shadow:inset 0 0 0 2px #ff3b3b' : ''}"><div class="sw" style="background:linear-gradient(135deg,${l.col},${l.col2})"></div><b>Layer ${l.n} • ${esc(l.name)}</b>${locked ? `<span>🔒 Rebirth ${l.n - 22}</span>` : ok ? `<button class="btn sm ${rift && l.i === 21 ? 'red' : ''}" onclick="send({t:'elevator',li:${l.i}});closePanel()">Go</button>` : '<span>Dig here to unlock</span>'}</div>`;
    }
  } else if (id === 'shop') {
    h += `<div style="color:var(--dim);font-size:13px;margin-bottom:12px">Everything here is bought with coins you earn in the mine.</div><div class="sec">Passes (forever)</div><div class="grid">` +
      Object.entries(RM.PASSES).map(([k, T]) => `<div class="card ${P.passes[k] ? 'eq' : ''}"><div style="font-size:34px">${T.icon}</div><div class="nm">${T.name}</div><div class="od">${T.desc}</div>${P.passes[k] ? '<button class="btn sm green" disabled>Owned</button>' : `<button class="btn sm gold" onclick="send({t:'pass',id:'${k}'})">${coinTxt(T.cost)}</button>`}</div>`).join('') + '</div><div class="sec">Boosts</div><div class="grid">' +
      Object.entries(RM.PRODUCTS).map(([k, T]) => `<div class="card"><div style="font-size:34px">${T.icon}</div><div class="nm">${T.name}</div><div class="od">${T.desc}</div><button class="btn sm gold" onclick="send({t:'product',id:'${k}'})">${coinTxt(T.cost)}</button></div>`).join('') + '</div>';
  } else if (id === 'settings') {
    const sel = (name, val, opts) => `<select onchange="setSet('${name}',this.value)">${opts.map(o => `<option ${o === val ? 'selected' : ''} value="${o}">${o === 'none' ? 'Off' : o}</option>`).join('')}</select>`;
    h += `<div class="opt"><div>Auto-Delete<div style="color:var(--dim);font-size:12px">Gems at or below this tier are thrown away (they still count in your Index)</div></div>${sel('autoDel', P.set.autoDel, ['none', 'Common', 'Rare', 'Epic'])}</div>`;
    h += `<div class="opt"><div>Instant Auto-Sell<div style="color:var(--dim);font-size:12px">${P.passes.autosell ? 'Sell gems below your keep tier the moment you mine them' : 'Needs the Instant Auto-Sell pass from the Shop'}</div></div><button class="tg ${P.set.autoSell ? 'on' : ''}" ${P.passes.autosell ? '' : 'disabled style="opacity:.4"'} onclick="setSet('autoSell',${!P.set.autoSell})"></button></div>`;
    h += `<div class="opt"><div>Keep tier<div style="color:var(--dim);font-size:12px">Auto-Sell keeps this tier and rarer</div></div>${sel('keep', P.set.keep, RM.TIER_ORDER)}</div>`;
    h += `<div class="opt"><div>Sound</div><input type="range" min="0" max="1" step="0.05" value="${G.settings.sfx}" oninput="G.settings.sfx=+this.value;SFX.vol=+this.value;if(SFX.master)SFX.master.gain.value=+this.value;store.set('runemines.settings',G.settings)"></div>`;
    h += `<div class="opt"><div>Camera speed</div><input type="range" min="0.3" max="2.5" step="0.1" value="${G.settings.sens}" oninput="G.settings.sens=+this.value;store.set('runemines.settings',G.settings)"></div>`;
    h += `<div class="opt"><div>Auto-jump up 1-block steps</div><button class="tg ${G.settings.autoJump ? 'on' : ''}" onclick="G.settings.autoJump=!G.settings.autoJump;store.set('runemines.settings',G.settings);refreshPanel()"></button></div>`;
    h += `<div class="sec">Controls</div><div style="font-size:13px;color:var(--dim);line-height:1.7">WASD move · Space jump · Hold left click on a block to mine · Right-drag to turn the camera · Scroll to zoom · Shift for Shift Lock · R auto-mine · E use stalls · B pouch · I index · L elevator · P shop · Tab player list · Enter chat</div>`;
    if (G.guest) h += `<div style="margin-top:14px;padding:12px;border-radius:10px;background:rgba(255,210,74,.12);font-size:13px">You're playing as a guest, so your progress is saved in this browser only. Log in on Bluu to save it to your account and show up on the leaderboards.</div>`;
  } else if (id === 'sell') {
    const groups = {}; for (const it of P.items) { if (it.lk || P.trophies.includes(it.u)) continue; const d = RM.describe(it.g, it.b); (groups[d.tier] = groups[d.tier] || []).push(it); }
    const all = Object.values(groups).flat(), val = (list) => list.reduce((s, it) => s + RM.valueOf(it.g, it.b, 1 + 0.25 * P.reb), 0);
    h += `<div class="big"><div class="ic">💰</div><div class="info"><b>${all.length} unlocked gem${all.length === 1 ? '' : 's'} · worth ${RM.fmt(val(all))} coins</b><span>Locked gems and trophies are never sold.${P.reb ? ' Rebirth bonus: +' + (P.reb * 25) + '% coins.' : ''}</span></div><button class="btn gold" ${all.length ? '' : 'disabled'} onclick="send({t:'sell'})">Sell all</button></div>`;
    h += RM.TIER_ORDER.filter(t => groups[t]).map(t => `<div class="elev"><div class="sw" style="background:${RM.TIERS[t]}"></div><b>${t} · ${groups[t].length}</b><span>${RM.fmt(val(groups[t]))} coins</span><button class="btn sm gold" onclick='send({t:"sell",u:${JSON.stringify(groups[t].map(i => i.u))}})'>Sell</button></div>`).join('');
  } else if (id === 'forge') {
    const cur = RM.PICKAXES[P.pick], nx = RM.PICKAXES[P.pick + 1], pc = RM.POUCHES[P.pouch], pn = RM.POUCHES[P.pouch + 1];
    h += `<div class="big"><div class="ic">⛏️</div><div class="info"><b style="color:${cur.col}">${cur.name}</b><span>${cur.dmg} damage · ${cur.spd} swings/s</span>${nx ? `<br><span>Next: <b style="display:inline;color:${nx.col}">${nx.name}</b> · ${nx.dmg} damage · ${nx.spd} swings/s</span>` : '<br><span>Maxed out!</span>'}</div>${nx ? `<button class="btn gold" ${P.coins >= nx.cost ? '' : 'disabled'} onclick="send({t:'pick'})">${coinTxt(nx.cost)}</button>` : ''}</div>`;
    h += `<div class="big"><div class="ic">🎒</div><div class="info"><b>Gem Pouch · ${pc.cap} gems</b>${pn ? `<span>Next: holds ${pn.cap} gems</span>` : '<span>Maxed out!</span>'}</div>${pn ? `<button class="btn gold" ${P.coins >= pn.cost ? '' : 'disabled'} onclick="send({t:'pouch'})">${coinTxt(pn.cost)}</button>` : ''}</div>`;
    h += '<div class="sec">All pickaxes</div><div class="grid">' + RM.PICKAXES.map((p, i) => `<div class="card ${i === P.pick ? 'eq' : ''}" style="opacity:${i <= P.pick + 1 ? 1 : 0.5}"><div style="font-size:26px;filter:drop-shadow(0 0 6px ${p.col})">⛏️</div><div class="nm" style="color:${p.col}">${p.name}</div><div class="od">${p.dmg} dmg · ${p.spd}/s</div><div class="od">${i === 0 ? 'Free' : RM.fmt(p.cost) + ' coins'}</div></div>`).join('') + '</div>';
  } else if (id === 'potion') {
    h += `<div style="color:var(--dim);font-size:13px;margin-bottom:10px">Luck potions don't stack with each other: the strongest one counts. Timers only run while you play.</div>` + potionCards(true);
  } else if (id === 'gauntlet') {
    h += `<div style="color:var(--dim);font-size:13px;margin-bottom:10px">Sacrifice unlocked gems from a layer plus coins to forge a permanent gauntlet. You wear one at a time on your arm.</div>`;
    h += RM.GAUNTLETS.map(g => {
      const own = P.gaunt.own.includes(g.id), eq = P.gaunt.eq === g.id, have = P.items.filter(i => RM.GEMS[i.g].layer === g.layer && !i.lk && !P.trophies.includes(i.u)).length, L = RM.LAYERS[g.layer];
      return `<div class="big" style="${eq ? 'box-shadow:inset 0 0 0 2px #3ddc84' : ''}"><div class="ic" style="filter:drop-shadow(0 0 10px ${g.col})">🧤</div><div class="info"><b style="color:${g.col}">${g.name}</b><span>+${Math.round(g.luck * 100)}% luck · +${Math.round(g.speed * 100)}% mining speed · +${Math.round(g.mut * 100)}% mutation chance</span><br><span>Needs ${g.need} gems from Layer ${L.n} (${esc(L.name)}): <b style="display:inline;color:${have >= g.need ? '#3ddc84' : '#ff8a8a'}">${have}/${g.need}</b> · ${RM.fmt(g.coins)} coins</span></div>${own ? (eq ? `<button class="btn sm ghost" onclick="send({t:'equipG',id:null})">Unequip</button>` : `<button class="btn sm green" onclick="send({t:'equipG',id:'${g.id}'})">Equip</button>`) : `<button class="btn sm purple" ${have >= g.need && P.coins >= g.coins ? '' : 'disabled'} onclick="send({t:'craft',id:'${g.id}'})">Forge</button>`}</div>`;
    }).join('');
  } else if (id === 'rebirth') {
    const cost = RM.rebirthCost(P.reb), next = RM.LAYERS.find(l => l.abyssal && l.n - 22 === P.reb + 1), k = Math.min(1, P.coins / cost);
    h += `<div class="big" style="background:linear-gradient(90deg,rgba(180,92,255,.25),transparent)"><div class="ic">🌌</div><div class="info"><b>Rebirth ${P.reb + 1}</b><span>Costs ${RM.fmt(cost)} coins · you have ${RM.fmt(P.coins)}</span><div style="height:10px;border-radius:9px;background:rgba(255,255,255,.12);margin-top:8px;overflow:hidden"><i style="display:block;height:100%;width:${k * 100}%;background:linear-gradient(90deg,#8a3ee0,#ff3df0)"></i></div></div><button class="btn purple" ${P.coins >= cost ? '' : 'disabled'} onclick="if(confirmReb())send({t:'rebirth'})">Rebirth</button></div>`;
    h += `<div class="sec">You get</div><div style="font-size:14px;line-height:1.8">🍀 +50% base luck forever (now x${1 + 0.5 * P.reb} → x${1 + 0.5 * (P.reb + 1)})<br>💰 +25% coins from selling<br>${next ? '🌌 Unlocks <b style="color:#d8b8ff">Layer ' + next.n + ' • ' + esc(next.name) + '</b>' : '🌌 Every abyssal layer is already open'}</div>`;
    h += `<div class="sec">You keep</div><div style="font-size:14px;line-height:1.8">📖 Your Gem Index · 🧤 Relic Gauntlets · 🎫 Passes · 🧪 Potions · 🛗 Elevator stops · 💎 Gems worth 1 in 1B or more and Secret gems</div>`;
    h += `<div class="sec">You lose</div><div style="font-size:14px;line-height:1.8;color:var(--dim)">Coins, your pickaxe and pouch upgrades, and every other gem.</div>`;
  }
  B.innerHTML = h; B.scrollTop = keep;
}
function potionCards(buy) {
  const P = G.prof;
  return '<div class="grid">' + Object.entries(RM.POTIONS).map(([k, T]) => `<div class="card"><div style="font-size:34px;filter:drop-shadow(0 0 8px ${T.col})">🧪</div><div class="nm" style="color:${T.col}">${T.name}</div><div class="od">${T.luck ? T.luck + 'x luck' : T.mut + 'x mutation chance'} · ${T.dur / 60} min</div><div class="od">You have ${P.potInv[k] || 0}${P.pot[k] > 0 ? ' · ⏱ ' + fmtT(P.pot[k]) : ''}</div>${buy ? `<button class="btn sm gold" onclick="send({t:'potion',id:'${k}'})">${RM.fmt(T.cost)} coins</button>` : ''}<button class="btn sm green" ${P.potInv[k] > 0 ? '' : 'disabled'} onclick="send({t:'drink',id:'${k}'})">Drink</button></div>`).join('') + '</div>';
}
window.setSet = (k, v) => { const s = {}; s[k] = v; send({ t: 'set', s }); };
window.confirmReb = () => confirm('Rebirth now? You lose your coins, pickaxe, pouch upgrades and most gems, but get +50% luck forever.');

/* ---------- main loop ---------- */
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (window.__noRender) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  if (G.started) { updateMe(dt, t); updateOthers(dt); hudTick(dt); }
  else { G.camYaw += dt * 0.08; }
  if (!Cut.on && G.queue.length) G.queue.shift()();
  MINE.update(); Cut.update(dt);
  try { drawWorld(dt, t); } catch (e) { if (!loop.err) { loop.err = 1; console.error(e); } }
  if (G.started) labels();
  if (G.flash) { G.flash = Math.max(0, G.flash - dt * 1.5); $('flash').style.opacity = G.flash; }
  if (G.env) SFX.cave(dt, Math.min(1, G.env.depth / 30));
}
function boot() {
  if (!GL.init(cv)) { document.body.innerHTML = '<div style="padding:40px;color:#fff;font-family:sans-serif">Sorry, Rune Mines needs WebGL2, which this browser doesn\'t support.</div>'; return; }
  G.hub = buildHub(); Cut.init(); addEventListener('resize', () => { if (Cut.on) Cut.resize(); });
  for (const l of RM.LAYERS) MINE.meshes[l.i] = buildLayerMesh(l.i);
  if (IS_TOUCH) setupTouch();
  $('playBtn').onclick = () => {
    SFX.init(); G.started = true; $('splash').classList.add('hide'); $('hud').classList.remove('hide');
    G.camYaw = 0; G.camPitch = 0.42; renderHUD(); renderPlayerList();
    showBanner('RUNE MINES', IS_TOUCH ? 'Aim with the circle and hold MINE to dig' : 'Hold left click on a block to mine it', '#d8b8ff', 3000);
  };
  G.net = new Net(); requestAnimationFrame(loop);
}
boot();
</script>
</body>
</html>
