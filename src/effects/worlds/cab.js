// The side window of a cab at night: the city slides by out of focus, the rain on the glass is what is sharp, and you are the reflection.
// "Back seat" dresses the room as the inside of the same cab. Both use the same clock, so one street lamp crosses the window and the room together.
import { TONE } from '../lib.js';
const SEAT = 'if(u_place>.5)return vec4(0.);'; // the back seat needs none of the window passes
export default { id: 'cab', hidden: true, name: 'Back seat', blurb: 'The dark back seat of a cab, for the room outside', needs: ['person'],
  params: {
    rain: { label: 'Rain', min: 0, max: 1, value: 0.5, twist: true }, lamps: { label: 'Street light', min: 0, max: 1, value: 0.55, music: 0.3 },
    you: { label: 'You in the glass', min: 0, max: 1, value: 0.78 }, place: { label: 'Place', type: 'choice', options: ['Window', 'Back seat'], value: 'Back seat' },
  },
  common: TONE + `
const vec3 AMBER=vec3(1.,.56,.20); const vec2 RUN=vec2(-.50,-.866), SIDE=vec2(.866,-.50); // RUN: where drops go when the cab moves
float lampX(){ return mix(aspect+.9,-.9,fract(time/3.8+.15)); }
float lampAt(float x,float w){ float d=(x-lampX())/w; return exp(-d*d); }
vec3 bulb(float h){ return h<.52?AMBER:h<.72?vec3(1.,.11,.06):h<.88?vec3(1.,.82,.58):vec3(.08,.66,.60); }`,
  passes: [
    { name: 'city', scale: 0.5, format: 'rgba16f', mips: true, frag: `
      vec3 lights(vec2 q,float v,float cw,float r,float lo,float hi,float k){ vec3 s=vec3(0); float x=q.x+time*v, b=floor(x/cw);
        for(int i=-1;i<=1;i++){ float id=b+float(i); vec3 h=hash32(vec2(id,k)); vec2 c=vec2((id+.5+(h.x-.5)*.7)*cw,mix(lo,hi,h.y)); float R=r*mix(.6,1.25,h.z), d=length(vec2(x,q.y)-c)/R; vec3 t=bulb(fract(h.z*7.3+h.x*3.1));
          s+=t*smoothstep(1.06,.94,d)*(.42+.30*d*d);
          float y=(q.y-(.56-c.y))*.16; vec2 w=vec2(x-c.x+(vnoise(vec2(q.y*46.,id+time*1.5))-.5)*R*1.6,y)/R; s+=t*exp(-dot(w,w)*1.3)*.34*smoothstep(.29,.24,q.y); } return s; }
      vec4 effect(vec2 uv){ ${SEAT} float tall=(quad[0].y+quad[1].y-quad[2].y-quad[3].y)*.5; vec2 at=sq(paneCenter), q=(sq(uv)-at)*clamp(.80/max(tall,.1),1.,1.8)+vec2(at.x,.49); float g=.75+1.1*u_lamps; // a small pane still holds the whole street
        vec3 c=mix(vec3(.050,.034,.036),vec3(.012,.018,.036),smoothstep(.28,.95,q.y)); // the glow of a wet city on low cloud
        float bx=(q.x+time*.05)/.26, id=floor(bx), top=.42+.42*hash11(id+3.); float wall=smoothstep(.02,-.02,q.y-top)*step(.28,q.y); c=mix(c,vec3(.007,.010,.020),wall*.85);
        vec2 wn=vec2(fract(bx)*7.,q.y*26.); float on=step(.70,hash21(floor(wn)+id*17.)); wn=fract(wn)-.5; wn.x*=1.4; c+=mix(AMBER,vec3(1.,.8,.55),hash11(id))*on*wall*smoothstep(.62,.0,length(wn))*.34*g;
        c=mix(c,vec3(.010,.013,.022),smoothstep(.29,.24,q.y)*.8);
        vec3 s=vec3(0); for(int i=0;i<3;i++){ float k=float(i); s+=lights(q,.055,.13,.013,.31,.60,k+1.)*.8; } for(int i=0;i<3;i++){ float k=float(i); s+=lights(q,.17,.34,.034,.32,.72,k+11.)*.75; } for(int i=0;i<2;i++){ float k=float(i); s+=lights(q,.42,.85,.070,.30,.62,k+21.)*.55; }
        vec2 L=vec2((uv.x*aspect-lampX())*.92,q.y-.76); float d=length(L)/.085; s+=AMBER*(smoothstep(1.06,.92,d)*(.75+.35*d*d)+exp(-d*.62)*.42)*vec3(1.,.92,.9); // the near street lamp
        return vec4(c+s*g,1.); }` },
    { name: 'view', scale: 0.5, format: 'rgba16f', mips: true, frag: `vec4 effect(vec2 uv){ ${SEAT} vec3 c=texture(pass_city,uv).rgb; float p=smoothstep(.30,.75,texture(person,uv).r);
        vec3 s=lift(texture(src,uv).rgb); float l=luma(s); l=l*l*(3.-2.*l); float x=uv.x*aspect, A=lampAt(x,.55)*(.5+.8*u_lamps);
        vec3 me=mix(vec3(l),s,.35)*(vec3(.40,.56,.80)*.62+AMBER*vec3(1.25,1.2,1.2)*A); // cold until a lamp goes by
        me*=mix(.10,1.,p)*(.20+.75*u_you); return vec4(c*(1.-sat(l*1.1)*p*(.25+.75*u_you))+me,1.); /* lights shine through the dark parts of a reflection */ }` },
    { frag: `
      vec4 best; float clear_;
      void put(vec2 n,float a){ a*=smoothstep(1.,.80,length(n)); if(a>best.z)best=vec4(n,a,1.); }
      void beads(vec2 p,float s,float k,float much){ vec2 g=p/s; g.x+=.5*mod(floor(g.y),2.); vec2 id=floor(g); vec3 h=hash32(id+k*31.); float life=fract(time*.05*(.5+h.x)+h.y*9.); float r=mix(.13,.40,h.z*h.z)*smoothstep(0.,.08,life)*smoothstep(1.,.86,life)*smoothstep(0.,.12,much-fract(h.x*7.7+h.z*3.3)); if(r<.02)return;
        vec2 v=g-id-mix(vec2(.40),vec2(.60),h.xy); v+=.10*r*sin(v.yx*9./r*.35+h.xy*6.); put(v*vec2(1.06,.92)/r,1.); }
      void runner(vec2 p,float cw,float ch,float R,float k,float much){ vec2 q=vec2(dot(p,SIDE),-dot(p,RUN)); float col=floor(q.x/cw); q.y+=hash11(col+k)*7.; vec2 id=vec2(col,floor(q.y/ch)); vec3 h=hash32(id+k*13.); if(fract(h.x*5.1+h.y*3.7)>much)return;
        vec2 f=vec2(q.x-col*cw,q.y-id.y*ch); float t=fract(time*mix(.10,.22,h.z)+h.y), s=t*5.; s=(floor(s)+smoothstep(.45,1.,fract(s)))/5.; // waits, then slips
        float y=ch*mix(.94,.06,s), al=smoothstep(0.,.06,t)*smoothstep(1.,.95,t), w=cw*(.5+(h.x-.5)*.35+.13*sin(f.y*26.+h.y*6.)+.05*sin(f.y*61.)), wy=cw*(.5+(h.x-.5)*.35+.13*sin(y*26.+h.y*6.)+.05*sin(y*61.)), rr=R*mix(.75,1.2,h.z);
        vec2 v=vec2(f.x-wy,f.y-y); v.y*=v.y>0.?.62:1.05; vec2 n=v/rr; if(length(n)<1.)put(n.x*SIDE-n.y*RUN,al);
        float up=f.y-y, tail=smoothstep(0.,.012,up)*smoothstep(ch*.62,0.,up)*al; clear_=max(clear_,smoothstep(rr*.95,rr*.45,abs(f.x-w))*tail);
        float by=(f.y/.021), bi=floor(by); float hb=hash21(vec2(bi,col+k)); vec2 b=vec2(f.x-w-(hb-.5)*rr*.5,(fract(by)-.5)*.021)/(rr*.42*hb*sqrt(tail)+1e-4); if(hb>.35&&up>rr)put(b.x*SIDE-b.y*RUN,step(.02,tail)); }
      float seg(vec2 p,vec2 a,vec2 b){ vec2 e=b-a,w=p-a; return length(w-e*sat(dot(w,e)/dot(e,e))); }
      float digit(vec2 p,int m,float w){ vec2 P[6]=vec2[6](vec2(0,2),vec2(1,2),vec2(1,1),vec2(1,0),vec2(0,0),vec2(0,1)); float d=9.; for(int i=0;i<6;i++)if((m>>i&1)==1){ vec2 a=P[i],b=P[(i+1)%6],e=normalize(b-a)*.14; d=min(d,seg(p,a+e,b-e)); } if((m>>6&1)==1)d=min(d,seg(p,vec2(.14,1),vec2(.86,1))); return d-w; }
      // the meter: 7-segment, red, running. Bits: top, right up, right low, foot, left low, left up, middle
      vec3 meter(vec2 uv){ vec2 z=vec2((1.-uv.x)/px.x,uv.y/px.y); vec2 p=vec2(330.-z.x,z.y-84.)/26.; if(p.x<-3.||p.x>14.||p.y<-3.||p.y>6.)return vec3(0);
        const int D[10]=int[10](63,6,91,79,102,109,125,7,127,111); int fare=1240+20*int(mod(time/3.8,380.)); float d=9.,off=9.; vec2 r=p; r.x+=r.y*-.10;
        for(int i=0;i<4;i++){ int n=fare; for(int j=0;j<3-i;j++)n/=10; vec2 o=vec2(float(i)*1.75+(i>1?.55:0.)+1.6,0.); d=min(d,digit(r-o,D[n%10],.10)); off=min(off,digit(r-o,127,.10)); }
        d=min(d,length(r-vec2(4.85,0.))-.13); vec2 f=(p-vec2(1.75,2.85))/.36; int W[4]=int[4](113,119,80,121); float lb=9.; for(int i=0;i<4;i++)lb=min(lb,digit(f-vec2(float(i)*1.7,0.),W[i],.10)); lb*=.36;
        float aa=.045; vec3 R=vec3(1.,.10,.045); return R*smoothstep(aa,-aa,off)*.07+vec3(1.,.20,.10)*smoothstep(aa,-aa,d)+R*exp(-max(d,0.)*2.6)*.28+R*smoothstep(aa,-aa,lb)*.55; }
      vec4 seat(vec2 uv){ vec3 s=lift(texture(src,uv).rgb); float l=luma(s); l=mix(l,l*l*(3.-2.*l),.45); float p=smoothstep(.2,.8,texture(person,uv).r), x=uv.x*aspect; vec2 q=sq(uv); q=vec2(dot(q,SIDE),-dot(q,RUN));
        float wob=(vnoise(vec2(q.x*7.,q.y*2.+time*.5))-.5)*.10, riv=vnoise(vec2((q.x+wob)*24.,q.y*1.6+time*.35)), sh=smoothstep(.30,.62,riv)*(.75+.25*vnoise(q*38.+vec2(0.,time))); // rain on the window throws its shadow into the cab
        float A=lampAt(x,.42)*(.5+.9*u_lamps)*mix(1.,.18+.95*sh,.35+.6*u_rain), near=mix(.40,1.,p); vec3 t=mix(vec3(l),s,.22);
        vec3 c=t*near*(vec3(.170,.235,.325)*(.62+.50*sh)+AMBER*A*1.15)+vec3(.010,.014,.026);
        vec2 v=(uv-.5)*vec2(min(aspect,1.5),1.); c*=1.-.62*smoothstep(.38,.98,length(v)); vec3 m=meter(uv); return vec4(1.-(1.-sat(c))*(1.-sat(m)),1.); }
      vec4 effect(vec2 uv){ if(u_place>.5)return seat(uv); vec2 p=sq(uv); best=vec4(0); clear_=0.;
        runner(p,.135,.85,.0190,3.,.10+1.15*u_rain); runner(p+3.7,.085,.60,.0120,8.,1.15*u_rain); beads(p,.062,1.,.02+.84*u_rain); if(clear_<.3){ beads(p+.37,.030,2.,.05+u_rain); beads(p+.71,.015,4.,u_rain); }
        float lv=log2(max(px.y*float(textureSize(pass_view,0).y),.5)); vec2 pu=paneUV(uv); float edge=-quadSDF(uv);
        float mist=(1.-clear_)*smoothstep(.62,.0,pu.y+.35*(vnoise(p*5.)-.5)); // breath on the lower glass; runners wipe it
        vec3 soft=textureLod(pass_view,uv,2.6+lv+mist*2.).rgb, sharp=textureLod(pass_view,uv+vec2(clear_*.004,0.),max(lv,0.)).rgb; vec3 c=mix(mix(sharp,soft,.45),soft,mist); c=mix(c,sharp,clear_*.8); c+=clear_*(1.-clear_)*4.*textureLod(pass_view,uv+vec2(.05,.10),4.+lv).rgb*.42; vec3 around=textureLod(pass_view,uv,6.+lv).rgb; c+=mist*(around*.22+vec3(.012,.016,.024));
        if(best.z>0.){ vec2 n=best.xy; float r=length(n); vec2 u=sat(vec2(.5)+(uv-.5)*.75-n*(.16+.22*r*r)*vec2(.8,1.)); // a drop is a tiny lens: the whole street, upside down
          vec3 w=textureLod(pass_city,u,1.+lv).rgb*2.1+around*.75; w*=1.-.70*smoothstep(.62,1.,r)*smoothstep(-.5,.6,n.y); w+=smoothstep(.30,.0,length(n-vec2(.32,.42)))*(around*.9+.10); w+=smoothstep(.5,.95,r)*smoothstep(.1,-.9,n.y)*around*1.1; c=mix(c,w,best.z); }
        c=1.-exp(-c*1.45); c=mix(c,c*c*(3.-2.*c),.35); c*=.10+.90*smoothstep(3.,20.,edge); return vec4(sat(c),1.); }` },
  ] };
