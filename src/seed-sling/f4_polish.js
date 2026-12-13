/* ==========================================================================
   SEED SLING 1.6: the polish. Day and night, a livelier hub (lamps, butterflies
   and fireflies, gardeners, fountain water, spinning displays), Secret plant
   cutscenes, big-find announcements, shop confetti, index previews, and a
   first-time tutorial.
   ========================================================================== */

/* ---------- day and night: one day every 20 minutes of server time, the same for everyone ---------- */
const DAY_LEN = 1200000;
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
function nightK() {
  if (G.nightOverride != null) return G.nightOverride;
  if (G.settings && G.settings.noNight) return 0;
  const ph = (nowS() % DAY_LEN) / DAY_LEN;   // 0: morning · 0.6: dusk · 0.7–0.9: night · 0.95: dawn
  return sstep(0.58, 0.7, ph) * (1 - sstep(0.88, 0.98, ph));
}
const dayPhaseName = () => { const n = nightK(), ph = (nowS() % DAY_LEN) / DAY_LEN; return n > 0.6 ? '🌙 Night' : ph > 0.5 && ph < 0.75 ? '🌇 Dusk' : ph > 0.85 ? '🌅 Dawn' : '☀️ Day'; };
const NIGHT_TOP = C('#070c26'), NIGHT_HOR = C('#27306a'), NIGHT_FOG = C('#1e2650');
function nightSky(e, n) {
  // deep canyon zones already have their own sky; night touches them less
  const Z = SS.ZONES[e.zone] || {}; n *= Z.stars ? 0.3 : Z.dark ? 0.6 : 1; if (n <= 0) return;
  e.top = mix3(e.top, NIGHT_TOP, n * 0.9); e.hor = mix3(e.hor, NIGHT_HOR, n * 0.8); e.fog = mix3(e.fog, NIGHT_FOG, n * 0.7);
  e.next = mix3(e.next, NIGHT_HOR, n * 0.6);
  e.sunC = mix3(e.sunC, [0.35, 0.42, 0.75], n * 0.8).map(v => v * (1 - n * 0.35));
  e.amb = (e.amb == null ? 1 : e.amb) * (1 - n * 0.28); e.sky = mix3(e.sky, [0.25, 0.3, 0.6], n * 0.6); e.gnd = e.gnd.map(v => v * (1 - n * 0.4));
  e.stars = Math.max(e.stars || 0, n); e.clouds = (e.clouds == null ? 1 : e.clouds) * (1 - n * 0.7);
}

/* ---------- the hub comes alive ---------- */
const HUB_LAMPS = [[-5.2, -66], [5.2, -66], [-5.2, -56], [5.2, -56], [-5.2, -44], [5.2, -44], [-5.2, -32], [5.2, -32], [-5.2, -20], [5.2, -20]];
const FLOWER_SPOTS = [[-10, -64], [10, -64], [-22, -50], [22, -52], [-9, -28], [9, -28], [-24, -30], [24, -27], [-34, -40], [34, -58], [0, -60], [-16, -46]];
const BUGS = FLOWER_SPOTS.map(([x, z], i) => ({ x, z, cx: x, cz: z, a: i * 1.7, r: 1.5 + (i % 3) * 0.6, sp: 0.6 + (i % 4) * 0.15, col: ['#ff8ad8', '#ffd24a', '#8ad0ff', '#ffffff', '#ff9a3a', '#b48aff'][i % 6] }));
// gardeners walk a lane, stop and water now and then
const NPCS = [
  { name: 'Gardener Fern', pts: [[-33, -66], [-33, -40], [-33, -14]], col: '#3aa84a' },
  { name: 'Gardener Basil', pts: [[33, -12], [33, -36], [33, -66]], col: '#e8a020' },
  { name: 'Gardener Clove', pts: [[-30, -67], [-8, -67], [8, -67], [30, -67]], col: '#c05ab0' },
].map(n => Object.assign(n, { i: 0, dir: 1, x: n.pts[0][0], z: n.pts[0][1], yaw: 0, wait: 1 + Math.random() * 2, phase: 0, run: 0 }));
function updateNpcs(dt) {
  for (const n of NPCS) {
    if (n.wait > 0) { n.wait -= dt; n.run = Math.max(0, n.run - dt * 4); continue; }
    let j = n.i + n.dir; if (j < 0 || j >= n.pts.length) { n.dir = -n.dir; j = n.i + n.dir; }
    const [tx, tz] = n.pts[j], dx = tx - n.x, dz = tz - n.z, l = Math.hypot(dx, dz), sp = 1.7;
    if (l < 0.15) { n.i = j; n.wait = 2.5 + Math.random() * 3; continue; }
    const s = Math.min(l, sp * dt); n.x += dx / l * s; n.z += dz / l * s; n.yaw = Math.atan2(-dx, -dz); n.run = Math.min(0.55, n.run + dt * 3); n.phase += dt * 7;
  }
}
function drawHubLife(dt, t) {
  const H = SS.HUB, n = nightK();
  // lamp posts: the bulbs warm up at dusk and throw a pool of light
  for (const [x, z] of HUB_LAMPS) {
    P(R3.mul(R3.t(x, 3.75, z), R3.s(0.5, 0.55, 0.5)), mix3(C('#c8b890'), C('#ffe9a0'), n), 0.15 + n * 0.85);
    if (n > 0.05) { P(R3.mul(R3.t(x, 0.04, z), R3.s(4.5, 0.02, 4.5)), C('#ffd87a'), 1, 0.22 * n); P(R3.mul(R3.t(x, 3.75, z), R3.s(1.2, 1.2, 1.2)), C('#ffe9a0'), 1, 0.18 * n); }
  }
  // the garden lamps glow too
  if (n > 0.05) SS.HUB.plots.forEach((pl) => { const inner = pl.side < 0 ? pl.x + 8 : pl.x - 8; P(R3.mul(R3.t(inner, 3.55, pl.z + 5), R3.s(1.3, 1.3, 1.3)), C('#ffe28a'), 1, 0.2 * n); });
  // butterflies by day, fireflies by night
  for (const b of BUGS) {
    b.a += dt * b.sp; const x = b.cx + Math.cos(b.a) * b.r + Math.sin(b.a * 2.3) * 0.5, z = b.cz + Math.sin(b.a * 1.3) * b.r, y = 1.1 + Math.sin(b.a * 3.1) * 0.35 + (b.r - 1.5);
    if (n < 0.6) {
      const fl = Math.sin(t * 22 + b.a * 5) * 0.9, yaw = b.a + Math.PI / 2, base = R3.mul(R3.t(x, y, z), R3.ry(yaw)), al = 1 - n / 0.6;
      if (al < 0.05) continue; const col = C(b.col);
      for (const s of [-1, 1]) P(R3.mul(base, R3.mul(R3.rz(s * fl), R3.mul(R3.t(s * 0.13, 0, 0), R3.s(0.24, 0.02, 0.2)))), col, 0.2, al);
      P(R3.mul(base, R3.s(0.05, 0.05, 0.2)), C('#2a2a2a'), 0, al);
    } else for (let k = 0; k < 3; k++) {
      const a = b.a * 0.7 + k * 2.1, fx = b.cx + Math.cos(a) * (b.r + k), fz = b.cz + Math.sin(a * 1.2) * (b.r + k), fy = 0.8 + Math.sin(t * 1.3 + k + b.r) * 0.6 + k * 0.4;
      const tw = 0.5 + 0.5 * Math.sin(t * 4 + k * 3 + b.a * 2); P(R3.mul(R3.t(fx, fy, fz), R3.s(0.12, 0.12, 0.12)), C('#d8ff6a'), 1, (n - 0.5) * 2 * (0.4 + 0.6 * tw));
    }
  }
  // the gardeners, each with a watering can, watering while they wait
  updateNpcs(dt);
  for (const g of NPCS) {
    drawAvatar({ id: g.name, name: g.name, x: g.x, y: 0, z: g.z, yaw: g.yaw, run: g.run, phase: g.phase, t });
    const hand = R3.mul(R3.t(g.x, 0, g.z), R3.ry(g.yaw)), tilt = g.wait > 0 ? 0.7 : 0;
    P(R3.mul(hand, R3.mul(R3.t(0.55, 1.0, -0.25), R3.mul(R3.rx(tilt), R3.s(0.35, 0.35, 0.45)))), C(g.col), 0.1);
    P(R3.mul(hand, R3.mul(R3.t(0.55, 1.05 - tilt * 0.2, -0.6), R3.mul(R3.rx(tilt + 0.6), R3.s(0.08, 0.08, 0.45)))), C(g.col), 0.1);
    if (g.wait > 0 && Math.random() < dt * 14) { const f = R3.mul(hand, R3.t(0.55, 0.7, -0.95)); puff(f[3], f[7], f[11], 1, ['#6ac8ff', '#bfe8ff'], { sp: 0.4, life: 0.5, size: 0.1, grav: 9, emit: 0.3 }); }
  }
  // fountain water: arcs of droplets falling into the basin, and ripples
  const fx = 24, fz = -16;
  for (let k = 0; k < 32; k++) {
    const u = (t * 0.7 + k / 32 * 4) % 1, a = (k % 8) / 8 * Math.PI * 2 + 0.2, r = u * 2.3;
    P(R3.mul(R3.t(fx + Math.cos(a) * r, 3.3 + 2 * u - 4.4 * u * u, fz + Math.sin(a) * r), R3.s(0.14, 0.2, 0.14)), C('#8ad8ff'), 0.5, 0.85);
  }
  P(R3.mul(R3.t(fx, 3.5 + Math.sin(t * 6) * 0.1, fz), R3.s(0.4, 0.5 + Math.sin(t * 9) * 0.1, 0.4)), C('#cdeeff'), 0.6, 0.8);
  for (let k = 0; k < 3; k++) { const u = (t * 0.5 + k / 3) % 1, s = 0.6 + u * 4.6; P(R3.mul(R3.t(fx, 0.93, fz), R3.s(s, 0.02, s)), C('#e8f8ff'), 0.6, 0.35 * (1 - u)); }
  // spinning displays over the stands: your next seed, a coin, an egg
  const P0 = G.prof, top = P0 ? SS.topSeed(P0.seeds.owned) : 0, show = Math.min(SS.SEEDS.length - 1, P0 ? (SS.buyable(top + 1) ? top + 1 : top) : 1), bob = Math.sin(t * 2) * 0.2;
  drawSeedAt(R3.mul(R3.t(H.shop.x, 8.5 + bob, H.shop.z + 0.3), R3.ry(t * 1.4)), show, 2.6, t);
  const coin = R3.mul(R3.t(H.sell.x, 8.5 + bob, H.sell.z + 0.3), R3.ry(t * 2.2));
  P(R3.mul(coin, R3.s(1.4, 1.4, 0.22)), C('#ffcf1f'), 0.35); P(R3.mul(coin, R3.s(1.1, 1.1, 0.28)), C('#ffe066'), 0.45); P(R3.mul(coin, R3.mul(R3.t(0, 0, 0), R3.s(0.18, 0.8, 0.32))), C('#c89a10'), 0.2);
  const E = SS.EGGS[Math.floor(t / 3) % SS.EGGS.length], egg = R3.mul(R3.t(H.eggs.x, 8.3 + bob, H.eggs.z + 0.3), R3.ry(t * 1.6)), ec = C(E.col);
  P(R3.mul(egg, R3.s(1, 1.2, 1)), ec, E.gems ? 0.5 : 0.15); P(R3.mul(egg, R3.mul(R3.t(0, 0.2, 0), R3.s(1.2, 0.6, 1.2))), ec, E.gems ? 0.5 : 0.15); P(R3.mul(egg, R3.mul(R3.t(0, 0.75, 0), R3.s(0.7, 0.4, 0.7))), ec, E.gems ? 0.5 : 0.15);
  P(R3.mul(egg, R3.mul(R3.t(0, 0.1, 0), R3.s(1.25, 0.18, 1.25))), mix3(ec, [1, 1, 1], 0.5), 0.3);
}
// a lamp post (static), for the hub mesh
function hubLampPosts(mb, solid) {
  for (const [x, z] of HUB_LAMPS) {
    mb.box(x - 0.35, 0, z - 0.35, x + 0.35, 0.3, z + 0.35, '#3a3a44'); mb.box(x - 0.14, 0.3, z - 0.14, x + 0.14, 3.4, z + 0.14, '#2a2a34');
    mb.box(x - 0.36, 3.4, z - 0.36, x + 0.36, 3.5, z + 0.36, '#2a2a34'); mb.box(x - 0.4, 4.05, z - 0.4, x + 0.4, 4.25, z + 0.4, '#2a2a34');
    for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) mb.box(x + dx - 0.04, 3.5, z + dz - 0.04, x + dx + 0.04, 4.05, z + dz + 0.04, '#2a2a34');
    solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3);
  }
}

/* ---------- Secret plants: each has its own cutscene ---------- */
const SECRET_CUTS = {
  43: { text: 'REALITY.EXE HAS STOPPED…', cols: ['#ff2ad8', '#2affff', '#ffffff'], fx: 'glitch' },
  44: { text: 'nothing… nothing… NOTHING…', cols: ['#ffffff', '#8a8a9a', '#000000'], fx: 'null' },
  99: { text: 'TOO MANY LEAVES. CANNOT CONTINUE.', cols: ['#7aff7a', '#3aa83a', '#d8ffd8'], fx: 'stack' },
  104: { text: 'SOMETHING SWEET IS CROWNED…', cols: ['#ff8ad8', '#ffd24a', '#8ad8ff', '#ffffff'], fx: 'candy' },
  109: { text: 'THE DEEP IS RISING…', cols: ['#1a6aff', '#3ae0ff', '#a8f0ff'], fx: 'ocean' },
  114: { text: 'TIME IS RUNNING BACKWARDS…', cols: ['#ffd88a', '#ff9a5a', '#ffffff'], fx: 'clock' },
  119: { text: 'THE NORTHERN LIGHTS ARE CALLING…', cols: ['#5affb0', '#5ab8ff', '#c78aff'], fx: 'aurora' },
  124: { text: 'BEFORE ALL PLANTS, THERE WAS ONE…', cols: ['#ffe9a0', '#ffd24a', '#ffffff'], fx: 'genesis' },
};
// drawn over the screen during the build-up of a Secret cutscene (2D canvas x, k = 0..1 progress)
function secretFx(x, S, t, w, h, cx, cy, k, pre) {
  const a = pre ? Math.min(1, t * 1.5) : Math.max(0, 1 - (t - Cut.peak) * 1.5); if (a <= 0) return;
  const col = (i) => S.cols[i % S.cols.length];
  x.save(); x.globalAlpha = a;
  switch (S.fx) {
    case 'glitch': x.font = '18px monospace'; for (let i = 0; i < 40; i++) { x.fillStyle = col(i); x.globalAlpha = a * 0.6; x.fillText(Math.random() < 0.5 ? '01001110' : '0xDEAD', (i * 97 + t * 400 * (i % 3 + 1)) % w, (i * 53 + t * 200) % h); } break;
    case 'null': { const r = Math.max(w, h) * (1 - k * 0.85); x.fillStyle = '#000'; x.globalAlpha = a * 0.9; x.beginPath(); x.rect(0, 0, w, h); x.arc(cx, cy, Math.max(40, r * 0.6), 0, Math.PI * 2, true); x.fill('evenodd'); x.strokeStyle = '#fff'; x.lineWidth = 3; x.globalAlpha = a; x.beginPath(); x.arc(cx, cy, Math.max(40, r * 0.6), 0, Math.PI * 2); x.stroke(); break; }
    case 'stack': { x.font = `${Math.min(26, w / 26)}px monospace`; x.textAlign = 'left'; const rows = Math.floor(k * 18); for (let i = 0; i < rows; i++) { x.fillStyle = col(i); x.globalAlpha = a * 0.75; x.fillText('at grow (plant.js:' + (i * 37 + 12) + ')  at grow (plant.js:' + (i * 37 + 13) + ')', 20 + (i % 3) * 8, h - 20 - i * 28); } break; }
    case 'candy': for (let i = 0; i < 70; i++) { const px = (i * 131) % w, py = ((i * 71) + t * (120 + (i % 5) * 40)) % h; x.fillStyle = col(i); x.save(); x.translate(px, py); x.rotate(i + t * 3); x.fillRect(-7, -2.5, 14, 5); x.restore(); } break;
    case 'ocean': { const lvl = h * (1 - k * 0.45); x.fillStyle = col(0); x.globalAlpha = a * 0.35; x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w; px += 20) x.lineTo(px, lvl + Math.sin(px / 60 + t * 3) * 18); x.lineTo(w, h); x.fill(); x.strokeStyle = col(2); x.globalAlpha = a * 0.5; for (let i = 0; i < 24; i++) { const bx = (i * 151) % w, by = h - ((t * 90 + i * 47) % (h - lvl + 40)); x.beginPath(); x.arc(bx, by, 4 + i % 6, 0, Math.PI * 2); x.stroke(); } break; }
    case 'clock': { const R = Math.min(w, h) * 0.36; x.strokeStyle = col(0); x.lineWidth = 5; x.globalAlpha = a * 0.55; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke(); for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; x.beginPath(); x.moveTo(cx + Math.cos(an) * R * 0.88, cy + Math.sin(an) * R * 0.88); x.lineTo(cx + Math.cos(an) * R, cy + Math.sin(an) * R); x.stroke(); }
      const spin = -t * t * 2.2; x.lineWidth = 7; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(spin) * R * 0.8, cy + Math.sin(spin) * R * 0.8); x.stroke(); x.lineWidth = 10; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(spin / 12) * R * 0.5, cy + Math.sin(spin / 12) * R * 0.5); x.stroke(); break; }
    case 'aurora': for (let j = 0; j < 3; j++) { const g = x.createLinearGradient(0, 0, 0, h * 0.5); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, col(j)); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.globalAlpha = a * 0.35; x.beginPath(); x.moveTo(0, 0); for (let px = 0; px <= w; px += 16) x.lineTo(px, h * 0.18 + j * 40 + Math.sin(px / (120 + j * 40) + t * (0.8 + j * 0.3)) * 50); x.lineTo(w, 0); x.fill(); } break;
    case 'genesis': { x.strokeStyle = col(1); for (let i = 0; i < 6; i++) { const u = ((t * 0.6 + i / 6) % 1), r = u * Math.max(w, h) * 0.7; x.globalAlpha = a * (1 - u) * 0.7; x.lineWidth = 3 + (1 - u) * 6; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke(); }
      x.fillStyle = col(0); for (let i = 0; i < 50; i++) { const an = i * 2.4, u = 1 - ((t * 0.5 + i / 50) % 1), r = u * Math.max(w, h) * 0.6; x.globalAlpha = a * (1 - u); x.fillRect(cx + Math.cos(an) * r - 3, cy + Math.sin(an) * r - 3, 6, 6); } break; }
  }
  x.restore();
}

/* ---------- a big find on your server: everyone sees the plant ---------- */
function announceFind(name, d, p, m) {
  const el = $('announce'); if (!el) return;
  el.innerHTML = `<img src="${plantIcon(p, m, 64)}" alt=""><div><div class="ol" style="font-size:15px;opacity:.9">📣 ${esc(name)} found</div><div class="ol3 rar-${d.rar.k}" style="color:${d.rar.col};font-size:30px;line-height:1">${esc(d.name)}</div><div class="ol" style="font-size:18px;color:#ffd24a">${SS.odds(d.total)}</div></div>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); SFX.play('new'); clearTimeout(announceFind.h); announceFind.h = setTimeout(() => el.classList.remove('on'), 7000);
}

/* ---------- shop confetti ---------- */
function confetti(n, cols) {
  const box = $('pops'); for (let i = 0; i < (n || 60); i++) {
    const d = document.createElement('i'); d.className = 'conf'; const a = Math.random() * Math.PI * 2, v = 160 + Math.random() * 380;
    d.style.background = (cols || ['#ff3d6e', '#ffd24a', '#3ddc84', '#4aa3ff', '#b45cff'])[i % 5]; d.style.setProperty('--dx', Math.cos(a) * v + 'px'); d.style.setProperty('--dy', (Math.sin(a) * v - 200) + 'px'); d.style.setProperty('--r', (Math.random() * 900 - 450) + 'deg');
    d.style.animationDelay = (Math.random() * 0.08) + 's'; box.appendChild(d); setTimeout(() => d.remove(), 1700);
  }
}
let lastSeeds = -1;
function profWatch(P) {
  const n = P && P.seeds ? P.seeds.owned.length : -1;
  if (lastSeeds >= 0 && n > lastSeeds && G.panel === 'shop') { const S = SS.SEEDS[SS.topSeed(P.seeds.owned)]; confetti(70, [S.col, '#ffd24a', '#ffffff', '#ff3d6e', '#3ddc84']); bigPop('🌰 ' + S.name + '!', '#ffd24a'); vibrate([20, 30, 20]); }
  lastSeeds = n; tutCheck();
}

/* ---------- the index: tap a plant you've found to see it spin ---------- */
let viewPid = -1, viewAng = 0;
function viewPlant(pid) {
  const P = G.prof; if (!P || !(P.index[pid])) return toast('You haven\'t found this one yet!');
  viewPid = pid; const p = SS.PLANTS[pid], b = P.index[pid];
  $('viewer').innerHTML = `<div class="vCard" onclick="event.stopPropagation()"><canvas id="viewCv" width="440" height="440"></canvas><div class="ol3" style="font-size:34px">${esc(p.name)}</div><div class="ol" style="color:${p.r.col};font-size:22px">${p.r.k} · ${SS.odds(p.odds)}</div>
    <div class="ol" style="font-size:16px;margin:4px 0 8px">${p.z >= 0 ? '📍 ' + SS.ZONES[p.z].name : '📍 Anywhere'} · ${SS.money(SS.valueOf(pid, 0))}/s</div>
    <div class="mDots">${['Normal', ...SS.MUTS.map(m => m.k)].map((k, i) => { const got = b & (1 << i), M = SS.MUTS[i - 1]; return `<span title="${k}" style="background:${got ? (M ? M.col : '#ffffff') : 'transparent'};border-color:${M ? M.col : '#fff'}">${got ? '' : ''}</span>`; }).join('')}</div>
    <div class="ol" style="font-size:13px;opacity:.85;margin-top:4px">Filled dots: the mutations you've found</div><button class="gb ol" style="margin-top:10px" onclick="viewClose()">CLOSE</button></div>`;
  $('viewer').classList.remove('hide'); SFX.play('open');
}
function viewClose() { viewPid = -1; $('viewer').classList.add('hide'); }
function viewTick(dt) {
  if (viewPid < 0) return; const cv = $('viewCv'); if (!cv) return; viewAng += dt * 1.1;
  const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
  const p = SS.PLANTS[viewPid]; x.save(); x.translate(220, 220); x.rotate(viewAng * 0.25);
  for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? p.r.col : 'rgba(255,255,255,.4)'; x.globalAlpha = 0.25; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 240, i / 12 * Math.PI * 2, (i + 1) / 12 * Math.PI * 2); x.fill(); }
  x.restore(); x.globalAlpha = 1; drawModel2D(x, plantModel(viewPid), 440, 440, viewAng, {});
}

/* ---------- the tutorial: the first two minutes, shown once ---------- */
const TUT = [
  { text: '💪 Walk to the pull-up bar and do 5 pull-ups!', sub: 'Press E (or tap the button) at the bar, then tap to pull up.', at: () => { const b = SS.HUB.bars[0]; return [b.x, 4.8, b.z]; } },
  { text: '🎯 Walk onto the yellow strip to throw your seed!', sub: 'Tap when the meter is in the gold zone for a PERFECT throw.', at: () => [0, 1.5, -6] },
  { text: '🌱 Keep your first plant!', sub: 'Tap PLANT IT (or GO BACK to keep it in your bag). Don\'t sell it!', at: null },
  { text: '🏡 Plant it in your garden!', sub: 'Walk to your garden and press E, or open 🌿 Plants and tap PLANT.', at: () => { const p = SS.HUB.plots[G.plot]; return [p.x, 3, p.z]; } },
  { text: '💵 Your garden makes money every second!', sub: 'Watch your $ go up. Rarer plants earn much more.', at: () => { const p = SS.HUB.plots[G.plot]; return [p.x, 3, p.z]; } },
];
const tut = { step: -1, reps: 0, money0: 0 };
function tutStart() {
  if (store.get('seedsling.tutDone', false)) return; const P = G.prof;
  if (!P || P.throws > 0 || P.garden.some(Boolean) || P.inv.length || P.rb) { store.set('seedsling.tutDone', true); return; }
  tut.step = 0; tut.reps = 0; tutShow();
}
function tutShow() {
  const el = $('tut'); if (tut.step < 0 || tut.step >= TUT.length) { el.classList.add('hide'); return; }
  const S = TUT[tut.step]; el.innerHTML = `<div class="tStep ol">STEP ${tut.step + 1} / ${TUT.length}</div><div class="ol tTxt">${S.text}</div><div class="ol tSub">${S.sub}</div><button class="tSkip" onclick="tutSkip()">skip tutorial</button>`;
  el.classList.remove('hide'); el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
}
function tutNext() { tut.step++; SFX.play('new'); if (tut.step >= TUT.length) { tutEnd(true); return; } if (tut.step === 4) { tut.money0 = G.prof ? G.prof.money : 0; tut.at = performance.now(); } tutShow(); }
function tutEnd(done) { tut.step = -1; store.set('seedsling.tutDone', true); $('tut').classList.add('hide'); if (done) { showBanner('🎉 YOU\'RE A SEED SLINGER!', 'Throw further, find rarer plants, and grow your garden!', '#ffd24a', 4500); confetti(80); SFX.play('ach'); } }
function tutSkip() { tutEnd(false); }
function tutCheck() {
  if (tut.step < 0) return; const P = G.prof; if (!P) return;
  if (tut.step === 0 && tut.reps >= 5) tutNext();
  else if (tut.step === 3 && P.garden.some(Boolean)) tutNext();
  else if (tut.step === 4 && performance.now() - tut.at > 4000 && P.money > tut.money0) tutNext();
}
function tutRep() { if (tut.step === 0) { tut.reps++; $('tut').querySelector('.tStep').textContent = 'STEP 1 / ' + TUT.length + ' · ' + Math.min(5, tut.reps) + '/5 pull-ups'; tutCheck(); } }
function tutReveal() { if (tut.step === 1) tutNext(); }
function tutKeep(what) {   // leaving the reveal
  if (tut.step !== 2) return;
  if (what === 'sell') { toast('Sold! Next time, keep your plant 🌱'); }
  tutNext(); if (what === 'plant') setTimeout(tutCheck, 600);
}
// a bouncing arrow over where to go, plus chevrons on the ground leading there
function drawTut(t) {
  if (tut.step < 0 || G.mode !== 'walk') return; const S = TUT[tut.step]; if (!S.at) return;
  const [x, y, z] = S.at(), b = Math.abs(Math.sin(t * 4)) * 0.6, col = C('#ffd21f');
  const base = R3.mul(R3.t(x, y + 1.2 + b, z), R3.ry(t * 2));
  P(R3.mul(base, R3.s(0.5, 1.2, 0.5)), col, 0.8); P(R3.mul(base, R3.mul(R3.t(0, -0.8, 0), R3.s(1.2, 0.4, 1.2))), col, 0.8); P(R3.mul(base, R3.mul(R3.t(0, -1.15, 0), R3.s(0.6, 0.3, 0.6))), col, 0.8);
  const me = G.me, dx = x - me.x, dz = z - me.z, l = Math.hypot(dx, dz); if (l < 3) return;
  const yaw = Math.atan2(dx, dz);
  for (let k = 1; k <= 4; k++) { const d = k * 1.4 + ((t * 2) % 1.4); if (d > l - 1) break; const px = me.x + dx / l * d, pz = me.z + dz / l * d, a = 0.9 - k * 0.15;
    for (const s of [-1, 1]) P(R3.mul(R3.t(px, 0.06, pz), R3.mul(R3.ry(yaw + s * 0.75), R3.mul(R3.t(s * 0.22, 0, -0.2), R3.s(0.18, 0.04, 0.6)))), col, 0.7, a); }
}

window.viewPlant = viewPlant; window.viewClose = viewClose; window.tutSkip = tutSkip;
