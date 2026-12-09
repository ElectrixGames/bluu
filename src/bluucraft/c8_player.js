/* ============================================================
   PLAYER: movement, mining, placing, using blocks, fighting, the hand you see on screen
   ============================================================ */
const KEYS = {};
const INPUT = { mx: 0, my: 0, left: false, right: false, rightPressed: false, leftPressed: false, wheel: 0, lastSpace: 0, touch: { jx: 0, jy: 0 } };
const STATS = { mined: 0, placed: 0, mobs: 0, boss: 0, deaths: 0 };
const REACH = 6;
function newPlayer(x, y, z) { return { x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, w: 0.6, h: 1.8, onGround: false, hp: 20, food: 20, sat: 5, exh: 0, air: 10, xp: 0, lvl: 0, alive: true, fly: false, sprint: false, hurtT: 0, fallY: y, regen: 0, starve: 0, lavaT: 0, cactusT: 0, portalT: 0, portalCd: 0, eat: 0, swing: 0, walk: 0, bob: 0, fov: 0, inLiquid: 0, headLiquid: 0, drownT: 0, attackCd: 0 }; }
const P_ = {
  tick(dt) {
    const p = G.p, dim = G.dim, creative = G.creative;
    if (!p.alive) return;
    p.hurtT = Math.max(0, p.hurtT - dt); p.attackCd = Math.max(0, p.attackCd - dt); p.portalCd = Math.max(0, p.portalCd - dt);
    // movement input (keyboard or the touch joystick)
    let f = 0, s = 0;
    if (UI.open) { /* no movement while a screen is open */ }
    else { if (KEYS.KeyW || KEYS.ArrowUp) f += 1; if (KEYS.KeyS || KEYS.ArrowDown) f -= 1; if (KEYS.KeyA || KEYS.ArrowLeft) s -= 1; if (KEYS.KeyD || KEYS.ArrowRight) s += 1; f += -INPUT.touch.jy; s += INPUT.touch.jx; }
    const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
    p.sprint = (KEYS.ShiftLeft || KEYS.ShiftRight || INPUT.touch.sprint) && f > 0.3 && (p.food > 6 || creative) && !UI.open;
    const liq = inLiquid(dim, p); p.inLiquid = liq;
    const head = dim.get(Math.floor(p.x), Math.floor(p.y + 1.62), Math.floor(p.z)); p.headLiquid = BLOCKS[head].kind === 'liquid' ? head : 0;
    const onAsh = dim.get(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z)) === B.ashsand;
    let speed = p.fly ? (p.sprint ? 21 : 10.9) : p.sprint ? 5.6 : 4.3;
    if (liq) speed *= liq === B.lava ? 0.35 : 0.5; if (onAsh && !p.fly) speed *= 0.45;
    const web = dim.get(Math.floor(p.x), Math.floor(p.y + 0.4), Math.floor(p.z)) === B.cobweb || dim.get(Math.floor(p.x), Math.floor(p.y + 1.4), Math.floor(p.z)) === B.cobweb;
    if (web && !p.fly) { speed *= 0.18; p.vy = Math.max(-1.2, Math.min(1.5, p.vy)); }
    const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
    const wx = (-sy * f + cy * s) * speed, wz = (-cy * f - sy * s) * speed;
    const acc = p.fly ? 6 : p.onGround ? 14 : liq ? 6 : 2.5;
    p.vx += (wx - p.vx) * Math.min(1, dt * acc); p.vz += (wz - p.vz) * Math.min(1, dt * acc);
    const jump = !UI.open && (KEYS.Space || INPUT.touch.jump);
    const down = !UI.open && (KEYS.KeyC || KEYS.ControlLeft || INPUT.touch.down);
    if (p.fly) {
      p.vy += (((jump ? 1 : 0) - (down ? 1 : 0)) * 9 - p.vy) * Math.min(1, dt * 8);
    } else if (liq) {
      p.vy -= GRAV * 0.25 * dt; p.vy *= 1 - dt * 2.5;
      if (jump) p.vy = Math.min(p.vy + 30 * dt, 3.2);
      if ((p.hitX || p.hitZ) && jump) p.vy = 5;
    } else {
      p.vy -= GRAV * dt; p.vy = Math.max(p.vy, -78);
      if (jump && p.onGround) { p.vy = 8.9; if (p.sprint) { p.vx += -sy * 2; p.vz += -cy * 2; } p.exh += p.sprint ? 0.2 : 0.05; AUD.step(dim, p, true); }
    }
    const wasGround = p.onGround, oy = p.y;
    moveBox(dim, p, p.vx * dt, p.vy * dt, p.vz * dt);
    p.hitX = p.hitX; p.hitZ = p.hitZ;
    // falling damage
    if (!p.onGround && wasGround) p.fallY = p.y;
    if (p.vy > 0 || liq || p.fly) p.fallY = p.y;
    if (p.onGround && !wasGround) { const fall = p.fallY - p.y; if (fall > 3.4 && !creative) { G.damage(Math.ceil(fall - 3), 'fell'); AUD.thud(); } if (fall > 1) AUD.step(dim, p, true); p.fallY = p.y; if (p.fly && !creative) p.fly = false; }
    if (p.onGround && p.fly && creative && !jump) p.fly = false;
    // footsteps and view bob
    const hs = Math.hypot(p.vx, p.vz);
    if (p.onGround && hs > 0.5) { p.walk += hs * dt; if (p.walk > (p.sprint ? 1.9 : 1.6)) { p.walk = 0; AUD.step(dim, p); } p.bob += hs * dt * 1.9; }
    p.fov += ((p.sprint ? 1 : 0) - p.fov) * Math.min(1, dt * 6);
    if (creative) { p.hp = 20; p.food = 20; p.air = 10; }
    else this.survival(dt, dim, p, liq, hs);
    // portals
    const at = dim.get(Math.floor(p.x), Math.floor(p.y + 0.5), Math.floor(p.z)), atFeet = dim.get(Math.floor(p.x), Math.floor(p.y + 0.1), Math.floor(p.z));
    if (at === B.portal_ember && p.portalCd <= 0) { p.portalT += dt; if (p.portalT > (creative ? 0.5 : 2.5)) { p.portalT = 0; G.travelEmber(); } }
    else p.portalT = Math.max(0, p.portalT - dt * 2);
    if ((atFeet === B.portal_void || at === B.portal_void) && p.portalCd <= 0) G.travelVoid();
    if (p.y < -40) { G.damage(4, 'void'); p.vy = Math.max(p.vy, -20); if (creative && p.y < -60) { p.y = CH; } }
    // using items over time (eating)
    if (INPUT.right && !UI.open) { const it = INV.held(); if (it && ITEMS[it.id] && ITEMS[it.id].food && (p.food < 20 || creative)) { p.eat += dt; if (Math.random() < dt * 8) AUD.eat(); if (p.eat > 1.6) { p.eat = 0; p.food = Math.min(20, p.food + ITEMS[it.id].food); if (ITEMS[it.id].heal) { p.hp = Math.min(20, p.hp + ITEMS[it.id].heal); FX.spark(p.x, p.y + 1.2, p.z, [1, 0.9, 0.3, 1], 14, 3, 0.1); } p.sat = Math.min(p.food, p.sat + ITEMS[it.id].food * 0.6); if (!creative) INV.useHeld(1); AUD.burp(); } } else p.eat = 0; } else p.eat = 0;
    // drawing a bow: hold right click (or hold the screen), let go to shoot
    { const it = INV.held(), bow = it && ITEMS[it.id] && ITEMS[it.id].bow;
      if (bow && INPUT.right && !UI.open && p.alive) { p.bowT = (p.bowT || 0) + dt; if (p.bowT > 0.1 && !p.bowSnd) { p.bowSnd = 1; AUD.thunk(); } }
      else if (p.bowT > 0) {
        const pw = Math.min(1, p.bowT / 0.9); p.bowT = 0; p.bowSnd = 0;
        if (bow && pw > 0.12) {
          const ai = INV.s.findIndex(s => s && s.id === I.arrow);
          if (ai >= 0 || creative) {
            const [dx, dy, dz] = lookDir(), [ex, ey, ez] = eye(), sp = 12 + 30 * pw;
            const a = ENTS.shoot('arrow', ex + dx * 0.5, ey + dy * 0.5 - 0.1, ez + dz * 0.5, dx * sp, dy * sp, dz * sp, 'player'); a.dmg = Math.round(2 + 7 * pw) + (pw >= 1 ? 2 : 0);
            if (!creative) { INV.s[ai].n--; if (!INV.s[ai].n) INV.s[ai] = null; INV.ver++; INV.wear(1); }
            AUD.swoosh(); p.swing = 0.2;
          } else toast('You need arrows to shoot the bow.');
        }
      }
    }
  },
  survival(dt, dim, p, liq, hs) {
    // hunger
    if (p.sprint && hs > 1) p.exh += dt * 0.1 * hs;
    if (p.exh >= 4) { p.exh -= 4; if (p.sat > 0) p.sat = Math.max(0, p.sat - 1); else p.food = Math.max(0, p.food - 1); }
    if (p.food >= 18 && p.hp < 20) { p.regen += dt; if (p.regen > 3) { p.regen = 0; p.hp = Math.min(20, p.hp + 1); p.exh += 3; } }
    if (p.food <= 0) { p.starve += dt; if (p.starve > 4) { p.starve = 0; if (p.hp > (G.difficulty >= 2 ? 0 : 1)) G.damage(1, 'starved'); } }
    // breath
    if (p.headLiquid === B.water) { p.air -= dt; if (p.air < 0) { p.drownT += dt; if (p.drownT > 1) { p.drownT = 0; G.damage(2, 'drowned'); } } } else p.air = Math.min(10, p.air + dt * 5);
    // lava + cactus
    if (liq === B.lava) { p.lavaT += dt; if (p.lavaT > 0.5) { p.lavaT = 0; G.damage(4, 'lava'); } } else p.lavaT = 0.4;
    let cact = false; for (const [dx, dz] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) if (dim.get(Math.floor(p.x + dx), Math.floor(p.y + 0.5), Math.floor(p.z + dz)) === B.cactus) cact = true;
    if (cact) { p.cactusT += dt; if (p.cactusT > 0.5) { p.cactusT = 0; G.damage(1, 'cactus'); } }
  },
};

/* ---------- looking at things, breaking and placing ---------- */
const MINE = { x: 0, y: 0, z: 0, id: 0, t: 0, need: 1, hit: null, mob: null, last: 0 };
function lookDir() { const p = G.p, cp = Math.cos(p.pitch); return [-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp]; }
function eye() { const p = G.p; return [p.x, p.y + 1.62, p.z]; }
function breakTime(id, held) {
  const b = BLOCKS[id]; if (b.hard < 0) return Infinity; if (G.creative) return 0.12;
  const it = held && ITEMS[held.id], right = it && it.tool && it.tool === b.tool, can = !b.tier || (it && it.tool === 'pick' && b.tool === 'pick' && it.tier >= b.tier) || (b.tool !== 'pick' && b.tier === 0);
  let speed = right ? it.speed : 1;
  if (right && held.data && held.data.ench && held.data.ench.eff) speed += held.data.ench.eff * held.data.ench.eff + 1;
  if (it && it.tool === 'sword' && b.kind === 'leaves') speed = 1.5;
  let t = b.hard * (can ? 1.5 : 5) / speed;
  if (G.p.inLiquid) t *= 5; if (!G.p.onGround && !G.p.fly) t *= 5;
  return Math.max(0.05, t);
}
function canHarvest(id, held) { const b = BLOCKS[id]; if (!b.tier) return true; const it = held && ITEMS[held.id]; return !!(it && it.tool === 'pick' && it.tier >= b.tier); }
function updateTarget() {
  const [ex, ey, ez] = eye(), [dx, dy, dz] = lookDir();
  MINE.hit = UI.open ? null : raycast(G.dim, ex, ey, ez, dx, dy, dz, REACH, false);
  // mobs in reach (they win over blocks that are further away)
  MINE.mob = null; let best = Math.min(4, MINE.hit ? MINE.hit.t : 4);
  const cands = ENTS.list.concat([...NET.rmobs.values()]);
  if (NET.on && NET.room && NET.room.pvp) for (const rp of NET.players.values()) if (rp.dim === G.dim.d && rp.ty !== -999 && !(rp.f & 1)) cands.push({ kind: 'mob', rplayer: rp, x: rp.x, y: rp.y, z: rp.z, w: 0.6, h: 1.8 });
  for (const e of cands) {
    if ((e.kind !== 'mob' || e.dead) && e.kind !== 'fireball') continue;
    const t = rayBox(ex, ey, ez, dx, dy, dz, e.x - e.w / 2 - 0.1, e.y, e.z - e.w / 2 - 0.1, e.x + e.w / 2 + 0.1, e.y + e.h, e.z + e.w / 2 + 0.1);
    if (t != null && t < best) { best = t; MINE.mob = e; }
  }
  MINE.special = null;
  for (const c of BOSS.crystals) if (c.alive) { const t = rayBox(ex, ey, ez, dx, dy, dz, c.x - 0.8, c.y - 0.8, c.z - 0.8, c.x + 0.8, c.y + 0.8, c.z + 0.8); if (t != null && t < best) { best = t; MINE.special = { crystal: c }; MINE.mob = null; } }
  if (BOSS.wyrm) for (let t = 0.5; t < Math.min(5, best); t += 0.5) if (BOSS.hitTest(ex + dx * t, ey + dy * t, ez + dz * t)) { MINE.special = { wyrm: true }; MINE.mob = null; break; }
}
function playerTickActions(dt) {
  const p = G.p, dim = G.dim; if (!p.alive || UI.open) { MINE.t = 0; return; }
  updateTarget();
  const held = INV.held();
  // attack (click) - mobs, crystals, the wyrm, fireballs
  if (INPUT.leftPressed && (MINE.mob || MINE.special)) {
    INPUT.leftPressed = false; p.swing = 0.3;
    if (p.attackCd <= 0) {
      p.attackCd = 0.45;
      const it = held && ITEMS[held.id]; let dmg = it && it.dmg ? it.dmg : 1, kb = 1;
      if (held && held.data && held.data.ench) { dmg += (held.data.ench.sharp || 0) * 1.25; kb += (held.data.ench.kb || 0) * 0.8; }
      const crit = !p.onGround && p.vy < 0 && !p.fly; if (crit) dmg *= 1.5;
      const [dx, , dz] = lookDir(), l = Math.hypot(dx, dz) || 1;
      if (MINE.special && MINE.special.crystal) { crystalBreak(MINE.special.crystal); }
      else if (MINE.special && MINE.special.wyrm) { bossHurt(Math.round(dmg * 1.5)); FX.spark(...eye().map((v, i) => v + lookDir()[i] * 3), [0.8, 0.5, 1, 1], 10, 6, 0.15); }
      else if (MINE.mob.kind === 'fireball') { const [ldx, ldy, ldz] = lookDir(); MINE.mob.vx = ldx * 16; MINE.mob.vy = ldy * 16; MINE.mob.vz = ldz * 16; MINE.mob.owner = 'player'; AUD.swoosh(); }
      else if (MINE.mob.rplayer) { NET.send({ t: 'hurt', to: MINE.mob.rplayer.id, dmg: Math.round(dmg), src: NET.name, kx: dx / l * kb, kz: dz / l * kb, ky: 4, pvp: true }); AUD.hurt(); }
      else if (MINE.mob.remote) { NET.send({ t: 'hitMob', to: MINE.mob.owner, nid: MINE.mob.nid, dmg, kx: dx / l, kz: dz / l, kb }); MINE.mob.hurt = 0.45; AUD.mob(MOB[MINE.mob.type].sound, 'hurt', MINE.mob); if (crit) FX.spark(MINE.mob.x, MINE.mob.y + MINE.mob.h * 0.7, MINE.mob.z, [1, 1, 0.6, 1], 10, 5, 0.12); if (held && it && it.dur) INV.wear(it.tool === 'sword' ? 1 : 2); }
      else if (hurtMob(MINE.mob, dmg, dx / l, dz / l, kb, true)) { if (crit) FX.spark(MINE.mob.x, MINE.mob.y + MINE.mob.h * 0.7, MINE.mob.z, [1, 1, 0.6, 1], 10, 5, 0.12); p.exh += 0.1; if (held && it && it.dur) INV.wear(it.tool === 'sword' ? 1 : 2); }
      AUD.swoosh();
    }
    return;
  }
  INPUT.leftPressed = false;
  // mining (hold)
  const h = MINE.hit;
  if (INPUT.left && h && !MINE.mob) {
    if (h.x !== MINE.x || h.y !== MINE.y || h.z !== MINE.z || h.id !== MINE.id) { MINE.x = h.x; MINE.y = h.y; MINE.z = h.z; MINE.id = h.id; MINE.t = 0; MINE.need = breakTime(h.id, held); }
    if (G.creative && performance.now() - MINE.last < 200) return;
    MINE.t += dt; p.swing = Math.max(p.swing, 0.15);
    if (Math.random() < dt * 6) { FX.debris(h.x, h.y, h.z, h.id, 1); AUD.hit(h.id); }
    if (MINE.t >= MINE.need) { breakBlock(h.x, h.y, h.z, h.id, held); MINE.t = 0; MINE.last = performance.now(); }
  } else MINE.t = 0;
  // right click: use a block, place a block, or use an item
  if (INPUT.rightPressed) { INPUT.rightPressed = false; useOrPlace(held); }
}
function breakBlock(x, y, z, id, held) {
  const dim = G.dim, b = BLOCKS[id];
  if (b.hard < 0 && !G.creative) return;
  if (id === B.bedrock && !G.creative) return;
  breakBlockData(dim, x, y, z, id);
  G.setBlock(dim, x, y, z, 0);
  // water flows into the hole from the side (simple)
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) if (dim.get(x + d[0], y + d[1], z + d[2]) === B.water && dim.d === DIM_OVER) { G.setBlock(dim, x, y, z, B.water); break; }
  FX.debris(x, y, z, id, 18); AUD.brk(id); STATS.mined++; NET.sendFx({ k: 'break', x, y, z, id });
  G.p.exh += 0.005; G.p.swing = 0.25;
  if (G.creative) return;
  if (canHarvest(id, held)) {
    let drop = b.drop, n = 1;
    if (id === B.gravel && Math.random() < 0.15) drop = I.flint;
    if (b.count) n = b.count[0] + Math.floor(Math.random() * (b.count[1] - b.count[0] + 1));
    if (id === B.tallgrass && Math.random() < 0.12) ENTS.dropItem(x + 0.5, y + 0.3, z + 0.5, I.wheat, 1);
    if ((id === B.leaves_oak) && Math.random() < 0.06) ENTS.dropItem(x + 0.5, y + 0.5, z + 0.5, I.apple, 1);
    if ((id === B.leaves_oak || id === B.leaves_birch || id === B.leaves_spruce) && Math.random() < 0.08) ENTS.dropItem(x + 0.5, y + 0.5, z + 0.5, I.stick, 1);
    if (drop) ENTS.dropItem(x + 0.5, y + 0.3, z + 0.5, drop, n);
    if (b.xp) ENTS.xp(x + 0.5, y + 0.5, z + 0.5, b.xp + Math.floor(Math.random() * 2));
    if (id === B.ore_gold || id === B.ore_iron) ENTS.xp(x + 0.5, y + 0.5, z + 0.5, 1);
  }
  if (held && ITEMS[held.id] && ITEMS[held.id].dur && b.hard > 0) INV.wear(ITEMS[held.id].tool === 'sword' ? 2 : 1);
}
function useOrPlace(held) {
  const p = G.p, dim = G.dim, h = MINE.hit;
  p.swing = 0.25;
  if (h) {
    const id = h.id, b = BLOCKS[id], m = dim.metaAt(h.x, h.y, h.z) || {};
    const sneaking = KEYS.ShiftLeft && held;
    if (!sneaking) {
      if (b.use === 'craft') return UI.openCraft(3);
      if (b.use === 'furnace') return UI.openFurnace(h.x, h.y, h.z);
      if (b.use === 'chest') return UI.openChest(h.x, h.y, h.z);
      if (b.use === 'enchant') return UI.openEnchant();
      if (b.use === 'lever') { m.on = !m.on; dim.setMeta(h.x, h.y, h.z, m); dim.touch(h.x, h.y, h.z); CIRCUIT.dirty = true; AUD.click(m.on ? 1 : 0.8); return; }
      if (b.use === 'button') { if (!m.on) { m.on = true; m.t = 1; dim.setMeta(h.x, h.y, h.z, m); dim.touch(h.x, h.y, h.z); CIRCUIT.dirty = true; AUD.click(1); } return; }
      if (id === B.noteblock && !(held && held.id === B.noteblock)) { m.pitch = ((m.pitch || 0) + 1) % 25; dim.setMeta(h.x, h.y, h.z, m); CIRCUIT.play(dim, h.x, h.y, h.z, m); return; }
    }
    if (held && held.id === I.striker) {
      INV.wear(1); AUD.strike();
      if (id === B.tnt) { G.setBlock(dim, h.x, h.y, h.z, 0); ENTS.tnt(h.x, h.y, h.z); return; }
      if (id === B.obsidian || dim.get(h.px, h.py, h.pz) === 0) { if (PORTAL.light(dim, h.px, h.py, h.pz)) return; }
      FX.spark(h.px + 0.5, h.py + 0.2, h.pz + 0.5, [1, 0.8, 0.3, 1], 8, 3, 0.1); return;
    }
    if (held && held.id === I.bonemeal && (id === B.grass || id === B.wheat_crop)) {
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const gx = h.x + dx, gz = h.z + dz; for (let gy = h.y - 1; gy <= h.y + 1; gy++) if (dim.get(gx, gy, gz) === B.grass && dim.get(gx, gy + 1, gz) === 0 && Math.random() < 0.45) G.setBlock(dim, gx, gy + 1, gz, Math.random() < 0.15 ? (Math.random() < 0.5 ? B.flower_red : B.flower_yellow) : Math.random() < 0.12 ? B.wheat_crop : B.tallgrass); }
      FX.spark(h.x + 0.5, h.y + 1.2, h.z + 0.5, [0.5, 1, 0.4, 1], 14, 3, 0.1); AUD.place(B.grass); if (!G.creative) INV.useHeld(1); return;
    }
    if (held && held.id === I.void_eye && id === B.rift_frame) { G.setBlock(dim, h.x, h.y, h.z, B.rift_frame_eye); if (!G.creative) INV.useHeld(1); AUD.portalOpen(); FX.spark(h.x + 0.5, h.y + 1.1, h.z + 0.5, [0.4, 1, 0.8, 1], 14, 3, 0.15); PORTAL.checkRift(dim, h.x, h.y, h.z); return; }
  }
  if (!held) return;
  // place a block
  const pid = held.id < 256 ? held.id : (ITEMS[held.id] && ITEMS[held.id].place);
  if (!pid || !h) return;
  let x = h.px, y = h.py, z = h.pz;
  const cur = dim.get(h.x, h.y, h.z); if (BLOCKS[cur].replace) { x = h.x; y = h.y; z = h.z; }
  const there = dim.get(x, y, z); if (there && !BLOCKS[there].replace && BLOCKS[there].kind !== 'liquid') return;
  if (y < 0 || y >= CH) return;
  const nb = BLOCKS[pid];
  // things that need ground below them
  if (['cross', 'flat', 'plate', 'torch', 'cactus'].includes(nb.kind) || pid === B.sparkdust) { const below = dim.get(x, y - 1, z); if (!isSolid(below) || !OPQ[below] && below !== B.cactus) { if (!(pid === B.cactus && below === B.sand)) return; } if (pid === B.cactus && below !== B.sand && below !== B.cactus) return; if (nb.kind === 'cross' && ![B.grass, B.dirt, B.snowgrass, B.sand].includes(below) && pid !== B.snow_layer) return; }
  if (nb.solid && nb.kind !== 'cross') {
    const hw = p.w / 2; if (x + 1 > p.x - hw && x < p.x + hw && y + 1 > p.y && y < p.y + p.h && z + 1 > p.z - hw && z < p.z + hw) return;
    for (const e of ENTS.list) if (e.kind === 'mob' && !e.dead && x + 1 > e.x - e.w / 2 && x < e.x + e.w / 2 && y + 1 > e.y && y < e.y + e.h && z + 1 > e.z - e.w / 2 && z < e.z + e.w / 2) return;
  }
  const meta = {};
  const [ldx, ldy, ldz] = lookDir();
  if (nb.facing) meta.f = Math.abs(ldx) > Math.abs(ldz) ? (ldx > 0 ? 1 : 0) : (ldz > 0 ? 5 : 4);
  if (nb.facing6) { const ax = Math.abs(ldx), ay = Math.abs(ldy), az = Math.abs(ldz); meta.f = ay > ax && ay > az ? (ldy > 0 ? 3 : 2) : ax > az ? (ldx > 0 ? 1 : 0) : (ldz > 0 ? 5 : 4); }
  if (nb.kind === 'lever' || nb.kind === 'button') { meta.face = h.face < 0 ? 2 : h.face; if (x === h.x && y === h.y && z === h.z) meta.face = 2; const d = FACE_DIR[meta.face]; if (!isSolid(dim.get(x - d[0], y - d[1], z - d[2]))) return; }
  if (pid === B.noteblock) meta.pitch = 0;
  if (Object.keys(meta).length) dim.setMeta(x, y, z, meta);
  if (pid === B.chest) meta.items = new Array(27).fill(null);
  if (pid === B.furnace) meta.slots = [null, null, null];
  G.setBlock(dim, x, y, z, pid);
  if (pid === B.water && dim.d === DIM_EMBER) { G.setBlock(dim, x, y, z, 0); FX.puff(x + 0.5, y + 0.5, z + 0.5, 8, [1, 1, 1, 0.7], 1); AUD.hiss(); }
  AUD.place(pid); STATS.placed++;
  if (!G.creative) INV.useHeld(1);
}

/* ---------- the hand / held item on screen ---------- */
const HAND = { cache: {} };
// extrude an item picture into little boxes so tools look 3D in your hand
function itemVoxels(id) {
  if (HAND.cache[id]) return HAND.cache[id];
  const it = ITEMS[id], px = TEX.iconPx[it.icon], out = [];
  if (px) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4; if (px[i + 3] > 100) out.push([x, 15 - y, px[i] / 255, px[i + 1] / 255, px[i + 2] / 255]); }
  return HAND.cache[id] = out;
}
function drawHand(bt) {
  const p = G.p, held = INV.held(), t = G.time;
  const bob = Math.sin(p.bob * 2) * 0.04 * (p.onGround ? 1 : 0), bob2 = Math.abs(Math.cos(p.bob * 2)) * 0.03;
  const sw = p.swing > 0 ? Math.sin((1 - p.swing / 0.3) * Math.PI) : 0, eat = p.eat > 0 ? Math.sin(p.eat * 18) * 0.03 : 0;
  const L = G.lightCached(p.x, p.y + 1.6, p.z);
  const glint = held && held.data && held.data.ench && Object.keys(held.data.ench).length ? 0.35 + Math.sin(t * 4) * 0.2 : 0;
  const tint = (c) => glint ? [c[0] * (1 - glint) + 0.75 * glint, c[1] * (1 - glint) + 0.35 * glint, c[2] * (1 - glint) + glint] : c;
  const base = MAT.chain(MAT.t(0.56 + bob, -0.52 - bob2 - sw * 0.15 + eat - (p.eat > 0 ? -0.15 : 0), -0.85 + sw * 0.25), MAT.rx(-sw * 0.9 + (p.eat > 0 ? 0.4 : 0)), MAT.ry(-sw * 0.4 + (p.eat > 0 ? 0.5 : 0)));
  if (!held) {
    const arm = MAT.chain(base, MAT.t(0.12, -0.12, 0.05), MAT.rx(0.35), MAT.ry(-0.32), MAT.rz(0.12));
    bt.box(arm, -0.085, -0.085, -0.62, 0.085, 0.085, 0.02, [0.86, 0.66, 0.52], L);
    bt.box(arm, -0.095, -0.095, -0.06, 0.095, 0.095, 0.2, [0.18, 0.42, 0.9], L);
    return;
  }
  if (held.id < 256 && !['cross', 'torch', 'flat', 'lever', 'button'].includes(BLOCKS[held.id].kind)) {
    const tiles = [0, 1, 2, 3, 4, 5].map(f => faceTex(held.id, f, 4));
    bt.box(MAT.chain(base, MAT.t(0.02, 0.02, 0), MAT.ry(0.75), MAT.rx(0.12)), -0.15, -0.15, -0.15, 0.15, 0.15, 0.15, [1, 1, 1], L, tiles);
    return;
  }
  const vox = held.id < 256 ? null : itemVoxels(held.id);
  const s = 0.034, isTool = ITEMS[held.id] && ITEMS[held.id].tool;
  // hold the picture at an angle so you see its face, handle in your hand, tip up and forward
  const m = MAT.chain(base, MAT.t(-0.02, -0.06, 0.02), MAT.ry(0.38), MAT.rz(isTool ? 0.25 : 0.05), MAT.t(-3 * s, -3 * s, 0));
  if (vox) for (const v of vox) bt.box(m, v[0] * s, v[1] * s, -s / 2, (v[0] + 1) * s, (v[1] + 1) * s, s / 2, tint([v[2], v[3], v[4]]), L);
  else { const tile = faceTex(held.id, 4, 4); bt.box(m, 0, 0, -0.01, 16 * s, 16 * s, 0.01, [1, 1, 1], L, tile); }
}
