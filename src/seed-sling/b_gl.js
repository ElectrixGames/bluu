/* ============================================================
   RENDERER: WebGL2. Everything is lit, colored boxes: static meshes for the world and
   instanced boxes for characters, plants and effects. A sun shadow map follows the camera.
   ============================================================ */
const $ = (id) => document.getElementById(id);
const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const M4 = {
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(l, r, b, t, n, f) { const o = new Float32Array(16); o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n); o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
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
const VS = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
  layout(location=3) in vec4 iR0; layout(location=4) in vec4 iR1; layout(location=5) in vec4 iR2; layout(location=6) in vec4 iCol; layout(location=7) in float iA;
  uniform mat4 uVP; uniform mat4 uLVP; uniform vec3 uCam;
  out vec3 vN; out vec4 vC; out float vE; out float vD; out vec3 vW; out float vA; out float vP; out vec4 vL;
  void main(){ vec4 p = vec4(aPos,1.0); vec3 w = vec3(dot(iR0,p), dot(iR1,p), dot(iR2,p));
    vec3 n = vec3(dot(iR0.xyz,aNor), dot(iR1.xyz,aNor), dot(iR2.xyz,aNor));
    float pat = step(1.5, aCol.a); vP = pat;
    vN = normalize(n); vC = vec4(aCol.rgb*iCol.rgb, 1.0); vE = max(aCol.a - pat*2.0, iCol.a); vW = w; vD = length(w-uCam); vA = iA;
    vL = uLVP*vec4(w + vN*0.06, 1.0);
    gl_Position = uVP*vec4(w,1.0); }`;
const GL = {
  gl: null, cv: null, prog: null, w: 1, h: 1, instN: 0, instCap: 0, instData: null, shadowOn: true, shadowSize: 2048,
  init(cv) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    this.prog = this.mk(VS, `#version 300 es
      precision highp float; precision highp sampler2DShadow;
      in vec3 vN; in vec4 vC; in float vE; in float vD; in vec3 vW; in float vA; in float vP; in vec4 vL;
      uniform float uAmb; uniform vec3 uSun; uniform vec3 uSky; uniform vec3 uGnd; uniform vec3 uSunC; uniform vec3 uFog; uniform vec2 uFogR; uniform float uTime;
      uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uNext; uniform float uNextZ; uniform vec3 uCamP;
      uniform sampler2DShadow uShadow; uniform float uShadowOn; uniform float uTexel;
      out vec4 o;
      float shadow(){
        vec3 c = vL.xyz/vL.w*0.5+0.5;
        if (uShadowOn < 0.5 || c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
        float s = 0.0;
        for (int i=-1;i<=1;i++) for (int j=-1;j<=1;j++) s += texture(uShadow, vec3(c.xy + vec2(i,j)*uTexel, c.z - 0.0015));
        float edge = smoothstep(0.0, 0.08, min(min(c.x,1.0-c.x), min(c.y,1.0-c.y)));
        return mix(1.0, s/9.0, edge);
      }
      void main(){
        vec3 n = normalize(vN);
        vec3 base = vC.rgb;
        if (vP > 0.5) {
          // chunky blocks: a two-tone checker in 2x2 blocks, bevelled edges and pixel speckles
          vec2 uv = (abs(n.x) > 0.5 ? vW.zy : abs(n.y) > 0.5 ? vW.xz : vW.xy) * 0.5;
          vec2 cell = floor(uv + 0.0001), f = fract(uv + 0.0001);
          base *= mod(cell.x + cell.y, 2.0) < 0.5 ? 1.0 : 0.88;
          float e = min(min(f.x, 1.0-f.x), min(f.y, 1.0-f.y));
          base *= mix(0.72, 1.0, smoothstep(0.0, 0.06, e));
          vec2 inner = abs(f - 0.5);
          base *= 1.0 - 0.07*step(0.3, max(inner.x, inner.y))*step(max(inner.x, inner.y), 0.34);
          vec2 px = floor(uv*8.0);
          float h = fract(sin(dot(px + n.xy*13.0 + n.z*7.0, vec2(12.9898,78.233)))*43758.5453);
          base *= 0.94 + 0.1*h;
        }
        float d = max(dot(n, uSun), 0.0) * shadow();
        vec3 amb = mix(uGnd, uSky, n.y*0.5+0.5) * uAmb;
        vec3 c = base * (amb + uSunC*d);
        c = mix(c, vC.rgb*1.5, clamp(vE,0.0,1.0));
        // distance fog takes the sky's own colour in that direction, so far things melt into the sky
        // instead of a flat wall; ahead of the next zone it leans toward that zone's colours
        vec3 dv = normalize(vW - uCamP);
        vec3 fc = mix(uHor, uTop, pow(clamp(dv.y, 0.0, 1.0), 0.55));
        fc = mix(fc, uNext, smoothstep(uNextZ - 25.0, uNextZ + 70.0, vW.z) * 0.7);
        fc = mix(fc, uFog, 0.25);
        vec3 fd = vW-uCamP; float f = clamp((length(vec3(fd.x, fd.y*0.3, fd.z))-uFogR.x)/(uFogR.y-uFogR.x), 0.0, 1.0);
        c = mix(c, fc, f*f*(3.0-2.0*f)*(1.0-clamp(vE-0.5,0.0,0.5)));
        o = vec4(c, vA);
      }`);
    this.depth = this.mk(VS, `#version 300 es
      precision mediump float; out vec4 o; void main(){ o = vec4(1.0); }`);
    this.sky = this.mk(`#version 300 es
      const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
      out vec2 vP; void main(){ vP = P[gl_VertexID]; gl_Position = vec4(vP,0.9999,1.0); }`,
      `#version 300 es
      precision highp float; in vec2 vP; uniform mat4 uInv; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform float uStars; uniform float uTime; uniform float uClouds; uniform vec3 uNext; uniform float uNextK; out vec4 o;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ vec4 a = uInv*vec4(vP,1.0,1.0), b = uInv*vec4(vP,-1.0,1.0); vec3 d = normalize(a.xyz/a.w-b.xyz/b.w);
        vec3 c = mix(uHor, uTop, pow(clamp(d.y,0.0,1.0),0.55));
        // down the canyon, the horizon glows with the next zone's colours
        c = mix(c, uNext, uNextK * pow(max(d.z, 0.0), 3.0) * (1.0 - smoothstep(-0.05, 0.4, d.y)));
        float s = max(dot(d,uSun),0.0); c += vec3(1.0,0.95,0.8)*pow(s,400.0)*1.4 + vec3(1.0,0.85,0.6)*pow(s,10.0)*0.18*(1.0-uStars);
        if (d.y > 0.02 && uClouds > 0.0) {   // soft blocky clouds drifting by
          vec2 cp = d.xz/d.y*0.9 + vec2(uTime*0.012, 0.0);
          float cl = n2(floor(cp*6.0)/6.0*3.0) * 0.65 + n2(cp*7.0)*0.35;
          c = mix(c, vec3(1.0), smoothstep(0.58, 0.72, cl) * uClouds * clamp(d.y*3.0,0.0,1.0) * 0.85);
        }
        if (uStars > 0.0 && d.y > -0.1) { vec2 g = floor(vec2(atan(d.z,d.x)*90.0, d.y*100.0)); float r = h(g); if (r > 0.984) c += vec3(0.85,0.9,1.0)*uStars*(0.5+0.5*sin(uTime*2.0+r*90.0)); }
        o = vec4(c,1.0); }`);
    // unit cube (pos, normal, white)
    const v = []; const F = [[[1, 0, 0], [[.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5], [.5, -.5, .5]]], [[-1, 0, 0], [[-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5], [-.5, -.5, -.5]]], [[0, 1, 0], [[-.5, .5, -.5], [-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5]]], [[0, -1, 0], [[-.5, -.5, .5], [-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5]]], [[0, 0, 1], [[.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5], [-.5, -.5, .5]]], [[0, 0, -1], [[-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5], [.5, -.5, -.5]]]];
    this.CUBE = F;
    for (const [n, q] of F) { const sh = n[1] > 0 ? 1 : n[1] < 0 ? 0.62 : n[0] ? 0.88 : 0.94; for (const i of [0, 1, 2, 0, 2, 3]) v.push(...q[i], ...n, sh, sh, sh, 0); }
    this.cube = this.vao(new Float32Array(v));
    this.instBuf = gl.createBuffer(); this.ident = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ident); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1]), gl.STATIC_DRAW);
    this.instCap = 8192; this.instData = new Float32Array(this.instCap * 17);
    // the shadow map
    this.shadowSize = QUALITY.weak ? 1024 : 2048;   // capped: 2048 is plenty for a 40-block area
    this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.shFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.shadowOn = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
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
  bindInst(buf, offset) {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (let i = 0; i < 5; i++) { const loc = 3 + i; gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, i < 4 ? 4 : 1, gl.FLOAT, false, 68, (offset || 0) * 68 + i * 16); gl.vertexAttribDivisor(loc, 1); }
  },
  resize() {
    const dpr = Math.max(0.6, Math.min(window.devicePixelRatio || 1, QUALITY.low ? 1 : QUALITY.dpr) * QUALITY.scale), w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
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
  drawScene(prog, statics, solidOnly) {
    const gl = this.gl;
    for (const s of statics) { if (!s || !s.n) continue; gl.bindVertexArray(s.vao); this.bindInst(this.ident); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.n, 1); }
    gl.bindVertexArray(this.cube.vao); this.bindInst(this.instBuf);
    const solidN = this.alphaStart < 0 ? this.instN : this.alphaStart;
    if (solidN) gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, solidN);
    if (!solidOnly && this.alphaStart >= 0 && this.instN > this.alphaStart) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      this.bindInst(this.instBuf, this.alphaStart);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.instN - this.alphaStart);
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  },
  frame(cam, env, statics, t) {
    const gl = this.gl; this.resize();
    // upload this frame's boxes once
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf); gl.bufferData(gl.ARRAY_BUFFER, this.instData.subarray(0, this.instN * 17), gl.STREAM_DRAW);
    // 1) the sun's view, for shadows: an ortho box around what the camera looks at
    const shOn = this.shadowOn && QUALITY.shadows && !QUALITY.low && env.shadow !== false;
    const S = env.shadowR || 38, f = cam.focus || cam.at;
    const sx = Math.round(f[0] / 2) * 2, sy = Math.round(f[1] / 2) * 2, sz = Math.round(f[2] / 2) * 2;
    const LV = M4.look([sx + env.sun[0] * 120, sy + env.sun[1] * 120, sz + env.sun[2] * 120], [sx, sy, sz], [0, 1, 0]);
    const LVP = M4.mul(M4.ortho(-S, S, -S, S, 10, 260), LV);
    if (shOn) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFb); gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.depth); gl.uniformMatrix4fv(this.depth.u.uVP, false, LVP);
      gl.colorMask(false, false, false, false); gl.cullFace(gl.FRONT);
      this.drawScene(this.depth, env.shadowStatics || statics, true);
      gl.cullFace(gl.BACK); gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    // 2) the camera's view
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(env.hor[0], env.hor[1], env.hor[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const VP = this.VP = this.viewProj(cam);
    gl.useProgram(this.sky); gl.depthMask(false);
    gl.uniformMatrix4fv(this.sky.u.uInv, false, invert(VP)); gl.uniform3fv(this.sky.u.uTop, env.top); gl.uniform3fv(this.sky.u.uHor, env.hor); gl.uniform3fv(this.sky.u.uNext, env.next || env.hor); gl.uniform1f(this.sky.u.uNextK, env.nextK || 0); gl.uniform3fv(this.sky.u.uSun, env.sun); gl.uniform1f(this.sky.u.uStars, env.stars || 0); gl.uniform1f(this.sky.u.uTime, t); gl.uniform1f(this.sky.u.uClouds, env.clouds == null ? 1 : env.clouds);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    const p = this.prog; gl.useProgram(p);
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniformMatrix4fv(p.u.uLVP, false, LVP); gl.uniform3fv(p.u.uCam, cam.eye);
    gl.uniform3fv(p.u.uSun, env.sun); gl.uniform3fv(p.u.uSky, env.sky); gl.uniform3fv(p.u.uGnd, env.gnd); gl.uniform3fv(p.u.uSunC, env.sunC); gl.uniform3fv(p.u.uFog, env.fog); gl.uniform2fv(p.u.uFogR, env.fogR); gl.uniform3fv(p.u.uTop, env.top); gl.uniform3fv(p.u.uHor, env.hor); gl.uniform3fv(p.u.uNext, env.next || env.hor); gl.uniform1f(p.u.uNextZ, env.nextZ == null ? 1e6 : env.nextZ); gl.uniform3fv(p.u.uCamP, cam.eye); gl.uniform1f(p.u.uTime, t); gl.uniform1f(p.u.uAmb, env.amb == null ? 1 : env.amb);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(p.u.uShadow, 0); gl.uniform1f(p.u.uShadowOn, shOn ? 1 : 0); gl.uniform1f(p.u.uTexel, 1 / this.shadowSize);
    this.drawScene(p, statics, false);
  },
  viewProj(cam) { return M4.mul(M4.persp(cam.fov * Math.PI / 180, innerWidth / Math.max(1, innerHeight), 0.1, QUALITY.far + 60), M4.look(cam.eye, cam.at, cam.up || [0, 1, 0])); },
  // is a box (a static chunk's bounds) at least partly on screen?
  inView(m, b) {
    let l = 0, r = 0, d = 0, u = 0, n = 0, f = 0;
    for (let i = 0; i < 8; i++) {
      const x = i & 1 ? b[3] : b[0], y = i & 2 ? b[4] : b[1], z = i & 4 ? b[5] : b[2];
      const cx = m[0] * x + m[4] * y + m[8] * z + m[12], cy = m[1] * x + m[5] * y + m[9] * z + m[13], cz = m[2] * x + m[6] * y + m[10] * z + m[14], cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (cx < -cw) l++; if (cx > cw) r++; if (cy < -cw) d++; if (cy > cw) u++; if (cz < -cw) n++; if (cz > cw) f++;
    }
    return l < 8 && r < 8 && d < 8 && u < 8 && n < 8 && f < 8;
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
  inv[15] = a[0] * a[5] * a[10] - a[0] * a[7] * a[9] - a[4] * a[1] * a[10] + a[4] * a[2] * a[9] + a[8] * a[1] * a[6] - a[8] * a[2] * a[5];
  let det = a[0] * inv[0] + a[1] * inv[4] + a[2] * inv[8] + a[3] * inv[12]; det = 1 / det; for (let i = 0; i < 16; i++) inv[i] *= det; return inv;
}
const IS_MOBILE = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
// weak: a phone or a small laptop (most Chromebooks). low: the "Low graphics" setting (starts on for weak devices).
// scale: drops a little on its own if frames get slow, so the game holds 60fps.
const QUALITY = { weak: IS_MOBILE || (navigator.hardwareConcurrency || 8) <= 4, low: false, dpr: IS_MOBILE ? 1.5 : 2, shadows: true, scale: 1, far: 300 };
QUALITY.low = QUALITY.weak;
function setLowGraphics(on) { QUALITY.low = !!on; QUALITY.far = on ? 210 : 300; QUALITY.scale = 1; }
