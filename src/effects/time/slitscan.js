import { PAST, TONE } from '../lib.js'; import { WHO } from './echo.js';
export default { id: 'slitscan', name: 'Slit scan', blurb: 'Every row is a different moment', needs: ['history', 'person'], common: TONE + PAST + WHO.glsl, uniforms: WHO.uniforms, frame: WHO.frame,
  params: { span: { label: 'Stretch', min: 0.2, max: 2.9, value: 1.8, twist: true, music: 0.15 }, way: { label: 'Direction', type: 'choice', options: ['Up', 'Across', 'Ring'], value: 'Up' } },
  // each slice is one moment of a body that also turns and sways a little, so standing still already makes a ribbon
  passes: [WHO.pass, { frag: `vec4 effect(vec2 uv){ vec2 p=paneUV(uv); float t=u_way<.5?1.-p.y:u_way<1.5?p.x:length((p-.5)*vec2(paneAspect,1.))*1.1; t=sat(t); float N=44., b=(floor(t*N)+.5)/N, f=fract(t*N); float ago=b*u_span; float amt=smoothstep(0.,1.,b)*.75+.25; float w=time*1.7-b*(2.2+u_span*2.2); vec2 o=vec2(paneCenter.x,paneCenter.y); vec2 u=uv;
  if(u_way<1.5&&u_way>.5){ u.y=o.y+(uv.y-o.y)*(1.+.22*amt*sin(w))+.05*amt*sin(w*.8+1.); } else { u.x=o.x+(uv.x-o.x)*(1.+.34*amt*sin(w))+.055*amt*sin(w*.8+1.); }
  vec3 c=past(u,ago); float m=who(u,ago).x, l=lift(luma(c)); vec3 k=ramp4(b,vec3(1.,.80,.62),vec3(1.,.36,.40),vec3(.52,.28,1.),vec3(.10,.55,1.)); float s=smoothstep(.02,.95,l); vec3 you=mix(vec3(.015,.012,.045),k,smoothstep(0.,.75,s)); you=mix(you,vec3(1.,.97,.93),smoothstep(.62,1.1,s)*.75); vec3 room=mix(vec3(.008,.010,.030),k*.12+.015,l*l); c=mix(room,you,m);
  c*=1.-.20*smoothstep(.80,1.,f); return vec4(sat(c),1.); }` }] };
