import { PAST, TONE, WHO } from '../lib.js';
export default { id: 'echo', name: 'Echo', blurb: 'Seven of you, one colour each', needs: ['history', 'person'], common: TONE + PAST + WHO.glsl, uniforms: WHO.uniforms, frame: WHO.frame,
  params: { gap: { label: 'Gap', min: 0.08, max: 0.42, value: 0.24, twist: true, music: 0.12 } },
  passes: [WHO.pass, { frag: `vec3 hue(int i){ return i==1?vec3(1.,.16,.20):i==2?vec3(1.,.47,.05):i==3?vec3(1.,.83,.10):i==4?vec3(.10,.86,.42):i==5?vec3(.05,.80,1.):i==6?vec3(.16,.30,1.):vec3(.72,.20,1.); }
vec4 effect(vec2 uv){ vec3 c=vec3(.012,.012,.03)+vec3(.05,.055,.10)*lift(lum(uv)); vec2 o=vec2(paneCenter.x,paneCenter.y-.22);
  for(int i=7;i>=1;i--){ float k=float(i), a=k*u_gap; vec2 u=o+(uv-o)/(1.+k*(.040+.006*sin(time*1.3-k*.7))); vec3 m=who(u,a); float s=m.x; c*=1.-.55*m.z; if(s<.003) continue;
    float l=lift(luma(histAt(u,a).rgb)); vec3 h=hue(i); vec3 q=h*(.30+.80*l)+vec3(.35)*pow(l,5.); q=mix(q,h*1.12+.1,m.y*.8); c=mix(c,q,s); }
  float m=texture(person,uv).r; c*=1.-.6*smoothstep(.02,.5,m); vec3 n=lift(texture(src,uv).rgb); float l=luma(n); n=mix(vec3(l),n,.55); n=mix(n,n*n*(3.-2.*n),.6); c=mix(c,n,smoothstep(.4,.65,m)); return vec4(sat(c),1.); }` }] };
