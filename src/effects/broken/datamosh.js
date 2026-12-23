// A broken video: patches of old picture never get their refresh, and the last movement keeps dragging them on, over face and body too.
import { FACE } from '../body/xray.js';
export default { id: 'datamosh', name: 'Datamosh', blurb: 'The video forgets to refresh and you smear', needs: ['flow', 'person'], textures: FACE.textures,
  params: { melt: { label: 'Melt', min: 0, max: 1, value: 0.6, twist: true, music: 0.4 }, block: { label: 'Blocks', min: 8, max: 64, value: 24 } },
  common: FACE.glsl + `vec2 B(){ return px*u_block; }
  // patches of a few blocks, each refreshed at its own moment, so there is never one clean picture and never one mess. x: 0..1 since its refresh, y: a number for this life of the patch
  vec2 patchAt(vec2 id){ vec2 k=floor((id+vec2(floor(3.*hash11(id.y*.71)),0.))/vec2(6.,3.)); float h=hash21(k+5.1); float t=time/mix(4.2,7.5,u_melt)+h; return vec2(fract(t),hash21(k+floor(t)*3.7)); }`,
  passes: [...FACE.passes,
    // the movement each block remembers: a strong one takes over and then dies away slowly
    { name: 'vec', scale: 0.125, format: 'rgba16f', persist: true, frag: `vec4 effect(vec2 uv){ vec2 b=B(), id=floor(uv/b), c=(id+.5)*b; vec2 a=patchAt(id); vec2 f=vec2(0.); float best=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 v=texture(flow,c+vec2(x,y)*b*(1.+a.y)).xy; float m=length(v/px)*(x==0&&y==0?1.:.75); if(m>best){ best=m; f=v; } }
      vec4 o=texture(pass_vec,c); if(frame<2) o=vec4(0.); vec2 v=o.xy*exp(-dt*.55); if(best>length(v/px)) v=mix(v,f,.35); if(a.x<.02) v*=.8; float m=length(v/px); v*=min(1.,11./max(m,1e-3)); return vec4(v,0.,1.); }` },
    { name: 'mem', persist: true, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec3 now=texture(src,uv).rgb; vec4 old=texture(pass_mem,uv); if(old.a<.5||frame<2) return vec4(now,1.); vec2 b=B(), id=floor(uv/b), c=(id+.5)*b; vec2 a=patchAt(id); float h=hash21(id+3.3);
      if(a.x<.05*h) return vec4(now,1.);
      vec2 v=mix(texture(pass_vec,c).xy,texture(flow,uv).xy,.25)*(.25+.85*u_melt)*smoothstep(.12,.30,a.y); float an=vnoise(id*.05+floor(time*.35)*3.1)*TAU*1.6; v+=vec2(cos(an),sin(an)*.6-.35)*px*(.5+1.3*u_melt)*smoothstep(.25,.55,a.y); // even a still picture creeps
      v*=dt*30.; vec2 t=v*res; t=floor(t+hash22(id+float(frame%997)*1.7)); vec3 o=texelFetch(pass_mem,clamp(ivec2(gl_FragCoord.xy-t),ivec2(0),ivec2(res)-1),0).rgb;
      vec4 F=faceAt(); vec2 f=rot(-F.w)*(sq(uv)-F.xy)/F.z; float eyes=faceOn()*smoothstep(1.,.55,length((f-vec2(0.,-.05))/vec2(1.35,.62))); // the eyes keep looking out of the mess
      o=mix(o,now,clamp(step(.86,h)*.05+eyes*.10*step(a.y,.9)+.12*smoothstep(.30,.12,a.y),0.,.3)); return vec4(clamp(o,0.,1.2),1.); }` },
    { frag: `vec4 effect(vec2 uv){ if(quadSDF(uv)>4.) return vec4(0.,0.,0.,1.); vec2 b=B(), id=floor(uv/b), c=(id+.5)*b; vec2 a=patchAt(id); vec3 m=texture(pass_mem,uv).rgb; float P=smoothstep(.35,.65,texture(person,uv).r);
      float r=step(.965-.05*u_melt,hash21(id+floor(time*2.)*1.3)); m=mix(m,texture(pass_mem,c).rgb,r*.85); float k=step(.985-.02*u_melt,hash21(floor(id/vec2(4.,1.))+floor(time*3.)*3.1)); m=mix(m,m.brg,k*.85);
      vec3 o=toOklab(m); o.x=pow(max(o.x,0.),.78)*1.06; o.yz*=1.45; vec3 far=vec3(o.x*.62,o.y*.8+.01,o.z*.5-.075); o=mix(o,far,(1.-P)*.8); return vec4(sat(fromOklab(o)),1.); }` }] };
