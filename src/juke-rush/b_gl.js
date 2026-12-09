/* ============================================================
   RENDERER: WebGL2, everything is lit, colored boxes (static map mesh + instanced boxes for characters and effects)
   ============================================================ */
const $ = (id) => document.getElementById(id);
const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const lerp = (a, b, t) => a + (b - a) * t;
const M4 = {
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  look(e, c, u) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; },
};
const R3 = {
  // a 3x4 transform kept as 12 numbers: rows of [rotation*scale | translation]
  id() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; },
  mul(a, b) { const o = new Array(12); for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c]; o[r * 4 + 3] = a[r * 4] * b[3] + a[r * 4 + 1] * b[7] + a[r * 4 + 2] * b[11] + a[r * 4 + 3]; } return o; },
  t(x, y, z) { return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]; },
  ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; },
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; },
  rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; },
  s(x, y, z) { return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]; },
};
const GL = {
  gl: null, cv: null, prog: null, w: 1, h: 1, inst: null, instN: 0, instCap: 0, instData: null,
  init(cv) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    this.prog = this.mk(`#version 300 es
      layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
      layout(location=3) in vec4 iR0; layout(location=4) in vec4 iR1; layout(location=5) in vec4 iR2; layout(location=6) in vec4 iCol; layout(location=7) in float iA;
      uniform mat4 uVP; uniform vec3 uCam;
      out vec3 vN; out vec4 vC; out float vE; out float vD; out vec3 vW; out float vA;
      void main(){ vec4 p = vec4(aPos,1.0); vec3 w = vec3(dot(iR0,p), dot(iR1,p), dot(iR2,p));
        vec3 n = vec3(dot(iR0.xyz,aNor), dot(iR1.xyz,aNor), dot(iR2.xyz,aNor));
        vN = normalize(n); vC = vec4(aCol.rgb*iCol.rgb, 1.0); vE = max(aCol.a, iCol.a); vW = w; vD = length(w-uCam); vA = iA;
        gl_Position = uVP*vec4(w,1.0); }`,
      `#version 300 es
      precision highp float;
      in vec3 vN; in vec4 vC; in float vE; in float vD; in vec3 vW; in float vA;
      uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uGnd; uniform vec3 uSunC; uniform vec3 uFog; uniform vec2 uFogR; uniform float uTime;
      out vec4 o;
      void main(){
        vec3 n = normalize(vN);
        float d = max(dot(n, uSun), 0.0);
        vec3 amb = mix(uGnd, uSky, n.y*0.5+0.5);
        vec3 c = vC.rgb * (amb + uSunC*d);
        // soft fake occlusion near the ground
        c *= mix(0.72, 1.0, clamp(vW.y*0.6+0.35, 0.0, 1.0));
        c = mix(c, vC.rgb*1.6, clamp(vE,0.0,1.0));
        float f = clamp((vD-uFogR.x)/(uFogR.y-uFogR.x), 0.0, 1.0);
        c = mix(c, uFog, f*f*(3.0-2.0*f)*(1.0-clamp(vE-0.5,0.0,0.5)));
        o = vec4(c, vA);
      }`);
    this.sky = this.mk(`#version 300 es
      const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
      out vec2 vP; void main(){ vP = P[gl_VertexID]; gl_Position = vec4(vP,0.9999,1.0); }`,
      `#version 300 es
      precision highp float; in vec2 vP; uniform mat4 uInv; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform float uStars; uniform float uTime; out vec4 o;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){ vec4 a = uInv*vec4(vP,1.0,1.0), b = uInv*vec4(vP,-1.0,1.0); vec3 d = normalize(a.xyz/a.w-b.xyz/b.w);
        vec3 c = mix(uHor, uTop, pow(clamp(d.y,0.0,1.0),0.6));
        float s = max(dot(d,uSun),0.0); c += vec3(1.0,0.9,0.7)*pow(s,300.0)*1.5 + vec3(1.0,0.7,0.4)*pow(s,8.0)*0.25*(1.0-uStars);
        if (uStars > 0.0 && d.y > 0.0) { vec2 g = floor(vec2(atan(d.z,d.x)*80.0, d.y*90.0)); float r = h(g); if (r > 0.985) c += vec3(0.8,0.9,1.0)*uStars*(0.5+0.5*sin(uTime*2.0+r*90.0)); }
        o = vec4(c,1.0); }`);
    // unit cube (pos, normal, white)
    const v = []; const F = [[[1, 0, 0], [[.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5], [.5, -.5, .5]]], [[-1, 0, 0], [[-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5], [-.5, -.5, -.5]]], [[0, 1, 0], [[-.5, .5, -.5], [-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5]]], [[0, -1, 0], [[-.5, -.5, .5], [-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5]]], [[0, 0, 1], [[.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5], [-.5, -.5, .5]]], [[0, 0, -1], [[-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5], [.5, -.5, -.5]]]];
    this.CUBE = F;
    for (const [n, q] of F) for (const i of [0, 1, 2, 0, 2, 3]) v.push(...q[i], ...n, 1, 1, 1, 0);
    this.cube = this.vao(new Float32Array(v));
    this.instBuf = gl.createBuffer(); this.ident = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ident); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1]), gl.STATIC_DRAW);
    this.instCap = 4096; this.instData = new Float32Array(this.instCap * 17);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    return true;
  },
  mk(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    p.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); p.u[a.name] = gl.getUniformLocation(p, a.name); }
    return p;
  },
  vao(data) {
    const gl = this.gl, vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
    gl.bindVertexArray(null); return { vao, buf: b, n: data.length / 10 };
  },
  bindInst(buf, divisor) {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 5; i++) { const loc = 3 + i; gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, i < 4 ? 4 : 1, gl.FLOAT, false, 68, i * 16); gl.vertexAttribDivisor(loc, divisor); }
  },
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, QUALITY.dpr), w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
    if (w !== this.w || h !== this.h) { this.w = this.cv.width = w; this.h = this.cv.height = h; }
  },
  // ---- per-frame instance list ----
  begin() { this.instN = 0; this.alphaStart = -1; },
  push(m, col, emit, alpha) {
    if (this.instN >= this.instCap) { const old = this.instData; this.instCap *= 2; this.instData = new Float32Array(this.instCap * 17); this.instData.set(old); }
    const d = this.instData, o = this.instN++ * 17;
    for (let i = 0; i < 12; i++) d[o + i] = m[i];
    d[o + 12] = col[0]; d[o + 13] = col[1]; d[o + 14] = col[2]; d[o + 15] = emit || 0; d[o + 16] = alpha == null ? 1 : alpha;
  },
  frame(cam, env, statics, t) {
    const gl = this.gl; this.resize(); gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(env.fog[0], env.fog[1], env.fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const P = M4.persp(cam.fov * Math.PI / 180, this.w / this.h, 0.3, 900), V = M4.look(cam.eye, cam.at, cam.up || [0, 1, 0]), VP = M4.mul(P, V);
    this.VP = VP;
    // sky
    gl.useProgram(this.sky); gl.depthMask(false);
    const inv = invert(VP); gl.uniformMatrix4fv(this.sky.u.uInv, false, inv); gl.uniform3fv(this.sky.u.uTop, env.top); gl.uniform3fv(this.sky.u.uHor, env.hor); gl.uniform3fv(this.sky.u.uSun, env.sun); gl.uniform1f(this.sky.u.uStars, env.stars || 0); gl.uniform1f(this.sky.u.uTime, t);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    const p = this.prog; gl.useProgram(p);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uCam, cam.eye); gl.uniform3fv(p.u.uSun, env.sun); gl.uniform3fv(p.u.uSky, env.sky); gl.uniform3fv(p.u.uGnd, env.gnd); gl.uniform3fv(p.u.uSunC, env.sunC); gl.uniform3fv(p.u.uFog, env.fog); gl.uniform2fv(p.u.uFogR, env.fogR); gl.uniform1f(p.u.uTime, t);
    // static meshes
    for (const s of statics) { if (!s) continue; gl.bindVertexArray(s.vao); this.bindInst(this.ident, 1); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.n, 1); }
    // instanced boxes: solid first, then see-through
    gl.bindVertexArray(this.cube.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf); gl.bufferData(gl.ARRAY_BUFFER, this.instData.subarray(0, this.instN * 17), gl.STREAM_DRAW);
    this.bindInst(this.instBuf, 1);
    const solidN = this.alphaStart < 0 ? this.instN : this.alphaStart;
    if (solidN) gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, solidN);
    if (this.alphaStart >= 0 && this.instN > this.alphaStart) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      // draw the see-through part by offsetting the attribute pointers
      gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
      for (let i = 0; i < 5; i++) gl.vertexAttribPointer(3 + i, i < 4 ? 4 : 1, gl.FLOAT, false, 68, this.alphaStart * 68 + i * 16);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.instN - this.alphaStart);
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  },
  // project a world point to the screen (css pixels); null if behind the camera
  proj(x, y, z) { const m = this.VP; if (!m) return null; const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cw = m[3] * x + m[7] * y + m[11] * z + m[15]; if (cw < 0.1) return null; return [(cx / cw * 0.5 + 0.5) * innerWidth, (1 - (cy / cw * 0.5 + 0.5)) * innerHeight, cw]; },
};
function invert(m) {
  const inv = new Float32Array(16), a = m;
  inv[0] = a[5] * a[10] * a[15] - a[5] * a[11] * a[14] - a[9] * a[6] * a[15] + a[9] * a[7] * a[14] + a[13] * a[6] * a[11] - a[13] * a[7] * a[10];
  inv[4] = -a[4] * a[10] * a[15] + a[4] * a[11] * a[14] + a[8] * a[6] * a[15] - a[8] * a[7] * a[14] - a[12] * a[6] * a[11] + a[12] * a[7] * a[10];
  inv[8] = a[4] * a[9] * a[15] - a[4] * a[11] * a[13] - a[8] * a[5] * a[15] + a[8] * a[7] * a[13] + a[12] * a[5] * a[11] - a[12] * a[7] * a[9];
  inv[12] = -a[4] * a[9] * a[14] + a[4] * a[10] * a[13] + a[8] * a[5] * a[14] - a[8] * a[6] * a[13] - a[12] * a[5] * a[10] + a[12] * a[6] * a[9];
  inv[1] = -a[1] * a[10] * a[15] + a[1] * a[11] * a[14] + a[9] * a[2] * a[15] - a[9] * a[3] * a[14] - a[13] * a[2] * a[11] + a[13] * a[3] * a[10];
  inv[5] = a[0] * a[10] * a[15] - a[0] * a[11] * a[14] - a[8] * a[2] * a[15] + a[8] * a[3] * a[14] + a[12] * a[2] * a[11] - a[12] * a[3] * a[10];
  inv[9] = -a[0] * a[9] * a[15] + a[0] * a[11] * a[13] + a[8] * a[1] * a[15] - a[8] * a[3] * a[13] - a[12] * a[1] * a[11] + a[12] * a[3] * a[9];
  inv[13] = a[0] * a[9] * a[14] - a[0] * a[10] * a[13] - a[8] * a[1] * a[14] + a[8] * a[2] * a[13] + a[12] * a[1] * a[10] - a[12] * a[2] * a[9];
  inv[2] = a[1] * a[6] * a[15] - a[1] * a[7] * a[14] - a[5] * a[2] * a[15] + a[5] * a[3] * a[14] + a[13] * a[2] * a[7] - a[13] * a[3] * a[6];
  inv[6] = -a[0] * a[6] * a[15] + a[0] * a[7] * a[14] + a[4] * a[2] * a[15] - a[4] * a[3] * a[14] - a[12] * a[2] * a[7] + a[12] * a[3] * a[6];
  inv[10] = a[0] * a[5] * a[15] - a[0] * a[7] * a[13] - a[4] * a[1] * a[15] + a[4] * a[3] * a[13] + a[12] * a[1] * a[7] - a[12] * a[3] * a[5];
  inv[14] = -a[0] * a[5] * a[14] + a[0] * a[6] * a[13] + a[4] * a[2] * a[14] - a[4] * a[3] * a[13] - a[12] * a[2] * a[6] + a[12] * a[3] * a[5];
  inv[3] = -a[1] * a[6] * a[11] + a[1] * a[7] * a[10] + a[5] * a[2] * a[11] - a[5] * a[3] * a[10] - a[9] * a[2] * a[7] + a[9] * a[3] * a[6];
  inv[7] = a[0] * a[6] * a[11] - a[0] * a[7] * a[10] - a[4] * a[2] * a[11] + a[4] * a[3] * a[10] + a[8] * a[2] * a[7] - a[8] * a[3] * a[6];
  inv[11] = -a[0] * a[5] * a[11] + a[0] * a[7] * a[9] + a[4] * a[1] * a[11] - a[4] * a[3] * a[9] - a[8] * a[1] * a[7] + a[8] * a[3] * a[5];
  inv[15] = a[0] * a[5] * a[10] - a[0] * a[6] * a[9] - a[4] * a[1] * a[10] + a[4] * a[2] * a[9] + a[8] * a[1] * a[6] - a[8] * a[2] * a[5];
  let det = a[0] * inv[0] + a[1] * inv[4] + a[2] * inv[8] + a[3] * inv[12]; det = 1 / det; for (let i = 0; i < 16; i++) inv[i] *= det; return inv;
}
const QUALITY = { dpr: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 1.5 : 2 };

/* ---------- building static meshes out of boxes ---------- */
class MeshB {
  constructor() { this.v = []; }
  // axis-aligned box with optional per-face shading and emission
  box(x0, y0, z0, x1, y1, z1, col, emit, rot) {
    const c = typeof col === 'string' ? hex(col) : col, e = emit || 0;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
    const cs = Math.cos(rot || 0), sn = Math.sin(rot || 0);
    for (const [n, q] of GL.CUBE) {
      const shade = n[1] > 0 ? 1 : n[1] < 0 ? 0.6 : n[0] ? 0.9 : 0.95;
      const nx = n[0] * cs + n[2] * sn, nz = -n[0] * sn + n[2] * cs;
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const lx = q[i][0] * sx, lz = q[i][2] * sz;
        this.v.push(cx + lx * cs + lz * sn, cy + q[i][1] * sy, cz - lx * sn + lz * cs, nx, n[1], nz, c[0] * shade, c[1] * shade, c[2] * shade, e);
      }
    }
  }
  // flat quad on the ground (y), for road lines and decals
  flat(x0, z0, x1, z1, y, col, emit) { this.box(x0, y - 0.02, z0, x1, y, z1, col, emit); }
  build() { return GL.vao(new Float32Array(this.v)); }
}

/* ---------- map looks ---------- */
const ENV = {
  frost: { top: hex('#6fa8e8'), hor: hex('#dcecf8'), fog: hex('#d6e6f3'), fogR: [90, 300], sun: norm([0.4, 0.75, 0.35]), sky: hex('#a8c4dd'), gnd: hex('#6f7f90'), sunC: hex('#fff3df'), ground: '#eef5fb', ground2: '#d9e8f3' },
  suburb: { top: hex('#4f9de8'), hor: hex('#cfe8ff'), fog: hex('#cfe2f3'), fogR: [110, 340], sun: norm([-0.5, 0.8, 0.3]), sky: hex('#9fc0e0'), gnd: hex('#6b6550'), sunC: hex('#fff1d6'), ground: '#3c3f46', ground2: '#70b85a' },
  neon: { top: hex('#0a0620'), hor: hex('#2b0f55'), fog: hex('#1a0b3a'), fogR: [60, 240], sun: norm([0.3, 0.9, -0.2]), sky: hex('#5a4aa0'), gnd: hex('#1a1030'), sunC: hex('#8a7cff'), ground: '#140f2c', ground2: '#1e1540', stars: 1 },
  lobby: { top: hex('#4f9de8'), hor: hex('#d8ecff'), fog: hex('#d8ecff'), fogR: [140, 460], sun: norm([0.35, 0.85, 0.4]), sky: hex('#b8d4f0'), gnd: hex('#8a7a50'), sunC: hex('#fff3df') },
};
function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }

function buildMapMesh(map) {
  const mb = new MeshB(), id = map.id, L = map.L, hw = map.W / 2, E = ENV[id];
  // ground: checker strips for a sense of speed
  for (let z = -10; z < L + 14; z += 10) {
    const alt = ((z / 10) | 0) % 2 === 0;
    if (id === 'suburb') {
      mb.box(-hw - 30, -1, z, -hw + 6, 0, z + 10, alt ? '#78c060' : '#6fb558'); mb.box(hw - 6, -1, z, hw + 30, 0, z + 10, alt ? '#78c060' : '#6fb558');
      mb.box(-hw + 6, -1, z, -hw + 10, 0.15, z + 10, '#cfcac0'); mb.box(hw - 10, -1, z, hw - 6, 0.15, z + 10, '#cfcac0');   // sidewalks
      mb.box(-hw + 10, -1, z, hw - 10, 0, z + 10, alt ? '#3c3f46' : '#383b42');
      if (alt) mb.flat(-0.4, z + 1, 0.4, z + 6, 0.03, '#f6d24a');
    } else if (id === 'neon') {
      mb.box(-hw - 30, -1, z, hw + 30, 0, z + 10, alt ? '#150f2e' : '#120c28');
      mb.flat(-hw, z, hw, z + 0.18, 0.03, '#7b3dff', 0.9);
    } else {
      mb.box(-hw - 40, -1, z, hw + 40, 0, z + 10, alt ? '#eef5fb' : '#e3edf6');
      // icy patches
      if (alt) mb.flat(-hw + 8 + ((z * 7) % 30), z + 2, -hw + 22 + ((z * 7) % 30), z + 8, 0.02, '#bfe3f7');
    }
  }
  if (id === 'neon') for (const x of [-hw + 0.3, hw - 0.3]) mb.box(x - 0.3, 0, -4, x + 0.3, 0.5, L + 8, '#3df0ff', 1);
  // start line and safe zone
  for (let i = 0; i < 16; i++) mb.flat(-hw + i * (map.W / 16), 13, -hw + (i + 1) * (map.W / 16), 14.5, 0.04, i % 2 ? '#ffffff' : '#222222');
  const sz = map.safeZ;
  mb.box(-hw, 0, sz, hw, 0.12, L + 8, '#39d353', 0.35);
  for (let x = -hw; x < hw; x += 4) mb.flat(x, sz, x + 2, sz + 1, 0.15, '#eaffea', 0.8);
  // finish arch
  mb.box(-hw + 1, 0, sz - 0.8, -hw + 3, 16, sz + 0.8, '#ffffff'); mb.box(hw - 3, 0, sz - 0.8, hw - 1, 16, sz + 0.8, '#ffffff');
  mb.box(-hw + 1, 14, sz - 0.8, hw - 1, 18, sz + 0.8, '#39d353', 0.5);
  for (let i = 0; i < 10; i++) mb.box(-hw + 4 + i * (map.W - 8) / 10, 15, sz - 0.9, -hw + 4 + i * (map.W - 8) / 10 + 2, 17, sz - 0.85, '#ffffff', 1);
  // the boxes
  for (const b of map.boxes) {
    if (b.kind === 'wall') {
      if (id === 'neon') { mb.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, '#1a1338'); mb.box(b.x0, 6, b.z0, b.x1, 6.5, b.z1, '#ff3df0', 1); }
      else if (id === 'frost') { mb.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, '#c9dcec'); mb.box(b.x0 - 0.2, b.y1 - 2, b.z0, b.x1 + 0.2, b.y1, b.z1, '#ffffff'); }
      else { mb.box(b.x0, 0, b.z0, b.x1, 2.4, b.z1, '#b98a5a'); }   // backyard fence
      continue;
    }
    if (b.kind === 'rock') {
      mb.box(b.x0, 0, b.z0, b.x1, b.y1 * 0.75, b.z1, '#8a96a6'); const sx = (b.x1 - b.x0) * 0.15, szz = (b.z1 - b.z0) * 0.15;
      mb.box(b.x0 + sx, b.y1 * 0.6, b.z0 + szz, b.x1 - sx, b.y1, b.z1 - szz, '#9aa6b5'); mb.box(b.x0 + sx * 1.5, b.y1 - 0.2, b.z0 + szz * 1.5, b.x1 - sx * 1.5, b.y1 + 0.35, b.z1 - szz * 1.5, '#ffffff');
    } else if (b.kind === 'car') {
      const c = hex(b.col), dk = c.map(v => v * 0.7);
      mb.box(b.x0, 0.6, b.z0, b.x1, 2.4, b.z1, c); mb.box(b.x0 + 0.3, 2.4, b.z0 + 2.6, b.x1 - 0.3, 4.2, b.z1 - 3, dk);
      mb.box(b.x0 + 0.25, 2.6, b.z0 + 2.7, b.x1 - 0.25, 4.0, b.z1 - 3.1, '#9fd3f5', 0.2);
      for (const zz of [b.z0 + 1.8, b.z1 - 1.8]) for (const xx of [b.x0 - 0.1, b.x1 - 0.5]) mb.box(xx, 0, zz - 0.9, xx + 0.6, 1.4, zz + 0.9, '#1d1d1f');
      mb.box(b.x0 + 0.3, 1.4, b.z1 - 0.05, b.x0 + 1.2, 2, b.z1 + 0.05, '#fff6c8', 0.9); mb.box(b.x1 - 1.2, 1.4, b.z1 - 0.05, b.x1 - 0.3, 2, b.z1 + 0.05, '#fff6c8', 0.9);
      mb.box(b.x0 + 0.3, 1.4, b.z0 - 0.05, b.x0 + 1.2, 2, b.z0 + 0.05, '#ff3030', 0.8); mb.box(b.x1 - 1.2, 1.4, b.z0 - 0.05, b.x1 - 0.3, 2, b.z0 + 0.05, '#ff3030', 0.8);
    } else if (b.kind === 'low' && b.fence) {
      for (let x = b.x0; x <= b.x1; x += 1.6) mb.box(x, 0, b.z0 - 0.05, x + 0.5, b.y1, b.z1 + 0.05, '#ffffff');
      mb.box(b.x0, 0.6, b.z0, b.x1, 1, b.z1, '#f1f1f1'); mb.box(b.x0, 1.7, b.z0, b.x1, 2.1, b.z1, '#f1f1f1');
    } else if (b.kind === 'low' && b.can) {
      mb.box(b.x0, 0, b.z0, b.x1, b.y1 - 0.3, b.z1, '#4f6f4a'); mb.box(b.x0 - 0.15, b.y1 - 0.4, b.z0 - 0.15, b.x1 + 0.15, b.y1, b.z1 + 0.15, '#3c5a38');
    } else if (b.kind === 'low' && b.glow) {
      mb.box(b.x0, 0, b.z0, b.x1, b.y1 - 0.4, b.z1, '#221a48'); mb.box(b.x0, b.y1 - 0.4, b.z0, b.x1, b.y1, b.z1, '#3df0ff', 1);
    } else if (b.kind === 'low') {
      // snowbank
      mb.box(b.x0, 0, b.z0, b.x1, b.y1 * 0.7, b.z1, '#f4f8fb'); mb.box(b.x0 + 1, b.y1 * 0.6, b.z0 + 0.3, b.x1 - 1, b.y1, b.z1 - 0.3, '#ffffff');
    } else if (b.kind === 'pillar') {
      mb.box(b.x0, 0, b.z0, b.x1, b.y1, b.z1, '#2a1f55');
      for (const y of [3, 9, 15]) mb.box(b.x0 - 0.1, y, b.z0 - 0.1, b.x1 + 0.1, y + 0.4, b.z1 + 0.1, ['#ff3df0', '#3df0ff', '#ffe03d'][(y / 6) | 0], 1);
    } else mb.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b.col);
  }
  // decoration
  for (const d of map.deco) {
    if (d.k === 'crystal') { const s = d.s; mb.box(d.x - s * 0.4, 0, d.z - s * 0.4, d.x + s * 0.4, s * 1.9, d.z + s * 0.4, '#ff4d3d', 0.75, 0.6); mb.box(d.x + s * 0.4, 0, d.z - s * 0.2, d.x + s * 0.9, s * 1.5, d.z + s * 0.3, '#ff7a3d', 0.75, -0.4); }
    else if (d.k === 'pine') { const s = d.s * 2; mb.box(d.x - 0.5 * s, 0, d.z - 0.5 * s, d.x + 0.5 * s, 2 * s, d.z + 0.5 * s, '#6b4a2f'); for (let i = 0; i < 3; i++) { const w = (3 - i) * 1.4 * s; mb.box(d.x - w, 2 * s + i * 2.2 * s, d.z - w, d.x + w, 2 * s + i * 2.2 * s + 2.6 * s, d.z + w, i % 2 ? '#2f6a4a' : '#3a7a55'); mb.box(d.x - w * 0.8, 2 * s + i * 2.2 * s + 2.6 * s, d.z - w * 0.8, d.x + w * 0.8, 2 * s + i * 2.2 * s + 3 * s, d.z + w * 0.8, '#ffffff'); } }
    else if (d.k === 'house') {
      const x = d.x, z = d.z, s = Math.sign(x); mb.box(x - 7, 0, z - 8, x + 7, 9, z + 8, d.c);
      for (let i = 0; i < 4; i++) mb.box(x - 7.5 + i * 0.9, 9 + i * 1.2, z - 8.5, x + 7.5 - i * 0.9, 10.2 + i * 1.2, z + 8.5, i % 2 ? '#7a3b2e' : '#8a4535');
      mb.box(x - s * 7.05, 0, z - 1.5, x - s * 7.15, 5.5, z + 1.5, '#6b3f22');   // door
      for (const wz of [z - 5, z + 5]) mb.box(x - s * 7.05, 4, wz - 1.5, x - s * 7.2, 6.8, wz + 1.5, '#bfe6ff', 0.3);
      mb.box(x - s * 9, 0, z + 9.5, x - s * 8, 1.2, z + 10.3, '#4a7fd0');   // mailbox
    }
  }
  // boost pads
  for (const p of map.pads) { mb.box(p.x - p.w, 0, p.z - p.d, p.x + p.w, 0.14, p.z + p.d, '#1fd6ff', 0.6); for (let i = 0; i < 3; i++) { const z = p.z - p.d + 1 + i * 2.2; mb.box(p.x - 1.4, 0.15, z, p.x - 0.2, 0.2, z + 0.6, '#ffffff', 1, 0.7); mb.box(p.x + 0.2, 0.15, z, p.x + 1.4, 0.2, z + 0.6, '#ffffff', 1, -0.7); } }
  return mb.build();
}
// the lobby plaza (behind the start)
function buildLobbyMesh() {
  const mb = new MeshB();
  for (let x = -28; x < 28; x += 4) for (let z = -62; z < -10; z += 4) mb.box(x, -1, z, x + 4, 0, z + 4, ((x + z) / 4 & 1) ? '#ffd166' : '#ffbe3d');
  mb.box(-30, 0, -64, 30, 3, -62, '#ff4d6d'); mb.box(-30, 0, -64, -28, 3, -10, '#ff4d6d'); mb.box(28, 0, -64, 30, 3, -10, '#ff4d6d');
  // podium blocks
  mb.box(-2.5, 0, -56, 2.5, 3, -51, '#ffd166', 0.15); mb.box(-8.5, 0, -56, -3.5, 2, -51, '#d6dde6', 0.1); mb.box(3.5, 0, -56, 8.5, 1.3, -51, '#d08a4a', 0.1);
  // a big sign
  mb.box(-14, 6, -63, 14, 14, -62, '#2a1f55'); for (let i = 0; i < 7; i++) mb.box(-12 + i * 3.6, 8, -62.05, -10 + i * 3.6, 12, -61.9, ['#ff4d6d', '#ffd166', '#5ad1ff', '#7cf27c'][i % 4], 1);
  return mb.build();
}
