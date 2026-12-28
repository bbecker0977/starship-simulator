import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// The score of the landing game, and models of things that people have left in orbit.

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

// ---------- how much the landing game helps. In the last one nothing holds the ship: it starts belly down, and the keys only push the nose
// how much the game does for you: [name, one line about it, steering, flip or lighting the engines, throttle]
export const ASSIST = [['Easy', 'It lines itself up. You nudge it.', 'Lines itself up', 'Automatic', 'Automatic'], ['Normal', 'You steer and time the flip. It stops when you let go.', 'Stops when you let go', 'You time it', 'Automatic'], ['Hard', 'It keeps drifting until you stop it. The throttle is yours too.', 'Keeps drifting', 'You time it', 'Yours, with a guide'], ['No help', 'All yours. Even the lean stays until you take it out.', 'Keeps leaning and drifting', 'You fly it', 'Yours, with a guide']];

// ---------- what people have left up there, and the space station. Nothing shows them now: the storm no longer reaches into space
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
