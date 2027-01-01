// The hull: its outline, the steel, frost, traces of re-entry and the heat shield
import * as THREE from 'three';
import { shapes } from '../inside.js';
import { PHONE, dots as dotsOf } from '../phone.js';
import { createFuel } from '../propellant.js';
import { satStack } from '../starlink.js';
import { fall, sim, fly, sceneT, after, tileCount, state, clamp, lerp, rad, smooth, rnd, rr, S, body, BEND, CUTZ, RINGH } from '../app.js';
export { R, H, NOSE, radius, FACE, at, SPLIT, std, steel, black, dark, bronze, uSlot, parts, part, matA, matB, matHole, matDoor, hat, HATY, lids,
  tallAt, frostS, frostB, frostK, frostLine, fuel, frosty, uBurn, uWear, uStk, uHol, LOST, rollWear, scarred, flows, burnt, burnStep, bay,
  liner, door, PITCH, SLOT, rack, uHeat, TW, tileMat, tileMesh, tiles, TILE };

// Starship V3 (Block 3) upper stage, in metres. z in the comments = height above the aft skirt's bottom edge.
// Angles are measured from the LEEWARD centreline (the bare steel side, which faces the camera).
// Figures: github.com/spacecraft-models/starship dimensions.md, Ringwatchers, NSF photo of Ship 39 (Feb 2026).

// ---------- hull profile: 9 m barrel, then a tangent ogive from 38.4 m to 52.1 m with a small rounded tip
const R = 4.5, H = 52.1, NOSE = 38.4, OL = 14.15, RHO = (R * R + OL * OL) / (2 * R), TIP = (OL * OL - (H - NOSE) ** 2) / (2 * RHO - 2 * (H - NOSE)), TC = H - NOSE - TIP, TT = TC * RHO / (RHO - TIP);
const radius = z => { const h = z - NOSE; return h <= 0 ? R : h > TT ? Math.sqrt(Math.max(0, TIP * TIP - (h - TC) ** 2)) : Math.sqrt(RHO * RHO - h * h) + R - RHO; };   // the tip is a ball tangent to the ogive, so there is no step
// Tile line, read off NSF's flight-ready photos and those of Ship 42 on the tower: beside the aft flaps the steel is bare right up to the hinge; it slopes in at the catch pins, then runs out to the flap hinge; the tip is tiled all round.
const CAP = 48.1, line = [[0, 88], [13.6, 88], [14.2, 77], [37.2, 77], [38.9, 50], [42.1, 50], [43.4, 80], [CAP, 78]];
const tileEdge = z => { if (z > CAP) return 0; let i = 0; while (i < line.length - 2 && z > line[i + 1][0]) i++; const [a, p] = line[i], [b, q] = line[i + 1]; return rad(lerp(p, q, clamp((z - a) / (b - a), 0, 1))); };
const BLANK = 51.55;                                                   // above this the nose is one smooth cap instead of tiles
const RING = 1.83, FACE = rad(95);
const at = (a, z, out = 0) => new THREE.Vector3(Math.sin(a) * (radius(z) + out), z, Math.cos(a) * (radius(z) + out));

// ---------- steel textures for the leeward side, drawn in metres (x = angle * 4.5, y = z)
function steelTex(z0, z1) {
  const W = PHONE ? 1024 : 4096, N = dotsOf(4096), X = 2 * FACE * R, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = N; const g = c.getContext('2d'); g.setTransform(W / X, 0, 0, -N / (z1 - z0), W / 2, N * z1 / (z1 - z0)); return [c, g]; };
  const [cc, c] = mk(), [rc, r] = mk(), [bc, b] = mk(), L = -X / 2;
  b.fillStyle = '#808080'; b.fillRect(L, z0, X, z1 - z0);
  const mark = (x, z, w, h, col = 'rgba(50,48,52,.55)', hi = '#b8b8b8') => { c.fillStyle = col; c.fillRect(x, z, w, h); b.fillStyle = hi; b.fillRect(x, z, w, h); };
  const bands = []; for (let z = 0; z < NOSE - .1; z += RING) bands.push([z, z + RING]); bands.push([NOSE, 45.6], [45.6, H]);
  for (const [a, e] of bands) { const l = rr(196, 216) | 0; c.fillStyle = `rgb(${l},${l + 1},${l + 4})`; c.fillRect(L, a, X, e - a + .02); r.fillStyle = `rgb(0,${rr(70, 88) | 0},255)`; r.fillRect(L, a, X, e - a + .02); }
  for (let i = 0; i < 9000; i++) { const x = L + rnd() * X, z = rr(z0, z1); c.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(30,40,55,.05)'; c.fillRect(x, z, rr(.1, 1.2), .008); r.fillStyle = `rgba(0,${rnd() < .5 ? 60 : 140},255,.09)`; r.fillRect(x, z, rr(.2, 1.4), .014); }
  for (let i = 0; i < 260; i++) { const x = L + rnd() * X, z = rr(z0, z1), q = rr(.3, 1.1), g = b.createRadialGradient(x, z, 0, x, z, q), v = rnd() < .5 ? '255,255,255' : '0,0,0'; g.addColorStop(0, `rgba(${v},.09)`); g.addColorStop(1, `rgba(${v},0)`); b.fillStyle = g; b.fillRect(x - q, z - q, 2 * q, 2 * q); }
  // ring welds and staggered vertical welds
  bands.forEach(([a, e], i) => { c.fillStyle = 'rgba(150,115,75,.12)'; c.fillRect(L, a - .06, X, .12); mark(L, a - .012, X, .024); if (a < NOSE) mark((i % 2 ? 1.3 : -2.6), a, .016, e - a, 'rgba(50,48,52,.35)'); });
  // nosecone gores: 18 lower panels, 16 upper
  for (let i = -9; i <= 9; i++) mark(i * rad(20) * R, NOSE, .02, 7.2, 'rgba(50,48,52,.4)'); for (let i = -8; i <= 8; i++) mark((i + .5) * rad(22.5) * R, 45.6, .02, 7, 'rgba(50,48,52,.4)');
  // stringer weld marks: vertical rows of dots, not on the clean centre of the nosecone
  const dots = (x, a, e, s = .13) => { for (let z = a + .08; z < e; z += s) { c.fillStyle = 'rgba(45,42,45,.5)'; c.fillRect(x, z, .022, .05); b.fillStyle = '#505050'; b.fillRect(x, z, .022, .05); } };
  for (let i = -17; i <= 17; i++) { const x = i * .42 + .1; for (let z = 0; z < NOSE - .1; z += RING) if (!(z > 34 && z < 36.5)) dots(x, z + .12, z + RING - .12, z > 32 ? .12 : .2); }
  for (let i = -17; i <= 17; i++) dots(i * .42 + .1, 34.75, 35.15); for (let i = -17; i <= 17; i++) dots(i * .42 + .1, 36.45, 36.7);
  // slotted bands seen round the leeward side
  for (const [a, e, s] of [[32.35, 33.25, .16], [21.2, 21.7, .2], [28.95, 29.45, .2], [3.8, 4.75, .14]]) for (let x = L; x < -L; x += s) { mark(x, a, s * .5, e - a, 'rgba(228,230,232,.75)', '#a0a0a0'); mark(x + s * .55, a, s * .3, e - a, 'rgba(40,42,46,.6)', '#404040'); }
  // doubler plate round the payload door
  c.strokeStyle = 'rgba(60,58,62,.5)'; c.lineWidth = .025; c.beginPath(); c.roundRect(-4.85, 34.95, 9.7, 1.62, .7); c.stroke();
  // dark underlay beneath the tiles
  for (let z = z0; z < z1; z += .02) { const e = (tileEdge(z) + .012) * R; for (const [g, col] of [[c, '#08090b'], [r, 'rgb(0,205,0)'], [b, '#606060']]) { g.fillStyle = col; g.fillRect(L, z, -e - L, .025); g.fillRect(e, z, -L - e, .025); } }
  const T = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  // roughness lives in green and metal in blue, so the dents fit in red: one picture on the graphics card instead of three
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'multiply'; b.fillStyle = '#f00'; b.fillRect(0, 0, W, N); r.setTransform(1, 0, 0, 1, 0, 0); r.globalCompositeOperation = 'lighter'; r.drawImage(bc, 0, 0); bc.width = bc.height = 1;
  const all = T(rc); return { map: T(cc, 1), roughnessMap: all, metalnessMap: all, bumpMap: all };
}
const SPLIT = 25.6, texA = steelTex(0, SPLIT), texB = steelTex(SPLIT, H);
const steelM = t => new THREE.MeshStandardMaterial({ ...t, bumpScale: 1.6, metalness: 1, roughness: 1, side: THREE.DoubleSide });
const std = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
const steel = std(0xcfd3d9, 1, .3), black = std(0x0c0d0f, 0, .7, { side: THREE.DoubleSide }), dark = std(0x24262b, .7, .5), bronze = std(0xa9784a, 1, .4), foil = std(0xd8d2d0, 1, .35);

// payload door: the same slot shape is cut out of the hull and kept in the door panel
const uSlot = { value: new THREE.Vector3(35.75, .435, 0) };  // centre height, half height
function slotted(m, keep) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, BEND); s.uniforms.uSlot = uSlot;
    s.vertexShader = 'varying vec3 vP; attribute float absZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = vec3(position.x, absZ, position.z);');
    s.fragmentShader = 'varying vec3 vP; uniform vec3 uSlot;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `
      vec2 sq = abs(vec2(atan(vP.x, vP.z)*4.5, vP.y - uSlot.x)) - vec2(4.4 - min(uSlot.y,.55), uSlot.y - min(uSlot.y,.55));
      float sd = length(max(sq,0.)) + min(max(sq.x,sq.y),0.) - min(uSlot.y,.55);
      if (vP.z > 0. && ${keep ? 'sd > -.02' : 'sd < 0.'}) discard;`).replace('#include <color_fragment>', `#include <color_fragment>\n diffuseColor.rgb *= vP.z > 0. ? mix(.25, 1., smoothstep(0., .07, abs(sd))) : 1.;`);
  };
  m.customProgramCacheKey = () => 'slot' + keep; return m;
}

const parts = [];
function part(o, power = 1, cz = 0, cp = null) {       // anything registered here flies off in an explosion
  const p = cp || o.position.clone(); if (cz) p.y = cz;
  parts.push({ o, pos: o.position.clone(), quat: o.quaternion.clone(), v: new THREE.Vector3(p.x * .55 || rr(-2, 2), (p.y - 30) * .5 + rr(0, 4), p.z * .4 + rr(-3, 2)).multiplyScalar(1.5 * power), ax: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), w: rr(1.2, 3.2) });
  body.add(o); return o;
}
function skin(z0, z1, a0, a1, mat, seg, rOff = 0) {
  const mid = (z0 + z1) / 2, n = z1 > NOSE ? 60 : z0 < CUTZ && z1 > CUTZ ? 64 /* fine enough that the ring V1 lacks is taken out at the same height here as from the tiles */ : 4, pts = [];
  for (let i = 0; i <= n; i++) { const s = i / n, z = z1 > NOSE ? z0 + (z1 - z0) * Math.sin(s * Math.PI / 2) : lerp(z0, z1, s); pts.push(new THREE.Vector2(Math.max(radius(z) + rOff, 1e-3), z - mid)); }
  const g = new THREE.LatheGeometry(pts, seg, a0, a1 - a0), p = g.attributes.position, uv = g.attributes.uv, abs = new Float32Array(p.count), lo = z0 < SPLIT - .01 ? 0 : SPLIT, hi = lo ? H : SPLIT;
  for (let i = 0; i < p.count; i++) { const z = p.getY(i) + mid; abs[i] = z; uv.setXY(i, (lerp(a0, a1, uv.getX(i)) + FACE) / (2 * FACE), (z - lo) / (hi - lo)); }
  g.setAttribute('absZ', new THREE.BufferAttribute(abs, 1)); const m = new THREE.Mesh(g, mat); m.position.y = mid; return m;
}
const matA = steelM(texA), matB = steelM(texB), matHole = slotted(steelM(texB), false), matDoor = slotted(steelM(texB), true);
// the top of the nose is a piece of its own, so that a sneeze can pop it off
const CUT = 47.4; let hat = null;
// the six real barrel sections: AX:4, A3+A2:7, CX:3, FX:4, payload bay N:3, nosecone
for (const [a, b] of [[0, 7.3], [7.3, 20.1], [20.1, 25.6], [25.6, 32.9], [32.9, 38.4], [38.4, CUT], [CUT, H]]) {
  const g = new THREE.Group(), f = skin(a, b, -FACE, FACE, a < SPLIT - .1 ? matA : a === 32.9 ? matHole : matB, 160), w = skin(a, b, FACE, 2 * Math.PI - FACE, black, 120);
  g.position.y = (a + b) / 2; f.position.y = w.position.y = 0; { const z = w.geometry.attributes.absZ, p = w.geometry.attributes.position, A = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) A.set([p.getX(i), z.getX(i), p.getZ(i), 2], i * 4); w.geometry.setAttribute('aFl', new THREE.BufferAttribute(A, 4)); } g.add(f, w); part(g, 1, 0); if (a === CUT) hat = g;
}
const HATY = hat.position.y, lids = [-.06, .02].map((d, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(radius(CUT) - .03, 64).rotateX(-Math.PI / 2), std(0x2b2f36, .6, .6, { side: THREE.DoubleSide })); m.visible = false; m.position.y = CUT + d - (i ? HATY : 0); (i ? hat : body).add(m); return m; });      // closes the ship and the loose tip while they are apart
// ---------- frost. Four tanks, each frosting from its own floor up to its liquid level: (oxygen floor, oxygen level, methane floor, methane level)
// How high the liquid stands comes from the volume of the real tank shapes (fluid.js), the same for the frost, the loading graphic and the see-through hull. The booster's methane comes in at the foot of the wide tube through the oxygen tank: that fills first, unseen from outside
const UPW = new THREE.Vector3(0, 1, 0), tallAt = (kind, n, f) => { const s = shapes(kind, S[kind])[n], t = s.tall ??= Array.from({ length: 41 }, (_, i) => i ? s.wide(UPW, i / 40) : s.ymin), k = clamp(s.big(clamp(f, 0, 1)), 0, 1) * 40, i = Math.min(39, Math.floor(k)); return lerp(t[i], t[i + 1], k - i); };
const frostS = { value: new THREE.Vector4() }, frostB = { value: new THREE.Vector4() }, frostK = { value: new THREE.Vector2(0, 0) }, frostLine = { value: new THREE.Vector4(-1, -1, 0, -1) };
const fuel = createFuel();
function frosty(m, height, lv, k, attr = '') {
  const prev = m.onBeforeCompile; m.onBeforeCompile = function (s) { prev.call(this, s); Object.assign(s.uniforms, { uFrost: lv, uFrostK: frostK }); s.vertexShader = attr + 'varying vec2 vFr;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFr=vec2(atan(position.x,position.z)*4.5,' + height + ');');
    s.fragmentShader = `varying vec2 vFr; uniform vec4 uFrost; uniform vec2 uFrostK; float fh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float fz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y);}
      float tankFrost(float a,float b){ if(b<=a+.02) return 0.; float z=vFr.y+(fz(vec2(vFr.x*.8,1.))-.5)*.30+(fz(vec2(vFr.x*6.,2.))-.5)*.22, rib=fz(vec2(vFr.x*9.,3.)), low=smoothstep(a-1.4*rib,a+2.4,vFr.y+.9*(fz(vec2(vFr.x*2.6,5.))-.5)); return low*(1.-smoothstep(b-.10,b+.05,z))*(.50+.50*smoothstep(0.,4.5,b-vFr.y)); }\n` + s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      { float f=max(tankFrost(uFrost.x,uFrost.y),tankFrost(uFrost.z,uFrost.w))*uFrostK.${k}; if(f>.003){ float st=fz(vec2(vFr.x*5.,vFr.y*.35)), gr=fz(vFr*19.), sn=fz(vFr*vec2(1.3,.8)+fz(vFr*3.)*1.2), crust=smoothstep(.34,.72,sn*.6+fz(vFr*5.5)*.4); f=clamp(f*mix(.80+.26*st,.62+.55*crust+.12*st,ROUGH),0.,1.); vec3 ice=mix(vec3(.80,.835,.87)*(.95+.06*gr),mix(vec3(.66,.70,.75),vec3(.93,.95,.97),crust)*(.92+.12*gr),ROUGH); diffuseColor.rgb=mix(diffuseColor.rgb,ice,f); roughnessFactor=mix(roughnessFactor,.93,f); metalnessFactor=mix(metalnessFactor,0.,f); } }`); }; m.defines = { ...m.defines, ROUGH: k === 'y' ? '1.' : '.15' }; m.customProgramCacheKey = () => 'frost' + height + k; return m;
}
frosty(matA, 'absZ', frostS, 'x', 'attribute float absZ; '); frosty(matB, 'absZ', frostS, 'x', 'attribute float absZ; ');
// ---------- what re-entry leaves behind, after the pictures of Ship 42 on the tower: oxide films on the bare steel that shine like oil on water (strongest on the flaps, a gold and violet fringe along the tiles on the hull), soot drawn out along the airflow, ash and one long rust streak on the shield
const uBurn = { value: 0 };
// no two ships come home looking the same: rainbow, soot, ash, and a number that shifts every pattern; then up to two tiles that were lost (how far round the shield in metres, how high, how wide the rust behind it, how strong; a width below 0 = the tile sat on a flap), with the way the rust leans
const uWear = { value: new THREE.Vector4(1, 1, 1, 0) }, uStk = { value: [new THREE.Vector4(), new THREE.Vector4()] }, uLean = { value: new THREE.Vector2() };
// uHol: from metres round and up to metres on the face of that tile. uFw: where the front flaps stand, from, to and how far round, and how much of the hull is left out (V1). LOST: every tile that can go; v 1 = only on V1, 2 = not on V1
const uHol = { value: [new THREE.Vector4(1, 0, 0, 1), new THREE.Vector4(1, 0, 0, 1)] }, uFw = { value: new THREE.Vector4() }, BU = { uBurn, uWear, uStk, uLean, uHol, uFw }, LOST = [];
function rollWear() {
  const r = Math.random, rr = (a, b) => a + (b - a) * r(), one = S.ship === 1, can = LOST.filter(t => !t.v || (t.v === 1) === one), st = i => { const t = can[Math.floor(r() * can.length)]; uStk.value[i].set(t.s, t.y, rr(.6, 1.25) * (t.flap ? -1 : 1), rr(.55, 1)); uHol.value[i].set(...t.m); };
  if (one) uFw.value.set(39.5, 46.9, rad(91), RINGH); else uFw.value.set(43.3, 48.6, rad(98), 0);
  uWear.value.set(rr(.35, 1.2), rr(.15, 1.35), rr(.2, 1.3), rr(0, 40)); uStk.value.forEach(v => v.set(0, -99, 1, 0)); uLean.value.set(rr(-.06, .06), rr(-.06, .06));
  if (r() < .3) { st(0); if (r() < .25) st(1); }
}
// sw: the ship comes in with its nose up, some 50 to 60 degrees to the air. So the air does not run straight round the hull but slides towards the tail as it goes: from the middle of the shield out and down. f = angle round from there; y + sw(f) stays the same along one such line
const BURN = 'uniform float uBurn; uniform vec4 uWear,uStk[2],uHol[2]; uniform vec4 uFw; uniform vec2 uLean; varying vec3 vBu; float bh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float bz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y);} vec3 film(float d){return .5+.5*cos(6.2832*d*vec3(1.54,1.89,2.22));} float sw(float f){float t=tan(clamp(f,0.,2.6)*.5);return .68*log(t*t+.07);}\n' + `
// A lost tile and the rust behind it. Every part of the shield knows where it lies in the flow, f = metres round from the middle of the shield, metres up, how much rust gets there. The hull works that out itself (hullFl); flaps and their fairings carry it along (aFl, w = 3)
vec3 hullFl(vec3 p){ float a=atan(p.x,-p.z), b=abs(a); return vec3(a*length(p.xz),p.y,(1.-smoothstep(2.2,2.9,b))*(1.-smoothstep(48.5,51.4,p.y))
  /* behind a flap no air comes past: what would get there runs out over the flap */ *(1.-smoothstep(1.40,1.50,b)*(1.-smoothstep(13.8,14.9,p.y)))*(1.-smoothstep(uFw.z-.09,uFw.z-.01,b)*smoothstep(uFw.x-.4,uFw.x,p.y)*(1.-smoothstep(uFw.y,uFw.y+.6,p.y)))); }
float cutH(float y){ return y-clamp(y-18.3+uFw.w,0.,uFw.w); }
void scar(vec3 f,float flap,float under,inout vec3 c,inout float ro,inout float me){ if(uBurn<.1) return; float on=smoothstep(.10,.13,uBurn), grow=smoothstep(.11,.6,uBurn);
  for(int i=0;i<2;i++){ vec4 q=uStk[i]; if(q.w<.01||q.z<0.&&flap<.5) continue;
    // along the flow and across it: round the barrel and down towards the tail, on the nose straight away from the spot where the air parts
    float sg=q.x<0.?-1.:1., k=smoothstep(36.,41.,q.y), fl=float(i)*7.+uWear.w; vec2 o=vec2(q.x,q.y-39.2), e=normalize(o+vec2(0.,1e-4)), g=vec2(f.x-q.x,cutH(f.y)-cutH(q.y));
    float d=mix(g.x*sg,dot(g,e),k), sk=mix(g.y+sw(abs(f.x)/4.5)-sw(abs(q.x)/4.5),e.x*g.y-e.y*g.x,k)+uLean[i]*d*1.7;
    float L=mix(8.,15.,q.w), wd=(.11+.115*min(d,7.))*abs(q.z);
    if(d>0.&&d<L&&abs(sk)<wd*1.6+.3){ float wob=(bz(vec2(d*.55,fl))-.5)*.5*smoothstep(0.,4.,d), x=(sk+wob)/wd, n1=bz(vec2(x*3.5+fl,d*.45)), n2=bz(vec2(sk*26.,d*.9+fl));
      float st=smoothstep(0.,.3,d)*(1.-smoothstep(.15,1.05,abs(x)+.75*(n1-.5)))*mix(.95,.45+.75*n1,smoothstep(.5,4.,d))*(.72+.4*n2)*exp(-d/(L*.45))*(1.-smoothstep(.45*L,L,d));
      vec3 rust=mix(vec3(.30,.075,.020),vec3(.17,.085,.036),smoothstep(1.,7.,d)); st=clamp(st*q.w*1.15*f.z*grow,0.,.92); if(me>.4) st=1.-(1.-st)*(1.-st); /* on bright steel the same rust shows less */ c=mix(c,rust*(.7+.6*n2),st); ro=mix(ro,.85,st); me=mix(me,0.,st); }
    // the hole: the white ablative layer under the tiles, charred along its edge and where the air leaves it
    if(under>.5&&(flap>.5)==(q.z<0.)&&dot(g,g)<.2){ vec2 h=vec2(dot(uHol[i].xy,g),dot(uHol[i].zw,g)), a=abs(h); float hx=max(a.x,a.x*.5+a.y*.866), n=bz(h*38.+fl), m=bz(h*90.+fl), w=(1.-smoothstep(.132,.142,hx))*on;
      vec3 ab=vec3(.74,.725,.69)*(.86+.2*m); ab=mix(ab,vec3(.20,.13,.085),.75*smoothstep(.05,.15,d+.09*(n-.5))*grow); ab*=mix(1.,.16,smoothstep(.080,.126,hx+.035*(n-.5))); c=mix(c,ab,w); ro=mix(ro,.95,w); me=mix(me,0.,w); }
  } }
`;
// gives a material of the shield the hole and the rust. aFl: w = 2: x, height, z on the hull; w = 3: the place in the flow, see above; anything else (also a part without it): none
function scarred(m) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, BEND, BU); s.vertexShader = 'attribute vec4 aFl; varying vec4 vFl;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFl=aFl;');
    s.fragmentShader = 'varying vec4 vFl;\n' + BURN + s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n if(vFl.w>1.5) scar(vFl.w>2.5?vFl.xyz:hullFl(vFl.xyz),step(2.5,vFl.w),1.,diffuseColor.rgb,roughnessFactor,metalnessFactor);'); };
  m.customProgramCacheKey = () => 'scar'; m.userData.join = true; return m;
}
// f(x, y, z, i) = [metres round, height] for each point of a part, w as above
function flows(o, f, w = 3) { const p = o.geometry.attributes.position, A = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const [a, b, c = 1] = f(p.getX(i), p.getY(i), p.getZ(i), i); A.set([a, b, c, w], i * 4); } o.geometry.setAttribute('aFl', new THREE.BufferAttribute(A, 4)); return o; }
scarred(black);
function burnt(m, hull) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = function (s) { prev.call(this, s); Object.assign(s.uniforms, BU); s.vertexShader = 'varying vec3 vBu;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBu=' + (hull ? 'vec3(position.x,absZ,position.z);' : 'position;'));
    s.fragmentShader = BURN + s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n if(uBurn>.003){ ' + (hull ? `float a=atan(vBu.x,vBu.z), y=vBu.y+sw(3.1416-abs(a)), x=a*4.5, e=abs(a)/${tileEdge(20).toFixed(3)}, w=bz(vec2(x*.24+3.+uWear.w,y*.5)), k=smoothstep(.42,1.,e+.34*(w-.5));
        float d=.06+(.40+.30*uWear.x)*k*k+.20*w, am=uWear.x*(.22+.78*k)*(.55+.45*bz(vec2(x*.3,y*.8+7.+uWear.w)));
        /* the air comes round from the shield, so the soot does too: tongues that start at the tiles and run round the hull, each as far as it got */ float t1_=bz(vec2(y*1.15+uWear.w,x*.10+11.)), t2_=bz(vec2(y*4.6+uWear.w,x*.22+3.)), rc=.30+.62*t1_; float so=smoothstep(1.-rc,1.04,e)*smoothstep(.30,.78,t1_*.55+t2_*.45)*.95+smoothstep(.80,1.02,e+.30*bz(vec2(y*1.7+uWear.w,x*.5)))*.6;`
      : `float x=abs(vBu.x), y=vBu.y, w=bz(vec2(x*.7+2.+uWear.w,y*.42)), v=bz(vec2(x*1.9,y*1.1+5.));
        float d=.20+.24*x+.55*w+.16*v, am=uWear.x, so=smoothstep(.55,.95,bz(vec2(x*.8,(y+.42*x)*2.6))*.7+v*.3)*.35;`) + `
      vec3 c=mix(vec3(1.),${hull ? '.50+.62*film(d)' : '.62+.46*film(d)'},min(1.,am)*uBurn); so=clamp(so*uWear.y,0.,1.)*uBurn; diffuseColor.rgb*=c*mix(vec3(1.),vec3(.20,.18,.165),so)*mix(1.,1.-.16*uWear.y,uBurn); roughnessFactor=mix(roughnessFactor,.72,so*.8); metalnessFactor=mix(metalnessFactor,${hull ? 'metalnessFactor' : '.85'},uBurn)*mix(1.,.72,so); ${hull ? 'scar(hullFl(vBu),0.,1.,diffuseColor.rgb,roughnessFactor,metalnessFactor);' : ''} }`); };
  m.customProgramCacheKey = function () { return key.call(this) + (hull ? 'burnH' : 'burnF'); }; return m;
}
for (const m of [matA, matB, matHole, matDoor]) burnt(m, true);
// how burnt the ship is: a film mission by its clock, a flight of your own by the seconds it has really spent in the plasma, and a scene by where in the flight it stands
const burnAt = { t: null, k: '', c: 0 }, BURNT = { reentry: .45, mentry: .45, flop: 1, mflop: 1, caught: 1, mars: 1 };
function burnStep(P) {
  // a new ship for every new descent; the look then stays the same all the way down, also when a flight is handed over to the landing
  { const k = sim || fly >= 0 || after || fall?.game?.cat ? 'flight' : S.scene, g = fall?.game?.cat ? fall.game : null, again = burnAt.v !== S.ship || k !== 'flight' && (k !== burnAt.k || sceneT < burnAt.c) || g && burnAt.g && g !== burnAt.g; if (again || uBurn.value === 0) if (again || k !== burnAt.k || burnAt.dirty) { rollWear(); burnAt.dirty = false; } burnAt.k = k; burnAt.v = S.ship; burnAt.c = sceneT; burnAt.g = g; }
  const s = sim?.s; if (!s) burnAt.t = null; if (!P) { uBurn.value = 0; return; }
  if (s) { if (s.mode === 'pad' || !s.stage) uBurn.value = 0; else if (burnAt.t != null) uBurn.value = Math.min(1, uBurn.value + clamp(s.t - burnAt.t, 0, 60) * (s.pl || 0) / 170); burnAt.t = s.t; }
  else if (fly >= 0) uBurn.value = P.boost ? 0 : P.label ? smooth(P.f, 186, 221) : fall?.game?.cat ? 1 : uBurn.value;
  else uBurn.value = fall?.game?.cat ? 1 : BURNT[S.scene] || 0;
  if (uBurn.value > 0) burnAt.dirty = true;
}
// payload bay interior, door and the Starlink stack behind it
const bay = new THREE.Group(); body.add(bay);
// its wall has the same slot as the hull and lies right behind it: from the side you look in at one end of the slot and out at the other
const liner = new THREE.Mesh(new THREE.CylinderGeometry(4.45, 4.45, 8.06, 120, 1, false), slotted(std(0x24262c, .5, .7, { side: THREE.BackSide, emissive: 0x2a1206, emissiveIntensity: .5 }), false)); liner.position.y = 37.2; { const p = liner.geometry.attributes.position; liner.geometry.setAttribute('absZ', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => p.getY(i) + 37.2), 1)); } part(liner, .5);
const door = new THREE.Group(), doorSkin = skin(33, 36.6, -rad(58), rad(58), matDoor, 120, -.015); door.add(doorSkin); part(door, 1.6, 36);
// The dispenser: 26 V3 satellites racked upward from the slot into the nose. The bottom one is pushed out, then the rest move down one place.
const PITCH = .27, SLOT = 35.48, rack = satStack(26, PITCH); rack.position.set(0, SLOT, .35); bay.add(rack);
{ const tr = std(0xa9adb4, .9, .4), b = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tr); m.position.set(x, y, z); bay.add(m); };
  for (const x of [-3.62, 3.62]) { for (const z of [-1.1, 1.6]) b(.12, 7.6, .16, x, 38.9, z); b(.16, .5, 3.4, x, 35, .2); for (let i = 0; i < 6; i++) b(.1, .1, 2.8, x, 36 + i * 1.3, .25); }
  for (const z of [-1.4, 1.75]) { b(7.3, .1, .12, 0, 34.95, z); b(7.3, .1, .12, 0, 34.4, z); for (let i = -6; i <= 6; i++) b(.07, .5, .07, i * .58, 34.67, z); }
  for (const x of [-2.4, 0, 2.4]) b(.2, .06, 3.3, x, 35.2, .2); }
part(bay, 1.2, 34);

// ---------- heat shield: hexagonal tiles 0.25 m across, about 17,000 of them, animated on the GPU when it blows up
const uD = { value: 0 }, uDrop = { value: 0 }, uHeat = { value: 0 }, TW = .25;
const tileMat = std(0xffffff, 0, .72, { flatShading: true, envMapIntensity: .45 });
tileMat.onBeforeCompile = s => {
  Object.assign(s.uniforms, BEND, { uD, uDrop, uHeat }, BU);
  s.vertexShader = 'uniform float uD,uDrop; varying float vHeat; varying vec4 vFl; attribute vec3 aV; attribute vec4 aX,aFl;\n' + BURN + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; { float a = aX.w*uD, c = cos(a), n = sin(a); transformed = transformed*c + cross(aX.xyz, transformed)*n + aX.xyz*dot(aX.xyz, transformed)*(1.-c); }
      { vec3 o=instanceMatrix[3].xyz, l=mat3(instanceMatrix)*position; bool fp=aFl.w>2.5; vec3 f=fp?aFl.xyz:hullFl(o); for(int i=0;i<2;i++) if(uStk[i].w>.01&&(uStk[i].z<0.)==fp&&distance(f.xy,uStk[i].xy)<.05) transformed*=1.-smoothstep(.10,.13,uBurn); /* this one is lost */ vFl=fp?vec4(aFl.x+l.x*sign(aFl.x),aFl.y+l.y,aFl.z,3.):vec4(hullFl(o+l),2.); }`)
    .replace('#include <project_vertex>', `vec4 mvPosition = instanceMatrix*vec4(transformed,1.); vBu = mvPosition.xyz; mvPosition.xyz += aV*uD; mvPosition.y += uDrop*step(.001,dot(aV,aV)); vHeat = smoothstep(.45,-.7,normalize((instanceMatrix*vec4(0.,1.,0.,0.)).xyz).z); { vec3 bn=vec3(0.,1.,0.); mvPosition = viewMatrix*shipBend(modelMatrix*mvPosition,bn); } gl_Position = projectionMatrix*mvPosition;`);
  s.fragmentShader = 'uniform float uHeat; varying float vHeat; varying vec4 vFl;\n' + BURN + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uHeat*vec3(1.,.40,.20)*(.001+.040*vHeat*vHeat*vHeat*vHeat);').replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    if(uBurn>.003){ float y=vBu.y, x=atan(vBu.x,-vBu.z)*4.5, ys=y+sw(abs(x)/4.5), xn=atan(vBu.x,-vBu.z)*length(vBu.xz), n2=bz(vec2(x*6.,y*.7));
      // the air meets the middle of the shield, parts there and runs round both sides. On the nose it fans out from one spot, over the tip as well
      vec2 f=vec2(xn,y-39.2); float nose=smoothstep(35.5,40.5,y), r=length(f), an=atan(f.x,f.y), side=abs(x)/7.1, n=mix(bz(vec2(x*.17+uWear.w,ys*1.25)),bz(vec2(an*7.+uWear.w,r*.22)),nose), fine=mix(bz(vec2(x*.42+3.,ys*6.5+uWear.w)),bz(vec2(an*34.+uWear.w,r*.55)),nose), ash=smoothstep(.42,.9,n*.62+fine*.38)*(.55+.45*smoothstep(.15,.9,side));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.058,.056),min(1.,ash*.75*uWear.z)*uBurn);
      // the white filler between the tiles burns off and is laid down as short white streaks behind every gap: thick on the nose, a breath of it on the barrel
      { float cell=mix(floor(x/.5),floor(r/.95+bh(vec2(floor(an*(34.+30.*step(5.,r))),3.))),nose), g1=mix(fract(x*sign(x)/.5),fract(r/.95+bh(vec2(floor(an*(34.+30.*step(5.,r))),3.))),nose), id=mix(floor(ys/.125),floor(an*(34.+30.*step(5.,r))),nose), h=bh(vec2(cell,id)+uWear.w), wt=step(mix(.86,.60,nose),h)*smoothstep(0.,.08,g1)*(1.-smoothstep(.15,.30+.70*h,g1))*smoothstep(.42,.0,abs(fract(mix(ys/.125,an*(34.+30.*step(5.,r)),nose))-.5)*1.1);
        float amt=mix(.10+.12*smoothstep(.4,.95,side),.30*smoothstep(1.2,4.5,r)*(.35+.65*n)+.09*smoothstep(3.,7.5,r)*fine,nose); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.50,.47),clamp((wt*amt+nose*.05*fine*smoothstep(2.,6.,r)+.05*n*(1.-nose))*(.5+.6*uWear.z),0.,.8)*uBurn); }
      }`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n scar(vFl.xyz,step(2.5,vFl.w),0.,diffuseColor.rgb,roughnessFactor,metalnessFactor);');
};
const hexR = TW / 2 / .866;
// one tile: its edge and outer face, its underside, and last a flat stand-in for far away, as wide as the tile at its foot. TILE says which of the 24 + 6 triangles are drawn (app/hidden.js chooses)
const TILE = { near: [0, 54], loose: [0, 72], far: [72, 18] }, tiles = [], tileShape = () => { const g = new THREE.CylinderGeometry(hexR * .9, hexR * .975, .05, 6), far = new THREE.CircleGeometry(hexR * .975, 6, Math.PI / 2).rotateX(-Math.PI / 2).translate(0, .025, 0), n = g.attributes.position.count; g.clearGroups(); for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], b = far.attributes[k], v = new Float32Array(a.array.length + b.array.length); v.set(a.array); v.set(b.array, a.array.length); g.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize)); } g.setIndex([...g.index.array, ...[...far.index.array].map(i => i + n)]); g.setDrawRange(...TILE.near); tiles.push(g); return g; };
function tileMesh(list, loose) {
  const g = tileShape(), n = list.length, v = new Float32Array(n * 3), x = new Float32Array(n * 4), im = new THREE.InstancedMesh(g, tileMat, n), m = new THREE.Matrix4(), X = new THREE.Vector3(), c = new THREE.Color(); let fl = null;
  list.forEach((t, i) => {
    X.crossVectors(t.N, t.T); im.setMatrixAt(i, m.makeBasis(X, t.N, t.T).scale(new THREE.Vector3(t.s || 1, 1, 1)).setPosition(t.P));
    const l = rnd() < .002 ? .05 : rr(.006, .016); im.setColorAt(i, c.setRGB(l, l, l * 1.1));
    if (t.f) (fl ??= new Float32Array(n * 4)).set([...t.f, 1, 3], i * 4);
    if (loose) v.set([t.P.x * rr(.6, 2.6), (t.P.y - 28) * rr(.4, 1.3) + rr(0, 8), t.P.z * rr(.4, 1.5)], i * 3);
    const a = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); x.set([a.x, a.y, a.z, loose ? rr(2, 9) : 0], i * 4);
  });
  g.setAttribute('aV', new THREE.InstancedBufferAttribute(v, 3)); g.setAttribute('aX', new THREE.InstancedBufferAttribute(x, 4)); if (fl) g.setAttribute('aFl', new THREE.InstancedBufferAttribute(fl, 4)); im.frustumCulled = false; im.userData.noCast = true; return im;       /* 5 cm above a hull that throws the same shadow */
}

{
  const list = []; let z = TW * .55, row = 0;
  while (z < BLANK) {
    const r = radius(z), d = (radius(z + .01) - radius(z - .01)) / .02, L = Math.hypot(1, d), n = Math.max(4, Math.round(2 * Math.PI * r / TW)), s = 2 * Math.PI * r / n / TW;
    for (let i = 0; i < n; i++) {
      let a = (i + (row % 2 ? .5 : 0)) / n * 2 * Math.PI; if (a > Math.PI) a -= 2 * Math.PI; if (Math.abs(a) < tileEdge(z) + .5 * TW / Math.max(r, .1) * (z < CAP)) continue;
      const sn = Math.sin(a), cs = Math.cos(a), N = new THREE.Vector3(sn / L, -d / L, cs / L);
      list.push({ N, T: new THREE.Vector3(sn * d / L, 1 / L, cs * d / L), P: new THREE.Vector3(sn * r, z, cs * r).addScaledVector(N, .02), s: Math.min(s, 1.1) });
      { const P = list.at(-1).P, w = Math.atan2(P.x, -P.z), b = Math.abs(w) * 180 / Math.PI, only = !(b > 76 && z < 15.7) && !(b > 71 && z > 38.7 && z < 41.1) && z < 51 && (b > 81 && z > 39.2 && z < 49.4 ? 0 : z > CUTZ - RINGH - .2 && z < CUTZ + .2 ? 2 : 3);      /* not those hidden under the flaps' fairings or the catch pins, nor in the ring that V1 lacks */
        if (only) LOST.push({ s: w * Math.hypot(P.x, P.z), y: P.y, m: [1, -w * d, 0, L], v: only === 2 ? 2 : 0 }); }
    }
    z += TW * .866 / L; row++;
  }
  state.tileCount += list.length; body.add(tileMesh(list.filter(t => t.P.y < CUT), true)); const top = tileMesh(list.filter(t => t.P.y >= CUT), false); top.position.y = -HATY; hat.add(top);
  const pts = [new THREE.Vector2(radius(BLANK - .13), BLANK - .13 - 51.7)]; for (let i = 0; i <= 12; i++) { const zz = lerp(BLANK - .125, NOSE + TT, i / 12), d = (radius(zz + .01) - radius(zz - .01)) / .02, L = Math.hypot(1, d); pts.push(new THREE.Vector2(radius(zz) + .048 / L, zz - 51.7 - .048 * d / L)); } for (let i = 1, a0 = Math.acos((TT - TC) / TIP); i <= 32; i++) { const a = a0 * (1 - i / 32); pts.push(new THREE.Vector2(Math.sin(a) * (TIP + .048), NOSE + TC + Math.cos(a) * (TIP + .048) - 51.7)); }      // the skin lies the same .048 outside the hull all the way over the top: a ball, with no point on it
  const cap = flows(new THREE.Mesh(new THREE.LatheGeometry(pts, 72), scarred(std(0x0f1013, 0, .62))), (x, y, z) => [x, y + 51.7, z], 2); cap.position.y = 51.7 - HATY; hat.add(cap);
}
