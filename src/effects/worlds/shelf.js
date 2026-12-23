// The room for the relief map: a sunlit pink wall, a honey-coloured shelf and two plants, all behind you. Room only.
import { TONE } from '../lib.js';
const plant = () => { // small on purpose: stretched, it is out of focus like the photo
  const c = document.createElement('canvas'); c.width = 150; c.height = 300; const g = c.getContext('2d'); g.filter = 'blur(2.6px)'; let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  const leaf = (x, y, a, len, w, tone) => { g.save(); g.translate(x, y); g.rotate(a); const s = g.createLinearGradient(-w, 0, w, 0); s.addColorStop(0, `rgb(${tone * 0.42},${tone * 0.78},${tone * 0.36})`); s.addColorStop(0.5, `rgb(${tone * 0.7},${tone * 1.12},${tone * 0.5})`); s.addColorStop(0.52, `rgb(${tone * 0.3},${tone * 0.56},${tone * 0.28})`); s.addColorStop(1, `rgb(${tone * 0.42},${tone * 0.72},${tone * 0.36})`); g.fillStyle = s; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -len * 0.3, w * 0.9, -len * 0.7, 0, -len); g.bezierCurveTo(-w * 0.9, -len * 0.7, -w, -len * 0.3, 0, 0); g.fill(); g.restore(); };
  for (let i = 0; i < 46; i++) { const f = i / 46, y = 40 + ((i * 37) % 46) / 46 * 165, s = i % 2 ? 1 : -1; leaf(75 + (rnd() - 0.5) * 22, y + 26, s * (0.35 + rnd() * 0.95), 48 + rnd() * 24, 9 + rnd() * 4, 55 + f * 105); }
  const p = g.createLinearGradient(28, 0, 122, 0); p.addColorStop(0, '#8e1c2b'); p.addColorStop(0.35, '#a32534'); p.addColorStop(1, '#430a14'); g.fillStyle = p; g.beginPath(); g.moveTo(36, 226); g.lineTo(114, 226); g.lineTo(103, 298); g.lineTo(47, 298); g.fill(); g.fillRect(30, 214, 90, 16); return c;
};
export default {
  id: 'shelf', name: 'Sunny shelf', blurb: 'A pink wall, a wooden shelf and two plants, for the room outside', hidden: true, needs: ['person'], mips: true, textures: { plant },
  params: { wall: { label: 'Wall', type: 'color', value: '#d39a90' } },
  frag: TONE + `
vec4 pot(vec2 p){ p.x+=sin(time*.7+p.x)*.012*p.y*p.y*3.; vec2 t=p/vec2(.47,.94)+vec2(.5,0.); if(t.x<0.||t.x>1.||t.y<0.||t.y>1.) return vec4(0); return texture(plant,t); }
vec4 effect(vec2 uv){ vec2 q=sq(uv); float top=.17; float room=lift(luma(srcBlur(uv,46.).rgb)); // the real room stays as a soft shade on the wall
  vec2 w=rot(-.42)*q; float ray=smoothstep(.0,.16,sin(w.x*3.1+.5+sin(time*.13)*.35))*smoothstep(.1,.9,uv.y); float lv=vnoise(w*vec2(7.,4.)+vec2(sin(time*.5)*.25,time*.05)); ray*=smoothstep(.30,.62,lv);
  vec3 c=u_wall*(.68+.28*room)*(.84+.2*uv.y)+vec3(.27,.19,.13)*ray*.62;
  float sy=uv.y/top; float grain=vnoise(vec2(q.x*2.2,uv.y*70.+vnoise(q*vec2(1.4,9.))*3.)); vec3 wood=mix(vec3(.50,.235,.085),vec3(.86,.53,.25),sat(.22+.5*grain+.35*smoothstep(.45,.95,sy))); wood*=mix(.62,1.,smoothstep(.30,.36,sy)); wood+=vec3(.25,.15,.06)*smoothstep(.75,.2,abs(uv.x-.82)*3.);
  c*=1.-.35*smoothstep(.05,0.,uv.y-top); c=mix(c,wood,smoothstep(top+.004,top-.004,uv.y));
  float x0=.10; vec4 a=pot(vec2(q.x-x0,uv.y-.10)),b=pot(vec2(aspect-x0-q.x,uv.y-.10)); vec2 f=vec2(min(q.x,aspect-q.x)-x0,uv.y-.105)/vec2(.17,.022); c*=1.-.55*exp(-dot(f,f)); c=mix(c,a.rgb*vec3(.92,.86,.88),a.a); c=mix(c,b.rgb*vec3(.74,.68,.70),b.a);
  vec3 you=lift(texture(src,uv).rgb); float y=luma(you); you=mix(vec3(y),you,.72)*vec3(1.10,.97,.87)*.88+vec3(.03,.012,.006); c=mix(c,you,smoothstep(.35,.7,texture(person,uv).r));
  return vec4(sat(c),1.); }`,
};
