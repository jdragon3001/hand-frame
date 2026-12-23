// The reference look: false-colour contour bands, bright lines crawling along their edges, fine sensor grit inside each band.
import { soft, TONE } from '../lib.js';
export default {
  id: 'contour', name: 'Contour', blurb: 'Neon false-colour bands that crawl over your face', common: TONE + `
vec3 pal(float i){ float h=u_hue+i*.381966; float v=hash11(i*7.3+1.); return hsv(h,.62+.33*v,.58+.42*hash11(i*3.1+4.)); }`,
  params: { hue: { label: 'Colour', min: 0, max: 1, value: 0.08, twist: true, wrap: true }, bands: { label: 'Bands', min: 3, max: 14, value: 6, step: 1 }, grit: { label: 'Grit', min: 0, max: 1, value: 0.45, music: 0.4 }, crawl: { label: 'Crawl', min: 0, max: 1, value: 0.35 } },
  passes: [...soft(7), { frag: `vec4 effect(vec2 uv){
    vec3 s=texture(pass_soft,uv).rgb; float l=lift(luma(s)); float f=l*u_bands+time*u_crawl*.35; float g=length(vec2(dFdx(l),dFdy(l)))*u_bands;
    float i=floor(f), x=fract(f); float aa=max(fwidth(f)*.75,.002);
    vec3 c=mix(pal(i-1.),pal(i),smoothstep(0.,aa*2.,x)); c*=.72+.42*x;
    float chroma=dot(s,vec3(1.,-.6,-.4))*2.; c=mix(c,c.gbr,sat(chroma)*.35);
    float edge=min(x,1.-x)/aa; float line=smoothstep(2.6,.6,edge); vec3 lc=pal(i+3.)+.25; c=mix(c,min(lc*1.25,1.),line*.9);
    float n=hash21(floor(uv/px/1.5)+floor(time*15.)*17.)-.5; c+=n*u_grit*.38*(.35+.65*(1.-x)); 
    float detail=luma(texture(src,uv).rgb)-luma(s); c*=1.+clamp(detail*3.5,-.35,.35); return vec4(sat(c),1.); }` }],
};
