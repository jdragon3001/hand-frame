// Honey on your hands. The tracked bones drag a chain of slower and slower copies of themselves; amber is drawn between them as smooth sheets and glassy strands.
import { TONE } from '../lib.js';
const ROWS = 14, SEG = 18, SHEETS = 36, STR = 86, FILM = 18;
// lm landmark i, k rows back in time, in reference pixels
const LAG = `const int ROWS=${ROWS}, SEG=${SEG};
vec2 at(int i,float k){ k=clamp(k,0.,float(ROWS-1)); int a=int(k), b=min(a+1,ROWS-1); vec2 p=mix(texelFetch(pass_lag,ivec2(i,a),0).xy,texelFetch(pass_lag,ivec2(i,b),0).xy,fract(k)); return sq(p)*1080.; }
float alive(int h);
vec2 cross_(int k,float s,float sag,out float L){ int a=k==0?8:k==1?4:12; float m=4.*s*(1.-s); L=distance(at(a,0.),at(a+21,0.)); return mix(at(a,m*9.),at(a+21,m*9.),s)-vec2(0.,L*sag*m*(1.+.06*sin(time*1.1+float(k)))); }
float alive(int h){ return texelFetch(pass_lag,ivec2(h*21,0),0).w; }
float handSize(int h){ int o=h*21; return clamp(max(distance(at(o,0.),at(o+9,0.)),distance(at(o+5,0.),at(o+17,0.))*1.35),60.,460.); }
vec4 toClip(vec2 p){ return vec4(p.x/1080./aspect*2.-1.,p.y/1080.*2.-1.,0.,1.); }`;
const blur = (name, from, dir) => ({ name, scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ float s=0.,w=0.; for(int i=-4;i<=4;i++){ float k=exp(-float(i*i)/7.); s+=k*texture(${from},uv+${dir}*float(i)*px*3.4).r; w+=k; } return vec4(s/w); }` });
export default { id: 'slowmo', name: 'Slow motion', blurb: 'Your hands wade through honey', needs: ['hand', 'person'], mips: true, common: TONE,
  params: { slow: { label: 'Thickness', min: 0.2, max: 1.6, value: 0.7, twist: true }, shine: { label: 'Shine', min: 0, max: 1, value: 0.5, music: 0.5 } },
  passes: [
    // row 0 follows the hand, every next row follows the one before: a smooth, heavy lag. w: how surely the hand is there
    { name: 'lag', size: [42, ROWS], format: 'rgba32f', filter: 'nearest', persist: true, frag: `vec4 effect(vec2 uv){ ivec2 q=ivec2(gl_FragCoord.xy); float on=handOn[q.x/21]>.3?1.:0.; int w0=q.x/21*21; vec4 first=texelFetch(pass_lag,ivec2(w0,0),0), me=texelFetch(pass_lag,q,0); vec2 cur=lm[q.x].xy;
      if(on>.5&&(frame==0||first.w<.04||distance(sq(first.xy),sq(lm[w0].xy))>.24)) return vec4(cur,0.,.05); float life=mix(first.w,on,1.-exp(-dt*(on>.5?5.:9.)));
      vec2 goal=q.y==0?(on>.5?cur:me.xy):texelFetch(pass_lag,q-ivec2(0,1),0).xy; float r=q.y==0?45.:float(${ROWS - 1})/(u_slow*.75); return vec4(mix(me.xy,goal,1.-exp(-dt*r)),0.,life); }` },
    // the head, so that threads between the hands pass behind it and the face stays clear
    { name: 'head', size: [1, 1], format: 'rgba32f', filter: 'nearest', persist: true, frag: `vec4 effect(vec2 uv){ float top=-1.,w=0.,sx=0.,rows=0.; for(int j=0;j<48;j++){ float y=1.-(float(j)+.5)/48.; if(top>0.&&y<top-.22) break; float m=0.,mx=0.; for(int i=0;i<32;i++){ vec2 u=vec2((float(i)+.5)/32.,y); float p=smoothstep(.4,.7,texture(person,u).r)*(1.-texture(hand,u).r); m+=p; mx+=p*u.x; } if(top<0.&&m>1.2) top=y; if(top>0.&&y<top-.03){ w+=m; sx+=mx; rows+=1.; } }
      vec4 old=texelFetch(pass_head,ivec2(0),0), now=w>2.?vec4(sx/w,top,clamp(w/rows/32.,.05,.3),1.):vec4(-1.,-1.,.1,1.); return frame<2||old.x<0.||now.x<0.?now:mix(old,now,1.-exp(-dt*5.)); }` },
    { name: 'sheet', scale: 0.5, format: 'rgba16f', draw: 'triangles', blend: 'add', clear: [0, 0, 0, 0], count: (SHEETS * (ROWS - 1) + FILM) * 6,
      vert: LAG + `out float v_a; void main(){ int id=gl_VertexID-${SHEETS * (ROWS - 1) * 6};
        if(id>=0){ int c=id%6; float s=(float(id/6)+((c==2||c==4||c==5)?1.:0.))/${FILM}., low=(c==1||c==2||c==4)?1.:0., L, S=(handSize(0)+handSize(1))*.5; vec2 p=cross_(0,s,mix(.02,.13,low),L); v_a=mix(.18,.85,low)*(.75+.25*sin(s*17.+time*.6))*min(alive(0),alive(1))*smoothstep(.4,.8,L/S)*smoothstep(9.,5.,L/S); gl_Position=toClip(p); return; } // a film of honey hangs between the two first fingers */
        id=gl_VertexID; int c=id%6, n=id/6, k=n%(ROWS-1), s=n/(ROWS-1), h=s/18, j=s%18, a, b; if(j<15){ a=j/3*4+1+j%3; b=a+1; } else { a=5+(j-15)*4; b=a+4; } a+=h*21; b+=h*21;
        int side=(c==1||c==2||c==4)?1:0, row=k+((c==2||c==4||c==5)?1:0); float r=float(row); vec2 p=at(side==0?a:b,r); float f=r/float(ROWS-1); float went=max(distance(at(a,0.),at(a,13.)),distance(at(b,0.),at(b,13.)))/handSize(h); p.y-=went*handSize(h)*.10*f*f;
        v_a=smoothstep(.05,.35,went)*pow(1.-f,.8)*.55*alive(h); if(alive(h)<.03) p=vec2(-9e3); gl_Position=toClip(p); }`,
      frag: `in float v_a; out vec4 fragColor; void main(){ fragColor=vec4(v_a,0,0,1); }` },
    blur('sx', 'pass_sheet', 'vec2(1,0)'), blur('sy', 'pass_sx', 'vec2(0,1)'),
    // strands: rg = which way the surface leans, b = a glint that travels, a = cover
    { name: 'str', format: 'rgba8', draw: 'triangles', blend: 'over', clear: [0, 0, 0, 0], count: STR * SEG * 6,
      vert: LAG + `out vec3 v_q; out vec2 v_n; out float v_al; float W, AL;
      vec2 web(int a,int b,float s,float S){ float m=4.*s*(1.-s); vec2 A=at(a,m*7.),B=at(b,m*7.); return mix(A,B,s)-vec2(0.,distance(A,B)*.30*m); }
      vec2 curve(int id,float s){ W=1.; AL=1.;
        if(id<30){ int h=id/15,f=id%15/3; int i=h*21+f*4+2+id%3; float S=handSize(h); vec2 a=at(i,0.),b=at(i,13.); float go=distance(a,b)/S; AL=alive(h)*smoothstep(.06,.25,go)*sqrt(1.-s)*(id%3==2?1.:.6); W=S*.016*(1.-.78*smoothstep(0.,.8,s)); vec2 u=at(i,s*13.); AL*=1.-.92*smoothstep(.2,.7,texture(hand,unsq(u/1080.)).r); return u-vec2(0.,go*S*(.10+.12*hash11(float(id)))*4.*s*(1.-s)+go*S*.10*s*s); }
        if(id<48){ int k=id-30,h=k/9,j=k%9; float S=handSize(h), T=5.5+3.*hash11(float(k)+.3), f=fract(time/T+hash11(float(k)+7.7)); float len=S*(.16+.42*hash11(float(k)*1.7+2.))*(f<.72?mix(.35,1.,smoothstep(0.,.72,f)):mix(1.,.35,smoothstep(.72,.95,f))); AL=alive(h);
          vec2 a=j<5?at(h*21+4+j*4,s*7.):web(h*21+4+(j-5)*4,h*21+8+(j-5)*4,.5,S); if(j>=5){ float g=distance(at(h*21+4+(j-5)*4,0.),at(h*21+8+(j-5)*4,0.))/S; len*=.7; AL*=smoothstep(.16,.3,g)*smoothstep(1.7,1.2,g); }
          W=S*(.0125*(1.-.80*smoothstep(0.,.35,s))+(f<.74?.020*smoothstep(.1,.7,f)*exp(-pow((s-.95)*len/S/.028,2.)):0.)); return a-vec2(0.,len*s); }
        if(id<64){ int k=id-48,h=k/8,p=k%4,up=k%8/4; int a=h*21+4+p*4-up,b=a+4; float S=handSize(h),g=distance(at(a,0.),at(b,0.))/S; AL=alive(h)*smoothstep(.14,.26,g)*smoothstep(1.7,1.2,g)*(up==1?.8:1.); W=S*(.0045+.016*pow(abs(2.*s-1.),4.)); return web(a,b,s,S); }
        if(id<67){ int k=id-64; float S=(handSize(0)+handSize(1))*.5, L; vec2 p=cross_(k,s,k==2?.18:k==1?.10:.13,L); AL=min(alive(0),alive(1))*smoothstep(.25,.5,L/S)*smoothstep(9.,6.,L/S); float slide=exp(-pow((s-(.5+.42*sin(time*.55+float(k)*2.1)))*L/S/.05,2.)); W=S*(.0095+.022*pow(abs(2.*s-1.),7.)+.012*slide); return p; }
        if(id>=77){ int k=id-77; float S=(handSize(0)+handSize(1))*.5, L, r=hash11(float(k)*3.1+.7), T=6.+4.*r, f=fract(time/T+r*7.); vec2 p=cross_(0,(float(k)+.5+.5*(r-.5))/9.,.13,L); float len=S*(.10+.34*hash11(float(k)+5.))*(f<.8?mix(.3,1.,smoothstep(0.,.8,f)):mix(1.,.3,smoothstep(.8,1.,f))); AL=min(alive(0),alive(1))*smoothstep(.4,.8,L/S)*smoothstep(9.,6.,L/S); W=S*(.013*(1.-.72*smoothstep(0.,.35,s))+.016*exp(-pow((s-.94)*len/S/.026,2.))); return p-vec2(0.,len*s); }
        int k=id-67,h=k/5,j=k%5,o=h*9+j; float S=handSize(h), T=5.5+3.*hash11(float(o)+.3), f=fract(time/T+hash11(float(o)+7.7)); float len=S*(.16+.42*hash11(float(o)*1.7+2.)), t=max(f-.74,0.)*T; float r=S*.027; AL=alive(h)*step(.74,f)*smoothstep(1.,.92,f); W=r*sqrt(max(1.-pow(2.*s-1.,2.),0.))*mix(1.,.55,s*0.+(1.-s)); 
        return at(h*21+4+j*4,6.)-vec2(0.,len*.97+t*t*S*2.2)+vec2(0.,(.5-s)*r*3.); }
      void main(){ int id=gl_VertexID/6/SEG, sg=gl_VertexID/6%SEG, c=gl_VertexID%6; float s=(float(sg)+((c==2||c==4||c==5)?1.:0.))/float(SEG), v=(c==1||c==2||c==4)?1.:-1.; vec2 d=curve(id,min(s+.02,1.))-curve(id,max(s-.02,0.)); vec2 p=curve(id,s); float len=length(d); d=len>1e-3?d/len:vec2(0,-1); vec2 n=vec2(-d.y,d.x); float one=px.y*1080., w=max(W,.9*one)+one;
        v_q=vec3(v*w/max(w-one,.5),s+float(id)*.37,w); v_n=n; v_al=AL*min(1.,(W+.6*one)/(1.5*one)); gl_Position=toClip(p+n*v*w); }`,
      frag: `in vec3 v_q; in vec2 v_n; in float v_al; out vec4 fragColor; void main(){ float v=v_q.x; float a=v_al*smoothstep(1.,1.-1.6/v_q.z,abs(v)/(v_q.z/max(v_q.z-px.y*1080.,.5))); vec2 n=normalize(v_n)*clamp(v,-1.,1.); float g=pow(.5+.5*sin(v_q.y*9.-time*1.3),14.); fragColor=vec4(vec3(n*.5+.5,g)*a,a); }` },
    { frag: `// The person mask trails behind a quick hand and lets a rim of wall through. Close to a hand, a pixel that has the colour of the wall just beyond the mask is wall.
    float wall(vec2 u){ float dm=1.; vec3 me=vec3(-1.); for(int h=0;h<2;h++){ if(handOn[h]<.3) continue; int o=h*21; vec2 a=sq(lm[o+9].xy); float S=max(distance(sq(lm[o].xy),a),distance(sq(lm[o+5].xy),sq(lm[o+17].xy))*1.35); vec2 d=sq(u)-a; float r=length(d); if(r>S*1.9) continue; if(me.x<0.) me=textureLod(src,u,3.).rgb; d/=max(r,1e-4);
        for(int k=0;k<5;k++){ vec2 q=unsq(sq(u)+(k==0?d*.5:k==1?d*.95:k==2?vec2(0.,.6):k==3?vec2(-d.y,d.x)*.6:vec2(d.y,-d.x)*.6)*S); if(texture(person,q).r+texture(hand,q).r>.25||q!=sat(q)) continue; vec3 c=textureLod(src,q,3.).rgb; dm=min(dm,length(c-me)/(luma(c)+luma(me)+.08)); } }
      return smoothstep(.26,.12,dm); }
    vec3 base(vec2 u){ vec3 c=lift(texture(src,u).rgb); float l=luma(c), hm=texture(hand,u).r, m=smoothstep(.35,.65,texture(person,u).r); if(m>.01&&hm<.6) m*=1.-wall(u); m=max(m,smoothstep(.35,.65,hm)); vec3 you=mix(vec3(l),c,.78)*vec3(1.,.99,1.); you=mix(you,you*you*(3.-2.*you),.55)*.95; vec3 room=mix(vec3(.012,.018,.036),vec3(.17,.21,.30),l*l); return mix(room,you,m); }
    vec4 effect(vec2 uv){ if(quadSDF(uv)>3.) return vec4(0,0,0,1); vec2 e=px*5.; float t=texture(pass_sy,uv).r, h=smoothstep(.25,.75,texture(hand,uv).r); vec2 g=vec2(texture(pass_sy,uv+vec2(e.x,0.)).r-texture(pass_sy,uv-vec2(e.x,0.)).r,texture(pass_sy,uv+vec2(0.,e.y)).r-texture(pass_sy,uv-vec2(0.,e.y)).r);
      float T=1.-exp(-t*1.5); T*=1.-h*.90; vec4 st=texture(pass_str,uv), hd=texelFetch(pass_head,ivec2(0),0); float W=hd.z*aspect; float face=smoothstep(1.12,.88,length((sq(uv)-vec2(hd.x*aspect,hd.y-W*.94))/(W*vec2(.70,1.10))))*smoothstep(.4,.6,texture(person,uv).r)*(1.-h); st*=1.-face*.94; T*=1.-face*.97; vec2 sn=st.a>.01?st.xy/st.a*2.-1.:vec2(0); vec3 c=base(uv-g*px*55.*(1.-h));
      // the sheet: light goes through it and comes out amber
      vec3 thru=pow(vec3(1.,.70,.24),vec3(T*2.1)); vec3 N=normalize(vec3(-g*3.2,1.)); float sp=pow(sat(dot(N,normalize(vec3(-.35,.50,.80)))),26.); c=c*thru+vec3(1.,.50,.08)*T*(.30+.20*sat(.5-N.y*.8))+vec3(1.,.86,.58)*sp*T*.42*(.5+u_shine);
      // the strands: little glass rods of the same honey
      if(st.a>.01){ float z=sqrt(max(1.-dot(sn,sn),0.)); vec3 M=vec3(sn,z); vec3 b=base(uv+sn*px*16.); float gl=st.z/st.a; vec3 s=b*vec3(1.,.70,.30)*.55+vec3(1.,.56,.12)*(.22+.55*pow(sat(dot(M,normalize(vec3(.55,-.62,.45)))),2.)); s*=mix(.45,1.,smoothstep(.0,.55,z)); s+=vec3(1.,.94,.78)*(pow(sat(dot(M,normalize(vec3(-.45,.45,.78)))),18.)*(.45+.6*u_shine)+gl*pow(z,2.)*(.25+.7*u_shine)); c=mix(c,s,st.a); }
      return vec4(sat(c),1.); }` }] };
