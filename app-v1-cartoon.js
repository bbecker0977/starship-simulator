import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = id => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
const q = new URLSearchParams(location.search);

// ---------- deterministic random, so the ship looks the same every launch
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();

// ---------- settings
const DEF = { size: 1, gap: 1, eyeY: 0, mouthY: 0, wobble: 1, tone: 0.25, face: 'real', bg: 0 };
let S = { ...DEF };
try { S = { ...DEF, ...JSON.parse(localStorage.starship || '{}') }; } catch {}
const save = () => { try { localStorage.starship = JSON.stringify(S); } catch {} };

// ---------- scene
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.75;
const key = new THREE.DirectionalLight(0xfff1de, 2.2); key.position.set(-5, 7, 8); scene.add(key);
const rim = new THREE.DirectionalLight(0x8fb8ff, 3.5); rim.position.set(6, 5, -6); scene.add(rim);
const fireLight = new THREE.PointLight(0xff9a55, 0, 14, 1.6); 

const body = new THREE.Group(); scene.add(body);      // origin = base of the hull
const PIVOT = 2.4;                                     // head turns pivot around mid-ship

// ---------- bendy hull: every material leans by height
const U = { uBody: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uBend: { value: new THREE.Vector2() } };
function bendy(m) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform mat4 uBody,uInv; uniform vec2 uBend;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 bp = vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        bp = instanceMatrix * bp;
      #endif
      bp = uInv * modelMatrix * bp;
      float bh = max(bp.y,0.0)/5.0; bp.xz += uBend*bh*bh;
      vec4 mvPosition = viewMatrix * uBody * bp;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  return m;
}

// ---------- hull shape
const H = 5.6, BARREL = 3.4;
const radius = y => { if (y <= BARREL) return 1; const t = Math.min(1, (y - BARREL) / (H - BARREL)); return Math.pow(Math.max(0, 1 - Math.pow(t, 1.8)), 0.72); };
const tileEdge = y => 1.02 - 0.42 * smooth(y, BARREL - 0.1, H - 0.4);   // angle from the front where heat tiles start

function hullTextures() {
  const N = 2048, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d')]; };
  const [cc, c] = mk(), [rc, r] = mk(), [bc, b] = mk();
  const Y = y => (1 - y / H) * N;
  b.fillStyle = '#808080'; b.fillRect(0, 0, N, N);
  const ring = 0.4;
  for (let y = 0, i = 0; y < H; y += ring, i++) {
    const top = Y(y + ring), h = Y(y) - top + 1, l = rr(196, 222) | 0;
    c.fillStyle = `rgb(${l},${l + 2},${l + 6})`; c.fillRect(0, top, N, h);
    r.fillStyle = `rgb(0,${rr(62, 88) | 0},255)`; r.fillRect(0, top, N, h);
  }
  for (let i = 0; i < 9000; i++) {               // brushed streaks
    const x = rnd() * N, y = rnd() * N, w = rr(20, 220);
    c.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(40,50,65,.05)'; c.fillRect(x, y, w, 1);
    r.fillStyle = `rgba(0,${rnd() < .5 ? 40 : 130},255,.10)`; r.fillRect(x, y, w, 2);
  }
  for (let i = 0; i < 240; i++) {                // gentle dents
    const x = rnd() * N, y = rnd() * N, R = rr(30, 110), g = b.createRadialGradient(x, y, 0, x, y, R), v = rnd() < .5 ? '255,255,255' : '0,0,0';
    g.addColorStop(0, `rgba(${v},.13)`); g.addColorStop(1, `rgba(${v},0)`); b.fillStyle = g; b.fillRect(x - R, y - R, R * 2, R * 2);
  }
  for (let y = 0, i = 0; y < H; y += ring, i++) { // welds
    const p = Y(y);
    c.fillStyle = 'rgba(60,55,60,.55)'; c.fillRect(0, p - 2, N, 3);
    c.fillStyle = 'rgba(150,110,70,.13)'; c.fillRect(0, p - 9, N, 18);
    b.fillStyle = '#d8d8d8'; b.fillRect(0, p - 3, N, 5);
    const x = (0.5 + (i % 2 ? .13 : -.12)) * N;
    c.fillStyle = 'rgba(60,55,60,.4)'; c.fillRect(x, Y(y + ring), 2, Y(y) - Y(y + ring));
  }
  // stencil markings on the belly
  c.save(); c.translate(N / 2, Y(0.98)); c.scale(1, (N / H) / (N / (2 * Math.PI)));
  c.fillStyle = '#20242b'; c.textAlign = 'center'; c.font = '800 74px "Arial Narrow",Arial,sans-serif'; c.fillText('SN-404', 0, 0);
  c.font = '700 21px Arial,sans-serif'; c.fillText('THIS END DOWN (IDEALLY)', 0, 32); c.restore();
  for (let p = 0; p < N; p += 2) {               // dark underlay beneath the tiles
    const e = (tileEdge((1 - p / N) * H) + 0.02) / (2 * Math.PI) * N;
    for (const [k, col] of [[c, '#0b0c0f'], [r, 'rgb(0,215,0)'], [b, '#505050']]) { k.fillStyle = col; k.fillRect(0, p, N / 2 - e, 2); k.fillRect(N / 2 + e, p, N, 2); }
  }
  const T = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: T(cc, 1), rough: T(rc), bump: T(bc) };
}
const tex = hullTextures();
const hullMat = bendy(new THREE.MeshStandardMaterial({ map: tex.map, roughnessMap: tex.rough, metalnessMap: tex.rough, bumpMap: tex.bump, bumpScale: 1.4, metalness: 1, roughness: 1, side: THREE.DoubleSide }));
const steel = bendy(new THREE.MeshStandardMaterial({ color: 0xcfd3d9, metalness: 1, roughness: .3 }));
const black = bendy(new THREE.MeshStandardMaterial({ color: 0x15171b, metalness: 0, roughness: .62 }));
const tileMat = bendy(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: .5, flatShading: true }));
const bellMat = bendy(new THREE.MeshStandardMaterial({ color: 0x9a7b68, metalness: 1, roughness: .34, side: THREE.DoubleSide }));

const parts = [];                                      // things that fly off in an explosion
function part(o, power = 1) {
  o.updateMatrix();
  const p = o.position.clone(); if (o.userData.cy) p.y += o.userData.cy;
  const v = new THREE.Vector3(p.x || rr(-.6, .6), (p.y - 2.2) * .55 + rr(0, .8), rr(-.4, 1)).multiplyScalar(2.1 * power);
  parts.push({ o, pos: o.position.clone(), quat: o.quaternion.clone(), v, ax: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), w: rr(1.5, 4) });
  body.add(o); return o;
}

function lathe(y0, y1, n) {
  const mid = (y0 + y1) / 2, pts = [];
  for (let i = 0; i <= n; i++) { const s = i / n, y = y1 === H ? y0 + (y1 - y0) * Math.sin(s * Math.PI / 2) : lerp(y0, y1, s); pts.push(new THREE.Vector2(Math.max(radius(y), 1e-4), y - mid)); }
  const g = new THREE.LatheGeometry(pts, 128, -Math.PI, Math.PI * 2), uv = g.attributes.uv, ps = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setY(i, (ps.getY(i) + mid) / H);
  const m = new THREE.Mesh(g, hullMat); m.position.y = mid; return m;
}
part(lathe(0, 1.2, 6)); part(lathe(1.2, 2.4, 6)); part(lathe(2.4, BARREL, 6)); part(lathe(BARREL, H, 48), 1.3);

// ---------- heat shield: individual hexagonal tiles
const tiles = (() => {
  const w = .128, list = []; let y = .06, row = 0;
  const X = new THREE.Vector3(), Nn = new THREE.Vector3(), T = new THREE.Vector3(), P = new THREE.Vector3();
  while (y < H - .02) {
    const R = radius(y), d = (radius(y + .004) - radius(y - .004)) / .008, L = Math.hypot(1, d);
    const n = Math.max(5, Math.floor(2 * Math.PI * R / w)), s = 2 * Math.PI * R / n / w;
    for (let i = 0; i < n; i++) {
      let a = (i + (row % 2 ? .5 : 0)) / n * 2 * Math.PI; if (a > Math.PI) a -= 2 * Math.PI;
      if (Math.abs(a) < tileEdge(y) + .05 || rnd() < .004) continue;
      T.set(Math.sin(a) * d / L, 1 / L, Math.cos(a) * d / L); Nn.set(Math.sin(a) / L, -d / L, Math.cos(a) / L); X.crossVectors(Nn, T);
      P.set(Math.sin(a) * R, y, Math.cos(a) * R).addScaledVector(Nn, .012);
      const m = new THREE.Matrix4().makeBasis(X, Nn, T).scale(new THREE.Vector3(Math.min(s, 1.15), 1, 1)).setPosition(P);
      list.push({ m, p: P.clone(), v: new THREE.Vector3(P.x * rr(1, 3), (P.y - 2) * rr(.5, 1.6) + rr(0, 2), P.z * rr(.5, 1.6)), ax: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), w: rr(3, 11) });
    }
    y += w * .866 / L; row++;
  }
  const hr = w / 2 / .866, g = new THREE.CylinderGeometry(hr * .87, hr * .965, .034, 6);
  const im = new THREE.InstancedMesh(g, tileMat, list.length), c = new THREE.Color();
  list.forEach((t, i) => { im.setMatrixAt(i, t.m); const l = rnd() < .008 ? .55 : rr(.012, .032); im.setColorAt(i, c.setRGB(l, l, l * 1.12)); });
  im.frustumCulled = false; body.add(im); return { im, list };
})();

// ---------- flaps
const flapTex = (() => {                               // 1 unit of flap = 1 texture tile
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.fillStyle = '#c6cad0'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 1500; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(35,45,60,.10)'; g.fillRect(rnd() * N, rnd() * N, 1, rr(20, 160)); }
  for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(45,45,52,.75)'; g.fillRect(0, k * 128 + 40, N, 3); g.fillRect(k * 128 + (k % 2 ? 90 : 70), 0, 2, N); g.fillStyle = 'rgba(150,105,65,.16)'; g.fillRect(0, k * 128 + 32, N, 19);
    for (let x = 8; x < N; x += 16) { g.fillStyle = 'rgba(40,42,50,.6)'; g.beginPath(); g.arc(x, k * 128 + 54, 2, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
})();
const flapSteel = bendy(new THREE.MeshStandardMaterial({ map: flapTex, metalness: 1, roughness: .36 }));
function flapGeo(pts, depth, bevel) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 });
}
const flaps = [];
function flap(pts, side, x, y, tilt, len) {
  const g = new THREE.Group(), inner = new THREE.Group();
  const front = new THREE.Mesh(flapGeo(pts, .05, .025), flapSteel); front.position.z = .0;
  const back = new THREE.Mesh(flapGeo(pts, .05, .035), black); back.position.z = -.09;
  // stiffening ribs
  for (const k of [.3, .55]) { const rb = new THREE.Mesh(new THREE.BoxGeometry(pts[1][0] * .8, .045, .05), steel); rb.position.set(pts[1][0] * .5, lerp(pts[1][1], pts[2][1], k) , .08); inner.add(rb); }
  const hinge = new THREE.Mesh(new THREE.CapsuleGeometry(.085, len, 8, 20), black); hinge.position.set(.02, len / 2 + .06, -.02);
  inner.add(front, back, hinge); g.add(inner);
  g.scale.x = side; g.position.set(side * x, y, 0); g.rotation.z = side * tilt; part(g, 1.4);
  flaps.push({ inner, side, aft: y < 2 });
}
const AFT = [[0, 0], [.82, .08], [.86, .78], [0, 1.72]], FWD = [[0, 0], [.56, .24], [.58, .66], [0, 1.08]];
for (const s of [-1, 1]) { flap(AFT, s, .97, .12, 0, 1.45); flap(FWD, s, .97, 3.72, .3, .86); }

// ---------- engines and plumes
const plumeMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { t: { value: 0 }, k: { value: 0 } },
  vertexShader: `varying vec2 vUv; varying float vF; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); vF=abs(dot(n,normalize(-p.xyz))); gl_Position=projectionMatrix*p; }`,
  fragmentShader: `varying vec2 vUv; varying float vF; uniform float t,k;
    float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ float d=1.-vUv.y; float a=vUv.x*6.2832;
      float z=n(vec2(cos(a)*2.+sin(a)*3.,d*7.+t*16.))*.6+n(vec2(sin(a)*6.,d*16.+t*30.))*.4;
      float e=pow(1.-d,1.25)*pow(vF,1.6)*(.55+z*.8);
      float dia=.6+.4*pow(abs(cos(d*17.)),3.)*(1.-d);
      vec3 col=mix(vec3(.55,.68,1.),vec3(1.,.46,.14),smoothstep(.05,.6,d)); col=mix(col,vec3(1.),pow(1.-d,4.)*.85);
      float al=clamp(e*k*1.5,0.,1.); gl_FragColor=vec4(col*al*(.8+dia*.6),al*.85); }`
});
const plumes = [];
function engine(r, x, z, len) {
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= 20; i++) { const s = i / 20; pts.push(new THREE.Vector2(r * (.3 + .7 * Math.pow(s, .6)), -len * s)); }
  const bell = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), bellMat);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(r, .014, 8, 40), steel); lip.rotation.x = Math.PI / 2; lip.position.y = -len;
  const pump = new THREE.Mesh(new THREE.CylinderGeometry(r * .42, r * .36, .2, 20), black); pump.position.y = .06;
  g.add(bell, lip, pump); g.position.set(x, .12, z); part(g, 1.2);
  const pg = new THREE.CylinderGeometry(r * .92, r * 1.5, 1, 32, 24, true); pg.translate(0, -.5, 0);
  const p = new THREE.Mesh(pg, plumeMat); p.position.y = -len + .02; p.userData.r = r; g.add(p); plumes.push(p);
}
for (let i = 0; i < 3; i++) { const a = i / 3 * 2 * Math.PI; engine(.3, Math.sin(a + Math.PI) * .56, Math.cos(a + Math.PI) * .56, .56); engine(.2, Math.sin(a) * .27, Math.cos(a) * .27, .46); }
const floor = new THREE.Mesh(new THREE.CircleGeometry(.99, 64), black); floor.rotation.x = Math.PI / 2; floor.position.y = .16; part(floor);
fireLight.position.set(0, -1.1, .6); body.add(fireLight);

// ---------- face: drawn to a canvas, wrapped on the hull. It stays put when the ship explodes.
const F = 1024, fc = document.createElement('canvas'), tc = document.createElement('canvas'); fc.width = fc.height = tc.width = tc.height = F;
const fx = fc.getContext('2d'), tx = tc.getContext('2d');
const faceTex = new THREE.CanvasTexture(fc); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8;
const face = new THREE.Mesh(new THREE.CylinderGeometry(1.018, 1.018, 1.72, 48, 24, true, -.86, 1.72), bendy(new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, toneMapped: false, depthWrite: false })));
face.position.y = 2.42; face.renderOrder = 5; body.add(face);

// live expression values; T = target, E = smoothed
const T = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, jaw: 0, blinkL: 0, blinkR: 0, brow: 0, smile: .3, gx: 0, gy: 0 }, E = { ...T };

function toonFace() {
  const g = 195 * S.gap, k = S.size;
  for (const s of [-1, 1]) {
    const bl = clamp(s < 0 ? E.blinkL : E.blinkR, 0, 1), rx = 118 * k, ry = 142 * k;
    fx.save(); fx.translate(512 + s * g, 390 - S.eyeY * 200);
    fx.beginPath(); fx.ellipse(0, 0, rx, ry, 0, 0, 7); fx.fillStyle = '#fff'; fx.fill();
    fx.save(); fx.clip();
    const px = E.gx * 48 * k - s * 14, py = -E.gy * 48 * k;
    fx.fillStyle = '#15181f'; fx.beginPath(); fx.ellipse(px, py, 56 * k, 64 * k, 0, 0, 7); fx.fill();
    fx.fillStyle = '#fff'; fx.beginPath(); fx.arc(px + 20 * k, py - 26 * k, 17 * k, 0, 7); fx.fill();
    fx.fillStyle = '#aab0ba'; fx.fillRect(-rx, -ry, rx * 2, ry * 2 * bl * .97);
    fx.fillStyle = '#15181f'; fx.fillRect(-rx, -ry + ry * 2 * bl * .97 - 5, rx * 2, 10); fx.restore();
    fx.lineWidth = 13; fx.strokeStyle = '#15181f'; fx.beginPath(); fx.ellipse(0, 0, rx, ry, 0, 0, 7); fx.stroke();
    fx.lineWidth = 26; fx.lineCap = 'round'; fx.beginPath(); const by = -ry - 32 - E.brow * 46; fx.moveTo(-70 * k, by + (s < 0 ? 6 : -6)); fx.quadraticCurveTo(0, by - 26, 70 * k, by + (s < 0 ? -6 : 6)); fx.stroke();
    fx.restore();
  }
  const w = (125 + E.smile * 65) * k, o = E.jaw * 190 * k + 4, c = E.smile * 46 * k;
  fx.save(); fx.translate(512, 690 - S.mouthY * 200);
  const mouth = () => { fx.beginPath(); fx.moveTo(-w, -c * .5); fx.quadraticCurveTo(0, c * .9, w, -c * .5); fx.bezierCurveTo(w * .8, o + c, -w * .8, o + c, -w, -c * .5); fx.closePath(); };
  mouth(); fx.fillStyle = '#4d1016'; fx.fill(); fx.save(); fx.clip();
  fx.fillStyle = '#fff'; fx.fillRect(-w * .72, -c, w * 1.44, c + 30 * k); fx.fillStyle = '#e2606b'; fx.beginPath(); fx.ellipse(0, o + c * .5, w * .55, o * .42, 0, 0, 7); fx.fill(); fx.restore();
  mouth(); fx.lineWidth = 15; fx.lineJoin = 'round'; fx.strokeStyle = '#15181f'; fx.stroke(); fx.restore();
}

const EYE_A = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const EYE_B = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
const LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
function realFace(src, W, Hh, lm) {
  const P = i => [lm[i].x * W, lm[i].y * Hh], a = P(33), b = P(263), top = P(10), chin = P(152);
  const roll = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const span = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(top[0] - chin[0], top[1] - chin[1]) * .5);
  const s = 720 * S.size / span, co = Math.cos(-roll), si = Math.sin(-roll);
  const feature = (ids, X, Y, mask) => {
    const pts = ids.map(P), c = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length], [0, 0]);
    const loc = pts.map(p => { const dx = p[0] - c[0], dy = p[1] - c[1]; return [-(dx * co - dy * si) * s, (dx * si + dy * co) * s]; });
    if (ids === LIPS) { const u = P(13); Y += ((c[0] - u[0]) * si + (c[1] - u[1]) * co) * s; }   // hang from the upper lip so the jaw drops down
    tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, F, F);
    tx.translate(X, Y); tx.filter = 'blur(13px)'; tx.fillStyle = '#000'; tx.beginPath(); mask(loc); tx.fill();
    tx.globalCompositeOperation = 'source-in'; tx.filter = `saturate(${1 - S.tone}) contrast(1.08) brightness(1.05)`;
    tx.scale(-s, s); tx.rotate(-roll); tx.translate(-c[0], -c[1]); tx.drawImage(src, 0, 0, W, Hh);
    tx.filter = 'none'; fx.drawImage(tc, 0, 0);
  };
  const eye = () => tx.ellipse(0, -8 * S.size, 168 * S.size, 114 * S.size, 0, 0, 7);
  const ey = 390 - S.eyeY * 200, g = 238 * S.gap;
  feature(EYE_A, 512 + g, ey, eye); feature(EYE_B, 512 - g, ey, eye);
  feature(LIPS, 512, 705 - S.mouthY * 200, loc => { loc.forEach(([x, y], i) => { const l = Math.hypot(x, y) || 1, m = 1 + 34 * S.size / l; i ? tx.lineTo(x * m, y * m) : tx.moveTo(x * m, y * m); }); tx.closePath(); });
}

// ---------- webcam tracking
let tracker = null, src = null, srcW = 0, srcH = 0, lm = null, lastSeen = -1e9, lastVid = -1, anchor = null;
const msg = t => $('msg').textContent = t;
async function startTracking(source) {
  $('bCam').disabled = true;
  try {
    if (source) { src = source; srcW = source.width; srcH = source.height; }
    else {
      msg('Waiting for camera permission…');
      const v = document.createElement('video'); v.muted = v.playsInline = true;
      v.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } } });
      await v.play(); src = v; srcW = v.videoWidth; srcH = v.videoHeight;
    }
    msg('Loading face tracker…');
    const V = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    const fs = await V.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
    const make = delegate => V.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    tracker = await make('GPU').catch(() => make('CPU'));
    msg('Tracking. Look straight ahead and press R to recenter.'); $('bCam').textContent = 'Recenter (R)'; $('bCam').disabled = false;
  } catch (e) {
    console.error(e); src = null; $('bCam').disabled = false;
    msg(e.name === 'NotAllowedError' ? 'Camera access was blocked. Allow it in the address bar, then try again.' : e.name === 'NotFoundError' ? 'No webcam found. Plug one in and try again.' : e.name === 'NotReadableError' ? 'Another app is using the webcam. Close it and try again.' : 'Tracking could not start: ' + e.message);
  }
}
const mtx = new THREE.Matrix4(), eul = new THREE.Euler(), qt = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function track(now) {
  if (!tracker || !src) return;
  const id = src.currentTime ?? now; if (id === lastVid) return; lastVid = id;
  const r = tracker.detectForVideo(src, now);
  if (!r.faceLandmarks?.length) return;
  lm = r.faceLandmarks[0]; lastSeen = now;
  const b = {}; for (const c of r.faceBlendshapes[0].categories) b[c.categoryName] = c.score;
  mtx.fromArray(r.facialTransformationMatrixes[0].data).decompose(v1, qt, v2); eul.setFromQuaternion(qt, 'YXZ');
  const raw = { yaw: -eul.y, pitch: eul.x, roll: -eul.z, x: -(lm[1].x - .5) * 2, y: -(lm[1].y - .5) * 2 };
  anchor ??= raw;
  for (const k in raw) T[k] = raw[k] - anchor[k];
  T.jaw = b.jawOpen; T.blinkR = clamp(b.eyeBlinkRight * 1.5 - .15, 0, 1); T.blinkL = clamp(b.eyeBlinkLeft * 1.5 - .15, 0, 1);
  T.brow = b.browInnerUp; T.smile = (b.mouthSmileLeft + b.mouthSmileRight) / 2;
  T.gx = (b.eyeLookOutRight - b.eyeLookInRight + b.eyeLookInLeft - b.eyeLookOutLeft) / 2; T.gy = (b.eyeLookUpLeft - b.eyeLookDownLeft);
}
function idle(t) {
  T.yaw = Math.sin(t * .7) * .32; T.pitch = Math.sin(t * .9 + 1) * .07; T.roll = Math.sin(t * .53) * .1; T.x = Math.sin(t * .4) * .15; T.y = 0;
  const c = t % 9, talk = c > 2 && c < 5.5 ? Math.abs(Math.sin(t * 9) * Math.sin(t * 3.7)) * .4 : 0; T.jaw = c > 6.6 && c < 8.3 ? .95 : talk;
  T.brow = c > 6.4 && c < 8.4 ? .9 : .1; T.smile = c > 6.4 && c < 8.4 ? .4 : .55; T.blinkL = T.blinkR = t % 3.3 < .13 ? 1 : 0;
  T.gx = Math.sin(t * .7 + .4) * .7; T.gy = Math.sin(t * .5) * .25;
}

// ---------- fireball
const puff = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 34; i++) { const a = rnd() * 7, d = rnd() * 38, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = rr(7, 22), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })();
const fire = Array.from({ length: 150 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, toneMapped: false })); s.visible = false; s.renderOrder = 3; body.add(s);
  return { s, v: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-.8, .5)).normalize().multiplyScalar(rr(.8, 4.2)), y: rr(.3, 4.8), life: rr(.8, 2.1), size: rr(.7, 2.1), org: new THREE.Color(0xff3a06).lerp(new THREE.Color(0xffc04a), rnd() ** 2), rot: rr(0, 6) };
});
const HOT = new THREE.Color(0xffd070), SMK = new THREE.Color(0x2c2b2e);
let boomAt = -1;
const boom = () => { if (boomAt < 0) boomAt = 0; };
const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), pp = new THREE.Vector3();
function explode(dt) {
  if (boomAt < 0) return; boomAt += dt; const t = boomAt, done = t > 5;
  const back = 1 - smooth(t, 3.1, 4.7), d = done ? 0 : (1 - Math.exp(-1.5 * t)) / 1.5 * 2.2 * back, drop = done ? 0 : -.45 * t * t * back * .5;
  for (const p of parts) { p.o.position.copy(p.pos).addScaledVector(p.v, d); p.o.position.y += drop; p.o.quaternion.setFromAxisAngle(p.ax, p.w * d).multiply(p.quat); }
  tiles.list.forEach((q, i) => {
    if (done) return tiles.im.setMatrixAt(i, q.m);
    mm.copy(q.m).setPosition(0, 0, 0).premultiply(new THREE.Matrix4().makeRotationFromQuaternion(qq.setFromAxisAngle(q.ax, q.w * d))); pp.copy(q.p).addScaledVector(q.v, d); pp.y += drop; tiles.im.setMatrixAt(i, mm.setPosition(pp));
  });
  tiles.im.instanceMatrix.needsUpdate = true;
  for (const f of fire) {
    const k = t / f.life; f.s.visible = k < 1 && !done; if (!f.s.visible) continue;
    f.s.position.set(0, f.y, 0).addScaledVector(f.v, (1 - Math.exp(-2.4 * t)) / 1.4); f.s.position.y += t * .5;
    f.s.scale.setScalar(f.size * (.35 + 1.1 * Math.sqrt(k))); f.s.material.rotation = f.rot + t * .4;
    f.s.material.color.copy(k < .16 ? HOT : f.org).lerp(k < .16 ? f.org : SMK, k < .16 ? k / .16 : clamp((k - .3) / .35, 0, 1)); f.s.material.opacity = Math.min(1, (1 - k) * 1.8);
  }
  if (done) boomAt = -1;
}

// ---------- main loop
const sp = { x: 0, z: 0, vx: 0, vz: 0, s: 0, vs: 0 }; let thrust = 0, zoom = +(q.get('zoom') || 0), prev = performance.now(), T0 = prev, hold = null;
function step(now, dt) {
  const t = (now - T0) / 1000;
  track(now);
  const live = tracker && now - lastSeen < 1200;
  if (!live) idle(t);
  if (hold) Object.assign(T, hold);
  const a = 1 - Math.exp(-dt * 16), fast = 1 - Math.exp(-dt * 32);
  for (const k in T) E[k] = lerp(E[k], T[k], /jaw|blink/.test(k) ? fast : a);
  thrust = lerp(thrust, smooth(E.jaw, .45, .75), 1 - Math.exp(-dt * 7));
  // springy lean and squash
  const step = Math.min(dt, .033), K = 95, D = 7;
  const tx_ = (-E.roll * 1.1 + E.x * .25) * S.wobble, tz = (E.pitch * 1.5) * S.wobble, ts = (E.jaw * .07 + thrust * .05) * S.wobble;
  sp.vx += ((tx_ - sp.x) * K - sp.vx * D) * step; sp.x += sp.vx * step; sp.vz += ((tz - sp.z) * K - sp.vz * D) * step; sp.z += sp.vz * step; sp.vs += ((ts - sp.s) * 160 - sp.vs * 8) * step; sp.s += sp.vs * step;
  const sh = thrust * .028;
  body.scale.set(1 - sp.s * .5, 1 + sp.s, 1 - sp.s * .5);
  body.rotation.set(E.pitch * .75, E.yaw * .95, E.roll * .8, 'YXZ');
  body.position.set(0, -PIVOT, 0).applyEuler(body.rotation); body.position.y += PIVOT + thrust * .45 + E.y * .6 + Math.sin(t * 1.6) * .04 + (Math.random() - .5) * sh; body.position.x += E.x * 1.1 + (Math.random() - .5) * sh;
  body.updateMatrixWorld(); U.uBody.value.copy(body.matrixWorld); U.uInv.value.copy(body.matrixWorld).invert(); U.uBend.value.set(sp.x, sp.z);
  for (const f of flaps) {
    const wave = Math.sin(t * (f.aft ? 2.1 : 2.6) + (f.side > 0 ? .5 : 0)) * .05 + thrust * Math.sin(t * 34 + f.side) * .05;
    f.inner.rotation.z = E.brow * (f.aft ? .2 : .5) + wave - (f.aft ? .02 : .08); f.inner.rotation.y = .12 - E.yaw * f.side * .25 + E.jaw * .15;
  }
  plumeMat.uniforms.t.value = t; plumeMat.uniforms.k.value = thrust;
  for (const p of plumes) { p.visible = thrust > .02 && boomAt < 0; p.scale.set(1, (.4 + thrust * 1.9) * (p.userData.r > .25 ? 1.1 : .9) * (1 + Math.sin(t * 47 + p.userData.r * 9) * .05), 1); }
  fireLight.intensity = thrust * 26 + (boomAt >= 0 ? 60 * Math.exp(-boomAt * 2.5) : 0);
  explode(dt); face.material.depthTest = boomAt < 0;
  fx.clearRect(0, 0, F, F);
  if (S.face === 'real' && live && lm) realFace(src, srcW, srcH, lm); else toonFace();
  faceTex.needsUpdate = true;
  const Z = clamp(zoom, 0, 1); cam.position.set(0, lerp(1.95, 2.7, Z), lerp(17 + thrust * 3.4, 8.5, Z)); cam.lookAt(0, lerp(2.0 + thrust * .1, 2.75, Z), 0);
  renderer.render(scene, cam);
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.setAnimationLoop(() => { const n = performance.now(), dt = Math.min(.1, (n - prev) / 1000); prev = n; step(n, dt); });

// ---------- controls
const BG = [['night', 'radial-gradient(circle at 50% 42%,#33415a,#10151f 75%)'], ['green', '#00ff00'], ['magenta', '#ff00ff'], ['clear', 'transparent']];
function refresh() { $('bFace').textContent = 'Face: ' + (S.face === 'real' ? 'real (webcam)' : 'cartoon'); $('bBg').textContent = 'Background: ' + BG[S.bg][0]; document.body.style.background = document.documentElement.style.background = BG[S.bg][1]; }
$('bFace').onclick = () => { S.face = S.face === 'real' ? 'toon' : 'real'; save(); refresh(); };
$('bBg').onclick = () => { S.bg = (S.bg + 1) % BG.length; save(); refresh(); };
$('bBoom').onclick = boom;
$('bCam').onclick = () => tracker ? anchor = null : startTracking();
for (const [k, n, a, b] of [['size', 'Face size', .6, 1.5], ['gap', 'Eye spacing', .7, 1.4], ['eyeY', 'Eye height', -.5, .5], ['mouthY', 'Mouth height', -.5, .5], ['tone', 'Steel skin', 0, 1], ['wobble', 'Wobble', 0, 3]]) {
  const l = document.createElement('label'), i = document.createElement('input'); i.type = 'range'; i.min = a; i.max = b; i.step = .01; i.value = S[k]; i.oninput = () => { S[k] = +i.value; save(); }; l.append(n, i); $('sl').append(l);
}
addEventListener('keydown', e => { if (e.repeat) return; const k = e.key.toLowerCase(); if (k === 'b') boom(); if (k === 'h') $('ui').classList.toggle('off'); if (k === 'r') anchor = null; });
addEventListener('wheel', e => { if (!e.target.closest?.('#ui')) zoom = clamp(zoom - e.deltaY * .0008, 0, 1); });
refresh();
window.ship = { set hold(v) { hold = v; }, set zoom(v) { zoom = v; }, boom, startTracking, tiles: tiles.list.length, S, T, E, get live() { return !!lm; },
  // render an exact moment, for checking poses
  pose(h, sec = 2, boomT) { hold = h; if (boomT !== undefined) boomAt = 0; const n = performance.now(); for (let i = 0; i < sec * 60; i++) step(n + i * 16.67, boomT !== undefined ? boomT / (sec * 60) : 1 / 60); } };
