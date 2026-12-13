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
let idxZone = -2;
const nameHtml = (d) => d.muts.map(k => `<span style="color:${mutCol(k)}">${k}</span> `).join('') + esc(d.plant.name);

/* ---------- version and "what's new" ---------- */
const VERSION = '1.6';
const NEWS = [
  ['1.6', [
    '🌙 Day and night! Lamps light up the hub at dusk and fireflies come out. You can turn it off in Settings.',
    '🦋 A livelier hub: butterflies, gardeners watering the flowers, a splashing fountain and spinning displays over the stands.',
    '🎬 Huge finds now cut the music and play a heartbeat. Every Secret plant has its own cutscene.',
    '📣 When someone finds a 1 in a million plant, everyone on the server sees it.',
    '📖 Tap a plant you\'ve found in the Index to see it spin. 🎉 Confetti when you buy a seed.',
    '🧭 New players get a short tutorial.',
  ]],
  ['1.5', [
    '👀 See other players\' seeds fly down the canyon with their name above them. A rare find lights up a beam you can see from far away.',
    '🍀 Server luck! When anyone finds a Legendary or better, everyone on the server gets 1.5x luck for 60 seconds. Say thanks!',
    '🤝 Safe trading of plants and pets. Open 👥 Players and tap TRADE. You both accept, then a 5-second countdown runs before anything swaps.',
    '❤️ Walk into someone\'s garden to like it (once a day each). Most liked gardens get their own leaderboard.',
    '🏅 New leaderboards: richest, rarest find, strongest, most throws, longest throw and most liked. See them on the hub boards or the 🏅 button.',
    '💬 Chat! Press Enter or tap 💬. Messages pop up in bubbles over your head.',
  ]],
  ['1.4', [
    '🐾 Pets! Hatch eggs at the new Egg Shop. Pets follow you and boost your luck, money, strength or throw distance. Look out for Shiny (1.5x) and Huge (3x) pets!',
    '💪 Five tiers of pull-up bar: wood, iron, gold, crystal and cosmic, each with a bigger strength multiplier. Tap when the gold ring closes on the button for 2x pull-ups, and buy a weight belt for +25% per level.',
    '🌱 Garden upgrades: a bigger fence with 6 more slots, sprinklers, fertiliser and decorations everyone can see (paths, flowers, lamps, a picket fence, a rose arch and a fountain).',
    '🔥 Rebirth at the altar: trade your money and seeds for permanent money and luck bonuses and the Phoenix Seed. Your rebirths show next to your name.',
    '📜 3 daily quests and a weekly quest for Lucky Throws, potions and 💎 gems, plus 45 trophies with titles to show over your head.',
    '📍 Zone sets: find 3 of a zone\'s 5 plants for +5% luck, all 5 for +10% more and that zone\'s seed trail.',
    '💵 Coming back after a while? Collect what your garden made, or do 10 pull-ups to double it.',
  ]],
  ['1.3', [
    '🌱 80 new plants, for 125 in all! Every zone now has its own set of 5 that only grows there (look for 📍 in the Index). Every plant has its own idle animation, and secrets have their own effects.',
    '🗺️ 5 new zones past Glitch End: Candy Coast, Deep Ocean, Clockwork Ruins, Aurora Peaks and The Singularity, up to 1000x zone luck.',
    '🧬 6 new mutations: Electric ⚡, Shadow, Crystal, Celestial ✨, Corrupted and Ancient. Some only drop in certain zones or certain weather.',
    '🌦️ Weather! Rain, snow, thunderstorms, sunbeams, meteor showers and blood moons roll through every few minutes and boost certain mutations.',
    '🌰 6 new seeds (20 in all), each with its own trail. From the Ember Seed on, seeds have perks: extra bounces, extra rings, a wider PERFECT band and more.',
  ]],
  ['1.2', [
    '🏃 Your character runs up the strip and winds up a big overhand throw.',
    '🌟 Hit the gold PERFECT band at the top of the meter for +25% power. Perfects in a row build a combo, up to x1.5!',
    '💫 Boost rings float in the canyon: steer through them (hold left/right, or A/D) for a speed burst and extra distance.',
    '📏 A distance counter, speed lines, a glowing trail and a slow-motion beat with a colour wash as you enter each zone.',
    '🌱 Seeds bounce and dig in, plants grow in three pops, and Rare or better finds build up with a beam of light before the odds slam in.',
    '🎵 Background music that changes with every zone (toggle it with 🎵), and new sounds for everything.',
    '⚡ After 50 throws, turn on Fast throw in Settings for a 2-second throw loop.',
  ]],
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
  const next = SS.SEEDS[SS.topSeed(P.seeds.owned) + 1];  $('shopDot').classList.toggle('hide', !(next && P.money >= next.cost));
  $('dailyDot').classList.toggle('hide', !(nowS() - P.daily.last >= 86400000));
  $('hGems').textContent = '💎 ' + SS.fmt(P.gems || 0); const qr = questsReady(P); $('questDot').classList.toggle('hide', !qr); $('questDot').textContent = qr || '!';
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
  if (G.wx && wxLeft() > 0) { const W = SS.WEATHER[G.wx.k]; chips.push(`<div class="evChip ol" style="background:${W.col};color:#fff">${W.icon} ${W.name} · ${fmtT(wxLeft())}</div>`); }
  if (boostLeft('str') > 0) chips.push(`<div class="evChip ol" style="background:#c78bff">💪 2x Strength · ${fmtT(boostLeft('str'))}</div>`);
  chips.push(sluckChip(), awayChip());
  const html = chips.join(''); if (html !== hudTick.last) { $('evBar').innerHTML = html; hudTick.last = html; }
  if (G.mode === 'bar') renderBar();
  if (['rewards', 'details', 'quests', 'upgrades', 'trade'].includes(G.panel)) refreshPanel();
}
function renderBar() {
  const P = G.prof; if (!P) return; const need = SS.repsNeed(P.barLvl);
  $('lvlN').textContent = P.barLvl; $('lvlFill').style.width = (P.barReps / need * 100) + '%'; $('lvlTxt').textContent = SS.fmt(P.barReps) + '/' + SS.fmt(need); const T = SS.BAR_TIERS[SS.HUB.bars[G.bar ? G.bar.i : 0].tier]; $('tapMult').textContent = fmtMult(strMult() * T.mult) + 'x';
  $('barInfo').innerHTML = `<b style="color:${T.bar}">${T.name}</b> · ${T.mult}x · 🏋️ Belt ${P.belt}/${SS.BELT_MAX}` + (P.belt < SS.BELT_MAX ? ` <button class="gb sm purple ol" onclick="send({t:'belt'})" ${P.money < SS.beltCost(P.belt) ? 'disabled' : ''}>+25% · ${SS.money(SS.beltCost(P.belt))}</button>` : '');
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
      lbl('plot' + i, o ? `${o.me ? 'Your Garden' : esc(o.name) + "'s Garden"}<div class="ps">${SS.money(o.ips || 0)}/s${(o.me ? (G.prof && G.prof.likes) : o.likes) ? ' · ❤️ ' + SS.fmt(o.me ? G.prof.likes : o.likes) : ''}</div>` : `Empty Plot<div class="ps">$0/s</div>`, pl.x, 5.2, pl.z, 'plot', o ? 80 : 45, o ? (o.me ? 3 : 2) : 0);
      if (o) (o.garden || []).forEach((g, k) => { if (!g) return; const p = SS.slotPos(i, k), d = SS.describe(g[0], g[1]), h = plantHeight(g[0], g[1]); lbl('pl' + i + '_' + k, `<span style="color:${d.rar.col}">${esc(d.name)}</span><div class="ps">${SS.money(d.value)}/s</div>`, p.x, h + 0.7, p.z, '', 24, 1); });
    });
    for (const s of HUBW.signs) lbl('sg' + s.text, `<span style="color:#fff">${esc(s.text)}</span>`, s.x, s.y + 1.4, s.z, 'sign', 70, 4);
    for (const o of G.others.values()) lbl('nm' + o.id, nameTag(o, o.name), o.x, (o.bar >= 0 ? 4.6 : 2.6), o.z, '', 40, 5);
    for (const [id, b] of G.bubbles) { if (performance.now() > b.until) { G.bubbles.delete(id); continue; } const o = id === G.myId ? G.me : G.others.get(id); if (o) lbl('bb' + id, `<div class="bub">${esc(b.text)}</div>`, o.x, 3.3, o.z, 'bubL', 45, 8); }
    const P = G.prof; if (P && (P.rb || P.title >= 0) && G.mode === 'walk') lbl('nmMe', nameTag({ rb: P.rb, title: P.title, dev: G.dev }, G.name), G.me.x, 2.6, G.me.z, 'me', 40, 6);
  }
  // other players' seeds down the canyon: their name, then what they found
  for (const f of G.flyers) {
    const u = Math.min(1, f.t / f.T); if (Math.abs(f.dist - G.me.z) > 400 && inHub) continue;
    const x = lerp(f.x, f.lx, u), y = u < 1 ? lerp(2, 0.3, u) + 4 * Math.min(70, 6 + f.dist * 0.16) * u * (1 - u) : 3, z = lerp(f.z, f.dist, u);
    lbl('fl' + f.id, u >= 1 && f.d ? `${esc(f.name)}: <span style="color:${f.d.rar.col}">${esc(f.d.name)}</span>${f.d.rar.i >= 2 ? '<div class="ps">' + SS.odds(f.d.total) + '</div>' : ''}` : esc(f.name), x, y + 1.4, z, 'fly', 160, 2);
  }
  placeLabels();
  if (G.sprout && G.mode !== 'walk') {
    const s = G.sprout, h = plantHeight(s.d.plant.id, s.res.m) * easeOutBack(clamp((s.t - 0.35) / 1.1, 0, 1)), p = GL.proj(s.x, h + 0.6, s.z), T = $('oddsTag');
    if (p) T.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`;
  }
  for (const e of LBL.values()) if (!e.used && e.el.style.display !== 'none') e.el.style.display = 'none';
  boardT += dt; if (boardT > 8) { boardT = 0; boardTab = (boardTab + 1) % BOARDS.length; }
  drawQuads(inHub);
}
function boardHtml() {
  const { title, rows } = boardRows(boardTab);
  return `<h3>${title}</h3>` + (rows.length ? rows.slice(0, 8).map((r, i) => `<div><span>${i + 1}.</span><b>${esc(r[0])}</b><span>${r[1]}</span></div>`).join('') : '<div class="empty">Nobody here yet!</div>');
}

/* ---------- menus ---------- */
const PANELS = {
  shop: { title: 'Seed Shop', ic: '📦', head: '' }, plants: { title: 'Plants', ic: '🌿', head: 'yellow' }, sell: { title: 'Sell Stand', ic: '💵', head: 'green' },
  index: { title: 'Plant Index', ic: '📘', head: 'blue' }, rewards: { title: 'Daily Rewards', ic: '📅', head: '' }, details: { title: 'Luck Details', ic: '🎲', head: 'purple' }, settings: { title: 'Settings', ic: '⚙️', head: 'gray' },
};
Object.assign(PANELS, PANELS14, PANELS15);
let plantTab = 'inv', idxFilter = -1;
function openPanel(id) {
  if (G.mode === 'bar' && !['settings', 'top', 'players'].includes(id)) stopBar();
  if (!['walk', 'bar'].includes(G.mode) && !['settings', 'details', 'trade', 'top', 'players'].includes(id)) return;
  G.panel = id; const D = PANELS[id]; SFX.play('open');
  $('panelTitle').textContent = D.title; $('panelIc').textContent = D.ic; $('panelHead').className = D.head;
  if (id === 'sell' || id === 'plants') plantTab = 'inv';
  $('panel').classList.remove('hide'); $('panelBody').scrollTop = 0; refreshPanel();
}
function closePanel() { if (G.panel === 'trade' && G.trade) send({ t: 'tradeX' }); G.panel = null; $('panel').classList.add('hide'); }
function togglePanel(id) { if (G.panel === id) closePanel(); else openPanel(id); }
$('panelX').onclick = closePanel; $('panel').addEventListener('pointerdown', (e) => { if (e.target.id === 'panel') closePanel(); });
document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => togglePanel(b.dataset.p));
$('detailsBtn').onclick = () => togglePanel('details'); $('setBtn').onclick = () => togglePanel('settings'); $('slotInv').onclick = () => togglePanel('plants');
$('freeBtn').onclick = () => { SFX.init(); send({ t: 'freeLuck' }); };
$('musBtn').onclick = () => { SFX.init(); G.settings.musicOff = !G.settings.musicOff; Music.setOn(!G.settings.musicOff); musIcon(); saveSettings(); };
const musIcon = () => { $('musBtn').textContent = G.settings.musicOff ? '🔇' : '🎵'; $('musBtn').style.opacity = G.settings.musicOff ? 0.6 : 1; };
Music.on = !G.settings.musicOff; Music.vol = G.settings.music == null ? 0.5 : G.settings.music; musIcon();
$('skipBtn').addEventListener('pointerdown', (e) => { e.stopPropagation(); if (G.mode === 'fly') G.fly.skip = true; });
$('slotLucky').onclick = () => { const P = G.prof; if (!P) return; if (!P.lucky) return toast('No Lucky Throws yet. Get them from Daily Rewards!'); send({ t: 'useLucky', on: !P.useLucky }); };
$('prompt').onclick = usePrompt;
$('tapBtn').addEventListener('pointerdown', (e) => { e.stopPropagation(); tapRep(); });
$('stopBtn').onclick = stopBar;
const TIER_COLS = ['#e8e8ee', '#dfe8f0', '#b8e870', '#7ad84a', '#ffd84a', '#9fe6ff', '#c79aff', '#5ae8b8', '#ff9a5a', '#e8f4ff', '#6ac8ff', '#7a4ac8', '#ffb8f0', '#3a3a4a', '#ff9ad0', '#cfe8ff', '#d8a860', '#5ae8b8', '#8a5ad0', '#2a2440', '#ffb05a'];
function refreshPanel() {
  if (!G.panel || !G.prof) return; const body = $('panelBody'), P = G.prof, id = G.panel;
  const keepY = body.scrollTop, row = body.querySelector('.seeds'), keepX = row ? row.scrollLeft : 0;
  let h = '';
  if (id === 'shop') {
    const top = SS.topSeed(P.seeds.owned);
    h += `<div class="note">Seeds are yours forever once bought. Each seed multiplies the luck of every throw and leaves its own trail. From the Ember Seed on, every seed also has a perk ✨. Plant rarer finds to earn faster.</div><div class="seeds">`;
    SS.SEEDS.forEach((S, i) => {
      if (S.rb && !P.seeds.owned.includes(i)) return;   // the Phoenix Seed only comes from rebirth
      const own = P.seeds.owned.includes(i), eq = P.seeds.eq === i, col = TIER_COLS[i] || '#e8e8ee', dark = [11, 13, 18, 19].includes(i);
      const btn = eq ? `<button class="gb gray ol" disabled>EQUIPPED</button>` : own ? `<button class="gb ol" onclick="send({t:'equip',i:${i}})">EQUIP</button>` : i === top + 1 ? `<button class="gb pink ol" onclick="send({t:'buySeed',i:${i}})" ${P.money < S.cost ? 'disabled' : ''}>${SS.money(S.cost)}</button>` : `<button class="gb pink ol" disabled>🔒 ${SS.money(S.cost)}</button>`;
      h += `<div class="seedCard ol" style="background:linear-gradient(180deg,${col},${dark ? '#1a1a2a' : '#fff'} 140%)"><h4>${S.name}</h4><div class="lk">${fmtMult(S.luck)}x LUCK</div><canvas width="340" height="300" data-seed="${i}"></canvas>${S.perk ? `<div class="perk">✨ ${esc(S.perk.text)}</div>` : ''}<div class="tier">Tier ${i + 1}</div>${btn}</div>`;
    });
    h += `</div><div class="row lil" style="margin-top:6px"><div class="grow ol" style="font-size:22px">🌱 Garden slots: ${P.slots}/${slotCap(P)}</div>${P.slots < slotCap(P) ? `<button class="gb green ol" onclick="send({t:'buySlot'})" ${P.money < SS.slotCost(P.slots) ? 'disabled' : ''}>+1 SLOT · ${SS.money(SS.slotCost(P.slots))}</button>` : ''}</div>`;
  }
  if (id === 'plants' || id === 'sell') {
    h += `<div class="tabs"><button class="${plantTab === 'inv' ? 'on' : ''}" onclick="plantTab='inv';refreshPanel()">🎒 Inventory (${P.inv.length}/${SS.INV_MAX})</button><button class="${plantTab === 'garden' ? 'on' : ''}" onclick="plantTab='garden';refreshPanel()">🌱 Garden (${P.garden.filter(Boolean).length}/${P.slots})</button></div>`;
    h += `<div class="row"><button class="gb green sm ol" onclick="send({t:'autoPlant'})">🌱 PLANT MY BEST</button><button class="gb sm ol" onclick="openPanel('upgrades')">🧰 UPGRADES</button>${P.slots < slotCap(P) ? `<button class="gb sm ol" onclick="send({t:'buySlot'})" ${P.money < SS.slotCost(P.slots) ? 'disabled' : ''}>+1 SLOT · ${SS.money(SS.slotCost(P.slots))}</button>` : ''}<span class="grow"></span><span>Sell all unlocked up to</span><select id="sellUpTo" class="opt" style="padding:6px;border-radius:8px;background:#1e2430;color:#fff;border:2px solid #000">${SS.RARITIES.slice(0, 6).map((r, i) => `<option value="${i}" ${i === (G.sellUpTo || 1) ? 'selected' : ''}>${r.k}</option>`).join('')}</select><button class="gb pink sm ol" onclick="G.sellUpTo=+$('sellUpTo').value;send({t:'sellAll',r:G.sellUpTo})">SELL</button></div>`;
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
    h += `<div class="note">Find every plant for permanent luck: ${SS.INDEX_STEPS.map(([a, m]) => `<b>${a * 100}%</b> → ${m}x`).join(' · ')}.${next ? ' Next bonus at ' + Math.round(next[0] * 100) + '%.' : ' You found them all!'} Variants found (with mutations): ${vars}. The dots show which mutations you've found. Plants with a 📍 only grow in that zone.</div>`;
    h += `<details class="note"><summary>🧬 Mutations (${SS.MUTS.length})</summary>${SS.MUTS.map(m => `<div class="kv"><span><b style="color:${m.col}">${m.k}</b> · ${esc(m.desc)}</span><b>1 in ${SS.fmt(m.n)} · ${m.v}x $</b></div>`).join('')}</details>`;
    h += `<div class="tabs">${['All', ...SS.RARITIES.map(r => r.k)].map((k, i) => `<button class="${idxFilter === i - 1 ? 'on' : ''}" style="font-size:13px;padding:6px 2px" onclick="idxFilter=${i - 1};refreshPanel()">${k}</button>`).join('')}</div>`;
    h += `<div class="row"><span>📍 Where it grows:</span><select class="opt" style="padding:6px;border-radius:8px;background:#1e2430;color:#fff;border:2px solid #000" onchange="idxZone=+this.value;refreshPanel()"><option value="-2" ${idxZone === -2 ? 'selected' : ''}>Everywhere</option><option value="-1" ${idxZone === -1 ? 'selected' : ''}>Any zone</option>${SS.ZONES.map((Z, i) => `<option value="${i}" ${idxZone === i ? 'selected' : ''}>Only in ${Z.name}</option>`).join('')}</select></div>`;
    h += '<div class="grid">' + SS.PLANTS.filter(p => (idxFilter < 0 || p.r.i === idxFilter) && (idxZone === -2 || p.z === idxZone)).map(p => { const b = P.index[p.id] || 0, got = !!b; return `<div class="pc ${got ? '' : 'sil'}" ${got ? `onclick="viewPlant(${p.id})" style="cursor:pointer"` : ''}><img src="${plantIcon(p.id, 0, 64, !got)}" alt=""><div class="rr" style="color:${p.r.col}">${p.r.k}</div><div class="nm ol">${got ? esc(p.name) : '???'}</div><div class="od">${SS.odds(p.odds)}</div>${p.z >= 0 ? `<div class="zt">📍 ${SS.ZONES[p.z].name}</div>` : ''}<div class="dots">${SS.MUTS.map((m, i) => `<i title="${m.k}" style="${b & (2 << i) ? 'background:' + m.col : ''}"></i>`).join('')}</div></div>`; }).join('') + '</div>';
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
    const L = luckParts(P.useLucky && P.lucky > 0), tot = luckTot(L);
    h += `<div class="kv"><span>🌰 ${SS.SEEDS[P.seeds.eq].name}</span><b>${fmtMult(L.seed)}x</b></div><div class="kv"><span>🍀 Free Luck / daily boost</span><b>${fmtMult(L.free)}x</b></div><div class="kv"><span>⚡ Server event</span><b>${fmtMult(L.event)}x</b></div><div class="kv"><span>🎯 Lucky Throw</span><b>${fmtMult(L.lucky)}x</b></div><div class="kv"><span>📘 Index bonus</span><b>${fmtMult(L.index)}x</b></div><div class="kv"><span>🔥 Rebirths (${P.rb || 0})</span><b>${fmtMult(L.rebirth)}x</b></div><div class="kv"><span>🐾 Pets</span><b>${fmtMult(L.pets)}x</b></div><div class="kv"><span>📍 Zone sets</span><b>${fmtMult(L.zones)}x</b></div><div class="kv"><span>🍀 Server luck${sluckLeft() > 0 ? ' (thanks ' + esc(G.sluck.by) + '!)' : ''}</span><b>${fmtMult(L.server)}x</b></div><div class="kv" style="background:rgba(160,90,255,.4)"><span>Total, before the zone</span><b>${fmtMult(tot)}x</b></div>`;
    if (G.wx && wxLeft() > 0) { const W = SS.WEATHER[G.wx.k]; h += `<div class="kv" style="background:rgba(80,140,255,.3)"><span>${W.icon} ${W.name}: ${esc(W.desc)}</span><b>${fmtT(wxLeft())}</b></div>`; }
    else h += `<div class="kv"><span>🌦️ Weather</span><b>Clear</b></div>`;
    const pk = SS.SEEDS[P.seeds.eq].perk; if (pk) h += `<div class="kv"><span>✨ Seed perk</span><b>${esc(pk.text)}</b></div>`;
    h += `<div class="note" style="margin-top:10px">The zone where your seed lands multiplies it again. Throw power = meter × (1 + strength/100). Your strength: <b>${SS.fmt(P.strength)}</b> (+${SS.fmt(Math.round(P.strength / 100))}).</div>`;
    const reach = SS.distOf(SS.throwPower(1, P.strength));
    h += SS.ZONES.map(Z => `<div class="kv" style="${reach >= Z.s ? '' : 'opacity:.55'}"><span><span style="color:${Z.top === '#ffffff' ? '#9fd8ff' : Z.top}">■</span> ${Z.name} <small>(${Z.s} m)</small></span><span>${reach >= Z.s ? '✅' : '💪 ' + SS.fmt(Math.ceil(SS.strengthFor(Z.s)))}</span><b>${Z.luck}x → ${fmtMult(tot * Z.luck)}x</b></div>`).join('');
  }
  if (id === 'settings') {
    h += `<div class="opt"><span>🔊 Sound</span><input type="range" min="0" max="1" step="0.05" value="${G.settings.sfx}" oninput="G.settings.sfx=+this.value;SFX.setVol(+this.value);saveSettings()"></div>`;
    h += `<div class="opt"><span>🎵 Music</span><input type="range" min="0" max="1" step="0.05" value="${G.settings.music == null ? 0.5 : G.settings.music}" oninput="G.settings.music=+this.value;Music.setVol(+this.value);saveSettings()"></div>`;
    h += P.throws >= SS.FAST_AFTER ? `<div class="opt"><span>⚡ Fast throw (the whole throw takes about 2 seconds; Rare and better still get their full moment)</span><button class="tg ${G.settings.fast ? 'on' : ''}" onclick="G.settings.fast=!G.settings.fast;saveSettings();refreshPanel()"></button></div>` : `<div class="opt" style="opacity:.55"><span>⚡ Fast throw unlocks after ${SS.FAST_AFTER} throws (${P.throws}/${SS.FAST_AFTER})</span></div>`;
    h += `<div class="opt"><span>🐢 Low graphics (smoother on Chromebooks and phones)</span><button class="tg ${QUALITY.low ? 'on' : ''}" onclick="setLowGraphics(!QUALITY.low);G.settings.low=QUALITY.low;saveSettings();refreshPanel()"></button></div>`;
    h += `<div class="opt" style="${QUALITY.low ? 'opacity:.5' : ''}"><span>🌗 Shadows${QUALITY.low ? ' (off in Low graphics)' : ''}</span><button class="tg ${QUALITY.shadows && !QUALITY.low ? 'on' : ''}" onclick="QUALITY.shadows=!QUALITY.shadows;G.settings.shadows=QUALITY.shadows;saveSettings();refreshPanel()" ${QUALITY.low ? 'disabled' : ''}></button></div>`;
    h += `<div class="opt"><span>🌙 Day and night (nights are darker, with lamps and fireflies)</span><button class="tg ${G.settings.noNight ? '' : 'on'}" onclick="G.settings.noNight=!G.settings.noNight;saveSettings();refreshPanel()"></button></div>`;
    h += `<div class="opt"><span>🖱️ Camera speed</span><input type="range" min="0.3" max="2" step="0.1" value="${G.settings.sens || 1}" oninput="G.settings.sens=+this.value;saveSettings()"></div>`;
    if (G.guest) h += `<div class="opt"><span>Playing as a guest (progress is saved in this browser). <a href="/" style="color:#9fe0ff">Log in on Bluu</a> to save it to your account and join the leaderboards.</span></div>`;
    h += `<div class="opt"><span>📰 Seed Sling v${VERSION}</span><button class="gb sm ol" onclick="showNews(true)">WHAT'S NEW</button></div>`;
    h += `<div class="note" style="margin-top:12px">Controls: WASD to walk, drag to look, scroll to zoom. Walk onto the yellow strip to throw, then tap/click/Space to stop the meter. E to use stands and the pull-up bar. I = Index, B = Shop, P = Plants, R = Daily, Q = Quests, F = Pets.</div>`;
    if (G.dev) {
      h += `<div class="lil ol" style="font-size:24px;margin:10px 0">🛠 Dev tools</div><div class="row"><input id="dvV" type="text" value="1M" style="width:90px;padding:6px;border-radius:8px;background:#1e2430;color:#fff;border:2px solid #000"><button class="gb sm ol" onclick="send({t:'dev',c:'money',v:$('dvV').value})">+ MONEY</button><button class="gb sm ol" onclick="send({t:'dev',c:'strength',v:$('dvV').value})">SET STRENGTH</button><button class="gb sm ol" onclick="send({t:'dev',c:'lucky'})">+5 LUCKY</button></div>`;
      h += `<div class="row"><select id="dvP" style="padding:6px;border-radius:8px;background:#1e2430;color:#fff;border:2px solid #000">${SS.PLANTS.map(p => `<option value="${p.id}">${esc(p.name)} (${SS.odds(p.odds)})</option>`).join('')}</select>${SS.MUTS.map((m, i) => `<label style="font-size:12px"><input type="checkbox" class="dvM" value="${m.bit}">${m.k}</label>`).join('')}<button class="gb sm ol" onclick="send({t:'dev',c:'force',p:+$('dvP').value,m:[...document.querySelectorAll('.dvM:checked')].reduce((a,c)=>a|+c.value,0)})">FORCE NEXT THROW</button></div>`;
      h += `<div class="row">${Object.keys(SS.EVENTS).map(k => `<button class="gb sm ol" onclick="send({t:'dev',c:'event',v:'${k}'})">${SS.EVENTS[k].name}</button>`).join('')}<button class="gb sm red ol" onclick="send({t:'dev',c:'event',v:'end'})">END EVENT</button></div>`;
      h += `<div class="row">${Object.keys(SS.WEATHER).map(k => `<button class="gb sm ol" onclick="send({t:'dev',c:'weather',v:'${k}'})">${SS.WEATHER[k].icon} ${SS.WEATHER[k].name}</button>`).join('')}<button class="gb sm red ol" onclick="send({t:'dev',c:'weather',v:'end'})">CLEAR</button></div>`;
      h += `<div class="row"><button class="gb sm ol" onclick="send({t:'dev',c:'gems'})">+100 GEMS</button><button class="gb sm ol" onclick="send({t:'dev',c:'away'})">TEST AWAY POPUP</button><select id="dvPet" style="padding:6px;border-radius:8px;background:#1e2430;color:#fff;border:2px solid #000">${SS.PETS.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('')}</select><button class="gb sm ol" onclick="send({t:'dev',c:'pet',k:+$('dvPet').value})">GIVE PET</button><button class="gb sm ol" onclick="send({t:'dev',c:'pet',k:+$('dvPet').value,s:1,h:1})">HUGE SHINY</button><button class="gb sm ol" onclick="hatchShow({e:0,pet:{k:+$('dvPet').value,s:0,h:0}})">TEST HATCH</button></div>`;
      h += `<div class="row"><button class="gb sm purple ol" onclick="devCut(1)">TEST CUTSCENE 1</button><button class="gb sm purple ol" onclick="devCut(2)">TEST 1 IN 1M+</button><button class="gb sm purple ol" onclick="devCut(3)">TEST 1 IN 1B+</button></div>`;
    }
  }
  if (PANELS14[id]) h += panel14(id, P);
  if (PANELS15[id]) h += panel15(id, P);
  body.innerHTML = h; body.scrollTop = keepY; const r2 = body.querySelector('.seeds'); if (r2) r2.scrollLeft = keepX;
}
window.saveSettings = () => store.set('seedsling.settings', G.settings);
// spin the seeds in the shop
let shopSpinT = 0;
function spinShop(t, dt) {
  shopSpinT -= dt; if (shopSpinT > 0) return; shopSpinT = 1 / 30;
  if (G.panel === 'shop' || G.panel === 'rebirth') for (const c of document.querySelectorAll('canvas[data-seed]')) drawSeedCard(c, +c.dataset.seed, t);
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
    <div id="rvNote" class="ol">${res.sold ? 'Your inventory was full, so it was sold for ' + SS.money(res.sold) + '.' : 'Landed in ' + SS.ZONES[res.zone].name + ' (' + SS.ZONES[res.zone].luck + 'x zone luck) · ' + Math.round(res.dist) + ' m' + (res.wx && SS.WEATHER[res.wx] ? ' · ' + SS.WEATHER[res.wx].icon + ' ' + SS.WEATHER[res.wx].name : '') + (res.hits ? ' · ' + res.hits + ' boost ring' + (res.hits > 1 ? 's' : '') : '') + ' · GO BACK keeps it'}</div>
    <div id="rvBtns">${res.u != null ? `<button class="gb pink ol" id="rvSell">SELL ${SS.money(SS.sellPrice(res.p, res.m))}</button>` : ''}${free ? '<button class="gb green ol" id="rvPlant">PLANT IT</button>' : ''}<button class="gb ol" id="rvBack">GO BACK</button></div>`;
  $('reveal').classList.remove('hide'); document.body.classList.add('revealing');
  if ($('rvSell')) $('rvSell').onclick = () => revealGo('sell'); if ($('rvPlant')) $('rvPlant').onclick = () => revealGo('plant'); $('rvBack').onclick = () => revealGo(false);
  SFX.play('rar', d.rar.i); if (res.first) setTimeout(() => SFX.play('new'), 300);
  if (d.rar.i >= SS.RAR.Rare.i) { $('rvOdds').classList.add('slam'); setTimeout(() => SFX.play('slam', 0.6), 350); }
  if (d.rar.i >= SS.RAR.Epic.i) vibrate([30, 40, 30]);
  G.revealRes = res; G.revealAt = performance.now(); tutReveal();
}
function revealGo(what) {
  if (G.mode !== 'reveal' || performance.now() - G.revealAt < 350) return;
  const res = G.revealRes;
  if (what === 'sell' && res.u != null) send({ t: 'sell', u: res.u });
  if (what === 'plant' && res.u != null) send({ t: 'plant', u: res.u });
  $('reveal').classList.add('hide'); document.body.classList.remove('revealing'); backToHub(); tutKeep(what);
}
window.devCut = (tier) => {   // dev only: play a cutscene where you stand, nothing is saved
  closePanel(); const want = tier === 3 ? 1e9 : tier === 2 ? 4.2e6 : 25000;
  let p = SS.PLANTS[0]; for (const q of SS.PLANTS) if (q.odds <= want) p = q;
  const m = tier === 2 ? SS.MUTS[4].bit : 0, d = SS.describe(p.id, m);
  G.fly = null; G.sprout = { x: 0, z: 14, t: 1.8, d, res: { p: p.id, m, zone: 0, dist: 14, u: null }, done: true, tagged: true };
  G.mode = 'cut'; Cut.play(d, tier, () => showReveal(G.sprout.res));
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
    this.sec = d.rar.k === 'Secret' ? SECRET_CUTS[d.plant.id] || null : null; if (this.sec) this.text = this.sec.text;
    this.beatAt = 0.15; if (tier >= 2) Music.cut(this.dur + 0.4);
  },
  camAng() { const k = Math.min(1, this.t / this.peak); return (1 - Math.pow(1 - k, 3)) * Math.PI * 2 * (this.tier === 3 ? 1.5 : 1); },
  update(dt) {
    if (!this.on) { this.fov *= 0.9; this.shake *= 0.9; return; }
    this.t += dt; const t = this.t, pre = t < this.peak, x = this.x, w = innerWidth, h = innerHeight, tier = this.tier;
    this.fov = pre ? -14 * (t / this.peak) : -14 + Math.min(1, (t - this.peak) * 4) * 14;
    this.shake = pre ? 0.05 + 0.2 * Math.pow(t / this.peak, 2) * tier : Math.max(0, 0.6 - (t - this.peak));
    if (tier === 2 && pre && Math.random() < dt * 6) SFX.play('glitch', 0.5);
    if (tier >= 2 && pre && t >= this.beatAt) { SFX.play('heart', 0.6 + 0.6 * t / this.peak); this.beatAt = t + lerp(0.9, 0.38, t / this.peak); vibrate(25); }
    const s = G.sprout, top = s ? GL.proj(s.x, plantHeight(s.d.plant.id, s.res.m) * 0.6, s.z) : null, cx = top ? top[0] : w / 2, cy = top ? top[1] : h / 2;
    const sec = this.sec, col = sec ? sec.cols[Math.floor(t * 3) % sec.cols.length] : tier === 3 ? `hsl(${(t * 160) % 360},100%,65%)` : this.col;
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
      x.fillStyle = sec ? sec.cols[i % sec.cols.length] : tier === 3 ? `hsla(${(i * 40 + t * 200) % 360},100%,60%,${0.22 * bk})` : col; if (tier !== 3 || sec) x.globalAlpha = 0.25 * bk;
      x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, Math.max(w, h), a, a + 0.07 + 0.05 * bk); x.closePath(); x.fill();
      if (tier === 2) { x.fillStyle = '#ff2ad8'; x.globalAlpha = 0.12 * bk; x.beginPath(); x.moveTo(4, 0); x.arc(4, 0, Math.max(w, h), a + 0.02, a + 0.08); x.fill(); x.fillStyle = '#2affff'; x.beginPath(); x.moveTo(-4, 0); x.arc(-4, 0, Math.max(w, h), a - 0.02, a + 0.05); x.fill(); }
    }
    x.restore(); x.globalAlpha = 1;
    if (sec) secretFx(x, sec, t, w, h, cx, cy, Math.min(1, t / this.peak), pre);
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
    if (G.mode === 'wind') {   // run up the strip holding the seed, then a big overhand throw
      const w = G.wind; o.seed = w.released ? null : (G.prof ? G.prof.seeds.eq : 0);
      if (G.modeT < w.runT) { o.run = 1; o.phase = me.phase; o.lean = 0.25; }
      else { o.pose = 'throw'; o.k = clamp((G.modeT - w.runT) / w.throwT, 0, 1); o.lean = o.k > 0.5 ? (o.k - 0.5) * 0.7 : -o.k * 0.3; }
    }
    if (['fly', 'land', 'sprout', 'reveal', 'cut'].includes(G.mode)) { o.pose = 'throw'; o.k = 1; o.lean = 0.3; }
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
    // pets following everyone, and the garden extras (bigger fence, decorations)
    const H = SS.HUB, P = G.prof;
    drawHubLife(dt, t); drawTut(t);
    if (P) { updatePets(G.me, myPetList(), dt, t, me.x, me.z, me.yaw); if (P.fence || (P.deco & P.decoOn)) drawGardenExtras(G.plot, P.deco & P.decoOn, P.fence, t); }
    for (const o of G.others.values()) { if (o.pets && o.pets.length) updatePets(o, o.pets, dt, t, o.x, o.z, o.yaw); if (o.plot != null && (o.deco || o.fence)) drawGardenExtras(o.plot, o.deco || 0, o.fence, t); }
    // the gardens
    if (P) P.garden.forEach((g, k) => { if (!g) return; const p = SS.slotPos(G.plot, k); drawPlant(p.x, 0.28, p.z, g.p, g.m, t, 1, 0); });
    for (const o of G.others.values()) if (o.plot != null && o.garden) o.garden.forEach((g, k) => { if (!g) return; const p = SS.slotPos(o.plot, k); drawPlant(p.x, 0.28, p.z, g[0], g[1], t, 1, 0); });
    // money floating up from your garden now and then
    if (P && P.ips > 0 && Math.random() < dt * 0.8) { const pl = H.plots[G.plot]; puff(pl.x + (Math.random() - 0.5) * 12, 1, pl.z + (Math.random() - 0.5) * 6, 1, '#4fe08a', { sp: 0.3, up: 0.4, life: 1.2, size: 0.25, grav: -2, emit: 0.4 }); }
  }
  // your seed in the air (spinning, with a glowing trail and the boost rings ahead), landing, and the plant growing
  if ((G.mode === 'fly' || G.mode === 'land') && G.fly && G.fly.pos) drawFlight(G.fly, t, dt);
  if (G.sprout) {
    const s = G.sprout, g = G.mode === 'sprout' ? growAt(s.t) : 1;
    drawPlant(s.x, 0, s.z, s.d.plant.id, s.res.m, t, g, 0);
    if (G.mode === 'sprout' && g < 1 && Math.random() < 0.4) puff(s.x, 0.2, s.z, 2, [SS.ZONES[s.res.zone].gnd, '#ffffff'], { sp: 3, life: 0.5, size: 0.2, grav: 8 });
    drawGroundRing(s, t);
    if (s.beam > 0) drawBeam(s, t);
  }
  // other players' seeds flying down the canyon
  for (const f of G.flyers) {
    const u = Math.min(1, f.t / f.T), x = lerp(f.x, f.lx, u), y = lerp(2, 0.3, u) + 4 * Math.min(70, 6 + f.dist * 0.16) * u * (1 - u), zz = lerp(f.z, f.dist, u);
    if (Math.abs(zz - cam.eye[2]) > 200) continue;
    if (u < 1) drawSeedAt(R3.t(x, y, zz), f.seed, 1.4, t * 2); else if (f.p != null) { drawPlant(f.lx, 0, f.dist, f.p, f.m, t, clamp((f.t - f.T) / 1, 0, 1), 0); if (f.d && f.d.rar.i >= SS.RAR.Rare.i) drawFlyerBeam(f, t); }
  }
  drawParts(dt); drawLeaves(dt, cam.at[0], cam.at[2], [SS.ZONES[env.zone].top, '#8ad84a'], SS.ZONES[env.zone].fx);
  const wk = wxK(); if (wk && (inHub || env.zone !== 12)) drawWeather(dt, cam.eye[0], cam.eye[1], cam.eye[2], wk.k, wk.a);
  flushAlpha();
  GL.frame(cam, env, vis, t);
}

/* ---------- the flight: seed, trail, rings ---------- */
const RING_COL = hex('#7af0ff'), RING_HIT = hex('#ffe066');
function drawFlight(f, t, dt) {
  const p = f.pos, S = SS.SEEDS[G.prof.seeds.eq], tc = C(S.col), ta = C(S.acc);
  // the spinning seed
  const spin = G.mode === 'fly' ? f.spin : 0;
  drawSeedAt(R3.mul(R3.t(p.x, p.y, p.z), R3.mul(R3.rx(spin), R3.rz(spin * 0.6))), G.prof.seeds.eq, 1.6, 0);
  // a glowing trail in the seed's colours, plus particles that are different for every seed
  if (G.mode === 'fly') {
    const rb = S.trail === 'prism' || S.trail === 'aurora';
    for (let i = 0; i < f.trail.length - 1; i++) {
      const q = f.trail[i], k = i / f.trail.length, s = 0.08 + k * 0.28 + f.boostT * 0.15;
      const col = rb ? hsl(((S.trail === 'aurora' ? 0.3 + 0.25 * Math.sin(i * 0.3 + t) : i * 0.04 + t * 0.3) % 1 + 1) % 1, 0.9, 0.6) : i % 2 ? tc : ta;
      P(R3.mul(R3.t(q.x, q.y, q.z), R3.mul(R3.ry(i * 0.7 + t * 3), R3.s(s, s, s))), col, 1, 0.15 + k * 0.6);
    }
    if (!QUALITY.low || Math.random() < 0.5) { const zt = G.prof.trail; if (zt >= 0 && SS.ZONES[zt]) { const Z = SS.ZONES[zt]; puff(p.x, p.y, p.z - 0.3, 2, [Z.top, Z.gnd, '#ffffff'], { sp: 0.9, life: 1.1, size: 0.22, emit: 1, grav: 0, drag: 1 }); } else trailFx(S, p, t); }
  }
  // the boost rings still ahead: a square of glowing blocks, spinning slowly; pop in as you get close
  for (let k = f.done; k < f.path.rings.length; k++) {
    const r = f.path.rings[k], ahead = r.z - p.z; if (ahead > 110 || ahead < -2) continue;
    const pop = clamp((110 - ahead) / 18, 0, 1), RR = ringR(), R = RR * easeOutBack(pop), n = 14 + Math.round((RR - SS.RING_R) * 6), near = Math.abs(f.x - r.x) < RR;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + t * 1.2, bx = r.x + Math.cos(a) * R, by = r.y + Math.sin(a) * R;
      P(R3.mul(R3.t(bx, by, r.z), R3.mul(R3.rz(a), R3.s(0.34, 0.5, 0.34))), near ? RING_HIT : RING_COL, 1, 0.9);
    }
    if (pop > 0.5 && Math.random() < 0.3) puff(r.x + (Math.random() - 0.5) * R * 2, r.y + (Math.random() - 0.5) * R * 2, r.z, 1, ['#7af0ff', '#ffffff'], { sp: 0.4, life: 0.6, size: 0.12, emit: 1, grav: 0 });
  }
}
// each seed leaves its own kind of trail
const TRAIL = {
  dust: [['#c89a6a', '#8a5a36'], { sp: 0.6, life: 0.6, size: 0.18, grav: 4 }],
  pebble: [['#9aa0a8', '#d8dce0', '#6a7078'], { sp: 0.8, life: 0.7, size: 0.14, grav: 14 }],
  leaf: [['#5ac03a', '#8af07a', '#c8e050'], { sp: 1, life: 1, size: 0.2, grav: 2, drag: 2 }],
  clover: [['#3ac04a', '#8af07a', '#ffffff'], { sp: 0.8, life: 0.8, size: 0.16, emit: 0.6, grav: 1 }],
  honey: [['#ffb81f', '#ffd84a', '#e89a10'], { sp: 0.3, life: 0.8, size: 0.16, emit: 0.3, grav: 10 }],
  snow: [['#ffffff', '#dff8ff'], { sp: 1, life: 1.4, size: 0.12, emit: 0.5, grav: 1, drag: 1.5 }],
  gem: [['#a05aff', '#e0c0ff', '#ffffff'], { sp: 1.6, life: 0.5, size: 0.12, emit: 1, grav: 0 }],
  spore: [['#3affc8', '#ff6ad8'], { sp: 0.7, life: 1.4, size: 0.12, emit: 0.8, grav: -0.6, drag: 1 }],
  fire: [['#ff5a1a', '#ffd23a', '#ff8a1a'], { sp: 1.2, life: 0.5, size: 0.22, emit: 1, grav: -4 }],
  cloud: [['#ffffff', '#e8f4ff'], { sp: 0.5, life: 1, size: 0.5, emit: 0.3, grav: -0.3, drag: 2 }],
  comet: [['#4ad0ff', '#ffffff', '#9fe8ff'], { sp: 0.4, life: 0.9, size: 0.26, emit: 1, grav: 0 }],
  void: [['#2a0a4a', '#c04aff', '#05020c'], { sp: 0.8, life: 0.9, size: 0.2, emit: 0.7, grav: 0, drag: 1 }],
  prism: [null, { sp: 1, life: 0.8, size: 0.16, emit: 1, grav: 0 }],
  glitch: [['#ff2ad8', '#2affff', '#ffffff', '#0a0a12'], { sp: 2.5, life: 0.3, size: 0.2, emit: 1, grav: 0, spread: 1.5 }],
  candy: [['#ff7ab0', '#ffffff', '#ffd21f', '#5ad8ff'], { sp: 2, life: 0.9, size: 0.14, emit: 0.4, grav: 6 }],
  bubble: [['#bff8ff', '#ffffff', '#9fd8ff'], { sp: 0.5, life: 1.3, size: 0.18, emit: 0.4, grav: -2.5 }],
  spark: [['#ffe94a', '#ffffff', '#ff9a1a'], { sp: 5, life: 0.3, size: 0.08, emit: 1, grav: 8 }],
  aurora: [['#3affb0', '#d070ff', '#4ad0ff'], { sp: 0.6, life: 1.2, size: 0.16, emit: 1, grav: -0.3, drag: 1 }],
  nebula: [['#5a2aa0', '#ff8ad8', '#4ad0ff'], { sp: 0.6, life: 1.4, size: 0.45, emit: 0.7, grav: 0, drag: 2 }],
  phoenix: [['#ff5a1a', '#ffd23a', '#ff9a3a', '#ffffff'], { sp: 1.6, life: 0.7, size: 0.26, emit: 1, grav: -5, spread: 0.6 }],
  singularity: [['#ffffff', '#05020c', '#7a4aff'], { sp: 0.3, life: 0.8, size: 0.18, emit: 1, grav: 0 }],
};
function trailFx(S, p, t) {
  const T = TRAIL[S.trail] || TRAIL.dust, cols = T[0] || [hsl((t * 0.5) % 1, 0.9, 0.6), hsl((t * 0.5 + 0.33) % 1, 0.9, 0.6), hsl((t * 0.5 + 0.66) % 1, 0.9, 0.6)];
  puff(p.x, p.y, p.z - 0.3, S.trail === 'cloud' || S.trail === 'nebula' ? 1 : 2, cols, T[1]);
  if (S.trail === 'singularity') for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + t * 4; P(R3.mul(R3.t(p.x + Math.cos(a) * 0.9, p.y + Math.sin(a) * 0.9, p.z), R3.s(0.12, 0.12, 0.12)), [1, 1, 1], 1, 0.8); }
}
// the rarity's colour lights up the ground in a ring that spreads out from the plant
function drawGroundRing(s, t) {
  const k = clamp((s.t - 0.82) / 0.6, 0, 1); if (k <= 0) return;
  const col = C(s.d.rar.col), R = 0.6 + easeOutBack(k) * (1.6 + s.d.rar.i * 0.35), n = 22, a0 = s.d.rar.i >= 2 ? 0.75 : 0.55 * (1 - k * 0.5);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P(R3.mul(R3.t(s.x + Math.cos(a) * R, 0.04, s.z + Math.sin(a) * R), R3.mul(R3.ry(-a), R3.s(0.3, 0.06, R * 0.3))), col, 1, a0); }
}
// a beam of light shooting up in the rarity's colour, brighter and wider the rarer
function drawBeam(s, t) {
  const col = C(s.d.rar.col), k = s.beam, r = s.d.rar.i, w = (0.5 + r * 0.25) * (0.4 + k * 0.8), h = 60 * Math.min(1, k * 3);
  P(R3.mul(R3.t(s.x, h / 2, s.z), R3.mul(R3.ry(t * 0.8), R3.s(w, h, w))), col, 1, 0.35 + 0.3 * k);
  P(R3.mul(R3.t(s.x, h / 2, s.z), R3.mul(R3.ry(-t * 1.3), R3.s(w * 0.45, h, w * 0.45))), [1, 1, 1], 1, 0.5 + 0.4 * k);
  if (Math.random() < 0.6) puff(s.x + (Math.random() - 0.5) * w, Math.random() * 3, s.z + (Math.random() - 0.5) * w, 1, [s.d.rar.col, '#ffffff'], { sp: 0.5, life: 1.2, size: 0.18, emit: 1, grav: -8 });
}
/* ---------- screen effects: flash, colour wash, darkening, speed lines ---------- */
function flash(col, a) { const f = $('flash'); f.style.transition = 'none'; f.style.background = col || '#fff'; f.style.opacity = a == null ? 0.7 : a; requestAnimationFrame(() => { f.style.transition = 'opacity .5s'; f.style.opacity = 0; }); }
function wash(col) { const w = $('wash'); w.style.transition = 'none'; w.style.background = `radial-gradient(circle at 50% 50%,transparent 20%,${col})`; w.style.opacity = 0.75; requestAnimationFrame(() => { w.style.transition = 'opacity 1.1s'; w.style.opacity = 0; }); }
function dark(a) { $('dark').style.opacity = a; }
const FX = { cv: null, x: null, lines: [] };
function drawFx(dt) {
  if (!FX.cv) { FX.cv = $('fx'); FX.x = FX.cv.getContext('2d'); }
  const cv = FX.cv, x = FX.x, w = innerWidth, h = innerHeight, f = G.fly, on = G.mode === 'fly' && f && !QUALITY.low;
  if (!on) { if (FX.was) { x.clearRect(0, 0, cv.width, cv.height); FX.was = false; FX.lines.length = 0; } return; }
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  FX.was = true; x.clearRect(0, 0, w, h);
  // speed lines streaming out from the middle: more and longer when going fast or boosting
  const sp = (f.fast || f.skip ? 1 : 0.45) + f.boostT * 1.2, n = Math.round(10 + sp * 26);
  while (FX.lines.length < n) FX.lines.push({ a: Math.random() * Math.PI * 2, r: 0.25 + Math.random() * 0.4, v: 0.8 + Math.random() * 1.4, l: 0.05 + Math.random() * 0.12 });
  if (FX.lines.length > n) FX.lines.length = n;
  const cx = w / 2, cy = h * 0.45, R = Math.hypot(w, h) / 2;
  x.lineCap = 'round';
  for (const L of FX.lines) {
    L.r += dt * L.v * (0.6 + sp); if (L.r > 1.1) { L.r = 0.25 + Math.random() * 0.2; L.a = Math.random() * Math.PI * 2; }
    const r0 = L.r * R, r1 = (L.r + L.l * (0.6 + sp)) * R, al = Math.min(0.55, (L.r - 0.25) * 1.2) * Math.min(1, sp);
    x.strokeStyle = f.boostT > 0.1 ? `rgba(160,240,255,${al})` : `rgba(255,255,255,${al})`; x.lineWidth = 2 + L.v;
    x.beginPath(); x.moveTo(cx + Math.cos(L.a) * r0, cy + Math.sin(L.a) * r0); x.lineTo(cx + Math.cos(L.a) * r1, cy + Math.sin(L.a) * r1); x.stroke();
  }
}

/* ---------- main loop ---------- */
let last = performance.now(), sendT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  if (G.started) {
    G.modeT += dt;
    if (G.mode === 'walk') moveMe(dt);
    if (G.mode === 'aim') {   // the marker waits at the bottom until you can throw again
      const ready = throwReady(); if (ready) G.aim.t += dt; else G.aim.t = 0;
      $('meter').classList.toggle('wait', !ready); $('meterMark').style.top = ((1 - meterPos()) * 100) + '%';
    }
    if (G.mode === 'wind') updateWind(dt);
    watchThrow();
    if (G.mode === 'fly') updateFly(dt);
    if (G.mode === 'land') updateLand(dt);
    if (G.mode === 'sprout') updateSprout(dt);
    updateOthers(dt);
    if (G.prof && G.prof.ips > 0) G.prof.money += G.prof.ips * dt * moneyMult();   // ticking up between the server's updates
    sendT -= dt; if (sendT <= 0 && G.ready) { sendT = 0.1; send({ t: 'p', x: +G.me.x.toFixed(2), z: +G.me.z.toFixed(2), yaw: +G.me.yaw.toFixed(2), mv: G.me.run > 0.1 ? 1 : 0, st: ['aim', 'wind', 'fly', 'land', 'sprout', 'reveal', 'cut'].includes(G.mode) ? 1 : 0 }); }
    $('touch').classList.toggle('hide', !(IS_TOUCH && G.mode === 'walk' && !G.panel));
    hudTick(dt); beatTick(); viewTick(dt);
    if (G.prof && !tut.tried) { tut.tried = 1; tutStart(); } else if (tut.step === 4) tutCheck();
    if (IS_TOUCH) $('stick').classList.toggle('idle', !STICK.on && performance.now() - STICK.last > 2500);
  } else { G.camYaw += dt * 0.08; G.me.yaw = G.camYaw + Math.PI; }
  Cut.update(dt); perfTick(now);
  // thunderstorms: a bolt now and then lights up the sky
  G.bolt = Math.max(0, (G.bolt || 0) - dt * 2.5);
  { const w = wxK(); if (w && w.k === 'storm' && w.a > 0.5 && Math.random() < dt / 6) { G.bolt = 1; flash('#e8f0ff', 0.35); setTimeout(() => SFX.play('thunder'), 200 + Math.random() * 600); } }
  { const fl = G.mode === 'wind' || G.mode === 'fly' || G.mode === 'land'; if (fl !== G._flyCls) { G._flyCls = fl; document.body.classList.toggle('flying', fl); } }
  try { drawWorld(dt, t); } catch (e) { if (!loop.err) { loop.err = 1; console.error(e); } }
  if (G.started) labels(dt);
  drawFx(dt);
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
    if (G.awayMoney) setTimeout(awayShow, 1500);
  };
  G.net = new Net(); requestAnimationFrame(loop);
}
boot();
</script>
</body>
</html>
