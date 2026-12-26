import * as THREE from 'three';
import { NOISE, toXZ0 } from './earth.js';
// The land around the launch site and the production site as a model: ground, water, surf, grass, brush and palms, 8.2 by 8.7 km.
// Everything stands where land.bin says. That file is made by tools/land-bake.mjs from aerial photos with infrared (NAIP, June 2022), laser-measured heights of ground and plants (USGS 3DEP, 2018) and OpenStreetMap.
// Map frame: metres east (E) and north (N) of 25.9966 N, 97.1573 W, as in starbase-data.js. Heights: y = 0 is the yard of the launch site; the sea lies 1.35 m lower.
const OE = 74.5, ON = -18.5, [cx, cz] = toXZ0(1, 0), C0 = -cx, S0 = -cz;
export const toLocal = (E, N) => toXZ0(E + OE, N + ON);
const toMap = (x, z) => [-C0 * x - S0 * z - OE, -S0 * x + C0 * z - ON];

async function unpack() {
  const b = await (async () => { const r = await fetch('land.bin'); if (!r.ok) throw Error('land.bin: ' + r.status); return r.arrayBuffer(); })(), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = { head }; let at = 4 + n;
  for (const [k, , l] of head.parts) { const s = new Blob([new Uint8Array(b, at, l)]).stream().pipeThrough(new DecompressionStream('gzip')); out[k] = new Uint8Array(await new Response(s).arrayBuffer()); at += l; } return out;
}
// each value was stored as the difference to a guess from its neighbours
const pause = () => new Promise(r => setTimeout(r)), restore = async (lo, hi, w, h) => { const a = new Int16Array(w * h); for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) { const i = y * w + x, z = lo[i] | (hi ? hi[i] << 8 : 0), d = z & 1 ? -(z + 1 >> 1) : z >> 1, A = x ? a[i - 1] : 0, U = y ? a[i - w] : 0, K = x && y ? a[i - w - 1] : 0; a[i] = d + (!y ? A : !x ? U : K >= Math.max(A, U) ? Math.min(A, U) : K <= Math.min(A, U) ? Math.max(A, U) : A + U - K); } if (y % 256 === 255) await pause(); } return a; };

const SC = 3.6, MAPS = `
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
uniform sampler2D tH,tV,tA,tK,tL; uniform vec4 uBox; uniform float uT,uSea; uniform vec3 uEye;
vec2 mapUV(vec2 e){ return vec2((e.x-uBox.x)/(uBox.z-uBox.x),(uBox.w-e.y)/(uBox.w-uBox.y)); }
float coastOff(vec2 e){ return e.x-texture2D(tK,vec2(.5,clamp((uBox.w-e.y)/(uBox.w-uBox.y),0.,1.))).r; }      // metres out to sea from the waterline
float groundH(vec2 e){ return textureLod(tH,mapUV(e),0.).r; }
vec2 toLoc(vec2 e){ e+=vec2(${OE.toFixed(1)},${ON.toFixed(1)}); return vec2(-${C0.toFixed(4)}*e.x-${S0.toFixed(4)}*e.y,-${S0.toFixed(4)}*e.x+${C0.toFixed(4)}*e.y); }
vec3 locN(vec3 n){ return vec3(-${C0.toFixed(4)}*n.x-${S0.toFixed(4)}*n.y,n.z,-${S0.toFixed(4)}*n.x+${C0.toFixed(4)}*n.y); }
// colour of the ground: what grows or lies there, softly tinted, times the brightness of the very place
vec4 alb(vec2 uv, float lod){ vec4 a=lod<0.?texture2D(tA,uv):textureLod(tA,uv,lod); float l=(lod<0.?texture2D(tL,uv).r:textureLod(tL,uv,lod+1.).r), m=dot(a.rgb,vec3(.3,.55,.15)); return vec4(lin(clamp(a.rgb*mix(clamp(l/max(m,.02),.45,1.9),1.,smoothstep(.3,.8,a.a)),0.,1.)),a.a); }
// one bush in every cell of 3.6 m, if there is anything to grow there: xy = where, z = how wide, w = how tall
const float SC=${SC.toFixed(1)};
vec4 bush(vec2 c){ float a=h1(c+.5), b=h1(c.yx+17.3), d=h1(c*1.7+5.1); vec2 p=(c+.5+(vec2(a,b)-.5)*.66)*SC; vec2 v=textureLod(tV,mapUV(p),0.).rg*vec2(1.,6.); if(v.y<.35||d>v.x*1.15) return vec4(p,0.,0.); float h=v.y*(.62+.55*fract(a*7.7)); return vec4(p,clamp(h*(.55+.4*b),.55,2.5),h); }
`;
// light, haze, rain clouds and fog exactly as on the painted ground of earth.js, so that the model runs out into the picture without an edge
const LIGHT = `
uniform vec3 uSun; uniform vec4 uW,uF; uniform float uH; uniform mat4 uM;
#define modelMatrix uM
vec3 skyAt(vec3 d){ float day=smoothstep(-.14,.16,uSun.y), low=smoothstep(.42,.02,abs(uSun.y))*day; vec2 dh=d.xz/max(length(d.xz),1e-4), sh=uSun.xz/max(length(uSun.xz),1e-4); vec3 hz=mix(vec3(.70,.80,.90),vec3(1.,.55,.24),low*(.25+.6*pow(max(dot(dh,sh),0.),3.))); return mix(mix(hz,vec3(.13,.32,.66),pow(clamp(d.y*1.15,0.,1.),.5)),mix(vec3(.70,.74,.79),vec3(.22,.24,.28),uW.y),uW.x*.85)*day; }
vec3 lightOn(vec3 g, vec3 n, float lit){ float dP=smoothstep(-.10,.22,uSun.y); return g*(.10+1.35*clamp(dot(n,uSun)*1.15+.18,0.,1.)*(.12+.88*lit))*dP+g*.004; }
vec3 through(vec3 col, vec3 d, float t){ float h=max(uH,1.), dP=smoothstep(-.10,.22,uSun.y), sl=max(-d.y,0.), sp=smoothstep(1.2e4,8.5e4,h); float tau=.13*(1.-exp(-h/8500.))/(mix(sl,abs(d.y),.7)+.035); tau=mix(min(t/3.4e4,3.),tau,smoothstep(1700.,13600.,h)); vec3 hz=skyAt(vec3(d.x,0.,d.z)); col=mix(col,hz,clamp(1.-exp(-tau),0.,1.)); float air=exp(-h/8500.); col*=1.-.55*uW.y*air; col=mix(col,uF.rgb*dP,(1.-exp(-pow(t*uF.a*.0045,2.)))*air); return col+uW.z*air*vec3(.12,.13,.17); }
vec3 out_(vec3 c){ return pow(max(c,0.),vec3(1./2.2)); }
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
varying vec3 vW,vV;
float shade(){
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  DirectionalLightShadow s=directionalLightShadows[0]; return receiveShadow?getShadow(directionalShadowMap[0],s.shadowMapSize,s.shadowIntensity,s.shadowBias,s.shadowRadius,vDirectionalShadowCoord[0]):1.;
#else
  return 1.;
#endif
}
// the fire of the engines lights the land up at night
vec3 fire(vec3 g, vec3 nV){ vec3 s=vec3(0.);
#if NUM_POINT_LIGHTS > 0
  IncidentLight l; for(int i=0;i<1;i++){ getPointLightInfo(pointLights[0],vV,l); s+=g*l.color*(.35+.65*max(dot(nV,l.direction),0.))*.3; }
#endif
  return s; }
`;
const VERT = `
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vW,vV; uniform sampler2D tB; 
void place(vec3 loc, vec3 n){ vec4 w=modelMatrix*vec4(loc,1.); vW=w.xyz; vec4 v=viewMatrix*w; vV=v.xyz; gl_Position=projectionMatrix*v;
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*vec4(w.xyz+(modelMatrix*vec4(n,0.)).xyz*directionalLightShadows[0].shadowNormalBias,1.);
#endif
}`;

export function createLand({ U: sky, base, quality = () => 2 }) {
  const v = x => ({ value: x }), U = { tH: v(null), tV: v(null), tA: v(null), tK: v(null), tL: v(null), tP: v(null), tC: v(null), tT: v(null), uPal: v(Array.from({ length: 16 }, () => new THREE.Vector3())), uBox: v(new THREE.Vector4()), uT: sky.uT, uSea: v(-1.35), uEye: v(new THREE.Vector3()), uFade: v(1), uSun: sky.uSun, uW: sky.uW, uF: sky.uF, uH: sky.uH, uM: v(null) }, group = new THREE.Group(); group.visible = false; U.uM.value = group.matrixWorld;
  const L = { group, ready: false, on: 1, U, failed: false }, inv = new THREE.Matrix4(), eye = new THREE.Vector3(), pl = Array.from({ length: 4 }, () => new THREE.Plane()), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), box3 = new THREE.Box3(), a3 = new THREE.Vector3(), layers = []; let cover = null, D = null;
  // which pieces are drawn, handed over as a row of dots: one picture per kind
  const list = n => { const a = new Float32Array(n * 4), t = new THREE.DataTexture(a, n, 1, THREE.RGBAFormat, THREE.FloatType); return { a, t, n }; };
  const material = (vs, fs, l, more = {}, defs = {}) => { const m = new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, tB: v(l.t), ...more }, defines: defs, lights: true, toneMapped: false, vertexShader: NOISE + MAPS + VERT + vs, fragmentShader: NOISE + MAPS + LIGHT + fs, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); return m; };
  const put = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = order; o.userData.ghost = o.userData.noCast = true; o.matrixAutoUpdate = false; group.add(o); return o; };

  // ---------- the ground: square pieces, smaller and smaller towards the camera, each with a skirt that closes the gap to a coarser neighbour
  const SEG = 32, tl = list(1024), tile = (() => { const n = SEG + 3, p = [], ix = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const e = !x || !y || x === n - 1 || y === n - 1; p.push(Math.min(SEG, Math.max(0, x - 1)) / SEG, Math.min(SEG, Math.max(0, y - 1)) / SEG, e ? 1 : 0); } for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const a = y * n + x; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.instanceCount = 0; return g; })();
  const groundM = material(`
varying vec2 vE; varying float vCrest;
void main(){ vec4 b=texelFetch(tB,ivec2(gl_InstanceID,0),0); vec2 e=b.xy+position.xy*b.z; vE=e; float y=groundH(e), off=coastOff(e); vCrest=0.;
  if(off>-30.){ // the surf: swell that rises as the water gets shallow, runs up the beach and slides back
    float n=ns(vec2(e.y/90.,uT*.05)), ph=(off+n*26.)/34.+uT*.13, f=fract(ph), amp=smoothstep(420.,130.,off)*smoothstep(-6.,30.,off), cr=pow(max(0.,1.-abs(f-.5)*2.6),2.)*(.55+.45*ns(vec2(e.y/55.+floor(ph)*7.,floor(ph)))); vCrest=cr*amp;
    float lev=uSea+.10*sin(uT*.45+e.y*.006)+.02, sw=lev+cr*amp*.75; if(off>0.) y=sw; else y=max(y,mix(lev-.35,sw,smoothstep(-22.,2.,off))); }
  y-=position.z*b.z*.035; vec2 l=toLoc(e); place(vec3(l.x,y,l.y),vec3(0.,1.,0.)); }`, `
uniform sampler2D tC; uniform float uFade; varying vec2 vE; varying float vCrest;
int clsAt(ivec2 c){ return int(texelFetch(tC,clamp(c,ivec2(0),textureSize(tC,0)-1),0).r*255.+.5); }
float vor(vec2 p){ vec2 i=floor(p),f=p-i; float a=9.,b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y), r=g+vec2(h1(i+g),h1(i+g+31.7))-f; float d=dot(r,r); if(d<a){ b=a; a=d; } else b=min(b,d); } return sqrt(b)-sqrt(a); }
void main(){
  vec2 e=vE, lp=toLoc(e); { vec2 q=e+vec2(${OE.toFixed(1)},${ON.toFixed(1)}), u=normalize(vec2(71.,-46.)); if(abs(dot(q,u))<41.6&&abs(dot(q,vec2(-u.y,u.x)))<8.9) discard; }       // the flame trench of Pad 2
  vec3 dv=vW-cameraPosition; float t=length(dv); vec3 d=dv/t; float px=max(length(dFdx(e)),length(dFdy(e))); vec2 uv=mapUV(e); float off=coastOff(e);
  
  // what the ground is made of: the four nearest cells of the map, with an edge that wanders a little
  float near=smoothstep(6.,1.2,px); vec3 g; float k[13]; for(int i=0;i<13;i++) k[i]=0.; vec4 ta=alb(uv,-1.);
  { vec2 w=(vec2(ns(e/2.7),ns(e/2.7+40.))-.5)*1.5+(vec2(ns(e/.6),ns(e/.6+9.))-.5)*.5, p=vec2(e.x-uBox.x,uBox.w-e.y)/2.-.5+w*near, i=floor(p), f=p-i; f=smoothstep(.12,.88,f); ivec2 c=ivec2(i); for(int y=0;y<2;y++) for(int x=0;x<2;x++){ int q=min(clsAt(c+ivec2(x,y)),12); float m=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y); k[q]+=m; } g=near>0.?alb(mapUV(e+w*near*1.2),-1.).rgb:ta.rgb; }
  float sea=smoothstep(-3.,3.,off+(ns(e/9.)-.5)*3.), wat=max(k[1]*near+ta.a*(1.-near),sea), sand=k[3]+k[4]+k[5], mud=k[2], grass=k[6]+k[7]+k[8]+k[9], dirt=k[10]+k[12];
  // close to, the grain of each kind
  float n0=ns(mod(mat2(.6,.8,-.8,.6)*e*7.,512.)), n1=ns(mat2(.9,.436,-.436,.9)*e*2.1), n2=fbm(e/2.3), n3=fbm(e/13.), fine=smoothstep(.25,.02,px), mid=smoothstep(1.2,.15,px), wide=smoothstep(7.,1.,px); vec2 bump=vec2(0.); float wet=0.;
  g*=mix(1.,.86+.28*n3,wide);
  if(mid>0.&&wat<.99){ { vec2 f1=mat2(.8,.6,-.6,.8)*e, f2=mat2(.28,.96,-.96,.28)*e; float a1=ns(mod(f1*3.7,512.))*.6+ns(mod(f2*7.9,512.))*.4, a2=ns(mod(f2*15.,512.))*.6+ns(mod(f1*27.,512.))*.4, a3=ns(mod(f1*47.,512.))*.5+ns(mod(f2*83.,512.))*.5; float gr=(a1-.5)*.22*smoothstep(.4,.08,px)+(a2-.5)*.24*smoothstep(.1,.02,px)+(a3-.5)*.26*smoothstep(.03,.006,px); g*=1.+gr*(1.-.35*k[11]); g*=1.+.24*(fbm(e/5.1+9.)-.5)*mid; } float dry=k[4]+k[5], rp=(e.x*.86+e.y*.5+n1*.55+n2*1.3)*36., rf=smoothstep(.045,.008,px)*dry*smoothstep(.35,.6,n3); float rip=sin(rp); g*=1.+mid*(sand*(.08*(n2-.5)+.05*(n0-.5)*fine+.05*(n1-.5))+.025*rip*rf+dirt*(.35*(n1-.5)+.3*(n0-.5)*fine)+grass*(.40*(n2-.45)+.35*(n0-.5)*fine)+mud*.14*(n2-.5)); bump+=vec2(.86,.5)*cos(rp)*rf*.07; { vec2 sc=floor(e*5.), sf=fract(e*5.)-.5-(vec2(h1(sc),h1(sc+3.))-.5)*.7; g*=1.+smoothstep(.03,.01,px)*dry*step(.86,h1(sc+8.))*smoothstep(.10,.05,length(sf*vec2(1.,1.+h1(sc+2.))))*(.6*h1(sc+6.)-.2); }
    if(mud>.01&&fine>0.){ float cr=vor(e*3.1+n1*.5), zo=smoothstep(.45,.62,fbm(e/8.+4.)); g*=1.-smoothstep(.05,.012,px)*mud*.30*smoothstep(.10,.02,cr)*zo; } if(k[3]>.01){ float mat_=smoothstep(.52,.66,fbm(e/3.3+21.))*smoothstep(.4,.6,fbm(e/27.)); g*=1.-.16*mat_*k[3]*mid; float cr=vor(e*.9+n1*.4); g*=1.+smoothstep(.06,.015,px)*k[3]*.12*smoothstep(.10,.03,cr); } if(grass>.01){ float cl=smoothstep(.35,.7,n2); g*=mix(vec3(1.),mix(vec3(1.10,1.02,.86),vec3(.80,.86,.72),cl),grass*mid*.4); } }
  // damp hollows of the flats hold a film of water
  wet=mud*smoothstep(.46,.60,fbm(e/19.))*.75+k[4]*smoothstep(-16.,-3.,off); wet=clamp(wet,0.,1.)*near;
  // tyre tracks along the beach
  if(k[4]>.01&&fine>0.){ float q=off+3.*sin(e.y*.011)+1.5*ns(vec2(e.y*.03,2.)); for(int i=0;i<3;i++){ float o=q+11.+float(i)*4.2; g*=1.-.16*fine*k[4]*(smoothstep(.17,.08,abs(o))+smoothstep(.17,.08,abs(o-1.7)))*(.6+.4*ns(e*3.)); } }
  // brush: its shadow on the ground, and further out the brush itself as a dark crown
  float cv=texture2D(tV,uv).g*6.; if(cv>.3&&px<2.5){ vec2 c0=floor(e/SC-.5), sh=vec2(-${C0.toFixed(4)}*uSun.x-${S0.toFixed(4)}*uSun.z,-${S0.toFixed(4)}*uSun.x+${C0.toFixed(4)}*uSun.z)/max(uSun.y,.22); float s=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec4 b=bush(c0+vec2(x,y)); if(b.w<=0.) continue; vec2 q=e-b.xy; float a=clamp(dot(q,-sh)/max(dot(sh,sh),1e-3),0.,b.w*.7); s=max(s,smoothstep(b.z*1.05,b.z*.55,length(q+sh*a))); } g*=1.-.52*s*smoothstep(2.5,.8,px); }
  float eps=max(4.,px*1.5); vec2 sl=vec2(groundH(e+vec2(eps,0.))-groundH(e-vec2(eps,0.)),groundH(e+vec2(0.,eps))-groundH(e-vec2(0.,eps)))/(2.*eps)*(1.-wat); vec3 nm=normalize(vec3(-sl*1.6-bump,1.)); nm=(modelMatrix*vec4(locN(nm),0.)).xyz;
  float lit=shade(); vec3 col=lightOn(g*.95,nm,lit)+fire(g,(viewMatrix*vec4(nm,0.)).xyz);
  // ---------- water: waves, the sky in it, the Sun on it, and foam where the sea breaks
  float w=max(wat,wet*.8); if(w>.01){ float sw=sea, wv=exp(-t/1400.); vec2 r1=vec2(ns(e*.55+vec2(uT*.5,0.)),ns(e*.55+vec2(31.,uT*.45)))-.5, r2=vec2(ns(e*2.3-uT*.9),ns(e*2.3+vec2(uT*.8,17.)))-.5, r3=vec2(ns(e*.11+vec2(uT*.35,0.)),ns(e*.11+vec2(9.,uT*.3)))-.5; vec2 rr=(r1*.16+r2*.10*smoothstep(.5,.05,px))*mix(.32,1.,sw)*mix(.25,1.,wv)+r3*.12*sw; rr*=mix(.15,1.,wat);
    vec3 nw=normalize((modelMatrix*vec4(locN(vec3(rr,1.)),0.)).xyz); float fr=.02+.98*pow(1.-max(dot(nw,-d),0.),5.); vec3 rf=reflect(d,nw); rf.y=abs(rf.y); vec3 body=lightOn(g*(sw>.5?mix(vec3(.62,.80,.82),vec3(.9),smoothstep(130.,20.,off)):vec3(.88))*(1.+.30*(r3.x+r1.y*.6)*sw),vec3(0.,1.,0.),lit); if(wat<.5) body=col*.62;
    vec3 wc=mix(body,skyAt(rf),fr*mix(.55,.85,sw)*(1.-.5*uW.y)); float sp=pow(max(dot(rf,uSun),0.),mix(500.,140.,smoothstep(20.,900.,t))); wc+=vec3(1.,.9,.72)*sp*lit*(1.-uW.x)*smoothstep(0.,.08,uSun.y)*1.6;
    if(sw>0.){ float lace=fbm(e*.30+vec2(uT*.10,-uT*.03))*.62+.38*ns(e*1.7+uT*.1), fo=0.; for(int j=0;j<2;j++){ float s=float(j), sp2=j==0?34.:19., n=ns(vec2(e.y/90.,uT*.05)), ph=(off+n*26.+s*(ns(e/31.+7.)*22.))/sp2+uT*(j==0?.13:.17), id=floor(ph)+s*31., f=fract(ph), there=smoothstep(.42,.62,ns(vec2(e.y/(70.-30.*s)+id*7.3,id*1.7+uT*.02))+(j==0?.18:.10)*smoothstep(150.,30.,off)); float line=smoothstep(.36,.47,f)*smoothstep(1.02,.47,f), z=j==0?smoothstep(210.,120.,off+50.*(ns(vec2(e.y/120.,id))-.5)):smoothstep(95.,30.,off); fo=max(fo,z*there*line*smoothstep(.62-.42*line,.80-.30*line,lace+.12)); } fo+=.30*smoothstep(120.,10.,off)*smoothstep(.45,.75,lace); fo*=smoothstep(-6.,4.,off); fo=max(fo,smoothstep(7.,0.,abs(off-2.-3.*sin(uT*.45+e.y*.02)))*smoothstep(.35,.6,lace)*.8); fo=clamp(fo,0.,1.)*mix(1.,.8,smoothstep(1.,5.,px)); wc=mix(wc,lightOn(vec3(.86,.89,.90),vec3(0.,1.,0.),lit),fo); }
    col=mix(col,wc,w); }
  col=through(col,d,t);
  // the edge of the model, and the climb of the rocket: it runs out into the painted ground
  vec2 q=min(e-uBox.xy,uBox.zw-e); float a=smoothstep(0.,700.,min(q.y,e.x-uBox.x))*uFade*smoothstep(6400.,5000.,length(dv.xz)); gl_FragColor=vec4(out_(col),a); }`, tl); groundM.polygonOffset = true; groundM.polygonOffsetFactor = 1; groundM.polygonOffsetUnits = 10; groundM.side = THREE.DoubleSide;
  put(tile, groundM, -16);

  // ---------- plants. Each kind fills square blocks of 16 by 16 cells round the camera; the graphics card looks up in the map what grows in every cell. need = how thick the cover must be for a block to be worth drawing
  const CH = 64, plants = (geo, cell, r0, r1, max, vs, fs, tall, o = {}) => { const l = list(max), g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.instanceCount = 0; const m = material(`
varying vec3 vN2; varying vec4 vC; uniform vec4 uRing; uniform float uCell; uniform sampler2D tP;
void main(){ vec4 b=texelFetch(tB,ivec2(gl_InstanceID>>8,0),0); vec2 c=b.xy+vec2(gl_InstanceID&15,(gl_InstanceID>>4)&15);
#ifdef LISTED
  { int q=int(texelFetch(tB,ivec2(gl_InstanceID>>6,0),0).x+.5)*64+(gl_InstanceID&63); b=texelFetch(tP,ivec2(q&1023,q>>10),0); c=floor(b.xy/uCell); }
#endif
 vC=vec4(0.); vN2=vec3(0.,1.,0.); vec3 P=vec3(0.), N2=vec3(0.,1.,0.); vec2 e=vec2(0.); float ok=0.; ${vs}
  if(ok<=0.){ gl_Position=vec4(2.,2.,2.,1.); vW=vV=vec3(0.); return; } vec2 l=toLoc(e+P.xy); vN2=normalize((modelMatrix*vec4(locN(N2),0.)).xyz); place(vec3(l.x,groundH(e)+P.z,l.y),vec3(0.,1.,0.)); }`, `
varying vec3 vN2; varying vec4 vC; uniform float uFade;
void main(){ vec3 dv=vW-cameraPosition; float t=length(dv); vec3 d=dv/t, n=normalize(vN2); vec3 g=vC.rgb; ${fs} float lit=shade(); vec3 col=lightOn(g,n,lit)+fire(g,(viewMatrix*vec4(n,0.)).xyz); gl_FragColor=vec4(out_(through(col,d,t)),uFade); }`, l, { uRing: v(new THREE.Vector4(r0, r1, 0, 0)), uCell: v(cell) }, o.bush ? { LISTED: 1 } : {}); m.side = THREE.DoubleSide; const mesh = put(g, m, -15); layers.push({ l, g, m, mesh, cell, r0, r1, max, tall, ...o }); };
  let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, geom = (p, n, u, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (ix) g.setIndex(ix); return g; };
  // a tuft: narrow blades that lean outwards. x, y = where, z = how high (0 to 1); uv.x = shade of its own
  const tuft = (blades, wide, w) => { const p = [], u = []; for (let i = 0; i < blades; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * wide, x = Math.cos(a) * r, y = Math.sin(a) * r, b = rnd() * 6.283, dx = Math.cos(b), dy = Math.sin(b), h = .55 + .45 * rnd(), ln = (.2 + .45 * rnd()) * h, s = rnd(), P = (t, k) => [x + dx * ln * t * t - dy * w * k * (1 - t), y + dy * ln * t * t + dx * w * k * (1 - t), h * t]; const A = P(0, -1), B = P(0, 1), C = P(.55, -1), E = P(.55, 1), T = P(1, 0); for (const q of [A, B, C, B, E, C, C, E, T]) { p.push(...q); u.push(s, 0); } } return geom(p, null, u); };
  const GRASS = `vec2 c2=c+.5+(vec2(h1(c),h1(c+7.7))-.5)*.9; e=c2*uCell; float ds=distance(vec3(e,groundH(e)),uEye); vec2 gv=textureLod(tV,mapUV(e),0.).rg; float cvr=gv.x, r=h1(c+3.3); float grow=smoothstep(uRing.y,uRing.y*.8,ds)*smoothstep(uRing.x*.8,uRing.x,ds+.01+step(uRing.x,.1)*9.); float off=coastOff(e); float cl=ns(e/1.9)*.6+ns(e/6.3)*.6; ok=grow*step(r,cvr*1.5)*step(.98-cvr*1.25,cl)*step(off,-9.); if(ok>0.){ vec3 al=alb(mapUV(e),1.).rgb; float gr=smoothstep(.0,.05,al.g-al.r), hh=mix(.42,.62,gr)*(.6+.7*cl)*(.6+.8*h1(c+1.1))*(.7+.5*ns(e/6.)); float dune=smoothstep(-330.,-60.,off)*smoothstep(.3,1.6,groundH(e)); hh*=1.+.7*dune; hh*=grow; float an=h1(c+9.)*6.283, ca=cos(an), sa=sin(an); vec3 q=position; q.xy=mat2(ca,sa,-sa,ca)*q.xy; float wv=(ns(e/7.+uT*vec2(.9,.5))-.35)*.35+(ns(e*.9+uT*1.7)-.5)*.12; P=vec3(q.xy*uSize+vec2(-.8,.6)*wv*q.z*q.z*hh*1.4,q.z*hh); N2=normalize(vec3(q.xy*.55,1.)); vec3 st=mix(vec3(1.32,1.16,.82),vec3(.92,1.18,.62),max(gr,step(.72,uv.x)*.4)); vC=vec4(al*st*mix(.55,1.55,q.z)*(.78+.5*uv.x),1.); }`;
  plants(tuft(24, .62, .009), .46, 0, 40, 380, 'const float uSize=.62;' + GRASS, '', .1); plants(tuft(20, .62, .026), 1.5, 33, 210, 420, 'const float uSize=1.7;' + GRASS, '', .1);
  // brush: a rounded heap of leaf sprays near by, a lumpy dome further off
  const spray = (() => { const p = [], n = [], u = []; for (let i = 0; i < 430; i++) { const a = rnd() * 6.283, z = .12 + .88 * Math.pow(rnd(), .8), r = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(z - .42) / .6, 2.4))) * (.55 + .45 * Math.sqrt(rnd())), c = [Math.cos(a) * r, Math.sin(a) * r, z], o = new THREE.Vector3(c[0], c[1], (z - .3) * .9 + .15).normalize(), x = new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).cross(o).normalize(), y = o.clone().cross(x).lerp(o, .35).normalize(), s = .05 + .045 * rnd(), sh = rnd(); for (const [i1, j1] of [[-1, 0], [0, -1.1], [1, 0], [-1, 0], [1, 0], [.1, 1.5]]) { p.push(c[0] + (x.x * i1 * .62 + y.x * j1) * s, c[1] + (x.y * i1 * .62 + y.y * j1) * s, Math.max(0, c[2] + (x.z * i1 * .62 + y.z * j1) * s)); n.push(o.x, o.y, o.z); u.push(sh, z); } } for (let i = 0; i < 5; i++) { const a = i * 1.26 + rnd(), w = .03, t = [Math.cos(a) * .55, Math.sin(a) * .55, .6]; for (const q of [[-w, 0, 0], [w, 0, 0], t]) { p.push(...q); n.push(0, 0, 1); u.push(-1, .1); } } return geom(p, n, u); })();
  const dome = k => { const g = new THREE.IcosahedronGeometry(1, k), a = g.attributes.position, p = [], n = [], u = []; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getZ(i), z = a.getY(i), k = .82 + .3 * Math.abs(Math.sin(x * 7.1 + y * 5.3 + z * 3.7)); p.push(x * k, y * k, Math.max(0, .45 + .55 * z * k)); n.push(x, y, z * .8 + .3); u.push(.5 + .5 * Math.sin(x * 31 + y * 17 + z * 23), .45 + .5 * z); } return geom(p, n, u); };
  const BUSH = `vec4 b4=b; e=b4.xy; float ds=distance(vec3(e,groundH(e)),uEye), grow=smoothstep(uRing.y,uRing.y*.86,ds)*step(uRing.x,ds); ok=b4.w*grow; if(ok>0.){ float an=h1(c+2.2)*6.283, ca=cos(an), sa=sin(an); vec3 q=position; q.xy=mat2(ca,sa,-sa,ca)*q.xy; float r=b4.z*1.16; P=vec3(q.xy*r,q.z*b4.w*grow); P.xy+=vec2(-.8,.6)*(ns(e/5.+uT*.8)-.4)*.10*q.z*b4.w; vec3 nn=normal; nn.xy=mat2(ca,sa,-sa,ca)*nn.xy; N2=normalize(nn); vec3 al=alb(mapUV(e),1.).rgb; float kd=h1(c+4.4); vec3 st=kd>.72?vec3(1.35,1.28,.98):kd>.4?vec3(1.02,1.22,.72):vec3(.86,1.08,.70); vC=vec4(uv.x<0.?vec3(.055,.045,.035):al*st*mix(.60,1.55,uv.y)*(.70+.65*uv.x),1.); }`;
  const LEAFY = 'n=normalize(n+(vec3(ns(vW.xz*2.7+vW.y),ns(vW.xz*2.9+9.-vW.y),ns(vW.zx*2.8+3.))-.5)*1.5); { float q=ns(vW.xz*3.1+vW.y*2.6)*.6+ns(vW.zx*7.3-vW.y*6.)*.4; if(abs(dot(normalize(vN2),d))<(q-.30)*.95) discard; g*=.45+1.1*q; }';
  plants(spray, SC, 0, 140, 256, BUSH, '', 6, { bush: true }); plants(dome(1), SC, 140, 620, 2048, BUSH, LEAFY, 6, { bush: true }); plants(dome(0), SC, 620, 1900, 8192, BUSH, 'g*=.62+.7*ns(vW.xz*1.3+vW.y*1.1);', 6, { bush: true });
  // yucca (Spanish dagger): a stem with a ball of stiff blades, on the dry ridges and hills
  const yucca = (() => { const p = [], n = [], u = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, b = (i + 1) / 6 * 6.283, q = [[Math.cos(a) * .045, Math.sin(a) * .045, 0], [Math.cos(b) * .045, Math.sin(b) * .045, 0], [Math.cos(b) * .06, Math.sin(b) * .06, .5], [Math.cos(a) * .06, Math.sin(a) * .06, .5]]; for (const j of [0, 1, 2, 0, 2, 3]) { p.push(...q[j]); n.push(Math.cos(a), Math.sin(a), 0); u.push(-1, .3); } } for (let i = 0; i < 130; i++) { const a = rnd() * 6.283, t = -1.1 + 2.3 * rnd(), c = Math.cos(t), dx = Math.cos(a) * c, dy = Math.sin(a) * c, dz = Math.sin(t), L = .40 + .14 * rnd(), w = .02, z0 = .34 + .3 * rnd(), s = rnd(); for (const q of [[-dy * w, dx * w, z0], [dy * w, -dx * w, z0], [dx * L, dy * L, z0 + dz * L * .8]]) { p.push(...q); n.push(dx, dy, dz + .3); u.push(s, .4 + .5 * s); } } return geom(p, n, u); })();
  plants(yucca, 17, 0, 520, 60, `e=(c+.5+(vec2(h1(c+.7),h1(c+5.9))-.5)*.9)*uCell; vec2 gv=textureLod(tV,mapUV(e),0.).rg; float gh=groundH(e), ds=distance(vec3(e,gh),uEye), off=coastOff(e); ok=step(.4,gv.x)*step(-.55,gh)*step(h1(c+8.),.42)*step(off,-150.)*smoothstep(uRing.y,uRing.y*.85,ds); if(ok>0.){ float s=(1.1+1.5*h1(c+6.))*ok, an=h1(c)*6.283, ca=cos(an), sa=sin(an); vec3 q=position; q.xy=mat2(ca,sa,-sa,ca)*q.xy; P=q*s; vec3 nn=normal; nn.xy=mat2(ca,sa,-sa,ca)*nn.xy; N2=normalize(nn); vC=vec4(uv.x<0.?vec3(.10,.08,.055):mix(vec3(.09,.13,.055),vec3(.21,.24,.12),uv.x),1.); }`, '', 4);

  // ---------- which blocks have anything on them: the thickest cover and the tallest plant in every 32 m
  const Q = 32; let heaps = null, QW = 0, QH = 0, qc = null, hs = null; const HA = (E, N) => { const x = (E - D.E0) / 4 - .5, y = (D.N1 - N) / 4 - .5, X = Math.min(D.w - 2, Math.max(0, Math.floor(x))), Y = Math.min(D.h - 2, Math.max(0, Math.floor(y))), f = Math.min(1, Math.max(0, x - X)), g = Math.min(1, Math.max(0, y - Y)), i = Y * D.w + X; return ((hs[i] * (1 - f) + hs[i + 1] * f) * (1 - g) + (hs[i + D.w] * (1 - f) + hs[i + D.w + 1] * f) * g) / 33; };
  L.at = (x, z) => D ? HA(...toMap(x, z)) : 0;          // how high the ground is at a place of the site as it was built
  L.load = async renderer => { try {
    const P = await unpack(), { box: b, W, H, pal, sea } = P.head, w = W / 2, h = H / 2; D = { E0: b.E0, E1: b.E1, N0: b.N0, N1: b.N1, w, h }; hs = await restore(P.h.subarray(0, w * h), P.h.subarray(w * h), w, h);
    const tex = (d, x, y, f, ty, lin, mip) => { const t = new THREE.DataTexture(d, x, y, f, ty); t.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : t.magFilter; t.generateMipmaps = !!mip; t.unpackAlignment = 1; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; t.image.data = null; t.source.data = { width: x, height: y, data: null }; }; return t; };
    const hf = new Uint16Array(w * h); for (let i = 0; i < hf.length; i++) hf[i] = THREE.DataUtils.toHalfFloat(hs[i] / 33); await pause();
    const c = new Uint8Array(W * H); for (let i = 0, j = 0; i < P.c.length; i++) { c[j++] = P.c[i] & 15; c[j++] = P.c[i] >> 4; } await pause();
    const vv = new Uint8Array(w * h * 2); QW = Math.ceil(w * 4 / Q); QH = Math.ceil(h * 4 / Q); qc = new Uint8Array(QW * QH); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = P.v[i] & 15, t = P.v[i] >> 4, q = (y * 4 / Q | 0) * QW + (x * 4 / Q | 0); vv[i * 2] = a * 17; vv[i * 2 + 1] = t * 17; if (a > qc[q]) qc[q] = a; } await pause();
    const tw = W / 4, th = H / 4, ch = []; for (let k = 0; k < 3; k++) ch.push(await restore(P.t.subarray(k * tw * th, (k + 1) * tw * th), null, tw, th)); const tt = new Uint8Array(tw * th * 4); for (let i = 0; i < tw * th; i++) { for (let k = 0; k < 3; k++) tt[i * 4 + k] = Math.max(0, Math.min(255, 128 + ch[k][i] * 3 * 128 / 90)); tt[i * 4 + 3] = 255; }
    const lb = await restore(P.l, null, W, H), ll = new Uint8Array(W * H), st = P.head.step; for (let i = 0; i < ll.length; i++) ll[i] = Math.min(255, lb[i] * st); await pause();
    const kk = new Int16Array(P.k.buffer), kf = Float32Array.from(kk, x => b.E0 + x / 4);
    U.tH.value = tex(hf, w, h, THREE.RedFormat, THREE.HalfFloatType, true); U.tC.value = tex(c, W, H, THREE.RedFormat, THREE.UnsignedByteType, false); U.tV.value = tex(vv, w, h, THREE.RGFormat, THREE.UnsignedByteType, true); U.tT.value = tex(tt, tw, th, THREE.RGBAFormat, THREE.UnsignedByteType, true); U.tL.value = tex(ll, W, H, THREE.RedFormat, THREE.UnsignedByteType, true, true); U.tK.value = tex(kf, 1, h, THREE.RedFormat, THREE.FloatType, false); U.uBox.value.set(b.E0, b.N0, b.E1, b.N1); U.uSea.value = sea; pal.forEach((p, i) => U.uPal.value[i].set(p[0] / 255, p[1] / 255, p[2] / 255));
    // the land as one picture for the distance, painted by the graphics card from classes and tints; its fourth channel says where water is
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); rt.texture.anisotropy = 8; const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { tC: U.tC, tT: U.tT, uPal: U.uPal }, depthTest: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D tC,tT; uniform vec3 uPal[16]; void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*2; vec3 s=vec3(0.); float w=0.; for(int y=0;y<2;y++) for(int x=0;x<2;x++){ int c=int(texelFetch(tC,p+ivec2(x,y),0).r*255.+.5); s+=uPal[c]*.25; if(c<2) w+=.25; } gl_FragColor=vec4(clamp(s+(texture2D(tT,u).rgb-128./255.)*(255./128.)*(90./255.),0.,1.),w); }' })), sc = new THREE.Scene(); q.frustumCulled = false; sc.add(q); const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, new THREE.Camera()); renderer.setRenderTarget(old); q.geometry.dispose(); q.material.dispose(); U.tA.value = rt.texture; U.tT.value.dispose(); U.tT.value = null;
    // all the bushes, found once by the graphics card and put in a list, neighbours together, in lots of 64 with the box each lot fills
    { const nx = Math.ceil((b.E1 - b.E0) / SC), ny = Math.ceil((b.N1 - b.N0) / SC), R = 256, c0 = Math.floor(b.E0 / SC), c1 = Math.floor(b.N0 / SC), all = new Uint8Array(nx * Math.ceil(ny / R) * R * 4), rt = new THREE.WebGLRenderTarget(nx, R, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), m = new THREE.ShaderMaterial({ uniforms: { ...U, uC: v(new THREE.Vector2()) }, depthTest: false, blending: THREE.NoBlending, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: NOISE + MAPS + 'uniform vec2 uC; uniform sampler2D tC; void main(){ vec2 c=floor(gl_FragCoord.xy)+uC; vec4 b=bush(c); if(b.w<=0.||texture2D(tC,mapUV(b.xy)).r*255.<1.5){ gl_FragColor=vec4(0.); return; } gl_FragColor=vec4(b.xy/SC-c,b.z/2.55,b.w/8.); }' }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(); q.frustumCulled = false; sc.add(q);
      for (let y = 0; y < ny; y += R) { m.uniforms.uC.value.set(c0, c1 + y); const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, new THREE.Camera()); renderer.readRenderTargetPixels(rt, 0, 0, nx, R, all.subarray(y * nx * 4, (y + R) * nx * 4)); renderer.setRenderTarget(old); await pause(); } rt.dispose(); m.dispose(); q.geometry.dispose();
      const out = [], bx = []; let k = 0, X = null; const shut = () => { while (out.length % (CH * 4)) out.push(0); if (X) bx.push(X); X = null; }; for (let J = 0; J < ny; J += 64) { for (let I = 0; I < nx; I += 64) { for (let j = J; j < J + 64; j += 8) for (let i = I; i < I + 64; i += 8) for (let y = j; y < Math.min(ny, j + 8); y++) for (let x = i; x < Math.min(nx, i + 8); x++) { const a = (y * nx + x) * 4; if (!all[a + 3]) continue; const E = (c0 + x + all[a] / 255) * SC, N = (c1 + y + all[a + 1] / 255) * SC; out.push(E, N, all[a + 2] / 100, all[a + 3] * 8 / 255); X ??= [E, N, E, N]; X[0] = Math.min(X[0], E); X[1] = Math.min(X[1], N); X[2] = Math.max(X[2], E); X[3] = Math.max(X[3], N); k++; if (out.length % (CH * 4) === 0) shut(); } shut(); } await pause(); }
      const f = new Float32Array(1024 * Math.ceil(out.length / 4096) * 4); f.set(out); U.tP.value = tex(f, 1024, f.length / 4096, THREE.RGBAFormat, THREE.FloatType, false); heaps = Float32Array.from(bx.flat()); L.bushes = k; }
    base.add(group); L.ready = true; L.born = performance.now(); } catch (e) { L.failed = true; console.warn('The landscape is not available', e.message); } };

  const hidden = (E0, N0, E1, N1, y0, y1) => { const [a, b] = toLocal(E0, N0), [c, d] = toLocal(E1, N0), [e, f] = toLocal(E0, N1), [g, h] = toLocal(E1, N1); box3.min.set(Math.min(a, c, e, g), y0, Math.min(b, d, f, h)); box3.max.set(Math.max(a, c, e, g), y1, Math.max(b, d, f, h)); for (const p of pl) { a3.set(p.normal.x > 0 ? box3.max.x : box3.min.x, p.normal.y > 0 ? box3.max.y : box3.min.y, p.normal.z > 0 ? box3.max.z : box3.min.z); if (p.distanceToPoint(a3) < 0) return true; } return false; };
  // before every picture: which pieces this camera sees. show = 0 to 1, 0 = the painted ground alone
  L.aim = (cam, show) => {
    const on = L.ready && show > 0 && L.on; group.visible = !!on; if (!on) return false; U.uFade.value = Math.min(show, (performance.now() - L.born) / 1200);
    base.updateWorldMatrix(true, false); group.matrixWorld.copy(base.matrixWorld); inv.copy(base.matrixWorld).invert(); eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); const [eE, eN] = toMap(eye.x, eye.z), eh = eye.y; U.uEye.value.set(eE, eN, eh); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(base.matrixWorld); fr.setFromProjectionMatrix(pm); for (let i = 0; i < 4; i++) pl[i].copy(fr.planes[i]);
    let n = 0; const T = tl.a, near = [1.7, 2.1, 2.6][quality()], split = (E, N, s) => { if (hidden(E, N, E + s, N + s, -3, 16)) return; const dx = Math.max(E - eE, 0, eE - E - s), dy = Math.max(N - eN, 0, eN - N - s), d = Math.hypot(dx, dy, Math.max(0, eh - 4)); if (d > 6500) return; if (s > 32 && d < s * near && n < 1000) { const h = s / 2; split(E, N, h); split(E + h, N, h); split(E, N + h, h); split(E + h, N + h, h); return; } if (n < 1024) { T[n * 4] = E; T[n * 4 + 1] = N; T[n * 4 + 2] = s; n++; } };
    for (let E = D.E0; E < D.E1 + 4096; E += 1024) for (let N = D.N0; N < D.N1; N += 1024) split(E, N, 1024); tile.instanceCount = n; tl.t.needsUpdate = true;
    const ql = quality(); for (const y of layers) { const B = y.cell * 16, R = y.r1 * (y.bush ? [.4, .75, 1][ql] : [0, .75, 1][ql]); let m = 0; y.m.uniforms.uRing.value.y = Math.max(1, R); if (y.bush && R > y.r0 && eh < R) { const a = y.l.a; for (let i = 0; i < heaps.length && m < y.max; i += 4) { const A = heaps[i], C = heaps[i + 1], E = heaps[i + 2], F = heaps[i + 3], dx = Math.max(A - eE, 0, eE - E), dy = Math.max(C - eN, 0, eN - F); if (dx * dx + dy * dy > R * R || (y.r0 && Math.hypot(Math.max(eE - A, E - eE), Math.max(eN - C, F - eN), Math.max(0, eh)) < y.r0) || hidden(A - 3, C - 3, E + 3, F + 3, -2, 13)) continue; a[m++ * 4] = i / 4; } y.l.t.needsUpdate = true; } else if (!y.bush && R > 0 && eh < R) { const a = y.l.a, r = Math.ceil(R / B), i0 = Math.floor(eE / B), j0 = Math.floor(eN / B); ring: for (let k = 0; k <= r; k++) for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i += Math.abs(j) === k ? 1 : 2 * k || 1) { const E = (i0 + i) * B, N = (j0 + j) * B, dx = Math.max(E - eE, 0, eE - E - B), dy = Math.max(N - eN, 0, eN - N - B), d = Math.hypot(dx, dy); if (d > R || Math.hypot(Math.max(Math.abs(E - eE), Math.abs(E + B - eE)), Math.max(Math.abs(N - eN), Math.abs(N + B - eN))) < y.r0 * .8) continue; const x0 = Math.max(0, (E - D.E0) / Q | 0), x1 = Math.min(QW - 1, (E + B - D.E0) / Q | 0), y0 = Math.max(0, (D.N1 - N - B) / Q | 0), y1 = Math.min(QH - 1, (D.N1 - N) / Q | 0); let some = false; for (let q = y0; q <= y1 && !some; q++) for (let p = x0; p <= x1; p++) if (qc[q * QW + p] > 0) { some = true; break; } if (!some || hidden(E - 2, N - 2, E + B + 2, N + B + 2, -2, 13)) continue; a[m * 4] = (i0 + i) * 16; a[m * 4 + 1] = (j0 + j) * 16; if (++m >= y.max) break ring; } y.l.t.needsUpdate = true; } y.g.instanceCount = m * (y.bush ? CH : 256); y.mesh.visible = m > 0; y.shown = m; }
    L.tiles = n; return true;
  }; L.layers = layers;
  return L;
}
