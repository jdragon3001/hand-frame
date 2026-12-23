import { PAST, TONE } from '../lib.js';
export default { id: 'slitscan', name: 'Slit scan', blurb: 'Every row is a different moment', needs: ['history'], common: TONE + PAST,
  params: { span: { label: 'Stretch', min: 0.2, max: 3, value: 2, twist: true, music: 0.2 }, way: { label: 'Direction', type: 'choice', options: ['Up', 'Across', 'Ring'], value: 'Up' } },
  frag: `vec4 effect(vec2 uv){ vec2 p=paneUV(uv); float t=u_way<.5?p.y:u_way<1.5?p.x:length((p-.5)*vec2(paneAspect,1.))*1.1; t=sat(t); vec3 c=lift(past(uv,t*u_span)); vec3 o=toOklab(c); o.yz=o.yz*1.35+.035*vec2(cos(t*5.+time*.4),sin(t*5.+time*.4)); return vec4(sat(fromOklab(o)),1.); }` };
