export default { id: 'wipe', name: 'Wipe', frag: `vec4 transition(vec2 uv, vec2 p, float t){
  float e=t*1.3-.15, x=p.x+(p.y-.5)*.18+(vnoise(vec2(p.y*7.,1.))-.5)*.06, d=x-e; float k=smoothstep(.012,-.012,d);
  vec2 push=vec2(exp(-abs(d)*16.)*.02,0.); vec3 c=mix(A(uv+push),B(uv-push),k); c+=vec3(1.,.95,.85)*exp(-abs(d)*55.)*.8*sin(t*PI); return vec4(c,1.); }` };
