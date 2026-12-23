import { soft, TONE } from '../lib.js';
// You stay sharp in a dark room; only bright edges on you throw thin rainbow fans, away from a light that sways behind you.
export default { id: 'prism', name: 'Prism', blurb: 'Rainbows fly off your bright edges', needs: ['person'], common: TONE + `
  vec3 spec(float t){ vec3 c=.5+.5*cos(TAU*(t*.92-vec3(0.,.30,.62))); return c*c*vec3(1.55,1.05,1.7); }
  vec2 lamp(){ return sq(paneCenter)+vec2(.07*sin(time*.37),-.02+.05*cos(time*.29)); }`,
  params: { spread: { label: 'Spread', min: 0, max: 1, value: 0.45, twist: true, music: 0.5 } },
  passes: [...soft(4),
    { name: 'edge', scale: 0.5, mips: true, format: 'rgba16f', frag: `float B(vec2 u){ return lift(luma(texture(pass_soft,u).rgb))*smoothstep(.3,.7,texture(person,u).r); }
    vec4 effect(vec2 uv){ vec2 e=px*3.5; float c=B(uv),l=B(uv-vec2(e.x,0.)),r=B(uv+vec2(e.x,0.)),d=B(uv-vec2(0.,e.y)),u=B(uv+vec2(0.,e.y)); float hi=max(max(max(l,r),max(u,d)),c); float g=length(vec2(r-l,u-d)); return vec4(smoothstep(.08,.36,g)*smoothstep(.30,.75,hi),0.,0.,1.); }` },
    { name: 'fan', scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec2 v=sq(uv)-lamp(); float R=length(v); vec2 d=v/max(R,1e-3); float a=atan(d.x,-d.y); float ray=vnoise(vec2(a*34.,time*.22))*.65+vnoise(vec2(a*97.+9.,time*.35))*.35; ray=smoothstep(.42,.80,ray);
      float len=(80.+330.*u_spread)*(.8+.4*vnoise(vec2(a*3.,time*.15))); vec3 s=vec3(0); for(int i=0;i<44;i++){ float t=(float(i)+.5)/44.; float k=textureLod(pass_edge,uv-d*vec2(px.y/aspect,px.y)*(t*len+3.),1.3).r; s+=k*spec(t)*(1.-t)*smoothstep(0.,.10,t); } return vec4(s/44.*(.10+3.*ray)*6.5,1.); }` },
    { frag: `vec4 effect(vec2 uv){ float p=smoothstep(.35,.75,texture(person,uv).r); vec3 s=texture(src,uv).rgb; vec3 c=lift(s); float l=luma(c); c=mix(c,vec3(l),.12); c=mix(c,c*c*(3.-2.*c),.55)*.92; vec3 room=vec3(l*l)*vec3(.07,.075,.10); vec3 o=mix(room,c,p);
      vec3 f=vec3(0); for(int i=0;i<4;i++){ vec2 q=vec2(i&1,i>>1)*2.-1.; f+=texture(pass_fan,uv+q*px*1.6).rgb*.25; } f*=mix(1.,.14,p); f=1.-exp(-f*2.4); o=1.-(1.-sat(o))*(1.-f); return vec4(o,1.); }` }] };
