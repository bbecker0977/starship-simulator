import * as THREE from 'three';
import { PAD as AT, PAD1, fromSite, toSite, toEN, toXZ0 } from './earth.js';
import { createSpmt, createStand, SEAT, DECK } from './spmt.js';
import { production, blocked, smoothWay, ROUTE } from './starbase.js';
// Two transporters that really drive: one under the ship, one under the booster. All places are in the launch site's own frame (y = 0 is the ground, headings turn local +z).
const P = (E, N) => toXZ0(E + 74.5, N - 18.5), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), near0 = (v, t, d) => v + clamp(t - v, -d, d);
const LOW = 1.15, HIGH = 1.85, UP = new THREE.Vector3(0, 1, 0);
export const SPEEDS = [[5, 'Real, 5 km/h', .5, .06], [25, '25 km/h', 1.8, .16], [90, '90 km/h', 3.2, .3]];       // km/h, name, how hard it speeds up (m/s²), how fast it turns on the spot (rad/s)
export const CARGO = [['ship', 'Ship'], ['ship2', 'Ship, then booster'], ['booster2', 'Booster, then ship']];
// from the bay to the tower: yard, service road, highway, pad gate
const PAD = [[-72, 183], [-62, 170], [-66, 140], [-70, 112], [-71, 98], [-68, 84], [-61.5, 68], [-57, 53], [-56.4, 35.5]], GAP = 62, SIDE = [[-56.4, 35.5], [-57, 53], [-61.5, 68], [-68, 84], [-76, 92], [-88, 90], [-104, 87], [-118, 88]],
  // to the old Pad 1: through the same gate, past the first tower and along in front of the tank farm's wall. Its transporter waits south of the tower
  END1 = (([x, z]) => { const s = Math.sin(PAD1.ry), c = Math.cos(PAD1.ry), [E, N] = toXZ0(x * c + z * s, z * c - x * s); return [PAD1.E - 74.5 + E, PAD1.N + 18.5 + N]; })([-19.3, 15.6]),
  WAY1 = [...PAD.slice(0, -1).map(q => [...q]), [-38, 42], [-8, 40], [40, 28], [90, 20], [150, 16], [205, -4], [232, -24], [END1[0] - 18, END1[1] + 1.5], END1], SIDE1 = [END1, [END1[0] - 18, END1[1] + 1.5], [234, -36], [222, -52], [217, -72], [217, -94]], ROADS = [PAD, WAY1], SPURS = [SIDE, SIDE1], SPOT = [{ E: -118, N: 88, yaw: .35 }, { E: 217, N: -94, yaw: Math.PI }];

// ---------- tipping. Transporter, stand and vehicle are one block on a base 2 x WX wide and 2 x WZ long. Its centre of mass sits HC metres up (empty ship 140 t, empty booster 220 t, stand and transporter some 220 t low down), KK is how lazily it turns about that
// point, squared. The wheels' hydraulics give way a little first (SX, SZ radians); past that the wheels on one side leave the ground, and past atan(WX / HC) nothing brings it back
const WX = 3.96, WZ = 7.7, SX = .02, SZ = .012, HC = { ship: 12.1, booster: 19 }, KK = { ship: 170, booster: 360 };
// ---------- stacking: where the arms pick things up (turned G0 to the east of the mount, 19.73 m from the arms' own axis) and how high things stand above the ground
const G0 = 1.361, REACH = 19.73, GRAB = { ship: 38.93, booster: -7.35 }, OPEN = .4, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, spotAt = g => [-REACH * Math.sin(g), REACH - REACH * Math.cos(g)], siteSpot = g => toSite(...spotAt(g));      // the first as seen from the pad in use, the second where everything on wheels counts: on the ground as it was built

let TOP = 90, HI = 128.9;       // both follow the pad in use
export function createRoll({ pad, booster, fixed, depth }) {
  let prod = null, way = null, wayB = null, wayG = null, side = null, waysB, waysG, sides, pick = () => { wayB = waysB[AT.i]; wayG = waysG[AT.i]; side = sides[AT.i]; TOP = -AT.gy; HI = TOP + 38.9; }, cells = null, job = null, done = false; const rigs = {}, stands = {}, U = {};
  // many parts of the tower, the pad and the works end in the same plane as their neighbour, and then the two flicker through each other. Which one is in front there is settled by the colour: paint, plates and signs before pipes and rails, those before the bare concrete and the big steel. The step is only as large as the depth buffer can tell apart
  const LAST = new Set([0x9a958b, 0x756f66, 0x33373d, 0x18191c, 0x8e9092, 0x7f8387]), FIRST = new Set([0xdfe1e2, 0xb59a77, 0xb6babf, 0x24262a, 0xc6c8cb, 0xb4c3cb, 0xb3331f]), settle = g => g.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { if (!m.color || m.transparent || m.polygonOffset) continue; const c = m.color.getHex(), k = LAST.has(c) ? 0 : FIRST.has(c) ? 4 : 2; if (k) { m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -k; } } }); settle(pad);
  const add = g => { settle(g); g.traverse(o => { if (o.isMesh) o.customDepthMaterial = depth; }); g.visible = false; pad.add(g); return g; }, once = function () { this.array = null; };      // the graphics card has its own copy: the page doesn't keep a second one
  const light = g => g.traverse(o => { const q = o.geometry; if (!q || q.userData.lean) return; q.userData.lean = 1; q.computeBoundingSphere(); for (const k in q.attributes) q.attributes[k].onUpload(once); if (q.index) q.index.onUpload(once); });
  const unit = kind => U[kind] = { kind, rig: { x: 0, z: 0, yaw: 0 }, load: { x: 0, z: 0, yaw: 0 }, on: true, h: DECK, v: { x: 0, z: 0, om: 0 }, auto: null, km: 0, stuck: 0, fx: 0, fz: 0, wx: 0, wz: 0, ax: 0, az: 0, air: null };
  function* build() {
    const solidSite = pad.children[0]; for (const k of ['ship', 'booster']) { rigs[k] = createSpmt(fixed); add(rigs[k].group); yield; stands[k] = createStand(k, fixed); add(stands[k]); yield; unit(k); }
    const it = production(fixed); let r; do { r = it.next(); if (!r.done) yield; } while (!r.done); prod = r.value; add(prod.group); yield; if (R.garden) for (const g of R.garden(prod, stands)) { if (g) { prod.group.add(add(g)); g.visible = true; } yield; }
    waysB = ROADS.map(q => smoothWay([...ROUTE, ...prod.HWY.filter(p => p[0] > -2989 && p[0] < -80), ...q])); waysG = ROADS.map(q => smoothWay([prod.giga.en(33, prod.giga.D - 9), prod.giga.en(33, 0), prod.giga.en(33, -19), ...prod.HWY.filter(p => p[0] > -2945 && p[0] < -80), ...q])); /* out of the Gigabay: down the aisle, through the south-eastern door, onto the highway */ sides = SPURS.map(q => smoothWay(q)); pick(); way = wayB; yield;
    cells = blocked(solidSite, pad); yield; blocked(prod.group, pad, cells); yield;
    for (const w of [...waysB, ...waysG, ...sides]) for (let d = 0; d <= w.len; d += 1.5) { const a = w.at(d); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) cells.delete((Math.round(a.x / 2) + i) + ',' + (Math.round(a.z / 2) + j)); }
    for (const k in rigs) { light(rigs[k].group); light(stands[k]); } light(prod.group); prod.group.visible = true; reset(); done = true;
  }
  const bite = () => { if (done) return false; job ??= build(); job.next(); return !done; }, need = () => { while (bite()); };
  const R = { on: false, sel: 'ship', cargo: 'ship2', speed: 1, note: '', off: new THREE.Vector3(), yaw: 0, keys: { f: 0, b: 0, l: 0, r: 0, cl: 0, cr: 0, up: 0, dn: 0 }, U };
  const two = () => R.cargo !== 'ship', list = () => two() ? [U.ship, U.booster] : [U.ship];
  const place = (u, d) => { const a = way.at(d); Object.assign(u.rig, { x: a.x, z: a.z, yaw: a.yaw }); Object.assign(u.load, u.rig); u.on = true; u.h = DECK; u.v.x = u.v.z = u.v.om = 0; u.auto = null; u.km = 0; calm(u); u.air = null; }, calm = u => { u.fx = u.fz = u.wx = u.wz = u.ax = u.az = 0; u.px = null; u.fell = false; };
  function reset(where = 'bay') { if (wayG && (where === 'giga' || where === 'bay')) way = where === 'giga' ? wayG : wayB; R.st = null; R.then = 0; R.gone = ''; R.fallen = ''; R.pose = { h: HI, g: 0, o: .72, qd: 0, hold: R.done ? 1 : 0 }; const s = R.cargo === 'booster2', d = where === 'bay' || where === 'giga' ? [two() ? GAP : 0, 0] : where === 'road' ? [1700, 1700 - GAP] : [way.len, way.len - GAP]; place(U.ship, s ? d[1] : d[0]); place(U.booster, s ? d[0] : d[1]); if (!two()) R.sel = 'ship'; R.off.set(0, 0, 0); R.yaw = U[R.sel].rig.yaw; R.jump = true; }
  // the places a loaded pair covers, and whether something stands there
  const hit = (x, z, yaw, w) => { const s = Math.sin(yaw), c = Math.cos(yaw); for (let i = -10; i <= 10; i += 2) for (let j = -w; j <= w; j += w / 2) if ((Math.abs(i) > 8 || Math.abs(j) >= w - .1) && cells.has(Math.round((x + i * s + j * c) / 2) + ',' + Math.round((z + i * c - j * s) / 2))) return true; return false; };
  // both stages side by side in the open aisle of the Gigabay, on their stands, without the transporters
  R.hang = () => { R.hangar = true; R.cargo = 'ship2'; R.stop(); R.done = false; R.pose = { h: HI, g: 0, o: .72, qd: 0, hold: 1 }; const y = prod.giga.yaw + Math.PI; for (const [k, u, v, a] of [['ship', 26.8, prod.giga.cellV(3) - 4, .5], ['booster', 39, prod.giga.cellV(3), Math.PI / 2]]) { const [x, z] = prod.giga.at(u, v), q = U[k]; Object.assign(q.rig, { x, z, yaw: y + a }); Object.assign(q.load, q.rig); q.on = true; q.h = DECK; q.auto = null; calm(q); q.air = null; } R.sel = 'ship'; R.off.set(0, 0, 0); R.yaw = y; R.hy = y; R.jump = true; };
  const under = u => { const dx = u.load.x - u.rig.x, dz = u.load.z - u.rig.z, s = Math.sin(u.load.yaw), c = Math.cos(u.load.yaw), t = wrap(u.rig.yaw - u.load.yaw); return { d: Math.hypot(dx, dz), side: dx * c - dz * s, long: dx * s + dz * c, turn: Math.abs(t) > Math.PI / 2 ? wrap(t + Math.PI) : t }; };
  const say = t => { R.note = t; R.noteT = 4; };
  function free(u, x, z, yaw, dt) {                              // may it stand there? Moving away from trouble is always allowed
    const w = u.on ? 5.4 : 4.2; if (hit(x, z, yaw, w) && !hit(u.rig.x, u.rig.z, u.rig.yaw, w)) { say('Something is in the way.'); return false; }      // and it stops dead, so at speed the load goes on without it
    for (const o of list()) { if (o === u) continue; for (const q of [o.rig, o.load]) { const a = Math.hypot(q.x - x, q.z - z), b = Math.hypot(q.x - u.rig.x, q.z - u.rig.z); if (a < 24 && a < b) { say('Too close to the other one.'); u.px = null; return false; } } }
    if (!u.on) { const a = under(u), b = under({ load: u.load, rig: { x, z, yaw } }); if (b.d < 15.5 && (Math.abs(b.side) > .7 || Math.abs(b.turn) > .09) && (b.d < a.d || a.d < 14)) { say('Line it up with the stand to drive under it.'); u.px = null; return false; } }
    return true;
  }
  function move(u, c, dt) {                                      // c = wanted speed in its own frame: x to the left, z forward, om turning left
    const g = rigs[u.kind], S = SPEEDS[R.speed], v = u.v, go = Math.hypot(c.x, c.z) > .01 || Math.abs(c.om) > .001, still = Math.hypot(v.x, v.z) < .05 && Math.abs(v.om) < .004; let k = 1;
    if (go && u.on && u.h < 1.32) { say('Raise the deck first (↑).'); c = { x: 0, z: 0, om: 0 }; } else if (go && !u.on && u.h > LOW + .02 && under(u).d < 15) { say('Lower the deck first (↓).'); c = { x: 0, z: 0, om: 0 }; }
    else if (go && still && g.ready < .9) { g.step(dt, clamp(c.x, -.01, .01), clamp(c.z, -.01, .01), clamp(c.om, -.003, .003)); v.x = v.z = v.om = 0; if (g.ready < .9) return 0; } else if (go) k = .3 + .7 * g.ready;
    const a = S[2] * dt * (!go ? .75 : c.z * v.z < -.01 ? 1.6 : 1); v.x = near0(v.x, c.x * k, a); v.z = near0(v.z, c.z * k, a); v.om = near0(v.om, c.om * k, Math.max(.12, S[3]) * dt * 1.8);
    const r = u.rig, yaw = r.yaw + v.om * dt, m = r.yaw + v.om * dt / 2, x = r.x + (v.x * Math.cos(m) + v.z * Math.sin(m)) * dt, z = r.z + (-v.x * Math.sin(m) + v.z * Math.cos(m)) * dt;
    if (v.x || v.z || v.om) { if (!u.auto && !free(u, x, z, yaw, dt)) { v.x = v.z = v.om = 0; g.step(dt, 0, 0, 0); return 0; } u.km += Math.hypot(x - r.x, z - r.z); Object.assign(r, { x, z, yaw }); if (u.on) Object.assign(u.load, r); }
    g.step(dt, v.x, v.z, v.om, v.x || v.z || v.om); return Math.hypot(v.x, v.z);
  }
  // along the road by itself, in either direction, without turning round: a transporter drives backwards just as well
  function follow(u, dt) {
    const A = u.auto, W = A.way || way, r = u.rig, S = SPEEDS[R.speed], top = R.st ? Math.min(S[0] / 3.6, 6) : S[0] / 3.6, p = W.at(A.d), ye = wrap(p.yaw + A.flip - r.yaw), ex = p.x - r.x, ez = p.z - r.z, off = Math.hypot(ex, ez), left = (A.stop - A.d) * A.dir;
    if (u.h < 1.48) { u.h = Math.min(DECK, u.h + .1 * dt); rigs[u.kind].step(dt, 0, 0, 0); return; }
    // line up first: turn on the spot, then slide sideways onto the road, then go
    A.ph ??= Math.abs(ye) > .06 ? 0 : off > .6 ? 1 : 2; if (A.ph < 2) { const g = rigs[u.kind], T = r.yaw, turn = A.ph === 0; if (turn ? Math.abs(ye) < .004 : off < .04) { A.ph = turn && off > .3 ? 1 : 2; A.r = 0; return; }
      const v = turn ? 0 : Math.min(Math.max(.6, top * .25), 1.2, off * 1.2 + .03), w = turn ? clamp(ye * 1.6 + Math.sign(ye) * .004, -S[3], S[3]) : 0, dx = off ? ex / off : 0, dz = off ? ez / off : 0, x = dx * Math.cos(T) - dz * Math.sin(T), z = dx * Math.sin(T) + dz * Math.cos(T); A.r ??= 0;
      if (A.r === 0 && g.ready < .9 || !A.r && !A.seen) { A.seen = 1; g.step(dt, x * v * .01, z * v * .01, w * .01); if (g.ready < .9) return; } A.r = Math.min(1, (A.r || .02) + dt * 1.2); r.x += dx * v * A.r * dt; r.z += dz * v * A.r * dt; r.yaw += w * A.r * dt; if (u.on) Object.assign(u.load, r); g.step(dt, x * v * A.r, z * v * A.r, w * A.r); return; }
    let want = 0; const br = u.along > top + .1 ? 1.1 : Math.min(S[2], 1.1); { let bendy = 0; want = top; for (const m of [0, 6, 14, 26, 42, 64, 90, 120, 160, 210, 270]) { if (m > 6 + u.along * u.along / br) break; const a = W.at(A.d + A.dir * m), b = W.at(A.d + A.dir * (m + 5)); bendy = Math.abs(wrap(b.yaw - a.yaw)) / 5; if (bendy > .001) want = Math.min(want, Math.sqrt(Math.max(1, Math.min(S[3] * 1.1 / bendy, Math.sqrt(.7 / bendy))) ** 2 + 2 * br * .8 * m)); } want = Math.min(want, Math.sqrt(Math.max(0, left) * br * 1.4), Math.max(0, left) * .8 + .02);
      for (const o of list()) if (o !== u) { if (R.st) continue; const g = o.auto ? (o.auto.d - A.d) * A.dir : (way.near(o.rig.x, o.rig.z).d - A.d) * A.dir; if (g > 0) want = Math.min(want, Math.max(0, (g - GAP + 6) * .35 + (o.along || 0))); } }
    u.along = near0(u.along, want, br * dt * (want < u.along ? 1.3 : 1)); if (left < .02) { u.auto = null; u.along = 0; u.v.x = u.v.z = u.v.om = 0; if (!R.st && !list().some(o => o.auto)) R.said = A.dir > 0 ? 'Arrived at the launch tower.' : way === wayG ? 'Back in the Gigabay.' : 'Back at the Mega Bay.'; return; }
    const g = rigs[u.kind], n = W.at(A.d + A.dir * .5), kap = wrap(n.yaw - p.yaw) / .5, lim = Math.max(.6, top * .25), k = Math.min(1, lim / (off || 1)), T = r.yaw, wx = Math.sin(p.yaw) * u.along * A.dir + ex * k, wz = Math.cos(p.yaw) * u.along * A.dir + ez * k;
    const c = { x: wx * Math.cos(T) - wz * Math.sin(T), z: wx * Math.sin(T) + wz * Math.cos(T), om: kap * u.along + clamp(ye * 1.2, -S[3], S[3]) }; const s0 = Math.hypot(c.x, c.z) + Math.abs(c.om) * 5;
    if (u.along < .12 && g.ready < .85 && s0 > .001) { g.step(dt, c.x * .01, c.z * .01, c.om * .01); return; }
    A.d += u.along * dt * A.dir; r.x += wx * dt; r.z += wz * dt; r.yaw += c.om * dt; if (u.on) Object.assign(u.load, r); u.km += u.along * dt; g.step(dt, c.x, c.z, c.om, s0 > .02);
  }
  // ---------- what the load feels: the push of speeding up, braking and turning, at the height of its centre of mass
  function sway(u, dt) {
    const r = u.rig; if (dt <= 0) return; if (u.px == null || Math.hypot(r.x - u.px, r.z - u.pz) > 30) { u.px = r.x; u.pz = r.z; u.vx = u.vz = null; return; }
    const vx = (r.x - u.px) / dt, vz = (r.z - u.pz) / dt; u.px = r.x; u.pz = r.z; if (u.vx == null) { u.vx = vx; u.vz = vz; return; } const X = (vx - u.vx) / dt, Zz = (vz - u.vz) / dt, k = 1 - Math.exp(-dt * 7), c = Math.cos(r.yaw), s = Math.sin(r.yaw); u.vx = vx; u.vz = vz; u.ax += (X * c - Zz * s - u.ax) * k; u.az += (X * s + Zz * c - u.az) * k;
    const tall = u.on && !u.air, H = tall ? HC[u.kind] : 2.2, I = H * H + (tall ? KK[u.kind] : 40), n = 6, h = dt / n;
    for (const [f, w, a, W, S] of [['fx', 'wx', u.ax, WX, SX], ['fz', 'wz', u.az, WZ, SZ]]) { if (u.fell && u.fell !== f) continue; const push = u.fell ? 0 : a; for (let i = 0; i < n; i++) { const q = u[f], C = Math.cos(q); u[w] += ((-push * H * C + 9.8 * H * Math.sin(q) - 9.8 * W * C * clamp(q / S, -1, 1)) / I - u[w] * (Math.abs(q) < S ? .9 : .1)) * h; u[f] += u[w] * h; } if (!u.fell && Math.abs(u[f]) > Math.atan(W / H) + .02 && u[w] * u[f] > 0) { u.fell = f; R.stop(); R.said = 'It is going over!'; } if (u.fell && Math.abs(u[f]) > 1.4) { u[f] = 1.4 * Math.sign(u[f]); u[w] = 0; if (!R.fallen) R.fallen = u.kind; } }
  }
  // a tilted block turns about the wheels it still stands on: where a point Y metres above the middle ends up, and which way it is turned
  const tq = new THREE.Quaternion(), tt = new THREE.Quaternion(), te = new THREE.Euler(), tv = new THREE.Vector3(), tp = new THREE.Vector3(), tilt = (u, at, Y) => { tp.set(WX * clamp(u.fx / SX, -1, 1), 0, WZ * clamp(u.fz / SZ, -1, 1)); tt.setFromEuler(te.set(u.fz, 0, -u.fx)); tv.set(-tp.x, Y, -tp.z).applyQuaternion(tt).add(tp).applyAxisAngle(UP, at.yaw); tq.setFromAxisAngle(UP, at.yaw).multiply(tt); tv.x += at.x; tv.z += at.z; return tv; };
  // where a vehicle's own zero is (the ship's foot, the booster's top) and how it is turned
  const BT = SEAT.booster + 69.5, vehicle = k => { const u = U[k], a = u.air; if (a) { tv.set(a.x, a.y, a.z); tq.setFromAxisAngle(UP, a.yaw); return tv; } return tilt(u, u.load, (k === 'ship' ? SEAT.ship : BT) + R.lift(u) + .06); };
  // from the ground as it was built to the view from the pad in use, for tv and tq
  const tf = new THREE.Quaternion(), face = l => { [l.x, l.z] = fromSite(l.x, l.z); tq.premultiply(tf.setFromAxisAngle(UP, AT.turn)); return l; };
  // ---------- the tower's arms: each one turns about its own hinge so that both beams lie exactly against the hull, wherever around the tower it is
  const armAt = (s, g, o) => { const [x, z] = spotAt(g), vx = x - s * 2.35, vz = z - REACH, l = Math.hypot(vx, vz); return Math.atan2(-vx, -vz) - Math.asin(s * 2.35 / l) - s * o; };
  const parkAt = (u, dt) => { const [x, z] = siteSpot(G0), Y0 = G0 - AT.turn, r = u.rig, e = wrap(Y0 - r.yaw), d = Math.hypot(x - r.x, z - r.z), g = rigs[u.kind], S = SPEEDS[R.speed]; if (Math.abs(e) < .003 && d < .03) { Object.assign(r, { x, z, yaw: Y0 }); Object.assign(u.load, r); g.step(dt, 0, 0, 0); return true; }
    const w = clamp(e * 1.2 + Math.sign(e) * .003, -Math.min(.16, S[3]), Math.min(.16, S[3])), m = Math.min(1, (.5 * dt) / (d || 1)); u.w = near0(u.w || 0, g.ready < .9 && !u.w ? 0 : w, .1 * dt); g.step(dt, 0, 0, u.w || w * .01, true); r.yaw += Math.abs(u.w * dt) > Math.abs(e) ? e : u.w * dt; r.x += (x - r.x) * m; r.z += (z - r.z) * m; Object.assign(u.load, r); return false; };
  const goTo = (u, w, stop, dir) => { const n = w.near(u.rig.x, u.rig.z); u.along = 0; u.auto = Math.abs(n.d - stop) < .1 ? null : { d: n.d, dir, stop, way: w, flip: Math.abs(wrap(u.rig.yaw - w.at(n.d).yaw)) > Math.PI / 2 ? Math.PI : 0 }; };
  // the whole job as a list: what the panel says, how long it takes, where the arms go meanwhile, what starts with it and what else has to be finished
  const job2 = k => { const u = U[k], up = k === 'ship', seat = up ? SEAT.ship : BT, name = up ? 'ship' : 'booster', carry = q => { const [x, z] = siteSpot(q.g); u.air = { x, z, y: q.h - GRAB[k], yaw: q.g - AT.turn }; }, clear = GRAB[k] + (up ? TOP + 5 : TOP + 14); return [
    { t: up ? 'The ship rolls in' : 'The booster rolls in', d: .1, go() { R.sel = k; goTo(u, way, way.len, 1); if (!up) goTo(U.ship, way, way.len - 130, way.near(U.ship.rig.x, U.ship.rig.z).d > way.len - 130 ? -1 : 1); }, ok: () => !u.auto },
    { t: 'Turning it to face the arms', d: 1, ok: dt => parkAt(u, dt) },
    { t: 'The arms swing out over it', d: 12, to: { g: G0, o: OPEN, h: Math.max(HI, seat + GRAB[k] + 30), qd: 0 } },
    { t: 'The arms come down around it', d: 16, to: { h: seat + GRAB[k] - .35 } },
    { t: 'The arms close', d: 9, to: { o: 0 } },
    { t: 'Taking the weight', d: 5, to: { h: seat + GRAB[k] + .06 } },
    { t: 'Lifting the ' + name, d: 18, to: { h: clear }, go() { calm(u); }, held: carry },
    { t: 'Swinging it over the ' + (up ? 'booster' : 'launch mount'), d: 18, to: { g: 0 }, held: carry },
    { t: up ? 'Lowering it onto the booster' : 'Lowering it onto the mount', d: 16, to: { h: TOP + GRAB[k] }, held: carry },
    { t: up ? 'Latching ship and booster together' : 'The clamps take hold', d: 4, to: up ? {} : { hold: 1 }, held: carry },
    { t: 'The arms let go', d: 8, to: { h: TOP + GRAB[k] - .35, o: OPEN } },
    up ? { t: 'The ship\u2019s fuel arm swings in', d: 9, to: { qd: 1, h: HI, o: .72 }, go() { goTo(u, way, way.len - 130, -1); } } : { t: 'The empty transporter drives off', d: 12, to: { h: HI, o: .72 }, go() { goTo(u, side, side.len, 1); }, ok: () => !u.auto || u.auto.d > 62 } ]; };
  function stack() {
    if (R.st) { R.stop(); reset('pad'); return; } if (R.done || R.cargo !== 'booster2' || !U.booster.on || !U.ship.on || way.len - way.near(U.booster.rig.x, U.booster.rig.z).d > 420 || way.near(U.booster.rig.x, U.booster.rig.z).off > 40) { R.done = false; R.cargo = 'booster2'; reset('pad'); place(U.booster, way.len - 95); place(U.ship, way.len - 195); }
    R.stop(); for (const u of [U.ship, U.booster]) { u.h = DECK; calm(u); } R.pose = { h: HI, g: 0, o: .72, qd: 0, hold: 0 }; R.st = { l: [...job2('booster'), ...job2('ship')], i: -1, t: 0 }; next();
  }
  function next() { const s = R.st, j = s.l[++s.i]; s.t = 0; if (!j) { R.st = null; R.done = true; R.said = 'Full stack. Ready for launch.'; return; } s.from = { ...R.pose }; j.go?.(); }
  function stackStep(dt) {
    const s = R.st, j = s.l[s.i], w = [1, 2, 4][R.speed]; s.t += dt * w; const k = ease(s.t / j.d); if (j.to) for (const n in j.to) R.pose[n] = s.from[n] + (j.to[n] - s.from[n]) * k; j.held?.(R.pose);
    for (const u of [U.ship, U.booster]) if (u.auto) follow(u, dt); else if (!(s.i % 12 === 1 && u.kind === R.sel)) rigs[u.kind].step(dt, 0, 0, 0); const ok = j.ok ? j.ok(dt) : true; if (s.t >= j.d && ok) next();
  }
  Object.defineProperties(R, Object.getOwnPropertyDescriptors({
    stack, armAt, get turned() { return R.yaw + AT.turn; },      // turned, look: which way the picture is turned and what it looks at, as seen from the pad in use
    swap() { if (!done) return; R.stop(); const giga = way === wayG; pick(); way = giga ? wayG : wayB; R.done = false; reset(giga ? 'giga' : 'bay'); if (R.hangar) R.hang(); }, get total() { return R.st ? { i: R.st.i, n: R.st.l.length, t: R.st.l[R.st.i].t } : null; },
    bite, need, reset, get ready() { return done; }, get way() { return way; }, get giga() { return way === wayG; }, get big() { return prod?.big; }, get cells() { return cells; }, get prod() { return prod?.group; },
    hidden(v) { if (done) for (const k in rigs) { stands[k].visible = v; rigs[k].group.visible = v && !R.hangar; } },
    get lean() { const u = U[R.sel]; return u ? Math.max(Math.abs(u.fx), Math.abs(u.fz)) * 57.3 : 0; }, get lifted() { const u = U[R.sel]; return !!u && (Math.abs(u.fx) > SX || Math.abs(u.fz) > SZ); },
    drive(dir) { if (R.st) return false; if (list().some(u => u.auto || Math.hypot(u.v.x, u.v.z) > .3)) { R.stop(); R.then = dir; say('Stopping first.'); return true; } if (R.done) { R.done = false; reset('pad'); } const l = list().filter(u => { if (!u.on) { say('Pick up the ' + u.kind + ' first: drive under it and raise the deck.'); return false; } const n = way.near(u.rig.x, u.rig.z); if (n.off > 45) { say('Drive closer to the road first.'); return false; } const a = way.at(n.d); u.n = n.d + (u.rig.x - a.x) * Math.sin(a.yaw) + (u.rig.z - a.z) * Math.cos(a.yaw); return true; }); if (l.length < list().length) return false; l.sort((a, b) => (b.n - a.n) * dir); l.forEach((u, i) => { u.auto = { d: u.n, dir, stop: dir > 0 ? way.len - i * GAP : i * GAP, flip: Math.abs(wrap(u.rig.yaw - way.at(u.n).yaw)) > Math.PI / 2 ? Math.PI : 0 }; if ((u.auto.stop - u.n) * dir <= .06) u.auto = null; u.along = 0; }); if (!l.some(u => u.auto)) { say(dir > 0 ? 'Already at the tower.' : way === wayG ? 'Already in the Gigabay.' : 'Already at the Mega Bay.'); return false; } return true; },
    // after an accident: a new pair on the road, a little before the place where it happened
    again() { const u = U[R.fallen] || U.ship, n = way.near(u.rig.x, u.rig.z).d; reset('road'); const d = clamp(n - 30, two() ? GAP : 0, way.len), s = R.cargo === 'booster2'; place(U.ship, two() && s ? d - GAP : d); if (two()) place(U.booster, s ? d : d - GAP); R.yaw = U[R.sel].rig.yaw; },
    stop() { R.then = 0; if (R.st) return; for (const u of list()) { if (u.auto) { u.v.x = 0; u.v.z = u.along * u.auto.dir * Math.cos(u.auto.flip); u.v.om = 0; } u.auto = null; u.along = 0; } },
    get auto() { const u = list().find(o => o.auto); return u ? u.auto.dir : 0; },
    step(dt) {
      const K = R.keys, S = SPEEDS[R.speed], top = S[0] / 3.6; R.noteT = (R.noteT || 0) - dt; if (R.noteT < 0) R.note = ''; if (R.st) { stackStep(dt); for (const k in U) rigs[k].height = U[k].h; return; }
      if (R.then) { if (Object.values(K).some(Boolean)) R.then = 0; else if (!list().some(u => Math.hypot(u.v.x, u.v.z) > .3)) { const d = R.then; R.then = 0; R.drive(d); } }
      for (const u of list()) { if (u.fell || u.air) { rigs[u.kind].step(dt, 0, 0, 0); continue; } if (u.auto) { follow(u, dt); continue; } const me = u.kind === R.sel, f = me ? K.f - K.b : 0, s = me ? K.cl - K.cr : 0, t = me ? K.l - K.r : 0, L = Math.hypot(f, s) || 1; const c = { x: s / L * Math.min(top, 4), z: f / L * top, om: 0 }; const sp = Math.hypot(u.v.x, u.v.z); c.om = t * (f || s ? Math.min(S[3] * 1.2, Math.max(.05, sp / 16)) : S[3]);
        if (me && (K.up || K.dn)) { const h = clamp(u.h + (K.up - K.dn) * .12 * dt, LOW, HIGH); if (u.on && h <= LOW + 1e-6) { u.on = false; say('The ' + u.kind + ' stands on its own feet. Drive out from under it, or raise the deck to pick it up.'); } else if (!u.on && h > LOW && u.h <= LOW + 1e-6) { const q = under(u); if (q.d < .6 && Math.abs(q.turn) < .05) { u.on = true; Object.assign(u.rig, u.load); say('Picked up the ' + u.kind + '.'); } } u.h = h; }
        if (!u.on && me && f && !t) { const q = under(u); if (q.d < 26 && Math.abs(q.side) < 2.2 && Math.abs(q.turn) < .25) { const sg = Math.abs(wrap(u.rig.yaw - u.load.yaw)) > Math.PI / 2 ? -1 : 1; c.x += clamp(q.side * 1.2, -.5, .5) * sg; c.om += clamp(-q.turn * 1.5, -.12, .12); c.z = clamp(c.z, -2.2, 2.2); if (q.d < 3) { const l = q.long * sg; if (l * f > 0) c.z = clamp(l * 1.2, -2.2, 2.2); if (Math.abs(l) < .25 && Math.abs(q.side) < .25) { say('In place. Raise the deck (↑) to pick it up.'); } } } }
        u.along = move(u, c, dt); }
      for (const k in U) { const u = U[k], g = rigs[k]; g.height = u.h; } for (const u of list()) { sway(u, dt); if (u === U[R.sel] && !u.fell && (Math.abs(u.fx) > SX * 1.05 || Math.abs(u.fz) > SZ * 1.05)) say('Wheels off the ground! Ease off, or steer the other way.'); }
    },
    // hand the picture its numbers: where the ship is over the ground, how high and which way
    put(o) { const l = vehicle('ship'); face(l); [o.E, o.N] = toEN(l.x, l.z); o.lat += o.N / 110900 * Math.PI / 180; o.lon += o.E / 100055 * Math.PI / 180; o.alt = l.y + AT.gy; o.q.copy(tq); o.fwd.set(0, 0, 1).applyQuaternion(tq); o.fwd.y = 0; o.fwd.normalize(); o.roll = R; o.grab = 1; o.qd = R.pose.qd; o.hold = R.st || R.done ? R.pose.hold : 1; },
    lift: u => u.on ? u.h - DECK : LOW - DECK,
    // everything on wheels stands where it is; the booster model itself is shared with the flight
    show(P, dt) {
      if (!done) { if (P.roll || P.park) need(); else return false; } const roll = !!P.roll; let sh = false;
      for (const k in U) { const u = U[k], v = roll ? k === 'ship' || two() : k === 'booster' && !!P.park; stands[k].visible = v; rigs[k].group.visible = v && !R.hangar; if (!v) continue; let r = u.rig, l = u.load, y = R.lift(u), h = u.h; if (!roll) { const q = SPOT[AT.i], [x, z] = P_(q.E, q.N); r = l = { x, z, yaw: q.yaw }; y = 0; h = DECK; } rigs[k].height = h; if (rigs[k].deck.position.y !== h) rigs[k].step(0, 0, 0, 0); if (roll) { rigs[k].group.position.copy(tilt(u, r, .06)); rigs[k].group.quaternion.copy(tq); stands[k].position.copy(tilt(u, l, y + .06)); stands[k].quaternion.copy(tq); } else { rigs[k].group.position.set(r.x, .06, r.z); stands[k].position.set(l.x, y + .06, l.z); rigs[k].group.quaternion.setFromAxisAngle(UP, r.yaw); stands[k].quaternion.setFromAxisAngle(UP, l.yaw); } if (k === 'booster') { sh = true; booster.visible = R.gone !== k; if (roll) booster.position.copy(face(vehicle(k))); else { tq.setFromAxisAngle(UP, l.yaw); booster.position.copy(face(tv.set(l.x, BT + y + .06, l.z))); } booster.quaternion.copy(tq); booster.position.add(pad.parent.position); } }
      if (roll) { const s = U[R.sel], o = vehicle('ship').clone(), big = R.st || R.done, wide = big && R.wide, wq = toSite(-8, 9), q = wide ? { x: wq[0], z: wq[1], y: 58, yaw: 0 } : big && s.air ? { x: s.air.x, z: s.air.z, y: R.sel === 'ship' ? s.air.y : s.air.y - BT + SEAT.booster, yaw: 0 } : { ...(s.on ? s.load : s.rig), y: SEAT.ship }; if (big) q.yaw = -AT.turn; if (R.hangar) q.yaw = R.hy;      /* while they are stacked the camera keeps its bearing; from far enough away it looks at the tower and stays there */
        const a = R.jump ? 1 : 1 - Math.exp(-dt * 3); R.jump = false; R.aim ??= new THREE.Vector3(q.x, q.y, q.z); if (a === 1 || !big) R.aim.set(q.x, q.y, q.z); else R.aim.lerp(tv.set(q.x, q.y, q.z), a); const to = tv.copy(R.aim).sub(o); if (big) R.off.copy(to); else R.off.lerp(to.setY(0), a); R.yaw += wrap(q.yaw - R.yaw) * (a === 1 ? 1 : 1 - Math.exp(-dt * 2.2)); (R.look ??= new THREE.Vector3()).copy(R.off).applyAxisAngle(UP, AT.turn); }
      return sh;
    },
    // a tall building between the camera and what it looks at turns to glass
    clear(cam, aim, dt) { if (!done) return; const o = pad.parent.position, [ax, az] = toSite(cam.x - o.x, cam.z - o.z), [bx, bz] = toSite(aim.x - o.x, aim.z - o.z); for (const b of prod.big) { let k = false; const p = b.p; let inC = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [x1, z1] = p[j], [x2, z2] = p[i]; if ((z1 > az) !== (z2 > az) && ax < (x2 - x1) * (az - z1) / (z2 - z1) + x1) inC = !inC; const d = (bx - ax) * (z2 - z1) - (bz - az) * (x2 - x1); if (d) { const t = ((x1 - ax) * (z2 - z1) - (z1 - az) * (x2 - x1)) / d, s = ((x1 - ax) * (bz - az) - (z1 - az) * (bx - ax)) / d; if (t > 0 && t < .97 && s > 0 && s < 1 && cam.y + (aim.y - cam.y) * t - o.y < b.h) k = true; } } const w = k && !(R.hangar && inC) ? .1 : 1; const q = dt < 0 ? w : (b.k = near0(b.k ?? 1, w, dt * 2.5)); /* a preview leaves the fading of the main picture alone */ for (const m of b.m) { if (m.opacity !== q) { m.opacity = q; m.depthWrite = q > .95; } } } }
  }));
  const P_ = P; return R;
}
