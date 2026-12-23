import { PAST, TONE, WHO } from '../lib.js';
// The pane shows the you of a moment ago in cold silver. The you of now is only a fine warm outline over it, and fainter outlines join the two.
export default { id: 'twoseconds', name: 'Two seconds ago', blurb: 'A window into the you before this one; now is only an outline', needs: ['history', 'person'], common: TONE + PAST + WHO.glsl, uniforms: WHO.uniforms, frame: WHO.frame,
  params: { ago: { label: 'Seconds', min: 0.2, max: 3, value: 2, twist: true } },
  passes: [WHO.pass,
    // the outline of now, softened so the line stays one clean stroke
    ...[['nowH', 'texture(person,uv+vec2(float(i)*2.4*px.x,0.)).r'], ['now', 'texture(pass_nowH,uv+vec2(0.,float(i)*2.4*px.y)).r']].map(([name, s]) => ({ name, scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ float s=0.,w=0.; for(int i=-5;i<=5;i++){ float k=exp(-float(i*i)/9.); s+=k*${s}; w+=k; } return vec4(s/w); }` })),
    { frag: `vec4 effect(vec2 uv){ float d=-quadSDF(uv); if(d<-4.) return vec4(0.,0.,0.,1.); vec3 c=lift(past(uv,u_ago)*.6+past(uv,u_ago+.07)*.25+past(uv,u_ago+.14)*.15); float l=luma(c), b=0.; for(int i=0;i<12;i++){ float a=float(i)*2.4, r=9.+float(i)*4.; b+=lift(luma(histAt(uv+vec2(cos(a),sin(a))*r*px,u_ago).rgb)); } b/=12.;
      l=smoothstep(.02,1.02,l); float was=who(uv,u_ago).x; float h=smoothstep(.45,1.,b); vec3 k=ramp4(l,vec3(.010,.028,.055),vec3(.09,.24,.33),vec3(.47,.68,.76),vec3(.91,.98,1.)); k=mix(k,mix(vec3(l),c,.6),.10); k=1.-(1.-k)*(1.-h*vec3(.16,.24,.28)); k*=mix(.42,1.,was); k=mix(vec3(.012,.035,.06),k,.62+.38*smoothstep(0.,48.,d));
      // steps between then and now
      float steps=0.; for(int i=1;i<4;i++){ float f=float(i)/4.; vec2 e=px*2.; float g=u_ago*(1.-f); float m=whoTile(uv,min(g*16.,whoCount-1.)); vec2 gr=vec2(whoTile(uv+vec2(e.x,0.),min(g*16.,whoCount-1.))-whoTile(uv-vec2(e.x,0.),min(g*16.,whoCount-1.)),whoTile(uv+vec2(0.,e.y),min(g*16.,whoCount-1.))-whoTile(uv-vec2(0.,e.y),min(g*16.,whoCount-1.)))/4.; float D=abs(m-.5)/max(length(gr),.012); steps+=smoothstep(1.6,.2,D)*(.10+.16*f); }
      vec2 e=px*1.5; float m=texture(pass_now,uv).r; vec2 g=vec2(texture(pass_now,uv+vec2(e.x,0.)).r-texture(pass_now,uv-vec2(e.x,0.)).r,texture(pass_now,uv+vec2(0.,e.y)).r-texture(pass_now,uv-vec2(0.,e.y)).r)/3.; float D=abs(m-.5)/max(length(g),.006); float line=smoothstep(2.1,.7,D), halo=exp(-D/9.)*smoothstep(.0,.2,m)*smoothstep(1.,.8,m);
      const vec3 NOW=vec3(1.,.80,.52); k=mix(k,NOW,line*.92); k+=NOW*(halo*.17+steps*.55); return vec4(sat(k),1.); }` }] };
