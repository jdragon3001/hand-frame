import { TONE } from '../lib.js';
// A lamp stands behind you in the fog: the mist glows around your outline, the room behind is gone, and loose wisps cross in front of shoulders and hands.
export default { id: 'depthfog', name: 'Fog', blurb: 'The room is lost in glowing mist, wisps drift past you', needs: ['depth', 'person'], common: TONE + `
// the lamp: behind the upper middle of the pane, wandering a little
vec2 lampAt(){ vec2 lo=min(min(quad[0],quad[1]),min(quad[2],quad[3])), hi=max(max(quad[0],quad[1]),max(quad[2],quad[3])); return sq(vec2(mix(lo.x,hi.x,.5+.10*sin(time*.21)),mix(lo.y,hi.y,.70))); }`,
  params: { near: { label: 'Fog line', min: 0, max: 1, value: 0.5, twist: true, music: 0.12, musicBand: 'bass' }, tint: { label: 'Mist', type: 'color', value: '#a9cbe4' } },
  passes: [
    // r: the bank behind, g: the wisps in front, b: a shadowed side for the wisps
    { name: 'mist', scale: 0.25, format: 'rgba16f', frag: `float curl(vec2 p,float t){ vec2 w=vec2(vnoise(p*.9+vec2(0.,t*.35)),vnoise(p*.9+vec2(5.2,-t*.3)))-.5; return fbm(p+w*1.5); } float puff(vec2 p,float t){ vec2 w=vec2(vnoise(p*1.1+vec2(0.,t*.3)),vnoise(p*1.1+vec2(5.2,-t*.26)))-.5; return fbm(p+w*.9); }
    vec4 effect(vec2 uv){ if(quadSDF(uv)>30.) return vec4(0); vec2 q=sq(uv); float t=time; float back=curl(q*2.3+vec2(t*.07,-t*.02),t*.6);
      vec2 p=q*vec2(3.1,4.4)+vec2(t*.21,-t*.06); float a=puff(p,t), b=puff(p+vec2(-.12,.24),t); return vec4(back,a,b,1.); }` },
    { frag: `vec4 effect(vec2 uv){ float sd=quadSDF(uv); if(sd>4.) return vec4(0.,0.,0.,1.); vec2 q=sq(uv), L=lampAt(); vec4 m=texture(pass_mist,uv); float P=smoothstep(.30,.72,texture(person,uv).r), d=texture(depth,uv).r;
      vec2 to=L-q; float r=length(to); float glow=exp(-r*r*9.)*.62+exp(-r*2.6)*.50; float bank=smoothstep(.22,.74,m.r);
      vec3 dark=u_tint*vec3(.045,.060,.090), lit=mix(u_tint,vec3(1.,.985,.95),.35);
      vec3 fog=dark+lit*glow*(.34+.86*bank)+u_tint*.10*bank; vec3 room=lift(texture(src,uv).rgb); room=mix(vec3(luma(room)),room,.35)*u_tint*.30; float thick=mix(.80,1.,smoothstep(.0,.45,u_near)); thick*=1.-.22*(1.-bank)*(1.-u_near);
      vec3 back=mix(room,fog,thick);
      // you: a cooler, darker, contrasty picture with the lamp catching your outline
      vec3 c=lift(texture(src,uv).rgb); float l=luma(c); c=mix(vec3(l)*mix(vec3(1.),u_tint*1.2,.5),c,.62); c*=mix(.34,.98,smoothstep(.05,.85,l)); vec2 n=unsq(to/max(r,1e-3)); float e1=texture(person,uv+n*px.y*vec2(1.)*9.*1.).r, e2=texture(person,uv+n*px.y*26.).r; c+=lit*glow*P*(sat(P-e1)*.75+sat(P-e2)*.30);
      // the far parts of you sink into the bank as the fog line comes closer
      float veil=(1.-smoothstep(-.18,.22,d-mix(-.2,.80,u_near)+(m.r-.5)*.5))*.70; c=mix(c,fog,veil);
      vec3 o=mix(back,c,P);
      // wisps in front, low and loose; the face stays clear
      vec2 lo=min(min(quad[0],quad[1]),min(quad[2],quad[3])), hi=max(max(quad[0],quad[1]),max(quad[2],quad[3])); float h=sat((uv.y-lo.y)/max(hi.y-lo.y,.05)); float low=smoothstep(mix(.50,.72,u_near),.05,h); float w=smoothstep(.66-.34*low,.96-.30*low,m.g+.10); w*=mix(.0,.95,smoothstep(0.,.35,low))*(.50+.70*u_near); float side=sat(.55+(m.g-m.b)*3.2);
      vec3 wc=u_tint*(.16+.18*side)+lit*(glow*.9+.16)*side; o=mix(o,wc,sat(w)*.90); o+=(hash21(floor(uv/px))-.5)*.012; return vec4(sat(o),1.); }` }] };
