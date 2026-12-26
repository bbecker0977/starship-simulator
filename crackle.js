// Crackle and the two quiet one-off sounds, made at run time: pure functions, no recordings, the same in node and in the browser.
// Shaped after measurements of Super Heavy ascents (Flights 2, 5 and 15): steep-fronted sawtooth waves, bunched, a few of them far stronger than the rest.
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// a seamless loop of n samples. rate: shocks a second; swing: how strongly its loudness wanders; body: the torn noise under each bunch, against the shocks
export function crackleLoop(n, { seed = 1, sr = 48000, rate = 22, spread = .5, body = .22, bunch = 2.6, cap = 2.6 } = {}) {
  const o = new Float32Array(n), r = rng(seed), gs = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283185307 * r()), sec = n / sr, add = (i, v) => { i %= n; o[i < 0 ? i + n : i] += v; };
  const shock = (t, a) => { const s = Math.round(t * sr), up = 1 + Math.floor(3 * r() * r()), tau = (.0007 + .0021 * r()) * sr, pre = (.0005 + .0012 * r()) * sr, dip = .3 + .3 * r(), L = Math.ceil(tau * 8), K = Math.ceil(pre * 6);
    for (let i = -K; i < 0; i++) add(s + i, -a * dip * Math.exp(i / pre));                                              /* the pressure sinks ... */
    for (let i = 0; i < L; i++) { const x = i / tau, v = .3 * Math.exp(-i / (.00012 * sr)) + .7 * (1 - x) * Math.exp(-x); add(s + i, a * (i < up ? -dip + (v + dip) * (i + 1) / (up + 1) : v)); } };      /* ... jumps within a few samples, and falls back past zero */
  const N = Math.round(sec * rate / bunch), env = new Float32Array(Math.ceil(n / 64) + 1), E = env.length - 1;
  for (let b = 0; b < N; b++) { const t0 = (b + r()) / N * sec, big = Math.exp(gs() * spread * .75), m = 1 + Math.floor(-Math.log(r() + 1e-9) * (bunch - .5)); let t = t0;
    for (let k = 0; k < m; k++) { shock(t, Math.min(cap, big * Math.exp(gs() * spread * .66))); t += .0025 - Math.log(r() + 1e-9) * .011; }
    const len = Math.ceil((t - t0 + .05) * sr / 64), s = Math.floor(t0 * sr / 64); for (let i = -4; i < len * 2; i++) { const k = ((s + i) % E + E) % E; env[k] += Math.min(3, big) * (i < 0 ? (i + 5) / 5 : Math.exp(-i / len * 2.2)); } }
  if (body) { let a = 0, b = 0, c = 0; const warm = 4000, f1 = 1 - Math.exp(-6.283 * 900 / sr), f2 = 1 - Math.exp(-6.283 * 90 / sr), src = new Float32Array(n); for (let i = 0; i < n; i++) src[i] = r() * 2 - 1;
    for (let i = -warm; i < n; i++) { const w = src[(i + n) % n]; a += (w - a) * f1; b += (a - b) * f1; c += (b - c) * f2; if (i >= 0) { const p = i / 64, k = Math.floor(p), e = env[k % E] + (env[(k + 1) % E] - env[k % E]) * (p - k); o[i] += (b - c) * e * body * 9; } } }
  let m = 0, s = 0; for (const v of o) m += v; m /= n; for (let i = 0; i < n; i++) { o[i] -= m; s += o[i] * o[i]; } s = .1 / Math.sqrt(s / n); for (let i = 0; i < n; i++) o[i] *= s; return o;      /* -20 dB rms; the strongest shocks stay under 2.5 */
}
// noise between two corner frequencies with a given loudness over time
const wash = (sec, lo, hi, env, seed, sr) => { const n = Math.round(sec * sr), o = new Float32Array(n), r = rng(seed), h = 1 - Math.exp(-6.283 * hi / sr), l = 1 - Math.exp(-6.283 * lo / sr); let a = 0, b = 0, c = 0, d = 0, s = 0; for (let i = 0; i < n; i++) { a += (r() * 2 - 1 - a) * h; b += (a - b) * h; c += (b - c) * l; d += (b - c - d) * l; o[i] = b - c - d; s += o[i] * o[i]; } s = 1 / Math.sqrt(s / n); for (let i = 0; i < n; i++) o[i] *= s * env(i / sr) * Math.min(1, (n - i) / (.4 * sr)); return o; };
// the ship's six engines lighting against the booster, as the structure would carry it: a swell without any note in it
export const stagePush = (sr = 48000) => wash(2.6, 24, 110, t => .2 * (1 - Math.exp(-t / .12)) * Math.exp(-t / .75), 5, sr);
// after a catch: no clang. The engine noise is gone within a second and a hiss at 1 to 4 kHz comes up behind it, then thins out
export const catchHiss = (sr = 48000) => wash(6.5, 1100, 3600, t => .1 * (1 - Math.exp(-Math.max(0, t - .5) / .7)) * Math.exp(-Math.max(0, t - 2.2) / 1.7), 9, sr);

// thunder: the sound of every bend of a channel kilometres long, one after the other. near = 1: it opens with a crack; 0: far away only the low roll is left, because air swallows the high notes
export function thunder(sr, { seed = 1, near = 0, sec = 7 } = {}) {
  const n = Math.round(sr * sec), o = new Float32Array(n), e = new Float32Array(n), r = rng(seed), start = near ? .02 : .25, claps = near ? 26 : 18;
  for (let i = 0; i < claps; i++) { const t = start + (sec - 2.2) * Math.pow(r(), near ? 2.4 : 1.6) * (i ? 1 : 0), a = (i ? .25 + .75 * r() : near ? 1.5 : .6) * Math.exp(-t * (near ? .55 : .4)), up = (near ? .004 + .05 * r() * Math.min(1, t) : .08 + .25 * r()) * sr, tau = (near ? .09 + .5 * r() * Math.min(1, .3 + t) : .35 + .6 * r()) * sr, s = Math.round(t * sr); for (let k = 0; s + k < n && k < up + tau * 6; k++) e[s + k] += a * (k < up ? k / up : Math.exp((up - k) / tau)); }
  let a = 0, b = 0, c = 0, d = 0, m = 0; for (let i = 0; i < n; i++) { const t = i / sr, f = near ? 90 + 2600 * Math.exp(-t * 3.2) + 260 * Math.exp(-t * .5) : 75 + 130 * Math.exp(-t * .6), k = 1 - Math.exp(-6.283 * f / sr), l = 1 - Math.exp(-6.283 * 24 / sr); a += (r() * 2 - 1 - a) * k; b += (a - b) * k; c += (b - c) * l; d += (b - c - d) * l; o[i] = (b - c - d) / Math.sqrt(k) * e[i] * Math.min(1, (n - i) / (sr * 1.2)); m = Math.max(m, Math.abs(o[i])); }
  const roll = near ? thunder(sr, { seed: seed + 50, sec }) : null; for (let i = 0; i < n; i++) o[i] = Math.tanh(o[i] / m * 1.6) * .8 + (roll ? roll[i] * .55 : 0); return o;
}
