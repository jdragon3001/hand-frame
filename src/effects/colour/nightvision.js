import { soft, TONE } from '../lib.js';
export default { id: 'nightvision', name: 'Night vision', blurb: 'Phosphor green through a tube', common: TONE,
  params: { gain: { label: 'Gain', min: 0, max: 1, value: 0.55, twist: true, music: 0.3 }, noise: { label: 'Tube noise', min: 0, max: 1, value: 0.45 }, tone: { label: 'Phosphor', type: 'choice', options: ['Green', 'White', 'Amber'], value: 'Green' } },
  passes: [...soft(22, 'glow', 0.25), { frag: `vec4 effect(vec2 uv){ float d=1.6; vec2 e=px*d; float l=lum(uv)*.4+(lum(uv+e)+lum(uv-e)+lum(uv+vec2(e.x,-e.y))+lum(uv+vec2(-e.x,e.y)))*.15; float b=luma(texture(pass_glow,uv).rgb);
    float g=.7+u_gain*2.6; l=1.-exp(-l*g); l=pow(l,1.15)*1.05; l+=pow(sat(1.-exp(-b*g*1.1)),2.)*.42;
    vec2 c=floor(uv/px/2.2); float n=hash21(c+floor(time*30.)*31.); float sp=pow(n,14.)*1.6; l+=((n-.5)*.34*(1.2-l)+sp*.35)*u_noise; vec2 h=uv/px/5.; h.x+=mod(floor(h.y),2.)*.5; l*=.94+.06*smoothstep(.5,.2,length(fract(h)-.5));
    l*=1.-.08*sin(uv.y/px.y*1.4)*u_noise; vec2 p=paneUV(uv)-.5; float inside=step(max(abs(p.x),abs(p.y)),1.5); l*=1.-.45*inside*smoothstep(.35,.75,length(p));
    vec3 dark=u_tone<.5?vec3(.01,.07,.03):u_tone<1.5?vec3(.03,.06,.08):vec3(.09,.035,.0), mid_=u_tone<.5?vec3(.16,.82,.3):u_tone<1.5?vec3(.52,.78,.9):vec3(1.,.56,.1), top=u_tone<.5?vec3(.85,1.,.82):u_tone<1.5?vec3(.97,1.,1.):vec3(1.,.93,.7);
    return vec4(l<.62?mix(dark,mid_,l/.62):mix(mid_,top,sat((l-.62)/.38)),1.); }` }] };
