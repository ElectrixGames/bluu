/* ============================================================
   MENUS, SHOP, HUD and the main loop
   ============================================================ */
const ICONS = { wall: '🧱', decoy: '👯', cloak: '👻', rocket: '🚀', reach: '🦾', hook: '🪝', adren: '💉', rescue: '🩹', dino: '🦖', shark: '🦈', alien: '👽', yeti: '🦍', none: '⭕', snow: '❄️', ember: '🔥', rainbow: '🌈', bonk: '🔨', boom: '💥', horn: '📯' };
function toast(t) { const el = $('toast'); el.textContent = t; el.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => el.style.opacity = 0, 2600); }
function banner(big, small, ms) { const el = $('banner'); el.innerHTML = esc(big) + (small ? '<small>' + esc(small) + '</small>' : ''); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(banner.h); banner.h = setTimeout(() => el.classList.remove('on'), ms || 1500); }
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function feed(t) { const f = $('feed'), d = document.createElement('div'); d.textContent = t; f.prepend(d); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => d.remove(), 5000); }
function popTxt(t, col) { const d = document.createElement('div'); d.className = 'popTxt'; d.textContent = t; d.style.left = (45 + Math.random() * 10) + '%'; d.style.top = '52%'; d.style.color = col || '#fff'; $('pops').appendChild(d); setTimeout(() => d.remove(), 1300); }
function addChat(m) {
  const log = $('chatLog'), d = document.createElement('div');
  if (m.sys) { d.className = 'sys'; d.textContent = m.text; } else d.innerHTML = '<b>' + esc(m.name) + (m.dev ? ' 🛠' : '') + ':</b> ' + esc(m.text);
  log.appendChild(d); while (log.children.length > 7) log.firstChild.remove();
  setTimeout(() => { d.style.opacity = 0.0; }, 12000);
}

/* ---------- profile ---------- */
function setProf(p) {
  G.prof = p; if (G.guest) store.set('jukerush.guest', p);
  $('mName').textContent = G.name + (G.guest ? ' (guest)' : ''); $('mAva').textContent = (G.name[0] || '?').toUpperCase();
  $('mTitle').textContent = JR.titleOf(p.lvl) + ' · Lv ' + p.lvl; $('mXp').style.width = Math.min(100, p.xp / JR.xpNeed(p.lvl) * 100) + '%';
  $('mCoins').textContent = p.coins.toLocaleString(); $('mGems').textContent = p.gems.toLocaleString(); $('mStreak').textContent = p.streak;
  $('hCoins').textContent = p.coins.toLocaleString();
  renderTab();
}
let TAB = 'quests';
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b)); TAB = b.dataset.t; SFX.init(); SFX.play('click'); renderTab(); if (TAB === 'top' && G.net) G.net.send({ t: 'top' }); });
function renderTab() {
  const el = $('tabBody'), P = G.prof; if (!P) { el.innerHTML = '<div style="padding:20px;color:var(--dim)">Connecting…</div>'; return; }
  if (TAB === 'quests') {
    const q = P.quests ? P.quests.list : [];
    el.innerHTML = '<div class="sec">Daily quests</div>' + q.map(x => { const Q = JR.QUESTS.find(z => z.id === x.id); return `<div class="q ${x.done ? 'done' : ''}"><div style="flex:1"><div>${x.done ? '✅ ' : ''}${esc(Q.name)}</div><div class="bar"><i style="width:${Math.min(100, x.n / Q.goal * 100)}%"></i></div></div><div style="text-align:right"><div style="font-size:13px;color:var(--dim)">${x.n}/${Q.goal}</div><div class="rw">+${Q.gems} <i class="gem"></i></div></div></div>`; }).join('') +
      `<div class="sec">Your stats</div><div class="keys"><b>${P.stats.rounds}</b><span>rounds played</span><b>${P.stats.wins}</b><span>wins</span><b>${P.stats.escapes}</b><span>escapes</span><b>${P.stats.tags}</b><span>runners bopped</span><b>${P.stats.ankles}</b><span>ankles broken</span><b>${P.stats.revives}</b><span>teammates revived</span><b>${P.best}</b><span>best win streak</span></div>
      <div style="color:var(--dim);font-size:12px;margin-top:10px">New quests every day. Win streaks multiply your coins: 2 wins ×1.25, 3 wins ×1.5, 4+ wins ×2.</div>`;
  } else if (TAB === 'shop') {
    const card = (kind, id, T, extra) => {
      const own = kind === 'consum' ? false : (kind === 'abil' ? P.own.abil : P.own[kind]).includes(id);
      const eq = kind === 'abil' ? P.equip[T.role] === id : kind === 'consum' ? false : P.equip[kind] === id;
      const cur = kind === 'abil' ? '<i class="gem"></i>' : '<i class="coin"></i>';
      let btn;
      if (kind === 'consum') btn = `<button class="btn sm gold" onclick="buy('consum','${id}')">${cur} ${T.price}</button>`;
      else if (!own) btn = `<button class="btn sm ${kind === 'abil' ? 'blue' : 'gold'}" onclick="buy('${kind}','${id}')" style="display:flex;gap:6px;justify-content:center;align-items:center">${cur} ${T.price}</button>`;
      else btn = eq ? `<button class="btn sm green" ${kind === 'abil' ? `onclick="equipIt('${T.role}',null)"` : 'disabled'}>Equipped</button>` : `<button class="btn sm ghost" onclick="equipIt('${kind === 'abil' ? T.role : kind}','${id}')">Equip</button>`;
      return `<div class="item ${eq ? 'eq' : ''}"><div class="ic">${ICONS[id] || '✨'}</div>${extra || ''}<div class="n">${esc(T.name)}</div><div class="d">${esc(T.desc || '')}</div>${btn}</div>`;
    };
    el.innerHTML = '<div class="sec">Runner abilities</div><div class="shopGrid">' + Object.entries(JR.ABIL).filter(([, A]) => A.role === 'runner').map(([id, A]) => card('abil', id, A, `<div class="role" style="color:var(--ice)">Runner · ${A.cd}s cooldown</div>`)).join('') + '</div>' +
      '<div class="sec">Chaser abilities</div><div class="shopGrid">' + Object.entries(JR.ABIL).filter(([, A]) => A.role === 'chaser').map(([id, A]) => card('abil', id, A, `<div class="role" style="color:var(--hot)">Chaser · ${A.cd}s cooldown</div>`)).join('') + '</div>' +
      '<div class="sec">Boosts</div><div class="shopGrid">' + Object.entries(JR.CONSUM).map(([id, T]) => card('consum', id, T, `<div class="role" style="color:var(--sun)">You have ${P.inv[id] || 0}</div>`)).join('') + '</div>' +
      '<div style="color:var(--dim);font-size:12px;margin-top:10px">Gems come from wins, level-ups and daily quests. Coins come from every round.</div>';
  } else if (TAB === 'looks') {
    const sec = (title, kind, table) => `<div class="sec">${title}</div><div class="shopGrid">` + Object.entries(table).map(([id, T]) => {
      const own = P.own[kind].includes(id), eq = P.equip[kind] === id;
      const btn = !own ? `<button class="btn sm gold" onclick="buy('${kind}','${id}')" style="display:flex;gap:6px;justify-content:center;align-items:center"><i class="coin"></i> ${T.price}</button>` : eq ? '<button class="btn sm green" disabled>Equipped</button>' : `<button class="btn sm ghost" onclick="equipIt('${kind}','${id}')">Equip</button>`;
      return `<div class="item ${eq ? 'eq' : ''}" style="min-height:120px"><div class="ic">${ICONS[id] || '✨'}</div><div class="n">${esc(T.name)}</div>${btn}${kind === 'sound' ? `<button class="btn sm ghost" onclick="SFX.init();SFX.play('${id}')">▶ Hear it</button>` : ''}</div>`;
    }).join('') + '</div>';
    el.innerHTML = sec('Chaser costumes', 'costume', JR.COSTUMES) + sec('Runner trails', 'trail', JR.TRAILS) + sec('Bop sounds', 'sound', JR.SOUNDS);
  } else if (TAB === 'top') {
    el.innerHTML = '<div style="padding:16px;color:var(--dim)">Loading…</div>';
  } else {
    el.innerHTML = `<div class="sec">Runner</div><div class="keys"><b>W A S D</b><span>Run (you speed up over time, so keep moving)</span><b>Mouse</b><span>Look around (click the game to lock the mouse)</span><b>Space + A/D</b><span>Juke: a sharp sideways burst (2.5s cooldown)</span><b>Shift</b><span>Brake: stop on the spot (1s cooldown)</span><b>Q</b><span>Use your runner ability</span><b>F</b><span>Adrenaline: +20% speed for 5s</span><b>Hold E</b><span>Revive a bopped teammate</span><b>R</b><span>Use a Rescue Kit when you're down</span><b>H</b><span>Go Hero when you're the last runner</span></div>
      <div class="sec">Chaser</div><div class="keys"><b>Space / Click</b><span>Lunge and swing your foam bop bat. Missing slows you down for a moment</span><b>Q</b><span>Use your chaser ability</span></div>
      <div class="sec">Tips</div><div style="font-size:13px;color:var(--dim);line-height:1.5">Juke or brake right when a chaser lunges at you to break their ankles: +10 coins! Small obstacles are vaulted automatically. Enter opens chat, Esc pauses.<br>Controller: left stick run, right stick look, A juke/lunge, B brake, X ability, Y adrenaline, LB revive.</div>`;
  }
}
function renderTop(list) {
  if (TAB !== 'top') return; const el = $('tabBody');
  if (!list || !list.length) { el.innerHTML = '<div style="padding:16px;color:var(--dim)">No one on the board yet. Log in on Bluu and win a round to be first!</div>'; return; }
  el.innerHTML = '<div class="sec">Most wins</div><table class="lb">' + list.map((r, i) => `<tr><td>#${i + 1}</td><td>${esc(r.name)}${r.dev ? ' 🛠' : ''}<div style="font-size:11px;color:var(--dim)">${esc(JR.titleOf(r.lvl))} · Lv ${r.lvl}</div></td><td style="text-align:right">${r.wins} wins<div style="font-size:11px;color:var(--dim)">${r.escapes} escapes · ${r.tags} bops · best streak ${r.best}</div></td></tr>`).join('') + '</table>';
}
window.buy = (kind, id) => { SFX.init(); SFX.play('click'); if (!G.net) return; G.net.send({ t: 'buy', kind, id }); };
window.equipIt = (slot, id) => { SFX.init(); SFX.play('click'); if (!G.net) return; G.net.send({ t: 'equip', slot, id }); };

/* ---------- menu ---------- */
function showMenu(on) {
  $('menu').classList.toggle('hide', !on); $('hud').classList.toggle('hide', on); $('backBluu').classList.toggle('hide', !on || G.inRoom);
  if (IS_TOUCH) $('touch').classList.toggle('hide', on);
  document.querySelector('.play').classList.toggle('hide', !!G.inRoom);
  $('menuBack') && $('menuBack').classList.toggle('hide', !G.inRoom);
  if (!on && G.inRoom) setPause(false);
}
$('mQuick').onclick = () => startOnline('quick');
$('mPractice').onclick = () => { if (!G.prof) return toast('Still connecting…'); startPractice(); };
$('mCreate').onclick = () => startOnline('create');
$('mJoin').onclick = () => { const c = $('mCode').value.trim().toUpperCase(); if (c.length < 4) return toast('Type the 5-letter room code.'); startOnline('join', c); };
$('mCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('mJoin').click(); });
(() => { const b = document.createElement('button'); b.className = 'btn green hide'; b.id = 'menuBack'; b.textContent = '▶ Back to the match'; b.style.marginTop = '12px'; b.style.width = '100%'; b.onclick = () => showMenu(false); document.querySelector('#menuBox > div').appendChild(b); })();
function setPause(on) {
  G.paused = on; $('pause').classList.toggle('hide', !on);
  if (on) $('pauseInfo').textContent = (G.mode === 'practice' ? 'Practice vs bots' : G.code ? 'Private room · code ' + G.code : 'Quick Play') + ' · ' + (G.others.size + 1) + ' players';
}
$('pResume').onclick = () => { setPause(false); if (!IS_TOUCH && cv.requestPointerLock) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } } };
$('pShop').onclick = () => { setPause(false); showMenu(true); };
$('pLeave').onclick = () => { setPause(false); leaveRoom(); };
$('heroBtn').onclick = goHero;
$('specL').onclick = () => specCycle(-1); $('specR').onclick = () => specCycle(1);
$('specBack').onclick = () => { G.specOn = false; };

/* ---------- vote and results ---------- */
const MAP_ART = { frost: 'linear-gradient(160deg,#e8f4ff,#9fd0f2 55%,#ff5a4a 56%,#ff5a4a 60%,#cfe8ff 61%)', suburb: 'linear-gradient(180deg,#8fd0ff 0 40%,#e8d27a 40% 52%,#3c3f46 52% 100%)', neon: 'linear-gradient(160deg,#0a0620,#2b0f55 50%,#ff3df0 51%,#ff3df0 54%,#1a0b3a 55%,#3df0ff 85%)' };
function showVote(on) {
  $('vote').classList.toggle('hide', !on); if (!on) return;
  const ids = G.mapIds || ['frost', 'suburb', 'neon'];
  $('voteCards').innerHTML = ids.map(id => `<button class="vc" data-m="${id}"><div class="pic" style="background:${MAP_ART[id]}"></div><div class="t">${JR.MAPS[id]}<span id="vc_${id}">0</span></div></button>`).join('');
  $('voteCards').querySelectorAll('.vc').forEach(b => b.onclick = () => vote(b.dataset.m));
  updateVote();
}
function vote(id) { if (G.myVote === id) return; G.myVote = id; send({ t: 'vote', map: id }); SFX.play('click'); updateVote(); }
function updateVote() { if (!G.votes) return; for (const k in G.votes) { const el = $('vc_' + k); if (el) el.textContent = G.votes[k] + (G.votes[k] === 1 ? ' vote' : ' votes'); } document.querySelectorAll('.vc').forEach(b => b.classList.toggle('on', b.dataset.m === G.myVote)); }
function onEnd(r) {
  G.results = r; G.phase = 'podium'; $('banner').classList.remove('on'); $('hero').classList.add('hide'); G.heroOffer = false; SFX.wind(false);
  const mine = r.rows.find(x => x.id === G.myId);
  $('podT').textContent = r.hero ? '⭐ HERO SAVE! Runners win!' : r.runnersWin ? 'Runners win!' : 'Chasers win!';
  $('podT').style.color = r.runnersWin ? '#7cf27c' : '#ff4d6d';
  $('podium').classList.remove('hide');
  if (!r.mvp.length) r.mvp = r.rows.filter(x => x.win && x.start !== 'lobby').slice(0, 3).map(x => ({ id: x.id, name: x.name, what: 'Winner', v: x.start === 'chaser' ? 'Chaser' : 'Escaped' }));
  $('mvpRow').innerHTML = r.mvp.slice(0, 3).map((m, i) => `<div class="mvp" id="mvp${i}"><div class="w">${esc(m.what)}</div><div class="nm">${esc(m.id === G.myId ? 'You' : m.name)}</div><div class="v">${esc(m.v)}</div></div>`).join('');
  $('paid').classList.add('hide');
  if (mine && mine.start && mine.start !== 'lobby') { SFX.play(mine.win ? 'win' : 'lose'); if (G.mode === 'practice') { const p = $('paid'); p.classList.remove('hide'); p.innerHTML = (mine.win ? '🏆 You won!' : 'Better luck next time!') + ' <span style="color:var(--dim)">Practice rounds don\'t earn rewards.</span>'; } }
}
function onPaid(m) {
  const p = $('paid'); p.classList.remove('hide');
  p.innerHTML = `<span class="pill"><i class="coin"></i>+${m.coins}${m.mult > 1 ? ' <b style="color:#ffd166">×' + m.mult + '</b>' : ''}</span><span class="pill"><i class="gem"></i>+${m.gems}</span><span class="pill">⭐ +${m.xp} XP</span>${m.streak >= 2 ? `<span class="pill">🔥 ${m.streak} win streak</span>` : ''}${m.lvlUp ? `<span class="pill" style="background:rgba(255,183,3,.35)">LEVEL ${m.lvl}: ${esc(m.title)}</span>` : ''}${m.quests.length ? `<span class="pill" style="background:rgba(90,209,255,.3)">✅ ${esc(m.quests.join(', '))}</span>` : ''}`;
  if (m.lvlUp) setTimeout(() => SFX.play('level'), 600);
}

/* ---------- HUD every frame ---------- */
const tagPool = [];
function hud(dt) {
  const me = G.me, ph = G.phase, round = ph === 'round';
  // clock
  const ck = $('clock');
  if (round) { const tt = Math.max(0, G.t - (performance.now() / 1000 - G.clockAt)), s = tt > JR.ROUND ? tt - JR.ROUND : tt; ck.textContent = tt > JR.ROUND ? 'Head start ' + Math.ceil(s) : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); ck.classList.toggle('low', tt < 15); }
  else if (ph === 'vote') { ck.textContent = 'Next round in ' + Math.max(0, Math.ceil(G.t)); ck.classList.remove('low'); $('voteT').textContent = Math.max(0, Math.ceil(G.t)); }
  else { ck.textContent = 'Round over'; ck.classList.remove('low'); }
  $('top').classList.toggle('hide', ph === 'podium');
  $('track').classList.toggle('hide', !round); $('counts').classList.toggle('hide', !round);
  // progress track with everyone on it
  if (round && G.map) {
    const tr = $('track'), L = G.map.safeZ; const list = [...G.others.values()].filter(o => o.role === 'runner' || o.role === 'chaser' || o.role === 'downed' || o.role === 'safe');
    let i = 0; const dots = tr.querySelectorAll('.dot');
    const put = (z, cls) => { let d = dots[i++]; if (!d) { d = document.createElement('div'); tr.appendChild(d); } d.className = 'dot ' + cls; d.style.left = Math.max(0, Math.min(100, z / L * 93)) + '%'; d.style.display = ''; };
    for (const o of list) put(o.z, o.role === 'chaser' ? 'c' : o.role === 'downed' ? 'd' : '');
    if (G.myRole !== 'spec') put(me.z, 'me');
    for (; i < dots.length; i++) dots[i].style.display = 'none';
    let nr = 0, nc = 0, ns = 0; for (const o of [...G.others.values(), { role: G.myRole }]) { if (o.role === 'runner' || o.role === 'downed') nr++; else if (o.role === 'chaser') nc++; else if (o.role === 'safe') ns++; }
    $('cRun').textContent = '🏃 ' + nr + ' running'; $('cCh').textContent = '👾 ' + nc + ' chasing'; $('cSafe').textContent = '🏁 ' + ns + ' safe';
  }
  // role pill
  const rp = $('role'), labels = { runner: '🏃 RUNNER', chaser: '👾 CHASER', safe: '🏁 SAFE', downed: '💫 BOPPED', spec: '👀 WATCHING' };
  if (round && labels[G.myRole]) { rp.classList.remove('hide'); rp.className = G.myRole; rp.textContent = labels[G.myRole] + (G.myRole === 'downed' ? ' · ' + Math.max(0, G.myDownT || 0).toFixed(1) + 's' : ''); } else rp.classList.add('hide');
  $('hRc').textContent = G.roundCoins; $('hRound').classList.toggle('hide', !round);
  // buttons
  const chaser = G.myRole === 'chaser', P = G.prof;
  const setCd = (el, left, total) => { const c = el.querySelector('.cd'); if (left > 0.05) { c.style.setProperty('--p', (left / total * 100) + '%'); c.textContent = left.toFixed(left < 3 ? 1 : 0); el.classList.remove('ready'); } else { c.style.setProperty('--p', '0%'); c.textContent = ''; el.classList.add('ready'); } };
  $('abil').classList.toggle('hide', !round || (G.myRole !== 'runner' && G.myRole !== 'chaser'));
  $('mainIc').textContent = chaser ? '🏏' : '💨'; $('mainNm').textContent = chaser ? 'Lunge' : 'Juke'; $('abMain').querySelector('.k').textContent = chaser ? 'SPACE/CLICK' : 'SPACE';
  setCd($('abMain'), chaser ? Math.max(me.lungeCd, me.recover) : me.jukeCd, chaser ? 1.3 : 2.5); setCd($('abBrake'), me.brakeCd, 1);
  const ab = P && P.equip[chaser ? 'chaser' : 'runner'], A = ab && JR.ABIL[ab];
  $('abIc').textContent = A ? ICONS[ab] : '🔒'; $('abNm').textContent = A ? A.name : 'Shop'; setCd($('abAbil'), A ? me.abilCd : 0, A ? A.cd : 1);
  $('abAdren').classList.toggle('hide', chaser); $('adCnt').textContent = P ? P.inv.adren : 0; setCd($('abAdren'), me.adren, 5);
  if (IS_TOUCH) { $('tMain').textContent = chaser ? 'Lunge' : 'Juke'; $('tAbil').textContent = A ? A.name.split(' ')[0] : 'Ability'; $('tAdren').classList.toggle('hide', chaser); $('tRevive').textContent = G.myRole === 'downed' ? 'Rescue Kit' : 'Revive'; $('tRevive').classList.toggle('hide', !(round && (G.reviveNear || (G.myRole === 'downed' && P && P.inv.rescue > 0)))); }
  // prompts: reviving / downed
  const pr = $('prompt');
  if (round && G.myRole === 'downed') { const kit = P && P.inv.rescue > 0; pr.classList.remove('hide'); pr.innerHTML = 'You got bopped! A teammate can revive you · ' + Math.max(0, G.myDownT || 0).toFixed(1) + 's' + (kit ? `<div style="color:var(--sun);font-size:14px;margin-top:4px">Press ${IS_TOUCH ? 'Rescue Kit' : 'R'} to use a Rescue Kit (${P.inv.rescue} left)</div>` : '') + `<div class="bar"><i style="width:${(G.myReviveT || 0) / JR.REVIVE_T * 100}%"></i></div>`; }
  else if (round && G.reviveNear) { const o = G.reviveNear; pr.classList.remove('hide'); pr.innerHTML = (G.reviving ? 'Reviving ' : (IS_TOUCH ? 'Hold Revive' : 'Hold E') + ' to revive ') + esc(o.name) + '…' + `<div class="bar"><i style="width:${(o.reviveT || 0) / JR.REVIVE_T * 100}%"></i></div>`; }
  else if (round && G.myRole === 'chaser' && G.t > JR.ROUND) { pr.classList.remove('hide'); pr.textContent = 'Wait for it… the runners have a head start'; }
  else pr.classList.add('hide');
  // spectating
  const watching = round && (G.myRole === 'spec' || (G.myRole === 'safe' && G.specOn));
  if (round && G.myRole === 'safe' && !G.specOn && performance.now() - G.safeAt > 2500) G.specOn = true;
  $('spec').classList.toggle('hide', !watching); if (watching) { const o = G.others.get(G.spec); $('specNm').textContent = o ? 'Watching ' + o.name : 'Nobody left to watch'; $('specBack').classList.toggle('hide', G.myRole !== 'safe'); }
  if (watching && G.specL) specCycle(-1); if (watching && G.specR) specCycle(1);
  // danger: closest chaser makes the screen pulse
  let d = 99; if (round && G.myRole === 'runner') for (const o of G.others.values()) if (o.role === 'chaser') d = Math.min(d, Math.hypot(o.x - me.x, o.z - me.z));
  const dang = round && G.myRole === 'runner' && G.t <= JR.ROUND ? Math.max(0, Math.min(1, 1 - (d - 5) / 28)) : 0;
  G.danger = lerp(G.danger, dang, 1 - Math.pow(0.05, dt)); SFX.update(dt, G.danger, round);
  $('vig').style.opacity = Math.max(0, G.danger - 0.35) * (0.9 + Math.sin(performance.now() / 120) * 0.25);
  $('fogv').style.opacity = (G.fogK || 0) * 0.8;
  // walking onto a lobby vote pad counts as voting
  if (ph === 'vote' && me) (G.mapIds || ['frost', 'suburb', 'neon']).forEach((id, i) => { if (Math.abs(me.x - (i - 1) * 14) < 4.5 && Math.abs(me.z + 16) < 3) vote(id); });
  nameTags();
  // MVP names under the podium
  if (ph === 'podium' && G.results) { const spots = [[0, 3], [-6, 2], [6, 1.3]]; G.results.mvp.slice(0, 3).forEach((m, i) => { const el = $('mvp' + i); if (!el) return; const p = GL.proj(spots[i][0], spots[i][1] + 6.6, -53.5); if (p) { el.style.left = (p[0] - 75) + 'px'; el.style.top = (p[1] - 80) + 'px'; } }); }
}
function nameTags() {
  const box = $('tags'); let n = 0;
  const show = G.inRoom && G.phase !== 'podium';
  if (show) for (const o of G.others.values()) {
    if (o.role === 'spec' || (G.phase === 'round' && o.role === 'lobby')) continue;
    if ((o.fl & 1) && o.role !== 'downed') continue;
    const dd = Math.hypot(o.x - G.me.x, o.z - G.me.z); if (dd > 70) continue;
    const p = GL.proj(o.x, o.y + (o.role === 'chaser' ? 7.6 : 6.4), o.z); if (!p || p[0] < -50 || p[0] > innerWidth + 50) continue;
    let el = tagPool[n]; if (!el) { el = tagPool[n] = document.createElement('div'); el.className = 'ntag'; box.appendChild(el); }
    n++;
    const cls = 'ntag' + (o.role === 'chaser' ? ' c' : '') + (o.fl & 8 ? ' h' : '');
    if (el.className !== cls) el.className = cls;
    const lvl = o.look && o.look[2] ? ' <span style="opacity:.6;font-size:11px">Lv' + o.look[2] + '</span>' : '';
    const html = (o.fl & 8 ? '⭐ ' : '') + esc(o.name) + lvl + (o.role === 'downed' ? `<div class="bar"><i style="width:${(o.reviveT || 0) / JR.REVIVE_T * 100}%"></i></div><div style="font-size:11px">💫 ${Math.max(0, o.downT).toFixed(1)}s</div>` : '');
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
    el.style.display = ''; el.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%) scale(${Math.max(0.65, Math.min(1.1, 18 / p[2]))})`; el.style.left = '0'; el.style.top = '0';
  }
  for (let i = n; i < tagPool.length; i++) tagPool[i].style.display = 'none';
}

/* ---------- main loop ---------- */
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (window.__noRender) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  if (G.inRoom) { updateMe(dt); updateOthers(dt); hud(dt); }
  try { drawWorld(dt, t); } catch (e) { if (!loop.err) { loop.err = 1; console.error(e); } }
}
function boot() {
  if (!GL.init(cv)) { document.body.innerHTML = '<div style="padding:40px;font-family:Nunito;color:#fff">Sorry, your browser does not support WebGL2, which Juke Rush needs.</div>'; return; }
  G.lobbyMesh = buildLobbyMesh(); setMap('frost');
  G.me = JR.newBody(0, '', false);
  if (IS_TOUCH) setupTouch();
  $('loading').classList.add('hide'); showMenu(true); renderTab();
  G.net = new OnlineNet();
  requestAnimationFrame(loop);
}
boot();
</script>
</body>
</html>
