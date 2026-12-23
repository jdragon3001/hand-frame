// A printed relief map where the land is you: light on you becomes height. Green valleys, ochre slopes, grey rock, snow. The room is the sea.
import { TONE, meter } from '../lib.js';
const blur = (name, a, dir) => ({ name, scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec4 s=vec4(0); float w=0.; for(int i=-4;i<=4;i++){ float f=float(i), k=exp(-f*f/7.); vec2 o=${dir}*px*f; s+=k*vec4(${a}); w+=k; } return s/w; }` }); // x depth, y tone, z wide tone, w person
const coast = (name, from, dir) => ({ name, scale: 0.25, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ float s=0.,w=0.; for(int i=-7;i<=7;i++){ float k=exp(-float(i*i)/22.); s+=k*texture(${from},uv+${dir}*float(i)*px*15.).${from === 'person' ? 'r' : 'x'}; w+=k; } return vec4(s/w); }` });
const NAMES = ['Sea of Elsewhere', 'The Long Quiet', 'Gulf of Maybe', 'Bay of Sundays', 'Hushmere', 'Tallow Fells', 'Mount Daydream'];
const names = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 128 * 8; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.textAlign = 'center'; g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
  NAMES.forEach((n, i) => { g.font = `italic ${i < 4 ? 84 : 76}px "Iowan Old Style", Baskerville, Georgia, serif`; g.letterSpacing = i < 4 ? '6px' : '1px'; const y = i * 128 + 88; g.strokeStyle = '#0f0'; g.lineWidth = 16; g.filter = 'blur(5px)'; g.strokeText(n, 512, y, 990); g.filter = 'none'; g.fillStyle = '#f00'; g.fillText(n, 512, y, 990); }); return c; };
export default {
  id: 'reliefmap', name: 'Relief map', blurb: 'You are an island with snow on top, and home is marked in red', needs: ['depth', 'person', 'hand'], textures: { names },
  params: {
    sea: { label: 'Sea level', min: 0, max: 1, value: 0.3, twist: true, music: 0.06, musicBand: 'bass' },
    sun: { label: 'Sun', min: 0, max: 1, value: 0.25 },
    heart: { label: 'Home', type: 'choice', options: ['Off', 'On'], value: 'On' },
    frame: { label: 'Wooden frame', type: 'choice', options: ['Off', 'On'], value: 'Off' },
  },
  common: TONE + `
float paneSize(){ float a=0.; for(int i=0,j=3;i<4;j=i,i++){ vec2 p=sq(quad[j]),q=sq(quad[i]); a+=p.x*q.y-q.x*p.y; } return clamp(sqrt(abs(a)*.5)*1080.,170.,900.); }
float seaLevel(){ float s=u_sea-.3; return s<0.?s*.42:s*.80; }
float heartSDF(vec2 p){ p.x=abs(p.x); p.y+=.55; if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355; vec2 a=p-vec2(0.,1.),b=p-.5*max(p.x+p.y,0.); return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y); }`,
  passes: [
    meter,
    blur('ix', 'texture(depth,uv+o*5.).r,lum(uv+o*1.9),lum(uv+o*8.),texture(person,uv+o*2.6).r', 'vec2(1,0)'),
    blur('i', 'texture(pass_ix,uv+o*5.).x,texture(pass_ix,uv+o*1.9).y,texture(pass_ix,uv+o*8.).z,texture(pass_ix,uv+o*2.6).w', 'vec2(0,1)'),
    coast('cx', 'person', 'vec2(1,0)'), coast('c', 'pass_cx', 'vec2(0,1)'),
    // 0: the head (x, top, width). 1: home, on the chest, kept inside the pane. 2..8: the names (place in square units, how visible)
    { name: 'spot', size: [9, 1], format: 'rgba32f', filter: 'nearest', persist: true, frag: `
      vec2 onPane(vec2 a){ return mix(mix(sq(quad[3]),sq(quad[2]),a.x),mix(sq(quad[0]),sq(quad[1]),a.x),a.y); }
      vec4 head(){ float top=-1.,w=0.,sx=0.,rows=0.; for(int j=0;j<48;j++){ float y=1.-(float(j)+.5)/48.; if(top>0.&&y<top-.20) break; float m=0.,mx=0.; for(int i=0;i<32;i++){ vec2 u=vec2((float(i)+.5)/32.,y); float p=smoothstep(.4,.7,texture(person,u).r)*(1.-texture(hand,u).r); m+=p; mx+=p*u.x; } if(top<0.&&m>1.2) top=y; if(top>0.&&y<top-.03){ w+=m; sx+=mx; rows+=1.; } } return w>2.?vec4(sx/w,top,clamp(w/rows/32.,.05,.3),1.):vec4(paneCenter.x,paneCenter.y+.25,.14,1.); }
      vec4 effect(vec2 uv){ int i=int(gl_FragCoord.x); vec4 old=texelFetch(pass_spot,ivec2(i,0),0), now; vec4 h=texelFetch(pass_spot,ivec2(0),0); float S=paneSize();
        if(i==0) now=head(); else { float W=h.z*aspect; vec2 H=vec2(h.x*aspect,h.y), P, P0; float land=1.;
          if(i==1){ P=H+vec2(.34,-2.15)*W; P0=P; vec2 to=sq(paneCenter); for(int k=0;k<10;k++) if(quadSDF(unsq(P))>-S*(u_frame>.5?.2:.13)) P=mix(P,to,.16); now=vec4(P,smoothstep(1.25,.9,length(P-P0)/W),1.); }
          else { if(i<6){ P=onPane(i==2?vec2(.20,.86):i==3?vec2(.81,.84):i==4?vec2(.17,.52):vec2(.85,.50)); if(u_frame>.5) P=mix(sq(paneCenter),P,.80); land=0.; } else P=i==6?H+vec2(-1.05,-1.95)*W:i==7?H+vec2(1.1,-1.75)*W:H+vec2(0.,-.12)*W;
            float ok=1., in_=S*(u_frame>.5?.15:.05); vec2 hf=vec2(S*.105,0.); mat2 R=rot(paneAngle); for(int k=-1;k<=1;k++){ vec2 q=unsq(P+R*hf*float(k)/1080.); float p=smoothstep(.3,.6,texture(person,q).r); ok*=land>.5?p*(1.-texture(hand,q).r):1.-p; ok*=smoothstep(-in_,-in_-S*.02,quadSDF(q)); } now=vec4(P,ok,1.); } }
        float r=i==0?2.5:i==1?6.:4.; return frame<2||old.w<.5?now:mix(old,now,1.-exp(-dt*r)); }` },
    // height 0..1 in x (below 0 is sea bed), land in y
    { name: 'land', scale: 0.5, format: 'rgba16f', persist: true, frag: `vec4 effect(vec2 uv){ vec4 a=texture(pass_i,uv), m=texture(pass_meter,vec2(.5)); vec2 p=uv/px; float C=texture(pass_c,uv).x, on=smoothstep(.35,.65,a.w);
      float t=a.y/max(m.r,.02), T=a.z/max(m.r,.02); t=mix(t,t/max(T,.12)*.95,.42); t=smoothstep(.07,.76,t/(t+.95)); T=smoothstep(.07,.74,T/(T+.95)); float h=.05+.60*t+.24*T+.10*a.x;
      vec2 q=p/46.; float r=0.,k=.6; for(int i=0;i<3;i++){ float n=1.-abs(2.*vnoise(q)-1.); r+=n*n*k; q=mat2(1.65,1.15,-1.15,1.65)*q+5.1; k*=.5; } h+=(r-.45)*.055*smoothstep(.10,.0,abs(t-T)-.02);
      h*=mix(.30,1.,smoothstep(.55,.98,a.w)); float bed=min((C-.5)*.42,-.012)-.012+(vnoise(p/120.)-.5)*.03; vec4 o=vec4(mix(bed,h,on),on,0.,1.); return frame==0?o:mix(texture(pass_land,uv),o,1.-exp(-dt*13.)); }` },
    { name: 'shade', scale: 0.5, format: 'rgba8', frag: `float H(vec2 u){ return max(texture(pass_land,u).x,seaLevel())*62.; }
      vec4 effect(vec2 uv){ if(quadSDF(uv)>4.) return vec4(0); float an=mix(2.9,.25,u_sun)+sin(time*.35)*.25; vec2 l=vec2(cos(an),sin(an)); vec2 e=px*2.2; float h=H(uv); vec2 g=vec2(H(uv+vec2(e.x,0))-H(uv-vec2(e.x,0)),H(uv+vec2(0,e.y))-H(uv-vec2(0,e.y)))/4.4;
        vec3 n=normalize(vec3(-g*.85,1.)), L=normalize(vec3(l,1.15)); float lit=dot(n,L)/L.z; float sh=0.; for(int i=1;i<=6;i++){ float t=float(i)*float(i)*1.5+2.; sh=max(sh,(H(uv+l*px*t)-h-t*.42)/(5.+t*.3)); } return vec4(sat(lit*.5),sat(sh),0.,1.); }` },
    { frag: `float H(vec2 u){ return texture(pass_land,u).x; }
    vec3 landCol(float h){ vec3 c=mix(vec3(.105,.275,.195),vec3(.33,.475,.26),smoothstep(.02,.26,h)); c=mix(c,vec3(.815,.665,.385),smoothstep(.24,.46,h)); c=mix(c,vec3(.80,.755,.70),smoothstep(.52,.68,h)); return mix(c,vec3(.985,.985,.975),smoothstep(.68,.82,h)); }
    vec4 effect(vec2 uv){ float d=-quadSDF(uv); if(d<-3.) return vec4(0,0,0,1); float S=paneSize(), T=u_frame>.5?S*.058:0., M=u_frame>.5?S*.05:0.; float lv=seaLevel(); vec2 P=rot(-paneAngle)*(sq(uv)-sq(paneCenter))*1080.; float dev=1./(px.y*res.y); // one real pixel, in reference pixels
      vec2 e=px*1.6; float h=H(uv); vec2 g=vec2(H(uv+vec2(e.x,0))-H(uv-vec2(e.x,0)),H(uv+vec2(0,e.y))-H(uv-vec2(0,e.y)))/3.2; float gr=length(g); vec2 shd=texture(pass_shade,uv).xy; float up=smoothstep(-.6,.6,(h-lv)/max(gr,.0015)); 
      // land
      vec3 c=mix(vec3(.91,.845,.68),landCol(h),smoothstep(.3,.7,texture(pass_land,uv).y))*mix(1.,mix(.60,1.20,smoothstep(.12,.72,shd.x)),.85)*(1.-.34*shd.y); float st=.075, f=h/st, w=max(dev*.75,.8); float ln=smoothstep(w+.7,w-.5,abs(fract(f-.5)-.5)*st/max(gr,1e-4))*smoothstep(.0012,.004,gr)*smoothstep(.09,.03,gr); float idx=step(abs(mod(floor(f+.5),4.)),.5); c=mix(c,vec3(.30,.19,.10),ln*mix(.50,.80,idx));
      // sea: paler near the shore, depth lines that lap towards it
      float dp=lv-h; vec3 s=mix(vec3(.80,.915,.925),vec3(.62,.815,.885),smoothstep(.0,.14,dp)); s=mix(s,vec3(.30,.55,.72),smoothstep(.20,.62,dp)); float sf=dp/.048-time*.10; float sl=smoothstep(w+.7,w-.5,abs(fract(sf)-.5)*.048/max(gr,1e-4))*smoothstep(.0002,.0007,gr); s=mix(s,vec3(.22,.47,.64),sl*mix(.5,.15,smoothstep(.0,.25,dp))); s*=1.-.20*shd.y;
      c=mix(s,c,up); c=mix(c,vec3(.10,.27,.38),smoothstep(w+1.1,w-.3,abs(h-lv)/max(gr,.0025))*.85);
      // grid
      float cell=S*.21; vec2 gq=abs(fract(P/cell)-.5)*cell; float gd=cell*.5-max(gq.x,gq.y); c=mix(c,c*vec3(.55,.62,.70),smoothstep(w+.4,w-.4,gd)*.30);
      // names
      vec2 box=vec2(S*.35,S*.35/8.); for(int i=2;i<9;i++){ vec4 k=texelFetch(pass_spot,ivec2(i,0),0); if(k.z<.02) continue; vec2 q=(P-rot(-paneAngle)*(k.xy-sq(paneCenter))*1080.)/box+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) continue; vec2 z=vec2(q.x,1.-(float(i-2)+1.-q.y)/8.); float lod=log2(max(1024./box.x*dev,1.))-.3; vec4 tx=textureLod(names,z,lod); bool wet=i<6; c=mix(c,wet?vec3(.80,.91,.93):vec3(.96,.93,.84),tx.g*k.z*(wet?.35:.62)); c=mix(c,wet?vec3(.10,.30,.45):vec3(.16,.10,.07),sat(tx.r*1.15)*k.z); }
      // home: a red heart with its own shadow
      if(u_heart>.5){ vec4 hs0=texelFetch(pass_spot,ivec2(1,0),0); vec2 hp0=rot(-paneAngle)*(hs0.xy-sq(paneCenter))*1080.; vec3 bare=c; float R=max(S*.036,9.)*(1.+.10*pow(sat(sin(time*TAU*.55)),8.)+.12*beat); vec2 hp=(P-hp0)/R/1.5; float hs=heartSDF(hp); c*=1.-.5*smoothstep(.22,-.2,heartSDF(hp+vec2(-.16,.22))); vec3 red=mix(vec3(.62,.02,.08),vec3(.95,.10,.18),sat(.55+dot(hp,vec2(-.5,.8))*.9)); red+=.45*smoothstep(.16,.0,length(hp-vec2(-.26,.32))); c=mix(c,vec3(1.,.97,.93),smoothstep(.16,.10,hs)*.9); c=mix(c,red,smoothstep(.04,-.04,hs)); c=mix(bare,c,hs0.z); }
      c*=.97+.05*vnoise(uv/px/2.3); // paper
      // border: white margin, a scale bar of dark and light, a fine line
      float bw=clamp(S*.030,8.,20.), b=d-T-M; vec2 E=vec2(0,1); float best=1e9; for(int i=0,j=3;i<4;j=i,i++){ vec2 a=sq(quad[j])*1080.,z=sq(quad[i])*1080.-a,q=sq(uv)*1080.-a; float t=sat(dot(q,z)/max(dot(z,z),1e-4)), D=length(q-z*t); if(D<best){ best=D; E=normalize(z+1e-5); } } E=rot(-paneAngle)*E; float along=abs(E.x)>abs(E.y)?P.x:P.y; float bar=smoothstep(-.8,.8,(abs(fract(along/cell)-.5)-.25)*cell);
      vec3 pap=vec3(.965,.95,.905), ink=vec3(.13,.17,.20); vec3 mg=mix(pap,ink,bar*smoothstep(-.6,.6,b-bw*.42)*smoothstep(.6,-.6,b-bw*.74)); mg=mix(mg,ink,max(smoothstep(w+.3,w-.5,abs(b-bw*.42)),max(smoothstep(w+.3,w-.5,abs(b-bw*.74)),smoothstep(w+.5,w-.3,abs(b-bw))))); c=mix(mg,c,smoothstep(-.7,.7,b-bw));
      if(u_frame>.5){ vec2 o=-vec2(dFdx(d),dFdy(d)); o/=max(length(o),1e-4); vec2 l=vec2(-.7,.7); vec3 mat_=vec3(.905,.89,.88)*(1.-.45*smoothstep(M*.8,0.,d-T)*(.5+.5*dot(o,l))); mat_*=1.-.35*smoothstep(M*.3,0.,-b); c=mix(mat_,c,smoothstep(-.8,.8,b)); float k=d/T; vec3 fr=vec3(.155,.150,.145)*(.80+.33*dot(o,l))+.10*smoothstep(.12,.0,abs(k-.07))*sat(dot(o,l)+.3); fr*=1.-.55*smoothstep(.86,1.,k); c=mix(fr,c,smoothstep(-.8,.8,d-T)); }
      return vec4(sat(c),1.); }` },
  ],
};
