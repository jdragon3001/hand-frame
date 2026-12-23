import { soft, TONE } from '../lib.js';
export default { id: 'halftone', name: 'Comic', blurb: 'Four-colour print with a bold ink line', common: TONE,
  params: { dot: { label: 'Dot size', min: 5, max: 26, value: 10, twist: true, music: 0.25 }, ink: { label: 'Ink line', min: 0, max: 1, value: 0.6 } },
  passes: [...soft(4), { frag: `float scr(vec2 q,float a,float v,vec2 off){ vec2 p=rot(a)*(q+off)/u_dot; vec2 f=fract(p)-.5; float r=sqrt(sat(v))*.735; float d=length(f); float w=fwidth(p.x)*.9; return smoothstep(r+w,r-w,d); }
    vec4 effect(vec2 uv){ vec2 q=uv/px; vec3 c=lift(texture(pass_soft,uv).rgb); float l=luma(c); c=mix(vec3(l),c,1.75); c=sat((c-.5)*1.25+.54); c=mix(c,floor(c*4.+.5)/4.,.45); vec3 cmy=1.-c; float k=min(cmy.x,min(cmy.y,cmy.z)); cmy=(cmy-k*.6)/(1.-k*.6+1e-3); 
      vec3 pap=vec3(.985,.955,.88); vec3 o=pap; o*=mix(vec3(1.),vec3(1.,.90,.12),scr(q,0.,cmy.z*.95,vec2(0))); o*=mix(vec3(1.),vec3(.93,.16,.48),scr(q,1.309,cmy.y*.9,vec2(1.2,.6))); o*=mix(vec3(1.),vec3(.05,.62,.88),scr(q,.262,cmy.x*.9,vec2(-1.,.9))); o*=1.-.88*scr(q,.785,smoothstep(.45,1.,k),vec2(0));
      vec2 e=sobel(uv,2.4); float s0=lift(luma(texture(pass_soft,uv).rgb)); float ln=smoothstep(.16-.12*u_ink,.27-.1*u_ink,length(e)/(s0*.7+.18)*.55); float blk=smoothstep(.13,.09,s0); o=mix(o,vec3(.07,.05,.09),max(ln*step(.01,u_ink),blk)); o*=.96+.05*vnoise(q*.5); return vec4(o,1.); }` }] };
