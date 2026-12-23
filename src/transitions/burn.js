export default { id: 'burn', name: 'Burn', frag: `vec4 transition(vec2 uv, vec2 p, float t){
  vec2 q=sq(uv); float n=fbm(q*5.+3.)*.75+fbm(q*17.)*.25; float far=length((p-vec2(.5,0.))*vec2(.9,.7)); float d=n*.55+far*.55-t*1.35+.1;
  vec3 a=A(uv), b=B(uv); float gone=smoothstep(.0,-.015,d), hot=exp(-max(d,0.)*42.)*step(0.,d), char_=smoothstep(.16,.0,d);
  a=mix(a,a*vec3(.12,.07,.04),char_*.95); vec3 fire=mix(vec3(1.,.25,.03),vec3(1.,.85,.4),hot)*hot*1.6; float spark=step(.985,hash21(floor(q*210.)+floor(time*18.)))*smoothstep(.0,-.12,d)*smoothstep(-.3,-.1,d);
  return vec4(mix(a+fire*sin(min(t*3.,1.)*PI*.5),b,gone)+spark*vec3(1.,.6,.2)*(1.-t),1.); }` };
