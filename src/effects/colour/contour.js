// The reference look: false-colour contour bands with bright lines along their edges. Light on the person makes the bands; the room is a flat loud field with a ring or two round the body, and the whole palette changes every couple of seconds.
import { soft, TONE } from '../lib.js';
import { meter, SKIN } from '../lib.js';
const blurP = (from, dir, clean) => `vec4 effect(vec2 uv){ float s=0.,w=0.; for(int i=-32;i<=32;i++){ float k=exp(-float(i*i)/252.); s+=k*${clean ? 'smoothstep(.2,.8,' : '('}texture(${from},uv+${dir}*float(i)*8.).r); w+=k; } return vec4(s/w); }`;
const INK = `// Six designed palettes. Each: room from, room to, then the person from hair to highlight, then the line. The room is loud, the person dark and opposite.
const vec3 INK[42]=vec3[42](
  vec3(.2,1.,.32),vec3(.0,.9,.98),  vec3(.1,.0,.22),vec3(.36,.0,.62),vec3(.78,.02,.4),vec3(.2,.16,.95),vec3(.86,1.,.35),
  vec3(1.,.1,.55),vec3(1.,.48,.06), vec3(.0,.08,.16),vec3(.0,.28,.36),vec3(.0,.6,.5),vec3(.2,.16,.72),vec3(.6,1.,.85),
  vec3(.0,.82,1.),vec3(.46,.3,1.),  vec3(.18,.0,.1),vec3(.55,.0,.24),vec3(1.,.12,.36),vec3(.98,.42,.06),vec3(1.,.95,.35),
  vec3(1.,.85,.05),vec3(.45,1.,.2), vec3(.1,.0,.2),vec3(.36,.0,.55),vec3(.9,.05,.58),vec3(.08,.22,.85),vec3(1.,.72,.95),
  vec3(1.,.12,.78),vec3(.5,.18,1.), vec3(.0,.09,.08),vec3(.0,.32,.22),vec3(.06,.68,.26),vec3(.0,.42,.62),vec3(.82,1.,.25),
  vec3(1.,.52,.04),vec3(.3,.95,.62),vec3(.06,.02,.2),vec3(.18,.07,.58),vec3(.08,.3,.95),vec3(.72,.04,.44),vec3(.45,.92,1.));
`;
export default {
  id: 'contour', name: 'Contour', blurb: 'Neon false-colour bands that drift over your face', needs: ['person'], common: TONE + SKIN + `
float hold(float x,float w){ return floor(x)+smoothstep(1.-w,1.,fract(x)); }
float turn(){ return hold(time/u_every,.15/u_every); } // which palette the clock is on; a change is a 150 ms crossfade
vec3 P[7];
vec3 neon(float t){ t=sat(t)*4.; int i=int(min(t,3.)); return mix(P[i+2],P[i+3],smoothstep(.42,.58,t-float(i))); }`,
  params: { hue: { label: 'Colour', min: 0, max: 1, value: 0.08, twist: true, wrap: true }, bands: { label: 'Bands', min: 3, max: 14, value: 5, step: 1 }, glow: { label: 'Glow', min: 0, max: 1, value: 0.5, music: 0.5 }, every: { label: 'Pace, seconds', min: 1.5, max: 12, value: 2.2 }, crawl: { label: 'Drift', min: 0, max: 1, value: 0.35 } },
  passes: [meter, { name: 'ink', size: [7, 1], format: 'rgba16f', filter: 'nearest', frag: INK + `vec4 effect(vec2 uv){ int i=int(uv.x*7.); float h=turn()+hold(u_hue*6.+.5,.12); int a=int(floor(h)); return vec4(mix(INK[(a%6)*7+i],INK[((a+1)%6)*7+i],fract(h)),1.); }` },
     ...soft(7), ...soft(70, 'wide', 0.125), { name: 'auraH', scale: 0.125, format: 'rgba16f', frag: blurP('person', 'vec2(px.x,0.)', true) }, { name: 'aura', scale: 0.125, format: 'rgba16f', frag: blurP('pass_auraH', 'vec2(0.,px.y)') },
    { name: 'field', scale: 0.5, persist: true, format: 'rgba16f', frag: `float tone(float x){ return 1.15*x/(x+.6); }
      vec4 effect(vec2 uv){ float k=texture(pass_meter,vec2(.5)).g; float l=tone(luma(texture(pass_soft,uv).rgb)/k), w=tone(luma(texture(pass_wide,uv).rgb)/k); float t=(l+(l-w)*.45-.5)*1.1+.49; float b=clamp((texture(pass_aura,uv+px*vec2(5.,2.)).r+texture(pass_aura,uv+px*vec2(-5.,-2.)).r+texture(pass_aura,uv+px*vec2(-2.,5.)).r+texture(pass_aura,uv+px*vec2(2.,-5.)).r)*.25,1e-4,.9999); vec4 o=texture(pass_field,uv); float hnd=texture(hand,uv).r, near=hnd, mass=0., all=1e-3; for(int j=0;j<16;j++){ float an=float(j)*.785, rr=j<8?15.:32.; vec2 q=uv+px*rr*vec2(cos(an),sin(an)); float hh=texture(hand,q).r; if(j<8) near=max(near,hh); mass+=texture(person,q).r*(1.-hh); all+=1.-hh; }
        float who=mix(texture(person,uv).r,smoothstep(.35,.6,mass/all),smoothstep(.2,.7,near)); vec4 n=vec4(t,log(1./b-1.),who,1.); /* hands are drawn in front: on and beside them the fill carries on what lies around, body or room, so no rim and no scrap of colour at the tips */ return o.a<.5?n:mix(o,n,mix(.45,.85,sat(abs(n.z-o.z)*2.))); }` },
    { frag: `vec3 F(vec2 u){ return texture(pass_field,u).rgb; }
    vec4 effect(vec2 uv){ for(int j=0;j<7;j++) P[j]=texelFetch(pass_ink,ivec2(j,0),0).rgb; vec2 e=px*3.; vec3 f=F(uv), gx=F(uv+vec2(e.x,0.))-F(uv-vec2(e.x,0.)), gy=F(uv+vec2(0.,e.y))-F(uv-vec2(0.,e.y)); vec3 g=sqrt(gx*gx+gy*gy)/6.; float drift=time*u_crawl*.22;
      float v=f.x*u_bands+drift, i=floor(v), x=v-i, L=(i+.5-drift)/u_bands; float dpx=(.5-abs(x-.5))/max(g.x*u_bands,.004);
      float bare=0.; for(int j=0;j<4;j++) bare+=skinAt(texture(pass_soft,uv+px*14.*(vec2(j&1,j>>1)*2.-1.)).rgb,texture(pass_meter,vec2(.5)))*.25; bare=max(bare,1.-smoothstep(.3,.6,f.x)); // 0 on clothes: they stay deeper so the face is the bright thing
      vec3 body=neon(mix(.2+.2*L,L,bare))*(mix(.4,.72,smoothstep(.45,.7,L))+.25*smoothstep(.8,.95,L)+.4*x); vec3 lc=P[6]; float ln=smoothstep(2.6,1.2,dpx), gl=exp(-dpx/9.)*u_glow; float hx=abs(x-.5)/max(g.x*u_bands,.004); body+=lc*smoothstep(1.7,.7,hx)*.4*smoothstep(.0,.012,g.x*u_bands)*smoothstep(.5,.62,L); body*=mix(.75,1.05,bare); body=mix(body,lc,sat(ln+gl*.45)*mix(.4,1.,smoothstep(.08,.4,L))*mix(.6,1.,bare));
      vec2 q=sq(uv)-sq(paneCenter); float k0=turn(), an=mix(hash11(floor(k0)),hash11(floor(k0)+1.),fract(k0))*TAU+time*.12; vec3 room=mixOk(P[0],P[1],smoothstep(-.42,.42,dot(q,vec2(cos(an),sin(an)))+.05*sin(time*.5+q.y*4.)));
      float r=f.y*.42-drift*.9, rp=(.5-abs(fract(r)-.5))/max(g.y*.42,.002), near=smoothstep(.2,1.,f.y)*smoothstep(5.6,4.6,f.y); room*=1.-.1*exp(-max(f.y,0.)*1.1); room=mix(room,P[3],smoothstep(2.8,1.4,rp)*near); // one or two rings round the body
      vec4 mt=texture(pass_meter,vec2(.5)); float k=mt.g, fine=0.; for(int j=0;j<4;j++) fine+=lum(uv+px*2.*vec2(j&1,j>>1)-px)*.25; body*=1.-.8*smoothstep(.05,.3,(luma(texture(pass_soft,uv).rgb)-fine)/k); // eyes, brows and mouth stay drawn
      float pic=1.15*fine/k; pic=pic/(pic+.55); body*=.62+.78*pic; room*=.8+.34*pic; float gr=hash21(floor(uv/px*.7)+floor(time*24.)*7.3)-.5; body*=1.+gr*.22; room*=1.+gr*.26; // the photograph and its grain stay in the colour
      float m=smoothstep(.42,.58,f.z); vec3 c=mix(room,body,m); float ed=abs(f.z-.5)/max(g.z,.004); c=mix(c,P[2],smoothstep(9.,6.,ed)*(1.-m)*step(.004,g.z)); c=mix(c,P[6],smoothstep(3.8,2.,ed)); /* light line, dark keyline outside it */ return vec4(sat(c),1.); }` }],
};
