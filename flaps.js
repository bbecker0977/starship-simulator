// The ship's four flaps. Each one is a plate on a hinge that lies along the hull, and all it can do is fold: 0 = straight out, more = folded back towards the side without the shield. The air pushes square on the plate, harder the more it faces the wind,
// and what turns the ship is that push times where it sits: nose up or down is the front pair against the rear pair, a roll is left against right, and a turn to the side comes from the slanted push of folded flaps, front one side and rear the other.
// Known: size, place and hinge lines, measured on photos for the model (Version 1 has the bigger, lower front pair). They steer by changing their drag, not like wings.
// The air is never quite still: small gusts nudge the hull all the time, and that is why the flaps keep moving a little.
// Assumed, because it is not published: how strong those gusts are (GUST, as a share of what the flaps can do); CN = how hard air pushes on a flat plate; 50 degrees a second; how far they fold; the middle setting REST. And that the hull itself is in balance with the flaps in that middle setting, however much propellant is left
const cl = (v, a, b) => v < a ? a : v > b ? b : v, CN = 1.3, GUST = .16, SPEED = 50 * Math.PI / 180;
export const REST = [.5, .5, .62, .62], MOST = [1.35, 1.35, 1.42, 1.42];
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// outline in the flap's own plane (x = away from the hinge, y = along it): its area and its middle
const plate = P => { let A = 0, x = 0, y = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; A += c / 2; x += (p[0] + q[0]) * c / 6; y += (p[1] + q[1]) * c / 6; }); return { A: Math.abs(A), x: x / A, y: y / A }; };
// a = foot of the hinge, b = a point further up it, o = a point straight out from the foot; all for the right side, in the ship's own axes (x = right, y = up the hull, z = the side without the shield)
const make = (P, a, b, o) => { const Y = norm(b.map((v, i) => v - a[i])), X = norm(o.map((v, i) => v - a[i])), Z = cross(X, Y), g = plate(P); return [1, -1].map(s => ({ s, A: g.A, X, Z, p: a.map((v, i) => v + Y[i] * g.y), arm: g.x })); };
const AFT = make([[.04, .12], [3.3, .12], [3.3, 8.6], [.04, 13.7]], [5.15, 0, 0], [5.15, 1, 0], [6.15, 0, 0]);
const NEW = [...make([[.04, -.1], [3, -1.98], [3.64, -.19], [.04, 5.58]], [4.175, 43.368, .638], [3.868, 44.318, .596], [5.051, 43.668, 1.016]), ...AFT], OLD = [...make([[.04, 0], [3.3, -.86], [3.98, 1.95], [.04, 7.55]], [4.709, 39.544, .087], [4.51, 40.525, .084], [5.688, 39.743, .139]), ...AFT];
export const AREA = v => (v === 1 ? OLD : NEW).map(f => f.A);
export function createFlaps(version = () => 3) {
  const a = [...REST], to = [...REST], f = [0, 0, 0], t = [0, 0, 0], F = [0, 0, 0], Q = [0, 0, 0], base = [0, 0, 0], can = [0, 0, 0], top = [0, 0, 0], one = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], O = [0, 0, 0], gust = [0, 0, 0]; let L = NEW, wind = O, rho = 0, H = null;
  // the push on flap i at this angle, and the turn it gives: into t (rad/s²) and f (N). w = how the ship is turning: a flap that swings into the wind is pushed back, which calms the ship all by itself
  const push = (i, th, w) => { const q = L[i], c = Math.cos(th), s = Math.sin(th), N = [(q.Z[0] * c - q.X[0] * s) * q.s, q.Z[1] * c - q.X[1] * s, q.Z[2] * c - q.X[2] * s], r = [(q.p[0] + (q.X[0] * c + q.Z[0] * s) * q.arm) * q.s, q.p[1] + (q.X[1] * c + q.Z[1] * s) * q.arm - H.cg, q.p[2] + (q.X[2] * c + q.Z[2] * s) * q.arm];
    const v = (wind[0] - (w[1] * r[2] - w[2] * r[1])) * N[0] + (wind[1] - (w[2] * r[0] - w[0] * r[2])) * N[1] + (wind[2] - (w[0] * r[1] - w[1] * r[0])) * N[2], k = .5 * rho * CN * q.A * v * Math.abs(v);
    f[0] = N[0] * k; f[1] = N[1] * k; f[2] = N[2] * k; t[0] = (r[1] * f[2] - r[2] * f[1]) / H.tilt; t[1] = (r[2] * f[0] - r[0] * f[2]) / H.roll; t[2] = (r[0] * f[1] - r[1] * f[0]) / H.tilt; return t; };
  const me = { a, to, F, top, on: 0,
    // the wind on the ship now, in its own axes (m/s), and how thick the air is. Works out how hard the four can turn it at most: round x (nose up and down), y (roll) and z (sideways)
    air(W, r, h) { wind = W; rho = r; H = h; L = version() === 1 ? OLD : NEW; me.q = .5 * r * (W[0] * W[0] + W[1] * W[1] + W[2] * W[2]); base.fill(0); for (let i = 0; i < 4; i++) { push(i, REST[i], O); for (let k = 0; k < 3; k++) base[k] += t[k]; }
      const far = [[0, 0], [0, 0], [0, 0]]; for (let i = 0; i < 4; i++) { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const u of [0, .4, .8, 1.2, MOST[i]]) { push(i, u, O); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], t[k]); hi[k] = Math.max(hi[k], t[k]); } } for (let k = 0; k < 3; k++) { far[k][0] += lo[k]; far[k][1] += hi[k]; } }
      for (let k = 0; k < 3; k++) top[k] = .6 * Math.max(0, Math.min(far[k][1] - base[k], base[k] - far[k][0])); /* not all three at once: some is kept back */ return top; },
    // moves the flaps for h seconds towards the setting that turns the ship as asked (rad/s²), and gives back the turn they bring at this moment. me.can = what the setting they are heading for will bring
    turn(want, w, h) {
      want = want.map((v, k) => cl(v, -top[k], top[k])); /* asked for more than they have one way round, they would give up the other two for it */ const e = [0, 0, 0], s = top.map(v => 1 / Math.max(v, .003)); for (let k = 0; k < 3; k++) e[k] = want[k] + base[k]; for (let i = 0; i < 4; i++) { push(i, to[i], w); for (let k = 0; k < 3; k++) { one[i][k] = t[k]; e[k] -= t[k]; } }
      for (let n = 0; n < 5; n++) for (let i = 0; i < 4; i++) { const d = to[i] > .7 ? -.03 : .03, b = one[i]; push(i, to[i] + d, w); let g = .01 * (REST[i] - to[i]), G = .01; for (let k = 0; k < 3; k++) { const j = (t[k] - b[k]) / d * s[k]; g += j * e[k] * s[k]; G += j * j; } const u = cl(to[i] + cl(g / G, -.35, .35), 0, MOST[i]); to[i] = u; push(i, u, w); for (let k = 0; k < 3; k++) { e[k] += b[k] - t[k]; b[k] = t[k]; } }
      for (let k = 0; k < 3; k++) can[k] = want[k] - e[k]; Q.fill(0); F.fill(0); for (let i = 0; i < 4; i++) { a[i] += cl((to[i] - a[i]) * (1 - Math.exp(-h * 12)), -SPEED * h, SPEED * h); push(i, a[i], w); for (let k = 0; k < 3; k++) { Q[k] += t[k]; F[k] += f[k]; } push(i, REST[i], O); for (let k = 0; k < 3; k++) F[k] -= f[k]; } { const m = Math.exp(-h / .7), r = Math.sqrt(12 * (1 - m * m)); for (let k = 0; k < 3; k++) { gust[k] = gust[k] * m + (Math.random() - .5) * r; Q[k] += GUST * top[k] * gust[k] - base[k]; } } me.on += (1 - me.on) * (1 - Math.exp(-h * 2)); return Q; },
    can,
    // no air worth the name: back to the middle
    rest(h) { F.fill(0); top.fill(0); me.q = 0; me.on *= Math.exp(-h * 2); for (let i = 0; i < 4; i++) { to[i] = REST[i]; a[i] += cl(REST[i] - a[i], -SPEED * h, SPEED * h); } } };
  return me;
}
