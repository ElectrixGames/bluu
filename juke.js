// Juke Rush server, running inside Bluu.
//  - Multiplayer at /ws/juke: Quick Play rooms (filled with bots) and private rooms with a code. Up to 16 players.
//  - The server runs the round: tags, downs and revives, coins, abilities, bots, the safe zone. Each player moves their own
//    runner and reports where they are; the server checks nobody moves faster than they could.
//  - Coins, gems, levels, quests and the shop are saved on the Bluu account (field "juke"). Guests keep theirs in the browser.
const JR = require('./public/juke-core.js');

module.exports = function jukeRush(wss, bluu) {
  const MAX = 16;
  const num = (v) => { v = +v; return Number.isFinite(v) ? v : 0; };
  const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(num(v))));
  const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n || 24);
  const send = (p, m) => { if (p.ws && p.ws.readyState === 1) p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
  const today = () => new Date().toISOString().slice(0, 10);

  /* ---------- player save data ---------- */
  function freshProfile() {
    return { coins: 100, gems: 0, xp: 0, lvl: 1, own: { abil: [], costume: ['dino'], trail: ['none'], sound: ['bonk'] }, equip: { runner: null, chaser: null, costume: 'dino', trail: 'none', sound: 'bonk' }, inv: { adren: 1, rescue: 1 }, quests: null, streak: 0, best: 0, stats: { rounds: 0, wins: 0, escapes: 0, tags: 0, ankles: 0, revives: 0, coins: 0 } };
  }
  // make any saved profile safe to use (guests send theirs from the browser)
  function cleanProfile(q) {
    const f = freshProfile(); q = q && typeof q === 'object' ? q : {};
    const pick = (arr, table) => [...new Set((Array.isArray(arr) ? arr : []).filter(k => table[k]))];
    const P = { coins: int(q.coins != null ? q.coins : f.coins, 0, 1e7), gems: int(q.gems, 0, 1e6), xp: int(q.xp, 0, 1e6), lvl: int(q.lvl || 1, 1, 99), streak: int(q.streak, 0, 999), best: int(q.best, 0, 999) };
    const o = q.own || {};
    P.own = { abil: pick(o.abil, JR.ABIL), costume: pick(['dino', ...(o.costume || [])], JR.COSTUMES), trail: pick(['none', ...(o.trail || [])], JR.TRAILS), sound: pick(['bonk', ...(o.sound || [])], JR.SOUNDS) };
    const e = q.equip || {};
    P.equip = { runner: P.own.abil.includes(e.runner) && JR.ABIL[e.runner].role === 'runner' ? e.runner : null, chaser: P.own.abil.includes(e.chaser) && JR.ABIL[e.chaser].role === 'chaser' ? e.chaser : null, costume: P.own.costume.includes(e.costume) ? e.costume : 'dino', trail: P.own.trail.includes(e.trail) ? e.trail : 'none', sound: P.own.sound.includes(e.sound) ? e.sound : 'bonk' };
    P.inv = { adren: int(q.inv && q.inv.adren, 0, 99), rescue: int(q.inv && q.inv.rescue, 0, 99) };
    const s = q.stats || {}; P.stats = {}; for (const k of Object.keys(f.stats)) P.stats[k] = int(s[k], 0, 1e8);
    P.quests = q.quests && q.quests.day && Array.isArray(q.quests.list) ? { day: String(q.quests.day).slice(0, 10), list: q.quests.list.slice(0, 3).filter(x => x && JR.QUESTS.some(Q => Q.id === x.id)).map(x => ({ id: x.id, n: int(x.n, 0, 999), done: !!x.done })) } : null;
    return P;
  }
  // 3 daily quests, the same for everyone on the same day
  function questsFor(P) {
    const d = today(); if (P.quests && P.quests.day === d && P.quests.list.length === 3) return;
    let h = 0; for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const ids = JR.QUESTS.map(q => q.id), list = [];
    while (list.length < 3) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const id = ids[h % ids.length]; if (!list.some(x => x.id === id)) list.push({ id, n: 0, done: false }); }
    P.quests = { day: d, list };
  }
  async function save(p) {
    if (!p.acct || !bluu.accounts || !bluu.accounts.col) return;
    try { await bluu.accounts.col.updateOne({ _id: p.acct }, { $set: { juke: p.prof } }); } catch (e) { console.log('Juke Rush save failed', e.message); }
  }
  const profMsg = (p) => ({ k: 'prof', prof: p.prof, guest: !p.acct });

  /* ---------- shop ---------- */
  function buy(p, kind, id) {
    const P = p.prof;
    if (kind === 'abil') { const A = JR.ABIL[id]; if (!A || P.own.abil.includes(id)) return 'You already have that.'; if (P.gems < A.price) return 'Not enough gems.'; P.gems -= A.price; P.own.abil.push(id); P.equip[A.role] = id; }
    else if (kind === 'consum') { const C = JR.CONSUM[id]; if (!C) return 'Unknown item.'; if (P.coins < C.price) return 'Not enough coins.'; if (P.inv[id] >= 20) return 'You can only carry 20.'; P.coins -= C.price; P.inv[id]++; }
    else if (kind === 'costume' || kind === 'trail' || kind === 'sound') {
      const T = { costume: JR.COSTUMES, trail: JR.TRAILS, sound: JR.SOUNDS }[kind][id]; if (!T) return 'Unknown item.';
      if (P.own[kind].includes(id)) return 'You already have that.'; if (P.coins < T.price) return 'Not enough coins.';
      P.coins -= T.price; P.own[kind].push(id); P.equip[kind] = id;
    } else return 'Unknown item.';
    return null;
  }
  function equip(p, slot, id) {
    const P = p.prof;
    if (slot === 'runner' || slot === 'chaser') { if (id == null || id === '') P.equip[slot] = null; else if (P.own.abil.includes(id) && JR.ABIL[id].role === slot) P.equip[slot] = id; }
    else if (['costume', 'trail', 'sound'].includes(slot) && P.own[slot].includes(id)) P.equip[slot] = id;
    syncBody(p);
  }
  function syncBody(p) {
    if (!p.room) return; const b = p.room.game.players.get(p.id); if (!b) return;
    b.equip = p.prof.equip; b.inv = p.prof.inv; b.look = [p.prof.equip.costume, p.prof.equip.trail, p.prof.lvl];
  }

  /* ---------- rooms ---------- */
  const rooms = new Map(); let nextRoom = 1, nextId = 1;
  function makeRoom(code) {
    const r = { id: nextRoom++, code: code || null, game: new JR.Game({ minPlayers: 6, maxPlayers: MAX, bots: true }), players: new Map(), chat: [], snapN: 0 };
    rooms.set(r.id, r); return r;
  }
  function quickRoom() {
    let best = null; for (const r of rooms.values()) if (!r.code && r.players.size < MAX && (!best || r.players.size > best.players.size)) best = r;
    return best || makeRoom(null);
  }
  function codeGen() { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c; do { c = ''; for (let i = 0; i < 5; i++) c += L[(Math.random() * L.length) | 0]; } while ([...rooms.values()].some(r => r.code === c)); return c; }
  function broadcast(r, m) { const s = JSON.stringify(m); for (const p of r.players.values()) send(p, s); }
  function join(p, r) {
    if (p.room) leave(p);
    // a bot gives up its spot for the new player
    const g = r.game; if (g.players.size >= MAX) { const bot = [...g.players.values()].find(b => b.bot && b.role !== 'runner' && b.role !== 'chaser') || [...g.players.values()].find(b => b.bot); if (bot) g.remove(bot.id); }
    p.room = r; r.players.set(p.id, p);
    g.add(p.id, p.name, false); syncBody(p);
    send(p, { k: 'welcome', id: p.id, code: r.code, phase: g.phase, map: g.map.id, maps: g.mapIds, round: g.round, coins: g.phase === 'round' ? [...g.coins.entries()].map(([id, c]) => [id, +c.x.toFixed(1), +c.z.toFixed(1), c.v]) : [], chat: r.chat.slice(-20), quests: p.prof.quests });
    flush(r);
    chatSys(r, p.name + ' joined.');
  }
  function leave(p) {
    const r = p.room; if (!r) return; p.room = null; r.players.delete(p.id); r.game.remove(p.id); flush(r);
    if (!r.players.size) rooms.delete(r.id); else chatSys(r, p.name + ' left.');
  }
  function chatSys(r, text) { const m = { k: 'chat', sys: 1, text }; r.chat.push(m); if (r.chat.length > 40) r.chat.shift(); broadcast(r, m); }
  // send the game's messages out (some go to one player only)
  function flush(r) {
    const g = r.game;
    for (const o of g.out) {
      if (o.to != null) { const p = r.players.get(o.to); if (p) send(p, o.m); }
      else broadcast(r, o.m);
      if (o.m.k === 'end') finish(r, o.m.r);
    }
    g.out = [];
  }

  /* ---------- end of a round: pay everyone ---------- */
  function finish(r, res) {
    for (const row of res.rows) {
      const p = r.players.get(row.id); if (!p) continue; const P = p.prof, S = P.stats;
      if (!row.start || row.start === 'lobby' || row.start === 'spec') continue;
      const before = P.streak;
      P.streak = row.win ? P.streak + 1 : 0; P.best = Math.max(P.best, P.streak);
      const mult = JR.STREAK(P.streak);
      const coins = Math.round((row.coins + (row.win ? 25 : 8) + row.tags * 5 + row.ankles * 2 + row.revives * 6) * mult);
      const xp = 20 + row.tags * 12 + row.ankles * 6 + row.revives * 10 + (row.survived ? 35 : 0) + (row.win ? 20 : 0);
      let gems = row.win ? 10 : 2;
      P.coins += coins; P.xp += xp;
      S.rounds++; if (row.win) S.wins++; if (row.survived) S.escapes++; S.tags += row.tags; S.ankles += row.ankles; S.revives += row.revives; S.coins += row.coins;
      let lvlUp = 0; while (P.xp >= JR.xpNeed(P.lvl) && P.lvl < 99) { P.xp -= JR.xpNeed(P.lvl); P.lvl++; lvlUp++; gems += 40; }
      // quests
      questsFor(P); const done = [];
      for (const q of P.quests.list) {
        if (q.done) continue; const Q = JR.QUESTS.find(x => x.id === q.id);
        q.n += { survive: row.survived ? 1 : 0, ankle: row.ankles, revive: row.revives, tags: row.tags, coins: row.coins }[q.id] || 0;
        if (q.n >= Q.goal) { q.n = Q.goal; q.done = true; gems += Q.gems; done.push(Q.name); }
      }
      P.gems += gems;
      send(p, { k: 'paid', coins, xp, gems, mult, streak: P.streak, lvlUp, lvl: P.lvl, title: JR.titleOf(P.lvl), quests: done });
      send(p, profMsg(p)); syncBody(p);
      if (P.streak >= 3 && P.streak > before) chatSys(r, '🔥 ' + p.name + ' is on a ' + P.streak + ' win streak!');
      if (lvlUp) chatSys(r, '⭐ ' + p.name + ' reached level ' + P.lvl + ': ' + JR.titleOf(P.lvl) + '!');
      save(p);
    }
  }

  /* ---------- the game loop: 30 steps a second, snapshots 15 times a second ---------- */
  setInterval(() => {
    for (const r of rooms.values()) {
      const g = r.game; g.tick(JR.TICK); flush(r);
      if (++r.snapN % 2 === 0) broadcast(r, g.snap());
    }
  }, 1000 / 30);

  /* ---------- sockets ---------- */
  wss.on('connection', (ws, req) => {
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const p = { id: nextId++, ws, ip, name: 'Guest' + (1000 + Math.floor(Math.random() * 9000)), room: null, rate: 0, rateT: Date.now(), prof: freshProfile(), acct: null, ready: false };
    ws.on('message', async (raw) => {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      const now = Date.now(); if (now - p.rateT > 1000) { p.rateT = now; p.rate = 0; } if (++p.rate > 120) return;
      try { await handle(p, m); } catch (e) { console.log('Juke Rush message error', e.message); }
    });
    ws.on('close', () => { leave(p); if (p.acct) save(p); });
  });
  async function handle(p, m) {
    const r = p.room, g = r && r.game;
    switch (m.t) {
      case 'hello': {
        if (p.ready) return;
        const A = bluu.accounts;
        if (m.token && A && A.col) {
          const a = await A.col.findOne({ tokens: A.hashTok(String(m.token).slice(0, 100)) });
          if (a) { p.name = a.username; p.acct = a._id; p.dev = !!a.dev; p.prof = cleanProfile(a.juke || freshProfile()); }
        }
        if (!p.acct) { if (m.name) p.name = clean(m.name, 16).replace(/[^\w]/g, '') || p.name; p.prof = cleanProfile(m.guest || freshProfile()); }
        questsFor(p.prof); p.ready = true;
        send(p, { k: 'hi', name: p.name, guest: !p.acct, prof: p.prof, online: online() });
        return;
      }
      case 'quick': if (p.ready) join(p, quickRoom()); return;
      case 'create': if (p.ready) { const room = makeRoom(codeGen()); join(p, room); } return;
      case 'join': {
        if (!p.ready) return; const code = clean(m.code, 8).toUpperCase(); const room = [...rooms.values()].find(x => x.code === code);
        if (!room) return send(p, { k: 'err', m: 'No room with that code.' });
        if (room.players.size >= MAX) return send(p, { k: 'err', m: 'That room is full (16 players).' });
        join(p, room); return;
      }
      case 'leave': leave(p); return;
      case 'buy': { const e = buy(p, String(m.kind), String(m.id)); if (e) return send(p, { k: 'err', m: e }); send(p, profMsg(p)); syncBody(p); save(p); return; }
      case 'equip': equip(p, String(m.slot), m.id == null ? null : String(m.id)); send(p, profMsg(p)); save(p); return;
      case 'top': return send(p, { k: 'top', list: await top() });
    }
    if (!r) return;
    switch (m.t) {
      case 's': g.report(p.id, { x: num(m.x), y: num(m.y), z: num(m.z), vx: num(m.vx), vz: num(m.vz), yaw: num(m.yaw) }); return;
      case 'a': g.act(p.id, String(m.k), m.on); if (m.k === 'adren' || m.k === 'rescue') save(p); flush(r); return;
      case 'vote': g.vote(p.id, String(m.map)); flush(r); return;
      case 'chat': {
        const text = clean(m.text, 80); if (!text) return; const now = Date.now(); if (now - (p.lastChat || 0) < 700) return; p.lastChat = now;
        const msg = { k: 'chat', name: p.name, dev: p.dev, text }; r.chat.push(msg); if (r.chat.length > 40) r.chat.shift(); broadcast(r, msg); return;
      }
    }
  }

  /* ---------- leaderboard ---------- */
  let topCache = { t: 0, list: [] };
  async function top() {
    const A = bluu.accounts; if (!A || !A.col) return [];
    if (Date.now() - topCache.t < 30000) return topCache.list;
    try {
      const rows = await A.col.find({ 'juke.stats.wins': { $gt: 0 } }, { projection: { username: 1, juke: 1, dev: 1 } }).sort({ 'juke.stats.wins': -1 }).limit(15).toArray();
      topCache = { t: Date.now(), list: rows.map(a => ({ name: a.username, dev: !!a.dev, wins: a.juke.stats.wins, lvl: a.juke.lvl || 1, best: a.juke.best || 0, tags: a.juke.stats.tags || 0, escapes: a.juke.stats.escapes || 0 })) };
    } catch (e) { }
    return topCache.list;
  }

  const online = () => { let n = 0; for (const r of rooms.values()) n += r.players.size; return n; };
  bluu.juke = { online };
};
