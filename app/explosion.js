// Explosions, and what comes after one
import * as THREE from 'three';
import { airOf, heard } from '../sound.js';
import { PAD, REACH } from '../earth.js';
import { FIRST } from '../overlay.js';
import { SPEC as INSIDE } from '../inside.js';
import { rhoAt } from '../orbit.js';
import { fall, sim, fly, P, arr, paused, grabbing, state, smooth, S, msg, v1, cam, body, BEND, fuel, rollWear, fireLight, sats, clearSats, TX, TZ,
  world, solid, LV, flying, snd, pick0, useCam, wreck, HULL, hullOff, BV, refresh } from '../app.js';
export { boomAt, boomLen, bigBoom, pv0, boom, endBoom, explode };

// ---------- explosion, engines, satellite
let boomAt = -1, boomWho = '', boomLen = 5, bigBoom = 0, renew = false; const pv0 = new THREE.Vector3();
// On the pad the whole fuelled stack goes: 5,000-odd tonnes of propellant. A ship dropped by the tower takes only itself with it.
const boom = () => { if (boomAt >= 0) return; boomAt = 0; boomWho = P?.roll && /booster|both/.test(world.roll.fallen) ? world.roll.fallen : fall?.game?.heavy ? 'heavy' : ''; const low = P && P.alt < 6000 && !P.mars, stack = P?.boost && P.alt < 9e4; bigBoom = stack ? 1 : low && (P.pin || fall || arr) ? .45 : P ? .16 : 0; renew = bigBoom > .3 && P.alt < 3000 && !!P.site && !P.roll && !fall?.game?.cat; boomLen = !bigBoom ? 6.5 : renew ? stack ? 14 : 11 : stack ? 15 : fall?.game?.cat ? 8 : bigBoom > .3 ? 11 : P.alt > 6e4 ? 7.5 : 10; blastS = snd.shot('blast', { gain: (bigBoom > .9 ? 1.2 : bigBoom > .3 ? 1 : .8) * heard(airOf(P?.alt || 0, +P?.mars || 0), S.vac).g / (1 + (Math.max(0, cam.position.distanceTo(body.position) - 250) / 1800) ** 1.3) }); breakUp(stack); };
// what is left in the tanks decides how big the fire gets, the air decides how it looks: near the ground a rolling ball that rises, high up only a thin cloud that is gone in a moment
function breakUp(stack) {
  world.booster.updateMatrixWorld(); body.updateMatrixWorld(); const vs = [], add = (kind, o, least) => { const v = kind === 'ship' ? S.ship : S.boost, I = INSIDE[kind][v]; vs.push({ kind, version: v, m: o.matrixWorld.clone(), y: kind === 'ship' ? BEND.uCut.value.y : 0, fuel: I.mM * 1000 * Math.max(least, LV[kind].M) }); };
  if (!boomWho || boomWho === 'both') add('ship', body, P?.pin === 1 && !P.roll && stack ? .5 : P ? .05 : .014); if (stack || boomWho) add('boost', world.booster, stack ? .3 : .03);
  const alt = P?.alt || 0, near = alt < 3000, b = !P ? 0 : P.mars === 2 ? 1 : P.mars ? 2 : 0, rho = !P ? 1.2 : rhoAt(b, alt), W = world.weather, wind = pv0.set(0, 0, 0); if (P && near && !P.mars) wind.copy(W.wind).multiplyScalar(.5); else if (P && rho > 1e-3) wind.copy(P.flow).multiplyScalar(Math.min(9, (P.v || 0) / 3.6 * .12));
  let tower = null; if (P?.site && near && !P.mars && world.pad.visible) { const [x, z] = [0, REACH], o = world.pad.position; tower = { x: o.x + x, z: o.z + z, c: TX, s: TZ, top: o.y + 146 }; }
  const E = wreck.go(vs, { gy: P && near ? (P.mars ? 0 : PAD.gy) - alt : -1e9, g: !P ? 9.8 : P.pl > .1 || alt > 5e4 ? 0 : [9.8, 1.62, 3.71][b], rho, wind: wind.clone(), vel: null, sun: P ? P.sun : v1.set(.3, .8, .5).normalize().clone(), day: P ? smooth(P.sun.y, -.12, .15) * (1 - .45 * W.now.dark) : .8, tower, fall: P && !near && alt < 5e4 });
  world.puffs.clear(); shipOff(true); if (BV.kind === 'tank') BV.k = 0; solid.blast(sats, E.hot, bigBoom || .16);
}
// the whole ship is put away for the moment its pieces fly; the lamps in it stay, because a different number of lamps would make every surface be prepared anew
let awayN = null; const shipOff = on => { if (on ? awayN : !awayN) return; if (on) { hullOff(false); awayN = []; const go = o => { if (!o.isLight) { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) { awayN.push(o, o.layers.mask); o.layers.set(HULL); } for (const c of o.children) go(c); } }; if (!boomWho || boomWho === 'both') go(body); } else { for (let i = 0; i < awayN.length; i += 2) awayN[i].layers.mask = awayN[i + 1]; awayN = null; } };
let blastS = null; const endBoom = () => { blastS?.stop(); blastS = null; if (boomAt >= 0) { boomAt = boomLen + 1; renew = false; explode(0); state.dipT = 0; } wreck.stop(); shipOff(false); world.puffs.clear(); world.vapor.clear(); };
function explode(dt) {
  if (boomAt < 0) return; boomAt += dt; const t = boomAt, done = t > boomLen; if (boomWho === 'booster' || boomWho === 'both') world.roll.gone = !done && t > .12 ? 'booster' : ''; wreck.step(flying() && (paused || grabbing) ? 0 : dt, world.puffs);
  if (done) { boomAt = -1; if (P?.roll) { if (world.roll.fallen) msg(world.roll.again()); else if (world.roll.hangar) world.roll.hang(); else { world.roll.stop(); world.roll.reset(); } } fuel.on = false; fuel.t = 0; state.loadAt = null; wreck.stop(); shipOff(false); fireLight.distance = 90; state.dipT = S.scene === 'clear' || S.scene === 'green' || S.scene === 'magenta' ? 0 : .5; if (fall) { const again = fall.game?.cat; state.fall = null; state.shake = 0; if (again && S.scene === 'flop') { state.sceneT = 0; state.pickAt = pick0(); useCam(null, true); refresh(); } }
    // nothing is left on the pad, so a new one flies in: after a launch accident with a fresh countdown, after a drop into the tower's arms
    if (sim) renew = false; if (renew) { renew = false; state.ctl = null; state.refuel = null; rollWear(); state.arr = { t: 0 }; clearSats(); if (fly >= 0 && bigBoom === 1) { state.fly = 0; state.pre = FIRST; state.held = state.cleared = false; } else if (fly >= 0) { state.fly = -1; S.scene = 'caught'; state.sceneT = 0; state.after = true; state.pickAt = pick0(); useCam(null, true); refresh(); } } }
}
