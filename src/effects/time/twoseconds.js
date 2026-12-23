import { PAST, TONE } from '../lib.js';
export default { id: 'twoseconds', name: 'Two seconds ago', blurb: 'A window into the you before this one', needs: ['history'], common: TONE + PAST,
  params: { ago: { label: 'Seconds', min: 0.2, max: 3, value: 2, twist: true } },
  frag: `vec4 effect(vec2 uv){ vec3 c=lift(past(uv,u_ago)*.6+past(uv,u_ago+.07)*.25+past(uv,u_ago+.14)*.15); float l=luma(c), b=0.; for(int i=0;i<12;i++){ float a=float(i)*2.4, r=9.+float(i)*4.; b+=lift(luma(histAt(uv+vec2(cos(a),sin(a))*r*px,u_ago).rgb)); } b/=12.;
  l=smoothstep(.02,1.02,l); float h=smoothstep(.45,1.,b); vec3 k=ramp4(l,vec3(.010,.028,.055),vec3(.09,.24,.33),vec3(.47,.68,.76),vec3(.91,.98,1.)); k=mix(k,mix(vec3(l),c,.6),.10); k=1.-(1.-k)*(1.-h*vec3(.16,.24,.28)); float d=-quadSDF(uv); k=mix(vec3(.012,.035,.06),k,.62+.38*smoothstep(0.,48.,d)); return vec4(sat(k),1.); }` };
