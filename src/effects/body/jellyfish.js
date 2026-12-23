import { soft, TONE } from '../lib.js';
import { FACE } from './xray.js';
// You under water, inside the bell of a living jellyfish. Local space: rim of the bell at y=0, one unit = nine times the distance between your eyes.
// The bell sits on your head when your head is in the pane. When it is not, the bell sits in the pane and the picture is moved and shrunk so your face is still inside it.
const JELLY = TONE + FACE.glsl + `
float own=0.; // which jellyfish of the row this pixel belongs to: 0 is the middle one, a wide thin pane shows its neighbours
float swim(float t){ t+=own*1.1; float s=.5+.5*sin(t*2.3+.7*sin(t*2.3)); return s*s; }                    // quick squeeze, slow opening
float wide(float t){ return mix(.25,.42,sat(u_swim))*(1.-.12*swim(t)); }
float tall(float t){ return mix(.53,.45,sat(u_swim))*(1.+.07*swim(t)); }
vec4 home(){ return texelFetch(pass_home,ivec2(0),0); } vec4 turn(){ return texelFetch(pass_home,ivec2(1,0),0); }   // rim centre, size, tilt; and: how sure the face is
vec2 chin(vec4 F){ return F.xy+rot(F.w)*vec2(0.,-2.25*F.z); }
vec2 local(vec2 uv,out float S){ vec4 h=home(); S=h.z; vec2 q=rot(-h.w)*(sq(uv)-h.xy)/S; own=floor(q.x/1.5+.5); q.x-=own*1.5; q.y-=own==0.?0.:.10*sin(own*2.4+time*.4); return q-vec2(.012*sin(time*.5),.010+.02*swim(time-.35)); }
// where in the picture this spot of the pane looks
vec2 view(vec2 uv){ vec4 h=home(), F=faceAt(); return mix(uv,unsq(chin(F)+(sq(uv)-h.xy)*9.*F.z/h.z),turn().x); }`;
export default { id: 'jellyfish', name: 'Jellyfish', blurb: 'You, inside a glowing jellyfish in black water', needs: ['person'], textures: FACE.textures, common: JELLY,
  params: { swim: { label: 'Bell open', min: 0, max: 1, value: 0.55, twist: true, music: 0.35 }, tone: { label: 'Glow', type: 'color', value: '#ff6f7d' } },
  passes: [...soft(4), ...FACE.passes,
    { name: 'home', size: [2, 1], format: 'rgba32f', filter: 'nearest', persist: true, frag: `vec4 effect(vec2 uv){ vec4 o=texelFetch(pass_home,ivec2(0),0), t=texelFetch(pass_home,ivec2(1,0),0), F=faceAt(); vec2 lo=min(min(quad[0],quad[1]),min(quad[2],quad[3])), hi=max(max(quad[0],quad[1]),max(quad[2],quad[3])); float most=.02; vec2 mid=sq(paneCenter); for(int j=0;j<9;j++)for(int i=0;i<13;i++){ vec2 u=mix(lo,hi,vec2(float(i)+.5,float(j)+.5)/vec2(13.,9.)); float r=-quadSDF(u)/1080.; if(r>most){ most=r; mid=sq(u); } }
      vec4 pane=vec4(mid-vec2(0.,most*.42),most*2.35,clamp(paneAngle,-.5,.5)*.6), head=vec4(chin(F),9.*F.z,F.w*.8); vec2 c=unsq(F.xy+rot(F.w)*vec2(0.,-.5*F.z)); float in_=-quadSDF(c)/1080./F.z; float lock=smoothstep(t.y>.5?.9:1.3,t.y>.5?1.0:1.4,in_)*step(.5,faceOn()); float first=(frame<2||o.z<=0.)?1.:0.; lock=mix(mix(t.y,lock,1.-exp(-dt*5.)),lock,first); vec4 n=mix(pane,head,smoothstep(0.,1.,lock));
      return uv.x<.5?mix(o,n,max(first,1.-exp(-dt*16.))):vec4(mix(t.x,faceOn(),max(first,1.-exp(-dt*5.))),lock,0.,1.); }` },
    { name: 'arms', scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ if(quadSDF(uv)>12.) return vec4(0); float S; vec2 q=local(uv,S); float s=-q.y; if(s<-.1||s>1.3) return vec4(0); float e=px.y/S; float W=wide(time-s*.55); float t=time;
    float sway=.05*sin(s*3.2-t*1.1)*sat(s*2.); float line=0.,halo=0.;
    for(int i=0;i<15;i++){ float f=float(i),h=hash11(f*3.1+1.); float ph=(f-7.)/7.*1.42; float z=.5+.5*h; float a=sat(s*2.4)*(.018+.035*h); float w1=5.+4.*h; float x=sin(ph)*W*.97*(1.+.22*s)+sway+a*sin(s*w1-t*(1.3+h)+f*2.1)+a*.35*sin(s*17.-t*2.2+f); float sl=a*w1*cos(s*w1-t*(1.3+h)+f*2.1); float d=abs(q.x-x)/sqrt(1.+sl*sl)/e; float L=.55+.75*h; float k=smoothstep(L,L*.15,s)*smoothstep(-.01,.012,s-.035*cos(ph)); float run=exp(-pow(fract(t*.366-s*.75+h*.3)-.5,2.)*50.); float th=(1.1+1.2*z*(1.-sat(s)))*clamp(S*2.2,.5,1.); line+=k*z*(.35+1.1*run)*smoothstep(th+1.4,th-.6,d); halo+=k*z*(.3+run)*exp(-d/9.); }
    float arm=0.; for(int i=0;i<4;i++){ float f=float(i); float c=(f-1.5)*.075*(1.-.3*s)+sway*1.3+.03*sin(s*6.-t*1.2+f*1.9)*sat(s*3.); float fr=.55+.45*sin(s*46.+f*2.+3.*sin(s*13.-t*1.5+f)); float w=(.030-.018*sat(s/.8))*(.55+.6*fr); float d=(q.x-c)/w; float m=smoothstep(1.,.75,abs(d)); arm+=m*(.25+.75*pow(sat(abs(d)),3.))*smoothstep(.85,.1,s)*smoothstep(-.06,.05,s); }
    return vec4(line,halo,arm,1.); }` },
  { frag: `vec4 effect(vec2 uv){ float S; vec2 q=local(uv,S); float W=wide(time),H=tall(time); float e=px.y/S;
    // the bell: r=1 on its outline, open rim is a flat ellipse with scallops
    float y=q.y/H, x=q.x/W; float curl=1.-.10*exp(-max(q.y,0.)/.05); float up=sqrt(max(1.-y*y,1e-4)); float lon=asin(clamp(x/(up*curl),-1.,1.)); float r=length(vec2(x/curl,max(y,0.))); float lip=.035*sqrt(max(1.-x*x,0.)); float scal=.013*abs(sin(lon*9.)); float low=q.y+lip+scal; float edge=(1.-r)*min(W,H)/e; float in_=smoothstep(-1.,1.5,edge)*smoothstep(-1.,1.5,low/e);
    float fres=pow(sat(r),5.); vec2 n=vec2(x,max(y,0.))*pow(sat(r),4.);
    if(quadSDF(uv)>4.) return vec4(0.,0.,0.,1.); vec4 hm=home(); float zoom=mix(1.,9.*faceAt().z/hm.z,turn().x); vec2 u=view(uv+unsq(rot(hm.w)*(-n*.05*S))*in_ + vec2(.0022*sin(uv.y*26.+time*1.3),.0016*sin(uv.x*31.-time))*(1.-in_)*S); vec2 lim=smoothstep(vec2(0.),vec2(.02),u)*smoothstep(vec2(0.),vec2(.02),1.-u);
    float p=smoothstep(.25,.75,texture(person,u).r)*lim.x*lim.y; float l=lift(luma(texture(pass_soft,u).rgb)); float fine=mix(lift(lum(u)),l,smoothstep(1.3,2.2,zoom)); float t=mix(l,fine,.55); t=smoothstep(.10,1.02,t);
    float rimP=0.; if(p>.002) for(int i=0;i<8;i++){ float a=float(i)*PI/4.; rimP+=p-smoothstep(.25,.75,texture(person,u+vec2(cos(a),sin(a))*11.*zoom*px).r); } rimP=sat(rimP*.16);
    vec3 pale=mix(vec3(1.,.95,.90),u_tone,.12), deep=vec3(.05,.045,.19);
    vec3 col=mix(vec3(.004,.008,.028),vec3(.006,.026,.070),sat(.45+q.y*.9)); vec2 g=sq(uv); float sh=vnoise(vec2((g.x+g.y*.35)*5.+time*.08,time*.12)); col+=vec3(.01,.05,.09)*sh*sh*sat(.4+q.y*1.2);
    vec3 gel=mix(deep*.35,deep*1.5,smoothstep(0.,.4,t)); gel=mix(gel,mix(deep,u_tone,.72),smoothstep(.28,.72,t)); gel=mix(gel,pale,smoothstep(.70,1.05,t)*.85); float lit=mix(.36,1.12,in_); col=mix(col,gel*lit+col*.4,p); col+=rimP*mix(u_tone,vec3(.45,.6,1.),.55)*.55;
    // marine snow
    vec2 sn=g*17.+vec2(sin(time*.2),time*.25); vec2 id=floor(sn),h=hash22(id); float sd=length(fract(sn)-.5-(h-.5)*.7); col+=smoothstep(.86,1.,h.x)*smoothstep(.055,.0,sd)*vec3(.35,.5,.7)*(1.-p*.7)*.6;
    // tentacles and arms hang behind the lip
    vec4 a=texture(pass_arms,uv); col+=a.z*mix(u_tone,pale,.35)*.65*(1.-in_*.6); col+=(a.x*mix(u_tone,pale,.55)*.8+a.y*u_tone*.13)*(1.-in_*.75);
    // gel, canals, skin
    float can=abs(sin(lon*8.)); float cw=can*W*up/8./e; float canal=exp(-cw*cw/5.)*smoothstep(.02,.35,1.-y)*(.35+.65*smoothstep(.9,.0,y)); float wave=exp(-pow((y-1.15+fract(time*.366)*1.7)*4.,2.));
    col+=in_*(u_tone*(.055+.10*sat(y))+u_tone*canal*(.22+.7*wave)*(.35+.65*fres+.3*wave)+mix(u_tone,pale,.5)*fres*.62+pale*pow(sat(r),22.)*.75);
    float lipl=exp(-pow(low/e/(3.2*clamp(S*2.2,.45,1.)),2.))*step(r,1.02); col+=lipl*pale*.62; col+=in_*exp(-pow(length((vec2(x,y)-vec2(-.42,.62))*vec2(1.,1.7))*4.2,2.))*vec3(.8,.9,1.)*.28;
    float out_=max(r-1.,max(-low/W,0.)); col+=u_tone*.16*exp(-out_*7.)*(1.-in_)*smoothstep(.75,.5,abs(q.x));
    return vec4(sat(1.-exp(-col*1.45)),1.); }` }] };
