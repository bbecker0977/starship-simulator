import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
// Great-tailed grackles. The bird is "Crow" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, changed here: a long tail folded like a keel, a slimmer body, yellow eyes, the violet and blue shine of a grackle, and toes that close round what it sits on.
// The model brings a skeleton and six movements (Idle, Walk, Peck, Call, Fly, Glide). They only move wings and legs. Everything else is worked out here on top of them, each picture: where it looks, breathing, the tail, landing, hops, and legs that keep the feet where they stand.

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), ONE = new Q4();
const N = 5, SX = 2.3, SY = 2.375, SZ = 2.5;       // size: about four times a real one, or nobody would see it next to a ship
const ANKLE = .0224, SIDE = .0384;                  // where the feet stand in the model, before SX and SZ
const R = (a, b) => a + (b - a) * Math.random(), turn = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// a value that follows its target like a weight on a spring: w = how fast, z = how soon it calms down (1 = no swinging)
const spring = (w, z) => ({ x: 0, v: 0, to: 0, w, z, step(dt) { for (let n = Math.ceil(dt * 120), h = dt / n; n-- > 0;) { this.v += ((this.to - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } });

// the feet as they look closed round a pipe (r = its radius): the flat sole is wound round it, up to a largest angle, and goes on straight from there
function curl(g, toes, r, most) {
  const p = g.attributes.position, n = g.attributes.normal, J = g.attributes.skinIndex, W = g.attributes.skinWeight, dp = new Float32Array(p.count * 3), dn = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > .0105 && p.getY(i) < .0125 && J.getX(i) !== toes[0] && J.getX(i) !== toes[1]) p.setY(i, .005);      // the leg reaches down into the foot, or a gap shows when it leans
    let w = 0; for (let c = 0; c < 4; c++) if (toes.includes(J.getComponent(i, c))) w += W.getComponent(i, c); if (w < .01) continue;
    const s = (p.getZ(i) - ANKLE) * SZ, h = p.getY(i) * SY, a = clamp(s / r, -most * .85, most), over = s - a * r, S = Math.sin(a), C = Math.cos(a), z = (r + h) * S + over * C, y = (r + h) * C - r - over * S, ny = n.getY(i), nz = n.getZ(i);
    dp[i * 3 + 1] = w * (y / SY - p.getY(i)); dp[i * 3 + 2] = w * (z / SZ + ANKLE - p.getZ(i)); dn[i * 3 + 1] = w * (ny * C - nz * S - ny); dn[i * 3 + 2] = w * (ny * S + nz * C - nz);
  }
  return [new THREE.BufferAttribute(dp, 3), new THREE.BufferAttribute(dn, 3)];
}

// black feathers with color only in what they mirror: violet on head and back, blue below, blue-green on wings and tail. No bronze, that is the Common Grackle
const shine = m => {
  const own = m.onBeforeCompile, wing = /Feather/.test(m.name); m.metalness = 0; m.roughness = wing ? .46 : .4; m.envMapIntensity = .85;
  m.onBeforeCompile = function (s, r) {
    own.call(this, s, r); s.vertexShader = 'varying vec3 vBird;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBird = position;');
    s.fragmentShader = 'varying vec3 vBird;\n' + s.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
    { float f = clamp(dot(normal, normalize(vViewPosition)), 0., 1.), head = smoothstep(.02, .11, vBird.z + (vBird.y - .2) * .5);
      vec3 violet = mix(vec3(.145, .055, .30), vec3(.06, .065, .30), smoothstep(.35, .85, f)), blue = mix(vec3(.08, .06, .27), vec3(.02, .10, .24), smoothstep(.3, .8, f)), teal = mix(vec3(.04, .06, .18), vec3(.015, .10, .13), smoothstep(.35, .85, f));
      material.diffuseColor = diffuseColor.rgb * .35 + vec3(.0015, .0015, .003); material.specularColor = ${wing ? 'teal * .16 + .009' : 'mix(blue * .2, violet * .27, head) + .009'}; material.specularF90 = ${wing ? '.1' : '.16'}; }`);
  };
  m.customProgramCacheKey = () => 'grackle' + wing; return m;
};
const eye = m => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createRadialGradient(64, 64, 16, 64, 64, 64); d.addColorStop(0, '#ffe45e'); d.addColorStop(.6, '#f2c21c'); d.addColorStop(1, '#5a3a06'); x.fillStyle = d; x.fillRect(0, 0, 128, 128); x.fillStyle = '#050404'; x.beginPath(); x.arc(64, 64, 24, 0, 7); x.fill(); m.map = new THREE.CanvasTexture(c); m.map.colorSpace = THREE.SRGBColorSpace; };

// perches: { ok(), cut?(), ball?, out? }. cut = it is left out of the picture just now, so nobody can sit there. place(p, v) = the middle of its upper side. lean(q, p) = how it lies: x along the rail, y up. out = the side (1 or -1 along z) that is free air, where birds come from and leave to. ball = a round top (the nose of the ship) instead of a rail
export function createBirds({ scene, perches, place, lean, fixed, voice }) {
  const flock = Array.from({ length: N }, () => { const o = new THREE.Group(); o.visible = false; scene.add(o); return { o, st: 'away', t: 0, at: null, p: new V3(), v: new V3(), a: new V3(), va: new V3(), was: new V3(), drift: new V3(), yaw: 0, dev: 0, slide: 0, fear: 0, seed: R(0, 100) }; });
  let ready = false;
  new GLTFLoader().load('grackle.glb', g => {
    const src = g.scene, seen = new Map(); src.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false; const name = o.material.name;
      if (/Leg|Claw/.test(name)) { const toes = o.skeleton.bones.flatMap((b, i) => /^Toes/.test(b.name) ? [i] : []), a = curl(o.geometry, toes, .034, 2.5), b = curl(o.geometry, toes, .63, 1); o.geometry.morphAttributes = { position: [a[0], b[0]], normal: [a[1], b[1]] }; o.geometry.morphTargetsRelative = true; o.updateMorphTargets(); }
      if (!seen.has(o.material)) { const m = fixed(o.material); if (/Plumage|Feather/.test(name)) shine(m); if (/Eye_Dark/.test(name)) eye(m); seen.set(o.material, m); } o.material = seen.get(o.material);
    });
    for (const f of flock) {
      const b = f.b = clone(src); b.scale.set(SX, SY, SZ); f.o.add(b); f.bone = {}; f.feet = []; b.traverse(o => { if (o.isBone) f.bone[o.name] = o; if (o.morphTargetInfluences) f.feet.push(o); }); f.bone.Tail.scale.set(.85, 1.1, 2);
      f.keep = Object.values(f.bone).map(o => [o, o.quaternion.clone(), o.position.clone()]);
      f.mix = new THREE.AnimationMixer(b); f.act = {}; f.w = {}; for (const c of g.animations) { const a = f.act[c.name] = f.mix.clipAction(c); a.enabled = true; a.setEffectiveWeight(0); a.play(); }
      f.gaze = [spring(26, .85), spring(24, .85), spring(16, .8)]; f.hip = [spring(13, .5), spring(17, .42), spring(13, .5)]; f.tilt = spring(9, .6); f.roll = spring(8, .7); f.tail = spring(15, .3); f.fan = spring(9, .8); f.bank = spring(6, .9); f.open = spring(16, .7);
      reset(f);
    }
    ready = true;
  }, undefined, e => console.warn('The bird model did not load. Close the Starship window and start it again.', e?.message || ''));

  const reset = f => { for (const s of [...f.gaze, ...f.hip, f.tilt, f.roll, f.tail, f.fan, f.bank, f.open]) s.x = s.v = s.to = 0; for (const n in f.act) f.w[n] = +(n === 'Fly'); f.now = 'Fly'; f.act.Fly.time = R(0, .6); f.grip = 0; f.hold = 0; f.fear = 0; f.hop = null; f.act_ = 'look'; f.busy = f.look = 0; f.leave = false; f.stay = R(40, 110); };

  // ---------- the skeleton: the movement of the model first, then everything on top
  const q = new Q4(), q2 = new Q4(), e = new THREE.Euler(), go = new V3(), here = new V3(), a1 = new V3(), a2 = new V3(), a3 = new V3(), qf = new Q4(), qp = new Q4(), qi = new Q4(), T = new V3();
  const add = (b, x, y = 0, z = 0) => b.quaternion.premultiply(q.setFromEuler(e.set(x, y, z, 'YXZ')));
  // glides from one movement into the next. The mixer only writes what has changed, so it gets its own values back first
  function pose(f, name, dt, fast) {
    if (f.now !== name) { f.now = name; if (name === 'Peck' || name === 'Call') f.act[name].time = 0; } const k = 1 - Math.exp(-dt * fast); let sum = 0; for (const n in f.act) sum += f.w[n] += (+(n === name) - f.w[n]) * k; for (const n in f.act) f.act[n].setEffectiveWeight(f.w[n] / sum);
    for (const [o, r, p] of f.keep) { o.quaternion.copy(r); o.position.copy(p); } f.mix.update(Math.min(dt, .1)); for (const [o, r, p] of f.keep) { r.copy(o.quaternion); p.copy(o.position); }
  }
  // turns hip, knee and heel until the foot stands on its spot, then sets the sole down. Works in the frame of the model
  const chain = [0, 1, 2, 3, 4].map(() => ({ p: new V3(), q: new Q4() }));
  function plant(f, L, target, sole, k) {
    const B = f.bone, bones = [B.Hips, B['Thigh_' + L], B['Shin_' + L], B['Tarsus_' + L], B['Toes_' + L]], from = i => { for (; i < 5; i++) { const u = i ? chain[i - 1] : B.Root, uq = i ? u.q : B.Root.quaternion, up = i ? u.p : B.Root.position; chain[i].q.copy(uq).multiply(bones[i].quaternion); chain[i].p.copy(bones[i].position).applyQuaternion(uq).add(up); } };
    from(0); T.copy(chain[4].p).lerp(target, k);
    for (let n = 0; n < 14; n++) { if (chain[4].p.distanceToSquared(T) < 1e-7) break; for (const i of [2, 1, 3]) { a1.copy(chain[4].p).sub(chain[i].p).normalize(); a2.copy(T).sub(chain[i].p).normalize(); q.setFromUnitVectors(a1, a2); if (i === 3) q.slerp(ONE, .5); bones[i].quaternion.copy(q2.copy(chain[i - 1].q).invert().multiply(q).multiply(chain[i].q)); from(i); } }
    q2.copy(chain[4].q).slerp(sole, k); bones[4].quaternion.copy(chain[3].q).invert().multiply(q2);
  }
  // everything that is not in the six movements. flap = how much the wings beat, lift = feet off the perch (0 to 1) in a hop
  function dress(f, dt, t, lift) {
    const B = f.bone, w = f.w, s = f.seed, air = clamp(w.Fly + w.Glide, 0, 1), ph = f.act.Fly.time / .62 * 6.2832, beat = w.Fly, still = 1 - air;
    // it breathes, and its weight wanders a little from one leg to the other
    const br = Math.sin(t * 5.2 + s) * still, sway = (Math.sin(t * .53 + s) + Math.sin(t * .91 + s * 2.3)) * .5 * still, [hx, hy, hz] = f.hip.map(h => h.step(dt)), tilt = f.tilt.step(dt), roll = f.roll.step(dt);
    B.Root.position.y *= still;      // the flying movement stands a head higher than the sitting one
    B.Hips.position.x += hx + sway * .0035; B.Hips.position.y += hy + br * .0009 + beat * .011 * Math.sin(ph - 1.2); B.Hips.position.z += hz; add(B.Hips, tilt + sway * .012 + beat * .035 * Math.sin(ph + .6), 0, roll - sway * .03); add(B.Chest, br * .012);
    // the head: quick turns with stops in between, and it stays level while the body moves under it
    const [gy, gp, gr] = f.gaze.map(h => h.step(dt)), lev = -(tilt * .85 + beat * .035 * Math.sin(ph + .6)); for (const n of ['Neck1', 'Neck2', 'Head']) { const b = B[n]; b.quaternion.slerp(ONE, clamp(w.Idle + w.Walk, 0, 1)); add(b, (gp + lev) * (n === 'Head' ? .4 : .3), gy * (n === 'Head' ? .4 : .3), (gr - roll * .8) * (n === 'Head' ? .6 : .2)); }
    // the tail: folded like a keel at rest, spread to brake, always a little late
    const tl = f.tail.step(dt), fan = clamp(f.fan.step(dt), -.1, 1.2), bank = f.bank.x; add(B.Tail, tl - tilt * .25 * still, 0, bank * .4); for (const [L, sg] of [['L', 1], ['R', -1]]) for (const i of [1, 2, 3]) add(B['Tail_' + L + i], 0, -sg * i * (.13 * fan), sg * i * (.3 - .22 * Math.min(1, fan)));
    // wings: in the beat the tips bend and come after; at rest they can open a little (o)
    const o = f.open.step(dt), lag = beat * Math.sin(ph); for (const [L, sg] of [['L', 1], ['R', -1]]) { add(B['Wing_Hand_' + L], 0, 0, sg * .2 * lag); for (let i = 1; i < 6; i++) add(B['Prim' + i + '_' + L], 0, 0, sg * .035 * i * lag); add(B['Wing_Arm_' + L], 0, sg * -.1 * o, sg * (.3 * o + br * .008) * still); }
    // the feet: on their spot while it sits, in the air tucked up and half closed
    const P = f.at, hold = f.hold; if (hold > .001) for (const [L, sg] of [['L', 1], ['R', -1]]) { here.set(sg * SIDE, .0142 + lift * .03, ANKLE + lift * .012 + (P?.ball ? 0 : sg * SIDE * SX / SZ * Math.tan(f.dev))); plant(f, L, f.st === 'in' ? footAt(f, sg) : here, q3.setFromAxisAngle(Y, P?.ball ? 0 : -f.dev), hold); }
    for (const m of f.feet) { m.morphTargetInfluences[0] = P && !P.ball ? f.grip : .45 * (1 - f.grip); m.morphTargetInfluences[1] = P?.ball ? f.grip : 0; }
  }
  const q3 = new Q4(), foot = new V3(), mi = new THREE.Matrix4();
  // on its way in: the spot of a foot on the perch, seen from the bird
  function footAt(f, sg) { stand(f, foot, qi, f.yaw, f.slide); foot.add(a3.set(sg * SIDE * SX, .0142 * SY, ANKLE * SZ + (f.at.ball ? 0 : sg * SIDE * SX * Math.tan(f.dev))).applyQuaternion(qi)); f.b.updateWorldMatrix(true, false); return foot.applyMatrix4(mi.copy(f.b.matrixWorld).invert()); }

  // ---------- where it stands: the ankles over the middle of the perch, the soles on it
  function stand(f, v, r, yaw, slide) { place(f.at, v); lean(r, f.at); if (slide) v.add(a1.set(slide, 0, 0).applyQuaternion(r)); r.multiply(q2.setFromAxisAngle(Y, yaw)); v.add(a1.set(0, -.004, -ANKLE * SZ).applyQuaternion(r)); }
  const side = (f, out) => (f.at.out > 0) === out ? 0 : Math.PI;       // the way it faces: out into the air, or in
  const hop = (f, yaw, slide, dev = 0) => { f.hop = { t: 0, a: f.yaw, b: f.yaw + turn(yaw - f.yaw), s0: f.slide, s1: slide, d0: f.dev, d1: dev, big: Math.abs(turn(yaw - f.yaw)) > 1.2 }; f.hop.len = f.hop.big ? .46 : .3; };
  const wayOut = f => { if (!f.at.ball) return side(f, true); lean(qi, f.at); let best = f.yaw, top = -9; for (let i = 0; i < 9; i++) { const y = f.yaw + i * .698, z = -Z.clone().applyAxisAngle(Y, y).applyQuaternion(qi).z - Math.abs(turn(y - f.yaw)) * .25; if (z > top) { top = z; best = y; } } return best; };       // from the nose: away from the tower, which is always on the +z side

  const leap = (f, hard) => { stand(f, go, qi, f.yaw, f.slide); a1.copy(Z).applyQuaternion(f.o.quaternion).setY(0).normalize(); f.p.copy(f.o.position); f.v.copy(a1).multiplyScalar(hard ? 5 : 3).setY(hard ? 4.5 : 3.4); if (hard && f.at && !f.at.ball) { a1.set(0, 0, f.at.out).applyQuaternion(lean(q, f.at) ?? q).setY(0).normalize(); } f.va.copy(a1).multiplyScalar(hard ? 15 : 11).add(a2.set(R(-5, 5), R(2, 5), R(-5, 5))); f.st = 'out'; f.t = 0; f.at = null; f.hop = null; f.hip[1].v = .5; f.tail.v = 5; };
  const send = f => {
    const free = perches.filter(p => p.ok() && !p.cut?.() && !flock.some(g => g.at === p)); if (!free.length) return; reset(f); f.at = free[0].ball && Math.random() < .4 ? free[0] : free[Math.random() * free.length | 0]; f.slide = f.at.ball ? 0 : R(-.25, .25); f.dev = f.at.ball ? 0 : R(-.25, .25);
    lean(qi, f.at); let come; if (f.at.ball) { come = R(-1.3, 1.3); f.yaw = come; a1.set(-Math.sin(come), 0, -Math.cos(come)); } else { f.yaw = side(f, false) + f.dev; a1.set(0, 0, f.at.out).applyQuaternion(qi); } a1.setY(0).normalize(); a2.set(-a1.z, 0, a1.x);
    stand(f, go, qi, f.yaw, f.slide); const d = R(38, 58), s = R(-30, 30); f.a.copy(go).addScaledVector(a1, d).addScaledVector(a2, s).setY(go.y + R(3, 16)); f.len = R(4.2, 5.6); f.va.copy(go).sub(f.a).normalize().multiplyScalar(d / f.len * 1.35).addScaledVector(a2, R(-5, 5)); f.t = 0; f.st = 'in'; f.p.copy(f.a); f.o.position.copy(f.a); f.head = undefined; f.o.visible = true;
  };
  const away = f => { f.st = 'away'; f.at = null; f.o.visible = false; };

  // ---------- what it does while it sits
  const choose = f => {
    const r = Math.random(), rail = !f.at.ball; f.sgn = Math.random() < .5 ? -1 : 1; f.look = 0;
    if (r < .42) { f.act_ = 'look'; f.busy = R(2, 5.5); } else if (r < .56) { f.act_ = 'preen'; f.busy = R(2.6, 5.5); } else if (r < .67) { f.act_ = 'call'; f.busy = 1.6; voice?.(f.o.position); } else if (r < .74) { f.act_ = 'tilt'; f.busy = R(1.6, 3); } else if (r < .8) { f.act_ = 'wipe'; f.busy = 1.3; } else if (r < .85) { f.act_ = 'peck'; f.busy = 1.8; }
    else if (r < .9) { f.act_ = 'shrug'; f.busy = .7; f.open.v = 14; f.tail.v -= 6; }
    else { f.act_ = 'look'; f.busy = R(1, 2); if (!rail) hop(f, f.yaw + R(.5, 1.3) * f.sgn, 0); else if (Math.random() < .45) { const d = R(-.25, .25); hop(f, f.yaw - f.dev + Math.PI + d, f.slide, d); } else { const d = R(-.25, .25); hop(f, f.yaw - f.dev + d, clamp(f.slide + R(.1, .22) * f.sgn, -.4, .4), d); } }
  };
  function act(f, dt, t) {
    const [gy, gp, gr] = f.gaze, A = f.act_; f.tilt.to = 0; f.roll.to = 0; f.open.to = 0; f.fan.to = 0; f.hip[1].to = 0; f.look -= dt;
    if (A === 'preen') { if (f.look < 0) { f.look = R(.6, 1.5); gy.to = f.sgn * R(1.9, 2.5); gp.to = R(.35, .85); gr.to = f.sgn * R(-.4, .2); } gp.v += Math.sin(t * 34) * Math.max(0, Math.sin(t * 5 + f.seed)) * 60 * dt; f.roll.to = -f.sgn * .1; f.open.to = .25; }
    else if (A === 'tilt') { gy.to = 0; gr.to = 0; gp.to = -.95; f.tilt.to = -.16; f.hip[1].to = -.008; }
    else if (A === 'wipe') { f.tilt.to = .55; f.hip[1].to = -.012; gp.to = .95; gy.to = Math.sin((1.3 - f.busy) * 15) * .55; gr.to = gy.to * .8; }
    else if (A === 'call' || A === 'peck') { gy.to = gr.to = gp.to = 0; if (A === 'call') { f.open.to = .5 + .35 * Math.sin(t * 55); f.fan.to = .8; } }
    else if (f.look < 0) { f.look = Math.random() < .35 ? R(.12, .4) : R(.5, 2.2); gy.to = clamp(gy.to * .3 + R(-1.1, 1.1), -1.35, 1.35); gp.to = R(-.25, .3); gr.to = Math.random() < .3 ? R(-.45, .45) : R(-.08, .08); if (Math.random() < .22) f.tail.v += R(-5, -2.5); }
  }

  let wait = R(25, 50), due = 0;
  return {
    perches, get count() { return flock.filter(f => f.st === 'sit').length; }, get list() { return flock; }, get ready() { return ready; }, get busy() { return due > 0 || flock.some(f => f.st !== 'away'); },
    call() { due = 2 + (Math.random() * 4 | 0); wait = 0; },
    // calm: the ship stands still somewhere birds would come. loud: engines, an explosion or a sneeze
    update(dt, t, calm, loud) {
      if (!ready) return 0; const gone = flock.every(f => f.st === 'away'); if (!calm) { for (const f of flock) if (f.st === 'in' || f.st === 'sit') leap(f, true); due = 0; wait = Math.max(wait, 12); if (gone) return 0; }
      else { if (gone && !due && (wait -= dt) <= 0) due = 1 + (Math.random() * 5 | 0); if (due && (wait -= dt) <= 0) { const f = flock.find(f => f.st === 'away'); if (f) send(f); due--; wait = due && f ? R(.3, 2.2) : R(45, 100); if (!f) due = 0; } }
      let left = 0; dt = Math.min(dt, .25);
      for (const f of flock) {
        if (f.st === 'away') continue; f.t += dt; if (f.at && !f.at.ok()) { away(f); continue; }      // another scene: what it sat on is gone
        let lift = 0; f.o.visible = !f.at?.cut?.();
        if (f.st === 'in') {        // a curve down to the perch: beating, a glide, then braking with the body reared up and the feet out in front
          const u = Math.min(1, f.t / f.len), near = sm(u, .74, .93), end = sm(u, .84, 1); stand(f, go, qp, f.yaw, f.slide); a2.copy(Z).applyQuaternion(qp).multiplyScalar(1.5).setY(.25);
          const u2 = u * u, u3 = u2 * u, L = f.len; f.p.set(0, 0, 0).addScaledVector(f.a, 2 * u3 - 3 * u2 + 1).addScaledVector(f.va, (u3 - 2 * u2 + u) * L).addScaledVector(go, 3 * u2 - 2 * u3).addScaledVector(a2, (u3 - u2) * L); f.v.set(0, 0, 0).addScaledVector(f.a, (6 * u2 - 6 * u) / L).addScaledVector(f.va, 3 * u2 - 4 * u + 1).addScaledVector(go, (6 * u - 6 * u2) / L).addScaledVector(a2, 3 * u2 - 2 * u);
          const y = Math.atan2(f.v.x, f.v.z), rate = dt > 0 && f.head !== undefined ? turn(y - f.head) / dt : 0; f.head = y; f.bank.to = clamp(-rate * .9, -.8, .8) * (1 - near); f.bank.step(dt); qf.setFromAxisAngle(Y, y).multiply(q.setFromAxisAngle(Z, f.bank.x)); f.o.position.copy(f.p); f.o.quaternion.copy(qf).slerp(qp, end);
          f.tilt.to = clamp(-Math.atan2(f.v.y, Math.hypot(f.v.x, f.v.z)), -.4, .5) * (1 - near) - .8 * near * (1 - .55 * end); f.fan.to = near; f.tail.to = .35 * near; f.gaze[0].to = clamp(f.bank.x * -.4, -.4, .4); f.gaze[1].to = .25 * near; f.gaze[2].to = -f.bank.x * .7;
          f.act.Fly.timeScale = 1.45 + near * .75 + .12 * Math.sin(t * 1.7 + f.seed); f.hold = sm(u, .88, .985); f.grip = sm(u, .97, 1); f.o.scale.setScalar(clamp(f.t * 3, .001, 1)); pose(f, u > .4 && u < .72 ? 'Glide' : 'Fly', dt, 6);
          if (u >= 1) { f.st = 'sit'; f.t = 0; f.was.copy(go); f.drift.set(0, 0, 0); f.busy = R(1, 2.2); f.act_ = 'look'; f.look = R(.3, .6); f.hip[1].v = -.32; f.hip[2].v = .22; f.tilt.v += 2.6; f.tail.to = 0; f.tail.v = -4; f.bank.to = 0; }
        }
        if (f.st === 'sit') {
          stand(f, go, qp, f.yaw, f.slide); place(f.at, a3); if (f.t <= dt) f.was.copy(a3); a2.copy(a3).sub(f.was).divideScalar(Math.max(dt, .001)); f.was.copy(a3); const sp = dt > 0 ? a2.length() : 0;
          f.fear = Math.max(0, f.fear + dt * (Math.min(sp, 14) - 3.2) * .42); if (f.fear > 1) { leap(f, true); left++; }
          else {
            // what it sits on moves: the body stays behind for a moment
            if (dt > 0) { a1.copy(a2).sub(f.drift).clampLength(0, 1.5).applyQuaternion(q.copy(qp).invert()).multiplyScalar(-.12); f.drift.copy(a2); f.hip[0].v += a1.x; f.hip[1].v += a1.y; f.hip[2].v += a1.z; } const scared = f.fear > .22;
            if (!f.leave && f.t > f.stay && !f.hop) { f.leave = true; f.act_ = 'look'; f.busy = 9; f.wait = R(.5, 1); const y = wayOut(f); if (Math.abs(turn(y - f.yaw)) > .5) hop(f, y, f.slide, 0); }
            if (!f.hop && (f.busy -= dt) < 0) choose(f); act(f, dt, t); f.bank.step(dt); let name = f.act_ === 'peck' ? 'Peck' : f.act_ === 'call' ? 'Call' : 'Idle', fast = 7;
            if (f.hop) { const h = f.hop; h.t += dt; const u = h.t / h.len, fl = clamp((u - .22) / .68, 0, 1), k = sm(fl, 0, 1); if (u < .22) f.hip[1].to = -.022; lift = Math.sin(fl * Math.PI); f.yaw = h.a + (h.b - h.a) * k; f.slide = h.s0 + (h.s1 - h.s0) * k; f.dev = h.d0 + (h.d1 - h.d0) * k; f.gaze[0].to = turn(h.b - f.yaw) * .4; if (h.big) { name = 'Fly'; fast = 9; } f.fan.to = .7; if (u >= 1) { f.hop = null; f.yaw = turn(h.b); f.hip[1].v -= .22; f.tilt.v += .9; f.tail.v -= 3; f.look = R(.2, .5); } stand(f, go, qp, f.yaw, f.slide); go.y += lift * (h.big ? .2 : .1); }
            if (scared) { name = 'Fly'; fast = 14; f.tilt.to = -.15; f.fan.to = 1; }      // hanging on with both wings before it gives up
            if (f.leave && !f.hop && (f.wait -= dt) < .3) { f.hip[1].to = -.034; f.tilt.to = .22; f.gaze[1].to = -.15; f.gaze[0].to = 0; }      // down before it jumps
            f.act.Fly.timeScale = 2.1; f.hold = 1; f.grip = 1 - lift; f.o.scale.setScalar(1); f.o.position.copy(go); f.o.quaternion.copy(qp); pose(f, name, dt, fast); if (f.leave && !f.hop && f.wait < 0) leap(f);
          }
        }
        if (f.st === 'out') {
          f.v.lerp(f.va, 1 - Math.exp(-dt * 1.3)); if (f.t > 1.5) f.va.multiplyScalar(1 + dt * .16); f.p.addScaledVector(f.v, dt); f.o.position.copy(f.p); const y = Math.atan2(f.v.x, f.v.z); a1.copy(Z).applyQuaternion(f.o.quaternion); const d = turn(y - Math.atan2(a1.x, a1.z)); f.bank.to = clamp(-d * 1.2, -.7, .7); f.bank.step(dt); f.o.quaternion.slerp(qf.setFromAxisAngle(Y, y).multiply(q.setFromAxisAngle(Z, f.bank.x)), 1 - Math.exp(-dt * 6));
          f.tilt.to = -.55 * Math.exp(-f.t * 1.4); f.roll.to = 0; f.open.to = 0; f.fan.to = Math.exp(-f.t * 2); f.tail.to = 0; f.hip[1].to = 0; f.gaze[0].to = f.gaze[2].to = 0; f.gaze[1].to = 0; f.hold = 0; f.grip = Math.max(0, f.grip - dt * 9); f.act.Fly.timeScale = 1.5 + .8 * Math.exp(-f.t * 1.1) + .1 * Math.sin(t * 1.7 + f.seed);
          f.o.scale.setScalar(clamp((9 - f.t) * 2, .001, 1)); pose(f, f.t > 3 && Math.sin(t * .9 + f.seed) > .75 ? 'Glide' : 'Fly', dt, f.t < .5 ? 16 : 5); if (f.t > 9) { away(f); continue; }
        }
        f.o.updateMatrixWorld(true); dress(f, dt, t, lift);
      }
      return left;
    }
  };
}
