// Refueling in the Orbit scene, as a film: the tanker waits in its orbit and your ship flies to it, docks, fills up and leaves again. Plain numbers, no pictures.
// Known: a tanker filled by other flights waits in orbit and the ship that needs the propellant comes to it and docks (NASA's plan for the Moon lander); bare side to bare side, noses the same way; a small steady push settles the liquid, and pressure moves it across (see rendezvous.js for the ports).
// Not published, so assumed: from how far below it comes, all speeds, distances and times, and which engines burn. The way up is a real one: half a lap from a lower, faster orbit (Clohessy and Wiltshire's equations). It ends at the tanker's height with a few metres per second too little, and the thrusters make up for those.
// The long stretches are hurried: the way up takes three quarters of an hour, the filling would take hours.
import { SEP, CARRY, PUMP } from './rendezvous.js';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (t, a, b) => { const u = cl((t - a) / (b - a)); return u * u * (3 - 2 * u); }, soft = (t, a, b) => { const u = cl((t - a) / (b - a)); return u * u * u * (u * (6 * u - 15) + 10); };
// LOW = how far below the tanker it starts, HOLD = where it stops first, NEAR = where the probes come out: metres between the middles of the two. OFF = how far it still has to shift along then
const LOW = 4e4, HOLD = 110, NEAR = SEP + 26, OFF = 4, HURRY = 2.2;
// second of the film at which each part begins
export const AT = { turn: 0, burn: 9.5, coast: 13, brake: 29, hold: 37, near: 39, look: 50, final: 56, soft: 69, settle: 74, flow: 81, drain: 105, part: 110, clear: 118, burn2: 128, away: 135, back: 143, end: 152 };
export const SAY = { turn: 'Turning for the burn', burn: 'Burn: climbing to the tanker', coast: 'Catching up, time runs faster', brake: 'Thrusters: slowing down', hold: 'Below the tanker', near: 'Thrusters: moving in', look: 'Waiting, probes coming out', final: 'Docking', soft: 'Latching', settle: 'Settling the liquid', flow: 'Filling up, time runs faster', drain: 'Emptying the lines', part: 'Letting go', clear: 'Thrusters: backing away', burn2: 'Burn: leaving the tanker', away: 'Leaving the tanker behind', back: 'Turning back' };
const PARTS = Object.keys(SAY);
export const LOAD = CARRY;      // what the tanker holds at the start, kg
// the ship's thrusters: from, to, push along the hull, push towards the tanker
const JETS = [[29, 36.6, .9, 0], [39, 40.6, 0, .8], [39.6, 40.4, .6, 0], [47.6, 49.8, 0, -.8], [48, 48.8, -.6, 0], [56, 57.6, 0, .5], [61, 61.3, 0, -.5], [64, 64.3, .5, 0], [66, 68.6, 0, -.4], [110.2, 111.4, 0, -.6], [118, 120.4, 0, -.9], [125.4, 127.6, 0, .8]];
// n = how fast it goes round, radians per second
export function createRefuel(n) {
  const m = { ph: '', t: 0, lock: false, probes: 0, rate: 0, settle: false, fuel: LOAD, shown: 0, push: [0, 0, 0], d: [0, 0, 0], n: [0, 0, 0], b: [0, 0, 0] }, me = { t: 0, m, along: 0, up: 0, lapse: 1, turn: 0, view: 0, en: 0, engines: 0, jet: [0, 0], fill: 0, over: false, ph: 'turn' };
  const T1 = AT.brake - AT.coast, TB = AT.hold - AT.brake, V = .25 * LOW * n * HURRY, ANG = Math.PI - n * HURRY * TB;
  // where the ship is, seen from the tanker, at an angle on its way up: [up, along], shifted so that the thrusters find it where they need it
  const way = q => [-HOLD - LOW / 2 * (1 + Math.cos(q)), .75 * LOW * (q - ANG) + LOW * (Math.sin(q) - Math.sin(ANG)) + V * TB / 2 - OFF];
  const herm = (u, h, a, va, b, vb) => { const u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + va * h * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + vb * h * (u3 - u2); };
  const where = t => {      // the ship from the tanker, and how fast time runs
    if (t < AT.coast) { const p = way(0); return [p[0], p[1] + 1.5 * LOW * n * (t - AT.coast), 1]; }
    if (t < AT.brake) { const u = (t - AT.coast) / T1, v = n * HURRY, rest = ANG - v * T1; return [...way(v * T1 * u + rest * (1 - (1 - u) ** 3 * (1 + 3 * u))), (v + rest / T1 * 12 * u * (1 - u) ** 2) / n]; }
    if (t < AT.hold) { const u = (t - AT.brake) / TB, a = way(ANG), vx = LOW / 2 * Math.sin(ANG) * n * HURRY, vy = LOW * (.75 + Math.cos(ANG)) * n * HURRY; return [herm(u, TB, a[0], vx, -HOLD, 0), herm(u, TB, a[1], vy, -OFF, 0), 1 + (HURRY - 1) * (1 - u)]; }
    if (t < AT.part) return [-(HOLD + (NEAR - HOLD) * soft(t, AT.near, AT.look) + (SEP - NEAR) * soft(t, AT.final, AT.soft)), -OFF * (1 - sm(t, 39.6, 48.8)), 1];
    // away again: down first, then ahead on all six engines
    const up = -(SEP + 6 * sm(t, AT.part, AT.clear + 2) + 240 * soft(t, AT.clear, AT.burn2)), b = Math.max(0, t - AT.burn2 - .6), L = AT.away - AT.burn2 - .6, acc = 7, f = Math.max(0, t - AT.away), k = 1 + 24 * sm(t, AT.away, AT.back); return [up, b < L ? acc * b * b / 2 : acc * L * (L / 2 + f + 12 * f * f / (AT.back - AT.away)), k];
  };
  me.go = dt => {
    const t = me.t = Math.min(AT.end, me.t + dt); let ph = PARTS[0]; for (const p of PARTS) if (t >= AT[p]) ph = p; me.ph = ph; me.over = t >= AT.end;
    const [x, y, k] = where(t); me.up = -x; me.along = -y; me.lapse = k; me.turn = soft(t, .5, 9) * (1 - soft(t, AT.back, AT.end - .5)); me.view = sm(t, 0, 5) * (1 - sm(t, AT.back, AT.end));
    me.en = t >= AT.burn && t < AT.coast ? .75 : t >= AT.burn2 && t < AT.away ? .9 : 0; me.engines = t < AT.look ? 1 : 6;      // one in the middle is plenty for the nearly empty ship; the full one is eight times as heavy
    me.jet[0] = me.jet[1] = 0; for (const [a, b, h, u] of JETS) if (t >= a && t < b) { me.jet[0] += h; me.jet[1] += u; }
    me.fill = sm(t, AT.flow, AT.drain) * .5 + .5 * cl((t - AT.flow) / (AT.drain - AT.flow));
    m.ph = ph; m.lock = t >= AT.soft && t < AT.part; m.t = ph === 'settle' ? 5 + 40 * (t - AT.settle) / (AT.flow - AT.settle) : ph === 'drain' ? 4 * (t - AT.drain) : t - AT[ph]; m.probes = sm(t, AT.look, AT.look + 5) * (1 - sm(t, AT.part + 2, AT.part + 7)); m.settle = t > AT.settle + 1 && t < AT.drain; m.rate = PUMP * sm(t, AT.flow, AT.flow + 2) * (1 - sm(t, AT.drain - 2, AT.drain));
    return me;
  };
  return me.go(0), me;
}
