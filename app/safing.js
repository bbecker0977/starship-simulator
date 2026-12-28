// Venting after the catch
import * as THREE from 'three';
import { fall, sim, ctl, fly, P, pre, arr, paused, grabbing, clamp, lerp, smooth, rr, S, body, bendPt, R, radius, boomAt, Q1, t1, t2, world } from '../app.js';
export { ventK, safing, hvOff, hvOn };

// ---------- after the catch, as on Flights 15 and 16: the ship hangs a few metres above the ship arm and vents through its side, towards the tower; the arm swings in below it, the chopsticks let it down to the arm, and the arm takes hold of its port
const RAISE = 5.6; let ventK = 0, safe = -1, armIn = 0, armOn = 0, lift2 = 0, liftK = 1, calmFor = 9, ventDue = 0, aftDue = 0, clawDue = 0, clawT = 99; const sk = new THREE.Vector3(), vd = new THREE.Vector3(), track = { a: 0, k: 1 };
const mist1 = (p, x, y, z, k, w = .55, l = 1) => world.vapor.emit({ x: p.x, y: p.y, z: p.z, vx: x + rr(-1.6, 1.6) * w, vy: y + rr(-1, 1) * w, vz: z + rr(-1.6, 1.6) * w, s0: .42, s1: rr(5, 12) * k, life: rr(1.6, 3.4) * l, op: rr(.34, .62), drag: 1.25, rise: -rr(.2, 1.4), wind: 1.3, c: rr(.93, 1.07), in: .04 });
function safing(dt) { ventK = 0;
  const film = fly >= 0 && pre == null && !sim, g = fall?.game, held2 = boomAt < 0 && !arr && (film ? fly >= 282 && !ctl : fly < 0 && !sim && (S.scene === 'caught' && !fall || g?.cat && g.done && !g.heavy)), still2 = film && (paused || grabbing); if (still2) dt = 0;
  const was = safe; safe = !held2 ? -1 : film ? fly - 282 : Math.max(0, safe) + dt; if (!P) { armIn = armOn = 0; return; }
  // coming in, the arms wait higher up the tower. Whoever takes the controls gets them back at the usual height
  liftK = !film ? 1 : clamp(liftK + (ctl ? -dt : dt) / 2.5, 0, 1); const up = film && !P.boost ? smooth(fly, 236, 244) * (1 - smooth(fly, 291, 295.3)) * RAISE : 0; lift2 = up * smooth(liftK, 0, 1); if (film && !P.boost && lift2 > .001) { P.lift = lift2; P.alt += lift2; }
  if (!held2 && !(S.scene === 'caught' && fly < 0) && !(g?.cat && g.done && !g.heavy)) { armIn = armOn = 0; world.site.track = null; if (film && !P.boost) P.qd = 0; return; }
  // face tracking swings the tail about: the arm follows a little way, and lets go when it gets too wild
  bendPt(sk.set(0, 1.5, 0)).applyMatrix4(body.matrixWorld); const off = film ? 0 : Math.hypot(sk.x, sk.z); calmFor = off > 3.2 ? 0 : calmFor + dt; const jump = film && Math.abs(safe - was) > .5, ok = held2 && (film || calmFor > 2.5), to = !ok ? 0 : film ? smooth(safe, 3, 8) : smooth(safe, 3, 8) * smooth(calmFor, 2.5, 6); armIn = film || jump ? to : armIn + clamp(to - armIn, -dt * 1.1, dt * .3); P.qd = armIn;
  const on0 = armOn; armOn = film ? smooth(safe, 13.4, 14.2) : armIn > .995 ? Math.min(1, armOn + dt) : 0; if (on0 < .5 && armOn >= .5 && dt > 0) clawT = 0; clawT += dt;
  { const q = world.site.qds[0], w = q.getWorldPosition(t2), d0 = Math.hypot(w.x, w.z), dx = sk.x - w.x, dz = sk.z - w.z, k = film ? 0 : smooth(armIn, .8, 1); track.a = k * Math.atan2(Math.sin(Math.atan2(w.x - sk.x, w.z - sk.z) - Math.atan2(w.x, w.z)), Math.cos(Math.atan2(w.x - sk.x, w.z - sk.z) - Math.atan2(w.x, w.z))); track.k = 1 + k * ((Math.hypot(dx, dz) - R) / (d0 - R) - 1); world.site.track = track; }
  if (dt <= 0 || !held2) return; const W = world.weather, q = world.site.qds[0].getWorldPosition(t2), tw = Math.atan2(q.x, q.z) + (g?.cat ? g.sw || 0 : 0);
  // the vent: thick white mist out of the hull a little below the catch arms. Strong at first, then in bursts, and quieter still once the arm drains the tanks
  { const burst = .5 + .5 * Math.sin(safe * .55) + .35 * Math.sin(safe * 1.37 + 1), p = smooth(safe, .5, 1.6) * lerp(1, clamp(burst * 1.5 - .25, .12, 1), smooth(safe, 9, 16)) * lerp(1, .28, smooth(safe, 45, 80)); ventK = p; ventDue += dt * 130 * p; while (ventDue > 1) { ventDue--; const a = tw + .55, y = 29.5, sp = rr(20, 36) * (.5 + .5 * p); vd.set(Math.sin(a), 0, Math.cos(a)).applyQuaternion(Q1.copy(body.quaternion).invert()); const r = radius(y) + .1; bendPt(t1.set(vd.x * r, y, vd.z * r)).applyMatrix4(body.matrixWorld); mist1(t1, Math.sin(a) * sp, rr(-2.4, .4), Math.cos(a) * sp, .55, .4, .7); } }
  // the pair at the foot of the aft flaps. Nobody has published when they go; on the films they always go together, some time after the catch, so here they blow for half a minute and once more, shorter, later on
  { const p = smooth(safe, 7, 8.2) * (1 - smooth(safe, 30, 38)) + .7 * smooth(safe, 62, 63) * (1 - smooth(safe, 74, 80)); ventK = Math.min(1.2, ventK + p * .5); aftDue += dt * 180 * p; while (aftDue > 1) { aftDue--; const s = Math.random() < .5 ? -1 : 1, sp = rr(12, 24) * (.45 + .55 * p); bendPt(t1.set(s * 4.75, .5, .75)).applyMatrix4(body.matrixWorld); vd.set(0, -1, 0).applyQuaternion(body.quaternion).multiplyScalar(sp * 1.15); mist1(t1, vd.x, vd.y, vd.z, .26, .22, .55); } }
  // cold gas curls off the joint when the plates meet, then only wisps
  if (armOn > .5) { clawDue += dt * (4 + 46 * Math.exp(-clawT * .7)); while (clawDue > 1) { clawDue--; const r = R + .5, a = tw + rr(-.14, .14); world.vapor.emit({ x: sk.x * (film ? 0 : 1) + Math.sin(a) * r, y: rr(2, 4.4), z: sk.z * (film ? 0 : 1) + Math.cos(a) * r, vx: rr(-2, 2) + W.dir.x, vy: rr(-2, .4), vz: rr(-2, 2) + W.dir.z, s0: .3, s1: rr(1.4, 3.2), life: rr(1, 2.4), op: .42, drag: 1, rise: -.8, c: 1.04, in: .06 }); } }
}

// the booster's own catch: the same flight, with the ship itself left out of the picture. Its lights stay, or every material would have to be built again
const hvHid = [], hvOff = () => { if (fall?.game?.heavy) for (const c of body.children) if (c.visible && !c.isLight) { hvHid.push(c); c.visible = false; } }, hvOn = () => { for (const c of hvHid) c.visible = true; hvHid.length = 0; };
