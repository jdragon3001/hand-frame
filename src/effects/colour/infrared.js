// Aerochrome film: skin is porcelain, everything you wear (and your hair) is one petrol blue, the whole room is crimson.
// The skin decision is made wide and calm: first a guess per pixel, then a vote of the neighbourhood, so a shaded forehead or a beard never turns into a patch.
import { soft, TONE, meter, SKIN } from '../lib.js';
const vote = (name, from, dir) => ({ name, scale: 0.25, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec4 s=vec4(0); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); s+=k*texture(${from},uv+${dir}*float(i)*px*8.); w+=k; } return s/w; }` });
// Where the face is: middle and half-size of the bare skin under the top of the head, hands left out, eased
const FACE = { name: 'face', size: [1, 1], format: 'rgba32f', filter: 'nearest', persist: true, frag: `vec4 effect(vec2 uv){ float top=-1.,w=0.,rows=0.; vec2 a=vec2(0),b=vec2(0); for(int j=0;j<40;j++){ float y=1.-(float(j)+.5)/40.; float n=0.,q=0.,x=0.,xx=0.; for(int i=0;i<40;i++){ vec2 u=vec2((float(i)+.5)/40.,y); vec4 g=texture(pass_guess,u); float X=u.x*aspect; n+=g.g; q+=g.b; x+=g.b*X; xx+=g.b*X*X; }
      if(top<0.&&q>.8) top=y; if(top>0.){ if(rows>3.&&y<top-max(.16,w/rows/40.*aspect*1.7)) break; rows+=1.; w+=q; a+=vec2(x,q*y); b+=vec2(xx,q*y*y); } }
    vec4 old=texelFetch(pass_face,ivec2(0),0); vec4 now=vec4(-9.,-9.,.01,.01); if(w>6.){ vec2 m=a/w, sd=sqrt(max(b/w-m*m,1e-5)); now=vec4(m,clamp(sd*vec2(2.05,2.1),vec2(.05),vec2(.5))); } return frame<2||old.x<-1.?now:now.x<-1.?old:mix(old,now,1.-exp(-dt*6.)); }` };
// The middle of a tracked palm is always skin, however bright it is
const PALM = `
float palm(vec2 uv){ float r=0.; for(int h=0;h<2;h++){ if(handOn[h]<.3) continue; int o=h*21; vec2 a=sq(lm[o].xy), b=sq(lm[o+9].xy); float s=max(distance(a,b),distance(sq(lm[o+5].xy),sq(lm[o+17].xy))*1.35); r=max(r,smoothstep(1.15,.85,distance(sq(uv),mix(a,b,.6))/s)); } return r; }`;
export default { id: 'infrared', name: 'Infrared', blurb: 'Aerochrome film: crimson world, porcelain skin', needs: ['person', 'hand'], common: TONE + SKIN + PALM,
  params: { shift: { label: 'Crimson', min: 0, max: 1, value: 0.4, twist: true }, bloom: { label: 'Bloom', min: 0, max: 1, value: 0.4, music: 0.5 } },
  passes: [meter, ...soft(6), ...soft(40, 'halo', 0.25),
    // r skin or hand, g person, b skin without the hand, a: how much of the hand mask really looks like skin (a wrong hand mask on a sleeve is dropped)
    { name: 'guess', scale: 0.25, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec4 m=texture(pass_meter,vec2(.5)); vec3 c=texture(pass_soft,uv).rgb; float p=smoothstep(.4,.7,texture(person,uv).r); float k=skinAt(c,m)*smoothstep(.24,.48,luma(c)/m.g); float h=texture(hand,uv).r; return vec4(max(k,h)*p,p,k*p*(1.-h),k*h*p); }` },
    FACE,
    vote('voteH', 'pass_guess', 'vec2(1,0)'), vote('vote', 'pass_voteH', 'vec2(0,1)'),
    // away from the face only well-lit skin counts, so sunlit hair stays hair; inside it a beard, an eye or a shadow is skin too, as long as skin is around it
    { name: 'skin', scale: 0.5, format: 'rgba16f', persist: true, frag: `vec4 effect(vec2 uv){ vec4 m=texture(pass_meter,vec2(.5)); vec4 v=texture(pass_vote,uv); float hands=max(v.r-v.b,0.), trust=max(smoothstep(.02,.10,v.a/max(hands,.004)),palm(uv)), wide=(v.b+hands*trust)/max(v.g,.05), byHand=smoothstep(.05,.25,hands*trust/max(v.g,.05)); vec3 c=texture(pass_soft,uv).rgb; vec4 f=texture(pass_face,vec2(.5)); float e=length((sq(uv)-f.xy)/f.zw), in_=smoothstep(1.25,.85,e); float lit=luma(c)/m.g; float near=skinAt(c,m)*smoothstep(.10,.26,lit);
      float far_=smoothstep(1.2,1.9,e); wide*=mix(1.,smoothstep(.55,.85,lit),far_*(1.-byHand));
      float k=smoothstep(.40,.60,wide*.72+near*.28+.02+in_*mix(.55,.36,smoothstep(.6,.95,lit)*(1.-near))*smoothstep(.08,.30,wide)); k=max(k,texture(hand,uv).r*trust); return vec4(frame<2?k:mix(texture(pass_skin,uv).r,k,1.-exp(-dt*22.)),trust,0.,1.); }` },
    { frag: `vec4 effect(vec2 uv){ vec4 m=texture(pass_meter,vec2(.5)); vec3 s=texture(pass_soft,uv).rgb, hs=texture(pass_halo,uv).rgb; float raw=lum(uv), sl=luma(s), hnd=texture(hand,uv).r; vec2 sk=texture(pass_skin,uv).rg; hnd*=sk.g; float p=max(smoothstep(.35,.65,texture(person,uv).r),hnd), k=max(sk.r,smoothstep(.3,.7,hnd));
      // room: one ramp from near-black crimson to pink, its own light and dark kept
      float r=.44+.25*log2(mix(raw,sl,.4)/max(m.b,.03)+.03); r=smoothstep(-.08,1.08,r+.03*sin(time*.5+uv.x*3.+uv.y*2.)); vec3 deep=mix(vec3(.60,.012,.035),vec3(.66,.0,.30),u_shift), pink=mix(vec3(.98,.22,.20),vec3(1.,.32,.62),u_shift);
      vec3 room=ramp4(r,vec3(.055,.0,.022),deep*.46,mix(deep,pink,.30),mix(pink,vec3(1.,.82,.84),.12));
      // skin: smooth, pale, rose in the shadows. Cloth and hair: petrol to pale ice
      float l=mix(raw,sl,.35)/m.g, t=l/(l+.75)*1.7; vec3 iv=mix(vec3(.17,.045,.085),vec3(.80,.62,.58),smoothstep(.12,.78,t)); iv=mix(iv,vec3(.985,.945,.90),smoothstep(.66,1.42,t));
      float lc=raw/m.g, tc=lc/(lc+.75)*1.7; vec3 cl=mix(vec3(.004,.035,.055),vec3(.03,.33,.39),smoothstep(.06,.75,tc)); cl=mix(cl,vec3(.60,.88,.87),smoothstep(.75,1.4,tc));
      vec3 c=mix(room,mix(cl,iv,k),p); float b=pow(sat(luma(hs)/m.g*.75),2.)*u_bloom; c=1.-(1.-c)*(1.-b*vec3(.42,.13,.17)*(1.-.45*p)); c+=(vnoise(uv/px*.7+floor(time*10.)*7.)-.5)*.03; return vec4(sat(c),1.); }` }] };
