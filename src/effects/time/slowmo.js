import { PAST, TONE } from '../lib.js';
export default { id: 'slowmo', name: 'Slow motion', blurb: 'Your hands wade through honey', needs: ['history'], common: TONE + PAST,
  params: { slow: { label: 'Slowness', min: 0.2, max: 0.85, value: 0.6, twist: true } },
  frag: `vec4 effect(vec2 uv){ float L=2.8/u_slow; float t=mod(time,L); float ago=t*u_slow; float x=smoothstep(L-.7,L,t); vec3 c=vec3(0); float w=0.; for(int i=0;i<4;i++){ float k=1.-float(i)*.2; c+=k*past(uv,ago+float(i)*.045); w+=k; } c/=w; vec3 n=past(uv,max(ago-2.8,0.)+.02); c=mix(c,n,x); c=lift(c); float l=luma(c); c=mix(c,vec3(1.,.72,.34)*pow(l,.8)*1.12,.55); c+=vec3(1.,.55,.15)*pow(l,4.)*.35; c*=.82+.18*smoothstep(0.,120.,-quadSDF(uv)); return vec4(sat(c),1.); }` };
