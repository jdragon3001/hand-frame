export default { id: 'scan', name: 'Scan swap', frag: `vec4 transition(vec2 uv, vec2 p, float t){
  float line=floor(uv.y/px.y/6.); float h=hash11(line); float go=smoothstep(h*.55,h*.55+.45,t); float slide=(1.-go)*go*4.*(mod(line,2.)*2.-1.)*.12; vec3 a=A(uv+vec2(slide,0.)), b=B(uv-vec2(slide*.6,0.));
  vec3 c=mix(a,b,step(.5,go)); c*=1.+.5*go*(1.-go)*4.*h; c.r=mix(c.r,go>.5?B(uv-vec2(slide*.4,0.)).r:A(uv+vec2(slide*1.4,0.)).r,.8); return vec4(c,1.); }` };
