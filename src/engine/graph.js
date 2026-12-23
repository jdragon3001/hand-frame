// The live node graph: every step as a small moving picture, joined by wires with light running through them. Drawn onto the stage, so it is in recordings.
import { Program, FULL_VS } from '../gl/gl.js';
const QVS = `#version 300 es
precision highp float; uniform vec4 box; uniform vec2 stage; out vec2 q; void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); q=(c-.5)*(box.zw+28.); vec2 p=box.xy+q; gl_Position=vec4(p/stage*2.-1.,0.,1.); }`;
const NFS = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform vec4 box; uniform sampler2D pic, words; uniform vec4 crop; uniform vec3 accent; uniform float alpha, gray, row, rows, hot; uniform vec2 ports; uniform vec3 ears;
float rr(vec2 p,vec2 b,float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
void main(){ vec2 h=box.zw*.5; float bar=17.; float d=rr(q,h,4.); float a=1.-smoothstep(-.6,.6,d); vec3 c=vec3(.035,.038,.044); vec2 ph=vec2(h.x-3.,h.y-bar*.5-2.5); vec2 pc=q-vec2(0.,-bar*.5+.5); vec2 u=pc/ph*.5+.5; float inP=1.-smoothstep(-.5,.5,rr(pc,ph,2.)); vec4 t=texture(pic,crop.xy+u*crop.zw); vec3 p=gray>.5?vec3(t.r)*mix(vec3(1.),accent,.55):t.rgb; if(gray>1.5){ float n=18., i=(floor(u.x*n)+.5)/n, v=i<.5?mix(ears.x,ears.y,i*2.):mix(ears.y,ears.z,i*2.-1.); p=accent*step(abs(fract(u.x*n)-.5),.34)*step(u.y,.06+v*.86)*(.55+.45*u.y); } c=mix(c,p*.62,inP);
  vec2 w=vec2((q.x+h.x-7.)/190.,(h.y-q.y)/bar); if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){ float g=texture(words,vec2(w.x,(row+w.y)/rows)).a; c=mix(c,vec3(.90,.92,.94),g); }
  float ln=smoothstep(1.1,.2,abs(d+.5)); c=mix(c,mix(vec3(.30,.32,.36),accent,hot),ln); float sh=exp(-max(d,0.)/7.)*.45*(1.-a); 
  float k=0.; for(int i=0;i<2;i++){ float on=i==0?ports.x:ports.y; vec2 pp=q-vec2(i==0?-h.x:h.x,0.); float r=length(pp); k=max(k,on*(1.-smoothstep(3.2,4.2,r))); } c=mix(c,accent,k); a=max(a,k); o=vec4(c*a,a+sh*(1.-a))*alpha; }`;
const WVS = `#version 300 es
precision highp float; uniform vec2 a,b,stage; uniform float width; out float s, e, L; vec2 bz(float t){ float k=max(abs(b.x-a.x)*.5,24.); vec2 c=a+vec2(k,0.), d=b-vec2(k,0.); float i=1.-t; return i*i*i*a+3.*i*i*t*c+3.*i*t*t*d+t*t*t*b; }
void main(){ float t=float(gl_VertexID/2)/40.; e=float(gl_VertexID&1)*2.-1.; vec2 p=bz(t), n=normalize(bz(min(t+.01,1.))-bz(max(t-.01,0.))); L=distance(a,b); s=t; p+=vec2(-n.y,n.x)*e*width; gl_Position=vec4(p/stage*2.-1.,0.,1.); }`;
const WFS = `#version 300 es
precision highp float; in float s,e,L; out vec4 o; uniform vec3 accent; uniform float time, alpha, width, beat; void main(){ float d=abs(e)*width; float core=smoothstep(1.5,.6,d); float x=fract(s*L/90.-time*.9); float pulse=exp(-pow((x-.5)*9.,2.)); float g=exp(-d*d/9.)*pulse; vec3 c=mix(vec3(.42,.45,.50),accent,pulse*.9); float a=core*.85+g*(.5+.5*beat); o=vec4(c*a,min(a,1.)*.9)*alpha; }`;
export function createGraph(engine) {
  const gl = engine.gl, node = new Program(gl, QVS, NFS, 'graph node'), wire = new Program(gl, WVS, WFS, 'graph wire'); const cv = new OffscreenCanvas(380, 34 * 12), g = cv.getContext('2d'), tex = gl.createTexture(); let labels = '', shown = 0, up = 0, seat = 'low', seatAt = -9, seen = 1;
  function words(list) { const k = list.join('|'); if (k === labels) return; labels = k; g.clearRect(0, 0, cv.width, cv.height); g.font = '500 21px "SF Mono", ui-monospace, Menlo, monospace'; g.fillStyle = '#fff'; g.textBaseline = 'middle'; list.forEach((t, i) => g.fillText(t, 0, 34 * i + 18)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); }
  return {
    draw(ctx, scene, { on = true, accent = [0.1, 1, 0.18], raise = 0, pane = null } = {}) {
      shown += ((on ? 1 : 0) - shown) * Math.min(1, ctx.dt * 9); if (shown < 0.01 || !node.use() || !wire.use()) return; const R = engine.res, u = ctx.uniforms, tall = engine.aspect < 1;
      const stack = (engine.stacks.get('live') || []).filter((e) => e.tex).slice(0, 5); const steps = [{ n: 'camera', t: R.cam.tex }, ...stack.map((e) => ({ n: e.def.name.toLowerCase(), t: e.tex })), { n: 'pane', t: scene.read.tex, hot: 1 }];
      const extra = [{ n: 'hands', t: R.hand.tex || R.hand, gray: 1 }]; for (const [k, n] of [['person', 'person'], ['depth', 'depth']]) if (engine.needs?.has(k) && R[k]) extra.push({ n, t: R[k].tex || R[k], gray: 1 }); if (u.level > 0.001) extra.push({ n: 'sound', t: R.black.tex, gray: 2 });
      const W = 1080 * engine.aspect, S = [W, 1080], span = Math.min(W * (tall ? 0.92 : 0.62), steps.length * 190), nw = Math.min(142, (span / steps.length) * 0.78), nh = (nw * 9) / 16 + 19, low = (tall ? 300 : 205) + (up += (raise - up) * Math.min(1, ctx.dt * 6)), lift = (1 - shown) * -40;
      // it never covers the pane: when the hands hang low it fades over to the top left corner, and back again
      const foot = pane ? Math.min(...pane.map((q) => q[1])) * 1080 : 1080, want = foot < low + nh / 2 + (seat === 'low' ? -10 : 50) ? 'top' : 'low'; if (want === seat) seen = Math.min(1, seen + ctx.dt * 6); else if (Math.abs(u.time - seatAt) > 1.2 && (seen = Math.max(0, seen - ctx.dt * 9)) === 0) { seat = want; seatAt = u.time; } // moves at once, but not twice within a second
      const y = seat === 'low' ? low : 1080 - nh / 2 - (raise ? 84 : 44);
      const cx = seat === 'low' || tall ? W / 2 : span / 2 + 70; // the top corner, clear of the face
      steps.forEach((s, i) => { s.x = cx + (i - (steps.length - 1) / 2) * (span / steps.length); s.y = y + lift + Math.sin(i * 1.7) * 9; }); extra.forEach((s, i) => { s.x = cx + (i - (extra.length - 1) / 2) * nw * 1.35 - span / steps.length * 0.3; s.y = y + lift - nh - 34; s.small = 1; }); const all = [...steps, ...extra]; words(all.map((s) => s.n));
      const now = engine.tmpPane(scene); steps.at(-1).t = now; scene.read.bind(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const common = { stage: S, accent, alpha: shown * seen, time: u.time, beat: u.beat };
      wire.use(); const line = (a, b) => { wire.set({ ...common, a: [a.x + nw / 2, a.y], b: [b.x - nw / 2, b.y], width: 7 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 82); }; for (let i = 1; i < steps.length; i++) line(steps[i - 1], steps[i]); for (const e of extra) line(e, e.n === 'hands' ? steps.at(-1) : steps[Math.min(1, steps.length - 1)]);
      node.use(); const ca = engine.aspect, crop = ca > 16 / 9 ? [0, 0, 1, 1] : [0, 0.5 - (ca * 9) / 32, 1, (ca * 9) / 16]; all.forEach((s, i) => { node.set({ ...common, box: [s.x, s.y, nw, nh], pic: s.t, words: tex, crop, gray: s.gray || 0, row: i, rows: 12, ears: [u.bass, u.mid, u.high], hot: s.hot || 0, ports: [i && !s.small ? 1 : 0, s.hot ? 0 : 1] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
      gl.disable(gl.BLEND);
    },
    get error() { return node.error || wire.error; }, finish() { node.finish(); wire.finish(); },
  };
}
