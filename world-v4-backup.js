import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, SITE, MARS, toXZ, createSky } from './earth.js';
import { createSite } from './site.js';
// Everything around the ship: sky and ground, re-entry plasma, booster, launch tower, V3 satellites and the mission timeline.
const { clamp, lerp, smoothstep: smooth, degToRad: rad } = THREE.MathUtils;
export const fixed = m => { m.defines = { ...m.defines, NOBEND: '' }; return m; };   // things that must not flop along with the ship
const std = (color, metalness, roughness, o = {}) => fixed(new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o }));
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// ---------- Starlink V3, laid out from HEO's on-orbit photo (30 Sep 2026) and Starlink's own Flight 13 pictures:
// about 7 x 3.5 m bus, one long narrow blanket off the middle of each long side, about 60 m tip to tip
const BUS = [7, .22, 3.5], WING = 25.5, WW = 3.4;
const satM = {
  white: std(0xd9dce0, .35, .5), dark: std(0x1a1d23, .5, .5), metal: std(0xb9b2a4, 1, .32),
  cell: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 2048; const g = c.getContext('2d'); g.fillStyle = '#15233f'; g.fillRect(0, 0, 256, 2048);
    for (let y = 0; y < 36; y++) for (let x = 0; x < 5; x++) { g.fillStyle = `hsl(${214 + (x * 7 + y * 3) % 9},48%,${15 + (x * 5 + y * 11) % 6}%)`; g.fillRect(x * 51.2 + 3, y * 56.9 + 3, 46, 51); }
    g.fillStyle = 'rgba(190,205,225,.75)'; for (let y = 0; y <= 36; y++) g.fillRect(0, y * 56.9 - 2, 256, 4); for (let x = 0; x <= 5; x++) g.fillRect(x * 51.2 - 1, 0, 2, 2048);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return std(0xffffff, .3, .38, { map: t, side: THREE.DoubleSide, emissive: 0x16233c, emissiveIntensity: .5 }); })()
};
const cylX = (r, l, x, y, z, ax = 'z') => { const g = new THREE.CylinderGeometry(r, r, l, 16); ax === 'z' ? g.rotateX(Math.PI / 2) : ax === 'x' ? g.rotateZ(Math.PI / 2) : 0; return g.translate(x, y, z); };
const busG = (() => {
  const w = [box(BUS[0], .1, BUS[2])], d = [], m = [];
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) w.push(box(3.3, .05, 1.55, s * 1.72, -.08, (i - .5) * 1.68));          // phased arrays, split down the middle
  for (const s of [-1, 1]) { d.push(box(6.4, .1, .3, 0, .08, s * 1.5), box(.8, .09, 2.4, s * 2.9, .08, 0)); m.push(box(6.9, .16, .06, 0, 0, s * 1.74)); }   // stowed blankets and edge rails
  for (const x of [-2.6, 2.6]) for (const s of [-1, 1]) { m.push(cylX(.13, .5, x, .1, s * .95, 'x')); for (let k = -2; k <= 2; k++) m.push(cylX(.16, .025, x + k * .1, .1, s * .95, 'x')); }  // ribbed laser terminals
  d.push(box(1.6, .1, 1.3, 0, .09, 0)); m.push(cylX(.12, .22, 3.5, .02, .4, 'x'), cylX(.12, .22, 3.5, .02, -.4, 'x'));
  return { white: mergeGeometries(w), dark: mergeGeometries(d), metal: mergeGeometries(m) };
})();
const dishG = (() => { const p = []; for (const x of [-2.5, 2.5]) for (const s of [-1, 1]) { p.push(new THREE.SphereGeometry(.52, 20, 8, 0, 7, 0, 1.1).rotateX(Math.PI).translate(x, -.05, s * 2.35), cylX(.05, .8, x, .1, s * 2)); } return mergeGeometries(p); })();
const yokeG = mergeGeometries([-1, 1].map(s => { const g = box(.07, .07, 3.0, 0, 0, 1.5); g.rotateY(s * .3); return g.translate(0, 0, 0); }));
const wingG = new THREE.PlaneGeometry(WW, WING).rotateX(-Math.PI / 2).translate(0, 0, WING / 2), endG = box(WW + .1, .16, .7);
export function makeSat() {
  const g = new THREE.Group(); for (const k in busG) g.add(new THREE.Mesh(busG[k], satM[k])); const dish = new THREE.Mesh(dishG, satM.white); g.add(dish);
  const wings = [-1, 1].map(s => { const a = new THREE.Group(), y = new THREE.Mesh(yokeG, satM.metal), b = new THREE.Mesh(wingG, satM.cell), r = new THREE.Mesh(endG, satM.white), t = new THREE.Mesh(endG, satM.white); a.position.z = s * 1.75; a.rotation.order = 'YXZ'; a.rotation.y = s < 0 ? Math.PI : 0; a.add(y, b, r, t); g.add(a); return { a, y, b, r, t }; });
  // e = 0 stowed, 1 fully open. The arms swing up first, the blankets run out in a V, then settle flat.
  g.userData.open = e => { const arm = smooth(e, 0, .25), run = smooth(e, .15, .8), flat = smooth(e, .6, 1); dish.scale.setScalar(Math.max(.001, arm)); for (const w of wings) { w.a.visible = e > .001; w.a.rotation.x = -1.25 * arm * (1 - flat); w.y.scale.setScalar(Math.max(.01, arm)); w.r.position.z = 3 * arm; w.b.position.z = 3 * arm; w.b.scale.z = Math.max(.002, run); w.t.position.z = 3 * arm + WING * run; } };
  g.userData.open(0); return g;
}
export function satStack(n, pitch) {                 // the racked satellites, stacked UP from the slot
  const g = new THREE.Group(), m = new THREE.Matrix4(); for (const k in busG) { const i = new THREE.InstancedMesh(busG[k], satM[k].clone(), n); delete i.material.defines.NOBEND; i.material.emissive.setHex(k === 'dark' ? 0x20242c : 0x4a4640); i.material.emissiveIntensity = .55; for (let j = 0; j < n; j++) i.setMatrixAt(j, m.makeTranslation(0, j * pitch, 0)); i.frustumCulled = false; g.add(i); } return g;
}

// ---------- flight model. One continuous path from the pad, once round the Earth and back to the same pad.
// Clock and events: Flight 15 (13-14 Nov 2026, first ship catch). Speeds and heights between the published events are estimates that fit SpaceX's on-screen telemetry from earlier flights.
// d = film seconds, T = mission clock, s = km flown along the ground track, th = nose above the horizon, rl = roll, ga = climb angle, sE/sA = sun height and compass bearing.
// Camera: w = 0 fixed to the ground, 1 fixed to the ship; a/e = round and up; h = metres framed; y = point on the ship.
const TC = 81149, RE = 6371, HEAD = 106.6, LAP = 2 * Math.PI * RE;
const COL = ['d', 'T', 'alt', 'v', 's', 'th', 'rl', 'ga', 'bo', 'en', 'pl', 'sh', 'sE', 'sA', 'w', 'a', 'e', 'h', 'y'], ROLL0 = -69.2;
const KEYS = [
  [0, -11, 0, 0, 0, 90, ROLL0, 90, 0, 0, 0, 0, 16, 238, 0, 38, 3, 215, -14],
  [4, -7, 0, 0, 0, 90, ROLL0, 90, 0, 0, 0, 0, 16, 238, 0, 34, 3, 200, -14],
  [9, -2, 0, 0, 0, 90, ROLL0, 90, 0, 0, 0, 0, 16, 238, 0, 31, 2, 190, -16],
  [10, -1, 0, 0, 0, 90, ROLL0, 90, .8, 0, 0, .3, 16, 238, 0, 31, 2, 190, -16],
  [11, 0, 0, 0, 0, 90, ROLL0, 90, 1, 0, 0, 1, 16, 238, 0, 31, 2, 190, -16],
  [16, 5, .06, 90, 0, 90, ROLL0, 90, 1, 0, 0, .9, 16, 238, 0, 31, 2, 205, -18],
  [22, 11, .38, 250, 0, 90, -66, 90, 1, 0, 0, .8, 16, 238, 0, 31, 3, 190, -18],
  [30, 20, 1.6, 700, .02, 88, -40, 88, 1, 0, 0, .7, 16, 238, 0, 40, 8, 60, 26],
  [38, 34, 4.6, 1250, .3, 80, 0, 80, 1, 0, 0, .8, 16, 238, 0, 66, 14, 34, 38],
  [46, 58, 12.8, 1800, 3, 66, 0, 64, 1, 0, 0, 1, 17, 238, 0, 80, 20, 40, 36],
  [54, 100, 36, 3400, 24, 50, 0, 46, 1, 0, 0, .5, 18, 239, 0, 104, 14, 170, -14],
  [59, 137, 64, 5700, 60, 40, 0, 36, .9, 0, 0, .3, 19, 240, 0, 112, 10, 180, -16],
  [61, 141, 66, 5750, 65, 39, 0, 35, .1, 1, 0, .5, 19, 240, 0, 114, 10, 175, -14],
  [67, 149, 71, 5700, 76, 36, 0, 33, 0, 1, 0, .3, 20, 241, .1, 116, 12, 110, 8],
  [75, 240, 112, 9300, 250, 22, 0, 18, 0, 1, 0, .25, 23, 243, .5, 70, 4, 66, 22],
  [84, 400, 146, 18500, 880, 9, 0, 4, 0, 1, 0, .25, 30, 247, 1, 42, -16, 46, 34],
  [90, 487, 152, 26400, 1450, 3, 0, 0, 0, 1, 0, .2, 36, 250, 1, 34, -24, 44, 35],
  [92, 492, 153, 26500, 1520, 2, 0, 0, 0, 0, 0, 0, 37, 250, 1, 33, -25, 44, 35],
  [102, 1572, 274, 27500, 5600, 0, 0, 0, 0, 0, 0, 0, 48, 256, 1, 40, -22, 60, 30],
  [104, 1590, 276, 27580, 6200, 0, 0, 0, 0, .35, 0, .1, 50, 258, 1, 41, -21, 62, 30],
  [107, 1700, 276, 27580, 7100, 0, 0, 0, 0, 0, 0, 0, 50, 262, 1, 36, -24, 56, 33],
  [111, 2101, 276, 27580, 8300, 0, 0, 0, 0, 0, 0, 0, 46, 268, 1, 30, -26, 54, 34],
  [131, 4660, 276, 27580, 13000, 0, 0, 0, 0, 0, 0, 0, 10, 282, 1, 24, -28, 50, 35],
  [140, 14000, 276, 27580, 15000, 0, 0, 0, 0, 0, 0, 0, -14, 290, 1, 30, -26, 60, 30],
  [150, 60000, 276, 27580, 17100, 60, 0, 0, 0, 0, 0, 0, -36, 300, 1, 55, -8, 80, 24],
  [157, 77700, 276, 27580, 18400, 176, 0, 0, 0, 0, 0, 0, -48, 330, 1, 75, 6, 84, 22],
  [159, 77757, 276, 27580, 18600, 180, 0, 0, 0, .4, 0, .1, -48, 340, 1, 78, 8, 80, 18],
  [164, 77768, 276, 27540, 18760, 180, 0, 0, 0, .4, 0, .1, -46, 350, 1, 78, 8, 80, 18],
  [165.5, 77790, 276, 27540, 18900, 178, 0, 0, 0, 0, 0, 0, -44, 0, 1, 77, 8, 78, 20],
  [174, 78600, 235, 27650, 24000, 100, 0, -1, 0, 0, 0, 0, -12, 60, 1, 68, 0, 62, 28],
  [183, 79846, 100, 27100, 33890, 64, 0, -1.4, 0, 0, .04, .03, 22, 135, 1, 62, -4, 52, 31],
  [190, 80149, 83, 26716, 36150, 64, 0, -.7, 0, 0, .62, .2, 32, 165, 1, 70, -3, 60, 27],
  [198, 80349, 72, 24000, 37555, 64, 0, -.5, 0, 0, 1, .4, 36, 190, 1, 84, -2, 64, 25],
  [207, 80549, 66, 19400, 38765, 65, 0, -.5, 0, 0, 1, .5, 36, 205, 1, 62, 4, 48, 33],
  [215, 80699, 58, 14000, 39460, 65, 0, -1.6, 0, 0, .95, .5, 35, 214, 1, 50, 8, 50, 32],
  [222, 80799, 48, 9400, 39781, 62, 0, -4, 0, 0, .55, .4, 34, 219, 1, 42, 12, 56, 29],
  [227, 80869, 40, 5760, 39928, 54, 0, -9, 0, 0, .16, .3, 33, 221, 1, 36, 14, 60, 28],
  [232, 80919, 32, 3240, 39991, 42, 0, -20, 0, 0, 0, .25, 32, 222, 1, 32, 14, 62, 27],
  [237, 80974, 22, 1190, 40013, 22, 0, -50, 0, 0, 0, .25, 31, 224, 1, 28, 14, 64, 27],
  [242, 81013, 14.6, 850, LAP - 9, 8, 0, -72, 0, 0, 0, .2, 30, 225, 1, 26, 15, 64, 27],
  [250, 81089, 5.05, 345, LAP - 1.9, 1, 0, -86, 0, 0, 0, .15, 29, 226, 1, 24, 14, 66, 27],
  [257, 81119, 2.2, 320, LAP - .72, 0, 0, -89, 0, 0, 0, .15, 29, 227, .7, 10, 10, 96, 24],
  [263, 81136, .82, 300, LAP - .30, 1, 0, -90, 0, .1, 0, .2, 28, 228, 0, -18, 4, 150, 20],
  [265, 81138, .66, 285, LAP - .285, 30, -8, -90, 0, 1, 0, .6, 28, 228, 0, -19, 4, 150, 16],
  [267.5, 81140.5, .47, 235, LAP - .24, 97, -30, -90, 0, 1, 0, .5, 28, 228, 0, -18, 4, 165, 8],
  [271, 81143.5, .25, 160, LAP - .10, 95, -62, -90, 0, .8, 0, .4, 28, 228, 0, -10, 3, 190, 0],
  [276, 81146.5, .065, 70, LAP - .008, 90.4, ROLL0, -90, 0, .55, 0, .35, 28, 228, 0, 14, 3, 200, -6],
  [282, 81149, .0, 4, LAP, 90, ROLL0, -90, 0, .4, 0, .25, 28, 228, 0, 28, 4, 130, 8],
  [283, 81150, 0, 0, LAP, 90, ROLL0, -90, 0, 0, 0, .05, 28, 228, 0, 29, 4, 120, 10],
  [291, 81158, 0, 0, LAP, 90, ROLL0, -90, 0, 0, 0, 0, 28, 228, 0, 24, 3, 44, 36],
  [298, 81165, 0, 0, LAP, 90, ROLL0, -90, 0, 0, 0, 0, 28, 228, 0, 24, 3, 44, 36]];
const LABEL = [[0, 'On the pad'], [10, 'Ignition'], [11, 'Liftoff'], [45, 'Max Q'], [59, 'Booster engine cutoff'], [60.5, 'Hot staging'], [68, 'Ship burn'], [92, 'Coast'], [103, 'Orbit insertion burn'], [106, 'In orbit'], [111, 'Starlink deploy'], [131, 'Coast · 14 orbits, time-lapse'], [158, 'Deorbit burn'], [165, 'Coast to entry'], [183, 'Entry interface'], [193, 'Peak heating'], [219, 'Leaving the plasma'], [237, 'Transonic'], [242, 'Belly flop'], [263, 'Flip and landing burn'], [282, 'Caught by the tower'], [290, 'Mission complete']];
export const SEP = 60.5, END = 298, CATCH = 282;
const slopes = COL.map((_, j) => { const n = KEYS.length, m = new Array(n).fill(0), D = i => (KEYS[i + 1][j] - KEYS[i][j]) / (KEYS[i + 1][0] - KEYS[i][0]); for (let i = 1; i < n - 1; i++) { const a = D(i - 1), b = D(i), h0 = KEYS[i][0] - KEYS[i - 1][0], h1 = KEYS[i + 1][0] - KEYS[i][0]; m[i] = a * b <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b); } return m; });
export function mission(t) {                                   // smooth curves through the keys: no steps in position, attitude or camera
  let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++; const A = KEYS[i], B = KEYS[i + 1], h = B[0] - A[0], u = clamp((t - A[0]) / h, 0, 1), u2 = u * u, u3 = u2 * u, o = {};
  COL.forEach((c, j) => o[c] = A[j] * (2 * u3 - 3 * u2 + 1) + slopes[j][i] * h * (u3 - 2 * u2 + u) + B[j] * (3 * u2 - 2 * u3) + slopes[j][i + 1] * h * (u3 - u2)); o.alt = Math.max(0, o.alt * 1000); for (const c of ['bo', 'en', 'pl', 'sh']) o[c] = clamp(o[c], 0, 1);
  o.label = LABEL.filter(l => l[0] <= t).pop()[1]; o.boost = t < SEP; o.site = 1; o.pin = t < SEP ? 1 : t >= CATCH ? 2 : 0; o.hold = o.pin === 1 ? 1 : o.pin === 2 ? smooth(t, CATCH, CATCH + 3) : 1; o.free = t < SEP ? 0 : smooth(t, SEP, SEP + 3) * (1 - smooth(t, 268, 279)); o.grab = t < 40 ? .0 : smooth(t, 273, 281); o.qd = t < 40 ? 1 - smooth(t, 7, 10.5) : smooth(t, 286, 292); o.orbit = t > 92 && t < 160 ? 1 + Math.min(13, Math.floor((o.T - 500) / 5480)) : 0; return pose(o);
}
// where that is on the globe and how the ship points, for the drawing side
const U3 = new THREE.Vector3(0, 1, 0), mm = new THREE.Matrix4(), xx = new THREE.Vector3(), qr = new THREE.Quaternion();
export function pose(o) {
  const la0 = rad(o.mars ? MARS.lat : SITE.lat), lo0 = rad(o.mars ? MARS.lon : SITE.lon), R = o.mars ? 3389.5 : RE, cs = o.s / R, hd = rad(HEAD), c = cs % (2 * Math.PI), sl = clamp(Math.sin(la0) * Math.cos(c) + Math.cos(la0) * Math.sin(c) * Math.cos(hd), -1, 1), la = Math.asin(sl); let lo = Math.atan2(Math.sin(hd) * Math.sin(c) * Math.cos(la0), Math.cos(c) - Math.sin(la0) * sl);
  if (o.mars || c < .3 || c > 2 * Math.PI - .3) lo = Math.atan2(Math.sin(lo), Math.cos(lo)); const psi = Math.atan2(Math.sin(hd) * Math.cos(la0), Math.cos(hd) * Math.cos(la0) * Math.cos(c) - Math.sin(la0) * Math.sin(c));
  o.lat = la; o.lon = lo0 + lo; o.E = lo * 180 / Math.PI * 100055; o.N = (la - la0) * 180 / Math.PI * 110900; const [fx, fz] = toXZ(Math.sin(psi), Math.cos(psi)), F = new THREE.Vector3(fx, 0, fz), th = rad(o.th), ga = rad(o.ga);
  const n = F.clone().multiplyScalar(Math.cos(th)).addScaledVector(U3, Math.sin(th)), l = F.clone().multiplyScalar(-Math.sin(th)).addScaledVector(U3, Math.cos(th)); o.q = new THREE.Quaternion().setFromRotationMatrix(mm.makeBasis(xx.crossVectors(n, l), n, l)).multiply(qr.setFromAxisAngle(U3, rad(o.rl))); if (o.th === 90 && Math.abs(o.rl - ROLL0) < .001) o.q.identity();
  o.flow = F.clone().multiplyScalar(-Math.cos(ga)).addScaledVector(U3, -Math.sin(ga)); const [sx, sz] = toXZ(Math.sin(rad(o.sA)), Math.cos(rad(o.sA))), ce = Math.cos(rad(o.sE)); o.sun = new THREE.Vector3(sx * ce, Math.sin(rad(o.sE)), sz * ce); return o;
}
// standing scenes: the same model, held at one moment. Descents really descend, then start again behind cloud
const Z = { T: 0, alt: 0, v: 0, s: 0, th: 90, rl: ROLL0, ga: 90, bo: 0, en: 0, pl: 0, sh: 0, sE: 24, sA: 232, free: 1, pin: 0, hold: 1, grab: 0, qd: 0, w: 1 };
export const STILL = {
  pad: () => ({ pin: 1, free: 0, boost: 1, site: 1, qd: 1, w: 0, sE: 22 }), caught: () => ({ pin: 2, free: 0, site: 1, grab: 1, w: 0, sE: 28, sA: 228 }),
  orbit: t => ({ alt: 276e3, v: 27580, s: 1200 + (t * 7.66) % 6000, th: 74, rl: 0, ga: 0, sE: 40, sA: 200 }),
  reentry: t => ({ alt: 72e3, v: 24000, s: 36600 + (t * 6.5) % 1700, th: 64, rl: 0, ga: -.5, pl: 1, sh: .35, sE: 36, sA: 190 }),
  flop: t => { const k = (t / 112) % 1, alt = 11800 - 10400 * k; return { alt, v: 335 + 90 * (1 - k), s: LAP - .05 - alt * 4e-5, th: 1, rl: 0, ga: -88, sh: .12, sE: 34, sA: 220, veil: Math.max(1 - smooth(k, 0, .012), smooth(k, .985, 1)) }; },
  mars: () => ({ mars: 1, pin: 1, free: 0, sE: 26, sA: 238, w: 0 }), mentry: t => ({ mars: 1, alt: 46e3, v: 22000, s: -900 + (t * 6) % 800, th: 65, rl: 0, ga: -1, pl: .9, sh: .35, sE: 34, sA: 190 }),
  mflop: t => { const k = (t / 60) % 1, alt = 11000 - 9600 * k; return { mars: 1, alt, v: 2100 - 800 * k, s: -14 + 11 * k, th: 22, rl: 0, ga: -48, sh: .15, sE: 34, sA: 210, veil: Math.max(1 - smooth(k, 0, .02), smooth(k, .975, 1)) }; }
};
export const still = (name, t) => STILL[name] ? pose({ ...Z, ...STILL[name](t) }) : null;

export function createWorld({ renderer, scene, cam, body, steel, uHeat, sun }) {
  const quad = (frag, uniforms, order, blending = THREE.NoBlending) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, transparent: order > 0, blending, vertexShader: 'varying vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: 'varying vec2 vN;' + NOISE + frag })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return m; };
  const ground = createSky(renderer), U = ground.U, sky = quad(ground.frag, U, -20);
  // cloud decks rushing past on the way up and down
  const mistU = { uR: U.uR, uT: U.uT, k: { value: 0 }, v: { value: new THREE.Vector2() }, c: { value: new THREE.Color(1, 1, 1) }, z: { value: 0 } }, mist = quad('uniform vec2 uR,v; uniform vec3 c; uniform float uT,k,z; void main(){ vec2 p=vN*uR*7.; float f=fbm(vec2(p.x*.6,p.y*.4)+v); float a=max(smoothstep(.45,.9,f)*k,z); gl_FragColor=vec4(c,a*mix(.8,1.,z)); }', mistU, 40, THREE.NormalBlending);

  // ---------- plasma. Built from the silhouettes of the ship and any loose satellites, stretched along the real airflow, sized in metres.
  // Colours after SpaceX's onboard views: near-white at the shock, then pink and magenta, violet further out, a little orange and blue in the sheets.
  const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), mask = mk(), plas = mk(), white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
  const pU = { m: { value: mask.texture }, asp: { value: 1 }, t: { value: 0 }, fl: { value: new THREE.Vector3(0, 1, 0) }, c: { value: new THREE.Vector2(.5, .5) }, sc: { value: .02 } };
  const pScene = new THREE.Scene(), pCam = new THREE.Camera(); pScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: pU, depthTest: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D m; uniform float asp,t,sc; uniform vec3 fl; uniform vec2 c;' + NOISE + `
    float M(vec2 p){ return texture2D(m,p).r; }
    void main(){ vec2 A=vec2(1./asp,1.)*sc, o=(u-c)/A; float len=length(fl.xy); vec2 f=normalize(fl.xy+o/max(length(o),.5)*(abs(fl.z)*.75+.02)+1e-4), pr=vec2(-f.y,f.x);
      float along=dot(o,f), acr=dot(o,pr), in0=M(u), g=0., near=0., L=mix(22.,58.,len); float jit=h1(gl_FragCoord.xy+fract(t)*61.);
      vec2 wob=(vec2(ns(vec2(acr*.35,along*.10-t*4.)),ns(vec2(acr*.35+40.,along*.10-t*4.)))-.5);
      for(int i=0;i<40;i++){ float s=(float(i)+jit)/40.; s*=s; float a=M(u-(f*s*L+wob*s*9.)*A); g+=a*pow(1.-s,2.2)*(.35+1.3*s); near=max(near,a*exp(-s*L/2.6)); }
      float sh=0.; for(int i=0;i<9;i++){ float s=(float(i)+jit)/9.; sh=max(sh,M(u+f*s*2.6*A)*(1.-s*.85)); }
      float ring=0.,up=0.; for(int i=0;i<14;i++){ float a=float(i)*.4488; ring+=M(u+vec2(cos(a),sin(a))*(i%2==0?.7:2.2)*A); } ring/=14.; for(int i=1;i<=4;i++) up+=1.-M(u-f*float(i)*.55*A); up/=4.; g/=13.;
      float n1=ns(vec2(acr*1.3,along*.05-t*3.5)), n2=ns(vec2(acr*4.2+7.,along*.10-t*8.)), str=.35+1.1*n1*n1+.55*n2*n2, flick=.93+.07*ns(vec2(t*11.,1.));
      vec3 core=vec3(1.,.90,.97), pink=vec3(1.,.36,.74), mag=vec3(.80,.18,.86), vio=vec3(.34,.16,.95), org=vec3(1.,.50,.24), blu=vec3(.20,.45,1.);
      float k=smoothstep(.0,.55,g); vec3 body_=mix(vio,mix(mag,pink,smoothstep(.25,.8,k)),smoothstep(.05,.4,k)); float sheet=ns(vec2(acr*.22+3.,along*.03-t*.5)); body_=mix(body_,org,smoothstep(.62,.9,sheet)*.42*k); body_=mix(body_,blu,smoothstep(.36,.1,sheet)*.35*(1.-k));
      vec3 col=body_*g*1.55*str+mix(mag,pink,.6)*ring*(.12+.5*sh)+mix(pink,core,near*.35)*near*near*.42*(.4+.8*str)+mix(mag,core,sh*sh)*sh*sh*1.25;
      float rim=in0*up*(1.15+.35*str)+in0*pow(max(1.-ring,0.),1.6)*.35; gl_FragColor=vec4(col*flick*(1.-in0),rim*flick); }` })));
  const cU = { m: { value: plas.texture }, k: U.uPl, fw: { value: 0 }, near: { value: 1 } }, back = quad('uniform sampler2D m; uniform float k,near,fw; void main(){ vec4 p=texture2D(m,vN*.5+.5); vec3 c=p.rgb*k*1.25*near*(1.-.3*fw); gl_FragColor=vec4(c/(1.+.42*min(c.r,c.b)),1.); }', cU, -10, THREE.AdditiveBlending), front = quad('uniform sampler2D m; uniform float k,fw; void main(){ vec2 u=vN*.5+.5; vec4 p=texture2D(m,u); vec3 e=mix(vec3(.85,.25,.72),vec3(1.,.78,.92),smoothstep(.5,1.4,p.a)); gl_FragColor=vec4((e*p.a*.6+p.rgb*(.10+.22*fw)+vec3(.05,.01,.06)*fw)*k,1.); }', cU, 41, THREE.AdditiveBlending);

  // ---------- Super Heavy V3: 72.3 m, 9 m across, three grid fins, open hot-stage truss, 33 engines
  const booster = new THREE.Group(), tex = steel.map.clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2.6); tex.needsUpdate = true;
  const skin = std(0xc9ccd0, 1, .34, { map: tex }), dk = std(0x202227, .6, .55), mt = std(0xb8bcc2, 1, .35), bk = std(0x101114, .2, .8);
  const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  add(booster, new THREE.CylinderGeometry(4.5, 4.5, 69.5, 96, 1, true), skin, 0, -37.55); add(booster, new THREE.CylinderGeometry(4.44, 4.44, .3, 64), dk, 0, -2.9); add(booster, new THREE.CircleGeometry(4.4, 64).rotateX(Math.PI / 2), dk, 0, -71.4);
  for (const y of [-.12, -2.75]) add(booster, new THREE.CylinderGeometry(4.5, 4.5, .24, 96, 1, true), mt, 0, y);
  { const n = 48, i = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, 2.8, .2), mt, n), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), qq = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1); for (let k = 0; k < n; k++) { const a = k / n * 6.2832; q.setFromAxisAngle(Y, a).multiply(qq.setFromAxisAngle(Z, k % 2 ? .2 : -.2)); i.setMatrixAt(k, m.compose(new THREE.Vector3(Math.sin(a) * 4.42, -1.45, Math.cos(a) * 4.42), q, new THREE.Vector3(1, 1, 1))); } booster.add(i); }
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) { const f = new THREE.Group(), p = []; for (let k = 0; k <= 7; k++) p.push(box(5.2, .75, .07, 2.6, 0, -2.4 + k * .686), box(.07, .75, 4.8, k * .743, 0, 0)); add(f, mergeGeometries(p), dk, .3); add(f, new THREE.CylinderGeometry(.5, .5, 1.6, 20).rotateZ(Math.PI / 2), mt, -.3); f.position.set(Math.sin(a) * 4.5, -6.4, Math.cos(a) * 4.5); f.rotation.y = a - Math.PI / 2; booster.add(f); }
  for (const a of [.75, -.75, 2.4, -2.4]) add(booster, new THREE.CapsuleGeometry(.55, 20, 6, 16), mt, Math.sin(a) * 4.5, -59, Math.cos(a) * 4.5);
  for (const s of [-1, 1]) add(booster, box(.5, 58, .22), mt, s * 1.2, -34, 4.42);
  { const b = new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .64, 1.7, 20, 1, true), std(0x7d7c80, 1, .4, { side: THREE.DoubleSide }), 33), m = new THREE.Matrix4(); let k = 0; for (const [n, r] of [[3, .95], [10, 2.35], [20, 3.85]]) for (let j = 0; j < n; j++) { const a = j / n * 6.2832; b.setMatrixAt(k++, m.makeTranslation(Math.sin(a) * r, -72, Math.cos(a) * r)); } booster.add(b); }
  booster.visible = false; scene.add(booster);
  // boostback plume is added by app.js

  const site = createSite(fixed), pad = new THREE.Group(), GY = -90; pad.add(site.site); pad.visible = false; scene.add(pad); const depth = fixed(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })); pad.traverse(o => { if (o.isMesh) o.customDepthMaterial = depth; });
  // rocks round the Mars landing spot, and a sheet that only catches shadows
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std(0x5c3726, 0, .95, { flatShading: true, envMapIntensity: .3 }), 700); { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let sd = 5; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647; const p = rocks.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = .75 + .5 * Math.abs(Math.sin(p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .7, p.getZ(i) * k); } rocks.geometry.computeVertexNormals(); for (let i = 0; i < 700; i++) { const a = r() * 6.283, d = 13 + 260 * r() ** 1.6, s = .12 + 1.5 * r() ** 7 + d * .0025; rocks.setMatrixAt(i, m.compose(new THREE.Vector3(Math.sin(a) * d, s * .1, Math.cos(a) * d), q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(s, s, s))); } } rocks.castShadow = true; rocks.customDepthMaterial = depth; rocks.visible = false; rocks.frustumCulled = false; scene.add(rocks);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), fixed(new THREE.ShadowMaterial({ opacity: .62, color: 0x1a0a05, depthWrite: false }))); catcher.receiveShadow = true; catcher.visible = false; scene.add(catcher);

  // exhaust: out of both ends of the flame trench
  const puffT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 40; i++) { const a = i * 2.4, d = Math.sqrt(i / 40) * 40, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 12 + i % 5 * 3, q = g.createRadialGradient(x, y - 3, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(205,208,215,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const smoke = Array.from({ length: 150 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false })); s.visible = false; s.renderOrder = 2; scene.add(s); return { s, t: 9, e: i % 2 ? 1 : -1, w: (i * 37 % 100) / 50 - 1, r: .5 + (i * 61 % 100) / 100 }; }); let next = 0, due = 0;

  const pt = new THREE.Vector3(), B = { v: new THREE.Vector3(), on: false, t: 0, ax: new THREE.Vector3() }, vr = new THREE.Vector3(), vu = new THREE.Vector3(), vb = new THREE.Vector3(), day = { v: 1 }, light = new THREE.Color();
  return {
    pad, booster, sky, U, ground, B, depth,
    detach(P) { if (B.on) return; B.on = true; B.t = 0; B.v.set(0, -7, 0).applyQuaternion(P.q); B.ax.set(1, 0, 0).applyQuaternion(P.q); },
    update(P, t, dt) {                                           // P = current scene values, or null in the plain studio
      sky.visible = !!P; if (!P) { pad.visible = booster.visible = mist.visible = back.visible = front.visible = rocks.visible = catcher.visible = false; uHeat.value = 0; for (const p of smoke) p.s.visible = false; return; }
      ground.need(!!P.mars); const low = P.mars ? 0 : GY, tf = Math.tan(rad(cam.fov / 2)); U.uR.value.set(tf * cam.aspect, tf); U.uCam.value.setFromMatrix4(cam.matrixWorld); U.uT.value = t; U.uMars.value = P.mars ? 1 : 0; U.uRad.value = P.mars ? 3.3895e6 : 6.371e6; U.uH.value = Math.max(1.2, P.alt + cam.position.y - low); U.uSun.value.copy(P.sun); U.uClear.value = P.alt < 6e4 ? 1 : 1 - smooth(P.alt, 6e4, 1e5);
      const cE = -.9973 * cam.position.x - .0729 * cam.position.z, cN = -.0729 * cam.position.x + .9973 * cam.position.z; U.uEN.value.set(P.E + cE, P.N + cN); U.uLL.value.set(P.lon + cE / 57.327e5, P.lat + cN / 63.71e5);
      const [px, pz] = toXZ(P.E, P.N), near = !P.mars && P.alt < 14000; pad.visible = !!near; pad.position.set(-px, GY - P.alt, -pz); site.set(P.grab || 0, P.qd || 0);
      rocks.visible = catcher.visible = !!P.mars && P.alt < 2500; rocks.position.set(0, -P.alt - .05, 0); catcher.position.set(0, -P.alt + .02, 0);
      const k = P.mars ? 0 : smooth(P.alt, 1300, 2200) * (1 - smooth(P.alt, 3600, 6500)) * .4; mist.visible = k > .01 || P.veil > .01; mistU.k.value = k; mistU.z.value = P.veil || 0; day.v = smooth(P.sun.y, -.12, .15); mistU.c.value.set(P.mars ? 0xc49a72 : 0xf3f5fa).multiplyScalar(.1 + .9 * day.v); vr.setFromMatrixColumn(cam.matrixWorld, 0); vu.setFromMatrixColumn(cam.matrixWorld, 1); vb.setFromMatrixColumn(cam.matrixWorld, 2); mistU.v.value.x -= P.flow.dot(vr) * dt * 6; mistU.v.value.y -= P.flow.dot(vu) * dt * 6;
      // booster: rigidly on its mount or on course; after staging it turns round for boostback
      if (P.boost) { B.on = false; booster.visible = true; booster.quaternion.copy(P.q); booster.position.set(0, -33, 0).applyQuaternion(P.q); booster.position.y += 33; } else if (B.on) { B.t += dt; B.v.addScaledVector(pt.set(0, 1, 0).applyQuaternion(P.q), -dt * 13); booster.position.addScaledVector(B.v, dt); booster.rotateOnWorldAxis(B.ax, dt * 1.0 * smooth(B.t, .4, 1.6) * (1 - smooth(B.t, 2.6, 4.2))); if (B.t > 16) { B.on = false; booster.visible = false; } } else booster.visible = false;
      // smoke
      const lowish = pad.visible && P.alt < 700, blow = lowish && P.alt < 330 ? Math.max(P.bo || 0, (P.en || 0) * .3 * (P.alt < 130 ? 1 : 0)) : 0; due += dt * blow * 34; while (due > 1) { due--; const s = smoke[next++ % smoke.length]; s.t = 0; s.far = P.alt; }
      for (const p of smoke) { p.t += dt; const q = p.t / (4.2 + p.r); p.s.visible = q < 1 && lowish; if (!p.s.visible) continue; const d = 14 + 105 * (1 - Math.exp(-p.t * 1.05)) * (.55 + .5 * p.r), w = p.w * (7 + d * .34); p.s.position.set(-.797 * p.e * d + .604 * w, GY - P.alt + 3 + d * .08 + q * q * 30 * p.r, -.604 * p.e * d - .797 * w); p.s.scale.setScalar(13 + 40 * Math.sqrt(q)); p.s.material.opacity = Math.min(1, p.t * 4) * (1 - q) ** 1.3 * .8; p.s.material.rotation = p.w * 3 + p.t * .15 * p.e; const h = Math.exp(-p.t * 1.7) * Math.min(1, blow + .2); p.s.material.color.setRGB(1, 1 - h * .3, 1 - h * .55).multiplyScalar(.2 + .8 * day.v); }
      U.uPl.value = P.pl || 0; uHeat.value = P.pl || 0; back.visible = front.visible = P.pl > .01;
    },
    // silhouette pass, then the plasma itself at a third of screen size. show = extra glowing things (loose satellites)
    prepass(t, P, hide, show, framed) {
      if (!back.visible) return; const v = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(8, v.x / 3 | 0), h = Math.max(8, v.y / 3 | 0); if (plas.width !== w || plas.height !== h) { plas.setSize(w, h); mask.setSize(w, h); }
      const kids = scene.children.map(o => o.visible), inner = hide.map(o => o.visible); scene.children.forEach(o => { if (o !== body && !show.has(o)) o.visible = false; }); hide.forEach(o => o.visible = false); scene.overrideMaterial = white; renderer.setRenderTarget(mask); renderer.render(scene, cam); scene.overrideMaterial = null; scene.children.forEach((o, i) => o.visible = kids[i]); hide.forEach((o, i) => o.visible = inner[i]);
      pU.t.value = t; pU.asp.value = cam.aspect; pU.sc.value = 1 / framed; pt.set(0, 26, 0).applyMatrix4(body.matrixWorld).project(cam); pU.c.value.set(clamp(pt.x * .5 + .5, -2, 3), clamp(pt.y * .5 + .5, -2, 3)); pU.fl.value.set(P.flow.dot(vr), P.flow.dot(vu), P.flow.dot(vb)); cU.fw.value = Math.max(0, pU.fl.value.z); cU.near.value = Math.min(1, (framed / 34) ** .7); renderer.setRenderTarget(plas); renderer.render(pScene, pCam); renderer.setRenderTarget(null);
    }
  };
}
