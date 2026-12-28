import * as THREE from 'three';
import { PAD } from './earth.js';
import { createFlaps } from './flaps.js';
import { HULL, push as gale } from './wind.js';
import { createGimbal, heft, heftB, STOP, HAND } from './rcs.js';
// Real collisions for everything that falls near the ground. Uses the Rapier physics engine; the colliders are the site's own triangles, so a satellite can hang up on a truss or slide down a hood.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); let RP = null, loading = null;
const CALM = { x: 0, z: 0 };
// the air on the belly, per kilo and (m/s)²: the same 545 m² as in the free flight, and 200 t of ship and propellant. That makes 77 m/s, 278 km/h, near the ground
const BELLY = .5 * 1.225 * 545 / 200e3;
const load = () => loading ??= import('./lib/rapier/rapier.es.js').then(async m => { const k = m.default?.init ? m.default : m; await k.init(); RP = k; }).catch(e => console.warn('Collision engine not available', e.message));

export function createSolid({ world, radius, spine, walls, version }) {
  // Exact continuous collision against the site's 60,000 triangles took 90 ms a step with a couple of dozen satellites about. Half-length steps with a cheap look-ahead do the same job in 2.
  const sets = {}, m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), s = V(), up = V(0, 1, 0), d = V(), O = V(), ax = V(), az = V();
  const cube = (w, h, x, y, z, ry = 0, fr = .7) => w.createCollider(RP.ColliderDesc.cuboid(...h).setTranslation(x, y, z).setRotation(new THREE.Quaternion().setFromAxisAngle(up, ry)).setFriction(fr));
  // Building a collision world takes over a tenth of a second. So the work is cut into small bites (the yields): prepare() does one at a time while the page is idle, and whoever needs the world sooner gets the rest at once
  const run = g => { let r; do r = g.next(); while (!r.done); return r.value; }, bites = {}, need = (k, f) => { const g = bites[k] ??= f(); delete bites[k]; return run(g); };
  // all triangles of a group's meshes, in the given frame, within reach metres of the origin, in lots of 4,000
  function triangles(root, inv, reach, skip, still) {      // where everything stands is noted at once, because the pad moves about between bites
    const list = []; if (!still) root.updateWorldMatrix(true, true); (function walk(o) { if (o !== root && skip(o)) return; if (o.isMesh && !o.isInstancedMesh && !o.userData.ghost) list.push([o.geometry, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)]); for (const c of o.children) walk(c); })(root); return cutUp(list, reach);
  }
  function* cutUp(list, reach) {
    const out = [], t = [V(), V(), V()]; let P = [], I = [], done = 0; const lot = () => { if (P.length) out.push([new Float32Array(P), new Uint32Array(I)]); P = []; I = []; };
    for (const [g, M] of list) { const ps = g.attributes.position, ix = g.index, n = ix ? ix.count : ps.count; for (let i = 0; i < n; i += 3) { if (++done % 3000 === 0) yield; let near = false; for (let k = 0; k < 3; k++) { t[k].fromBufferAttribute(ps, ix ? ix.getX(i + k) : i + k).applyMatrix4(M); if (Math.hypot(t[k].x, t[k].z) < reach) near = true; } if (!near) continue; for (let k = 0; k < 3; k++) { I.push(P.length / 3); P.push(t[k].x, t[k].y, t[k].z); } if (I.length >= 12000) lot(); } }
    lot(); return out;
  }
  function* build(mars) {
    const w = new RP.World({ x: 0, y: mars ? -3.71 : -9.81, z: 0 }); w.timestep = 1 / 120; const S = { w, mars, acc: 0, movers: [], ship: [], flap: [], booster: [], on: true, n: 0 };
    const kin = () => w.createRigidBody(RP.RigidBodyDesc.kinematicPositionBased());
    if (mars) cube(w, [400, 5, 400], 0, -5, 0);
    else {
      const root = world.site.site; world.pad.updateWorldMatrix(true, false); root.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(world.pad.matrixWorld).invert(), mv = []; root.traverse(o => { if (o.userData.move && o.getWorldPosition(p).applyMatrix4(inv).setY(0).length() <= 60) mv.push([o, triangles(o, new THREE.Matrix4().copy(o.matrixWorld).invert(), 60, () => false, true)]); });
      for (const t of yield* triangles(root, inv, 130, o => o.userData.move || o === world.site.sheet || o === world.site.under, true)) { w.createCollider(RP.ColliderDesc.trimesh(...t).setFriction(.6)); yield; }
      const a = Math.atan2(.604, .797); for (const [hx, hz, X, Z] of PAD.i ? [] : [[300, 150, 0, 159], [300, 150, 0, -159], [129, 9.2, 171, 0], [129, 9.2, -171, 0]]) { const c = V(X, 0, Z).applyAxisAngle(up, -a); cube(w, [hx, 4, hz], c.x, -4, c.z, -a); } cube(w, [300, 4, 300], 0, PAD.i ? -4 : -21, 0);      /* Pad 1 has no trench */
      for (const [o, g] of mv) { const lots = yield* g; if (!lots.length) continue; const b = kin(); for (const t of lots) { w.createCollider(RP.ColliderDesc.trimesh(...t).setFriction(.55), b); yield; } S.movers.push({ o, b }); }
      S.booster.push(w.createCollider(RP.ColliderDesc.cylinder(34.7, 4.56).setTranslation(0, -PAD.gy - 34.2, 0).setFriction(.3))); for (const A of [Math.PI / 2, -Math.PI / 2, Math.PI]) S.booster.push(cube(w, [2.2, .35, 2.2], Math.sin(A) * 7.45, -PAD.gy - 3.05, Math.cos(A) * 7.45, A - Math.PI / 2));
    }
    for (let i = 0; i < 13; i++) { const b = kin(), r = radius(Math.min(51.4, i * 4 + 2)); w.createCollider(RP.ColliderDesc.cylinder(2.05, r + .06).setFriction(.25), b); S.ship.push(b); }
    for (const f of walls) { const b = kin(), pts = []; for (const z of [-.25, .25]) for (const [x, y] of f.poly) pts.push(x * f.side, y, z); const c = RP.ColliderDesc.convexHull(new Float32Array(pts)); w.createCollider(c.setFriction(.3), b); S.flap.push({ b, f }); }
    S.first = true; return S;
  }
  const place = (b, x, r, first) => { if (first) { b.setTranslation(x, true); b.setRotation(r, true); } else { b.setNextKinematicTranslation(x); b.setNextKinematicRotation(r); } };
  // A ship that slipped off the catch pins, as one rigid body among the tower, the fuelling arm, the launch mount and the chopsticks. The two arms are bodies of their own on their hinges, held shut by a stiff spring: the ship rests on them by its catch pins, scrapes along them and shoves them apart, but never passes through.
  let wk = null; const kept = [];
  function wreckWorld() { if (wk) return wk; if (!RP) { load(); return null; } return wk = need('wreck', wreckBites); }
  function* wreckBites() {
    const w = new RP.World({ x: 0, y: -9.81, z: 0 }); w.timestep = 1 / 240; world.pad.updateWorldMatrix(true, false); const root = world.site.site, inv = new THREE.Matrix4().copy(world.pad.matrixWorld).invert(), o = world.site.qds[0];
    for (const t of yield* triangles(root, inv, 420, o => o.userData.move || o === world.site.under)) { w.createCollider(RP.ColliderDesc.trimesh(...t).setFriction(.3).setCollisionGroups(0x0004ffff)); yield; } o.updateWorldMatrix(true, true); const t2 = yield* triangles(o, new THREE.Matrix4().copy(o.matrixWorld).invert(), 60, () => false), arm = w.createRigidBody(RP.RigidBodyDesc.fixed()), armC = t2.map(t => w.createCollider(RP.ColliderDesc.trimesh(...t).setFriction(.3).setCollisionGroups(0x0004ffff), arm))[0]; yield;
    const post = w.createRigidBody(RP.RigidBodyDesc.fixed()), sticks = world.site.arms[0].pair.map(({ a, s }) => { const b = w.createRigidBody(RP.RigidBodyDesc.dynamic().setCanSleep(false)), c = (h, x, y, z, fr) => w.createCollider(RP.ColliderDesc.cuboid(...h).setTranslation(x, y, z).setDensity(330).setFriction(fr).setRestitution(.05).setCollisionGroups(0x00020001), b); const l = PAD.i ? 3.4 : 0; /* longer arms on Pad 1 */ c([.31, .34, 9.2 + l], s * 2.53, -.34, -16.4 - l, .16); c([1.62, 2.15, 9.2 + l], s * 4.34, -2.95, -15.9 - l, .3); return { a, s, b, j: null, k: 0 }; });
    return { post, sticks, w, o, arm, armC, b: null, gim: createGimbal(), H: heft(160e3, 40e3, 1600e3), acc: 0, still: 0, hit: 0, t: 0, inv: new THREE.Matrix4(), grip: (k, u) => k.j.configureMotorPosition(-k.s * .62 * u, 6e8 * (1 - .8 * u), 9e7) };
  }
  // one bite of the work that is still to do; false when all is ready
  const prepare = () => { if (!RP) { load(); return false; } if (!wk) { bites.wreck ??= wreckBites(); const r = bites.wreck.next(); if (r.done) { wk = r.value; delete bites.wreck; } return true; } if (!sets.pad) { bites.pad ??= build(false); const r = bites.pad.next(); if (r.done) { sets.pad = r.value; delete bites.pad; } return true; } return false; };
  // the ship arm swings away while the ship slips off the pins: it only counts as solid once the drawn one has come to rest
  const armSet = (K, on) => { K.armOn = on; for (let i = 0; i < K.arm.numColliders(); i++) K.arm.collider(i).setEnabled(on); }, armFollow = K => {
    K.o.updateWorldMatrix(true, false); K.o.matrixWorld.decompose(p, q, s); const l = K.armQ, rest = l && K.t > .1 && l.angleTo(q) < 1e-4; (K.armQ ??= new THREE.Quaternion()).copy(q); if (!rest) return; K.arm.setTranslation(p.sub(O), true); K.arm.setRotation(q, true); armSet(K, true);
  };
  const wreck = {
    ready: () => !!wreckWorld(),
    // push and turn = starting velocity and rotation, both world vectors
    start(body, push, turn, game, keep) {
      const K = wreckWorld(); if (!K) return false; if (K.b) K.w.removeRigidBody(K.b); O.copy(world.pad.position); K.o.updateWorldMatrix(true, false); K.o.matrixWorld.decompose(p, q, s); K.arm.setTranslation(p.sub(O), true); K.arm.setRotation(q, true); K.armQ = null; armSet(K, !!game);
      for (const k of K.sticks) { if (k.j) K.w.removeImpulseJoint(k.j, true); k.a.updateWorldMatrix(true, false); k.a.matrixWorld.decompose(p, q, s); p.sub(O); k.b.setTranslation(p, true); k.b.setRotation(q, true); k.b.setLinvel(d.set(0, 0, 0), true); k.b.setAngvel(d, true); k.j = K.w.createImpulseJoint(RP.JointData.revolute({ x: p.x, y: p.y, z: p.z }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), K.post, k.b, true); k.k = k.a.rotation.y; K.grip(k, 0); }
      K.touch = K.push2 = K.key2 = null; for (const k of K.sticks) for (let i = 0; i < k.b.numColliders(); i++) k.b.collider(i).setEnabled(!game);      /* in the landing game the app itself watches the arms */ K.t = K.acc = K.still = K.hit = 0; K.felt = null; K.cat = !!game; K.ver = version?.() ?? 3; const hv = game === 2; K.lo = hv ? -26 - PAD.hang : 0; K.hi = hv ? 46 - PAD.hang : 52; K.rad = hv ? () => 4.56 : y => radius(Math.min(51.4, y));      /* 2 = the booster: longer, no flaps, three grid fins near the top */ K.fly = game ? 9 : 0; K.gim.clear(); { const o = keep; /* the flaps as they stood before: { a, on } */ K.fl = hv ? null : createFlaps(() => K.ver); if (o && K.fl) { for (let i = 0; i < 4; i++) K.fl.a[i] = K.fl.to[i] = o.a[i]; K.fl.on = o.on; } } K.H = hv ? heftB(250e3, 150e3, 3650e3) : heft(160e3, 40e3, 1600e3); const b = K.b = K.w.createRigidBody(RP.RigidBodyDesc.dynamic().setTranslation(body.position.x - O.x, body.position.y - O.y, body.position.z - O.z).setRotation(body.quaternion).setLinvel(push.x, push.y, push.z).setAngvel({ x: turn.x, y: turn.y, z: turn.z }).setCcdEnabled(true).setAngularDamping(.02));
      for (let y = K.lo + 2; y < K.hi; y += 4) K.w.createCollider(RP.ColliderDesc.cylinder(2, K.rad(y)).setTranslation(0, y, 0).setDensity(40).setFriction(.3).setRestitution(.12).setCollisionGroups(0x0001ffff), b);
      if (hv) { for (const A of [Math.PI / 2, -Math.PI / 2, Math.PI]) K.w.createCollider(RP.ColliderDesc.cuboid(2.2, .35, 2.2).setTranslation(Math.sin(A) * 7.45, 40, Math.cos(A) * 7.45).setRotation(new THREE.Quaternion().setFromAxisAngle(up, A - Math.PI / 2)).setDensity(40).setFriction(.3).setCollisionGroups(0x0001ffff), b); return true; }
      for (const e of [-1, 1]) K.w.createCollider(RP.ColliderDesc.cuboid(.45, .16, .3).setTranslation(e * 4.72, 39.13, 0).setDensity(40).setFriction(.12).setCollisionGroups(0x0001ffff), b);      // the two catch pins
      K.inv.copy(body.matrixWorld).invert(); for (const f of walls) { m1.copy(f.o.matrixWorld).premultiply(K.inv); const pts = []; for (const z of [-.25, .25]) for (const [x, y] of f.poly) { p.set(x * f.side, y, z); if (m1.determinant() < 0) p.x *= -1; p.applyMatrix4(m1); pts.push(p.x, p.y, p.z); } const c = RP.ColliderDesc.convexHull(new Float32Array(pts)); if (c) K.w.createCollider(c.setDensity(40).setFriction(.3).setCollisionGroups(0x0001ffff), b); }
      return true;
    },
    // moves the body; true once any part of the hull is down on the ground
    step(dt, body, eng) { try { return this.run(dt, body, eng); } catch (e) { console.warn('Collision engine restarted:', e.message); wk = null; return true; } },
    // what turns it is what turns a real one: the angle of the engines that burn, times their thrust, against its inertia. aux = the push that flaps or fins and thrusters can add (rad/s²). n = the turning asked for (rad/s², the picture's axes); around its own length it gets all of that
    torque(K, b, h, w, a, nx, ny, nz, most, aux) {
      const H = K.H, G = K.gim, k = a * H.m * H.cg / H.tilt; ax.set(1, 0, 0).applyQuaternion(q); az.set(0, 0, 1).applyQuaternion(q); const ex = nx * ax.x + ny * ax.y + nz * ax.z, ez = nx * az.x + ny * az.y + nz * az.z, r = (nx * d.x + ny * d.y + nz * d.z) * h; G.turn(ex, ez, k, most, h);
      let X = ex - G.ax, Z = ez - G.az, fx = 0, fz = 0; if (K.fl) { const f = K.fl; if (f.q > 3) { const Q = f.turn([X, nx * d.x + ny * d.y + nz * d.z, Z], [w.x * ax.x + w.y * ax.y + w.z * ax.z, w.x * d.x + w.y * d.y + w.z * d.z, w.x * az.x + w.y * az.y + w.z * az.z], h); fx = Q[0]; fz = Q[2]; X -= f.can[0]; Z -= f.can[2]; } else f.rest(h); } X = (G.ax + fx + Math.max(-aux, Math.min(aux, X))) * h; Z = (G.az + fz + Math.max(-aux, Math.min(aux, Z))) * h; b.setAngvel({ x: w.x + ax.x * X + az.x * Z + d.x * r, y: w.y + ax.y * X + az.y * Z + d.y * r, z: w.z + ax.z * X + az.z * Z + d.z * r }, true);
    },
    // how hard it can be turned right now
    able(K, a, most, aux) { const H = K.H; return a * H.m * H.cg / H.tilt * most + aux + (K.fl ? Math.min(K.fl.top[0], K.fl.top[2]) : 0); },
    // the wind on the four flaps, from how it moves. Gives back what the thrusters add, or, on the booster, thrusters and fins together
    wind(K, v, gas, fin, thick = 1.2) { const q1 = Math.min(1, Math.hypot(v.x, v.y, v.z) / 88); if (!K.fl) return gas + fin * q1 * q1; ax.set(1, 0, 0).applyQuaternion(q); az.set(0, 0, 1).applyQuaternion(q); K.fl.air([-(v.x * ax.x + v.y * ax.y + v.z * ax.z), -(v.x * d.x + v.y * d.y + v.z * d.z), -(v.x * az.x + v.y * az.y + v.z * az.z)], thick, K.H); return gas; },
    get flaps() { return wk?.b && wk.fl; },
    get gim() { return wk?.gim; },
    // the long fall, belly down, engines off. Only the air holds it back: 545 m² of belly, square to the hull: with the nose tipped up a little it slides tail first, with the nose down nose first. Rolling a round hull does nothing, so to go sideways it has to turn its nose that way, and the flaps turn it only slowly. The four flaps do the tipping and turning, the gas thrusters only what is left over.
    // eng.drop = { x, z: how hard it should be pushed across (m/s²), hx, hz: where the nose points }. For a player who gets help there is also fast = 1, thrusters that turn it as quickly as the keys ask, and sx, sz = a push across the hull, which it banks for. No real ship has that: without it a key does nothing you can see for two seconds
    drop(K, b, eng, h, m, w, v) {
      const o = eng.drop, y = b.translation().y, thin = Math.exp(-Math.max(0, y) / 7500), L = K.fl, sx0 = o.sx || 0, sz0 = o.sz || 0, aux = this.wind(K, v, o.fast ? .16 : .02, 0, 1.225 * thin), nl = 1 / Math.max(.05, Math.hypot(d.x, d.z)), push = (o.x * d.x + o.z * d.z) * nl /* a round hull is only pushed along the way its nose points, tail or nose first */, l = 1 / Math.hypot(push, 9.81, sx0, sz0), fx = (push * d.x * nl + sx0) * l, fy = 9.81 * l, fz = (push * d.z * nl + sz0) * l, c = o.hx * fx + o.hz * fz; let nx = o.hx - fx * c, ny = -fy * c, nz = o.hz - fz * c; { const n = 1 / Math.hypot(nx, ny, nz); nx *= n; ny *= n; nz *= n; }
      let ex = d.y * nz - d.z * ny + s.y * fz - s.z * fy, ey = d.z * nx - d.x * nz + s.z * fx - s.x * fz, ez = d.x * ny - d.y * nx + s.x * fy - s.y * fx; const k0 = Math.hypot(ex, ey, ez), kz = d.x * nx + d.y * ny + d.z * nz + s.x * fx + s.y * fy + s.z * fz; if (kz < 0 && k0 < .5) { ex += s.x; ey += s.y; ez += s.z; }      /* turned right round: any way will do */
      ax.set(1, 0, 0).applyQuaternion(q); const E = [ex * ax.x + ey * ax.y + ez * ax.z, ex * d.x + ey * d.y + ez * d.z, ex * s.x + ey * s.y + ez * s.z], W = [w.x * ax.x + w.y * ax.y + w.z * ax.z, w.x * d.x + w.y * d.y + w.z * d.z, w.x * s.x + w.y * s.y + w.z * s.z], A = [0, 0, 0];
      for (let i = 0; i < 3; i++) { const e = Math.abs(E[i]), top = L.top[i] + aux; A[i] = Math.max(-top, Math.min(top, (Math.sign(E[i]) * (o.fast ? Math.min(1.3 * e, Math.sqrt(.8 * top * e), .7) : Math.min(.55 * e, Math.sqrt(.5 * top * e), .35)) - W[i]) * (o.fast ? 4 : 1.8))); } A[2] *= Math.max(0, 1 - 5 * Math.abs(E[1])); /* level first, then turn the nose */
      const Q = L.turn(A, W, h); for (let i = 0; i < 3; i++) A[i] = (Q[i] + Math.max(-aux, Math.min(aux, A[i] - L.can[i]))) * h; b.setAngvel({ x: w.x + ax.x * A[0] + d.x * A[1] + s.x * A[2], y: w.y + ax.y * A[0] + d.y * A[1] + s.y * A[2], z: w.z + ax.z * A[0] + d.z * A[1] + s.z * A[2] }, true);
      const F = L.F, al = v.x * d.x + v.y * d.y + v.z * d.z, sx = v.x - al * d.x, sy = v.y - al * d.y, sz = v.z - al * d.z, k = -Math.hypot(sx, sy, sz) * BELLY * thin, kn = -Math.abs(al) * (al > 0 ? 24 : 75) / 545 * BELLY * thin, f = 1 / K.H.m; b.applyImpulse({ x: m * h * (sx0 + sx * k + al * d.x * kn + (F[0] * ax.x + F[1] * d.x + F[2] * s.x) * f), y: m * h * (sy * k + al * d.y * kn + (F[0] * ax.y + F[1] * d.y + F[2] * s.y) * f), z: m * h * (sz0 + sz * k + al * d.z * kn + (F[0] * ax.z + F[1] * d.z + F[2] * s.z) * f) }, true);
    },
    // standing up: three engines burn and swing, the flaps help while there is wind on them, and the nose comes up. All of it is the same air and the same engines as before and after. eng.x, z = the lean it makes for, eng.k = throttle
    flip(K, b, eng, h, m, w, v, a) {
      const l = 1 / Math.hypot(eng.x, 1, eng.z), ux = eng.x * l, uy = l, uz = eng.z * l, thin = Math.exp(-Math.max(0, b.translation().y) / 7500), aux = this.wind(K, v, .03, 0, 1.225 * thin), cx = d.y * uz - d.z * uy, cy = d.z * ux - d.x * uz, cz = d.x * uy - d.y * ux, l1 = Math.hypot(cx, cy, cz), dt = d.x * ux + d.y * uy + d.z * uz, an = Math.atan2(l1, dt), top = this.able(K, a, STOP, aux);
      const r = l1 > 1e-6 ? Math.min(.9 * an, Math.sqrt(.8 * top * an), .75) / l1 : 0, ex = cx * r, ey = cy * r, ez = cz * r; this.torque(K, b, h, w, a, (ex - w.x) * 3, (ey - w.y) * 3, (ez - w.z) * 3, STOP, aux);
      const al = v.x * d.x + v.y * d.y + v.z * d.z, sx = v.x - al * d.x, sy = v.y - al * d.y, sz = v.z - al * d.z, k = -Math.hypot(sx, sy, sz) * BELLY * thin, kn = a - Math.abs(al) * al * (al > 0 ? 24 : 75) / 545 * BELLY * thin; b.applyImpulse({ x: m * h * (sx * k + d.x * kn), y: m * h * (sy * k + d.y * kn), z: m * h * (sz * k + d.z * kn) }, true);
    },
    // flown by hand: the ship turns itself towards the lean that is asked for, quickly with the engines lit and lazily on the flaps alone, and turns its face to the camera. eng = { k: throttle, x, z: lean, yaw }
    fly(K, b, eng, h) {
      K.fly += h; q.copy(b.rotation()); d.set(0, 1, 0).applyQuaternion(q); s.set(0, 0, 1).applyQuaternion(q); const m = b.mass(), w = b.angvel(), v = b.linvel(), a = eng.k * (eng.big ? 75 : 25), g = .35 + .65 * eng.k; const o = K.air || CALM, u = { x: v.x - o.x, y: v.y, z: v.z - o.z } /* how it moves through the air, which moves itself when there is wind */, W = gale(o, K.fl ? HULL.ship : HULL.booster); if (eng.drop) return this.drop(K, b, eng, h, m, w, u); if (eng.flip) return this.flip(K, b, eng, h, m, w, u, a); if (eng.raw) return this.raw(K, b, eng, h, m, w, u, a); if (eng.free) return this.free(K, b, eng, h, m, w, u, a); if (eng.soft) return this.soft(K, b, eng, h, m, w, v, a, W);
      const l = 1 / Math.hypot(eng.x, 1, eng.z), ux = eng.x * l, uy = l, uz = eng.z * l, yaw = (s.z * Math.sin(eng.yaw) - s.x * Math.cos(eng.yaw)) * .9, r = 5 * g, aux = this.wind(K, u, .06, .14);
      const cx = d.y * uz - d.z * uy, cy = d.z * ux - d.x * uz, cz = d.x * uy - d.y * ux, l1 = Math.hypot(cx, cy, cz), G = l1 > 1e-6 ? Math.min(1.9 * g * l1, Math.sqrt(1.2 * this.able(K, a, STOP, aux) * l1)) / l1 : 0;
      const ex = cx * G + yaw * d.x, ey = cy * G + yaw * d.y, ez = cz * G + yaw * d.z; this.torque(K, b, h, w, a, (ex - w.x) * r, (ey - w.y) * r, (ez - w.z) * r, STOP, aux);
      if (eng.drag && eng.big) { const D = eng.drag * Math.hypot(u.x, u.y, u.z) * h; b.applyImpulse({ x: m * (a * d.x * h - u.x * D + eng.air.x * h), y: m * (a * d.y * h - v.y * D), z: m * (a * d.z * h - u.z * D + eng.air.z * h) }, true); return; }      // the booster while it is still fast
      const c = .012 * h; b.applyImpulse({ x: m * (a * d.x * h - v.x * c * 4 + W.x * h), y: m * (a * d.y * h - v.y * c), z: m * (a * d.z * h - v.z * c * 4 + W.z * h) }, true);
    },
    // flown with a light hand, for the game: eng.soft = the sideways speed asked for (m/s), a = how hard it may push for it (m/s²), d = how little it leans for that, q = how quickly it answers (1/s), w = how much of the wind it takes out. A push that builds up over a moment is what keeps a hull as long as a tower block from rocking at every key. It gathers and sheds that speed evenly and never swings past it. How far it leans follows from the push, not the other way round, so there is nothing to catch or to balance. Falling, thrust, weight and everything it can hit stay as they are
    soft(K, b, eng, h, m, w, v, a, W) {
      const C = K.push2 ??= { x: a * d.x, z: a * d.z, up: Math.max(8, a * d.y), t: 0 } /* it is taken over just as it leans and as its engines push it, and goes over to its new lean within three seconds, or it would snap upright */, u3 = Math.min(1, (C.t += h) / 3), ease = u3 * u3 * (3 - 2 * u3), soft = .25 + .75 * ease, lim = eng.soft.a * (.3 + .7 * Math.min(1, eng.k * 1.7)), D = C.up + (eng.soft.d - C.up) * ease, Q = eng.soft.q, e1 = 1 - Math.exp(-h * Q * soft); let x = (eng.soft.x - v.x) * Q * .36, z = (eng.soft.z - v.z) * Q * .36; const l0 = Math.hypot(x, z), c = l0 > lim ? lim / l0 : 1; C.x += (x * c - W.x * eng.soft.w - C.x) * e1; C.z += (z * c - W.z * eng.soft.w - C.z) * e1; /* w = how much of the wind it leans against by itself */
      const l = 1 / Math.hypot(C.x, D, C.z), ux = C.x * l, uy = D * l, uz = C.z * l, kA = Q * .9 * soft /* it leans about half of what it really would, and only a third close to the arms: a long hull that leans far swings its ends about, and those are what has to meet the arms */, yaw = (s.z * Math.sin(eng.yaw) - s.x * Math.cos(eng.yaw)) * .9, tx = (d.y * uz - d.z * uy) * kA + yaw * d.x, ty = (d.z * ux - d.x * uz) * kA + yaw * d.y, tz = (d.x * uy - d.y * ux) * kA + yaw * d.z, r = 1 - Math.exp(-h * 10), nx = (tx - w.x) * r, ny = (ty - w.y) * r, nz = (tz - w.z) * r;
      ax.set(1, 0, 0).applyQuaternion(q); az.set(0, 0, 1).applyQuaternion(q); K.gim.turn((nx * ax.x + ny * ax.y + nz * ax.z) / h, (nx * az.x + ny * az.y + nz * az.z) / h, a * K.H.m * K.H.cg / K.H.tilt, STOP, h); if (K.fl) K.fl.rest(h);
      b.setAngvel({ x: w.x + nx, y: w.y + ny, z: w.z + nz }, true); b.applyImpulse({ x: m * (C.x + W.x) * h, y: m * (a * d.y - v.y * .012) * h, z: m * (C.z + W.z) * h }, true);
    },
    // no help at all: the keys turn the nose, for as long as they are held, and the flight computer keeps it where it was left, leaning or not, as it does for a real pilot. Nothing brings it upright and nothing stops the drift: that is the player's job. The air holds it back as hard as its side or its nose is turned into the wind. The turn around its own length is looked after: it keeps its catch pins across the arms
    raw(K, b, eng, h, m, w, v, a) {
      const n = Math.max(1, Math.hypot(eng.x, eng.z)), sp = Math.hypot(v.x, v.y, v.z), q1 = Math.min(1, sp / 88), aux = this.wind(K, v, .1, .16) /* twice what the thrusters really have, or the first second of a key would not show */, T = this.able(K, a, HAND, aux) / n, al = v.x * d.x + v.y * d.y + v.z * d.z, D = (.2 + .3 * q1) * h, sx = v.x - al * d.x, sy = v.y - al * d.y, sz = v.z - al * d.z, k = Math.hypot(sx, sy, sz) * (K.fl ? BELLY : 9.81 / 7744) * h, kn = .012 * h, tw = d.y > .85 ? (s.z * Math.sin(eng.yaw) - s.x * Math.cos(eng.yaw)) * .7 : 0, r = (w.x * d.x + w.y * d.y + w.z * d.z - tw) * Math.min(1, 3 * h);
      { const W = K.fl ? d.y > .8 ? .2 : .42 : .11, e = K.key2 ??= { x: 0, z: 0 }, f = 1 - Math.exp(-h * 5); e.x += (eng.z / n * W - e.x) * f; e.z += (-eng.x / n * W - e.z) * f; const R = 2.6, m1 = T * n, tx = Math.max(-m1, Math.min(m1, (e.x - w.x + (w.x * d.x + w.y * d.y + w.z * d.z) * d.x) * R)), tz = Math.max(-m1, Math.min(m1, (e.z - w.z + (w.x * d.x + w.y * d.y + w.z * d.z) * d.z) * R)); this.torque(K, b, h, s.set(w.x - r * d.x, w.y * (1 - D) - r * d.y, w.z - r * d.z), a, tx, 0, tz, HAND, aux); }
      b.applyImpulse({ x: m * (a * d.x * h - sx * k - al * d.x * kn), y: m * (a * d.y * h - sy * k - al * d.y * kn), z: m * (a * d.z * h - sz * k - al * d.z * kn) }, true);
    },
    // off the pins: it turns whichever way the keys say, as far round as you like, and holds still when they are let go
    free(K, b, eng, h, m, w, v, a) {
      const f = eng.free, r = 3, al = v.x * d.x + v.y * d.y + v.z * d.z, sx = v.x - al * d.x, sy = v.y - al * d.y, sz = v.z - al * d.z, k = Math.hypot(sx, sy, sz) * 9.81 / 7744 * h, kn = .006 * h; s.set(f.x, f.y, f.z).applyQuaternion(q);
      { const aux = this.wind(K, v, .12, .13); this.torque(K, b, h, w, a, (s.x - w.x) * r, (s.y - w.y) * r, (s.z - w.z) * r, HAND, aux); } b.applyImpulse({ x: m * (a * d.x * h - sx * k - al * d.x * kn), y: m * (a * d.y * h - sy * k - al * d.y * kn), z: m * (a * d.z * h - sz * k - al * d.z * kn) }, true);
    },
    // what is felt on board (m/s²): how its speed really changes, without gravity
    get felt() { return wk?.b && wk.felt; },
    get touch() { return wk?.touch; },
    get spin() { return wk?.b?.angvel() ?? { x: 0, y: 0, z: 0 }; },
    get vel() { return wk?.b?.linvel() ?? { x: 0, y: 0, z: 0 }; },
    // off the ground again after a landing
    lift(body) { const b = wk.b; b.setTranslation({ x: body.position.x - O.x, y: body.position.y - O.y + .5, z: body.position.z - O.z }, true); b.setRotation(body.quaternion, true); b.setLinvel({ x: 0, y: 2.5, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); wk.touch = null; wk.acc = wk.still = 0; },
    run(dt, body, eng) {
      const K = wk, b = K.b; K.air = this.air ? this.air(b.translation().y) : null; if (!K.armOn && dt > 0) armFollow(K); K.acc = Math.min(K.acc + dt, .1); const s0 = K.t, f0 = b.linvel(); while (K.acc >= 1 / 240) {
        K.acc -= 1 / 240; K.t += 1 / 240; if (eng) this.fly(K, b, eng, 1 / 240); const v0 = b.linvel(); K.w.step(); if (K.fly > 1.2) { const v = b.linvel(); if (Math.hypot(v.x - v0.x, v.y - v0.y, v.z - v0.z) > 13) { K.touch = null; return true; } }        // flew into something hard
        if (!K.cat && K.t > 1.3) { const u = Math.min(1, (K.t - 1.3) / 2.2); for (const k of K.sticks) K.grip(k, u); }        // still hanging in the arms after a couple of seconds: they give way and swing open
        const v = b.linvel(), a = b.angvel(); K.still = !(eng?.k > .05) && Math.hypot(v.x, v.y, v.z) + 20 * Math.hypot(a.x, a.y, a.z) < 2.5 ? K.still + 1 / 240 : 0;
        if (!K.cat && K.still > .7) { K.still = 0; const m = b.mass(); b.applyImpulseAtPoint({ x: -m * 1.5, y: 0, z: -m * 2.5 }, p.set(0, 45, 0).applyQuaternion(q.copy(b.rotation())).add(b.translation()), true); }      // hung up on something: tip it over, away from the tower
        const t = b.translation(), r = b.rotation(); body.position.set(t.x + O.x, t.y + O.y, t.z + O.z); body.quaternion.set(r.x, r.y, r.z, r.w); d.set(0, 1, 0).applyQuaternion(body.quaternion); const side = Math.sqrt(Math.max(0, 1 - d.y * d.y));
        for (let y = K.lo; y <= K.hi; y += 4) if (t.y + d.y * y - side * K.rad(y) < .35) { K.touch = { v: Math.max(0, -v0.y), side: Math.hypot(v0.x, v0.z), tilt: Math.acos(Math.min(1, Math.max(-1, d.y))), x: t.x, z: t.z }; return true; }
      } { const n = K.t - s0, f1 = b.linvel(); if (n > 1e-6) { const F = K.felt ??= { x: 0, y: 0, z: 0 }; F.x = (f1.x - f0.x) / n; F.y = (f1.y - f0.y) / n + 9.81; F.z = (f1.z - f0.z) / n; } } return false;
    },
    // how far the falling ship has pushed the two arms round
    get swing() { return wk?.b ? wk.sticks.map(k => { const r = k.b.rotation(); return 2 * Math.atan2(r.y, r.w); }) : null; }
  };
  return {
    load, wreck, sets, prepare,
    // each pad has a world of its own; the one that was used last stays ready
    swap() { const was = 1 - PAD.i; kept[was] = [wk, sets.pad]; [wk, sets.pad] = kept[PAD.i] || [null, null]; delete bites.wreck; delete bites.pad; }, get ready() { return !!RP; }, origin: O,
    // P = scene values, ship = hull present and close to the ground
    // should the engine ever fail inside, its world is thrown away and a fresh one is built, instead of failing again on every frame
    step(dt, P, ship, booster) { try { return this.run(dt, P, ship, booster); } catch (e) { console.warn('Collision engine restarted:', e.message); const k = P.mars ? 'mars' : 'pad'; if (sets[k]) sets[k].dead = true; delete sets[k]; return null; } },
    run(dt, P, ship, booster) {
      if (!RP) { load(); return null; } const k = P.mars ? 'mars' : 'pad'; if (P.mars) O.set(0, -P.alt, 0); else O.copy(world.pad.position); const S = sets[k] ??= need(k, () => build(P.mars)), w = S.w; S.used = 1; if (P.mars) w.gravity.y = P.mars === 2 ? -1.62 : -3.71; /* 2 = the Moon */
      if (S.shipOn !== ship) { S.shipOn = ship; for (const b of S.ship) b.setEnabled(ship); for (const f of S.flap) f.b.setEnabled(ship); S.first = true; } if (S.boostOn !== booster) { S.boostOn = booster; for (const c of S.booster) c.setEnabled(booster); }
      if (!S.n) { S.first = true; S.acc = 0; return S; }                    // nothing is falling: nothing to work out
      S.acc = Math.min(S.acc + dt, .05); let n = Math.floor(S.acc * 120); S.acc -= n / 120; if (!n) return S;
      if (ship) { S.ship.forEach((b, i) => { p.copy(spine[i].p); d.subVectors(spine[i + 1].p, p); p.addScaledVector(d, .5).sub(O); place(b, p, q.setFromUnitVectors(up, d.normalize()), S.first); }); for (const { b, f } of S.flap) { f.o.matrixWorld.decompose(p, q, s); if (s.x < 0) { m1.copy(f.o.matrixWorld).multiply(m2.makeScale(-1, 1, 1)); m1.decompose(p, q, s); } place(b, p.sub(O), q, S.first); } }
      for (const { o, b } of S.movers) { o.updateWorldMatrix(true, false); o.matrixWorld.decompose(p, q, s); place(b, p.sub(O), q, S.first); } S.first = false; for (let i = 0; i < n; i++) w.step(); return S;
    },
    add(S, s0, half) { const o = s0.o, b = S.w.createRigidBody(RP.RigidBodyDesc.dynamic().setTranslation(o.position.x - O.x, o.position.y - O.y, o.position.z - O.z).setRotation(o.quaternion).setLinvel(s0.v.x, s0.v.y, s0.v.z).setAngvel(s0.w).setSoftCcdPrediction(1).setLinearDamping(S.mars ? 0 : .03).setAngularDamping(S.mars ? .05 : .25)); S.w.createCollider(RP.ColliderDesc.roundCuboid(half.x - .05, half.y - .05, half.z - .05, .05).setDensity(500).setFriction(.45).setRestitution(.12), b); s0.body = b; s0.set = S; S.n++; },
    // storm debris: light, bouncy, and pushed along by the wind
    addJunk(S, o) { const u = o.userData, b = S.w.createRigidBody(RP.RigidBodyDesc.dynamic().setTranslation(o.position.x - O.x, o.position.y - O.y, o.position.z - O.z).setLinvel(u.v.x, u.v.y, u.v.z).setAngvel(u.w).setSoftCcdPrediction(1).setAngularDamping(.15)); S.w.createCollider(RP.ColliderDesc.cuboid(u.half.x, u.half.y, u.half.z).setDensity(60).setFriction(.35).setRestitution(.45), b); u.body = b; u.set = S; S.n++; },
    readJunk(o, wind, dt) { const u = o.userData, t = u.body.translation(), r = u.body.rotation(), v = u.body.linvel(), k = 1 - Math.exp(-dt * .9); o.position.set(t.x + O.x, t.y + O.y, t.z + O.z); o.quaternion.set(r.x, r.y, r.z, r.w); u.body.setLinvel({ x: v.x + (wind.x - v.x) * k, y: v.y + (wind.y - v.y) * k + 7 * dt, z: v.z + (wind.z - v.z) * k }, true); u.v.set(v.x, v.y, v.z); },
    dropJunk(o) { const u = o.userData; if (u.body) { if (!u.set.dead) u.set.w.removeRigidBody(u.body); u.set.n--; u.body = null; } },
    push(b, v) { b.setLinvel({ x: v.x, y: v.y, z: v.z }, true); },
    read(s0) { const t = s0.body.translation(), r = s0.body.rotation(), v = s0.body.linvel(); s0.o.position.set(t.x + O.x, t.y + O.y, t.z + O.z); s0.o.quaternion.set(r.x, r.y, r.z, r.w); s0.v.set(v.x, v.y, v.z); },
    drop(s0) { if (s0.body) { if (!s0.set.dead) s0.set.w.removeRigidBody(s0.body); s0.set.n--; s0.body = null; } },
    blast(list, c, k) { for (const s0 of list) if (s0.body) { const t = s0.body.translation(); d.set(t.x + O.x - c.x, t.y + O.y - c.y + 6, t.z + O.z - c.z); const r = Math.max(6, d.length()), v = k * 1500 / (r + 12); d.normalize().multiplyScalar(v); s0.body.wakeUp(); const u = s0.body.linvel(); s0.body.setLinvel({ x: u.x + d.x, y: u.y + d.y, z: u.z + d.z }, true); s0.body.setAngvel({ x: (Math.random() - .5) * 9, y: (Math.random() - .5) * 9, z: (Math.random() - .5) * 9 }, true); } }
  };
}
