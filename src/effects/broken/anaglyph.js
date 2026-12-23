import { soft, TONE } from '../lib.js';
export default { id: 'anaglyph', name: 'Red and blue', blurb: '3D glasses, no glasses needed', needs: ['person'], common: TONE,
  params: { depth: { label: 'Split', min: 0, max: 1, value: 0.45, twist: true, music: 0.6 } },
  passes: [...soft(26), { frag: `vec4 effect(vec2 uv){ float h=lift(luma(texture(pass_soft,uv).rgb)); float p=texture(person,uv).r; float a=time*.5; vec2 dir=vec2(cos(a)*.25+1.,sin(a)*.35); float k=(5.+u_depth*52.)*(.35+.9*h*p+.25*(1.-p)); vec2 o=dir*k*px; float r=lift(lum(uv+o)), c=lift(lum(uv-o)); r=smoothstep(.03,.95,r); c=smoothstep(.03,.95,c); vec3 col=vec3(1.,.13,.16)*r+vec3(0.,.80,.92)*c; col+=(hash21(uv/px+time)-.5)*.03; return vec4(sat(col*1.04+vec3(.02,.0,.05)),1.); }` }] };
