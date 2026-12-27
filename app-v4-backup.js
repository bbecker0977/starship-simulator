import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWorld, mission, still, STILL, SEP, END, makeSat, satStack, fixed } from './world.js';
// Starship V3 (Block 3) upper stage, in metres. z in the comments = height above the aft skirt's bottom edge.
// Angles are measured from the LEEWARD centreline (the bare steel side, which faces the camera).
// Figures: github.com/spacecraft-models/starship dimensions.md, Ringwatchers, NSF photo of Ship 39 (Feb 2026).

const $ = id => document.getElementById(id), { clamp, lerp, degToRad: rad } = THREE.MathUtils;
const smooth = THREE.MathUtils.smoothstep, soft = (v, m) => m * Math.tanh(v / m);
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, rr = (a, b) => a + (b - a) * rnd();

const q = new URLSearchParams(location.search);   // add ?dishes to the address to show the real Starlink dishes under the eyes
const DEF = { eyes: 'real', mouth: 'bay', scene: 'night', flop: .3, talk: 1, size: 1, gap: 1, eyeY: 0, mouthY: 0, cut: .15, tone: .1, door: 1, move: 1, flap: 1, head: 'sway', sat: true, cams: {} };
let S = { ...DEF }; try { S = { ...DEF, ...JSON.parse(localStorage.starship3 || '{}') }; } catch {}
const save = () => { try { localStorage.starship3 = JSON.stringify(S); } catch {} };

// ---------- scene
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 1, 900);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .03).texture; scene.environmentIntensity = .8;
const key = new THREE.DirectionalLight(0xfff1de, 2); key.position.set(-5, 6, 8); scene.add(key);
const rim = new THREE.DirectionalLight(0x9fc2ff, 5); rim.position.set(7, 4, -5); scene.add(rim);
const rim2 = new THREE.DirectionalLight(0xffd9b0, 3); rim2.position.set(-8, 2, -4); scene.add(rim2);
const body = new THREE.Group(); scene.add(body);
// The ship bends as one piece, in the vertex shader. uHead = where the head points (lean x, lean z, twist): everything below the neck stays put, the neck curves, the nose turns.
// uBend = the loose wobble on top (Floppiness). uNeck = where the curve starts and ends. uPin 1 = hung from the catch pins: the top stays put and the tail swings.
const PIN = 38.93, BEND = { uShip: { value: new THREE.Matrix4() }, uShipI: { value: new THREE.Matrix4() }, uBend: { value: new THREE.Vector4() }, uHead: { value: new THREE.Vector3() }, uNeck: { value: new THREE.Vector2(13, 35) }, uPin: { value: 0 } };
THREE.ShaderChunk.logdepthbuf_pars_vertex += `
#ifndef NOBEND
uniform mat4 uShip,uShipI; uniform vec4 uBend; uniform vec3 uHead; uniform vec2 uNeck; uniform float uPin;
void bendAll(inout vec3 p, inout vec3 n){ float q=uPin>.5?-1.:1., y=uPin>.5?${PIN}-p.y:p.y, L=uNeck.y-uNeck.x, u=clamp((y-uNeck.x)/L,0.,1.), o=max(0.,y-uNeck.y), u2=u*u, u3=u2*u, S=u2*(3.-2.*u), I=L*u3*(1.-.5*u)+o, J=L*u3*u2*(1.8-2.*u+.5714*u2)+o, k=max(0.,(y-8.)/44.);
 vec2 A=uHead.xy*S+uBend.xy*k; float l=length(A), a=uHead.z*S+uBend.z*k, c=cos(a), s=sin(a), t=1.-uBend.w*.6*min(k,1.); mat2 T=mat2(c,-s,s,c); vec2 d=l>1e-5?A/l:vec2(1.,0.); float cl=cos(l), sl=sin(l);
 vec2 r=T*p.xz*t; float e=dot(r,d); n.xz=T*n.xz; float f=dot(n.xz,d), ny=n.y; n.xz+=d*(f*(cl-1.)+ny*sl); n.y=ny*cl-f*sl;
 p=vec3(r+d*e*(cl-1.)+q*(uHead.xy*I+uBend.xy*22.*k*k), p.y+q*uBend.w*44.*k-q*(.5*dot(uHead.xy,uHead.xy)*J+dot(uBend.xy,uBend.xy)*7.3*k*k*k)-e*sl).xzy; }
vec4 shipBend(vec4 w, inout vec3 n){ vec3 p=(uShipI*w).xyz, m=mat3(uShipI)*n; bendAll(p,m); n=mat3(uShip)*m; return uShip*vec4(p,1.); }
#else
#define shipBend(w,n) (w)
#endif
`;
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', `{ vec3 bn=vec3(0.,1.,0.);
#if defined(STANDARD) && !defined(FLAT_SHADED)
 bn=transpose(mat3(viewMatrix))*vNormal;
#endif
 mvPosition = viewMatrix*shipBend(modelMatrix*mvPosition,bn);
#if defined(STANDARD) && !defined(FLAT_SHADED)
 vNormal=mat3(viewMatrix)*bn;
#endif
 }`);
THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, BEND); };
function bendPt(p, n) {                                  // the same bend for things handled on the CPU
  const h = BEND.uHead.value, b = BEND.uBend.value, N = BEND.uNeck.value, top = BEND.uPin.value > .5, q = top ? -1 : 1, y = top ? PIN - p.y : p.y, L = N.y - N.x, u = clamp((y - N.x) / L, 0, 1), o = Math.max(0, y - N.y), S = u * u * (3 - 2 * u), I = L * u ** 3 * (1 - .5 * u) + o, J = L * u ** 5 * (1.8 - 2 * u + .5714 * u * u) + o, k = Math.max(0, (y - 8) / 44);
  const ax = h.x * S + b.x * k, az = h.y * S + b.y * k, l = Math.hypot(ax, az), a = h.z * S + b.z * k, c = Math.cos(a), s = Math.sin(a), t = 1 - b.w * .6 * Math.min(k, 1), dx = l > 1e-5 ? ax / l : 1, dz = l > 1e-5 ? az / l : 0, cl = Math.cos(l), sl = Math.sin(l), turn = (v, m) => [(v.x * c + v.z * s) * m, (-v.x * s + v.z * c) * m];
  if (n) { const [x, z] = turn(n, 1), f = x * dx + z * dz; n.set(x + dx * (f * (cl - 1) + n.y * sl), n.y * cl - f * sl, z + dz * (f * (cl - 1) + n.y * sl)); }
  const [x, z] = turn(p, t), e = x * dx + z * dz; return p.set(x + dx * e * (cl - 1) + q * (h.x * I + b.x * 22 * k * k), p.y + q * b.w * 44 * k - q * (.5 * (h.x * h.x + h.y * h.y) * J + (b.x * b.x + b.y * b.y) * 7.3 * k ** 3) - e * sl, z + dz * e * (cl - 1) + q * (h.y * I + b.y * 22 * k * k));
}
const PIVOT = 33;

// ---------- hull profile: 9 m barrel, then a tangent ogive from 38.4 m to 52.1 m with a small rounded tip
const R = 4.5, H = 52.1, NOSE = 38.4, OL = 14.15, RHO = (R * R + OL * OL) / (2 * R), TIP = (OL * OL - (H - NOSE) ** 2) / (2 * RHO - 2 * (H - NOSE)), TC = H - NOSE - TIP, TT = TC * RHO / (RHO - TIP);
const radius = z => { const h = z - NOSE; return h <= 0 ? R : h > TT ? Math.sqrt(Math.max(0, TIP * TIP - (h - TC) ** 2)) : Math.sqrt(RHO * RHO - h * h) + R - RHO; };   // the tip is a ball tangent to the ogive, so there is no step
// Tile line, read off NSF's flight-ready photos: it slopes in at the catch pins, then runs out to the flap hinge; the tip is tiled all round.
const CAP = 48.1, line = [[0, 72], [7, 72], [7.01, 77], [37.2, 77], [38.9, 50], [42.1, 50], [43.4, 80], [CAP, 78]];
const tileEdge = z => { if (z > CAP) return 0; let i = 0; while (i < line.length - 2 && z > line[i + 1][0]) i++; const [a, p] = line[i], [b, q] = line[i + 1]; return rad(lerp(p, q, clamp((z - a) / (b - a), 0, 1))); };
const BLANK = 51.55;                                                   // above this the nose is one smooth cap instead of tiles
const RING = 1.83, FACE = rad(95);
const at = (a, z, out = 0) => new THREE.Vector3(Math.sin(a) * (radius(z) + out), z, Math.cos(a) * (radius(z) + out));

// ---------- steel textures for the leeward side, drawn in metres (x = angle * 4.5, y = z)
function steelTex(z0, z1) {
  const W = 4096, N = 4096, X = 2 * FACE * R, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = N; const g = c.getContext('2d'); g.setTransform(W / X, 0, 0, -N / (z1 - z0), W / 2, N * z1 / (z1 - z0)); return [c, g]; };
  const [cc, c] = mk(), [rc, r] = mk(), [bc, b] = mk(), L = -X / 2;
  b.fillStyle = '#808080'; b.fillRect(L, z0, X, z1 - z0);
  const mark = (x, z, w, h, col = 'rgba(50,48,52,.55)', hi = '#b8b8b8') => { c.fillStyle = col; c.fillRect(x, z, w, h); b.fillStyle = hi; b.fillRect(x, z, w, h); };
  const bands = []; for (let z = 0; z < NOSE - .1; z += RING) bands.push([z, z + RING]); bands.push([NOSE, 45.6], [45.6, H]);
  for (const [a, e] of bands) { const l = rr(196, 216) | 0; c.fillStyle = `rgb(${l},${l + 1},${l + 4})`; c.fillRect(L, a, X, e - a + .02); r.fillStyle = `rgb(0,${rr(44, 62) | 0},255)`; r.fillRect(L, a, X, e - a + .02); }
  for (let i = 0; i < 9000; i++) { const x = L + rnd() * X, z = rr(z0, z1); c.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(30,40,55,.05)'; c.fillRect(x, z, rr(.1, 1.2), .008); r.fillStyle = `rgba(0,${rnd() < .5 ? 40 : 130},255,.09)`; r.fillRect(x, z, rr(.2, 1.4), .014); }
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
  return { map: T(cc, 1), roughnessMap: T(rc), metalnessMap: T(rc), bumpMap: T(bc) };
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
  const mid = (z0 + z1) / 2, n = z1 > NOSE ? 60 : 4, pts = [];
  for (let i = 0; i <= n; i++) { const s = i / n, z = z1 > NOSE ? z0 + (z1 - z0) * Math.sin(s * Math.PI / 2) : lerp(z0, z1, s); pts.push(new THREE.Vector2(Math.max(radius(z) + rOff, 1e-3), z - mid)); }
  const g = new THREE.LatheGeometry(pts, seg, a0, a1 - a0), p = g.attributes.position, uv = g.attributes.uv, abs = new Float32Array(p.count), lo = z0 < SPLIT - .01 ? 0 : SPLIT, hi = lo ? H : SPLIT;
  for (let i = 0; i < p.count; i++) { const z = p.getY(i) + mid; abs[i] = z; uv.setXY(i, (lerp(a0, a1, uv.getX(i)) + FACE) / (2 * FACE), (z - lo) / (hi - lo)); }
  g.setAttribute('absZ', new THREE.BufferAttribute(abs, 1)); const m = new THREE.Mesh(g, mat); m.position.y = mid; return m;
}
const matA = steelM(texA), matB = steelM(texB), matHole = slotted(steelM(texB), false), matDoor = slotted(steelM(texB), true);
// the six real barrel sections: AX:4, A3+A2:7, CX:3, FX:4, payload bay N:3, nosecone
for (const [a, b] of [[0, 7.3], [7.3, 20.1], [20.1, 25.6], [25.6, 32.9], [32.9, 38.4], [38.4, H]]) {
  const g = new THREE.Group(), f = skin(a, b, -FACE, FACE, a < SPLIT - .1 ? matA : a === 32.9 ? matHole : matB, 160), w = skin(a, b, FACE, 2 * Math.PI - FACE, black, 120);
  g.position.y = (a + b) / 2; f.position.y = w.position.y = 0; g.add(f, w); part(g, 1, 0);
}
// payload bay interior, door and the Starlink stack behind it
const bay = new THREE.Group(); body.add(bay);
const liner = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 8, 64, 1, false), std(0x24262c, .5, .7, { side: THREE.BackSide, emissive: 0x2a1206, emissiveIntensity: .5 })); liner.position.y = 37.2; part(liner, .5);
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
  Object.assign(s.uniforms, BEND, { uD, uDrop, uHeat });
  s.vertexShader = 'uniform float uD,uDrop; varying float vHeat; attribute vec3 aV; attribute vec4 aX;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; { float a = aX.w*uD, c = cos(a), n = sin(a); transformed = transformed*c + cross(aX.xyz, transformed)*n + aX.xyz*dot(aX.xyz, transformed)*(1.-c); }`)
    .replace('#include <project_vertex>', `vec4 mvPosition = instanceMatrix*vec4(transformed,1.); mvPosition.xyz += aV*uD; mvPosition.y += uDrop*step(.001,dot(aV,aV)); vHeat = smoothstep(.45,-.7,normalize((instanceMatrix*vec4(0.,1.,0.,0.)).xyz).z); { vec3 bn=vec3(0.,1.,0.); mvPosition = viewMatrix*shipBend(modelMatrix*mvPosition,bn); } gl_Position = projectionMatrix*mvPosition;`);
  s.fragmentShader = 'uniform float uHeat; varying float vHeat;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uHeat*vec3(1.,.25,.15)*(.025+.44*vHeat*vHeat);');
};
const hexR = TW / 2 / .866;
function tileMesh(list, loose) {
  const g = new THREE.CylinderGeometry(hexR * .9, hexR * .975, .05, 6), n = list.length, v = new Float32Array(n * 3), x = new Float32Array(n * 4), im = new THREE.InstancedMesh(g, tileMat, n), m = new THREE.Matrix4(), X = new THREE.Vector3(), c = new THREE.Color();
  list.forEach((t, i) => {
    X.crossVectors(t.N, t.T); im.setMatrixAt(i, m.makeBasis(X, t.N, t.T).scale(new THREE.Vector3(t.s || 1, 1, 1)).setPosition(t.P));
    const l = rnd() < .002 ? .05 : rr(.006, .016); im.setColorAt(i, c.setRGB(l, l, l * 1.1));
    if (loose) v.set([t.P.x * rr(.6, 2.6), (t.P.y - 28) * rr(.4, 1.3) + rr(0, 8), t.P.z * rr(.4, 1.5)], i * 3);
    const a = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); x.set([a.x, a.y, a.z, loose ? rr(2, 9) : 0], i * 4);
  });
  g.setAttribute('aV', new THREE.InstancedBufferAttribute(v, 3)); g.setAttribute('aX', new THREE.InstancedBufferAttribute(x, 4)); im.frustumCulled = false; return im;
}
let tileCount = 0;
{
  const list = []; let z = TW * .55, row = 0;
  while (z < BLANK) {
    const r = radius(z), d = (radius(z + .01) - radius(z - .01)) / .02, L = Math.hypot(1, d), n = Math.max(4, Math.round(2 * Math.PI * r / TW)), s = 2 * Math.PI * r / n / TW;
    for (let i = 0; i < n; i++) {
      let a = (i + (row % 2 ? .5 : 0)) / n * 2 * Math.PI; if (a > Math.PI) a -= 2 * Math.PI; if (Math.abs(a) < tileEdge(z) + .5 * TW / Math.max(r, .1) * (z < CAP)) continue;
      const sn = Math.sin(a), cs = Math.cos(a), N = new THREE.Vector3(sn / L, -d / L, cs / L);
      list.push({ N, T: new THREE.Vector3(sn * d / L, 1 / L, cs * d / L), P: new THREE.Vector3(sn * r, z, cs * r).addScaledVector(N, .02), s: Math.min(s, 1.1) });
    }
    z += TW * .866 / L; row++;
  }
  tileCount += list.length; body.add(tileMesh(list, true));
  const pts = []; for (let i = 0; i <= 40; i++) { const zz = lerp(BLANK - .13, H, Math.sin(i / 40 * Math.PI / 2)); pts.push(new THREE.Vector2(Math.max(0, radius(zz)) + (i ? .048 : 0), zz - 51.7 + (i === 40 ? .048 : 0))); } pts[40].x = 0;
  const cap = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), std(0x0f1013, 0, .62)); cap.position.y = 51.7; part(cap, 1.4);
}

// ---------- flaps. They only ever turn about their real hinge line.
const flapTex = (() => {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#d9dadb'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 2500; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.08)' : 'rgba(60,65,75,.06)'; g.fillRect(rnd() * N, rnd() * N, 1, rr(20, 200)); }
  g.strokeStyle = 'rgba(70,70,76,.55)'; g.lineWidth = 3; const l = (...p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  for (let k = 0; k <= 4; k++) { l(0, k * 256, N, k * 256); l(k * 256, 0, k * 256, N); } l(0, 0, 512, 512, N, 0); l(0, N, 512, 512, N, N);
  g.fillStyle = 'rgba(70,70,76,.5)'; for (let x = 32; x < N; x += 64) for (let y = 8; y < N; y += 24) g.fillRect(x, y, 2, 8);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.25, .25); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
})();
const flapSteel = new THREE.MeshStandardMaterial({ map: flapTex, metalness: .55, roughness: .42 });
function slab(pts, th, mat) { const b = Math.min(.12, th * .45), g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: th - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 4 }); g.translate(0, 0, -th / 2 + b); return new THREE.Mesh(g, mat); }
const inside = (p, x, y, m) => { let ok = true; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / l < m) ok = false; } return ok; };
function faceTiles(pts, zAt, sides) {
  const list = [], T = new THREE.Vector3(0, 1, 0); let row = 0;
  for (let y = -3; y < 16; y += TW * .866, row++) for (let x = (row % 2) * TW / 2; x < 4.6; x += TW) if (inside(pts, x, y, .15)) for (const s of sides) list.push({ N: new THREE.Vector3(0, 0, s), T, P: new THREE.Vector3(x, y, s * (zAt(x) + .005)) });
  tileCount += list.length; return tileMesh(list, false);
}
const flaps = [], aft = [];
const hexM = (() => { const W = 512, H2 = 888, c = document.createElement('canvas'); c.width = W; c.height = H2; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H2); const w = W / 2, q = w / 1.732;   // two tiles wide, two rows high, repeating
  for (let r = -1; r < 4; r++) for (let i = -1; i < 4; i++) { const x = i * w + (r % 2 ? w / 2 : 0), y = r * q * 1.5; g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(x + Math.cos(a) * q * .95, y + Math.sin(a) * q * .95); } g.closePath(); const l = 23 + (r * 5 + i * 3 + 20) % 5; g.fillStyle = `rgb(${l},${l},${l + 2})`; g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / (2 * TW), 1 / (2 * TW * 1.732 * .5 * 2)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return std(0x8c8c90, 0, .72, { map: t, side: THREE.DoubleSide, envMapIntensity: .45 }); })();
for (const side of [-1, 1]) {
  // forward: hinge line at 82 deg from leeward, z 43.3 to 48.6, panels 136 deg apart when fully out
  const A = at(rad(82), 43.3, .02), B = at(rad(82), 48.6, .02), Y = B.clone().sub(A), len = Y.length(); Y.normalize();
  const d = new THREE.Vector3(Math.sin(rad(68)), 0, Math.cos(rad(68))), X = d.addScaledVector(Y, -d.dot(Y)).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
  const outer = new THREE.Group(), mir = new THREE.Group(), base = new THREE.Group(), pivot = new THREE.Group(); mir.scale.x = side; base.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  outer.position.set(side * A.x, A.y, A.z); outer.add(mir); mir.add(base); base.add(pivot); pivot.position.x = .22;
  const P = [[.1, -.1], [3.0, -1.98], [3.64, -.19], [.1, len]];
  const front = slab(P, .26, flapSteel), back = slab(P, .16, black); back.position.z = -.1; const tl = faceTiles(P, () => .18, [-1]); pivot.add(front, back, tl);
  for (const [y, w, h] of [[.55, .5, .16], [2.6, .75, .5], [4.8, .42, .16]]) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, h, .2), dark); s.position.set(.16, y, .1); base.add(s); const e = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, h * 1.35, 14), steel); e.position.set(.22, y, .14); base.add(e); }
  const aero = new THREE.Mesh(new THREE.BoxGeometry(.34, len, .1), black); aero.position.set(.02, len / 2, -.16); base.add(aero);
  part(outer, 1.5); flaps.push({ pivot, side });
  // aft: hinge at 90 deg, z 0 to 15, tiled on the heat-shield face only, 0.7 m thick at the root tapering to 0.35 m. The autopilot trims them during descent.
  const ao = new THREE.Group(), am = new THREE.Group(), ap = new THREE.Group(); am.scale.x = side; ao.position.set(side * (R - .05), 0, 0); ao.add(am); am.add(ap); ap.position.x = .7; ap.rotation.y = -.3;
  const Q = [[.04, .12], [3.3, .12], [3.3, 8.6], [.04, 13.7]], th = x => .35 - .175 * clamp(x / 3.3, 0, 1), fl = slab(Q, .66, [flapSteel, black]), fp = fl.geometry.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, fp.getZ(i) * th(fp.getX(i)) / .35);
  const at_ = [[0, .1], [.72, .1], [.72, 13.75], [0, 15]], st = slab(at_, .5, black); { const g = fl.geometry, n = g.attributes.normal, idx = [[], []]; for (let i = 0; i < n.count; i += 3) idx[n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2) > .3 ? 0 : 1].push(i, i + 1, i + 2); g.clearGroups(); g.setIndex([...idx[0], ...idx[1]]); g.addGroup(0, idx[0].length, 0); g.addGroup(idx[0].length, idx[1].length, 1); }                     // bare steel to leeward, shield side and edges black
  const stS = slab(at_, .1, flapSteel); stS.position.z = .24; ap.add(fl, faceTiles(Q, th, [-1])); am.add(st, stS, faceTiles(at_, () => .25, [-1])); aft.push({ p: ap, side });
  for (const y of [1.6, 5, 8.4, 11.8]) { const h = new THREE.Mesh(new THREE.BoxGeometry(.5, y === 5 ? 1 : .4, .3), dark); h.position.set(.72, y, .26); am.add(h); }
  part(ao, 1.3, 6);
  // catch pin: a smooth tiled swelling of the hull that ends in a flat underside with a steel pad
  const pg = new THREE.Group(), bump = (deg, z0, z1, hw, f) => { const nu = 40, nz = 40, P = [], I = [], UV = []; for (let j = 0; j <= nz + 1; j++) for (let i = 0; i <= nu; i++) { const v = Math.min(j / nz, 1), z = lerp(z1, z0, v), u = (i / nu * 2 - 1), h = j > nz ? -.03 : f(u, v) - .012, a = rad(deg) + u * hw / R; const p = at(a, z, h + .035); P.push(side * p.x, p.y, p.z); UV.push(u * hw, z); }
    for (let j = 0; j <= nz; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; side > 0 ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, hexM); pg.add(m); };
  bump(90, 38.95, 40.25, .85, (u, v) => .47 * Math.pow(smooth(v, 0, .93), 1.25) * (1 - smooth(Math.abs(u), .26 + .1 * (1 - v), .5 + .46 * v)));
  // tiled-over Starlink terminal: a rounded panel with a raised lip, just above and windward of the catch fitting (V3 nosecone photo, shield side)
  bump(99.5, 39.68, 40.78, .47, (u, v) => { const d = Math.max(Math.abs(u) * .47 + .02, Math.abs(v - .5) * 1.1 - .06), c = Math.max(0, Math.hypot(Math.max(0, Math.abs(u) * .47 - .33), Math.max(0, Math.abs(v - .5) * 1.1 - .41)) + Math.min(0, Math.max(Math.abs(u) * .47 - .33, Math.abs(v - .5) * 1.1 - .41)) + .02); return c > .13 ? -.03 : c > .035 ? .085 : .045; });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(.3, .09, .34), steel); pad.position.set(side * (R + .29), 38.93, 0); pg.add(pad); part(pg, 1.6, 39.4, new THREE.Vector3(side * 5, 39.4, 0));
}

// ---------- leeward hardware
const put = (o, deg, z, out = 0) => { o.position.copy(at(rad(deg), z, out)); o.rotation.y = rad(deg); return o; };
const cyl = (r1, r2, h, m, n = 32) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m); c.rotation.x = Math.PI / 2; return c; };
const glass = std(0x3a4350, .8, .25), bolt = std(0x6d7076, 1, .45), dkc = std(0x25282e, .1, .7, { side: THREE.DoubleSide });
// flush access hatch: small dark disc, thin ring and a circle of bolts. n = bolts
function hatch(deg, z, r, n = 18) {
  const g = new THREE.Group(), d = cyl(r * .72, r * .72, .02, glass), ring = cyl(r, r, .015, steel); ring.position.z = .005; d.position.z = .014; const b = new THREE.InstancedMesh(new THREE.CylinderGeometry(.018, .018, .03, 8).rotateX(Math.PI / 2), bolt, n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, k = n < 12 ? r * 1.35 : r * .87; b.setMatrixAt(i, m.makeTranslation(Math.cos(a) * k, Math.sin(a) * k, .02)); }
  g.add(ring, d, b); part(put(g, deg, z, .004), 1.7);
}
// Docking drogue: a drum whose axis points straight out to leeward (+z), whatever the hull's angle there, so all four are parallel
function drogue(deg, z, out) {
  const g = new THREE.Group(), r = .4, L = 2.1, drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 48, 1, true), std(0xb4b8be, 1, .36, { side: THREE.DoubleSide })); drum.rotation.x = Math.PI / 2; drum.position.z = out - L / 2;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(r, .028, 10, 48), steel); lip.position.z = out; const cone = new THREE.Mesh(new THREE.ConeGeometry(r * .97, .3, 48, 1, true), dkc); cone.rotation.x = -Math.PI / 2; cone.position.z = out - .16;
  const hole = cyl(.05, .05, .02, black, 16); hole.position.z = out - .27; const tab = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .04), dkc); tab.position.set(0, -r - .06, out); const lab = new THREE.Mesh(new THREE.BoxGeometry(.09, .1, .045), std(0xe6e6e2, 0, .6)); lab.position.set(0, -r - .07, out + .003);
  const saddle = new THREE.Mesh(new THREE.TorusGeometry(r * 1.12, .05, 8, 40), bolt); saddle.position.z = -.02; saddle.scale.z = 1; g.add(drum, lip, cone, hole, tab, lab); g.position.copy(at(rad(deg), z)); part(g, 1.7);
}
drogue(-40, 34.5, .42); drogue(40, 34.5, .42); drogue(-24, 2.55, .5); drogue(24, 2.55, .5);
hatch(5, 34.65, .36, 28); hatch(-39, 25, .34, 24); hatch(44, 8.6, .34, 24); for (const a of [31, 43]) for (const s of [-1, 1]) hatch(s * a, 31.3, .13, 8);
const dishes = []; if (q.has('dishes')) for (const s of [-1, 1]) { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(.75, .75, .05), std(0x0d0f13, .2, .45)); m.rotation.x = -.17; g.add(m); put(g, s * 29, 40.15, .02); dishes.push(g); body.add(g); }
// Raceways: smooth flat-topped sheet-steel covers with chamfered sides, deeper at the top, a thin run down the tanks and a flared vent hood at the foot
const coverM = (() => { const W = 256, h = 1024, c = document.createElement('canvas'); c.width = W; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#dcdee1'; g.fillRect(0, 0, W, h); for (let i = 0; i < 500; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.12)' : 'rgba(70,75,85,.07)'; g.fillRect(rnd() * W, rnd() * h, rr(1, 3), rr(20, 160)); } g.fillStyle = 'rgba(45,45,50,.75)'; g.fillRect(0, 0, W, 5); g.fillStyle = 'rgba(60,60,66,.8)'; for (let y = 24; y < h; y += 64) for (const x of [14, 242]) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return std(0xffffff, 1, .34, { map: t, side: THREE.DoubleSide, flatShading: true }); })();
function cover(st) {                                                     // st = [z, half width, depth]
  const P = [], uv = [], I = [], pr = [[-1, 0], [-.86, .72], [-.6, 1], [.6, 1], [.86, .72], [1, 0]]; for (const [z, w, d] of st) pr.forEach(([x, o], k) => { P.push(x * w, z, o * d - .03 - (x * w) ** 2 / 9); uv.push([0, .1, .22, .78, .9, 1][k], z / 1.83); });
  for (let j = 0; j < st.length - 1; j++) for (let k = 0; k < 5; k++) { const a = j * 6 + k, b = a + 6; I.push(a, a + 1, b, b, a + 1, b + 1); } const n = (st.length - 1) * 6; for (let k = 1; k < 4; k++) I.push(n, n + k, n + k + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, coverM);
}
for (const s of [-1, 1]) {
  const g = new THREE.Group(), a = rad(15 * s), hood = cover([[2.42, .4, .42], [3.35, .4, .4], [3.75, .29, .25], [4.9, .29, .25], [5.15, .25, .19]]);
  g.add(cover([[5.1, .23, .17], [21.4, .23, .17], [21.55, .23, .17], [28.9, .23, .17], [29.6, .33, .3], [33.7, .33, .3], [34.35, .27, .22], [34.95, .2, .1], [35.05, .15, .03]]), hood);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(.3, 32, 0, Math.PI), std(0x0b0c0e, .2, .8)); mouth.scale.set(.8, 1.5, 1); mouth.position.set(0, 2.43, .395); g.add(mouth);
  for (const z of [21.45, 29.15]) { const c = new THREE.Mesh(new THREE.BoxGeometry(.5, .16, .22), bronze); c.position.set(0, z, .05); g.add(c); }
  g.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); g.rotation.y = a; part(g, 1.2, 0, new THREE.Vector3(s * 5, 26, 4));
  // ship quick disconnect: two bare steel plates of small round fittings between guide rails. (The red pieces in ground photos are remove-before-flight covers.)
  const qd = new THREE.Group(), sh = new THREE.Shape(); { const w = .135, h = .435, r = .07; sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h); sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h); }
  qd.add(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: false }), std(0x9a9da3, 1, .42))); for (const x of [-.18, .18]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.035, 1.15, .09), steel); r.position.set(x, 0, .02); qd.add(r); }
  const fit = (x, y, r, m = bolt) => { const c = cyl(r, r, .05, m, 24), i = cyl(r * .62, r * .62, .056, dkc, 20); c.position.set(x, y, .045); i.position.copy(c.position); qd.add(c, i); }; fit(0, -.12, .085); if (s > 0) for (let i = 0; i < 8; i++) fit(i % 2 ? .05 : -.05, .33 - (i >> 1) * .085, .026); else { fit(-.05, .27, .04); fit(.055, .27, .04); fit(0, .12, .05); } fit(0, -.32, .035);
  part(put(qd, s * 2.55, 3.05, .02), 1.5);
}

// ---------- engines: 3 sea-level + 3 vacuum Raptors, tucked inside the skirt like the real ship
const plumeMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 }, k: { value: 0 } },
  vertexShader: `varying vec2 vUv; varying float vF; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); vF=abs(dot(n,normalize(-p.xyz))); gl_Position=projectionMatrix*p; }`,
  fragmentShader: `varying vec2 vUv; varying float vF; uniform float t,k;
    float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ float d=1.-vUv.y,a=vUv.x*6.2832; float z=n(vec2(cos(a)*2.+sin(a)*3.,d*7.+t*16.))*.6+n(vec2(sin(a)*6.,d*16.+t*30.))*.4;
      float e=pow(1.-d,1.25)*pow(vF,1.6)*(.55+z*.8), dia=.6+.4*pow(abs(cos(d*17.)),3.)*(1.-d); vec3 col=mix(vec3(.55,.68,1.),vec3(1.,.46,.14),smoothstep(.05,.6,d)); col=mix(col,vec3(1.),pow(1.-d,4.)*.85);
      float al=clamp(e*k*1.5,0.,1.); gl_FragColor=vec4(col*al*(.8+dia*.6),al*.85); }` });
const plumes = [], bell = std(0x8b8a8e, 1, .38, { side: THREE.DoubleSide }), bellV = std(0x5d5a5c, 1, .45, { side: THREE.DoubleSide });
const SL = [[.65, 0], [.55, .5], [.37, 1], [.42, 1.12], [.16, 1.5], [.21, 1.7], [.29, 1.9], [.2, 2.1], [.25, 2.6], [.11, 2.9]], VAC = [[1.15, 0], [1.18, .3], [1.03, .85], [.74, 1.8], [.6, 2.1], [.44, 2.5], [.33, 2.7], [.16, 3], [.25, 3.4], [.25, 4.1], [.11, 4.4]];
for (let i = 0; i < 6; i++) {
  const v = i % 2, a = i * Math.PI / 3, r = v ? 2.9 : .95, g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.LatheGeometry((v ? VAC : SL).map(p => new THREE.Vector2(...p)), 48), v ? bellV : bell)); g.position.set(Math.sin(a) * r, .1, Math.cos(a) * r); part(g, 2);
  const w = v ? 1.1 : .62, pg = new THREE.CylinderGeometry(w, w * 1.7, 1, 32, 24, true); pg.translate(0, -.5, 0); const p = new THREE.Mesh(pg, plumeMat); p.userData.v = v; g.add(p); plumes.push(p);
}
const roof = new THREE.Mesh(new THREE.CircleGeometry(R - .03, 64), dark); roof.rotation.x = Math.PI / 2; roof.position.y = 3.6; part(roof);
const fireLight = new THREE.PointLight(0xff9a55, 0, 90, 1.5); fireLight.position.set(0, -4, 6); body.add(fireLight);

// ---------- eyes and optional real mouth: small canvases wrapped on the hull
function patch(W, Hh, wm, hm) {
  const c = document.createElement('canvas'), t = document.createElement('canvas'); c.width = t.width = W; c.height = t.height = Hh; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const g = new THREE.PlaneGeometry(1, 1, 24, 24), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false })); m.renderOrder = 5; m.frustumCulled = false; body.add(m);
  const uv = g.attributes.uv, ps = g.attributes.position;
  return { x: c.getContext('2d'), t: t.getContext('2d'), tc: t, W, H: Hh, m, tex, set(a, z) { for (let i = 0; i < ps.count; i++) { const zz = z + (uv.getY(i) - .5) * hm, r = radius(zz); ps.setXYZ(i, ...at(a + (uv.getX(i) - .5) * wm / Math.max(r, 1), zz, .1).toArray()); } ps.needsUpdate = true; } };
}
const eyeP = { '-1': patch(640, 480, 4, 3), 1: patch(640, 480, 4, 3) }, mouthP = patch(1600, 960, 10, 6);   // 160 px per metre
function layout() { for (const s of [-1, 1]) eyeP[s].set(s * rad(31) * S.gap, 41.2 + S.eyeY * 3); mouthP.set(0, 35.7 + S.mouthY * 3); }
layout();

const T = { talk: 0, yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, jaw: 0, blinkL: 0, blinkR: 0, browL: 0, browR: 0, gx: 0, gy: 0 }, E = { ...T }, V = Object.fromEntries(Object.keys(T).map(k => [k, 0]));
function toonEye(p, s) {
  const { x: g, W, H: h } = p, k = S.size, bl = clamp(s < 0 ? E.blinkL : E.blinkR, 0, 1), rx = 140 * k, ry = 158 * k; g.clearRect(0, 0, W, h); g.save(); g.translate(W / 2, h / 2);
  const o = () => { g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); }; o(); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip(); const px = E.gx * 60 * k - s * 16, py = -E.gy * 60 * k;
  g.fillStyle = '#12151b'; g.beginPath(); g.ellipse(px, py, 70 * k, 80 * k, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px + 24 * k, py - 30 * k, 21 * k, 0, 7); g.fill();
  const y = -ry + 2 * ry * bl * .97; g.fillStyle = '#8d9299'; g.fillRect(-rx, -ry, rx * 2, y + ry); g.fillStyle = '#12151b'; g.fillRect(-rx, y - 6, rx * 2, 12); g.restore(); o(); g.lineWidth = 14; g.strokeStyle = '#12151b'; g.stroke(); g.restore(); p.tex.needsUpdate = true;
}
const EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], EYE_L = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
const LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
// Cut one feature out of the exact camera frame its landmarks came from, following its real outline.
function cutout(p, bmp, pts, c, roll, sx, s, X, Y, grow, feather) {
  const co = Math.cos(-roll), si = Math.sin(-roll), { x: g, t, tc, W, H: h } = p;
  const q = pts.map(([a, b]) => { const dx = a - c[0], dy = b - c[1]; return [-(dx * co - dy * si) * sx, (dx * si + dy * co) * s]; }), n = q.length;
  let area = 0; q.forEach((a, i) => { const b = q[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }); const sg = Math.sign(area) || 1;
  const e = q.map((a, i) => { const u = q[(i + n - 1) % n], v = q[(i + 1) % n], dx = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dx, dy) || 1; return [a[0] + dy / l * grow * sg, a[1] - dx / l * grow * sg]; });
  const path = k => { k.beginPath(); for (let i = 0; i <= n; i++) { const a = e[i % n], b = e[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? k.quadraticCurveTo(a[0], a[1], m[0], m[1]) : k.moveTo(m[0], m[1]); } };
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, h); g.save(); g.translate(X, Y); g.filter = 'blur(9px)'; g.fillStyle = 'rgba(8,9,12,.75)'; path(g); g.fill(); g.lineWidth = 9; g.strokeStyle = 'rgba(8,9,12,.6)'; g.stroke(); g.restore();   // soft contact shadow seats it in the steel
  t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.filter = 'none'; t.clearRect(0, 0, W, h); t.translate(X, Y); t.filter = `blur(${feather}px)`; t.fillStyle = '#000'; path(t); t.fill();
  t.globalCompositeOperation = 'source-in'; t.filter = `saturate(${1 - S.tone}) contrast(1.08) brightness(1.08)`; t.imageSmoothingQuality = 'high'; t.scale(-sx, s); t.rotate(-roll); t.translate(-c[0], -c[1]); t.drawImage(bmp, 0, 0); g.drawImage(tc, 0, 0); p.tex.needsUpdate = true;
}
function drawReal(f) {
  const { bmp, lm } = f, W = bmp.width, h = bmp.height, P = i => [lm[i].x * W, lm[i].y * h], a = lm[33], b = lm[263];
  const roll = Math.atan2((b.y - a.y) * h, (b.x - a.x) * W), span = Math.hypot((b.x - a.x) * W, (b.y - a.y) * h, (b.z - a.z) * W), fs = clamp(span / Math.max(1, Math.hypot((b.x - a.x) * W, (b.y - a.y) * h)), 1, 1.35);
  if (S.eyes === 'real') for (const [ids, i, o, side] of [[EYE_R, 133, 33, 1], [EYE_L, 362, 263, -1]]) { const p = eyeP[side], u = P(i), v = P(o), s = 345 * S.size / (.335 * span); cutout(p, bmp, ids.map(P), [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], roll, s * fs, s, p.W / 2, p.H / 2, 6 + S.cut * 70, 2.5 + S.cut * 14); }
  if (S.mouth === 'real') { const s = 520 * S.size / (.56 * span), c = P(13); cutout(mouthP, bmp, LIPS.map(P), c, roll, s * fs, s, mouthP.W / 2, mouthP.H * .36, 5 + S.cut * 60, 3 + S.cut * 14); }
}

// ---------- tracking
let worker = null, live = null, lastSeen = -1e9, anchor = null, busy = false, stats = { n: 0, ms: 0 };
const msg = t => $('msg').textContent = t, eul = new THREE.Euler(), qt = new THREE.Quaternion(), mtx = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
async function startTracking(source) {
  $('bCam').disabled = true;
  try {
    let src = source;
    if (!src) { msg('Waiting for camera permission…'); src = document.createElement('video'); src.muted = src.playsInline = true; src.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } } }); await src.play(); }
    msg('Loading face tracker…'); worker = new Worker('worker.js');
    const used = await new Promise((ok, no) => { worker.onmessage = e => e.data.ready ? ok(e.data.ready) : no(Error(e.data.error)); worker.onerror = e => no(Error(e.message || 'worker failed')); worker.postMessage({ init: 1 }); });
    worker.onmessage = e => { busy = false; onFace(e.data); };
    const send = async () => { if (!busy) { busy = true; try { const bmp = await createImageBitmap(src); worker.postMessage({ bmp }, [bmp]); } catch { busy = false; } } next(); };
    const next = () => src.requestVideoFrameCallback ? src.requestVideoFrameCallback(send) : requestAnimationFrame(send); next();
    msg(`Tracking (${used}). Look straight ahead with a relaxed face and press R.`); $('bCam').textContent = 'Recenter (R)'; $('bCam').disabled = false;
  } catch (e) { console.error(e); worker?.terminate(); worker = null; $('bCam').disabled = false; msg({ NotAllowedError: 'Camera access was blocked. Allow it in the address bar, then try again.', NotFoundError: 'No webcam found. Plug one in and try again.', NotReadableError: 'Another app is using the webcam. Close it and try again.' }[e.name] || 'Tracking could not start: ' + e.message); }
}
// eyebrow height above its own eye, measured with head rotation removed so nodding doesn't move the flaps
function browHeight(lm, W, h, brow, a, b, inv) {
  const p = i => new THREE.Vector3(lm[i].x * W, -lm[i].y * h, -lm[i].z * W).applyQuaternion(inv); const e = p(a).add(p(b)).multiplyScalar(.5), w = p(a).distanceTo(p(b));
  return brow.reduce((s, i) => s + p(i).y, 0) / brow.length / w - e.y / w;
}
const POSE = ['yaw', 'pitch', 'roll', 'x', 'y'], rate = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0 }; let poseT = 0, gap0 = 0, tongueT = 0, tongueOn = false, tongueSure = 0, lastPop = 0, teach = null, brain = null; try { brain = JSON.parse(localStorage.starshipTongue3 || 'null'); } catch {}
const guess = f => 1 / (1 + Math.exp(-f.reduce((s, v, i) => s + v * brain.w[i], brain.b)));
const near = (f, set) => { const d = set.map(p => p.reduce((s, v, i) => s + (v - f[i]) ** 2, 0)).sort((a, b) => a - b); return (d[0] + d[1] + d[2]) / 3; };
// Tongue = Starlinks, but only once it has been taught on this face. Two separate checks must agree for a quarter of a second, with the mouth open, so talking or yawning can't set it off.
function tongue(tg, gap) {
  if (!tg) return; const now = lastSeen; if (teach) { if (teach.on !== null) teach.rows.push([tg.f, teach.on]); return; }
  const p = brain ? guess(tg.f) : 0, yes = brain && S.sat && gap > .03 && p > (tongueOn ? Math.max(.5, brain.th - .2) : brain.th) && near(tg.f, brain.yes) < near(tg.f, brain.no) * (tongueOn ? 1.1 : .9); tongueSure = p;
  if (!yes) { if (now - tongueT > 120) tongueOn = false; if (!tongueOn) tongueHeld = 0; return; } tongueHeld ||= now; tongueT = now;
  if (now - tongueHeld > 250) { if (!tongueOn || now - lastPop > 420) { deploy(); lastPop = now; } tongueOn = true; }
}
let tongueHeld = 0;
const wait = ms => new Promise(r => setTimeout(r, ms));
async function teachTongue() {
  if (!worker) return msg('Turn the webcam on first, then teach it your tongue.'); if (teach) return; teach = { on: null, rows: [] }; const rec = async (on, ms) => { teach.on = on; await wait(ms); teach.on = null; };
  for (let i = 3; i; i--) { msg('Get ready to stick your tongue out: ' + i); await wait(800); } msg('Tongue OUT. Look around a little.'); await wait(500); await rec(1, 2600);
  msg('Tongue IN. Talk normally.'); await wait(900); await rec(0, 2600); msg('Now open your mouth WIDE, tongue inside.'); await wait(500); await rec(0, 2600); msg('Smile, pout, yawn. Tongue stays in.'); await wait(500); await rec(0, 2600); msg('Tongue OUT once more.'); await wait(800); await rec(1, 1800);
  const d = teach.rows; teach = null; if (d.filter(r => r[1]).length < 20 || d.filter(r => !r[1]).length < 40) return msg('I lost your face. Try teaching it again.');
  const test = d.filter((_, i) => (i / 8 | 0) % 4 === 3), fit = d.filter((_, i) => (i / 8 | 0) % 4 !== 3), n = d[0][0].length, train = rows => { const w = new Array(n).fill(0), share = rows.filter(r => r[1]).length / rows.length; let b = 0; for (let k = 0; k < 500; k++) { const g = new Array(n).fill(0); let gb = 0; for (const [x, y] of rows) { let z = b; for (let i = 0; i < n; i++) z += x[i] * w[i]; const e = (1 / (1 + Math.exp(-z)) - y) * (y ? .5 / share : .5 / (1 - share)); for (let i = 0; i < n; i++) g[i] += e * x[i]; gb += e; } for (let i = 0; i < n; i++) w[i] -= 1.2 * (g[i] / rows.length + .002 * w[i]); b -= 1.2 * gb / rows.length; } return { w, b }; };
  const pick = (y, m) => { const r = fit.filter(q => !!q[1] === y).map(q => q[0]); return Array.from({ length: Math.min(m, r.length) }, (_, i) => r[Math.floor(i * r.length / Math.min(m, r.length))].map(v => +v.toFixed(3))); };
  brain = { ...train(fit), yes: pick(true, 40), no: pick(false, 80), th: .7 }; brain.th = clamp(Math.max(...test.concat(fit).filter(r => !r[1]).map(r => guess(r[0]))) + .05, .7, .93);   // the bar sits above anything seen with the tongue in
  const hit = test.filter(r => r[1] && guess(r[0]) > brain.th).length / Math.max(1, test.filter(r => r[1]).length); if (hit < .6) { brain = null; return msg('I can\'t tell your tongue from your open mouth yet. More light on your face helps; then try again.'); }
  try { localStorage.starshipTongue3 = JSON.stringify(brain); } catch {} msg('Learned it (' + Math.round(hit * 100) + '% on frames it had not seen). Tongue out now launches Starlinks.'); refresh();
}
function onFace(f) {
  if (!f.lm) { f.bmp?.close?.(); return; }
  live?.bmp.close?.(); live = f; lastSeen = performance.now(); stats.n++; stats.ms = f.ms;
  const b = f.bs, l = f.lm, W = f.bmp.width, h = f.bmp.height; mtx.fromArray(f.m).decompose(v1, qt, v2); eul.setFromQuaternion(qt, 'YXZ'); const inv = qt.clone().invert();
  const raw = { yaw: -eul.y, pitch: eul.x, roll: -eul.z, x: -((l[33].x + l[263].x) / 2 - .5) * 2, y: -((l[33].y + l[263].y) / 2 - .5) * 2, hR: browHeight(l, W, h, [63, 105, 66], 33, 133, inv), hL: browHeight(l, W, h, [293, 334, 296], 263, 362, inv), uR: b.browOuterUpRight - b.browDownRight, uL: b.browOuterUpLeft - b.browDownLeft };
  const P3 = i => new THREE.Vector3(l[i].x * W, l[i].y * h, l[i].z * W), wide3 = P3(33).distanceTo(P3(263)); raw.gap = P3(13).distanceTo(P3(14)) / wide3; raw.run = f.tg?.run ?? 0;
  anchor ??= raw; const gone = clamp((lastSeen - poseT) / 1000, .008, .2); poseT = lastSeen; for (const k of POSE) { const n = raw[k] - anchor[k]; rate[k] = lerp(rate[k], (n - T[k]) / gone, .65); T[k] = n; }
  const wink = b.eyeBlinkRight - b.eyeBlinkLeft, brow = s => clamp((raw['h' + s] - anchor['h' + s]) * 3.2 + (raw['u' + s] - anchor['u' + s]) * .5, -1, 1);
  T.browR = clamp(brow('R') - smooth(wink, .3, .6), -1, 1); T.browL = clamp(brow('L') - smooth(-wink, .3, .6), -1, 1);
  // The door follows the real gap between the lips. A closed or resting mouth (up to about 3 mm) does nothing, speech opens it part way, a wide-open mouth (about 4 cm) opens it fully.
  const gap = Math.max(0, raw.gap - Math.min(anchor.gap, .05)); T.talk = clamp((gap + (gap - gap0) * .5 - .035) / (.40 / S.talk), 0, 1); gap0 = gap;
  tongue(f.tg, raw.gap);
  T.jaw = b.jawOpen; T.blinkR = clamp(b.eyeBlinkRight * 1.5 - .15, 0, 1); T.blinkL = clamp(b.eyeBlinkLeft * 1.5 - .15, 0, 1);
  T.gx = (b.eyeLookOutRight - b.eyeLookInRight + b.eyeLookInLeft - b.eyeLookOutLeft) / 2; T.gy = b.eyeLookUpLeft - b.eyeLookDownLeft;
  drawReal(f);
}
function idle(t) {
  T.yaw = Math.sin(t * .7) * .3; T.pitch = Math.sin(t * .9 + 1) * .06; T.roll = Math.sin(t * .53) * .08; T.x = Math.sin(t * .4) * .1; T.y = 0; const c = t % 10;
  T.jaw = c > 2 && c < 5.5 ? Math.abs(Math.sin(t * 8) * Math.sin(t * 3.1)) * .7 : 0; T.browR = c > 6 && c < 7.2 ? 1 : c > 8.4 ? 1 : 0; T.browL = c > 7.2 && c < 8.4 ? 1 : c > 8.4 ? 1 : 0; T.talk = Math.min(1, T.jaw * .8); T.blinkL = T.blinkR = t % 3.3 < .13 ? 1 : 0; T.gx = Math.sin(t * .7 + .4) * .7; T.gy = Math.sin(t * .5) * .25;
}

// ---------- explosion, engines, satellite
const puff = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 34; i++) { const a = rnd() * 7, d = rnd() * 38, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = rr(7, 22), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
const fire = Array.from({ length: 170 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, toneMapped: false })); s.visible = false; s.renderOrder = 3; body.add(s); return { s, v: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-.8, .5)).normalize().multiplyScalar(rr(4, 18)), y: rr(3, 47), life: rr(.8, 2.1), size: rr(4, 11), rot: rr(0, 6), org: new THREE.Color(0xff3a06).lerp(new THREE.Color(0xffc04a), rnd() ** 2) }; });
const HOT = new THREE.Color(0xffd070), SMK = new THREE.Color(0x2c2b2e); let boomAt = -1; const boom = () => { if (boomAt < 0) boomAt = 0; };
function explode(dt) {
  if (boomAt < 0) return; boomAt += dt; const t = boomAt, done = t > 5, back = 1 - smooth(t, 3.1, 4.7), d = done ? 0 : (1 - Math.exp(-1.5 * t)) / 1.5 * 2.2 * back, drop = done ? 0 : -1.1 * t * t * back; uD.value = d; uDrop.value = drop;
  for (const p of parts) { p.o.position.copy(p.pos).addScaledVector(p.v, d); p.o.position.y += drop; p.o.quaternion.setFromAxisAngle(p.ax, p.w * d).multiply(p.quat); }
  for (const f of fire) { const k = t / f.life; f.s.visible = k < 1 && !done; if (!f.s.visible) continue; f.s.position.set(0, f.y, 0).addScaledVector(f.v, (1 - Math.exp(-2.4 * t)) / 1.4); f.s.position.y += t * 2; f.s.scale.setScalar(f.size * (.35 + 1.1 * Math.sqrt(k))); f.s.material.rotation = f.rot + t * .4; f.s.material.color.copy(k < .16 ? HOT : f.org).lerp(k < .16 ? f.org : SMK, k < .16 ? k / .16 : clamp((k - .3) / .35, 0, 1)); f.s.material.opacity = Math.min(1, (1 - k) * 1.8); }
  if (done) boomAt = -1;
}
// ---------- satellites as real rigid bodies: they slide off the rail, then drift, fall or burn depending on where the ship is, and bounce off the hull, the flaps, the ground and each other
const sats = [], hot = new Set(); let queue = 0, popT = 0, drop = 0, popN = 0, holdDeploy = false; const Q1 = new THREE.Quaternion(), M1 = new THREE.Matrix4();
function deploy(n = 1) { if (S.sat) queue = Math.min(queue + n, 26); }          // press, hold or spam: requests queue up and go out one behind the other
function kill(i) { const s = sats[i]; scene.remove(s.o); hot.delete(s.o); sats.splice(i, 1); }
function clearSats() { while (sats.length) kill(0); for (const f of frags) f.t = 99; queue = 0; }
const HB = new THREE.Vector3(3.5, .16, 1.78), INV = new THREE.Vector3(1 / 1.02, 1 / 5.1, 1 / 4.09), busPts = []; for (const x of [-3.5, 0, 3.5]) for (const y of [-.16, .16]) for (const z of [-1.78, 1.78]) busPts.push([x, y, z, 0]);
const wingPts = []; for (const s of [-1, 1]) for (const k of [.05, .35, .7, 1]) for (const x of [-1.7, 1.7]) wingPts.push([x, 0, s, k]);
const spineN = 14, spine = Array.from({ length: spineN }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Vector3() })), pw = new THREE.Vector3(), pl_ = new THREE.Vector3(), nn = new THREE.Vector3(), rv = new THREE.Vector3(), vv = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), acc = new THREE.Vector3(), Mi = new THREE.Matrix4(), Mf = new THREE.Matrix4(); let spineOn = false;
function spineStep(dt) { spine.forEach((s, i) => { s.c.set(0, i * 4, 0); bendPt(s.c); t1.copy(s.c).applyMatrix4(body.matrixWorld); if (spineOn) s.v.lerp(t2.subVectors(t1, s.p).divideScalar(Math.max(dt, .004)).clampLength(0, 22), .5); s.p.copy(t1); }); spineOn = true; }   // where the bent ship's axis is and how fast it is moving
const spinInv = (s, v) => { Q1.copy(s.o.quaternion).invert(); v.applyQuaternion(Q1).multiply(INV).multiplyScalar(1 / (1 + 9 * s.run)); return v.applyQuaternion(s.o.quaternion); };
function hitAt(s, p, n, pen, vs, e, mu, other) {          // one contact: push apart, bounce along the normal, rub along the surface
  rv.subVectors(p, s.o.position); vv.crossVectors(s.w, rv).add(s.v).sub(vs); const vn = vv.dot(n); s.o.position.addScaledVector(n, pen * (other ? .5 : .8)); if (vn >= 0) return 0;
  t1.crossVectors(rv, n); spinInv(s, t1); const d = 1 + t2.crossVectors(t1, rv).dot(n), j = -(1 + e) * vn / d * (other ? .5 : 1); s.v.addScaledVector(n, j); s.w.add(spinInv(s, t1.crossVectors(rv, n).multiplyScalar(j)));
  vv.addScaledVector(n, -vn); const sl = vv.length(); if (sl > .01) { const jf = Math.min(mu * j, sl * .4); vv.multiplyScalar(-jf / sl); s.v.add(vv); s.w.add(spinInv(s, t1.crossVectors(rv, vv))); } s.hit = 1; return j;
}
function hullHit(p) {                                       // is this world point inside the ship? returns depth and leaves the outward normal in nn
  pl_.copy(p).applyMatrix4(Mi); if (pl_.y < -1 || pl_.y > 56 || pl_.lengthSq() > 5200) return 0; const i = clamp(pl_.y / 4, 0, spineN - 1.001), a = spine[i | 0].c, b = spine[(i | 0) + 1].c, f = i - (i | 0), cx = lerp(a.x, b.x, f), cz = lerp(a.z, b.z, f), y = pl_.y, x = pl_.x - cx, z = pl_.z - cz, r = Math.hypot(x, z);
  if (y > 0 && y < H + .1) { const R0 = radius(Math.min(y, H - .02)) + .08; if (r < R0) { const sl = y > NOSE ? (radius(Math.max(NOSE, y - .1)) - radius(Math.min(H, y + .1))) / .2 : 0; nn.set(x / (r || 1), sl, z / (r || 1)).normalize().transformDirection(body.matrixWorld); return Math.min(R0 - r, 1.2) + .01; } }
  if (r > 3.6 && r < 9.5) for (const w of walls) { if (y < w.y0 || y > w.y1 || pl_.x * w.side < 0) continue; pw.set(x, y, z).applyMatrix4(body.matrixWorld).applyMatrix4(w.inv); if (Math.abs(pw.z) < .55 && inside(w.poly, pw.x, pw.y, -.1)) { const sg = Math.sign(pw.z) || 1; nn.set(0, 0, sg).transformDirection(w.o.matrixWorld); return .55 - Math.abs(pw.z); } }
  return 0;
}
const walls = []; for (const f of flaps) walls.push({ o: f.pivot, side: f.side, y0: 40, y1: 49.5, inv: new THREE.Matrix4(), poly: [[.1, -.1], [3, -1.98], [3.64, -.19], [.1, 5.4]] }); for (const f of aft) walls.push({ o: f.p, side: f.side, y0: -.2, y1: 14.5, inv: new THREE.Matrix4(), poly: [[.04, .12], [3.3, .12], [3.3, 8.6], [.04, 13.7]] });
// pieces of a satellite that has broken up, each with its own glowing trail
const FN = 260, frags = Array.from({ length: FN }, () => ({ t: 99, life: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 1, ax: new THREE.Vector3(0, 1, 0), w: 1, c: 0 })); let fragI = 0;
const fragM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .22, .7), fixed(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), FN), trailM = (() => { const g = new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0), c = new THREE.InstancedBufferAttribute(new Float32Array(FN * 4), 4); g.setAttribute('tint', c); const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec4 tint; varying vec4 c; varying vec2 u; void main(){ c=tint; u=uv; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec4 c; varying vec2 u; void main(){ float y=abs(u.y-.5)*2., f=smoothstep(0.,.09,u.x), a=f*pow(1.-u.x,1.6)*pow(max(1.-y,0.),1.5), k=f*pow(1.-u.x,5.)*pow(max(1.-y,0.),5.); gl_FragColor=vec4((c.rgb*a+vec3(1.,.93,.96)*k*1.4)*c.a,1.); }' }), FN); return m; })();
for (const m of [fragM, trailM]) { m.frustumCulled = false; m.count = 0; scene.add(m); } trailM.renderOrder = 42; hot.add(fragM);
function shatter(s, n, spread, zs) { for (let i = 0; i < n; i++) { const f = frags[fragI++ % FN]; f.t = 0; f.life = rr(1.1, 3.4); f.p.set(rr(-3.4, 3.4), rr(-.2, .2), zs ? zs * rr(4, 5 + 25 * s.run) : rr(-1.7, 1.7)).applyQuaternion(s.o.quaternion).add(s.o.position); f.v.copy(s.v).add(t1.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(spread)); f.s = rr(.25, zs ? 1.5 : 1.25); f.ax.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(); f.w = rr(4, 16); f.c = rnd(); } }
function burn(dt) {
  let n = 0; const fl = P?.flow, tint = trailM.geometry.attributes.tint, cz = v1.setFromMatrixColumn(cam.matrixWorld, 2); if (fl && P.pl > .1) for (const f of frags) { f.t += dt; const k = f.t / f.life; if (k >= 1) continue; f.v.addScaledVector(fl, dt * (22 + 26 * (1 - f.s))); f.p.addScaledVector(f.v, dt); const s = f.s * (1 - k * k * .8), h = P.pl * Math.min(1, f.t * 5) * (1 - k);
    fragM.setMatrixAt(n, M1.compose(f.p, Q1.setFromAxisAngle(f.ax, f.w * f.t), t1.set(s, s, s))); const L = (6 + 30 * k) * (.5 + s), W = .7 + 1.5 * s; t2.copy(fl).multiplyScalar(L); vv.crossVectors(cz, fl).normalize().multiplyScalar(W); M1.makeBasis(t2, vv, cz).setPosition(pw.copy(f.p).addScaledVector(fl, -.06 * L)); trailM.setMatrixAt(n, M1); tint.setXYZW(n, 1, lerp(.36, .58, f.c), lerp(.72, .30, f.c), h * 1.5); n++; }
  // satellites that are still whole trail plasma as well
  if (fl && P.pl > .1) for (const s of sats) { if (s.rail || n >= FN) continue; const g = clamp(s.t - .5, 0, 1); M1.makeBasis(t2.copy(fl).multiplyScalar(34), vv.crossVectors(cz, fl).normalize().multiplyScalar(8), cz).setPosition(pw.copy(s.o.position).addScaledVector(fl, -3.5)); trailM.setMatrixAt(n, M1); fragM.setMatrixAt(n, M1.makeScale(0, 0, 0)); tint.setXYZW(n, 1, .36, .76, g * P.pl * .75); n++; }
  fragM.count = trailM.count = n; if (n) { fragM.instanceMatrix.needsUpdate = trailM.instanceMatrix.needsUpdate = tint.needsUpdate = true; }
}
const Z0 = new THREE.Vector3();
function physics(dt) {
  Mi.copy(body.matrixWorld).invert(); for (const w of walls) w.inv.copy(w.o.matrixWorld).invert(); const floor = P && P.alt < 2500 ? (P.mars ? 0 : -90) - P.alt : -1e9, pinned = P && P.pin, firing = P && P.alt > 5 && (P.boost || P.en > .1);
  for (const s of sats) { if (s.rail) continue; const o = s.o; acc.set(0, 0, 0);
    if (P && pinned && P.alt < 5) acc.y = P.mars ? -3.71 : -9.81; else if (firing) acc.set(0, -14, 0).applyQuaternion(P.q); else if (P && P.pl > .1) acc.copy(P.flow).multiplyScalar(5 + 16 * P.pl); else if (P && P.alt < 6e4) acc.copy(P.flow).multiplyScalar(7).addScaledVector(t1.set(s.side, 0, 0).applyQuaternion(P.q), 5);
    else if (s.t < 9) acc.set(s.side * 3.2, s.up, -2.3).applyQuaternion(P ? P.q : Qi);            // in orbit each one eases off to its own side and falls behind
    s.v.addScaledVector(acc, dt); if (P && !pinned && P.alt < 9e4) { s.v.multiplyScalar(1 - .12 * dt); s.w.add(t1.set(Math.sin(s.t * 3 + s.up * 9), Math.sin(s.t * 2.3 + s.side), Math.cos(s.t * 2.7)).multiplyScalar(dt * (.5 + P.pl * 2.5))); }
    if (fly >= 0 && s.t > 9) s.v.multiplyScalar(1 + 1.1 * dt);
    s.w.clampLength(0, 5); o.position.addScaledVector(s.v, dt); const w = s.w.length(); if (w > 1e-4) o.quaternion.premultiply(Q1.setFromAxisAngle(t1.copy(s.w).divideScalar(w), w * dt)).normalize();
    if (world.pad.visible && P.alt < 200) {                              // the tower is solid too
      const g = world.pad.position; pl_.set(o.position.x - g.x, 0, o.position.z - g.z - 30.8); const r = pl_.length(), up = o.position.y - g.y; if (r < 11.5 && r > .1 && up < 146) { nn.copy(pl_).divideScalar(r); if (hitAt(s, pw.copy(o.position).addScaledVector(nn, -3), nn.clone(), 11.5 - r, Z0, .35, .3) > .2) s.w.addScaledVector(t1.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)), .6); } }
    const reach = s.run > .02 ? 34 : 4.5; pl_.copy(o.position).applyMatrix4(Mi); const rad0 = Math.hypot(pl_.x, pl_.z), nearShip = rad0 < reach + 14 && pl_.y > -reach - 4 && pl_.y < 56 + reach, nearFloor = o.position.y - reach < floor;
    if (nearShip || nearFloor) { let hits = 0; for (const c of s.run > .02 ? busPts.concat(wingPts) : busPts) { const p = t2.set(c[0], c[1], c[3] ? c[2] * (1.75 + 3 * Math.min(1, s.arm) + 25.5 * s.run * c[3]) : c[2]).applyQuaternion(o.quaternion).add(o.position), P0 = s.tmp.copy(p);
        if (nearShip) { const d = hullHit(P0); if (d > 0) { const i = clamp(pl_.y / 4, 0, spineN - 1.001) | 0; const j = hitAt(s, P0, nn, d / (1 + hits), spine[i].v, .42, .25); hits++; if (j > .3 && s.run > .02 && c[3]) s.v.multiplyScalar(.97); } }
        if (nearFloor && P0.y < floor) { hitAt(s, P0, nn.set(0, 1, 0), Math.min(1, floor - P0.y) / (1 + hits), Z0, .22, .6); hits++; s.v.multiplyScalar(.985); s.w.multiplyScalar(.95); s.down = 1; } } } }
  for (let i = 0; i < sats.length; i++) for (let k = i + 1; k < sats.length; k++) { const a = sats[i], b = sats[k]; if (a.o.position.distanceToSquared(b.o.position) > 64 || a.rail && b.rail) continue;
    for (const [s, q] of [[a, b], [b, a]]) for (const c of busPts) { const p = s.tmp.set(c[0], c[1], c[2]).applyQuaternion(s.o.quaternion).add(s.o.position); Q1.copy(q.o.quaternion).invert(); pw.subVectors(p, q.o.position).applyQuaternion(Q1); const dy = .24 - Math.abs(pw.y); if (dy <= 0 || Math.abs(pw.x) > HB.x || Math.abs(pw.z) > HB.z) continue; nn.set(0, Math.sign(pw.y) || 1, 0).applyQuaternion(q.o.quaternion); if (!s.rail) hitAt(s, p, nn, dy, acc.copy(q.v), .35, .2, 1); if (!q.rail) hitAt(q, p, nn.negate(), dy, acc.copy(s.v), .35, .2, 1); } }
}
function flySats(dt) {
  if (!S.sat && queue) queue = 0; popT -= dt; if (holdDeploy && S.sat && queue < 2) queue = 2; spineStep(dt);
  if (queue && open > .8 && popT <= 0 && boomAt < 0) { queue--; popT = .34; drop = 1; const o = makeSat(), side = popN++ % 2 ? 1 : -1; if (sats.length > 44) kill(0); scene.add(o); hot.add(o); o.traverse(m => { m.castShadow = true; m.customDepthMaterial = world.depth; }); sats.push({ o, t: 0, z: .35, rail: true, run: 0, arm: 0, e: 0, side, up: rr(-.5, .8), v: new THREE.Vector3(), w: new THREE.Vector3(), tmp: new THREE.Vector3(), brk: rr(1.5, 2.3), brk2: rr(2.7, 4) }); }
  drop = Math.max(0, drop - dt * 6); rack.position.y = SLOT + smooth(drop, 0, 1) * PITCH;
  for (let i = sats.length - 1; i >= 0; i--) { const s = sats[i], o = s.o; s.t += dt;
    if (s.rail) { const sp = Math.min(12, 3 + s.t * 40); s.z += sp * dt; nn.set(0, 0, 1); bendPt(o.position.set(0, SLOT, s.z), nn); t1.set(0, 1, 0); bendPt(t2.set(0, SLOT, s.z), t1); nn.normalize(); t1.addScaledVector(nn, -t1.dot(nn)).normalize(); o.quaternion.setFromRotationMatrix(M1.makeBasis(t2.crossVectors(t1, nn), t1, nn)).premultiply(body.quaternion); o.position.applyMatrix4(body.matrixWorld);
      if (s.z > 6.7) { s.rail = false; s.v.copy(nn).applyQuaternion(body.quaternion).multiplyScalar(sp * .8).add(spine[9].v); s.w.set(rr(-.25, .25), rr(-.35, .35), rr(-.2, .2)).applyQuaternion(o.quaternion); } continue; }
    // the arrays only run out in space, and only once it is well clear
    const out = !P || P.alt > 1.2e5 ? 1 : 0; pl_.copy(o.position).applyMatrix4(Mi); if (out && (s.e > 0 || Math.hypot(pl_.x, pl_.z) > 24)) s.e = Math.min(1, s.e + dt / 3.2); if (!s.torn) { o.userData.open(s.e); s.arm = smooth(s.e, 0, .25); s.run = smooth(s.e, .15, .8); }
    if (P && P.pl > .25) { s.burn = (s.burn || 0) + dt * (.4 + P.pl); if (!s.torn && s.burn > s.brk) { s.torn = 1; shatter(s, 7, 5, 1); shatter(s, 7, 5, -1); s.w.multiplyScalar(2.5); s.run = 0; } if (s.burn > s.brk2) { shatter(s, 20, 9); kill(i); continue; } }
    if (o.position.lengthSq() > 460 ** 2 || s.t > (fly >= 0 ? 24 : 75) || s.down && s.t > 25) kill(i); }
  physics(Math.min(dt, .034)); burn(dt);
}

// ---------- scenes
const ringMap = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const g = c.getContext('2d'); for (let y = 0; y < 15; y++) { const l = rr(200, 222) | 0; g.fillStyle = `rgb(${l},${l},${l + 3})`; g.fillRect(0, y * 136.6, 1024, 138); g.fillStyle = 'rgba(50,48,52,.6)'; g.fillRect(0, y * 136.6, 1024, 2); g.fillStyle = 'rgba(45,42,45,.35)'; for (let x = 10; x < 1024; x += 34) for (let k = 14; k < 130; k += 16) g.fillRect(x, y * 136.6 + k, 2, 4); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const world = createWorld({ renderer, scene, cam, body, steel: { map: ringMap }, uHeat });
let fly = -1, P = null, sceneT = 0; const boostMat = plumeMat.clone(), bp = (() => { const g = new THREE.CylinderGeometry(4.1, 6.4, 1, 64, 24, true); g.translate(0, -.5, 0); const m = new THREE.Mesh(g, boostMat); m.position.y = -72.8; m.visible = false; world.booster.add(m); const g2 = new THREE.CylinderGeometry(2.4, 3.6, 1, 48, 24, true); g2.translate(0, -.5, 0); const m2 = new THREE.Mesh(g2, boostMat); m.add(m2); return m; })();
function sceneNow(dt) {
  sceneT += dt; if (fly < 0) return still(S.scene, sceneT); const was = fly; fly = Math.min(END, fly + dt); const o = mission(fly); if (was < SEP && fly >= SEP) world.detach(o); if (S.sat && fly > 111 && fly < 129 && Math.floor(fly / 1.5) !== Math.floor(was / 1.5)) deploy();
  if (fly >= END) { const c = { ...CT }; fly = -1; S.scene = 'caught'; sceneT = 0; useCam({ a: c.a + rad(o.a), e: c.e + rad(o.e), r: c.r, h: o.h * c.h, x: c.x, y: o.y + c.y, z: c.z, f: c.f }, true); msg('Mission complete.'); refresh(); } return o;    // same place, same view: the flight simply becomes the "caught" scene
}
const hud = $('hud'), BASE = { env: .8, k: 2, r: 5, r2: 3 }, C1 = new THREE.Color(0x9fc2ff), C2 = new THREE.Color(0xffd9b0), CP = new THREE.Color(0xff7a4c), CQ = new THREE.Color(0xe878c8);
const SUN = new THREE.Vector3(), Qi = new THREE.Quaternion(); rim.shadow.mapSize.set(2048, 2048); Object.assign(rim.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 1, far: 900 }); rim.shadow.camera.updateProjectionMatrix(); rim.shadow.bias = -.0006; rim.shadow.normalBias = .25; scene.add(rim.target); renderer.shadowMap.type = THREE.PCFSoftShadowMap; let shadows = false;
function lightUp() {                                                       // in a real place the strong light is the sun, from its real direction; the key light stays near the camera so the face is always lit
  const pl = P?.pl || 0, sp = P ? smooth(P.alt, 9e3, 8e4) : 0, day = P ? smooth(P.sun.y, sp > .5 ? -.32 : -.1, sp > .5 ? -.2 : .12) : 1; scene.environmentIntensity = BASE.env * lerp(1, .55, sp) * lerp(1, .7, pl) * lerp(.4, 1, day);
  if (P) { SUN.copy(P.sun); rim.position.copy(SUN).multiplyScalar(420).add(v1.set(0, -30, 0)); rim.target.position.set(0, -30, 0); rim.intensity = 4.6 * day * (1 - .4 * pl); rim.color.setHex(P.mars ? 0xffe2c4 : 0xfff0d8).lerp(C2, 1 - smooth(P.sun.y, .05, .4)); key.position.copy(v1.set(-.5, .55, 1).applyQuaternion(cam.quaternion)); key.intensity = lerp(.75, 1.25, day) * lerp(1, .7, pl) * (P.alt < 3000 ? clamp(48 / (view.h * (fly >= 0 ? P.h || 60 : 1)), .12, 1) : 1); rim2.position.copy(v1.copy(P.flow).multiplyScalar(-8)); rim2.color.copy(CQ); rim2.intensity = pl * 5; }
  else { rim.position.set(7, 4, -5); rim.target.position.set(0, 0, 0); rim.intensity = 5; rim.color.copy(C1); key.position.set(-5, 6, 8); key.intensity = 2; rim2.position.set(-8, 2, -4); rim2.color.copy(C2); rim2.intensity = 3; }
  const want = !!P && P.alt < 1500 && (P.site || P.mars) ? true : false; if (want !== shadows) { shadows = want; body.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; }); world.booster.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = o.receiveShadow = true; o.customDepthMaterial = world.depth; } }); renderer.shadowMap.enabled = want; rim.castShadow = want; scene.traverse(o => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; }); }
  black.emissive.setRGB(pl * .10, pl * .028, pl * .03); hexM.emissive.copy(black.emissive);
}
// ---------- head motion. Four ways to try, all from the same tracked head:
// still = only the top turns, the tail never moves · sway = the tail answers a little, late and the other way · curve = the whole length bends · rigid = the whole ship turns (the old way)
const HEADS = { still: { n: [15, 35], r: 0, t: 0, b: .16 }, sway: { n: [13, 35], r: .10, t: .16, b: .2 }, curve: { n: [1, 47], r: .22, t: 0, b: .3 }, rigid: { n: [13, 35], r: 1, t: 0, b: .55 } };
const flopS = [0, 1, 2, 3].map(() => ({ x: 0, v: 0 })), tail = [0, 1, 2].map(() => ({ x: 0, v: 0 })), rigid = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0 }, spring = (s, to, w, z, dt) => { const N = 4, h = dt / N; for (let j = 0; j < N; j++) { s.v += ((to - s.x) * w * w - 2 * z * w * s.v) * h; s.x += s.v * h; } return s.x; };
let headK = { n0: 13, n1: 35, r: .1, t: .16, b: .2 };
function poseHead(dt) {
  const H = HEADS[S.head] || HEADS.sway, e = 1 - Math.exp(-dt * 6), free = P ? P.free : 1, pin = P?.pin || 0, m = S.move, on = pin === 2 ? P.hold : 1; for (const [k, v] of [['n0', H.n[0]], ['n1', H.n[1]], ['r', H.r], ['t', H.t], ['b', H.b]]) headK[k] += (v - headK[k]) * e;
  const yaw = soft(E.yaw * m, .85), pitch = soft(E.pitch * .8 * m, .42), roll = soft(E.roll * .8 * m, .42), x = soft(E.x * 5 * m, 5), y = soft(E.y * 3 * m, 3), r = headK.r * free, keep = 1 - r;
  const f = S.flop * (boomAt < 0 ? 1 : 0), sh = P?.sh || 0, n = () => (Math.random() - .5) * sh * .25, tgt = [(V.roll * .2 - V.x * .05) * m + n(), -V.pitch * .2 * m + n(), -V.yaw * .22 * m, soft(V.y * .035 * m, .12)], w = [8.5, 8.5, 10, 13], L = [.42, .42, .6, .12]; flopS.forEach((s, i) => spring(s, tgt[i], w[i], .16, dt)); const flop = flopS.map((s, i) => soft(s.x * f * 1.6, L[i]));
  spring(tail[0], yaw, 5, .35, dt); spring(tail[1], pitch, 5, .35, dt); spring(tail[2], roll, 5, .35, dt);
  BEND.uPin.value = pin === 2 ? 1 : 0;
  if (pin === 2) {                                                          // hanging from the pins: a pendulum. The nose and the pins don't move at all
    rigid.yaw = rigid.pitch = rigid.roll = rigid.x = rigid.y = 0; BEND.uNeck.value.set(.5, 12); BEND.uHead.value.set((tail[2].x * .34 - x * .012) * on, -tail[1].x * .34 * on, 0); BEND.uBend.value.set(flop[0] * .22 * on, flop[1] * .22 * on, 0, 0); return; }
  const back = headK.t * free; rigid.yaw = yaw * r - tail[0].x * back; rigid.pitch = pitch * r - tail[1].x * back * .8; rigid.roll = roll * r - tail[2].x * back * .8; rigid.x = x * (.25 + .75 * r) * free; rigid.y = y * free;
  // three's yaw/pitch/roll turned into a lean towards x / z and a twist, less whatever the rigid part already did
  const ry = yaw - rigid.yaw, rp = pitch - rigid.pitch, rr_ = roll - rigid.roll; BEND.uNeck.value.set(headK.n0, headK.n1); BEND.uHead.value.set(-rr_ * Math.cos(ry) + rp * Math.sin(ry) + x * .012 * (1 - free * .5), rp * Math.cos(ry) + rr_ * Math.sin(ry), ry); BEND.uBend.value.set(...flop);
}

// ---------- main loop
let aftFold = 0; const LEAD = .045; let thrust = 0, boost = 0, engineKey = false, wide = 0, open = 0, prev = performance.now(), hold = null, frames = 0; const T0 = prev;
function follow(k, target, time, dt) {                  // critically damped: no jitter at rest, no jumps between camera frames
  const w = 2 / time, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), c = E[k] - target, tmp = (V[k] + w * c) * dt; V[k] = (V[k] - w * tmp) * e; E[k] = target + (c + tmp) * e;
}
function step(now, dt) {
  const t = (now - T0) / 1000, tracked = worker && now - lastSeen < 1200; if (!tracked) idle(t); if (hold) { Object.assign(T, hold); if (hold.jaw != null && hold.talk == null) T.talk = Math.min(1, hold.jaw * 1.6); }  P = sceneNow(dt); frames++;
  // While the head moves, aim where it will be by the time this picture is shown: that cancels camera and detection delay. At rest it only smooths.
  const ahead = tracked && !hold ? Math.min(.085, LEAD + (now - lastSeen) / 1000) : 0;
  for (const k in T) if (k in rate) { const go = smooth(Math.abs(rate[k]), .06, .5); follow(k, T[k] + rate[k] * ahead * go, tracked ? lerp(.07, .03, go) : .09, dt); } else follow(k, T[k], k === 'talk' ? .022 : /jaw|blink/.test(k) ? .05 : /brow/.test(k) ? .1 : .09, dt);
  wide = E.jaw > .7 ? wide + dt : 0; { const want = engineKey || wide > .6 ? 1 : 0; thrust = lerp(thrust, P?.boost ? P.en : Math.max(want, P?.en || 0), 1 - Math.exp(-dt * 5)); boost = lerp(boost, P?.boost ? Math.max(P.bo, want) : 0, 1 - Math.exp(-dt * 4)); if (P) P.bo = boost; }
  poseHead(dt); body.rotation.set(rigid.pitch, rigid.yaw, rigid.roll, 'YXZ'); if (P) body.quaternion.premultiply(P.q); body.position.set(0, -PIVOT, 0).applyQuaternion(body.quaternion); body.position.y += PIVOT + rigid.y + (P ? 0 : thrust * .8); body.position.x += rigid.x;
  body.updateMatrixWorld(); BEND.uShip.value.copy(body.matrixWorld); BEND.uShipI.value.copy(body.matrixWorld).invert(); lightUp();
  // eyebrows drive the forward flaps one by one: raised = fully out, lowered = folded toward leeward
  for (const f of flaps) { const b = f.side > 0 ? E.browR : E.browL; f.pivot.rotation.y = -clamp(.55 - (b > 0 ? b * .62 : b * .8) * S.flap, -.1, 1.35); }
  { const q = P && P.alt > 300 && !P.boost ? smooth(Math.abs(P.flow.y) + (P.pl || 0), .2, .7) * (P.ga < 0 ? 1 : 0) : 0; aftFold = lerp(aftFold, q, 1 - Math.exp(-dt * 2)); for (const a of aft) a.p.rotation.y = -.3 - aftFold * (.42 + .10 * Math.sin(t * 1.9 + a.side) + .06 * Math.sin(t * 4.3 * a.side)); }
  // payload door pulls inward, then slides up out of the way
  const busy2 = queue > 0 || sats.some(s => s.rail), want = busy2 ? 1 : S.mouth === 'bay' ? E.talk : 0; open = lerp(open, want, 1 - Math.exp(-dt * (busy2 || want < open ? 45 : 90))); const hh = .435 * lerp(1, S.door, open); uSlot.value.set(36.185 - hh, hh, 0);
  const pull = smooth(open, 0, .18); if (boomAt < 0) { door.position.set(0, open * (hh * 2 + .06), 0); door.scale.set(1 - pull * .05, 1, 1 - pull * .05); }
  plumeMat.uniforms.t.value = t; plumeMat.uniforms.k.value = thrust; for (const p of plumes) { p.visible = thrust > .02 && boomAt < 0; p.scale.set(1, (5 + thrust * 23) * (p.userData.v ? 1.05 : .9) * (1 + Math.sin(t * 47 + p.id) * .04), 1); }
  fireLight.intensity = thrust * 900 + (boomAt >= 0 ? 2500 * Math.exp(-boomAt * 2.5) : 0); explode(dt); flySats(dt); boostMat.uniforms.t.value = t; boostMat.uniforms.k.value = boost; bp.visible = boost > .02; bp.scale.set(1, (30 + 75 * boost) * (1 + Math.sin(t * 41) * .03), 1);
  const real = tracked && S.eyes === 'real'; if (!real) for (const s of [-1, 1]) toonEye(eyeP[s], s); mouthP.m.visible = tracked && S.mouth === 'real'; for (const p of [eyeP[-1], eyeP[1], mouthP]) p.m.material.depthTest = boomAt < 0;
  camStep(dt, t); world.update(P, t, dt); world.prepass(t, P, hideInMask, hot, (fly >= 0 ? P.h : 1) * view.h); if (fly >= 0) { const T = Math.round(P.T), h = Math.floor(Math.abs(T) / 3600), n2 = v => String(v).padStart(2, '0'), txt = P.label + '\nT' + (T < 0 ? '-' : '+') + n2(h) + ':' + n2(Math.floor(Math.abs(T) / 60) % 60) + ':' + n2(Math.abs(T) % 60) + '   ' + (P.alt < 1000 ? Math.round(P.alt) + ' m' : (P.alt / 1000).toFixed(P.alt < 1e4 ? 1 : 0) + ' km') + '   ' + Math.round(Math.max(0, P.v) / 10) * 10 + ' km/h' + (P.orbit ? '   orbit ' + P.orbit : ''); if (hud.textContent !== txt) hud.textContent = txt; }
  renderer.render(scene, cam); drawGizmo();
}
// ---------- camera. a = round, e = up, r = roll, h = metres of height framed, x/y/z = the point on the ship it looks at, f = lens angle
const C0 = { a: 0, e: 0, r: 0, h: 27, x: 0, y: 40.6, z: 0, f: 28 }, MIS = { a: 0, e: 0, r: 0, h: 1, x: 0, y: 0, z: 0, f: 28 }, d2 = Math.PI / 180, SHIP = { h: 66, y: 25.5 };
const CAMS = {
  plain: [['Face', {}], ['Three-quarter', { a: 40 * d2, e: .08, h: 34, y: 38 }], ['Side', { a: 90 * d2, ...SHIP }], ['Heat shield', { a: 180 * d2, ...SHIP }], ['Whole ship', SHIP], ['From below', { a: .5, e: -.7, ...SHIP }]],
  pad: [['Face, from the tower', { a: 0, e: 0, h: 27, y: 39.6, f: 72 }], ['Face, tower beside', { a: 33 * d2, e: .03, h: 32, y: 38 }], ['Whole stack', { a: 34 * d2, e: .05, h: 205, y: -16 }], ['Launch site from the air', { a: -48 * d2, e: .5, h: 560, y: -60 }], ['Both pads', { a: 20 * d2, e: .32, h: 620, x: -120, y: -40, z: 0 }], ['Launch mount', { a: -40 * d2, e: .16, h: 64, y: -72 }], ['From the wetland', { a: 150 * d2, e: .015, h: 250, y: -10 }], ['Heat shield', { a: 180 * d2, e: .05, ...SHIP }]],
  caught: [['Face, from the tower', { a: 0, e: .04, h: 28, y: 39.4, f: 72 }], ['Face, held by the arms', { a: 38 * d2, e: .06, h: 44, y: 36 }], ['Between the arms (cutaway)', { a: 0, e: .04, h: 30, y: 39 }], ['Whole ship swinging', { a: 38 * d2, e: .03, h: 92, y: 20 }], ['Heat shield', { a: 180 * d2, e: .08, h: 80, y: 24 }], ['Site from the air', { a: -48 * d2, e: .5, h: 480, y: -50 }]],
  orbit: [['Face', { a: 8 * d2, e: -.04 }], ['Whole ship and Earth', { a: 38 * d2, e: .28, ...SHIP, h: 76 }], ['Earth below', { a: 20 * d2, e: .75, ...SHIP }], ['Heat shield', { a: 180 * d2, ...SHIP }]],
  reentry: [['Side, plasma streaming past', { a: 74 * d2, e: -.04, h: 62, y: 27 }], ['Face, three-quarter', { a: 46 * d2, e: .05, h: 32, y: 39 }], ['Onboard flap camera', { a: .42, e: 1.0, h: 15, x: 4.4, y: 9, z: 1, f: 62 }], ['Shield side', { a: 138 * d2, e: -.12, h: 66, y: 25 }], ['Nose first', { a: 60 * d2, e: .8, h: 50, y: 32 }], ['Face on (into the plasma)', {}]],
  flop: [['Above, Starbase below', { a: 10 * d2, e: .05, h: 58, y: 29 }], ['Face', {}], ['Side', { a: 90 * d2, e: 0, ...SHIP }], ['Three-quarter', { a: 58 * d2, e: .2, h: 62, y: 27 }], ['Onboard flap camera', { a: .42, e: 1.0, h: 15, x: 4.4, y: 9, z: 1, f: 62 }], ['From below (heat shield)', { a: 160 * d2, e: .1, ...SHIP }]],
  mars: [['Face', { a: 12 * d2, e: .02 }], ['Whole ship', { a: 26 * d2, e: .04, h: 74, y: 27 }], ['From the ground', { a: -30 * d2, e: -.18, h: 70, y: 28 }], ['Heat shield', { a: 180 * d2, e: .04, h: 74, y: 27 }]],
  mission: [['Film camera', {}], ['Closer', { h: .6 }], ['Wider', { h: 1.7 }], ['Other side', { a: 1.4 }]]
};
CAMS.mentry = CAMS.reentry; CAMS.mflop = CAMS.flop.map(([n, c]) => [n.replace('Starbase', 'Mars'), c]);
const where = () => fly >= 0 ? 'mission' : CAMS[S.scene] ? S.scene : 'plain', CT = { ...C0 }, view = { ...C0 }, base = () => where() === 'mission' ? MIS : C0;
const Lq = new THREE.Quaternion(), Fq = new THREE.Quaternion(), qa = new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0), YA = new THREE.Vector3(0, 1, 0), ZA = new THREE.Vector3(0, 0, 1), tgt3 = new THREE.Vector3(), back3 = new THREE.Vector3(); let cutK = 0;
function useCam(c, now) { const mine = S.cams[where()], w = { ...base(), ...(c || mine || CAMS[where()][0][1]) }; w.a = view.a + Math.atan2(Math.sin(w.a - view.a), Math.cos(w.a - view.a)); w.r = view.r + Math.atan2(Math.sin(w.r - view.r), Math.cos(w.r - view.r)); Object.assign(CT, w); if (now) Object.assign(view, CT); orbSeen = ''; }
const home = () => { const k = where(); useCam(CAMS[k][0][1]); msg(S.cams[k] ? 'Back to the built-in view. Your saved view for this scene is still under Camera.' : 'Back to the built-in view.'); refresh(); };
const saveCam = () => { S.cams = { ...S.cams, [where()]: { ...CT } }; save(); refresh(); msg('Saved. This scene now always starts with this view.'); };
const dropCam = () => { const c = { ...S.cams }; delete c[where()]; S.cams = c; save(); useCam(); refresh(); msg('Your saved view for this scene is gone.'); };
const fullView = () => { if (fly >= 0) CT.h = CT.h > 1.3 ? 1 : 1.8; else if (CT.h < 50) { CT.h = P?.boost ? 205 : 68; CT.y = P?.boost ? -16 : 25.5; CT.x = CT.z = 0; } else { CT.h = 27; CT.y = 40.6; CT.x = CT.z = 0; } };
function camStep(dt, t) {
  const k = 1 - Math.exp(-dt * 13); for (const n in view) view[n] += (CT[n] - view[n]) * k; const M = fly >= 0 ? P : null, a = view.a + (M ? rad(P.a) : 0), e = view.e + (M ? rad(P.e) : 0), narrow = Math.max(1, .8 / cam.aspect), h = (M ? P.h * view.h : view.h) * narrow, y = view.y + (M ? P.y : 0);
  Fq.identity(); if (P) Fq.slerp(P.q, M ? P.w : P.w ?? 1); Lq.setFromAxisAngle(YA, a).multiply(qa.setFromAxisAngle(XA, -e)).multiply(qa.setFromAxisAngle(ZA, view.r)); cam.quaternion.copy(Fq).multiply(Lq); cam.fov = view.f;
  tgt3.set(0, y - PIVOT, 0).applyQuaternion(P ? P.q : Qi).add(v1.set(view.x, 0, view.z).applyQuaternion(Fq)); tgt3.y += PIVOT; const dist = h / 2 / Math.tan(rad(view.f / 2)) + 4; back3.set(0, 0, 1).applyQuaternion(cam.quaternion); cam.position.copy(tgt3).addScaledVector(back3, dist);
  const sh = (P?.sh || 0) + thrust * .15; if (sh) { cam.position.x += (Math.sin(t * 61) + Math.sin(t * 37)) * sh * h * .0011; cam.position.y += (Math.sin(t * 53) + Math.sin(t * 43)) * sh * h * .0011; }
  const floor = P && P.alt < 3000 ? (P.mars ? 1.6 : -88) - P.alt : -1e9; if (cam.position.y < floor) { cam.position.y = floor; cam.up.set(0, 1, 0); cam.lookAt(tgt3); cam.quaternion.multiply(qa.setFromAxisAngle(ZA, view.r)); back3.set(0, 0, 1).applyQuaternion(cam.quaternion); }
  // the real tower stands on the steel side, in front of the face: when it would block the view it is cut away, like a section view
  const sn = Math.hypot(back3.x, back3.z) || 1, block = P?.site && P.alt < 90 && h < 260 && dist > 17 && back3.z > 0 && 30.8 * Math.abs(back3.x / sn) < 11 && cam.position.y < 75; cutK += ((block ? 1 : 0) - cutK) * (1 - Math.exp(-dt * 7)); const n0 = Math.max(.6, dist * .05);
  cam.near = cutK > .01 ? lerp(n0, Math.max(n0, dist - 15.5 * back3.z), cutK) : n0; cam.far = dist + (world.pad.visible ? 2600 + (P?.alt || 0) * 1.5 : 1500); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
// ---------- view control in the corner. Drag the ball to orbit, the curved arrows roll the picture, the triangles step 90 degrees, the lettered dots snap to a face
const ball = $('orb'), og = ball.getContext('2d'), GS = 176, GR = 54, AX = [['FACE', 0, 0, 1, 0, 0], ['SHIELD', 0, 0, -1, Math.PI, 0], ['L', -1, 0, 0, -Math.PI / 2, 0], ['R', 1, 0, 0, Math.PI / 2, 0], ['NOSE', 0, 1, 0, null, Math.PI / 2], ['TAIL', 0, -1, 0, null, -Math.PI / 2]]; let orbSeen = '', hover = '';
const gCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400), gScene = new THREE.Scene(), gDisc = new THREE.Mesh(new THREE.CircleGeometry(GR, 72), new THREE.MeshBasicMaterial({ color: 0x141c29, transparent: true, opacity: .86, toneMapped: false })), gFlat = new THREE.OrthographicCamera(-GS / 2, GS / 2, GS / 2, -GS / 2, -1, 1); fixed(gDisc.material); gScene.add(gDisc); { const h = GS / 2 / GR * 29; Object.assign(gCam, { left: -h, right: h, top: h, bottom: -h }); gCam.updateProjectionMatrix(); }
const axes2 = () => { const q = Lq.clone().invert(); return AX.map(([n, x, y, z, a, e]) => { v1.set(x, y, z).applyQuaternion(q); return { n, x: GS / 2 + v1.x * GR, y: GS / 2 - v1.y * GR, z: v1.z, a, e }; }); };
function drawGizmo() {
  if ($('ui').classList.contains('off') || boomAt >= 0) return; const r = ball.getBoundingClientRect(), y = innerHeight - r.bottom; if (r.width < 10) return;
  const vis = scene.children.map(o => o.visible), env = scene.environmentIntensity; scene.children.forEach(o => { if (o !== body && !o.isLight) o.visible = false; }); scene.environmentIntensity = 1; const pv = plumes.map(p => p.visible); for (const p of plumes) p.visible = false;
  gCam.quaternion.copy(cam.quaternion); gCam.position.set(0, 26 - PIVOT, 0).applyQuaternion(P ? P.q : Qi); gCam.position.y += PIVOT; gCam.position.addScaledVector(back3, 150); gCam.updateMatrixWorld();
  renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.setViewport(r.left, y, r.width, r.height); renderer.setScissor(r.left, y, r.width, r.height); renderer.setScissorTest(true); renderer.clearDepth(); renderer.render(gScene, gFlat); renderer.clearDepth(); renderer.render(scene, gCam); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.autoClear = true; renderer.shadowMap.autoUpdate = true;
  scene.children.forEach((o, i) => o.visible = vis[i]); scene.environmentIntensity = env; plumes.forEach((p, i) => p.visible = pv[i]);
  const id = Lq.toArray().map(v => v.toFixed(3)).join() + hover; if (id === orbSeen) return; orbSeen = id; const c = GS / 2, g = og; g.setTransform(ball.width / GS, 0, 0, ball.width / GS, 0, 0); g.clearRect(0, 0, GS, GS); g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = hover === 'ball' ? '#dfe7f2' : 'rgba(170,186,210,.65)'; g.lineWidth = 1.5; g.beginPath(); g.arc(c, c, GR, 0, 7); g.stroke();
  for (const s of [-1, 1]) { const on = hover === 'roll' + s; g.strokeStyle = g.fillStyle = on ? '#fff' : 'rgba(190,204,226,.9)'; g.lineWidth = 3.5; const a0 = -Math.PI / 2 + s * .42, a1 = -Math.PI / 2 + s * 1.12, R = GR + 17; g.beginPath(); g.arc(c, c, R, a0, a1, s < 0); g.stroke(); const x = c + Math.cos(a1) * R, y2 = c + Math.sin(a1) * R, t = a1 + s * Math.PI / 2; g.beginPath(); g.moveTo(x + Math.cos(t) * 10, y2 + Math.sin(t) * 10); g.lineTo(x + Math.cos(a1) * 7, y2 + Math.sin(a1) * 7); g.lineTo(x - Math.cos(a1) * 7, y2 - Math.sin(a1) * 7); g.fill(); }
  for (const [n, a] of [['up', -Math.PI / 2], ['right', 0], ['down', Math.PI / 2], ['left', Math.PI]]) { g.fillStyle = hover === n ? '#fff' : 'rgba(190,204,226,.75)'; const x = c + Math.cos(a) * (GR + 9), y2 = c + Math.sin(a) * (GR + 9), px = -Math.sin(a) * 8, py = Math.cos(a) * 8; g.beginPath(); g.moveTo(x + Math.cos(a) * 9, y2 + Math.sin(a) * 9); g.lineTo(x + px, y2 + py); g.lineTo(x - px, y2 - py); g.fill(); }
  g.font = '600 8.5px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const p of axes2()) { if (p.z < -.05) continue; const on = hover === p.n; g.fillStyle = on ? '#fff' : 'rgba(214,224,240,.95)'; g.beginPath(); g.arc(p.x, p.y, on ? 4.5 : 3, 0, 7); g.fill(); if (on || p.z < .8) { g.lineWidth = 3; g.strokeStyle = 'rgba(10,14,22,.9)'; const ty = p.y + (p.y < c ? 10 : -10); g.strokeText(p.n, p.x, ty); g.fillText(p.n, p.x, ty); } }
}
const spot = e => { const r = ball.getBoundingClientRect(), x = (e.clientX - r.left) * GS / r.width, y = (e.clientY - r.top) * GS / r.height, dx = x - GS / 2, dy = y - GS / 2, d = Math.hypot(dx, dy), t = Math.atan2(dy, dx); for (const p of axes2()) if (p.z > -.05 && Math.hypot(p.x - x, p.y - y) < 8) return [p.n, t, p]; if (d < GR) return ['ball', t]; for (const s of [-1, 1]) { const q = (t + Math.PI / 2) * s; if (q > .3 && q < 1.35 && d > GR + 5) return ['roll' + s, t]; } if (d < GR + 24) for (const [n, a] of [['up', -Math.PI / 2], ['right', 0], ['down', Math.PI / 2], ['left', Math.PI]]) if (Math.cos(t - a) > .96) return [n, t]; return ['', t]; };
const spin = (dx, dy, k) => { const c = Math.cos(view.r), s = Math.sin(view.r), x = dx * c + dy * s, y = -dx * s + dy * c; CT.a -= x * k; const m = fly >= 0 ? rad(P?.e || 0) : 0; CT.e = clamp(CT.e + y * k, -Math.PI / 2 - m, Math.PI / 2 - m); };
let grab = null; ball.addEventListener('pointerdown', e => { if (e.button) return; const [n, t, p] = spot(e); if (!n) return; ball.setPointerCapture(e.pointerId); grab = { n, t, p, x: e.clientX, y: e.clientY, moved: 0 }; });
ball.addEventListener('pointermove', e => { const [n, t] = spot(e); if (!grab) { if (n !== hover) hover = n; ball.style.cursor = n.startsWith('roll') ? 'ew-resize' : n === 'ball' ? 'grab' : n ? 'pointer' : 'default'; return; } const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.moved += Math.abs(dx) + Math.abs(dy); if (grab.n.startsWith('roll')) { const d = Math.atan2(Math.sin(t - grab.t), Math.cos(t - grab.t)); if (grab.moved > 3) CT.r += d; grab.t = t; } else if (grab.moved > 3) spin(dx, dy, .018); grab.x = e.clientX; grab.y = e.clientY; });
ball.addEventListener('pointerup', () => { const g = grab; grab = null; if (!g || g.moved > 3) return; const q = Math.PI / 2, M = fly >= 0 ? P : null; if (g.n.startsWith('roll')) CT.r = Math.round((CT.r + (g.n === 'roll1' ? q : -q)) / q) * q; else if (g.n === 'left') CT.a -= q; else if (g.n === 'right') CT.a += q; else if (g.n === 'up') spin(0, q, 1); else if (g.n === 'down') spin(0, -q, 1); else if (g.p) { if (g.p.a !== null) { const a = g.p.a - (M ? rad(M.a) : 0); CT.a = view.a + Math.atan2(Math.sin(a - view.a), Math.cos(a - view.a)); } CT.e = g.p.e - (M ? rad(M.e) : 0); CT.r = 0; } });
for (const n of ['pointercancel', 'pointerleave']) ball.addEventListener(n, () => { if (!grab) hover = ''; }); ball.addEventListener('dblclick', e => { if (spot(e)[0] === 'ball') home(); });
{ const el = $('c'); el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); el.drag = [e.clientX, e.clientY, e.button > 0 || e.shiftKey]; }); el.addEventListener('pointermove', e => { if (!el.drag) return; const dx = e.clientX - el.drag[0], dy = e.clientY - el.drag[1]; if (el.drag[2]) { const k = view.h * (fly >= 0 ? P?.h || 30 : 1) / innerHeight; v1.set(-dx * k, dy * k, 0).applyQuaternion(Lq); CT.x += v1.x; CT.y += v1.y; CT.z += v1.z; } else spin(dx, dy, .006); el.drag[0] = e.clientX; el.drag[1] = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => el.drag = null); }
const hideInMask = [eyeP[-1].m, eyeP[1].m, mouthP.m, ...body.children.filter(o => o.isInstancedMesh)];
function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => { const n = performance.now(), dt = Math.min(.05, (n - prev) / 1000); prev = n; step(n, dt); });

// ---------- controls
const BG = { night: 'radial-gradient(circle at 50% 42%,#33415a,#10151f 75%)', green: '#00ff00', magenta: '#ff00ff', clear: 'transparent' };
function refresh() {
  $('bEyes').textContent = 'Eyes: ' + (S.eyes === 'real' ? 'mine' : 'cartoon'); $('bMouth').textContent = 'Mouth: ' + (S.mouth === 'bay' ? 'payload bay' : 'mine'); $('bSatOn').textContent = 'Starlinks: ' + (S.sat ? 'on' : 'off'); $('bSatOn').setAttribute('aria-pressed', S.sat); $('bSat').disabled = $('bTeach').disabled = !S.sat; $('bTeach').textContent = brain ? 'Teach it my tongue again (T)' : 'Teach it my tongue (T)';
  $('scene').value = S.scene; $('head').value = S.head; $('bFly').textContent = fly >= 0 ? 'Stop the mission (F)' : 'Fly the full mission (F)'; hud.hidden = fly < 0; document.body.style.background = document.documentElement.style.background = BG[S.scene] || '#05070c';
  const k = where(), p = $('pick'), mine = S.cams[k]; if (p.dataset.k !== k + !!mine) { p.dataset.k = k + !!mine; p.replaceChildren(...(mine ? [new Option('My saved view', 'mine')] : []), ...CAMS[k].map(([n], i) => new Option(n, i))); } $('bDrop').hidden = !mine;
}
const setScene = v => { S.scene = v; fly = -1; sceneT = 0; clearSats(); world.B.on = false; useCam(null, true); refresh(); };
const mission0 = () => { if (fly >= 0) { setScene(S.scene); return; } fly = 0; engineKey = false; clearSats(); useCam(null, true); refresh(); };
const redraw = () => { layout(); if (live && worker) drawReal(live); save(); refresh(); };
const engines = () => { engineKey = !engineKey; };
$('bEyes').onclick = () => { S.eyes = S.eyes === 'real' ? 'toon' : 'real'; redraw(); }; $('bMouth').onclick = () => { S.mouth = S.mouth === 'bay' ? 'real' : 'bay'; redraw(); }; $('scene').onchange = e => { setScene(e.target.value); e.target.blur(); save(); }; $('head').onchange = e => { S.head = e.target.value; e.target.blur(); redraw(); }; $('bFly').onclick = mission0; $('bTeach').onclick = teachTongue;
$('bSatOn').onclick = () => { S.sat = !S.sat; if (!S.sat) queue = 0; redraw(); }; $('pick').onchange = e => { const v = e.target.value; useCam(v === 'mine' ? S.cams[where()] : CAMS[where()][v][1]); e.target.blur(); }; $('bHome').onclick = home; $('bKeep').onclick = saveCam; $('bDrop').onclick = dropCam;
$('bBoom').onclick = boom; $('bFire').onclick = engines; $('bSat').onpointerdown = () => { deploy(); holdDeploy = true; }; for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, () => holdDeploy = false); $('bSat').onclick = e => { if (!e.detail) deploy(); }; $('bCam').onclick = () => worker ? anchor = null : startTracking();
for (const [k, n, a, b] of [['size', 'Eye / mouth size', .6, 1.3], ['gap', 'Eye spacing', .7, 1.4], ['eyeY', 'Eye height', -.5, .8], ['mouthY', 'My mouth height', -.8, .5], ['cut', 'Skin around cutout', 0, 1], ['tone', 'Steel skin', 0, 1], ['door', 'Bay door height', 1, 3], ['talk', 'Mouth sensitivity', .4, 2.5], ['flop', 'Floppiness', 0, 1], ['flap', 'Flap sensitivity', 0, 2], ['move', 'Head movement', .3, 1.5]]) { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'range'; i.min = a; i.max = b; i.step = .01; i.value = S[k]; i.oninput = () => { S[k] = +i.value; redraw(); }; l.append(n, i); $('sl').append(l); }
addEventListener('keydown', e => { if (e.ctrlKey || e.target.tagName === 'SELECT') return; const k = e.key.toLowerCase(); if (k === 'p') { deploy(); return; } if (fly >= 0 && (k === 'arrowright' || k === 'arrowleft')) { e.preventDefault(); fly = clamp(fly + (k === 'arrowright' ? 10 : -10), 0, END - 1); world.B.on = false; clearSats(); return; } if (e.repeat) return; ({ o: home, f: mission0, t: teachTongue, b: boom, h: () => $('ui').classList.toggle('off'), r: () => anchor = null, e: engines, v: fullView, m: () => { const l = Object.keys(HEADS); S.head = l[(l.indexOf(S.head) + 1) % l.length]; save(); refresh(); } })[k]?.(); });
addEventListener('wheel', e => { if (!e.target.closest?.('#ui,#cam')) CT.h = clamp(CT.h * Math.exp(e.deltaY * .001), fly >= 0 ? .15 : 4, fly >= 0 ? 6 : 1600); });
useCam(null, true); refresh();
window.ship = { frame: n => step(n, 1 / 60), set hold(v) { hold = v; }, boom, deploy, engines, startTracking, tiles: tileCount, S, T, E, stats, flaps, redraw, get live() { return live; }, get frames() { return frames; }, get open() { return open; }, sats, get queue() { return queue; }, set fly(v) { fly = v; useCam(null, true); refresh(); }, get fly() { return fly; }, set scene(v) { setScene(v); }, BEND, world, body, scene3: scene, cam, CT, view, useCam, bendPt, rigid, get P() { return P; }, get tongue() { return tongueOn; }, get brain() { return brain; }, step };
