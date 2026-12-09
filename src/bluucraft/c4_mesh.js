/* ============================================================
   LIGHT + MESHING: sky light and block light spread with a flood fill, then faces with ambient occlusion
   ============================================================ */
const RW = 48, RA = RW * RW;              // region = this chunk plus a full chunk border on every side
const RB = new Uint8Array(RA * CH), RS = new Uint8Array(RA * CH), RL = new Uint8Array(RA * CH);
const QUEUE = new Int32Array(1 << 21);
const VSTRIDE = 12;
let VBUF = new Float32Array(1 << 20), IBUF = new Uint32Array(1 << 19), TVBUF = new Float32Array(1 << 18), TIBUF = new Uint32Array(1 << 17);
const ATTEN = new Uint8Array(256); for (const k of ['leaves_oak', 'leaves_birch', 'leaves_spruce']) ATTEN[B[k]] = 1; ATTEN[B.water] = 2; ATTEN[B.ice] = 2; ATTEN[B.lava] = 2;
const OPQ = new Uint8Array(256), EMIT = new Uint8Array(256);
for (const b of BLOCKS) if (b) { OPQ[b.id] = b.opaque ? 1 : 0; EMIT[b.id] = b.light || 0; }
const FACE_SHADE = [0.8, 0.8, 1.0, 0.55, 0.68, 0.68];
// corners for each face, counter-clockwise seen from outside, starting bottom-left
const FACE_V = [
  [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
];
const FACE_UV = [[0, 1], [1, 1], [1, 0], [0, 0]];
const ri = (x, y, z) => x + z * RW + y * RA;

function lightRegion(dim, cx, cz) {
  // copy the 3x3 chunks into the region buffer
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = dim.chunks.get(ckey(cx + dx, cz + dz)), ox = (dx + 1) * 16, oz = (dz + 1) * 16;
    for (let y = 0; y < CH; y++) for (let z = 0; z < 16; z++) { const rowR = ri(ox, y, oz + z), rowC = cidx(0, y, z); if (c) RB.set(c.b.subarray(rowC, rowC + 16), rowR); else RB.fill(B.stone, rowR, rowR + 16); }
  }
  const sky = dim.d !== DIM_EMBER;
  let qh = 0, qt = 0; const QM = QUEUE.length - 1;
  RL.fill(0);
  // sky light falls straight down
  for (let z = 0; z < RW; z++) for (let x = 0; x < RW; x++) {
    let cur = sky ? 15 : 0;
    for (let y = CH - 1; y >= 0; y--) { const i = ri(x, y, z), id = RB[i]; if (OPQ[id]) cur = 0; else if (ATTEN[id] && cur) cur = Math.max(0, cur - ATTEN[id]); RS[i] = cur; const e = EMIT[id]; if (e) { RL[i] = e; QUEUE[qt++ & QM] = i; } }
  }
  // block light flood fill
  while (qh < qt) {
    const i = QUEUE[qh++ & QM], v = RL[i] - 1; if (v <= 0) continue;
    const x = i % RW, z = ((i / RW) | 0) % RW, y = (i / RA) | 0;
    if (x > 0) { const n = i - 1; if (!OPQ[RB[n]] && RL[n] < v) { RL[n] = v; QUEUE[qt++ & QM] = n; } }
    if (x < RW - 1) { const n = i + 1; if (!OPQ[RB[n]] && RL[n] < v) { RL[n] = v; QUEUE[qt++ & QM] = n; } }
    if (z > 0) { const n = i - RW; if (!OPQ[RB[n]] && RL[n] < v) { RL[n] = v; QUEUE[qt++ & QM] = n; } }
    if (z < RW - 1) { const n = i + RW; if (!OPQ[RB[n]] && RL[n] < v) { RL[n] = v; QUEUE[qt++ & QM] = n; } }
    if (y > 0) { const n = i - RA; if (!OPQ[RB[n]] && RL[n] < v) { RL[n] = v; QUEUE[qt++ & QM] = n; } }
    if (y < CH - 1) { const n = i + RA; if (!OPQ[RB[n]] && RL[n] < v) { RL[n] = v; QUEUE[qt++ & QM] = n; } }
  }
  if (!sky) return;
  // sky light spreads sideways into caves and under overhangs (only seed cells next to darker air)
  qh = qt = 0;
  for (let y = 1; y < CH - 1; y++) for (let z = 1; z < RW - 1; z++) for (let x = 1; x < RW - 1; x++) {
    const i = ri(x, y, z), v = RS[i]; if (v < 2) continue;
    if ((!OPQ[RB[i - 1]] && RS[i - 1] < v - 1) || (!OPQ[RB[i + 1]] && RS[i + 1] < v - 1) || (!OPQ[RB[i - RW]] && RS[i - RW] < v - 1) || (!OPQ[RB[i + RW]] && RS[i + RW] < v - 1) || (!OPQ[RB[i - RA]] && RS[i - RA] < v - 1)) QUEUE[qt++ & QM] = i;
  }
  while (qh < qt) {
    const i = QUEUE[qh++ & QM], v = RS[i] - 1; if (v <= 0) continue;
    const x = i % RW, z = ((i / RW) | 0) % RW, y = (i / RA) | 0;
    const tryN = (n) => { const id = RB[n]; if (OPQ[id]) return; const w = v - ATTEN[id]; if (RS[n] < w) { RS[n] = w; QUEUE[qt++ & QM] = n; } };
    if (x > 0) tryN(i - 1); if (x < RW - 1) tryN(i + 1); if (z > 0) tryN(i - RW); if (z < RW - 1) tryN(i + RW); if (y > 0) tryN(i - RA); if (y < CH - 1) tryN(i + RA);
  }
}

// build the mesh of one chunk. returns { o: {v,i}, t: {v,i} } (o = solid/cutout pass, t = see-through pass)
function meshChunk(dim, cx, cz) {
  lightRegion(dim, cx, cz);
  let vn = 0, inn = 0, tvn = 0, tin = 0;
  const grow = (trans) => {
    if (trans) { const nv = new Float32Array(TVBUF.length * 2); nv.set(TVBUF); TVBUF = nv; const ni = new Uint32Array(TIBUF.length * 2); ni.set(TIBUF); TIBUF = ni; }
    else { const nv = new Float32Array(VBUF.length * 2); nv.set(VBUF); VBUF = nv; const ni = new Uint32Array(IBUF.length * 2); ni.set(IBUF); IBUF = ni; }
  };
  // push one quad. p: 4 corners [x,y,z], uv: 4 [u,v] in tile units, ls: 4 sky, lb: 4 block, ao: 4 brightness
  const quad = (trans, p, tile, uv, ls, lb, ao, shade, col, anim, flip) => {
    if (trans) { if ((tvn + 4) * VSTRIDE >= TVBUF.length || tin + 6 >= TIBUF.length) grow(true); }
    else if ((vn + 4) * VSTRIDE >= VBUF.length || inn + 6 >= IBUF.length) grow(false);
    const V = trans ? TVBUF : VBUF, IX = trans ? TIBUF : IBUF;
    const base = trans ? tvn : vn, tx = (tile % ATLAS_N) / ATLAS_N, ty = ((tile / ATLAS_N) | 0) / ATLAS_N, ts = 1 / ATLAS_N, eps = 0.0004;
    for (let k = 0; k < 4; k++) {
      const o = (base + k) * VSTRIDE;
      V[o] = p[k][0]; V[o + 1] = p[k][1]; V[o + 2] = p[k][2];
      V[o + 3] = tx + clamp(uv[k][0], eps * ATLAS_N, 1 - eps * ATLAS_N) * ts; V[o + 4] = ty + clamp(uv[k][1], eps * ATLAS_N, 1 - eps * ATLAS_N) * ts;
      V[o + 5] = ls[k] / 15; V[o + 6] = lb[k] / 15; V[o + 7] = ao[k] * shade;
      V[o + 8] = col ? col[0] : 1; V[o + 9] = col ? col[1] : 1; V[o + 10] = col ? col[2] : 1; V[o + 11] = anim || 0;
    }
    let ii = trans ? tin : inn;
    if (flip) { IX[ii++] = base + 1; IX[ii++] = base + 2; IX[ii++] = base + 3; IX[ii++] = base + 1; IX[ii++] = base + 3; IX[ii++] = base; }
    else { IX[ii++] = base; IX[ii++] = base + 1; IX[ii++] = base + 2; IX[ii++] = base; IX[ii++] = base + 2; IX[ii++] = base + 3; }
    if (trans) { tvn += 4; tin = ii; } else { vn += 4; inn = ii; }
  };
  const ox = cx * 16, oz = cz * 16;
  const AOK = [0.45, 0.62, 0.8, 1];
  const four = (v) => [v, v, v, v];
  // a box inside one cell (used by torches, levers, plates, cactus, piston heads...)
  const box = (trans, x, y, z, bx, tiles, ls, lb, col, skip) => {
    for (let f = 0; f < 6; f++) {
      if (skip && skip[f]) continue;
      const tile = typeof tiles === 'number' ? tiles : tiles[f];
      const p = FACE_V[f].map(c => [x + (c[0] ? bx[3] : bx[0]), y + (c[1] ? bx[4] : bx[1]), z + (c[2] ? bx[5] : bx[2])]);
      const uv = FACE_V[f].map((c, k) => {
        const cc = [c[0] ? bx[3] : bx[0], c[1] ? bx[4] : bx[1], c[2] ? bx[5] : bx[2]];
        if (f < 2) return [f === 0 ? 1 - cc[2] : cc[2], 1 - cc[1]];
        if (f < 4) return [cc[0], cc[2]];
        return [f === 4 ? cc[0] : 1 - cc[0], 1 - cc[1]];
      });
      quad(trans, p, tile, uv, four(ls), four(lb), [1, 1, 1, 1], FACE_SHADE[f], col);
    }
  };
  for (let y = 0; y < CH; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const i = ri(x + 16, y, z + 16), id = RB[i]; if (!id) continue;
    const bk = BLOCKS[id], kind = bk.kind, wx = ox + x, wz = oz + z;
    const lsS = RS[i], lbS = RL[i];
    if (kind === 'cube' || kind === 'leaves' || kind === 'glass' || kind === 'liquid') {
      const trans = kind === 'liquid' || id === B.ice;
      const liquidTop = kind === 'liquid' && RB[i + RA] !== id;
      let facing = null; if (bk.facing || bk.facing6) { const m = dim.metaAt(wx, y, wz); facing = m && m.f != null ? m.f : 4; }
      for (let f = 0; f < 6; f++) {
        const d = FACE_DIR[f], ny = y + d[1];
        if (ny < 0) continue;
        const n = ny >= CH ? i : i + d[0] + d[2] * RW + d[1] * RA, nid = ny >= CH ? 0 : RB[n];
        if (OPQ[nid]) continue;
        if ((kind === 'glass' || kind === 'liquid') && nid === id) continue;
        if (kind === 'liquid' && f !== 2 && BLOCKS[nid].kind === 'liquid') continue;
        if (kind === 'liquid' && f === 2 && !liquidTop) continue;
        const tile = kind === 'liquid' ? texOf(id === B.water ? 'water' : 'lava') : faceTex(id, f, facing);
        const corners = FACE_V[f], p = [], ls = [], lb = [], ao = [];
        // tangent axes of this face
        const ax = d[0] ? [1, 2] : d[1] ? [0, 2] : [0, 1];
        for (let k = 0; k < 4; k++) {
          const c = corners[k]; let yy = y + c[1];
          if (kind === 'liquid' && c[1] === 1 && liquidTop) yy = y + 0.875;
          p.push([wx + c[0], yy, wz + c[2]]);
          // ambient occlusion + smooth light from the 3 neighbours around this corner
          const s1 = [0, 0, 0], s2 = [0, 0, 0]; s1[ax[0]] = c[ax[0]] ? 1 : -1; s2[ax[1]] = c[ax[1]] ? 1 : -1;
          const L = [x + 16 + d[0], ny, z + 16 + d[2]];
          const at = (o) => { const yy2 = L[1] + o[1]; if (yy2 < 0 || yy2 >= CH) return -1; return ri(L[0] + o[0], yy2, L[2] + o[2]); };
          const a1 = at(s1), a2 = at(s2), a3 = at([s1[0] + s2[0], s1[1] + s2[1], s1[2] + s2[2]]), a0 = ny >= CH ? -1 : n;
          const o1 = a1 >= 0 && OPQ[RB[a1]], o2 = a2 >= 0 && OPQ[RB[a2]], o3 = a3 >= 0 && OPQ[RB[a3]];
          ao.push(kind === 'liquid' ? 1 : AOK[o1 && o2 ? 0 : 3 - (o1 + o2 + o3)]);
          let ss = 0, sb = 0, cnt = 0;
          for (const a of [a0, a1, a2, a3]) { if (a < 0) { ss += 15; cnt++; continue; } if (OPQ[RB[a]] && a !== a0) continue; ss += RS[a]; sb += RL[a]; cnt++; }
          ls.push(ny >= CH ? 15 : ss / cnt); lb.push(sb / cnt);
        }
        const flip = ao[0] + ao[2] < ao[1] + ao[3];
        quad(trans, p, tile, FACE_UV, ls, lb, ao, kind === 'liquid' ? Math.max(0.75, FACE_SHADE[f]) : FACE_SHADE[f], null, kind === 'liquid' ? (id === B.water ? 1 : 2) : 0, flip);
      }
    } else if (kind === 'cross') {
      const tile = texOf(id === B.snow_layer ? 'snow' : bk.key);
      if (id === B.snow_layer) { box(false, wx, y, wz, [0, 0, 0, 1, 0.125, 1], tile, lsS, lbS, null, [0, 0, 0, 1, 0, 0]); continue; }
      const h = 0.95;
      for (const [a, b2] of [[[0.15, 0.15], [0.85, 0.85]], [[0.15, 0.85], [0.85, 0.15]]]) {
        const p = [[wx + a[0], y, wz + a[1]], [wx + b2[0], y, wz + b2[1]], [wx + b2[0], y + h, wz + b2[1]], [wx + a[0], y + h, wz + a[1]]];
        quad(false, p, tile, FACE_UV, four(lsS), four(lbS), [1, 1, 1, 1], 0.95, null, 0);
        quad(false, [p[1], p[0], p[3], p[2]], tile, FACE_UV, four(lsS), four(lbS), [1, 1, 1, 1], 0.95, null, 0);
      }
    } else if (kind === 'torch') {
      const tile = texOf(bk.key), t2 = 1 / 16;
      // stick with a lit tip: side uv uses the middle of the torch picture
      const bx = [7 * t2, 0, 7 * t2, 9 * t2, 10 * t2, 9 * t2];
      for (let f = 0; f < 6; f++) {
        const p = FACE_V[f].map(c => [wx + (c[0] ? bx[3] : bx[0]), y + (c[1] ? bx[4] : bx[1]), wz + (c[2] ? bx[5] : bx[2])]);
        const uv = f === 2 ? [[7 * t2, 4 * t2], [9 * t2, 4 * t2], [9 * t2, 3 * t2], [7 * t2, 3 * t2]] : f === 3 ? [[7 * t2, 15 * t2], [9 * t2, 15 * t2], [9 * t2, 16 * t2], [7 * t2, 16 * t2]] : [[7 * t2, 1], [9 * t2, 1], [9 * t2, 3 * t2], [7 * t2, 3 * t2]];
        quad(false, p, tile, uv, four(Math.max(lsS, 8)), four(15), [1, 1, 1, 1], 1, null, 0);
      }
    } else if (kind === 'flat') {
      const pw = dim.power.get(wx + ',' + y + ',' + wz) || 0, k = 0.3 + 0.7 * pw / 15;
      const col = [k, 0.08 + pw * 0.004, 0.06];
      const p = [[wx, y + 0.02, wz + 1], [wx + 1, y + 0.02, wz + 1], [wx + 1, y + 0.02, wz], [wx, y + 0.02, wz]];
      quad(false, p, texOf('sparkdust'), FACE_UV, four(lsS), four(Math.max(lbS, pw)), [1, 1, 1, 1], 1, col, 0);
    } else if (kind === 'plate') {
      const m = dim.metaAt(wx, y, wz), down = m && m.on;
      box(false, wx, y, wz, [0.0625, 0, 0.0625, 0.9375, down ? 0.03 : 0.0625, 0.9375], texOf('stone'), lsS, lbS);
    } else if (kind === 'lever') {
      const m = dim.metaAt(wx, y, wz) || {}, f = m.face == null ? 2 : m.face;
      box(false, wx, y, wz, attachBox(f, [0.3, 0.7, 0.18]), texOf('cobble'), lsS, lbS);
      // the handle tilts one way when on, the other way when off
      const ang = m.on ? 0.6 : -0.6, d = FACE_DIR[f], len = 0.5;
      const cxp = wx + 0.5 - d[0] * 0.38, cyp = y + 0.5 - d[1] * 0.38, czp = wz + 0.5 - d[2] * 0.38;
      const dir = f === 2 || f === 3 ? [Math.sin(ang) * d[1], Math.cos(ang) * d[1], 0] : [d[0] * Math.cos(ang), Math.sin(ang), d[2] * Math.cos(ang)];
      const tx2 = cxp + dir[0] * len, ty2 = cyp + dir[1] * len, tz2 = czp + dir[2] * len, w = 0.05;
      const stick = [Math.min(cxp, tx2) - w, Math.min(cyp, ty2) - w, Math.min(czp, tz2) - w, Math.max(cxp, tx2) + w, Math.max(cyp, ty2) + w, Math.max(czp, tz2) + w];
      box(false, 0, 0, 0, stick, texOf('planks_oak'), lsS, lbS, m.on ? [1, 0.7, 0.6] : null);
    } else if (kind === 'button') {
      const m = dim.metaAt(wx, y, wz) || {}, f = m.face == null ? 2 : m.face;
      box(false, wx, y, wz, attachBox(f, m.on ? [0.32, 0.68, 0.06] : [0.32, 0.68, 0.12]), texOf('stone'), lsS, lbS);
    } else if (kind === 'cactus') {
      box(false, wx, y, wz, [0.0625, 0, 0.0625, 0.9375, 1, 0.9375], [0, 1, 2, 3, 4, 5].map(f => faceTex(id, f)), Math.max(lsS, RS[i + RA] || 0), Math.max(lbS, RL[i + RA] || 0), null, [0, 0, RB[i + RA] === id, RB[i - RA] === id, 0, 0]);
    } else if (kind === 'head') {
      const m = dim.metaAt(wx, y, wz) || {}, f = m.f == null ? 2 : m.f;
      box(false, wx, y, wz, headBox(f), texOf(m.sticky ? 'piston_front_sticky' : 'piston_front'), lsS, lbS);
      const d = FACE_DIR[f], r = [0.375, 0.375, 0.375, 0.625, 0.625, 0.625];
      for (let k2 = 0; k2 < 3; k2++) if (d[k2]) { r[k2] = d[k2] > 0 ? -0.25 : 0.25; r[k2 + 3] = d[k2] > 0 ? 0.75 : 1.25; }
      box(false, wx, y, wz, r, texOf('planks_oak'), lsS, lbS);
    } else if (kind === 'portal') {
      const m = dim.metaAt(wx, y, wz) || {}, axisX = m.axis !== 'z';
      const p = axisX ? [[wx, y, wz + 0.5], [wx + 1, y, wz + 0.5], [wx + 1, y + 1, wz + 0.5], [wx, y + 1, wz + 0.5]] : [[wx + 0.5, y, wz + 1], [wx + 0.5, y, wz], [wx + 0.5, y + 1, wz], [wx + 0.5, y + 1, wz + 1]];
      quad(true, p, texOf('portal_ember'), FACE_UV, four(15), four(15), [1, 1, 1, 1], 1, null, 3);
      quad(true, [p[1], p[0], p[3], p[2]], texOf('portal_ember'), FACE_UV, four(15), four(15), [1, 1, 1, 1], 1, null, 3);
    } else if (kind === 'voidportal') {
      const p = [[wx, y + 0.75, wz + 1], [wx + 1, y + 0.75, wz + 1], [wx + 1, y + 0.75, wz], [wx, y + 0.75, wz]];
      quad(false, p, texOf('portal_void'), FACE_UV, four(15), four(15), [1, 1, 1, 1], 1, null, 4);
    }
  }
  return { o: { v: VBUF.slice(0, vn * VSTRIDE), i: IBUF.slice(0, inn) }, t: { v: TVBUF.slice(0, tvn * VSTRIDE), i: TIBUF.slice(0, tin) } };
}
// light level at one world position (for entities): uses the stored region if possible, else a cheap estimate
function lightAt(dim, x, y, z) {
  x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
  if (y >= CH) return [15, 0]; if (y < 0) return [0, 0];
  let sky = dim.d === DIM_EMBER ? 0 : 15;
  for (let yy = CH - 1; yy > y; yy--) if (OPQ[dim.get(x, yy, z)]) { sky = 0; break; }
  if (!sky && dim.d !== DIM_EMBER) { for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { let open = true; for (let yy = CH - 1; yy > y; yy--) if (OPQ[dim.get(x + dx, yy, z + dz)]) { open = false; break; } if (open) { sky = 11; break; } } }
  let blk = 0;
  for (let dx = -6; dx <= 6; dx += 2) for (let dy = -4; dy <= 4; dy += 2) for (let dz = -6; dz <= 6; dz += 2) { const e = EMIT[dim.get(x + dx, y + dy, z + dz)]; if (e) blk = Math.max(blk, e - Math.abs(dx) - Math.abs(dy) - Math.abs(dz)); }
  return [sky, Math.max(0, blk)];
}
