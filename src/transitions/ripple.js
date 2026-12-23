export default { id: 'ripple', name: 'Ripple', frag: `vec4 transition(vec2 uv, vec2 p, float t){
  vec2 c=sq(paneCenter), q=sq(uv)-c; float r=length(q), front=t*.95; float w=r-front; float wave=sin(w*70.)*exp(-w*w*120.)*(1.-t);
  vec2 o=unsq(q/max(r,1e-4)*wave*.035); float k=smoothstep(.02,-.02,w); vec3 a=A(uv+o), b=vec3(B(uv+o*1.25).r,B(uv+o).g,B(uv+o*.75).b); return vec4(mix(a,b,k)+max(wave,0.)*.35,1.); }` };
