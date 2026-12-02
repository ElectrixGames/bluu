// Rune Mines server, running inside Bluu.
//  - Socket /ws/mine. Players share a mine per server (up to 12 players). The server owns the mine, checks every pickaxe hit
//    (reach, swing speed, layer access, pouch space) and rolls every gem, so nobody can fake a rare pull.
//  - Progress is saved on the Bluu account (field "mine"). Guests keep theirs in the browser.
//  - Events run on a timer for every server; 1-in-1B+ and Secret pulls are announced to every server.
const RM = require('./public/mine-core.js');

module.exports = function runeMines(wss, bluu) {
  const MAXP = 12, CELLS = RM.W * RM.W * RM.ROWS;
  const num = (v) => { v = +v; return Number.isFinite(v) ? v : 0; };
  const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(num(v))));
  const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n || 24);
  const send = (p, m) => { if (p.ws && p.ws.readyState === 1) p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
  const now = () => Date.now();

  /* ---------- save data ---------- */
  function fresh() {
    return { coins: 0, mined: 0, rarest: null, pick: 0, pouch: 0, items: [], uid: 1, pot: {}, potInv: {}, gaunt: { own: [], eq: null }, reb: 0, passes: {}, index: {}, done: [], deepest: 0, trophies: [], set: { autoDel: 'none', keep: 'Rare', autoSell: false } };
  }
  function cleanProf(q) {
    const f = fresh(); q = q && typeof q === 'object' ? q : {};
    const P = { coins: Math.max(0, Math.min(1e18, num(q.coins))), mined: int(q.mined, 0, 1e12), pick: int(q.pick, 0, RM.PICKAXES.length - 1), pouch: int(q.pouch, 0, RM.POUCHES.length - 1), uid: int(q.uid || 1, 1, 1e12), reb: int(q.reb, 0, 99), deepest: int(q.deepest, 0, RM.LAYERS.length - 1) };
    const okGem = (g, b) => Number.isInteger(g) && g >= 0 && g < RM.GEMS.length && Number.isInteger(b) && b >= 0 && b < 64;
    P.rarest = q.rarest && okGem(q.rarest.g, q.rarest.b) ? { g: q.rarest.g, b: q.rarest.b, total: RM.describe(q.rarest.g, q.rarest.b).total } : null;
    P.items = (Array.isArray(q.items) ? q.items : []).filter(it => it && okGem(it.g, it.b)).slice(0, 6000).map(it => ({ u: int(it.u, 0, 1e12), g: it.g, b: it.b, lk: !!it.lk }));
    P.pot = {}; for (const k in RM.POTIONS) if (q.pot && q.pot[k] > 0) P.pot[k] = Math.min(36000, num(q.pot[k]));
    P.potInv = {}; for (const k in RM.POTIONS) if (q.potInv && q.potInv[k] > 0) P.potInv[k] = int(q.potInv[k], 0, 999);
    const own = (q.gaunt && Array.isArray(q.gaunt.own) ? q.gaunt.own : []).filter(id => RM.GAUNTLETS.some(g => g.id === id));
    P.gaunt = { own: [...new Set(own)], eq: q.gaunt && own.includes(q.gaunt.eq) ? q.gaunt.eq : null };
    P.passes = {}; for (const k in RM.PASSES) if (q.passes && q.passes[k]) P.passes[k] = true;
    P.index = {}; if (q.index && typeof q.index === 'object') for (const k in q.index) { const g = +k, b = int(q.index[k], 0, 63); if (okGem(g, b)) P.index[g] = b; }
    P.done = []; for (const l of RM.LAYERS) if (l.gems.every(g => P.index[g.id] != null)) P.done.push(l.i);
    const uids = new Set(P.items.map(i => i.u)); P.trophies = (Array.isArray(q.trophies) ? q.trophies : []).filter(u => uids.has(u)).slice(0, 3);
    const s = q.set || {}; P.set = { autoDel: ['none', ...RM.TIER_ORDER].includes(s.autoDel) ? s.autoDel : 'none', keep: RM.TIER_ORDER.includes(s.keep) ? s.keep : 'Rare', autoSell: !!s.autoSell };
    if (P.uid <= Math.max(0, ...P.items.map(i => i.u))) P.uid = Math.max(0, ...P.items.map(i => i.u)) + 1;
    return P;
  }
  async function save(p) {
    p.dirty = false;
    if (!p.acct || !bluu.accounts || !bluu.accounts.col) return;
    try { await bluu.accounts.col.updateOne({ _id: p.acct }, { $set: { mine: p.prof } }); } catch (e) { console.log('Rune Mines save failed', e.message); }
  }
  const profMsg = (p) => ({ k: 'prof', prof: p.prof, guest: !p.acct });
  function push(p) { p.dirty = true; send(p, profMsg(p)); }

  /* ---------- luck, speed ---------- */
  const gauntOf = (P) => RM.GAUNTLETS.find(g => g.id === P.gaunt.eq) || null;
  function luckOf(p, room, ice) {
    const P = p.prof, g = gauntOf(P);
    let potion = 1; for (const k in P.pot) if (P.pot[k] > 0 && RM.POTIONS[k].luck) potion = Math.max(potion, RM.POTIONS[k].luck);
    let l = (1 + 0.5 * P.reb) * (1 + 0.1 * P.done.length) * potion * (1 + (g ? g.luck : 0)) * (P.passes.vip ? 1.5 : 1);
    if (EV && EV.k === 'surge') l *= 2;
    if (room && room.boostUntil > now()) l *= 2;
    if (ice) l *= 4;
    return l;
  }
  function mutOf(p) { const P = p.prof, g = gauntOf(P); return (1 + (g ? g.mut : 0)) * (P.pot.mut > 0 ? 2 : 1); }
  function swingCd(p) { const P = p.prof, g = gauntOf(P); return 1 / (RM.PICKAXES[P.pick].spd * (1 + (g ? g.speed : 0)) * (P.passes.speed ? 2 : 1)); }

  /* ---------- rooms and the shared mine ---------- */
  const rooms = new Map(); let nextRoom = 1, nextId = 1;
  function makeRoom() {
    const r = { id: nextRoom++, broken: new Uint8Array(CELLS), dmg: new Map(), players: new Map(), chat: [], layerBroken: new Int32Array(RM.LAYERS.length), regen: new Map(), boostUntil: 0, boostBy: null, snapN: 0 };
    rooms.set(r.id, r); return r;
  }
  const layerCells = RM.LAYERS.map(l => { let n = 0; for (let y = l.r0; y < l.r1; y++) for (let z = 0; z < RM.W; z++) for (let x = 0; x < RM.W; x++) if (RM.cellKind(x, z, y) === 1) n++; return n; });
  const solid = (r, x, z, y) => { if (x < 0 || z < 0 || x >= RM.W || z >= RM.W || y >= RM.ROWS) return true; if (y < 0) return false; const k = RM.cellKind(x, z, y); return k === 2 || (k === 1 && !r.broken[RM.idx(x, z, y)]); };
  function broadcast(r, m, except) { const s = JSON.stringify(m); for (const p of r.players.values()) if (p !== except) send(p, s); }
  function everyone(m) { const s = JSON.stringify(m); for (const r of rooms.values()) for (const p of r.players.values()) send(p, s); }
  function sys(r, text, col) { const m = { k: 'chat', sys: 1, text, col }; r.chat.push(m); if (r.chat.length > 40) r.chat.shift(); broadcast(r, m); }
  function packBroken(r) { const bytes = Buffer.alloc(Math.ceil(CELLS / 8)); for (let i = 0; i < CELLS; i++) if (r.broken[i]) bytes[i >> 3] |= 1 << (i & 7); return bytes.toString('base64'); }
  function pinfo(p) { const P = p.prof; return { id: p.id, name: p.name, dev: p.dev, pick: P.pick, gaunt: P.gaunt.eq, reb: P.reb, tro: P.trophies.map(u => P.items.find(i => i.u === u)).filter(Boolean).map(i => [i.g, i.b]) }; }
  function join(p) {
    if (p.room) leave(p);
    let r = null; for (const x of rooms.values()) if (x.players.size < MAXP && (!r || x.players.size > r.players.size)) r = x;
    if (!r) r = makeRoom();
    p.room = r; r.players.set(p.id, p);
    p.x = 0; p.y = 0.05; p.z = 14; p.lastPos = now(); p.grace = now() + 3000; p.tokens = 2; p.lastTok = now();
    send(p, { k: 'welcome', id: p.id, room: r.id, broken: packBroken(r), dmg: [...r.dmg.entries()], players: [...r.players.values()].filter(q => q !== p).map(pinfo), chat: r.chat.slice(-15), ev: evMsg(), boost: r.boostUntil > now() ? (r.boostUntil - now()) / 1000 : 0, top: topCache.list, regen: [...r.regen.entries()].map(([li, t]) => [li, (t - now()) / 1000]) });
    broadcast(r, { k: 'pinfo', p: pinfo(p) }, p);
    sys(r, p.name + ' joined the mine.');
  }
  function leave(p) { const r = p.room; if (!r) return; p.room = null; r.players.delete(p.id); broadcast(r, { k: 'gone', id: p.id }); if (!r.players.size) rooms.delete(r.id); else sys(r, p.name + ' left.'); }

  // layers grow back once most of them is dug out
  function checkRegen(r, li) {
    if (r.regen.has(li) || RM.LAYERS[li].hidden) return;
    if (r.layerBroken[li] < layerCells[li] * 0.62) return;
    r.regen.set(li, now() + 20000); broadcast(r, { k: 'regenSoon', li, t: 20 });
    sys(r, '⛏️ Layer ' + RM.LAYERS[li].n + ' (' + RM.LAYERS[li].name + ') grows back in 20 seconds!', '#9fe0ff');
  }
  function doRegen(r, li) {
    const l = RM.LAYERS[li]; r.regen.delete(li);
    for (let y = l.r0; y < l.r1; y++) for (let z = 0; z < RM.W; z++) for (let x = 0; x < RM.W; x++) { const i = RM.idx(x, z, y); r.broken[i] = 0; r.dmg.delete(i); }
    r.layerBroken[li] = 0;
    broadcast(r, { k: 'regen', li });
    // anyone standing inside it goes to that layer's elevator room
    for (const p of r.players.values()) { const row = Math.floor(-p.y + 0.01); if (row >= l.r0 && row < l.r1) tp(p, RM.X0 + 1.5, RM.layerStopY(li) + 0.05, RM.Z0 + 1.5); }
  }
  function tp(p, x, y, z) { p.x = x; p.y = y; p.z = z; p.grace = now() + 1500; send(p, { k: 'tp', x, y, z }); }

  /* ---------- mining ---------- */
  function hit(p, i) {
    const r = p.room, P = p.prof; if (!r || !Number.isInteger(i) || i < 0 || i >= CELLS) return;
    const c = RM.cellOf(i); if (RM.cellKind(c.x, c.z, c.y) !== 1 || r.broken[i]) return;
    const li = RM.rowLayer[c.y], l = RM.LAYERS[li];
    if (li > RM.maxLayerFor(P.reb)) return send(p, { k: 'deny', why: 'locked', li });
    // reach: from your head to the middle of the block
    const bx = RM.X0 + c.x + 0.5, by = -c.y - 0.5, bz = RM.Z0 + c.z + 0.5;
    if (Math.hypot(bx - p.x, by - (p.y + 1.5), bz - p.z) > 8) return;
    // swing speed (a small bucket so lag doesn't eat your swings)
    const t = now(), cd = swingCd(p) * 1000; p.tokens = Math.min(2, p.tokens + (t - p.lastTok) / cd); p.lastTok = t;
    if (p.tokens < 0.95) return; p.tokens -= 1;
    const cap = RM.POUCHES[P.pouch].cap;
    if (P.items.length >= cap && !(P.passes.autosell && P.set.autoSell)) return send(p, { k: 'deny', why: 'full' });
    const hp = r.dmg.has(i) ? r.dmg.get(i) : RM.blockHP(li);
    const left = hp - RM.PICKAXES[P.pick].dmg;
    if (left > 0) { r.dmg.set(i, left); broadcast(r, { k: 'hp', i, hp: left }); return; }
    // it breaks: roll the gem
    r.dmg.delete(i); r.broken[i] = 1; r.layerBroken[li]++;
    const ice = EV && EV.k === 'zero' && RM.iceCell(i, EV.seed);
    let gb;
    if (p.force) { gb = p.force; p.force = null; }
    else gb = RM.roll(li, luckOf(p, r, ice), mutOf(p), EV ? RM.EVENTS[EV.k].muts : null);
    const [g, b] = gb, d = RM.describe(g, b);
    P.mined++; if (li > P.deepest) P.deepest = li;
    const prevBest = P.index[g], first = prevBest == null;
    if (first || RM.describe(g, prevBest).total < d.total) P.index[g] = b;
    let layerDone = false; if (first && !P.done.includes(li) && l.gems.every(x => P.index[x.id] != null)) { P.done.push(li); layerDone = true; }
    if (!P.rarest || d.total > P.rarest.total) P.rarest = { g, b, total: d.total };
    // keep it, auto-delete it, or auto-sell it
    const tierN = RM.TIER_ORDER.indexOf(d.tier);
    let item = null, sold = 0, deleted = false;
    if (P.set.autoDel !== 'none' && tierN <= RM.TIER_ORDER.indexOf(P.set.autoDel)) deleted = true;
    else if (P.passes.autosell && P.set.autoSell && (tierN < RM.TIER_ORDER.indexOf(P.set.keep) || P.items.length >= cap)) { sold = RM.valueOf(g, b, coinMult(P)); P.coins += sold; }
    else { item = { u: P.uid++, g, b, lk: d.total >= 1e6 }; P.items.push(item); }
    send(p, { k: 'gem', i, g, b, u: item ? item.u : null, sold, deleted, first, layerDone: layerDone ? li : null, ice });
    broadcast(r, { k: 'brk', i, by: p.id, g, b }, p);
    // flexes: 1M+ in this server's chat, 1B+ and Secret on every server
    if (d.total >= 1e6) sys(r, '✨ ' + p.name + ' found ' + d.name + ' (' + RM.odds(d.total) + ')!', RM.TIERS[d.tier]);
    if (d.total >= 1e9 || d.tier === 'Secret') everyone({ k: 'flex', name: p.name, g, b });
    if (layerDone) sys(r, '📖 ' + p.name + ' completed the Layer ' + l.n + ' index (+10% luck forever)!', '#ffd24a');
    p.dirty = true; p.statDirty = true;
    checkRegen(r, li);
  }
  const coinMult = (P) => 1 + 0.25 * P.reb;

  /* ---------- shop, crafting, rebirth ---------- */
  function act(p, m) {
    const P = p.prof, r = p.room;
    switch (m.t) {
      case 'sell': {
        let total = 0, n = 0; const keep = [];
        const which = Array.isArray(m.u) ? new Set(m.u.map(x => int(x, 0, 1e12))) : null;
        for (const it of P.items) {
          const tro = P.trophies.includes(it.u);
          if (tro || (which ? !which.has(it.u) : it.lk)) { keep.push(it); continue; }
          total += RM.valueOf(it.g, it.b, coinMult(P)); n++;
        }
        if (!n) return send(p, { k: 'err', m: which ? 'Nothing to sell.' : 'Nothing to sell (locked gems are kept).' });
        P.items = keep; P.coins += total; push(p); send(p, { k: 'sold', n, coins: total }); return;
      }
      case 'lock': { const it = P.items.find(i => i.u === m.u); if (it) { it.lk = !it.lk; push(p); } return; }
      case 'del': { const u = int(m.u, 0, 1e12); P.items = P.items.filter(i => i.u !== u || i.lk); P.trophies = P.trophies.filter(x => P.items.some(i => i.u === x)); push(p); return; }
      case 'trophy': {
        const it = P.items.find(i => i.u === m.u); if (!it) return;
        const slots = P.passes.trophy ? 3 : 1;
        if (P.trophies.includes(it.u)) P.trophies = P.trophies.filter(x => x !== it.u);
        else { if (P.trophies.length >= slots) P.trophies.shift(); P.trophies.push(it.u); it.lk = true; }
        push(p); if (r) broadcast(r, { k: 'pinfo', p: pinfo(p) }); return;
      }
      case 'pick': { const n = P.pick + 1, T = RM.PICKAXES[n]; if (!T) return; if (P.coins < T.cost) return send(p, { k: 'err', m: 'Not enough coins.' }); P.coins -= T.cost; P.pick = n; push(p); send(p, { k: 'fx', f: 'upgrade', text: T.name + '!' }); if (r) broadcast(r, { k: 'pinfo', p: pinfo(p) }); return; }
      case 'pouch': { const n = P.pouch + 1, T = RM.POUCHES[n]; if (!T) return; if (P.coins < T.cost) return send(p, { k: 'err', m: 'Not enough coins.' }); P.coins -= T.cost; P.pouch = n; push(p); send(p, { k: 'fx', f: 'upgrade', text: 'Pouch holds ' + T.cap + ' gems!' }); return; }
      case 'potion': { const T = RM.POTIONS[m.id]; if (!T) return; if (P.coins < T.cost) return send(p, { k: 'err', m: 'Not enough coins.' }); P.coins -= T.cost; P.potInv[m.id] = (P.potInv[m.id] || 0) + 1; push(p); return; }
      case 'drink': { const T = RM.POTIONS[m.id]; if (!T || !(P.potInv[m.id] > 0)) return; P.potInv[m.id]--; P.pot[m.id] = Math.min(36000, (P.pot[m.id] || 0) + T.dur); push(p); send(p, { k: 'fx', f: 'drink', text: T.name + ' active!' }); return; }
      case 'craft': {
        const G = RM.GAUNTLETS.find(g => g.id === m.id); if (!G) return; if (P.gaunt.own.includes(G.id)) return send(p, { k: 'err', m: 'You already own it.' });
        const use = P.items.filter(i => RM.GEMS[i.g].layer === G.layer && !i.lk && !P.trophies.includes(i.u)).slice(0, G.need);
        if (use.length < G.need) return send(p, { k: 'err', m: 'You need ' + G.need + ' unlocked gems from Layer ' + RM.LAYERS[G.layer].n + '.' });
        if (P.coins < G.coins) return send(p, { k: 'err', m: 'Not enough coins.' });
        const gone = new Set(use.map(i => i.u)); P.items = P.items.filter(i => !gone.has(i.u)); P.coins -= G.coins;
        P.gaunt.own.push(G.id); P.gaunt.eq = G.id; push(p); send(p, { k: 'fx', f: 'craft', text: G.name + ' forged!' });
        if (r) { broadcast(r, { k: 'pinfo', p: pinfo(p) }); sys(r, '🧤 ' + p.name + ' forged the ' + G.name + '!', G.col); }
        return;
      }
      case 'equipG': { if (m.id === null) P.gaunt.eq = null; else if (P.gaunt.own.includes(m.id)) P.gaunt.eq = m.id; push(p); if (r) broadcast(r, { k: 'pinfo', p: pinfo(p) }); return; }
      case 'rebirth': {
        const cost = RM.rebirthCost(P.reb); if (P.coins < cost) return send(p, { k: 'err', m: 'You need ' + RM.fmt(cost) + ' coins to rebirth.' });
        P.reb++; P.coins = 0; P.pick = 0; P.pouch = 0;
        P.items = P.items.filter(i => { const d = RM.describe(i.g, i.b); return d.total >= 1e9 || d.tier === 'Secret'; });
        P.trophies = P.trophies.filter(u => P.items.some(i => i.u === u));
        push(p); send(p, { k: 'fx', f: 'rebirth', text: 'Rebirth ' + P.reb + '!' });
        if (r) { broadcast(r, { k: 'pinfo', p: pinfo(p) }); sys(r, '🌌 ' + p.name + ' was reborn! (Rebirth ' + P.reb + ')', '#b07cff'); tp(p, 0, 0.05, 14); }
        return;
      }
      case 'pass': { const T = RM.PASSES[m.id]; if (!T || P.passes[m.id]) return; if (P.coins < T.cost) return send(p, { k: 'err', m: 'Not enough coins.' }); P.coins -= T.cost; P.passes[m.id] = true; push(p); send(p, { k: 'fx', f: 'craft', text: T.name + ' unlocked!' }); return; }
      case 'product': {
        const T = RM.PRODUCTS[m.id]; if (!T) return; if (P.coins < T.cost) return send(p, { k: 'err', m: 'Not enough coins.' }); P.coins -= T.cost;
        if (m.id === 'superpack') { P.potInv.luck3 = (P.potInv.luck3 || 0) + 3; send(p, { k: 'fx', f: 'drink', text: '+3 Luck Potion III' }); }
        else if (r) { r.boostUntil = Math.max(now(), r.boostUntil) + 30 * 60000; broadcast(r, { k: 'boost', t: (r.boostUntil - now()) / 1000, by: p.name }); }
        push(p); return;
      }
      case 'elevator': {
        const li = int(m.li, 0, RM.LAYERS.length - 1); const L = RM.LAYERS[li];
        if (li === 0 && m.surface) return tp(p, 0, 0.05, 14);
        const rift = EV && EV.k === 'rift' && li === 21;
        if (L.hidden) return send(p, { k: 'err', m: 'The elevator doesn\'t stop there…' });
        if (!rift && li > P.deepest) return send(p, { k: 'err', m: 'Dig down to Layer ' + L.n + ' first to unlock this stop.' });
        if (li > RM.maxLayerFor(P.reb)) return send(p, { k: 'err', m: 'Layer ' + L.n + ' needs Rebirth ' + (L.n - 22) + '.' });
        tp(p, RM.X0 + 1.5, RM.layerStopY(li) + 0.05, RM.Z0 + 1.5); return;
      }
      case 'surface': tp(p, 0, 0.05, 14); return;
      case 'set': {
        const s = m.s || {};
        if (['none', 'Common', 'Rare', 'Epic'].includes(s.autoDel)) P.set.autoDel = s.autoDel;
        if (RM.TIER_ORDER.includes(s.keep)) P.set.keep = s.keep; if (s.autoSell != null) P.set.autoSell = !!s.autoSell;
        push(p); return;
      }
    }
  }

  /* ---------- dev commands (Bluu dev accounts only) ---------- */
  function command(p, text) {
    const a = text.slice(1).split(/\s+/), c = a[0].toLowerCase(), P = p.prof, r = p.room;
    const say = (t) => send(p, { k: 'chat', sys: 1, text: t, col: '#9fe0ff' });
    if (!p.dev) return say('Commands are for Bluu developers only.');
    if (c === 'forcemine') {
      const want = (a[1] || '').toLowerCase().replace(/[^a-z0-9?]/g, '');
      let li = -1;
      if (want === 'secret' || want === '???' || want === 'trex') li = RM.HIDDEN;
      else if (/^\d+$/.test(want)) li = RM.LAYERS.findIndex(l => l.n === +want);
      else li = RM.LAYERS.findIndex(l => l.name.toLowerCase().replace(/[^a-z]/g, '') === want);
      if (li < 0) return say('Try /forcemine Secret, /forcemine OmegaTerminus or /forcemine 22 Rex Colossal');
      let bits = 0; for (const w of a.slice(2)) { const k = RM.MUTS.findIndex(m => m.k.toLowerCase() === w.toLowerCase()); if (k >= 0) bits |= 1 << k; }
      p.force = [RM.LAYERS[li].gems[4].id, bits];
      return say('Your next broken block will be ' + RM.describe(p.force[0], bits).name + '.');
    }
    if (c === 'triggerevent') { const k = (a[1] || '').toLowerCase(); startEvent(RM.EVENTS[k] ? k : null, 180); return say('Event started.'); }
    if (c === 'endevent') { endEvent(); return say('Event ended.'); }
    if (c === 'givecoins') { P.coins += Math.max(0, RM.parseNum(a[1] || '0') || 0); push(p); return say('Coins added.'); }
    if (c === 'setrebirth') { P.reb = int(a[1], 0, 99); push(p); return say('Rebirths set to ' + P.reb + '.'); }
    if (c === 'unlockall') { P.deepest = RM.LAYERS.length - 1; push(p); return say('Every elevator stop unlocked.'); }
    if (c === 'resetmine' && r) { for (const l of RM.LAYERS) doRegen(r, l.i); return say('Mine reset.'); }
    say('Commands: /testcutscene 220B, /forcemine Secret, /forcemine OmegaTerminus, /forcemine 22 Rex, /triggerevent [meteor|zero|rift|abyss|surge], /endevent, /givecoins 1M, /setrebirth 8, /unlockall, /resetmine');
  }

  /* ---------- events: every 10-15 minutes, for 3-5 minutes ---------- */
  let EV = null, nextEv = now() + (600 + Math.random() * 300) * 1000;
  const evMsg = () => EV ? { k: EV.k, t: (EV.until - now()) / 1000, seed: EV.seed } : null;
  function startEvent(k, dur) {
    const keys = Object.keys(RM.EVENTS); k = k || keys[(Math.random() * keys.length) | 0];
    EV = { k, until: now() + (dur || 180 + Math.random() * 120) * 1000, seed: (Math.random() * 1e9) | 0 };
    everyone({ k: 'event', ev: evMsg() });
  }
  function endEvent() { if (!EV) return; EV = null; everyone({ k: 'event', ev: null }); nextEv = now() + (600 + Math.random() * 300) * 1000; }

  /* ---------- leaderboards ---------- */
  let topCache = { t: 0, list: { coins: [], mined: [], rarest: [] } };
  async function refreshTop() {
    const A = bluu.accounts; if (!A || !A.col) return;
    try {
      const q = async (field) => (await A.col.find({ [field]: { $gt: 0 } }, { projection: { username: 1, mine: 1 } }).sort({ [field]: -1 }).limit(10).toArray());
      const coins = (await q('mine.coins')).map(a => [a.username, a.mine.coins]);
      const mined = (await q('mine.mined')).map(a => [a.username, a.mine.mined]);
      const rarest = (await q('mine.rarest.total')).map(a => [a.username, a.mine.rarest.g, a.mine.rarest.b]);
      topCache = { t: now(), list: { coins, mined, rarest } };
      everyone({ k: 'top', top: topCache.list });
    } catch (e) { }
  }
  setTimeout(refreshTop, 3000); setInterval(refreshTop, 60000);

  /* ---------- the loop: positions 10x a second, timers, saving ---------- */
  let lastTick = now(), tickN = 0;
  setInterval(() => {
    const t = now(), dt = (t - lastTick) / 1000; lastTick = t; tickN++;
    if (EV && t > EV.until) endEvent(); if (!EV && t > nextEv) startEvent();
    for (const r of rooms.values()) {
      for (const [li, at] of r.regen) if (t >= at) doRegen(r, li);
      const snap = { k: 's', p: [...r.players.values()].map(p => [p.id, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +(p.yaw || 0).toFixed(2), p.sw ? 1 : 0, p.moving ? 1 : 0]) };
      if (tickN % 20 === 0) snap.ls = [...r.players.values()].map(p => [p.id, p.prof.coins, p.prof.mined, p.prof.rarest ? [p.prof.rarest.g, p.prof.rarest.b] : null, p.prof.reb]);
      broadcast(r, snap);
      for (const p of r.players.values()) {
        const P = p.prof; let changed = false;   // potions only count down while you play
        for (const k in P.pot) { P.pot[k] -= dt; if (P.pot[k] <= 0) { delete P.pot[k]; changed = true; } }
        if (changed) push(p);
        if (p.dirty && t - (p.lastSave || 0) > 20000) { p.lastSave = t; save(p); }
      }
    }
  }, 100);

  /* ---------- sockets ---------- */
  wss.on('connection', (ws) => {
    const p = { id: nextId++, ws, name: 'Guest' + (1000 + Math.floor(Math.random() * 9000)), room: null, prof: fresh(), acct: null, dev: false, ready: false, rate: 0, rateT: now(), x: 0, y: 0, z: 14 };
    ws.on('message', async (raw) => {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      const t = now(); if (t - p.rateT > 1000) { p.rateT = t; p.rate = 0; } if (++p.rate > 80) return;
      try { await handle(p, m); } catch (e) { console.log('Rune Mines error', e.message); }
    });
    ws.on('close', () => { leave(p); save(p); });
  });
  async function handle(p, m) {
    if (m.t === 'hello') {
      if (p.ready) return; const A = bluu.accounts;
      if (m.token && A && A.col) { const a = await A.col.findOne({ tokens: A.hashTok(String(m.token).slice(0, 100)) }); if (a) { p.name = a.username; p.acct = a._id; p.dev = !!a.dev; p.prof = cleanProf(a.mine || fresh()); } }
      if (!p.acct) { if (m.name) p.name = clean(m.name, 16).replace(/[^\w]/g, '') || p.name; p.prof = cleanProf(m.guest || fresh()); }
      p.ready = true; send(p, { k: 'hi', name: p.name, dev: p.dev, guest: !p.acct, prof: p.prof });
      join(p); return;
    }
    if (!p.ready || !p.room) return;
    const r = p.room;
    switch (m.t) {
      case 'p': {   // where I am (checked so nobody flies or teleports)
        const t = now(), dt = Math.max(0.05, (t - p.lastPos) / 1000); p.lastPos = t;
        const x = num(m.x), y = num(m.y), z = num(m.z);
        const h = Math.hypot(x - p.x, z - p.z), up = y - p.y;
        if (t > p.grace && (h > 14 * dt + 2.5 || up > 11 * dt + 2.2 || y > 40 || Math.abs(x) > 90 || Math.abs(z) > 90 || y < -RM.ROWS - 2)) { send(p, { k: 'tp', x: p.x, y: p.y, z: p.z }); return; }
        p.x = x; p.y = y; p.z = z; p.yaw = num(m.yaw); p.sw = !!m.sw; p.moving = !!m.mv; return;
      }
      case 'hit': hit(p, m.i); return;
      case 'chat': {
        const text = clean(m.text, 100); if (!text) return; if (text[0] === '/') return command(p, text);
        if (now() - (p.lastChat || 0) < 700) return; p.lastChat = now();
        const msg = { k: 'chat', name: p.name, dev: p.dev, text }; r.chat.push(msg); if (r.chat.length > 40) r.chat.shift(); broadcast(r, msg); return;
      }
      default: act(p, m);
    }
  }

  const online = () => { let n = 0; for (const r of rooms.values()) n += r.players.size; return n; };
  bluu.mine = { online };
};
