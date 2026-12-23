import { soft, TONE } from '../lib.js';
import { FACE } from './xray.js';
// You are the light inside a living jellyfish. Local space: rim of the bell at y=0 (your chin), one unit = nine times the distance between your eyes.
// The bell follows your head a moment late and leans into the movement. Below the rim your body sinks into the dark and tentacles take its place; your hands stay lit and stir them.
// When your head is not in the pane, the bell sits in the pane and the picture is moved and shrunk so your face is still inside it.
const JELLY = TONE + FACE.glsl + `
float own=0.; // which jellyfish of the row this pixel belongs to: 0 is the middle one, a wide thin pane shows its neighbours
float swim(float t){ t+=own*1.1; float s=.5+.5*sin(t*2.3+.7*sin(t*2.3)); return s*s; }                    // quick squeeze, slow opening
float wide(float t){ return mix(.27,.43,sat(u_swim))*(1.-.10*swim(t)); }
float tall(float t){ return mix(.58,.50,sat(u_swim))*(1.+.09*swim(t)); }
vec4 home(){ return texelFetch(pass_home,ivec2(0),0); } vec4 turn(){ return texelFetch(pass_home,ivec2(1,0),0); }   // rim centre, size, tilt; and: how sure the face is
vec2 chin(vec4 F){ return F.xy+rot(F.w)*vec2(0.,-2.25*F.z); }
vec2 place(vec2 s){ vec4 h=home(); return (rot(-h.w)*(s-h.xy))/h.z; }
vec2 local(vec2 uv,out float S){ vec4 h=home(); S=h.z; vec2 q=place(sq(uv)); own=floor(q.x/1.5+.5); q.x-=own*1.5; q.y-=own==0.?0.:.10*sin(own*2.4+time*.4); return q-vec2(.012*sin(time*.5),.010+.03*swim(time-.35)); }
// a spot of the picture, seen in the pane; and where in the picture a spot of the pane looks
vec2 shown(vec2 s){ vec4 h=home(), F=faceAt(); return mix(s,h.xy+(s-chin(F))*h.z/(9.*F.z),turn().x); }
vec2 view(vec2 uv){ vec4 h=home(), F=faceAt(); return mix(uv,unsq(chin(F)+(sq(uv)-h.xy)*9.*F.z/h.z),turn().x); }`;
export default { id: 'jellyfish', name: 'Jellyfish', blurb: 'You, inside a glowing jellyfish in black water', needs: ['person', 'hand'], textures: FACE.textures, common: JELLY,
  params: { swim: { label: 'Bell open', min: 0, max: 1, value: 0.55, twist: true, music: 0.35 }, tone: { label: 'Glow', type: 'color', value: '#ff6f7d' } },
  passes: [...soft(4), ...FACE.passes,
    { name: 'home', size: [4, 1], format: 'rgba32f', filter: 'nearest', persist: true, frag: `vec4 effect(vec2 uv){ int me=int(gl_FragCoord.x); if(me>1){ int h=me-2; vec4 w=texelFetch(pass_home,ivec2(me,0),0); if(handOn[h]<.3) return vec4(w.xyz,w.w*exp(-dt*3.)); vec2 n=sq(mix(lm[h*21+9].xy,lm[h*21+12].xy,.4)); float k=w.w<.02||frame<2?1.:1.-exp(-dt*3.2); return vec4(mix(w.xy,n,k),0.,mix(w.w,1.,1.-exp(-dt*4.))+.001); } // the hands, a moment late
      vec4 o=texelFetch(pass_home,ivec2(0),0), t=texelFetch(pass_home,ivec2(1,0),0), F=faceAt(); vec2 lo=min(min(quad[0],quad[1]),min(quad[2],quad[3])), hi=max(max(quad[0],quad[1]),max(quad[2],quad[3])); float most=.02; vec2 mid=sq(paneCenter); for(int j=0;j<9;j++)for(int i=0;i<13;i++){ vec2 u=mix(lo,hi,vec2(float(i)+.5,float(j)+.5)/vec2(13.,9.)); float r=-quadSDF(u)/1080.; if(r>most){ most=r; mid=sq(u); } }
      vec4 pane=vec4(mid-vec2(0.,most*.50),most*2.75,clamp(paneAngle,-.5,.5)*.6), head=vec4(chin(F),9.*F.z,F.w*.8); vec2 c=unsq(F.xy+rot(F.w)*vec2(0.,-.5*F.z)); float in_=-quadSDF(c)/1080./F.z; float lock=smoothstep(t.y>.5?.9:1.3,t.y>.5?1.0:1.4,in_)*step(.5,faceOn()); float first=(frame<2||o.z<=0.)?1.:0.; lock=mix(mix(t.y,lock,1.-exp(-dt*5.)),lock,first); vec4 n=mix(pane,head,smoothstep(0.,1.,lock));
      n.w+=clamp((o.x-n.x)/max(n.z,.05)*1.6,-.30,.30); return me==0?mix(o,n,max(first,1.-exp(-dt*9.))):vec4(mix(t.x,faceOn(),max(first,1.-exp(-dt*5.))),lock,0.,1.); }` },
    { name: 'arms', scale: 0.5, format: 'rgba16f', frag: `// hands push the tentacles aside and pull them along
    vec2 stir(vec2 q){ vec2 o=vec2(0.); for(int h=0;h<2;h++){ vec4 w=texelFetch(pass_home,ivec2(2+h,0),0); if(w.w<.05) continue; vec2 n=sq(mix(lm[h*21+9].xy,lm[h*21+12].xy,.4)); vec2 P=place(shown(handOn[h]>.3?n:w.xy)), L=place(shown(w.xy)), d=q-P; float r=dot(d,d); o+=w.w*(normalize(d+1e-4)*vec2(.085,.03)*exp(-r/.012)+(P-L)*.75*exp(-r/.045)+vec2(.030*sin(q.y*34.+time*5.),0.)*exp(-r/.03)); } return o; }
    vec4 effect(vec2 uv){ if(quadSDF(uv)>12.) return vec4(0); float S; vec2 q=local(uv,S); if(own==0.) q-=stir(q)*smoothstep(.02,-.10,q.y); float s=-q.y; if(s<-.12||s>1.3) return vec4(0); float e=px.y/S; float W=wide(time-s*.55); float t=time;
    float sway=.06*sin(s*3.2-t*1.1)*sat(s*2.); float line=0.,halo=0.;
    for(int i=0;i<22;i++){ float f=float(i),h=hash11(f*3.1+1.); float ph=f/22.*TAU; float z=.5+.5*cos(ph); float a=sat(s*2.4)*(.016+.040*h); float w1=5.+5.*h; float x=sin(ph)*W*.96*(1.+.16*s-.25*exp(-s*9.)*swim(t))+sway+a*sin(s*w1-t*(1.3+h)+f*2.1)+a*.35*sin(s*19.-t*2.2+f); float sl=a*w1*cos(s*w1-t*(1.3+h)+f*2.1); float d=abs(q.x-x)/sqrt(1.+sl*sl)/e; float L=.50+.85*h; float k=smoothstep(L,L*.1,s)*smoothstep(-.012,.012,s-.045*cos(ph)); float run=exp(-pow(fract(t*.366-s*.75+h*.3)-.5,2.)*50.); float th=(1.0+1.3*z*(1.-sat(s)))*clamp(S*2.2,.5,1.); line+=k*(.25+.75*z)*(.40+1.1*run)*smoothstep(th+1.4,th-.6,d); halo+=k*(.3+.7*z)*(.3+run)*exp(-d/9.); }
    // the frilled arms from the mouth of the bell: thin curtains, bright where they fold
    float arm=0.; for(int i=0;i<5;i++){ float f=float(i); float c=(f-2.)*.062*(1.-.25*s)+sway*1.3+.035*sin(s*6.-t*1.2+f*1.9)*sat(s*3.); float fr=sin(s*38.+f*2.+3.*sin(s*11.-t*1.5+f)); float w=(.036-.022*sat(s/.9))*(.75+.25*fr); float d=(q.x-c-.010*fr*sat(s*6.))/w; float ad=abs(d); arm+=(smoothstep(1.,.82,ad)*(.05+.16*pow(sat(.5+.5*sin(d*4.+s*22.-t+f)),2.))+.75*exp(-pow((ad-.90)*w/e/1.6,2.)))*smoothstep(.95,.1,s)*smoothstep(-.03,.10,s); }
    return vec4(line,halo,arm,1.); }` },
  { frag: `vec4 effect(vec2 uv){ if(quadSDF(uv)>4.) return vec4(0.,0.,0.,1.); float S; vec2 q=local(uv,S); float W=wide(time),H=tall(time),sw=swim(time); float e=px.y/S;
    // the bell, a thick dome seen a little from above: outside (r), the hollow inside (ri), near lip and far lip
    float yy=max(q.y,0.); float curl=1.-(.05+.13*sw)*exp(-yy/.10)+.05*(1.-sw)*exp(-yy/.045); curl*=1.+.028*sin(yy*13.-time*2.3+sign(q.x)*.9)*smoothstep(0.,.1,yy); float x=q.x/(W*curl), y=q.y/H; float xx=min(abs(x),1.); float r=pow(pow(abs(x),2.2)+pow(max(y,0.),2.2),1./2.2); float ri=pow(pow(abs(x)/.87,2.2)+pow(max(y,0.)/.80,2.2),1./2.2); float up=sqrt(max(1.-pow(max(y,0.),2.2),1e-4)); float lon=asin(clamp(x/up,-1.,1.));
    float ring=.052*sqrt(1.-xx*xx); float lap=.006*abs(sin(lon*13.))+.012*sin(lon*4.+time*1.6)+.008*sin(lon*7.-time*2.1); float low=q.y+ring+lap; float edge=(1.-r)*min(W,H)/e; float in_=smoothstep(-1.,2.,edge)*smoothstep(-1.,1.5,low/e); float gel=in_*smoothstep(.93,1.03,ri);
    vec2 n=vec2(x,max(y,0.))*pow(sat(r),4.);
    vec4 hm=home(); float zoom=mix(1.,9.*faceAt().z/hm.z,turn().x); vec2 u=view(uv+unsq(rot(hm.w)*(-n*.07*S))*in_ + vec2(.0022*sin(uv.y*26.+time*1.3),.0016*sin(uv.x*31.-time))*(1.-in_)*S); vec2 lim=smoothstep(vec2(0.),vec2(.02),u)*smoothstep(vec2(0.),vec2(.02),1.-u);
    float p=smoothstep(.25,.75,texture(person,u).r)*lim.x*lim.y, hd=smoothstep(.2,.8,texture(hand,u).r); float l=lift(luma(texture(pass_soft,u).rgb)); float fine=mix(lift(lum(u)),l,smoothstep(1.3,2.2,zoom)); float t=mix(l,fine,.65); t=smoothstep(.08,1.0,t);
    float rimP=0.; if(p>.002) for(int i=0;i<8;i++){ float a=float(i)*PI/4.; rimP+=p-smoothstep(.25,.75,texture(person,u+vec2(cos(a),sin(a))*11.*zoom*px).r); } rimP=sat(rimP*.16);
    vec3 pale=mix(vec3(1.,.95,.90),u_tone,.12), deep=vec3(.07,.05,.24);
    vec3 col=mix(vec3(.003,.007,.026),vec3(.006,.030,.080),sat(.45+q.y*.9)); vec2 g=sq(uv); float sh=vnoise(vec2((g.x+g.y*.35)*5.+time*.08,time*.12)); col+=vec3(.01,.05,.10)*sh*sh*sat(.4+q.y*1.2);
    // you: lit from inside the bell, gone in the dark below it; hands keep a glow
    float under=max(-low,0.); float dark=mix(1.,mix(.04,.34,exp(-under/.08)),1.-in_); dark=max(dark,hd*.50*(1.-in_)); vec3 me=mix(deep*.35,deep*1.6,smoothstep(0.,.35,t)); me=mix(me,mix(deep,u_tone,.78),smoothstep(.22,.66,t)); me=mix(me,pale,smoothstep(.60,1.,t)*.9*in_); me=mix(me*vec3(.62,.55,1.),me,in_); float core=exp(-dot(vec2(q.x,q.y-.24),vec2(q.x,q.y-.24))*9.); col=mix(col,me*(dark*(.62+.65*core))+col*.4,p*sat(dark*1.6)); col+=rimP*mix(u_tone,vec3(.45,.6,1.),.55)*mix(.30,.55,max(in_,hd));
    // marine snow
    vec2 sn=g*17.+vec2(sin(time*.2),time*.25); vec2 id=floor(sn),h=hash22(id); float sd=length(fract(sn)-.5-(h-.5)*.7); col+=smoothstep(.86,1.,h.x)*smoothstep(.055,.0,sd)*vec3(.35,.5,.7)*(1.-p*.7)*.6;
    // tentacles and arms: behind the bell, behind your hands
    vec4 a=texture(pass_arms,uv); float hid=(1.-in_*.8)*(1.-.75*hd); col+=(a.z*mix(u_tone,pale,.30)*.62+a.x*mix(u_tone,pale,.55)*.85+a.y*u_tone*.12)*hid;
    // the jelly itself: thick glowing wall, thin lines of canals on the hollow, four rings near the top, a wave of light on every stroke
    float wave=exp(-pow((y-1.15+fract(time*.366)*1.7)*4.,2.)); float can=abs(sin(lon*8.+.35*sin(y*9.-time*.8)))*W*up/8./e; float canal=exp(-can*can/4.)*smoothstep(.02,.35,1.-y)*(.3+.7*smoothstep(.95,.1,y))*smoothstep(1.02,.94,ri);
    float mott=vnoise(vec2(lon*5.,y*7.)+vec2(0.,-time*.15)); col+=in_*u_tone*(.075+.24*sat(y)*sat(y)+.09*mott*mott); col+=in_*u_tone*canal*(.16+.65*wave)*(1.-.88*p);
    float th=sat((ri-.93)/.16); float wall=gel*(.35+.65*sat(1.-abs(th-.35)*1.1)); col=mix(col,col*.72,gel*.5); col+=wall*mix(u_tone,vec3(.62,.50,1.),.45)*(.30+.35*sat(y)+.35*wave)*(.75+.5*mott); float iw=(ri-1.)*W*.87/e; col+=in_*exp(-iw*iw/6.)*mix(u_tone,pale,.5)*.42*smoothstep(-.02,.06,q.y); col+=in_*pale*(pow(sat(r),26.)*.85+pow(sat(r),7.)*.10);
    for(int i=0;i<3;i++){ vec2 c=(vec2(x,y)-vec2((float(i)-1.)*.26,.70-.05*abs(float(i)-1.)))*vec2(1.,1.5*H/W); float d=abs(length(c*vec2(1.+.3*abs(float(i)-1.),1.))-.085); col+=in_*(exp(-d*d*2600.)*.42+exp(-d*22.)*.06)*mix(u_tone,pale,.35)*(.7+.5*wave)*smoothstep(-.115,-.02,c.y+.05); }
    // near lip bright and beaded, far lip faint through the body of the bell
    float ln=low/e/(2.6*clamp(S*2.2,.45,1.)); float open_=step(abs(x),1.01); float bead=pow(abs(cos(lon*13.)),18.); col+=open_*exp(-ln*ln)*mix(u_tone,pale,.6)*(.26+.60*bead)+open_*exp(-max(ln,-ln*2.)*.22)*u_tone*.20; float fl=(q.y-ring)/e; col+=in_*exp(-fl*fl/5.)*mix(u_tone,pale,.3)*.20*(1.-p*.8);
    col+=in_*exp(-pow(length((vec2(x,y)-vec2(-.50,.60))*rot(.7)*vec2(1.,2.6))*4.2,2.))*vec3(.8,.9,1.)*.30;
    float out_=max(r-1.,max(-low/W,0.)); col+=u_tone*.18*exp(-out_*6.)*(1.-in_)*smoothstep(.75,.5,abs(q.x));
    return vec4(sat(1.-exp(-col*1.5)),1.); }` }] };
