import { soft, TONE } from '../lib.js';
export default { id: 'thermal', name: 'Thermal', blurb: 'A heat camera looks at you', needs: ['person'], common: TONE + `
vec3 iron(float t){t=sat(t);vec3 c=mix(vec3(.0,.0,.06),vec3(.23,.02,.45),smoothstep(0.,.22,t));c=mix(c,vec3(.75,.08,.47),smoothstep(.2,.45,t));c=mix(c,vec3(.97,.45,.08),smoothstep(.43,.66,t));c=mix(c,vec3(1.,.83,.2),smoothstep(.64,.85,t));return mix(c,vec3(1.,1.,.93),smoothstep(.84,1.,t));}`,
  params: { heat: { label: 'Heat', min: 0, max: 1, value: 0.5, twist: true, music: 0.25 }, detail: { label: 'Edges', min: 0, max: 1, value: 0.45 } },
  passes: [...soft(14), { name: 'mem', scale: 0.33, persist: true, format: 'rgba16f', frag: `vec4 effect(vec2 uv){vec3 c=texture(pass_soft,uv).rgb;float warm=c.r*1.5-c.b*.65+luma(c)*.35;float p=texture(person,uv).r;float t=pow(lift(max(warm,0.)),1.35)*.62+p*.2-.05;return vec4(mix(texture(pass_mem,uv).r,t,.35));}` },
    { frag: `vec4 effect(vec2 uv){ vec2 g=px*3.; vec2 q=(floor(uv/g)+.5)*g; float t=mix(texture(pass_mem,uv).r,texture(pass_mem,q).r,.5); t=t*(.72+u_heat*.6)+(u_heat-.5)*.12;
      vec2 s=sobel(uv,1.6); t+=(luma(texture(src,uv).rgb)-luma(texture(pass_soft,uv).rgb))*u_detail*1.3; t+=(hash21(floor(uv/g)+floor(time*20.))-.5)*.022; t+=(hash11(floor(uv.x/g.x))-.5)*.012;
      vec3 c=iron(t); c+=vec3(.5,.42,.5)*smoothstep(.04,.3,length(s))*u_detail*.35; return vec4(c,1.); }` }] };
