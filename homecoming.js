// The booster's last fifty seconds, from about 20 km down into the arms. Not drawn by hand: a body with weight, drag, lift and engines is flown by an autopilot, worked out once when it is first asked for.
// It falls engines first and leans on the air to steer, aimed beside the tower. Thirteen engines stop the fall and bring it across, three take it down to the arms and in between them. It can only push where it is pointing, and it needs time to turn, so every move shows as a lean first.
// Metres east, north and up from the pad, as the film counts them; seconds on the mission clock
import { PAD } from './earth.js';
export const FROM = 340, BURN = 366, THREE_ON = 371.7, OFF = 389.12; let REST = 4.25;
const G = 9.81, DT = 1 / 60, cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (x, a, b) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// how high it wants to be, and how fast it climbs, at the end of each leg: [clock, up, speed up, push up]
const LEGS = [[BURN, 1330, 0, 0], [372.4, 268, -38, 2.2], [383.2, 27, -5, .4], [389, REST, -.3, 0]];
// a smooth way from one height, speed and push to the next, u seconds of n
const way = (p, v, c, P, V, C, n, u) => { const x = u / n, d = P - p - v * n - c * n * n / 2, e = (V - v - c * n) * n, f = (C - c) * n * n, k3 = 10 * d - 4 * e + f / 2, k4 = -15 * d + 7 * e - f, k5 = 6 * d - 3 * e + f / 2; return [p + v * u + c * u * u / 2 + x ** 3 * (k3 + x * (k4 + x * k5)), v + c * u + x * x * (3 * k3 + x * (4 * k4 + x * 5 * k5)) / n, c + x * (6 * k3 + x * (12 * k4 + x * 20 * k5)) / (n * n)]; };
const wind = (T, k) => .5 * Math.sin(T * .43 + k) + .3 * Math.sin(T * .91 + 2.2 * k) + .2 * Math.sin(T * 1.9 + 4.1 * k);
// The lean is one soft curve from the first second to the last (a cubic B-spline with a knot every GAP seconds), not something an autopilot corrects again and again: that made it rock to and fro. Which curve brings it home is worked out beforehand, see prepare()
const GAP = 2.6, END = 392, NK = Math.ceil((END - FROM) / GAP) + 3, bs = u => [(1 - u) ** 3 / 6, (3 * u ** 3 - 6 * u * u + 4) / 6, (-3 * u ** 3 + 3 * u * u + 3 * u + 1) / 6, u ** 3 / 6], bs2 = u => [1 - u, 3 * u - 2, 1 - 3 * u, u].map(x => x / GAP / GAP);
const curve = (c, T, f = bs) => { const x = cl((T - FROM) / GAP, 0, NK - 3.0001), i = Math.floor(x), w = f(x - i); return c[i] * w[0] + c[i + 1] * w[1] + c[i + 2] * w[2] + c[i + 3] * w[3]; };
// C = the lean, one row of knots for east and one for north; marks = clock times at which place and speed are wanted
function fly(p0, v0, drag, C, dt, marks, out, till = END) {
  const p = [...p0], v = [...v0], l = [0, 0], got = [], flow = []; let leg = 0, from = null, t0 = 0, was = 0, m = 0, kn = 0; const N = Math.round((till - FROM) / dt);
  for (let i = 0; i <= N; i++) { const T = FROM + i * dt; for (const k of [0, 1]) l[k] = curve(C[k], T);
    while (leg < LEGS.length - 1 && T >= LEGS[leg][0]) { leg++; from = [p[2], v[2], leg === 1 ? 14 : was]; t0 = T; } const L = LEGS[leg], rho = 1.225 * Math.exp(-Math.max(0, p[2]) / 7900), s = Math.hypot(...v), q = rho * s * s, burn = T >= BURN && T < OFF, up = Math.sqrt(1 - l[0] * l[0] - l[1] * l[1]);
    // falling, the air pushes it across as far as it leans off its path; under its engines they push it where it points
    const ax = [0, 1, 2].map(k => -drag * rho * s * v[k]), lift = 3.1e-4 * q * (burn ? .5 : 1); for (const k of [0, 1]) { const inc = l[k] + v[k] / Math.max(25, -v[2]); ax[k] -= lift * inc + .2 * wind(T, k * 3 + 1) * Math.min(1, q / 4e3); }
    if (m < marks.length && T >= marks[m] - 1e-6) { got.push([p[0], p[1], v[0], v[1]]); m++; } if (i * dt >= kn * GAP) { flow.push([0, 1].map(k => l[k] + v[k] / Math.max(40, -v[2]))); kn++; }
    let F = 0; if (burn) { const n0 = L[0] - t0, w = way(...from, L[1], L[2], L[3], n0, Math.min(n0, T - t0)), z = Math.max(3, w[2] + .55 * (w[0] - p[2]) + 1.25 * (w[1] - v[2]) + G - ax[2]); F = cl(z / up, T < THREE_ON ? 28 : 5, T < THREE_ON ? 95 : 26) * sm(T, BURN, BURN + .5) * (1 - sm(T, OFF - .5, OFF)); }
    const a = [ax[0] + F * l[0], ax[1] + F * l[1], ax[2] + F * up]; if (out && i % 3 === 0) out.push({ T, p: [...p], v: [...v], l: [...l], t: [0, 1].map(k => curve(C[k], T, bs2)), F, a }); was = a[2] - G;
    v[0] += a[0] * dt; v[1] += a[1] * dt; v[2] += (a[2] - G) * dt; for (const k of [0, 1, 2]) p[k] += v[k] * dt; if (T > 388 && p[2] < REST) { p[2] = REST; v[2] = Math.max(0, v[2]); }
  }
  return { h: p[2], got, flow };
}
// solves A x = b, both filled in place
function solve(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let m = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j; [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]]; for (let j = i + 1; j < n; j++) { const f = A[j][i] / A[i][i]; if (f) { for (let k = i; k < n; k++) A[j][k] -= f * A[i][k]; b[j] -= f * b[i]; } } } for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) b[i] -= A[i][k] * b[k]; b[i] /= A[i][i]; } return b; }
let R = null; const KEY = 1 / 20;
// p0, v0 = where it is and how fast at FROM. How well the air holds it is found by trial, so that it lights its engines at the right height. The lean is the one with the least turning and the least slant against the wind that still passes the marks: beside the tower when the engines light (if they fail it falls clear), in front of the open arms, and at rest between them. side = 1: it comes in along the line from the arms to the tower (Pad 1), not across it
export function prepare(p0, v0, side = 0) { if (R) return; REST = 4.25 - PAD.hang; LEGS[2][1] = 27 - PAD.hang; LEGS[3][1] = REST; const MARK = [BURN, 379, 383.2, 389], W = side ? [[-70, -225], [0, -36], [0, -11], [0, 0]] : [[215, -105], [3, -36], [.3, -11], [0, 0]];
  const wt = [[.02, .0], [.08, .1], [.5, .6], [12, 14]], C = [0, 1].map(k => Array(NK).fill(cl(v0[k] / v0[2], -.3, .3))); let drag = 1e-4;
  const miss = (r, k) => { const e = []; r.got.forEach((g, i) => { e.push((g[k] - W[i][k]) * wt[i][0], g[2 + k] * wt[i][1]); }); r.flow.forEach((f, i) => { if (FROM + i * GAP < BURN) e.push(f[k] * 1.2); }); return e; };
  const stiff = c => { const e = []; for (let i = 1; i < NK - 1; i++) e.push((c[i - 1] - 2 * c[i] + c[i + 1]) * 4); for (let i = 0; i < NK; i++) e.push(c[i] * .4 * (i > 10 ? 1 : .1)); for (const i of [NK - 4, NK - 3, NK - 2, NK - 1]) e.push(c[i] * 60); return e; };
  for (let it = 0; it < 6; it++) { let a = 5e-6, b = 4e-3; for (let i = 0; i < 14; i++) { drag = Math.sqrt(a * b); if (fly(p0, v0, drag, C, 1 / 20, [], null, BURN).h < LEGS[0][1]) a = drag; else b = drag; }
    const h = .004, r0 = fly(p0, v0, drag, C, 1 / 30, MARK), all = k => [...miss(r0, k), ...stiff(C[k])], e0 = [all(0), all(1)], J = [[], []];
    for (let i = 0; i < NK; i++) { const D = C.map(c => c.map((x, j) => j === i ? x + h : x)), r = fly(p0, v0, drag, D, 1 / 30, MARK); for (const k of [0, 1]) J[k].push([...miss(r, k), ...stiff(D[k])].map((x, j) => (x - e0[k][j]) / h)); }
    for (const k of [0, 1]) { const A = J[k].map((x, i) => J[k].map((y, j) => { let s = i === j ? 1e-6 : 0; for (let m = 0; m < x.length; m++) s += x[m] * y[m]; return s; })), g = J[k].map(x => { let s = 0; for (let m = 0; m < x.length; m++) s -= x[m] * e0[k][m]; return s; }); solve(A, g).forEach((d, i) => { C[k][i] = cl(C[k][i] + cl(d, -.2, .2), -.45, .45); }); } }
  R = []; fly(p0, v0, drag, C, DT, [], R); }
const o = { E: 0, N: 0, H: 0, le: 0, ln: 0, te: 0, tn: 0, F: 0, a: [0, 0, 0] };
export function at(T) { const x = cl((T - FROM) / KEY, 0, R.length - 1), i = Math.min(R.length - 2, Math.floor(x)), u = x - i, A = R[i], B = R[i + 1], m = (a, b) => a + (b - a) * u, k = 1 - sm(T, 386.6, 389);      // the arms take what is left of the way
  const h = KEY, q = j => { const a = A.p[j], b = B.p[j], c = A.v[j] * h, d = B.v[j] * h, w = u * u, z = w * u; return a * (2 * z - 3 * w + 1) + c * (z - 2 * w + u) + b * (3 * w - 2 * z) + d * (z - w); };
  o.E = q(0) * k; o.N = q(1) * k; o.H = REST + (q(2) - REST) * k; o.le = m(A.l[0], B.l[0]) * k; o.ln = m(A.l[1], B.l[1]) * k; o.te = m(A.t[0], B.t[0]) * k; o.tn = m(A.t[1], B.t[1]) * k; o.F = m(A.F, B.F); for (let j = 0; j < 3; j++) o.a[j] = m(A.a[j], B.a[j]); return o; }
// how hard its engines burn, 0 to 1 of what those that are lit can give
export const push = T => { const F = at(T).F; return T < THREE_ON ? cl(F / 95, .3, 1) : cl(F / 26, .2, 1); };
export const rows = () => R, forget = () => { R = null; };
