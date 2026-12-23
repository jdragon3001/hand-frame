import { soft, TONE } from '../lib.js';
import { FACE } from '../body/xray.js';
// One heavy outline from the person and hand shapes, thin lines for the features, and the measuring marks sit on the face.
export default { id: 'blueprint', name: 'Blueprint', blurb: 'An engineer drew you', needs: ['person', 'hand'], textures: FACE.textures, common: TONE + FACE.glsl + `
float ln(float d,float w){return smoothstep(w+1.,w-.4,abs(d));} vec2 G(vec2 u,float r){vec2 e=px*r;return vec2(texture(pass_soft,u+vec2(e.x,0.)).g-texture(pass_soft,u-vec2(e.x,0.)).g,texture(pass_soft,u+vec2(0.,e.y)).g-texture(pass_soft,u-vec2(0.,e.y)).g);}
// distance to the outline of a smoothed shape, reference pixels, + inside
float away(int c,vec2 u){ vec2 e=px*2.; float m=texture(pass_shape,u)[c]; vec2 g=vec2(texture(pass_shape,u+vec2(e.x,0.))[c]-texture(pass_shape,u-vec2(e.x,0.))[c],texture(pass_shape,u+vec2(0.,e.y))[c]-texture(pass_shape,u-vec2(0.,e.y))[c])/4.; return (m-.5)/max(length(g),.008); }
float dash(float x,float n){ return smoothstep(.0,.06,fract(x/n)-.38); }
// a measuring line from a to b with arrow heads and end ticks, in reference pixels
float dim_(vec2 q,vec2 a,vec2 b){ vec2 d=b-a; float L=length(d); d/=max(L,1.); vec2 p=vec2(dot(q-a,d),dot(q-a,vec2(-d.y,d.x))); float in_=step(0.,p.x)*step(p.x,L); float k=min(p.x,L-p.x); float v=ln(p.y,.9)*in_; v=max(v,in_*smoothstep(1.,-.5,abs(p.y)-k*.30)*step(k,15.)); return max(v,max(ln(p.x,.9),ln(p.x-L,.9))*step(abs(p.y),13.)); }`,
  params: { grid: { label: 'Grid', min: 0, max: 1, value: 0.5 }, detail: { label: 'Detail', min: 0, max: 1, value: 0.5, twist: true, music: 0.35 } },
  passes: [...soft(2.2), ...FACE.passes,
    ...[['shapeH', 'vec2(texture(person,uv+vec2(float(i)*1.7*px.x,0.)).r,texture(hand,uv+vec2(float(i)*1.7*px.x,0.)).r)'], ['shape', 'texture(pass_shapeH,uv+vec2(0.,float(i)*1.7*px.y)).rg']].map(([name, s]) => ({ name, scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec2 s=vec2(0.); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); s+=k*${s}; w+=k; } return vec4(s/w,0.,1.); }` })),
    { frag: `vec4 effect(vec2 uv){ float pd=quadSDF(uv); if(pd>4.) return vec4(0.,0.,0.,1.); vec2 q=uv/px; float l=lift(luma(texture(pass_soft,uv).rgb)); vec3 c=mix(vec3(.015,.10,.30),vec3(.035,.20,.48),.35+.32*vnoise(q*.004)+.17*vnoise(q*.011+7.)+.12*vnoise(q*.8));
      float g=0.; vec2 a=abs(fract(q/20.+.5)-.5)*20., b=abs(fract(q/100.+.5)-.5)*100.; g+=smoothstep(1.,.2,min(a.x,a.y))*.08+smoothstep(1.4,.3,min(b.x,b.y))*.20; c+=g*u_grid*1.5*vec3(.6,.8,1.);
      vec2 w=(vec2(vnoise(q*.02+floor(time*3.)),vnoise(q*.02+50.))-.5)*px*3.; vec3 sh=texture(pass_shape,uv).rgb; float body=smoothstep(.45,.6,max(sh.r,sh.g));
      // features: thin inside the person, faint in the room
      float m=length(G(uv+w,1.3))/(l*.55+.16); float th=.125-.085*u_detail; float e=smoothstep(th,th+.05,m); float inside=min(away(0,uv),1e3); float hd=away(1,uv+w); e*=body*smoothstep(5.,9.,inside)*smoothstep(3.,7.,abs(hd)); float room=smoothstep(.15,.24,m)*(1.-body)*.20*(.4+u_detail);
      // one outline, drawn twice like a hand going over it
      float wob=(vnoise(q*.012+floor(time*3.)*3.)-.5)*3.; float line=ln(inside-2.,1.9), over=ln(inside-6.5-wob,.35)*.55; float hl=ln(hd-1.5,1.7);
      vec2 h=rot(.785)*q; float hatch=smoothstep(1.1,.3,abs(fract(h.x/9.)-.5)*9.)*smoothstep(.36,.16,l)*.40*body; float ink=max(max(max(line,hl),max(over,e*.80)),max(room,hatch*(.35+u_detail)));
      // the marks on the face
      vec4 F=faceAt(); float on=faceOn(); vec2 f0=unsq(F.xy)/px; float E=F.z*1080.; mat2 M=rot(F.w); vec2 p=transpose(M)*(q-f0); float mk=0.; if(on>.01){ vec2 o=p+vec2(0.,E*.45); float r=length(o), R=E*(2.05+.03*sin(time*.7)), an=atan(o.y,o.x); mk=ln(r-R,1.1)*dash(an*R,24.); mk=max(mk,ln(r-R-E*.13,.8)); mk=max(mk,step(R,r)*step(r,R+E*.13)*smoothstep(1.3,.5,abs(fract((an+time*.05)*48./TAU)-.5)*r*TAU/48.)*.8);
        mk=max(mk,(ln(o.x,.6)*dash(o.y+7.,34.)+ln(p.y,.6)*dash(p.x+7.,34.))*step(r,R*1.35)*.75); // axes through the eyes and the nose
        mk=max(mk,dim_(p,vec2(-.5,.62)*E,vec2(.5,.62)*E)); mk=max(mk,(ln(p.x-.5*E,.35)+ln(p.x+.5*E,.35))*step(.12*E,p.y)*step(p.y,.72*E)*.7); // between the eyes
        mk=max(mk,dim_(p,vec2(2.55,-1.85)*E,vec2(2.55,0.)*E)); mk=max(mk,(ln(p.y,.35)+ln(p.y+1.85*E,.35))*step(1.2*E,p.x)*step(p.x,2.68*E)*.7); } // eyes to chin
      float bord=ln(pd+14.,.6)+ln(pd+20.,.25)*.7; float tick=step(-34.,pd)*step(pd,-20.)*smoothstep(1.2,.4,min(a.x,a.y)); c+=vec3(.86,.94,1.)*(ink*.95+(bord+tick*.6)*.45); c=mix(c,vec3(1.,.80,.42),sat(mk)*on*.95*(1.-line*.6)); c+=(hash21(q)-.5)*.02; return vec4(sat(c),1.); }` }] };
