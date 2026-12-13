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
    return { money: 0, strength: 0, barLvl: 1, barReps: 0, seeds: { owned: [0], eq: 0 }, inv: [], garden: new Array(SS.SLOTS0).fill(null), slots: SS.SLOTS0, uid: 1, index: {}, throws: 0, best: null, boosts: {}, lucky: 0, useLucky: false, daily: { last: 0, streak: 0 }, ips: 0, lastSeen: 0 };
  }
  const okPlant = (p, m) => Number.isInteger(p) && p >= 0 && p < NP && Number.isInteger(m) && m >= 0 && m <= ALLBITS;
  // the profile sanitiser: whatever comes in (database or a guest's browser) leaves in a safe shape
  function cleanProf(q) {
    const f = fresh(); q = q && typeof q === 'object' ? q : {};
    const P = {
      money: Math.max(0, Math.min(1e30, num(q.money))), strength: Math.max(0, Math.min(1e15, num(q.strength))),
      barLvl: int(q.barLvl || 1, 1, 400), barReps: int(q.barReps, 0, 1e12), slots: int(q.slots || SS.SLOTS0, SS.SLOTS0, SS.SLOTS_MAX),
      uid: int(q.uid || 1, 1, 1e12), throws: int(q.throws, 0, 1e12), lucky: int(q.lucky, 0, 999), useLucky: !!q.useLucky, lastSeen: Math.max(0, num(q.lastSeen)),
    };
    const owned = (q.seeds && Array.isArray(q.seeds.owned) ? q.seeds.owned : [0]).map(x => int(x, 0, SS.SEEDS.length - 1));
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
    for (const k of ['luck', 'str', 'freeAt']) if (num(b[k]) > 0) P.boosts[k] = Math.min(num(b[k]), now() + 86400000 * 2);
    P.daily = { last: Math.min(now(), Math.max(0, num(q.daily && q.daily.last))), streak: int(q.daily && q.daily.streak, 0, 9999) };
    P.ips = SS.incomeOf(P.garden);
    P.v = 2;   // save version: 1 = the first release, 2 = 1.3 (more plants, mutations and seeds; old saves need no changes)
    return P;
  }
  async function save(p) {
    p.dirty = false; p.prof.lastSeen = now();
    if (!p.acct || !bluu.accounts || !bluu.accounts.col) return;
    try { await bluu.accounts.col.updateOne({ _id: p.acct }, { $set: { seed: p.prof } }); } catch (e) { console.log('Seed Sling save failed', e.message); }
  }
  const profMsg = (p) => ({ k: 'prof', prof: p.prof, guest: !p.acct, now: now() });
  function push(p) { p.dirty = true; p.prof.ips = SS.incomeOf(p.prof.garden); send(p, profMsg(p)); }

  /* ---------- luck, money and strength multipliers ---------- */
  const boostOn = (P, k) => (P.boosts[k] || 0) > now();
  function luckParts(p, zone, lucky) {
    const P = p.prof;
    return { seed: SS.SEEDS[P.seeds.eq].luck, zone: SS.ZONES[zone].luck, free: boostOn(P, 'luck') ? SS.FREE_LUCK.mult : 1, event: EV && EV.k === 'luck' ? 2 : 1, lucky: lucky ? SS.LUCKY_THROW : 1, index: SS.indexBonus(P.index) };
  }
  const moneyMult = () => (EV && EV.k === 'money' ? 2 : 1);
  const strMult = (P) => (EV && EV.k === 'power' ? 2 : 1) * (boostOn(P, 'str') ? 2 : 1);

  /* ---------- rooms and plots ---------- */
  const rooms = new Map(); let nextRoom = 1, nextId = 1;
  function makeRoom() { const r = { id: nextRoom++, players: new Map(), feed: [] }; rooms.set(r.id, r); return r; }
  function broadcast(r, m, except) { const s = JSON.stringify(m); for (const p of r.players.values()) if (p !== except) send(p, s); }
  function everyone(m) { const s = JSON.stringify(m); for (const r of rooms.values()) for (const p of r.players.values()) send(p, s); }
  function feed(r, text, col) { const m = { k: 'feed', text, col }; r.feed.push(m); if (r.feed.length > 20) r.feed.shift(); broadcast(r, m); }
  function pinfo(p) { const P = p.prof; return { id: p.id, name: p.name, dev: p.dev, plot: p.plot, seed: P.seeds.eq, garden: P.garden.map(g => g ? [g.p, g.m] : null), ips: P.ips, bar: p.bar, str: P.strength }; }
  function join(p) {
    if (p.room) leave(p);
    let r = null; for (const x of rooms.values()) if (x.players.size < MAXP && (!r || x.players.size > r.players.size)) r = x;
    if (!r) r = makeRoom();
    const used = new Set([...r.players.values()].map(q => q.plot));
    // your plot: the first free one, starting next to the middle
    const order = [2, 8, 3, 9, 1, 7, 4, 10, 0, 6, 5, 11]; p.plot = order.find(i => !used.has(i));
    p.room = r; r.players.set(p.id, p);
    p.x = SS.HUB.spawn.x; p.z = SS.HUB.spawn.z; p.lastPos = now(); p.grace = now() + 3000; p.bar = -1; p.repTok = 3; p.repT = now(); p.lastThrow = 0;
    send(p, { k: 'welcome', id: p.id, plot: p.plot, players: [...r.players.values()].filter(q => q !== p).map(pinfo), feed: r.feed.slice(-6), ev: evMsg(), wx: wxMsg(), top: topCache.list, nextEv: Math.max(0, (nextEv - now()) / 1000) });
    broadcast(r, { k: 'pinfo', p: pinfo(p) }, p);
    feed(r, p.name + ' joined the server.');
  }
  function leave(p) { const r = p.room; if (!r) return; p.room = null; r.players.delete(p.id); broadcast(r, { k: 'gone', id: p.id }); if (!r.players.size) rooms.delete(r.id); else feed(r, p.name + ' left.'); }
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
    let base = SS.distOf(SS.throwPowerFull(acc, P.strength, streak, perk)) * (0.96 + Math.random() * 0.08) * (perk.dist || 1);
    base = +Math.max(4, Math.min(SS.CANYON - 3, base)).toFixed(2);
    const rings = SS.makeRings(Math.random, base, perk.ring), rb = perk.rb || 1, bn = perk.bn || 0;
    const go = { k: 'go', tid, dist: base, rings, perfect, combo, streak: p.streak, rb, bn };
    p.flight = { tid, base, rings, rb, bn, mut: perk.mut || 1, lucky, at: t, go }; send(p, go);
  }
  function land(p, m) {
    const f = p.flight, tid = int(m.tid, 0, 1e9);
    if (!f) { if (tid && tid === p.lastTid && p.lastRes) send(p, p.lastRes); return; }
    if (tid !== f.tid) return;
    p.flight = null;
    const P = p.prof, hits = [...new Set((Array.isArray(m.hits) ? m.hits : []).map(h => int(h, -1, 99)))].filter(h => h >= 0 && h < f.rings.length).sort((a, b) => a - b);
    const dist = +Math.max(4, Math.min(SS.CANYON - 3, SS.flightPath(f.base, f.rings, hits, f.rb, f.bn).dist)).toFixed(2);
    const zone = SS.zoneAt(dist), L = luckParts(p, zone, f.lucky);
    const luck = L.seed * L.zone * L.free * L.event * L.lucky * L.index;
    let pm;
    if (p.force) { pm = p.force; p.force = null; } else pm = SS.roll(luck, zone, null, WX && WX.k, f.mut);
    const [pid, bits] = pm, d = SS.describe(pid, bits);
    P.throws++;
    const had = P.index[pid] || 0, first = !had;   // index bits: 1 = found plain, 2 << k = found with mutation k
    P.index[pid] = had | (bits ? 0 : 1) | (bits << 1);
    const newVariant = P.index[pid] !== had;
    if (!P.best || d.total > P.best.total) P.best = { p: pid, m: bits, total: d.total };
    let u = null, sold = 0;
    if (P.inv.length >= SS.INV_MAX) { sold = SS.sellPrice(pid, bits); P.money += sold; }
    else { u = P.uid++; P.inv.push({ u, p: pid, m: bits, lk: d.total >= 1e6 }); }
    push(p);
    const res = { k: 'res', tid, p: pid, m: bits, zone, dist, hits: hits.length, u, sold, first, newVariant, luck, lucky: f.lucky, wx: WX ? WX.k : null };
    p.lastTid = tid; p.lastRes = res; send(p, res);
    const r = p.room, tier = SS.cutTier(d);
    if (r) broadcast(r, { k: 'othrow', id: p.id, dist, p: pid, m: bits }, p);
    if (r && (d.rar.i >= SS.RAR.Epic.i || d.total >= 1e4)) feed(r, '🌱 ' + p.name + ' found ' + d.name + ' (' + SS.odds(d.total) + ') in ' + SS.ZONES[zone].name + '!', d.rar.col);
    if (tier >= 2) everyone({ k: 'flex', name: p.name, p: pid, m: bits, zone });
  }

  /* ---------- the pull-up bar ---------- */
  function rep(p) {
    const P = p.prof; if (p.bar < 0) return;
    // a small bucket: at most 6 reps a second, however fast anyone (or anything) clicks
    const t = now(); p.repTok = Math.min(3, p.repTok + (t - p.repT) / 1000 * 6); p.repT = t;
    if (p.repTok < 1) return; p.repTok -= 1;
    const gain = P.barLvl * strMult(P);
    P.strength += gain; P.barReps++;
    let up = false; const need = SS.repsNeed(P.barLvl);
    if (P.barReps >= need) { P.barLvl++; P.barReps = 0; up = true; }
    p.dirty = true;
    send(p, { k: 'rep', strength: P.strength, barLvl: P.barLvl, barReps: P.barReps, gain, up });
    if (up && p.room && P.barLvl % 5 === 0) feed(p.room, '💪 ' + p.name + ' reached bar level ' + P.barLvl + '!', '#c78bff');
  }

  /* ---------- shop, garden, boosts ---------- */
  function act(p, m) {
    const P = p.prof, r = p.room;
    const findInv = (u) => P.inv.findIndex(i => i.u === int(u, 0, 1e12));
    switch (m.t) {
      case 'sell': {   // one plant from your inventory
        const i = findInv(m.u); if (i < 0) return;
        const it = P.inv[i], v = SS.sellPrice(it.p, it.m); P.inv.splice(i, 1); P.money += v; push(p); send(p, { k: 'sold', n: 1, money: v }); return;
      }
      case 'sellAll': {   // everything unlocked in your inventory at or below a rarity
        const upTo = int(m.r, 0, SS.RARITIES.length - 1); let total = 0, n = 0;
        P.inv = P.inv.filter(it => { if (it.lk || SS.PLANTS[it.p].r.i > upTo) return true; total += SS.sellPrice(it.p, it.m); n++; return false; });
        if (!n) return send(p, { k: 'err', m: 'Nothing to sell (locked plants are kept).' });
        P.money += total; push(p); send(p, { k: 'sold', n, money: total }); return;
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
        if (P.seeds.owned.includes(i)) return;
        if (!P.seeds.owned.includes(i - 1)) return send(p, { k: 'err', m: 'Buy the ' + SS.SEEDS[i - 1].name + ' first.' });
        if (P.money < S.cost) return send(p, { k: 'err', m: 'Not enough money.' });
        P.money -= S.cost; P.seeds.owned.push(i); P.seeds.eq = i; push(p); refresh(p);
        send(p, { k: 'fx', f: 'buy', text: S.name + ' equipped! ' + S.luck + 'x luck' });
        if (r && i >= 6) feed(r, '🌰 ' + p.name + ' bought the ' + S.name + '!', S.col);
        return;
      }
      case 'equip': { const i = int(m.i, 0, SS.SEEDS.length - 1); if (P.seeds.owned.includes(i)) { P.seeds.eq = i; push(p); refresh(p); } return; }
      case 'buySlot': {
        if (P.slots >= SS.SLOTS_MAX) return; const c = SS.slotCost(P.slots);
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
        if (r && [...r.players.values()].some(q => q !== p && q.bar === i)) return send(p, { k: 'err', m: 'Someone is using that bar. Try the next one!' });
        p.bar = i; p.x = B.x; p.z = B.z + 0.4; refresh(p); send(p, { k: 'onbar', i }); return;
      }
      case 'unbar': if (p.bar >= 0) { p.bar = -1; p.grace = now() + 1500; refresh(p); } return;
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
    if (m.c === 'reset') { p.prof = fresh(); push(p); refresh(p); }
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

  /* ---------- leaderboards: money per second, rarest find, most throws ---------- */
  let topCache = { t: 0, list: { ips: [], best: [], throws: [] } };
  async function refreshTop() {
    const A = bluu.accounts; if (!A || !A.col) return;
    try {
      const q = async (field) => (await A.col.find({ [field]: { $gt: 0 } }, { projection: { username: 1, seed: 1 } }).sort({ [field]: -1 }).limit(10).toArray());
      const ips = (await q('seed.ips')).map(a => [a.username, a.seed.ips]);
      const best = (await q('seed.best.total')).map(a => [a.username, a.seed.best.p, a.seed.best.m]);
      const throws = (await q('seed.throws')).map(a => [a.username, a.seed.throws]);
      topCache = { t: now(), list: { ips, best, throws } };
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
        if (earn && P.ips > 0) { P.money += P.ips * dt * moneyMult(); p.dirty = true; if (tickN % 20 < 10) send(p, { k: 'm', money: P.money }); }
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
      if (P.lastSeen > 0 && P.ips > 0) { const s = Math.min(OFFLINE_CAP, Math.max(0, (now() - P.lastSeen) / 1000)); if (s > 60) { away = P.ips * s; P.money += away; } }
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
      case 'rep': rep(p); return;
      case 'dev': dev(p, m); return;
      default: act(p, m);
    }
  }
  const online = () => { let n = 0; for (const r of rooms.values()) n += r.players.size; return n; };
  bluu.seed = { online };
};
