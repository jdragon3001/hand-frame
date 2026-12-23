import { soft, TONE } from '../lib.js';
import { meter } from '../lib.js';
export default { id: 'nightvision', name: 'Night vision', blurb: 'Caught in the dark through a green tube', needs: ['person'], common: TONE,
  params: { gain: { label: 'Gain', min: 0, max: 1, value: 0.5, twist: true, music: 0.3 }, noise: { label: 'Tube noise', min: 0, max: 1, value: 0.45 }, tone: { label: 'Phosphor', type: 'choice', options: ['Green', 'White', 'Amber'], value: 'Green' } },
  passes: [meter, ...soft(5), { name: 'hot', scale: 0.25, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ float k=texture(pass_meter,vec2(.5)).g; float l=luma(texture(pass_soft,uv).rgb)/k; return vec4(smoothstep(1.05,1.9,l)*texture(person,uv).r); }` },
    { name: 'gH', scale: 0.25, format: 'rgba16f', frag: `vec4 effect(vec2 uv){float s=0.,w=0.;for(int i=-8;i<=8;i++){float k=exp(-float(i*i)/20.);s+=k*texture(pass_hot,uv+vec2(float(i)*px.x*8.,0.)).r;w+=k;}return vec4(s/w);}` },
    { name: 'glow', scale: 0.25, format: 'rgba16f', frag: `vec4 effect(vec2 uv){float s=0.,w=0.;for(int i=-8;i<=8;i++){float k=exp(-float(i*i)/20.);s+=k*texture(pass_gH,uv+vec2(0.,float(i)*px.y*8.)).r;w+=k;}return vec4(s/w);}` },
    { frag: `vec4 effect(vec2 uv){ vec3 m=texture(pass_meter,vec2(.5)).rgb; float raw=lum(uv), sf=luma(texture(pass_soft,uv).rgb); float p=smoothstep(.3,.7,texture(person,uv).r); vec2 q=(paneUV(uv)-.5)*vec2(paneAspect,1.); float r=length(q);
      float l=(sf+(raw-sf)*1.5)/m.g; float body=pow(l/(l+.62)*1.18,2.6)*1.4; float room=pow(sat(raw/(m.b*3.2)),2.)*.2; float beam=exp(-r*r*2.6); float g=.55+u_gain*.9; float v=mix(room*(.4+beam),body*(.45+.75*beam),p)*g;
      float shine=smoothstep(.12,.4,(raw-sf)/m.g)*p; v+=shine*.8+texture(pass_glow,uv).r*.55*g; vec2 c=floor(uv/px/1.6); float n=hash21(c+floor(time*24.)*31.); v+=((n-.5)*.05+pow(n,60.)*.35)*u_noise; v*=1.-.05*sin(uv.y/px.y*1.5);
      float rad=max(.56,paneAspect*.36); v*=smoothstep(rad,rad-.16,r); vec3 dark=u_tone<.5?vec3(.0,.012,.006):u_tone<1.5?vec3(.004,.01,.014):vec3(.014,.005,.0), mid_=u_tone<.5?vec3(.05,.72,.2):u_tone<1.5?vec3(.42,.68,.82):vec3(1.,.48,.06), top=u_tone<.5?vec3(.86,1.,.8):u_tone<1.5?vec3(.97,1.,1.):vec3(1.,.93,.7);
      if(v>.6) v=.6+.5*(1.-exp(-(v-.6)*1.7)); vec3 o=v<.6?mix(dark,mid_,v/.6):mix(mid_,top,sat((v-.6)/.5)); o+=mid_*.10*smoothstep(.014,.0,abs(r-rad+.02))*step(r,rad); return vec4(o,1.); }` }] };
