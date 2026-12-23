// A camcorder memory, not a damaged tape: warm, a little soft, real blacks, light that blooms, and the date burnt into the corner.
import { TONE } from '../lib.js';
// The camcorder's own 5x7 letters, one row per number, top first
const FONT = { 0: [14, 17, 17, 17, 17, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 6, 8, 16, 31], 3: [14, 17, 1, 6, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [14, 16, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 4, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 1, 14], ':': [0, 4, 4, 0, 4, 4, 0],
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], J: [7, 2, 2, 2, 2, 18, 12], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 25, 21, 19, 19, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], S: [14, 17, 16, 14, 1, 17, 14], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], Y: [17, 17, 10, 4, 4, 4, 4] };
const KEYS = Object.keys(FONT), COLS = 12;
const font = () => { const c = document.createElement('canvas'); c.width = KEYS.length * 5; c.height = 7; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, 7); g.fillStyle = '#fff'; KEYS.forEach((k, i) => FONT[k].forEach((r, y) => { for (let x = 0; x < 5; x++) if (r & (16 >> x)) g.fillRect(i * 5 + x, y, 1, 1); })); c.mips = false; return c; };
// today, in 1996. Bottom line first, each pushed to the right
const stampText = (n = new Date()) => { const h = n.getHours(), a = `${'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[n.getMonth()]} ${n.getDate()} 1996`, b = `${h < 12 ? 'AM' : 'PM'} ${h % 12 || 12}:${String(n.getMinutes()).padStart(2, '0')}`; return [a, b].flatMap((s) => [...s.padStart(COLS)].map((ch) => KEYS.indexOf(ch))); };

// Where the letters go: the pane can be any four-sided shape, so walk in from the foot (or the top) until a line is wide enough. Units: 1/1080 of the stage height, along the hands.
function layout(u) {
  const c = Math.cos(-u.paneAngle), s = Math.sin(-u.paneAngle), q = [0, 1, 2, 3].map((i) => { const x = (u.quad[i * 2] - u.paneCenter[0]) * u.aspect * 1080, y = (u.quad[i * 2 + 1] - u.paneCenter[1]) * 1080; return [c * x - s * y, s * x + c * y]; });
  const lo = Math.min(...q.map((p) => p[1])), hi = Math.max(...q.map((p) => p[1])), area = Math.abs(q.reduce((a, p, i) => { const n = q[(i + 1) % 4]; return a + p[0] * n[1] - n[0] * p[1]; }, 0)) / 2, S = Math.sqrt(area);
  const span = (y) => { let a = 1e9, b = -1e9; q.forEach((p, i) => { const n = q[(i + 1) % 4]; if ((p[1] - y) * (n[1] - y) < 0) { const x = p[0] + (n[0] - p[0]) * (y - p[1]) / (n[1] - p[1]); a = Math.min(a, x); b = Math.max(b, x); } }); return [a, b]; };
  const cell = Math.min(5.5, Math.max(1.9, S / 185)), m = Math.max(cell * 6, S * 0.045), W = COLS * 6 * cell, H = 17 * cell; let stamp = [0, 0], rec = [0, 0, 0];
  for (let y = lo + m; y + H < lo + (hi - lo) * 0.62 && H < (hi - lo) * 0.22; y += 4) { const a = span(y), b = span(y + H), l = Math.max(a[0], b[0]), r = Math.min(a[1], b[1]); if (r - l > W + 2 * m) { stamp = [r - m - W, y]; break; } }
  for (let y = hi - m - 7 * cell; y > lo + (hi - lo) * 0.6; y -= 4) { const a = span(y), b = span(y + 7 * cell), l = Math.max(a[0], b[0]), r = Math.min(a[1], b[1]); if (r - l > 62 * cell + 2 * m) { rec = [l + m, y, r - m]; break; } }
  const w = (i, j) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]); return { whole: u.quad[0] === 0 && u.quad[1] === 0 && u.paneInv[0] === 1 ? 1 : 0, hud: [cell, S], stampAt: stamp, recAt: rec, boxy: Math.min(1, Math.max(0, (Math.min(w(3, 2) / (w(0, 1) + 1), w(0, 1) / (w(3, 2) + 1)) - 0.25) * 3)) };
}

export default { id: 'homevideo', name: 'Home video', blurb: 'Someone you miss, filmed on a camcorder in 1996', mips: true,
  params: {
    years: { label: 'Years gone by', min: 0, max: 1, value: 0.25, twist: true }, warm: { label: 'Cold to warm', min: 0, max: 1, value: 0.8 },
    linger: { label: 'Linger', min: 0, max: 1, value: 0.5 }, glow: { label: 'Glow', min: 0, max: 1, value: 0.5, music: 0.35 },
    date: { label: 'Date', type: 'choice', options: ['Off', 'On'], value: 'On' },
  },
  textures: { font }, uniforms: [`float txt[${COLS * 2}]`, 'vec2 hud', 'vec2 stampAt', 'vec3 recAt', 'float boxy', 'float whole'],
  frame({ dt, state: s, values: v }) { if (!s.text || (s.age = (s.age || 0) + dt) > 1) { s.text = stampText(); s.age = 0; } return { txt: s.text, ...layout(v) }; },
  common: TONE + `
vec3 yiq(vec3 c){return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(.596,-.274,-.322)),dot(c,vec3(.211,-.523,.312)));}
vec3 unyiq(vec3 y){return vec3(y.x+.956*y.y+.621*y.z,y.x-.272*y.y-.647*y.z,y.x-1.106*y.y+1.703*y.z);}
// 0..1 over the picture: the pane, or the whole screen when it dresses the room (whole)
vec2 sheet(vec2 uv){ return whole>.5?uv:paneUV(uv); }
float glyph(vec2 q,int k){ if(k<0||q.x<0.||q.y<0.||q.x>=5.||q.y>=7.) return 0.; return texelFetch(font,ivec2(k*5+int(q.x),int(q.y)),0).r; }
// everything the camcorder writes: the date, REC with its dot, the battery
float marks(vec2 p){ float C=hud.x, o=0.; vec2 g=(p-stampAt)/C;
  if(stampAt.x!=0.&&g.x>=0.&&g.y>=0.&&g.x<${COLS * 6}.&&g.y<20.){ ivec2 c=ivec2(g/vec2(6.,10.)); o=glyph(mod(g,vec2(6.,10.)),int(txt[c.y*${COLS}+c.x])); }
  if(recAt.z!=0.){ g=(p-recAt.xy)/C; if(g.x>=9.&&g.x<27.){ float i=floor((g.x-9.)/6.); o=max(o,glyph(vec2(mod(g.x-9.,6.),g.y),i<1.?${KEYS.indexOf('R')}:i<2.?${KEYS.indexOf('E')}:${KEYS.indexOf('C')})); }
    vec2 b=(p-vec2(recAt.z,recAt.y))/C+vec2(18.,0.); if(b.x>0.&&b.x<18.&&b.y>0.&&b.y<7.){ bool body=b.x<16., edge=b.x<1.||b.x>15.||b.y<1.||b.y>6.; float bar=mod(b.x-2.,4.); o=max(o,body?(edge?1.:(b.y>2.&&b.y<5.&&b.x>2.&&b.x<10.&&bar<3.)?1.:0.):(b.y>2.&&b.y<5.?1.:0.)); } }
  return o; }`,
  passes: [
    // the camera sets its own exposure on the middle of the pane; moving light lags a little, never enough to lose a hand
    { name: 'shot', scale: 0.5, format: 'rgba16f', persist: true, mips: true, frag: `vec4 effect(vec2 uv){ float avg=luma(textureLod(src,vec2(.5),20.).rgb)*.4+luma(textureLod(src,paneCenter,7.).rgb)*.6; float ex=clamp(.40/max(avg,.03),.75,3.4); vec3 all=textureLod(src,vec2(.5),20.).rgb+.01; vec3 c=texture(src,uv).rgb*ex*mix(vec3(1.),clamp(luma(all)/all,.6,1.7),.42); // half of a white balance, so a blue or green room still ends up warm
      c=1.-exp(-c*1.35); c=c*1.22-.035; c=mix(c,c*c*(3.-2.*c),.55); c=max(c,0.);
      return vec4(frame==0?c:mix(texture(pass_shot,uv).rgb,c,1.-exp(-dt*mix(90.,13.,u_linger))),1.); }` },
    { frag: `vec4 effect(vec2 uv){ float yr=u_years, l2=log2(max(px.y*float(textureSize(pass_shot,0).y),.5)); vec2 u=uv;
      float focus=smoothstep(.70,.86,vnoise(vec2(time*.27,5.)))*.8+yr*.7; // now and then the lens hunts
      float Y=0.,W=0.; for(int i=-2;i<=2;i++){ float k=exp(-float(i*i)/2.6); Y+=k*yiq(textureLod(pass_shot,u+vec2(px.x*float(i)*1.7,0.),focus+l2).rgb).x; W+=k; } Y/=W;
      float side=yiq(textureLod(pass_shot,u-vec2(px.x*7.,0.),1.+l2).rgb).x; Y+=(Y-side)*.16;
      vec2 C=vec2(0); for(int i=0;i<4;i++) C+=yiq(textureLod(pass_shot,u-vec2(px.x*(float(i)*6.-5.),-px.y*2.),2.6+l2).rgb).yz*.25; // colour is softer than light and runs a little to the right
      C*=mix(1.18,.30,yr)*mix(.80,1.,u_warm); vec3 c=max(unyiq(vec3(Y,C)),0.);
      vec3 lamp=mix(vec3(.84,.97,1.16),vec3(1.13,.985,.83),u_warm); c*=mix(lamp,mix(vec3(.92,.98,1.05),vec3(1.12,.97,.72),u_warm),yr);
      vec3 far=(textureLod(pass_shot,u+px*vec2(16.,11.),4.2+l2).rgb+textureLod(pass_shot,u+px*vec2(-16.,11.),4.2+l2).rgb+textureLod(pass_shot,u+px*vec2(0.,-18.),4.2+l2).rgb)/3.; float hot=smoothstep(.45,1.,luma(far));
      vec3 tint=mix(vec3(.62,.82,1.),vec3(1.,.70,.38),u_warm); c=1.-(1.-sat(c))*(1.-tint*hot*(.16+.42*u_glow)*(1.+.5*yr)); // highlights blow out warm
      float sun=smoothstep(.80,.0,length(sheet(uv)-vec2(.98+.08*sin(time*.23),.98))); c=1.-(1.-c)*(1.-tint*sun*(.20+.18*yr)*u_warm);
      c=mix(c,vec3(1.,.975,.90)*luma(c)*1.05,smoothstep(.80,1.,luma(c))*.6); c+=(vnoise(uv/px/vec2(2.6,1.9)+floor(time*18.)*vec2(17.,31.))-.5)*.028;
      vec2 q=(sheet(uv)-.5)*2.; vec2 a=vec2(max(paneAspect,.4),1.); vec2 k=abs(q)*a-a+.20; float box=length(max(k,0.))+min(max(k.x,k.y),0.)-.20; float far_=dot(q,q); c*=1.-.30*smoothstep(.5,2.,far_); c*=mix(1.,smoothstep(.012,-.035,box),boxy);
      if(u_date>.5){ vec2 p=rot(-paneAngle)*(sq(uv)-sq(paneCenter))*1080.; float S=hud.x, on=marks(p), sh=marks(p+vec2(-.7,.7)*S); c*=1.-.62*sh; c=mix(c,vec3(.97,.965,.90),on*.94);
        if(recAt.z!=0.){ float d=length(p-recAt.xy-vec2(3.2,3.5)*S)/S; float blink=smoothstep(-.2,.2,sin(time*PI)); c=mix(c,vec3(.93,.07,.05),smoothstep(3.3,2.8,d)*blink); c+=vec3(.5,.03,.02)*exp(-d*d*.09)*blink*.5; } }
      return vec4(sat(c),1.); }` },
  ] };
