/* ============================================================
   MENUS, INPUT AND THE MAIN LOOP
   ============================================================ */
const TOUCH = { on: false, look: null, joy: null, hold: null };
function showScreen(id) { for (const s of ['title', 'worlds', 'mp', 'pause', 'settings', 'help', 'death', 'loading']) $(s).classList.toggle('on', s === id); }
function startGame() {
  G.running = true; G.title = false; G.paused = false;
  showScreen(null); $('hud').classList.add('on'); $('touch').classList.toggle('on', TOUCH.on);
  INV.ver++; HUD.ver = -1; HUD.last = {};
  $('loading').classList.add('on'); $('loadBar').style.width = '0%';
  G.lockPointer();
  if (!localStorage.getItem('bc.helped')) { localStorage.setItem('bc.helped', '1'); setTimeout(() => toast('Tip: press Esc → Controls to see how to play. Punch a tree to start!', 7), 1500); }
}
function quitToTitle(noSave) {
  if (!noSave) G.save(); if (NET.on) NET.leave(); G.running = false; G.title = true; UI.close(); CHAT.hide(); playerList(false); TAGS.clear(); G.paused = false;
  for (const c of G.dim.chunks.values()) GL.freeChunk(c);
  if (BOSS.wyrm) BOSS.leave();
  $('hud').classList.remove('on'); $('touch').classList.remove('on'); document.exitPointerLock && document.exitPointerLock();
  TITLE.start(); showScreen('title');
}
function fillWorlds() {
  const l = G.list();
  $('wlist').innerHTML = l.length ? l.map(w => '<div class="witem"><div class="g"><b>' + esc(w.name) + '</b><span>' + (w.mode === 'creative' ? 'Creative' : 'Survival') + ' · seed ' + w.seed + ' · ' + new Date(w.played).toLocaleDateString() + '</span></div><button class="btn small primary" data-play="' + w.id + '">Play</button><button class="btn small" data-del="' + w.id + '">🗑</button></div>').join('') : '<div class="dim" style="padding:10px">No worlds yet. Create one below!</div>';
}
$('bPlay').onclick = () => { AUD.init(); fillWorlds(); showScreen('worlds'); };
$('bSettings').onclick = () => { AUD.init(); SETUI.open('title'); };
$('wBack').onclick = () => showScreen('title');
const segPick = (id) => $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
segPick('nwMode'); segPick('nwDiff');
$('nwGo').onclick = () => {
  AUD.init();
  const mode = $('nwMode').querySelector('.on').dataset.v, diff = +$('nwDiff').querySelector('.on').dataset.v;
  TITLE.stop(); G.p = null; G.newWorld({ name: $('nwName').value.trim() || 'New World', seed: $('nwSeed').value, mode, difficulty: diff }); startGame();
};
$('wlist').addEventListener('click', (e) => {
  const p = e.target.closest('[data-play]'), d = e.target.closest('[data-del]');
  if (p) { AUD.init(); TITLE.stop(); G.p = null; if (G.load(p.dataset.play)) startGame(); }
  if (d) { if (!confirm('Delete this world forever?')) return; const l = G.list().filter(w => w.id !== d.dataset.del); G.setList(l); localStorage.removeItem('bc.w.' + d.dataset.del); fillWorlds(); }
});
$('pResume').onclick = () => { G.paused = false; showScreen(null); G.lockPointer(); };
$('bMulti').onclick = () => { AUD.init(); UI_MP.open(); };
$('mpBack').onclick = () => showScreen('title');
$('mpJoin').onclick = () => { const c = $('mpCode').value.trim().toUpperCase(); if (!/^[A-Z]{4}-\d{2}$/.test(c)) { $('mpStatus').textContent = 'Codes look like ABCD-12.'; return; } $('mpStatus').textContent = 'Joining ' + c + '…'; NET.isHost = false; NET.join(c); };
$('mpCode').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.code === 'Enter') $('mpJoin').click(); });
$('mpPublic').addEventListener('click', (e) => { const b = e.target.closest('[data-join]'); if (!b) return; $('mpStatus').textContent = 'Joining…'; NET.isHost = false; NET.join(b.dataset.join); });
let hostPvp = false;
$('pHost').onclick = () => { if (G.world.mp) return; if (NET.on && NET.isHost) { $('hostBox').style.display = $('hostBox').style.display === 'none' ? 'block' : 'none'; return; } $('hostBox').style.display = 'block'; $('hostStart').style.display = 'block'; $('hostCode').textContent = ''; };
$('hostPvp').onclick = () => { hostPvp = !hostPvp; $('hostPvp').textContent = hostPvp ? 'On' : 'Off'; if (NET.on && NET.isHost) NET.send({ t: 'pvp', on: hostPvp }); };
$('hostGo').onclick = () => { $('hostCode').textContent = '…'; NET.isHost = true; NET.host(hostPvp); };
$('pSettings').onclick = () => SETUI.open('pause');
$('pHelp').onclick = () => showScreen('help');
$('hDone').onclick = () => showScreen(G.running ? 'pause' : 'title');
$('pMode').onclick = () => { G.world.mode = G.creative ? 'survival' : 'creative'; G.creative = !G.creative; if (!G.creative) G.p.fly = false; $('pMode').textContent = G.creative ? 'Switch to Survival' : 'Switch to Creative'; toast(G.creative ? 'Creative mode: fly with double-tap Space' : 'Survival mode'); INV.ver++; };
$('pQuit').onclick = () => quitToTitle();
$('dRespawn').onclick = () => G.respawn();
$('dTitle').onclick = () => { G.respawn(); quitToTitle(); };
$('mpBadge').addEventListener('click', () => CHAT.show());
function pause() {
  if (!G.running || G.paused || UI.open || !G.p.alive || CHAT.open) return; G.paused = true;
  $('pMode').textContent = G.creative ? 'Switch to Survival' : 'Switch to Creative';
  const joined = !!G.world.mp, hosting = NET.on && NET.isHost;
  $('pMode').style.display = joined ? 'none' : ''; $('pHost').style.display = joined ? 'none' : '';
  $('pHost').textContent = hosting ? '🌐 Sharing: ' + (NET.room && NET.room.code || '') : '🌐 Open to friends';
  $('hostBox').style.display = hosting ? 'block' : 'none'; if (hosting) { $('hostStart').style.display = 'none'; $('hostCode').textContent = NET.room.code; }
  $('pQuit').textContent = joined ? 'Leave world' : hosting ? 'Stop sharing and quit' : 'Save and quit';
  showScreen('pause'); G.save();
}
const SETUI = {
  from: 'title',
  open(from) {
    this.from = from;
    const s = SET; $('sRd').value = s.rd; $('sFov').value = s.fov; $('sSens').value = s.sens; $('sMusic').value = s.music; $('sSfx').value = s.sfx; $('sRes').value = Math.round(s.res * 100);
    this.labels(); showScreen('settings');
  },
  labels() { $('sRdV').textContent = SET.rd; $('sFovV').textContent = SET.fov; $('sSensV').textContent = SET.sens; $('sClouds').textContent = 'Clouds: ' + (SET.clouds ? 'on' : 'off'); $('sBob').textContent = 'View bobbing: ' + (SET.bob ? 'on' : 'off'); },
};
for (const [id, key, f] of [['sRd', 'rd', Number], ['sFov', 'fov', Number], ['sSens', 'sens', Number], ['sMusic', 'music', Number], ['sSfx', 'sfx', Number], ['sRes', 'res', v => v / 100]]) $(id).oninput = () => { SET[key] = f($(id).value); SETUI.labels(); AUD.setVol(); if (key === 'res') GL.resize(); saveSet(); };
$('sClouds').onclick = () => { SET.clouds = !SET.clouds; SETUI.labels(); saveSet(); };
$('sBob').onclick = () => { SET.bob = !SET.bob; SETUI.labels(); saveSet(); };
$('sDone').onclick = () => showScreen(SETUI.from === 'pause' ? 'pause' : 'title');

/* ---------- keyboard and mouse ---------- */
addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (!G.running) return;
  if (e.code === 'F3') { e.preventDefault(); G.debug = !G.debug; $('debug').style.display = G.debug ? 'block' : 'none'; return; }
  if (e.code === 'KeyE') { if (UI.open) UI.close(); else if (!G.paused && G.p.alive) UI.openInventory(); return; }
  if (e.code === 'Escape') { if (UI.open) { UI.close(); return; } return; }
  if (UI.open || G.paused || CHAT.open) return;
  if ((e.code === 'KeyT' || e.code === 'Enter' || e.code === 'Slash') && NET.on) { e.preventDefault(); CHAT.show(); return; }
  if (e.code === 'Tab') { e.preventDefault(); playerList(true); return; }
  KEYS[e.code] = true;
  if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= 9) { INV.sel = n - 1; INV.ver++; } }
  if (e.code === 'KeyQ') INV.drop(e.ctrlKey);
  if (e.code === 'Space') { e.preventDefault(); const now = performance.now(); if (!e.repeat && G.creative && now - INPUT.lastSpace < 300) { G.p.fly = !G.p.fly; G.p.vy = 0; } if (!e.repeat) INPUT.lastSpace = now; }
  if (e.code === 'ControlLeft' || e.code === 'Tab') e.preventDefault();
});
addEventListener('keyup', (e) => { KEYS[e.code] = false; if (e.code === 'Tab') playerList(false); });
const glc = $('gl');
glc.addEventListener('mousedown', (e) => {
  AUD.init();
  if (!G.running || G.paused || UI.open) return;
  if (document.pointerLockElement !== glc && !TOUCH.on) { G.lockPointer(); return; }
  if (e.button === 0) { INPUT.left = true; INPUT.leftPressed = true; }
  if (e.button === 2) { INPUT.right = true; INPUT.rightPressed = true; }
});
addEventListener('mouseup', (e) => { if (e.button === 0) INPUT.left = false; if (e.button === 2) INPUT.right = false; });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== glc || !G.running || G.paused || UI.open) return;
  const k = 0.0022 * SET.sens / 100; G.p.yaw -= e.movementX * k; G.p.pitch = clamp(G.p.pitch - e.movementY * k, -1.55, 1.55);
});
addEventListener('wheel', (e) => { if (!G.running || UI.open || G.paused) return; INV.sel = (INV.sel + (e.deltaY > 0 ? 1 : -1) + 9) % 9; INV.ver++; }, { passive: true });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.running && !UI.open && !G.paused && G.p.alive && !TOUCH.on) pause(); });
addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = false; INPUT.left = INPUT.right = false; });
addEventListener('beforeunload', () => { if (G.running) G.save(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.running) G.save(); });

/* ---------- touch controls ---------- */
if ('ontouchstart' in window || navigator.maxTouchPoints > 0) TOUCH.on = matchMedia('(pointer:coarse)').matches;
const joy = $('joy');
joy.addEventListener('touchstart', (e) => { e.preventDefault(); TOUCH.joy = e.changedTouches[0].identifier; }, { passive: false });
glc.addEventListener('touchstart', (e) => {
  e.preventDefault(); AUD.init(); if (!G.running || UI.open || G.paused) return;
  for (const t of e.changedTouches) if (TOUCH.look == null) { TOUCH.look = { id: t.identifier, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, t: performance.now(), moved: false }; { const hi = INV.held(); if (hi && ITEMS[hi.id] && ITEMS[hi.id].bow) { TOUCH.look.bow = true; INPUT.right = true; continue; } } TOUCH.hold = setTimeout(() => { if (TOUCH.look && !TOUCH.look.moved) { INPUT.left = true; INPUT.leftPressed = true; TOUCH.look.mining = true; } }, 280); }
}, { passive: false });
addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === TOUCH.joy) { const r = joy.getBoundingClientRect(), dx = (t.clientX - r.left - r.width / 2) / (r.width / 2), dy = (t.clientY - r.top - r.height / 2) / (r.height / 2), l = Math.max(1, Math.hypot(dx, dy)); INPUT.touch.jx = dx / l; INPUT.touch.jy = dy / l; joy.firstElementChild.style.transform = 'translate(' + (dx / l * 36) + 'px,' + (dy / l * 36) + 'px)'; }
    if (TOUCH.look && t.identifier === TOUCH.look.id && G.running) { const dx = t.clientX - TOUCH.look.x, dy = t.clientY - TOUCH.look.y; TOUCH.look.x = t.clientX; TOUCH.look.y = t.clientY; if (Math.hypot(t.clientX - TOUCH.look.sx, t.clientY - TOUCH.look.sy) > 12) TOUCH.look.moved = true; const k = 0.006 * SET.sens / 100; G.p.yaw -= dx * k; G.p.pitch = clamp(G.p.pitch - dy * k, -1.55, 1.55); }
  }
}, { passive: false });
const touchEnd = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === TOUCH.joy) { TOUCH.joy = null; INPUT.touch.jx = INPUT.touch.jy = 0; joy.firstElementChild.style.transform = ''; }
    if (TOUCH.look && t.identifier === TOUCH.look.id) { clearTimeout(TOUCH.hold); const L = TOUCH.look; if (L.bow) { INPUT.right = false; TOUCH.look = null; continue; } if (!L.moved && !L.mining && performance.now() - L.t < 280) { if (MINE.mob || MINE.special) INPUT.leftPressed = true; else { INPUT.rightPressed = true; INPUT.right = true; setTimeout(() => INPUT.right = false, 60); } } INPUT.left = false; TOUCH.look = null; }
  }
};
addEventListener('touchend', touchEnd); addEventListener('touchcancel', touchEnd);
const holdBtn = (id, key) => { const el = $(id); el.addEventListener('touchstart', (e) => { e.preventDefault(); INPUT.touch[key] = true; el.classList.add('on'); if (key === 'jump') { const now = performance.now(); if (G.creative && now - INPUT.lastSpace < 300) { G.p.fly = !G.p.fly; G.p.vy = 0; } INPUT.lastSpace = now; } }, { passive: false }); el.addEventListener('touchend', (e) => { e.preventDefault(); INPUT.touch[key] = false; el.classList.remove('on'); }, { passive: false }); };
holdBtn('tJump', 'jump'); holdBtn('tDown', 'down');
$('tSprint').addEventListener('touchstart', (e) => { e.preventDefault(); INPUT.touch.sprint = !INPUT.touch.sprint; $('tSprint').classList.toggle('on', INPUT.touch.sprint); }, { passive: false });
$('tInv').addEventListener('touchstart', (e) => { e.preventDefault(); if (UI.open) UI.close(); else UI.openInventory(); }, { passive: false });
$('tDrop').addEventListener('touchstart', (e) => { e.preventDefault(); INV.drop(false); }, { passive: false });
$('tPause').addEventListener('touchstart', (e) => { e.preventDefault(); pause(); }, { passive: false });
$('inv').addEventListener('touchstart', (e) => { const s = e.target.closest('.slot,[data-act],[data-tab],[data-recipe],[data-ench]'); if (!s) { if (e.target.id === 'inv') UI.close(); return; } e.preventDefault(); s.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: e.touches[0].clientX, clientY: e.touches[0].clientY })); }, { passive: false });

/* ---------- the title screen: a slowly turning view of a world ---------- */
const TITLE = {
  on: false, a: 0,
  start() {
    this.on = true;
    G.world = { id: '_title', seed: 4242, mode: 'creative', difficulty: 0, portals: {} }; G.dims = []; G.dim = null; G.p = null;
    G.enter(DIM_OVER, null); G.time = 200; G.weather.level = 0; G.weather.rain = false;
    const s = G.world.spawn; this.x = s.x; this.z = s.z; this.y = s.y + 14;
  },
  stop() { this.on = false; if (G.dim) for (const c of G.dim.chunks.values()) GL.freeChunk(c); },
  frame(dt) { this.a += dt * 0.05; G.p.x = this.x; G.p.z = this.z; G.p.y = this.y - 14; streamChunks(14); render(dt, { x: this.x, y: this.y, z: this.z, yaw: this.a, pitch: -0.28 }); FX.update(dt); },
};

/* ---------- main loop ---------- */
let lastT = performance.now(), fpsN = 0, fpsT = 0;
function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
  fpsN++; fpsT += dt; if (fpsT > 0.5) { G.fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0; }
  try {
    if (TITLE.on) TITLE.frame(dt);
    else if (G.running && G.paused && NET.on) { streamChunks(9); gameTick(dt); render(dt); HUD.update(); }
    else if (G.running) {
      streamChunks(G.loadingLeft > 20 ? 20 : 9);
      if ($('loading').classList.contains('on')) { const total = (SET.rd * 2 + 1) ** 2; $('loadBar').style.width = Math.round((1 - G.loadingLeft / total) * 100) + '%'; if (G.loadingLeft < total * 0.3) { $('loading').classList.remove('on'); } }
      else gameTick(dt);
      const env = window.__noRender ? environment() : render(dt);
      HUD.update();
      if (G.debug) $('debug').textContent = debugText(env);
    }
  } catch (err) { console.error(err); }
  requestAnimationFrame(loop);
}
function boot() {
  buildAtlas();
  if (!GL.init($('gl'))) { document.body.innerHTML = '<div style="padding:40px;font-family:Inter;color:#fff">Sorry, your browser does not support WebGL2, which Bluucraft needs.</div>'; return; }
  HUD.init(); Bluu.init();
  TITLE.start();
  requestAnimationFrame(loop);
}
boot();
</script>
</body>
</html>
