// Your body is a window into deep space: clouds, three depths of stars, and just enough light on your face to know you.
import { soft, TONE } from '../lib.js';
export default { id: 'stardust', name: 'Made of stars', blurb: 'A galaxy inside your outline', needs: ['person'], common: TONE + `
float stars(vec2 p,float z,float cut){ vec2 g=p*z, i=floor(g); vec2 h=hash22(i+z); float d=length(fract(g)-.15-.7*h), k=hash21(i*1.3+z); float tw=.6+.4*sin(time*(1.5+4.*h.x)+h.y*40.); return step(cut,k)*tw*(smoothstep(.10,.0,d)+.25*exp(-d*11.)); }`,
  params: { hue: { label: 'Colour', min: 0, max: 1, value: 0, twist: true, wrap: true }, face: { label: 'Your face', min: 0, max: 1, value: 0.6 } },
  passes: [...soft(6), { name: 'cloud', scale: 0.25, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec2 p=sq(uv)-sq(paneCenter)*.35; vec2 q=p*2.3+vec2(time*.03,-time*.02); vec2 w=vec2(fbm(q),fbm(q+5.2)); float n=fbm(q+2.6*w+time*.02), m=fbm(q*1.7+3.*w.yx+9.); return vec4(n,m,w.x,1.); }` },
    { frag: `vec3 pal(float h,float s,float v){ return hsv(h+u_hue,s,v); }
      vec4 effect(vec2 uv){ float r=texture(person,uv).r, m=smoothstep(.32,.68,r); vec2 q=sq(uv), c0=sq(paneCenter); vec3 n=texture(pass_cloud,uv).rgb; float a=smoothstep(.36,.78,n.x), b=smoothstep(.42,.8,n.y);
      vec3 sp=vec3(.012,.010,.035)+pal(.74,.85,1.)*a*a*.42+pal(.93,.88,1.)*b*a*.55+pal(.56,.75,1.)*pow(b,2.)*.30+vec3(1.,.72,.45)*pow(a*b,4.)*1.3; sp*=.6+.8*n.z;
      sp+=vec3(.85,.9,1.)*stars(q-c0*.10,46.,.6)*1.1+vec3(1.,.93,.85)*stars(q-c0*.22,24.,.66)*1.6+vec3(1.)*stars(q-c0*.4,11.,.76)*2.4;
      float l0=lift(luma(texture(src,uv).rgb)), s=lift(luma(texture(pass_soft,uv).rgb)); float l=sat(l0+(l0-s)*1.2); float fl=smoothstep(.25,1.,l); vec2 g=sobel(uv,2.); float ln=smoothstep(.07,.3,length(g)/(.1+luma(texture(pass_soft,uv).rgb)));
      vec2 e=px*9.; vec2 nr=vec2(texture(person,uv-vec2(e.x,0.)).r-texture(person,uv+vec2(e.x,0.)).r,texture(person,uv-vec2(0.,e.y)).r-texture(person,uv+vec2(0.,e.y)).r); float rim=sat(length(nr)*1.1)*(.55+.45*dot(normalize(nr+1e-4),vec2(-.5,.86)));
      vec3 me=sp*(.35+1.5*mix(.45,l,u_face))+pal(.6,.35,1.)*(fl*fl*.75+ln*.28)*u_face+pal(.55,.45,1.)*rim*1.3; float halo=smoothstep(.0,.4,texture(pass_soft,uv).a*0.+r); vec3 room=vec3(.006,.007,.018)+l0*.03*vec3(.6,.7,1.)+pal(.7,.8,1.)*.05*n.z+vec3(.8,.85,1.)*stars(q,33.,.93)*.35;
      return vec4(sat(1.-exp(-mix(room,me,m)*1.5)),1.); }` }] };
