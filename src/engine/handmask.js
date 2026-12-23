// First version: fingers as capsules. Replaced by the colour-refined mask from research/masks.
import { Program, Target, FULL_VS } from '../gl/gl.js'; import { PRELUDE } from './prelude.js'; import { BONES } from './overlay.js';
const FS = PRELUDE + `uniform int bones[42];
in vec2 v_uv; out vec4 o; void main(){ vec2 p=sq(v_uv); float m=0.; for(int h=0;h<2;h++){ if(handOn[h]<.5)continue; float s=max(distance(sq(lm[h*21].xy),sq(lm[h*21+9].xy)),distance(sq(lm[h*21+5].xy),sq(lm[h*21+17].xy))*1.35); float d=1e9;
 for(int i=0;i<21;i++){ vec2 a=sq(lm[h*21+bones[i*2]].xy),b=sq(lm[h*21+bones[i*2+1]].xy),e=b-a; float t=sat(dot(p-a,e)/max(dot(e,e),1e-9)); d=min(d,length(p-a-e*t)-s*mix(.105,.085,t)); } m=max(m,1.-smoothstep(-1.5*px.y,1.5*px.y,d)); } o=vec4(m,0,0,1); }`;
export function createHandMask(gl, w, h) { const p = new Program(gl, FULL_VS, FS, 'hand mask'), t = new Target(gl, w / 2, h / 2);
  return { finish: () => p.finish(), render(u) { if (!p.use()) return null; t.bind(); p.set({ ...u, px: [1 / 1080 / u.aspect, 1 / 1080] }); gl.uniform1iv(p.uniforms.bones.loc, BONES); p.draw(); return t.tex; } }; }
