import { soft, TONE } from '../lib.js';
export default { id: 'infrared', name: 'Infrared', blurb: 'Aerochrome film: pink world, porcelain skin', common: TONE,
  params: { shift: { label: 'Pink', min: 0, max: 1, value: 0.55, twist: true }, bloom: { label: 'Bloom', min: 0, max: 1, value: 0.5, music: 0.5 } },
  passes: [...soft(24, 'halo', 0.25), { frag: `vec4 effect(vec2 uv){ vec3 c=lift(texture(src,uv).rgb); float l=luma(c); vec3 o=toOklab(c); float warm=sat((o.y+o.z*.9)*5.+.05), cool=sat((-o.z)*7.), green=sat(-o.y*9.);
    float ir=sat(l*.8+warm*.32+green*.5-cool*.25); vec3 skin=mix(vec3(.18,.03,.12),vec3(1.,.93,.9),smoothstep(.05,.85,ir)); vec3 pink=mix(vec3(.25,.0,.12),mix(vec3(1.,.42,.55),vec3(1.,.2,.62),u_shift),smoothstep(.0,.75,l)); vec3 teal=mix(vec3(.0,.07,.13),vec3(.55,.92,.95),l);
    float w=smoothstep(.15,.75,warm)*(1.-smoothstep(.55,1.,length(o.yz)*5.)); vec3 r=mix(teal,pink,smoothstep(-.012,.045,o.y*.6+o.z)); r=mix(r,skin,w*.62); vec3 b=lift(texture(pass_halo,uv).rgb); float bl=luma(b); r=1.-(1.-r)*(1.-pow(bl,1.6)*vec3(1.,.55,.7)*u_bloom*.75); r+=(hash21(uv/px+floor(time*14.))-.5)*.06; return vec4(sat(r),1.); }` }] };
