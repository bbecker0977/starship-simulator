// What is to be heard right now, handed to sound.js
import * as THREE from 'three';
import { createSound, airOf, heard } from '../sound.js';
import { hear } from '../nature.js';
import { toXZ, toEN, PAD } from '../earth.js';
import { fall, sim, fly, P, pre, held, cleared, paused, grabbing, thrust, boost, booting, lostAt, clamp, smooth, rr, S, cam, body, boomAt, world,
  solid, bankB, bankS, eta, flying, film, ventK, roomNow, jetFx, birds, BV, output, testOn, testSound } from '../app.js';
export { VAC, snd, soundStep };

// ---------- sound. What each vehicle does this very moment, handed to sound.js; the clips and the mixing are there
const VAC = { off: 'Silent', hull: 'Muffled, through the hull', ksp: 'Full, as in Kerbal' }, snd = createSound(), sndW = { T: null, s: 0, b: 0, k: 0, land: 0, bst: null, wasB: 0, wasS: 0, p: new THREE.Vector3(), c: new THREE.Vector3() };
// what the camera hears round about, from where it stands: nature.js says how much of each thing. Cars and transporters are in the frame of the launch site
const herd = { t: 0 }, ears = { m: new THREE.Matrix4(), v: new THREE.Vector3(), was: new WeakMap() };
function outside(dt, air) {
  if (!S.amb) return null; const W = world.weather.now, room = !!roomNow(); if (!P) return hear({ h: 0, W, air, room, studio: true, birds: birds.busy, cars: [], rigs: [] });
  const h = cam.position.y + P.alt - PAD.gy, e = cam.matrixWorld.elements, side = (E, N) => { const [x, z] = toXZ(E, N); return (x * e[0] + z * e[2]) / (Math.hypot(x, z) || 1); }; if (h > 1500 || P.mars === 2) return null;
  const [cE, cN] = toEN(cam.position.x, cam.position.z), pk = P.mars ? 0 : 1, T = P.mars ? null : world.weather.tornado.now, near = [], rigs = [], R = world.roll, g = R.cars.group;
  if (!P.mars && h < 400 && g.parent) { g.updateWorldMatrix(true, false); const at = q => { const p = ears.v.set(q.x, 1, q.z).applyMatrix4(g.matrixWorld).sub(cam.position), d = p.length(), was = ears.was.get(q); ears.was.set(q, d); return { c: q, d, x: (p.x * e[0] + p.y * e[1] + p.z * e[2]) / (d || 1), v: dt > 0 && was != null ? (d - was) / dt : 0 }; };
    for (const c of R.cars.live) { const q = at(c); if (q.d < 260) near.push({ ...q, u: c.u }); } near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, 4);
    if (S.scene === 'roll' && P.roll) for (const u of R.cargo === 'ship' ? [R.U.ship] : [R.U.ship, R.U.booster]) rigs.push({ ...at(u.rig), u: u.auto ? u.along : Math.hypot(u.v.x, u.v.z) }); }
  return hear({ E: P.E + cE + pk * PAD.E, N: P.N + cN + pk * PAD.N, h: Math.max(1, h), side, W, sun: P.sun.y, air, twist: T && { E: T.E, N: T.N, op: T.op, foot: T.foot }, cars: near, rigs, room, mars: P.mars === 1 });
}
function soundStep(dt) {
  if (lostAt) return;
  const T = sim ? P?.T ?? 0 : flying() ? film() : 0, warp = sim ? sim.s.now || 1 : 1, body2 = P ? +P.mars || 0 : 0, Q = P && !P.boost && world.B.pose, W = sndW, dead = boomAt >= 0, same = W.T != null && !!P === W.on, jump = !same || Math.abs(T - W.T) > 1.2 + dt * 6 * warp; W.T = T; W.on = !!P; W.land = Math.max(0, W.land - dt);
  const still = booting === true || document.hidden && !output.live || !P && fly >= 0 || flying() && (paused || grabbing) || warp > 4, alt = P ? P.alt : 0, altB = Q ? Q.alt : alt, air = heard(P ? airOf(alt, body2) : 1, S.vac), airB = Q ? heard(airOf(altB, 0), S.vac) : air, at = (o, y) => { const p = o.localToWorld(W.p.set(0, y, 0)), d = p.distanceTo(cam.position); return { d, x: W.c.copy(p).project(cam).x * (W.c.z > 1 ? -1 : 1) }; };
  const hasB = P && (P.boost || P.heavy || Q || S.scene === 'roll' || S.scene === 'hangar'), nB = dead || !hasB ? 0 : bankB.n, nS = dead ? 0 : bankS.n, b = at(world.booster, -72), s = at(body, 0), low = q => q < 140, bw = Q && BV.k > .4 && BV.kind === 'boost' ? BV.mode : ''; /* the booster has a picture of its own: you hear what you see there, the small picture softer than the large one */ if (bw) { b.d = bw === 'pip' ? 700 : 200; b.x = bw === 'side' ? .6 : 0; if (bw === 'swap') s.d = Math.max(s.d, 600); }
  // the engines go out close to the ground: it has landed, or it hangs in the arms
  if (!jump && !dead && W.land <= 0) { if (W.wasB && !nB && low(altB) && !P?.boost && (bw || P?.heavy)) { snd.shot('hiss', { gain: .8 }); W.land = 3; } else if (W.wasS && !nS && low(alt) && P && !P.boost && (fall || sim || fly >= 0)) { if (body2 !== 2) snd.shot('hiss', { gain: body2 ? .3 : .75 }); W.land = 3; } }
  // nothing is heard of the parting itself: there is next to no air up there. Only with the sound carried by the hull, or full as in Kerbal, the ship's engines push when they light on top of the booster. Then the sonic booms on the way home: two from the ship, three from the booster
  if (P?.boost && nS && !W.wasS && !jump && (fly >= 0 || sim) && S.vac !== 'off') snd.shot('push', { gain: air.g * .8 });
  // the hold is lifted: the lines between the pad and the rocket are blown empty
  { const go = pre != null && cleared || !!(sim && sim.s.count); if (go && !W.go && !jump && P?.boost) snd.shot('purge', { gain: 1.1 / (1 + (Math.max(0, at(body, -40).d - 120) / 520) ** 1.35) }); W.go = go; }
  const vS = P ? P.v / 3.6 : 0, vB = Q ? (Q.v || 0) / 3.6 : 0, sonic = (v, was, h) => was > 343 && v <= 343 && was < 420 && h < 3e4; if (!jump && !dead && P && body2 === 0) { if (!P.boost && sonic(vS, W.vS, alt)) snd.shot('boom', { gain: .9 }); if (Q && bw && sonic(vB, W.vB, altB)) { snd.shot('boom', { gain: .75 }); snd.shot('boom', { gain: .5, delay: .37, rate: 1.1 }); } } W.vS = vS; W.vB = vB; W.wasB = nB; W.wasS = nS;
  // thunder, much softer than it would be: rather a strike a kilometre off heard from indoors. The nearer ones crack, the far ones only roll
  { const q = world.weather.thunder(still ? 0 : dt); if (q && !dead) snd.shot('thunder' + (q.d < 2600 ? Math.random() * 3 | 0 : 3 + (Math.random() * 2 | 0)), { gain: air.g * (q.down ? .34 : .24) / (1 + q.d / 4500), rate: rr(.88, 1.06) }); }
  // every other cow that the storm carries past the camera moos, from shortly before it is nearest. From a camera far back it carries further than it really would, or nobody would hear it there
  if (!still && dt > 0) { herd.t -= dt; for (const o of world.weather.junk) if (o.userData.cow) { const u = o.userData, c = u.cow; if (!o.visible) { c.on = c.done = false; continue; } W.p.copy(o.position).sub(cam.position); const q = c.on && ears.v.copy(W.p).sub(c.p).divideScalar(dt), s2 = q ? q.lengthSq() : 0, t = s2 > 25 && s2 < 9e4 ? -W.p.dot(q) / s2 : -1; if (!c.done && t > 0 && t < .8) { const d = c.p.copy(W.p).addScaledVector(q, t).length(); if (d < 500) { c.done = true; if (herd.t <= 0 && Math.random() < .5) { herd.t = 5; const e = cam.matrixWorld.elements, r = (q.x * e[0] + q.y * e[1] + q.z * e[2]) / 60, x = (c.p.x * e[0] + c.p.y * e[1] + c.p.z * e[2]) / d; snd.moo(air.g * 1.1 / (1 + (d / Math.max(110, .6 * cam.position.length())) ** 2), x - r, x + r, 1 + Math.min(.16, Math.sqrt(s2) / 343)); } } } c.p.copy(W.p); c.on = true; } }
  const g = fall?.game, v = g?.cat && !g.done && !g.off && solid.wreck.vel ? Math.hypot(solid.wreck.vel.x, solid.wreck.vel.y, solid.wreck.vel.z) : vS, dens = P ? airOf(alt, body2) : 0, heavyVent = g?.cat && g.done && g.heavy ? smooth(g.after || 0, .8, 2) * (1 - smooth(g.after || 0, 22, 34)) : 0, near = P && !body2 && alt < 1500, d0 = Math.max(0, cam.position.distanceTo(body.position) - 80), far = 1 / (1 + (d0 / 700) ** 1.4);
  snd.step(dt, { out: still ? null : outside(dt, air), loud: dead && boomAt < 5 ? 1 : 0, vol: S.vol, still, jump: jump || dead, b: { n: nB, eta: dead || !hasB ? Infinity : eta.b, of: 33, k: boost, d: b.d, x: b.x, air: airB, gen: S.boost, pad: P?.boost && alt < 60, climb: P?.boost ? .5 + .5 * smooth(alt, 0, 1500) : 1 }, s: testOn() ? testSound(testOn(), air) : { n: nS, eta: dead ? Infinity : eta.s, of: 6, k: thrust, d: s.d, x: s.x, air, gen: S.ship }, air, wind: P && !(P.pin && alt < 200) ? clamp(Math.sqrt(dens) * v / 420, 0, 1) * (P.boost ? .5 : 1) : 0, vent: Math.max(ventK, heavyVent, jetFx.reduce((m, q) => Math.max(m, q.k * (q.j.l > 9 ? .35 : .5)), 0)) * .8 * far, water: near && world.deluge.on ? .75 * far : near && P.pin && (P.boost || held) ? .05 * far : 0 });
}
