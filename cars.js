import * as THREE from 'three';
import { toXZ0 } from './earth.js';
import { smoothWay } from './starbase.js';
import { HIGHWAY } from './starbase-data.js'; import { GARAGE } from './garage.js';
// Every car at Starbase: the parked ones, the traffic on the roads and the roadblock during a launch. The shapes come from cars.bin, made by tools/cars; who drew them and under which license stands in docs/credits.md.
// What is known and what is guessed (where the Cybertrucks park, where the roadblock stands): docs/accuracy.md.
// Places are metres east and north, as in starbase-data.js; the scene is the ground as it was built, y = 0 is the yard.
const P = (E, N) => toXZ0(E + 74.5, N - 18.5), KINDS = ['cyber', 'pickup', 'suv', 'sedan', 'police'], CYBER = 0, POLICE = 4, TAU = Math.PI * 2;
export const BLOCK = [-2437, -662];                          // the "All Hard Checkpoint" of the closure orders, on the highway at the edge of the village
const PAINT = [0xf1f1ef, 0xf1f1ef, 0xf1f1ef, 0xe4e5e6, 0xb9bcc0, 0xb9bcc0, 0x73777c, 0x4a4d52, 0x17181a, 0x17181a, 0x1f3350, 0x6d1518, 0x34423a, 0x8d8371].map(h => new THREE.Color(h));
const TRAFFIC = [0, 14, 30, 54], GUESTS = [0, 2, 4, 6], clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pairs = l => { const o = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; }, HW = [...pairs(HIGHWAY), [411, 81]];

// ---------- the ways the traffic takes. Each is a round trip on roads of the map, so nobody has to appear or vanish; only the turn at the far western end, 2.8 km past the works, is made up
const near = (e, n) => { let b = 1e18, k = 0; HW.forEach((p, i) => { const d = (p[0] - e) ** 2 + (p[1] - n) ** 2; if (d < b) b = d, k = i; }); return k; }, road = (a, b) => { const i = near(...a), j = near(...b); return i <= j ? HW.slice(i, j + 1) : HW.slice(j, i + 1).reverse(); };
const turn = (from, e) => { const L = Math.hypot(e[0] - from[0], e[1] - from[1]), u = [(e[0] - from[0]) / L, (e[1] - from[1]) / L]; return [[9, -6], [19, -6], [26, 0], [19, 6], [9, 6]].map(([a, b]) => [e[0] + u[0] * a - u[1] * b, e[1] + u[1] * a + u[0] * b]); };
const WEST = HW[0], EAST = HW[HW.length - 1], GATE = [-3027, -1370], TOWN = [-2554, -814];
// both rounds go clockwise: the other way about, coming and going would cross where the ring begins
const WORKS = [[-3033, -1365], [-3128, -1272], [-3144, -1257], [-3185, -1217], [-3240, -1166], [-3243, -1169], [-3285, -1214], [-3335, -1262], [-3337, -1268], [-3333, -1276], [-3245, -1357], [-3187, -1300], [-3144, -1257], [-3128, -1272], [-3033, -1365]];
const VILLAGE = [[-2569, -807], [-2582, -799], [-2670, -789], [-2712, -784], [-2702, -758], [-2675, -726], [-2674, -709], [-2697, -685], [-2694, -669], [-2650, -605], [-2592, -521], [-2527, -427], [-2475, -352], [-2465, -360], [-2423, -390], [-2405, -399], [-2401, -414], [-2422, -445], [-2499, -557], [-2562, -650], [-2624, -740], [-2661, -801], [-2580, -810], [-2569, -807]];
const eastEnd = [...turn(HW[HW.length - 2], EAST)], westEnd = [...turn(HW[1], WEST)];
const WAYS = {
  far: [...road(WEST, EAST), ...eastEnd, ...road(EAST, WEST), ...westEnd, WEST], works: [...road(GATE, EAST), ...eastEnd, ...road(EAST, GATE), ...WORKS, GATE], both: [...road(GATE, TOWN), ...VILLAGE, ...road(TOWN, GATE), ...WORKS, GATE],
  west: [...road(WEST, GATE), ...WORKS, ...road(GATE, WEST), ...westEnd, WEST], village: [...road(TOWN, EAST), ...eastEnd, ...road(EAST, TOWN), ...VILLAGE, TOWN], town: [...road(WEST, TOWN), ...VILLAGE, ...road(TOWN, WEST), ...westEnd, WEST], inner: [...VILLAGE] };
// which of them are open: always, while the road to the pad is closed for a launch, and while a rocket is moved along the highway
export const OPEN = { open: ['far', 'works', 'both', 'west', 'far', 'village', 'works', 'both'], closed: ['both', 'west', 'town', 'both', 'west'], roll: ['inner'] };

// a round trip begins in the middle of its longest straight piece, so that no corner is left where its end meets its start
const loop = l => { l = l.filter((p, i) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 3); if (Math.hypot(l[0][0] - l[l.length - 1][0], l[0][1] - l[l.length - 1][1]) < 3) l.pop(); let b = 0, k = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > b) b = d, k = i; }); const A = l[k], B = l[(k + 1) % l.length], m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; return [m, ...l.slice(k + 1), ...l.slice(0, k + 1), m]; };
// one way as a table with a line per metre: x, z, heading and the speed a careful driver goes there (m/s), already braking for the next bend
export function table(name) {
  if (name.startsWith('garage')) return visit(+name.slice(6));
  const w = smoothWay(loop(WAYS[name]), 5), n = Math.floor(w.len), t = new Float32Array(n * 4), hw = HW.map(p => P(...p)), gap = (x, z) => { let b = 1e9; for (let i = 1; i < hw.length; i++) { const A = hw[i - 1], B = hw[i], ux = B[0] - A[0], uz = B[1] - A[1], k = clamp(((x - A[0]) * ux + (z - A[1]) * uz) / (ux * ux + uz * uz), 0, 1); b = Math.min(b, (x - A[0] - ux * k) ** 2 + (z - A[1] - uz * k) ** 2); } return Math.sqrt(b); }, [gx, gz] = P(...GATE), [tx, tz] = P(...TOWN);
  for (let i = 0; i < n; i++) { const a = w.at(i), g = gap(a.x, a.z), main = 1 - smooth(g, 2, 14), off = 1.45 + .45 * main; t[i * 4] = a.x - Math.cos(a.yaw) * off; t[i * 4 + 1] = a.z + Math.sin(a.yaw) * off; t[i * 4 + 2] = a.yaw; const busy = Math.min(Math.hypot(a.x - gx, a.z - gz), Math.hypot(a.x - tx, a.z - tz)) < 420; t[i * 4 + 3] = 7 + ((busy ? 13.5 : 20) - 7) * main; }
  for (let i = 0; i < n; i++) { const j = (i + 4) % n, k = Math.abs(Math.atan2(Math.sin(t[j * 4 + 2] - t[i * 4 + 2]), Math.cos(t[j * 4 + 2] - t[i * 4 + 2]))) / 4; if (k > .002) t[i * 4 + 3] = Math.min(t[i * 4 + 3], Math.max(2.5, Math.sqrt(2.2 / k))); }
  for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) t[i * 4 + 3] = Math.min(t[i * 4 + 3], Math.sqrt(t[(i + 1) % n * 4 + 3] ** 2 + 2 * 1.6));
  return { t, n };
}
// ---------- up to the roof of the garage and back: out of the space backwards, down through all levels, a round on the roads, up again and into the space. Beside the table: h = height, slope and how much of the garage is overhead; stops = where the car stands still, and for how long
export const VISITS = GARAGE.visit.s.map((_, i) => 'garage' + i);
function visit(i) {
  const G = GARAGE, S0 = G.visit.s[i], ST = G.visit.t, R = 4.6, RB = 4, top = G.levels - 1, a = G.lane.front, O = P(...G.en(0, 0)), S = P(...G.en(1, 0)), T = P(...G.en(0, 1)), W = (s, t) => P(...G.en(s, t)), HALF = G.W / 2;
  const st = (x, z) => { const X = x - O[0], Z = z - O[1], f = A => { const u = A[0] - O[0], v = A[1] - O[1]; return (X * u + Z * v) / (u * u + v * v); }; return [f(S), f(T)]; };
  // the floor under a place, on the level closest to the height y
  const floor = (x, z, y) => { const [s, t] = st(x, z); if (t < 0 || t > G.W || s < 0 || s > G.L) return .09; let b = 0, m = 1e9; for (let k = 0; k <= top; k++) { const h = t > HALF && s < G.LOW && s > G.HIGH ? k < top ? G.ramp(k, s) : 1e9 : G.y(k), d = Math.abs(h - y); if (d < m) m = d, b = h; } return b; };
  // corners as arcs of 6.2 m, or as wide as they fit: [x, z, height]
  const arcs = pts => { const o = [pts[0]], free = j => { const A = pts[j - 1], B = pts[j], C = pts[j + 1]; return !A || !C || Math.abs(Math.sin(Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.atan2(C[1] - B[1], C[0] - B[0]))) < .09 ? 1 : .5; };      // a point on a straight line needs no room for an arc of its own
    for (let j = 1; j < pts.length - 1; j++) { const A = pts[j - 1], B = pts[j], C = pts[j + 1], la = Math.hypot(A[0] - B[0], A[1] - B[1]), lc = Math.hypot(C[0] - B[0], C[1] - B[1]), ua = [(A[0] - B[0]) / la, (A[1] - B[1]) / la], uc = [(C[0] - B[0]) / lc, (C[1] - B[1]) / lc], ang = Math.acos(clamp(ua[0] * uc[0] + ua[1] * uc[1], -1, 1)); if (ang > 3.05 || B[3]) { o.push(B); continue; }      // corners of the roads (B[3]) are rounded below, like those of all the other ways
     
      const cut = Math.min(6.2 / Math.tan(ang / 2), la * free(j - 1), lc * free(j + 1)), r = cut * Math.tan(ang / 2), m = [ua[0] + uc[0], ua[1] + uc[1]], ml = Math.hypot(...m), q = r / Math.sin(ang / 2), c = [B[0] + m[0] / ml * q, B[1] + m[1] / ml * q], p0 = [B[0] + ua[0] * cut - c[0], B[1] + ua[1] * cut - c[1]], p1 = [B[0] + uc[0] * cut - c[0], B[1] + uc[1] * cut - c[1]], g0 = Math.atan2(p0[1], p0[0]); let dg = Math.atan2(p1[1], p1[0]) - g0; dg = Math.atan2(Math.sin(dg), Math.cos(dg)); const n = Math.max(4, Math.ceil(Math.abs(dg) * r / .5));
      for (let k = 0; k <= n; k++) o.push([c[0] + r * Math.cos(g0 + dg * k / n), c[1] + r * Math.sin(g0 + dg * k / n), B[2]]); } o.push(pts[pts.length - 1]); return o; };
  // evenly spaced points, a whole number of steps of about len metres
  const even = (l, len) => { const d = [0]; for (let j = 1; j < l.length; j++) d.push(d[j - 1] + Math.hypot(l[j][0] - l[j - 1][0], l[j][1] - l[j - 1][1])); const n = Math.round(d[d.length - 1] / len), o = []; for (let k = 0, j = 1; k <= n; k++) { const D = d[d.length - 1] * k / n; while (j < l.length - 1 && d[j] < D) j++; const u = (D - d[j - 1]) / (d[j] - d[j - 1] || 1); o.push([0, 1, 2].map(c => l[j - 1][c] + (l[j][c] - l[j - 1][c]) * u)); } return o; };
  const Y = G.y(top), up = G.way().slice(0, -1).map(([s, t, y]) => s === G.HIGH ? [...W(s + 4, t), y - G.H * 4 / (G.LOW - G.HIGH)] : [...W(s, t), y]), road0 = l => l.map(p => [...P(...p), 0, 1]), gate = [[-3033, -1365]], out = i % 3 === 2 ? [...road(GATE, WEST), ...westEnd, ...road(WEST, GATE)] : [...road(GATE, TOWN), ...VILLAGE, ...road(TOWN, GATE)];
  let c = even(arcs([[...W(S0 + RB, a), Y], ...up.slice().reverse(), ...road0([...gate, ...out, ...gate]), ...up, [...W(S0 - R, a), Y]]), .5); const N = c.length, inn = c.map(p => st(p[0], p[1])[1] > -9 && Math.abs(st(p[0], p[1])[0] - 50) < 65), i0 = inn.indexOf(false), i1 = inn.lastIndexOf(false);
  for (let r = 0; r < 2; r++) c = c.map((p, j) => { const w = Math.floor(clamp(Math.min(j - i0, i1 - j) / 2, 0, 10)); if (!w) return p; let x = 0, z = 0; for (let e = -w; e <= w; e++) x += c[j + e][0], z += c[j + e][1]; return [x / (2 * w + 1), z / (2 * w + 1), p[2]]; });
  // keep to the right: 1.7 m from the middle inside, 1.55 in the doorway, 1.45 on the small roads. The car that has just backed out starts on the wrong side and changes over
  const hw = HW.map(p => P(...p)), main = (x, z) => { let b = 1e9; for (let j = 1; j < hw.length; j++) { const A = hw[j - 1], B = hw[j], ux = B[0] - A[0], uz = B[1] - A[1], k = clamp(((x - A[0]) * ux + (z - A[1]) * uz) / (ux * ux + uz * uz), 0, 1); b = Math.min(b, (x - A[0] - ux * k) ** 2 + (z - A[1] - uz * k) ** 2); } return 1 - smooth(Math.sqrt(b), 2, 14); }, WAIT = ST - RB - 3.7, lane = c.map((p, j) => { const A = c[Math.max(0, j - 1)], B = c[Math.min(N - 1, j + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, [s, t] = st(p[0], p[1]), far = inn[j] ? 0 : main(p[0], p[1]); let off = 1.45 + .45 * far; if (Math.abs(s - 50) < 65) off += (1.7 - .15 * (1 - smooth(Math.abs(t), 1, 5)) - 1.45) * smooth(t, -9, -2); off -= .5 * smooth(j, N - 45, N - 15); if (Math.abs(s - 8) < 22) off += .4 * smooth(t, -14, -9) * (1 - smooth(t, -6, -1)); if (j < 40) off = WAIT - a + (off - WAIT + a) * smooth(j, 0, 34);
    return [p[0] - (B[1] - A[1]) / l * off, p[1] + (B[0] - A[0]) / l * off, p[2]]; });
  const turnIn = [], back = []; for (let k = 0; k <= 16; k++) { const g = k / 16 * Math.PI / 2; turnIn.push([...W(S0 - R + R * Math.sin(g), a - 1.7 + .5 + R * (1 - Math.cos(g))), Y]); back.push([...W(S0 + RB - RB * Math.cos(g), WAIT + RB - RB * Math.sin(g)), Y]); } turnIn.push([...W(S0, ST), Y]);
  const A = even([[...W(S0, ST), Y], ...back], 1), F = even([...lane, ...turnIn.slice(1)], 1), rev = A.length - 1, all = [...A, ...F.slice(1, -1)], n = all.length, t = new Float32Array(n * 4), h = new Float32Array(n * 3), dir = (l, j, e) => { const p = l[Math.max(0, j - 1)], q = l[Math.min(l.length - 1, j + 1)]; return Math.atan2((q[0] - p[0]) * e, (q[1] - p[1]) * e); };
  const y0 = W(0, 0), y1 = W(0, 1), inward = Math.atan2(y1[0] - y0[0], y1[1] - y0[1]), over = all.map(p => { const [s, u] = st(p[0], p[1]); return u > 0 && u < G.W && s > 0 && s < G.L && p[2] < 16 && !(p[2] > G.y(top - 1) + .3 && u > HALF && s < G.LOW) ? 1 : 0; });
  for (let j = 0; j < n; j++) { const p = all[j], yaw = !j ? inward : j < rev ? dir(A, j, -1) : j === rev ? dir(F, 0, 1) : dir(F, j - rev, 1), sn = Math.sin(yaw) * 1.4, cs = Math.cos(yaw) * 1.4, f = floor(p[0] + sn, p[1] + cs, p[2]), b = floor(p[0] - sn, p[1] - cs, p[2]); t[j * 4] = p[0]; t[j * 4 + 1] = p[1]; t[j * 4 + 2] = yaw; h[j * 3] = (f + b) / 2; h[j * 3 + 1] = Math.atan2(f - b, 2.8); let q = 0; for (let e = -8; e <= 8; e++) q += over[(j + e + n) % n]; h[j * 3 + 2] = q / 17;
    const inside = st(p[0], p[1])[1] > -4 && Math.abs(st(p[0], p[1])[0] - 50) < 65, far = inside ? 0 : main(p[0], p[1]), town = Math.min(Math.hypot(p[0] - P(...GATE)[0], p[1] - P(...GATE)[1]), Math.hypot(p[0] - P(...TOWN)[0], p[1] - P(...TOWN)[1])) < 420; t[j * 4 + 3] = j < rev ? 1.1 : j < rev + 16 ? 2.2 : j > n - 9 ? 1.6 : inside ? 4.2 : 7 + ((town ? 13.5 : 20) - 7) * far; }
  for (let j = rev; j < n - 4; j++) { const y = t[(j + 4) * 4 + 2] - t[j * 4 + 2], k = Math.abs(Math.atan2(Math.sin(y), Math.cos(y))) / 4; if (k > .002) t[j * 4 + 3] = Math.min(t[j * 4 + 3], Math.max(1.6, Math.sqrt(2.2 / k))); } t[3] = t[rev * 4 + 3] = .3;
  for (let r = 0; r < 2; r++) for (let j = n - 1; j >= 0; j--) t[j * 4 + 3] = Math.min(t[j * 4 + 3], Math.sqrt(t[(j + 1) % n * 4 + 3] ** 2 + 2 * 1.2));
  return { t, n, h, rev, stops: [[rev, .8], [n, 110]] };
}
const at = (w, d, o) => { const n = w.n, i = Math.floor(d) % n, j = (i + 1) % n, k = d - Math.floor(d), t = w.t, a = i * 4, b = j * 4; let y = t[b + 2] - t[a + 2]; y = Math.atan2(Math.sin(y), Math.cos(y)); o.x = t[a] + (t[b] - t[a]) * k; o.z = t[a + 1] + (t[b + 1] - t[a + 1]) * k; o.yaw = t[a + 2] + y * k; if (w.h) { const h = w.h, p = i * 3, q = j * 3; o.y = h[p] + (h[q] - h[p]) * k; o.pitch = h[p + 1] + (h[q + 1] - h[p + 1]) * k; o.roofed = h[p + 2] + (h[q + 2] - h[p + 2]) * k; } return t[a + 3]; };

// drivers: they keep to their speed and their distance. cars = [{ w, d, u, x, y, z, yaw, hold = seconds it still stands parked }], rigs = transporters nobody drives into
const AHEAD = [-4.5, -2.2, 0, 2.5, 5, 7.5, 10, 12.5, 15, 18, 21, 24, 27, 30], NA = AHEAD.length, SELF = 2, spy = {};
export function drive(cars, dt, rigs = []) {
  for (const c of cars) { c.a ??= new Float32Array(NA * 2); c.dir = c.d < c.w.rev ? -1 : 1; const w = c.w, from = !w.stops ? -9 : c.d < w.rev ? 0 : w.rev, to = !w.stops ? 1e9 : c.d < w.rev ? w.rev : w.n - .01;      // where everybody's tail is and where he is about to be. Nobody plans past a place where he stops
    AHEAD.forEach((m, i) => { at(w, c.hold > 0 ? c.d : (clamp(c.d + m, from, to) + w.n) % w.n, spy); c.a[i * 2] = spy.x; c.a[i * 2 + 1] = spy.z; }); }
  // where the ways of two cars meet, one goes first and keeps that right until they are past each other: whoever already stands there, or else whoever gets there sooner
  for (const c of cars) { c.want = 1e9; c.first ??= new Map(); if (c.push > 0) c.push -= dt; else if (c.still > 12 && !cars.some(o => o.push > 0 && Math.hypot(o.x - c.x, o.z - c.z) < 60)) { c.push = 8; c.still = 0; } }      // when several wait for each other in a ring, one after the other is waved through
  const meet = (c, o) => { for (let p = SELF; p < NA; p++) { const x = c.a[p * 2], z = c.a[p * 2 + 1]; for (let r = 1; r < NA; r++) { const ax = o.a[r * 2 - 2], az = o.a[r * 2 - 1], ux = o.a[r * 2] - ax, uz = o.a[r * 2 + 1] - az, k = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1), 0, 1); if ((ax + ux * k - x) ** 2 + (az + uz * k - z) ** 2 < 7.3) return AHEAD[p]; } } return -1; };
  for (let i = 0; i < cars.length; i++) for (let j = 0; j < i; j++) { const c = cars[i], o = cars[j], dx = o.x - c.x, dz = o.z - c.z; if (c.hold > 0 || o.hold > 0 || dx * dx + dz * dz > 2500 || Math.abs(o.y - c.y) > 2.2) { if (c.first.size) c.first.delete(o); continue; }
    const s = Math.sin(c.yaw) * c.dir, k = Math.cos(c.yaw) * c.dir, f = dx * s + dz * k, side = Math.abs(dx * k - dz * s), same = Math.cos(o.yaw - c.yaw) * o.dir * c.dir;
    if (same > .5 && side < 1.7) { const [b, a] = f > 0 ? [c, o] : [o, c]; b.want = Math.min(b.want, Math.max(0, a.u + (Math.abs(f) - 8.5 - b.u * 1.1) * .5)); c.first.delete(o); continue; }
    const p = meet(c, o); if (p < 0) { c.first.delete(o); continue; } const r = meet(o, c); if (r < 0) continue; let mine = c.first.get(o);
    if (p === 0 !== (r === 0)) mine = p === 0; else if (c.push > 0 !== o.push > 0) mine = c.push > 0; else if (mine === undefined) mine = p / Math.max(c.u, 2) < r / Math.max(o.u, 2); else if (c.still > 6 && o.still > 6) { mine = !mine; c.still = o.still = 0; }      // both wait, for somebody else or for each other: the other one may try
    c.first.set(o, mine); const w = mine ? o : c; w.want = Math.min(w.want, Math.sqrt(5 * Math.max(0, (mine ? r : p) - 8))); }
  for (let i = 0; i < cars.length; i++) { const c = cars[i]; if (c.hold > 0) { c.u = 0; c.hold -= dt; if (c.hold <= 0 && c.d < 1 && cars.some(o => o !== c && !(o.hold > 0) && Math.abs(o.y - c.y) < 5 && (o.w.stops && (o.w.n - o.d < 130 || o.d < 45) || Math.hypot(o.x - c.x, o.z - c.z) < 22))) c.hold = 1; /* backs out only while nobody comes */ continue; }
    const s = Math.sin(c.yaw) * c.dir, k = Math.cos(c.yaw) * c.dir; let want = Math.min(c.want, at(c.w, c.d, c));
    for (const r of rigs) { const dx = r.x - c.x, dz = r.z - c.z, f = dx * s + dz * k; if (f > 0 && f < 45 && Math.abs(dx * k - dz * s) < 9) want = 0; }
    c.u += clamp(want - c.u, -5 * dt, 1.8 * dt); if (c.u < 0) c.u = 0; c.still = c.u < .05 ? (c.still || 0) + dt : 0; const to = c.d + c.u * dt, stop = c.w.stops?.find(p => c.d < p[0] && to >= p[0]); if (stop) { c.d = stop[0] % c.w.n; c.u = 0; c.hold = stop[1] * (stop[1] > 9 ? .6 + (c.d + cars.length * .37 + i * .618) % 1 * .9 : 1); } else c.d = to % c.w.n; }
  for (const c of cars) at(c.w, c.d, c);
}

export function createCars({ fixed, depth }) {
  const group = new THREE.Group(), U = { uDark: { value: 0 }, uBlink: { value: 0 } }; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // ---------- one material for all: the fourth byte of the colour says what a surface is made of
  const mat = fixed(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, metalness: 0, envMapIntensity: .8 }));
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute vec4 aC, aI; varying vec4 vC, vI; varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vC=vec4(pow(aC.rgb/255.,vec3(2.2)),aC.a); vI=aI; vO=position;');
    s.fragmentShader = 'uniform float uDark,uBlink; varying vec4 vC, vI; varying vec3 vO; float kd,litC;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `kd=floor(vC.a+.5); litC=step(1.5,vI.x); float dn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(vI.w>0.?dn>=vI.w:dn<1.+vI.w) discard;      // fades as a pattern of dots, so nothing has to be sorted
 diffuseColor.rgb=kd<.5?vec3(vI.x-2.*litC,vI.yz):vC.rgb;
 if(kd>7.5&&kd<8.5){ bool door=vO.z>-1.15&&vO.z<1.15&&vO.y<1.3&&vO.y>.5, nose=vO.z>1.9&&vO.y>.8; diffuseColor.rgb=door||nose?vec3(.82):vec3(.012); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=kd<.5?.3:kd<1.5?.07:kd<2.5?.75:kd<3.5?.32:kd<5.5?.2:kd<6.5?.36:kd<8.5?.4:.3;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=kd>2.5&&kd<3.5?.85:kd>5.5&&kd<6.5?.8:0.;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n if(kd>1.5&&kd<2.5){ material.specularColor*=.3; material.specularF90=.08; }')      // rubber, plastic and the cover of the bed: against the Sun they would gleam like metal
      .replace('#include <emissivemap_fragment>', `if(kd>3.5&&kd<4.5) totalEmissiveRadiance+=vec3(1.,.94,.82)*litC*(.25+4.*uDark); if(kd>4.5&&kd<5.5) totalEmissiveRadiance+=vec3(1.,.03,.02)*litC*(.1+1.3*uDark);
 if(kd>8.5){ float ph=fract(uBlink*1.6+(kd>9.5?.5:0.)), on=step(ph,.5)*step(.35,fract(ph*8.)); totalEmissiveRadiance+=(kd>9.5?vec3(.08,.2,1.):vec3(1.,.04,.02))*on*(1.5+3.*uDark); }`); };
  const LIM = [24, 50, 125], FAR = 3;      // metres up to which each amount of detail is drawn (in a window 1080 high, at 90 degrees)
  const CAP = [70, 200, 420, 1100], blank = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(12), 4)); return g; };
  const sets = KINDS.map((_, k) => CAP.map((cap, l) => { if (k === POLICE) cap = 4; const g = blank(), I = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); I.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', I); const m = new THREE.InstancedMesh(g, mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; group.add(m); return { m, I, cap, n: 0 }; }));
  let ready = false; fetch('cars.bin').then(r => { if (!r.ok) throw Error('cars.bin: ' + r.status); return r.arrayBuffer(); }).then(b => { const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n;
    KINDS.forEach((name, k) => head[name].forEach(([v, nv, ix, ni], l) => { const g = sets[k][l].m.geometry, p = new Float32Array(nv * 3), q = new Float32Array(nv * 3), c = new Uint8Array(nv * 4), d = new DataView(b, o + v); for (let i = 0; i < nv; i++) { for (let a = 0; a < 3; a++) { p[i * 3 + a] = d.getInt16(i * 16 + a * 2, true) / 1e4; q[i * 3 + a] = d.getInt8(i * 16 + 8 + a) / 127; } for (let a = 0; a < 4; a++) c[i * 4 + a] = d.getUint8(i * 16 + 12 + a); }
      const z = new THREE.BufferGeometry(); z.setAttribute('position', new THREE.BufferAttribute(p, 3)); z.setAttribute('normal', new THREE.BufferAttribute(q, 3)); z.setAttribute('aC', new THREE.BufferAttribute(c, 4)); z.setAttribute('aI', sets[k][l].I); z.setIndex(new THREE.BufferAttribute(new Uint16Array(b.slice(o + ix, o + ix + ni * 2)), 1)); sets[k][l].m.geometry = z; g.dispose(); })); ready = true; seen = ''; }).catch(e => console.warn('No cars: ' + e.message));
  // soft dark patch under every car, and the pool of light in front of one that drives at night
  const spot = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), d = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = f((i + .5) / w * 2 - 1, (j + .5) / h) * 255, q = (j * w + i) * 4; d.data[q] = d.data[q + 1] = d.data[q + 2] = v; d.data[q + 3] = 255; } x.putImageData(d, 0, 0); return new THREE.CanvasTexture(c); };
  const flat = (cap, map, o) => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), fixed(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, ...map, ...o })), cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.renderOrder = -1.8; group.add(m); return m; };      // before the clouds, or it shines through them
  const dirt = flat(500, { alphaMap: spot(32, 64, (x, y) => .62 * (1 - smooth(Math.abs(x), .45, 1)) * (1 - smooth(Math.abs(y * 2 - 1), .7, 1))) }, { color: 0x000000 }), pool = flat(64, { map: spot(64, 128, (x, y) => { const t = 1 - y, w = .3 + .6 * t; return smooth(t, .02, .16) * (1 - smooth(t, .3, 1)) * (1 - smooth(Math.abs(x) / w, .3, 1)); }) }, { color: 0xffe9c4, blending: THREE.AdditiveBlending });
  // from far away only the lights of a car can be seen at night
  const GN = 72 * 2, gp = new Float32Array(GN * 3), gd = new Float32Array(GN * 4), gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3).setUsage(THREE.DynamicDrawUsage)); gg.setAttribute('aD', new THREE.BufferAttribute(gd, 4).setUsage(THREE.DynamicDrawUsage));
  const glow = new THREE.Points(gg, new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uDark: U.uDark, uPx: { value: 1000 } }, fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 aD; uniform float uDark,uPx; varying vec3 vG;
#include <fog_pars_vertex>
void main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*aD.xyz), v=normalize(-mvPosition.xyz); float f=dot(n,v), front=step(0.,aD.w), s=uPx/-mvPosition.z, z=(front>.5?1.1:.5)*s; float a=(front>.5?.12*smoothstep(0.,.3,f)+pow(max(f,0.),10.):.5*smoothstep(0.,.5,f)); gl_PointSize=clamp(z,2.2,90.); a*=uDark*abs(aD.w)*min(1.,.25+z/2.2); vG=(front>.5?vec3(1.,.92,.78):vec3(1.,.06,.03))*a; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `varying vec3 vG;
#include <fog_pars_fragment>
void main(){ float r=length(gl_PointCoord-.5)*2.; vec3 c=vG*(exp(-r*r*5.)-.0067); gl_FragColor=vec4(max(c,0.),1.);
#ifdef USE_FOG
#ifdef FOG_EXP2
 gl_FragColor.rgb*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
#endif
#endif
#include <colorspace_fragment>
}` })); glow.frustumCulled = false; glow.renderOrder = -1.7; glow.visible = false; group.add(glow);

  // ---------- who stands where. g: 0 always there, 1 stands inside the closed zone and is gone during a launch, 2 belongs to the roadblock, 3 drives
  const all = [], Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), q = new THREE.Quaternion();
  const put = (k, x, z, yaw, g, y = .05) => { const p = PAINT[Math.floor(rnd() * PAINT.length)], c = { k, x, y, z, yaw, g, p, lit: 0, m: new THREE.Matrix4() }; place(c); all.push(c); return c; }, tip = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), place = c => { q.setFromAxisAngle(Y, c.yaw); if (c.pitch) q.multiply(tip.setFromAxisAngle(X, -c.pitch)); c.m.compose(v.set(c.x, c.y, c.z), q, one); };
  const some = cyber => rnd() < cyber ? CYBER : [1, 1, 1, 2, 2, 2, 3, 3][Math.floor(rnd() * 8)];
  // list = [east, north, heading, height, 1 = only Cybertrucks, 1 = inside the garage, seen only from nearby]
  const park = (list, cyber, g = 0) => { for (const [e, n, yaw, y, only, roofed] of list) { const [x, z] = P(e, n); put(only ? CYBER : some(cyber), x, z, yaw + (rnd() - .5) * .05, g, (y || 0) + .05).roofed = roofed; } seen = ''; };
  // the roadblock: two police Cybertrucks across the lanes, two more cars beside the road, cones in front
  { const i = near(...BLOCK), A = HW[i - 2], B = HW[i + 2], [ux, uz] = toXZ0(B[0] - A[0], B[1] - A[1]), h = Math.atan2(ux, uz), [x, z] = P(...BLOCK), s = Math.sin(h), c = Math.cos(h), spot = (a, b) => [x + a * s - b * c, z + a * c + b * s];      // a = towards the pad, b = to the right
    for (const [k, a, b, t] of [[POLICE, 0, 2.5, 1.15], [POLICE, 3.2, -2.6, -1.2], [CYBER, 13, 6.6, .06], [2, 21, 6.4, 0]]) { const [X, Z] = spot(a, b); put(k, X, Z, h + Math.PI + t, 2).lit = 1; } all[all.length - 1].p = PAINT[0];
    const g = new THREE.BufferGeometry(), ps = [], ns = [], cs = [], add = (o, m, col) => { o = o.toNonIndexed(); o.applyMatrix4(m); ps.push(...o.attributes.position.array); ns.push(...o.attributes.normal.array); const C = new THREE.Color(col); for (let i = 0; i < o.attributes.position.count; i++) cs.push(C.r, C.g, C.b); }, M = (X, y, Z, r = 0) => new THREE.Matrix4().makeRotationY(r).setPosition(X, y, Z);
    for (const [a, b] of [[-9, -4.6], [-9.6, -2.8], [-10, -1], [-10, .9], [-9.6, 2.7], [-9, 4.5], [-4, -5.4], [-4, 5.3]]) { const [X, Z] = spot(a, b); add(new THREE.BoxGeometry(.38, .04, .38), M(X, .1, Z, h), 0x1a1a1a); add(new THREE.CylinderGeometry(.03, .15, .7, 10), M(X, .45, Z), 0xf0500f); add(new THREE.CylinderGeometry(.075, .105, .16, 10, 1, true), M(X, .53, Z), 0xf4f4f0); }
    for (const b of [-2.3, 2.3]) { const [X, Z] = spot(-6.4, b); for (const y of [.62, 1.02]) for (let i = 0; i < 6; i++) { const o = (i - 2.5) * .4; add(new THREE.BoxGeometry(.4, .2, .04), M(X - o * c, y, Z + o * s, h), i % 2 ? 0xf2f2ee : 0xe8590c); } for (const o of [-1, 1]) add(new THREE.BoxGeometry(.06, 1.15, .5), M(X - o * c, .62, Z + o * s, h), 0xdedede); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); const m = new THREE.Mesh(g, fixed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }))); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.visible = false; group.add(m); group.userData.cones = m; }

  // ---------- traffic
  const tables = {}, way = n => tables[n] ??= table(n); let amount = 2, state = '', next = '', fade = 0, live = [], has = '', seen = '', count = 0;
  function start(s) { state = s; has = s + amount; for (const c of live) all.splice(all.indexOf(c), 1); live = []; const l = OPEN[s], n = s === 'roll' ? Math.ceil(TRAFFIC[amount] / 10) : s === 'closed' ? Math.ceil(TRAFFIC[amount] * .6) : TRAFFIC[amount]; seed = 4711;
    for (let i = 0; i < n; i++) { const w = way(l[i % l.length]), c = put(some(.4), 0, 0, 0, 3, .09); c.w = w; c.d = (i * .618034 + rnd() * .05) % 1 * w.n; for (let t = 0; t < 40; t++) { at(w, c.d, c); if (live.every(o => Math.hypot(o.x - c.x, o.z - c.z) > 16)) break; c.d = (c.d + 17) % w.n; } c.u = at(w, c.d, c); c.lit = 1; place(c); live.push(c); }
    // some who go up to the roof of the garage: the first ones already stand there, the others are on their way
    if (s !== 'roll') for (let i = 0; i < GUESTS[amount]; i++) { const w = way(VISITS[i]), c = put(some(.4), 0, 0, 0, 3, .09); c.w = w; c.d = 0; if (i % 2) { c.d = w.n * (.9 - i * .13); for (let t = 0; t < 60; t++) { at(w, c.d, c); if (live.every(o => Math.hypot(o.x - c.x, o.z - c.z) > 16)) break; c.d += 17; } } else c.hold = 25 + i * 40; c.u = at(w, c.d, c); c.lit = 1; place(c); live.push(c); } }
  // every picture: s = open, closed or roll; rigs = the transporters on the road
  function step(dt, s, sunY, rigs) {
    U.uDark.value = 1 - smooth(sunY, -.03, .1); U.uBlink.value = (U.uBlink.value + dt) % 60; if (!ready) return; if (!state) { start(next = s); fade = 1; } next = s;
    if (has !== next + amount) { fade -= dt / .7; if (fade <= 0) { fade = 0; start(next); } } else fade = Math.min(1, fade + dt / .7);
    gone[1] = clamp(gone[1] + (state === 'closed' ? -dt : dt) / .7, 0, 1); gone[2] = clamp(gone[2] + (state === 'closed' ? dt : -dt) / .7, 0, 1); gone[3] = fade; group.userData.cones.visible = gone[2] > .5; if (dt > 0) { drive(live, Math.min(dt, .1), rigs); for (const c of live) { c.lit = c.hold > 3 ? 0 : 1; place(c); } count++; }
  }
  const gone = [1, 1, 0, 0], fr = new THREE.Frustum(), pm = new THREE.Matrix4(), inv = new THREE.Matrix4(), eye = new THREE.Vector3(), ball = new THREE.Sphere(new THREE.Vector3(), 9), m4 = new THREE.Matrix4();
  // before every picture: which cars this camera sees, and in how much detail. H = height of the picture in dots
  function aim(cam, H) {
    if (!ready || !group.parent) return; const b = group.parent.matrixWorld, tf = Math.tan(cam.fov * Math.PI / 360); group.updateWorldMatrix(true, false); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(b); const key = count + '|' + gone.join() + '|' + H + '|' + pm.elements.join(); if (key === seen) return; seen = key;
    inv.copy(b).invert(); eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); fr.setFromProjectionMatrix(pm); for (const s of sets) for (const l of s) l.n = 0; let nd = 0, np = 0, ng = 0; const fine = [.6, .8, 1, 1.3][amount], dark = U.uDark.value > .01, k = 1080 / Math.max(300, H);
    for (const c of all) { const f = gone[c.g]; if (f <= 0) continue; const d = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z), s = d * tf * k / fine; 
      if (dark && c.lit && d < 9000 && ng < GN - 1) { const S = Math.sin(c.yaw), C = Math.cos(c.yaw); for (const e of [1, -1]) { const i = ng++; gp[i * 3] = c.x + S * 2.8 * e; gp[i * 3 + 1] = c.y + .85; gp[i * 3 + 2] = c.z + C * 2.8 * e; gd[i * 4] = S * e; gd[i * 4 + 1] = 0; gd[i * 4 + 2] = C * e; gd[i * 4 + 3] = e * f; } }
      if (s > (c.roofed >= 1 ? 260 : 1700)) continue; ball.center.set(c.x, c.y + .8, c.z); if (!fr.intersectsSphere(ball)) continue;
      const far = f * (1 - Math.max((c.roofed || 0) * smooth(s, 200, 260), smooth(s, 1200, 1700))), e = c.m.elements, p = c.p, add = (l, a) => { while (l < FAR && sets[c.k][l].n >= sets[c.k][l].cap) l++; const o = sets[c.k][l]; if (o.n >= o.cap) return; const i = o.n++; o.m.instanceMatrix.array.set(e, i * 16); const A = o.I.array, j = i * 4; A[j] = p.r + (c.lit ? 2 : 0); A[j + 1] = p.g; A[j + 2] = p.b; A[j + 3] = a; };
      // from one amount of detail to the next both are drawn for a while, each with the dots the other leaves out
      let l = 0; while (l < FAR && s >= LIM[l]) l++; const lim = LIM[l], x = l < FAR && far === 1 ? smooth(s, lim * .85, lim) : 0; if (x > 0 && x < 1) { add(l, 1 - x); add(l + 1, -x); } else add(x >= 1 ? l + 1 : l, far);
      if (s < 170 && f > .5 && nd < 500) { m4.copy(c.m); const z = m4.elements; for (let i = 0; i < 3; i++) { z[i] *= 2.9; z[i + 8] *= 6.8; } z[13] += .02; dirt.instanceMatrix.array.set(z, nd++ * 16); }
      if (dark && c.lit && c.g === 3 && s < 500 && np < 64) { m4.copy(c.m); const z = m4.elements, S = Math.sin(c.yaw), C = Math.cos(c.yaw); for (let i = 0; i < 3; i++) { z[i] *= -8; z[i + 8] *= -20; } z[12] += S * 12; z[13] += .05; z[14] += C * 12; pool.instanceMatrix.array.set(z, np++ * 16); } }
    for (const s of sets) for (const l of s) { l.m.count = l.n; l.m.visible = l.n > 0; if (l.n) { l.m.instanceMatrix.clearUpdateRanges(); l.m.instanceMatrix.addUpdateRange(0, l.n * 16); l.m.instanceMatrix.needsUpdate = true; l.I.clearUpdateRanges(); l.I.addUpdateRange(0, l.n * 4); l.I.needsUpdate = true; } }
    dirt.count = nd; dirt.visible = nd > 0; dirt.instanceMatrix.needsUpdate = true; pool.count = np; pool.visible = np > 0; pool.material.color.setHex(0xffe9c4).multiplyScalar(.5 * U.uDark.value * gone[3]); pool.instanceMatrix.needsUpdate = true; glow.visible = ng > 0; gg.setDrawRange(0, ng); gg.attributes.position.needsUpdate = gg.attributes.aD.needsUpdate = true; glow.material.uniforms.uPx.value = H / 2 / tf;
  }
  return { group, park, step, aim, get ready() { return ready; }, get all() { return all; }, get live() { return live; }, get state() { return state; }, get amount() { return amount; }, set amount(v) { amount = clamp(v | 0, 0, 3); }, sets };
}
