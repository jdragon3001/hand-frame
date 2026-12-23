import { TONE } from '../lib.js';
// Sumi-e: the person's tone (room painted out) is softened, then cut into a few fat strokes, a grey bleed and empty paper.
const blur = (from, axis, r) => `vec4 effect(vec2 uv){ vec4 s=vec4(0); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); s+=k*texture(pass_${from},uv+${axis}*px*float(i)*${r.toFixed(2)}); w+=k; } return s/w; }`;
export default { id: 'ink', name: 'Ink', blurb: 'Five fat brush strokes and a red seal', needs: ['person'], mips: true, common: TONE,
  params: { line: { label: 'Brush', min: 0, max: 1, value: 0.5, twist: true, music: 0.3 }, wash: { label: 'Water', min: 0, max: 1, value: 0.5 }, paper: { label: 'Paper', type: 'color', value: '#f4eee0' } },
  textures: { stamp: () => { const c = new OffscreenCanvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(14, 14, 228, 228, 26); g.fill(); g.globalCompositeOperation = 'destination-out'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 176px "Hiragino Mincho ProN", "Songti SC", serif'; g.fillText('手', 128, 134); g.lineWidth = 7; g.strokeRect(29, 29, 198, 198); return c; } },
  passes: [
    { name: 'pm', scale: 0.125, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec2 s=vec2(0); for(int i=0;i<20;i++){ float a=float(i)*2.4,r=sqrt(float(i)+.5)*24.; vec2 u=uv+vec2(cos(a),sin(a))*r*px; float w=texture(person,u).r+.02; s+=vec2(luma(srcBlur(u,16.).rgb),1.)*w; } return vec4(s.x/s.y,0.,0.,1.); }` },
    { name: 'slow', scale: 0.125, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec2 q=uv/px; return vec4(fbm(q*.009+vec2(0.,time*.02)),fbm(q*.007),fbm(q*.007+9.),1.); }` },
    { name: 'tn', scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ float p=smoothstep(.25,.75,texture(person,uv).r); float l=lum(uv), m=texture(pass_pm,uv).r; float t=mix(lift(l),sat((l/(l+m+.02)-.5)*2.6+.56),.72); return vec4(mix(1.,t,p),p,t,1.); }` },
    { name: 'aH', scale: 0.5, format: 'rgba16f', frag: blur('tn', 'vec2(1,0)', 1.3) }, { name: 'a', scale: 0.5, format: 'rgba16f', frag: blur('aH', 'vec2(0,1)', 1.3) },
    { name: 'bH', scale: 0.25, format: 'rgba16f', frag: blur('a', 'vec2(1,0)', 4) }, { name: 'b', scale: 0.25, format: 'rgba16f', frag: blur('bH', 'vec2(0,1)', 4) },
    { frag: `vec4 effect(vec2 uv){ vec2 q=uv/px; vec2 wob=(vec2(vnoise(q*.017),vnoise(q*.017+7.))-.5)*20.; vec2 u=uv+wob*px;
      vec4 a=texture(pass_a,u), b=texture(pass_b,u); float fat=.45+1.1*u_line;
      float mk=clamp(b.g,.004,.996), d=8.5*log(mk/(1.-mk));
      // the outline is a few loaded strokes: it swells, thins and lifts off the paper; bristle lines run along it because they follow the distance to it
      float press=vnoise(q*.0052+vec2(3.7,1.3+time*.03)); float wd=min(30.*smoothstep(.40,.72,press)*fat,31.); float x=(d+wd*.35)/max(wd,1.); float bris=vnoise(vec2(d*.30+vnoise(q*.006)*7.,q.y*.004+q.x*.004)); float load=vnoise(q*.011+20.); float outl=smoothstep(1.,1.-2.5/max(wd,3.),abs(x))*smoothstep(3.,7.,wd); outl*=1.-smoothstep(.42,.66,bris)*smoothstep(.52,.70,load+abs(x)*.12)*.92;
      float hs=vnoise(vec2(b.r*46.,q.x*.007-q.y*.005))*.6+vnoise(vec2(b.r*70.,q.y*.01))*.4; float mass=smoothstep(.025,-.025,b.r-.29-.10*(u_line-.5)+(hs-.5)*.07)*smoothstep(.15,.5,b.g);
      float feat=smoothstep(.06,.12,b.r-a.r+.05*(u_line-.5))*smoothstep(.62,.46,a.r)*smoothstep(.75,.95,b.g); float ink=max(max(outl,mass),feat*.96);
      vec3 sl=texture(pass_slow,uv).rgb; float wet=sl.x; float s=a.r*.25+b.r*.75+(wet-.5)*.34; float w1=smoothstep(.60,.50,s)*b.g, w2=smoothstep(.46,.36,s)*b.g; float rim=exp(-pow((s-.535)/.016,2.))*b.g;
      vec2 off=vec2(-62.,34.)+(sl.yz-.5)*130.; float sm=texture(pass_b,uv+off*px).g*(1.-smoothstep(.1,.5,b.g)); float bleed=smoothstep(.25,.8,sm)*(.55+.45*wet)+.5*exp(-pow((sm-.32)/.07,2.))*step(b.g,.3);
      float gr=.85+.3*vnoise(q*.5); float k=(w1*.17+w2*.22+rim*.06+bleed*.24)*gr*(.3+1.4*u_wash);
      vec3 pap=u_paper*(.97+.03*vnoise(q*.13)+.03*vnoise(q*.55)); vec3 c=pap*mix(vec3(1.),vec3(.36,.39,.45),sat(k*1.5)); c=mix(c,vec3(.045,.042,.05),ink*.97);
      vec2 st=(paneUV(uv)*vec2(paneAspect,1.)-vec2(paneAspect-.17,.05))/.12; if(all(greaterThan(st,vec2(0.)))&&all(lessThan(st,vec2(1.)))){ float z=texture(stamp,st).a; z*=.72+.28*smoothstep(.25,.5,vnoise(q*.35)); c=mix(c,vec3(.80,.09,.06),z*.97); }
      return vec4(sat(c),1.); }` }] };
