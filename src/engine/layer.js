// Runs one effect: compiles its passes, keeps its memory, turns a picture into a picture.
import { Program, Target, PingPong, FULL_VS, makeTexture } from '../gl/gl.js';
import { PRELUDE } from './prelude.js';

const paramDecl = (d) => Object.entries(d.params || {}).map(([k, p]) => `uniform ${p.type === 'color' ? 'vec3' : 'float'} u_${k};`).join('\n');
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);

export function defaults(def) { return Object.fromEntries(Object.entries(def.params || {}).map(([k, p]) => [k, p.value])); }

export class Layer {
  /** @param def effect definition (see src/effects/README.md) */
  constructor(gl, def, w, h) {
    this.gl = gl; this.def = def; this.w = w; this.h = h; this.age = 0; this.seed = Math.random() * 100;
    const passes = def.passes || [{ frag: def.frag }];
    const names = passes.filter((p) => p.name).map((p) => p.name);
    const tex = Object.keys(def.textures || {});
    const head = PRELUDE + paramDecl(def) + '\n' + [...names.map((n) => `uniform sampler2D pass_${n};`), ...tex.map((n) => `uniform sampler2D ${n};`), ...(def.uniforms || []).map((u) => `uniform ${u};`)].join('\n') + '\n' + (def.common || '') + '\n';
    this.passes = passes.map((p, i) => {
      const last = i === passes.length - 1;
      const end = last && !p.draw
        ? 'in vec2 v_uv; out vec4 fragColor; void main(){ vec4 c=effect(v_uv); fragColor=vec4(mix(texture(src,v_uv).rgb,c.rgb,layerMix),1.); }'
        : p.draw ? '' : 'in vec2 v_uv; out vec4 fragColor; void main(){ fragColor=effect(v_uv); }';
      const vs = p.draw ? head + p.vert : FULL_VS;
      const fs = head + (p.frag || 'vec4 effect(vec2 uv){return texture(src,uv);}') + '\n' + end;
      const size = () => (p.size ? p.size : [this.w * (p.scale || 1), this.h * (p.scale || 1)]);
      const opts = { format: p.format || 'rgba8', filter: p.filter, wrap: p.wrap, mips: p.mips };
      const pass = { ...p, last, prog: new Program(gl, vs, fs, `${def.id}/${p.name || i}`) };
      const mk = () => { const [a, b] = size(); return p.persist ? new PingPong(gl, a, b, opts) : new Target(gl, a, b, opts); };
      pass.target = last || p.into ? null : mk(); pass.make = mk;
      return pass;
    });
    this.byName = Object.fromEntries(this.passes.filter((p) => p.name).map((p) => [p.name, p]));
    this.out = new Target(gl, w, h);
    this.input = def.mips ? new Target(gl, w, h, { mips: true }) : null;
    this.textures = {};
    for (const [k, make] of Object.entries(def.textures || {})) {
      const c = make(); // a canvas, or {width,height,data,format}
      if (c.data) this.textures[k] = makeTexture(gl, c.width, c.height, c);
      else {
        const t = makeTexture(gl, c.width, c.height, { mips: c.mips !== false });
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        if (c.mips !== false) gl.generateMipmap(gl.TEXTURE_2D);
        this.textures[k] = t;
      }
    }
    this.state = {};
  }
  get ready() { return this.passes.every((p) => p.prog.ready); }
  get error() { return this.passes.map((p) => p.prog.error).find(Boolean) || null; }
  /** Values after twist and music have pushed the knobs. */
  resolve(params, ctx) {
    const v = {};
    for (const [k, p] of Object.entries(this.def.params || {})) {
      let x = params?.[k] ?? p.value;
      if (p.type === 'color') { v['u_' + k] = typeof x === 'string' ? hex(x) : x; continue; }
      if (p.type === 'choice') { v['u_' + k] = Math.max(0, p.options.indexOf(x)); continue; }
      if (typeof x === 'boolean') x = +x;
      const span = p.max - p.min;
      if (p.twist && ctx.twist != null) x += ctx.twist * span * (typeof p.twist === 'number' ? p.twist : 1);
      if (p.music && ctx.audio?.on) x += (ctx.audio[p.musicBand || 'beat'] || 0) * p.music * span;
      v['u_' + k] = p.wrap ? p.min + ((((x - p.min) % span) + span) % span) : Math.min(p.max, Math.max(p.min, x));
    }
    return v;
  }
  /** @returns {WebGLTexture} */
  render(srcTex, ctx, params, mix = 1) {
    const gl = this.gl;
    if (!this.ready) return srcTex;
    if (this.input) {
      ctx.blit(srcTex, this.input); this.input.mipmap(); srcTex = this.input.tex;
    }
    const shared = { ...ctx.uniforms, ...this.resolve(params, ctx), ...this.textures, src: srcTex, seed: this.seed, layerMix: mix, frame: this.age };
    if (this.def.frame) Object.assign(shared, this.def.frame({ ...ctx, layer: this, state: this.state, params, values: shared }) || {});
    for (const p of this.passes) {
      const n = p.repeat || 1;
      for (let i = 0; i < n; i++) {
        const into = p.into ? this.byName[p.into] : p;
        const t = p.last ? this.out : p.persist ? into.target.write : (into.target.write || into.target);
        for (const q of this.passes) if (q.name && q.target) shared['pass_' + q.name] = (q.target.read || q.target).tex;
        if (!p.prog.use()) return srcTex;
        t.bind();
        if (p.draw) {
          if (p.clear !== false) { gl.clearColor(...(p.clear || [0, 0, 0, 1])); gl.clear(gl.COLOR_BUFFER_BIT); }
          if (p.blend) { gl.enable(gl.BLEND); p.blend === 'add' ? gl.blendFunc(gl.ONE, gl.ONE) : gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
        }
        p.prog.set({ ...shared, res: [t.w, t.h], iter: i });
        if (p.draw) {
          const count = typeof p.count === 'function' ? p.count(this.w, this.h) : p.count;
          gl.drawArrays(gl[{ points: 'POINTS', lines: 'LINES', triangles: 'TRIANGLES', strip: 'TRIANGLE_STRIP' }[p.draw]], 0, count);
          gl.disable(gl.BLEND);
        } else p.prog.draw();
        if (p.persist && !p.last) p.target.swap();
        if (p.mips) (p.target.read || p.target).mipmap();
      }
    }
    this.age++;
    return this.out.tex;
  }
  dispose() {
    for (const p of this.passes) { p.prog.dispose(); p.target?.dispose(); }
    this.out.dispose(); this.input?.dispose();
    for (const t of Object.values(this.textures)) this.gl.deleteTexture(t);
  }
}
