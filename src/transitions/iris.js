export default { id: 'iris', name: 'Finger iris', frag: `vec4 transition(vec2 uv, vec2 p, float t){
  vec2 q=sq(uv); float d=1e9; for(int i=0;i<4;i++) d=min(d,distance(q,sq(quad[i]))); float far=.62*t*t*(3.-2.*t)*1.25; float w=d-far; float ang=atan(q.y-.5,q.x-.5*aspect); w+=sin(ang*9.+time*6.)*.006*(1.-t);
  vec3 c=mix(A(uv),B(uv),smoothstep(.004,-.004,w)); c+=vec3(.55,1.,.7)*exp(-abs(w)*90.)*(1.-t)*1.1; return vec4(c,1.); }` };
