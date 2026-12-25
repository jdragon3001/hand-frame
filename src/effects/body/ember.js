// You burn: flames grow from your outline, lean with your movement and rise in curls; your face is lit by them.
import { soft, TONE } from '../lib.js';
export default { id: 'ember', name: 'On fire', blurb: 'Flames climb off you and follow every move', needs: ['person', 'flow'], common: TONE,
  params: { blaze: { label: 'Blaze', min: 0, max: 1, value: 0.55, twist: true, music: 0.5 }, tone: { label: 'Flame', type: 'choice', options: ['Fire', 'Blue', 'Violet', 'Green'], value: 'Fire' } },
  passes: [...soft(7, 'soft', 0.5),
    { name: 'heat', scale: 0.5, persist: true, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ float k=dt*60.; vec2 q=sq(uv); float t=time;
      vec2 curl=vec2(vnoise(q*7.+vec2(0.,-t*1.9))-.5,vnoise(q*7.+vec2(31.,-t*1.9))-.5)*vec2(9.,3.)+vec2(vnoise(q*19.+vec2(7.,-t*3.7))-.5,0.)*8.;
      vec4 o=texture(pass_heat,uv); vec2 v=px*(vec2(0.,5.+7.*u_blaze)+curl)*k; float h=texture(pass_heat,uv-v).r; h=h*pow(mix(.93,.966,u_blaze),k)-(.004+.009*vnoise(q*vec2(16.,9.)-vec2(0.,t*3.1)))*k;
      float p=texture(person,uv).r, in1=texture(person,uv+px*vec2(0.,16.)).r, e=smoothstep(.25,.7,p)*(1.-smoothstep(.25,.85,in1)); float side=smoothstep(.25,.7,p)*(1.-smoothstep(.3,.9,min(texture(person,uv+px*vec2(12.,4.)).r,texture(person,uv+px*vec2(-12.,4.)).r)))*.6;
      float mv=smoothstep(2.,11.,length(texture(flow,uv).rg/px))*smoothstep(.2,.6,p)*smoothstep(1.,.7,texture(person,uv+px*vec2(0.,40.)).r)*.8; float lick=smoothstep(.28,.75,vnoise(q*13.+vec2(t*.7,-t*2.6))); float s=max(max(e,side)*(.45+.75*lick),mv*lick);
      return vec4(max(sat(h),s*(.62+.38*u_blaze)),0.,0.,1.); }` },
    { frag: `vec3 fire(float h){ h=sat(h); vec3 c=vec3(1.5*pow(h,1.15),1.15*pow(h,2.3),.95*pow(h,5.))*1.55; int k=int(u_tone+.5); return k==0?c:k==1?c.bgr*vec3(.7,.95,1.2):k==2?vec3(c.r*.75,c.b*.9,c.r*1.15):vec3(c.b,c.r,c.g*.55); }
      vec4 effect(vec2 uv){ vec2 w=px*5.*vec2(vnoise(sq(uv)*26.+vec2(0.,-time*4.))-.5,vnoise(sq(uv)*26.+vec2(9.,-time*4.))-.5); float h=texture(pass_heat,uv+w).r; float tongue=vnoise(sq(uv)*vec2(15.,6.)-vec2(0.,time*2.7)+w/px*.05); h=smoothstep(.05,.95,h*1.25-(1.-h)*.42*tongue); float p=smoothstep(.3,.7,texture(person,uv).r);
      float near=0.; for(int j=0;j<8;j++){ float a=float(j)*.785; near+=texture(pass_heat,uv+px*70.*vec2(cos(a),sin(a))).r+texture(pass_heat,uv+px*30.*vec2(cos(a+.4),sin(a+.4))).r; } near/=16.;
      vec3 raw=texture(src,uv).rgb; float l=lift(luma(raw)), s=lift(luma(texture(pass_soft,uv).rgb)); l=sat(l+(l-s)*.8); l=l*l*(3.-2.*l); vec3 warm=fire(.86)/1.6;
      vec3 me=l*mix(vec3(.16,.13,.15),warm,.45+.55*sat(near*2.4))*(.95+2.2*near); vec3 room=warm*(.012+.30*near*near)+l*.03*warm; vec3 c=mix(room,me,p)+fire(h)*mix(1.,.34,p);
      float sp=0.; for(int j=0;j<2;j++){ float z=float(j)*17.+22.; vec2 g=sq(uv)*z+vec2(sin(time*.8+uv.y*9.)*.35,-time*(2.6+float(j)*1.3)); vec2 id=floor(g); vec2 r=hash22(id+float(j)*9.); float d=length(fract(g)-.2-.6*r); sp+=smoothstep(.09,.0,d)*step(.9,hash21(id*1.7+3.))*(.4+.6*sin(time*9.+r.x*40.)); } c+=fire(.85)*sat(sp)*smoothstep(.0,.35,near+.12);
      return vec4(sat(1.-exp(-c*1.35)),1.); }` }] };
