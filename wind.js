// The wind as something that flies feels it: how hard it blows at a height, the gusts on top of that, and how hard it pushes. What the weather looks like is worked out in fx.js; this takes its strength and its direction from there.
// Everything is in m/s and in the picture's own axes (x, z); h = metres above the ground
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
// The absurd sideways storm blows at 95 m/s. No rocket could be caught in that, so whatever flies feels at most this much of it
export const MOST = 18;
// The nearer the ground, the more it is slowed down: the usual power law for open land, from the 10 m at which wind is measured. High up it dies away, so that it plays no part in space
export const grow = h => Math.pow(cl(h, 10, 600) / 10, .14) * (1 - cl((h - 12e3) / 8e3, 0, 1));
// how hard a hull that stands upright is pushed across, per kilo and (m/s)²: the ship (as in solid.js) and the booster, which is heavier for its size
export const HULL = { ship: 9.81 / 77 ** 2, booster: 9.81 / 7744 };
export const push = (w, hull) => { const k = Math.hypot(w.x, w.z) * hull; return { x: w.x * k, z: w.z * k }; };
// weather = what blows (createWeather): dir and air.wind. start = where in its gusts it begins, so that no two flights are alike
export function createWind(weather, start = Math.random() * 1e4) {
  let t = start, on = true, along = 0, across = 0;
  const speed = () => on ? Math.min(MOST, weather.air.wind) : 0;
  // how much it swings, as a share of itself: little on a fair day, nearly half in a storm
  const rough = v => cl(.1 + v * .021, .1, .45);
  return {
    // the wind without its gusts: what a flight computer knows, and what the path in the landing game is drawn with
    mean: h => { const v = speed() * grow(h), d = weather.dir; return { x: d.x * v, z: d.z * v }; },
    at: h => { const s = speed(), v = s * grow(h), r = rough(s), a = v * (1 + r * along), b = v * r * across, d = weather.dir; return { x: d.x * a - d.z * b, z: d.z * a + d.x * b }; },
    // slow swells, and shorter gusts on top of them. Both stay between -1 and 1
    step(dt, active) { on = active; t += dt; along = .35 * Math.sin(t * .23) + .35 * Math.sin(t * .61 + 1) + .2 * Math.sin(t * 1.37 + 2) + .1 * Math.sin(t * 2.9 + 4); across = .3 * Math.sin(t * .31 + 3) + .2 * Math.sin(t * .83) + .1 * Math.sin(t * 1.9 + 5); },
    get on() { return on; }, get speed() { return speed(); }
  };
}
