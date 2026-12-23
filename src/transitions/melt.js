export default { id: 'melt', name: 'Pixel melt', frag: `vec4 transition(vec2 uv, vec2 p, float t){
  float col=floor(uv.x/px.x/5.); float h=hash11(col)*.35+vnoise(vec2(col*.07,2.))*.65; float drop=max(0.,t*1.7-h*.7); drop*=drop; float y=uv.y+drop*.9; float edge=paneCenter.y+.45-drop*.9;
  float k=smoothstep(edge-.004,edge+.004,uv.y); vec3 a=A(vec2(uv.x,min(y,1.))); float lip=exp(-abs(uv.y-edge)/px.y/14.)*step(uv.y,edge); return vec4(mix(a*(1.+lip*.8),B(uv),k*step(.0001,drop)),1.); }` };
