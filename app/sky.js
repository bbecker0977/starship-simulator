// The real sky, the names of stars, and visits to them
import * as THREE from 'three';
import { toXZ, REACH } from '../earth.js';
import { createStars } from '../stars.js';
import { createVisit } from '../visit.js';
import { createHeavens, BODY } from '../orbit.js';
import { PHONE } from '../phone.js';
import { P, menu, $, clamp, msg, renderer, scene, cam, body, world, snd, paint, freeKeys, roomNow, plasma, bare, mapOn, sayVisit, tanker, BV, dip,
  fine, wallSel, VW, VH } from '../app.js';
export { stars, skyOf, starTip, went, visit };

// ---------- the real sky (stars.js). In a hand-flown flight it follows from the flight itself. The film and the standing scenes have a Sun placed by hand: there the sky of today is turned so that its Sun stands in that place and its north as close to north as that allows
const stars = createStars(scene, world.U); stars.group.prep = o => { const f0 = scene.fog, l = []; for (const f of [null, f0 || new THREE.FogExp2(0, .001)]) { scene.fog = f; l.push(renderer.compileAsync(o, cam, scene)); } scene.fog = f0; return Promise.all(l); }; const filmSky = (() => { let day = 0, h; return () => { const d = Math.floor(Date.now() / 864e5); if (d !== day) { day = d; h = createHeavens(d * 864e5 + 594e5); } return h; }; })();
function skyOf(o) {
  if (!o || o.sky) return; const h = filmSky(), b = o.mars === 2 ? 1 : o.mars ? 2 : 0, r = b ? h.at(b, 0) : [0, 0, 0], V = a => new THREE.Vector3(...a), base = (s, n) => { const p = n.clone().addScaledVector(s, -s.dot(n)).normalize(); return new THREE.Matrix4().makeBasis(s, p, s.clone().cross(p)); }, sun = V(h.at(3, 0)).sub(V(r)).normalize(), [nx, nz] = toXZ(0, Math.cos(o.lat)), up = Math.sin(o.lat);
  const E = b === 1 && o.space && o.other, /* round the Moon the Earth stands over its near side, so there it goes by the Earth, not by the Sun */ m = base(E ? o.other.d : o.sun.clone().normalize(), new THREE.Vector3(nx, up, nz)).multiply(base(E ? V(r).negate().normalize() : sun, V(h.poles[b])).transpose()), to = a => V(a).transformDirection(m), set = (M, [a, b, c]) => M.set(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z); o.sky = { m: set(new THREE.Matrix3(), h.j2000.map(to)), hv: h, t: 0, r, body: b };
  if (!b && !o.other && (o.alt > 1.2e4 || o.sun.y < .16)) { const p = V(h.at(1, 0)), l = p.length(); o.other = { k: 0, d: to(p.toArray()), r: BODY[1].R / l, m: set(new THREE.Matrix3(), h.axesOf(1, 0).map(to)).transpose() }; }
}
// the name of what the pointer rests on. It goes with everything else on H, and never shows for something behind the vehicle or below the horizon
const starTip = (() => {
  const el = $('star'), c = $('c'), at = { x: 0, y: 0, on: false, t: 0 }, ray = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(); let next = 0, told = false, key = '', now = null, held = null, where2 = [0, 0];
  const go = (e, on) => { if (e.clientX !== at.x || e.clientY !== at.y) at.t = performance.now(); at.x = e.clientX; at.y = e.clientY; at.on = on; next = 0; };
  c.addEventListener('pointermove', e => go(e, !e.buttons)); c.addEventListener('pointerdown', e => { at.x0 = e.clientX; at.y0 = e.clientY; held = e.button || menu || e.pointerType !== 'mouse' && (PHONE /* there the label is the button */ || Math.hypot(e.clientX - where2[0], e.clientY - where2[1]) > 40 /* a finger does not hover: the first touch names it, the second one must be on it */) ? null : now; at.on = false; next = 0; }); c.addEventListener('pointerup', e => { const still = Math.hypot(e.clientX - at.x0, e.clientY - at.y0) < 8; go(e, still); if (still && held && !sayVisit()) visit.open(held, cam); held = null; }); c.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { at.on = false; next = 0; } });
  if (PHONE) el.lastElementChild.addEventListener('click', () => { if (now && !sayVisit()) visit.open(now, cam); });
  const behind = (o, y0, y1, r, z = 0) => { if (!o.visible) return false; o.localToWorld(a.set(0, y0, z)); o.localToWorld(b.set(0, y1, z)); return ray.distanceSqToSegment(a, b) < r * r; };
  return () => {
    const n = performance.now(); if (n < next) return; next = n + 50; const free = stars.ready && P?.sky && stars.group.visible && !bare() && !mapOn() && !roomNow() && !BV.r?.swap && !wallSel(); let q = null;
    if (free && !told && P.alt > 1e5 && !$('msg').textContent) { told = true; msg('Point at a star, planet or galaxy to see its name.'); }
    if (free && at.on) { const k = Math.min(innerWidth / VW, innerHeight / VH), w = VW * k, h = VH * k, R = world.U.uR.value, x = (at.x - (innerWidth - w) / 2) / w * 2 - 1, y = 1 - (at.y - (innerHeight - h) / 2) / h * 2, tol = 16 * 2 * R.y / h; cam.getWorldPosition(ray.origin); d.set(x * R.x, y * R.y, -1).normalize().transformDirection(cam.matrixWorld); ray.direction.copy(d);
      if (!behind(body, 0, 50, 5) && !behind(tanker.g, 0, 50, 5) && !behind(world.booster, -72, 0, 5) && !(P.alt < 5e3 && !P.mars && behind(world.pad, 0, 146, 7, REACH))) q = stars.pick(d, tol, P, n - at.t > 600); if (q && world.clouds.veil(q.at) > .5) q = null;
      if (q) { a.copy(q.at).applyQuaternion(qI.copy(cam.quaternion).invert()); if (a.z > -1e-3) q = null; else { const sx = (innerWidth + a.x / -a.z / R.x * w) / 2, sy = (innerHeight - a.y / -a.z / R.y * h) / 2; el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`; where2 = [sx, sy]; } } }
    if (q) { const s = [q.name, q.kind, q.more].join('|'); if (s !== key) { key = s; const [x, y, z, v] = el.querySelectorAll('b,span,small,em'); x.textContent = q.name; y.textContent = q.kind; z.textContent = q.more; const far = q.star != null || q.world; v.textContent = far ? PHONE ? 'Touch here to visit it' : 'Click to visit it' : q.deep ? PHONE ? 'Touch here for a photo' : 'Click for a photo' : ''; el.dataset.go = !!v.textContent; visit.soon(q); }
      // the label goes beside the ring, right or left, or else below or above it: the first place where it covers nothing, and never off the screen
      const [sx, sy] = where2, p = el.lastElementChild, w = p.offsetWidth, h = p.offsetHeight, W = innerWidth, H = innerHeight, far = [['trk', 60]]; if (PHONE) for (const id of ['tTop', 'tStrip', 'who', 'tStick', 'tTurn', 'tThr', 'tMain', 'tMid', 'navB', 'tabs0', 'sim', 'land', 'orbP', 'bgP', 'rollP', 'bv', 'msg', 'coach', 'dos', 'ov', 'tip']) far.push([id, 0]);
      const taken = far.map(([id, m]) => { const e = $(id), r = e?.getBoundingClientRect(); return r?.width && r.height && getComputedStyle(e).visibility !== 'hidden' && !(id === 'msg' && !e.classList.contains('tOn')) ? [r.left, r.top - m, r.right, r.bottom] : null; }).filter(Boolean);
      let px, py, least = 1 / 0; for (const [x, y] of [[sx + 24, sy - 14], [sx - 24 - w, sy - 14], [sx - w / 2, sy + 22], [sx - w / 2, sy - 22 - h], [sx + 24, sy + 22], [sx + 24, sy - 22 - h], [sx - 24 - w, sy - 22 - h], [sx + 24, sy - 160], [sx - 24 - w, sy - 160], [W, sy - 14], [0, sy - 14], ...(PHONE ? [80, 130, 180, 230].flatMap(y => [[sx + 24, y], [sx - 24 - w, y]]) : [])]) { const X = clamp(x, 8, Math.max(8, W - 8 - w)), Y = clamp(y, 8, Math.max(8, H - 8 - h)); let c = X < sx + 14 && X + w > sx - 14 && Y < sy + 14 && Y + h > sy - 14 ? 900 : 0; for (const r of taken) c += Math.max(0, Math.min(X + w, r[2]) - Math.max(X, r[0])) * Math.max(0, Math.min(Y + h, r[3]) - Math.max(Y, r[1])); if (c < least - 1) { least = c; px = X; py = Y; } }
      p.style.left = (px - sx).toFixed(1) + 'px'; p.style.top = (py - sy).toFixed(1) + 'px'; } now = q; $('c').style.cursor = q && (q.star != null || q.deep || q.world) ? 'pointer' : ''; el.classList.toggle('on', !!q);
  };
})(), qI = new THREE.Quaternion();
// a visit to a star (visit.js): meanwhile the flight stands still, because step() isn't called
const went = { star: 0, photo: 0, world: '' }, visit = createVisit({ renderer, stars, host: $('visit'), size: () => [VW, VH], say: msg, onSee: (k, id) => k === 'world' ? went.world = id : went[k]++, ship: (() => {
  // the scene as it stands still, drawn from L metres off in direction f, on the way to a star and back. The camera is put back afterwards, so the flight goes on with the very picture it stopped at
  let was = null; const put = () => { cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if (P) world.aim(P); };
  return { keep() { if (!P?.sky) return null; was = { p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov, a: cam.aspect }; const id = P.mars === 2 ? 'Moon' : P.mars ? 'Mars' : 'Earth', S = stars.where('Sun', P.sky); return { id, R: BODY[{ Moon: 1, Mars: 2, Earth: 0 }[id]].R, h: world.U.uH.value, sun: S.d, days: S.days }; },
    draw(q, tan, f, L) { cam.position.copy(was.p).addScaledVector(f, L); cam.quaternion.copy(q); cam.fov = 2 * Math.atan(tan) * 180 / Math.PI; cam.aspect = VW / VH; put(); renderer.setScissorTest(false); renderer.setViewport(0, 0, VW, VH); if (P) plasma(); /* worked out on the screen, for this very camera */ dip(); world.softSmoke(); fine(null, () => paint('m')); world.hardSmoke(); },
    back() { if (!was) return; cam.position.copy(was.p); cam.quaternion.copy(was.q); cam.fov = was.fov; cam.aspect = was.a; was = null; put(); } };
})(), onOpen: () => { freeKeys(); snd.park(true); }, onClose: () => snd.park(false) });
