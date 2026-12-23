// The reference look: the camera as false-colour contour bands with bright edge lines and a little sensor grit.
export default {
  id: 'contour', name: 'Contour', blurb: 'Neon false-colour bands that crawl over your face',
  mips: true,
  params: {
    hue: { label: 'Colour', min: 0, max: 1, value: 0.12, twist: true, wrap: true },
    bands: { label: 'Bands', min: 3, max: 14, value: 6, step: 1 },
    grit: { label: 'Grit', min: 0, max: 1, value: 0.35, music: 0.3 },
  },
  frag: `
vec3 ramp(float k){ float h=hash11(floor(k*u_bands)+3.); return hsv(u_hue+k*1.15+h*.18,.82,.35+.65*fract(k*u_bands*.5+.35)); }
vec4 effect(vec2 uv){
  float n=(hash21(floor(uv/px/1.6)+floor(time*12.))-.5)*u_grit*.13;
  float l=luma(srcBlur(uv,5.).rgb); l=sat(pow(l,.75)*1.15)+n;
  float k=fract(l+time*.03); vec3 c=ramp(floor(k*u_bands)/u_bands);
  float f=l*u_bands; float w=fwidth(f)*1.2; float line=1.-smoothstep(0.,w+.02,abs(fract(f+.5)-.5));
  c=mix(c,ramp(fract(k+.45)),line*.75); return vec4(c,1.);
}`,
};
