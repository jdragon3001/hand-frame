// A framed raised-relief map where the land is you. Blur the inputs, build a height field in reference pixels, light it from low on one side, then frame it.
import { TONE } from '../lib.js';
const blur = (name, a, b, dir) => ({ name, scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec4 s=vec4(0); float w=0.; for(int i=-3;i<=3;i++){ float f=float(i), k=exp(-f*f/5.); vec2 o=${dir}*px*f; s+=k*vec4(${a}); w+=k; } return s/w; }` }); // x depth, y fine tone, z wide tone, w person
export default {
  id: 'reliefmap', name: 'Relief map', blurb: 'You are a mountain range, and home is marked in red', needs: ['depth', 'person'],
  params: {
    sun: { label: 'Sun', min: 0, max: 1, value: 0.3, twist: true },
    rugged: { label: 'Rugged', min: 0, max: 1, value: 0.22, music: 0.25 },
    heart: { label: 'Home', type: 'choice', options: ['Off', 'On'], value: 'On' },
  },
  common: TONE + `
float paneSize(){ float a=0.; for(int i=0,j=3;i<4;j=i,i++){ vec2 p=sq(quad[j]),q=sq(quad[i]); a+=p.x*q.y-q.x*p.y; } return clamp(sqrt(abs(a)*.5)*1080.,170.,900.); }
float heartSDF(vec2 p){ p.x=abs(p.x); p.y+=.55; if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355; vec2 a=p-vec2(0.,1.),b=p-.5*max(p.x+p.y,0.); return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y); }`,
  passes: [
    blur('ix', 'texture(depth,uv+o*4.).r,lift(lum(uv+o*1.3)),lift(lum(uv+o*5.)),texture(person,uv+o*2.).r', '', 'vec2(1,0)'),
    blur('i', 'texture(pass_ix,uv+o*4.).x,texture(pass_ix,uv+o*1.3).y,texture(pass_ix,uv+o*5.).z,texture(pass_ix,uv+o*2.).w', '', 'vec2(0,1)'),
    { name: 'land', scale: 0.5, format: 'rgba16f', persist: true, frag: `vec4 effect(vec2 uv){ vec4 a=texture(pass_i,uv); vec2 p=uv/px; float m=smoothstep(.25,.75,a.w); vec2 e=px*6.;
      vec2 g=vec2(texture(pass_i,uv+vec2(e.x,0)).z-texture(pass_i,uv-vec2(e.x,0)).z,texture(pass_i,uv+vec2(0,e.y)).z-texture(pass_i,uv-vec2(0,e.y)).z); // ridges bend with the face, so the land follows the features
      vec2 q=p/64.+g*4.*m; q+=vec2(vnoise(q*1.3+3.),vnoise(q*1.3+17.))*.9; float r=0.,k=.55,pr=1.; for(int i=0;i<4;i++){ float n=1.-abs(2.*vnoise(q)-1.); n*=n; r+=n*k*pr; pr=n; q=mat2(1.65,1.15,-1.15,1.65)*q+5.1; k*=.62; }
      float hills=smoothstep(.42,.68,vnoise(p/330.+vec2(2.3,8.1)));
      vec2 st=rot(.62)*p; vec2 gr=abs(fract(st/vec2(27.,21.))-.5); float road=smoothstep(.44,.5,max(gr.x,gr.y))*(1.-hills)*step(.3,hash21(floor(st/vec2(108.,84.))));
      float calm=smoothstep(.02,.10,length(g)); float you=14.+a.x*30.+a.z*30.+a.y*34.+r*(4.+22.*u_rugged)*(1.-.74*calm), flat_=r*hills*(18.+30.*u_rugged)-road*1.6;
      vec4 o=vec4(mix(flat_,you,m),a.y,m,1.); return frame==0?o:mix(texture(pass_land,uv),o,1.-exp(-dt*14.)); }` },
    { frag: `float H(vec2 u){ return texture(pass_land,u).x; }
    vec4 effect(vec2 uv){ float S=paneSize(), T=S*.058, M=S*.052, d=-quadSDF(uv); vec2 out_=-vec2(dFdx(d),dFdy(d)); out_/=max(length(out_),1e-4);
      float an=mix(2.75,.35,u_sun)+sin(time*.35)*.22; vec2 l=vec2(cos(an),sin(an)); vec3 L=normalize(vec3(l,.95));
      vec2 e=px*2.; float h=H(uv); vec3 lnd=texture(pass_land,uv).xyz; vec2 g=vec2(H(uv+vec2(e.x,0))-H(uv-vec2(e.x,0)),H(uv+vec2(0,e.y))-H(uv-vec2(0,e.y)))/4.; vec3 n=normalize(vec3(-g*1.15,1.));
      float sh=0.; for(int i=1;i<=9;i++){ float t=float(i)*float(i)*1.1+2.; sh=max(sh,(H(uv+l*px*t)-h-t*.62)/(5.+t*.25)); } sh=sat(sh);
      float ao=0.; for(int i=0;i<8;i++){ float t=float(i)*2.4; ao+=sat((H(uv+vec2(cos(t),sin(t))*sqrt(float(i)+.6)*8.*px)-h)/22.); } ao=1.-ao/8.;
      float df=max(dot(n,L),0.)/L.z, lit=df*(1.-.45*sh);
      float t=sat(lit*.60+.14)*mix(.72,1.06,ao)*mix(1.,mix(.42,1.14,smoothstep(.12,.72,lnd.y)),lnd.z);
      vec3 c=ramp4(t*1.02,vec3(.27,.23,.19),vec3(.58,.535,.48),vec3(.80,.775,.735),vec3(.965,.95,.915)); c*=.985+.03*hash21(floor(uv/px/1.5));
      // home
      if(u_heart>.5){ float R=max(S*.034,9.)*(1.+.10*pow(sat(sin(time*TAU*.55)),8.)+.12*beat); vec2 hp=(sq(uv)-sq(mix(mix(quad[3],quad[2],.66),mix(quad[0],quad[1],.66),.42)))*1080./R/1.5; float hs=heartSDF(hp), sd=heartSDF(hp+l*.28); c*=1.-.5*smoothstep(.22,-.2,sd); vec3 red=mix(vec3(.60,.02,.09),vec3(.93,.10,.20),sat(.55+dot(hp,l)*.9)); red+=.45*smoothstep(.16,.0,length(hp-vec2(-.26,.32))); c=mix(c,red,smoothstep(.05,-.05,hs)); }
      // the slab lies on a white mat, inside a black frame
      float rag=(vnoise(uv/px/19.)-.5)*S*.012, slab=d-T-M+rag; vec3 mat_=vec3(.885,.87,.885)*(1.-.42*smoothstep(M*.55,0.,-slab)*(.5-.5*dot(out_,l))); mat_*=1.-.45*smoothstep(M*.8,0.,d-T)*(.5+.5*dot(out_,l));
      c*=1.-.25*smoothstep(5.,0.,slab); c=mix(mat_,c,smoothstep(-.8,.8,slab));
      float b=d/T; vec3 fr=vec3(.155,.150,.145)*(.80+.55*dot(out_,l)*.6)+.10*smoothstep(.12,.0,abs(b-.07))*sat(dot(out_,l)+.3); fr*=1.-.55*smoothstep(.86,1.,b);
      c=mix(fr,c,smoothstep(-.8,.8,d-T)); return vec4(sat(c),1.); }` },
  ],
};
