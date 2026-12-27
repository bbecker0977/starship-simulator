// Collisions between the two transporters on the road, seen from above: solid rectangles that push each other away. Plain numbers, no Three.js, so test.mjs can run it.
// A body = { x, z, yaw, vx, vz, om, m: mass (kg), k: how lazily it turns (radius of gyration, squared), boxes: [middle x, middle z, half width, half length] in its own frame }. Headings turn local +z, as in roll.js.
// Sizes follow the models in spmt.js: the transporter reaches from its power pack to the hoses at the front, the stand from foot to foot.
export const RIG = [0, -1.45, 3.98, 10], STAND = [0, 0, 7.65, 7.8];
// Limits, both estimates: how much energy the two frames can crush before the stands let go of what they carry (about 40 km/h between two loaded pairs), and how much a hull of 4 mm steel takes when another one leans on it
export const CRASH = 12e6, HULL = 1e6;
const BOUNCE = .15, GRIP = .4;      // steel frames crumple more than they spring back
const corners = (b, [cx, cz, w, l]) => { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), at = (x, z) => [b.x + x * c + z * s, b.z - x * s + z * c]; return { m: at(cx, cz), ax: [[c, -s], [s, c]], h: [w, l], p: [at(cx - w, cz - l), at(cx + w, cz - l), at(cx + w, cz + l), at(cx - w, cz + l)] }; };
const inside = (q, [x, z]) => q.ax.every((a, i) => Math.abs((x - q.m[0]) * a[0] + (z - q.m[1]) * a[1]) <= q.h[i] + 1e-6), reach = (q, n) => q.h[0] * Math.abs(q.ax[0][0] * n[0] + q.ax[0][1] * n[1]) + q.h[1] * Math.abs(q.ax[1][0] * n[0] + q.ax[1][1] * n[1]);
// where two bodies overlap: n points from a to b, d = how deep, p = the middle of the contact. null when they are apart
export function touch(a, b) {
  let best = null;
  for (const i of a.boxes) for (const j of b.boxes) {
    const A = corners(a, i), B = corners(b, j), dx = B.m[0] - A.m[0], dz = B.m[1] - A.m[1]; let d = Infinity, n = null;
    for (const x of [...A.ax, ...B.ax]) { const s = dx * x[0] + dz * x[1], o = reach(A, x) + reach(B, x) - Math.abs(s); if (o <= 0) { n = null; break; } if (o < d) { d = o; n = s < 0 ? [-x[0], -x[1]] : x; } }
    if (!n || best && best.d >= d) continue; const l = [...A.p.filter(p => inside(B, p)), ...B.p.filter(p => inside(A, p))], p = l.length ? [0, 1].map(k => l.reduce((s, q) => s + q[k], 0) / l.length) : [(A.m[0] + B.m[0]) / 2, (A.m[1] + B.m[1]) / 2]; best = { d, n, p };
  }
  return best;
}
// one knock at that place. Changes how both move and gives back how fast they met there (m/s) and the energy that went into bending steel (J)
export function knock(a, b, { n, p }) {
  const at = o => { const rx = p[0] - o.x, rz = p[1] - o.z; return { rx, rz, vx: o.vx + o.om * rz, vz: o.vz - o.om * rx }; }, A = at(a), B = at(b), turn = (o, r, n) => (n[0] * r.rz - n[1] * r.rx) ** 2 / (o.m * o.k);
  const ux = A.vx - B.vx, uz = A.vz - B.vz, v = ux * n[0] + uz * n[1]; if (v <= 0) return { v: 0, E: 0 };
  const give = n => 1 / a.m + 1 / b.m + turn(a, A, n) + turn(b, B, n), e = v > .3 ? BOUNCE : 0, J = (1 + e) * v / give(n), t = [-n[1], n[0]], w = ux * t[0] + uz * t[1], F = Math.max(-GRIP * J, Math.min(GRIP * J, w / give(t))), jx = J * n[0] + F * t[0], jz = J * n[1] + F * t[1];
  for (const [o, r, s] of [[a, A, -1], [b, B, 1]]) { o.vx += s * jx / o.m; o.vz += s * jz / o.m; o.om += s * (jx * r.rz - jz * r.rx) / (o.m * o.k); }
  return { v, E: .5 * v * v * (1 - e * e) / give(n) };
}
// the nearest points of two straight lines from p to q in space, as shares of their length, and how far apart they are
export function nearest(p1, q1, p2, q2) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], one = x => Math.max(0, Math.min(1, x));
  const u = sub(q1, p1), v = sub(q2, p2), r = sub(p1, p2), a = dot(u, u), e = dot(v, v), b = dot(u, v), c = dot(u, r), f = dot(v, r), D = a * e - b * b; let s = D > 1e-6 * a * e ? one((b * f - c * e) / D) : 1, t = (b * s + f) / e; if (t < 0 || t > 1) { t = one(t); s = one((b * t - c) / a); }
  const w = [0, 1, 2].map(i => r[i] + u[i] * s - v[i] * t); return { s, t, w, d: Math.hypot(...w) };
}
