import { TONE } from '../lib.js';
export default { id: 'depthfog', name: 'Fog', blurb: 'The room fills with mist, you stand in front', needs: ['depth'], common: TONE,
  params: { near: { label: 'Fog line', min: 0, max: 1, value: 0.5, twist: true }, tint: { label: 'Mist', type: 'color', value: '#b9d3e6' } },
  frag: `vec4 effect(vec2 uv){ float d=texture(depth,uv).r; vec2 q=sq(uv); float n=fbm(q*3.+vec2(time*.10,-time*.03))*.6+fbm(q*7.-vec2(time*.16,time*.02))*.4; float line=mix(.05,.85,u_near); float f=1.-smoothstep(line-.28,line+.18,d+(n-.5)*.42); vec3 c=lift(texture(src,uv).rgb); vec3 fog=mix(u_tint*.42,u_tint*1.05,smoothstep(.2,.85,n+uv.y*.25)); c=mix(vec3(luma(c)),c,.8); c=mix(c,fog,f*.94); float rim=exp(-pow((d-line)/.05,2.))*.12; return vec4(sat(c+rim*u_tint),1.); }` };
