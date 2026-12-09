/* ============================================================
   RENDERER: WebGL2 shaders for chunks, entities, sky
   ============================================================ */
const GL = {
  gl: null, cv: null, progs: {}, atlas: null, w: 0, h: 0,
  init(cv) {
    this.cv = cv;
    const gl = this.gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    const common = `
      uniform float uDay; uniform vec3 uSkyLight; uniform float uFlash; uniform vec3 uAmb;
      float curve(float v){ return pow(0.82, 15.0*(1.0-v)); }
      vec3 lightCol(float sky, float blk){
        float s = curve(sky) * uDay; float b = curve(blk);
        vec3 c = max(vec3(s)*uSkyLight + uFlash*sky, vec3(b)*vec3(1.0,0.86,0.62));
        return max(c, uAmb);
      }`;
    this.progs.chunk = this.prog(`#version 300 es
      layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec3 aL; layout(location=3) in vec3 aCol; layout(location=4) in float aAnim;
      uniform mat4 uVP; uniform vec3 uCam; uniform float uTime;
      out vec2 vUv; out vec3 vL; out vec3 vCol; out float vAnim; out float vDist;
      void main(){ vec3 p = aPos; if (aAnim > 0.5 && aAnim < 1.5) p.y += sin(uTime*1.6 + p.x*0.9 + p.z*0.7)*0.035 - 0.035;
        gl_Position = uVP * vec4(p,1.0); vUv=aUv; vL=aL; vCol=aCol; vAnim=aAnim; vDist=length(p-uCam); }`,
      `#version 300 es
      precision highp float;
      in vec2 vUv; in vec3 vL; in vec3 vCol; in float vAnim; in float vDist;
      uniform sampler2D uTex; uniform vec3 uFog; uniform vec2 uFogR; uniform float uTime; uniform float uAlpha;
      out vec4 o;` + common + `
      void main(){
        vec2 uv = vUv;
        if (vAnim > 0.5) { float N = ${ATLAS_N}.0; vec2 base = floor(uv*N)/N; vec2 loc = (uv-base)*N;
          if (vAnim < 1.5) loc = fract(loc + vec2(uTime*0.03, uTime*0.06));
          else if (vAnim < 2.5) loc = fract(loc + vec2(sin(uTime*0.4)*0.1, uTime*0.025));
          else if (vAnim < 3.5) loc = fract(loc + vec2(sin(uTime*1.3+loc.y*6.0)*0.08, uTime*0.12));
          else loc = fract(loc + vec2(uTime*0.01, uTime*0.004));
          uv = base + clamp(loc, 0.02, 0.98)/N; }
        vec4 t = texture(uTex, uv);
        if (t.a < 0.1) discard;
        vec3 lc = (vAnim > 1.5 && vAnim < 2.5) || vAnim > 2.5 ? vec3(1.0) : lightCol(vL.x, vL.y);
        vec3 c = t.rgb * vCol * lc * vL.z;
        float f = clamp((vDist - uFogR.x)/(uFogR.y-uFogR.x), 0.0, 1.0);
        o = vec4(mix(c, uFog, f), uAlpha < 1.0 ? (vAnim > 2.5 ? 0.8 : max(t.a, 0.55)) : 1.0);
      }`);
    this.progs.ent = this.prog(`#version 300 es
      layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUv; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aL;
      uniform mat4 uVP; uniform vec3 uCam; out vec2 vUv; out vec4 vCol; out vec2 vL; out float vDist;
      void main(){ gl_Position = uVP * vec4(aPos,1.0); vUv=aUv; vCol=aCol; vL=aL; vDist=length(aPos-uCam); }`,
      `#version 300 es
      precision highp float;
      in vec2 vUv; in vec4 vCol; in vec2 vL; in float vDist;
      uniform sampler2D uTex; uniform vec3 uFog; uniform vec2 uFogR; out vec4 o;` + common + `
      void main(){
        vec4 t = vUv.x < -0.5 ? vec4(1.0) : texture(uTex, vUv);
        if (t.a < 0.1) discard;
        vec3 lc = vL.x > 1.5 ? vec3(1.0) : lightCol(vL.x, vL.y);
        vec3 c = t.rgb * vCol.rgb * lc;
        float f = clamp((vDist - uFogR.x)/(uFogR.y-uFogR.x), 0.0, 1.0);
        o = vec4(mix(c, uFog, f), t.a * vCol.a);
      }`);
    this.progs.sky = this.prog(`#version 300 es
      const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
      out vec2 vP; void main(){ vP = P[gl_VertexID]; gl_Position = vec4(vP, 0.9999, 1.0); }`,
      `#version 300 es
      precision highp float;
      in vec2 vP; uniform mat4 uInv; uniform vec3 uSun; uniform vec3 uTop; uniform vec3 uHor; uniform float uStars; uniform float uTime; uniform float uClouds; uniform float uDim; uniform vec3 uFog; uniform float uRain; out vec4 o;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec4 a = uInv * vec4(vP, 1.0, 1.0); vec4 b = uInv * vec4(vP, -1.0, 1.0);
        vec3 d = normalize(a.xyz/a.w - b.xyz/b.w);
        float y = d.y;
        vec3 c = mix(uHor, uTop, clamp(pow(max(y,0.0),0.55), 0.0, 1.0));
        if (y < 0.0) c = mix(uHor, uFog, clamp(-y*3.0, 0.0, 1.0));
        if (uDim < 0.5) {
          // sunset glow
          float sd = max(dot(d, uSun), 0.0), low = 1.0 - abs(uSun.y);
          c += vec3(1.0,0.45,0.2) * pow(sd, 6.0) * low * low * 0.6 * (1.0-uRain);
          // square sun and moon
          vec3 s = uSun; vec3 up = abs(s.y) > 0.95 ? vec3(1,0,0) : vec3(0,1,0); vec3 r1 = normalize(cross(up, s)); vec3 u1 = cross(s, r1);
          float ds = dot(d, s); if (ds > 0.0) { vec2 q = vec2(dot(d,r1), dot(d,u1))/ds; if (max(abs(q.x),abs(q.y)) < 0.085) c = mix(c, vec3(1.0,0.97,0.82), 1.0-uRain*0.8); else if (max(abs(q.x),abs(q.y)) < 0.13) c += vec3(1.0,0.8,0.5)*0.15*(1.0-uRain); }
          float dm = dot(d, -s); if (dm > 0.0) { vec2 q = vec2(dot(d,r1), dot(d,u1))/dm; if (max(abs(q.x),abs(q.y)) < 0.06) c = mix(c, vec3(0.85,0.88,0.95) - (h(floor(q*60.0))*0.15), 1.0-uRain*0.8); }
          // clouds
          if (y > 0.02 && uClouds > 0.0) { vec2 cp = d.xz/d.y * 120.0 + vec2(uTime*1.5, 0.0); float n = vn(cp/24.0)*0.6 + vn(cp/9.0)*0.4; float cl = smoothstep(0.55 - uRain*0.25, 0.7 - uRain*0.2, n) * smoothstep(0.02, 0.2, y); c = mix(c, mix(vec3(1.0), uHor*0.8, 0.35+uRain*0.4) * (0.35 + 0.65*uClouds), cl*0.85); }
        } else if (uDim > 1.5) {
          c = mix(vec3(0.02,0.0,0.04), vec3(0.1,0.04,0.16), clamp(y*0.5+0.5,0.0,1.0));
        }
        // stars
        if (uStars > 0.0) { vec3 sp = floor(d*220.0); float st = step(0.9975, h(sp.xy + sp.z*7.0)); c += vec3(st) * uStars * smoothstep(-0.05, 0.2, y); }
        o = vec4(c, 1.0);
      }`);
    this.atlas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, TEX.canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.skyVao = gl.createVertexArray();
    this.entBuf = gl.createBuffer(); this.entVao = gl.createVertexArray();
    gl.bindVertexArray(this.entVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.entBuf);
    const S = 11 * 4; gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, S, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, S, 20); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, S, 36);
    gl.bindVertexArray(null);
    this.resize(); addEventListener('resize', () => this.resize());
    return true;
  },
  prog(vs, fs) {
    const gl = this.gl, mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  },
  resize() { const s = Math.min(2, devicePixelRatio || 1) * (SET.res || 1); this.w = this.cv.width = Math.round(innerWidth * s); this.h = this.cv.height = Math.round(innerHeight * s); this.gl.viewport(0, 0, this.w, this.h); },
  // upload a chunk mesh into GPU buffers
  upload(c, m) {
    const gl = this.gl;
    this.freeChunk(c);
    const mk = (part) => {
      if (!part.i.length) return null;
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, part.v, gl.STATIC_DRAW);
      const S = VSTRIDE * 4;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, S, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, S, 20);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, S, 32);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, S, 44);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, part.i, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao, vb, ib, n: part.i.length };
    };
    c.mesh = { o: mk(m.o), t: mk(m.t) };
  },
  freeChunk(c) {
    if (!c.mesh) return; const gl = this.gl;
    for (const k of ['o', 't']) { const p = c.mesh[k]; if (p) { gl.deleteVertexArray(p.vao); gl.deleteBuffer(p.vb); gl.deleteBuffer(p.ib); } }
    c.mesh = null;
  },
  setCommon(pr, env) {
    const gl = this.gl, u = pr.u;
    gl.uniform1f(u.uDay, env.day); gl.uniform3fv(u.uSkyLight, env.skyLight); gl.uniform1f(u.uFlash, env.flash); gl.uniform3fv(u.uAmb, env.amb);
    if (u.uFog) { gl.uniform3fv(u.uFog, env.fog); gl.uniform2f(u.uFogR, env.fogNear, env.fogFar); }
  },
};

/* ---------- a dynamic batch for everything that moves: mobs, items, particles, the hand ---------- */
class Batch {
  constructor() { this.a = new Float32Array(1 << 16); this.n = 0; }
  reset() { this.n = 0; }
  need(k) { if (this.n + k > this.a.length) { const b = new Float32Array(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
  v(x, y, z, u, w, r, g, b, al, ls, lb) { const a = this.a, o = this.n; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = u; a[o + 4] = w; a[o + 5] = r; a[o + 6] = g; a[o + 7] = b; a[o + 8] = al; a[o + 9] = ls; a[o + 10] = lb; this.n += 11; }
  // a box from local corner a to b, transformed by 3x4 matrix m ([r00 r01 r02 tx, r10 ...]), colored or textured per face
  box(m, x0, y0, z0, x1, y1, z1, col, light, tiles, alpha) {
    this.need(36 * 11);
    const P = (x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
    for (let f = 0; f < 6; f++) {
      const cs = FACE_V[f].map(c => P(c[0] ? x1 : x0, c[1] ? y1 : y0, c[2] ? z1 : z0));
      // light the face with a fixed sun direction
      const n = FACE_DIR[f], nx = m[0] * n[0] + m[1] * n[1] + m[2] * n[2], ny = m[4] * n[0] + m[5] * n[1] + m[6] * n[2], nz = m[8] * n[0] + m[9] * n[1] + m[10] * n[2];
      const sh = 0.62 + 0.28 * ny + 0.1 * Math.abs(nx) * 0.5 + 0.04 * nz;
      const c = Array.isArray(col[0]) ? col[f] : col, r = c[0] * sh, g = c[1] * sh, b = c[2] * sh, al = alpha == null ? 1 : alpha;
      let uv;
      if (tiles != null) { const t = typeof tiles === 'number' ? tiles : tiles[f]; const tx = (t % ATLAS_N) / ATLAS_N, ty = ((t / ATLAS_N) | 0) / ATLAS_N, s = 1 / ATLAS_N; uv = FACE_UV.map(q => [tx + clamp(q[0], 0.01, 0.99) * s, ty + clamp(q[1], 0.01, 0.99) * s]); }
      else uv = [[-1, 0], [-1, 0], [-1, 0], [-1, 0]];
      for (const k of [0, 1, 2, 0, 2, 3]) this.v(cs[k][0], cs[k][1], cs[k][2], uv[k][0], uv[k][1], r, g, b, al, light[0], light[1]);
    }
  }
  // a flat camera-facing square (particles)
  sprite(x, y, z, size, tile, col, light, cam, sub) {
    this.need(6 * 11);
    const rx = cam.rx, ry = cam.ry, rz = cam.rz, ux = cam.ux, uy = cam.uy, uz = cam.uz, s = size / 2;
    const tx = (tile % ATLAS_N) / ATLAS_N, ty = ((tile / ATLAS_N) | 0) / ATLAS_N, ts = 1 / ATLAS_N;
    const u0 = sub ? tx + sub[0] * ts : tx + 0.01 * ts, v0 = sub ? ty + sub[1] * ts : ty + 0.01 * ts, u1 = sub ? tx + sub[2] * ts : tx + 0.99 * ts, v1 = sub ? ty + sub[3] * ts : ty + 0.99 * ts;
    const c = [[x - rx * s - ux * s, y - ry * s - uy * s, z - rz * s - uz * s, u0, v1], [x + rx * s - ux * s, y + ry * s - uy * s, z + rz * s - uz * s, u1, v1], [x + rx * s + ux * s, y + ry * s + uy * s, z + rz * s + uz * s, u1, v0], [x - rx * s + ux * s, y - ry * s + uy * s, z - rz * s + uz * s, u0, v0]];
    for (const k of [0, 1, 2, 0, 2, 3]) this.v(c[k][0], c[k][1], c[k][2], c[k][3], c[k][4], col[0], col[1], col[2], col[3] == null ? 1 : col[3], light[0], light[1]);
  }
  // a long thin box from a to b (lightning, beams, rain)
  beam(a, b, w, col, light, tile) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1;
    const fx = dx / L, fy = dy / L, fz = dz / L; let ux = 0, uy = 1, uz = 0; if (Math.abs(fy) > 0.9) { ux = 1; uy = 0; }
    let sx = fy * uz - fz * uy, sy = fz * ux - fx * uz, sz = fx * uy - fy * ux; const sl = Math.hypot(sx, sy, sz); sx /= sl; sy /= sl; sz /= sl;
    const tx = sy * fz - sz * fy, ty = sz * fx - sx * fz, tz = sx * fy - sy * fx;
    const m = [sx, tx, fx, a[0], sy, ty, fy, a[1], sz, tz, fz, a[2]];
    this.box(m, -w, -w, 0, w, w, L, col, light, tile, col[3]);
  }
  draw(mode, blend) {
    if (!this.n) return; const gl = GL.gl;
    gl.bindVertexArray(GL.entVao); gl.bindBuffer(gl.ARRAY_BUFFER, GL.entBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.a.subarray(0, this.n), gl.DYNAMIC_DRAW);
    gl.drawArrays(mode == null ? gl.TRIANGLES : mode, 0, this.n / 11);
    gl.bindVertexArray(null);
  }
}
// rotation helpers for the 3x4 matrices used by Batch.box
const MAT = {
  id() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; },
  mul(a, b) { // a * b (both 3x4 affine)
    const o = new Array(12);
    for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c]; o[r * 4 + 3] = a[r * 4] * b[3] + a[r * 4 + 1] * b[7] + a[r * 4 + 2] * b[11] + a[r * 4 + 3]; }
    return o;
  },
  t(x, y, z) { return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]; },
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; },
  ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; },
  rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; },
  s(x, y, z) { return [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]; },
  chain(...ms) { return ms.reduce((a, b) => MAT.mul(a, b)); },
};
