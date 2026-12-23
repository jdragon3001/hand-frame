// GLSL that every effect, transition and compositor shader starts with. uv: 0..1, origin bottom-left, stage space.
export const HIST_LAYERS = 96, HIST_FPS = 30;
export const PRELUDE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
#define PI 3.14159265359
#define TAU 6.28318530718
// pictures (bind only what "needs" names; src and cam are always there)
uniform sampler2D src;      // what this layer receives (camera, media, or the layer below)
uniform sampler2D cam;      // the clean camera picture
uniform sampler2D person;   // r: 1 = person, 0 = room, soft edge        (needs 'person')
uniform sampler2D hand;     // r: 1 = hand/fingers                        (needs 'hand')
uniform sampler2D depth;    // r: 0 far .. 1 near, smooth                 (needs 'depth')
uniform sampler2D flow;     // rg: motion since the last camera frame, uv units, +y up (needs 'flow')
uniform sampler2D plate;    // the learned empty room; a = how sure       (needs 'plate')
uniform sampler2D spectrum; // 256x1, r: loudness by pitch 0..1           (needs 'spectrum')
uniform sampler2DArray hist;// past camera frames, half size              (needs 'history')
uniform float histHead, histAge, histCount;
// frame
uniform vec2 res;           // size of the target being drawn, pixels
uniform float aspect;       // stage width / height
uniform vec2 px;            // uv size of ONE REFERENCE PIXEL (stage is 1080 reference pixels tall). Size every detail with this, never with 1/res
uniform float time, dt; uniform int frame; uniform float seed;
// sound, 0..1 (0 when no music): beat jumps to 1 on a beat and falls
uniform float beat, bass, mid, high, level;
// pane: corners in uv: 0 left index, 1 right index, 2 right thumb, 3 left thumb
uniform vec2 quad[4]; uniform mat3 paneInv; uniform float open; // open: 0 shut .. 1 wide
uniform vec2 paneCenter; uniform float paneAngle;               // radians
uniform vec3 lm[42]; uniform float handOn[2];                   // landmarks in uv, z rough; left hand 0..20, right 21..41
uniform float paneAspect; uniform float layerMix;               // paneAspect: width / height of the pane as a real sheet

float sat(float x){return clamp(x,0.,1.);} vec2 sat(vec2 x){return clamp(x,0.,1.);} vec3 sat(vec3 x){return clamp(x,0.,1.);}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 sq(vec2 uv){return vec2(uv.x*aspect,uv.y);}            // square units: y 0..1, x 0..aspect
vec2 unsq(vec2 p){return vec2(p.x/aspect,p.y);}
float hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 hash32(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
vec3 hsv(float h,float s,float v){vec3 k=abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.);return v*mix(vec3(1.),sat(k-1.),s);}
vec3 toLin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 toSrgb(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 toOklab(vec3 srgb){vec3 c=toLin(srgb);
  vec3 l=vec3(dot(c,vec3(.4122214708,.5363325363,.0514459929)),dot(c,vec3(.2119034982,.6806995451,.1073969566)),dot(c,vec3(.0883024619,.2817188376,.6299787005)));
  l=pow(max(l,0.),vec3(1./3.));
  return vec3(dot(l,vec3(.2104542553,.7936177850,-.0040720468)),dot(l,vec3(1.9779984951,-2.4285922050,.4505937099)),dot(l,vec3(.0259040371,.7827717662,-.8086757660)));}
vec3 fromOklab(vec3 o){vec3 l=vec3(o.x+.3963377774*o.y+.2158037573*o.z,o.x-.1055613458*o.y-.0638541728*o.z,o.x-.0894841775*o.y-1.2914855480*o.z);l=l*l*l;
  return toSrgb(vec3(dot(l,vec3(4.0767416621,-3.3077115913,.2309699292)),dot(l,vec3(-1.2684380046,2.6097574011,-.3413193965)),dot(l,vec3(-.0041960863,-.7034186147,1.7076147010))));}
vec3 mixOk(vec3 a,vec3 b,float t){return fromOklab(mix(toOklab(a),toOklab(b),t));}
float lum(vec2 uv){return luma(texture(src,uv).rgb);}
vec2 sobel(vec2 uv,float r){vec2 e=px*r; // luminance gradient, r in reference pixels
  float a=lum(uv+e*vec2(-1,1)),b=lum(uv+e*vec2(0,1)),c=lum(uv+e*vec2(1,1)),d=lum(uv+e*vec2(-1,0)),f=lum(uv+e*vec2(1,0)),g=lum(uv+e*vec2(-1,-1)),h=lum(uv+e*vec2(0,-1)),i=lum(uv+e*vec2(1,-1));
  return vec2(c+2.*f+i-a-2.*d-g,a+2.*b+c-g-2.*h-i)*.25;}
// blurred src, radius in reference pixels. Only smooth when the effect says mips:true
vec4 srcBlur(vec2 uv,float r){float l=log2(max(r*px.y*float(textureSize(src,0).y),1.));vec2 o=px*r*.5;
  return (textureLod(src,uv,l)*2.+textureLod(src,uv+o,l)+textureLod(src,uv-o,l)+textureLod(src,uv+vec2(o.x,-o.y),l)+textureLod(src,uv+vec2(-o.x,o.y),l))/6.;}
// camera as it was "ago" seconds back (up to about 3)
vec4 histAt(vec2 uv,float ago){float b=clamp(floor((ago-histAge)*${HIST_FPS}.+.5),0.,max(histCount-1.,0.));
  return texture(hist,vec3(uv,mod(histHead-b+${HIST_LAYERS}.,${HIST_LAYERS}.)));}
// position on the pane: 0..1 inside, x along the hands, y up; perspective-true
vec2 paneUV(vec2 uv){vec3 q=paneInv*vec3(sq(uv),1.);return q.xy/q.z;}
float quadSDF(vec2 uv){vec2 p=sq(uv);float d=1e9;float s=1.; // reference pixels, negative inside; crossed quads fill like a twisted ribbon
  for(int i=0,j=3;i<4;j=i,i++){vec2 a=sq(quad[i]),b=sq(quad[j]),e=b-a,w=p-a;vec2 k=w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.);d=min(d,dot(k,k));
    bvec3 c=bvec3(p.y>=a.y,p.y<b.y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}
  return s*sqrt(d)*1080.;}
`;
