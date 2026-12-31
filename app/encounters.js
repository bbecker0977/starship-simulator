// What the ship meets in orbit: the space station, telescopes, satellites, the Roadster with Starman. The models are in orbiters.js
import * as THREE from 'three';
import { fixed } from '../world.js';
import { makeSat, createFleet } from '../starlink.js';
import { P, sim, refuel, thrust, fly, $, clamp, smooth, rr, rad, msg, renderer, scene, cam, body, boomAt, world, mate, mapOn, roomNow, visit } from '../app.js';
export { meetStep, meet, meeting };

// long = longest side in metres. d = how close it comes, v = how fast it goes by, T = how long before that it is first seen.
// face: how it is held. earth = level, sun = turned to the Sun, free = keeps still among the stars, roll = tumbles slowly (radians per second)
const LEO = [2e5, 2e6], fwdX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
const MEET = {
  iss: { name: 'The International Space Station', body: 0, h: LEO, d: 240, v: 34, T: 270, face: 'earth', fix: fwdX },
  tiangong: { name: 'China\'s space station Tiangong', body: 0, h: LEO, d: 150, v: 20, T: 220, face: 'earth' },
  hubble: { name: 'The Hubble Space Telescope', body: 0, h: LEO, d: 46, v: 8, T: 190, face: 'sun' },
  starlink: { name: 'A Starlink satellite', body: 0, h: LEO, d: 75, v: 14, T: 200, face: 'earth' },
  dragon: { name: 'A Crew Dragon', body: 0, h: LEO, d: 34, v: 5, T: 170, face: 'free' },
  stage: { name: 'The spent upper stage of a Falcon 9', body: 0, h: LEO, d: 40, v: 7, T: 180, roll: .025 },
  landsat: { name: 'The Earth observer Landsat 8', body: 0, h: LEO, d: 42, v: 7, T: 180, face: 'earth' },
  vanguard: { name: 'Vanguard 1, the oldest satellite still in orbit (1958)', body: 0, h: LEO, d: 20, v: 1, T: 120, roll: .05 },
  roadster: { name: 'Starman in the Tesla Roadster, on its rocket stage', body: 0, h: [2e5, 1e12], d: 34, v: 3.6, T: 170, roll: .012 },
  chandra: { name: 'The X-ray telescope Chandra', body: 0, h: [2e6, 1e12], d: 52, v: 8, T: 180, face: 'sun' },
  webb: { name: 'The James Webb Space Telescope', body: 3, d: 52, v: 8, T: 180, face: 'shade' },
  roadster3: { of: 'roadster', name: 'Starman in the Tesla Roadster, on its rocket stage', body: 3, d: 34, v: 3.6, T: 170, roll: .012 },
  lro: { name: 'The Lunar Reconnaissance Orbiter', body: 1, h: [3e4, 1e12], d: 38, v: 6, T: 170, face: 'earth' },
  mro: { name: 'The Mars Reconnaissance Orbiter', body: 2, h: [1.4e5, 1e12], d: 44, v: 7, T: 180, face: 'earth' }
};

const out = [], have = new Map(), MID = new THREE.Vector3(0, 25, 0), UP = new THREE.Vector3(0, 1, 0), Fz = new THREE.Vector3(0, 0, 1), Dn = new THREE.Vector3(0, -1, 0);
const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), qA = new THREE.Quaternion(), m1 = new THREE.Matrix4();
let bag = [], wait = 3, first = true, busy = false, was = null, asked = null;

// ---------- models: loaded when their turn comes, prepared without holding up the picture. A few are kept, the others are thrown away again
const DOTS = 'if(uSeen<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=uSeen) discard;';
function faint(m, seen) {
  fixed(m); m.onBeforeCompile = function (s) { THREE.Material.prototype.onBeforeCompile.call(this, s); s.uniforms.uSeen = seen; s.fragmentShader = 'uniform float uSeen;\n' + s.fragmentShader.replace('void main() {', 'void main() {\n ' + DOTS); };
  m.customProgramCacheKey = () => 'meet'; return m;
}
async function ready(name) {
  let h = have.get(name); if (h) return h; const seen = { value: 0 }; let o, r;
  if (name === 'starlink') { o = new THREE.Group(); const f = createFleet(o, null, 1), s = makeSat(); s.userData.e = 1; f.sync([{ o: s }]); f.sync([{ o: s }]); const own = new Map(); o.traverse(q => { if (q.isMesh) { if (!own.has(q.material)) own.set(q.material, faint(q.material.clone(), seen)); q.material = own.get(q.material); q.castShadow = false; } }); r = 31; }
  else { const M = await import('../orbiters.js'); ({ o, r } = await M.load(name, m => faint(m, seen))); }
  const g = new THREE.Group(); g.add(o); g.visible = false; scene.add(g); h = { g, seen, r, used: 0 };
  try {
    const maps = new Set(); o.traverse(q => { if (q.isMesh) for (const v of Object.values(q.material)) if (v?.isTexture) maps.add(v); }); await renderer.compileAsync(g, cam, scene);
    for (const t of maps) { renderer.initTexture(t); await new Promise(f => setTimeout(f, 30)); }
  } catch (e) { console.warn(e); }
  have.set(name, h); return h;
}
function tidy() {
  const idle = [...have].filter(([k]) => !out.some(e => e.kind === k)).sort((a, b) => b[1].used - a[1].used);
  for (const [k, h] of idle.slice(2)) { have.delete(k); scene.remove(h.g); h.g.traverse(q => { if (!q.isMesh) return; q.geometry.dispose(); for (const v of Object.values(q.material)) if (v?.isTexture) v.dispose(); q.material.dispose(); q.dispose?.(); }); }
}

// ---------- the light it is first seen as: far away, anything in the Sun is a point of light
const spark = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.14, '#fffaf0'); g.addColorStop(.3, 'rgba(255,240,215,.28)'); g.addColorStop(1, 'rgba(255,240,215,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const sparkle = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spark, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 })); s.renderOrder = 41; s.visible = false; scene.add(s); return s; };

// ---------- the way it flies. In a flight by hand: d and u = place and speed as seen from the ship, in the stars' axes. Both fall round the same world, so that is all there is to work out
const len = a => Math.hypot(a[0], a[1], a[2]), add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const pull = (r, mu) => { const l = len(r), k = -mu / (l * l * l); return [r[0] * k, r[1] * k, r[2] * k]; }, massOf = b => b === 3 ? 0 : sim.BODY[b].mu;
const tide = (R, d, mu) => mu ? add(pull(add(R, d), mu), pull(R, mu), -1) : [0, 0, 0];
function drift(e, R0, R1, dt, mu) { const n = Math.max(1, Math.ceil(Math.abs(dt) / 4)), h = dt / n; for (let i = 0; i < n; i++) { const R = add(R0, add(R1, R0, -1), (i + .5) / n); e.d = add(e.d, e.u, h / 2); e.u = add(e.u, tide(R, e.d, mu), h); e.d = add(e.d, e.u, h / 2); } }
const toScene = (A, a, o) => o.set(sim.dot(a, A.x), sim.dot(a, A.y), sim.dot(a, A.z)), toStars = (A, v) => add(add(sim.mul(A.x, v.x), A.y, v.y), A.z, v.z);

// how far a place is from the ship itself, which is 50 m long. By hand it may turn until then, so it counts as a ball there
const beside = p => { if (sim && !sim.calm) return p.length() - 27; const y = p2.copy(UP).applyQuaternion(body.quaternion), c = clamp(p.dot(y), -26, 26); return p3.copy(p).addScaledVector(y, -c).length(); };
// It should come into sight at one place (from) and be beside the ship (at) T seconds later. The speed it needs for that follows from three trial flights backwards, because small distances add up
function plan(from, at, T) {
  const b = sim.s.body, mu = massOf(b), q = sim.rel(), n = Math.ceil(T / 4), h = T / n, way = [q.r]; let R = q.r, V = q.v; for (let i = 0; i < n; i++) { if (mu) { R = add(R, V, h / 2); V = add(V, pull(R, mu), h); R = add(R, V, h / 2); } way.push(R); }
  const back = (d, u) => { const e = { d, u }; for (let i = n; i > 0; i--) drift(e, way[i], way[i - 1], -h, mu); return e; }, A0 = sim.axes(way[0], b), d1 = toStars(sim.axes(way[n], b), at), goal = toStars(A0, from), z = back(d1, [0, 0, 0]);
  const c = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(u => add(back(d1, u).d, z.d, -1)), w = add(goal, z.d, -1), det = (a, b, c) => sim.dot(a, sim.cross(b, c)), D = det(...c), u = [det(w, c[1], c[2]) / D, det(c[0], w, c[2]) / D, det(c[0], c[1], w) / D], e = back(d1, u);
  const t = { ...e }; let near = 1e9, at_ = null; for (let i = 0; i < n; i++) { const a = way[i], b = way[i + 1]; drift(t, a, b, h, mu); if (len(t.d) < near) { near = len(t.d); at_ = toScene(sim.axes(b, sim.s.body), t.d, new THREE.Vector3()); } } return { ...e, near, room: beside(at_) };
}

const dots = () => renderer.domElement.clientHeight / (2 * Math.tan(rad(cam.fov / 2)));       // dots on the screen for one metre, one metre away
const here = () => { if (!P || boomAt >= 0) return -1; if (sim) return sim.s.stage && sim.s.mode === 'fly' ? sim.s.body : -1; return fly >= 0 && !P.mars && !P.boost ? 0 : -1; };
const low = b => P.alt < (b === 0 ? 1.4e5 : b === 3 ? -1 : 2e4);
const fits = (k, b) => { const m = MEET[k]; return m.body === b && (!m.h || P.alt > m.h[0] && P.alt < m.h[1]) && !out.some(e => e.kind === (m.of || k)); };
const quiet = b => b >= 0 && !low(b) && !refuel && !mate() && !mapOn() && !roomNow() && !visit.busy && thrust < .05 && (!sim || Math.max(sim.s.now || 1, sim.s.warp || 1) <= 10);
function pick(b) { bag = bag.filter(k => fits(k, b)); if (!bag.length) bag = (sim ? Object.keys(MEET) : ['iss', 'tiangong', 'hubble', 'roadster']).filter(k => fits(k, b)).sort(() => Math.random() - .5); return bag.pop(); }

async function launch(key, soon) {
  const m = MEET[key], kind = m.of || key; busy = true;
  try {
    const h = await ready(kind), b = here(); if (!asked && (b !== m.body || !quiet(b)) || out.some(e => e.kind === kind)) return; let T = m.T, v = m.v; if (!sim) { v *= T * .55 / 38; T = 38; } /* the film has only a minute up there */ else if (soon) { T /= 2; v *= 1.6; }
    const far = 2 * h.r * dots() / (v * T); T *= clamp(far / 40, 1, 2.5); const F = p1.set(0, 0, -1).applyQuaternion(cam.quaternion).clone(), R = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), U = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), half = Math.atan(Math.tan(rad(cam.fov / 2)) * cam.aspect);
    const least = h.r + 9, d = sim && !sim.calm ? Math.max(m.d, least + 28) : sim ? m.d : Math.max(m.d, 60) /* clear of the satellites it puts out */; let e = null; for (let i = 0; i < 12; i++) {
      const side = Math.random() < .5 ? -1 : 1, on = Math.random() < .2 ? -1 : 1 /* now and then it comes from behind the camera and flies ahead */, a = Math.min(.26, half * .6) * rr(.75, 1.1), up = rr(-.35, .35), at = R.clone().multiplyScalar(side).addScaledVector(U, up).normalize().multiplyScalar(d * rr(1, 1.2)), from = F.clone().multiplyScalar(Math.cos(a) * on).addScaledVector(R, -side * Math.sin(a) * rr(.6, 1)).addScaledVector(U, rr(-.09, .09)).multiplyScalar(v * T);
      if (sim) { const w = plan(from, at, T); if (!e || w.room > e.room) e = w; if (w.room > least) break; } else { e = { p: from, w: at.clone().sub(from).divideScalar(T), near: at.length(), room: beside(at) }; if (e.room > least) break; }
    }
    if (e.room < least * .8) return;
    Object.assign(e, { key, kind, m, h, S: v * T, a: 0, t: 0, off: 0, sim, b, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6), rr(0, 6), rr(0, 6))), ax: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), s: sparkle() }); h.used = performance.now(); out.push(e);
  } catch (e) { console.warn('encounter', key, e); wait = 60; } finally { busy = false; asked = null; tidy(); }
}
const meet = key => { asked = key; wait = 300; return launch(key, true); };      // for tests

// ---------- once a picture. dt = real time, hd = time of the film (0 while it is paused)
function meetStep(dt, hd) {
  const b = here(), s = sim?.s, ok = quiet(b); if (ok && !busy && out.filter(e => !e.off).length < 3) { wait -= dt; if (wait <= 0) { const k = pick(b); if (k) launch(k, first); wait = !sim ? 200 : first ? 14 : rr(60, 110); first = false; } }
  if (b < 0 && !out.length) { was = null; first = true; wait = 3; return; }
  // how far the ship itself has come since the last picture, and how hard its own engines pushed it
  const q = sim && b >= 0 ? sim.rel() : null, A = q && sim.seen().A, now = q ? { sim, b, t: s.t, r: q.r, v: q.v } : { sim, b, t: fly }; let step = was && was.sim === sim && was.b === b ? now.t - was.t : -1; const jump = step < 0 || step > (sim ? 400 : 2), mu = q ? massOf(b) : 0; let own = null;
  if (q && !jump && step > 0 && s.go > .02) { const g = add(add(q.v, was.v, -1), pull(add(was.r, add(q.r, was.r, -1), .5), mu || 1e-9), -step); if (len(g) / step > .03) own = g; }
  if (A) qA.setFromRotationMatrix(m1.makeBasis(p1.set(A.x[0], A.y[0], A.z[0]), p2.set(A.x[1], A.y[1], A.z[1]), p3.set(A.x[2], A.y[2], A.z[2]))); else qA.identity();
  const k = dots(), reach = Math.max(600, cam.position.distanceTo(MID) * 1.3 + 150), hurry = b < 0 || jump && out.length || refuel || mate() || low(b) || sim && (s.now || 1) > 50;
  for (let i = out.length; i--;) {
    const e = out[i], { g, seen, r } = e.h; if (e.sim !== sim || e.b !== b || hurry) e.off ||= 1.2;
    if (e.d) { if (q && !jump && e.sim === sim && e.b === b && step > 0) { drift(e, was.r, q.r, step, mu); if (own) e.u = add(e.u, own, -1); } if (A) { toScene(A, e.d, p1); (e.p ??= new THREE.Vector3()).copy(p1); } } else if (!jump) e.p.addScaledVector(e.w, hd);
    if (!e.p) { /* the scene was left before it was ever shown: it has no place */ g.visible = false; scene.remove(e.s); e.s.material.dispose(); out.splice(i, 1); tidy(); continue; }
    const D = e.p.length(), gone = D > (e.D ?? D), dt_ = sim ? Math.max(0, step) : hd; e.D = D; e.t += dt; if (!e.off && gone && D > e.S * 1.02) e.off = 9;
    if (!e.said && !e.off && D < e.near * 1.9 && $('msg').classList.contains('gone')) { e.said = true; msg(e.m.name + ', passing ' + Math.round(e.near / 5) * 5 + ' m away.'); }
    // fade: first a point of light, then the thing itself in ever more dots while the light goes out. The same backwards when it leaves
    e.a = clamp(e.a + (e.off ? -dt * 9 / e.off : dt), 0, 9); if (e.off && e.a <= 0) { g.visible = false; scene.remove(e.s); e.s.material.dispose(); out.splice(i, 1); tidy(); continue; }
    seen.value = smooth(e.a, 2.5, 7.5); const day = .3 + .7 * smooth(P?.sun.y ?? 1, -.32, .05);
    // Far off it is drawn nearer and smaller by the same amount. The picture is the same, and it stays inside what the camera can see
    p1.copy(e.p).add(MID).sub(cam.position); const w = p1.length() || 1, n = Math.min(1, reach / w), light = smooth(e.a, 0, 2.5) * Math.max(1 - smooth(e.a, 5, 9), .6 * (1 - smooth(2 * r * k / w, 12, 45))) /* while it is tiny a little of the light stays */; g.position.copy(cam.position).addScaledVector(p1, n); g.scale.setScalar(n); g.visible = seen.value > 0 || e.t < .5 /* on the graphics card before it is needed */;
    e.s.visible = light > 0; if (light > 0) { e.s.position.copy(cam.position).addScaledVector(p1, n * Math.max(.2, 1 - r / w)); e.s.scale.setScalar(Math.max(9, r * 2.2 * k / w) / k * e.s.position.distanceTo(cam.position)); e.s.material.opacity = light * day; }
    if (e.m.face === 'earth') { p2.copy(P?.fwd || Fz).setY(0).normalize(); g.quaternion.setFromRotationMatrix(m1.makeBasis(p3.crossVectors(UP, p2), UP, p2)); if (e.m.fix) g.quaternion.multiply(e.m.fix); }
    else if (e.m.face === 'sun' || e.m.face === 'shade') g.quaternion.setFromUnitVectors(e.m.face === 'sun' ? Fz : Dn, p2.copy(P?.sun || UP).normalize());
    else { if (e.m.roll) e.q.multiply(q1.setFromAxisAngle(e.ax, e.m.roll * dt_)); g.quaternion.copy(qA).multiply(e.q); }
  }
  was = now;
}
const meeting = out;
