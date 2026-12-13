// Seed Sling server, running inside Bluu.
//  - Socket /ws/seed. Up to 12 players per server, each with a garden plot in the shared hub.
//  - The server rolls every plant (luck, zone and mutations), counts every pull-up and computes every dollar,
//    so nobody can fake a rare, a rep or money.
//  - Progress is saved on the Bluu account (field "seed"). Guests keep theirs in the browser.
//  - Events run on a timer for every server; 1-in-1M+ finds are announced to every server.
const SS = require('./public/seed-core.js');

module.exports = function seedSling(wss, bluu) {
  const MAXP = 12, OFFLINE_CAP = 8 * 3600;
  const num = (v) => { v = +v; return Number.isFinite(v) ? v : 0; };
  const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(num(v))));
  const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n || 24);
  const send = (p, m) => { if (p.ws && p.ws.readyState === 1) p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
  const now = () => Date.now();
  const NP = SS.PLANTS.length, ALLBITS = (1 << SS.MUTS.length) - 1;

  /* ---------- save data ---------- */
  function fresh() {
    return { money: 0, strength: 0, barLvl: 1, barReps: 0, seeds: { owned: [0], eq: 0 }, inv: [], garden: new Array(SS.SLOTS0).fill(null), slots: SS.SLOTS0, uid: 1, index: {}, throws: 0, best: null, boosts: {}, lucky: 0, useLucky: false, daily: { last: 0, streak: 0 }, ips: 0, lastSeen: 0,
      rb: 0, gems: 0, pots: { luck: 0, money: 0, str: 0 }, belt: 0, pets: [], petEq: [], petSlots: SS.PET_SLOTS0, spr: 0, fence: false, deco: 0, decoOn: 0, st: {}, ach: [], title: -1, trail: -1, q: null, likes: 0, lk: { d: 0, n: [] } };
  }
  const ST_KEYS = ['reps', 'beat', 'perfect', 'rings', 'dist', 'mut', 'earned', 'hatch', 'shiny', 'huge', 'sold', 'quests'];
  const okPlant = (p, m) => Number.isInteger(p) && p >= 0 && p < NP && Number.isInteger(m) && m >= 0 && m <= ALLBITS;
  // the profile sanitiser: whatever comes in (database or a guest's browser) leaves in a safe shape
  function cleanProf(q) {
    const f = fresh(); q = q && typeof q === 'object' ? q : {};
    const P = {
      money: Math.max(0, Math.min(1e30, num(q.money))), strength: Math.max(0, Math.min(1e15, num(q.strength))),
      barLvl: int(q.barLvl || 1, 1, 400), barReps: int(q.barReps, 0, 1e12), fence: !!q.fence, slots: int(q.slots || SS.SLOTS0, SS.SLOTS0, q.fence ? SS.SLOTS_MAX : SS.SLOTS_BASE),
      uid: int(q.uid || 1, 1, 1e12), throws: int(q.throws, 0, 1e12), lucky: int(q.lucky, 0, 999), useLucky: !!q.useLucky, lastSeen: Math.max(0, num(q.lastSeen)),
    };
    P.rb = int(q.rb, 0, 999);
    const owned = (q.seeds && Array.isArray(q.seeds.owned) ? q.seeds.owned : [0]).map(x => int(x, 0, SS.SEEDS.length - 1)).filter(i => SS.buyable(i) || P.rb > 0);
    P.seeds = { owned: [...new Set([0, ...owned])].sort((a, b) => a - b), eq: 0 };
    const eq = q.seeds ? int(q.seeds.eq, 0, SS.SEEDS.length - 1) : 0; P.seeds.eq = P.seeds.owned.includes(eq) ? eq : 0;
    const item = (it) => it && okPlant(it.p, it.m) ? { u: int(it.u, 0, 1e12), p: it.p, m: it.m, lk: !!it.lk } : null;
    P.inv = (Array.isArray(q.inv) ? q.inv : []).map(item).filter(Boolean).slice(0, SS.INV_MAX);
    const g = Array.isArray(q.garden) ? q.garden : [];
    P.garden = []; for (let k = 0; k < P.slots; k++) P.garden.push(item(g[k]));
    // no plant in two places at once
    const seen = new Set(); const uniq = (it) => { if (!it || seen.has(it.u)) return null; seen.add(it.u); return it; };
    P.garden = P.garden.map(uniq); P.inv = P.inv.filter(uniq);
    const maxU = Math.max(0, ...P.inv.map(i => i.u), ...P.garden.filter(Boolean).map(i => i.u)); if (P.uid <= maxU) P.uid = maxU + 1;
    P.index = {}; if (q.index && typeof q.index === 'object') for (const k in q.index) { const id = +k, b = int(q.index[k], 0, (ALLBITS << 1) | 1); if (Number.isInteger(id) && id >= 0 && id < NP && b) P.index[id] = b; }
    P.best = q.best && okPlant(q.best.p, q.best.m) ? { p: q.best.p, m: q.best.m, total: SS.describe(q.best.p, q.best.m).total } : null;
    P.boosts = {}; const b = q.boosts || {};
    for (const k of ['luck', 'str', 'freeAt', 'money', 'fert']) if (num(b[k]) > 0) P.boosts[k] = Math.min(num(b[k]), now() + 86400000 * 2);
    P.daily = { last: Math.min(now(), Math.max(0, num(q.daily && q.daily.last))), streak: int(q.daily && q.daily.streak, 0, 9999) };
    // 1.4: gems, potions, the belt, pets, garden upgrades, stats, achievements, quests
    P.gems = int(q.gems, 0, 1e9); P.belt = int(q.belt, 0, SS.BELT_MAX); P.spr = int(q.spr, 0, SS.SPR_MAX);
    P.pots = {}; for (const k in SS.POTIONS) P.pots[k] = int(q.pots && q.pots[k], 0, 999);
    P.deco = int(q.deco, 0, (1 << SS.DECOS.length) - 1); P.decoOn = int(q.decoOn, 0, (1 << SS.DECOS.length) - 1) & P.deco;
    P.petSlots = int(q.petSlots || SS.PET_SLOTS0, SS.PET_SLOTS0, SS.PET_SLOTS_MAX);
    const pu = new Set(); P.pets = (Array.isArray(q.pets) ? q.pets : []).filter(x => x && Number.isInteger(x.k) && x.k >= 0 && x.k < SS.PETS.length).map(x => ({ u: int(x.u, 0, 1e12), k: x.k, s: x.s ? 1 : 0, h: x.h ? 1 : 0 }))
      .filter(x => !seen.has(x.u) && !pu.has(x.u) && pu.add(x.u)).slice(0, SS.PET_MAX);
    P.petEq = [...new Set((Array.isArray(q.petEq) ? q.petEq : []).map(u => int(u, 0, 1e12)))].filter(u => pu.has(u)).slice(0, P.petSlots);
    const maxPU = Math.max(0, ...P.pets.map(x => x.u)); if (P.uid <= maxPU) P.uid = maxPU + 1;
    P.st = {}; for (const k of ST_KEYS) P.st[k] = Math.max(0, Math.min(1e30, num(q.st && q.st[k])));
    P.ach = [...new Set((Array.isArray(q.ach) ? q.ach : []).map(i => int(i, -1, SS.ACHS.length - 1)))].filter(i => i >= 0);
    P.title = int(q.title == null ? -1 : q.title, -1, SS.ACHS.length - 1); if (P.title >= 0 && (!P.ach.includes(P.title) || !SS.ACHS[P.title].title)) P.title = -1;
    P.trail = int(q.trail == null ? -1 : q.trail, -1, SS.ZONES.length - 1); if (P.trail >= 0 && !SS.zoneDone(P.index, P.trail)) P.trail = -1;
    P.q = null; const qq = q.q;
    if (qq && typeof qq === 'object' && Array.isArray(qq.l) && Array.isArray(qq.wl)) P.q = { d: int(qq.d, 0, 1e7), l: [0, 1, 2].map(j => [int(qq.l[j] && qq.l[j][0], 0, 1e9), qq.l[j] && qq.l[j][1] ? 1 : 0]), w: int(qq.w, 0, 1e7), wl: [int(qq.wl[0], 0, 1e9), qq.wl[1] ? 1 : 0] };
    ensureQ(P);
    // 1.5: likes on your garden, and who you liked today
    P.likes = int(q.likes, 0, 1e9); P.lk = { d: int(q.lk && q.lk.d, 0, 1e7), n: (q.lk && Array.isArray(q.lk.n) ? q.lk.n : []).map(x => clean(x, 16)).filter(Boolean).slice(0, 60) };
    P.ips = SS.incomeOf(P.garden);
    P.v = 4;   // save version: 1 = the first release, 2 = 1.3 (more plants, mutations and seeds), 3 = 1.4 (all the fields above start empty on older saves), 4 = 1.5 (likes)
    return P;
  }
  // today's and this week's quests: progress resets when the day (or week) changes
  function ensureQ(P) {
    const t = now(), d = SS.dayOf(t), w = SS.weekOf(t);
    if (!P.q) P.q = { d, l: [[0, 0], [0, 0], [0, 0]], w, wl: [0, 0] };
    if (P.q.d !== d) { P.q.d = d; P.q.l = [[0, 0], [0, 0], [0, 0]]; }
    if (P.q.w !== w) { P.q.w = w; P.q.wl = [0, 0]; }
  }
  function bump(p, k, n) {
    const P = p.prof; ensureQ(P); const ids = SS.questsFor(P.q.d), W = SS.WEEKLY[P.q.w % SS.WEEKLY.length];
    ids.forEach((i, j) => { const Q = SS.QUESTS[i], L = P.q.l[j]; if (Q.k === k && !L[1] && L[0] < Q.n) { L[0] = Math.min(Q.n, L[0] + n); if (L[0] >= Q.n) send(p, { k: 'qdone', text: Q.text }); } });
    if (W.k === k && !P.q.wl[1] && P.q.wl[0] < W.n) { P.q.wl[0] = Math.min(W.n, P.q.wl[0] + n); if (P.q.wl[0] >= W.n) send(p, { k: 'qdone', text: W.text, week: 1 }); }
  }
  const stat = (P, k, n) => { P.st[k] = (P.st[k] || 0) + n; };
  // achievements: checked whenever your profile changes; new ones give gems
  function checkAch(p) {
    const P = p.prof; const got = [];
    for (const a of SS.ACHS) if (!P.ach.includes(a.id) && SS.statOf(P, a.s) >= a.v) { P.ach.push(a.id); P.gems += a.gems; got.push(a); send(p, { k: 'ach', i: a.id }); }
    // one line in the feed (an older save can unlock several at once)
    const big = got.filter(a => a.title); if (p.room && big.length) feed(p.room, '🏆 ' + p.name + (big.length === 1 ? ' earned "' + big[0].name + '"!' : ' earned ' + got.length + ' trophies!'), '#ffd24a');
    return got.length;
  }
  async function save(p) {
    p.dirty = false; p.prof.lastSeen = now();
    if (!p.acct || !bluu.accounts || !bluu.accounts.col) return;
    try { await bluu.accounts.col.updateOne({ _id: p.acct }, { $set: { seed: p.prof } }); } catch (e) { console.log('Seed Sling save failed', e.message); }
  }
  const profMsg = (p) => ({ k: 'prof', prof: p.prof, guest: !p.acct, now: now() });
  function push(p) { p.dirty = true; p.prof.ips = SS.incomeOf(p.prof.garden); checkAch(p); send(p, profMsg(p)); }

  /* ---------- luck, money and strength multipliers ---------- */
  const boostOn = (P, k) => (P.boosts[k] || 0) > now();
  function luckParts(p, zone, lucky) {
    const P = p.prof;
    return { seed: SS.SEEDS[P.seeds.eq].luck, zone: SS.ZONES[zone].luck, free: boostOn(P, 'luck') ? SS.FREE_LUCK.mult : 1, event: EV && EV.k === 'luck' ? 2 : 1, lucky: lucky ? SS.LUCKY_THROW : 1, index: SS.indexBonus(P.index),
      rebirth: SS.rebirthLuck(P.rb), pets: SS.petBoost(P, 'luck'), zones: SS.zoneLuck(P.index), server: p.room && p.room.luck && p.room.luck.until > now() ? SS.SERVER_LUCK.mult : 1 };
  }
  // garden money: events, sprinklers, rebirths, pets, potions and fertiliser (live = false: only the permanent ones, for offline earnings)
  const moneyMult = (P, live) => (live !== false ? (EV && EV.k === 'money' ? 2 : 1) * (boostOn(P, 'money') ? 2 : 1) * (boostOn(P, 'fert') ? SS.FERT.mult : 1) : 1) * SS.sprMult(P.spr) * SS.rebirthMoney(P.rb) * SS.petBoost(P, 'money');
  const strMult = (P) => (EV && EV.k === 'power' ? 2 : 1) * (boostOn(P, 'str') ? 2 : 1) * SS.beltMult(P.belt) * SS.petBoost(P, 'str');

  /* ---------- rooms and plots ---------- */
  const rooms = new Map(); let nextRoom = 1, nextId = 1;
  function makeRoom() { const r = { id: nextRoom++, players: new Map(), feed: [] }; rooms.set(r.id, r); return r; }
  function broadcast(r, m, except) { const s = JSON.stringify(m); for (const p of r.players.values()) if (p !== except) send(p, s); }
  function everyone(m) { const s = JSON.stringify(m); for (const r of rooms.values()) for (const p of r.players.values()) send(p, s); }
  function feed(r, text, col) { const m = { k: 'feed', text, col }; r.feed.push(m); if (r.feed.length > 20) r.feed.shift(); broadcast(r, m); }
  function pinfo(p) { const P = p.prof; return { id: p.id, name: p.name, dev: p.dev, plot: p.plot, seed: P.seeds.eq, garden: P.garden.map(g => g ? [g.p, g.m] : null), ips: P.ips, bar: p.bar, str: P.strength, rb: P.rb, title: P.title, pets: P.pets.filter(q => P.petEq.includes(q.u)).map(q => [q.k, q.s, q.h]), deco: P.deco & P.decoOn, fence: P.fence, likes: P.likes }; }
  function join(p) {
    if (p.room) leave(p);
    let r = null; for (const x of rooms.values()) if (x.players.size < MAXP && (!r || x.players.size > r.players.size)) r = x;
    if (!r) r = makeRoom();
    const used = new Set([...r.players.values()].map(q => q.plot));
    // your plot: the first free one, starting next to the middle
    const order = [2, 8, 3, 9, 1, 7, 4, 10, 0, 6, 5, 11]; p.plot = order.find(i => !used.has(i));
    p.room = r; r.players.set(p.id, p);
    p.x = SS.HUB.spawn.x; p.z = SS.HUB.spawn.z; p.lastPos = now(); p.grace = now() + 3000; p.bar = -1; p.repTok = 3; p.repT = now(); p.lastThrow = 0;
    send(p, { k: 'welcome', id: p.id, plot: p.plot, sluck: sluckMsg(r), players: [...r.players.values()].filter(q => q !== p).map(pinfo), feed: r.feed.slice(-6), ev: evMsg(), wx: wxMsg(), top: topCache.list, nextEv: Math.max(0, (nextEv - now()) / 1000) });
    broadcast(r, { k: 'pinfo', p: pinfo(p) }, p);
    feed(r, p.name + ' joined the server.');
  }
  function leave(p) { const r = p.room; if (!r) return; if (p.trade) tradeEnd(p.trade, p.name + ' left.'); p.room = null; r.players.delete(p.id); broadcast(r, { k: 'gone', id: p.id }); if (!r.players.size) rooms.delete(r.id); else feed(r, p.name + ' left.'); }
  const near = (p, x, z, d) => Math.hypot(p.x - x, p.z - z) <= d;
  const refresh = (p) => { if (p.room) broadcast(p.room, { k: 'pinfo', p: pinfo(p) }); };

  /* ---------- throwing: 'throw' launches (power, perfect streak, rings), 'land' lands and rolls ---------- */
  function doThrow(p, m) {
    const P = p.prof, t = now(), tid = int(m.tid, 0, 1e9);
    // the client asks again if it hasn't heard back in 3 s: a repeat gets the same answer, never a second throw
    if (tid && p.flight && p.flight.tid === tid) return send(p, p.flight.go);
    if (tid && tid === p.lastTid && p.lastRes) return send(p, p.lastRes);
    if (t - p.lastThrow < SS.COOLDOWN) return send(p, { k: 'deny', why: 'cooldown', tid });
    if (!SS.onStrip(p.x, p.z) && t > p.grace) return send(p, { k: 'deny', why: 'strip', tid });
    if (p.bar >= 0) { p.bar = -1; refresh(p); }   // throwing means you've let go of the bar
    if (p.flight) land(p, { tid: p.flight.tid, hits: [] });   // a seed still in the air lands where it was going
    p.lastThrow = t;
    const perk = SS.perkOf(P.seeds.eq);   // late seeds: longer throws, more rings, a wider PERFECT band …
    const acc = Math.max(0, Math.min(1, num(m.acc))), perfect = acc >= SS.perfectAt(perk), streak = p.streak || 0;
    const combo = perfect ? SS.comboMult(streak, perk.combo) : 1; p.streak = perfect ? streak + 1 : 0;
    const lucky = !!m.lucky && P.lucky > 0; if (lucky) { P.lucky--; push(p); }
    let base = SS.distOf(SS.throwPowerFull(acc, P.strength, streak, perk)) * (0.96 + Math.random() * 0.08) * (perk.dist || 1) * SS.petBoost(P, 'dist');
    if (perfect) { stat(P, 'perfect', 1); bump(p, 'perfect', 1); }
    base = +Math.max(4, Math.min(SS.CANYON - 3, base)).toFixed(2);
    const rings = SS.makeRings(Math.random, base, perk.ring), rb = perk.rb || 1, bn = perk.bn || 0;
    const go = { k: 'go', tid, dist: base, rings, perfect, combo, streak: p.streak, rb, bn };
    p.flight = { tid, base, rings, rb, bn, mut: perk.mut || 1, lucky, at: t, go }; send(p, go);
    if (p.room) broadcast(p.room, { k: 'olaunch', id: p.id, dist: base }, p);   // everyone sees your seed fly
  }
  function land(p, m) {
    const f = p.flight, tid = int(m.tid, 0, 1e9);
    if (!f) { if (tid && tid === p.lastTid && p.lastRes) send(p, p.lastRes); return; }
    if (tid !== f.tid) return;
    p.flight = null;
    const P = p.prof, hits = [...new Set((Array.isArray(m.hits) ? m.hits : []).map(h => int(h, -1, 99)))].filter(h => h >= 0 && h < f.rings.length).sort((a, b) => a - b);
    const dist = +Math.max(4, Math.min(SS.CANYON - 3, SS.flightPath(f.base, f.rings, hits, f.rb, f.bn).dist)).toFixed(2);
    const zone = SS.zoneAt(dist), L = luckParts(p, zone, f.lucky);
    const luck = L.seed * L.zone * L.free * L.event * L.lucky * L.index * L.rebirth * L.pets * L.zones * L.server;
    let pm;
    if (p.force) { pm = p.force; p.force = null; } else pm = SS.roll(luck, zone, null, WX && WX.k, f.mut);
    const [pid, bits] = pm, d = SS.describe(pid, bits);
    P.throws++; bump(p, 'throw', 1);
    stat(P, 'rings', hits.length); if (hits.length) bump(p, 'ring', hits.length); P.st.dist = Math.max(P.st.dist || 0, dist);
    if (bits) { stat(P, 'mut', 1); bump(p, 'mut', 1); }
    if (d.rar.i >= SS.RAR.Rare.i) bump(p, 'rare', 1); if (d.rar.i >= SS.RAR.Epic.i) bump(p, 'epic', 1); if (d.rar.i >= SS.RAR.Legendary.i) bump(p, 'legend', 1);
    const had = P.index[pid] || 0, first = !had;   // index bits: 1 = found plain, 2 << k = found with mutation k
    P.index[pid] = had | (bits ? 0 : 1) | (bits << 1);
    const newVariant = P.index[pid] !== had; if (first) bump(p, 'new', 1);
    if (!P.best || d.total > P.best.total) P.best = { p: pid, m: bits, total: d.total };
    let u = null, sold = 0;
    if (P.inv.length >= SS.INV_MAX) { sold = SS.sellPrice(pid, bits); P.money += sold; }
    else { u = P.uid++; P.inv.push({ u, p: pid, m: bits, lk: d.total >= 1e6 }); }
    push(p);
    const res = { k: 'res', tid, p: pid, m: bits, zone, dist, hits: hits.length, u, sold, first, newVariant, luck, lucky: f.lucky, wx: WX ? WX.k : null };
    p.lastTid = tid; p.lastRes = res; send(p, res);
    const r = p.room, tier = SS.cutTier(d);
    if (r) broadcast(r, { k: 'othrow', id: p.id, dist, p: pid, m: bits }, p);
    if (r && d.rar.i >= SS.RAR.Legendary.i) {   // a Legendary or better find: everyone on this server gets luckier for a minute
      r.luck = { until: now() + SS.SERVER_LUCK.dur * 1000, by: p.name }; broadcast(r, { k: 'sluck', sluck: sluckMsg(r) });
    }
    if (r && (d.rar.i >= SS.RAR.Epic.i || d.total >= 1e4)) feed(r, '🌱 ' + p.name + ' found ' + d.name + ' (' + SS.odds(d.total) + ') in ' + SS.ZONES[zone].name + '!', d.rar.col);
    if (tier >= 2) everyone({ k: 'flex', name: p.name, p: pid, m: bits, zone });
  }

  /* ---------- the pull-up bar ---------- */
  function rep(p, m) {
    const P = p.prof; if (p.bar < 0) return;
    // a small bucket: at most 6 reps a second, however fast anyone (or anything) clicks
    const t = now(); p.repTok = Math.min(3, p.repTok + (t - p.repT) / 1000 * 6); p.repT = t;
    if (p.repTok < 1) return; p.repTok -= 1;
    // on the beat (the client times the ring): counts twice, at most once per beat
    const beat = !!(m && m.b) && t - (p.lastBeat || 0) >= SS.BEAT * 700; if (beat) p.lastBeat = t;
    const tier = SS.BAR_TIERS[SS.HUB.bars[p.bar].tier], gain = P.barLvl * strMult(P) * tier.mult * (beat ? 2 : 1);
    P.strength += gain; P.barReps++; stat(P, 'reps', 1); bump(p, 'rep', 1); if (beat) { stat(P, 'beat', 1); bump(p, 'beat', 1); }
    if (p.away && p.away.amt > 0 && t < p.away.until && ++p.away.n >= 10) {   // 10 reps double what the garden made while you were away
      P.money += p.away.amt; stat(P, 'earned', p.away.amt); send(p, { k: 'fx', f: 'buy', text: 'Doubled! +' + SS.money(p.away.amt) }); p.away = null; push(p);
    }
    if (P.st.reps % 25 === 0) checkAch(p);
    let up = false; const need = SS.repsNeed(P.barLvl);
    if (P.barReps >= need) { P.barLvl++; P.barReps = 0; up = true; }
    p.dirty = true;
    if (up) checkAch(p);
    send(p, { k: 'rep', strength: P.strength, barLvl: P.barLvl, barReps: P.barReps, gain, up, beat, q: P.q, away: p.away ? p.away.n : -1 });
    if (up && p.room && P.barLvl % 5 === 0) feed(p.room, '💪 ' + p.name + ' reached bar level ' + P.barLvl + '!', '#c78bff');
  }

  /* ---------- 1.5: server luck, trading, likes, chat ---------- */
  const sluckMsg = (r) => r && r.luck && r.luck.until > now() ? { t: (r.luck.until - now()) / 1000, by: r.luck.by } : null;
  // trading: both offer plants and pets, both accept, a 5-second countdown, then the server checks everything again and swaps
  function tradeSide(T, q) {
    const o = T.off.get(q.id), P = q.prof;
    return { id: q.id, name: q.name, acc: !!T.acc.get(q.id),
      plants: o.plants.map(u => P.inv.find(i => i.u === u)).filter(Boolean).map(i => [i.u, i.p, i.m]),
      pets: o.pets.map(u => P.pets.find(x => x.u === u)).filter(Boolean).map(x => [x.u, x.k, x.s, x.h]) };
  }
  function tradeSend(T) { const go = T.goAt ? Math.max(0, (T.goAt - now()) / 1000) : null; for (const q of [T.a, T.b]) send(q, { k: 'trade', me: tradeSide(T, q), them: tradeSide(T, q === T.a ? T.b : T.a), go }); }
  function tradeEnd(T, why, done) { clearTimeout(T.timer); for (const q of [T.a, T.b]) { if (q.trade === T) q.trade = null; send(q, { k: 'tradeEnd', why, done: !!done }); } }
  function tradeUnaccept(T) { T.acc.set(T.a.id, false); T.acc.set(T.b.id, false); if (T.goAt) { clearTimeout(T.timer); T.goAt = 0; } }
  function tradeDo(T) {
    const A = T.a, B = T.b; if (A.trade !== T || B.trade !== T) return;
    const PA = A.prof, PB = B.prof, oa = T.off.get(A.id), ob = T.off.get(B.id);
    const has = (P, o) => o.plants.every(u => P.inv.some(i => i.u === u)) && o.pets.every(u => P.pets.some(x => x.u === u));
    if (!has(PA, oa) || !has(PB, ob)) return tradeEnd(T, 'Something changed, so the trade was cancelled.');
    if (!oa.plants.length && !oa.pets.length && !ob.plants.length && !ob.pets.length) return tradeEnd(T, 'Nothing to trade.');
    if (PA.inv.length - oa.plants.length + ob.plants.length > SS.INV_MAX || PB.inv.length - ob.plants.length + oa.plants.length > SS.INV_MAX) return tradeEnd(T, 'Someone\'s inventory is too full.');
    if (PA.pets.length - oa.pets.length + ob.pets.length > SS.PET_MAX || PB.pets.length - ob.pets.length + oa.pets.length > SS.PET_MAX) return tradeEnd(T, 'Someone\'s pet bag is too full.');
    const take = (P, o) => { const g = { plants: P.inv.filter(i => o.plants.includes(i.u)), pets: P.pets.filter(x => o.pets.includes(x.u)) }; P.inv = P.inv.filter(i => !o.plants.includes(i.u)); P.pets = P.pets.filter(x => !o.pets.includes(x.u)); P.petEq = P.petEq.filter(u => !o.pets.includes(u)); return g; };
    const give = (P, g) => {
      for (const it of g.plants) { P.inv.push({ u: P.uid++, p: it.p, m: it.m, lk: true }); P.index[it.p] = (P.index[it.p] || 0) | (it.m ? 0 : 1) | (it.m << 1); const d = SS.describe(it.p, it.m); if (!P.best || d.total > P.best.total) P.best = { p: it.p, m: it.m, total: d.total }; }
      for (const x of g.pets) P.pets.push({ u: P.uid++, k: x.k, s: x.s, h: x.h });
    };
    const ga = take(PA, oa), gb = take(PB, ob); give(PA, gb); give(PB, ga);
    push(A); push(B); refresh(A); refresh(B); save(A); save(B);
    tradeEnd(T, 'Trade complete!', true);
    if (A.room) feed(A.room, '🤝 ' + A.name + ' and ' + B.name + ' traded!', '#7af0ff');
  }
  const uList = (v, n) => [...new Set((Array.isArray(v) ? v : []).map(u => int(u, 0, 1e12)))].slice(0, n);

  /* ---------- shop, garden, boosts ---------- */
  function act(p, m) {
    const P = p.prof, r = p.room;
    const findInv = (u) => P.inv.findIndex(i => i.u === int(u, 0, 1e12));
    switch (m.t) {
      case 'sell': {   // one plant from your inventory
        const i = findInv(m.u); if (i < 0) return;
        const it = P.inv[i], v = SS.sellPrice(it.p, it.m); P.inv.splice(i, 1); P.money += v; stat(P, 'sold', 1); stat(P, 'earned', v); bump(p, 'sell', 1); push(p); send(p, { k: 'sold', n: 1, money: v }); return;
      }
      case 'sellAll': {   // everything unlocked in your inventory at or below a rarity
        const upTo = int(m.r, 0, SS.RARITIES.length - 1); let total = 0, n = 0;
        P.inv = P.inv.filter(it => { if (it.lk || SS.PLANTS[it.p].r.i > upTo) return true; total += SS.sellPrice(it.p, it.m); n++; return false; });
        if (!n) return send(p, { k: 'err', m: 'Nothing to sell (locked plants are kept).' });
        P.money += total; stat(P, 'sold', n); stat(P, 'earned', total); bump(p, 'sell', n); push(p); send(p, { k: 'sold', n, money: total }); return;
      }
      case 'lock': { const i = findInv(m.u); if (i >= 0) { P.inv[i].lk = !P.inv[i].lk; push(p); } return; }
      case 'plant': {
        const i = findInv(m.u); if (i < 0) return;
        let k = m.slot == null ? P.garden.findIndex(g => !g) : int(m.slot, 0, P.slots - 1);
        if (k < 0) return send(p, { k: 'err', m: 'Your garden is full. Remove a plant or buy more slots.' });
        const it = P.inv.splice(i, 1)[0], old = P.garden[k]; P.garden[k] = it; if (old) P.inv.push(old);
        push(p); refresh(p); send(p, { k: 'planted', slot: k }); return;
      }
      case 'unplant': {
        const k = int(m.slot, 0, P.slots - 1); if (!P.garden[k]) return;
        if (P.inv.length >= SS.INV_MAX) return send(p, { k: 'err', m: 'Your inventory is full.' });
        P.inv.push(P.garden[k]); P.garden[k] = null; push(p); refresh(p); return;
      }
      case 'autoPlant': {   // the best plants you own go in the garden
        const all = [...P.inv, ...P.garden.filter(Boolean)].sort((a, b) => SS.valueOf(b.p, b.m) - SS.valueOf(a.p, a.m));
        P.garden = all.slice(0, P.slots); while (P.garden.length < P.slots) P.garden.push(null);
        const inG = new Set(P.garden.filter(Boolean).map(g => g.u)); P.inv = all.filter(x => !inG.has(x.u));
        push(p); refresh(p); send(p, { k: 'planted', slot: -1 }); return;
      }
      case 'buySeed': {
        const i = int(m.i, 1, SS.SEEDS.length - 1), S = SS.SEEDS[i];
        if (P.seeds.owned.includes(i) || !SS.buyable(i)) return;
        if (!P.seeds.owned.includes(i - 1)) return send(p, { k: 'err', m: 'Buy the ' + SS.SEEDS[i - 1].name + ' first.' });
        if (P.money < S.cost) return send(p, { k: 'err', m: 'Not enough money.' });
        P.money -= S.cost; P.seeds.owned.push(i); P.seeds.eq = i; push(p); refresh(p);
        send(p, { k: 'fx', f: 'buy', text: S.name + ' equipped! ' + S.luck + 'x luck' });
        if (r && i >= 6) feed(r, '🌰 ' + p.name + ' bought the ' + S.name + '!', S.col);
        return;
      }
      case 'equip': { const i = int(m.i, 0, SS.SEEDS.length - 1); if (P.seeds.owned.includes(i)) { P.seeds.eq = i; push(p); refresh(p); } return; }
      case 'buySlot': {
        if (P.slots >= SS.SLOTS_MAX) return; if (P.slots >= SS.SLOTS_BASE && !P.fence) return send(p, { k: 'err', m: 'Expand your fence first (Plants → Upgrades).' }); const c = SS.slotCost(P.slots);
        if (P.money < c) return send(p, { k: 'err', m: 'Not enough money.' });
        P.money -= c; P.slots++; P.garden.push(null); push(p); refresh(p); send(p, { k: 'fx', f: 'buy', text: 'Garden slot ' + P.slots + ' unlocked!' }); return;
      }
      case 'freeLuck': {
        const t = now(); if ((P.boosts.freeAt || 0) > t) return send(p, { k: 'err', m: 'Free Luck is recharging.' });
        P.boosts.luck = Math.max(t, P.boosts.luck || 0) + SS.FREE_LUCK.dur * 1000; P.boosts.freeAt = t + SS.FREE_LUCK.every * 1000;
        push(p); send(p, { k: 'fx', f: 'luck', text: '2x Luck for 10 minutes!' }); return;
      }
      case 'daily': {
        const t = now(), day = 86400000; if (t - P.daily.last < day) return send(p, { k: 'err', m: 'Come back tomorrow for your next reward.' });
        P.daily.streak = t - P.daily.last < 2 * day ? P.daily.streak + 1 : 1; P.daily.last = t;
        const R = SS.DAILY[(P.daily.streak - 1) % SS.DAILY.length]; let text = R.text;
        if (R.k === 'cash') { const v = Math.max(250, P.ips * R.mins * 60); P.money += v; text = '+' + SS.money(v); }
        if (R.k === 'lucky') P.lucky += R.n;
        if (R.k === 'str') P.boosts.str = Math.max(t, P.boosts.str || 0) + R.dur * 1000;
        if (R.k === 'luck') P.boosts.luck = Math.max(t, P.boosts.luck || 0) + R.dur * 1000;
        push(p); send(p, { k: 'fx', f: 'daily', text: 'Day ' + P.daily.streak + ': ' + text }); return;
      }
      case 'useLucky': P.useLucky = !!m.on; push(p); return;
      case 'bar': {
        const i = int(m.i, 0, SS.HUB.bars.length - 1), B = SS.HUB.bars[i];
        if (!near(p, B.x, B.z, 5)) return;
        const T = SS.BAR_TIERS[B.tier]; if (P.strength < T.need) return send(p, { k: 'err', m: 'The ' + T.name + ' needs ' + SS.fmt(T.need) + ' strength.' });
        if (r && [...r.players.values()].some(q => q !== p && q.bar === i)) return send(p, { k: 'err', m: 'Someone is using that bar. Try the next one!' });
        p.bar = i; p.x = B.x; p.z = B.z + 0.4; refresh(p); send(p, { k: 'onbar', i }); return;
      }
      case 'unbar': if (p.bar >= 0) { p.bar = -1; p.grace = now() + 1500; refresh(p); } return;
      /* ---------- 1.5 ---------- */
      case 'chat': {
        const text = clean(m.text, 100); if (!text || !r) return;
        if (now() - (p.lastChat || 0) < 700) return; p.lastChat = now();
        broadcast(r, { k: 'chat', id: p.id, name: p.name, dev: p.dev, text }); r.feed.push({ k: 'feed', text: p.name + ': ' + text, col: '#ffffff' }); if (r.feed.length > 20) r.feed.shift(); return;
      }
      case 'like': {   // like another player's garden: once a day each, standing at their plot
        const q = r && r.players.get(int(m.id, 0, 1e9)); if (!q || q === p) return;
        const pl = SS.HUB.plots[q.plot]; if (!pl || !near(p, pl.x, pl.z, 16)) return send(p, { k: 'err', m: 'Walk over to ' + q.name + '\'s garden to like it.' });
        const day = SS.dayOf(now()); if (P.lk.d !== day) P.lk = { d: day, n: [] };
        if (P.lk.n.includes(q.name)) return send(p, { k: 'err', m: 'You already liked ' + q.name + '\'s garden today.' });
        if (P.lk.n.length >= 60) return; P.lk.n.push(q.name); p.dirty = true;
        q.prof.likes++; push(q); refresh(q); send(p, { k: 'fx', f: 'buy', text: '❤️ You liked ' + q.name + '\'s garden!' }); send(q, { k: 'liked', name: p.name, likes: q.prof.likes });
        feed(r, '❤️ ' + p.name + ' liked ' + q.name + '\'s garden!', '#ff7ab0'); return;
      }
      case 'tradeReq': {
        const q = r && r.players.get(int(m.id, 0, 1e9)); if (!q || q === p) return;
        if (p.trade || q.trade) return send(p, { k: 'err', m: (p.trade ? 'You are' : q.name + ' is') + ' already trading.' });
        if (now() - (p.lastTreq || 0) < 3000) return; p.lastTreq = now();
        q.tradeAsk = { from: p.id, at: now() }; send(q, { k: 'tradeAsk', id: p.id, name: p.name }); send(p, { k: 'fx', f: 'buy', text: 'Trade request sent to ' + q.name }); return;
      }
      case 'tradeAns': {
        const q = r && r.players.get(int(m.id, 0, 1e9)), A = p.tradeAsk; p.tradeAsk = null;
        if (!q || !A || A.from !== q.id || now() - A.at > 30000) return;
        if (!m.ok) return send(q, { k: 'err', m: p.name + ' said no to trading.' });
        if (p.trade || q.trade) return send(p, { k: 'err', m: 'One of you is already trading.' });
        const T = { a: q, b: p, off: new Map([[q.id, { plants: [], pets: [] }], [p.id, { plants: [], pets: [] }]]), acc: new Map(), goAt: 0, timer: null };
        p.trade = q.trade = T; tradeSend(T); return;
      }
      case 'tradeSet': {
        const T = p.trade; if (!T) return;
        const plants = uList(m.plants, SS.TRADE_MAX).filter(u => P.inv.some(i => i.u === u)), pets = uList(m.pets, SS.TRADE_MAX).filter(u => P.pets.some(x => x.u === u));
        T.off.set(p.id, { plants, pets }); tradeUnaccept(T); tradeSend(T); return;
      }
      case 'tradeAcc': {
        const T = p.trade; if (!T) return; T.acc.set(p.id, !!m.on);
        if (T.acc.get(T.a.id) && T.acc.get(T.b.id)) { if (!T.goAt) { T.goAt = now() + SS.TRADE_WAIT * 1000; T.timer = setTimeout(() => tradeDo(T), SS.TRADE_WAIT * 1000); } }
        else if (T.goAt) { clearTimeout(T.timer); T.goAt = 0; }
        tradeSend(T); return;
      }
      case 'tradeX': if (p.trade) tradeEnd(p.trade, p.name + ' cancelled the trade.'); return;
      /* ---------- 1.4 ---------- */
      case 'belt': {
        if (P.belt >= SS.BELT_MAX) return; const c = SS.beltCost(P.belt); if (P.money < c) return send(p, { k: 'err', m: 'Not enough money.' });
        P.money -= c; P.belt++; push(p); send(p, { k: 'fx', f: 'buy', text: 'Weight belt level ' + P.belt + '! +' + (P.belt * 25) + '% strength' }); return;
      }
      case 'hatch': {
        const e = int(m.e, 0, SS.EGGS.length - 1), E = SS.EGGS[e];
        if (!near(p, SS.HUB.eggs.x, SS.HUB.eggs.z + 2.6, 7)) return;
        if (P.pets.length >= SS.PET_MAX) return send(p, { k: 'err', m: 'Your pet bag is full. Let some pets go first.' });
        if (E.gems ? P.gems < E.gems : P.money < E.cost) return send(p, { k: 'err', m: E.gems ? 'Not enough gems.' : 'Not enough money.' });
        if (E.gems) P.gems -= E.gems; else P.money -= E.cost;
        const q = SS.rollEgg(e), u = P.uid++; P.pets.push({ u, k: q.k, s: q.s, h: q.h });
        if (P.petEq.length < P.petSlots) P.petEq.push(u);   // a free slot: it starts following you
        stat(P, 'hatch', 1); bump(p, 'hatch', 1); if (q.s) stat(P, 'shiny', 1); if (q.h) stat(P, 'huge', 1);
        push(p); refresh(p); send(p, { k: 'hatch', e, u, pet: q });
        const R = SS.PETS[q.k].r; if (r && (R.i >= SS.RAR.Legendary.i || q.h)) feed(r, '🥚 ' + p.name + ' hatched a ' + (q.h ? 'HUGE ' : '') + (q.s ? 'Shiny ' : '') + SS.PETS[q.k].name + '!', R.col);
        return;
      }
      case 'petEq': {
        const u = int(m.u, 0, 1e12); if (!P.pets.some(q => q.u === u)) return;
        const i = P.petEq.indexOf(u); if (i >= 0) P.petEq.splice(i, 1); else { if (P.petEq.length >= P.petSlots) return send(p, { k: 'err', m: 'All your pet slots are full. Unequip one first.' }); P.petEq.push(u); }
        push(p); refresh(p); return;
      }
      case 'petBest': {   // the strongest pets of one kind (or overall) follow you
        const kind = SS.PET_KINDS[m.kind] ? m.kind : null;
        const list = P.pets.slice().sort((a, b) => ((kind && SS.PETS[b.k].kind === kind) - (kind && SS.PETS[a.k].kind === kind)) || SS.petPower(b) - SS.petPower(a));
        P.petEq = list.slice(0, P.petSlots).map(q => q.u); push(p); refresh(p); return;
      }
      case 'petDel': {
        const u = int(m.u, 0, 1e12), i = P.pets.findIndex(q => q.u === u); if (i < 0) return;
        P.pets.splice(i, 1); P.petEq = P.petEq.filter(x => x !== u); push(p); refresh(p); return;
      }
      case 'petSlot': {
        if (P.petSlots >= SS.PET_SLOTS_MAX) return; const c = SS.petSlotGems(P.petSlots); if (P.gems < c) return send(p, { k: 'err', m: 'Not enough gems.' });
        P.gems -= c; P.petSlots++; push(p); send(p, { k: 'fx', f: 'buy', text: 'Pet slot ' + P.petSlots + ' unlocked!' }); return;
      }
      case 'fence': {
        if (P.fence) return; if (P.money < SS.FENCE_COST) return send(p, { k: 'err', m: 'Not enough money.' });
        P.money -= SS.FENCE_COST; P.fence = true; push(p); refresh(p); send(p, { k: 'fx', f: 'buy', text: 'Fence expanded! Room for 6 more slots.' }); return;
      }
      case 'spr': {
        if (P.spr >= SS.SPR_MAX) return; const c = SS.sprCost(P.spr); if (P.money < c) return send(p, { k: 'err', m: 'Not enough money.' });
        P.money -= c; P.spr++; push(p); send(p, { k: 'fx', f: 'buy', text: 'Sprinklers level ' + P.spr + '! +' + (P.spr * 10) + '% money' }); return;
      }
      case 'fert': {
        const c = SS.fertCost(P.ips), t = now(); if (P.money < c) return send(p, { k: 'err', m: 'Not enough money.' });
        P.money -= c; P.boosts.fert = Math.max(t, P.boosts.fert || 0) + SS.FERT.dur * 1000; push(p); send(p, { k: 'fx', f: 'buy', text: 'Fertiliser! 2x garden money for 10 minutes' }); return;
      }
      case 'deco': {
        const i = int(m.i, 0, SS.DECOS.length - 1), D = SS.DECOS[i], bit = 1 << i;
        if (P.deco & bit) P.decoOn ^= bit;   // owned: show or hide it
        else { if (P.money < D.cost) return send(p, { k: 'err', m: 'Not enough money.' }); P.money -= D.cost; P.deco |= bit; P.decoOn |= bit; send(p, { k: 'fx', f: 'buy', text: D.icon + ' ' + D.name + ' added to your garden!' }); }
        push(p); refresh(p); return;
      }
      case 'rebirth': {
        const c = SS.rebirthCost(P.rb); if (P.money < c) return send(p, { k: 'err', m: 'You need ' + SS.money(c) + ' to rebirth.' });
        if (!near(p, SS.HUB.altar.x, SS.HUB.altar.z + 2.6, 7)) return;
        P.rb++; P.money = 0; P.seeds = { owned: [0, SS.REBIRTH_SEED], eq: SS.REBIRTH_SEED }; P.useLucky = false;
        push(p); refresh(p); send(p, { k: 'reborn', rb: P.rb });
        if (r) feed(r, '🔥 ' + p.name + ' was reborn! (Rebirth ' + P.rb + ')', '#ff8a2a'); return;
      }
      case 'claimQ': {
        ensureQ(P); const j = int(m.i, 0, 3), day = P.q.d;
        if (j < 3) {
          const Q = SS.QUESTS[SS.questsFor(day)[j]], L = P.q.l[j]; if (L[1] || L[0] < Q.n) return; L[1] = 1;
          const R = SS.Q_REWARDS[j]; let text = R.text;
          if (R.lucky) P.lucky += R.lucky; if (R.gems) P.gems += R.gems; if (R.pot) { const k = SS.potionOf(day, j); P.pots[k]++; text = SS.POTIONS[k].icon + ' ' + SS.POTIONS[k].name; }
          stat(P, 'quests', 1); push(p); send(p, { k: 'fx', f: 'daily', text: 'Quest done: ' + text }); return;
        }
        const W = SS.WEEKLY[P.q.w % SS.WEEKLY.length]; if (P.q.wl[1] || P.q.wl[0] < W.n) return; P.q.wl[1] = 1;
        P.gems += SS.W_REWARD.gems; P.lucky += SS.W_REWARD.lucky; for (const k in SS.POTIONS) P.pots[k]++;
        stat(P, 'quests', 1); push(p); send(p, { k: 'fx', f: 'daily', text: 'Weekly quest done: ' + SS.W_REWARD.text }); return;
      }
      case 'pot': {   // drink a potion
        const k = SS.POTIONS[m.k] ? m.k : null; if (!k || !P.pots[k]) return; P.pots[k]--;
        const t = now(); P.boosts[k] = Math.max(t, P.boosts[k] || 0) + SS.POTION_DUR * 1000; push(p); send(p, { k: 'fx', f: 'luck', text: SS.POTIONS[k].name + ': 2x for 10 minutes!' }); return;
      }
      case 'buyPot': {
        const k = SS.POTIONS[m.k] ? m.k : null; if (!k) return; const c = SS.POTIONS[k].gems; if (P.gems < c) return send(p, { k: 'err', m: 'Not enough gems.' });
        P.gems -= c; P.pots[k]++; push(p); return;
      }
      case 'title': { const i = int(m.i, -1, SS.ACHS.length - 1); if (i >= 0 && (!P.ach.includes(i) || !SS.ACHS[i].title)) return; P.title = i; push(p); refresh(p); return; }
      case 'trail': { const z = int(m.z, -1, SS.ZONES.length - 1); if (z >= 0 && !SS.zoneDone(P.index, z)) return; P.trail = z; push(p); return; }
      case 'back': if (SS.onStrip(p.x, p.z) || now() - p.lastThrow < 120000) { p.x = 0; p.z = -13; p.lastPos = now(); } return;   // after a throw: back to the hub, just behind the strip
    }
  }

  /* ---------- dev tools (Bluu dev accounts only) ---------- */
  function dev(p, m) {
    if (!p.dev) return send(p, { k: 'err', m: 'Dev tools are for Bluu developers only.' });
    const P = p.prof;
    if (m.c === 'money') { P.money += Math.max(0, SS.parseNum(m.v) || 0); push(p); }
    if (m.c === 'strength') { P.strength = Math.max(0, SS.parseNum(m.v) || 0); push(p); }
    if (m.c === 'force') { const pid = int(m.p, 0, NP - 1), b = int(m.m, 0, ALLBITS); p.force = [pid, b]; send(p, { k: 'fx', f: 'buy', text: 'Next throw: ' + SS.describe(pid, b).name }); }
    if (m.c === 'event') { if (m.v === 'end') endEvent(); else startEvent(SS.EVENTS[m.v] ? m.v : null, 300); }
    if (m.c === 'lucky') { P.lucky += 5; push(p); }
    if (m.c === 'weather') { if (m.v === 'end') endWeather(); else startWeather(SS.WEATHER[m.v] ? m.v : null); }
    if (m.c === 'gems') { P.gems += 100; push(p); }
    if (m.c === 'pet') { const k = int(m.k, 0, SS.PETS.length - 1); P.pets.push({ u: P.uid++, k, s: m.s ? 1 : 0, h: m.h ? 1 : 0 }); push(p); refresh(p); }
    if (m.c === 'away') { p.away = { amt: Math.max(1000, P.ips * 3600), n: 0, until: now() + 20 * 60000 }; send(p, { k: 'away', amt: p.away.amt }); }
    if (m.c === 'reset') { p.prof = cleanProf(fresh()); push(p); refresh(p); }
  }

  /* ---------- events: every ~15 minutes, for 5 minutes ---------- */
  let EV = null, nextEv = now() + (780 + Math.random() * 240) * 1000;
  const evMsg = () => EV ? { k: EV.k, t: (EV.until - now()) / 1000 } : null;
  function startEvent(k, dur) {
    const keys = Object.keys(SS.EVENTS); k = k || keys[(Math.random() * keys.length) | 0];
    EV = { k, until: now() + (dur || 300) * 1000 };
    everyone({ k: 'event', ev: evMsg() });
  }
  function endEvent() { if (!EV) return; EV = null; nextEv = now() + (780 + Math.random() * 240) * 1000; everyone({ k: 'event', ev: null, nextEv: (nextEv - now()) / 1000 }); }

  /* ---------- weather: every 4 to 7 minutes, for 3 minutes, the same on every server ---------- */
  let WX = null;
  const gap = () => (SS.WEATHER_GAP[0] + Math.random() * (SS.WEATHER_GAP[1] - SS.WEATHER_GAP[0])) * 1000;
  let nextWx = now() + gap();
  const wxMsg = () => WX ? { k: WX.k, t: (WX.until - now()) / 1000 } : null;
  function startWeather(k) {
    const keys = Object.keys(SS.WEATHER); k = k || keys[(Math.random() * keys.length) | 0];
    WX = { k, until: now() + SS.WEATHER_DUR * 1000 }; everyone({ k: 'wx', wx: wxMsg() });
  }
  function endWeather() { if (!WX) return; WX = null; nextWx = now() + gap(); everyone({ k: 'wx', wx: null }); }

  /* ---------- leaderboards: richest, rarest find, strongest, most throws, longest throw, most liked garden ---------- */
  let topCache = { t: 0, list: { money: [], best: [], str: [], throws: [], dist: [], likes: [], ips: [] } };
  async function refreshTop() {
    const A = bluu.accounts; if (!A || !A.col) return;
    try {
      const q = async (field) => (await A.col.find({ [field]: { $gt: 0 } }, { projection: { username: 1, seed: 1 } }).sort({ [field]: -1 }).limit(10).toArray());
      const ips = (await q('seed.ips')).map(a => [a.username, a.seed.ips]);
      const best = (await q('seed.best.total')).map(a => [a.username, a.seed.best.p, a.seed.best.m]);
      const throws = (await q('seed.throws')).map(a => [a.username, a.seed.throws]);
      const money = (await q('seed.money')).map(a => [a.username, a.seed.money]);
      const str = (await q('seed.strength')).map(a => [a.username, a.seed.strength]);
      const dist = (await q('seed.st.dist')).map(a => [a.username, a.seed.st.dist]);
      const likes = (await q('seed.likes')).map(a => [a.username, a.seed.likes]);
      topCache = { t: now(), list: { money, best, str, throws, dist, likes, ips } };
      everyone({ k: 'top', top: topCache.list });
    } catch (e) { }
  }
  setTimeout(refreshTop, 4000); setInterval(refreshTop, 60000);

  /* ---------- the loop: positions 10x a second, money every second, saving ---------- */
  let lastTick = now(), tickN = 0, moneyT = now();
  setInterval(() => {
    const t = now(); tickN++;
    if (EV && t > EV.until) endEvent(); if (!EV && t > nextEv) startEvent();
    if (WX && t > WX.until) endWeather(); if (!WX && t > nextWx) startWeather();
    const earn = t - moneyT >= 1000; const dt = (t - moneyT) / 1000; if (earn) moneyT = t;
    for (const r of rooms.values()) {
      broadcast(r, { k: 's', p: [...r.players.values()].map(p => [p.id, +p.x.toFixed(2), +p.z.toFixed(2), +(p.yaw || 0).toFixed(2), p.mv ? 1 : 0, p.st || 0]) });
      for (const p of r.players.values()) {
        const P = p.prof;
        if (p.flight && t - p.flight.at > 40000) land(p, { tid: p.flight.tid, hits: [] });
        if (earn && P.ips > 0) { const v = P.ips * dt * moneyMult(P); P.money += v; P.st.earned = (P.st.earned || 0) + v; p.dirty = true; if (tickN % 20 < 10) send(p, { k: 'm', money: P.money }); }
        if (p.dirty && t - (p.lastSave || 0) > 20000) { p.lastSave = t; save(p); }
      }
    }
    lastTick = t;
  }, 100);

  /* ---------- sockets ---------- */
  wss.on('connection', (ws) => {
    const p = { id: nextId++, ws, name: 'Guest' + (1000 + Math.floor(Math.random() * 9000)), room: null, prof: fresh(), acct: null, dev: false, ready: false, rate: 0, rateT: now(), x: 0, z: -26, bar: -1 };
    ws.on('message', async (raw) => {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      const t = now(); if (t - p.rateT > 1000) { p.rateT = t; p.rate = 0; } if (++p.rate > 60) return;
      try { await handle(p, m); } catch (e) { console.log('Seed Sling error', e.message); }
    });
    ws.on('close', () => { if (p.flight) land(p, { tid: p.flight.tid, hits: [] }); leave(p); if (p.ready) save(p); });
  });
  async function handle(p, m) {
    if (m.t === 'hello') {
      if (p.ready) return; const A = bluu.accounts;
      if (m.token && A && A.col) { const a = await A.col.findOne({ tokens: A.hashTok(String(m.token).slice(0, 100)) }); if (a) { p.name = a.username; p.acct = a._id; p.dev = !!a.dev; p.prof = cleanProf(a.seed || fresh()); } }
      if (!p.acct) { if (m.name) p.name = clean(m.name, 16).replace(/[^\w]/g, '') || p.name; p.prof = cleanProf(m.guest || fresh()); }
      // offline earnings: up to 8 hours, worked out here from your garden
      const P = p.prof; let away = 0;
      if (P.lastSeen > 0 && P.ips > 0) { const s = Math.min(OFFLINE_CAP, Math.max(0, (now() - P.lastSeen) / 1000)); if (s > 60) { away = P.ips * s * moneyMult(P, false); P.money += away; P.st.earned = (P.st.earned || 0) + away; p.away = { amt: away, n: 0, until: now() + 20 * 60000 }; } }
      P.lastSeen = now();
      p.ready = true; send(p, { k: 'hi', name: p.name, dev: p.dev, guest: !p.acct, prof: P, away, now: now() });
      join(p); return;
    }
    if (!p.ready || !p.room) return;
    switch (m.t) {
      case 'p': {   // where I am (checked so nobody teleports)
        if (p.bar >= 0) return;
        const t = now(), dt = Math.max(0.05, (t - p.lastPos) / 1000); p.lastPos = t;
        const x = num(m.x), z = num(m.z), H = SS.HUB;
        const stripMove = SS.onStrip(x, z) && SS.onStrip(p.x, p.z);   // lining up on the strip to throw
        if (t > p.grace && !stripMove && (Math.hypot(x - p.x, z - p.z) > 16 * dt + 2.5 || x < H.x0 - 1 || x > H.x1 + 1 || z < H.z0 - 1 || z > H.z1 + 1)) { send(p, { k: 'tp', x: p.x, z: p.z }); return; }
        p.x = x; p.z = z; p.yaw = num(m.yaw); p.mv = !!m.mv; p.st = int(m.st, 0, 3); return;
      }
      case 'throw': doThrow(p, m); return;
      case 'land': land(p, m); return;
      case 'rep': rep(p, m); return;
      case 'dev': dev(p, m); return;
      default: act(p, m);
    }
  }
  const online = () => { let n = 0; for (const r of rooms.values()) n += r.players.size; return n; };
  bluu.seed = { online };
};
