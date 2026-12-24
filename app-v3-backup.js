import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createWorld, mission, STILL, SEP, END, makeSat, satStack } from './world.js';
// Starship V3 (Block 3) upper stage, in metres. z in the comments = height above the aft skirt's bottom edge.
// Angles are measured from the LEEWARD centreline (the bare steel side, which faces the camera).
// Figures: github.com/spacecraft-models/starship dimensions.md, Ringwatchers, NSF photo of Ship 39 (Feb 2026).

const $ = id => document.getElementById(id), { clamp, lerp, degToRad: rad } = THREE.MathUtils;
const smooth = THREE.MathUtils.smoothstep, soft = (v, m) => m * Math.tanh(v / m);
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, rr = (a, b) => a + (b - a) * rnd();

const q = new URLSearchParams(location.search);   // add ?dishes to the address to show the real Starlink dishes under the eyes
const DEF = { eyes: 'real', mouth: 'bay', scene: 'night', flop: .3, talk: 1, size: 1, gap: 1, eyeY: 0, mouthY: 0, cut: .15, tone: .1, door: 1, move: 1, flap: 1 };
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
// Floppiness: one bend applied to every part of the ship in the vertex shader. x/y = lean, z = twist, w = stretch. The tail stays put, the nose whips.
const BEND = { uShip: { value: new THREE.Matrix4() }, uShipI: { value: new THREE.Matrix4() }, uBend: { value: new THREE.Vector4() } };
THREE.ShaderChunk.clipping_planes_pars_vertex += `
#ifndef NOBEND
uniform mat4 uShip,uShipI; uniform vec4 uBend;
vec4 shipBend(vec4 w){ vec4 p=uShipI*w; float k=max(0.,(p.y-8.)/44.),a=uBend.z*k,c=cos(a),s=sin(a); p.y+=uBend.w*44.*k; p.xz=mat2(c,-s,s,c)*p.xz*(1.-uBend.w*.6*min(k,1.)); p.y-=dot(p.xz,uBend.xy)*k; p.xz+=uBend.xy*22.*k*k; return uShip*p; }
#else
#define shipBend(w) (w)
#endif
`;
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('modelViewMatrix * mvPosition', 'viewMatrix * shipBend(modelMatrix * mvPosition)');
THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, BEND); };
function bendPt(p) { const b = BEND.uBend.value, k = Math.max(0, (p.y - 8) / 44), a = b.z * k, c = Math.cos(a), s = Math.sin(a), q = 1 - b.w * .6 * Math.min(k, 1), x = (p.x * c + p.z * s) * q, z = (-p.x * s + p.z * c) * q; return p.set(x + b.x * 22 * k * k, p.y + b.w * 44 * k - (x * b.x + z * b.y) * k, z + b.y * 22 * k * k); }
const PIVOT = 33;

// ---------- hull profile: 9 m barrel, then a tangent ogive from 38.4 m to 52.1 m with a small rounded tip
const R = 4.5, H = 52.1, NOSE = 38.4, OL = 14.15, RHO = (R * R + OL * OL) / (2 * R), TIP = (OL * OL - (H - NOSE) ** 2) / (2 * RHO - 2 * (H - NOSE)), TC = H - NOSE - TIP, TT = TC * RHO / (RHO - TIP);
const radius = z => { const h = z - NOSE; return h <= 0 ? R : h > TT ? Math.sqrt(Math.max(0, TIP * TIP - (h - TC) ** 2)) : Math.sqrt(RHO * RHO - h * h) + R - RHO; };   // the tip is a ball tangent to the ogive, so there is no step
// Tile line, read off NSF's flight-ready photos: it slopes in at the catch pins, then runs out to the flap hinge; the tip is tiled all round.
const CAP = 48.1, line = [[0, 72], [7, 72], [7.01, 77], [37.2, 77], [38.9, 50], [42.1, 50], [43.4, 80], [CAP, 78]];
const tileEdge = z => { if (z > CAP) return 0; let i = 0; while (i < line.length - 2 && z > line[i + 1][0]) i++; const [a, p] = line[i], [b, q] = line[i + 1]; return rad(lerp(p, q, clamp((z - a) / (b - a), 0, 1))); };
const PATCH = [[27.2, 57, 26.9, 29.5], [27.2, 70, 10.9, 13.9]];       // square tile panels on the leeward side: angle from, angle to, z from, z to
const patched = (a, z) => PATCH.some(p => Math.abs(a) > rad(p[0]) && Math.abs(a) < rad(p[1]) && z > p[2] && z < p[3]);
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
  for (const [a0, a1, a, e] of PATCH) for (const sd of [-1, 1]) for (const [g, col] of [[c, '#08090b'], [r, 'rgb(0,205,0)'], [b, '#606060']]) { const x = rad(a0) * R, w = rad(a1 - a0) * R; g.fillStyle = col; g.fillRect(sd > 0 ? x : -x - w, a, w, e - a); }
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
    .replace('#include <project_vertex>', `vec4 mvPosition = instanceMatrix*vec4(transformed,1.); mvPosition.xyz += aV*uD; mvPosition.y += uDrop*step(.001,dot(aV,aV)); vHeat = smoothstep(.45,-.7,normalize((instanceMatrix*vec4(0.,1.,0.,0.)).xyz).z); mvPosition = viewMatrix*shipBend(modelMatrix*mvPosition); gl_Position = projectionMatrix*mvPosition;`);
  s.fragmentShader = 'uniform float uHeat; varying float vHeat;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += uHeat*vec3(1.,.24,.07)*(.05+.85*vHeat);');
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
      let a = (i + (row % 2 ? .5 : 0)) / n * 2 * Math.PI; if (a > Math.PI) a -= 2 * Math.PI; if (Math.abs(a) < tileEdge(z) + .5 * TW / Math.max(r, .1) * (z < CAP) && !patched(a, z)) continue;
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
const flaps = [];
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
  // aft: hinge at 90 deg, z 0 to 15, tiled on both faces, 0.7 m thick at the root tapering to 0.35 m. Fixed in place.
  const ao = new THREE.Group(), am = new THREE.Group(), ap = new THREE.Group(); am.scale.x = side; ao.position.set(side * (R - .05), 0, 0); ao.add(am); am.add(ap); ap.position.x = .7; ap.rotation.y = -.3;
  const Q = [[.04, .12], [3.3, .12], [3.3, 8.6], [.04, 13.7]], th = x => .35 - .175 * clamp(x / 3.3, 0, 1), fl = slab(Q, .7, black), fp = fl.geometry.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, fp.getZ(i) * th(fp.getX(i)) / .35);
  const at_ = [[0, .1], [.72, .1], [.72, 13.75], [0, 15]], st = slab(at_, .5, black); ap.add(fl, faceTiles(Q, th, [1, -1])); am.add(st, faceTiles(at_, () => .25, [1, -1]));
  for (const y of [1.6, 5, 8.4, 11.8]) { const h = new THREE.Mesh(new THREE.BoxGeometry(.5, y === 5 ? 1 : .4, .3), dark); h.position.set(.72, y, .26); am.add(h); }
  part(ao, 1.3, 6);
  // catch pin: a smooth tiled swelling of the hull that ends in a flat underside with a steel pad, plus the rounded box just windward of it
  const pg = new THREE.Group(), bump = (deg, z0, z1, hw, f) => { const nu = 40, nz = 40, P = [], I = [], UV = []; for (let j = 0; j <= nz + 1; j++) for (let i = 0; i <= nu; i++) { const v = Math.min(j / nz, 1), z = lerp(z1, z0, v), u = (i / nu * 2 - 1), h = j > nz ? -.03 : f(u, v) - .012, a = rad(deg) + u * hw / R; const p = at(a, z, h + .035); P.push(side * p.x, p.y, p.z); UV.push(u * hw, z); }
    for (let j = 0; j <= nz; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; side > 0 ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, hexM); pg.add(m); };
  bump(90, 38.95, 40.25, .85, (u, v) => .47 * Math.pow(smooth(v, 0, .93), 1.25) * (1 - smooth(Math.abs(u), .26 + .1 * (1 - v), .5 + .46 * v)));
  bump(107, 39.55, 40.95, .62, (u, v) => .17 * (1 - smooth(Math.abs(u), .6, .95)) * smooth(v, .02, .2) * (1 - smooth(v, .8, .98)));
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
const dishes = []; if (q.has('dishes')) for (const s of [-1, 1]) { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(.75, .75, .05), std(0x0d0f13, .2, .45)); m.rotation.x = -.17; g.add(m); put(g, s * 32, 41, .02); dishes.push(g); body.add(g); }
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
const POSE = ['yaw', 'pitch', 'roll', 'x', 'y'], rate = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0 }; let poseT = 0, peak = .1, gap0 = 0, gapT = 0, tongueT = 0, tongueOn = false, lastPop = 0, teach = null, brain = null; try { brain = JSON.parse(localStorage.starshipTongue || 'null'); } catch {}
const guess = f => 1 / (1 + Math.exp(-f.reduce((s, v, i) => s + v * brain.w[i], brain.b)));
function tongue(tg, extra) {                            // tongue out = keep dispensing satellites
  if (!tg) return; const now = lastSeen; if (teach) { if (teach.on !== null) teach.rows.push([tg.f, teach.on]); return; }
  const out = brain ? guess(tg.f) > (tongueOn ? .4 : .65) : extra > (tongueOn ? .09 : .13); if (!out) { tongueT = now; tongueOn = false; return; }
  if (now - tongueT > 90) { if (!tongueOn || now - lastPop > 260) { deploy(); lastPop = now; } tongueOn = true; }
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function teachTongue() {
  if (!worker) return msg('Turn the webcam on first, then teach it your tongue.'); if (teach) return; teach = { on: null, rows: [] };
  for (let i = 3; i; i--) { msg(`Get ready to stick your tongue out: ${i}`); await wait(800); } msg('Tongue OUT. Move your head a little.'); await wait(500); teach.on = 1; await wait(2500); teach.on = null;
  msg('Tongue IN. Talk, smile, open wide.'); await wait(900); teach.on = 0; await wait(4500); const d = teach.rows; teach = null; if (d.filter(r => r[1]).length < 15 || d.filter(r => !r[1]).length < 15) return msg('I lost your face. Try teaching it again.');
  const n = d[0][0].length, w = new Array(n).fill(0), share = d.filter(r => r[1]).length / d.length; let b0 = 0; for (let k = 0; k < 400; k++) { const g = new Array(n).fill(0); let gb = 0; for (const [x, y] of d) { let z = b0; for (let i = 0; i < n; i++) z += x[i] * w[i]; const e = (1 / (1 + Math.exp(-z)) - y) * (y ? .5 / share : .5 / (1 - share)); for (let i = 0; i < n; i++) g[i] += e * x[i]; gb += e; } for (let i = 0; i < n; i++) w[i] -= 1.2 * (g[i] / d.length + .002 * w[i]); b0 -= 1.2 * gb / d.length; }
  brain = { w, b: b0 }; const right = d.filter(([x, y]) => (guess(x) > .5) === !!y).length / d.length; try { localStorage.starshipTongue = JSON.stringify(brain); } catch {} msg(right > .9 ? 'Learned it. Stick your tongue out to launch Starlinks.' : `Only ${Math.round(right * 100)}% sure of your tongue. More light on your face will help; try again.`);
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
  // The door follows the real gap between the lips, scaled to how far this person opens when they talk, and leads it by a frame to cancel lag
  const gap = Math.max(0, raw.gap - Math.min(anchor.gap, .03) - .006); peak = Math.max(.07, Math.min(.16, Math.max(peak * Math.exp(-(lastSeen - gapT) / 12000), gap))); T.talk = clamp(Math.pow(clamp((gap + (gap - gap0) * .7) / peak * 1.1 * S.talk, 0, 1), .8), 0, 1); gap0 = gap; gapT = lastSeen;
  tongue(f.tg, raw.run - Math.min(anchor.run, .22));
  T.jaw = b.jawOpen; T.blinkR = clamp(b.eyeBlinkRight * 1.5 - .15, 0, 1); T.blinkL = clamp(b.eyeBlinkLeft * 1.5 - .15, 0, 1);
  T.gx = (b.eyeLookOutRight - b.eyeLookInRight + b.eyeLookInLeft - b.eyeLookOutLeft) / 2; T.gy = b.eyeLookUpLeft - b.eyeLookDownLeft;
  drawReal(f);
}
function idle(t) {
  T.yaw = Math.sin(t * .7) * .3; T.pitch = Math.sin(t * .9 + 1) * .06; T.roll = Math.sin(t * .53) * .08; T.x = Math.sin(t * .4) * .1; T.y = 0; const c = t % 10;
  T.jaw = c > 2 && c < 5.5 ? Math.abs(Math.sin(t * 8) * Math.sin(t * 3.1)) * .7 : 0; T.browR = c > 6 && c < 7.2 ? 1 : c > 8.4 ? 1 : 0; T.browL = c > 7.2 && c < 8.4 ? 1 : c > 8.4 ? 1 : 0; T.talk = Math.min(1, T.jaw * 1.4); T.blinkL = T.blinkR = t % 3.3 < .13 ? 1 : 0; T.gx = Math.sin(t * .7 + .4) * .7; T.gy = Math.sin(t * .5) * .25;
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
const sats = []; let queue = 0, popT = 0, drop = 0, popN = 0, holdDeploy = false; const Q1 = new THREE.Quaternion(), M1 = new THREE.Matrix4();
function deploy(n = 1) { queue = Math.min(queue + n, 26); }          // press, hold or spam: requests queue up and go out one behind the other
let satScene = null;
function flySats(dt) {
  const place = fly < 0 ? S.scene : fly < 34 ? 'up' : fly > 71 ? 'down' : 'space'; if (place !== satScene) { satScene = place; for (const q of sats) scene.remove(q.o); sats.length = 0; }
  popT -= dt; if (holdDeploy && queue < 2) queue = 2;
  if (queue && open > .8 && popT <= 0 && sats.length < 45 && boomAt < 0) { queue--; popT = .27; drop = 1; const o = makeSat(), side = popN++ % 2 ? 1 : -1; scene.add(o); const X = new THREE.Vector3(side * rr(.8, 1), rr(-.35, .45), rr(-.25, .15)).normalize(), Y = new THREE.Vector3(rr(-.3, .3), rr(.1, .7), 1); Y.addScaledVector(X, -Y.dot(X)).normalize();
    sats.push({ o, t: 0, z: .35, v: new THREE.Vector3(), to: new THREE.Vector3(side * rr(7, 17), rr(-3, 7), -rr(20, 30)), q: new THREE.Quaternion().setFromRotationMatrix(M1.makeBasis(new THREE.Vector3().crossVectors(Y, X), Y, X)) }); }
  drop = Math.max(0, drop - dt * 6); rack.position.y = SLOT + smooth(drop, 0, 1) * PITCH;
  for (let i = sats.length - 1; i >= 0; i--) { const s = sats[i], o = s.o; s.t += dt;
    if (s.z < 9) { const sp = Math.min(15, 3 + s.t * 60); s.z += sp * dt; o.position.copy(bendPt(v1.set(0, SLOT, s.z))).applyMatrix4(body.matrixWorld); o.quaternion.copy(body.quaternion); s.v.set(0, 0, sp).applyQuaternion(body.quaternion); }
    else { s.v.lerp(s.to, 1 - Math.exp(-dt * 1.1)); o.position.addScaledVector(s.v, dt); o.quaternion.slerp(s.q, 1 - Math.exp(-dt * .9)); }
    o.userData.open(clamp((s.t - 1.1) / 3, 0, 1)); if (o.position.z < -330) { scene.remove(o); sats.splice(i, 1); } }
}

// ---------- scenes
const ringMap = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const g = c.getContext('2d'); for (let y = 0; y < 15; y++) { const l = rr(200, 222) | 0; g.fillStyle = `rgb(${l},${l},${l + 3})`; g.fillRect(0, y * 136.6, 1024, 138); g.fillStyle = 'rgba(50,48,52,.6)'; g.fillRect(0, y * 136.6, 1024, 2); g.fillStyle = 'rgba(45,42,45,.35)'; for (let x = 10; x < 1024; x += 34) for (let k = 14; k < 130; k += 16) g.fillRect(x, y * 136.6 + k, 2, 4); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const world = createWorld({ renderer, scene, cam, body, steel: { map: ringMap }, uHeat });
let fly = -1, P = null; const boostMat = plumeMat.clone(), bp = (() => { const g = new THREE.CylinderGeometry(4.1, 6.4, 1, 64, 24, true); g.translate(0, -.5, 0); const m = new THREE.Mesh(g, boostMat); m.position.y = -72.8; m.visible = false; world.booster.add(m); const g2 = new THREE.CylinderGeometry(2.4, 3.6, 1, 48, 24, true); g2.translate(0, -.5, 0); const m2 = new THREE.Mesh(g2, boostMat); m.add(m2); return m; })();
function sceneNow(dt) {
  if (fly >= 0) { fly += dt; const o = mission(fly); o.boost = fly < SEP; o.pad = 1; o.up = fly < 45; o.fall = fly > 93 && fly < 107; o.grab = smooth(fly, 114, 118.5); o.calm = fly < SEP ? .3 : lerp(1, .25, smooth(fly, 112, 118)); if (fly > SEP && fly - dt <= SEP) world.detach(); if (fly > 51 && fly < 67 && fly % 2.2 < dt) deploy(); if (fly > END) { fly = -1; msg('Mission complete.'); refresh(); } return o; }
  const s = STILL[S.scene]; return s ? { look: 0, roll: 0, pitch: 0, bo: 0, en: 0, pl: 0, sh: 0, calm: s.boost ? .3 : 1, ...s } : null;
}
const hud = $('hud'), BASE = { env: .8, k: 2, r: 5, r2: 3 }, C1 = new THREE.Color(0x9fc2ff), C2 = new THREE.Color(0xffd9b0), CP = new THREE.Color(0xff7a4c), CQ = new THREE.Color(0xe878c8);
function lightUp() { const pl = P?.pl || 0, sp = P ? smooth(P.alt, 9e3, 8e4) : 0; scene.environmentIntensity = BASE.env * lerp(1, .62, sp) * lerp(1, .7, pl); key.intensity = BASE.k * lerp(1, 1.25, sp) * lerp(1, .6, pl); rim.color.copy(C1).lerp(CP, pl); rim2.color.copy(C2).lerp(CQ, pl); rim.intensity = BASE.r + pl * 2.5; rim2.intensity = BASE.r2 + pl * 2; black.emissive.setRGB(pl * .16, pl * .035, pl * .012); hexM.emissive.copy(black.emissive); }
const flopS = [0, 1, 2, 3].map(() => ({ x: 0, v: 0 }));
function flopStep(dt) {                                                  // the nose lags behind the head, overshoots and settles
  const f = S.flop * (boomAt < 0 ? 1 : 0), m = S.move, sh = P?.sh || 0, n = () => (Math.random() - .5) * sh * .25, tgt = [(V.roll * .2 - V.x * .05) * m + n(), -V.pitch * .2 * m + n(), -V.yaw * .22 * m, soft(V.y * .035 * m, .12) + (E.talk - .3) * .018], w = [8.5, 8.5, 10, 13];
  flopS.forEach((s, i) => { const N = 4, h = dt / N; for (let j = 0; j < N; j++) { s.v += ((tgt[i] - s.x) * w[i] * w[i] - 2 * .16 * w[i] * s.v) * h; s.x += s.v * h; } }); const L = [.42, .42, .6, .12]; BEND.uBend.value.set(...flopS.map((s, i) => soft(s.x * f * 1.6, L[i])));
}

// ---------- main loop
const LEAD = .045; let thrust = 0, boost = 0, engineKey = false, wide = 0, open = 0, zoom = 1, zv = 1, prev = performance.now(), hold = null, frames = 0; const T0 = prev;
function follow(k, target, time, dt) {                  // critically damped: no jitter at rest, no jumps between camera frames
  const w = 2 / time, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), c = E[k] - target, tmp = (V[k] + w * c) * dt; V[k] = (V[k] - w * tmp) * e; E[k] = target + (c + tmp) * e;
}
function step(now, dt) {
  const t = (now - T0) / 1000, tracked = worker && now - lastSeen < 1200; if (!tracked) idle(t); if (hold) { Object.assign(T, hold); if (hold.jaw != null && hold.talk == null) T.talk = Math.min(1, hold.jaw * 1.6); }  P = sceneNow(dt); frames++;
  // While the head moves, aim where it will be by the time this picture is shown: that cancels camera and detection delay. At rest it only smooths.
  const ahead = tracked && !hold ? Math.min(.085, LEAD + (now - lastSeen) / 1000) : 0;
  for (const k in T) if (k in rate) { const go = smooth(Math.abs(rate[k]), .06, .5); follow(k, T[k] + rate[k] * ahead * go, tracked ? lerp(.07, .03, go) : .09, dt); } else follow(k, T[k], k === 'talk' ? .022 : /jaw|blink/.test(k) ? .05 : /brow/.test(k) ? .1 : .09, dt);
  wide = E.jaw > .7 ? wide + dt : 0; { const want = engineKey || wide > .6 ? 1 : 0; thrust = lerp(thrust, P?.boost ? P.en : Math.max(want, P?.en || 0), 1 - Math.exp(-dt * 5)); boost = lerp(boost, P?.boost ? Math.max(P.bo, want) : 0, 1 - Math.exp(-dt * 4)); if (P) P.bo = boost; }
  // the pose only turns the ship and eases off gently near the limits; any bending comes from the Floppiness slider
  const c = P?.calm ?? 1, sh = thrust * .07 + (P?.sh || 0) * .16, m = S.move * c; body.rotation.set((P?.pitch || 0) + soft(E.pitch * .8 * m, .42), soft(E.yaw * m, .85), (P?.roll || 0) + soft(E.roll * .8 * m, .42), 'YXZ'); body.position.set(0, -PIVOT, 0).applyEuler(body.rotation);
  body.position.x += soft(E.x * 5 * m, 5) + (Math.random() - .5) * sh; body.position.y += PIVOT + soft(E.y * 3 * m, 3) + (P ? 0 : thrust * .8) + (Math.random() - .5) * sh; body.updateMatrixWorld(); BEND.uShip.value.copy(body.matrixWorld); BEND.uShipI.value.copy(body.matrixWorld).invert(); flopStep(dt); lightUp();
  // eyebrows drive the forward flaps one by one: raised = fully out, lowered = folded toward leeward
  for (const f of flaps) { const b = f.side > 0 ? E.browR : E.browL; f.pivot.rotation.y = -clamp(.55 - (b > 0 ? b * .62 : b * .8) * S.flap, -.1, 1.35); }
  // payload door pulls inward, then slides up out of the way
  const busy2 = queue > 0 || sats.some(s => s.z < 5), want = busy2 ? 1 : S.mouth === 'bay' ? E.talk : 0; open = lerp(open, want, 1 - Math.exp(-dt * (busy2 || want < open ? 45 : 90))); const hh = .435 * lerp(1, S.door, open); uSlot.value.set(36.185 - hh, hh, 0);
  const pull = smooth(open, 0, .18); if (boomAt < 0) { door.position.set(0, open * (hh * 2 + .06), 0); door.scale.set(1 - pull * .05, 1, 1 - pull * .05); }
  plumeMat.uniforms.t.value = t; plumeMat.uniforms.k.value = thrust; for (const p of plumes) { p.visible = thrust > .02 && boomAt < 0; p.scale.set(1, (5 + thrust * 23) * (p.userData.v ? 1.05 : .9) * (1 + Math.sin(t * 47 + p.id) * .04), 1); }
  fireLight.intensity = thrust * 900 + (boomAt >= 0 ? 2500 * Math.exp(-boomAt * 2.5) : 0); explode(dt); flySats(dt); boostMat.uniforms.t.value = t; boostMat.uniforms.k.value = boost; bp.visible = boost > .02; bp.scale.set(1, (30 + 75 * boost) * (1 + Math.sin(t * 41) * .03), 1);
  const real = tracked && S.eyes === 'real'; if (!real) for (const s of [-1, 1]) toonEye(eyeP[s], s); mouthP.m.visible = tracked && S.mouth === 'real'; for (const p of [eyeP[-1], eyeP[1], mouthP]) p.m.material.depthTest = boomAt < 0;
  zv = lerp(zv, zoom, 1 - Math.exp(-dt * 8)); const narrow = Math.max(1, .8 / cam.aspect), full = P?.boost ? [205, -16] : [66 + thrust * 22, 25 - thrust * 9]; let hgt = (zv < 1 ? lerp(full[0], 27, zv) : lerp(27, 15, zv - 1)) * narrow, cy = zv < 1 ? lerp(full[1], 40.6, zv) : lerp(40.6, 39, zv - 1);
  if (fly >= 0) { hgt = P.hgt * narrow * (zv < 1 ? lerp(1.7, 1, zv) : lerp(1, .55, zv - 1)); cy = P.cy; }
  const cu = 1.5, dist = hgt / 2 / Math.tan(rad(14)) + 4; { const e = 1 - Math.exp(-dt * 14); orb.a += (orb.ta - orb.a) * e; orb.e += (orb.te - orb.e) * e; const el = orb.e + Math.atan(cu / dist); let y = cy + Math.sin(el) * dist, r = Math.cos(el) * dist; const floor = P?.mars ? 1.5 : P && P.alt < 900 && !P.fall ? 4 - 90 - P.alt : -1e9; if (y < floor) y = floor; cam.position.set(Math.sin(orb.a) * r, y, Math.cos(orb.a) * r); cam.lookAt(0, cy, 0); drawOrb(); } cam.far = dist + 700; cam.near = Math.max(1, dist * .05); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  world.update(P, t, dt, 1); world.prepass(t, hideInMask); if (fly >= 0) { const txt = `${P.label}   ·   ${P.alt < 1000 ? Math.round(P.alt) + ' m' : (P.alt / 1000).toFixed(P.alt < 1e4 ? 1 : 0) + ' km'}`; if (hud.textContent !== txt) hud.textContent = txt; }
  renderer.render(scene, cam);
}
// ---------- orbit control: drag the ball in the corner (or any empty part of the picture) to look round the ship; double-click the ball to come back to the front
const orb = { a: 0, e: 0, ta: 0, te: 0, seen: '' }, ball = $('orb'), og = ball.getContext('2d');
function drawOrb() {
  const id = orb.a.toFixed(3) + orb.e.toFixed(3); if (id === orb.seen) return; orb.seen = id; const W = ball.width, c = W / 2, r = c - 12, ca = Math.cos(-orb.a), sa = Math.sin(-orb.a), ce = Math.cos(orb.e), se = Math.sin(orb.e);
  const pr = (x, y, z) => { const X = x * ca + z * sa, Z = -x * sa + z * ca; return [c + X * r, c - (y * ce - Z * se) * r, y * se + Z * ce]; }; og.clearRect(0, 0, W, W); og.fillStyle = 'rgba(13,17,24,.72)'; og.beginPath(); og.arc(c, c, r + 8, 0, 7); og.fill();
  const ring = f => { for (let i = 0; i < 48; i++) { const a = pr(...f(i / 48 * 6.2832)), b = pr(...f((i + 1) / 48 * 6.2832)); og.strokeStyle = a[2] > 0 ? 'rgba(170,190,220,.75)' : 'rgba(110,125,150,.25)'; og.lineWidth = 2; og.beginPath(); og.moveTo(a[0], a[1]); og.lineTo(b[0], b[1]); og.stroke(); } }; ring(t => [Math.sin(t), 0, Math.cos(t)]); ring(t => [0, Math.sin(t), Math.cos(t)]); ring(t => [Math.sin(t), Math.cos(t), 0]);
  const A = pr(0, -.62, 0), B = pr(0, .5, 0), N = pr(0, .82, 0); og.lineCap = 'round'; og.strokeStyle = '#d8dde4'; og.lineWidth = 17; og.beginPath(); og.moveTo(A[0], A[1]); og.lineTo(B[0], B[1]); og.stroke(); og.lineWidth = 8; og.beginPath(); og.moveTo(B[0], B[1]); og.lineTo(N[0], N[1]); og.stroke();
  for (const x of [-.12, .12]) { const p = pr(x, .4, .12); if (pr(0, 0, 1)[2] > 0) { og.fillStyle = '#ff9a4d'; og.beginPath(); og.arc(p[0], p[1], 5, 0, 7); og.fill(); } }
}
const home = () => { orb.a = Math.atan2(Math.sin(orb.a), Math.cos(orb.a)); orb.ta = orb.te = 0; };
for (const [el, k] of [[ball, .022], [$('c'), .006]]) { el.addEventListener('pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); el.drag = [e.clientX, e.clientY]; }); el.addEventListener('pointermove', e => { if (!el.drag) return; orb.ta -= (e.clientX - el.drag[0]) * k; orb.te = clamp(orb.te + (e.clientY - el.drag[1]) * k, -1.35, 1.45); el.drag = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => el.drag = null); } ball.addEventListener('dblclick', home);
const hideInMask = [eyeP[-1].m, eyeP[1].m, mouthP.m, ...body.children.filter(o => o.isInstancedMesh)];
function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => { const n = performance.now(), dt = Math.min(.05, (n - prev) / 1000); prev = n; step(n, dt); });

// ---------- controls
const BG = { night: 'radial-gradient(circle at 50% 42%,#33415a,#10151f 75%)', green: '#00ff00', magenta: '#ff00ff', clear: 'transparent' };
function refresh() { $('bEyes').textContent = 'Eyes: ' + (S.eyes === 'real' ? 'mine' : 'cartoon'); $('bMouth').textContent = 'Mouth: ' + (S.mouth === 'bay' ? 'payload bay' : 'mine'); $('bView').textContent = 'View: ' + (zoom < .5 ? 'full ship' : 'face'); $('scene').value = S.scene; $('bFly').textContent = fly >= 0 ? 'Stop the mission (F)' : 'Fly the full mission (F)'; hud.hidden = fly < 0; document.body.style.background = document.documentElement.style.background = BG[S.scene] || '#05070c'; }
const mission0 = () => { fly = fly >= 0 ? -1 : 0; engineKey = false; if (fly >= 0) zoom = 1; refresh(); };
const redraw = () => { layout(); if (live && worker) drawReal(live); save(); refresh(); };
const view = () => { zoom = zoom < .5 ? 1 : 0; refresh(); }, engines = () => { engineKey = !engineKey; };
$('bEyes').onclick = () => { S.eyes = S.eyes === 'real' ? 'toon' : 'real'; redraw(); }; $('bMouth').onclick = () => { S.mouth = S.mouth === 'bay' ? 'real' : 'bay'; redraw(); }; $('scene').onchange = e => { S.scene = e.target.value; fly = -1; e.target.blur(); redraw(); }; $('bFly').onclick = mission0; $('bTeach').onclick = teachTongue;
$('bView').onclick = view; $('bBoom').onclick = boom; $('bFire').onclick = engines; $('bSat').onpointerdown = () => { deploy(); holdDeploy = true; }; for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, () => holdDeploy = false); $('bSat').onclick = e => { if (!e.detail) deploy(); }; $('bCam').onclick = () => worker ? anchor = null : startTracking();
for (const [k, n, a, b] of [['size', 'Eye / mouth size', .6, 1.3], ['gap', 'Eye spacing', .7, 1.4], ['eyeY', 'Eye height', -.5, .8], ['mouthY', 'My mouth height', -.8, .5], ['cut', 'Skin around cutout', 0, 1], ['tone', 'Steel skin', 0, 1], ['door', 'Bay door height', 1, 3], ['talk', 'Mouth sensitivity', .4, 2.5], ['flop', 'Floppiness', 0, 1], ['flap', 'Flap sensitivity', 0, 2], ['move', 'Head movement', .3, 1.5]]) { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'range'; i.min = a; i.max = b; i.step = .01; i.value = S[k]; i.oninput = () => { S[k] = +i.value; redraw(); }; l.append(n, i); $('sl').append(l); }
addEventListener('keydown', e => { if (e.ctrlKey || e.target.tagName === 'SELECT') return; const k = e.key.toLowerCase(); if (k === 'p') { deploy(); return; } if (e.repeat) return; ({ o: home, f: mission0, t: teachTongue, b: boom, h: () => $('ui').classList.toggle('off'), r: () => anchor = null, e: engines, v: view })[k]?.(); });
addEventListener('wheel', e => { if (!e.target.closest?.('#ui')) { zoom = clamp(zoom - e.deltaY * .001, 0, 2); refresh(); } });
refresh();
window.ship = { frame: n => step(n, 1 / 60), set hold(v) { hold = v; }, set zoom(v) { zoom = zv = v; }, boom, deploy, engines, startTracking, tiles: tileCount, S, T, E, stats, flaps, redraw, get live() { return live; }, get frames() { return frames; }, get open() { return open; }, get sats() { return sats.length; }, get queue() { return queue; }, set fly(v) { fly = v; refresh(); }, get fly() { return fly; }, set scene(v) { S.scene = v; fly = -1; refresh(); }, BEND, world, orb, get P() { return P; }, get tongue() { return tongueOn; } };
