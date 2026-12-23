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
