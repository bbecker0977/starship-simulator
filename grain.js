import * as THREE from 'three';
// The grain of the ground: a picture of 8 by 8 metres for close by and one of patches for further off. Both repeat without a seam and are painted once by the graphics card and then only looked up, which costs far less than working noise out for every dot.
// The four channels are four kinds of ground, each around one half: r = soil with stones, g = sand and dried mud, b = grass from above, a = concrete and asphalt.
const even = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1); t.needsUpdate = true; return t; };
export const GRAIN = { value: even() }, PATCH = { value: even() };
const PAINT = `
varying vec2 u; vec2 h2(vec2 p,float s){ vec3 q=fract(vec3(p.xyx+s*7.13)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float pn(vec2 p,float n,float s){ p*=n; vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h2(mod(i,n),s).x,h2(mod(i+vec2(1,0),n),s).x,f.x),mix(h2(mod(i+vec2(0,1),n),s).x,h2(mod(i+vec2(1,1),n),s).x,f.x),f.y); }
float fb(vec2 p,float n,float s){ float a=0.,w=.5,t=0.; for(int i=0;i<6;i++){ if(n>900.) break; a+=w*pn(p,n,s+float(i)); t+=w; w*=.62; n*=2.; } return a/t; }
// stones: rounded, each with its own size and shade, lit a little from above. x = shade, y = how much stone
vec2 stones(vec2 p,float n,float s,float much){ p*=n; vec2 i=floor(p),o=vec2(0.); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 c=mod(i+vec2(x,y),n),a=h2(c,s),b=h2(c,s+3.); if(b.x>much) continue; vec2 q=p-i-vec2(x,y)-.2-.6*a; float an=b.y*6.28; q=mat2(cos(an),sin(an),-sin(an),cos(an))*q; q.x*=1.+.7*a.x; float r=.10+.24*a.y*a.y,w=atan(q.y,q.x),d=length(q)/r*(1.+.16*sin(w*3.+a.x*6.)+.10*sin(w*5.+b.y*9.)); float m=smoothstep(1.,.75,d); if(m>o.y) o=vec2(.35+.6*h2(c,s+9.).x-.25*d*d,m); o.x-=(1.-o.y)*.12*smoothstep(1.6,1.,d); } return o; }
float cracks(vec2 p,float n,float s){ p+=.012*vec2(pn(p,32.,s),pn(p,32.,s+5.)); p*=n; vec2 i=floor(p); float a=9.,b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 r=p-i-vec2(x,y)-h2(mod(i+vec2(x,y),n),s); float d=dot(r,r); if(d<a){ b=a; a=d; } else b=min(b,d); } return sqrt(b)-sqrt(a); }
// blades of grass lying every way, the upper ones brighter
float blades(vec2 p,float n,float s,float o){ p*=n; vec2 i=floor(p); for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 c=mod(i+vec2(x,y),n),a=h2(c,s),b=h2(c,s+4.); float an=b.x*3.1416; vec2 q=p-i-vec2(x,y)-a,v=vec2(cos(an),sin(an)); float l=dot(q,v),w=dot(q,vec2(-v.y,v.x))+.25*l*l*(b.y-.5); float m=smoothstep(.10,.03,abs(w)+.06*abs(l))*smoothstep(.95,.8,abs(l)); o=mix(o,.3+.65*b.y,m); } return o; }
void main(){ vec2 p=u;
#ifdef FAR
  // patches, drawn out along one way as wind and water leave them: r = damp and dry soil, g = blown sand and crusts, b = tussocks with gaps between them, a = stains
  { vec2 w=vec2(fb(p,8.,71.),fb(p,8.,77.))-.5, q=p+w*.05; float n=.5*fb(q*vec2(4.,1.),6.,51.)+.5*fb(q*vec2(2.,1.),14.,52.), m=fb(p,60.,55.), t=0.; { vec2 a=stones(q,56.,61.,.8), b=stones(q,110.,63.,.8); t=max(a.y*(.55+.45*a.x),b.y*(.4+.45*b.x)); }
    gl_FragColor=clamp(vec4(.5+1.0*(n-.5)+.9*(m-.5),.5+.8*(fb(q*vec2(4.,1.),6.,57.)-.5)+.9*(fb(p,90.,59.)-.5),.34+.30*t+.8*(fb(q*vec2(3.,1.),9.,65.)-.5)+.6*(m-.5),.5+.8*(fb(q*vec2(3.,1.),8.,67.)-.5)+.6*(fb(p,120.,69.)-.5)),0.,1.); return; }
#endif
  float f=fb(p,16.,1.),g=fb(p,128.,2.),r=.36+.55*(f-.5)+.55*(g-.5)+.12; vec2 a=stones(p,150.,3.,.42),b=stones(p,64.,5.,.20),c=stones(p,30.,8.,.03); r+=min(a.x,0.)*.4+min(b.x,0.)*.5+min(c.x,0.)*.7; r=mix(r,a.x,a.y*.75); r=mix(r,b.x,b.y*.9); r=mix(r,c.x,c.y);
  float k=cracks(p,34.,11.),k2=cracks(p,90.,13.),z=smoothstep(.42,.62,fb(p,6.,14.)); float s=.5+.42*(fb(p,24.,15.)-.5)+.5*(fb(p,256.,17.)-.5); s-=z*.26*smoothstep(.09,.01,k)+(1.-z)*.10*smoothstep(.12,.02,k2)*smoothstep(.4,.7,fb(p,9.,18.)); { vec2 t=stones(p,120.,19.,.05); s=mix(s,.75,t.y*.6); }
  float q=.16+.25*fb(p,40.,21.); q=blades(p,46.,22.,q); q=blades(p,58.,24.,q*.9); q=blades(p,70.,26.,q*.92); q=blades(p,62.,28.,q*.95); q=q*(.62+.76*fb(p,10.,31.));
  float t=.5+.30*(fb(p,12.,41.)-.5)+.55*(fb(p,300.,43.)-.5); { vec2 v=stones(p,240.,45.,.35); t=mix(t,.32+.45*v.x,v.y*.4); }
  gl_FragColor=clamp(vec4(r,s,q,t),0.,1.); }`;
let made = false;
export function makeGrain(renderer) {
  if (made) return; made = true; for (const [to, n, defines] of [[GRAIN, 2048, {}], [PATCH, 1024, { FAR: 1 }]]) {
  const rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ defines, depthTest: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: PAINT })), sc = new THREE.Scene(), old = renderer.getRenderTarget(); q.frustumCulled = false; sc.add(q);
  renderer.setRenderTarget(rt); renderer.render(sc, new THREE.Camera()); renderer.setRenderTarget(old); q.geometry.dispose(); q.material.dispose(); to.value.dispose(); to.value = rt.texture; }
}
// Stones and blades (8 m) and patches at two sizes (47 m and 260 m), turned a little against each other, both roughly along the coast road's way so that no repeat shows. Even = 0: the average of a picture is its smallest copy
export const GRAINS = `
uniform sampler2D tGr,tPt;
void grains(vec2 e, out vec4 a, out vec4 b, out vec4 c){ vec4 m=textureLod(tPt,vec2(.5),10.); a=texture2D(tGr,e/8.)-textureLod(tGr,vec2(.5),11.); b=texture2D(tPt,mat2(.423,.906,-.906,.423)*e/47.)-m; c=texture2D(tPt,mat2(.259,.966,-.966,.259)*e/260.)-m; }
// slope of the grain towards x and y of e, for the light on it
vec2 slope(float h, vec2 e){ vec2 dx=dFdx(e),dy=dFdy(e); float k=dx.x*dy.y-dx.y*dy.x, hx=dFdx(h), hy=dFdy(h); return abs(k)<1e-12?vec2(0.):vec2(hx*dy.y-hy*dx.y,hy*dx.x-hx*dy.x)/k; }
`;
// gives a painted sheet of the standard material this grain. What a place is made of is read from its colour: tan = soil, green = grass, grey = concrete or asphalt.
// ragged = how far the edges of soil wander, as part of the picture's width and height for every metre; concrete and roads keep their straight edges
export function dress(m, ragged = [0, 0]) {
  const pre = m.onBeforeCompile; m.onBeforeCompile = function (s, r) { pre.call(this, s, r); s.uniforms.tGr = GRAIN; s.uniforms.tPt = PATCH; s.vertexShader = 'varying vec2 vGr;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGr=position.xz;');
    s.fragmentShader = 'varying vec2 vGr;\n' + GRAINS + s.fragmentShader.replace('#include <map_fragment>', `
  vec4 gA,gB,gC; grains(vGr,gA,gB,gC); vec2 gBump=vec2(0.); { 
#ifdef USE_MAP
    vec4 q=texture2D(map,vMapUv); float s_=1.-q.b/max(q.r,.01), tan_=smoothstep(.10,.30,s_)*smoothstep(.75,.6,s_); /* the yellow lines of a road are no soil */ vec2 w=(gC.rg*.8+gB.rg*1.6+gA.rg*1.2)*tan_*vec2(${ragged.map(x => x.toFixed(7)).join(',')}), jx=dFdx(vMapUv), jy=dFdy(vMapUv); q=(textureGrad(map,vMapUv+w,jx,jy)+textureGrad(map,vMapUv-w.yx*vec2(1.3,-1.3),jx,jy))*.5; diffuseColor*=q;
#endif
    vec3 g=diffuseColor.rgb; float s2=1.-g.b/max(g.r,.01), soil=smoothstep(.14,.32,s2)*smoothstep(.75,.6,s2), green=smoothstep(.98,1.12,g.g/max(g.r,.01)); vec4 k=vec4(soil*(1.-green),0.,green,(1.-soil)*(1.-green)); float px=length(fwidth(vGr)), a=dot(gA,k), b=dot(gB,k), c=dot(gC.rgra,k);
    float e_=max(k.r*.55,k.b), d=a*mix(.55,1.25,max(k.r,k.b))+b*mix(.3,.75,e_)+c*mix(.2,.24,e_); diffuseColor.rgb*=max(vec3(.12),1.+d*mix(vec3(.9),vec3(1.10,1.16,1.24),k.r+k.b)); gBump=slope(a,vGr)*.012*(k.r+k.b*.6+k.a*.25)*smoothstep(.03,.006,px); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal-(viewMatrix*vec4(gBump.x,0.,gBump.y,0.)).xyz*(faceDirection>0.?1.:-1.));'); };
  const key = m.customProgramCacheKey; m.customProgramCacheKey = function () { return key.call(this) + '|grain' + ragged; }; return m;
}
