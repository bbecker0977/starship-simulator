// The sneeze, and where the grackles sit
import * as THREE from 'three';
import { createBirds } from '../birds.js';
import { fixed } from '../world.js';
import { fall, sim, fly, P, arr, rr, S, msg, scene, cam, body, bendPt, H, radius, hat, HATY, lids, eyeP, mouthP, cheeks, onNose, boomAt, t1, t2,
  world, snd, drop0, cutP, armClip, sayNo } from '../app.js';
export { popT2, achoo, popStep, birds, birdSpot, callBirds, slipNow };

// ---------- a sneeze: the tip of the nose pops off like a cork, spins and drops back on, and every vent on the ship blows at once
let popT2 = -1; const POP = 2.6, achoo = () => { if (boomAt >= 0 || popT2 >= 0 || !body.visible) return; popT2 = 0; msg('Bless you!'); const o = world.puffs.origin; for (let i = 0; i < 90; i++) { const top = i < 26, s = i % 2 ? 1 : -1, y = top ? 47.6 : [5, 21, 34, 45][i >> 1 & 3], a = top ? i * .2417 : (i % 4 < 2 ? .9 : 1.75) * s + rr(-.12, .12), r = radius(y) + .2, sp = rr(top ? 5 : 12, top ? 12 : 30); bendPt(t1.set(Math.sin(a) * r, y, Math.cos(a) * r)).applyMatrix4(body.matrixWorld); t2.set(Math.sin(a), rr(-.1, .25), Math.cos(a)).transformDirection(body.matrixWorld); world.puffs.emit({ x: t1.x - o.x, y: t1.y - o.y, z: t1.z - o.z, vx: t2.x * sp, vy: t2.y * sp, vz: t2.z * sp, s0: .5, s1: rr(3, 7), life: rr(.8, 2), op: .8, drag: 2.2, rise: .2, c: 1.05, in: .03 }); } };
function popStep(dt) {
  if (popT2 < 0) return; popT2 += dt; const u = popT2 / POP, after = popT2 - POP, on = after <= .45 && boomAt < 0; if (!on) popT2 = -1; for (const l of lids) l.visible = on && u < 1;
  hat.position.set(0, HATY + (!on ? 0 : u < 1 ? 13 * popT2 * (1 - u) : .5 * Math.abs(Math.sin(after * 7)) * Math.max(0, 1 - after / .45)), 0); hat.rotation.set(on && u < 1 ? 6.2832 * 2 * u : 0, on && u < 1 ? 5 * Math.sin(u * 3.1416) : 0, 0);
  const face = onNose() && on; for (const m of [eyeP[-1].m, eyeP[1].m, mouthP.m, cheeks[-1].m, cheeks[1].m]) { m.quaternion.identity(); m.position.set(0, 0, 0); if (face) { m.quaternion.copy(hat.quaternion); m.position.set(0, -HATY, 0).applyQuaternion(m.quaternion).add(hat.position); } }      // a face on the tip goes along for the ride
}
// ---------- grackles
// When the tower stands in front of the ship it is cut out of the picture (cutP), and its rails with it: birds then sit elsewhere, or they would float in the air (cut).
// One bird fits on the ship: the very top of the nose. The others sit on the tower: the handrail of its crown, the rails along the chopsticks and the one on the ship arm. x, y, z = the middle of the upper side of the rail, in the frame of the part it belongs to; along = which way the rail runs there; out = the side that is free air. Whoever moves or bends a rail has to correct these (docs/accuracy.md)
const onSite = () => world.pad.visible && world.site.site.visible, TIPTOP = { ship: true, ball: true, ok: () => true }, ROOST = [...[-1.3, 0, 1.3].map(x => [() => world.site.qds[0].parent, x, null, -15.95, 'x', -1]), ...[0, 1].flatMap(i => [-9, -15, -21, -25.5].map(z => [() => world.site.arms[0].pair[i].a, (i * 2 - 1) * 6.22, .825, z + .9, 'z', i ? -1 : 1, true])), ...[-1, 1].flatMap(s => [-4.4, -13.9].map(z => [() => world.site.qds[0], s * 1.95, 1.575, z, 'z', -s]))].map(([o, x, y, z, along, out, arm]) => ({ get o() { return o(); }, get y() { return y ?? o().userData.rail; /* the crown of Pad 1 is lower */ }, x, z, along, out, ok: onSite, cut() { perchAt(this, t1); return (arm ? armClip : cutP).every((c, i) => c.distanceToPoint(t1) < (i ? 0 : 1.5)); } }));
const perchAt = (p, v) => { if (p.ship) return bendPt(v.set(0, H + .048, 0)).applyMatrix4(body.matrixWorld); p.o.updateWorldMatrix(true, false); return v.set(p.x, p.y, p.z).applyMatrix4(p.o.matrixWorld); };
const ALONGZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2), birds = createBirds({ scene, fixed, lean: (q, p) => p.ship ? q.copy(body.quaternion) : p.along === 'z' ? p.o.getWorldQuaternion(q).multiply(ALONGZ) : p.o.getWorldQuaternion(q), perches: [TIPTOP, ...ROOST], place: perchAt, voice: p => { const d = p.distanceTo(cam.position), e = cam.matrixWorld.elements, c = cam.position; if (S.amb) snd.bird(d, ((p.x - c.x) * e[0] + (p.y - c.y) * e[1] + (p.z - c.z) * e[2]) / (d || 1)); } });
const birdSpot = () => fly < 0 && !sim && (!P || S.scene === 'pad' || S.scene === 'caught') && !fall && !arr && body.visible, callBirds = () => { if (!sayNo('bCall')) { birds.asked = true; birds.call(); } };
const slipNow = () => { if (!sayNo('bSlipNow')) drop0(); };
