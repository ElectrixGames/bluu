/* ============================================================
   PROGRESSION (1.4): pets and the egg shop, garden and gym upgrades, rebirth, quests,
   achievements and titles, zone sets, the rhythm ring on the pull-up bar
   and the "while you were away" popup. The server decides everything; this only shows it.
   ============================================================ */
const PANELS14 = {
  pets: { title: 'Pets', ic: '🐾', head: 'green' }, eggs: { title: 'Egg Shop', ic: '🥚', head: 'yellow' },
  quests: { title: 'Quests & Trophies', ic: '📜', head: 'purple' }, rebirth: { title: 'Rebirth', ic: '🔥', head: '' }, upgrades: { title: 'Upgrades', ic: '🧰', head: 'green' },
};
let questTab = 'quests', sureAt = 0, sureId = null;
const pct = (v) => (Math.round(v * 1000) / 10) + '%';
const petName = (q) => (q.h ? 'Huge ' : '') + (q.s ? 'Shiny ' : '') + SS.PETS[q.k].name;
const petBoostTxt = (q) => { const p = SS.PETS[q.k], K = SS.PET_KINDS[p.kind]; return K.icon + ' +' + pct(SS.petPower(q)) + ' ' + K.name.toLowerCase(); };
const myPetList = () => { const P = G.prof; return P && P.pets ? P.pets.filter(q => P.petEq.includes(q.u)).map(q => [q.k, q.s, q.h]) : []; };
// a button that has to be pressed twice (for things you can't undo)
window.sure = (id, msg, btn) => { const t = performance.now(); if (sureId === id && t - sureAt < 2500) { sureId = null; send(msg); return; } sureId = id; sureAt = t; btn.textContent = 'TAP AGAIN'; btn.classList.add('red'); SFX.play('click'); };
// an egg drawn with CSS: its colour with spots
const eggCss = (E) => `background:radial-gradient(circle at 30% 28%,rgba(255,255,255,.75) 0 7%,transparent 8%),radial-gradient(circle at 68% 40%,${E.spot} 0 9%,transparent 10%),radial-gradient(circle at 36% 64%,${E.spot} 0 7%,transparent 8%),radial-gradient(circle at 62% 78%,${E.spot} 0 6%,transparent 7%),radial-gradient(circle at 40% 35%,${E.col},${eggShade(E.col, -0.35)})`;
function eggShade(hx, k) { const c = hex(hx).map(v => Math.round(Math.max(0, Math.min(1, v + k)) * 255)); return `rgb(${c[0]},${c[1]},${c[2]})`; }
const kindsLine = (P) => Object.keys(SS.PET_KINDS).map(k => { const b = SS.petBoost(P, k); return b > 1 ? `<span class="chipS">${SS.PET_KINDS[k].icon} +${pct(b - 1)}</span>` : ''; }).join('');
const nextUTC = (days) => (Math.floor(nowS() / 86400000) + days) * 86400000 - nowS();
const potName = (k) => SS.POTIONS[k].icon + ' ' + SS.POTIONS[k].name;
function qCard(Q, L, reward, j) {
  const done = L[0] >= Q.n, k = Math.min(1, L[0] / Q.n);
  const btn = L[1] ? `<button class="gb sm gray ol" disabled>✅ CLAIMED</button>` : `<button class="gb sm ${done ? 'gold' : ''} ol" onclick="send({t:'claimQ',i:${j}})" ${done ? '' : 'disabled'}>${done ? '🎁 CLAIM' : SS.fmt(L[0]) + '/' + SS.fmt(Q.n)}</button>`;
  return `<div class="quest ${L[1] ? 'got' : done ? 'ready' : ''}"><div class="qt"><b>${esc(Q.text)}</b><small>Reward: ${esc(reward)}</small><div class="qbar"><i style="width:${k * 100}%"></i></div></div>${btn}</div>`;
}
function panel14(id, P) {
  let h = '';
  if (id === 'eggs') {
    h += `<div class="note">Pets follow you around and boost your 🍀 luck, 💵 money, 💪 strength or 📏 throw distance. 1 in ${SS.SHINY} hatch <b>Shiny</b> (1.5x boost) and 1 in ${SS.HUGE} hatch <b>Huge</b> (3x)! New pets start following you if you have a free slot.</div>`;
    h += `<div class="row"><span class="lil ol" style="font-size:20px">🐾 Pet bag: ${P.pets.length}/${SS.PET_MAX}</span><span class="grow"></span><span class="lil ol" style="font-size:20px">💎 ${SS.fmt(P.gems)} gems</span><button class="gb sm green ol" onclick="openPanel('pets')">MY PETS</button></div><div class="eggs">`;
    SS.EGGS.forEach((E, e) => {
      let tot = 0; for (const [, w] of E.pets) tot += w;
      const can = E.gems ? P.gems >= E.gems : P.money >= E.cost;
      h += `<div class="eggCard"><div class="eggArt" style="${eggCss(E)}"></div><h4 class="ol">${E.name}</h4><div class="eo">${E.pets.map(([k, w]) => { const p = SS.PETS[k]; return `<div><img src="${petIcon(k, 0, 22)}" alt=""><span style="color:${p.r.col}">${esc(p.name)}</span><b>${pct(w / tot)}</b></div>`; }).join('')}</div>
        <button class="gb ${E.gems ? 'green' : 'gold'} ol" onclick="send({t:'hatch',e:${e}})" ${can ? '' : 'disabled'}>🥚 ${E.gems ? '💎 ' + E.gems : SS.money(E.cost)}</button></div>`;
    });
    h += '</div>';
  }
  if (id === 'pets') {
    const eq = P.petEq.length;
    h += `<div class="row"><span class="lil ol" style="font-size:20px">Following you: ${eq}/${P.petSlots}</span>${kindsLine(P)}<span class="grow"></span>${P.petSlots < SS.PET_SLOTS_MAX ? `<button class="gb sm green ol" onclick="send({t:'petSlot'})" ${P.gems < SS.petSlotGems(P.petSlots) ? 'disabled' : ''}>+1 SLOT · 💎 ${SS.petSlotGems(P.petSlots)}</button>` : ''}</div>`;
    h += `<div class="row"><span>Equip best:</span><button class="gb sm ol" onclick="send({t:'petBest'})">⭐ OVERALL</button>${Object.keys(SS.PET_KINDS).map(k => `<button class="gb sm ol" onclick="send({t:'petBest',kind:'${k}'})">${SS.PET_KINDS[k].icon}</button>`).join('')}<span class="grow"></span><button class="gb sm gold ol" onclick="openPanel('eggs')">🥚 EGG SHOP</button></div>`;
    if (!P.pets.length) h += `<div class="note">No pets yet! Visit the Egg Shop (the yellow stand near the back of the hub) to hatch your first one.</div>`;
    const list = P.pets.slice().sort((a, b) => (P.petEq.includes(b.u) - P.petEq.includes(a.u)) || SS.petPower(b) - SS.petPower(a) || SS.PETS[b.k].r.i - SS.PETS[a.k].r.i);
    h += '<div class="grid">' + list.map(q => {
      const p = SS.PETS[q.k], on = P.petEq.includes(q.u);
      return `<div class="pc ${on ? 'eq' : ''}">${q.h ? '<span class="tagH ol">HUGE</span>' : ''}${q.s ? '<span class="tagS ol">✨</span>' : ''}<img src="${petIcon(q.k, q.s, 64)}" alt=""><div class="rr" style="color:${p.r.col}">${p.r.k}</div><div class="nm ol">${esc(petName(q))}</div><div class="ip">${petBoostTxt(q)}</div>
        <div class="bt"><button class="gb sm ${on ? 'gray' : 'green'} ol" onclick="send({t:'petEq',u:${q.u}})">${on ? 'UNEQUIP' : 'EQUIP'}</button><button class="gb sm pink ol" onclick="sure('p${q.u}',{t:'petDel',u:${q.u}},this)">LET GO</button></div></div>`;
    }).join('') + '</div>';
  }
  if (id === 'quests') {
    const ready = questsReady(P);
    h += `<div class="tabs">${[['quests', '📜 Quests' + (ready ? ' (' + ready + ')' : '')], ['trophies', '🏆 Trophies'], ['style', '🎖️ Titles & Trails'], ['gems', '💎 Gems']].map(([k, l]) => `<button class="${questTab === k ? 'on' : ''}" style="font-size:16px" onclick="questTab='${k}';refreshPanel()">${l}</button>`).join('')}</div>`;
    if (questTab === 'quests') {
      const day = SS.dayOf(nowS()), q = P.q && P.q.d === day ? P.q : { l: [[0, 0], [0, 0], [0, 0]] }, wk = SS.weekOf(nowS()), wq = P.q && P.q.w === wk ? P.q.wl : [0, 0];
      h += `<div class="row"><span class="lil ol" style="font-size:22px">Today's quests</span><span class="grow"></span><small>New quests in ${fmtT(nextUTC(1) / 1000)}</small></div>`;
      SS.questsFor(day).forEach((i, j) => { const R = SS.Q_REWARDS[j]; h += qCard(SS.QUESTS[i], q.l[j], R.pot ? potName(SS.potionOf(day, j)) : R.text, j); });
      const W = SS.WEEKLY[wk % SS.WEEKLY.length], wEnd = (wk + 1) * 7 - 3;
      h += `<div class="row" style="margin-top:10px"><span class="lil ol" style="font-size:22px">This week's quest</span><span class="grow"></span><small>Ends in ${fmtT((wEnd * 86400000 - nowS()) / 1000)}</small></div>` + qCard(W, wq, SS.W_REWARD.text, 3);
    }
    if (questTab === 'trophies') {
      h += `<div class="note">${P.ach.length}/${SS.ACHS.length} trophies. Each gives 💎 gems, and some unlock a title to show over your head.</div><div class="achs">`;
      h += SS.ACHS.map(A => { const got = P.ach.includes(A.id), v = SS.statOf(P, A.s), k = Math.min(1, v / A.v); return `<div class="ach ${got ? 'got' : ''}"><span class="ai">${got ? '🏆' : '🔒'}</span><div class="qt"><b>${esc(A.name)}</b><small>${esc(A.desc)}${A.title ? ' · Title: <i>' + esc(A.title) + '</i>' : ''}</small>${got ? '' : `<div class="qbar"><i style="width:${k * 100}%"></i></div>`}</div><span class="ag">+${A.gems} 💎</span></div>`; }).join('');
      h += '</div>';
    }
    if (questTab === 'style') {
      const titles = SS.ACHS.filter(A => A.title && P.ach.includes(A.id));
      h += `<div class="lil ol" style="font-size:22px;margin-bottom:6px">🎖️ Your title</div><div class="titles"><button class="gb sm ${P.title < 0 ? 'green' : ''} ol" onclick="send({t:'title',i:-1})">None</button>${titles.map(A => `<button class="gb sm ${P.title === A.id ? 'green' : ''} ol" onclick="send({t:'title',i:${A.id}})">${esc(A.title)}</button>`).join('')}</div>`;
      if (!titles.length) h += `<div class="note">Earn trophies to unlock titles. Everyone on your server sees your title over your head.</div>`;
      h += `<div class="lil ol" style="font-size:22px;margin:12px 0 6px">📍 Zone sets</div><div class="note">Each zone has 5 plants that only grow there. Find 3 for <b>+5% luck</b>, and all 5 for <b>+10% more</b> and that zone's seed trail. Zone luck now: <b>${fmtMult(SS.zoneLuck(P.index))}x</b></div>`;
      h += SS.ZONES.map((Z, z) => { const n = SS.zoneFound(P.index, z), all = SS.ZONE_PLANTS[z].length, done = n >= all; return `<div class="kv"><span><span style="color:${Z.top === '#ffffff' ? '#9fd8ff' : Z.top}">■</span> ${esc(Z.name)} <small>${n}/${all}${n >= 3 ? ' · +5%' : ''}${done ? ' · +10%' : ''}</small></span>${done ? `<button class="gb sm ${P.trail === z ? 'green' : ''} ol" onclick="send({t:'trail',z:${P.trail === z ? -1 : z}})">${P.trail === z ? '✅ TRAIL ON' : 'USE TRAIL'}</button>` : `<b>${n >= 3 ? '✅ ' : ''}${all - n} to go</b>`}</div>`; }).join('');
    }
    if (questTab === 'gems') {
      h += `<div class="row"><span class="lil ol" style="font-size:26px">💎 ${SS.fmt(P.gems)} gems</span><span class="grow"></span><small>Get gems from quests and trophies.</small></div>`;
      h += Object.keys(SS.POTIONS).map(k => { const T = SS.POTIONS[k], left = boostLeft(k); return `<div class="kv"><span>${T.icon} <b style="color:${T.col}">${T.name}</b> · 2x ${k === 'str' ? 'strength' : k} for 10 minutes · you have <b>${P.pots[k] || 0}</b>${left > 0 ? ' · active ' + fmtT(left) : ''}</span><span><button class="gb sm green ol" onclick="send({t:'pot',k:'${k}'})" ${P.pots[k] ? '' : 'disabled'}>DRINK</button> <button class="gb sm ol" onclick="send({t:'buyPot',k:'${k}'})" ${P.gems >= T.gems ? '' : 'disabled'}>BUY 💎 ${T.gems}</button></span></div>`; }).join('');
      h += `<div class="kv"><span>🐾 Pet slots: ${P.petSlots}/${SS.PET_SLOTS_MAX}</span>${P.petSlots < SS.PET_SLOTS_MAX ? `<button class="gb sm green ol" onclick="send({t:'petSlot'})" ${P.gems < SS.petSlotGems(P.petSlots) ? 'disabled' : ''}>+1 · 💎 ${SS.petSlotGems(P.petSlots)}</button>` : '<b>MAX</b>'}</div>`;
      h += `<div class="kv"><span>🥚 The Gem Egg at the Egg Shop</span><b>💎 ${SS.EGGS[4].gems}</b></div>`;
    }
  }
  if (id === 'rebirth') {
    const r = P.rb || 0, c = SS.rebirthCost(r), k = Math.min(1, P.money / c);
    h += `<div class="rbTop"><div class="lil ol" style="font-size:34px;color:#ffb05a">🔥 Rebirths: ${r}</div><canvas width="240" height="200" data-seed="${SS.REBIRTH_SEED}"></canvas></div>`;
    h += `<div class="idxBar" style="margin:6px 0 12px"><i style="width:${k * 100}%;background:linear-gradient(180deg,#ffd08a,#ff7a1a)"></i><span class="ol">${SS.money(P.money)} / ${SS.money(c)}</span></div>`;
    h += `<div class="kv"><span>💵 Money from your garden</span><b>${fmtMult(SS.rebirthMoney(r))}x → ${fmtMult(SS.rebirthMoney(r + 1))}x</b></div><div class="kv"><span>🍀 Luck on every throw</span><b>${fmtMult(SS.rebirthLuck(r))}x → ${fmtMult(SS.rebirthLuck(r + 1))}x</b></div>`;
    h += `<div class="kv"><span>🌰 The <b style="color:#ff9a3a">Phoenix Seed</b> (rebirth only): ${SS.SEEDS[SS.REBIRTH_SEED].luck}x luck, ${esc(SS.SEEDS[SS.REBIRTH_SEED].perk.text)}</span><b>${P.seeds.owned.includes(SS.REBIRTH_SEED) ? 'OWNED' : 'NEW'}</b></div>`;
    h += `<div class="note">You <b>keep</b> your plants, garden, pets, strength, gems, Index, trophies and upgrades. You <b>lose</b> your money and your seeds (you start again with the Plain Seed and the Phoenix Seed). Each rebirth costs 30x more than the last.</div>`;
    h += `<div class="row" style="justify-content:center"><button class="gb ol" style="font-size:28px;padding:10px 40px;background:linear-gradient(180deg,#ffd08a,#ff7a1a 50%,#c84a0a)" onclick="sure('rb',{t:'rebirth'},this)" ${P.money >= c ? '' : 'disabled'}>${P.money >= c ? '🔥 REBIRTH' : '🔒 ' + SS.money(c)}</button></div>`;
  }
  if (id === 'upgrades') {
    const fc = SS.fertCost(P.ips), fl = boostLeft('fert');
    h += `<div class="lil ol" style="font-size:24px;margin-bottom:6px">🌱 Garden</div>`;
    h += `<div class="kv"><span>🪵 Bigger fence: room for 6 more slots (${SS.SLOTS_MAX} in all)</span>${P.fence ? '<b>✅ DONE</b>' : `<button class="gb sm green ol" onclick="send({t:'fence'})" ${P.money < SS.FENCE_COST ? 'disabled' : ''}>${SS.money(SS.FENCE_COST)}</button>`}</div>`;
    const cap = P.fence ? SS.SLOTS_MAX : SS.SLOTS_BASE;
    h += `<div class="kv"><span>🕳️ Garden slots: ${P.slots}/${cap}${!P.fence && P.slots >= SS.SLOTS_BASE ? ' (expand the fence for more)' : ''}</span>${P.slots < cap ? `<button class="gb sm green ol" onclick="send({t:'buySlot'})" ${P.money < SS.slotCost(P.slots) ? 'disabled' : ''}>+1 · ${SS.money(SS.slotCost(P.slots))}</button>` : '<b>MAX</b>'}</div>`;
    h += `<div class="kv"><span>💦 Sprinklers level ${P.spr}/${SS.SPR_MAX}: +${P.spr * 10}% garden money</span>${P.spr < SS.SPR_MAX ? `<button class="gb sm green ol" onclick="send({t:'spr'})" ${P.money < SS.sprCost(P.spr) ? 'disabled' : ''}>+10% · ${SS.money(SS.sprCost(P.spr))}</button>` : '<b>MAX</b>'}</div>`;
    h += `<div class="kv"><span>🧪 Fertiliser: 2x garden money for 10 minutes${fl > 0 ? ' · <b style="color:#7af06a">active ' + fmtT(fl) + '</b>' : ''}</span><button class="gb sm green ol" onclick="send({t:'fert'})" ${P.money < fc ? 'disabled' : ''}>${SS.money(fc)}</button></div>`;
    h += `<div class="lil ol" style="font-size:20px;margin:10px 0 6px">🎨 Decorations (everyone sees them)</div><div class="decos">` + SS.DECOS.map((D, i) => { const own = P.deco & (1 << i), on = P.decoOn & (1 << i); return `<button class="deco ${own ? (on ? 'on' : 'own') : ''}" onclick="send({t:'deco',i:${i}})" ${!own && P.money < D.cost ? 'disabled' : ''}><span>${D.icon}</span><b>${esc(D.name)}</b><small>${own ? (on ? 'SHOWN · tap to hide' : 'HIDDEN · tap to show') : SS.money(D.cost)}</small></button>`; }).join('') + '</div>';
    h += `<div class="lil ol" style="font-size:24px;margin:14px 0 6px">💪 Gym</div>`;
    h += `<div class="kv"><span>🏋️ Weight belt level ${P.belt}/${SS.BELT_MAX}: +${P.belt * 25}% strength per pull-up</span>${P.belt < SS.BELT_MAX ? `<button class="gb sm purple ol" onclick="send({t:'belt'})" ${P.money < SS.beltCost(P.belt) ? 'disabled' : ''}>+25% · ${SS.money(SS.beltCost(P.belt))}</button>` : '<b>MAX</b>'}</div>`;
    h += SS.BAR_TIERS.map(T => `<div class="kv" style="${P.strength >= T.need ? '' : 'opacity:.6'}"><span><span style="color:${T.bar}">■</span> ${T.name} · ${T.mult}x strength per pull-up</span><b>${P.strength >= T.need ? '✅ UNLOCKED' : '🔒 ' + SS.fmt(T.need) + ' 💪'}</b></div>`).join('');
    h += `<div class="note" style="margin-top:8px">🥁 Tap when the gold ring closes on the button for <b>2x</b> pull-ups!</div>`;
  }
  return h;
}
function questsReady(P) {
  if (!P || !P.q) return 0; let n = 0; const day = SS.dayOf(nowS()), wk = SS.weekOf(nowS());
  if (P.q.d === day) SS.questsFor(day).forEach((i, j) => { const L = P.q.l[j]; if (!L[1] && L[0] >= SS.QUESTS[i].n) n++; });
  if (P.q.w === wk && !P.q.wl[1] && P.q.wl[0] >= SS.WEEKLY[wk % SS.WEEKLY.length].n) n++;
  return n;
}

/* ---------- hatching: the egg wobbles, cracks, then bursts open ---------- */
function hatchShow(m) {
  const E = SS.EGGS[m.e], el = $('hatch'); if (G.panel) closePanel();
  if (G.hatch) G.hatch.timers.forEach(clearTimeout);
  const H = G.hatch = { m, timers: [], done: false };
  el.innerHTML = `<div class="burst"></div><div class="egg" style="${eggCss(E)}"><svg viewBox="0 0 100 130"><path d="M22 58 L34 50 L42 62 L54 48 L62 60"/><path d="M28 76 L44 70 L52 82 L66 70 L80 78"/><path d="M14 46 L28 38 L40 46 L50 34 L62 44 L74 36 L88 48"/></svg></div><div class="pr"></div><div class="skip ol">Tap to skip</div>`;
  el.className = ''; el.classList.remove('hide'); document.body.classList.add('hatching');
  const egg = el.querySelector('.egg'), paths = el.querySelectorAll('path');
  const at = (ms, f) => H.timers.push(setTimeout(f, ms));
  [0, 380, 700, 960, 1160, 1320, 1440].forEach((ms, i) => at(ms, () => { egg.style.setProperty('--a', (6 + i * 3) + 'deg'); egg.classList.remove('sh'); void egg.offsetWidth; egg.classList.add('sh'); SFX.play('shake', 0.6 + i * 0.1); vibrate(20); }));
  [650, 1050, 1380].forEach((ms, i) => at(ms, () => { paths[i].classList.add('on'); SFX.play('crack', 0.8 + i * 0.2); }));
  at(1650, () => hatchReveal());
  el.onclick = () => { if (!H.done) hatchReveal(); };
}
function hatchReveal() {
  const H = G.hatch; if (!H || H.done) return; H.done = true; H.timers.forEach(clearTimeout);
  const q = H.m.pet, p = SS.PETS[q.k], el = $('hatch'), K = SS.PET_KINDS[p.kind];
  el.classList.add('open'); el.style.setProperty('--rc', p.r.col);
  el.querySelector('.pr').innerHTML = `<img src="${petIcon(q.k, q.s, 140)}" alt=""><div class="hr ol" style="color:${p.r.col}">${p.r.k.toUpperCase()}</div><div class="hn ol3">${esc(petName(q).toUpperCase())}</div>${q.h ? '<div class="tagBig ol">🐘 HUGE! 3x BOOST</div>' : ''}${q.s ? '<div class="tagBig" style="background:#ffe066;color:#1b1830">✨ SHINY! 1.5x BOOST</div>' : ''}<div class="hb ol">${K.icon} +${pct(SS.petPower(q))} ${K.name.toLowerCase()}</div><button class="gb green ol" id="hatchOk">NICE!</button>`;
  flash(p.r.col, 0.6); SFX.play('hatch', p.r.i); if (q.s || q.h) setTimeout(() => SFX.play('new'), 350); if (p.r.i >= 4 || q.h) vibrate([30, 40, 60]);
  $('hatchOk').onclick = (e) => { e.stopPropagation(); hatchClose(); };
  el.onclick = null;
}
function hatchClose() { $('hatch').classList.add('hide'); document.body.classList.remove('hatching'); G.hatch = null; SFX.play('click'); }

/* ---------- trophies, rebirth, welcome back ---------- */
const ACHQ = [];
function achShow(i) { ACHQ.push(i); if (!achShow.busy) achNext(); }
function achNext() {
  const i = ACHQ.shift(), el = $('achBox'); if (i == null) { achShow.busy = false; return; } achShow.busy = true;
  const A = SS.ACHS[i]; el.innerHTML = `<b class="ol">🏆 ${esc(A.name)}</b><span>${esc(A.desc)} · +${A.gems} 💎${A.title ? ' · Title unlocked: <i>' + esc(A.title) + '</i>' : ''}</span>`;
  el.classList.add('on'); SFX.play('ach'); setTimeout(() => { el.classList.remove('on'); setTimeout(achNext, 450); }, 3200);
}
function rebornShow(rb) {
  if (G.panel) closePanel(); flash('#ff8a2a', 0.85); SFX.play('reborn'); vibrate([40, 60, 80]);
  showBanner('🔥 REBORN!', 'Rebirth ' + rb + ': ' + fmtMult(SS.rebirthMoney(rb)) + 'x money and ' + fmtMult(SS.rebirthLuck(rb)) + 'x luck, forever. The Phoenix Seed is yours!', '#ff9a3a', 5000);
  const me = G.me; for (let k = 0; k < 4; k++) setTimeout(() => puff(me.x, 1 + k * 0.5, me.z, 30, ['#ff5a1a', '#ffd23a', '#ffffff'], { sp: 6, life: 1.1, size: 0.25, emit: 1, grav: -3 }), k * 250);
}
function awayShow() {
  const amt = G.awayMoney; if (!amt) return;
  if (!$('news').classList.contains('hide') || G.mode !== 'walk' || G.hatch) { setTimeout(awayShow, 700); return; }   // one popup at a time
  G.awayMoney = 0;
  const el = $('away');
  el.innerHTML = `<div class="box"><div class="art">🌱💵</div><h2 class="ol3">WELCOME BACK!</h2><p>While you were away your garden made</p><div class="amt ol3">+${SS.money(amt)}</div><div class="bts"><button class="gb green ol" id="awOk">COLLECT</button><button class="gb gold ol" id="awDbl">DOUBLE IT!<small>do 10 pull-ups</small></button></div></div>`;
  el.classList.remove('hide'); SFX.play('cash'); bigPop('+' + SS.money(amt), '#4fe08a');
  $('awOk').onclick = () => { el.classList.add('hide'); SFX.play('click'); };
  $('awDbl').onclick = () => { el.classList.add('hide'); G.awayDouble = { amt, until: performance.now() + 20 * 60000 }; G.awayN = 0; toast('💪 Do 10 pull-ups on any bar in the next 20 minutes to double it!'); SFX.play('click'); };
}
// the chip that tracks "do 10 pull-ups to double it"
function awayChip() {
  const A = G.awayDouble; if (!A) return '';
  if (G.awayN === -1 || performance.now() > A.until) { G.awayDouble = null; return ''; }
  return `<div class="evChip" style="background:#ffcf1f;color:#1b1830">💪 Double ${SS.money(A.amt)}: ${Math.max(0, G.awayN || 0)}/10 pull-ups</div>`;
}

/* ---------- the rhythm ring: closes on the tap button every beat ---------- */
function beatTick() {
  if (G.mode !== 'bar' || !G.bar) return;
  const ph = ((performance.now() - G.bar.t0) / 1000 / SS.BEAT) % 1, r = $('beatRing');
  r.style.transform = `scale(${1 + (1 - ph) * 0.75})`; r.style.opacity = 0.35 + ph * 0.65;
  const n = Math.floor((performance.now() - G.bar.t0) / 1000 / SS.BEAT); if (n !== G.bar.beatI) { G.bar.beatI = n; SFX.play('tick', 0.7); }
}
// the name over a player: rebirths, name and title
function nameTag(o, name) {
  return (o.rb ? `<span class="rbT">🔥${o.rb}</span> ` : '') + esc(name) + (o.dev ? ' 🛠' : '') + (o.title >= 0 && SS.ACHS[o.title] && SS.ACHS[o.title].title ? `<div class="ttl">${esc(SS.ACHS[o.title].title)}</div>` : '');
}
const slotCap = (P) => P.fence ? SS.SLOTS_MAX : SS.SLOTS_BASE;
