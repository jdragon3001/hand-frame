import { soft, TONE } from '../lib.js';
import { meter } from '../lib.js';
const blurP = (from, dir) => `vec4 effect(vec2 uv){ float s=0.,w=0.; for(int i=-8;i<=8;i++){ float k=exp(-float(i*i)/22.); s+=k*texture(${from},uv+${dir}*float(i)*9.).r; w+=k; } return vec4(s/w); }`;
export default { id: 'chrome', name: 'Liquid chrome', blurb: 'Your face poured in metal', needs: ['person'], common: TONE + `
vec3 steel(float t){ vec3 c=mix(vec3(.0,.002,.008),vec3(.11,.14,.19),smoothstep(.05,.35,t)); c=mix(c,vec3(.62,.68,.75),smoothstep(.3,.62,t)); return mix(c,vec3(1.),smoothstep(.58,.9,t)); }
vec3 studio(float y){ // the room the metal reflects: a glare right above the horizon, cool sky over it, a hard dark edge, then warm floor
  vec3 sky=mix(vec3(1.5,1.52,1.55),vec3(.92,1.,1.12),smoothstep(.0,.16,y)); sky=mix(sky,vec3(.36,.42,.5),smoothstep(.12,.5,y)); sky=mix(sky,vec3(1.4),smoothstep(.55,.95,y));
  vec3 flo=mix(vec3(.05,.04,.045),vec3(1.05,.68,.42),smoothstep(-.02,-.22,y)); flo=mix(flo,vec3(1.35,1.12,.86),smoothstep(-.22,-.6,y)); return mix(flo,sky,smoothstep(-.012,.012,y)); }`,
  params: { depth: { label: 'Relief', min: 0, max: 1, value: 0.5, twist: true, music: 0.3 }, tint: { label: 'Metal', type: 'choice', options: ['Chrome', 'Gold', 'Oil'], value: 'Chrome' } },
  passes: [meter, ...soft(4), ...soft(26, 'form', 0.25), { name: 'pH', scale: 0.25, format: 'rgba16f', frag: blurP('person', 'vec2(px.x,0.)') }, { name: 'edge', scale: 0.25, format: 'rgba16f', frag: blurP('pass_pH', 'vec2(0.,px.y)') },
    { name: 'ht', scale: 0.5, persist: true, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ float k=texture(pass_meter,vec2(.5)).g; float l=luma(texture(pass_soft,uv).rgb)/k; l=l/(l+.6); float b=luma(texture(pass_form,uv).rgb)/k; b=b/(b+.6); vec4 n=vec4(l,sqrt(smoothstep(.3,1.,texture(pass_edge,uv).r)),b,1.); vec4 o=texture(pass_ht,uv); return o.a<.5?n:mix(o,n,.45); }` },
    { frag: `vec4 effect(vec2 uv){ vec2 e=px*12.; vec3 h=texture(pass_ht,uv).rgb; vec3 gx=texture(pass_ht,uv+vec2(e.x,0.)).rgb-texture(pass_ht,uv-vec2(e.x,0.)).rgb, gy=texture(pass_ht,uv+vec2(0.,e.y)).rgb-texture(pass_ht,uv-vec2(0.,e.y)).rgb; float D=.4+u_depth*1.5;
      vec2 g=(vec2(gx.b,gy.b)*5.+vec2(gx.r,gy.r)*.8+vec2(gx.g,gy.g)*1.8)*D; vec3 n=normalize(vec3(-g,1.)); vec2 q=sq(uv); vec2 w=q*vec2(1.5,2.3)+vec2(time*.05,-time*.09); w+=.5*vec2(vnoise(w+7.),vnoise(w+3.)); float flow1=vnoise(w)-.5;
      float y=-.02+n.y*1.2+n.x*.25+flow1*1.25*D; float tone=sat(.62+(h.b-.6)*.75+(h.r-h.b)*2.6); y+=(tone-.55)*.45; vec3 env=studio(clamp(y,-1.,1.)); vec3 c=steel(tone)*env; c+=smoothstep(.66,.95,tone)*.6; c*=mix(.2,1.,smoothstep(.1,.75,h.g));
      float hz=paneUV(uv).y-.34+.012*sin(q.x*5.+time*.4)+flow1*.02; vec3 rm=hz>0.?vec3(.17,.23,.32)*exp(-hz*5.):vec3(.3,.16,.08)*smoothstep(0.,-.09,hz)*exp(hz*4.);
      float m=smoothstep(.42,.6,texture(person,uv).r); c=mix(rm,c,m);
      if(u_tint>.5&&u_tint<1.5) c=luma(c)*mix(vec3(1.05,.62,.16),vec3(1.05,1.,.86),sat(luma(c))); else if(u_tint>1.5) c*=.55+.6*cos(TAU*(y*.8+time*.04+vec3(0.,.33,.67)));
      c=sat(c); return vec4(mix(c,c*c*(3.-2.*c),.75),1.); }` }] };
