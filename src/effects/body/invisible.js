import { TONE } from '../lib.js';
// room: the empty room, kept sharp where it was ever seen (a = how surely). glass and wide: a soft and a very soft body shape to bend light with.
const blur = (name, src, step, scale) => [['h', `texture(${src},uv+vec2(float(i)*${step}.*px.x,0.)).r`, name + 'H'], ['v', `texture(pass_${name}H,uv+vec2(0.,float(i)*${step}.*px.y)).r`, name]].map(([, s, n]) => ({ name: n, scale, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ float s=0.,w=0.; for(int i=-7;i<=7;i++){ float k=exp(-float(i*i)/18.); s+=k*${s}; w+=k; } return vec4(s/w); }` }));
export default { id: 'invisible', name: 'Invisible', blurb: 'The cloak: only bent light is left of you', needs: ['person', 'hand', 'plate'], common: TONE,
  params: { bend: { label: 'Bend', min: 0, max: 1, value: 0.42, twist: true, music: 0.4 } },
  passes: [...blur('glass', 'person', 4, 0.25), ...blur('wide', 'pass_glass', 14, 0.125),
    { name: 'room', scale: 0.5, format: 'rgba16f', persist: true, frag: `vec4 effect(vec2 uv){ vec4 o=texture(pass_room,uv); float m=max(max(texture(person,uv).r,texture(hand,uv).r),texture(pass_glass,uv).r*1.5); float r=1.-smoothstep(.04,.2,m); return vec4(mix(o.rgb,texture(src,uv).rgb,o.a<.02?1.:r*.12),min(1.,o.a+r*.12)); }` },
    { frag: `float G(vec2 u){ return texture(pass_glass,u).r; } float V(vec2 u){ return texture(pass_wide,u).r; }
    // what glass shows where nobody has seen the room: the seen room from left and right, laid over each other softly, nearest strongest
    vec3 borrowed(vec2 u){ vec4 s=vec4(texture(plate,u).rgb,1.)*.03; for(int i=0;i<8;i++){ float d=(.10+.085*float(i/2))*(i%2==0?1.:-1.); vec2 v=u+vec2(d,0.); float k=(1.-smoothstep(.02,.40,V(v)))*smoothstep(0.,.10,v.x)*smoothstep(0.,.10,1.-v.x)*exp(-abs(d)*9.); s+=vec4(texture(pass_room,v).rgb,1.)*k; } return s.rgb/s.a; }
    vec3 room(vec2 u,vec3 other){ vec2 e=px*14.; vec4 r=texture(pass_room,u); float a=(r.a*2.+texture(pass_room,u+vec2(e.x,0.)).a+texture(pass_room,u-vec2(e.x,0.)).a+texture(pass_room,u+vec2(0.,e.y)).a+texture(pass_room,u-vec2(0.,e.y)).a)/6.; return mix(other,r.rgb,smoothstep(.55,1.,a)*step(.5,r.a)); }
    vec4 effect(vec2 uv){ if(quadSDF(uv)>4.) return vec4(0.,0.,0.,1.); vec2 e=px*6., E=px*30.; float h=G(uv); vec2 g=vec2(G(uv+vec2(e.x,0.))-G(uv-vec2(e.x,0.)),G(uv+vec2(0.,e.y))-G(uv-vec2(0.,e.y))); vec2 w=vec2(V(uv+vec2(E.x,0.))-V(uv-vec2(E.x,0.)),V(uv+vec2(0.,E.y))-V(uv-vec2(0.,E.y)));
      float in_=smoothstep(.36,.60,h), edge=in_*(1.-smoothstep(.55,.97,h)); vec2 n=-g/max(length(g),1e-3)*smoothstep(.0,.05,length(g));
      // strong bend in a thin band along the outline, a slow lens inside
      float t=time; vec2 wob=vec2(vnoise(sq(uv)*4.+vec2(t*.35,0.)),vnoise(sq(uv)*4.+vec2(7.,-t*.31)))-.5; float B=.35+1.5*u_bend; vec2 o=(n*edge*34.-w*mix(210.,330.,u_bend)+wob*22.*B)*px*in_;
      vec3 far=in_>0.?borrowed(uv+o):vec3(0.); vec3 c=vec3(room(uv+o*.93,far).r,room(uv+o,far).g,room(uv+o*1.08,far).b); c=mix(texture(src,uv).rgb,c,in_); c=lift(c); vec3 k=toOklab(c); k.y*=.62; k.z*=k.z>0.?.42:.75; c=fromOklab(k)*vec3(.93,1.,1.07); c=mix(c,c*c*(3.-2.*c),.4);
      // thin glass: a dark line inside the edge, one bright rim on the side of the light, a soft sheen on the volume
      vec2 sun=normalize(vec2(-.5,.85)); float lit=dot(n,sun); c*=1.-.30*edge*(.6-.4*lit); float rim=smoothstep(.34,.46,h)*smoothstep(.62,.50,h); c+=vec3(.86,.96,1.)*rim*(.16+.62*pow(sat(lit*.5+.5),2.5))*(.6+.6*u_bend); float vol=dot(-w,sun); c+=in_*vec3(.75,.92,1.)*(.09*sat(vol*2.2)); c*=1.-in_*.20*sat(-vol*2.2); return vec4(sat(c),1.); }` }] };
