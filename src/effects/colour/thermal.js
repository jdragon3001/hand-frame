import { meter, SKIN, soft, TONE } from '../lib.js';
export default { id: 'thermal', name: 'Thermal', blurb: 'A heat camera looks at you', needs: ['person'], common: TONE + SKIN + `
const vec3 K[9]=vec3[9](vec3(.008,.01,.035),vec3(.02,.05,.2),vec3(.02,.2,.42),vec3(.0,.52,.4),vec3(.42,.8,.1),vec3(1.,.86,.08),vec3(1.,.42,.03),vec3(.93,.08,.06),vec3(1.,.97,.9));
vec3 heatmap(float t){ t=sat(t)*8.; int i=int(min(t,7.)); return mix(K[i],K[i+1],smoothstep(0.,1.,t-float(i))); }`,
  params: { heat: { label: 'Heat', min: 0, max: 1, value: 0.5, twist: true, music: 0.25 }, detail: { label: 'Edges', min: 0, max: 1, value: 0.45 } },
  passes: [meter, ...soft(9), { name: 'mem', scale: 0.33, persist: true, format: 'rgba16f', frag: `vec4 effect(vec2 uv){ vec3 c=texture(pass_soft,uv).rgb; vec4 m=texture(pass_meter,vec2(.5)); float l=luma(c)/m.g, p=smoothstep(.25,.75,texture(person,uv).r), k=skinAt(c,m); float ring=0.; for(int i=0;i<6;i++){ float a=float(i)*TAU/6.; ring+=skinAt(texture(pass_soft,uv+vec2(cos(a),sin(a))*46.*px).rgb,m)/6.; } k=max(k,smoothstep(.5,.78,ring)); // a beard or a brow inside skin is still skin
      float room=.03+.13*sat(luma(c)/(m.b*2.5)); float cloth=.24+.27*sat(l*.7); float bare=.7+.3*smoothstep(.35,1.45,l); return mix(texture(pass_mem,uv),vec4(mix(room,mix(cloth,bare,k),p),p,k,1.),.4); }` },
    { frag: `vec4 effect(vec2 uv){ vec4 h=texture(pass_mem,uv); float t=h.r; vec3 m=texture(pass_meter,vec2(.5)).rgb; float d=(lum(uv)-luma(texture(pass_soft,uv).rgb))/m.g;
      t+=clamp(d,-.3,.16)*u_detail*(.15+.75*h.g); t+=(u_heat-.5)*.34*h.g+.018*sin(time*.9+uv.y*7.)*h.g; vec2 q=sq(uv); t+=(vnoise(q*3.+vec2(0.,-time*.25))-.5)*.05;
      return vec4(heatmap(t),1.); }` }] };
