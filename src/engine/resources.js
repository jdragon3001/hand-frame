// Pictures shared by all effects: the camera in stage space, its past, masks, depth, motion, the empty room.
import { Program, Target, PingPong, FULL_VS, makeTexture } from '../gl/gl.js';
import { cropFor, camToStage } from './crop.js'; export { cropFor, camToStage };
import { PRELUDE, HIST_LAYERS, HIST_FPS } from './prelude.js';

const IO = '\nin vec2 v_uv; out vec4 fragColor;\n';
const CAM_FS = PRELUDE + `uniform vec4 crop; uniform float gain;` + IO + `void main(){ vec2 p=crop.xy+v_uv*crop.zw; fragColor=vec4(texture(src,vec2(p.x,1.-p.y)).rgb*gain,1.); }`;
const COPY_FS = PRELUDE + IO + `void main(){ fragColor=vec4(texture(src,v_uv).rgb,1.); }`;
// raw masks arrive small, in camera space; smooth in time, then snap to picture edges (joint bilateral upsample)
const MASK_FS = PRELUDE + `uniform vec4 crop; uniform sampler2D prev; uniform float keep; uniform int arms;
float seg(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 e=b-a;float t=sat(dot(p-a,e)/max(dot(e,e),1e-9));return length(p-a-e*t)-mix(ra,rb,t);}
float armAt(vec2 uv){vec2 p=sq(uv);float d=1e9;for(int h=0;h<2;h++){if(handOn[h]<.5)continue;int o=h*21;vec2 w=sq(lm[o].xy);float s=max(distance(w,sq(lm[o+9].xy)),distance(sq(lm[o+5].xy),sq(lm[o+17].xy))*1.35);if(distance(p,w)>s*4.)continue;for(int f=0;f<5;f++){int k=o+f*4+1;d=min(d,seg(p,w,sq(lm[k].xy),s*.16,s*.13));for(int j=0;j<3;j++)d=min(d,seg(p,sq(lm[k+j].xy),sq(lm[k+j+1].xy),s*.10,s*.085));}vec2 dir=normalize(w-sq(lm[o+9].xy));d=min(d,seg(p,w,w+dir*s*2.4,s*.21,s*.34));}return 1.-smoothstep(-6.*px.y,6.*px.y,d);}` + IO + `void main(){
  vec2 p=crop.xy+v_uv*crop.zw; vec2 uv=vec2(p.x,1.-p.y); vec3 c=texture(cam,v_uv).rgb; vec2 t=1./vec2(textureSize(src,0));
  float s=0.,w=0.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 o=vec2(x,y); vec2 q=uv+o*t; vec2 cs=(vec2(q.x,1.-q.y)-crop.xy)/crop.zw;
    vec3 d=texture(cam,cs).rgb-c; float k=exp(-dot(o,o)*.22-dot(d,d)*60.); s+=k*texture(src,q).r; w+=k; }
  float m=s/max(w,1e-4); if(arms>0) m=max(m,armAt(v_uv)); fragColor=vec4(mix(m,texture(prev,v_uv).r,keep),0,0,1); }`;
const PLATE_FS = PRELUDE + `uniform sampler2D prev; uniform float rate;` + IO + `void main(){
  vec4 o=texture(prev,v_uv); vec2 e=px*14.; float m=max(texture(person,v_uv).r,max(max(texture(person,v_uv+e).r,texture(person,v_uv-e).r),max(texture(person,v_uv+vec2(e.x,-e.y)).r,texture(person,v_uv+vec2(-e.x,e.y)).r)));
  m=max(m,texture(hand,v_uv).r); vec3 c=texture(cam,v_uv).rgb; float room=1.-smoothstep(.04,.25,m);
  float k=room*max(rate,(1.-o.a)*.5); fragColor=vec4(mix(o.rgb,c,o.a<.01&&room>.5?1.:k),min(1.,o.a+room*.06)); }`;
// where nothing was ever seen, borrow the nearest known room colours
const PULL_FS = PRELUDE + `uniform float lod;` + IO + `void main(){ vec4 s=vec4(0); vec2 t=1./vec2(textureSize(src,0)); for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec4 c=texture(src,v_uv+(vec2(x,y)-.5)*t); s+=vec4(c.rgb*c.a,c.a);} fragColor=s.a>1e-3?vec4(s.rgb/s.a,min(1.,s.a)):vec4(0); }`;
const PUSH_FS = PRELUDE + `uniform sampler2D low;` + IO + `void main(){ vec4 a=texture(src,v_uv), b=texture(low,v_uv); fragColor=vec4(mix(b.rgb,a.rgb,a.a),max(a.a,b.a)); }`;
// dense motion: Lucas-Kanade on a small pyramid, coarse to fine
const LK_FS = PRELUDE + `uniform sampler2D now, before, guess;` + IO + `float L(sampler2D t,vec2 u){return luma(texture(t,u).rgb);}
void main(){ vec2 t=1./res; vec2 g=texture(guess,v_uv).rg; float a=1e-3,b=0.,c=1e-3,d=0.,e=0.;
 for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){ vec2 u=v_uv+vec2(x,y)*t; float w=exp(-float(x*x+y*y)*.12);
  float ix=(L(now,u+vec2(t.x,0))-L(now,u-vec2(t.x,0)))*.5, iy=(L(now,u+vec2(0,t.y))-L(now,u-vec2(0,t.y)))*.5, it=L(now,u)-L(before,u-g);
  a+=w*ix*ix; b+=w*ix*iy; c+=w*iy*iy; d+=w*ix*it; e+=w*iy*it; }
 float det=a*c-b*b; vec2 v=det>1e-7?-vec2(c*d-b*e,a*e-b*d)/det:vec2(0); v=clamp(v,-2.,2.)*t; fragColor=vec4(g+v,0,1); }`;

export class Resources {
  constructor(gl, w, h, blit) {
    this.gl = gl; this.w = w; this.h = h; this.blit = blit; this.crop = [1, 0, -1, 1];
    const P = (fs, n) => new Program(gl, FULL_VS, fs, n);
    this.pCam = P(CAM_FS, 'camera'); this.pCopy = P(COPY_FS, 'copy'); this.pMask = P(MASK_FS, 'mask'); this.pPlate = P(PLATE_FS, 'plate');
    this.pPull = P(PULL_FS, 'pull'); this.pPush = P(PUSH_FS, 'push'); this.pLK = P(LK_FS, 'flow');
    this.cam = new Target(gl, w, h); this.black = new Target(gl, 2, 2); this.white = new Target(gl, 2, 2); this.white.clear(1, 1, 1, 1);
    this.camRaw = gl.createTexture(); this.raw = {}; this.hist = null; this.head = -1; this.count = 0; this.lastPush = -1; this.now = 0;
    this.hand = this.black; this.camFrames = 0;
  }
  dispose() { // everything this object made; the same picture may be reachable twice, which is harmless
    const gl = this.gl, free = (x) => { if (!x || typeof x !== 'object' || x === gl) return; if (x instanceof WebGLTexture) gl.deleteTexture(x); else if (x instanceof WebGLFramebuffer) gl.deleteFramebuffer(x); else if (x.dispose) x.dispose(); else if (Array.isArray(x) || Object.getPrototypeOf(x) === Object.prototype) Object.values(x).forEach(free); };
    Object.values(this).forEach(free);
  }
  /** Shows camera pixels in the stage: covers it, mirrored. src: anything texImage2D takes. */
  setCamera(src, sw, sh, mirror = true, gain = 1) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.camRaw);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.crop = cropFor(sw, sh, this.w / this.h, mirror);
    this.cam.bind(); if (this.pCam.use()) this.pCam.set({ src: this.camRaw, crop: this.crop, gain }).draw();
    this.camFrames++;
  }
  /** kind: 'person' | 'depth'; data: Uint8Array or Float32Array 0..1, camera space, top row first. */
  setRaw(kind, data, w, h) {
    const gl = this.gl, f = data instanceof Float32Array;
    let r = this.raw[kind];
    if (!r || r.w !== w || r.h !== h) { if (r) gl.deleteTexture(r.tex); r = this.raw[kind] = { w, h, tex: gl.createTexture() }; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r.tex);
    f ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, data) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  /** Brings every needed map up to date with the camera picture just set. */
  update(needs, uniforms, now, camIsNew) {
    this.now = now; const gl = this.gl;
    if (needs.has('plate')) needs.add('person');
    const smooth = (kind, keep, scale) => {
      const raw = this.raw[kind]; if (!raw) return;
      const pp = (this['_' + kind] ||= new PingPong(gl, this.w * scale, this.h * scale, { format: 'rgba16f' }));
      if (!this.pMask.use()) return;
      pp.write.bind(); this.pMask.set({ ...uniforms, cam: this.cam, src: raw.tex, prev: pp.read, crop: this.crop, arms: kind === 'person' ? 1 : 0, keep: raw.seen ? keep : 0, res: [pp.write.w, pp.write.h] }).draw(); raw.seen = true; pp.swap();
      this[kind] = pp.read;
    };
    if (camIsNew) {
      if (needs.has('person')) smooth('person', 0.25, 0.5);
      if (needs.has('depth')) smooth('depth', 0.7, 0.5);
      if (needs.has('plate')) this.updatePlate(uniforms);
      if (needs.has('flow')) this.updateFlow(uniforms);
      if (needs.has('history')) this.pushHistory(now);
    }
  }
  pushHistory(now) {
    const gl = this.gl;
    if (!this.hist) {
      this.hw = Math.round(this.w / 2); this.hh = Math.round(this.h / 2);
      this.hist = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.hist);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, this.hw, this.hh, HIST_LAYERS);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
      this.histFbo = gl.createFramebuffer(); this.lastPush = now - 1 / HIST_FPS;
    }
    let steps = Math.min(HIST_LAYERS, Math.floor((now - this.lastPush) * HIST_FPS + 0.35)); if (steps < 1) return;
    if (now - this.lastPush > 0.5) { steps = 1; this.lastPush = now; } else this.lastPush += steps / HIST_FPS;
    while (steps--) {
      this.head = (this.head + 1) % HIST_LAYERS; this.count = Math.min(HIST_LAYERS, this.count + 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.histFbo);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.hist, 0, this.head);
      gl.viewport(0, 0, this.hw, this.hh); if (this.pCopy.use()) this.pCopy.set({ src: this.cam }).draw();
    }
  }
  updatePlate(u) {
    const gl = this.gl, w = this.w / 2, h = this.h / 2;
    const pp = (this.plateKnown ||= new PingPong(gl, w, h, { format: 'rgba16f' }));
    if (this.person && this.pPlate.use()) { pp.write.bind(); this.pPlate.set({ ...u, cam: this.cam, person: this.person, hand: this.hand, prev: pp.read, rate: 0.03 }).draw(); pp.swap(); }
    if (this.camFrames % 8 && this.plate) return;
    if (!this.pyr) { this.pyr = []; for (let i = 1; i < 9; i++) this.pyr.push({ down: new Target(gl, w >> i, h >> i, { format: 'rgba16f' }), up: new Target(gl, w >> i, h >> i, { format: 'rgba16f' }) }); this.plate = new Target(gl, w, h, { format: 'rgba16f' }); }
    let prev = pp.read; for (const l of this.pyr) { l.down.bind(); if (!this.pPull.use()) return; this.pPull.set({ src: prev }).draw(); prev = l.down; }
    let low = prev; for (let i = this.pyr.length - 2; i >= -1; i--) { const t = i < 0 ? this.plate : this.pyr[i].up; t.bind(); if (!this.pPush.use()) return; this.pPush.set({ src: i < 0 ? pp.read : this.pyr[i].down, low }).draw(); low = t; }
  }
  updateFlow(u) {
    const gl = this.gl, a = this.w / this.h;
    if (!this.lk) { this.lk = [36, 72, 144, 288].map((h) => ({ img: new PingPong(gl, h * a, h, { mips: false }), out: new Target(gl, h * a, h, { format: 'rgba16f' }) })); this.lkBig = new Target(gl, this.w, this.h, { mips: true }); }
    this.blit(this.cam, this.lkBig); this.lkBig.mipmap();
    let guess = this.black;
    for (const l of this.lk) {
      l.img.swap(); l.img.read.bind(); if (!this.pCopy.use()) return; this.pCopy.set({ src: this.lkBig }).draw();
      l.out.bind(); if (!this.pLK.use()) return; this.pLK.set({ ...u, now: l.img.read, before: l.img.write, guess, res: [l.out.w, l.out.h] }).draw(); guess = l.out;
    }
    this.flow = guess;
  }
  uniforms() {
    return {
      cam: this.cam, person: this.person || this.white, hand: this.hand, depth: this.depth || this.black, flow: this.flow || this.black, plate: this.plate || this.cam,
      hist: this.hist, histHead: this.head, histCount: this.count, histAge: Math.max(0, this.now - this.lastPush),
    };
  }
}
