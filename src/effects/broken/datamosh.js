// A broken video: a clean key frame lands, the person first and the room block by block after, holds a moment, then only the motion plays on and drags the picture apart.
export default { id: 'datamosh', name: 'Datamosh', blurb: 'The video forgets to refresh and you smear', needs: ['flow', 'person'],
  params: { melt: { label: 'Melt', min: 0, max: 1, value: 0.6, twist: true, music: 0.4 }, block: { label: 'Blocks', min: 8, max: 64, value: 24 } },
  common: `float T(){ return mix(1.5,2.1,u_melt); } float clean(){ return mix(.62,.42,u_melt); }`,
  passes: [{ name: 'mem', persist: true, scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec3 now=texture(src,uv).rgb; vec4 old=texture(pass_mem,uv); if(old.a<.5||frame<2) return vec4(now,1.);
      vec2 b=px*u_block; vec2 id=floor(uv/b), c=(id+.5)*b; float P=smoothstep(.3,.6,max(texture(person,c).r,texture(person,uv).r)); float h=hash21(id+floor(time/T())*7.3);
      // where this block is in its cycle: people refresh at once and stay live, the room follows late and lets go early
      float ph=fract(time/T()); float a0=mix(.10+.30*h,.05*h,P), a1=mix(.30,clean()+(h-.5)*.22,P); float hurt=step(.80,h)*step(.02,abs(texture(person,c+vec2(b.x,0.)).r-texture(person,c-vec2(b.x,0.)).r)+abs(texture(person,c+vec2(0.,b.y)).r-texture(person,c-vec2(0.,b.y)).r)); // a few blocks on the outline never get repaired
      if(ph>=a0&&ph<mix(a1,a0+.06,hurt)) return vec4(now,1.);
      vec2 v=mix(texture(flow,c).xy,texture(flow,uv).xy,.3); // the room has little motion of its own, so it is dragged along by what moves beside it
      vec2 near=vec2(0.); for(int i=0;i<8;i++){ float a=float(i)*.785+h*.7; vec2 u=c+vec2(cos(a),sin(a))*(i%2==0?2.5:5.)*b; near+=texture(flow,u).xy*texture(person,u).r; } v=mix(v+near*.30,v,P); v*=1.+u_melt*1.1; float mv=length(v/px); vec3 o=texture(pass_mem,uv-v).rgb;
      // what stands still heals slowly, as real codecs do
      o=mix(o,now,.02*(1.-smoothstep(.2,1.5,mv))); o+=(o-luma(o))*.008*smoothstep(.8,3.,mv); return vec4(clamp(o,0.,1.2),1.); }` },
    { frag: `vec4 effect(vec2 uv){ if(quadSDF(uv)>4.) return vec4(0.,0.,0.,1.); vec2 b=px*u_block, id=floor(uv/b), c=(id+.5)*b; vec3 m=texture(pass_mem,uv).rgb; float P=smoothstep(.35,.65,texture(person,uv).r); float ph=fract(time/T()), wild=smoothstep(clean(),clean()+.2,ph); 
      // stuck blocks, only while it falls apart
      float r=step(.95-.13*u_melt*wild,hash21(id+floor(time*3.)))*wild; m=mix(m,texture(pass_mem,c).rgb,r*.75); float k=step(.985-.03*u_melt*wild,hash21(floor(id/vec2(3.,1.))+floor(time*4.)*3.1))*wild; m=mix(m,m.brg,k*.8);
      vec3 o=toOklab(m); o.x=pow(max(o.x,0.),.80)*1.04; o.yz*=mix(.85,1.35,P); o=mix(o,vec3(o.x*.72,o.y*.6-.012,o.z*.35-.045),1.-P); return vec4(sat(fromOklab(o)),1.); }` }] };
