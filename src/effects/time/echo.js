import { PAST, TONE } from '../lib.js';
// The person's outline over the last 3 seconds: 48 small masks in one sheet (8 x 6), 16 a second. Shared with Rewind and Slit scan.
// Use: passes [WHO.pass, ...], common: WHO.glsl, uniforms: WHO.uniforms, frame: WHO.frame, needs person. GLSL: who(uv, secondsAgo).x = 1 inside the person
export const WHO = {
  uniforms: ['float whoSlot', 'float whoFrac', 'float whoCount', 'float whoNew'],
  pass: { name: 'who', size: [1920, 810], format: 'rgba8', persist: true, frag: `vec4 effect(vec2 uv){ ivec2 q=ivec2(gl_FragCoord.xy), t=q/ivec2(240,135); float k=mod(whoSlot-float(t.y*8+t.x)+48.,48.); if(k>=whoNew) return texelFetch(pass_who,q,0); return vec4(texture(person,(vec2(q-t*ivec2(240,135))+.5)/vec2(240.,135.)).r); }` },
  glsl: `float whoTile(vec2 u,float b){ float s=mod(whoSlot-b+48.,48.); vec2 t=vec2(mod(s,8.),floor(s/8.)); vec2 e=.5/vec2(240.,135.); return texture(pass_who,(t+clamp(u,e,1.-e))/vec2(8.,6.)).r; }
vec3 whoCut(float m){ return vec3(smoothstep(.38,.62,m),smoothstep(.22,.48,m)*smoothstep(.88,.55,m),smoothstep(.02,.5,m)); }
// x: inside, y: outline, z: soft shadow. Each stored mask is cut first and then faded into the next, so nothing pulses between two of them
vec3 who(vec2 u,float ago){ float f=max(whoFrac/16.,1e-3), top=max(whoCount-1.,0.); float b=ago<f?ago/f:1.+(ago-f)*16.; b=clamp(b,0.,top); float i=floor(b); return mix(whoCut(whoTile(u,i)),whoCut(whoTile(u,min(i+1.,top))),b-i); }`,
  frame({ now, state }) { const t = now * 16, n = Math.floor(t), step = state.whoAt == null ? 1 : Math.max(0, n - state.whoAt); state.whoAt = n; state.whoN = Math.min(47, (state.whoN || 0) + step); return { whoSlot: ((n % 48) + 48) % 48, whoFrac: t - n, whoCount: state.whoN, whoNew: Math.min(48, Math.max(1, step + 1)) }; },
};
export default { id: 'echo', name: 'Echo', blurb: 'Seven of you, one colour each', needs: ['history', 'person'], common: TONE + PAST + WHO.glsl, uniforms: WHO.uniforms, frame: WHO.frame,
  params: { gap: { label: 'Gap', min: 0.08, max: 0.42, value: 0.24, twist: true, music: 0.12 } },
  passes: [WHO.pass, { frag: `vec3 hue(int i){ return i==1?vec3(1.,.16,.20):i==2?vec3(1.,.47,.05):i==3?vec3(1.,.83,.10):i==4?vec3(.10,.86,.42):i==5?vec3(.05,.80,1.):i==6?vec3(.16,.30,1.):vec3(.72,.20,1.); }
vec4 effect(vec2 uv){ vec3 c=vec3(.012,.012,.03)+vec3(.05,.055,.10)*lift(lum(uv)); vec2 o=vec2(paneCenter.x,paneCenter.y-.22);
  for(int i=7;i>=1;i--){ float k=float(i), a=k*u_gap; vec2 u=o+(uv-o)/(1.+k*(.040+.006*sin(time*1.3-k*.7))); vec3 m=who(u,a); float s=m.x; c*=1.-.55*m.z; if(s<.003) continue;
    float l=lift(luma(histAt(u,a).rgb)); vec3 h=hue(i); vec3 q=h*(.30+.80*l)+vec3(.35)*pow(l,5.); q=mix(q,h*1.12+.1,m.y*.8); c=mix(c,q,s); }
  float m=texture(person,uv).r; c*=1.-.6*smoothstep(.02,.5,m); vec3 n=lift(texture(src,uv).rgb); float l=luma(n); n=mix(vec3(l),n,.55); n=mix(n,n*n*(3.-2.*n),.6); c=mix(c,n,smoothstep(.4,.65,m)); return vec4(sat(c),1.); }` }] };
