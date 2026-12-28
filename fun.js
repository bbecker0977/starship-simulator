// The score of the landing game.

// ---------- the score of a catch. Best = slow, upright and in the middle, with fuel to spare
export const LIMIT = { v: 8, side: 4.5, tilt: .2, off: 5.5 };
// extra = the points for a well-timed flip, up to 20; then the landing itself counts for the other 80
export function judge({ v, side, tilt, off, fuel, extra }) {
  if (v > LIMIT.v || side > LIMIT.side || tilt > LIMIT.tilt) return { ok: false, why: v > LIMIT.v ? `Came into the arms at ${Math.round(v * 3.6)} km/h and tore them off` : tilt > LIMIT.tilt ? `Came into the arms leaning ${Math.round(tilt * 57.3)}°` : `Slid into the arms sideways at ${Math.round(side * 3.6)} km/h` };
  const up = (x, good, bad) => 1 - Math.min(1, Math.max(0, (x - good) / (bad - good))), k = extra == null ? 1 : .8, got = [40 * up(v, 1.5, LIMIT.v), 30 * up(off, .7, LIMIT.off), 15 * up(tilt, .03, LIMIT.tilt), 15 * Math.min(1, fuel / .35)].map(n => n * k), all = got.reduce((a, b) => a + b, extra ?? 0);
  // whole points for speed, middle, upright, fuel and timing, rounded one after the other so that they add up to the score exactly
  let sum = 0; const parts = [...got, ...(extra == null ? [] : [extra])].map((n, i) => { const a = Math.round(sum); sum += n; return [Math.round(sum) - a, i < 4 ? [40, 30, 15, 15][i] * k : 20]; });
  return { ok: true, score: Math.round(all), parts, word: all > 92 ? 'Perfect catch' : all > 75 ? 'Great catch' : all > 50 ? 'Good catch' : 'Caught, just' };
}

// ---------- how much the landing game helps. In the last one nothing holds the ship: it starts belly down, and the keys only push the nose
// how much the game does for you: [name, one line about it, steering, flip or lighting the engines, throttle]
export const ASSIST = [['Easy', 'It lines itself up. You nudge it.', 'Lines itself up', 'Automatic', 'Automatic'], ['Normal', 'You steer and time the flip. It stops when you let go.', 'Stops when you let go', 'You time it', 'Automatic'], ['Hard', 'It keeps drifting until you stop it. The throttle is yours too.', 'Keeps drifting', 'You time it', 'Yours, with a guide'], ['No help', 'All yours. Even the lean stays until you take it out.', 'Keeps leaning and drifting', 'You fly it', 'Yours, with a guide']];
