import { quadToUnit } from './pane.js';
// Joins everything drawn: camera -> outside look -> panes (each with its own look) -> hands in front -> overlay.
import { createGL, Program, Target, PingPong, FULL_VS } from '../gl/gl.js';
import { PRELUDE } from './prelude.js';
import { Layer } from './layer.js';
import { Resources } from './resources.js';
import { Skeleton } from './overlay.js';

const IO = '\nin vec2 v_uv; out vec4 fragColor;\n';
// The last step, over everything: what is bright glows into what is dark, as through a camera lens.
const LENS_FS = PRELUDE + `uniform float bloom;` + IO + `void main(){ vec3 c=texture(src,v_uv).rgb, b=vec3(0.); for(int l=2;l<7;l++){ float r=exp2(float(l))*.8; vec2 e=r*px*1.; vec3 s=vec3(0.); for(int k=0;k<4;k++){ float a=float(k)*1.5708+float(l); s+=textureLod(src,v_uv+e*vec2(cos(a),sin(a)),float(l)).rgb; } s*=.25; s=max(s-.07,0.); b+=s*s*(l<4?.5:.8); }
  b*=bloom*(1.-.65*smoothstep(.15,.8,luma(c))); c=1.-(1.-c)*(1.-min(b,.92)); float g=hash21(gl_FragCoord.xy+floor(time*24.)*17.)-.5; fragColor=vec4(c+g/160.,1.); }`;
const BLIT_FS = `#version 300 es
precision highp float; uniform sampler2D src; in vec2 v_uv; out vec4 o; void main(){ o=vec4(texture(src,v_uv).rgb,1.); }`;
// the room outside: dim, soft, less colour, a coloured light, a gentle vignette
const inverse3 = (m) => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C); return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x * k); }; // columns first or rows first, it is the same rule
const clampStep = (v, to, by) => v + Math.max(-by, Math.min(by, to - v));
const GRADE_FS = PRELUDE + `uniform float gDim,gBlur,gMono,gTint,gVignette,gLift; uniform vec3 gColor;` + IO + `void main(){
  vec3 c=gBlur>.5?srcBlur(v_uv,gBlur).rgb:texture(src,v_uv).rgb; float tint=1.-pow(1.-gTint,1.8); vec3 lampC=pow(gColor,vec3(1.45)); c=mix(c,vec3(luma(c)),1.-pow(1.-gMono,1.8));
  vec3 l=toLin(c); float y=luma(l), deep=smoothstep(.1,.45,gDim); vec2 q=(v_uv-.5)*vec2(min(aspect,1.4),1.);
  // one coloured lamp from the upper left, its cooler echo from the right: light that falls off, not a filter
  vec2 a=(v_uv-vec2(.16,.7))*vec2(aspect,1.), b=(v_uv-vec2(.96,.42))*vec2(aspect,1.); vec3 cool=vec3(gColor.b*.8,gColor.g*.4,gColor.r); float la=.17+1.35*exp(-dot(a,a)*1.5), lb=.34*exp(-dot(b,b)*2.4);
  l=mix(l,(l*1.7+y*.12)*(lampC*1.25*la+cool*lb),tint); l*=1.-gVignette*smoothstep(.25,.95,length(q));
  float avg=luma(toLin(textureLod(src,vec2(.5),12.).rgb)), keep=pow(1.-gDim,1.6); // a bright room goes down further, so the pane is always the brightest thing
  l*=keep*mix(1.,min(1.,.024/max(avg*keep,1e-3)),deep);
  float who=0.; if(gLift*deep>.01){ for(int i=0;i<16;i++){ float r=sqrt((float(i)+.5)/16.)*.085, w=float(i)*2.39996; who+=texture(person,v_uv+vec2(cos(w)/aspect,sin(w))*r).r; } who/=16.; } l*=mix(1.,mix(.3,1.45,smoothstep(.1,.95,who)),gLift*deep); /* wide and soft: the finder is a few pictures behind you, and a crisp outline would trail like a ghost */ l=mix(l,max(l-.0022,0.)/(1.+3.5*l),deep); l=mix(l,l*mix(.35,1.25,smoothstep(.002,.05,luma(l))),deep*.8); // true blacks, and white walls that do not compete
  fragColor=vec4(toSrgb(l),1.); }`;
// the pane is a lamp: its mean colour, taken all over it and smoothed over a fifth of a second, falls on what is near
const SPILL_FS = PRELUDE + `uniform sampler2D prev; uniform float seen;` + IO + `void main(){ vec3 s=vec3(0.); for(int y=0;y<6;y++)for(int x=0;x<8;x++){ vec2 k=(vec2(x,y)+.5)/vec2(8.,6.); s+=toLin(texture(src,mix(mix(quad[3],quad[2],k.x),mix(quad[0],quad[1],k.x),k.y)).rgb); } fragColor=vec4(mix(s/48.,texelFetch(prev,ivec2(0),0).rgb,seen),1.); }`;
const PHOTO_FS = PRELUDE + `uniform mat3 back; uniform float flash,wide;` + IO + `void main(){ vec3 q=back*vec3(paneUV(v_uv),1.); vec3 c=texture(src,q.xy/q.z/vec2(wide,1.)).rgb; fragColor=vec4(mix(c,vec3(1.),flash),1.); }`; // a frozen pane: the picture it had, wherever it hangs now
const COMP_FS = (trans) => PRELUDE + `uniform sampler2D scene, picA, picB, spill; uniform float presence, t, edge, edgeGlow, front, inverted, handLight, glass; uniform vec3 edgeColor;
vec3 A(vec2 uv){return texture(picA,uv).rgb;} vec3 B(vec2 uv){return texture(picB,uv).rgb;}
${trans || 'vec4 transition(vec2 uv, vec2 p, float t){ return vec4(mix(A(uv),B(uv),smoothstep(0.,1.,t)),1.); }'}
` + IO + `void main(){
  vec3 bg=texture(scene,v_uv).rgb; float d=quadSDF(v_uv); float a=1.-smoothstep(-.75,.75,d); if(inverted>.5)a=1.-a;
  vec3 c=bg; float show=presence;
  float G=inverted>.5?0.:glass*smoothstep(8.,70.,min(length((quad[0]-quad[2])/px),length((quad[1]-quad[3])/px))); vec2 nrm=vec2(quadSDF(v_uv+vec2(px.x*2.,0.))-d,quadSDF(v_uv+vec2(0.,px.y*2.))-d); nrm/=max(length(nrm),1e-4); // the pane is a slab of glass: a cut edge bends and splits what lies behind it, catches light, and shines into the air around it
  if(a>0.){ float bv=G*smoothstep(15.,0.,-d), far=bv*bv*34.; vec2 u=v_uv-nrm*px*far; vec4 k; if(t>=1.){ k=vec4(B(u),1.); if(far>.5){ k.r=B(u-nrm*px*far*.35).r; k.b=B(u+nrm*px*far*.35).b; } } else k=transition(u,paneUV(u),t);
    vec2 L=vec2(sin(paneAngle*1.4-.7+(paneCenter.x-.5)*2.4),cos(paneAngle*1.4-.7+(paneCenter.x-.5)*2.4)); float catchL=pow(max(dot(nrm,L),0.),4.)+.45*pow(max(-dot(nrm,L),0.),6.); float rim=smoothstep(7.,2.,-d)*smoothstep(-.5,1.2,-d);
    vec2 pu=paneUV(v_uv); float w=pu.x+pu.y*.45-(.5+paneAngle*1.6+(paneCenter.x-.5)*2.2); float sheen=(exp(-w*w*90.)+.6*exp(-(w-.17)*(w-.17)*900.))*.075;
    k.rgb+=G*(vec3(1.,.98,.95)*(catchL*rim*.95+sheen*smoothstep(.0,.25,pu.y))+k.rgb*rim*.55); c=mix(c,k.rgb,a*show*k.a); }
  if(inverted<.5&&d>0.){ vec3 lamp=texelFetch(spill,ivec2(0),0).rgb; c=toSrgb(toLin(c)+toLin(texture(cam,v_uv).rgb)*lamp*(1.2*exp(-d/70.)+.8*exp(-d/280.)+G*.7*exp(-d/420.))*handLight*show*(1.+G)+lamp/max(max(lamp.r,max(lamp.g,lamp.b)),.15)*G*show*(.16*exp(-d/5.)+.05*exp(-d/26.))); }
  float line=exp(-abs(d)*abs(d)/(edge*edge+.01))*step(.01,edge), glow=exp(-max(abs(d),0.)/18.)*edgeGlow; c+=edgeColor*(line+glow)*show;
  float slim=min(length((quad[0]-quad[3])/px),length((quad[1]-quad[2])/px)), near=clamp(slim*.1,4.,13.); float tip=1e5; for(int i=0;i<4;i++) tip=min(tip,length((v_uv-quad[i])/px)); float h=texture(hand,v_uv).r*front*mix(1.,smoothstep(near*.3,near,tip),step(d,1.)); /* the corners reach the very tips */ if(h>.004&&d<=1.&&inverted<.5) for(int k=0;k<2;k++){ // a palm that only nibbles the side edge is left out, so the edge runs straight from tip to tip; a finger that truly crosses still shows in front
    vec2 A0=quad[k==0?0:1]/px, A1=quad[k==0?3:2]/px, e=A1-A0; float len=max(length(e),1.); vec2 mid=(quad[0]+quad[1]+quad[2]+quad[3])/px*.25, n=vec2(-e.y,e.x)/len; float w=dot(mid-A0,n); if(w<0.){n=-n;w=-w;}
    float deep=min(len*.16,min(w*.45,36.)), s=dot(v_uv/px-A0,n); if(s<deep) h*=mix(1.,texture(hand,v_uv+n*(deep-s)*px).r*front,smoothstep(deep,deep*.6,s)); } vec3 lit=toLin(texelFetch(spill,ivec2(0),0).rgb); lit/=max(max(lit.r,max(lit.g,lit.b)),.02); vec3 hc=mix(d>0.&&inverted<.5?c:bg,toSrgb(toLin(texture(cam,v_uv).rgb)*mix(vec3(1.,.62,.6),lit,.35)*1.2),handLight<=0.?0.:mix(handLight*exp(-d/190.),max(handLight,.92),step(d,0.))); c=mix(c,hc,h*show); // the pane lights the fingers, and fades up the arm
  fragColor=vec4(c,1.); }`;

export class Engine {
  constructor(canvas, { w = 1920, h = 1080, effects, transitions = new Map(), handMask = null }) {
    canvas.width = w; canvas.height = h; this.canvas = canvas; this.gl = createGL(canvas); this.effects = effects; this.transitions = transitions;
    this.pBlit = new Program(this.gl, FULL_VS, BLIT_FS, 'blit'); this.pBlit.finish(); this.pLens = new Program(this.gl, FULL_VS, LENS_FS, 'lens');
    this.pGrade = new Program(this.gl, FULL_VS, GRADE_FS, 'grade'); this.pSpill = new Program(this.gl, FULL_VS, SPILL_FS, 'pane light'); this.spills = new Map(); this.pPhoto = new Program(this.gl, FULL_VS, PHOTO_FS, 'photo'); this.stills = new Map();
    this.comp = new Map(); this.stacks = new Map(); this.skeleton = new Skeleton(this.gl); this.makeHandMask = handMask; this.frameNo = 0;
    this.resize(w, h);
  }
  resize(w, h) {
    const gl = this.gl; this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h; this.aspect = w / h;
    for (const s of this.stacks.values()) s.forEach((e) => e.layer?.dispose()); this.stacks.clear();
    for (const s of this.stills.values()) { s.now.dispose(); s.now = new Target(gl, w, h, {}); } this.lift = 0; // photos outlive a change of shape; the person is not known yet
    this.scene?.dispose(); this.scene = new PingPong(gl, w, h); this.tmp?.dispose(); this.tmp = new Target(gl, w, h, { mips: true });
    this.res?.dispose(); this.handMask?.dispose?.(); this.res = new Resources(gl, w, h, (s, t) => this.blit(s, t));
    this.handMask = this.makeHandMask ? this.makeHandMask(gl, w, h) : null;
  }
  /** A copy of the picture so far, small, so the graph can show it while drawing on it. */
  tmpPane(scene) { if (!this.small) this.small = new Target(this.gl, 320, 180, {}); const gl = this.gl; if (this.smallAt !== this.frameNo) { this.smallAt = this.frameNo; gl.disable(gl.BLEND); this.blit(scene.read, this.small); } return this.small.tex; }
  blit(src, target) {
    const gl = this.gl; if (target) target.bind(); else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); }
    this.pBlit.use(); this.pBlit.set({ src }).draw();
  }
  def(id) { return this.effects.get(id); }
  /** Layers wanted by a look, with their live state kept between frames under `key`. */
  stack(key, look) {
    const old = this.stacks.get(key) || []; const used = new Set();
    const list = (look?.layers || []).filter((l) => l.on !== false && this.def(l.id)).map((l) => {
      const def = this.def(l.id); let e = old.find((o) => !used.has(o) && o.def === def && (o.uid === l.uid || !l.uid)) || { def, uid: l.uid };
      used.add(e); e.layer ||= new Layer(this.gl, def, this.w, this.h); e.spec = l; return e;
    });
    for (const o of old) if (!used.has(o)) o.layer.dispose();
    if (list.length) this.stacks.set(key, list); else this.stacks.delete(key);
    return list;
  }
  dropStill(key) { const s = this.stills.get(key); if (!s) return; s.now.dispose(); s.pic.dispose(); this.stills.delete(key); }
  /** The first time: keep the picture and where it was. After that: the kept picture, moved with the pane. */
  photo(p, c, u, dt) {
    let s = this.stills.get(p.key); if (!s) { s = { now: new Target(this.gl, this.w, this.h, {}), pic: new Target(this.gl, this.w, this.h, {}), back: inverse3(p.shape.inv), flash: 1, wide: this.aspect }; this.stills.set(p.key, s); this.blit(this.runStack(p.key, p.look, c), s.pic); }
    if (!this.pPhoto.use()) return s.pic.tex; s.flash = Math.max(0, s.flash - dt * 4); s.now.bind(); this.pPhoto.set({ ...u, src: s.pic, back: s.back, wide: s.wide, flash: s.flash * s.flash }).draw(); return s.now;
  }
  drop(key) { this.dropStill(key); this.spills.get(key)?.dispose(); this.spills.delete(key); (this.stacks.get(key) || []).forEach((e) => e.layer.dispose()); this.stacks.delete(key); }
  needsOf(look, set) { for (const l of look?.layers || []) if (l.on !== false) for (const n of this.def(l.id)?.needs || []) set.add(n); return set; }
  runStack(key, look, ctx, input = this.res.cam.tex) {
    let t = input;
    for (const e of this.stack(key, look)) {
      const x = e.def.media ? ctx.mediaUniforms?.(e.spec) : null;
      if (e.def.media && !x) continue;
      t = e.layer.render(t, x ? { ...ctx, uniforms: { ...ctx.uniforms, ...x } } : ctx, e.spec.params, e.spec.mix ?? 1);
      e.tex = t;
    }
    return t;
  }
  compProgram(id) {
    let p = this.comp.get(id || ''); if (!p) { p = new Program(this.gl, FULL_VS, COMP_FS(id && this.transitions.get(id)?.frag), 'pane ' + (id || 'fade')); this.comp.set(id || '', p); }
    return p.ready ? p : (this.comp.get('') || p);
  }
  /**
   * One screen refresh.
   * f = { now, dt, camera:{src,w,h,mirror,gain}|null (only when new), lm: Float32Array(126) stage uv, handOn:[a,b],
   *   panes:[{key, shape:PaneShape, presence, look, prevLook, t, transition, twist, live}], outside:{look, grade}, inverted,
   *   edge:{width,glow,color}, skeleton:{...}|null, audio, mediaUniforms(spec), overlay(engine,ctx) }
   */
  frame(f) {
    const gl = this.gl, r = this.res; this.frameNo++;
    const base = {
      aspect: this.aspect, px: [1 / 1080 / this.aspect * (f.refScale || 1), 1 / 1080 * (f.refScale || 1)], res: [this.w, this.h], time: f.now % 3600, dt: f.dt,
      lm: f.lm, handOn: f.handOn, beat: 0, bass: 0, mid: 0, high: 0, level: 0, ...(f.audio?.on ? f.audio.uniforms : {}),
      quad: [0, 0, 1, 0, 1, 1, 0, 1], paneInv: [1, 0, 0, 0, 1, 0, 0, 0, 1], open: 1, paneCenter: [0.5, 0.5], paneAngle: 0, paneAspect: this.aspect,
    };
    const needs = new Set(['hand']);
    for (const p of f.panes) { this.needsOf(p.look, needs); if (p.prevLook) this.needsOf(p.prevLook, needs); }
    this.needsOf(f.outside.look, needs); this.sharpMaps = new Set(needs); if ((f.outside.grade?.lift ?? 0) > .01) needs.add('person'); f.extraNeeds?.forEach((n) => needs.add(n)); this.needs = needs;
    if (f.camera) r.setCamera(f.camera.src, f.camera.w, f.camera.h, f.camera.mirror !== false, f.camera.gain || 1);
    if (this.handMask && (f.camera || f.moved) && (f.handOn[0] || f.handOn[1])) r.hand = this.handMask.render({ cam: r.cam.tex, lm: f.lm, handOn: f.handOn, aspect: this.aspect, w: this.w, h: this.h }) || r.black;
    else if (!(f.handOn[0] || f.handOn[1])) r.hand = r.black;
    r.update(needs, { ...base, ...r.uniforms() }, f.now, !!f.camera);
    const uni = { ...base, ...r.uniforms() };
    const ctx = { engine: this, gl, now: f.now, dt: f.dt, blit: (s, t) => this.blit(s, t), uniforms: uni, audio: f.audio, twist: null, mediaUniforms: f.mediaUniforms };
    this.ctx = ctx;
    // outside
    const out = this.runStack('outside', f.outside.look, ctx);
    const g = f.outside.grade || {}; this.blit(out, this.tmp); if ((g.blur || 0) > 0.5 || (g.dim ?? 0) > 0.1) this.tmp.mipmap();
    this.scene.write.bind();
    if (this.pGrade.use()) this.pGrade.set({ ...uni, src: this.tmp, gDim: g.dim ?? 0, gBlur: g.blur ?? 0, gMono: g.mono ?? 0, gTint: g.tint ?? 0, gVignette: g.vignette ?? 0, gLift: this.lift = clampStep(this.lift ?? 0, r.person ? g.lift ?? 0 : 0, f.dt * 2), gColor: g.color || [1, 1, 1] }).draw();
    this.scene.swap();
    for (const p of f.panes) {
      if (p.presence <= 0.002) continue;
      const s = p.shape, u = { ...uni, quad: s.quad.flat(), paneInv: s.inv, open: s.open, paneCenter: s.center, paneAngle: s.angle, paneAspect: s.sheetAspect };
      const A1 = this.aspect, whole = f.inverted && { quad: [0, 1, 1, 1, 1, 0, 0, 0], paneInv: quadToUnit([[0, 1], [A1, 1], [A1, 0], [0, 0]]), open: 1, paneCenter: [0.5, 0.5], paneAngle: 0, paneAspect: A1 }; // inside out: the effect fills the whole stage, so it is laid out on that, not on the pane it leaves free
      const c = { ...ctx, uniforms: whole ? { ...u, ...whole } : u, twist: p.twist ?? null, pane: p };
      let B; if (p.photo) B = this.photo(p, c, u, f.dt); else { this.dropStill(p.key); B = this.runStack(p.key, p.look, c); } const tr = p.prevLook && p.t < 1; const A = tr ? this.runStack(p.key + ':old', p.prevLook, c) : B;
      if (!tr && this.stacks.has(p.key + ':old')) this.drop(p.key + ':old');
      const prog = this.compProgram(tr ? p.transition : ''); if (!prog.use()) continue;
      let sp = this.spills.get(p.key); const fresh = !sp; if (!sp) this.spills.set(p.key, sp = new PingPong(this.gl, 1, 1, { format: 'rgba16f' }));
      if (this.pSpill.use()) { sp.write.bind(); this.pSpill.set({ ...u, src: B, prev: sp.read, seen: fresh ? 0 : Math.exp(-f.dt / 0.2) }).draw(); sp.swap(); } prog.use(); this.scene.write.bind();
      prog.set({ ...u, glass: f.glass ?? 0.7, spill: sp.read, scene: this.scene.read, picA: A, picB: B, t: tr ? p.t : 1, presence: p.presence, edge: f.edge?.width ?? 0, edgeGlow: f.edge?.glow ?? 0, edgeColor: f.edge?.color || [1, 1, 1], front: p.front ?? 1, inverted: f.inverted ? 1 : 0, handLight: f.handLight ?? 0.35 }).draw();
      this.scene.swap();
    }
    if (f.skeleton) { this.scene.read.bind(); this.skeleton.draw(uni, f.skeleton); }
    f.overlay?.(this, ctx, this.scene);
    f.beforePresent?.(this, ctx);
    if (!(f.bloom > 0.01) || !this.pLens.ready) return this.blit(this.scene.read, null);
    this.blit(this.scene.read, this.tmp); this.tmp.mipmap(); this.pLens.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); this.pLens.set({ ...uni, src: this.tmp, bloom: f.bloom }).draw();
  }
  /** Shader errors of everything in use, for the interface and tests. */
  errors() { return [...this.stacks.values()].flat().map((e) => e.layer.error).concat([...this.comp.values()].map((p) => p.error), [this.pGrade.error, this.skeleton.p.error]).filter(Boolean); }
}
