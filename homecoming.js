// The booster's last fifty seconds, from about 20 km down into the arms. Not drawn by hand: a body with weight, drag, lift and engines is flown by an autopilot, worked out once when it is first asked for.
// It falls engines first and leans on the air to steer, aimed beside the tower. Thirteen engines stop the fall and bring it across, three take it down to the arms and in between them. It can only push where it is pointing, and it needs time to turn, so every move shows as a lean first.
// Metres east, north and up from the pad, as the film counts them; seconds on the mission clock
export const FROM = 340, BURN = 366, THREE_ON = 371.7, OFF = 389.12, REST = 4.25;
const G = 9.81, DT = 1 / 60, cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (x, a, b) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// where it wants to be, and how fast, at the end of each leg: [clock, east, north, up, speed east, north, up]
const LEGS = [[BURN, 235, -128, 1330, -30, 9, 0], [372.4, 70, -82, 262, -13, 7.5, -36, 0, 0, 2.5], [383.2, .8, -13.5, 27, -.7, 2.9, -5, .15, -.25, .4], [389, 0, 0, REST, 0, 0, -.3, 0, 0, 0]];
// a smooth way from one place, speed and push to the next: gives place, speed and push at u seconds of n
const way = (a, b, n, u) => { const x = u / n, q = [0, 0, 0]; const [p, v, c] = a, [P, V, C] = b, d = P - p - v * n - c * n * n / 2, e = (V - v - c * n) * n, f = (C - c) * n * n, k3 = 10 * d - 4 * e + f / 2, k4 = -15 * d + 7 * e - f, k5 = 6 * d - 3 * e + f / 2; q[0] = p + v * u + c * u * u / 2 + x ** 3 * (k3 + x * (k4 + x * k5)); q[1] = v + c * u + x * x * (3 * k3 + x * (4 * k4 + x * 5 * k5)) / n; q[2] = c + x * (6 * k3 + x * (12 * k4 + x * 20 * k5)) / (n * n); return q; };
const wind = (T, k) => .5 * Math.sin(T * .83 + k) + .3 * Math.sin(T * 1.71 + 2.2 * k) + .2 * Math.sin(T * 3.3 + 4.1 * k);
function fly(p0, v0, drag, out) {
  const p = [...p0], v = [...v0] , l = [v[0] / v[2], v[1] / v[2]].map(x => cl(x, -.4, .4)), w = [0, 0]; let leg = 0, from = null, t0 = 0, was = [0, 0, 0];
  for (let i = 0, T = FROM; ; i++, T = FROM + i * DT) {
    while (leg < LEGS.length - 1 && T >= LEGS[leg][0]) { leg++; from = [0, 1, 2].map(k => [p[k], v[k], leg === 1 ? (k < 2 ? 0 : 12) : was[k]]); t0 = T; } const L = LEGS[leg], tg = Math.max(L[0] - T, 2.5), rho = 1.225 * Math.exp(-Math.max(0, p[2]) / 7900), s = Math.hypot(...v), q = rho * s * s, burn = T >= BURN && T < OFF;
    // the push that would bring it there with that speed (while it falls: zero effort miss, as landing guidance does it; under its engines: along a smooth leg planned from where it really is), less what weight and air do by themselves
    const n0 = L[0] - t0, plan = leg && [0, 1, 2].map(k => { const f = u => way(from[k], [L[1 + k], L[4 + k], L[7 + k]], n0, Math.min(n0, T - t0 + u)), a = f(0), b = f(k < 2 ? .75 : 0); return b[2] + .55 * (a[0] - p[k]) + 1.25 * (a[1] - v[k]); });
    const want = plan || [0, 1, 2].map(k => 6 * (L[1 + k] - p[k] - v[k] * tg) / (tg * tg) - 2 * (L[4 + k] - v[k]) / tg), ax = [0, 1, 2].map(k => -drag * rho * s * v[k]), inc = [0, 1].map(k => l[k] + v[k] / Math.max(20, -v[2])), lift = 3.1e-4 * q; for (const k of [0, 1]) ax[k] -= lift * inc[k] - .35 * wind(T, k * 3 + 1) * Math.min(1, q / 4e3 + .25);
    let c, F = 0; if (!burn) { c = [0, 1].map(k => -v[k] / Math.max(20, -v[2]) - cl((want[k] + drag * rho * s * v[k]) / Math.max(4, lift), -.13, .13)); }
    else { const n = [want[0] - ax[0], want[1] - ax[1], Math.max(3, want[2] + G - ax[2])], lim = T < THREE_ON + .6 ? .3 : lim3(p[2]); c = [cl(n[0] / n[2], -lim, lim), cl(n[1] / n[2], -lim, lim)]; const up = Math.sqrt(1 - Math.min(.5, l[0] * l[0] + l[1] * l[1])); F = cl(n[2] / up, T < THREE_ON ? 28 : 5, T < THREE_ON ? 95 : 26) * sm(T, BURN, BURN + .5) * (1 - sm(T, OFF - .5, OFF)); }
    if (T > 387.5) c = c.map(x => x * (1 - sm(T, 387.5, 388.6)));
    // turning: fins and swinging engines work like a stiff spring with a damper, a little loose
    const f = burn ? 1.9 : 1.05, t = [0, 1].map(k => f * f * (c[k] - l[k]) - 1.5 * f * w[k] + .012 * wind(T * 1.3, k * 2 + 5)); for (const k of [0, 1]) { w[k] += t[k] * DT; l[k] += w[k] * DT; }
    const up = Math.sqrt(1 - l[0] * l[0] - l[1] * l[1]), a = [ax[0] + F * l[0], ax[1] + F * l[1], ax[2] + F * up]; if (out && i % 3 === 0) out.push({ T, p: [...p], v: [...v], l: [...l], t: [...t], F, a });
    was = a.map((x, k) => k < 2 ? x : x - G); if (T >= (out ? 392 : BURN)) return p[2]; v[0] += a[0] * DT; v[1] += a[1] * DT; v[2] += (a[2] - G) * DT; for (const k of [0, 1, 2]) p[k] += v[k] * DT;
    if (T > 388 && p[2] < REST) { p[2] = REST; v[2] = Math.max(0, v[2]); }
  }
}
const lim3 = h => .10 + .08 * sm(h, 20, 180);      // less, and it can no longer stop its sideways drift before the arms close
let R = null; const KEY = 1 / 20;
// p0, v0 = where it is and how fast at FROM. How well the air holds it is found by trial, so that it lights its engines at the right height
export function prepare(p0, v0) { if (R) return; let a = 5e-6, b = 4e-3; for (let i = 0; i < 30; i++) { const m = Math.sqrt(a * b); if (fly(p0, v0, m) < LEGS[0][3]) a = m; else b = m; } R = []; fly(p0, v0, Math.sqrt(a * b), R); }
const o = { E: 0, N: 0, H: 0, le: 0, ln: 0, te: 0, tn: 0, F: 0, a: [0, 0, 0] };
export function at(T) { const x = cl((T - FROM) / KEY, 0, R.length - 1), i = Math.min(R.length - 2, Math.floor(x)), u = x - i, A = R[i], B = R[i + 1], m = (a, b) => a + (b - a) * u, k = 1 - sm(T, 386.6, 389);      // the arms take what is left of the way
  const h = KEY, q = j => { const a = A.p[j], b = B.p[j], c = A.v[j] * h, d = B.v[j] * h, w = u * u, z = w * u; return a * (2 * z - 3 * w + 1) + c * (z - 2 * w + u) + b * (3 * w - 2 * z) + d * (z - w); };
  o.E = q(0) * k; o.N = q(1) * k; o.H = REST + (q(2) - REST) * k; o.le = m(A.l[0], B.l[0]) * k; o.ln = m(A.l[1], B.l[1]) * k; o.te = m(A.t[0], B.t[0]) * k; o.tn = m(A.t[1], B.t[1]) * k; o.F = m(A.F, B.F); for (let j = 0; j < 3; j++) o.a[j] = m(A.a[j], B.a[j]); return o; }
// how hard its engines burn, 0 to 1 of what those that are lit can give
export const push = T => { const F = at(T).F; return T < THREE_ON ? cl(F / 95, .3, 1) : cl(F / 26, .2, 1); };
export const rows = () => R;
