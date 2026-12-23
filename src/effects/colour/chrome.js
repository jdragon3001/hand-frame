import { soft, TONE } from '../lib.js';
export default { id: 'chrome', name: 'Liquid chrome', blurb: 'Your face poured in metal', common: TONE + `
float studio(vec3 r){ float y=r.y*.5+.5; float v=.06+.35*smoothstep(.42,.5,y)*(1.-smoothstep(.5,.72,y)*.45); v+=1.25*smoothstep(.70,.74,y)*(1.-smoothstep(.86,.9,y)); float a=atan(r.x,r.z+.001); v+=.95*smoothstep(.12,.05,abs(a-.9))+.6*smoothstep(.09,.03,abs(a+1.15)); v+=.25*smoothstep(.12,.02,y); return v; }`,
  params: { depth: { label: 'Relief', min: 0, max: 1, value: 0.55, twist: true, music: 0.3 }, tint: { label: 'Metal', type: 'choice', options: ['Chrome', 'Gold', 'Oil'], value: 'Chrome' } },
  passes: [...soft(16), { name: 'ht', scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){float a=lift(luma(texture(pass_soft,uv).rgb));float w=vnoise(sq(uv)*5.+time*.15)*.05;return vec4(a+w);}` },
    { frag: `vec4 effect(vec2 uv){ vec2 e=px*5.; float h=texture(pass_ht,uv).r; vec2 g=vec2(texture(pass_ht,uv+vec2(e.x,0.)).r-texture(pass_ht,uv-vec2(e.x,0.)).r,texture(pass_ht,uv+vec2(0.,e.y)).r-texture(pass_ht,uv-vec2(0.,e.y)).r);
      vec3 n=normalize(vec3(-g*(5.+u_depth*24.),1.)); vec3 v=vec3((uv-.5)*vec2(.5,.35),1.); vec3 r=reflect(-normalize(v),n); r.xz=rot(sin(time*.35)*.35)*r.xz; r.yz=rot((h-.5)*1.7)*r.yz;
      vec3 c; float k=studio(r)*.72+lift(lum(uv))*.42; if(u_tint<.5) c=k*vec3(.93,.97,1.04)+vec3(.02,.03,.05); else if(u_tint<1.5) c=k*vec3(1.08,.76,.33)+vec3(.1,.04,.0); else { float t=h*2.4+n.x*.9+n.y*.7+time*.05; c=k*(.55+.55*cos(TAU*(t+vec3(0.,.33,.67))))+k*.18; }
      float f=pow(1.-n.z,2.)*.55; c+=f*vec3(.5,.62,.8); c=c/(1.+c*.28); return vec4(c,1.); }` }] };
