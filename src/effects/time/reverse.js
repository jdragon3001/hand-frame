import { PAST, TONE } from '../lib.js'; import { WHO } from '../lib.js';
export default { id: 'reverse', name: 'Rewind', blurb: 'Everything you do, undone', needs: ['history', 'person'], common: TONE + PAST + WHO.glsl, uniforms: WHO.uniforms, frame: WHO.frame,
  params: { len: { label: 'Length', min: 0.4, max: 1.45, value: 1, twist: true } },
  passes: [WHO.pass, { frag: `vec4 shot(vec2 uv,float ago){ vec3 c=lift(past(uv,ago)); float l=luma(c), m=who(uv,ago).x; vec3 room=mix(vec3(.015,.02,.035),vec3(.36,.42,.50),l*l); vec3 you=mix(vec3(l),c,.78)*vec3(.98,1.,1.04); you=mix(you,you*you*(3.-2.*you),.45); return vec4(mix(room,you,m),m); }
vec4 effect(vec2 uv){ float t=mod(time,u_len), x=smoothstep(u_len-.28,u_len,t), a=2.*t; vec4 s=shot(uv,a); if(x>0.) s=mix(s,shot(uv,max(2.*(t-u_len),0.)),x); vec3 c=s.rgb; float ph=1.-fract(time*1.6), g=0.; vec2 o=vec2(paneCenter.x,paneCenter.y-.25);
  for(int i=0;i<7;i++){ float k=float(i)+ph; vec2 u=o+(uv-o)/(1.+k*.022); vec3 m=who(u,mix(a,0.,x)+k*.12); float f=smoothstep(7.,3.,k)*smoothstep(0.,.8,k); g+=f*(.12*m.x+.62*m.y); }
  g=(1.-exp(-g*1.3))*(1.-s.a*.92); c=mix(c,vec3(.80,.91,1.),g); return vec4(sat(c),1.); }` }] };
