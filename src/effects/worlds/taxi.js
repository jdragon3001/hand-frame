// The window of a taxi at night in the rain. Four steps: the lights going by (out of focus), you standing in them, then the wet glass in front.
import { TONE } from '../lib.js';
// How far the taxi has driven. The back seat (cab.js) reads it, so a street lamp that passes the window also sweeps the room.
export const trip = { d: 0, at: -9 };
const START = 3.1;
export const drive = (now, dt, speed) => dt * (0.07 + 0.5 * speed) * (0.62 + 0.38 * Math.sin(now * 0.21 + 0.6)); // it slows for lights, never quite stops
export default { id: 'taxi', name: 'Taxi window', blurb: 'The city sliding by behind wet glass', needs: ['person'], mips: true,
  params: { speed: { label: 'Speed', min: 0, max: 1, value: 0.4, twist: true, music: 0.15 }, rain: { label: 'Rain', min: 0, max: 1, value: 0.6 }, mist: { label: 'Mist on the glass', min: 0, max: 1, value: 0.45 } },
  uniforms: ['float ride'],
  frame({ now, dt, state: s, layer, values: v }) { s.d = (s.d ?? START) + drive(now, dt, v.u_speed); if (layer.w > 400) { trip.d = s.d; trip.at = now; } return { ride: s.d }; },
  common: TONE + `
  vec3 lampCol(float h){ return h<.42?vec3(1.,.46,.11):h<.58?vec3(1.,.78,.48):h<.72?vec3(1.,.07,.10):h<.84?vec3(.05,.72,.62):h<.94?vec3(.16,.42,1.):vec3(1.,.13,.52); }
  // one light out of focus: a flat disc, a little brighter at the rim
  float disc(vec2 v,float r){ float d=length(v)/r, e=.0022/r; return smoothstep(1.+e,1.-e,d)*(.62+.25*d*d+.5*smoothstep(.78,.96,d)); }
  // the street mirrors a light as a long broken smear below it
  float smear(vec2 v,float r,float foot){ float y=foot-v.y; if(y<0.) return 0.; float x=v.x+(vnoise(vec2(v.y*46.,time*1.4))-.5)*r*1.1; return exp(-x*x/(r*r*.55))*exp(-y*4.6)*smoothstep(0.,.05,y)*(.45+.75*vnoise(vec2(v.y*70.,time*.9+foot*9.))); }`,
  passes: [
    { name: 'lights', scale: 0.5, format: 'rgba16f', mips: true, frag: `vec4 effect(vec2 uv){ vec2 q=sq(uv); q.x-=paneCenter.x*aspect*.25; q.y-=mix(.5,paneCenter.y,.8)-.5; const float road=.40; vec3 c=vec3(0);
      c+=mix(vec3(.030,.022,.030),vec3(.006,.010,.024),smoothstep(road,1.05,q.y))*step(road,q.y)+vec3(.010,.011,.018)*step(q.y,road)+vec3(.075,.040,.020)*exp(-abs(q.y-road)*9.);
      { vec2 g=vec2(q.x+ride*.16,q.y-road-.05)/vec2(.085,.075), i=floor(g); for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){ vec2 k=i+vec2(a,b); if(k.y<0.||k.y>7.) continue; vec3 h=hash32(k+3.); if(h.x>.42-.03*k.y||hash21(vec2(floor(k.x/3.),8.))<.3) continue; vec2 v=(g-k-.25-.5*h.yz)*vec2(.085,.075); c+=(h.y<.7?vec3(1.,.60,.27):vec3(.50,.70,1.))*disc(v,.013+.009*h.z)*.42; } } // windows far off
      for(int s=0;s<2;s++){ float f=float(s), w=.21+.08*f, x=q.x+ride*(.34+.16*f)+f*.37, i=floor(x/w); for(int a=-1;a<=1;a++){ float k=i+float(a); vec3 h=hash32(vec2(k,11.+f)); if(h.x>.86) continue; float r=.022+.022*h.y+.012*f, y=road+.06+.40*h.z*h.z; vec2 v=vec2(x-(k+.3+.4*h.y)*w,q.y-y); vec3 t=lampCol(fract(h.z*7.7+h.x*3.1)); c+=t*(disc(v,r)*.95+smear(v,r,road-y)*.75); } } // shop signs
      for(int s=0;s<2;s++){ float f=float(s), w=.46, x=q.x+(s==0?ride*.95+time*.03:ride*.55-time*.05)+f*.2, i=floor(x/w); for(int a=-1;a<=1;a++){ float k=i+float(a); vec3 h=hash32(vec2(k,29.+f)); if(h.x>.72) continue; vec3 t=s==0?vec3(1.,.055,.045):vec3(1.,.86,.64); float r=.030+.012*h.y, y=road+.012-.03*f; for(int z=0;z<2;z++){ vec2 v=vec2(x-(k+.35+.25*h.y)*w-float(z)*.078,q.y-y); c+=t*(disc(v,r)*1.25+smear(v,r,-.02)*1.1); } } } // cars, two lights each
      { float w=1.7, x=q.x+ride*1.5, i=floor(x/w); for(int a=-1;a<=1;a++){ float k=i+float(a); vec2 v=vec2(x-(k+.5)*w,q.y-.86); c+=vec3(1.,.50,.14)*(disc(v,.085)*.75+.16*exp(-dot(v,v)*9.)); } } // the lamp right beside the road
      return vec4(c,1.); }` },
    { name: 'view', scale: 0.5, format: 'rgba16f', mips: true, frag: `vec4 effect(vec2 uv){ vec3 L=texture(pass_lights,uv).rgb; float p=smoothstep(.30,.75,texture(person,uv).r); vec3 s=lift(srcBlur(uv,3.).rgb); float l=luma(s); s=mix(vec3(l),s,.38); s=mix(s,s*s,.30);
      vec3 near=textureLod(pass_lights,uv,5.5).rgb, wide=textureLod(pass_lights,vec2(.5,uv.y*.5+.3),8.).rgb;
      vec3 me=s*(vec3(.17,.25,.40)+near*1.25+wide*.45); float rim=0.; vec3 rl=vec3(0); for(int i=0;i<6;i++){ vec2 o=vec2(cos(float(i)*TAU/6.),sin(float(i)*TAU/6.)); float e=1.-texture(person,uv+o*13.*px).r; rim+=e; rl+=e*textureLod(pass_lights,uv+o*70.*px,4.).rgb; } me+=rl*(.10+.75*l);
      vec3 room=lift(luma(srcBlur(uv,34.).rgb))*vec3(.040,.055,.095); return vec4(mix(L+room,me,p),1.); }` },
    { frag: `
    // every drop answers with: xy where we are inside it (-1..1), z how much of it covers us. Units are reference pixels on the glass
    void put(inout vec3 a,vec2 v,float m){ if(m>a.z) a=vec3(v,m); }
    void beads(inout vec3 a,vec2 g,float w,float s,float much){ g+=(vec2(vnoise(g/w*1.5+s),vnoise(g/w*1.5+s+40.))-.5)*w*.16; vec2 i=floor(g/w), f=g/w-i; vec3 h=hash32(i+s*17.); float age=time*(.035+.05*h.z)+h.x*9., n=floor(age); vec3 k=hash32(i+n*3.7+s); if(k.z>much) return; age-=n; float r=(.10+.25*k.x*k.x)*smoothstep(0.,.12,age)*smoothstep(1.,.93,age); if(r<.02) return; vec2 v=(f-mix(vec2(.36),vec2(.64),k.xy))/r; v.y*=v.y>0.?.88:1.08; put(a,v,smoothstep(1.,1.-min(2.4/(r*w),.7),length(v))); }
    void runner(inout vec3 a,inout float wipe,vec2 g,float w,float s,float much){ vec2 p=g/w; p.x+=p.y*.17+s*3.3; float col=floor(p.x), hc=hash11(col*1.7+s), y0=p.y+hc*40.; float F=.55+.5*hc, y=y0+time*F, row=floor(y/4.); vec3 h=hash32(vec2(col,row)+s*9.); if(h.z>much) return;
      float T=time*F*.95+h.x*TAU, hy=-1.*sin(T+.5*sin(T)), sy=y-row*4.-2.; float path=(h.x-.5)*.46+.085*sin(y0*2.1+h.y*9.)+.035*sin(y0*5.3+h.x*20.); float x=p.x-col-.5-path, r=.085+.055*h.y, up=sy-hy; vec2 v=vec2(x,up)/r; v.y*=v.y>0.?.62:1.05; v.x*=1.+.22*max(v.y,0.); put(a,v,smoothstep(1.,1.-min(2.4/(r*w),.7),length(v)));
      float left=smoothstep(1.95,.4,sy)*step(0.,up)*smoothstep(3.0,.2,up); wipe=max(wipe,smoothstep(r*1.1,r*.7,abs(x))*left); float by=y0*6.5, bi=floor(by); vec2 b=hash22(vec2(bi,col+s)); float br=r*(.16+.34*b.x)*left; if(br>.012&&up>r){ vec2 u=vec2(x+(b.y-.5)*r*.7,(by-bi-.5)/6.5)/br; put(a,u,smoothstep(1.,1.-min(2.4/(br*w),.7),length(u))); } }
    vec3 far(vec2 u,float r){ float l=log2(max(r*px.y*float(textureSize(pass_view,0).y),1.)); vec3 c=textureLod(pass_view,u,l).rgb*2.; for(int i=0;i<8;i++){ float a=float(i)*TAU/8.+.3; c+=textureLod(pass_view,u+vec2(cos(a),sin(a))*r*1.15*px,l).rgb; } return c/10.; }
    vec4 effect(vec2 uv){ float dd=-quadSDF(uv); if(dd<-70.) return vec4(0.,0.,0.,1.); vec2 g=rot(paneAngle)*(sq(uv)-sq(paneCenter))*1080.; vec3 a=vec3(0); float wipe=0.;
      beads(a,g,17.,1.,.15+.5*u_rain); beads(a,g+7.,31.,2.,.25+.6*u_rain); beads(a,g,64.,3.,.12+.6*u_rain); runner(a,wipe,g,104.,1.,.25+.75*u_rain); runner(a,wipe,g+31.,168.,2.,.1+.75*u_rain);
      vec2 pu=paneUV(uv); float fog=u_mist*(.95+.80*smoothstep(.62,.0,pu.y+.25*(fbm(g/210.)-.5))+.55*smoothstep(60.,0.,dd))*(.75+.5*vnoise(g/130.)); fog=sat(fog)*(1.-.95*wipe);
      vec2 film=(vec2(vnoise(g/vec2(26.,60.)+vec2(0.,time*.25)),vnoise(g/vec2(34.,48.)+vec2(9.,time*.2)))-.5)*7.*px; // the thin sheet of water between the drops
      vec3 c=mix(texture(pass_view,uv+film).rgb,far(uv+film,26.)*.90+vec3(.018,.025,.038),fog); c*=1.+.22*wipe;
      if(a.z>0.){ float l=min(length(a.xy),1.), z=sqrt(1.-l*l); vec2 o=a.xy*(.35+.65*l)*vec2(.30/aspect,.24); // a drop is a tiny lens: the whole street, upside down
        vec3 d=textureLod(pass_view,clamp(uv-o,.0,1.),1.6).rgb*1.15+textureLod(pass_view,uv,6.).rgb*.5*smoothstep(.2,-.9,a.y); d*=mix(1.,.16,smoothstep(.62,1.,l)*(.65+.35*a.y)); d+=(textureLod(pass_lights,uv,5.).rgb*1.5+.05)*smoothstep(.26,.08,length(a.xy-vec2(-.34,.42))); c=mix(c,d,a.z); }
      c=1.-exp(-c*1.75); c=mix(c,c*c*(3.-2.*c),.30); 
      float gl=smoothstep(9.,11.5,dd); vec3 seal=vec3(.010,.011,.014)+textureLod(pass_lights,uv,5.).rgb*.30*exp(-pow((dd-6.5)/1.6,2.)); c=mix(seal,c*(.55+.45*smoothstep(8.,60.,dd)),gl); // rubber seal round the glass
      c+=(hash21(uv/px+floor(time*24.))-.5)*.016; return vec4(sat(c),1.); }` },
  ] };
