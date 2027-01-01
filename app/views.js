// The Views tab with its small pictures, and hiding what can be seen up the skirt
import * as THREE from 'three';
import { ROOMS } from '../innerview.js';
import { PHONE } from '../phone.js';
import { P, boost, menu, tab, pickAt, viewK, state, $, clamp, smooth, S, gate, msg, renderer, scene, cam, body, CUTZ, RINGH, bendPt, R, H, NOSE,
  radius, boomAt, hot, spine, nn, vv, t1, t2, walls, world, jet33, mate, frames, paint, C0, CAMS, where, view, base, padCam, useCam, placeCam, under33, inner,
  hasBoost, WL, gFlat, hideInMask, VW, VH, refresh } from '../app.js';
export { gfxOpen, viewNew, tv, goView, sayNo, viewWhy, snap, glare, plasma, preview, censor };

// ---------- previous / next view, each with a small live picture of what you would get
const gfxOpen = () => menu === 'set' && tab === 'dGfx'; let viewQ = [], viewSlow = false; const viewNew = () => { viewQ = [...$('views').children]; viewSlow = false; }; const tv = { ...C0 };
const viewAt = (d, out) => { const l = CAMS[where()], n = l.length; let i = pickAt < 0 ? (d > 0 ? -1 : 0) : pickAt; do i = (i + d + n * 2) % n; while (viewWhy(l[i][1]) || out && l[i][1].in); return i; }, goView = (d, out) => { WL.sel = null; const i = viewAt(d, out); state.pickAt = i; useCam(CAMS[where()][i][1]); refresh(); };
// a key of an option that can't be used says why, as a press on the option does
const sayNo = id => { const w = gate.why(id); if (w) msg(w); return !!w; }, viewWhy = c => c.abs && !padCam() ? 'This camera stands on the launch pad, and the ship has left it.' : (c.in === 3 || c.in === 4) && !hasBoost() ? 'This is inside the booster, and the booster is not here.' : c.side && !mate() ? 'There is no tanker here. Call one while you are in orbit.' : '';
// a small drawing next to the main one
const snap = (c, sc, ca) => { const dpr = renderer.getPixelRatio(), w = c.width, h = c.height, x = c.getContext('2d', { willReadFrequently: false }); renderer.setViewport(0, 0, w / dpr, h / dpr); renderer.setScissor(0, 0, w / dpr, h / dpr); renderer.setScissorTest(true); renderer.render(sc, ca); x.clearRect(0, 0, w, h); x.drawImage(renderer.domElement, 0, renderer.domElement.height - h, w, h, 0, 0, w, h); renderer.setScissorTest(false); renderer.setViewport(0, 0, VW, VH); };
// the pictures in the Views menu: the real scene as each camera would see it. Drawn one at a time, out of sight, so that no frame takes long; when the last one is done they all change together. The first round goes quickly
// a camera right under the 33 engines is blinded by them, and from there one sees how the gas tears past (s in jets.js). Worked out for each camera that draws
function glare(t) { const ck = under33(); jet33.U.s.value = ck; const ex = 1.05 * (1 - .56 * ck); if (Math.abs(renderer.toneMappingExposure - ex) > .002) renderer.toneMappingExposure = ex; }
const plasma = (t = plasma.t /* while the flight stands still */, size) => world.prepass(plasma.t = t, P, hideInMask, hot, spine, walls, size);
// a plain drawing of the vehicle with the place marked
const FLAPO = { 1: [[4.75, 39.55], [8.11, 39.36], [8.22, 42.25], [3.25, 46.96]], 2: [[4.24, 43.29], [7.41, 42.39], [7.42, 44.28], [2.5, 48.68]], aft: [[4.4, .12], [8.45, .12], [8.45, 8.6], [5.15, 13.7], [4.4, 15.5]] };      // the flaps straight out, as the model has them: metres from the middle and from the foot
function roomPic(x, w, h, i) {
  const [k, n] = ROOMS[i], ship = k === 'ship', s = inner.SPEC[k][ship ? S.ship : S.boost], lo = ship ? 0 : -70.2, m = (h - 28) / (ship ? H : 70.2), c = w / 2, X = v => c + v * m, Y = v => h - 14 - (v - lo) * m, cols = { O: '#5aa8ff', M: '#ffa14a', B: '#dfe6ee' };      // m = dots per metre, the same across as along
  const low = v => S.ship === 1 ? v - clamp(v - CUTZ + RINGH, 0, RINGH) : v /* Version 1 is a ring shorter */, line = p => { x.beginPath(); for (const [a, b] of p) x.lineTo(X(a), Y(ship ? low(b) : b)); x.closePath(); }, side = []; if (ship) for (let j = 0; j <= 60; j++) { const v = j < 1 ? 0 : NOSE + (H - NOSE) * (j - 1) / 59; side.push([radius(v), v]); } else side.push([R, lo], [R, 0]);
  const hull = [...side, ...side.map(([a, b]) => [-a, b]).reverse()], tank = (a, b, on, col) => { x.fillStyle = on ? col : '#2a3342'; x.fillRect(X(-R), Y(b), 2 * R * m, Y(a) - Y(b) - 2); };
  x.fillStyle = '#10151f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8b97a8'; x.lineWidth = 2; x.lineJoin = 'round'; if (ship) { x.fillStyle = '#2a3342'; for (const f of [FLAPO[S.ship === 1 ? 1 : 2], FLAPO.aft]) for (const d of [-1, 1]) { line(f.map(([a, b]) => [a * d, b])); x.fill(); x.stroke(); } }
  line(hull); x.fillStyle = '#10151f'; x.fill(); x.save(); x.clip(); tank(s.aft, s.com, n === 'O', cols.O); tank(s.com, s.fwd, n === 'M', cols.M); if (ship) tank(s.fwd, 41, n === 'B', cols.B); x.restore(); line(hull); x.stroke();
}
function preview(t) {
  if (menu !== 'views' || $('ui').classList.contains('off')) return; { const w = !!WL.win && !WL.win.closed; if ($('views').hidden !== w) $('views').hidden = w; if (w) return; } /* the camera window shows them all already */ const l = CAMS[where()], mine = S.cams[where()], k = [where(), S.scene, !!mine].join();
  if (k !== viewK) { state.viewK = k; $('views').replaceChildren(...[...(mine ? [['mine', 'My saved view']] : []), ...l.map(([n, c], i) => [i, n, c])].map(([i, n, w], j) => { const b = document.createElement('button'), c = document.createElement('canvas'); c.width = 240; c.height = 174; b.dataset.i = i; b.pic = c.cloneNode(); b.style.setProperty('--i', j + 1); b.append(c, n); if (w) gate.add(b, () => viewWhy(w)); return b; })); viewNew(); refresh(); }
  if (frames % (PHONE ? viewSlow ? 60 : 8 : viewSlow ? 15 : 2)) return; /* each one costs as much as a whole picture */ const all = [...$('views').children], camOf = b => b.dataset.i === 'mine' ? mine : l[b.dataset.i][1]; viewQ = viewQ.filter(b => !camOf(b).in && !gate.why(b)); const btn = viewQ.shift(); if (btn) viewPic(t, btn.pic, camOf(btn)); if (viewQ.length) return;
  for (const b of all) { const c = b.firstChild, i = camOf(b).in; if (i) roomPic(c.getContext('2d'), c.width, c.height, i); else if (!gate.why(b)) c.getContext('2d', { willReadFrequently: false }).drawImage(b.pic, 0, 0); } viewQ = all; viewSlow = true;
}
function viewPic(t, c, v) {
  const asp = cam.aspect, x = c.getContext('2d', { willReadFrequently: false }), w = c.width, h = c.height, dpr = renderer.getPixelRatio(), d0 = cam.position.length(), sh = renderer.shadowMap.needsUpdate, f0 = scene.fog?.density, u0 = world.U.uF.value.w;
  Object.assign(tv, base(), v); cam.aspect = w / h; placeCam(tv, t, -1); const thin = Math.min(1, 170 / cam.position.length()) / Math.min(1, 170 / d0); if (scene.fog) scene.fog.density = f0 * thin; world.U.uF.value.w = u0 * thin; glare(t); if (P) { world.aim(P); plasma(t, { x: w, y: h }); }
  renderer.shadowMap.needsUpdate = false; renderer.setViewport(0, 0, w / dpr, h / dpr); renderer.setScissor(0, 0, w / dpr, h / dpr); renderer.setScissorTest(true); paint(); censor(w, h);
  const bg = x.createRadialGradient(w / 2, h * .42, 0, w / 2, h * .42, w * .7); bg.addColorStop(0, S.scene === 'green' ? '#0f0' : S.scene === 'magenta' ? '#f0f' : S.scene === 'clear' ? '#3a404b' : '#33415a'); bg.addColorStop(1, S.scene === 'green' ? '#0f0' : S.scene === 'magenta' ? '#f0f' : S.scene === 'clear' ? '#3a404b' : '#10151f'); x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (S.scene === 'clear' && !P) { x.fillStyle = '#4a515e'; for (let i = 0; i < 20; i++) for (let j = i % 2; j < 15; j += 2) x.fillRect(i * 12, j * 12, 12, 12); }
  x.drawImage(renderer.domElement, 0, renderer.domElement.height - h, w, h, 0, 0, w, h); renderer.setScissorTest(false); renderer.setViewport(0, 0, VW, VH); renderer.shadowMap.needsUpdate = sh;
  cam.aspect = asp; placeCam(view, t, 0); if (scene.fog) scene.fog.density = f0; world.U.uF.value.w = u0; glare(t); if (P) world.aim(P);
}

// ---------- modesty: hides whatever can be seen up the skirt
const cen = (() => { const U = { m: { value: null }, c: { value: new THREE.Vector2() }, i: { value: new THREE.Vector4() }, px: { value: new THREE.Vector2() }, b: { value: 20 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `uniform sampler2D m; uniform vec2 c,px; uniform vec4 i; uniform float b;
  float ins(vec2 p){ vec2 d=p-c; return length(vec2(dot(i.xy,d),dot(i.zw,d))); }
  void main(){ vec2 p=gl_FragCoord.xy; vec2 q=(floor((p-c)/b)+.5)*b+c; if(ins(q)>1.02) discard; vec3 s=vec3(0.); for(int x=0;x<3;x++) for(int y=0;y<3;y++) s+=texture2D(m,(q+(vec2(float(x),float(y))-1.)*b*.3)/px).rgb; gl_FragColor=vec4(s/9.,1.); }` })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { U, s, tex: null }; })(), cp = [0, 1, 2].map(() => new THREE.Vector3());
function censor(w0, h0, r) {
  if (!S.censor || P?.boost || boomAt >= 0) return; bendPt(cp[0].set(0, 0, 0), t1.set(0, -1, 0)); cp[0].applyMatrix4(body.matrixWorld); t1.transformDirection(body.matrixWorld); t2.subVectors(cam.position, cp[0]); if (t2.dot(t1) / t2.length() < .06) return; t2.normalize(); vv.crossVectors(t1, t2); if (vv.lengthSq() < 1e-6) vv.set(1, 0, 0); vv.normalize(); nn.crossVectors(t1, vv); cp[1].copy(cp[0]).addScaledVector(vv, R); cp[2].copy(cp[0]).addScaledVector(nn, R);
  const v = w0 ? new THREE.Vector2(w0, h0) : renderer.getDrawingBufferSize(new THREE.Vector2()), slot = w0 ? 'small' : 'tex'; for (const p of cp) { p.project(cam); if (r) { p.x = (r[0] + (p.x * .5 + .5) * r[2]) / VW * v.x; p.y = (1 - (r[1] + (.5 - p.y * .5) * r[3]) / VH) * v.y; } else { p.x = (p.x * .5 + .5) * v.x; p.y = (p.y * .5 + .5) * v.y; } } if (cp[0].z > 1) return; const a = cp[1].x - cp[0].x, b = cp[2].x - cp[0].x, c = cp[1].y - cp[0].y, d = cp[2].y - cp[0].y, q = a * d - b * c; if (Math.abs(q) < 4) return;
  let ct = cen[slot]; if (!ct || ct.image.width !== v.x || ct.image.height !== v.y) { ct?.dispose(); ct = cen[slot] = new THREE.FramebufferTexture(v.x, v.y); ct.minFilter = ct.magFilter = THREE.LinearFilter; } renderer.copyFramebufferToTexture(ct); const U = cen.U; U.m.value = ct; U.px.value.copy(v); U.c.value.set(cp[0].x, cp[0].y); U.i.value.set(d / q, -b / q, -c / q, a / q); U.b.value = Math.max(5, Math.max(Math.hypot(a, c), Math.hypot(b, d)) / 5.5); if (r) renderer.setViewport(0, 0, VW, VH); renderer.autoClear = false; renderer.render(cen.s, gFlat); renderer.autoClear = true;
}
