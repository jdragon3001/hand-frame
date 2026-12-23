import { TONE } from '../lib.js';
const RAMP = ' ..\'`:-~=+*ixcnzoeaXYUO0QKBNMW#%@', EDGE = '|/-\\';
export default { id: 'ascii', name: 'ASCII', blurb: 'You, typed on an old green screen', needs: ['person'], mips: true, common: TONE,
  params: { size: { label: 'Letter size', min: 7, max: 17, value: 10, twist: true }, tone: { label: 'Phosphor', type: 'choice', options: ['Green', 'Amber', 'White'], value: 'Green' }, flick: { label: 'Typing', min: 0, max: 1, value: 0.3, music: 0.6 } },
  textures: { glyphs: () => { const c = new OffscreenCanvas(64 * 36, 96), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 84px Menlo, monospace'; [...(RAMP.padEnd(32, '@').slice(0, 32) + EDGE)].forEach((ch, i) => g.fillText(ch, i * 64 + 32, 50)); return c; } },
  passes: [{ name: 'pm', scale: 0.125, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec2 s=vec2(0); for(int i=0;i<20;i++){ float a=float(i)*2.4,r=sqrt(float(i)+.5)*24.; vec2 u=uv+vec2(cos(a),sin(a))*r*px; float w=texture(person,u).r+.02; s+=vec2(luma(srcBlur(u,16.).rgb),1.)*w; } return vec4(s.x/s.y,0.,0.,1.); }` },
  { frag: `float own(float l,vec2 uv){ float m=texture(pass_pm,uv).r; return mix(lift(l),sat((l/(l+m+.02)-.5)*2.6+.54),.72); }
    vec4 effect(vec2 uv){ vec2 cell=px*vec2(u_size*.62,u_size); vec2 id=floor(uv/cell), f=fract(uv/cell); vec2 c=(id+.5)*cell; float lod=log2(max(u_size*.75*px.y*float(textureSize(src,0).y),1.));
    float l=luma(textureLod(src,c,lod).rgb), near=luma(srcBlur(c,45.).rgb); float p=smoothstep(.35,.65,texture(person,c).r);
    float t=own(l,c)+(l-near)/(near+.05)*.45; t=smoothstep(.13,.90,t); t=mix(t*.16,t,p); // the room is only a whisper of dots
    float line=fract(time*.11)*1.15; float y=1.-c.y; float fresh=exp(-max(line-y,0.)*14.)*step(y,line); // the row being typed glows
    float n=hash21(id+floor(time*3.+hash21(id)*3.)*7.); float idx=floor(sat(t)*31.); vec2 g=sobel(c,u_size*.5); if(p>.5&&length(g)>.2+.12*t&&t>.12&&t<.7){ float a=mod(atan(g.y,g.x)+PI/8.,PI); idx=32.+floor(a/PI*4.); } if(n>1.-.02*u_flick-.05*fresh) idx=floor(hash21(id*3.+floor(time*3.))*31.);
    vec2 gu=vec2((idx+clamp(f.x,.02,.98))/36.,f.y); float on=textureGrad(glyphs,gu,dFdx(uv)/cell/vec2(36.,1.),dFdy(uv)/cell/vec2(36.,1.)).r; on=smoothstep(.12,.62,on);
    vec3 hue=u_tone<.5?vec3(.16,1.,.36):u_tone<1.5?vec3(1.,.58,.10):vec3(.80,.90,1.); float b=.10+1.05*pow(t,1.25)+fresh*.35*(.2+t); vec3 ink=hue*min(b,1.)+vec3(.75,.55,.7)*smoothstep(.72,1.15,b); return vec4(sat(ink*on+hue*t*t*.07),1.); }` }] };
