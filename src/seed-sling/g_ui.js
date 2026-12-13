/* ============================================================
   HUD, LABELS, MENUS, THE REVEAL, CUTSCENES, DRAWING and the main loop
   ============================================================ */
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => el.style.opacity = 0, 3200); }
function showBanner(big, small, col, ms) { const el = $('banner'); el.innerHTML = `<b style="color:${col || '#fff'}">${esc(big)}</b>${small ? '<small>' + esc(small) + '</small>' : ''}`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(showBanner.h); showBanner.h = setTimeout(() => el.classList.remove('on'), ms || 2500); }
function bigPop(t, col) { const d = document.createElement('div'); d.className = 'bigPop ol3'; d.textContent = t; d.style.color = col || '#fff'; $('pops').appendChild(d); setTimeout(() => d.remove(), 1600); }
function popAt(p, t, col) { const s = GL.proj(p.x, p.y, p.z); if (!s) return; const d = document.createElement('div'); d.className = 'popAt ol'; d.textContent = t; d.style.color = col; d.style.left = s[0] + 'px'; d.style.top = s[1] + 'px'; $('pops').appendChild(d); setTimeout(() => d.remove(), 1200); }
function addFeed(m) { const log = $('feed'), d = document.createElement('div'); d.textContent = m.text; d.style.color = m.col || '#fff'; log.appendChild(d); while (log.children.length > 6) log.firstChild.remove(); setTimeout(() => { d.style.opacity = 0; }, 12000); }
function flexBanner(m) {
  const d = SS.describe(m.p, m.m), el = document.createElement('div'); el.className = 'flexMsg ol';
  el.innerHTML = `🌍 <span style="color:#9fe0ff">${esc(m.name)}</span> found a <span style="color:${d.rar.col}">${esc(d.name)}</span> (${SS.odds(d.total)})!`;
  el.style.borderColor = d.rar.col; $('flex').appendChild(el); setTimeout(() => el.remove(), 12500); SFX.play('flex');
}
const fmtT = (s) => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const fmtMult = (v) => v >= 100 ? SS.fmt(v) : (Math.round(v * 100) / 100).toString();
const mutCol = (k) => SS.MUTS.find(m => m.k === k).col;
const nameHtml = (d) => d.muts.map(k => `<span style="color:${mutCol(k)}">${k}</span> `).join('') + esc(d.plant.name);

/* ---------- version and "what's new" ---------- */
const VERSION = '1.1';
const NEWS = [
  ['1.1', [
    '💪 The pull-up bar has a new camera: you can see yourself pull up until your chin clears the bar.',
    '🎯 Throwing is more reliable. Tap, click or Space always throws, and if the connection drops you\'ll see "Reconnecting…" instead of nothing.',
    '🪧 Signs and the leaderboard now face you and fit their text. Labels no longer pile on top of each other.',
    '🌅 The canyon fades into a real sky, tinted by each zone, with a glow of the next zone far ahead.',
    '🐢 New "Low graphics" setting, and the game lowers its resolution by itself if it gets slow.',
  ]],
];
// shown once per version to players who played before (brand-new players get the game, not a changelog)
function showNews(force, played) {
  const seen = store.get('seedsling.seenVer', null);
  if (!force) { store.set('seedsling.seenVer', VERSION); if ((!seen && !played) || seen === VERSION || G.mode !== 'walk') return; }
  const list = NEWS.filter(([v]) => force ? v === VERSION : !seen || v > seen).flatMap(([, l]) => l);
  $('newsVer').textContent = 'Version ' + VERSION; $('newsList').innerHTML = list.map(x => '<li>' + esc(x) + '</li>').join('');
  $('news').classList.remove('hide'); SFX.play('open');
}
window.showNews = showNews;
$('newsOk').onclick = () => { $('news').classList.add('hide'); SFX.play('click'); };

/* ---------- HUD ---------- */
function renderHUD() {
  const P = G.prof; if (!P) return;
  $('hStr').textContent = SS.fmt(P.strength); $('hMoney').textContent = SS.money(P.money); $('hIps').textContent = SS.money(P.ips * moneyMult()) + '/s';
  $('luckTxt').textContent = fmtMult(luckNow()) + 'x LUCK';
  $('seedName').textContent = SS.SEEDS[P.seeds.eq].name.replace(' Seed', '');
  $('invN').textContent = 'Plants ' + P.inv.length;
  $('luckyN').textContent = 'Lucky ' + P.lucky; $('slotLucky').classList.toggle('on', !!(P.useLucky && P.lucky > 0));
  const next = SS.SEEDS[Math.max(...P.seeds.owned) + 1]; $('shopDot').classList.toggle('hide', !(next && P.money >= next.cost));
  $('dailyDot').classList.toggle('hide', !(nowS() - P.daily.last >= 86400000));
}
let hudT = 0;
function hudTick(dt) {
  const P = G.prof; if (!P) return;
  hudT -= dt; if (hudT > 0) return; hudT = 0.2;
  renderHUD();
  const fl = boostLeft('luck'), fa = Math.max(0, ((P.boosts.freeAt || 0) - nowS()) / 1000), fb = $('freeBtn');
  fb.classList.toggle('ready', fa <= 0); $('freeTxt').textContent = fl > 0 ? '2x Luck ' + fmtT(fl) : fa > 0 ? 'Free Luck in ' + fmtT(fa) : 'Free Luck!';
  const chips = [];
  if (G.ev && evLeft() > 0) { const E = SS.EVENTS[G.ev.k]; chips.push(`<div class="evChip ol" style="background:${E.col}">${E.icon} ${E.name} · ${fmtT(evLeft())}</div>`); }
  else { const n = G.nextEv - (performance.now() - G.nextEvAt) / 1000; if (n > 0) chips.push(`<div class="evNext ol">Next event in ${fmtT(n)}</div>`); }
  if (boostLeft('str') > 0) chips.push(`<div class="evChip ol" style="background:#c78bff">💪 2x Strength · ${fmtT(boostLeft('str'))}</div>`);
  const html = chips.join(''); if (html !== hudTick.last) { $('evBar').innerHTML = html; hudTick.last = html; }
  if (G.mode === 'bar') renderBar();
  if (G.panel === 'rewards' || G.panel === 'details') refreshPanel();
}
function renderBar() {
  const P = G.prof; if (!P) return; const need = SS.repsNeed(P.barLvl);
  $('lvlN').textContent = P.barLvl; $('lvlFill').style.width = (P.barReps / need * 100) + '%'; $('lvlTxt').textContent = SS.fmt(P.barReps) + '/' + SS.fmt(need); $('tapMult').textContent = strMult() + 'x';
}

/* ---------- labels that float in the world ---------- */
// Each frame labels are collected, then placed nearest and most important first; a label that would
// overlap one already placed is hidden, so names never pile on top of each other.
const LBL = new Map(), LQ = [];
function lbl(key, html, x, y, z, cls, maxD, pri) {
  const s = GL.proj(x, y, z); if (!s || s[2] > (maxD || 60)) return;
  let e = LBL.get(key);
  if (!e) { e = { el: document.createElement('div') }; e.el.className = 'lbl ol ' + (cls || ''); $('labels').appendChild(e.el); LBL.set(key, e); }
  if (e.html !== html) { e.el.innerHTML = html; e.html = html; e.w = 0; }
  LQ.push({ e, x: s[0], y: s[1], d: s[2], k: clamp(14 / s[2], 0.45, 1.25), score: (pri || 0) * 1000 - s[2] });
}
function placeLabels() {
  LQ.sort((a, b) => b.score - a.score); const placed = [];
  for (const q of LQ) {
    const e = q.e;
    if (!e.w) { e.el.style.display = ''; e.el.style.transform = 'translate(-9999px,0)'; e.w = e.el.offsetWidth || 60; e.h = e.el.offsetHeight || 20; }
    const w = e.w * q.k, h = e.h * q.k, r = [q.x - w / 2, q.y - h, q.x + w / 2, q.y];
    if (placed.some(p => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1])) continue;
    placed.push(r); e.used = true;
    e.el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%) scale(${q.k.toFixed(3)})`; e.el.style.display = '';
  }
  LQ.length = 0;
}
// flat panels (the leaderboard, stand signs) mapped exactly onto their 3D boards with a perspective transform
function adj3(m) { return [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]]; }
function mm3(a, b) { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = s; } return c; }
function mv3(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
function basis(p) { const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1], v = mv3(adj3(m), [p[3][0], p[3][1], 1]); return mm3(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); }
function quadCss(w, h, dst) { const t = mm3(basis(dst), adj3(basis([[0, 0], [w, 0], [0, h], [w, h]]))); for (let i = 0; i < 9; i++) t[i] /= t[8]; return `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`; }
// does the line from a to b pass through box o [x0,y0,z0,x1,y1,z1]?
function segHits(a, b, o) {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-9) { if (a[i] < o[i] || a[i] > o[i + 3]) return false; continue; }
    let u = (o[i] - a[i]) / d, v = (o[i + 3] - a[i]) / d; if (u > v) { const w = u; u = v; v = w; }
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false;
  }
  return true;
}
// hidden as soon as part of the panel is behind something solid (HTML can't be half covered)
function occluded(q, eye) {
  const pts = [[(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2], [q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]];
  let n = 0; for (const [x, y] of pts) { const p = [x, y, q.z + 0.05]; if (HUBW.occ.some(o => !(p[0] >= o[0] && p[0] <= o[3] && p[1] >= o[1] && p[1] <= o[4] && p[2] >= o[2] - 0.01 && p[2] <= o[5] + 0.01) && segHits(eye, p, o))) n++; }
  return n >= 1;
}
function drawQuads(inHub) {
  const eye = G.cam ? G.cam.eye : [0, 0, 0];
  for (const q of HUBW.quads) {
    if (!q.el) { q.el = document.createElement('div'); q.el.className = 'qd ol ' + q.cls; q.el.style.width = q.w + 'px'; q.el.style.height = q.h + 'px'; if (q.html) q.el.innerHTML = esc(q.html); $('labels').appendChild(q.el); }
    // only from the front (+z side), close enough to read, with all four corners in front of the camera
    const tl = inHub && eye[2] > q.z + 0.2 && GL.proj(q.x0, q.y1, q.z), tr = tl && GL.proj(q.x1, q.y1, q.z), bl = tr && GL.proj(q.x0, q.y0, q.z), br = bl && GL.proj(q.x1, q.y0, q.z);
    if (!br || Math.max(tl[2], br[2]) > 75 || ((q.occT = (q.occT || 0) + 1) % 6 === 0 ? (q.occ = occluded(q, eye)) : q.occ)) { if (q.el.style.display !== 'none') q.el.style.display = 'none'; continue; }
    if (q.board) { const html = boardHtml(); if (q.el.dataset.k !== html) { q.el.innerHTML = html; q.el.dataset.k = html; } }
    q.el.style.display = ''; q.el.style.transform = quadCss(q.w, q.h, [tl, tr, bl, br]);
  }
}
let boardTab = 0, boardT = 0;
function labels(dt) {
  for (const e of LBL.values()) e.used = false;
  const inHub = G.mode === 'walk' || G.mode === 'bar';
  if (inHub) {
    const H = SS.HUB, owners = new Map(); owners.set(G.plot, { name: G.name, me: true, garden: G.prof ? G.prof.garden.map(g => g ? [g.p, g.m] : null) : [], ips: G.prof ? G.prof.ips : 0 });
    for (const o of G.others.values()) if (o.plot != null) owners.set(o.plot, o);
    H.plots.forEach((pl, i) => {
      const o = owners.get(i);
      lbl('plot' + i, o ? `${o.me ? 'Your Garden' : esc(o.name) + "'s Garden"}<div class="ps">${SS.money(o.ips || 0)}/s</div>` : `Empty Plot<div class="ps">$0/s</div>`, pl.x, 5.2, pl.z, 'plot', o ? 80 : 45, o ? (o.me ? 3 : 2) : 0);
      if (o) (o.garden || []).forEach((g, k) => { if (!g) return; const p = SS.slotPos(i, k), d = SS.describe(g[0], g[1]), h = plantHeight(g[0], g[1]); lbl('pl' + i + '_' + k, `<span style="color:${d.rar.col}">${esc(d.name)}</span><div class="ps">${SS.money(d.value)}/s</div>`, p.x, h + 0.7, p.z, '', 24, 1); });
    });
    for (const s of HUBW.signs) lbl('sg' + s.text, `<span style="color:#fff">${esc(s.text)}</span>`, s.x, s.y + 1.4, s.z, 'sign', 70, 4);
    for (const o of G.others.values()) lbl('nm' + o.id, esc(o.name) + (o.dev ? ' 🛠' : ''), o.x, (o.bar >= 0 ? 4.6 : 2.6), o.z, '', 40, 5);
  }
  placeLabels();
  if (G.sprout && G.mode !== 'walk') {
    const s = G.sprout, h = plantHeight(s.d.plant.id, s.res.m) * easeOutBack(clamp((s.t - 0.35) / 1.1, 0, 1)), p = GL.proj(s.x, h + 0.6, s.z), T = $('oddsTag');
    if (p) T.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`;
  }
  for (const e of LBL.values()) if (!e.used && e.el.style.display !== 'none') e.el.style.display = 'none';
  boardT += dt; if (boardT > 8) { boardT = 0; boardTab = (boardTab + 1) % 3; }
  drawQuads(inHub);
}
function boardHtml() {
  const T = G.top || { ips: [], best: [], throws: [] }, tab = boardTab;
  const title = ['💵 RICHEST GARDENS', '🌟 RAREST FINDS', '🌱 MOST THROWS'][tab];
  let rows = tab === 0 ? T.ips.map(([n, v]) => [n, SS.money(v) + '/s']) : tab === 1 ? T.best.map(([n, p, m]) => { const d = SS.describe(p, m); return [n, `<span style="color:${d.rar.col}">${esc(d.plant.name)}</span> ${SS.odds(d.total)}`]; }) : T.throws.map(([n, v]) => [n, SS.fmt(v)]);
  if (!rows.length) {   // no saved boards (guests or no database): show this server
    const here = [{ name: G.name, ips: G.prof ? G.prof.ips : 0 }, ...[...G.others.values()].map(o => ({ name: o.name, ips: o.ips || 0 }))].sort((a, b) => b.ips - a.ips);
    return `<h3>💵 RICHEST HERE</h3>` + here.slice(0, 8).map((r, i) => `<div><span>${i + 1}.</span><b>${esc(r.name)}</b><span>${SS.money(r.ips)}/s</span></div>`).join('');
  }
  return `<h3>${title}</h3>` + rows.slice(0, 8).map((r, i) => `<div><span>${i + 1}.</span><b>${esc(r[0])}</b><span>${r[1]}</span></div>`).join('');
}

/* ---------- menus ---------- */
const PANELS = {
  shop: { title: 'Seed Shop', ic: '📦', head: '' }, plants: { title: 'Plants', ic: '🌿', head: 'yellow' }, sell: { title: 'Sell Stand', ic: '💵', head: 'green' },
  index: { title: 'Plant Index', ic: '📘', head: 'blue' }, rewards: { title: 'Daily Rewards', ic: '📅', head: '' }, details: { title: 'Luck Details', ic: '🎲', head: 'purple' }, settings: { title: 'Settings', ic: '⚙️', head: 'gray' },
};
let plantTab = 'inv', idxFilter = -1;
function openPanel(id) {
  if (G.mode === 'bar' && id !== 'settings') stopBar();
  if (!['walk', 'bar'].includes(G.mode) && id !== 'settings' && id !== 'details') return;
  G.panel = id; const D = PANELS[id]; SFX.play('open');
  $('panelTitle').textContent = D.title; $('panelIc').textContent = D.ic; $('panelHead').className = D.head;
  if (id === 'sell' || id === 'plants') plantTab = 'inv';
  $('panel').classList.remove('hide'); $('panelBody').scrollTop = 0; refreshPanel();
}
function closePanel() { G.panel = null; $('panel').classList.add('hide'); }
function togglePanel(id) { if (G.panel === id) closePanel(); else openPanel(id); }
$('panelX').onclick = closePanel; $('panel').addEventListener('pointerdown', (e) => { if (e.target.id === 'panel') closePanel(); });
document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => togglePanel(b.dataset.p));
$('detailsBtn').onclick = () => togglePanel('details'); $('setBtn').onclick = () => togglePanel('settings'); $('slotInv').onclick = () => togglePanel('plants');
$('freeBtn').onclick = () => { SFX.init(); send({ t: 'freeLuck' }); };
$('slotLucky').onclick = () => { const P = G.prof; if (!P) return; if (!P.lucky) return toast('No Lucky Throws yet. Get them from Daily Rewards!'); send({ t: 'useLucky', on: !P.useLucky }); };
$('prompt').onclick = usePrompt;
$('tapBtn').addEventListener('pointerdown', (e) => { e.stopPropagation(); tapRep(); });
$('stopBtn').onclick = stopBar;
const TIER_COLS = ['#e8e8ee', '#dfe8f0', '#b8e870', '#7ad84a', '#ffd84a', '#9fe6ff', '#c79aff', '#5ae8b8', '#ff9a5a', '#e8f4ff', '#6ac8ff', '#7a4ac8', '#ffb8f0', '#3a3a4a'];
function refreshPanel() {
  if (!G.panel || !G.prof) return; const body = $('panelBody'), P = G.prof, id = G.panel;
  const keepY = body.scrollTop, row = body.querySelector('.seeds'), keepX = row ? row.scrollLeft : 0;
  let h = '';
  if (id === 'shop') {
    const top = Math.max(...P.seeds.owned);
    h += `<div class="note">Seeds are yours forever once bought. Each seed multiplies the luck of every throw. Plant rarer finds to earn faster.</div><div class="seeds">`;
    SS.SEEDS.forEach((S, i) => {
      const own = P.seeds.owned.includes(i), eq = P.seeds.eq === i, col = TIER_COLS[i], dark = i === 13 || i === 11;
      const btn = eq ? `<button class="gb gray ol" disabled>EQUIPPED</button>` : own ? `<button class="gb ol" onclick="send({t:'equip',i:${i}})">EQUIP</button>` : i === top + 1 ? `<button class="gb pink ol" onclick="send({t:'buySeed',i:${i}})" ${P.money < S.cost ? 'disabled' : ''}>${SS.money(S.cost)}</button>` : `<button class="gb pink ol" disabled>🔒 ${SS.money(S.cost)}</button>`;
      h += `<div class="seedCard ol" style="background:linear-gradient(180deg,${col},${dark ? '#1a1a2a' : '#fff'} 140%)"><h4>${S.name}</h4><div class="lk">${fmtMult(S.luck)}x LUCK</div><canvas width="340" height="300" data-seed="${i}"></canvas><div class="tier">Tier ${i + 1}</div>${btn}</div>`;
    });
    h += `</div><div class="row lil" style="margin-top:6px"><div class="grow ol" style="font-size:22px">🌱 Garden slots: ${P.slots}/${SS.SLOTS_MAX}</div>${P.slots < SS.SLOTS_MAX ? `<button class="gb green ol" onclick="send({t:'buySlot'})" ${P.money < SS.slotCost(P.slots) ? 'disabled' : ''}>+1 SLOT · ${SS.money(SS.slotCost(P.slots))}</button>` : ''}</div>`;
  }
  if (id === 'plants' || id === 'sell') {
    h += `<div class="tabs"><button class="${plantTab === 'inv' ? 'on' : ''}" onclick="plantTab='inv';refreshPanel()">🎒 Inventory (${P.inv.length}/${SS.INV_MAX})</button><button class="${plantTab === 'garden' ? 'on' : ''}" onclick="plantTab='garden';refreshPanel()">🌱 Garden (${P.garden.filter(Boolean).length}/${P.slots})</button></div>`;
    h += `<div class="row"><button class="gb green sm ol" onclick="send({t:'autoPlant'})">🌱 PLANT MY BEST</button>${P.slots < SS.SLOTS_MAX ? `<button class="gb sm ol" onclick="send({t:'buySlot'})" ${P.money < SS.slotCost(P.slots) ? 'disabled' : ''}>+1 SLOT · ${SS.money(SS.slotCost(P.slots))}</button>` : ''}<span class="grow"></span><span>Sell all unlocked up to</span><select id="sellUpTo" class="opt" style="padding:6px;border-radius:8px;background:#1e2430;color:#fff;border:2px solid #000">${SS.RARITIES.slice(0, 6).map((r, i) => `<option value="${i}" ${i === (G.sellUpTo || 1) ? 'selected' : ''}>${r.k}</option>`).join('')}</select><button class="gb pink sm ol" onclick="G.sellUpTo=+$('sellUpTo').value;send({t:'sellAll',r:G.sellUpTo})">SELL</button></div>`;
    if (plantTab === 'inv') {
      const free = P.garden.some(g => !g);
      const list = P.inv.slice().sort((a, b) => SS.valueOf(b.p, b.m) - SS.valueOf(a.p, a.m));
      if (!list.length) h += `<div class="note">No plants in your inventory yet. Walk onto the yellow strip and throw a seed!</div>`;
      h += '<div class="grid">' + list.map(it => { const d = SS.describe(it.p, it.m); return `<div class="pc"><span class="lock" title="Locked plants are never sold" onclick="send({t:'lock',u:${it.u}})">${it.lk ? '🔒' : '🔓'}</span><img src="${plantIcon(it.p, it.m, 64)}" alt=""><div class="rr" style="color:${d.rar.col}">${d.rar.k}</div><div class="nm ol">${nameHtml(d)}</div><div class="ip">${SS.money(d.value)}/s</div><div class="od">${SS.odds(d.total)}</div><div class="bt"><button class="gb green sm ol" onclick="send({t:'plant',u:${it.u}})" ${free ? '' : 'disabled'}>PLANT</button><button class="gb pink sm ol" onclick="send({t:'sell',u:${it.u}})" ${it.lk ? 'disabled' : ''}>${SS.money(SS.sellPrice(it.p, it.m))}</button></div></div>`; }).join('') + '</div>';
    } else {
      h += '<div class="grid">' + P.garden.map((g, k) => { if (!g) return `<div class="pc"><div style="height:84px;display:grid;place-items:center;font-size:40px;opacity:.4">🕳️</div><div class="nm ol">Empty slot ${k + 1}</div><div class="od">Plant something from your inventory</div></div>`; const d = SS.describe(g.p, g.m); return `<div class="pc"><img src="${plantIcon(g.p, g.m, 64)}" alt=""><div class="rr" style="color:${d.rar.col}">${d.rar.k}</div><div class="nm ol">${nameHtml(d)}</div><div class="ip">${SS.money(d.value)}/s</div><div class="od">${SS.odds(d.total)}</div><div class="bt"><button class="gb sm ol" onclick="send({t:'unplant',slot:${k}})">REMOVE</button></div></div>`; }).join('') + '</div>';
    }
  }
  if (id === 'index') {
    const found = SS.indexFound(P.index), pct = found / SS.PLANTS.length; let vars = 0; for (const k in P.index) { let b = P.index[k]; while (b) { vars += b & 1; b >>= 1; } }
    const next = SS.INDEX_STEPS.find(([at]) => pct < at - 1e-9);
    h += `<div class="row"><div class="idxBar"><i style="width:${pct * 100}%"></i><span class="ol">${found}/${SS.PLANTS.length} plants · ${Math.round(pct * 100)}%</span></div><div class="lil ol" style="font-size:20px">🍀 ${fmtMult(SS.indexBonus(P.index))}x luck</div></div>`;
    h += `<div class="note">Find every plant for permanent luck: ${SS.INDEX_STEPS.map(([a, m]) => `<b>${a * 100}%</b> → ${m}x`).join(' · ')}.${next ? ' Next bonus at ' + Math.round(next[0] * 100) + '%.' : ' You found them all!'} Variants found (with mutations): ${vars}. The dots show which mutations you've found.</div>`;
    h += `<div class="tabs">${['All', ...SS.RARITIES.map(r => r.k)].map((k, i) => `<button class="${idxFilter === i - 1 ? 'on' : ''}" style="font-size:13px;padding:6px 2px" onclick="idxFilter=${i - 1};refreshPanel()">${k}</button>`).join('')}</div>`;
    h += '<div class="grid">' + SS.PLANTS.filter(p => idxFilter < 0 || p.r.i === idxFilter).map(p => { const b = P.index[p.id] || 0, got = !!b; return `<div class="pc ${got ? '' : 'sil'}"><img src="${plantIcon(p.id, 0, 64, !got)}" alt=""><div class="rr" style="color:${p.r.col}">${p.r.k}</div><div class="nm ol">${got ? esc(p.name) : '???'}</div><div class="od">${SS.odds(p.odds)}</div><div class="dots">${SS.MUTS.map((m, i) => `<i title="${m.k}" style="${b & (2 << i) ? 'background:' + m.col : ''}"></i>`).join('')}</div></div>`; }).join('') + '</div>';
  }
  if (id === 'rewards') {
    const left = 86400000 - (nowS() - P.daily.last), canClaim = left <= 0, streak = P.daily.streak, nextDay = (nowS() - P.daily.last < 2 * 86400000) ? streak + 1 : 1;
    h += `<div class="note">Come back every day! Miss a day and your streak starts over.</div><div class="daily">${SS.DAILY.map((R, i) => { const day = i + 1, cyc = ((nextDay - 1) % 7) + 1; const cls = canClaim && day === cyc ? 'next' : day < cyc || (!canClaim && day === ((streak - 1) % 7) + 1) ? 'done' : ''; return `<div class="${cls}"><b>Day ${day}</b>${{ cash: '💵', lucky: '🍀', str: '💪', luck: '🎲' }[R.k]}<span>${R.text}</span></div>`; }).join('')}</div>`;
    h += `<div class="row"><button class="gb gold ol" style="font-size:26px" onclick="send({t:'daily'})" ${canClaim ? '' : 'disabled'}>${canClaim ? '🎁 CLAIM DAY ' + (((nextDay - 1) % 7) + 1) : 'Next reward in ' + fmtT(left / 1000)}</button><span class="grow"></span><span class="lil ol" style="font-size:20px">🔥 Streak: ${streak}</span></div>`;
    const fa = Math.max(0, ((P.boosts.freeAt || 0) - nowS()) / 1000), fl = boostLeft('luck');
    h += `<div class="kv"><span>🍀 Free Luck: 2x luck for 10 minutes, every 30 minutes</span><button class="gb green sm ol" onclick="send({t:'freeLuck'})" ${fa > 0 ? 'disabled' : ''}>${fa > 0 ? fmtT(fa) : 'CLAIM'}</button></div>`;
    if (fl > 0) h += `<div class="kv"><span>2x Luck active</span><b>${fmtT(fl)}</b></div>`;
    h += `<div class="kv"><span>🎯 Lucky Throws (10x luck for one throw): <b>${P.lucky}</b></span><button class="gb sm ol ${P.useLucky ? 'green' : ''}" onclick="send({t:'useLucky',on:${!P.useLucky}})" ${P.lucky ? '' : 'disabled'}>${P.useLucky ? 'USING ON NEXT THROW' : 'USE ON NEXT THROW'}</button></div>`;
  }
  if (id === 'details') {
    const L = luckParts(P.useLucky && P.lucky > 0), tot = L.seed * L.free * L.event * L.lucky * L.index;
    h += `<div class="kv"><span>🌰 ${SS.SEEDS[P.seeds.eq].name}</span><b>${fmtMult(L.seed)}x</b></div><div class="kv"><span>🍀 Free Luck / daily boost</span><b>${fmtMult(L.free)}x</b></div><div class="kv"><span>⚡ Server event</span><b>${fmtMult(L.event)}x</b></div><div class="kv"><span>🎯 Lucky Throw</span><b>${fmtMult(L.lucky)}x</b></div><div class="kv"><span>📘 Index bonus</span><b>${fmtMult(L.index)}x</b></div><div class="kv" style="background:rgba(160,90,255,.4)"><span>Total, before the zone</span><b>${fmtMult(tot)}x</b></div>`;
    h += `<div class="note" style="margin-top:10px">The zone where your seed lands multiplies it again. Throw power = meter × (1 + strength/100). Your strength: <b>${SS.fmt(P.strength)}</b> (+${SS.fmt(Math.round(P.strength / 100))}).</div>`;
    const reach = SS.distOf(SS.throwPower(1, P.strength));
    h += SS.ZONES.map(Z => `<div class="kv" style="${reach >= Z.s ? '' : 'opacity:.55'}"><span><span style="color:${Z.top === '#ffffff' ? '#9fd8ff' : Z.top}">■</span> ${Z.name} <small>(${Z.s} m)</small></span><span>${reach >= Z.s ? '✅' : '💪 ' + SS.fmt(Math.ceil(SS.strengthFor(Z.s)))}</span><b>${Z.luck}x → ${fmtMult(tot * Z.luck)}x</b></div>`).join('');
  }
  if (id === 'settings') {
    h += `<div class="opt"><span>🔊 Sound</span><input type="range" min="0" max="1" step="0.05" value="${G.settings.sfx}" oninput="G.settings.sfx=+this.value;SFX.setVol(+this.value);saveSettings()"></div>`;
    h += `<div class="opt"><span>🐢 Low graphics (smoother on Chromebooks and phones)</span><button class="tg ${QUALITY.low ? 'on' : ''}" onclick="setLowGraphics(!QUALITY.low);G.settings.low=QUALITY.low;saveSettings();refreshPanel()"></button></div>`;
    h += `<div class="opt" style="${QUALITY.low ? 'opacity:.5' : ''}"><span>🌗 Shadows${QUALITY.low ? ' (off in Low graphics)' : ''}</span><button class="tg ${QUALITY.shadows && !QUALITY.low ? 'on' : ''}" onclick="QUALITY.shadows=!QUALITY.shadows;G.settings.shadows=QUALITY.shadows;saveSettings();refreshPanel()" ${QUALITY.low ? 'disabled' : ''}></button></div>`;
    h += `<div class="opt"><span>🖱️ Camera speed</span><input type="range" min="0.3" max="2" step="0.1" value="${G.settings.sens || 1}" oninput="G.settings.sens=+this.value;saveSettings()"></div>`;
    if (G.guest) h += `<div class="opt"><span>Playing as a guest (progress is saved in this browser). <a href="/" style="color:#9fe0ff">Log in on Bluu</a> to save it to your account and join the leaderboards.</span></div>`;
    h += `<div class="opt"><span>📰 Seed Sling v${VERSION}</span><button class="gb sm ol" onclick="showNews(true)">WHAT'S NEW</button></div>`;
    h += `<div class="note" style="margin-top:12px">Controls: WASD to walk, drag to look, scroll to zoom. Walk onto the yellow strip to throw, then tap/click/Space to stop the meter. E to use stands and the pull-up bar. I = Index, B = Shop, P = Plants, R = Daily.</div>`;
    if (G.dev) {
      h += `<div class="lil ol" style="font-size:24px;margin:10px 0">🛠 Dev tools</div><div class="row"><input id="dvV" type="text" value="1M" style="width:90px;padding:6px;border-radius:8px;background:#1e2430;color:#fff;border:2px solid #000"><button class="gb sm ol" onclick="send({t:'dev',c:'money',v:$('dvV').value})">+ MONEY</button><button class="gb sm ol" onclick="send({t:'dev',c:'strength',v:$('dvV').value})">SET STRENGTH</button><button class="gb sm ol" onclick="send({t:'dev',c:'lucky'})">+5 LUCKY</button></div>`;
      h += `<div class="row"><select id="dvP" style="padding:6px;border-radius:8px;background:#1e2430;color:#fff;border:2px solid #000">${SS.PLANTS.map(p => `<option value="${p.id}">${esc(p.name)} (${SS.odds(p.odds)})</option>`).join('')}</select>${SS.MUTS.map((m, i) => `<label style="font-size:12px"><input type="checkbox" class="dvM" value="${m.bit}">${m.k}</label>`).join('')}<button class="gb sm ol" onclick="send({t:'dev',c:'force',p:+$('dvP').value,m:[...document.querySelectorAll('.dvM:checked')].reduce((a,c)=>a|+c.value,0)})">FORCE NEXT THROW</button></div>`;
      h += `<div class="row">${Object.keys(SS.EVENTS).map(k => `<button class="gb sm ol" onclick="send({t:'dev',c:'event',v:'${k}'})">${SS.EVENTS[k].name}</button>`).join('')}<button class="gb sm red ol" onclick="send({t:'dev',c:'event',v:'end'})">END EVENT</button></div>`;
      h += `<div class="row"><button class="gb sm purple ol" onclick="devCut(1)">TEST CUTSCENE 1</button><button class="gb sm purple ol" onclick="devCut(2)">TEST 1 IN 1M+</button><button class="gb sm purple ol" onclick="devCut(3)">TEST 1 IN 1B+</button></div>`;
    }
  }
  body.innerHTML = h; body.scrollTop = keepY; const r2 = body.querySelector('.seeds'); if (r2) r2.scrollLeft = keepX;
}
window.saveSettings = () => store.set('seedsling.settings', G.settings);
// spin the seeds in the shop
let shopSpinT = 0;
function spinShop(t, dt) {
  shopSpinT -= dt; if (shopSpinT > 0) return; shopSpinT = 1 / 30;
  if (G.panel === 'shop') for (const c of document.querySelectorAll('canvas[data-seed]')) drawSeedCard(c, +c.dataset.seed, t);
  const si = $('seedIcon'); if (G.prof && si) { const x = si.getContext('2d'); x.clearRect(0, 0, si.width, si.height); drawModel2D(x, seedModel(G.prof.seeds.eq), si.width, si.height, t * 1.5, { fill: 0.7 }); }
}
function drawSeedCard(c, i, t) {
  const x = c.getContext('2d'), w = c.width, h = c.height, S = SS.SEEDS[i];
  x.clearRect(0, 0, w, h); x.save(); x.translate(w / 2, h / 2); x.rotate(t * 0.3);   // a sunburst behind the seed
  for (let k = 0; k < 16; k++) { x.rotate(Math.PI / 8); x.fillStyle = k % 2 ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.1)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, -40); x.lineTo(w, 40); x.fill(); }
  x.restore(); drawModel2D(x, seedModel(i), w, h, t * 1.2 + i, { fill: 0.62 });
}

/* ---------- the reveal ---------- */
function showReveal(res) {
  G.mode = 'reveal'; $('oddsTag').classList.add('hide');
  const d = SS.describe(res.p, res.m), tier = SS.cutTier(d), P = G.prof;
  const free = P && P.garden.some(g => !g) && res.u != null;
  $('reveal').innerHTML = `<div class="card"><div id="rvRar" class="ol rar-${d.rar.k}" style="color:${d.rar.col}">${d.rar.k.toUpperCase()}</div><div id="rvName" class="ol3 ${tier >= 2 ? 'rar-' + d.rar.k : ''}" style="color:#fff">${esc(d.name.toUpperCase())}</div>${res.first ? '<div id="rvNew" class="ol">NEW!</div>' : res.newVariant ? '<div id="rvNew" class="ol" style="color:#a05aff">NEW VARIANT!</div>' : ''}${d.muts.length ? `<div id="rvMuts">${d.muts.map(k => `<span class="ol" style="background:${mutCol(k)}">${k} x${SS.MUTS.find(m => m.k === k).v}</span>`).join('')}</div>` : ''}<div id="rvIps" class="ol">${SS.money(d.value)}/s</div><div id="rvOdds" class="ol3" style="color:${d.total >= 1e3 ? '#ffd24a' : '#fff'}">${SS.odds(d.total).toUpperCase()}</div></div>
    <div id="rvNote" class="ol">${res.sold ? 'Your inventory was full, so it was sold for ' + SS.money(res.sold) + '.' : 'Landed in ' + SS.ZONES[res.zone].name + ' (' + SS.ZONES[res.zone].luck + 'x zone luck) · ' + Math.round(res.dist) + ' m · GO BACK keeps it'}</div>
    <div id="rvBtns">${res.u != null ? `<button class="gb pink ol" id="rvSell">SELL ${SS.money(SS.sellPrice(res.p, res.m))}</button>` : ''}${free ? '<button class="gb green ol" id="rvPlant">PLANT IT</button>' : ''}<button class="gb ol" id="rvBack">GO BACK</button></div>`;
  $('reveal').classList.remove('hide'); document.body.classList.add('revealing');
  if ($('rvSell')) $('rvSell').onclick = () => revealGo('sell'); if ($('rvPlant')) $('rvPlant').onclick = () => revealGo('plant'); $('rvBack').onclick = () => revealGo(false);
  SFX.play('reveal' + Math.min(2, tier)); if (res.first) setTimeout(() => SFX.play('new'), 300);
  G.revealRes = res; G.revealAt = performance.now();
}
function revealGo(what) {
  if (G.mode !== 'reveal' || performance.now() - G.revealAt < 350) return;
  const res = G.revealRes;
  if (what === 'sell' && res.u != null) send({ t: 'sell', u: res.u });
  if (what === 'plant' && res.u != null) send({ t: 'plant', u: res.u });
  $('reveal').classList.add('hide'); document.body.classList.remove('revealing'); backToHub();
}
window.devCut = (tier) => {   // dev only: play a cutscene where you stand, nothing is saved
  closePanel(); const want = tier === 3 ? 1e9 : tier === 2 ? 4.2e6 : 25000;
  let p = SS.PLANTS[0]; for (const q of SS.PLANTS) if (q.odds <= want) p = q;
  const m = tier === 2 ? SS.MUTS[4].bit : 0, d = SS.describe(p.id, m);
  G.fly = { p: p.id, m, zone: 0, dist: 14, u: null, d, lx: 0 }; G.sprout = { x: 0, z: 14, t: 1.8, d, res: G.fly, done: true, tagged: true };
  G.mode = 'cut'; Cut.play(d, tier, () => showReveal(G.fly));
};

/* ---------- cutscenes for big pulls: 1 = beams and a shockwave, 2 = glitch, 3 = mega rainbow ---------- */
const Cut = {
  on: false, t: 0, fov: 0, shake: 0,
  init() { this.cv = $('cut'); this.x = this.cv.getContext('2d'); addEventListener('pointerdown', () => { if (this.on && this.t > 1 && this.t < this.peak) this.t = this.peak; }); },
  resize() { const dpr = Math.min(2, devicePixelRatio || 1); this.cv.width = innerWidth * dpr; this.cv.height = innerHeight * dpr; this.x.setTransform(dpr, 0, 0, dpr, 0, 0); },
  play(d, tier, done) {
    this.d = d; this.tier = tier; this.cb = done; this.on = true; this.t = 0; this.boomed = false;
    this.peak = tier === 3 ? 4.2 : tier === 2 ? 3.2 : 1.7; this.dur = this.peak + (tier === 3 ? 1.6 : 1.0);
    this.col = d.rar.col; this.cv.classList.remove('hide'); this.resize(); SFX.play('swoop'); if (tier === 2) SFX.play('glitch'); if (tier === 3) SFX.play('mega');
    this.text = tier >= 2 ? (tier === 3 ? 'THE IMPOSSIBLE IS GROWING…' : 'SOMETHING RARE IS GROWING…') : '';
  },
  camAng() { const k = Math.min(1, this.t / this.peak); return (1 - Math.pow(1 - k, 3)) * Math.PI * 2 * (this.tier === 3 ? 1.5 : 1); },
  update(dt) {
    if (!this.on) { this.fov *= 0.9; this.shake *= 0.9; return; }
    this.t += dt; const t = this.t, pre = t < this.peak, x = this.x, w = innerWidth, h = innerHeight, tier = this.tier;
    this.fov = pre ? -14 * (t / this.peak) : -14 + Math.min(1, (t - this.peak) * 4) * 14;
    this.shake = pre ? 0.05 + 0.2 * Math.pow(t / this.peak, 2) * tier : Math.max(0, 0.6 - (t - this.peak));
    if (tier === 2 && pre && Math.random() < dt * 6) SFX.play('glitch', 0.5);
    const s = G.sprout, top = s ? GL.proj(s.x, plantHeight(s.d.plant.id, s.res.m) * 0.6, s.z) : null, cx = top ? top[0] : w / 2, cy = top ? top[1] : h / 2;
    const col = tier === 3 ? `hsl(${(t * 160) % 360},100%,65%)` : this.col;
    x.clearRect(0, 0, w, h);
    // darken the edges as it builds
    const k = Math.min(1, t / 0.6), g = x.createRadialGradient(cx, cy, 60, cx, cy, Math.max(w, h) * 0.8);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(${tier === 2 ? '20,0,30' : '0,0,20'},${0.75 * k * (pre ? 1 : Math.max(0, 1 - (t - this.peak) * 1.2))})`);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // spinning beams of light from the plant
    const beams = tier === 3 ? 18 : 12, bk = pre ? Math.min(1, t / this.peak) : Math.max(0, 1 - (t - this.peak) * 1.4);
    x.save(); x.translate(cx, cy); x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < beams; i++) {
      const a = i / beams * Math.PI * 2 + t * (0.5 + tier * 0.3);
      x.fillStyle = tier === 3 ? `hsla(${(i * 40 + t * 200) % 360},100%,60%,${0.22 * bk})` : col; if (tier !== 3) x.globalAlpha = 0.25 * bk;
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, Math.max(w, h), a, a + 0.07 + 0.05 * bk); x.closePath(); x.fill();
      if (tier === 2) { x.fillStyle = '#ff2ad8'; x.globalAlpha = 0.12 * bk; x.beginPath(); x.moveTo(4, 0); x.arc(4, 0, Math.max(w, h), a + 0.02, a + 0.08); x.fill(); x.fillStyle = '#2affff'; x.beginPath(); x.moveTo(-4, 0); x.arc(-4, 0, Math.max(w, h), a - 0.02, a + 0.05); x.fill(); }
    }
    x.restore(); x.globalAlpha = 1;
    // glitch blocks
    if (tier === 2 && pre) for (let i = 0; i < 8; i++) if (Math.random() < 0.5) { x.fillStyle = ['#ff2ad8', '#2affff', '#ffffff', '#000000'][(Math.random() * 4) | 0]; x.globalAlpha = 0.5; x.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 200, 4 + Math.random() * 18); x.globalAlpha = 1; }
    // the build-up text
    if (this.text && pre && t > 0.5) { const n = Math.min(this.text.length, Math.floor((t - 0.5) * 22)); x.font = `${Math.min(46, w / 18)}px "Lilita One"`; x.textAlign = 'center'; x.lineWidth = 7; x.strokeStyle = '#1b1830'; x.fillStyle = tier === 3 ? col : '#ffffff'; const s2 = this.text.slice(0, n), jx = tier === 2 ? (Math.random() - 0.5) * 6 : 0; x.strokeText(s2, w / 2 + jx, h * 0.18); x.fillText(s2, w / 2 + jx, h * 0.18); }
    // the moment: a flash, a shockwave, a burst
    if (!pre && !this.boomed) {
      this.boomed = true; SFX.play('sting'); G.shake = 0.8; $('flash').style.transition = 'none'; $('flash').style.opacity = tier >= 2 ? 1 : 0.7; requestAnimationFrame(() => { $('flash').style.transition = 'opacity .8s'; $('flash').style.opacity = 0; });
      if (s) { const hh = plantHeight(s.d.plant.id, s.res.m); puff(s.x, hh * 0.6, s.z, 70 + tier * 30, tier === 3 ? ['#ff3d6e', '#ffd24a', '#3ddc84', '#4aa3ff', '#b45cff'] : [this.col, '#ffffff', '#ffe066'], { sp: 10 + tier * 3, life: 1.4, size: 0.28, emit: 1, grav: 4, drag: 1.5, spread: hh * 0.5 }); }
    }
    if (!pre) { const r = (t - this.peak) * Math.max(w, h) * 1.1, a = Math.max(0, 1 - (t - this.peak) * 1.3); x.strokeStyle = tier === 3 ? col : this.col; x.globalAlpha = a; x.lineWidth = 18 * a + 2; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke(); x.lineWidth = 6 * a + 1; x.strokeStyle = '#fff'; x.beginPath(); x.arc(cx, cy, r * 0.8, 0, Math.PI * 2); x.stroke(); x.globalAlpha = 1; }
    if (t >= this.dur) { this.on = false; this.cv.classList.add('hide'); x.clearRect(0, 0, w, h); const cb = this.cb; this.cb = null; if (cb) cb(); }
  },
};

/* ---------- drawing the world ---------- */
let STATICS = [];   // every static chunk: the hub's and each zone's
function drawWorld(dt, t) {
  const cam = updateCam(dt, t), z = cam.focus[2], env = envAt(Math.max(z, cam.eye[2] - 10), t);
  GL.begin();
  // draw only the chunks on screen and in range; only those near the focus cast shadows
  const vis = [], near = [], VP = GL.viewProj(cam), f = cam.focus, R = (G.mode === 'walk' ? 42 : 34) + 10, far = QUALITY.far;
  for (const m of STATICS) {
    const b = m.b;
    if (b[2] < cam.eye[2] + far && b[5] > cam.eye[2] - far && GL.inView(VP, b)) vis.push(m);
    if (b[3] > f[0] - R && b[0] < f[0] + R && b[5] > f[2] - R && b[2] < f[2] + R) near.push(m);
  }
  if (G.mode === 'sprout' || G.mode === 'reveal' || G.mode === 'cut') env.amb = (env.amb == null ? 1 : env.amb) * 1.5;   // a stage light on the new plant
  env.shadowStatics = near; env.shadowR = G.mode === 'walk' ? 42 : 34;
  const me = G.me, inHub = cam.eye[2] < 60;
  // you
  if (inHub || G.mode === 'aim' || G.mode === 'wind') {
    const o = { id: G.myId, name: G.name, x: me.x, y: 0, z: me.z, yaw: me.yaw, run: G.mode === 'walk' ? me.run : 0, phase: me.phase, t };
    if (G.mode === 'aim') o.seed = G.prof ? G.prof.seeds.eq : 0;
    if (G.mode === 'wind') { o.pose = 'throw'; o.k = Math.min(1, G.modeT / 0.35); }
    if (['fly', 'sprout', 'reveal', 'cut'].includes(G.mode)) { o.pose = 'throw'; o.k = 1; }
    if (G.mode === 'bar') {   // each rep: pull up fast until the chin clears the bar, then lower slowly
      const a = G.bar.anim == null ? 9 : G.bar.anim; G.bar.anim = a + dt;
      const k = a < 0.13 ? Math.sin(a / 0.13 * Math.PI / 2) : Math.max(0, 1 - (a - 0.13) / 0.32);
      o.pose = 'hang'; o.k = Math.max(k * k * (3 - 2 * k), G.bar.k = lerp(G.bar.k || 0, k, 0.5)); o.barY = 3.69;
    }
    drawAvatar(o);
  }
  if (inHub) {
    for (const o of G.others.values()) {
      const a = { id: o.id, name: o.name, x: o.x, y: 0, z: o.z, yaw: o.yaw, run: o.run, phase: o.phase, t };
      if (o.bar >= 0) { a.pose = 'hang'; a.k = o.k; a.barY = 3.69; } else if (o.st === 1) { a.pose = 'throw'; a.k = 1; }
      drawAvatar(a);
    }
    // the gardens
    const H = SS.HUB, P = G.prof;
    if (P) P.garden.forEach((g, k) => { if (!g) return; const p = SS.slotPos(G.plot, k); drawPlant(p.x, 0.28, p.z, g.p, g.m, t, 1, 0); });
    for (const o of G.others.values()) if (o.plot != null && o.garden) o.garden.forEach((g, k) => { if (!g) return; const p = SS.slotPos(o.plot, k); drawPlant(p.x, 0.28, p.z, g[0], g[1], t, 1, 0); });
    // money floating up from your garden now and then
    if (P && P.ips > 0 && Math.random() < dt * 0.8) { const pl = H.plots[G.plot]; puff(pl.x + (Math.random() - 0.5) * 12, 1, pl.z + (Math.random() - 0.5) * 6, 1, '#4fe08a', { sp: 0.3, up: 0.4, life: 1.2, size: 0.25, grav: -2, emit: 0.4 }); }
  }
  // your seed in the air, and the plant growing where it landed
  if (G.mode === 'fly' && G.fly.pos) { const p = G.fly.pos; drawSeedAt(R3.t(p.x, p.y, p.z), G.prof.seeds.eq, 1.6, t * 2); }
  if (G.sprout) { const s = G.sprout, k = clamp((s.t - 0.35) / 1.1, 0, 1); drawPlant(s.x, 0, s.z, s.d.plant.id, s.res.m, t, G.mode === 'sprout' ? k : 1, 0); if (G.mode === 'sprout' && k > 0 && k < 1 && Math.random() < 0.5) puff(s.x, 0.2, s.z, 2, [SS.ZONES[s.res.zone].gnd, '#ffffff'], { sp: 3, life: 0.5, size: 0.2, grav: 8 }); }
  // other players' seeds flying down the canyon
  for (const f of G.flyers) {
    const u = Math.min(1, f.t / f.T), x = lerp(f.x, f.lx, u), y = lerp(2, 0.3, u) + 4 * Math.min(70, 6 + f.dist * 0.16) * u * (1 - u), zz = lerp(f.z, f.dist, u);
    if (Math.abs(zz - cam.eye[2]) > 200) continue;
    if (u < 1) drawSeedAt(R3.t(x, y, zz), f.seed, 1.4, t * 2); else drawPlant(f.lx, 0, f.dist, f.p, f.m, t, clamp((f.t - f.T) / 1, 0, 1), 0);
  }
  drawParts(dt); drawLeaves(dt, cam.at[0], cam.at[2], [SS.ZONES[env.zone].top, '#8ad84a']);
  flushAlpha();
  GL.frame(cam, env, vis, t);
}

/* ---------- main loop ---------- */
let last = performance.now(), sendT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  if (G.started) {
    G.modeT += dt;
    if (G.mode === 'walk') moveMe(dt);
    if (G.mode === 'aim') { G.aim.t += dt; $('meterMark').style.top = ((1 - meterPos()) * 100) + '%'; }
    if (G.mode === 'wind' && G.modeT > 0.32 && G.fly) beginFlight();
    watchThrow();
    if (G.mode === 'fly') updateFly(dt);
    if (G.mode === 'sprout') updateSprout(dt);
    updateOthers(dt);
    if (G.prof && G.prof.ips > 0) G.prof.money += G.prof.ips * dt * moneyMult();   // ticking up between the server's updates
    sendT -= dt; if (sendT <= 0 && G.ready) { sendT = 0.1; send({ t: 'p', x: +G.me.x.toFixed(2), z: +G.me.z.toFixed(2), yaw: +G.me.yaw.toFixed(2), mv: G.me.run > 0.1 ? 1 : 0, st: ['aim', 'wind', 'fly', 'sprout', 'reveal', 'cut'].includes(G.mode) ? 1 : 0 }); }
    $('touch').classList.toggle('hide', !(IS_TOUCH && G.mode === 'walk' && !G.panel));
    hudTick(dt);
  } else { G.camYaw += dt * 0.08; G.me.yaw = G.camYaw + Math.PI; }
  Cut.update(dt); perfTick(now);
  try { drawWorld(dt, t); } catch (e) { if (!loop.err) { loop.err = 1; console.error(e); } }
  if (G.started) labels(dt);
  spinShop(t, dt);
}
// hold 60fps: if frames run slow for a few seconds, render at a slightly lower resolution (and suggest Low graphics once)
const PERF = { n: 0, sum: 0, prev: 0, told: false };
function perfTick(now) {
  const ms = PERF.prev ? now - PERF.prev : 16; PERF.prev = now; if (ms > 200 || document.hidden) return;
  PERF.sum += ms; if (++PERF.n < 90) return; const avg = PERF.sum / PERF.n; PERF.n = PERF.sum = 0;
  if (avg > 21 && QUALITY.scale > 0.62) QUALITY.scale = Math.max(0.6, QUALITY.scale - 0.1);
  else if (avg < 14 && QUALITY.scale < 1) QUALITY.scale = Math.min(1, QUALITY.scale + 0.05);
  if (avg > 24 && QUALITY.scale <= 0.62 && !QUALITY.low && !PERF.told && G.started) { PERF.told = true; toast('Running slow? Turn on Low graphics in ⚙️ Settings.'); }
}
function boot() {
  if (!GL.init(cv)) { document.body.innerHTML = '<div style="padding:40px;color:#fff;font-family:sans-serif;background:#246">Sorry, Seed Sling needs WebGL2, which this browser doesn\'t support.</div>'; return; }
  STATICS = buildHub(); for (let i = 0; i < SS.ZONES.length; i++) STATICS.push(...buildZone(i));
  Cut.init(); addEventListener('resize', () => { if (Cut.on) Cut.resize(); });
  $('playBtn').onclick = () => {
    SFX.init(); G.started = true; $('splash').classList.add('hide'); $('hud').classList.remove('hide');
    G.me.x = SS.HUB.spawn.x; G.me.z = SS.HUB.spawn.z; G.me.yaw = Math.PI; G.camYaw = Math.PI; G.camPitch = 0.38; renderHUD();
    showBanner('SEED SLING', IS_TOUCH ? 'Walk onto the yellow strip to throw!' : 'WASD to walk. Step onto the yellow strip to throw!', '#7af06a', 3800);
    const played = store.get('seedsling.played', false) || (G.prof && G.prof.throws > 0); store.set('seedsling.played', true);
    setTimeout(() => showNews(false, played), 900);
    if (G.awayMoney) { setTimeout(() => { bigPop('+' + SS.money(G.awayMoney), '#4fe08a'); toast('🌱 Your garden earned ' + SS.money(G.awayMoney) + ' while you were away.'); SFX.play('cash'); G.awayMoney = 0; }, 1500); }
  };
  G.net = new Net(); requestAnimationFrame(loop);
}
boot();
</script>
</body>
</html>
