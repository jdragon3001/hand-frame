import { TONE } from '../lib.js';
import { BODY } from './shatter.js';
// A second, tiny you, alive, standing on your palm or finger tips when a hand is inside the pane, else on the pane's lower edge.
export default { id: 'tinyyou', name: 'Tiny you', blurb: 'A pocket-sized you, standing on your hand', needs: ['person', 'hand'], mips: true, textures: BODY.textures, common: TONE + BODY.glsl,
  params: { size: { label: 'Size', min: 0, max: 1, value: 0.5, twist: true, music: 0.1 } },
  passes: [...BODY.passes(2.5),
    // 0: feet (square units), height, kind of ground (0 edge, 1 hand). 1: lean, its speed, ground tilt
    { name: 'stand', size: [2, 1], format: 'rgba32f', filter: 'nearest', persist: true, frag: `float roomAt(vec2 s){ return -quadSDF(unsq(s))/1080.; }
    float above(vec2 s){ float y=.0; for(int i=1;i<=40;i++){ float t=float(i)*.02; if(roomAt(s+vec2(0.,t))<.012) break; y=t; } return y; }
    vec4 effect(vec2 uv){ vec4 o=texelFetch(pass_stand,ivec2(0),0), l=texelFetch(pass_stand,ivec2(1,0),0), H=headAt(); vec2 lo=sq(min(min(quad[0],quad[1]),min(quad[2],quad[3]))), hi=sq(max(max(quad[0],quad[1]),max(quad[2],quad[3])));
      float best=-9.; vec4 w=vec4(sq(paneCenter),.1,0.); float tall=hi.y-lo.y; float want=mix(.34,.90,u_size);
      vec2 ed=sq(quad[2])-sq(quad[3]); float tn=length(ed)>.08?min(abs(ed.y)/max(abs(ed.x),.02),.5):0.; for(int i=0;i<19;i++){ float x=mix(lo.x,hi.x,(float(i)+.5)/19.); float b=-1.,t=-1.; for(int j=0;j<40;j++){ float y=mix(lo.y,hi.y,(float(j)+.5)/40.); if(roomAt(vec2(x,y))>0.){ if(b<0.) b=y-.5*tall/40.; t=y; } } if(b<0.) continue; float h=(t-b)*want; float side=min(roomAt(vec2(x,b+h*.72)),roomAt(vec2(x,b+h*.40))); float s=h/tall+3.*min(side-.30*h,0.)/tall; if(b+h>H.y-1.9*H.z&&tall>.3) s-=.25*smoothstep(3.4*H.z,1.2*H.z,abs(x-H.x)); s-=.6*texture(hand,unsq(vec2(x,b+.6*(t-b)))).r; s-=1.2*abs(x-.5*(lo.x+hi.x))/max(hi.x-lo.x,.01)*smoothstep(.25,.10,t-b); s-=.10*abs(x-o.x)/max(hi.x-lo.x,.01)*float(frame>2); if(s>best){ best=s; float hh=max(h,min(.22,tall*3.)); w=vec4(x,min(b,t-.012-hh)-.012-.28*h*tn,hh,0.); } }
      float hb=0.; for(int k=0;k<2;k++){ if(handOn[k]<.3) continue; int z=k*21; vec2 W=sq(lm[z].xy), K=sq(lm[z+9].xy), C=(W+sq(lm[z+5].xy)+K+sq(lm[z+17].xy))*.25; float S=distance(W,K); vec2 g=C; vec2 dir=(K-W)/max(S,1e-4); if(dir.y>.5){ g=sq(lm[z+12].xy); for(int j=2;j<5;j++){ vec2 q=sq(lm[z+j*4].xy); if(q.y>g.y) g=q; } g.y-=S*.10; } else { float yy=max(sq(lm[z+5].xy).y,sq(lm[z+17].xy).y); g=vec2(C.x,mix(C.y,yy,.5)); } float r=roomAt(g); if(r<.02) continue; float t=above(g); float sc=t+(o.w>.5&&distance(o.xy,g)<.15?.08:0.); if(t>.19&&sc>hb){ hb=sc; w=vec4(g,min(t*mix(.6,.98,u_size),tall*.85*want),1.); } }
      bool first=frame<2||o.z<=0.; bool hop=distance(w.xy,o.xy)>.12; float k=first?1.:1.-exp(-dt*(w.w>.5&&!hop?22.:hop?13.:7.)); vec4 n=vec4(mix(o.xyz,w.xyz,vec3(k,k,first?1.:1.-exp(-dt*7.))),w.w); if(uv.x<.5) return n;
      float v=first?0.:(n.x-o.x)/max(dt,.004); float d=min(dt,.034); l.y+=(clamp(-v*.35,-.35,.35)-l.x)*90.*d-l.y*8.*d; l.x+=l.y*d; float y0=lo.y; vec2 e=sq(quad[2])-sq(quad[3]); float a=length(e)>.08&&w.w<.5?clamp(atan(e.y,abs(e.x)+1e-4),-.5,.5):0.; return vec4(first?0.:l.x,first?0.:l.y,mix(first?a:l.z,a,first?1.:1.-exp(-dt*8.)),1.); }` },
    { frag: `vec4 S,G,H; // tiny you at a stage place: rgb, cover
    // the lower body narrows to a hem: a little figure that stands, not a cut-off picture
    vec2 hem(vec2 d){ if(S.w>.5) d.x*=1.+.75*pow(sat(1.-d.y/.34),2.); return d; }
    vec2 toBig(vec2 q){ vec2 d=hem((q-S.xy)/S.z)*S.z; float up=max(d.y,0.)/S.z; d.x-=S.z*(G.x*up*up+.018*sin(time*1.35)*up); d.y*=1.+.014*sin(time*2.3); float top=min(H.y+2.55*H.z,1.); return vec2(H.x,0.)+d*(top/S.z); }
    float M(vec2 s){ vec2 u=unsq(s); return texture(person,u).r*step(0.,u.x)*step(u.x,1.)*step(u.y,1.)*smoothstep(0.,.012,u.y); }
    vec4 effect(vec2 uv){ float pane=quadSDF(uv); if(pane>4.) return vec4(0.,0.,0.,1.); S=texelFetch(pass_stand,ivec2(0),0); G=texelFetch(pass_stand,ivec2(1,0),0); H=headAt(); float some=fitAt().w; vec2 q=sq(uv), d=(q-S.xy)/S.z; float onHand=S.w;
      vec3 big=photo(srcBlur(uv,7.).rgb); big*=.5+.5*big; float bl=luma(big); vec3 c=mix(vec3(bl),big,.62)*vec3(.92,.98,1.06)*.42; float hn=smoothstep(.55,.95,texture(hand,uv).r)*smoothstep(.5,.8,texture(person,uv).r)*onHand; vec3 sharp=photo(texture(src,uv).rgb); c=mix(c,sharp*.52,hn);
      // ground: what the feet press on gets dark
      vec2 g=rot(-G.z)*d; float sh=onHand>.5?exp(-pow(g.x/.24,2.)-pow((g.y+.025)/.045,2.))*.8:exp(-pow(g.x/.36,2.)-pow(g.y/.10,2.)); c*=1.-.80*sh; float halo=0.; for(int i=0;i<10;i++){ float a=float(i)*2.4,r=sqrt((float(i)+.5)/10.)*.085*S.z; halo+=M(toBig(q+vec2(cos(a),sin(a))*r-vec2(.02,-.025)*S.z)); } c*=1.-.62*smoothstep(0.,10.,halo)*some;
      vec2 s=toBig(q), u=unsq(s); float floor_=onHand>.5?smoothstep(-.012,.012,d.y-.55*d.x*d.x):1.; vec4 y4=person_(u,max(log2(min(H.y+2.55*H.z,1.)/S.z)-.6,0.)); float m=y4.a*floor_*smoothstep(0.,.008,u.y); vec3 y=photo(y4.rgb)*1.12; float rim=m*(1.-smoothstep(.4,.9,M(s+vec2(-.014,.018)))); y+=vec3(1.,.97,.92)*rim*.12; y*=mix(1.,smoothstep(-.05,.14,d.y),.5); m*=1.-hn*smoothstep(.05,.0,d.y); m*=mix(0.,1.,some);
      c=mix(c,y,m);
      // nobody found: the picture itself stands there as a little photo
      if(some<.99){ vec2 p=(rot(-.05*sin(time))*(q-S.xy-vec2(0.,.42*S.z)))/S.z; vec2 b=abs(p)-vec2(.46,.36); float w=px.y/S.z; float card=smoothstep(w,-w,max(b.x,b.y)); vec2 ph=p/vec2(.84,.60); vec3 im=lift(texture(src,ph*vec2(.79,1.)+.5+vec2(0.,.0)).rgb); im=mix(vec3(.95,.94,.91),im,step(max(abs(ph.x),abs(ph.y)),.5)); c=mix(c,im,card*(1.-some)); }
      return vec4(sat(c),1.); }` }] };
