export default { id: 'shatter', name: 'Shatter', frag: `vec4 transition(vec2 uv, vec2 p, float t){
  vec2 c=sq(paneCenter); vec3 out_=B(uv); float best=-1.; 
  for(int k=0;k<2;k++){ // look back along the flight to find the shard that lands on this pixel
    vec2 q=sq(uv); vec2 g=q; for(int i=0;i<4;i++){ vec2 id=floor(g*9.), f=g*9.-id; float m=9.; vec2 cell=vec2(0),site=vec2(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y),s=o+hash22(id+o); float d=distance(s,f); if(d<m){m=d;cell=id+o;site=(id+o+hash22(id+o))/9.;} }
      vec2 h=hash22(cell+7.+float(k)*0.); float go=max(0.,t*1.35-distance(site,c)*.6-h.x*.12); vec2 fly=normalize(site-c+1e-3)*go*(.5+h.y)*.9-vec2(0.,go*go*1.6); float a=go*(h.x-.5)*9., s=1.+go*1.4; vec2 local=rot(-a)*(q-(site+fly))/s; vec2 back=site+local; g=back;
      if(i==3){ vec2 id2=floor(back*9.),f2=back*9.-id2; float m2=9.,m3=9.; vec2 cc=vec2(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); float d=distance(o+hash22(id2+o),f2); if(d<m2){m3=m2;m2=d;cc=id2+o;} else m3=min(m3,d); }
        if(all(equal(cc,cell))){ vec3 col=A(unsq(back)); float edge=smoothstep(.07,.0,m3-m2)*min(go*8.,1.); col=col*(1.+go*.7*(h.y-.3))+edge*.55; float al=1.-smoothstep(.55,1.,t); out_=mix(out_,col,al); best=1.; } } }
    if(best>0.)break; }
  return vec4(out_,1.); }` };
