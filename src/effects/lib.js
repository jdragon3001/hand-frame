// Shared steps for effects. SOFT: a smooth 16-bit copy of src, `r` reference pixels wide, so thresholds do not crawl with camera noise.
export const soft = (r = 6, name = 'soft', scale = 0.5) => [
  { name: name + 'H', scale, format: 'rgba16f', frag: `vec4 effect(vec2 uv){vec4 s=vec4(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);s+=k*texture(src,uv+vec2(float(i)*px.x*${(r / 3).toFixed(3)},0.));w+=k;}return s/w;}` },
  { name, scale, format: 'rgba16f', frag: `vec4 effect(vec2 uv){vec4 s=vec4(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);s+=k*texture(pass_${name}H,uv+vec2(0.,float(i)*px.y*${(r / 3).toFixed(3)}));w+=k;}return s/w;}` },
];
// Smoothed structure tensor: the direction strokes should follow. xy = unit direction along edges, z = how strong (0..1)
export const tensor = (r = 8) => [
  { name: 'st0', scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){vec2 g=sobel(uv,2.);return vec4(g.x*g.x,g.y*g.y,g.x*g.y,1.);}` },
  { name: 'st1', scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){vec4 s=vec4(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);s+=k*texture(pass_st0,uv+vec2(float(i)*px.x*${(r / 3).toFixed(3)},0.));w+=k;}return s/w;}` },
  { name: 'dir', scale: 0.5, format: 'rgba16f', frag: `vec4 effect(vec2 uv){vec4 s=vec4(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);s+=k*texture(pass_st1,uv+vec2(0.,float(i)*px.y*${(r / 3).toFixed(3)}));w+=k;}s/=w;
    float d=sqrt(max((s.x-s.y)*(s.x-s.y)+4.*s.z*s.z,0.)),l=.5*(s.x+s.y+d);vec2 v=vec2(l-s.y,s.z);if(dot(v,v)<1e-12)v=vec2(s.z,l-s.x);v=dot(v,v)>1e-12?normalize(v):vec2(1,0);return vec4(-v.y,v.x,d/max(s.x+s.y,1e-6),sqrt(l));}` },
];
// Lifts a dim webcam picture to a useful tone. Use on luma (0..1) or colour.
export const TONE = `float lift(float l){l=max(l,0.);return sat(1.-exp(-l*2.6))*1.08;} vec3 lift(vec3 c){float l=luma(c);return sat(c*(lift(l)/max(l,1e-3)));}
vec3 ramp4(float t,vec3 a,vec3 b,vec3 c,vec3 d){t=sat(t)*3.;return t<1.?mix(a,b,t):t<2.?mix(b,c,t-1.):mix(c,d,t-2.);}`;
// Camera as it was "ago" seconds back, blended between stored frames
export const PAST = `vec3 past(vec2 u,float ago){ float b=max((ago-histAge)*30.,0.); float f=fract(b); return mix(histAt(u,ago-f/30.).rgb,histAt(u,ago+(1.-f)/30.).rgb,f); }`;
// Light meter, shared by the colour effects: one pixel, slowly adapting. r: mean light on the person, g: light on bare skin, b: light of the room, a: 1 + how warm the skin colour is here (tells skin from cloth under any lamp).
export const meter = { name: 'meter', size: [1, 1], persist: true, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec3 s=vec3(0.),w=vec3(1e-3); vec2 a=vec2(.0035,.01); for(int y=0;y<14;y++)for(int x=0;x<24;x++){ vec2 u=(vec2(x,y)+.5)/vec2(24.,14.); vec3 c=texture(src,u).rgb; float l=luma(c),p=texture(person,u).r,k=p*smoothstep(.2,.35,(c.r-c.b)/max(c.r,.02))*(l+.02); float q=(c.r-c.b)/max(c.r,.02),z=p*smoothstep(.18,.3,q)*smoothstep(.04,.12,l); a+=vec2(q,1.)*z; s+=l*vec3(p,k,1.-p); w+=vec3(p,k,1.-p); }
  vec3 m=s/w; m.g=mix(max(m.r,.05),m.g,sat(w.g*.4)); vec4 o=texture(pass_meter,vec2(.5)); vec4 n=vec4(m,1.+a.x/a.y); return o.a<.5?n:mix(o,n,.06); }` };
// Bare skin 0..1: warmer than cloth, brighter than hair. m is the meter.
export const SKIN = `float skinAt(vec3 c,vec4 m){ float k=(m.a-1.)*.76; return smoothstep(k-.06,k+.05,(c.r-c.b)/max(c.r,.02))*smoothstep(.07,.27,luma(c)/m.g); }`;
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
