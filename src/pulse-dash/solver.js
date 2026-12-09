// Test tool: proves a level can be beaten by searching hold/release inputs (beam search over the real engine).
const PD = require('./b_engine.js');
function solve(L, opt) {
  opt = opt || {};
  const K = opt.k || 4, CAP = opt.cap || 300, wantCoins = opt.coins || 0;
  const lv = PD.load(L);
  const root = new PD.Sim(lv, { start: opt.start });
  let beam = [{ s: root.snapshot(), held: false, trace: [] }];
  const sim = new PD.Sim(lv, { start: opt.start });
  let best = 0, bestX = 0, deaths = new Map(), step = 0, wins = [];
  while (beam.length) {
    step++;
    const next = new Map();
    for (const node of beam) {
      for (const h of [false, true]) {
        sim.restore(node.s);
        for (let i = 0; i < K; i++) { sim.step(h); if (sim.s.dead || sim.s.done) break; }
        const s = sim.s; s.ev = [];
        if (s.dead) { const k = Math.round(s.deadAt.x / 30); deaths.set(k, (deaths.get(k) || 0) + 1); continue; }
        const tr = opt.trace ? node.trace.concat(h ? 1 : 0) : node.trace;
        if (s.done) { wins.push({ coins: s.coins, trace: tr }); continue; }
        const key = keyOf(s, h);
        if (!next.has(key)) next.set(key, { s: PD.clone(s), held: h, trace: tr });
      }
    }
    if (wins.length) {
      const full = wins.find(w => popc(w.coins) >= wantCoins);
      if (full || !wantCoins) return { ok: true, coins: Math.max(...wins.map(w => popc(w.coins))), steps: step, trace: (full || wins[0]).trace };
    }
    let arr = [...next.values()];
    if (arr.length > CAP) {
      // keep a spread of heights, speeds and gravities (round robin over buckets), coins first
      const buckets = new Map();
      arr.sort((a, b) => popc(b.s.coins) - popc(a.s.coins) || hash(a) - hash(b));
      for (const n of arr) { const p = n.s.players[0]; const bk = popc(n.s.coins) + ':' + p.gs + ':' + p.mode + ':' + Math.round(p.y / 12) + ':' + Math.round(p.vy / 150); if (!buckets.has(bk)) buckets.set(bk, []); buckets.get(bk).push(n); }
      const lists = [...buckets.values()]; const out = [];
      for (let r = 0; out.length < CAP; r++) { let any = false; for (const l of lists) { if (r < l.length) { out.push(l[r]); any = true; if (out.length >= CAP) break; } } if (!any) break; }
      arr = out;
    }
    beam = arr; if (opt.debug && step % 20 === 0) console.log(step, beam.length, beam.map(n => keyOf(n.s, n.held)).slice(0, 8).join("  "));
    if (beam.length) { const x = beam[0].s.players[0].x; if (x > bestX) bestX = x; }
  }
  if (wins.length) return { ok: true, coins: Math.max(...wins.map(w => popc(w.coins))), masks: [...new Set(wins.map(w => w.coins))], steps: step, trace: wins[0].trace, coinsShort: true };
  const top = [...deaths.entries()].sort((a, b) => b[0] - a[0]).slice(0, 3);
  return { ok: false, farthest: Math.round(bestX / 30), pct: Math.round(bestX / lv.endX * 100), lastDeaths: top };
}
function popc(n) { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; }
function hash(n) { const p = n.s.players[0]; return ((p.y * 7919 + p.vy * 104729) | 0) & 0xffff; }
function keyOf(s, h) {
  let k = s.coins + '|' + Math.round(s.players[0].x) + '|' + (s.rails ? s.rails.bot : '-') + '|' + (h ? 1 : 0);
  for (const p of s.players) k += '|' + p.mode[0] + p.gs + (p.mini ? 'm' : '') + Math.round(p.y / 0.5) + ',' + Math.round(p.vy / 6) + (p.grounded ? 'g' : '') + (p.buf > 0 ? 'b' : '') + (p.dash ? 'd' : '') + (p.rb ? 'r' : '') + Object.keys(p.used).length;
  return k;
}
module.exports = { solve };
