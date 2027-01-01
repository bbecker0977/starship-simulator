// One Raptor 3 by itself, inside and out, that can be fired: for the test stand. The V3 booster wears the same outside with fewer corners (outside()). The engines of the ship and of the older boosters are the simpler ones in engines.js.
// Outside: measured from four of SpaceX's photos of engine number 1 (August 2024), taken from different sides. Fitted together they agree to 1 to 2 cm. Only the side away from the fuel pump and the back were never shown.
// Inside: SpaceX shows nothing of it. What flows where follows TheSpaceEngineer's Raptor 3 diagram (January 2025), and every pipe in it was found again in the photos. The shapes and sizes of the parts inside are estimates that fit the outside. Sources and what is estimated: docs/accuracy.md
// y = 0 is the lip of the bell, +y goes up the engine, +x is the side of the fuel pump, +z the side with the valves. Metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { channels } from './engines.js';
import { createJets } from './jets.js';
import { bank } from './raptor.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), TAU = Math.PI * 2, cl = v => Math.min(1, Math.max(0, v)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const FX = .505;                                              // the fuel pump's axis stands this far beside the engine's
export const MOUNT = { y: 2.64 }, LOX = { p: V(0, 2.953, 0), d: V(0, 1, 0), r: .11 }, CH4 = { p: V(FX, 2.45, 0), d: V(0, 1, 0), r: .081 };
// At full thrust. Thrust: SpaceX, August 2024 (on the vehicles about 250 tf so far). Chamber: 350 bar in SpaceX's test of May 2023. Flow and mixture: from thrust, 332 s at sea level and 3.6 : 1. Estimated, after the two flow diagrams: the other pressures, temperatures and the pump speeds
export const FULL = { thrust: 2745e3, flow: 843, of: 3.6, pc: 350, pLox: 850, pCh4: 850, tOx: 710, tFu: 815, rpmO: 26000, rpmF: 14000, tMain: 3600 };

// ---------- shapes. DT: how finely round things are cut, 1 on the test stand
let DT = 1; const cut = (n, lo = 5) => DT === 1 ? n : Math.max(lo, Math.round(n * DT));
const plain = l => mergeGeometries(l.map(g => { const k = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(k.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv' && n !== 'aI') k.deleteAttribute(n); return k; }));
const lathe = (p, x = 0, n = 64) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), cut(n, 8)).translate(x, 0, 0);
const ring = (R, r, y, x = 0, n = 72) => new THREE.TorusGeometry(R, r, cut(14), cut(n, 10)).rotateX(Math.PI / 2).translate(x, y, 0);
const curve = p => new THREE.CatmullRomCurve3(p.map(q => V(...q)), false, 'centripetal');
const pipe = (p, r, n = 40, m = 14) => new THREE.TubeGeometry(curve(p), cut(n, p.length), r, cut(m), false);
const rod = (a, b, r, n = 14, r2 = r) => { const A = V(...a), B = V(...b), g = new THREE.CylinderGeometry(r2, r, A.distanceTo(B), cut(n)); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize())); A.add(B).multiplyScalar(.5); return g.translate(A.x, A.y, A.z); };
// a pipe that gets thicker or thinner along the way: f(0 ... 1) = its radius
const taper = (p, f, n = 60, m = 20) => { n = cut(n, p.length); const c = curve(p), g = new THREE.TubeGeometry(c, n, 1, cut(m), false), q = g.attributes.position, uv = g.attributes.uv, a = V(0, 0, 0), b = V(0, 0, 0); for (let i = 0; i < q.count; i++) { const u = uv.getX(i); c.getPointAt(u, a); b.fromBufferAttribute(q, i).sub(a).multiplyScalar(f(u)).add(a); q.setXYZ(i, b.x, b.y, b.z); } return g; };
const box = (w, h, d, x, y, z, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);
const arc = (R, y, a, b, x = 0, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = mix(a, b, i / n); return [x + Math.sin(t) * R, y, Math.cos(t) * R]; });
// between a circle (k = 2) and a square with round corners (k = 5), level by level: [y, half its width, k]
const loft = (lv, turn, n = 72) => { n = cut(n, 16); const pos = [], idx = [], uv = []; lv.forEach(([y, h, k], j) => { for (let i = 0; i <= n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), r = h / (Math.abs(c) ** k + Math.abs(s) ** k) ** (1 / k); pos.push(Math.sin(a + turn) * r, y, Math.cos(a + turn) * r); uv.push(i / n, y); if (j && i < n) { const p = j * (n + 1) + i, q = p - n - 1; idx.push(q, p, q + 1, p, p + 1, q + 1); } } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
const bolts = (N, R, y, h, r, x = 0, a0 = 0, skip = () => false) => DT < 1 ? DT < .3 ? [] : Array.from({ length: N }, (_, i) => a0 + i / N * TAU).filter(a => !skip(a)).map(a => new THREE.CylinderGeometry(r * .8, r, h, 5, 1, true).translate(x + Math.sin(a) * R, y + h * .5, Math.cos(a) * R)) : Array.from({ length: N }, (_, i) => a0 + i / N * TAU).filter(a => !skip(a)).flatMap(a => { const X = x + Math.sin(a) * R, Z = Math.cos(a) * R; return [new THREE.CylinderGeometry(r, r, h * .55, 6).translate(X, y + h * .28, Z), new THREE.CylinderGeometry(r * .62, r * .62, h, 8).translate(X, y + h * .5, Z)]; });
// a bolted round cap or flange at p, facing d
const flange = (p, d, r, h, N, R = r * .84, br = r * .075) => { const q = new THREE.Quaternion().setFromUnitVectors(UP, V(...d).normalize()), put = g => g.applyQuaternion(q).translate(...p); return [put(new THREE.CylinderGeometry(r, r, h, cut(36))), ...bolts(N, R, h / 2, br * 1.5, br).map(put)]; };

// ---------- the bell and the chamber: [radius, height] of the gas's side, from the lip to the injector. The throat is about 0.24 m across (estimated from thrust and pressure)
const GAS = [[.645, 0], [.622, .19], [.588, .35], [.534, .59], [.488, .74], [.427, .9], [.351, 1.094], [.300, 1.21], [.258, 1.28], [.206, 1.36], [.168, 1.44], [.133, 1.51], [.12, 1.56], [.128, 1.60], [.152, 1.645], [.176, 1.69], [.186, 1.74], [.186, 1.905]];
const gasLine = (() => { const c = new THREE.SplineCurve(GAS.map(p => new THREE.Vector2(...p))).getPoints(110); c[c.length - 1].set(.186, 1.905); return c.map(p => [p.x, p.y]); })();
export const gasAt = y => { for (let i = 1; i < gasLine.length; i++) if (gasLine[i][1] >= y) { const [a, b] = [gasLine[i - 1], gasLine[i]]; return mix(a[0], b[0], cl((y - a[1]) / (b[1] - a[1] || 1))); } return .186; };
const wall = (y0, y1, d) => gasLine.filter((p, i) => (DT === 1 || i % (DT < .3 ? 9 : 5) === 0) && p[1] >= y0 && p[1] <= y1).map(([r, y]) => [r + d, y]);

// ---------- the pipes, as [x, y, z] along their middle. From the photos (two sides at a time), except where it says estimated
const mirror = l => l.map(([x, y, z]) => [x, y, -z]);
const RUN = {
  down: [[.515, 2.159, .334], [.44, 2.157, .445], [.358, 2.147, .548], [.277, 2.09, .604], [.223, 2.006, .608], [.184, 1.891, .594], [.153, 1.777, .561], [.121, 1.661, .527], [.097, 1.571, .475], [.07, 1.512, .411], [.045, 1.478, .325], [.015, 1.465, .25], [-.06, 1.464, .212], [-.13, 1.464, .18]],
  tap: [[.11, 2.483, .19], [.173, 2.482, .265], [.216, 2.47, .312], [.253, 2.425, .35], [.268, 2.36, .369], [.27, 2.25, .37]],
  toFuel: [[.27, 2.12, .37], [.279, 1.99, .374], [.284, 1.86, .348], [.314, 1.78, .297], [.382, 1.718, .213], [.445, 1.662, .115]],
  film: [[.293, 1.94, .124], [.292, 1.853, .128], [.283, 1.762, .15], [.262, 1.68, .20], [.225, 1.60, .262], [.16, 1.543, .285], [.07, 1.533, .272], [.0, 1.565, .25], [-.022, 1.62, .236], [-.024, 1.679, .218]],
  hot: [[.352, 1.185, .185], [.355, 1.23, .178], [.355, 1.40, .145], [.354, 1.474, .12], [.352, 1.53, .07], [.347, 1.582, .019], [.313, 1.622, -.035], [.28, 1.69, -.15], [.262, 1.78, -.29], [.27, 1.94, -.36], [.27, 2.12, -.37]],
  elbow: [[FX, 1.60, 0], [FX, 1.535, 0], [.506, 1.485, -.018], [.484, 1.440, -.085], [.427, 1.418, -.18], [.34, 1.408, -.28], [.24, 1.408, -.335], [.13, 1.435, -.36], [.05, 1.52, -.372], [.0, 1.66, -.355], [-.01, 1.80, -.305], [-.01, 1.86, -.25]],          // past the edge of the bell estimated: the photos lose it behind the engine
  back: [[-.115, 1.185, -.348], [-.128, 1.25, -.39], [-.132, 1.36, -.405], [-.11, 1.47, -.40], [-.055, 1.56, -.385], [.015, 1.60, -.37]]                                                                                                                       // its left edge from one photo, the rest estimated
};
// which liquid or gas each run carries. Colors as in Everyday Astronaut's animations of this kind of engine, which most people know: oxygen blue, methane red, the gas of the oxygen-rich preburner magenta, that of the fuel-rich one orange. Methane that has cooled the walls is a lighter red
export const COL = { lox: 0x3d9bff, gox: 0xe75cff, cold: 0xff4438, warm: 0xff9384, fuel: 0xffa01c, n2: 0xaeb9c4, fire: 0xfff0c8 };

// how much frost each part gets. a: on what is full of cold liquid already before the start, b: on what cold methane only runs through while it fires. A number or a function of the height
const ice = (a, b, ...g) => g.flat().map(q => { q.userData.ice = [a, b]; return q; });
function shells() {
  const b = { black: [], print: [], steel: [], cast: [], bolt: [], cap: [] }, p = (k, ...g) => b[k].push(...g), T = -.52;
  // bell, cone, throat, chamber
  p('black', ...ice(0, y => ss(1.2, 1.222, y) * (1 - ss(1.85, 1.885, y)), lathe([[.645, 0], [.665, 0], [.665, .012], ...wall(.03, 1.06, .02), [.376, 1.082], [.379, 1.09], [.366, 1.094], [.360, 1.105], [.357, 1.15], [.352, 1.16], [.330, 1.205], [.314, 1.222], [.279, 1.28], [.232, 1.355], [.223, 1.375], [.221, 1.42], [.20, 1.47], [.158, 1.515], [.146, 1.56], [.150, 1.595], [.163, 1.612], [.166, 1.618], [.182, 1.622], [.185, 1.64], [.196, 1.652], [.198, 1.70], [.207, 1.712], [.211, 1.74], [.215, 1.80], [.216, 1.83], [.262, 1.885], [.262, 1.93]], 0, 128)),
    ring(.366, .034, 1.185, 0, 110), ...ice(0, 1, ring(.226, .046, 1.464), ring(.250, .045, 1.858, 0, 96)), ring(.204, .029, 1.679));
  p('black', ...ice(0, 1, lathe([[.236, 1.41], [.262, 1.425], [.262, 1.445]]), taper(RUN.down.slice(2), u => mix(.0605, .044, ss(.86, 1, u)), 80), taper(RUN.elbow, u => mix(.103, .064, ss(.08, .36, u)), 90, 24)), ...ice(.35, 1, pipe(RUN.toFuel, .0175, 40, 10)), pipe(RUN.film, .0155, 60, 10), pipe(RUN.hot, .019, 70, 10), pipe(RUN.back, .029, 40, 12));
  for (const [q, d, r] of [[[.105, 1.464, .245], [.4, 0, 1], .011], [[-.055, 1.464, .265], [-.2, 0, 1], .011], [[-.05, 1.679, .226], [-.2, 0, 1], .011], [[.335, 1.185, .21], [.85, 0, .5], .011], [[.36, 1.185, .20], [1, 0, .4], .012]]) p('black', ...flange(q, d, r, .022, 6, r * .6, .002));
  // the plate that joins both powerheads and carries the fuel turbine's gas over to the main injector
  const P = new THREE.Shape(), R1 = .293, R2 = .221, th = Math.acos((R1 - R2) / FX); P.absarc(0, 0, R1, th, TAU - th, false); P.absarc(FX, 0, R2, -th, th, false); P.closePath();
  const slab = (y, h, k) => { const g = new THREE.ExtrudeGeometry(P, { depth: h, bevelEnabled: false, curveSegments: cut(60) }).rotateX(-Math.PI / 2); g.translate(-FX * .5, 0, 0).scale(k, 1, k).translate(FX * .5, y, 0); return g; };
  p('black', slab(1.930, .053, 1), slab(1.983, .007, .985), slab(1.990, .055, 1)); for (const y of [1.937, 2.035]) for (const a of [-.9, -.25, .35, -2.3, -2.9, 2.75]) p('black', box(.05, .014, .012, Math.sin(a) * R1, y, Math.cos(a) * R1, a)); for (const y of [1.937, 2.035]) for (const a of [.7, 1.57, 2.45]) p('black', box(.045, .014, .012, FX + Math.sin(a) * R2, y, Math.cos(a) * R2, a));
  // fuel powerhead below the plate: neck, two bulges (the lower one is the ring that brings oxygen to its preburner), barrel
  p('black', ...ice(0, y => ss(1.61, 1.64, y) * (1 - ss(1.675, 1.70, y)), lathe([[.19, 1.93], [.155, 1.925], [.128, 1.90], [.117, 1.875], [.118, 1.85], [.125, 1.828], [.125, 1.80], [.116, 1.775], [.113, 1.75], [.114, 1.715], [.122, 1.69], [.130, 1.668], [.130, 1.645], [.120, 1.617], [.109, 1.605], [.105, 1.60], [.103, 1.585]].reverse(), FX)), rod([.50, 1.40, -.03], [.505, 1.372, -.012], .026, 20));
  // fuel pump above it: scroll, flared housing, lid with the common umbilical
  p('print', ...ice(y => ss(2.08, 2.15, y), 0, ring(.128, .068, 2.150, FX, 60), lathe([[.17, 2.075], [.155, 2.10], [.12, 2.12], [.135, 2.2], [.132, 2.225], [.135, 2.255], [.148, 2.29], [.162, 2.315], [.162, 2.35], [.09, 2.355]], FX), pipe([[FX + .13, 2.150, -.03], [FX + .148, 2.152, .06], [FX + .125, 2.156, .17], [FX + .068, 2.158, .26], [.525, 2.159, .318]], .064, 30, 18)));
  p('steel', ...ice(.8, 0, lathe([[.166, 2.35], [.168, 2.364], [.082, 2.368], [.081, 2.45], [.074, 2.45], [.074, 2.36]], FX)), new THREE.CylinderGeometry(.048, .048, .02, 28).translate(.40, 2.37, .135), rod([FX + .12, 2.25, .06], [FX + .185, 2.25, .09], .022, 16));
  p('bolt', ...bolts(26, .195, 2.045, .028, .009, FX, 0, a => Math.sin(a) < -.8)); { const d = [-.56, 0, .83]; p('steel', ...flange([.513, 2.159, .337], d, .083, .03, 24), rod([.548, 2.159, .285], [.52, 2.159, .327], .074, 30)); p('bolt', ...flange([.482, 2.159, .383], d, .083, .022, 24)); p('black', ...ice(0, 1, pipe(RUN.down.slice(0, 4), .0605, 20, 20))); }
  // oxygen powerhead: flange with the lugs of the steering actuators, the printed housing with its ports, the square mounting plate, the inlet
  p('cast', lathe([[.285, 2.045], [.285, 2.056], [.225, 2.06], [.222, 2.098], [.205, 2.102], [.196, 2.17], [.186, 2.198], [.176, 2.202], [.173, 2.235], [.165, 2.24]])); p('steel', ...ice(.7, 0, loft([[2.57, .193, 4.4], [2.62, .193, 4.4]], T)));
  p('bolt', ...bolts(38, .256, 2.056, .026, .0155), ...bolts(38, .256, 2.070, .030, .0125), ...bolts(16, .152, 2.64, .068, .0095, 0, .12)); p('print', ...ice(y => .55 + .45 * ss(2.24, 2.36, y), 0, loft([[2.226, .160, 2], [2.236, .172, 2], [2.262, .172, 2], [2.285, .168, 2], [2.30, .164, 2], [2.325, .172, 2], [2.37, .178, 2.1], [2.405, .190, 2.4], [2.43, .186, 2.6], [2.48, .183, 3.2], [2.53, .188, 3.8], [2.57, .191, 4.4]], T, 84), loft([[2.62, .19, 4.4], [2.62, .216, 3.8], [2.64, .216, 3.8], [2.64, .10, 2]], T), lathe([[.112, 2.64], [.108, 2.69], [.128, 2.722], [.137, 2.735], [.137, 2.80], [.121, 2.802]])));
  p('steel', ...ice(.8, 0, lathe([[.121, 2.80], [.1225, 2.802], [.1225, 2.862], [.112, 2.882], [.110, 2.886]]))); p('cap', lathe([[.110, 2.886], [.110, 2.953], [.098, 2.953], [.098, 2.80]]));
  for (const a of [-1.36, -.82, -.09, 1.4, 1.85, 3.23, 3.96, 4.5]) { const d = [Math.sin(a), 0, Math.cos(a)], q = r => [d[0] * r, 2.488, d[2] * r]; p('print', ...ice(.9, 0, rod(q(.15), q(.246), .042, 28, .038))); { const [f, ...n] = flange(q(.248), d, .0375, .010, 9, .029, .0048); p('print', f, rod(q(.25), q(.264), .017, 12, .012)); p('bolt', ...n); } }
  for (const s of [1, -1]) { const az = s > 0 ? -.96 : Math.PI + .96, c = Math.cos(az), n = Math.sin(az); for (const o of [-.03, .03]) { const at = r => [n * r + c * o, 2.158, c * r - n * o], q = az + Math.PI / 2; p('steel', box(.075, .064, .016, ...at(.205), q), rod(at(.243).map((v, i) => v + [c, 0, -n][i] * -.008), at(.243).map((v, i) => v + [c, 0, -n][i] * .008), .034, 28)); p('cap', rod(at(.243).map((v, i) => v + [c, 0, -n][i] * -.0095), at(.243).map((v, i) => v + [c, 0, -n][i] * .0095), .016, 20)); }
    // the two valves: oxygen for the fuel preburner in front, hot methane for the oxygen preburner behind (seen from the side only), with the blocks of small valves beside them
    const Z = v => [v[0], v[1], v[2] * s], m = s > 0 ? RUN.tap : mirror(RUN.tap); p('steel', ...ice(s > 0 ? 1 : 0, 0, pipe(m, .0165, 40, 14)), ...ice(s > 0 ? .8 : 0, 0, ...flange(Z([.118, 2.483, .2]), [.62, 0, .78 * s], .034, .016, 10, .026, .004), rod(Z([.285, 2.17, .325]), Z([.222, 2.173, .405]), .044, 32), ...flange(Z([.215, 2.173, .414]), [-.62, 0, .78 * s], .05, .016, 11, .0405, .0062), rod(Z([.27, 2.262, .37]), Z([.27, 2.08, .37]), .032, 28), ...flange(Z([.27, 2.262, .37]), [0, 1, 0], .042, .014, 10, .034, .005), rod(Z([.27, 2.08, .37]), Z([.274, 2.045, .37]), .026, 24)));
    const ry = .38 * s, u = (x, y, z) => { const c1 = Math.cos(ry), s1 = Math.sin(ry); return [.125 + x * c1 + z * s * s1, y, .315 * s - x * s1 + z * s * c1]; }; const B = (w, h, d, x, y, z) => p('steel', ...ice(s > 0 ? .5 : .35, 0, new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(...u(x, y, z)))); const N = (x, y, z, up, q = .0065, l = .008) => p('bolt', rod(u(x, y, z), up ? u(x, y + l, z) : u(x, y, z + l), q, 12), rod(u(x, y, z), up ? u(x, y + l * 1.5, z) : u(x, y, z + l * 1.5), q * .55, 6));
      B(.168, .021, .098, .002, 2.247, -.012); B(.105, .010, .07, -.02, 2.262, -.014); B(.150, .019, .086, .006, 2.223, -.010); B(.128, .010, .076, .008, 2.207, -.010); B(.126, .058, .058, .010, 2.176, -.016); B(.034, .075, .070, -.076, 2.165, -.012); B(.030, .040, .074, -.079, 2.220, -.012); B(.150, .012, .064, .004, 2.143, -.016);
      for (const x of [-.076, -.045, -.012, .022, .052, .078]) N(x, 2.2575, .027, 1); for (const x of [-.055, -.02, .015]) N(x, 2.267, .012, 1, .005, .006); for (const y of [2.140, 2.165, 2.190]) for (const x of [-.086, -.067]) N(x, y, .023, 0, .005, .006);
      for (const x of [-.031, .021]) { B(.040, .040, .020, x, 2.180, .020); B(.012, .050, .014, x + .026, 2.180, .020); N(x, 2.190, .030, 0, .009, .008); N(x - .012, 2.171, .030, 0, .005, .006); p('steel', rod(u(x, 2.160, .022), u(x + .002, 2.146, .030), .020, 4), rod(u(x + .002, 2.146, .030), u(x + .005, 2.112, .043), .0165, 24), rod(u(x + .005, 2.114, .0425), u(x + .0065, 2.098, .0485), .0195, 28)); p('cap', rod(u(x + .0065, 2.0985, .0483), u(x + .007, 2.094, .050), .0165, 24)); }
      B(.072, .062, .07, -.045, 2.335, -.045); B(.026, .064, .072, -.066, 2.335, -.043); for (const y of [2.314, 2.335, 2.356]) N(-.066, y, -.007, 0, .008, .008); for (const x of [-.04, -.02]) p('cap', rod(u(x, 2.335, -.011), u(x, 2.335, -.0095), .003, 10)); }
  if (DT === 1) for (const k in b) for (const g of b[k]) { const [q, w] = g.userData.ice || [0, 0], P = g.attributes.position, a = new Float32Array(P.count * 2), f = (h, y) => h.call ? h(y) : h; for (let i = 0; i < P.count; i++) a.set([f(q, P.getY(i)), f(w, P.getY(i))], i * 2); g.setAttribute('aI', new THREE.BufferAttribute(a, 2)); }
  return b;
}

// ---------- what turns, and the fixed parts it turns between
const blade = (N, f, x = 0) => { const pos = []; for (let i = 0; i < N; i++) for (const [a, b, c] of f(i / N * TAU)) for (const v of [a, b, c]) pos.push(...v); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return x ? g.translate(x, 0, 0) : g; };
const cyl = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
const strip = (n, f) => { const t = []; for (let i = 0; i < n; i++) { const [a, b] = f(i / n), [c, d] = f((i + 1) / n); t.push([a, b, c], [b, d, c]); } return t; };
const screw = (r0, r1, y0, y1, turn, N) => blade(N, a => strip(16, t => { const h = a + t * turn, y = mix(y0, y1, t); return [cyl(r0, h, y), cyl(r1 * mix(.86, 1, Math.min(1, t * 3)), h, y)]; }));
const impeller = (r0, r1, y, h, N, s) => [lathe([[r0, y + h], [r0 * 1.15, y + h * .55], [r1 * .7, y + h * .12], [r1, y], [r1, y - .008], [r0, y - .012]], 0, 48), blade(N, a => strip(10, t => { const r = mix(r0 * 1.05, r1, t), g = a + s * 1.25 * t * t, top = mix(h, h * .30, Math.sqrt(t)); return [cyl(r, g, y + h * .5 * (1 - t) ** 2), cyl(r, g, y + top)]; }))];
const turbine = (r0, r1, y, N, s, lean = .5) => [new THREE.CylinderGeometry(r0, r0, .026, 48).translate(0, y, 0), blade(N, a => strip(5, t => { const g = a + s * lean * .24 * Math.sin(t * 2.6) * .13 / r1, y1 = y + .013 - t * .026; return [cyl(r0, g, y1), cyl(r1, g, y1)]; }))];
const vanes = (r0, r1, y, N, s, x) => blade(N, a => strip(4, t => { const g = a - s * .10 * t * .13 / r1, y1 = y + .009 - t * .018; return [cyl(r0, g, y1), cyl(r1, g, y1)]; }), x);
function rotors() {
  const o = plain([rod([0, 2.70, 0], [0, 2.17, 0], .020, 20), lathe([[0, 2.78], [.010, 2.77], [.022, 2.72], [.024, 2.66]], 0, 32), screw(.02, .092, 2.755, 2.675, 4.6, 3), ...impeller(.034, .128, 2.60, .055, 9, 1), ...impeller(.034, .122, 2.485, .05, 9, 1), ...turbine(.098, .140, 2.262, 46, 1), ...turbine(.098, .142, 2.205, 46, -1)]);
  const f = plain([rod([0, 2.30, 0], [0, 1.84, 0], .017, 20), lathe([[0, 2.365], [.009, 2.355], [.019, 2.32], [.02, 2.28]], 0, 32), screw(.017, .070, 2.345, 2.285, 4.6, 3), ...impeller(.028, .106, 2.225, .045, 9, -1), ...impeller(.028, .118, 2.130, .045, 9, -1), ...turbine(.062, .098, 1.905, 40, -1), ...turbine(.062, .098, 1.855, 40, 1)]);
  const still = plain([vanes(.098, .146, 2.234, 40, 1, 0), vanes(.062, .10, 1.880, 34, -1, FX), lathe([[.0, 2.075], [.02, 2.082], [.055, 2.115], [.085, 2.155], [.096, 2.185]], 0, 48), lathe([[.03, 2.44], [.09, 2.44], [.098, 2.42], [.098, 2.285], [.03, 2.28]], 0, 48), lathe([[.03, 2.54], [.10, 2.545], [.135, 2.55]], 0, 48), lathe([[.025, 2.175], [.11, 2.18]], FX, 40), lathe([[.026, 2.085], [.058, 2.08], [.06, 1.925], [.026, 1.92]], FX, 40), new THREE.RingGeometry(.0, .186, 60, 1).rotateX(-Math.PI / 2).translate(0, 2.045, 0)]);
  const tubes = plain([...posts().map(([x, z]) => new THREE.CylinderGeometry(.0072, .0072, .135, 7, 1, true).translate(x, 1.978, z)), ...posts(FX, .082, .021).map(([x, z]) => new THREE.CylinderGeometry(.0058, .0058, .055, 6, 1, true).translate(x, 1.668, z))]);
  return { o, f, still, tubes };
}
// the injector's tubes in rings round the middle. How many there really are is not known
const posts = (x = 0, R = .172, d = .0285) => { const l = []; for (let r = d * .6; r <= R; r += d) { const n = Math.max(3, Math.round(TAU * r / d)); for (let i = 0; i < n; i++) l.push([x + Math.sin((i + r * 40) / n * TAU) * r, Math.cos((i + r * 40) / n * TAU) * r]); } return l; };

// ---------- what flows. Every stretch has a number; how far it has filled, how fast it runs and how strong it shows come from there
const ROUTE = ['loxIn', 'loxBurn', 'gox', 'loxTap', 'chIn', 'down', 'up', 'bell', 'back', 'head', 'fuel', 'film', 'hot', 'n2o', 'n2f', 'top'], id = k => ROUTE.indexOf(k);
// [after which stretch it starts, speed on screen in m/s at full thrust]
const LINK = { loxIn: [null, .55], loxBurn: ['loxIn', .6], gox: ['loxBurn', 1.1], loxTap: ['loxIn', .9], chIn: [null, .55], down: ['chIn', .9], up: ['down', .75], bell: ['down', .95], back: ['bell', 1.1], top: ['up', .8], head: ['back', 1.1], fuel: ['head', 1.3], film: ['fuel', 1.2], hot: ['bell', 1.1], n2o: [null, 1.2], n2f: [null, 1.2] };
function streams() {
  const list = [[], []], long = {};          // [spaces one looks into, pipes that hide what is behind them]
  const add = (g, k, s0, s, v, c, h, al, n = 0) => { const N = g.attributes.position.count, a = new Float32Array(N * 4), l = new Float32Array(N * 2), A = new Float32Array(N * 3), B = new Float32Array(N * 3), c1 = new THREE.Color(c), c2 = new THREE.Color(h); let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, s(i)); for (let i = 0; i < N; i++) { a.set([s0 + s(i), v(i), id(k), n], i * 4); l.set([n ? m * 2 : m, al], i * 2); A.set([c1.r, c1.g, c1.b], i * 3); B.set([c2.r, c2.g, c2.b], i * 3); } for (const q of ['uv']) g.deleteAttribute(q); g.setAttribute('aS', new THREE.BufferAttribute(a, 4)); g.setAttribute('aL', new THREE.BufferAttribute(l, 2)); g.setAttribute('aC', new THREE.BufferAttribute(A, 3)); g.setAttribute('aH', new THREE.BufferAttribute(B, 3)); list[al > .5 && !n ? 1 : 0].push(g.index ? g.toNonIndexed() : g); const e = s0 + (n ? m * 2 : m); long[k] = Math.max(long[k] || 0, e); return e; };
  const line = (k, p, r, c, h = c, s0 = 0, al = .95, n = 60, m = 12) => { const q = curve(p), L = q.getLength(), g = typeof r === 'function' ? taper(p, r, n, m) : new THREE.TubeGeometry(q, n, r, m, false), uv = g.attributes.uv.clone(), w = Math.max(3, Math.round((r.call ? r(0) : r) * 160)); return add(g, k, s0, i => uv.getX(i) * L, i => uv.getY(i) * w, c, h, al); };
  const turn = (k, p, c, h = c, s0 = 0, al = .3, x = 0, n = 0, twist = 0, w = 26) => { const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const g = lathe(p, x, 96), uv = g.attributes.uv.clone(), M = p.length - 1; return add(g, k, s0, i => d[Math.round(uv.getY(i) * M)], i => uv.getX(i) * (n || w) + twist * d[Math.round(uv.getY(i) * M)], c, h, al, n); };
  const halves = (k, R, r, y, a, c, h, s0, al = .95) => Math.max(...[1, -1].map(s => line(k, arc(R, y, a, a + s * Math.PI * .995), r, c, h, s0, al, 40)));
  const C = COL; let e;
  // oxygen: down the inlet, through both wheels of the pump, most of it into its own preburner, the hot gas through the turbine and the tubes of the main injector
  e = turn('loxIn', [[.094, 2.95], [.094, 2.76], [.092, 2.70], [.10, 2.665], [.137, 2.63], [.150, 2.60], [.150, 2.575], [.135, 2.555], [.06, 2.535], [.055, 2.52], [.10, 2.51], [.135, 2.49], [.146, 2.47]], C.lox, C.lox, 0, .24, 0, 0, 9);
  turn('loxBurn', [[.146, 2.47], [.146, 2.435], [.140, 2.415]], C.lox, C.lox, 0, .55);
  e = turn('gox', [[.141, 2.418], [.146, 2.38], [.146, 2.29], [.145, 2.18], [.15, 2.13], [.165, 2.09], [.178, 2.05]], C.gox, C.gox, 0, .26, 0, 0, 3); for (const [x, z] of posts()) line('gox', [[x, 2.046, z], [x, 1.98, z], [x, 1.905, z]], .0058, C.gox, C.gox, e, .95, 3, 5);
  // a little of it goes to the fuel preburner
  e = line('loxTap', [...RUN.tap, [.27, 2.17, .37], ...RUN.toFuel], .0135, C.lox, C.lox, 0, .95, 110); { let m = e; for (const s of [1, -1]) m = Math.max(m, line('loxTap', arc(.104, 1.656, -.45, -.45 + s * 3.13, FX), .017, C.lox, C.lox, e, .9, 40)); for (const [x, z] of posts(FX, .082, .021)) line('loxTap', [[x, 1.646, z], [x, 1.67, z], [x, 1.696, z]], .0045, C.lox, C.lox, m, .95, 2, 5); }
  // methane: down the inlet, two wheels, the big pipe down to the throat; there it parts. One half cools the chamber upwards, the other runs down the bell and back up in the channels between
  e = turn('chIn', [[.071, 2.445], [.071, 2.33], [.078, 2.30], [.115, 2.265], [.124, 2.235], [.122, 2.215], [.105, 2.20], [.045, 2.185], [.045, 2.172], [.09, 2.165], [.125, 2.14]], C.cold, C.cold, 0, .24, FX, 0, -9); e = Math.max(...[1, -1].map(s => line('chIn', arc(.14, 2.15, -1.2, -1.2 + s * 2.9, FX), .045, C.cold, C.cold, e, .75, 30)));
  line('down', RUN.down, u => mix(.052, .036, ss(.86, 1, u)), C.cold, C.cold, 0, .95, 120, 18); halves('down', .226, .038, 1.464, 0, C.cold, C.cold, long.down); const D = .0125;
  turn('up', wall(1.47, 1.845, D), C.cold, C.warm, 0, .45, 0, 64); long.up /= 2; halves('top', .250, .037, 1.858, 0, C.warm, C.warm, 0);
  turn('bell', wall(.012, 1.45, D).reverse(), C.cold, C.warm, 0, .42, 0, 144);
  halves('back', .366, .027, 1.185, .4, C.warm, C.warm, 0); line('back', RUN.back, .026, C.warm, C.warm, 1.1); line('head', [...RUN.elbow].reverse(), .056, C.warm, C.warm, 0, .95, 90, 16);
  // hot methane for the oxygen preburner, through the valve at the back
  e = line('hot', [...RUN.hot, [.27, 2.20, -.37], ...mirror(RUN.tap).reverse()], .0145, C.warm, C.warm, 0, .95, 110); for (const s of [1, -1]) line('hot', arc(.158, 2.445, Math.PI - .5, Math.PI - .5 + s * 3.13), .013, C.warm, C.warm, e, .9, 40);
  // the fuel preburner's gas: up through its turbine, across the plate, in between the tubes of the main injector
  e = turn('fuel', [[.092, 1.70], [.10, 1.74], [.10, 1.90], [.102, 1.94], [.15, 1.985]], C.warm, C.fuel, 0, .26, FX, 0, -3); for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU, s = Math.sin(a), c = Math.cos(a), y = 1.965 + .045 * (i % 2), f = Math.abs(a - Math.PI) / Math.PI /* how far round it has to go: 0 = on the side of the pump */; line('fuel', [[FX + Math.sin(a + 1.57) * .12, y, Math.cos(a + 1.57) * .12 * 1.0], [FX - .16, y, c * .15], [mix(.26, .16, Math.abs(c)), y, c * .215], [s * .235 * (s < 0 ? 1 : .95), y, c * .235], [s * .17, y - .02, c * .17], [s * .10, 1.95, c * .10], [s * .09, 1.91, c * .09]], .0125, C.fuel, C.fuel, e, .7, 46, 8); }
  line('film', RUN.film, .012, C.fuel, C.fuel, 0, .95, 80); halves('film', .204, .022, 1.679, -.1, C.fuel, C.fuel, long.film); turn('film', wall(1.44, 1.66, -.004).reverse(), C.fuel, C.fuel, long.film, .30, 0, 0, 0, 60);
  // nitrogen from the umbilical that starts the turbines: led inside the castings, so its way is estimated
  line('n2o', [[.40, 2.34, .13], [.33, 2.29, .10], [.25, 2.28, .06], [.16, 2.27, .02]], .010, C.n2, C.n2, 0, .95, 30, 8); turn('n2o', [[.146, 2.29], [.146, 2.17], [.17, 2.07]], C.n2, C.n2, long.n2o, .4, 0, 0, 5); line('n2f', [[.40, 2.34, .13], [.40, 2.2, .10], [.40, 2.0, .06], [.41, 1.84, .02]], .010, C.n2, C.n2, 0, .95, 30, 8); turn('n2f', [[.10, 1.83], [.10, 1.92], [.15, 1.98]], C.n2, C.n2, long.n2f, .4, FX, 0, 5);
  return { geo: list.map(l => mergeGeometries(l)), long: ROUTE.map(k => long[k]) };
}

// ---------- how it is drawn
// the outside in one piece with its colors in the corners, for the many on the booster. dt: 0.3 = seen from close by, 0.15 = from further off, without bolts
export const PAINT = { black: 0x1b1d21, print: 0x252425, steel: 0xa9a59f, cast: 0x6a625b, bolt: 0x6f675c, cap: 0x5a4a46 };
export function outside(dt) {
  DT = dt; const S = shells(), bell = lathe(wall(0, 1.905, 0).concat([[.186, 1.905], [0, 1.905]]), 0, 100), l = []; DT = 1;
  for (const k in S) { if (dt < .3 && k === 'bolt') continue; const g = plain(S[k]); g.deleteAttribute('uv'); const c = new THREE.Color(PAINT[k]), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); l.push(g); }
  { const p = bell.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const y = p.getY(i); a.fill(y > 1.45 ? .02 : 1 - .75 * cl((y - .8) / .65), i * 3, i * 3 + 3); } bell.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return { out: mergeGeometries(l), inn: bell };
}

const LOGV = '#define NOBEND\n#include <common>\n#include <logdepthbuf_pars_vertex>\n', LOGF = '#include <common>\n#include <logdepthbuf_pars_fragment>\n', OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', PLACE = 'vec4 mvPosition=modelViewMatrix*vec4(position,1.); vE=-mvPosition.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*mvPosition;\n#include <logdepthbuf_vertex>\n';
const NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);} ';

export function createRaptor3({ env = null } = {}) {
  const group = new THREE.Group(), std = (c, metal, rough, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough, ...o }); m.defines = { ...m.defines, NOBEND: '' }; if (env) m.envMap = env; return m; };
  const mats = { black: std(PAINT.black, .35, .46, { side: THREE.DoubleSide }), print: std(PAINT.print, .4, .7, { side: THREE.DoubleSide }), steel: std(PAINT.steel, .92, .27, { side: THREE.DoubleSide }), cast: std(PAINT.cast, .8, .46, { side: THREE.DoubleSide }), bolt: std(PAINT.bolt, 1, .32), cap: std(PAINT.cap, .8, .42, { side: THREE.DoubleSide }), inner: std(0xffffff, .85, .34, { map: channels(['#8d8a88', '#77706b', '#4e4642']), side: THREE.BackSide }), rotor: std(0xd7dbe2, .55, .34, { side: THREE.DoubleSide }), still: std(0x7f8894, .5, .5, { side: THREE.DoubleSide }), valve: std(0xe6e6ea, .2, .4) };
  // frost: white, rough and in patches, over whatever the part is made of. frost.x = on what stands full of cold liquid, .y = on what the methane has cooled
  const frost = { value: new THREE.Vector2(1, 0) }; for (const k of ['black', 'print', 'steel', 'cast', 'bolt', 'cap']) mats[k].onBeforeCompile = function (s) { THREE.Material.prototype.onBeforeCompile.call(this, s); s.uniforms.frost = frost; s.vertexShader = 'attribute vec2 aI; varying vec2 vI; varying vec3 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vI=aI; vF=position;'); s.fragmentShader = 'uniform vec2 frost; varying vec2 vI; varying vec3 vF;\n' + NOISE + 'float n3(vec3 p){ return (ns(p.xy+p.z*.7)+ns(p.zy*1.1+p.x*.6+7.))*.5; }\n' + s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
    { float a=max(vI.x*frost.x,vI.y*frost.y); if(a>.01){ float n=n3(vF*22.)*.6+n3(vF*75.)*.4, c=smoothstep(0.,.34,a*1.25-n*1.05+.02), g=n3(vF*330.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.74,.78)*(.80+.20*n+.16*g),c*(.80+.2*a)); roughnessFactor=mix(roughnessFactor,.96,c); metalnessFactor*=1.-c; } }`); };
  const U = { t: { value: 0 }, ph: { value: new Float32Array(16) }, lv: { value: new Float32Array(16) }, fr: { value: new Float32Array(16) }, x: { value: 0 }, k: { value: 0 }, pb: { value: new THREE.Vector2() }, wall: { value: new Float32Array(40).map((_, i) => gasAt(i / 39 * 1.905)) } };
  const ghost = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: LOGV + 'varying vec3 vE,vN; void main(){ ' + PLACE + '}', fragmentShader: LOGF + 'uniform float x; varying vec3 vE,vN; void main(){\n#include <logdepthbuf_fragment>\n float f=1.-abs(dot(normalize(vN),normalize(vE))), r=pow(f,3.2); gl_FragColor=vec4(mix(vec3(.10,.16,.24),vec3(.72,.86,1.),r),(.035+.34*r)*x);' + OUT + '}' });
  const shell = new THREE.Group(), glass = new THREE.Group(), inside = new THREE.Group(), S = shells(); group.add(shell, glass, inside);
  for (const k in S) { const g = plain(S[k]), m = new THREE.Mesh(g, mats[k]); m.castShadow = m.receiveShadow = true; shell.add(m); if (k !== 'bolt') { const q = new THREE.Mesh(g, ghost); q.renderOrder = 6; glass.add(q); } }
  shell.add(new THREE.Mesh(new THREE.LatheGeometry(gasLine.map(p => new THREE.Vector2(...p)), 128), mats.inner)); { const c = document.createElement('canvas'); c.width = 128; c.height = 192; const q = c.getContext('2d'); q.fillStyle = '#e9e9e7'; q.fillRect(48, 14, 34, 150); q.fillRect(18, 14, 34, 24); q.fillRect(18, 150, 92, 26); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const r0 = gasAt(.80) + .024, r1 = gasAt(.98) + .024, a = .20, m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, .185, 10, 1, true, .09 - a / 2 - .02, a), std(0xffffff, 0, .6, { map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.y = .893; shell.add(m); }
  const R = rotors(), oP = new THREE.Mesh(R.o, mats.rotor), fP = new THREE.Mesh(R.f, mats.rotor), st = new THREE.Mesh(R.still, mats.still); fP.position.x = FX; const tb = new THREE.Mesh(R.tubes, ghost); tb.renderOrder = 6; inside.add(oP, fP, st, tb);
  // valves: white while closed, green when open
  const gate = [[.27, 2.17, .37], [.27, 2.17, -.37], [.44, 2.157, .445]].map((p, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(i < 2 ? .021 : .054, i < 2 ? .021 : .054, .007, 28), mats.valve.clone()), h = new THREE.Group(); h.position.set(...p); if (i === 2) h.quaternion.setFromUnitVectors(UP, V(-.56, 0, .83)); h.add(m); inside.add(h); return m; });
  const Q = streams(); for (const solid of [1, 0]) { const flow = new THREE.Mesh(Q.geo[solid], new THREE.ShaderMaterial({ uniforms: U, transparent: true, side: solid ? THREE.FrontSide : THREE.DoubleSide, depthWrite: !!solid, vertexShader: LOGV + 'attribute vec4 aS; attribute vec2 aL; attribute vec3 aC,aH; uniform float ph[16],lv[16],fr[16]; varying vec4 vS; varying vec2 vL; varying vec3 vC,vH,vE,vN,vW; void main(){ vS=aS; vL=aL; vC=aC; vH=aH; int i=int(aS.z+.5); vW=vec3(ph[i],lv[i],fr[i]); ' + PLACE + '}',
    fragmentShader: LOGF + NOISE + `uniform float x; varying vec4 vS; varying vec2 vL; varying vec3 vC,vH,vE,vN,vW; void main(){
      #include <logdepthbuf_fragment>
      float s=vS.x, v=vS.y, a=vL.y, edge=1.; vec3 c;
      if(vS.w>.5){ float q=fract(v), i=floor(v), back=mod(i,2.); if(vL.x>1.5) s=mix(s,vL.x-s,back); else s*=1.; float w=max(fwidth(v),1e-4); edge=mix(smoothstep(.10,.10+w,q)*smoothstep(.90,.90-w,q),.8,clamp(w*1.6-.4,0.,1.)); c=mix(vC,vH,clamp(s/(vL.x>1.5?vL.x:vL.x*.5),0.,1.)); v=i*7.; } else c=vH==vC?vC:mix(vC,vH,clamp(s/vL.x,0.,1.));
      if(s>vW.z||vW.y<.01) discard;
      float d=s*9.-vW.x*9., k=0.; for(int j=0;j<2;j++){ float f=j==0?1.:1.9; vec2 g=vec2(d*f*.55,v*f+float(j)*3.7); float col=floor(g.y), off=h1(vec2(col,3.+float(j))); g.x+=off*17.; float cell=floor(g.x), r=h1(vec2(cell,col+float(j)*31.)); vec2 u=vec2(fract(g.x),fract(g.y))-.5; if(vS.w>.5) u.y=0.; k+=step(.42,r)*smoothstep(.46,.05,abs(u.x))*smoothstep(.34,.10,abs(u.y))*(.6+.4*r); }
      float rim=pow(1.-abs(dot(normalize(vN),normalize(vE))),2.), body=.62+.2*ns(vec2(d*.8,v*.7));
      vec3 o=c*c*body*1.35+c*rim*.55+mix(c,vec3(1.),vS.w>.5?.10:.5)*k*(vS.w>.5?.5:.75); gl_FragColor=vec4(o,clamp(a+k*.45*(1.-a)+rim*.25*(1.-a),0.,1.)*edge*vW.y*x);` + OUT + '}' })); flow.renderOrder = solid ? 3 : 4; flow.frustumCulled = false; inside.add(flow); }
  // The fire: a walk along the line of sight through chamber and bell, so that it has depth from every side. Under each tube of the injector a flame of its own (oxygen-rich inside, fuel-rich outside); within a hand's breadth they have run together. White and dense up to the throat, thinner and cooler with every centimetre of bell, with the cooler film along the wall
  // the X-ray darkens what stands behind the engine, or nobody could tell the flow from the site
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { x: U.x }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform float x; void main(){ gl_FragColor=vec4(.012,.018,.028,.74*x); }' })); veil.frustumCulled = false; veil.renderOrder = 2; inside.add(veil);
  const fireG = new THREE.Mesh(new THREE.LatheGeometry([[0, .002], [.64, .002], ...gasLine.filter(p => p[1] > .01).map(([r, y]) => [r - .003, y]), [0, 1.904]].map(p => new THREE.Vector2(...p)), 72), new THREE.ShaderMaterial({ uniforms: { ...U, x: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: LOGV + 'varying vec3 vP,vC; void main(){ vP=position; vC=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: LOGF + NOISE + `uniform float t,k,x,wall[40]; varying vec3 vP,vC; float W(float y){ float f=clamp(y/1.905,0.,1.)*39.; int i=int(min(f,38.)); return mix(wall[i],wall[i+1],f-float(i)); }
    void main(){ if(k<.01||x<.01) discard;
      #include <logdepthbuf_fragment>
      vec3 d=normalize(vP-vC), p=vP; float T=1., j=h1(gl_FragCoord.xy*.37+fract(t)*3.); vec3 col=vec3(0.); bool in1=false;
      for(int i=0;i<44;i++){ float R=W(p.y), H=max(.010,R*.085)*(i==0?j+.05:1.); p+=d*H; if(p.y<0.||p.y>1.905) break; R=W(p.y); float l=length(p.xz), r=l/R; if(r>1.){ if(in1) break; else continue; } in1=true;
        float dn=1.905-p.y, an=atan(p.z,p.x), den; bool up=p.y>1.56; float z=ns(vec2(an*2.5+l*9.,p.y*(up?16.:5.)+t*(up?5.:11.)))*.6+ns(vec2(an*7.-l*21.,p.y*(up?38.:9.)+t*(up?9.:19.)))*.4; vec3 c;
        if(up){ float m=smoothstep(.02,.22,dn+.14*(z-.5)); vec2 q=fract(p.xz/.0285)-.5; float jet=smoothstep(.42,.1,length(q)); vec3 raw=mix(vec3(1.,.30,.05),vec3(.62,.30,1.),jet)*(.35+.9*z); c=mix(raw,mix(vec3(1.,.55,.20),vec3(1.,.93,.80),smoothstep(.35,.7,z)),m); den=mix(7.,8.5,m)*(.35+1.3*z*z); }
        else { float e=(.0144)/(R*R); c=mix(vec3(.80,.26,.34),vec3(1.,.86,.66),clamp(pow(e,.40)*1.05+.5*(z-.5),0.,1.)); den=6.*pow(e,.75)*(.25+1.6*z*z)+.07; c*=.8; }
        float film=smoothstep(.86,.99,r)*smoothstep(1.72,1.60,p.y)*smoothstep(.3,1.3,p.y); c=mix(c,vec3(1.,.28,.05),film*.9);
        float o=1.-exp(-den*H*k); col+=c*o*T*(.45+.55*k); T*=1.-o; if(T<.03) break; }
      gl_FragColor=vec4(col,(1.-T)); ` + OUT + ' gl_FragColor*=x; }' })); fireG.renderOrder = 5; group.add(fireG); // also seen from below without the X-ray

  // the two preburners: only about 700 and 800 degrees above absolute zero, so they glow dully next to the main chamber
  const pbm = (c, w, dir) => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: LOGV + 'varying vec3 vE,vN; varying vec2 vU; void main(){ vU=uv; ' + PLACE + '}', fragmentShader: LOGF + NOISE + `uniform float t,x; uniform vec2 pb; varying vec3 vE,vN; varying vec2 vU; void main(){\n#include <logdepthbuf_fragment>\n float K=pb.${w}; if(K<.01) discard; float a=vU.x*6.2832, y=${dir > 0 ? 'vU.y' : '1.-vU.y'}, z=ns(vec2(cos(a)*5.+sin(a)*3.,y*3.-t*5.))*.55+ns(vec2(a*6.,y*7.-t*9.))*.45, e=smoothstep(y*.7+.12,y*.7+.55,z+.35*(1.-y))*(1.-y*.8); gl_FragColor=vec4(mix(${c},vec3(1.,.92,.75),e*e*.45)*e*.2*K*x,1.);` + OUT + '}' });
  for (const [r, a, b, X, c, w, dir] of [[.118, 2.29, 2.42, 0, 'vec3(.80,.45,1.)', 'x', -1], [.137, 2.29, 2.42, 0, 'vec3(.80,.45,1.)', 'x', -1], [.045, 1.70, 1.84, FX, 'vec3(1.,.50,.15)', 'y', 1], [.082, 1.70, 1.84, FX, 'vec3(1.,.50,.15)', 'y', 1]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, b - a, 40, 1, true).translate(X, (a + b) / 2, 0), pbm(c, w, dir)); m.renderOrder = 5; inside.add(m); }

  // ---------- running it. The order of the start is that of the diagram and of other engines of this kind; the times are estimates (from the word to full thrust about 2.4 s)
  const state = { on: false, thrust: 0, flow: 0, lox: 0, ch4: 0, pc: 0, rpmO: 0, rpmF: 0, t: 0, phase: 'ready', level: 0, preO: 0, preF: 0, valve: [0, 0, 0] }, bk = bank(1), jets = createJets({ parent: group, at: [[0, .001, 0, 1]], wrap: m => { m.defines = { ...m.defines, NOBEND: '' }; return m; }, bells: [] }); jets.hide();
  const eng = { group, state, MOUNT, LOX, CH4, throttle: 1, xray: false, rate: 1, room: 60, time: 0 }; let going = false, stopT = 99, was = 0, sO = 0, sF = 0, X = 0; const fill = Object.fromEntries(ROUTE.map(k => [k, 0])), lvl = Object.fromEntries(ROUTE.map(k => [k, 0])), ease = (a, b, d, up, dn) => a + (b - a) * (1 - Math.exp(-d / (b > a ? up : dn)));
  eng.fire = () => { if (going) return false; going = state.on = true; state.t = 0; return true; };
  eng.stop = () => { if (!going) return false; going = state.on = false; stopT = 0; was = state.t; return true; };
  // off and still at once, for when nobody is there to see it run down
  eng.rest = () => { eng.stop(); stopT = 99; Object.assign(state, { level: 0, preO: 0, preF: 0, rpmO: 0, rpmF: 0 }); bk.set(() => false, 0, true); };
  eng.update = dt => {
    const d = Math.min(dt, .1) * eng.rate, s = state; eng.time += d; if (d > 0) { if (going) s.t += d; else stopT = Math.min(99, stopT + d); }
    const t = s.t, L = eng.throttle, off = !going, late = off && stopT < 5 && was > .5;
    // nitrogen spins both pumps up; methane leads, the preburners light, their gases meet in the chamber and light there; then it runs up to thrust
    const n2 = going ? ss(0, .12, t) * (1 - ss(.75, 1, t)) : late ? ss(.6, .8, stopT) * (1 - ss(2.6, 3.2, stopT)) : 0, vF = going ? ss(.25, .7, t) : Math.max(0, 1 - stopT / .45) * (was > .7 ? 1 : 0), vO = going ? ss(.5, .85, t) : Math.max(0, 1 - stopT / .22) * (was > .85 ? 1 : 0);
    s.preF = ease(s.preF, going && t > .62 ? 1 : 0, d, .06, .12); s.preO = ease(s.preO, going && t > .72 ? 1 : 0, d, .06, .08); s.level = ease(s.level, going && t > 1.0 ? mix(.25, L, ss(1.1, 2.3, t)) : 0, d, .10, .09); if (s.level < .003 && !going) s.level = 0;
    const aim = going ? t < .62 ? .26 * ss(0, .6, t) : Math.max(.3, Math.pow(Math.max(.2, s.level), .55)) : 0; s.rpmO = ease(s.rpmO, aim, d, .16, .9); s.rpmF = ease(s.rpmF, aim, d, .13, 1.1);
    s.valve[0] = vO; s.valve[1] = vF; s.valve[2] = vF; s.thrust = FULL.thrust * s.level; s.pc = FULL.pc * s.level; s.flow = FULL.flow * Math.max(s.level, .04 * vF); s.ch4 = s.flow / (1 + FULL.of); s.lox = s.flow - s.ch4;
    // the cold methane's parts whiten within about a quarter of a minute (estimated: of SpaceX's two photos of one engine firing, one has them dark and one white) and thaw slowly
    frost.value.y = ease(frost.value.y, vF > .5 && going ? 1 : 0, d, 7, 60);
    s.phase = going ? t < .5 ? 'spin' : t < 1 ? 'preburn' : t < 1.25 ? 'light' : t < 2.35 ? 'rise' : 'run' : stopT < .6 && was > .5 ? 'stop' : late && stopT < 3.2 ? 'purge' : 'ready';
    // flames outside. bank() wants seconds of its own
    bk.set(() => going && s.level > .02, d, false); bk.lv[0] = Math.min(bk.lv[0], cl(s.level * 1.4)); jets.U.t.value = eng.time % 100; if (bk.lv[0] > .01 || bk.out[0] < 6) { jets.set(bk, eng.time, Math.max(.05, s.level * .62), 0, eng.room); } else jets.hide();
    X = ease(X, eng.xray ? 1 : 0, dt, .12, .12); if (Math.abs(X - (eng.xray ? 1 : 0)) < .01) X = eng.xray ? 1 : 0; eng.seen = X; shell.visible = X < .5; glass.visible = inside.visible = X > .01; jets.meshes[1].visible &&= X < .5; U.t.value = eng.time % 200; U.k.value = s.level; fireG.visible = s.level > .01; if (!inside.visible) return;
    U.x.value = X; U.pb.value.set(s.preO * (.4 + .6 * s.rpmO), s.preF * (.4 + .6 * s.rpmF)); sO = (sO + s.rpmO * d * 9) % TAU; sF = (sF - s.rpmF * d * 5.5) % TAU; oP.rotation.y = sO; fP.rotation.y = sF; gate.forEach((m, i) => { m.rotation.z = s.valve[i] * Math.PI / 2; m.material.color.setRGB(mix(.9, .1, s.valve[i]), .88, mix(.92, .35, s.valve[i])); });
    // the pumps stand full of cold liquid before the start; everything after the valves fills when they open
    const run = Math.max(s.rpmO, .04), open = { loxIn: 1, chIn: 1, loxBurn: vO, loxTap: vO, gox: s.preO, down: vF, up: vF, bell: vF, back: vF, top: vF, head: vF, hot: vF, fuel: s.preF, film: s.preF, n2o: n2, n2f: n2 };
    ROUTE.forEach((k, i) => { const [from, v] = LINK[k], M = Q.long[i], go = open[k] > .02 && (!from || fill[from] >= Q.long[id(from)] * .98); if (!from && k[0] !== 'n') { fill[k] = M; lvl[k] = 1; } else if (go) { fill[k] = Math.min(M, fill[k] + d * Math.max(8, M / .16)); lvl[k] = ease(lvl[k], 1, d, .05, .2); } else { lvl[k] = ease(lvl[k], 0, d, .05, .22); if (lvl[k] < .02) { lvl[k] = 0; fill[k] = 0; } }
      const speed = k[0] === 'n' ? n2 : from ? (going ? run : run * open[k]) : going || s.level > .02 ? run : 0; U.ph.value[i] = (U.ph.value[i] + v * speed * d) % 1e4; U.lv.value[i] = lvl[k]; U.fr.value[i] = fill[k] + (fill[k] >= M ? 1 : 0); });
  };
  eng.dispose = () => { group.removeFromParent(); group.traverse(o => { o.geometry?.dispose(); if (o.material) for (const m of [].concat(o.material)) { m.map?.dispose(); m.dispose(); } }); };
  eng.frost = frost.value; eng.parts = { shell, glass, inside, jets }; eng.update(0); return eng;
}


// ---------- the labels of the X-ray: [where on the engine, the color of what runs there (COL), fine: left out on small screens, name, what happens there, its numbers now]. Published are thrust, chamber pressure and mixture; the other numbers are estimates (docs/accuracy.md) and are marked "about"
const n0 = v => Math.round(v).toLocaleString('en-US'), rpm = (k, full) => k < .02 ? 'standing still' : 'about ' + n0(Math.round(k * full / 500) * 500) + ' rpm', C = (k, hot, cold = 15) => n0(Math.round((cold + (hot - 273 - cold) * Math.min(1, k)) / 10) * 10) + ' °C';
export const NOTES = [
  { at: [-.13, 2.60, .04], c: 'lox', name: 'Oxygen pump', what: 'two wheels press liquid oxygen up to about 850 bar', now: s => rpm(s.rpmO, FULL.rpmO) },
  { at: [-.13, 2.38, .06], c: 'gox', name: 'Oxygen preburner', what: 'nearly all the oxygen, with a little methane burned in it', now: s => s.preO > .1 ? 'about ' + C(s.preO, FULL.tOx) : '' },
  { at: [-.12, 2.23, .07], c: 'gox', name: 'Oxygen turbine', what: 'the hot oxygen turns it, and it turns the pump', now: () => '' },
  { at: [-.15, 1.96, .10], c: 'gox', name: 'Main injector', what: 'hot oxygen through the tubes, hot methane around them', now: () => '' },
  { at: [-.17, 1.79, .06], c: 'fire', name: 'Combustion chamber', what: 'two gases meet and light by themselves', now: s => s.level > .02 ? n0(s.pc) + ' bar, about ' + C(1, FULL.tMain) : '' },
  { at: [-.12, 1.56, .02], c: 'fire', name: 'Throat', what: 'here the gas passes the speed of sound', now: () => '' },
  { at: [-.475, .76, .05], c: 'cold', name: 'Cooling channels', what: 'methane runs down inside the wall and back up', now: () => '' },
  { at: [FX + .11, 2.25, .04], c: 'cold', name: 'Methane pump', what: 'the same for liquid methane, turning the other way', now: s => rpm(s.rpmF, FULL.rpmF) },
  { at: [FX + .10, 1.88, .02], c: 'fuel', name: 'Methane turbine', what: 'the hot methane turns it', now: () => '' },
  { at: [FX + .095, 1.75, .02], c: 'fuel', name: 'Methane preburner', what: 'nearly all the methane, with a little oxygen', now: s => s.preF > .1 ? 'about ' + C(s.preF, FULL.tFu) : '' },
  { at: [.51, 1.44, -.03], c: 'warm', name: 'Warm methane pipe', what: 'from the cooled walls to the methane preburner', now: () => '' },
  { at: [.17, 1.84, .61], c: 'cold', name: 'Main methane pipe', what: 'cold methane down to the throat, to cool the walls first', now: s => s.ch4 > 20 ? n0(s.ch4) + ' kg/s' : '' },
  { at: [.30, .03, .55], c: 'fire', name: 'Exhaust', what: 'leaves at about 3.3 km/s', now: s => s.level > .02 ? n0(s.flow) + ' kg/s' : '' },
  { at: [.281, 1.93, .366], c: 'lox', fine: true, name: 'Oxygen side pipe', what: 'the little oxygen for the methane preburner', now: () => '' },
  { at: [.355, 1.33, .16], c: 'warm', fine: true, name: 'Methane side pipe', what: 'the little methane for the oxygen preburner', now: () => '' },
  { at: [.16, 1.543, .285], c: 'fuel', fine: true, name: 'Film cooling pipe', what: 'a cooler layer of gas along the throat', now: () => '' }
];
// one sentence for what is happening now
export const SAY = {
  ready: 'Ready. Both pumps are full of cold propellant.', spin: 'Nitrogen spins up both turbines.', preburn: 'Methane cools the bell, then both preburners light.', light: 'Their hot gases meet in the chamber and light.', rise: 'The preburners drive the pumps, the pumps feed the preburners.', run: 'Running. All the propellant goes through the turbines and then through the chamber.', stop: 'Oxygen is cut first, so that it ends rich in fuel and cool.', purge: 'Nitrogen blows out what is left.'
};
