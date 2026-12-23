import { TONE } from '../lib.js';
import { FACE } from '../body/xray.js';
// A real round glass over a dimmed pane. It hangs on your eye, stays inside the pane, and what is under it stays sharp and flat in the middle and bends hard at the edge.
export default { id: 'loupe', name: 'Magnifier', blurb: 'A round glass that finds your eye', needs: ['person'], mips: true, textures: FACE.textures, common: TONE + FACE.glsl,
  params: { zoom: { label: 'Zoom', min: 1.3, max: 5, value: 2.3, twist: true, music: 0.1 } },
  passes: [...FACE.passes,
    // the glass: 0 = middle and radius (square units), 1 = what it looks at, and how sure
    { name: 'glass', size: [2, 1], format: 'rgba32f', filter: 'nearest', persist: true, frag: `float room(vec2 s){ return -quadSDF(unsq(s))/1080.; }
    vec4 effect(vec2 uv){ vec4 o=texelFetch(pass_glass,ivec2(0),0), t=texelFetch(pass_glass,ivec2(1,0),0); vec4 F=faceAt(); float on=faceOn(); vec2 C=sq(paneCenter); vec2 ex=rot(F.w)*vec2(.5*F.z,0.); vec2 e1=F.xy-ex, e2=F.xy+ex; bool second=t.w>.5?distance(e2,C)<distance(e1,C)+.15*F.z:distance(e2,C)<distance(e1,C)-.15*F.z; vec2 eye=second?e2:e1;
      vec2 look=mix(C,eye,on); // the place inside the pane with the most room, but as near to the eye as the glass fits
      float most=0.; vec2 mid=C; for(int j=0;j<9;j++)for(int i=0;i<13;i++){ vec2 u=vec2(float(i)+.5,float(j)+.5)/vec2(13.,9.); vec2 lo=min(min(quad[0],quad[1]),min(quad[2],quad[3])), hi=max(max(quad[0],quad[1]),max(quad[2],quad[3])); vec2 s=sq(mix(lo,hi,u)); float r=room(s); if(r>most){ most=r; mid=s; } }
      float R=clamp(most*.80,.03,.235); vec2 at=mid; for(int i=12;i>=0;i--){ vec2 s=mix(mid,look,float(i)/12.); if(room(s)>R*1.10){ at=s; break; } }
      float k=1.-exp(-dt*7.); if(frame<2||o.z<=0.) k=1.; return uv.x<.5?vec4(mix(o.xyz,vec3(at,R),k),1.):vec4(mix(t.xy,look,frame<2?1.:1.-exp(-dt*12.)),on,second?1.:0.); }` },
    { frag: `vec3 pic(vec2 s,float z){ vec2 u=unsq(s); float l=max(0.,log2(1./max(z,.2))); return textureLod(src,u,l).rgb; }
    vec4 effect(vec2 uv){ float d=-quadSDF(uv); if(d<-4.) return vec4(0.,0.,0.,1.); vec4 g=texelFetch(pass_glass,ivec2(0),0), t=texelFetch(pass_glass,ivec2(1,0),0); vec2 q=sq(uv), p=q-g.xy; float R=g.z, r=length(p)/R, one=px.y/R; vec2 n=p/max(length(p),1e-5);
      // outside the glass: calm, dim, cool, slightly soft
      vec3 back=lift(srcBlur(uv,5.).rgb); float bl=luma(back); back=mix(vec3(bl),back,.35)*vec3(.80,.92,1.05)*.30; float fall=length(p-vec2(.10,-.16)*R)/R; back*=1.-.62*exp(-pow(max(fall-.92,0.)*4.5,2.)); vec3 c=back;
      float ring=.075;
      if(r<1.){ // flat and sharp to two thirds, then the edge swings past the outside of the picture
        float b=smoothstep(.60,1.,r); float bulge=1.+2.6*b*b*b; float ab=.012*r*r+.05*b*b; vec2 w=p*bulge/u_zoom; vec3 s; for(int i=0;i<3;i++) s[i]=pic(t.xy+w*(1.+ab*float(1-i)),1.)[i]; vec2 e=px*1.6*max(1.,u_zoom*.5); vec2 u=unsq(t.xy+w); vec3 bb=(texture(src,u+vec2(e.x,0.)).rgb+texture(src,u-vec2(e.x,0.)).rgb+texture(src,u+vec2(0.,e.y)).rgb+texture(src,u-vec2(0.,e.y)).rgb)*.25; s+=(s-bb)*1.1*(1.-b);
        // clear glass: neutral, not the colour of the room
        s=lift(max(s,0.)); float l=luma(s); s=mix(vec3(l),s,.72); s*=mix(vec3(1.),vec3(.95,1.,1.07),.8); s=mix(s,s*s*(3.-2.*s),.45); s*=1.-.50*pow(r,7.); 
        float win=smoothstep(.02,-.02,abs(length(p/R-vec2(.18,-.22))-.98)-.035)*smoothstep(.1,.9,dot(n,normalize(vec2(-.6,.8)))); s+=vec3(.9,.96,1.)*(win*.20+.10*pow(r,10.)+.05*smoothstep(.9,.2,length(p/R-vec2(-.40,.48))/.55)); c=s; }
      // a thin steel ring, turned light
      float m=(r-1.)/ring; if(m>-.25&&m<1.2){ float a=atan(p.y,p.x); float h=sat(m); float nz=1.-abs(h*2.-1.); float li=.5+.5*cos((a-2.2)*2.+(h-.5)*2.4); vec3 st=mix(vec3(.05,.055,.065),vec3(.80,.85,.92),pow(li,3.)*.9+.1*nz); st+=vec3(1.)*pow(sat(cos(a-2.2-.12*sin(time*.6))),40.)*nz*.8; st*=.35+.65*smoothstep(0.,.35,nz); c=mix(c,st,smoothstep(-one,one,r-1.)*smoothstep(one,-one,r-1.-ring)); }
      return vec4(sat(c),1.); }` }] };
