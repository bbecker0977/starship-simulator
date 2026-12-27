// Which Raptors burn, one by one. Every engine lights and shuts down on its own moment, so a landing burn goes 13, 5, 2, 1 the way it does on a webcast.
// Numbers: booster 0-2 centre, 3-12 middle ring, 13-32 outer ring; ship 0-2 sea level, 3-5 vacuum
const cl = v => Math.min(1, Math.max(0, v));
// Measured frame by frame from the engine maps on SpaceX's own webcasts of Flights 14, 15 and 16, which agree to about a tenth of a second (Flight 15's countdown was not in reach, so the start on the pad is Flight 14's and 16's):
// on the pad three batches within a quarter of a second. To stage: the middle ring but its engines 3 and 8, then every other engine of the outer ring .6 s later, then the rest .6 s after that; the last five stay lit through hot staging. 3.8 s after the first went out the ship lights: vacuum 1 and 3, sea level 1, vacuum 2, sea level 2 and 3.
// 9.1 s after the first went out the way back starts in the same three steps; the outer ring goes out as one after 12.5 s, the middle ring after 22.5 s, the centre after 36. Landing: centre, then the even and the odd ones of the middle ring; all but 3 and 8 go out after 5.6 s, those two after 19.8 s, the centre in the arms.
// Not a real failure copied: centre 1 stayed dark in Flight 16's landing, two of the middle ring in Flight 14's. Numbering is the graphic's, clockwise from the top
const FIRST = [2, 13, 20, 24, 25, 27, 28, 30], LATE = [4, 5, 8, 9, 14, 26, 32], KEEP = [5, 10], step3 = i => i < 13 ? 0 : i & 1 ? .62 : 1.24;
export const padAt = i => FIRST.includes(i) ? -1.6 : LATE.includes(i) ? -1.36 : -1.43, STAGE = 138.3;
const span = i => i < 3 ? [[padAt(i), i ? 183.25 : 183.6], [366, 389.12]]
  : i < 13 ? [[padAt(i), KEEP.includes(i) ? 169.9 : STAGE], ...(KEEP.includes(i) ? [] : [[STAGE + 9.1, 169.9]]), [i & 1 ? 366.23 : 366.13, KEEP.includes(i) ? 385.8 : i === 3 ? 371.75 : 371.6]]
  : [[padAt(i), STAGE + step3(i)], [STAGE + 9.1 + step3(i), 159.9]];
const SPANS = Array.from({ length: 33 }, (_, i) => span(i));
export const boosterOn = (i, T) => SPANS[i].some(([a, b]) => T >= a && T < b);
// seconds after the word is given until each one lights, when it is not the film that says so
export const LAG = { boost: Array.from({ length: 33 }, (_, i) => i < 3 ? 0 : i < 13 ? i & 1 ? .23 : .13 : step3(i) + .1), six: [.13, .47, .47, 0, .27, 0], three: [1, .6, 0], five: i => i < 3 || KEEP.includes(i) };
// where the rings stand to each other: each engine of the middle ring looks out between two of the outer ones [how many, metres from the middle, turned by]. Bells are 1.3 m wide, so 20 of them need a ring of more than 4.2 m. Where the figures come from: docs/accuracy.md
export const RINGS = [[3, 1.1, .8901], [10, 2.5, .15708], [20, 4.4, 0]];
// the ship: all six out at once at the end of the climb; one to brake out of orbit; three to land, lit .4 to .6 s apart, and out again in the opposite order (Flight 15's catch)
export const shipOn = (i, T) => T < 520 ? T >= STAGE + LIT + LAG.six[i] && T < 488.1 : T < 80000 ? i === 0 : i < 3 && T >= 81106.5 + LAG.three[i] && T < [81121.9, 81128.2, 81129.6][i];
// How much is left at any moment of the filmed flight, added up engine by engine from the flow of the Raptors that burn (see flight.js), for whichever versions are fitted. The burn times are SpaceX's; how far they are throttled down is not published.
// Assumed: about 42% on the way back, 60% in the landing burns, less push round max Q; the climb then gets the throttle that leaves just what the way home takes, plus a reserve
const HOME_B = T => T < 145 ? .42 : T < 184 ? .42 : T < 373 ? .7 : .6, DIPQ = T => 1 - .22 * Math.max(0, 1 - Math.abs(T - 56) / 14), budgets = {};
const budget = () => budgets[VEH.propS + '|' + VEH.propB + '|' + VEH.mS + '|' + VEH.mB] ??= (() => {
  const h = .25, one = VEH.mB / 33, n = T => { let c = 0; for (let i = 0; i < 33; i++) if (boosterOn(i, T)) c++; return c; }, sum = (a, b, f) => { const l = [0]; for (let T = a; T < b; T += h) l.push(l[l.length - 1] + f(T + h / 2) * h); return l; }, at = (l, a, T) => { const x = cl((T - a) / h / (l.length - 1)) * (l.length - 1), i = Math.min(l.length - 2, x | 0); return l[i] + (l[i + 1] - l[i]) * (x - i); };
  const up = sum(-3, 140, T => n(T) * one * DIPQ(T)), back = sum(140, 390, T => n(T) * one * HOME_B(T)), end = l => l[l.length - 1], keep = Math.max(end(back) + VEH.propB * .006, 0), kB = Math.min(1, (VEH.propB - keep) / end(up));
  const s1 = VEH.mS / 6, m = T => { let c = 0; for (let i = 0; i < 6; i++) if (shipOn(i, T)) c++; return c; }, climb = sum(140, 489, T => m(T) * s1), trim = 20 * s1 * .5, deo = 10 * s1 * .5, rest = VEH.propS * .02, kS = Math.min(1, (VEH.propS - VEH.HS - trim - deo - rest) / end(climb)), land = sum(81106, 81132, T => m(T) * s1 * .5);
  return { kB, kS, meco: 1 - kB * end(up) / VEH.propB, booster: T => (T < 140 ? VEH.propB - kB * at(up, -3, T) : VEH.propB - kB * end(up) - at(back, 140, T)) / VEH.propB,
    ship: T => { const main = VEH.propS - VEH.HS - kS * at(climb, 140, T) - trim * cl((T - 1556) / 20) - deo * cl((T - 77727) / 10), out = Math.min(VEH.HS, at(land, 81106, T)); return { kg: Math.max(0, main) + VEH.HS - out, out }; } }; })();
export const fuelAt = T => { const b = budget(), s = b.ship(T); return { booster: b.booster(T), ship: s.kg / VEH.propS, ...split(s.kg, s.out), kB: b.kB, kS: b.kS, meco: b.meco }; };
// a set of engines with a level each: quick to light, quicker to go out. out = seconds since it went out (99 = long ago), age = seconds since it was lit, rich = burning its own copper: green
export function bank(n) {
  const lv = new Float32Array(n), age = new Float32Array(n).fill(99), out = new Float32Array(n).fill(99), was = new Array(n).fill(false), rich = new Float32Array(n);
  return { lv, out, age, rich, n: 0, lit: [], set(on, dt, jump) {
    let c = 0; this.lit.length = 0; for (let i = 0; i < n; i++) { const q = !!on(i); if (q) { c++; this.lit.push(i); } if (jump) { lv[i] = q ? 1 : 0; out[i] = age[i] = 99; } else { if (was[i] && !q && lv[i] > .3) out[i] = 0; else out[i] = q ? 99 : Math.min(99, out[i] + dt); age[i] = !q ? 0 : was[i] ? Math.min(99, age[i] + dt) : 0; lv[i] = cl(lv[i] + (q ? dt / .4 : -dt / .18)); } was[i] = q; } this.n = c; return c; } };
}

// no Three.js in here: the page for OBS draws the engine lights with it too
import { VEH, split, LIT, APART } from './flight.js';
export { LIT, APART };
