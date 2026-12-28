// What is heard around the launch site when no engine drowns it: surf, wind, rain, crickets, gulls, grackles, traffic, the transporters and the tornado. All of it is made here at run time from noise and tones, no recordings.
// The first half makes the sounds (pure functions, the same in node and in the browser), the second mixes them, the third works out what the camera hears where it is.
export const RATE = 24000;
const TAU = 6.283185307, cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = (x, a, b) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// noise between two corner frequencies that runs on without a seam: the filters go round twice, and only the second round counts
const band = (n, lo, hi, seed) => { const r = rng(seed), w = new Float32Array(n), o = new Float32Array(n), h = 1 - Math.exp(-TAU * hi / RATE), l = 1 - Math.exp(-TAU * lo / RATE); let a = 0, b = 0, c = 0, d = 0, s = 0; for (let i = 0; i < n; i++) w[i] = r() * 2 - 1; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { a += (w[i] - a) * h; b += (a - b) * h; c += (b - c) * l; d += (b - c - d) * l; o[i] = b - c - d; } for (const v of o) s += v * v; s = 1 / Math.sqrt(s / n); for (let i = 0; i < n; i++) o[i] *= s; return o; };
const level = (o, rms) => { let m = 0, s = 0; for (const v of o) m += v; m /= o.length; for (let i = 0; i < o.length; i++) { o[i] -= m; s += o[i] * o[i]; } s = rms / Math.sqrt(s / o.length); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * s); return o; };
const mix = function* (n, f, part = 2e5) { const o = new Float32Array(n); for (let i = 0; i < n; i++) { o[i] = f(i, i / RATE); if (i % part === part - 1) yield; } return o; };

// ---------- the loops. Every one ends where it begins. Written as generators: they take a tenth of a second or two, so each picture does one part of the work
export const LOOP = {
  // five waves, as far apart as those of the model of the beach (land.js, 7.7 s): each one rises, falls over with a low thud and runs out as a long hiss
  *surf() { const W = 7.7, n = Math.round(5 * W * RATE), low = band(n, 60, 260, 1); yield; const mid = band(n, 250, 1600, 2); yield; const top = band(n, 1500, 7000, 3); yield; const r = rng(4), w = [0, 1, 2, 3, 4].map(k => ({ t: (k + .25 * r()) * W, a: .65 + .5 * r(), l: 1.5 + .8 * r() })), T = 5 * W;
    return level(yield* mix(n, (i, t) => { let a = .22, b = .16, c = .10; for (const q of w) for (const p of [-T, 0, T]) { const u = t - q.t + p; if (u < -2.4 || u > 9) continue; const up = sm(u, -2.4, 0); a += q.a * (u < 0 ? .5 * up : .9 * Math.exp(-u / .9)); b += q.a * (u < 0 ? .25 * up * up : .8 * Math.exp(-u / q.l)); c += q.a * sm(u, -.5, .9) * .62 * Math.exp(-Math.max(0, u - .5) / (q.l * 1.25)); } return low[i] * a * .8 + mid[i] * b * .7 + top[i] * c * .5; }), .1); },
  *breeze() { const n = 20 * RATE, a = band(n, 90, 420, 11), b = band(n, 400, 1500, 12); yield; const c = band(n, 1800, 5200, 13); return level(yield* mix(n, (i, t) => { const p = TAU * t / 20, g = 1 + .32 * Math.sin(2 * p + 1) + .22 * Math.sin(5 * p) + .14 * Math.sin(9 * p + 2); return a[i] * g + .55 * b[i] * g * g + .30 * c[i] * g ** 3; }), .1); },
  *rain() { const n = 12 * RATE, a = band(n, 900, 7500, 21), b = band(n, 200, 900, 22), o = yield* mix(n, i => a[i] + .35 * b[i]), r = rng(23); for (let k = 0; k < 2600; k++) { const at = Math.floor(r() * n), f = 1400 + 4200 * r(), v = 2.2 * r() ** 3, d = .0012 + .003 * r(); for (let i = 0; i < d * 6 * RATE; i++) o[(at + i) % n] += v * Math.exp(-i / RATE / d) * Math.sin(TAU * f * i / RATE); } return level(o, .1); },
  // a roar like a train that never gets there, beating a little
  *twist() { const n = 16 * RATE, a = band(n, 28, 110, 31), b = band(n, 110, 480, 32), c = band(n, 500, 2200, 33); return level(yield* mix(n, (i, t) => { const p = TAU * t / 16, g = 1 + .25 * Math.sin(11 * p) + .18 * Math.sin(17 * p + 1) + .15 * Math.sin(29 * p + 2); return a[i] * 1.1 + b[i] * g + .35 * c[i] * g * g; }), .12); },
  // field crickets: three pulses to a chirp near 4.6 kHz, and further off tree crickets with one long trill near 3 kHz
  *cricket() { const T = 12, n = T * RATE, o = new Float32Array(n), r = rng(41); for (let c = 0; c < 7; c++) { const f = 4250 + 750 * r(), per = Math.round(T * (1.7 + 1.1 * r())), v = [1, .6, .42, .3, .24, .2, .16][c], off = r(); for (let k = 0; k < per; k++) { if (r() < .08) continue; const t0 = (k + off + .07 * r()) / per * T, a = v * (.8 + .4 * r()); for (let p = 0; p < 3; p++) { const s = Math.round((t0 + p * .036) * RATE), L = Math.round(.021 * RATE); for (let i = 0; i < L; i++) o[(s + i) % n] += a * (.75 + .125 * p) * Math.sin(Math.PI * i / L) ** 1.3 * Math.sin(TAU * f * (1 - .012 * i / L) * i / RATE); } } }
    for (let c = 0; c < 3; c++) { yield; const f = Math.round((2850 + 260 * c) * T) / T, q = Math.round((38 + 5 * c) * T) / T; for (let i = 0; i < n; i++) { const t = i / RATE; o[i] += .10 * Math.max(0, Math.sin(TAU * q * t)) ** 1.5 * Math.sin(TAU * f * t + c) * (1 + .4 * Math.sin(TAU * (c + 2) * t / T)); } } yield; return level(o, .06); },
  // tyres on asphalt, with a little engine under it
  *tyre() { const n = 9 * RATE, a = band(n, 350, 1500, 51), b = band(n, 60, 190, 52), c = band(n, 1500, 4500, 53); return level(yield* mix(n, (i, t) => a[i] * (1 + .12 * Math.sin(TAU * 5 * t / 9)) + .55 * b[i] + .3 * c[i]), .1); },
  // the diesel that drives a transporter's pumps (six cylinders, 1,800 turns a minute: 90 strokes a second) and the whine of the hydraulics
  *rig() { const T = 8, n = T * RATE, a = band(n, 80, 700, 61), b = band(n, 900, 3500, 62); yield; const r = rng(63), h = Array.from({ length: 22 }, (_, k) => [(k + 1) * 30, ((k + 1) % 3 ? .28 : 1) / (1 + k * .22), r() * TAU]); return level(yield* mix(n, (i, t) => { let v = 0; for (const [f, g, p] of h) v += g * Math.sin(TAU * f * t + p); const s = Math.max(0, Math.sin(TAU * 90 * t)) ** 3; return v * .5 + a[i] * (.35 + .8 * s) + b[i] * (.05 + .16 * s) + .10 * Math.sin(TAU * 540 * t) * (1 + .3 * Math.sin(TAU * t)) + .05 * Math.sin(TAU * 1080 * t); }, 4e4), .1); }
};
// ---------- single calls. g = a tone with overtones: f(u), a(u) = pitch and strength from 0 to 1 along the note
const note = (o, at, len, f, a, over, rough = 0, r = Math.random) => { const s = Math.round(at * RATE), L = Math.round(len * RATE); let p = 0, z = 0; for (let i = 0; i < L && s + i < o.length; i++) { const u = i / L; z += ((r() * 2 - 1) - z) * .22; p += TAU * f(u) * (1 + rough * z) / RATE; let v = 0; for (let k = 0; k < over.length; k++) if (f(u) * (k + 1) < RATE * .45) v += over[k] * Math.sin(p * (k + 1)); o[s + i] += v * a(u) * Math.sin(Math.PI * Math.min(1, u * 8 + .001) / 2) * Math.min(1, (1 - u) * 6); } };
const peak = (o, to) => { let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] *= to / m; return o; };
export const CALL = {
  // great-tailed grackle, after descriptions of its voice: dry crackling, a rusty hinge, loud rising whistles
  grackle0() { const o = new Float32Array(1.5 * RATE), r = rng(71); for (let k = 0; k < 9; k++) note(o, .02 + k * .052 + .01 * r(), .03, () => 1500 + 500 * r(), () => .5 + .3 * r(), [.5, 1, .8, .6, .4], 1.6, r); for (const at of [.62, 1.0]) note(o, at, .3, u => 2100 + 2300 * u * u, u => .55 + .45 * u, [1, .22, .08], .05, r); return peak(o, .7); },
  grackle1() { const o = new Float32Array(1.3 * RATE), r = rng(72); note(o, .02, .62, u => 1050 + 900 * u + 130 * Math.sin(TAU * 9 * u), () => .8, [.3, 1, .7, .9, .5, .3], .5, r); note(o, .74, .45, u => 3300 + 1500 * Math.sin(Math.PI * u * .8), () => .7, [1, .15], .03, r); return peak(o, .7); },
  grackle2() { const o = new Float32Array(1.2 * RATE), r = rng(73); for (const at of [.02, .27, .5, .76]) note(o, at, .13, u => 900 - 180 * u, () => .9, [.6, 1, 1, .8, .7, .5, .4], .9, r); return peak(o, .7); },
  // laughing gull: a row of falling notes, quick at first and long at the end
  gull0() { const o = new Float32Array(3 * RATE), r = rng(81); let t = .02; for (const [l, g] of [[.13, .07], [.13, .06], [.14, .06], [.14, .07], [.16, .08], [.3, .1], [.36, .12], [.42, 0]]) { const f = 1000 + 60 * r(); note(o, t, l, u => f * (1.12 - .32 * u + .1 * Math.sin(Math.PI * u)), u => .6 + .4 * Math.sin(Math.PI * u), [.55, 1, .75, .5, .3, .2], .12, r); t += l + g; } return peak(o, .7); },
  gull1() { const o = new Float32Array(1.5 * RATE), r = rng(82); let t = .02; for (const l of [.34, .42]) { note(o, t, l, u => 1180 * (1 - .28 * u * u + .14 * Math.sin(Math.PI * u)), u => .5 + .5 * Math.sin(Math.PI * u), [.6, 1, .7, .4, .25], .16, r); t += l + .2; } return peak(o, .7); }
};

// ---------- the mixer: one voice per loop, made when it is first needed. air = heard(…) of sound.js
export function createNature(ctx, out) {
  const buf = {}, V = {}, CAR = 4, todo = [], all = ctx.createGain(), dull = ctx.createBiquadFilter(); all.gain.value = 0; dull.type = 'lowpass'; dull.Q.value = .3; dull.frequency.value = 18000; all.connect(dull).connect(out);
  const to = (p, v, k) => p.setTargetAtTime(v, ctx.currentTime, k);
  // a sound is made when it is wanted for the first time
  const need = k => { if (buf[k] || todo.includes(k)) return !!buf[k]; todo.push(k); return false; }; let job = null;
  const make = () => { const k = todo[0]; let a; if (LOOP[k]) { job ??= LOOP[k](); const q = job.next(); if (!q.done) return; a = q.value; job = null; } else a = CALL[k](); todo.shift(); buf[k] = ctx.createBuffer(1, a.length, RATE); buf[k].copyToChannel(a, 0); };
  const voice = (id, k, rate = 1) => { if (V[id] || !need(k)) return V[id]; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = buf[k]; s.loop = true; s.playbackRate.value = rate; f.type = 'lowpass'; f.Q.value = .3; f.frequency.value = 9000; g.gain.value = 0; s.connect(f).connect(g).connect(p).connect(all); s.start(0, Math.random() * s.buffer.duration); return V[id] = { s, f, g, p, rate }; };
  // v = how loud, x = -1…1 across the picture, f = how much treble is left, r = speed
  const set = (id, k, v, x = 0, f = 9000, r = 1, t = .25, own = 1) => { const q = v > .0005 ? voice(id, k, own) : V[id]; if (!q) return; to(q.g.gain, v, t); to(q.p.pan, cl(x, -1, 1) * .7, .15); to(q.f.frequency, cl(f, 80, 11000), t); to(q.s.playbackRate, q.rate * r, t); };
  const call = (k, gain, x = 0, f = 9000, rate = 1) => { if (gain < .002 || !need(k)) return; const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = buf[k]; s.playbackRate.value = rate; q.type = 'lowpass'; q.frequency.value = cl(f, 80, 11000); g.gain.value = gain; p.pan.value = cl(x, -1, 1) * .7; s.connect(q).connect(g).connect(p).connect(all); s.start(); s.onended = () => p.disconnect(); last.push(k); if (last.length > 40) last.shift(); };
  const last = [], slot = Array(CAR).fill(null); let calm = 1, gull = 5, far = 12;
  return { last, get voices() { return V; }, get ready() { return !todo.length; }, get buffers() { return buf; },
    // o = what hear() found; null = nothing to hear here
    step(dt, o, loud) {
      if (todo.length) make();
      // birds and crickets fall silent when the engines light, and take their time to start again
      calm = loud > .02 ? Math.max(0, calm - dt * 2) : Math.min(1, calm + dt / 14); to(all.gain, o ? o.g * (1 - .75 * Math.min(1, loud * 2)) : 0, .2); if (!o) { for (const k in V) to(V[k].g.gain, 0, .2); return; } to(dull.frequency, Math.min(o.f, 18000), .2);
      const S = o.surf; for (const [id, r] of [['surf', 1], ['surf2', .93]]) set(id, 'surf', S.v * .5, S.x + (r < 1 ? .3 : -.3), S.f, 1, .4, r);      /* two of them, at different speeds: no wave comes at the same moment twice */
      set('breeze', 'breeze', o.breeze, 0, 1200 + 7000 * o.breeze, .85 + .5 * o.breeze, .5); set('gale', 'breeze', o.gale, 0, 5000, .62 + .5 * o.gale, .5); set('rain', 'rain', o.rain, 0, 11000, .9 + .2 * o.rain, .5); set('cricket', 'cricket', o.night * calm, 0, 9000, 1, .6);
      set('twist', 'twist', o.twist?.v || 0, o.twist?.x || 0, o.twist?.f || 500, .95, .5); for (let i = 0; i < 2; i++) { const q = o.rigs[i]; set('rig' + i, 'rig', q?.v || 0, q?.x || 0, q?.f || 2000, q?.r || .8, .3, 1 - i * .04); }
      // a car keeps its voice while it is one of the nearest
      for (let i = 0; i < CAR; i++) if (slot[i] && !o.cars.some(q => q.c === slot[i])) slot[i] = null; for (const q of o.cars) if (!slot.includes(q.c)) { const i = slot.indexOf(null); if (i >= 0) slot[i] = q.c; }
      for (let i = 0; i < CAR; i++) { const q = slot[i] && o.cars.find(q => q.c === slot[i]); set('car' + i, 'tyre', q?.v || 0, q?.x || 0, q?.f || 3000, q?.r || 1, .12, 1 + i * .03); }
      if (!o.day || calm < .6) return; if ((gull -= dt) < 0) { gull = 5 + 17 * Math.random(); call(Math.random() < .55 ? 'gull0' : 'gull1', o.gulls * o.day * (.35 + .65 * Math.random()), S.x + 1.2 * (Math.random() - .5), 2500 + 6000 * o.gulls, .94 + .12 * Math.random()); }
      if ((far -= dt) < 0) { far = 14 + 30 * Math.random(); call('grackle' + (Math.random() * 3 | 0), o.birds * o.day * (.3 + .5 * Math.random()), Math.random() * 2 - 1, 4500, .95 + .12 * Math.random()); } },
    // a grackle that is really there opens its beak
    bird(d, x) { call('grackle' + (Math.random() * 3 | 0), .30 / (1 + d / 14), x, 11000 / (1 + d / 250), .96 + .1 * Math.random()); } };
}

// ---------- what the camera hears
// The waterline in metres east (second number) for a place so many metres north of the launch site, every 1,024 m, read off land.bin; between these points it is out by 43 m at most
const COAST = [[4076, 485], [3052, 563], [2028, 587], [1004, 691], [-20, 778], [-1044, 865], [-2068, 943], [-3092, 1022], [-4116, 1073]];
export const seaward = (E, N) => { let i = 0; while (i < COAST.length - 2 && COAST[i + 1][0] > N) i++; const [a, x] = COAST[i], [b, y] = COAST[i + 1]; return E - x - (y - x) * cl((a - N) / (a - b), 0, 1); };
const WAVE = 25;       // where the waves break, metres out from the waterline
// d = distance in metres, near = how far off it is half as loud
const fade = (d, near) => 1 / (1 + d / near), treble = (d, k = 700) => 11000 / (1 + (d / k) ** 1.2);
// E, N, h = the camera, metres east and north of the launch site and above the ground; side(E, N) = where a place that far from the camera lies across the picture; W = the weather; sun = sine of its height; twist = { E, N, op, foot }; cars, rigs = [{ c, d, x, u, v }], u = own speed, v = how fast the distance grows; room = inside something
export function hear({ E, N, h, side, W, sun, air, twist, cars, rigs, room, mars, studio, birds }) {
  const low = 1 - sm(h, 200, 1500), wind = W.wind || 0, storm = sm(wind, 10, 60), o = { g: air.g * (studio ? 1 : low) * (room ? .3 : 1), f: Math.min(air.f, room ? 700 : 18000), surf: { v: 0, x: 0, f: 5000 }, breeze: 0, gale: 0, rain: W.rain * (mars ? 0 : 1) * .42, night: 0, day: 0, gulls: 0, birds: 0, twist: null, cars: [], rigs: [] };
  if (o.g < .002) return null; o.gale = storm * .5; if (studio) return o.rain > .01 || o.gale > .01 || birds ? o : null;
  o.breeze = (.035 + .20 * sm(wind, 1, 16)) * (1 + .6 * sm(h, 10, 120)) * (mars ? 1.6 : 1); if (mars) return o;
  const off = seaward(E, N) - WAVE, d = Math.hypot(Math.max(0, Math.abs(off) - WAVE), h), day = sm(sun, -.08, .06), fair = (1 - sm(W.rain, .1, .5)) * (1 - sm(wind, 9, 18));
  o.surf = { v: .55 * fade(d, 70) * (1 + .5 * sm(wind, 4, 30)), x: side(-off, 0) * sm(Math.abs(off), 10, 80), f: treble(d, 380) };
  o.day = day * fair; o.night = (1 - day) * fair * .14 * (1 - sm(off, -160, -40)) * fade(h, 60); o.gulls = .20 * fade(d, 260); o.birds = .07 * (1 - sm(off, -200, 0)) * fade(h, 150);
  if (twist) { const e = twist.E - E, n = twist.N - N, q = Math.max(0, Math.hypot(e, n) - twist.foot); o.twist = { v: 1.1 * twist.op / (1 + (q / 700) ** 1.3), x: side(e, n), f: treble(q, 900) }; }
  for (const q of cars) o.cars.push({ c: q.c, x: q.x, v: .55 * sm(q.u, .5, 24) * fade(q.d, 11), f: treble(q.d, 160), r: (.75 + .016 * q.u) * (1 - cl(q.v, -40, 40) / 343) });
  for (const q of rigs) o.rigs.push({ x: q.x, v: .48 * (.55 + .45 * sm(q.u, 0, 6)) * fade(Math.max(0, q.d - 20), 45), f: treble(q.d, 200), r: .72 + .3 * sm(q.u, 0, 7) });
  return o;
}
