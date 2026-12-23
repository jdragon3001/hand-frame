// Small WebGL2 helpers: context, targets, programs with automatic uniforms.
export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false,
    powerPreference: 'high-performance', preserveDrawingBuffer: false, desynchronized: false,
  });
  if (!gl) throw new Error('WebGL2 is not available in this browser.');
  gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  gl.getExtension('EXT_float_blend');
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(gl.createVertexArray());
  return gl;
}

const FORMATS = {
  rgba8: ['RGBA8', 'RGBA', 'UNSIGNED_BYTE', true],
  r8: ['R8', 'RED', 'UNSIGNED_BYTE', true],
  rg16f: ['RG16F', 'RG', 'HALF_FLOAT', true],
  rgba16f: ['RGBA16F', 'RGBA', 'HALF_FLOAT', true],
  rgba32f: ['RGBA32F', 'RGBA', 'FLOAT', false],
};

export function makeTexture(gl, w, h, { format = 'rgba8', filter = 'linear', wrap = 'clamp', mips = false, data = null } = {}) {
  const [i, f, t] = FORMATS[format];
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (mips) gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl[i], w, h);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl[i], w, h, 0, gl[f], gl[t], data);
  const mag = filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : mag);
  const wr = { clamp: gl.CLAMP_TO_EDGE, repeat: gl.REPEAT, mirror: gl.MIRRORED_REPEAT }[wrap];
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
  return tex;
}

/** A texture you can draw into. */
export class Target {
  constructor(gl, w, h, opts = {}) {
    this.gl = gl; this.w = Math.max(1, Math.round(w)); this.h = Math.max(1, Math.round(h)); this.opts = opts;
    this.tex = makeTexture(gl, this.w, this.h, opts);
    this.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    this.clear();
  }
  clear(r = 0, g = 0, b = 0, a = 0) { this.bind(); this.gl.clearColor(r, g, b, a); this.gl.clear(this.gl.COLOR_BUFFER_BIT); }
  bind() { this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.fbo); this.gl.viewport(0, 0, this.w, this.h); }
  mipmap() { this.gl.bindTexture(this.gl.TEXTURE_2D, this.tex); this.gl.generateMipmap(this.gl.TEXTURE_2D); }
  dispose() { this.gl.deleteTexture(this.tex); this.gl.deleteFramebuffer(this.fbo); }
}

/** Two targets that swap, for anything that remembers its last frame. */
export class PingPong {
  constructor(gl, w, h, opts) { this.a = new Target(gl, w, h, opts); this.b = new Target(gl, w, h, opts); }
  get read() { return this.a; }
  get write() { return this.b; }
  swap() { [this.a, this.b] = [this.b, this.a]; }
  dispose() { this.a.dispose(); this.b.dispose(); }
}

export const FULL_VS = `#version 300 es
out vec2 v_uv;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); v_uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

const numbered = (s) => s.split('\n').map((l, i) => `${String(i + 1).padStart(4)} ${l}`).join('\n');

/** Compiles without blocking; `ready` turns true when the driver is done. `error` holds the message if it failed. */
export class Program {
  constructor(gl, vs, fs, label = 'program') {
    this.gl = gl; this.label = label; this.uniforms = null; this.error = null;
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    this.vs = mk(gl.VERTEX_SHADER, vs); this.fs = mk(gl.FRAGMENT_SHADER, fs); this.src = { vs, fs };
    this.p = gl.createProgram();
    gl.attachShader(this.p, this.vs); gl.attachShader(this.p, this.fs); gl.linkProgram(this.p);
  }
  get ready() {
    if (this.uniforms || this.error) return !this.error;
    const gl = this.gl;
    if (this.par && !gl.getProgramParameter(this.p, this.par.COMPLETION_STATUS_KHR)) return false;
    return this.finish();
  }
  finish() {
    if (this.uniforms || this.error) return !this.error;
    const gl = this.gl;
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) {
      const v = gl.getShaderInfoLog(this.vs), f = gl.getShaderInfoLog(this.fs);
      this.error = `${this.label}: ${v || ''}${f || ''}${gl.getProgramInfoLog(this.p) || ''}`;
      const m = /ERROR: 0:(\d+)/.exec(f || v || '');
      if (m) { const n = +m[1]; this.error += '\n' + numbered(f ? this.src.fs : this.src.vs).split('\n').slice(Math.max(0, n - 4), n + 2).join('\n'); }
      console.error('[shader] ' + this.error);
      return false;
    }
    this.uniforms = {};
    let unit = 0;
    const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS);
    gl.useProgram(this.p);
    for (let i = 0; i < n; i++) {
      const u = gl.getActiveUniform(this.p, i), name = u.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(this.p, u.name);
      const e = { loc, type: u.type, size: u.size };
      if (u.type === gl.SAMPLER_2D || u.type === gl.SAMPLER_2D_ARRAY) { e.unit = unit++; gl.uniform1i(loc, e.unit); }
      this.uniforms[name] = e;
    }
    return true;
  }
  use() { if (!this.uniforms) this.finish(); if (this.error) return false; this.gl.useProgram(this.p); return true; }
  /** Sets whatever the shader really uses; anything else is ignored. */
  set(values) {
    const gl = this.gl, U = this.uniforms;
    for (const k in U) {
      const v = values[k]; if (v === undefined || v === null) continue;
      const { loc, type, unit, size } = U[k];
      switch (type) {
        case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); break;
        case gl.SAMPLER_2D_ARRAY: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, v.tex || v); break;
        case gl.FLOAT: size > 1 ? gl.uniform1fv(loc, v) : gl.uniform1f(loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(loc, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(loc, false, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(loc, v); break;
      }
    }
    return this;
  }
  draw() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  dispose() { const g = this.gl; g.deleteProgram(this.p); g.deleteShader(this.vs); g.deleteShader(this.fs); }
}
