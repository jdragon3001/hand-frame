import { TONE } from '../lib.js';
import { BODY } from './shatter.js';
// Funhouse you. The person is cut out, pulled about like taffy around the real face, and put back into the empty room.
export default { id: 'taffy', name: 'Taffy', blurb: 'Your own funhouse mirror, and it will not sit still', needs: ['person', 'hand'], mips: true, textures: BODY.textures, common: TONE + BODY.glsl + `
  // a: head size, neck length, body size, forehead against jaw. b: face inside the head, eyes, mouth, head width. c: lift of the head
  void poseAt(int i,out vec4 a,out vec4 b,out float c){ i=((i%5)+5)%5; if(i==0){ a=vec4(1.42,.60,.46,.05); b=vec4(1.,1.5,1.,1.); c=.55; } else if(i==1){ a=vec4(1.30,.55,.80,0.); b=vec4(.36,1.,1.,1.16); c=.25; } else if(i==2){ a=vec4(1.12,.9,.62,.24); b=vec4(1.,2.5,.55,1.); c=.35; } else if(i==3){ a=vec4(.82,4.2,.85,.0); b=vec4(1.,1.5,1.,1.); c=1.6; } else { a=vec4(1.22,.45,.58,-.40); b=vec4(.92,.85,1.12,1.); c=.65; } }`,
  params: { pose: { label: 'Pose', min: 0, max: 5, value: 0, twist: 0.8, wrap: true }, pull: { label: 'Pull', min: 0, max: 1, value: 0.9, music: 0.25 }, back: { label: 'Backdrop', type: 'color', value: '#e8506f' } },
  passes: [...BODY.passes(3.2),
    // the pose now: three pixels, worked out once for the whole picture
    { name: 'pose', size: [3, 1], format: 'rgba32f', filter: 'nearest', frag: `vec4 effect(vec2 uv){ float t=time/3.4, x=fract(t)*3.4; float go=1.-exp(-6.*x)*(1.+6.*x); float v=u_pose+floor(t)+go; int i=int(floor(v)); vec4 a,b,a2,b2; float c,c2; poseAt(i,a,b,c); poseAt(i+1,a2,b2,c2); float k=smoothstep(.12,.88,fract(v)); float wob=exp(-3.2*x)*sin(13.*x); float S=u_pull*(1.+.10*wob);
      a.xyz=exp(mix(log(a.xyz),log(a2.xyz),k)*S); a.w=mix(a.w,a2.w,k)*S; b=exp(mix(log(b),log(b2),k)*S); c=mix(c,c2,k)*S; float br=sin(time*2.1); a.x*=1.+.022*br; a.y*=1.+.05*sin(time*1.7); b.x*=1.+.03*sin(time*1.6+1.); return uv.x<.33?a:uv.x<.66?b:vec4(c,wob*.07*u_pull,0.,0.); }` },
    { frag: `float R(float y,float a,float b){ float t=sat((y-a)/(b-a)); return y>b?y-.5*(a+b):(b-a)*t*t*t*(1.-.5*t); } // smoothstep, summed up
    // grow what is at s to m times its size around o, inside the ellipse r; flat in the middle, so an eye stays an eye
    vec2 grow(vec2 p,vec2 o,vec2 s,vec2 r,float m,inout float sh){ vec2 d=p-o; float t=length(d/r); if(t>=1.) return p; float w=1.-smoothstep(.42,1.,t); sh+=log(m)*(smoothstep(1.,.5,t)*.35-smoothstep(.55,.8,t)*smoothstep(1.,.8,t)); return mix(p,s+d/m,w); }
    // a small face in the same head: the middle shrinks, the cheeks stretch, the outline stays
    vec2 tuck(vec2 p,vec2 c,vec2 r,float m){ vec2 d=p-c; float t=length(d/r); if(t>=1.||m>.995) return p; float n=1./m, g=.80*(1.-pow(1.-t,n))+.20*t; return c+d*mix(1.,g/max(t,1e-3),smoothstep(1.,.93,m)); }
    vec4 effect(vec2 uv){ if(quadSDF(uv)>4.) return vec4(0.,0.,0.,1.); vec4 H=headAt(), T=fitAt(), a=texelFetch(pass_pose,ivec2(0),0), b=texelFetch(pass_pose,ivec2(1,0),0), c=texelFetch(pass_pose,ivec2(2,0),0); float on=faceOn(); b.xyz=mix(vec3(1.),b.xyz,on); mat2 M=rot(H.w); vec2 q=sq(uv);
      vec2 f=transpose(M)*(q-T.xy)/(H.z*T.z); f.y-=c.x; f*=vec2(1.+c.y,1.-c.y);
      // from the top down: head, neck, body, each with its own height and width
      float chin=-1.8, d=chin*a.x-f.y, L=.85*a.y, wn=.35*a.x; float sh=0.; float s1=R(d,-wn,.25), s2=R(d,L-.35,L+.45), z1=R(0.,-wn,.25), z2=R(0.,L-.35,L+.45);
      float sy=d/a.x+(1./a.y-1./a.x)*(s1-z1)+(1./a.z-1./a.y)*(s2-z2); vec2 h; h.y=chin-sy;
      float up=clamp(f.y/a.x,-2.,2.4); float hx=a.x*b.w*exp(a.w*(up+.2)); float ix=mix(mix(1./hx,1./mix(1.,.80,smoothstep(1.2,3.,a.y)),smoothstep(-wn*2.2,.5,d)),1./a.z,smoothstep(L-.5,L+.6,d)); float ax=abs(f.x), sx=ax*ix, lim=2.1; if(sx>lim) sx=lim+(ax-lim/ix)*mix(ix,1.,.7); h.x=sx*sign(f.x);
      h=tuck(h,vec2(0.,-.50),vec2(1.42,1.85),b.x); float wk=.05*sin(time*2.7)*step(1.3,b.y), side=h.x<0.?-1.:1., ap=mix(.5,.74,smoothstep(1.,2.2,b.y)); float outer=h.x*side>ap?1.08:ap; h=grow(h,vec2(ap*side,.02),vec2(.5*side,0.),vec2(b.y>1.?outer:.5,b.y>1.?.92:.5),b.y*(1.+wk*side),sh); h=grow(h,vec2(0.,-1.14),vec2(0.,-1.12),b.z>1.?vec2(1.45,.92):vec2(.9,.5),b.z,sh);
      vec2 s=H.xy+M*h*H.z; float low=.30; if(s.y<low) s.y=low*exp((s.y-low)/low); /* the picture ends at the waist: stretch towards it, never past it */ vec2 u=unsq(s); float in_=smoothstep(-.002,.004,u.x)*smoothstep(1.002,.996,u.x)*step(u.y,1.); vec4 y4=person_(u,max(log2(ix/T.z)-.4,0.)); float m=y4.a*smoothstep(-.002,.004,u.x)*smoothstep(1.002,.996,u.x);
      // nobody there: the room itself is the funhouse mirror
      vec2 wv=vec2(sin(uv.y*9.+time*.9)*.045,sin(uv.x*7.-time*.7)*.05)*(.4+u_pull); vec2 al=mix(uv+wv,u,on); al=1.-abs(1.-abs(al)); vec3 alone=photo(texture(src,al).rgb);
      // seamless studio paper, lit from the upper left, with your shadow on it
      vec2 z=q-T.xy; vec3 bg=toLin(u_back)*(.80*exp(-dot(z-vec2(-.10,.10),z-vec2(-.10,.10))*4.5)+.09); float hr=H.z*T.z; vec2 sf=(f-vec2(.45,-.35))*vec2(1.,.9); float sd=exp(-pow(length(sf/vec2(1.9*a.x,2.3*a.x)),4.)); bg*=1.-.50*sd; bg=toSrgb(bg)+(hash21(floor(uv/px))-.5)*.012;
      vec3 y=y4.rgb; vec2 e=px*2.2; y+=(y-.25*(texture(src,u+vec2(e.x,0.)).rgb+texture(src,u-vec2(e.x,0.)).rgb+texture(src,u+vec2(0.,e.y)).rgb+texture(src,u-vec2(0.,e.y)).rgb))*.5*step(.99,m); y=photo(max(y,0.))*1.10; y*=1.+.16*clamp(sh,-1.,1.);
      vec3 o=mix(bg,y,m); o=mix(alone,o,T.w); return vec4(sat(o),1.); }` }] };
