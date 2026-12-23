// A family tape that has been watched too often. Three steps: hold the picture (step printing), record it (luma sharp-ish, colour late), play it back faded.
import { TONE } from '../lib.js';
// The camcorder's own 5x7 letters, one row per number, top first
const FONT = { 0: [14, 17, 17, 17, 17, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 6, 8, 16, 31], 3: [14, 17, 1, 6, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [14, 16, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 4, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 1, 14], ':': [0, 4, 4, 0, 4, 4, 0],
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], J: [7, 2, 2, 2, 2, 18, 12], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 25, 21, 19, 19, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], S: [14, 17, 16, 14, 1, 17, 14], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], Y: [17, 17, 10, 4, 4, 4, 4] };
const KEYS = Object.keys(FONT), COLS = 12;
const font = () => { const c = document.createElement('canvas'); c.width = KEYS.length * 5; c.height = 7; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, 7); g.fillStyle = '#fff'; KEYS.forEach((k, i) => FONT[k].forEach((r, y) => { for (let x = 0; x < 5; x++) if (r & (16 >> x)) g.fillRect(i * 5 + x, y, 1, 1); })); c.mips = false; return c; };
// today, in 1996. Bottom line first, each pushed to the right
const stampText = (n = new Date()) => { const h = n.getHours(), a = `${'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[n.getMonth()]} ${n.getDate()} 1996`, b = `${h < 12 ? 'AM' : 'PM'} ${h % 12 || 12}:${String(n.getMinutes()).padStart(2, '0')}`; return [a, b].flatMap((s) => [...s.padStart(COLS)].map((ch) => KEYS.indexOf(ch))); };

export default { id: 'homevideo', name: 'Home video', blurb: 'Someone you miss, on a tape from 1996',
  params: {
    years: { label: 'Years gone by', min: 0, max: 1, value: 0.22, twist: true }, warm: { label: 'Cold to warm', min: 0, max: 1, value: 0.85 },
    linger: { label: 'Linger', min: 0, max: 1, value: 0.6 }, wear: { label: 'Tape wear', min: 0, max: 1, value: 0.4, music: 0.3 },
    date: { label: 'Date', type: 'choice', options: ['Off', 'On'], value: 'Off' },
  },
  textures: { font }, uniforms: [`float txt[${COLS * 2}]`, 'float take'],
  // The held picture changes about 9 times a second, and each new one only half replaces the last: slow, smeared, already leaving
  frame({ dt, state: s, values: v }) { s.wait = (s.wait ?? 0) - dt; const L = v.u_linger; let take = 0; if (s.wait <= 0 || L < 0.02) { take = 1 - 0.62 * L; s.wait = Math.max(0, s.wait + 0.18 * L); } if (!s.text || (s.age = (s.age || 0) + dt) > 1) { s.text = stampText(); s.age = 0; } return { take, txt: s.text }; },
  common: TONE + `
vec3 yiq(vec3 c){return vec3(dot(c,vec3(.299,.587,.114)),dot(c,vec3(.596,-.274,-.322)),dot(c,vec3(.211,-.523,.312)));}
vec3 unyiq(vec3 y){return vec3(y.x+.956*y.y+.621*y.z,y.x-.272*y.y-.647*y.z,y.x-1.106*y.y+1.703*y.z);}
float stamp(vec2 uv){ vec2 g=vec2(${COLS * 6}.-((1.-uv.x)/px.x-84.)/5.5,(uv.y/px.y-80.)/5.5); if(g.x<0.||g.y<0.||g.x>=${COLS * 6}.||g.y>=20.)return 0.;
  ivec2 c=ivec2(g/vec2(6.,10.)),q=ivec2(mod(g,vec2(6.,10.))); int k=int(txt[c.y*${COLS}+c.x]); return k<0||q.x>4||q.y>6?0.:texelFetch(font,ivec2(k*5+q.x,q.y),0).r; }`,
  passes: [
    { name: 'held', scale: 0.5, format: 'rgba16f', persist: true, frag: `vec4 effect(vec2 uv){ vec3 n=lift(texture(src,uv).rgb); return vec4(frame==0?n:mix(texture(pass_held,uv).rgb,n,take),1.); }` },
    { name: 'tape', scale: 0.5, format: 'rgba16f', mips: true, frag: `vec4 effect(vec2 uv){ float ln=floor(uv.y/px.y/2.25), tk=floor(time*30.); vec2 u=uv;
      u.x+=px.x*((vnoise(vec2(ln*.03,time*1.3))-.5)*5.+(hash21(vec2(ln,tk))-.5)*1.3)*(.3+u_wear);
      float at=fract(time*.055)*2.4-.2, cr=smoothstep(.035,.0,abs(uv.y-at))*u_wear; u.x+=cr*px.x*(vnoise(vec2(ln*.3,tk))-.4)*60.; // one crease climbs the picture for 8 s, then leaves it alone for 10
      float hs=smoothstep(26.,8.,uv.y/px.y+vnoise(vec2(time*3.,2.))*5.)*u_date; u.x+=hs*px.x*(30.+45.*vnoise(vec2(ln*.6,tk))); // torn lines at the foot, where the heads change over
      float Y=0.,W=0.; for(int i=-3;i<=3;i++){ float k=exp(-float(i*i)/4.); vec2 s=u+vec2(px.x*float(i)*2.2,0.); float y=yiq(texture(pass_held,s).rgb).x; if(u_date>.5){ y=mix(y,.04,.75*stamp(s+vec2(-4.,4.)*px)); y=mix(y,.98,stamp(s)); } Y+=k*y; W+=k; } Y/=W;
      vec2 C=vec2(0); float w=0.; for(int i=0;i<11;i++){ float k=1.-float(i)/12.; C+=k*yiq(texture(pass_held,u-vec2(px.x*(float(i)*4.6-10.),-px.y*4.)).rgb).yz; w+=k; }
      return vec4(Y,C/w,cr+hs*.6); }` },
    { frag: `vec4 effect(vec2 uv){ float ln=floor(uv.y/px.y/2.25), tk=floor(time*24.), yr=u_years; vec4 t0=texture(pass_tape,uv);
      float hunt=smoothstep(.60,.82,vnoise(vec2(time*.32,5.))); // the lens loses you, then finds you again
      float l2=log2(max(px.y*float(textureSize(pass_tape,0).y),.5)); vec4 t=mix(t0,textureLod(pass_tape,uv,2.6+l2),hunt*.75*(1.-u_date*stamp(uv)));
      vec4 far=(textureLod(pass_tape,uv+px*vec2(14.,10.),4.4+l2)+textureLod(pass_tape,uv+px*vec2(-14.,10.),4.4+l2)+textureLod(pass_tape,uv+px*vec2(0.,-16.),4.4+l2))/3.;
      float Y=t.x+(t.x-texture(pass_tape,uv-vec2(px.x*6.,0.)).x)*.32*(1.-hunt); vec2 C=t.yz;
      float glow=smoothstep(.42,.95,far.x); Y+=glow*(.10+.30*yr); Y=mix(Y,far.x,.05+.20*yr);
      float ae=clamp(.48/max(textureLod(pass_tape,vec2(.5),20.).x,.05),.6,1.15); Y*=ae; C*=ae; // the camcorder sets its own exposure, so a bright room does not burn out
      C=rot((vnoise(vec2(ln*.012,time*.5))-.5)*.35*u_wear)*C; C+=(vec2(vnoise(uv/px/vec2(46.,18.)+tk*3.1),vnoise(uv/px/vec2(46.,18.)-tk*2.3))-.5)*.045*(1.+u_wear);
      C*=mix(1.05,.12,pow(yr,.8))*mix(.40,.66,u_warm);
      Y=mix(Y,.5+(Y-.5)*.55+.12,yr*.85); // the contrast is what goes first
      vec3 c=sat(unyiq(vec3(Y,C))), lo=mix(vec3(.030,.058,.112),vec3(.128,.086,.104),u_warm)*(1.+yr*.9), hi=mix(vec3(.60,.735,.86),vec3(1.06,.955,.79),u_warm); c=lo+c*(hi-lo);
      float sun=smoothstep(.75,.0,length(paneUV(uv)-vec2(1.02+.08*sin(time*.23),.95))); c=1.-(1.-sat(c))*(1.-vec3(1.,.60,.32)*sun*.24*u_warm*u_warm*(1.-u_date)); // late light from one corner
      float n=hash21(vec2(floor(uv.x/px.x/2.6),ln)+tk*vec2(1.7,3.1))-.5; c+=n*(.045+.07*u_wear)*(1.2-Y*.6); c+=t0.w*step(.62,hash21(vec2(floor(uv.x/px.x/11.),ln+tk)))*.28;
      float dr=step(.9992-.0016*u_wear,hash21(vec2(ln,tk*1.3)))*smoothstep(.55,.75,vnoise(vec2(uv.x*7.,ln+tk))); c+=dr*.45;
      c*=.955+.045*sin(uv.y/px.y*TAU/4.5); vec2 q=(uv-.5)*vec2(min(aspect,1.4),1.); c*=1.-.55*u_date*smoothstep(.34,1.0,length(q));
      if(u_date>.5){ float s=0.; for(int i=-2;i<=2;i++)s+=stamp(uv+vec2(px.x*float(i)*1.6,0.))*.2; c=mix(c,vec3(.95,.97,.93),s*.8); }
      return vec4(sat(c),1.); }` },
  ] };
