export default { id: 'ink', name: 'Ink bleed', frag: `vec4 transition(vec2 uv, vec2 p, float t){
  vec2 q=sq(uv); vec2 w=vec2(fbm(q*4.+t),fbm(q*4.+9.-t))-.5; float n=fbm(q*3.+w*1.6)*.7+fbm(q*13.+w*3.)*.3; float d=n-t*1.15+.12; float k=smoothstep(.05,-.01,d); float rim=smoothstep(.09,.02,d)*smoothstep(-.05,.02,d);
  vec3 a=A(uv+w*.03*t), b=B(uv); return vec4(mix(a,b,k)*(1.-rim*.75),1.); }` };
