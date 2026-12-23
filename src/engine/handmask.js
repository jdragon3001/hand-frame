// Which pixels are hand. The tracked bones say roughly where each finger is; the picture decides the exact edge:
// near the outline every pixel is compared with the finger's own colour just inside and the background's just outside.
import { Program, Target, FULL_VS } from '../gl/gl.js'; import { PRELUDE } from './prelude.js';
const IO = '\nin vec2 v_uv; out vec4 o;\n';
const SEG = [0,1,1,2,2,3,3,4,5,6,6,7,7,8,9,10,10,11,11,12,13,14,14,15,15,16,17,18,18,19,19,20,0,5,0,9,0,13,0,17,5,9,9,13,13,17];
const FS = PRELUDE + `uniform int seg[46]; uniform sampler2D low;
float R(int i){ int f=i<4?0:(i-4)/3; if(i>=20) return .115; if(i>=16) return .150; if(i<4) return i==0?.135:i==1?.115:i==2?.096:.084; int j=(i-4)%3; float k=f==3?.86:f==1?1.04:1.; return k*(j==0?.098:j==1?.084:.074); }
` + IO + `void main(){ vec2 p=sq(v_uv); float best=1e9, br=0., bs=1.; vec2 bp=vec2(0), bn=vec2(0,1); float pr=0.; vec3 C=texture(cam,v_uv).rgb;
 for(int h=0;h<2;h++){ if(handOn[h]<.35)continue; int k=h*21; vec2 w=sq(lm[k].xy); float s=max(distance(w,sq(lm[k+9].xy)),distance(sq(lm[k+5].xy),sq(lm[k+17].xy))*1.35); if(distance(p,sq(lm[k+9].xy))>s*2.6)continue;
  for(int i=0;i<23;i++){ vec2 a=sq(lm[k+seg[i*2]].xy),b=sq(lm[k+seg[i*2+1]].xy),e=b-a; float t=sat(dot(p-a,e)/max(dot(e,e),1e-9)); vec2 q=a+e*t; float r=s*R(i); float d=length(p-q)/r; if(d<best){ best=d; br=r; bp=q; bs=s; bn=(p-q)/max(length(p-q),1e-5);} }
  vec2 dir=normalize(w-sq(lm[k+9].xy)); vec2 a=w, e=dir*s*1.5; float t=dot(p-a,e)/dot(e,e); float d=length(p-a-e*sat(t))/(s*.27); if(t>0.&&d<best){ best=d; br=s*.27; bp=a+e*sat(t); bs=s; bn=(p-bp)/max(length(p-bp),1e-5); } }
 if(best>1.75){ o=vec4(0); return; } float shape=1.-smoothstep(.88,1.12,best);
 float L=log2(max(br*.34*float(textureSize(low,0).y),1.)); vec3 in1=textureLod(low,unsq(bp),L).rgb, in2=textureLod(low,unsq(bp+bn*br*.45),L).rgb, out1=textureLod(low,unsq(bp+bn*br*1.95),L).rgb;
 vec3 c=toOklab(C), i1=toOklab(in1), i2=toOklab(in2), u1=toOklab(out1); vec3 W=vec3(1.,2.6,2.6); float di=min(length((c-i1)*W),length((c-i2)*W)), du=length((c-u1)*W), sep=length((i2-u1)*W);
 float col=du/max(di+du,1e-4); col=smoothstep(.34,.62,col); float trust=smoothstep(.05,.14,sep)*smoothstep(.52,.78,best)*(1.-smoothstep(1.45,1.75,best)); float m=mix(shape,col*(1.-smoothstep(1.35,1.7,best)),trust);
 o=vec4(m,best,0,1); }`;
// tidy: average with neighbours of the same colour, so the edge is clean but stays on the picture's own edge
const TIDY = PRELUDE + IO + `void main(){ vec4 a=texture(src,v_uv); if(a.g<.01&&a.r<.01){ o=vec4(0); return; } vec3 c=texture(cam,v_uv).rgb; float s=0.,w=0.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 q=v_uv+vec2(x,y)*px*1.9; vec3 d=texture(cam,q).rgb-c; float k=exp(-float(x*x+y*y)*.16-dot(d,d)*90.); s+=k*texture(src,q).r; w+=k; } o=vec4(smoothstep(.22,.78,s/w),0,0,1); }`;
export function createHandMask(gl, w, h) {
  const p = new Program(gl, FULL_VS, FS, 'hand mask'), q = new Program(gl, FULL_VS, TIDY, 'hand mask tidy'), a = new Target(gl, w / 2, h / 2), t = new Target(gl, w, h), low = new Target(gl, w / 2, h / 2, { mips: true }), copy = new Program(gl, FULL_VS, PRELUDE + IO + 'void main(){ o=texture(src,v_uv); }', 'hand copy');
  return { dispose: () => [p, q, copy, a, t, low].forEach((x) => x.dispose()), finish: () => { p.finish(); q.finish(); copy.finish(); }, get error() { return p.error || q.error; }, render(u) { if (!p.use() || !q.use() || !copy.use()) return null; const px = [1 / 1080 / u.aspect, 1 / 1080]; low.bind(); copy.set({ src: u.cam }).draw(); low.mipmap(); p.use(); a.bind(); p.set({ ...u, px, low: low.tex }); gl.uniform1iv(p.uniforms.seg.loc, SEG); p.draw(); q.use(); t.bind(); q.set({ ...u, px, src: a.tex }).draw(); return t.tex; } };
}
