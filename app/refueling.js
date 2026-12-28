// Refueling in the Orbit scene
import * as THREE from 'three';
import { VEH } from '../flight.js';
import { createRefuel, LOAD as RLOAD } from '../refuel.js';
import { fall, sim, refuel, state, lerp, S, msg, v1, boomAt, useCam, sayNo, keys, simMap, tanker, refresh } from '../app.js';
export { mate, refuelPose, simWay, refuelWhy, filmHas, refuelGo };

// ---------- refueling in the Orbit scene: refuel.js says where the two are, this puts them there. The camera turns with the way they fly, not with the ship
/* the part of the film its camera has moved to: it waits while the free camera is on */ const mate = () => refuel?.m || sim?.s.mate, rfQ = new THREE.Quaternion(), rfC = new THREE.Quaternion(), rfM = new THREE.Matrix4(), rfX = new THREE.Vector3(), rfU = new THREE.Vector3(0, 1, 0);
function refuelPose(o, dt) {
  const r = refuel; if (boomAt >= 0) r.lost = true; else if (r.lost) { refuelEnd(''); return; } if (r.t < 9 || tanker.ready || dt <= 0) r.go(Math.min(dt, .1)); sim.s.warp = 1 + Math.max(0, r.lapse - 1) * (r.t < 40 ? r.hurry : 1); const F = o.fwd, U = rfU, m = r.m; sim.s.fS = lerp(r.from, VEH.propS, r.fill); m.fuel = RLOAD - (sim.s.fS - r.from);
  rfC.setFromRotationMatrix(rfM.makeBasis(F, U, rfX.crossVectors(F, U))); o.cq = o.q.clone().slerp(rfC, r.view); rfX.crossVectors(F, U); o.q.slerp(rfQ.setFromRotationMatrix(rfM.makeBasis(rfX, F, U)), r.turn); /* nose ahead, bare side up to the tanker */
  m.d = [F.x * r.along, r.up, F.z * r.along]; m.n = [F.x, F.y, F.z]; m.b = [0, 1, 0]; r.q = o.q; o.en = r.en; o.sh = r.en * .06; if (r.over) refuelEnd('Refueling done: the tanks are full.');
}
// which way nose and belly point in the flight, for a ship turned like q in the picture
const simWay = q => { const A = sim.seen().A; return [[0, 1, 0], [0, 0, -1]].map(d => { const v = v1.set(...d).applyQuaternion(q); return sim.unit(sim.add(sim.add(sim.mul(A.x, v.x), A.y, v.y), A.z, v.z)); }); };
// the flight goes on from the way the film has turned the ship; what it was holding before, it goes back to by itself
const refuelEnd = t => { const s = sim?.s; if (s && boomAt < 0 && !sim.dead) { if (refuel.q) { [s.n, s.b] = simWay(refuel.q); s.w = [0, 0, 0]; } s.warp = 1; s.lever = 0; s.rev++; } state.refuel = null; if (t) msg(t); refresh(); };
// why it can't be done now. The film needs a low, nearly round orbit round the Earth, and a ship that only coasts
const refuelWhy = () => { if (!sim || fall) return 'Refueling happens in orbit. Choose Orbit under Scenes.'; const s = sim.s, o = sim.orbit(); if (s.body) return 'The tanker waits in orbit round the Earth, as SpaceX plans it. ' + (sim.calm ? 'Choose Earth at the top left.' : 'Fly back there first.'); if (S.ship !== 3) return 'Only Version 3 ships have docking ports. Choose Version 3 in the Hangar.'; if (!s.stage || s.mode !== 'fly' || o.open || o.pe < 15e4 || o.ap > 1e6 || o.ec > .03) return 'The tanker waits in a low, round orbit, 150 to 1,000 km up. Your orbit has to be like that first.'; if (s.mate) return 'The tanker you called is here already.'; if (s.go > 0 || s.lever > .01) return 'Switch the engines off first.'; if (s.pilot) return 'The autopilot is flying. Take control (T) first.'; if (s.node || s.task) return 'A burn is planned. Delete it on the orbit map (M) first.'; return s.fS > VEH.propS * .99 ? 'The tanks are full already.' : ''; };
const filmHas = () => { if (refuel) msg('The ship flies by itself while it refuels. Stop the refueling first.'); return !!refuel; };
function refuelGo() {
  if (refuel) { refuelEnd('Refueling stopped.'); useCam(null, true); return; } if (sayNo('bRefuel')) return;
  state.engineKey = false; state.queue = 0; simMap(false); for (const k in keys) keys[k] = 0; const s = sim.s, o = sim.orbit(), n = 2 * Math.PI / o.period; state.refuel = createRefuel(n); refuel.from = s.fS; state.refuelCam = state.refuelPh = '';
  // The way up takes half a lap or more: as much more as it takes to dock in daylight. film = the seconds the film alone would let go by until then
  { let film = 0; const r = createRefuel(n); while (r.t < 40) { r.go(.05); film += .05 * (r.lapse - 1); } const y = sim.unit(s.r), f = sim.unit(sim.add(s.v, y, -sim.dot(s.v, y))), sun = a => sim.dot(sim.add(sim.mul(y, Math.cos(a)), f, Math.sin(a)), s.sun); let best = .5, top = -9; for (let u = .5; u < 1.5; u += .02) { const a = u * 2 * Math.PI, l = Math.min(.5, sun(a), sun(a + .25)); if (l > top + .01) { top = l; best = u; } } refuel.hurry = best * o.period / film; } refresh();
}
