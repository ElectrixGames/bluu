/* ============================================================
   PLAYING TOGETHER (1.5): other players' seeds flying, server-wide luck, chat bubbles,
   liking gardens, trading plants and pets, and the leaderboards
   ============================================================ */
const PANELS15 = {
  players: { title: 'Players Here', ic: '👥', head: 'blue' }, top: { title: 'Leaderboards', ic: '🏅', head: 'yellow' }, trade: { title: 'Trade', ic: '🤝', head: 'blue' },
};
// the boards: [key, title, how to show a value]
const BOARDS = [
  ['money', '💵 RICHEST', (r) => SS.money(r[1])],
  ['best', '🌟 RAREST FIND', (r) => { const d = SS.describe(r[1], r[2]); return `<span style="color:${d.rar.col}">${esc(d.plant.name)}</span> ${SS.odds(d.total)}`; }],
  ['str', '💪 STRONGEST', (r) => SS.fmt(r[1])],
  ['throws', '🌱 MOST THROWS', (r) => SS.fmt(r[1])],
  ['dist', '📏 LONGEST THROW', (r) => Math.round(r[1]) + ' m'],
  ['likes', '❤️ MOST LIKED GARDEN', (r) => SS.fmt(r[1]) + ' ❤️'],
];
let topTab = 0;
// everyone on this server, for when there are no saved boards (guests, or no database)
function hereRows(k) {
  const P = G.prof, all = [{ name: G.name, money: P ? P.money : 0, str: P ? P.strength : 0, likes: P ? P.likes : 0, ips: P ? P.ips : 0 }, ...[...G.others.values()].map(o => ({ name: o.name, str: o.str || 0, likes: o.likes || 0, ips: o.ips || 0 }))];
  const key = { money: 'ips', str: 'str', likes: 'likes' }[k]; if (!key) return null;
  return all.sort((a, b) => b[key] - a[key]).map(r => [r.name, r[key]]);
}
function boardRows(i) {
  const [k, title, show] = BOARDS[i], T = G.top || {}, rows = T[k] || [];
  if (rows.length) return { title, rows: rows.map(r => [r[0], show(r)]) };
  const here = hereRows(k); if (!here) return { title, rows: [] };
  return { title: title + ' HERE', rows: here.map(r => [r[0], k === 'money' ? SS.money(r[1]) + '/s' : k === 'likes' ? SS.fmt(r[1]) + ' ❤️' : SS.fmt(r[1])]) };
}

/* ---------- server-wide luck ---------- */
function setSluck(s, quiet) {
  const was = G.sluck && sluckLeft() > 0; G.sluck = s ? { t: s.t, by: s.by, at: performance.now() } : null;
  if (s && !quiet) { showBanner('🍀 SERVER LUCK!', SS.SERVER_LUCK.mult + 'x luck for everyone for ' + SS.SERVER_LUCK.dur + 's. Thanks, ' + s.by + '!', '#7cf27c', 4200); SFX.play('luck'); }
  if (G.prof) renderHUD();
}
const sluckLeft = () => G.sluck ? G.sluck.t - (performance.now() - G.sluck.at) / 1000 : 0;
const sluckChip = () => sluckLeft() > 0 ? `<div class="evChip ol" style="background:#3ac04a">🍀 ${SS.SERVER_LUCK.mult}x Server Luck · ${fmtT(sluckLeft())}</div>` : '';

/* ---------- other players' seeds ---------- */
function otherLaunch(m) {
  const o = G.others.get(m.id); if (!o) return;
  G.flyers = G.flyers.filter(f => f.id !== m.id || f.p != null);   // one seed in the air per player
  G.flyers.push({ id: m.id, name: o.name, x: o.x || 0, z: -2, dist: m.dist, goal: m.dist, t: 0, T: flightTime(m.dist), p: null, m: 0, seed: o.seed || 0, lx: ((hashId(m.dist) % 100) / 100 - 0.5) * 4.5 });
}
function otherLanded(m) {
  const o = G.others.get(m.id); let f = G.flyers.find(f => f.id === m.id && f.p == null);
  if (!f) { if (!o) return; f = { id: m.id, name: o.name, x: o.x || 0, z: -2, dist: m.dist, t: 0, T: flightTime(m.dist), seed: o.seed || 0, lx: ((hashId(m.dist) % 100) / 100 - 0.5) * 4.5 }; G.flyers.push(f); }
  f.goal = m.dist; f.p = m.p; f.m = m.m; f.d = SS.describe(m.p, m.m); f.life = f.d.rar.i >= SS.RAR.Rare.i ? 9 : 3;
  if (f.d.total >= 1e6) { const d = f.d, nm = f.name; setTimeout(() => announceFind(nm, d, m.p, m.m), 3500); }
}
// a beam over another player's rare find, far down the canyon
function drawFlyerBeam(f, t) {
  const k = clamp((f.t - f.T) / 0.6, 0, 1) * clamp((f.T + f.life - f.t) / 1.5, 0, 1); if (k <= 0) return;
  const col = C(f.d.rar.col), w = 0.6 + f.d.rar.i * 0.25, h = 70 * k;
  P(R3.mul(R3.t(f.lx, h / 2, f.dist), R3.mul(R3.ry(t), R3.s(w, h, w))), col, 1, 0.45 * k);
  P(R3.mul(R3.t(f.lx, h / 2, f.dist), R3.mul(R3.ry(-t * 1.4), R3.s(w * 0.4, h, w * 0.4))), [1, 1, 1], 1, 0.6 * k);
}

/* ---------- chat ---------- */
G.bubbles = new Map();
function onChat(m) {
  addFeed({ text: m.name + (m.dev ? ' 🛠' : '') + ': ' + m.text, col: '#ffffff' });
  G.bubbles.set(m.id, { text: m.text, until: performance.now() + 5000 + m.text.length * 60 });
  if (m.id !== G.myId) SFX.play('tick', 1.5);
}
function chatOpen() {
  if (!G.started) return; const bar = $('chatBar'), inp = $('chatIn');
  bar.classList.remove('hide'); inp.value = ''; inp.focus(); for (const k in keys) keys[k] = false;
}
function chatClose() { $('chatBar').classList.add('hide'); $('chatIn').blur(); }
function chatSend() { const v = $('chatIn').value.trim(); if (v) send({ t: 'chat', text: v.slice(0, 100) }); chatClose(); }
$('chatIn').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); chatSend(); } if (e.key === 'Escape') chatClose(); });
$('chatGo').onclick = chatSend; $('chatBtn').onclick = () => { SFX.init(); chatOpen(); };
$('plBtn').onclick = () => togglePanel('players'); $('topBtn').onclick = () => togglePanel('top');

/* ---------- trading ---------- */
let tradePick = 'plants';
function tradeAsk(m) {
  const el = $('askBox'); SFX.play('new');
  el.innerHTML = `<span class="ol">🤝 <b>${esc(m.name)}</b> wants to trade!</span><button class="gb sm green ol" id="askY">ACCEPT</button><button class="gb sm red ol" id="askN">NO</button>`;
  el.classList.add('on'); clearTimeout(tradeAsk.h); tradeAsk.h = setTimeout(() => el.classList.remove('on'), 25000);
  $('askY').onclick = () => { el.classList.remove('on'); send({ t: 'tradeAns', id: m.id, ok: 1 }); };
  $('askN').onclick = () => { el.classList.remove('on'); send({ t: 'tradeAns', id: m.id, ok: 0 }); };
}
function onTrade(m) {
  const first = !G.trade; G.trade = m; G.trade.goAt = m.go != null ? performance.now() + m.go * 1000 : 0;
  if (first) { if (G.mode === 'bar') stopBar(); SFX.play('open'); G.panel = null; openPanel('trade'); }
  else if (G.panel === 'trade') refreshPanel();
  if (m.go != null && m.go > 0) SFX.play('tick', 2);
}
function onTradeEnd(m) {
  G.trade = null; if (G.panel === 'trade') closePanel();
  if (m.done) { SFX.play('buy'); bigPop('🤝 ' + m.why, '#7af0ff'); } else { SFX.play('deny'); toast(m.why); }
}
function tradeToggle(kind, u) {
  const T = G.trade; if (!T) return; const mine = { plants: T.me.plants.map(x => x[0]), pets: T.me.pets.map(x => x[0]) };
  const L = mine[kind], i = L.indexOf(u); if (i >= 0) L.splice(i, 1); else { if (L.length >= SS.TRADE_MAX) return toast('Up to ' + SS.TRADE_MAX + ' of each.'); L.push(u); }
  send({ t: 'tradeSet', plants: mine.plants, pets: mine.pets }); SFX.play('click');
}
window.tradeToggle = tradeToggle;
const tradeItems = (side) => {
  const pl = side.plants.map(([u, p, m]) => { const d = SS.describe(p, m); return `<div class="ti" title="${esc(d.name)}"><img src="${plantIcon(p, m, 40)}" alt=""><b style="color:${d.rar.col}">${esc(d.name)}</b><small>${SS.odds(d.total)}</small></div>`; });
  const pe = side.pets.map(([u, k, s, h]) => { const p = SS.PETS[k]; return `<div class="ti"><img src="${petIcon(k, s, 40)}" alt=""><b style="color:${p.r.col}">${esc(petName({ k, s, h }))}</b><small>${petBoostTxt({ k, s, h })}</small></div>`; });
  const all = pl.concat(pe); return all.length ? all.join('') : '<div class="tEmpty">Nothing yet</div>';
};
function panel15(id, P) {
  let h = '';
  if (id === 'players') {
    const list = [...G.others.values()];
    h += `<div class="note">Walk into someone's garden to like it ❤️ (once a day each). Trade plants and pets safely: both of you accept, then a ${SS.TRADE_WAIT}-second countdown runs and the server swaps them.</div>`;
    if (!list.length) h += `<div class="note">Nobody else is on this server right now.</div>`;
    h += list.map(o => `<div class="kv"><span>${o.rb ? '<span style="color:#ffb05a">🔥' + o.rb + '</span> ' : ''}<b>${esc(o.name)}</b>${o.dev ? ' 🛠' : ''}${o.title >= 0 && SS.ACHS[o.title] && SS.ACHS[o.title].title ? ' <small style="color:#ffd24a">' + esc(SS.ACHS[o.title].title) + '</small>' : ''} · <small>🌱 ${SS.money(o.ips || 0)}/s · ❤️ ${SS.fmt(o.likes || 0)} · 💪 ${SS.fmt(o.str || 0)}</small></span><button class="gb sm green ol" onclick="send({t:'tradeReq',id:${o.id}})">🤝 TRADE</button></div>`).join('');
  }
  if (id === 'top') {
    h += `<div class="tabs" style="flex-wrap:wrap">${BOARDS.map((B, i) => `<button class="${topTab === i ? 'on' : ''}" style="font-size:14px;padding:6px 4px;min-width:30%" onclick="topTab=${i};refreshPanel()">${B[1]}</button>`).join('')}</div>`;
    const { title, rows } = boardRows(topTab);
    h += `<div class="lil ol" style="font-size:24px;text-align:center;margin-bottom:8px">${title}</div>`;
    h += rows.length ? rows.slice(0, 10).map((r, i) => `<div class="kv ${r[0] === G.name ? 'meRow' : ''}"><span>${['🥇', '🥈', '🥉'][i] || (i + 1) + '.'} <b>${esc(r[0])}</b></span><b>${r[1]}</b></div>`).join('') : `<div class="note">Nobody on this board yet. Log in on Bluu to be on the saved leaderboards.</div>`;
    if (G.guest) h += `<div class="note" style="margin-top:8px">You're playing as a guest, so you're not on the saved boards. <a href="/" style="color:#9fe0ff">Log in on Bluu</a> to join them.</div>`;
  }
  if (id === 'trade' && G.trade) {
    const T = G.trade, left = T.goAt ? Math.max(0, (T.goAt - performance.now()) / 1000) : 0;
    h += `<div class="trade"><div class="tSide ${T.me.acc ? 'acc' : ''}"><div class="tHead ol">You ${T.me.acc ? '✅' : ''}</div><div class="tItems">${tradeItems(T.me)}</div></div><div class="tMid ol">⇄</div><div class="tSide ${T.them.acc ? 'acc' : ''}"><div class="tHead ol">${esc(T.them.name)} ${T.them.acc ? '✅' : ''}</div><div class="tItems">${tradeItems(T.them)}</div></div></div>`;
    h += `<div class="row" style="justify-content:center">${T.goAt && left > 0 ? `<span class="lil ol" style="font-size:28px;color:#7af06a">Trading in ${Math.ceil(left)}…</span>` : ''}<button class="gb ${T.me.acc ? 'gray' : 'green'} ol" style="font-size:22px" onclick="send({t:'tradeAcc',on:${!T.me.acc}})">${T.me.acc ? 'UN-ACCEPT' : '✅ ACCEPT'}</button><button class="gb red ol" style="font-size:22px" onclick="send({t:'tradeX'})">CANCEL</button></div>`;
    h += `<div class="note" style="margin-top:8px">Tap your plants or pets below to add or take them away (up to ${SS.TRADE_MAX} of each). Any change un-accepts for both of you. Plants you get arrive locked 🔒.</div>`;
    h += `<div class="tabs"><button class="${tradePick === 'plants' ? 'on' : ''}" onclick="tradePick='plants';refreshPanel()">🎒 Plants (${P.inv.length})</button><button class="${tradePick === 'pets' ? 'on' : ''}" onclick="tradePick='pets';refreshPanel()">🐾 Pets (${P.pets.length})</button></div>`;
    const inOffer = new Set([...T.me.plants.map(x => x[0]), ...T.me.pets.map(x => x[0])]);
    if (tradePick === 'plants') h += '<div class="grid tgrid">' + P.inv.slice().sort((a, b) => SS.valueOf(b.p, b.m) - SS.valueOf(a.p, a.m)).map(it => { const d = SS.describe(it.p, it.m); return `<div class="pc ${inOffer.has(it.u) ? 'eq' : ''}" onclick="tradeToggle('plants',${it.u})"><img src="${plantIcon(it.p, it.m, 48)}" alt=""><div class="rr" style="color:${d.rar.col}">${d.rar.k}</div><div class="nm ol">${esc(d.name)}</div><div class="od">${SS.odds(d.total)}</div></div>`; }).join('') + '</div>';
    else h += '<div class="grid tgrid">' + P.pets.map(q => { const p = SS.PETS[q.k]; return `<div class="pc ${inOffer.has(q.u) ? 'eq' : ''}" onclick="tradeToggle('pets',${q.u})"><img src="${petIcon(q.k, q.s, 48)}" alt=""><div class="rr" style="color:${p.r.col}">${p.r.k}</div><div class="nm ol">${esc(petName(q))}</div><div class="od">${petBoostTxt(q)}</div></div>`; }).join('') + '</div>';
  }
  return h;
}
