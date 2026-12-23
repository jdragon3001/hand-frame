export default { id: 'pointcloud', name: 'Point cloud', blurb: 'Scanned in 3D, floating in the dark', needs: ['depth', 'person'], mips: true,
  params: { sway: { label: 'Turn', min: -1, max: 1, value: 0, twist: true }, size: { label: 'Dots', min: 0.6, max: 2.4, value: 1.2, music: 0.35 } },
  passes: [{ name: 'pts', scale: 1, draw: 'points', count: 448 * 252, blend: 'add', clear: [0, 0, 0, 1], vert: `out vec3 vc; void main(){ int i=gl_VertexID; vec2 g=vec2(i%448,i/448); vec2 u=(g+.5+(hash22(g)-.5)*.7)/vec2(448.,252.); u=mix(vec2(-.01),vec2(1.01),u); float m=smoothstep(.35,.7,textureLod(person,u,0.).r); gl_PointSize=1.; gl_Position=vec4(9.,9.,0.,1.); vc=vec3(0);
      if(m<.5&&hash21(g+3.)>.22) return;
      float d=textureLod(depth,u,0.).r; float k0=float(textureSize(src,0).y)/1080.; vec3 c=textureLod(src,u,log2(max(3.*k0,1.))).rgb; float l=luma(c), av=0.; for(int j=0;j<5;j++) av+=luma(textureLod(src,u+vec2(j==1?1:j==2?-1:0,j==3?1:j==4?-1:0)*60.*px,log2(max(90.*k0,1.))).rgb)*.2;
      // tone: how bright against its surroundings, so a dim face still has its whole range
      float L=sat(1.-exp(-l*3.2)), rel=l/(av+.035); float T=mix(L,sat(rel*.55),.62); T=pow(sat((T-.07)/.86),.85);
      vec2 p=sq(u)-sq(paneCenter); float z=(d-.62)*1.05; float a=u_sway*.9+sin(time*.55)*.26, b=.09*sin(time*.41); vec3 P=vec3(p,z); P.xz=rot(a)*P.xz; P.yz=rot(b)*P.yz; float k=1.55/(1.55-P.z); vec2 s=unsq(P.xy*k+sq(paneCenter)); gl_Position=vec4(s*2.-1.,0.,1.);
      float wave=exp(-pow((d-fract(time*.22)*1.3+.15)/.03,2.)); vec3 cool=mix(vec3(.04,.30,.95),mix(vec3(.25,.90,1.),vec3(1.,.80,.62),smoothstep(.35,.85,T)),smoothstep(.02,.50,T)); vec3 body=cool*(.05+.80*T*T+.26*T);
      vc=mix(vec3(.03,.10,.26)*(.3+.8*L),body,m)+wave*vec3(.25,.75,1.)*mix(.25,.45,m); gl_PointSize=max(mix(1.6,1.7+2.5*T,m)*u_size*k*(1.+wave*.5)*res.y/1080.,1.); }`,
    frag: `in vec3 vc; out vec4 fragColor; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; fragColor=vec4(vc*(1.-r*.6),1.); }` },
    { frag: `vec4 effect(vec2 uv){ vec3 c=texture(pass_pts,uv).rgb; vec3 g=vec3(0); for(int i=0;i<8;i++){ float a=float(i)*.785; g+=texture(pass_pts,uv+vec2(cos(a),sin(a))*6.*px).rgb; } c+=g*.07; c+=vec3(.004,.007,.018); return vec4(sat(1.-exp(-c*1.45)),1.); }` }] };
