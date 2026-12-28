import * as THREE from 'three';
// What makes painted steel and concrete look real instead of like plastic:
// 1. wear: no large surface has one even colour. Materials with the define WORN (1 = steel and paint, 2 = concrete) get stains, streaks from the rain, dust and an uneven shine, worked out from where the point sits on the part
// 2. nooks: light from the sky doesn't reach into corners and between the beams (ambient occlusion). It is worked out from a picture of the distances and dims only the light that comes from all round, never the Sun
// All materials share these values: app/stage.js adds them to the ones every material gets when it is prepared
export const SURF = { tAO: { value: null }, uAO: { value: new THREE.Vector4() } /* 1 / width, 1 / height, how strong; 0 = off */, uAOo: { value: new THREE.Vector2() } /* where the picture starts */, uWorn: { value: 1 } };

const C = THREE.ShaderChunk, NOISE3 = `
float wh(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float wn(vec3 p){ vec3 i=floor(p), f=p-i; f*=f*(3.-2.*f); return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
C.uv_pars_vertex += '\n#ifdef WORN\nvarying vec3 vWp,vWn;\n#endif';
C.begin_vertex += '\n#ifdef WORN\nvWp=position; vWn=normal;\n#ifdef USE_INSTANCING\nvWp+=instanceMatrix[3].xyz;\n#endif\n#endif';
C.aomap_pars_fragment += `
uniform sampler2D tAO; uniform vec4 uAO; uniform vec2 uAOo;
#ifdef WORN
varying vec3 vWp,vWn; uniform float uWorn; float wornH=0.;
${NOISE3}
void wornOn(inout vec3 c, inout float rough){ vec3 p=vWp, n=normalize(vWn+1e-5); float fp=length(fwidth(p)), up=max(n.y,0.), side=1.-abs(n.y); vec2 al=normalize(vec2(-n.z,n.x)+1e-4); float u=dot(p.xz,al);
  float f1=smoothstep(.9,.25,fp*1.3), f2=smoothstep(.9,.25,fp*8.), big=wn(p*.21+7.), mid=mix(.5,wn(p*1.3),f1), tiny=f2>0.?mix(.5,wn(p*8.),f2):.5;
  float run=mix(.5,wn(vec3(u*2.3,p.y*.13,dot(n.xz,vec2(3.,7.)))),smoothstep(.9,.25,fp*2.3))*side, stain=smoothstep(.55,.85,run*.75+big*.25);
#if WORN==3
  /* the floor on top of the towers: plates of 6.1 by 1.83 m, laid like bricks along ROOF, with a weld in short beads beside every joint. All of it is worked out, so it stays sharp however near one gets */
  { vec2 q=vec2(dot(p.xz,ROOF),dot(p.xz,vec2(-ROOF.y,ROOF.x))); float row=floor(q.y/1.83), x=q.x/6.1+.5*mod(row,2.); vec2 id=vec2(floor(x),row), d=vec2(3.05-abs(fract(x)-.5)*6.1,.915-abs(fract(q.y/1.83)-.5)*1.83); float e=min(d.x,d.y), al2=d.x<d.y?q.y:q.x, w=max(.010,fp*.8);
    float seam=smoothstep(w*1.6,w*.5,e)*min(.010/w,1.), bead=smoothstep(w,0.,abs(e-.035)-.010)*min(.02/w,1.)*smoothstep(.0,.1,.22-abs(fract(al2/.62)-.5)), f3=smoothstep(.9,.25,fp*42.), grain=mix(.5,wn(p*42.),f3), scr=smoothstep(.86,.93,wn(vec3(q.x*.9,q.y*46.,row)))*smoothstep(.9,.25,fp*30.), edge=mix(.5,wn(p*5.),f1);
    float pool=wn(p*.62+3.)+.12*(edge-.5), tide=smoothstep(.03+fp,.0,abs(pool-.60))*.5+smoothstep(.60,.63,pool)*.35, rust=smoothstep(.26,.0,e)*smoothstep(.48,.72,edge*.6+wn(p*.9+11.)*.4);
    c*=(.84+.30*wh(vec3(id,5.)))*(.93+.14*grain)*(1.-.16*tide); c=mix(c,vec3(.23,.105,.045),rust*.55); c=mix(c,c*1.5+.03,max(bead*.6,scr*.35)); c*=1.-.7*seam;
    rough=clamp(rough+(grain-.5)*.18+tide*.10+rust*.2-scr*.15-bead*.1,.3,1.); wornH=grain*.0015*f3-(seam*.010-bead*.008)*smoothstep(.02,.006,fp); }
#elif WORN==4
  /* the steel deck of Pad 2: rows of short welds round the hole, 1.22 m apart, and the seams from its corners. The colours and the rust come from a small picture */
  { vec2 q=vec2(max(abs(p.x),abs(p.z)),min(abs(p.x),abs(p.z))); float w=max(.012,fp*.7), row=abs(fract(q.x/1.22-.25)-.5)*1.22, al2=abs(fract((abs(p.x)>abs(p.z)?p.z:p.x)/.49)-.5)*.49, f3=smoothstep(.9,.25,fp*42.), grain=mix(.5,wn(p*42.),f3), fine=mix(.5,wn(p*5.),f1);
    float weld=smoothstep(.035+w,.035,row)*smoothstep(.11+w,.11,al2)*min(.05/w,1.)*step(1.,q.x), sd=min(min(abs(p.x),abs(p.z)),abs(q.x-q.y)*.707), seam=smoothstep(w*1.6,w*.5,sd)*min(.012/w,1.), lip=smoothstep(w,0.,abs(sd-.04)-.012)*min(.02/w,1.), scr=smoothstep(.86,.93,wn(vec3(p.x*46.,p.z*.9,2.)))*smoothstep(.9,.25,fp*30.);
    c*=(.90+.20*grain)*(.86+.28*fine); c=mix(c,vec3(.23,.115,.055),smoothstep(.12+w,.02,row)*smoothstep(.50,.75,fine*.5+wn(p*.8+5.)*.5)*.5); c=mix(c,c*1.55+.03,max(max(weld*.75,lip*.45),scr*.3)); c*=1.-.65*seam;
    rough=clamp(rough+(grain-.5)*.18-weld*.15-scr*.15,.3,1.); wornH=grain*.0015*f3+(weld*.008-seam*.010)*smoothstep(.02,.006,fp); }
#elif WORN==2
  float seam=0.; if(side>.5){ vec2 q=vec2(u/2.44,p.y/1.22); vec2 d=abs(fract(q)-.5), w=max(vec2(.012,.02),fp*vec2(.41,.82)); vec2 s=smoothstep(.5-w*1.5,vec2(.5),d)*clamp(vec2(.015,.025)/w,0.,1.); seam=max(s.x,s.y); c*=1.+.10*(wh(vec3(floor(q),3.))-.5)*smoothstep(1.2,.3,fp); }
  c*=mix(.74,1.16,big*.45+mid*.35+tiny*.20)*(1.-.45*seam); c=mix(c,c*vec3(.50,.47,.43),stain*.65); rough=clamp(rough+(mid-.5)*.12,.4,1.); wornH=(tiny*.012+mid*.02-seam*.02);
#else
  c*=mix(.70,1.24,big*.4+mid*.4+tiny*.2); c=mix(c,c*.55+vec3(.075,.034,.014)*(.35+dot(c,vec3(.33))),stain*.55); c=mix(c,vec3(.30,.255,.195),up*.38*smoothstep(.25,.75,mid*.6+big*.4)); rough=clamp(rough+(mid-.5)*.34+(tiny-.5)*.12+up*.15+stain*.15,.12,1.); wornH=tiny*.0015+mid*.0015;   /* sheet steel is nearly flat: more than this looks like dented plaster */
#endif
}
#endif`;
C.roughnessmap_fragment += '\n#ifdef WORN\nif(uWorn>.5) wornOn(diffuseColor.rgb,roughnessFactor);\n#endif';
C.normal_fragment_maps += `
#ifdef WORN
if(uWorn>1.5){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1); vec2 dh=vec2(dFdx(wornH),dFdy(wornH)); normal=normalize(abs(dt)*normal-sign(dt)*(dh.x*r1+dh.y*r2)*.8*smoothstep(.25,.04,length(sx))); }
#endif`;
// Each picture element takes the shade of those of the four small ones round it that lie as far away as it does itself, so nothing bleeds over an edge
C.aomap_fragment += `
#ifdef STANDARD
if(uAO.z>0.){ vec2 px=(gl_FragCoord.xy-uAOo)*uAO.xy; vec2 sz=vec2(textureSize(tAO,0)), g=px*sz-.5, i=floor(g), f=g-i; float s=0., w=1e-4; for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1), b=mix(1.-f,f,o); vec2 a=texelFetch(tAO,ivec2(clamp(i+o,vec2(0.),sz-1.)),0).rg; float e=(b.x*b.y+.02)*smoothstep(.06,.01,abs(a.g-vViewPosition.z)/vViewPosition.z); s+=a.r*e; w+=e; }
  float ao=mix(1.,(s+1e-4)/w,uAO.z); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=mix(ao,1.,.25*(1.-material.roughness)); }
#endif`;
// the light that comes from all round is less blue to the eye, which gets used to it, than a blue sky measured by itself
C.lights_fragment_maps += '\n#if defined(USE_ENVMAP) && defined(STANDARD) && defined(RE_IndirectDiffuse)\niblIrradiance=mix(vec3(dot(iblIrradiance,vec3(.3,.55,.15))),iblIrradiance,.5);\n#endif';
// a material that ages: 1 = steel and paint, 2 = concrete
export const worn = (m, kind = 1) => { m.defines = { ...m.defines, WORN: kind }; return m; };

// How large a thing comes out in the picture of cam, h dots high: true when it stays under n dots. Its place is that of the picture before
const tS = new THREE.Sphere(); export const small = (cam, h, n) => { const e = cam.matrixWorld.elements, k = h / Math.tan(cam.fov * Math.PI / 360) / n; return o => { if (!o.frustumCulled) return false; const g = o.isInstancedMesh ? o : o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); tS.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); const c = tS.center, r = tS.radius, d = Math.hypot(c.x - e[12], c.y - e[13], c.z - e[14]) - r; return d > 0 && r * k < d; }; };

export function createAO(renderer, scene, cam, { groups, skip, clip }) {
  const rt = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.FloatType, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, ...o }), dist = rt(), a = rt({ type: THREE.HalfFloatType, depthBuffer: false }), b = rt({ type: THREE.HalfFloatType, depthBuffer: false });
  const far = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, clippingPlanes: clip, clipIntersection: true }); far.onBeforeCompile = function (s) { THREE.Material.prototype.onBeforeCompile.call(this, s); s.vertexShader = 'varying float vD;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vD=-mvPosition.z;'); s.fragmentShader = 'varying float vD;\n' + s.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor=vec4(vD,1.,0.,1.);'); };
  const U = { t: { value: null }, uR: { value: new THREE.Vector2() }, n: { value: new THREE.Vector2(3, 4) } }, V = 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', quad = (f, u, d = {}) => { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, defines: d, vertexShader: V, fragmentShader: f, depthTest: false, depthWrite: false, blending: THREE.NoBlending })); m.frustumCulled = false; s.add(m); return s; };
  // how much of the sky each point sees: along a few directions the steepest rise of the surroundings within 5 m is looked for
  const shade = quad(`uniform sampler2D t; uniform vec2 uR,n;
    ivec2 S; float D(ivec2 p){ if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,S))) return 1e6; float z=texelFetch(t,p,0).r; return z<=0.?1e6:z; }
    vec3 at(vec2 p, float z){ return vec3(((p+.5)/vec2(S)*2.-1.)*uR*z,-z); }
    void main(){ S=textureSize(t,0); ivec2 c=ivec2(gl_FragCoord.xy); float z=D(c); if(z>4000.){ gl_FragColor=vec4(1.,z,0.,1.); return; } vec3 P=at(vec2(c),z);
      float l=D(c-ivec2(1,0)), r=D(c+ivec2(1,0)), d=D(c-ivec2(0,1)), u=D(c+ivec2(0,1)); vec3 dx=abs(l-z)<abs(r-z)?P-at(vec2(c)-vec2(1.,0.),l):at(vec2(c)+vec2(1.,0.),r)-P, dy=abs(d-z)<abs(u-z)?P-at(vec2(c)-vec2(0.,1.),d):at(vec2(c)+vec2(0.,1.),u)-P, N=normalize(cross(dx,dy));
      float R=5., px=min(R/(z*uR.y)*.5*float(S.y),float(S.y)*.18), far=1.-smoothstep(2.,1.,px); if(far<=0.){ gl_FragColor=vec4(1.,z,0.,1.); return; }
      float q=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), q2=fract(q*7.31+.37), s=0.; for(float i=0.;i<n.x;i++){ float an=(i+q)*6.2831853/n.x; vec2 v=vec2(cos(an),sin(an)); float h=0.; for(float j=0.;j<n.y;j++){ float k=(j+.35+q2*.65)/n.y; vec2 e=floor(gl_FragCoord.xy+v*max(k*k*px,j+1.)); float ze=D(ivec2(e)); if(ze>1e5) continue; vec3 w=at(e,ze)-P; float m=length(w); h=max(h,(dot(N,w)/max(m,1e-4)-.06-z*.0004)*clamp(1.-m*m/(R*R),0.,1.)); } s+=h; }
      gl_FragColor=vec4(mix(1.,pow(clamp(1.-s/n.x*1.15,0.,1.),1.5),far),z,0.,1.); }`, U);
  const W = { t: { value: null } }, blur = quad('uniform sampler2D t; void main(){ ivec2 c=ivec2(gl_FragCoord.xy), S=textureSize(t,0); vec2 m=texelFetch(t,c,0).rg; float s=0., w=0.; for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 a=texelFetch(t,clamp(c+ivec2(x,y),ivec2(0),S-1),0).rg; float e=smoothstep(.03,.0,abs(a.g-m.g)/m.g)+1e-4; s+=a.r*e; w+=e; } gl_FragColor=vec4(s/w,m.g,0.,1.); }', W), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), v = new THREE.Vector2();
  const LV = [null, { s: .5, n: [2, 4] }, { s: .5, n: [4, 5] }, { s: 1, n: [4, 8] }], hid = [], kids = [];
  return { off() { SURF.uAO.value.z = 0; }, far, scenes: [shade, blur], targets: [dist, a],
    // the picture of the shaded corners for the view of cam
    // placed = true when the groups were drawn a moment ago and have not moved since: working out anew where their 1,500 parts are takes a third of a millisecond. Gives back the groups that are in place now
    draw(level, part, placed) {
      const L = LV[level]; if (!L) { SURF.uAO.value.z = 0; return null; } renderer.getDrawingBufferSize(v); const pr = renderer.getPixelRatio(), [X, Y, W0, H0] = part ? [part[0][0] * pr, (part[2] - part[0][1] - part[0][3]) * pr, part[0][2] * pr, part[0][3] * pr] : [0, 0, v.x, v.y], w = Math.max(8, W0 * L.s | 0), h = Math.max(8, H0 * L.s | 0); for (const q of [dist, a, b]) if (q.width !== w || q.height !== h) q.setSize(w, h);
      const G = groups(); kids.length = hid.length = 0; for (const o of scene.children) { kids.push(o.visible); if (!G.includes(o) && !o.isLight) o.visible = false; } const far_ = small(cam, H0, 4) /* the shade of what is smaller nobody can see */, go = o => { if (!o.visible) return; if (o.isMesh || o.isLine || o.isPoints || o.isSprite) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!o.isMesh || m.transparent || m.isShaderMaterial || !m.depthWrite || skip(o) || far_(o)) { if (o.children.length) { hid.push([o, o.layers.mask]); o.layers.mask = 0; } else { hid.push([o, -1]); o.visible = false; return; } } } for (const c of o.children) go(c); }; for (const g of G) go(g);
      const sh = renderer.shadowMap.needsUpdate, bg = scene.background, fog = scene.fog, sc = renderer.getScissorTest(); renderer.shadowMap.needsUpdate = false; scene.background = null; scene.fog = null; renderer.setScissorTest(false); SURF.uAO.value.z = 0;
      try { scene.overrideMaterial = far; renderer.setRenderTarget(dist); renderer.clear(); scene.matrixWorldAutoUpdate = !placed; renderer.render(scene, cam); scene.overrideMaterial = null; const tf = Math.tan(cam.fov * Math.PI / 360); U.t.value = dist.texture; U.uR.value.set(tf * cam.aspect, tf); U.n.value.set(...L.n); renderer.setRenderTarget(a); renderer.render(shade, flat); W.t.value = a.texture; renderer.setRenderTarget(b); renderer.render(blur, flat); }
      finally { scene.matrixWorldAutoUpdate = true; scene.overrideMaterial = null; renderer.setRenderTarget(null); scene.background = bg; scene.fog = fog; renderer.setScissorTest(sc); renderer.shadowMap.needsUpdate = sh; scene.children.forEach((o, i) => { o.visible = kids[i]; }); for (const [o, m] of hid) if (m === -1) o.visible = true; else o.layers.mask = m; }
      SURF.tAO.value = b.texture; SURF.uAO.value.set(1 / W0, 1 / H0, 1, 0); SURF.uAOo.value.set(X, Y); return G;
    } };
}
