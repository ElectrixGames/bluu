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
      out vec3 vN; out vec4 vC; out float vE; out float vD; out vec3 vW; out float vA; out float vP;
      void main(){ vec4 p = vec4(aPos,1.0); vec3 w = vec3(dot(iR0,p), dot(iR1,p), dot(iR2,p));
        vec3 n = vec3(dot(iR0.xyz,aNor), dot(iR1.xyz,aNor), dot(iR2.xyz,aNor));
        float pat = step(1.5, aCol.a); vP = pat;
        vN = normalize(n); vC = vec4(aCol.rgb*iCol.rgb, 1.0); vE = max(aCol.a - pat*2.0, iCol.a); vW = w; vD = length(w-uCam); vA = iA;
        gl_Position = uVP*vec4(w,1.0); }`,
      `#version 300 es
      precision highp float;
      in vec3 vN; in vec4 vC; in float vE; in float vD; in vec3 vW; in float vA; in float vP;
      uniform vec3 uLight; uniform float uTorch; uniform float uAmb; uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uGnd; uniform vec3 uSunC; uniform vec3 uFog; uniform vec2 uFogR; uniform float uTime;
      out vec4 o;
      void main(){
        vec3 n = normalize(vN);
        vec3 base = vC.rgb;
        if (vP > 0.5) {
          // blocky texture: darker bevels at block edges and little pixel speckles
          vec2 uv = abs(n.x) > 0.5 ? vW.zy : abs(n.y) > 0.5 ? vW.xz : vW.xy;
          vec2 f = fract(uv + 0.0001);
          float e = min(min(f.x, 1.0-f.x), min(f.y, 1.0-f.y));
          base *= mix(0.62, 1.0, smoothstep(0.0, 0.07, e));
          vec2 px = floor(uv*8.0) + floor(vW.y*0.0);
          float h = fract(sin(dot(px + floor(vW.xz*0.999)*vec2(3.1,7.7) + n.xy*13.0, vec2(12.9898,78.233)))*43758.5453);
          base *= 0.9 + 0.16*h;
          if (h > 0.975) base = mix(base, vec3(1.0), 0.18);
        }
        float sunK = clamp((vW.y + 4.0)/4.0, 0.0, 1.0);
        float d = max(dot(n, uSun), 0.0) * sunK;
        vec3 amb = mix(uGnd, uSky, n.y*0.5+0.5) * uAmb;
        vec3 c = base * (amb + uSunC*d);
        // torch light that follows you underground
        vec3 tl = uLight - vW; float tdist = length(tl);
        float tk = uTorch * (0.35 + 0.65*max(dot(n, tl/max(tdist,0.001)), 0.0)) / (1.0 + tdist*tdist*0.035);
        c += base * vec3(1.0, 0.82, 0.6) * tk;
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
    const P = M4.persp(cam.fov * Math.PI / 180, this.w / this.h, 0.08, 600), V = M4.look(cam.eye, cam.at, cam.up || [0, 1, 0]), VP = M4.mul(P, V);
    this.VP = VP;
    // sky
    gl.useProgram(this.sky); gl.depthMask(false);
    const inv = invert(VP); gl.uniformMatrix4fv(this.sky.u.uInv, false, inv); gl.uniform3fv(this.sky.u.uTop, env.top); gl.uniform3fv(this.sky.u.uHor, env.hor); gl.uniform3fv(this.sky.u.uSun, env.sun); gl.uniform1f(this.sky.u.uStars, env.stars || 0); gl.uniform1f(this.sky.u.uTime, t);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    const p = this.prog; gl.useProgram(p);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3fv(p.u.uCam, cam.eye); gl.uniform3fv(p.u.uSun, env.sun); gl.uniform3fv(p.u.uSky, env.sky); gl.uniform3fv(p.u.uGnd, env.gnd); gl.uniform3fv(p.u.uSunC, env.sunC); gl.uniform3fv(p.u.uFog, env.fog); gl.uniform2fv(p.u.uFogR, env.fogR); gl.uniform1f(p.u.uTime, t); gl.uniform3fv(p.u.uLight, env.light || [0, 0, 0]); gl.uniform1f(p.u.uTorch, env.torch || 0); gl.uniform1f(p.u.uAmb, env.amb == null ? 1 : env.amb);
    // static meshes
    for (const s of statics) { if (!s || !s.n) continue; gl.bindVertexArray(s.vao); this.bindInst(this.ident, 1); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.n, 1); }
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

