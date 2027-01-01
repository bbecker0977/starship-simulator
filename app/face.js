// Eyes and mouth
import * as THREE from 'three';
import { P, clamp, lerp, rad, smooth, S, v1, cam, body, BEND, bendPt, R, H, radius, at, lastSeen, tongueSeen, teach, brain, boomAt, t1, t2 } from '../app.js';
export { eyeP, mouthP, cheeks, blush, blushStep, onNose, NOSECAM, layout, T, E, V, toonEye, toonMouth, drawReal };

// ---------- eyes and optional real mouth: small canvases wrapped on the hull
function patch(W, Hh, wm, hm) {
  const c = document.createElement('canvas'), t = document.createElement('canvas'); c.width = t.width = W; c.height = t.height = Hh; const tex = new THREE.CanvasTexture(c); tex.anisotropy = 16;                          // stored as plain numbers and turned into light in the shader: the browser needs a hundred times longer to upload a canvas marked sRGB
  const g = new THREE.PlaneGeometry(1, 1, 24, 24), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false })); m.renderOrder = 5; m.frustumCulled = false; body.add(m); m.material.onBeforeCompile = function (s) { Object.assign(s.uniforms, BEND); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb/12.92, pow((diffuseColor.rgb+.055)/1.055, vec3(2.4)), step(.04045, diffuseColor.rgb));'); };
  const uv = g.attributes.uv, ps = g.attributes.position;
  return { x: c.getContext('2d'), t: t.getContext('2d'), tc: t, W, H: Hh, m, tex, set(a, z, w = wm, h = hm, flip = 1) { for (let i = 0; i < ps.count; i++) { const zz = Math.min(H - .03, z + (uv.getY(i) - .5) * h * flip), r = radius(zz); ps.setXYZ(i, ...at(a + (uv.getX(i) - .5) * flip * w / Math.max(r, .9), zz, flip < 0 || w !== wm ? .13 : .1).toArray()); } ps.needsUpdate = true; } };
}
const eyeP = { '-1': patch(640, 480, 4, 3), 1: patch(640, 480, 4, 3) }, mouthP = patch(1600, 1344, 10, 8.4), cheeks = { '-1': patch(384, 224, 2.7, 1.6), 1: patch(384, 224, 2.7, 1.6) };   // 160 px per metre
// anime blush: a soft pink patch with a few slanted strokes, on the cheeks between the eyes and the mouth
for (const s of [-1, 1]) { const { x: g, W, H: h, tex, m } = cheeks[s], q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(255,92,120,.80)'); q.addColorStop(.55, 'rgba(255,92,120,.50)'); q.addColorStop(1, 'rgba(255,92,120,0)'); g.save(); g.translate(W / 2, h / 2); g.scale(W * .5, h * .5); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); g.lineCap = 'round'; g.lineWidth = 13; g.strokeStyle = 'rgba(214,30,72,.95)'; for (let i = -1.5; i < 2; i++) { const x = W / 2 + i * 54; g.beginPath(); g.moveTo(x + 17, h / 2 - 34); g.lineTo(x - 17, h / 2 + 34); g.stroke(); } tex.needsUpdate = true; m.renderOrder = 6; m.visible = false; }
// is any of the open end of the skirt inside the picture? c = its middle, d = the way it faces
const skU = new THREE.Vector3(), skV = new THREE.Vector3(), skP = new THREE.Vector3(); function skirtSeen(c, d) { skU.set(d.y, d.z, d.x).cross(d).normalize(); skV.crossVectors(d, skU); for (let r = 0; r <= 4; r++) for (let i = 0; i < (r ? 16 : 1); i++) { const a = i / 16 * Math.PI * 2, q = r / 4 * R; skP.copy(c).addScaledVector(skU, Math.cos(a) * q).addScaledVector(skV, Math.sin(a) * q).project(cam); if (skP.z < 1 && Math.abs(skP.x) < 1 && Math.abs(skP.y) < 1) return true; } return false; }
let blush = 0; function blushStep(dt) { let want = 0; if (S.vt && S.censor && !P?.boost && boomAt < 0) { bendPt(t1.set(0, 0, 0), t2.set(0, -1, 0)); t1.applyMatrix4(body.matrixWorld); t2.transformDirection(body.matrixWorld); v1.subVectors(cam.position, t1).normalize(); want = smooth(v1.dot(t2), .05, .3); if (want > 0 && !skirtSeen(t1, t2)) want = 0; } blush = lerp(blush, want, 1 - Math.exp(-dt * (want > blush ? 3.5 : .9))); for (const s of [-1, 1]) { cheeks[s].m.visible = blush > .02 && eyeP[1].m.visible; cheeks[s].m.material.opacity = blush; } }
const onNose = () => S.vt && S.face === 'nose', NOSECAM = { a: Math.PI, e: 1.33, h: 13.5, y: 49, z: -2.2 };
function layout() {
  // on the nose: seen from straight ahead of the ship the steel side is up, so the eyes sit there (turned over, and swapped to stay a mirror image) and the mouth sits on the tiles below
  if (onNose()) { for (const s of [-1, 1]) eyeP[s].set(-s * rad(35) * S.gap, 48.75 + S.eyeY * 1.5, 3.5, 4.3, -1); mouthP.set(Math.PI, 46.31 + S.mouthY * 1.5, 7.2, 10.08); for (const s of [-1, 1]) cheeks[s].set(-s * rad(98) * S.gap, 47.9 + (S.eyeY + S.mouthY) * .75, 2.2 * S.size, 1.5 * S.size, -1); return; }
  for (const s of [-1, 1]) eyeP[s].set(s * rad(31) * S.gap, 41.2 + S.eyeY * 3); mouthP.set(0, 34.5 + S.mouthY * 3);
  for (const s of [-1, 1]) cheeks[s].set(s * rad(38) * S.gap, 41.2 - 1.75 * S.size + (S.eyeY * .7 + S.mouthY * .3) * 3, 2.7 * S.size, 1.6 * S.size); }
layout();

const T = { talk: 0, yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, jaw: 0, blinkL: 0, blinkR: 0, browL: 0, browR: 0, gx: 0, gy: 0 }, E = { ...T }, V = Object.fromEntries(Object.keys(T).map(k => [k, 0]));
function toonEye(p, s) {
  const { x: g, W, H: h } = p, k = S.size, bl = clamp(s < 0 ? E.blinkL : E.blinkR, 0, 1), id = [k, bl.toFixed(2), (E.gx * 60).toFixed(0), (E.gy * 60).toFixed(0)].join(); if (p.drawn === id) return; p.drawn = id; const rx = 140 * k, ry = 158 * k; g.clearRect(0, 0, W, h); g.save(); g.translate(W / 2, h / 2);
  const o = () => { g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); }; o(); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip(); const px = E.gx * 60 * k - s * 16, py = -E.gy * 60 * k;
  g.fillStyle = '#12151b'; g.beginPath(); g.ellipse(px, py, 70 * k, 80 * k, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(px + 24 * k, py - 30 * k, 21 * k, 0, 7); g.fill();
  const y = -ry + 2 * ry * bl * .97; g.fillStyle = '#8d9299'; g.fillRect(-rx, -ry, rx * 2, y + ry); g.fillStyle = '#12151b'; g.fillRect(-rx, y - 6, rx * 2, 12); g.restore(); o(); g.lineWidth = 14; g.strokeStyle = '#12151b'; g.stroke(); g.restore(); p.tex.needsUpdate = true;
}
const EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], EYE_L = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
function toonMouth(p) { const { x: g, W, H: h } = p, k = S.size, o = clamp(Math.max(E.jaw, E.talk), 0, 1), w = 250 * k * (1 - .25 * o), d = (14 + 170 * o) * k, id = 'm' + k + o.toFixed(2); if (p.drawn === id) return; p.drawn = id; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, h); g.save(); g.translate(W / 2, MY); g.beginPath(); g.moveTo(-w, -10); g.quadraticCurveTo(0, 34 * k, w, -10); g.quadraticCurveTo(w * .8, d * 1.6, 0, d * 1.5 + 30 * k); g.quadraticCurveTo(-w * .8, d * 1.6, -w, -10); g.fillStyle = '#050506'; g.fill(); g.lineWidth = 17; g.strokeStyle = '#4b4d52'; g.stroke(); g.clip(); if (o > .12) { g.fillStyle = '#7d3b40'; g.beginPath(); g.ellipse(0, d * 1.45 + 24 * k, w * .52, d * .62, 0, 0, 7); g.fill(); g.fillStyle = '#b9bcc0'; g.fillRect(-w * .72, -20, w * 1.44, 26 * k + 26 * o * k); } g.restore(); p.tex.needsUpdate = true; }
const MY = 346;                                             // how far down its canvas the mouth sits. The room below is for a tongue
const LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
// Cut one feature out of the exact camera frame its landmarks came from, following its real outline.
function cutout(p, bmp, pts, c, roll, sx, s, X, Y, grow, feather, more) {
  const co = Math.cos(-roll), si = Math.sin(-roll), { x: g, t, tc, W, H: h } = p; p.drawn = '';
  const ring = pts => { const q = pts.map(([a, b]) => { const dx = a - c[0], dy = b - c[1]; return [-(dx * co - dy * si) * sx, (dx * si + dy * co) * s]; }), n = q.length;
  let area = 0; q.forEach((a, i) => { const b = q[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }); const sg = Math.sign(area) || 1;
  const e = q.map((a, i) => { const u = q[(i + n - 1) % n], v = q[(i + 1) % n], dx = v[0] - u[0], dy = v[1] - u[1], l = Math.hypot(dx, dy) || 1; return [a[0] + dy / l * grow * sg, a[1] - dx / l * grow * sg]; });
  return sg > 0 ? e : e.reverse(); }, rings = more ? [ring(pts), ring(more)] : [ring(pts)];                        // same direction round, so where the two overlap they add up instead of cancelling out
  const path = k => { k.beginPath(); for (const e of rings) for (let i = 0, n = e.length; i <= n; i++) { const a = e[i % n], b = e[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? k.quadraticCurveTo(a[0], a[1], m[0], m[1]) : k.moveTo(m[0], m[1]); } };
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, h); g.save(); g.translate(X, Y); g.filter = 'blur(9px)'; g.fillStyle = 'rgba(8,9,12,.75)'; path(g); g.fill(); g.lineWidth = 9; g.strokeStyle = 'rgba(8,9,12,.6)'; g.stroke(); g.restore();   // soft contact shadow seats it in the steel
  t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.filter = 'none'; t.clearRect(0, 0, W, h); t.translate(X, Y); t.filter = `blur(${feather}px)`; t.fillStyle = '#000'; path(t); t.fill();
  t.globalCompositeOperation = 'source-in'; t.filter = p === mouthP && onNose() ? `saturate(${.45 * (1 - S.tone)}) contrast(1.15) brightness(.42)` : `saturate(${1 - S.tone}) contrast(1.08) brightness(1.08)`; t.imageSmoothingQuality = 'high'; t.scale(-sx, s); t.rotate(-roll); t.translate(-c[0], -c[1]); t.drawImage(bmp, 0, 0); g.drawImage(tc, 0, 0); p.tex.needsUpdate = true;
}
// The outline of a tongue that is out, in camera pixels, so the mouth cutout can include it. The shape comes from the picture. Once the tongue has been taught, being recognised makes it
// quicker, but it is not needed. It has to be there for a few pictures in a row. When the edges can't be made out the cutout stays as it was
let lickS = null, lickN = 0, lickT = -1e9; function tongueOut(f, c, roll, span) {
  const t = f.tg?.lick, now = lastSeen, taught = brain && !teach, sure = taught && tongueSeen, yes = !!t && (sure || t[1] - t[3] > .065 && t[4] > .6); lickN = yes ? Math.min(6, lickN + 1) : Math.max(0, lickN - 2); const w = yes && (lickS || lickN >= (sure ? 2 : 3)) ? t : null;
  if (w) { if (!lickS || now - lickT > 250) lickS = structuredClone(w); else { const k = .55; lickS[0] = w[0]; lickS[1] = lerp(lickS[1], w[1], w[1] > lickS[1] ? .8 : k); lickS[2] = lickS[2].map((e, i) => [lerp(e[0], w[2][i][0], k), lerp(e[1], w[2][i][1], k)]); } lickT = now; } else if (now - lickT > 130) lickS = null;
  if (!lickS) return null; const [v0, v1, E] = lickS, co = Math.cos(roll), si = Math.sin(roll), at = (u, v) => [c[0] + (u * co - v * si) * span, c[1] + (u * si + v * co) * span], V = i => v0 + (v1 - v0) * i / 9; return [...E.map((e, i) => at(e[0], V(i))), ...E.map((e, i) => at(e[1], V(i))).reverse()];
}
function drawReal(f) {
  const { bmp, lm } = f, W = bmp.width, h = bmp.height, P = i => [lm[i].x * W, lm[i].y * h], a = lm[33], b = lm[263];
  const roll = Math.atan2((b.y - a.y) * h, (b.x - a.x) * W), span = Math.hypot((b.x - a.x) * W, (b.y - a.y) * h, (b.z - a.z) * W), fs = clamp(span / Math.max(1, Math.hypot((b.x - a.x) * W, (b.y - a.y) * h)), 1, 1.35);
  if (S.eyes === 'real') for (const [ids, i, o, side] of [[EYE_R, 133, 33, 1], [EYE_L, 362, 263, -1]]) { const p = eyeP[side], u = P(i), v = P(o), s = 345 * S.size / (.335 * span); cutout(p, bmp, ids.map(P), [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], roll, s * fs, s, p.W / 2, p.H / 2, 6 + S.cut * 70, 2.5 + S.cut * 14); }
  if (S.mouth === 'real' || onNose()) { const s = 520 * S.size / (.56 * span), c = P(13); cutout(mouthP, bmp, LIPS.map(P), c, roll, s * fs, s, mouthP.W / 2, MY, 5 + S.cut * 60, 3 + S.cut * 14, tongueOut(f, c, roll, span)); }
}
