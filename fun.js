import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// The silly extras: the grackles and the score of the landing game.

// ---------- the score of a catch. Best = slow, upright and in the middle, with fuel to spare
export const LIMIT = { v: 8, side: 4.5, tilt: .2, off: 5.5 };
// extra = the points for a well-timed flip, up to 20; then the landing itself counts for the other 80
export function judge({ v, side, tilt, off, fuel, extra }) {
  if (v > LIMIT.v || side > LIMIT.side || tilt > LIMIT.tilt) return { ok: false, why: v > LIMIT.v ? `Came into the arms at ${Math.round(v * 3.6)} km/h and tore them off` : tilt > LIMIT.tilt ? `Came into the arms leaning ${Math.round(tilt * 57.3)}°` : `Slid into the arms sideways at ${Math.round(side * 3.6)} km/h` };
  const up = (x, good, bad) => 1 - Math.min(1, Math.max(0, (x - good) / (bad - good))), k = extra == null ? 1 : .8, got = [40 * up(v, 1.5, LIMIT.v), 30 * up(off, .7, LIMIT.off), 15 * up(tilt, .03, LIMIT.tilt), 15 * Math.min(1, fuel / .35)].map(n => n * k), all = got.reduce((a, b) => a + b, extra ?? 0);
  // whole points for speed, middle, upright, fuel and timing, rounded one after the other so that they add up to the score exactly
  let sum = 0; const parts = [...got, ...(extra == null ? [] : [extra])].map((n, i) => { const a = Math.round(sum); sum += n; return [Math.round(sum) - a, i < 4 ? [40, 30, 15, 15][i] * k : 20]; });
  return { ok: true, score: Math.round(all), parts, word: all > 92 ? 'Perfect catch' : all > 75 ? 'Great catch' : all > 50 ? 'Good catch' : 'Caught, just' };
}

// ---------- great-tailed grackles. The bird is "Crow" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, changed here: a long keeled tail, a slimmer body, yellow eyes and the oily blue, violet and bronze shine of a grackle.
// It comes with a skeleton and its own movements: Idle, Walk, Peck, Call, Fly, Glide
export function createBirds({ scene, perches, place, lean, fixed }) {
  const N = 5, SIZE = 2.5, flock = Array.from({ length: N }, () => { const o = new THREE.Group(); o.visible = false; scene.add(o); return { o, st: 'away', t: 0, at: null, p: new THREE.Vector3(), v: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), was: new THREE.Vector3(), yaw: 0, want: 0, busy: 0, fear: 0 }; });
  const shine = m => { const own = m.onBeforeCompile; m.metalness = .35; m.roughness = .42; m.envMapIntensity = .7; m.onBeforeCompile = function (s, r) { own.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { float f = clamp(dot(normal, normalize(vViewPosition)), 0., 1.); vec3 oil = mix(vec3(.30,.16,.05), mix(vec3(.17,.07,.42), vec3(.03,.12,.36), smoothstep(.45,.8,f)), smoothstep(.12,.45,f)); diffuseColor.rgb = diffuseColor.rgb*.16 + oil*vec3(.10,.10,.085); }`); }; m.customProgramCacheKey = () => 'grackle'; return m; };
  let ready = false; new GLTFLoader().load('grackle.glb', g => {
    const src = g.scene, seen = new Map(); src.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.material = seen.get(o.material) ?? seen.set(o.material, (() => { const m = fixed(o.material); if (/Plumage|Feather/.test(m.name)) shine(m); if (/Eye_Dark/.test(m.name)) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createRadialGradient(64, 64, 16, 64, 64, 64); d.addColorStop(0, '#ffe45e'); d.addColorStop(.6, '#f2c21c'); d.addColorStop(1, '#5a3a06'); x.fillStyle = d; x.fillRect(0, 0, 128, 128); x.fillStyle = '#050404'; x.beginPath(); x.arc(64, 64, 24, 0, 7); x.fill(); m.map = new THREE.CanvasTexture(c); m.map.colorSpace = THREE.SRGBColorSpace; } return m; })()).get(o.material); });
    for (const f of flock) { const b = clone(src); b.scale.set(SIZE * .92, SIZE * .95, SIZE); b.traverse(o => { if (o.name === 'Tail') o.scale.set(.85, 1.15, 1.85); }); f.o.add(b); f.mix = new THREE.AnimationMixer(b); f.act = {}; for (const c of g.animations) { const a = f.act[c.name] = f.mix.clipAction(c); a.enabled = true; a.setEffectiveWeight(0); a.play(); } f.act.Fly.timeScale = 1.5; f.w = {}; pose(f, 'Fly', 1e3); }
    ready = true;
  }, undefined, e => console.warn('The bird model did not load. Close the Starship window and start it again.', e?.message || ''));
  // glides from one movement into the next
  function pose(f, name, dt, fast = 9) { if (f.now !== name) { f.now = name; if (name === 'Peck' || name === 'Call') f.act[name].time = 0; } const k = 1 - Math.exp(-dt * fast); let sum = 0; for (const n in f.act) { const w = f.w[n] = (f.w[n] || 0) + ((n === name ? 1 : 0) - (f.w[n] || 0)) * k; sum += w; } for (const n in f.act) f.act[n].setEffectiveWeight(f.w[n] / sum); f.mix.update(Math.min(dt, .1)); }
  const go = new THREE.Vector3(), here = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), UP = new THREE.Quaternion().setFromAxisAngle(X, -.45), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), R = (a, b) => a + (b - a) * Math.random(), turn = a => Math.atan2(Math.sin(a), Math.cos(a)); let wait = R(25, 50), due = 0;
  const flee = (f, hard) => { f.st = 'out'; f.t = 0; f.at = null; f.v.set(R(-9, 9), R(4, 8), R(3, 9)); if (hard) f.v.multiplyScalar(1.6); };
  const send = f => { const free = perches.filter(p => p.ok() && !flock.some(g => g.at === p)); if (!free.length) return; f.at = free[0].ship && Math.random() < .4 ? free[0] : free[Math.random() * free.length | 0]; place(f.at, go); f.a.copy(go).add(here.set((go.x > 0 ? 1 : -1) * R(18, 40), R(4, 18), R(-14, 22))); f.b.lerpVectors(f.a, go, .55); f.b.y += R(2, 7); f.p.copy(f.a); f.len = R(2.6, 4); f.t = 0; f.fear = 0; f.st = 'in'; f.want = f.yaw = R(-1.2, 1.2); f.o.visible = true; };
  return {
    get count() { return flock.filter(f => f.st === 'sit').length; }, get list() { return flock; }, get ready() { return ready; }, get busy() { return due > 0 || flock.some(f => f.st !== 'away'); },
    call() { due = 2 + (Math.random() * 4 | 0); wait = 0; },
    // calm: the ship stands still somewhere birds would come. loud: engines, an explosion or a sneeze
    update(dt, t, calm, loud) {
      if (!ready) return 0; const gone = flock.every(f => f.st === 'away'); if (!calm) { for (const f of flock) if (f.st === 'in' || f.st === 'sit') flee(f, loud); due = 0; wait = Math.max(wait, 12); if (gone) return 0; }
      else { if (gone && !due && (wait -= dt) <= 0) due = 1 + (Math.random() * 5 | 0); if (due && (wait -= dt) <= 0) { const f = flock.find(f => f.st === 'away'); if (f) send(f); due--; wait = due && f ? R(.3, 2.2) : R(45, 100); if (!f) due = 0; } }
      let left = 0;
      for (const f of flock) {
        if (f.st === 'away') continue; f.t += dt; if (f.at && !f.at.ok()) { f.st = 'away'; f.at = null; f.stay = undefined; f.o.visible = false; continue; }      // another scene: what it sat on is gone
        if (f.st === 'in') {        // a curve down to the perch: flapping, a short glide, then braking with the body reared up
          place(f.at, go); const u = Math.min(1, f.t / f.len), e = 1 - (1 - u) ** 1.7, k = 1 - e, near = Math.max(0, (u - .72) / .28); here.set(0, 0, 0).addScaledVector(f.a, k * k).addScaledVector(f.b, 2 * k * e).addScaledVector(go, e * e); go.copy(here).sub(f.p); f.p.copy(here); f.o.position.copy(here);
          if (go.lengthSq() > 1e-7) { const y = Math.atan2(go.x, go.z), d = turn(y - (f.head ?? y)); f.head = y; f.bank = (f.bank || 0) + (Math.max(-.7, Math.min(.7, -d * 25)) * (1 - near) - (f.bank || 0)) * (1 - Math.exp(-dt * 5)); q.setFromAxisAngle(Y, y + turn(f.yaw - y) * near * near); f.o.quaternion.copy(q).multiply(q.setFromAxisAngle(X, Math.max(-.4, Math.min(.5, -Math.atan2(go.y, Math.hypot(go.x, go.z)))) * (1 - near) - .65 * Math.sin(near * Math.PI * .8))).multiply(q.setFromAxisAngle(Z, f.bank)); }
          pose(f, u > .35 && u < .68 ? 'Glide' : 'Fly', dt, 7); if (u >= 1) { f.st = 'sit'; f.t = 0; f.head = undefined; f.bank = 0; place(f.at, f.was); f.busy = R(.8, 2); f.doing = 'Idle'; }
        } else if (f.st === 'sit') {
          place(f.at, go); const sp = dt > 0 ? go.distanceTo(f.was) / dt : 0; f.was.copy(go); f.fear = Math.max(0, f.fear + dt * (Math.min(sp, 14) - 3.2) * .42); if (f.fear > 1) { flee(f, true); left++; continue; } if (f.t > f.stay) { flee(f); continue; } f.stay ??= R(40, 110);
          if ((f.busy -= dt) < 0) { const r = Math.random(); f.doing = r < .28 ? 'Peck' : r < .5 ? 'Call' : 'Idle'; f.busy = f.doing === 'Peck' ? 1.8 : f.doing === 'Call' ? 1.6 : R(1, 3.6); if (f.doing === 'Idle' && Math.random() < .6) f.want = R(-1.5, 1.5); }
          const off = f.want - f.yaw; f.yaw += off * (1 - Math.exp(-dt * 9)); f.o.position.copy(go); f.o.position.y += Math.min(1, Math.abs(off)) * .14; f.p.copy(f.o.position); lean(q, f.at); f.o.quaternion.copy(q).multiply(q.setFromAxisAngle(Y, f.yaw)); pose(f, f.fear > .22 ? 'Fly' : Math.abs(off) > .12 ? 'Walk' : f.doing, dt, f.fear > .22 ? 14 : 10);      // hanging on with both wings before it gives up
        } else { f.stay = undefined; f.v.y += dt * 2.5; f.v.x *= 1 + dt * .5; f.v.z *= 1 + dt * .5; f.p.addScaledVector(f.v, dt); f.o.position.copy(f.p); q.setFromAxisAngle(Y, Math.atan2(f.v.x, f.v.z)); f.o.quaternion.slerp(q.multiply(UP), 1 - Math.exp(-dt * 10)); pose(f, 'Fly', dt, 16); if (f.t > 6) { f.st = 'away'; f.o.visible = false; } }
      }
      return left;
    }
  };
}

// ---------- how much the landing game helps. In the last one nothing holds the ship: it starts belly down, and the keys only push the nose
// how much the game does for you: [name, one line about it, steering, flip or lighting the engines, throttle]
export const ASSIST = [['Easy', 'It lines itself up. You nudge it.', 'Lines itself up', 'Automatic', 'Automatic'], ['Normal', 'You steer and time the flip. It stops when you let go.', 'Stops when you let go', 'You time it', 'Automatic'], ['Hard', 'It keeps drifting until you stop it. The throttle is yours too.', 'Keeps drifting', 'You time it', 'Yours, with a guide'], ['No help', 'All yours. Even the lean stays until you take it out.', 'Keeps leaning and drifting', 'You fly it', 'Yours, with a guide']];

// ---------- the storm in orbit: what people have left up there, and the space station
export function createDebris(scene) {
  const mat = (color, metalness = .1, roughness = .6) => { const m = new THREE.MeshStandardMaterial({ color, metalness, roughness }); m.defines = { ...m.defines, NOBEND: '' }; return m; };
  const bx = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cy = (a, b, h, x = 0, y = 0, z = 0, n = 20) => new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), cz = (a, b, h, x = 0, y = 0, z = 0, n = 20) => new THREE.CylinderGeometry(a, b, h, n).rotateX(Math.PI / 2).translate(x, y, z), cx = (a, b, h, x = 0, y = 0, z = 0, n = 20) => new THREE.CylinderGeometry(a, b, h, n).rotateZ(Math.PI / 2).translate(x, y, z), ball = (r, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, 20, 14).translate(x, y, z), rod = (r, h, x, y, z, rx, rz) => new THREE.CylinderGeometry(r, r, h, 6).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z);
  const make = (...l) => { const o = new THREE.Group(); for (const [m, ...g] of l) o.add(new THREE.Mesh(g.length > 1 ? mergeGeometries(g) : g[0], m)); return o; };
  const cell = mat(0x16264f, .55, .3), amber = mat(0x9a5a22, .35, .45), line = mat(0xb9c0c8, .5, .4), gold = mat(0xd39a35, .9, .32), white = mat(0xe9ebec, .05, .55), steel = mat(0xb4bac0, .85, .35), dark = mat(0x23262a, .3, .6), red = mat(0x9c1420, .45, .25), blue = mat(0x2a5fae, .1, .5);
  // a solar panel in the x-y plane: cells, and a thin grid on both faces
  const grid = (w, h, x, y, z, nx, ny) => { const l = []; for (let i = 0; i <= nx; i++) l.push(bx(.05, h, .1, x - w / 2 + w * i / nx, y, z)); for (let i = 0; i <= ny; i++) l.push(bx(w, .05, .1, x, y - h / 2 + h * i / ny, z)); return l; };
  const crumple = new THREE.SphereGeometry(1.4, 9, 7); { const p = crumple.attributes.position, seen = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(), f = seen[k] ??= .45 + Math.random() * .8; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * .7, p.getZ(i) * f); } }
  const foil = crumple.toNonIndexed(); foil.computeVertexNormals();
  const half = new THREE.LatheGeometry([[2.6, -5], [2.6, 1], [2.3, 3], [1.5, 5], [.6, 6.2], [0, 6.5]].map(p => new THREE.Vector2(...p)), 20, 0, Math.PI), shell = mat(0xe9ebec, .05, .55); shell.side = THREE.DoubleSide;
  const dish = new THREE.SphereGeometry(1.5, 20, 8, 0, 6.2832, 0, .9).rotateX(Math.PI), dishM = mat(0xe9ebec, .05, .5); dishM.side = THREE.DoubleSide;
  const list = [
    // a dead communications satellite
    make([gold, bx(2.2, 2.8, 2.2)], [cell, bx(6, 2, .07, 5, 0, 0), bx(6, 2, .07, -5, 0, 0)], [line, ...grid(6, 2, 5, 0, 0, 6, 2), ...grid(6, 2, -5, 0, 0, 6, 2), cx(.07, .07, 3.6), cy(.05, .05, 1.2, 0, 1.9, 0)], [dishM, dish.translate(0, 3.6, 0)]),
    // a space telescope
    make([steel, cy(1.15, 1.15, 5.6, 0, 1.2, 0, 28), cy(1.6, 1.6, 3, 0, -2.6, 0, 28)], [dark, cy(1.05, 1.05, .1, 0, 4.02, 0, 28)], [steel, cy(1.15, 1.15, .1, 0, 0, 0, 28).rotateX(1.2).translate(0, 4.6, -1.3)], [amber, bx(2.4, 6.4, .07, 3.3, .6, 0), bx(2.4, 6.4, .07, -3.3, .6, 0)], [line, ...grid(2.4, 6.4, 3.3, .6, 0, 2, 8), ...grid(2.4, 6.4, -3.3, .6, 0, 2, 8), cx(.08, .08, 5)]),
    // a spent upper stage
    make([white, cy(1.7, 1.7, 7, 0, 0, 0, 28), ball(1.68, 0, 3.4, 0)], [dark, cy(1.72, 1.72, .7, 0, -2.4, 0, 28), cy(1.72, 1.72, .3, 0, 2.6, 0, 28), cy(.35, 1.25, 2, 0, -4.6, 0, 24)]),
    // the very first one
    make([steel, ball(1.1)], [line, ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => rod(.05, 5.4, 0, 0, 0, Math.PI + a * .45, b * .45))]),
    // a broken-off solar panel
    make([cell, bx(3.4, 2.2, .07, -1.8, 0, 0), bx(3, 2.2, .07, 1.5, 0, 0).rotateY(.6)], [line, ...grid(3.4, 2.2, -1.8, 0, 0, 4, 3)]),
    // half a nose cone cover
    make([shell, half]),
    // a tool bag that somebody let go of, and the spanner
    make([white, bx(1.5, 1, .8)], [blue, bx(1.54, .16, .84, 0, .2, 0)], [dark, new THREE.TorusGeometry(.4, .06, 8, 16, Math.PI).translate(0, .5, 0)], [steel, bx(.18, 1.7, .1, 1.5, .2, 0), new THREE.TorusGeometry(.28, .1, 8, 14, 4.6).translate(1.5, 1.25, 0)]),
    // a red sports car with a driver in a space suit
    make([red, bx(4, .5, 1.75), bx(1.3, .28, 1.6, 1.25, .33, 0), bx(1, .34, 1.6, -1.4, .36, 0)], [dark, ...[[1.25, .85], [1.25, -.85], [-1.25, .85], [-1.25, -.85]].map(([x, z]) => cz(.36, .36, .24, x, -.24, z)), bx(1.4, .1, 1.4, -.1, .27, 0), bx(.05, .4, 1.4, .62, .55, 0)], [white, bx(.4, .7, .5, -.4, .6, .36), ball(.25, -.4, 1.16, .36), bx(.7, .14, .14, -.05, .75, .6)], [dark, ball(.19, -.3, 1.17, .36)]),
    // loose gold foil
    make([gold, foil]),
    // a cube the size of a shoe box
    make([dark, bx(1, 1, 1)], [cell, bx(.86, .86, 1.04), bx(1.04, .86, .86), bx(.86, 1.04, .86)], [line, rod(.03, 2.4, .5, .5, 0, 0, -.8), rod(.03, 2.4, -.5, .5, 0, 0, .8), rod(.03, 2.4, .5, -.5, 0, Math.PI, .8), rod(.03, 2.4, -.5, -.5, 0, Math.PI, -.8)])];
  list.forEach((o, i) => { const s = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); o.visible = false; o.scale.setScalar([1.15, 1.15, 1.2, .9, 1.4, 1, 1.4, 1.5, 1.3, 1.2][i]); o.userData = { half: s.multiplyScalar(.5 * o.scale.x), t: -.4 - i * .7, v: new THREE.Vector3(), w: new THREE.Vector3(), body: null, fry: 0 }; scene.add(o); });
  // the space station at its real size, about twice as long as the ship
  const iss = (() => {
    const bars = [], P = [], L = [], X = 47; for (const y of [-1.9, 1.9]) for (const z of [-1.9, 1.9]) bars.push(bx(X * 2, .35, .35, 0, y, z)); for (let x = -X, i = 0; x < X - 1; x += 4.7, i++) for (const z of [-1.9, 1.9]) bars.push(bx(.28, 6, .28).rotateZ(i % 2 ? .9 : -.9).translate(x + 2.35, 0, z)); for (let x = -X; x <= X; x += 9.4) bars.push(bx(.4, 3.8, 3.8, x, 0, 0));
    for (const x of [-46, -31, 31, 46]) for (const e of [-1, 1]) { for (const o of [-3.1, 3.1]) { P.push(bx(4.9, 32, .08, x + o, e * 20, 0)); L.push(...grid(4.9, 32, x + o, e * 20, 0, 2, 16)); } L.push(bx(.4, 35, .4, x, e * 18.5, 0)); }
    const wp = [], wl = []; for (const [z, w] of [[-26, 10], [-15, 9]]) for (const e of [-1, 1]) { wp.push(bx(w, 3, .08).rotateX(1.57).translate(e * (w / 2 + 2.4), 0, z)); wl.push(bx(w, .1, .14, e * (w / 2 + 2.4), 0, z)); }
    const Y = -4.4, rad = []; for (const x of [-13, 13]) for (const d of [-3.8, 0, 3.8]) rad.push(bx(3.4, .12, 22, x + d, .4, -13.5)); for (const x of [-38, 38]) rad.push(bx(3.2, .12, 13, x, 0, -8.5));
    const o = make([steel, ...bars], [amber, ...P], [line, ...L, ...wl.map(g => g.translate(0, Y, 0))], [cell, ...wp.map(g => g.translate(0, Y, 0))],
      [white, ...rad, cz(2.1, 2.1, 12, 0, Y, -27), cz(1.5, 2.1, 2, 0, Y, -20), cz(2.05, 2.05, 11, 0, Y, -13.5), cz(2.25, 2.25, 5.5, 0, Y, -4.6), cz(2.15, 2.15, 8.5, 0, Y, 3.4), cz(2.2, 2.2, 7, 0, Y, 12), cx(2.2, 2.2, 7, -6.3, Y, 13), cx(2.2, 2.2, 11, 8, Y, 13), cy(2.2, 2.2, 4.4, 9, Y + 4.2, 13), bx(5, .5, 5, 16.4, Y - 1, 13), cx(2.1, 2.1, 5.5, -5, Y, -4.6), cy(2.1, 1.4, 3, 0, Y - 3.6, -4.6)],
      [dark, ...[-21, -8, -1.4, 8].map(z => cz(1.75, 1.75, 1.4, 0, Y, z)), cy(1.15, .7, .9, 0, Y - 5.5, -4.6, 7)], [white, cz(1.2, 2, 3.4, 0, Y, 18.6)], [dark, cz(2.02, 2.02, 2.6, 0, Y, 21.6), cz(.9, 1.2, .5, 0, Y, 16.6)]); o.visible = false; o.userData = { t: -4, v: new THREE.Vector3() }; scene.add(o); return o; })();
  const far = new THREE.Vector3();
  return { list, iss,
    // the storm is over, or the ship too low: the station still flies out of the picture
    leave(dt) { const u = iss.userData; if (!iss.visible) return; u.t += dt; iss.position.addScaledVector(u.v, dt); if (u.t > u.end) { iss.visible = false; u.t = -14; } },
    // it comes by behind the ship, as the camera sees it, and never touches it
    station(dt, cam, target, dir, h) {
      const u = iss.userData; u.t += dt; if (!iss.visible) { if (u.t < 0) return; far.copy(target).sub(cam.position).normalize(); const reach = Math.max(190, h * 1.9), D = Math.max(85, h * .9); iss.position.copy(target).addScaledVector(far, D).addScaledVector(dir, -reach); iss.position.y += 8 + Math.random() * 14; u.v.copy(dir).multiplyScalar(26); u.end = 2 * reach / 26; u.t = 0; iss.rotation.set(.5 + Math.random() * .4, -.5 + Math.random(), Math.random() * .4 - .2); iss.visible = true; return; }
      iss.position.addScaledVector(u.v, dt); iss.rotation.y += dt * .035; iss.rotation.z += dt * .012; if (u.t > u.end) { iss.visible = false; u.t = -14 - Math.random() * 14; }
    } };
}
