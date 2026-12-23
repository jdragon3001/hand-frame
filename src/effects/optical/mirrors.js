import { TONE } from '../lib.js';
import { FACE } from '../body/xray.js';
// Your live face in a still window; every frame around it holds the same window again, larger and turned a little more, and they keep coming towards you.
export default { id: 'mirrors', name: 'Endless mirror', blurb: 'You, inside you, inside you', needs: ['person'], textures: FACE.textures, common: TONE + FACE.glsl,
  params: { spin: { label: 'Spin', min: -0.6, max: 0.6, value: 0.12, twist: true }, step: { label: 'Step', min: 0.55, max: 0.9, value: 0.74, music: 0.15 } },
  passes: [...FACE.passes,
    // 0: middle of the window on the pane (-1..1), size of the pane there. 1: what it looks at, and how much wider than life
    { name: 'win', size: [2, 1], format: 'rgba32f', filter: 'nearest', persist: true, frag: `vec4 effect(vec2 uv){ vec4 o=texelFetch(pass_win,ivec2(0),0), t=texelFetch(pass_win,ivec2(1,0),0), F=faceAt(); float on=faceOn(); vec2 head=F.xy+rot(F.w)*vec2(0.,-.35*F.z); vec2 c=clamp(paneUV(unsq(head))*2.-1.,-.40,.40); c=mix(vec2(0.),c,on);
      mat3 H=inverse(paneInv); vec3 a=H*vec3(c*.5+.5,1.), b=H*vec3((c+vec2(0.,.5))*.5+.5,1.), d=H*vec3((c+vec2(.5,0.))*.5+.5,1.); vec2 A=a.xy/a.z; float hh=min(distance(b.xy/b.z,A),distance(d.xy/d.z,A)); float Z=mix(1.,clamp(2.35*F.z/max(hh,.01),1.,3.4),on); vec2 ext=vec2(distance(d.xy/d.z,A),distance(b.xy/b.z,A))*Z, big=vec2(aspect,1.); head=mix(clamp(head,min(ext,big*.5),max(big-ext,big*.5)),head,step(Z,1.001)); float k=(frame<2||o.w<.5)?1.:1.-exp(-dt*9.);
      return uv.x<.5?vec4(mix(o.xy,c,k),0.,1.):vec4(mix(t.xy,mix(A,head,on),k),mix(t.z,Z,k),1.); }` },
    { frag: `vec2 fold(vec2 u){ return 1.-abs(mod(u,2.)-1.); }
    vec4 effect(vec2 uv){ if(quadSDF(uv)>4.) return vec4(0.,0.,0.,1.); vec4 W=texelFetch(pass_win,ivec2(0),0), T=texelFetch(pass_win,ivec2(1,0),0); mat3 H=inverse(paneInv); float asp=clamp(paneAspect,.3,4.), m0=.50; vec2 p=paneUV(uv)*2.-1.-W.xy; float fl=fract(time*.20); vec3 h0=H*vec3(W.xy*.5+.5,1.); vec2 A=h0.xy/h0.z;
      float m=max(abs(p.x),abs(p.y)), e=px.y*2./max(distance((H*vec3(.5,1.,1.)).xy/(H*vec3(.5,1.,1.)).z,(H*vec3(.5,0.,1.)).xy/(H*vec3(.5,0.,1.)).z),.02); // one reference pixel on the pane
      vec2 w=p/m0; float n=0., in0=1e3, out0=1.; bool live=m<m0;
      if(!live){ float last=m-m0; for(int i=0;i<11;i++){ n=float(i)+fl; float s=m0*pow(u_step,-n); vec2 q=vec2(p.x*asp,p.y); q=rot(-u_spin*n)*q; q.x/=asp; float d=max(abs(q.x),abs(q.y))-s; if(d<0.){ w=q/s; out0=-d; in0=last; break; } last=d; } }
      vec3 hw=H*vec3((W.xy+w*m0)*.5+.5,1.); vec2 u=unsq(T.xy+(hw.xy/hw.z-A)*T.z); vec3 c=lift(texture(src,fold(u)).rgb); float l=luma(c);
      if(live){ c=mix(c,c*c*(3.-2.*c),.35)*1.06; float b=(m0-m)/e; c+=vec3(1.,.96,.9)*(smoothstep(3.6,2.2,b)+.22*exp(-b/9.)); return vec4(sat(c),1.); }
      // the tunnel: two lights only, blue near you, going to rose far out
      float k=sat((n+.2)/4.6); vec3 cool=vec3(.12,.48,1.), warm=vec3(1.,.16,.46), tint=mixOk(cool,warm,k); float dk=mix(1.25,.62,k); l=l*l*(3.-2.*l); c=mix(vec3(.012,.016,.045),tint*1.05,l)+vec3(.8)*pow(l,5.); c=mix(c,c*.8+.0,k)*dk; c*=1.-.62*exp(-in0/e/22.); float r=out0/e; c+=tint*(smoothstep(3.,1.4,r)*(.95+.5*beat)+.30*exp(-r/8.)*(.7+.6*beat)); c+=vec3(1.)*smoothstep(1.8,.8,r)*.35; return vec4(sat(c),1.); }` }] };
