import { PAST } from '../lib.js';
// A flat front page held behind the pane (turned with it, never squeezed into its corners). All page measures are in page widths, y down.
const W = 2048, SERIF = '"Times New Roman", Times, serif';
const NEWS = [
  ['PICTURE WAVES BACK', 'Readers are asked to be polite, and to wave first'],
  ['HAT ELECTED MAYOR', 'Promises shelter for all; gloves demand a recount'],
  ['MOON FOUND IN WELL', 'Bucket held for questioning as tide goes nowhere'],
  ['STAIRCASE WALKS OUT', 'Upper floors stranded; ladder calls for calm'],
  ['FOG SOLD BY THE JAR', 'Buyers cannot see what they have paid for'],
];
const STORIES = [
  ['TEAPOT SINGS ALL NIGHT', 'A teapot in Crumble Lane sang from dusk until the milk came, and knew every verse. Neighbours first blamed the kettle, which has a record. The teapot says it will rest on Thursdays, if the cups agree to hum more softly. A spoon was seen leaving early.'],
  ['CLOUD LEFT ON BENCH', 'A small grey cloud was handed in at the ferry office on Moonsday, damp but in good spirits. The clerk has put it in the umbrella stand. Its owner may collect it by describing the shape it was in when last seen. It has since rained on two ledgers and a bun.'],
  ['LOST: ONE SHADOW', 'Answers to no name. Last seen at noon, looking short. Reward of three brass buttons. Do not chase it with a lamp, as this only makes it longer. The owner has been standing in the shade since Tuesday to avoid remarks from the hedges.'],
  ['CLOCK TAKES A HOLIDAY', 'The tower clock has gone to the seaside for its springs. Until it returns the hour will be shouted by a volunteer, who is often nearly right. Lunch has been moved to whenever the pigeons sit down. The bell has asked to go next year.'],
];
function page() {
  const c = new OffscreenCanvas(W, W), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, W); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.textAlign = 'center';
  g.font = `112px Luminari, "Old English Text MT", ${SERIF}`; g.fillText('The Gloamwick Echo', W / 2, 108, 1500);
  g.fillRect(24, 134, W - 48, 7); g.fillRect(24, 145, W - 48, 2); g.fillRect(24, 186, W - 48, 3);
  g.font = `700 30px ${SERIF}`; g.fillText('MOONSDAY, THE 31ST OF FOGTIDE', W / 2, 177); g.textAlign = 'left'; g.fillText('No. 9,413', 40, 177); g.textAlign = 'right'; g.fillText('TWO BUTTONS', W - 40, 177);
  const col = (x, w, y, end, n) => { g.textAlign = 'left'; while (y < end - 80) { const [h, body] = STORIES[n++ % STORIES.length]; g.font = `700 46px ${SERIF}`; g.fillText(h, x, y + 42, w); g.fillRect(x + w * 0.35, y + 58, w * 0.3, 3); y += 98; g.font = `30px ${SERIF}`; let line = [];
    const put = (last) => { if (y < end) { const s = line.reduce((a, t) => a + g.measureText(t).width, 0), gap = last || line.length < 2 ? 9 : (w - s) / (line.length - 1); let px = x; for (const t of line) { g.fillText(t, px, y); px += g.measureText(t).width + gap; } } y += 34; line = []; };
    for (const t of (body + ' ' + STORIES[(n + 1) % 4][1]).split(' ')) { if (g.measureText([...line, t].join(' ')).width > w) put(); line.push(t); } put(true); y += 20; } };
  const top = 490; col(40, 480, top, W - 20, 0); col(W - 520, 480, top + 370, W - 20, 2); col(584, 425, top, W - 20, 1); col(1039, 425, top, W - 20, 3);
  g.textAlign = 'center'; g.font = `italic 30px ${SERIF}`; g.fillText('The same party, moments earlier', W - 280, top + 350, 480);
  g.fillRect(550, top, 2, W); g.fillRect(W - 552, top, 2, W); return c;
}
function heads() {
  const c = new OffscreenCanvas(W, 1600), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, 1600); g.fillStyle = '#fff'; g.textAlign = 'center';
  NEWS.forEach(([h, d], i) => { g.font = `900 100px ${SERIF}`; const k = 1960 / g.measureText(h).width; g.save(); g.translate(W / 2, i * 300 + 194); g.scale(k, 176 / 66); g.fillText(h, 0, 0); g.restore(); g.font = `italic 700 60px ${SERIF}`; g.fillText(d, W / 2, i * 300 + 264, 1900); });
  g.font = `italic 700 40px ${SERIF}`; g.fillText('The sitter was asked to hold still, and did not.', W / 2, 1556, 880); return c;
}
export default { id: 'newspaper', name: 'Living newspaper', blurb: 'You made the front page, and you will not hold still', needs: ['person', 'hand', 'history'], mips: true, common: PAST,
  params: { edition: { label: 'Headline', min: 0, max: 5, value: 0, twist: true, wrap: true }, age: { label: 'Age', min: 0, max: 1, value: 0.45 }, dots: { label: 'Print dots', min: 0, max: 1, value: 0.5 }, sway: { label: 'Paper sway', min: 0, max: 1, value: 0.4, music: 0.45, musicBand: 'bass' } },
  textures: { sheet: page, heads },
  passes: [
    // Where the head is (x, top, width) and how bright it is, eased so the photographer never jerks.
    { name: 'sitter', size: [1, 1], format: 'rgba32f', filter: 'nearest', persist: true, frag: `vec4 effect(vec2 uv){ float top=-1.,w=0.,sx=0.,sl=0.,rows=0.,prev=0.; for(int j=0;j<48;j++){ float y=1.-(float(j)+.5)/48.; if(top>0.&&y<top-.24) break; float m=0.,mx=0.,ml=0.; for(int i=0;i<32;i++){ vec2 u=vec2((float(i)+.5)/32.,y); float p=smoothstep(.4,.7,texture(person,u).r)*(1.-texture(hand,u).r); m+=p; mx+=p*u.x; ml+=p*luma(textureLod(src,u,5.).rgb); }
        if(top<0.&&m>1.2) top=y+.5/48.; if(top>0.&&y<top-.03){ w+=m; sx+=mx; sl+=ml; rows+=1.; } }
      vec4 now=w>2.&&rows>3.?vec4(sx/w,top,w/rows/32.,sl/w):vec4(paneCenter.x,min(paneCenter.y+.25,.95),.17,luma(textureLod(src,vec2(.5),20.).rgb)); vec4 old=texelFetch(pass_sitter,ivec2(0),0); return frame==0||old.z<=0.?now:mix(old,now,1.-exp(-dt*2.2)); }` },
    // The page layout for this pane: its bounds along the hands, the width free for the headline, the page width.
    { name: 'lay', size: [2, 1], format: 'rgba32f', filter: 'nearest', frag: `vec4 effect(vec2 uv){ mat2 R=rot(-paneAngle); vec2 o=sq(paneCenter), lo=vec2(1e3), hi=vec2(-1e3); for(int i=0;i<4;i++){ vec2 k=R*(sq(quad[i])-o); lo=min(lo,k); hi=max(hi,k); } if(uv.x<.5) return vec4(lo,hi);
      vec2 size=max(hi-lo,vec2(.02)); float S=max(min(size.x,size.y*1.79),.12); vec2 free=vec2(-1e3,1e3); for(int j=0;j<2;j++){ float yy=hi.y-(j==0?.115:.188)*S; vec2 e=vec2(1e3,-1e3); for(int i=0;i<4;i++){ vec2 k=R*(sq(quad[i])-o), m=R*(sq(quad[(i+1)%4])-o); if((k.y-yy)*(m.y-yy)<0.){ float x=mix(k.x,m.x,(yy-k.y)/(m.y-k.y)); e=vec2(min(e.x,x),max(e.y,x)); } } free=vec2(max(free.x,e.x),min(free.y,e.y)); }
      free=(free-(lo.x+hi.x)*.5)/S; free=free.x<free.y?clamp(free,-.5,.5):vec2(-.5,.5); return vec4(free,S,1.); }` },
    { frag: `
    const vec3 INK=vec3(.085,.065,.055);
    float box(vec2 p,vec2 a,vec2 b){ vec2 d=max(a-p,p-b); return max(d.x,d.y); }
    float bleed(vec2 g,float gone,vec2 dx,vec2 dy){ float k=1.+gone*12.; float v=textureGrad(heads,g,dx*k,dy*k).r; return smoothstep(.02,.65,v-gone*.55)*(1.-gone*gone); }
    float silver(vec3 c,float near,float m){ float l=luma(c); l=max(l+(l-near)*.45,0.); float e=l/(m+.02); return sat((e/(e+.68)-.5)*1.6+.5); }
    float moon(vec2 p,float r,float w){ float d=length(p), ph=cos(time*.35), lim=ph*sqrt(max(r*r-p.y*p.y,0.)); float lit=smoothstep(-w,w,p.x*sign(sin(time*.35))-lim); return max(smoothstep(w,-w,abs(d-r)-w*.4),smoothstep(w,-w,d-r)*(1.-lit)*.85); }
    float sun(vec2 p,float r,float w){ float d=length(p),a=atan(p.y,p.x)+time*.25; float ray=r*(.72+.28*cos(a*12.)); return max(smoothstep(w,-w,d-ray)*smoothstep(-w,w,d-r*.56),smoothstep(w,-w,abs(d-r*.42)-w*.3)); }
    vec4 effect(vec2 uv){
      mat2 R=rot(-paneAngle); vec2 o=sq(paneCenter); vec4 lay=texelFetch(pass_lay,ivec2(0),0), room=texelFetch(pass_lay,ivec2(1,0),0); vec2 lo=lay.xy, hi=lay.zw;
      vec2 size=max(hi-lo,vec2(.02)); float S=room.z, H=size.y/S; vec2 q=R*(sq(uv)-o); vec2 p=vec2((q.x-(lo.x+hi.x)*.5)/S,(hi.y-q.y)/S); float one=px.y/S; // one: a reference pixel, in page widths
      // the sheet breathes: slow waves bend the print and catch the light
      float a1=p.x*5.+p.y*2.4-time*1.05, a2=p.x*-3.1+p.y*7.-time*.73; vec2 slope=vec2(5.,2.4)*cos(a1)*.6+vec2(-3.1,7.)*cos(a2)*.35; p+=slope*.0011*u_sway; float light=1.+dot(slope,vec2(.030,-.022))*(.35+u_sway);
      vec2 dx=dFdx(p), dy=dFdy(p); vec2 grain=p/one;
      // paper
      vec2 fib=p*vec2(170.,420.); float fibre=vnoise(fib)*.5+vnoise(p*900.)*.5; float stain=fbm(p*3.2+4.); vec3 paper=mix(vec3(.93,.895,.80),vec3(.80,.665,.45),u_age*(.55+.6*stain)); paper*=.955+.07*fibre;
      float rim=smoothstep(46.,0.,-quadSDF(uv)); paper=mix(paper,paper*vec3(.70,.54,.36),rim*rim*(.35+.65*u_age)*(.6+.8*stain));
      float fx=p.x-.013,fy=p.y-.46; float fold=exp(-abs(fy)*70.)*sign(fy)+exp(-abs(fx+.24)*70.)*sign(fx+.24)*.7; light*=1.+fold*.10*(.4+u_age); float worn=max(smoothstep(2.2*one,0.,abs(fy)),smoothstep(2.2*one,0.,abs(fx+.24)))*.35*vnoise(p*160.);
      // print: the page, extra columns when the pane is wide, more of the page when it is tall
      vec2 g=p; if(abs(g.x)>.5){ g.x=fract((g.x-.5*sign(g.x))/.262)*.262-.494; g.y+=.24; } if(g.y>.98) g.y=.48+mod(g.y-.48,.5);
      float ink=smoothstep(.10,.75,textureGrad(sheet,vec2(g.x+.5,1.-g.y),dx*vec2(1.,-1.),dy*vec2(1.,-1.)).r);
      ink*=.80+.20*smoothstep(.3,.6,vnoise(p*42.)); ink*=.82+.30*smoothstep(.85,1.,sin(p.y*9.+p.x*3.-time*.9)); // a wash of fresh ink runs through the columns
      // headline: soaks into the paper and another one rises
      float ed=u_edition+time/9., n=mod(floor(ed),5.), f=fract(ed), old=smoothstep(.78,.96,f), fresh=1.-smoothstep(.82,1.,f); 
      // it is set to the width the fingers leave free at that height, so no letter is cut
      vec2 free=room.xy; float set=max(free.y-free.x-.012,.45);
      vec2 h=vec2((p.x-(free.x+free.y)*.5)/set+.5,p.y*2048.-180.); if(h.y>2.&&h.y<298.&&abs(p.x)<.5){ vec2 d2=vec2(1./set,-2048./1600.); float w=vnoise(p*26.)*.25; ink=max(bleed(vec2(h.x,1.-(h.y+n*300.)/1600.),sat(old*1.25-w*(1.-old)*step(.001,old)),dx*d2,dy*d2),bleed(vec2(h.x,1.-(h.y+mod(n+1.,5.)*300.)/1600.),sat(fresh),dx*d2,dy*d2)); ink*=(.88+.12*vnoise(p*230.))*step(abs(h.x-.5),.5); }
      ink=max(ink,moon(p-vec2(-.445,.034),.023,one)); ink=max(ink,sun(p-vec2(.445,.034),.027,one));
      vec3 c=mix(paper,INK*(1.+.6*u_age),ink*.93);
      // the photographs
      vec4 who=texelFetch(pass_sitter,ivec2(0),0); float ch=clamp(who.z*aspect*2.3,.32,.9); 
      vec2 A=vec2(-.226,.242), B=vec2(.226,clamp(H-.052,.40,.74)); float d=box(p,A,B); bool small=p.x>.245&&p.x<.485&&p.y>.236&&p.y<.396; vec2 A2=vec2(.257,.242),B2=vec2(.475,.388);
      if(p.y>B.y&&p.y<B.y+(H-B.y<.09?.09:.036)&&abs(p.x)<.225){ vec2 k=vec2(p.x+.5,1.-(1508.+(p.y-B.y)*2048.)/1600.); float t=smoothstep(.1,.7,textureGrad(heads,k,dx*vec2(1.,-1.28),dy*vec2(1.,-1.28)).r)*step(p.y,B.y+.036); c=mix(paper,INK,t*.92); }
      if(small){ A=A2; B=B2; d=box(p,A,B); ch=min(ch*1.5,1.); }
      if(d<.0065){ c=paper; float line=smoothstep(one*.7,-one*.7,abs(d-.0045)-max(.0009,one*.5)); c=mix(c,INK,line*.9);
        if(d<0.){ vec2 s=(p-A)/(B-A), half_=vec2(ch*(B.x-A.x)/(B.y-A.y)/aspect,ch)*.5; half_*=min(1.,.5/max(half_.x,half_.y)); vec2 at=vec2(who.x,who.y-.84*half_.y); at+=vec2(sin(time*.5),cos(time*.37))*.006; at=clamp(at,half_,1.-half_); vec2 u=at+(s-.5)*vec2(2.,-2.)*half_;
          vec3 raw; if(small) raw=past(u,1.4); else { float lod=log2(max(2.*half_.y/((B.y-A.y)*S)*float(textureSize(src,0).y)/res.y*.8,1.)); raw=textureLod(src,u,lod).rgb; } float near=luma(srcBlur(u,34.).rgb); float t=silver(raw,near,who.w);
          float P=smoothstep(.3,.7,texture(person,u).r); if(!small) t=mix(mix(t,.70,.42),t,P); vec2 v=s-.5; t*=1.-dot(v,v)*.75; t+=(vnoise(grain*.55+floor(time*10.)*17.)-.5)*.07; t*=1.+.035*sin(time*5.)*sin(time*3.1);
          float cell=max(3.4,.0046/one), seen=smoothstep(2.,3.4,cell*px.y*res.y); vec2 z=rot(.785)*grain/cell*PI; float scr=.5+.25*(cos(z.x*2.)+cos(z.y*2.)); t=mix(t,smoothstep(scr-.42,scr+.42,t),u_dots*seen); 
          vec3 pr=mix(INK*.8,paper*1.05,sat(t*.97+.02)); c=mix(pr,c,smoothstep(-one,0.,d)); } }
      c=mix(c,paper*1.08,worn); c*=light; return vec4(sat(c),1.); }` }] };
