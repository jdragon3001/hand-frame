// A video, photo, GIF or shared tab as a layer. The app supplies the picture (see app/mediahub.js).
export default {
  id: 'media', name: 'Media', blurb: 'Your own video, photo, GIF or tab', media: true, needs: ['person'],
  uniforms: ['sampler2D media', 'vec2 mediaSize', 'float mediaOn'],
  params: {
    mode: { label: 'Mode', type: 'choice', options: ['Screen', 'Window', 'Blend'], value: 'Screen' },
    fit: { label: 'Fit', type: 'choice', options: ['Fill', 'Whole'], value: 'Fill' },
    zoom: { label: 'Zoom', min: 1, max: 4, value: 1, twist: 0.4 },
    blend: { label: 'Blend', type: 'choice', options: ['Light', 'Dark', 'Add', 'Soft', 'Key out dark', 'Behind you'], value: 'Light' },
    depth: { label: 'Window depth', min: 0, max: 1, value: 0.15 },
    gloss: { label: 'Reflection', min: 0, max: 1, value: 0.15 },
  },
  frag: `vec4 pic(vec2 p,float asp){ float m=mediaSize.x/max(mediaSize.y,1.); vec2 s=vec2(1.); bool wide=m>asp; if((u_fit<.5)==wide) s.x=asp/m; else s.y=m/asp; vec2 q=(p-.5)*s/u_zoom+.5; float in_=1.; if(u_fit>.5){ vec2 w=fwidth(q); vec2 e=smoothstep(vec2(0.),w+1e-6,q)*smoothstep(vec2(0.),w+1e-6,1.-q); in_=e.x*e.y; } return vec4(texture(media,vec2(q.x,1.-q.y)).rgb,in_); }
  vec4 effect(vec2 uv){ vec3 b=texture(src,uv).rgb; if(mediaOn<.5) return vec4(b,1.); vec2 p=paneUV(uv);
    if(u_mode>.5&&u_mode<1.5){ vec2 o=(paneCenter-.5)*u_depth*.12; vec2 w=(uv-.5)/(1.+u_depth*.14)+.5-o; vec4 m=pic(w,aspect); float d=-quadSDF(uv); vec3 c=m.rgb*m.a; c*=1.-.45*u_depth*(1.-smoothstep(0.,46.,d)); return vec4(c,1.); }
    vec4 m=pic(p,paneAspect); if(u_mode<.5){ vec3 c=mix(vec3(.015),m.rgb,m.a); vec2 q=p-.5; float g=smoothstep(.0,.5,q.x+q.y*.8+.15+.25*sin(paneAngle*2.))*smoothstep(.62,.45,q.x+q.y*.8+.0); c+=g*u_gloss*.22; float e=min(min(p.x,1.-p.x)*paneAspect,min(p.y,1.-p.y)); c*=mix(.86,1.,smoothstep(0.,.03,e)); return vec4(c,1.); }
    vec3 a=m.rgb*m.a, c; if(u_blend<.5) c=1.-(1.-a)*(1.-b); else if(u_blend<1.5) c=b*mix(vec3(1.),m.rgb,m.a)*1.15; else if(u_blend<2.5) c=a+b; else if(u_blend<3.5) c=mix(b,mix(2.*b*m.rgb+b*b*(1.-2.*m.rgb),sqrt(max(b,0.))*(2.*m.rgb-1.)+2.*b*(1.-m.rgb),step(.5,m.rgb)),m.a); else if(u_blend<4.5){ float k=smoothstep(.10,.32,luma(m.rgb))*m.a; c=mix(b,m.rgb,k);} else { float h=smoothstep(.35,.65,texture(person,uv).r); c=mix(m.rgb,b,h);} return vec4(sat(c),1.); }`,
};
