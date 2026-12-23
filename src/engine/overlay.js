// Skeleton: green joints and thin red bones, drawn as smooth quads. Size is relative to the hand.
import { Program } from '../gl/gl.js';
export const BONES = [0,1,1,2,2,3,3,4,0,5,5,6,6,7,7,8,5,9,9,10,10,11,11,12,9,13,13,14,14,15,15,16,13,17,17,18,18,19,19,20,0,17];
const VS = `#version 300 es
precision highp float; precision highp int;
uniform vec3 lm[42]; uniform float handOn[2]; uniform float aspect; uniform int mode; uniform int bones[42]; uniform float dotR, lineR;
out vec2 v_p; flat out float v_len, v_r, v_a;
void main(){ int id=gl_InstanceID; int h=mode==0?id/21:id/21; vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.;
  vec2 a,b; float r; if(mode==1){ int i=id%21; a=b=lm[h*21+i].xy; r=dotR; } else { int i=id%21; a=lm[h*21+bones[i*2]].xy; b=lm[h*21+bones[i*2+1]].xy; r=lineR; }
  a.x*=aspect; b.x*=aspect; vec2 s0=lm[h*21].xy*vec2(aspect,1.), s9=lm[h*21+9].xy*vec2(aspect,1.), s5=lm[h*21+5].xy*vec2(aspect,1.), s17=lm[h*21+17].xy*vec2(aspect,1.);
  float size=clamp(max(length(s0-s9),length(s5-s17)*1.35)/.2,.5,1.6); r*=size; vec2 d=b-a; float L=length(d); d=L>1e-6?d/L:vec2(1,0); vec2 n=vec2(-d.y,d.x); float e=r+2./1080.;
  vec2 q=vec2(c.x*(L*.5+e),c.y*e); vec2 p=(a+b)*.5+d*q.x+n*q.y; v_p=q; v_len=L*.5; v_r=r; v_a=handOn[h];
  gl_Position=vec4(vec2(p.x/aspect,p.y)*2.-1.,0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 v_p; flat in float v_len, v_r, v_a; out vec4 o; uniform vec3 col; uniform float alpha;
void main(){ vec2 p=v_p; p.x=max(abs(p.x)-v_len,0.); float d=length(p)-v_r; float w=max(fwidth(length(v_p)),1e-5); float a=(1.-smoothstep(-w*.5,w*.75,d))*v_a*alpha; o=vec4(col*a,a); }`;
export class Skeleton {
  constructor(gl) { this.gl = gl; this.p = new Program(gl, VS, FS, 'skeleton'); }
  draw(u, { dot = '#19ff2e', bone = '#ff2433', alpha = 1, dotR = 4.6, lineR = 1.5 } = {}) {
    const gl = this.gl; if (alpha <= 0 || !(u.handOn[0] || u.handOn[1]) || !this.p.use()) return;
    const c = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.p.set({ ...u, alpha, dotR: dotR / 1080, lineR: lineR / 1080 });
    gl.uniform1iv(this.p.uniforms.bones.loc, BONES);
    this.p.set({ mode: 0, col: c(bone) }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 42);
    this.p.set({ mode: 1, col: c(dot) }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 42);
    gl.disable(gl.BLEND);
  }
}
