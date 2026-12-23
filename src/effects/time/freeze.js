import { TONE } from '../lib.js';
export default { id: 'freeze', name: 'Snapshots', blurb: 'Click. Hold still. Click.', needs: ['person'], uniforms: ['float snap', 'float since', 'float shots'], common: TONE,
  params: { hold: { label: 'Hold', min: 0.5, max: 4, value: 1.8, twist: true } },
  // one photo: 0.35 s to land, 1.5 s to develop, then the hold
  frame({ now, state: s, values }) { let snap = 0; if (s.at == null || now < s.at || now - s.at > 1.7 + values.u_hold) { s.at = now; s.n = (s.n ?? -1) + 1; snap = 1; } return { snap, since: now - s.at, shots: s.n }; },
  passes: [{ name: 'old', format: 'rgba8', persist: true, frag: `vec4 effect(vec2 uv){ return snap>.5?texture(pass_photo,uv):texture(pass_old,uv); }` },
    { name: 'photo', format: 'rgba8', persist: true, frag: `vec4 effect(vec2 uv){ if(snap<.5) return texture(pass_photo,uv); vec3 q=inverse(paneInv)*vec3(uv,1.); vec2 u=unsq(q.xy/q.z); vec3 c=lift(texture(src,u).rgb); vec3 o=toOklab(c); float m=smoothstep(.3,.7,texture(person,u).r); o.yz*=mix(.28,.68,m); c=fromOklab(o); float l=luma(c); c*=mix(vec3(.80,.95,1.06),vec3(1.02,.99,.97),m); return vec4(sat(c),1.); }` }, { frag: `float box(vec2 p,vec2 a,vec2 b){ vec2 c=(a+b)*.5,h=(b-a)*.5; vec2 d=abs(p-c)-h; return length(max(d,0.))+min(max(d.x,d.y),0.); }
// p: pane, height 1. One print: white card, picture inside, turned a little
vec4 print_(vec2 P,float n,float dev,bool now,out float sd){ float W=paneAspect; vec2 p=P; float bw=min(W,1.)*.055; sd=box(p,vec2(-.02),vec2(W+.02,1.02)); vec2 ia=vec2(bw,.15), ib=vec2(W-bw,1.-bw); float id=box(p,ia,ib); float fw=1.2*fwidth(p.y);
  vec3 pap=vec3(.955,.950,.930)*(.975+.035*vnoise(p*420.)); pap*=1.-.10*smoothstep(.02,.0,id)*smoothstep(0.,.006,id); vec2 g=mix(vec2(.02,.03),vec2(.98,1.),(p-ia)/(ib-ia)); vec3 c=now?texture(pass_photo,g).rgb:texture(pass_old,g).rgb;
  float l=luma(c), patchy=vnoise(p*4.+n*9.)*.25; float d1=smoothstep(-.12+patchy*.5,.42+patchy,dev), d2=smoothstep(.28,1.,dev); vec3 emul=vec3(.13,.17,.17); vec3 mono=mix(vec3(.07,.12,.14),vec3(.70,.78,.72),l); vec3 full=c*vec3(1.02,.99,.95)+vec3(.02,.018,.035)*(1.-l); full=mix(full,full*full*(3.-2.*full),.35); c=mix(emul,mix(mono,full,d2),d1); c*=1.-.22*smoothstep(.10,.0,-id); 
  return vec4(mix(c,pap,smoothstep(-fw,fw,id)),1.-smoothstep(-fw,fw,sd)); }
vec4 effect(vec2 uv){ vec2 P=paneUV(uv)*vec2(paneAspect,1.); vec3 c=vec3(.035,.037,.045)*(.8+.4*vnoise(P*vec2(3.,60.))); float sd; if(shots>.5){ vec4 o=print_(P,shots-1.,1.,false,sd); c*=1.-.6*exp(-max(sd,0.)*28.); c=mix(c,o.rgb,o.a); }
  float land=1.-pow(1.-sat(since/.38),3.); vec2 Q=P+vec2(0.,(1.-land)*(shots>.5?1.25:0.)); vec4 n=print_(Q,shots,sat(since/1.6),true,sd); c*=1.-.65*exp(-max(sd,0.)*22.)*land; c=mix(c,n.rgb,n.a);
  float fl=exp(-since*13.)*(shots>.5?1.:0.); vec2 k=P-vec2(paneAspect*.88,.93); c+=vec3(.85,.93,1.)*fl*.9*exp(-dot(k,k)*16.); return vec4(sat(c),1.); }` }] };
