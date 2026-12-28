// Face tracking with the webcam, and teaching it the tongue
import * as THREE from 'three';
import { createLesson, guess, near } from '../tongue.js';
import { fly, anchor, state, $, clamp, lerp, smooth, S, msg, eul, qt, mtx, v1, v2, T, drawReal, deploy, pick0, useCam, idleTab, refresh, redraw } from '../app.js';
export { worker, live, lastSeen, stats, setFace, startTracking, rate, calm, tongueOn, tongueSeen, teach, brain, teachTongue, idle };

// ---------- tracking
let worker = null, camSrc = null, live = null, lastSeen = -1e9, busy = false, stats = { n: 0, ms: 0 };
const camOff = src => { if (src?.srcObject) for (const k of src.srcObject.getTracks()) k.stop(); };
let gen = 0;                                                // goes up with every start and stop, so a start that was overtaken while it waited knows it
let bad = 0, slow = false;                                  // detection errors in a row, and whether the graphics card has already been given up on
function trackerDown(why, src) {
  bad = 0; worker.terminate(); worker = null; state.anchor = null; console.warn('Face tracking failed:', why); if (!slow) { slow = true; startTracking(src); return; }
  slow = false; teach?.cancel(); camOff(src); $('bCam').textContent = 'Use my webcam'; $('bCam').disabled = false; msg('Face tracking stopped working: ' + why + ' Press the button to try again.');
}
const stopTracking = () => { gen++; teach?.cancel(); worker?.terminate(); worker = null; busy = false; state.anchor = null; lastSeen = -1e9; camOff(camSrc); camSrc = null; live?.bmp.close?.(); live = null; $('bCam').textContent = 'Use my webcam'; $('bCam').disabled = false; };
// Without the face it is a plain simulation: no eyes or mouth, nothing bends, the webcam is off, and the flaps, door and engines only do what the flight asks of them
const setFace = v => { if (S.vt === v) return; S.vt = v; if (!v) { stopTracking(); state.shake = 0; S.censor = 0; } msg(v ? 'Idle demo. Webcam video stays on this PC.' : 'Plain simulation: no face, no webcam, no wobble.'); if (S.face === 'nose' && fly < 0) { state.pickAt = pick0(); useCam(null); } redraw(); };
// The tracker's code is fetched with the page, so the webcam still starts if the app's black window has been closed since
let trackerCode = null; const getTracker = () => trackerCode ??= fetch('worker.js').then(r => { if (!r.ok) throw 0; return r.text(); }).then(t => URL.createObjectURL(new Blob([t.replace('@BASE@', new URL('./', document.baseURI).href)], { type: 'text/javascript' }))).catch(() => { trackerCode = null; throw Error('the app is not running. Close Starship Simulator and open it again.'); });
getTracker().catch(() => {});
async function startTracking(source) {
  $('bCam').disabled = true; let src = null, mine = null; const my = ++gen, late = () => my !== gen;
  try {
    src = source;
    if (!src) { msg('Waiting for camera permission…'); src = document.createElement('video'); src.muted = src.playsInline = true; src.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } } }); if (late()) { camOff(src); return; } await src.play(); }
    if (late()) { camOff(src); return; }
    camSrc = src; let gone = false; src.srcObject?.getVideoTracks()[0]?.addEventListener('ended', () => { gone = true; if (!worker || camSrc !== src) return; teach?.cancel(); worker.terminate(); worker = null; busy = false; state.anchor = null; $('bCam').textContent = 'Use my webcam'; $('bCam').disabled = false; msg('The webcam was disconnected. Plug it in and press the button again.'); });
    msg('Loading face tracker…'); const code = await getTracker(); if (late()) { camOff(src); return; } worker = mine = new Worker(code);
    const used = await new Promise((ok, no) => { worker.onmessage = e => e.data.ready ? ok(e.data.ready) : no(Error(e.data.error)); worker.onerror = e => no(Error(e.message || 'worker failed')); worker.postMessage({ init: 1, cpu: slow }); });
    if (late()) { mine.terminate(); camOff(src); return; }
    bad = 0; worker.onmessage = e => { busy = false; const why = e.data.warn; bad = why ? bad + 1 : 0; onFace(e.data); if (bad > 20) trackerDown(why, src); };
    if (gone) throw Error('the webcam was disconnected.'); busy = false; state.anchor = null;
    const pass = async pic => { busy = true; try { const bmp = await createImageBitmap(pic); if (worker === mine) worker.postMessage({ bmp }, [bmp]); else bmp.close(); } catch { if (worker === mine) busy = false; } };
    const next = () => src.requestVideoFrameCallback ? src.requestVideoFrameCallback(send) : requestAnimationFrame(send), send = async () => { if (worker !== mine) return; if (!busy) await pass(src); next(); }; next();
    // a hidden page gets no video pictures, so while only OBS is watching the camera is read directly
    let reading = false; const tr = src.srcObject?.getVideoTracks()[0]; state.camPump = async () => { if (reading || worker !== mine || !tr || typeof MediaStreamTrackProcessor === 'undefined') return; reading = true; const copy = tr.clone(); try { const rd = new MediaStreamTrackProcessor({ track: copy }).readable.getReader(); while (worker === mine && idleTab) { const { value, done } = await rd.read(); if (done) break; if (!busy) await pass(value); value.close(); } rd.cancel().catch(() => {}); } catch (e) { console.warn('Camera in the background:', e); } copy.stop(); reading = false; };
    msg(`Tracking (${used}). Look straight ahead with a relaxed face and press R.`); $('bCam').textContent = 'Recenter (R)'; $('bCam').disabled = false;
  } catch (e) { if (late()) { mine?.terminate(); camOff(src); return; } console.error(e); camOff(src); worker?.terminate(); worker = null; teach?.cancel(); $('bCam').textContent = 'Use my webcam'; $('bCam').disabled = false; msg({ NotAllowedError: 'Camera access was blocked. Allow it in the address bar, then try again.', NotFoundError: 'No webcam found. Plug one in and try again.', NotReadableError: 'Another app is using the webcam. Close it and try again.' }[e.name] || 'Tracking could not start: ' + e.message); }
}
// eyebrow height above its own eye, measured with head rotation removed so nodding doesn't move the flaps
function browHeight(lm, W, h, brow, a, b, inv) {
  const p = i => new THREE.Vector3(lm[i].x * W, -lm[i].y * h, -lm[i].z * W).applyQuaternion(inv); const e = p(a).add(p(b)).multiplyScalar(.5), w = p(a).distanceTo(p(b));
  return brow.reduce((s, i) => s + p(i).y, 0) / brow.length / w - e.y / w;
}
const POSE = ['yaw', 'pitch', 'roll', 'x', 'y'], rate = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0 }; let poseT = 0, calm = 0, gap0 = 0, tongueT = 0, tongueOn = false, tongueSeen = false, lastPop = 0, teach = null, brain = null; try { brain = JSON.parse(localStorage.starshipTongue3 || 'null'); } catch {}
// Tongue = Starlinks, but only once it has been taught on this face. Two separate checks must agree for a quarter of a second, with the mouth open, so talking or yawning can't set it off.
function tongue(tg, gap, b) {
  if (!tg || !S.vt) return; const now = lastSeen; if (teach) { teach.feed({ f: tg.f, run: tg.run, gap, jaw: b.jawOpen, smile: (b.mouthSmileLeft + b.mouthSmileRight) / 2 }, now); tongueOn = false; return; }
  const p = brain ? guess(brain, tg.f) : 0, seen = brain && gap > .03 && p > (tongueOn ? Math.max(.5, brain.th - .2) : brain.th) && near(tg.f, brain.yes) < near(tg.f, brain.no) * (tongueOn ? 1.1 : .9), yes = seen && S.sat; tongueSeen = !!seen;
  if (!yes) { if (now - tongueT > 120) tongueOn = false; if (!tongueOn) tongueHeld = 0; return; } tongueHeld ||= now; tongueT = now;
  if (now - tongueHeld > 250) { if (!tongueOn || now - lastPop > 420) { deploy(); lastPop = now; } tongueOn = true; }
}
let tongueHeld = 0, raw_ = { gap: 0 };
const lessonBox = (txt, share, mood) => { const e = $('teach'); e.hidden = !txt; if (!txt) return; if ($('teachT').textContent !== txt) $('teachT').textContent = txt; e.dataset.mood = mood; $('teachB').style.width = Math.round(share * 100) + '%'; };
let boxT = 0; const teachTongue = () => {
  if (teach) return teach.cancel(); if (!S.vt) return msg('Switch the face on first (N).'); if (!worker) return msg('Turn the webcam on first, then teach it your tongue.'); clearTimeout(boxT);
  teach = createLesson({ say: lessonBox, end(b, txt, quiet) { teach = null; if (b) { brain = b; try { localStorage.starshipTongue3 = JSON.stringify(b); } catch {} } msg(txt); lessonBox(txt, 1, b ? 'good' : quiet ? 'ask' : 'lost'); boxT = setTimeout(() => lessonBox(''), quiet ? 2500 : 9000); refresh(); } }); lessonBox('Let\'s learn your tongue. Take your time: each step waits for you.', 0, 'ask');
};
function onFace(f) {
  if (!f.lm) { f.bmp?.close?.(); return; }
  live?.bmp.close?.(); live = f; lastSeen = performance.now(); stats.n++; stats.ms = f.ms;
  const b = f.bs, l = f.lm, W = f.bmp.width, h = f.bmp.height; mtx.fromArray(f.m).decompose(v1, qt, v2); eul.setFromQuaternion(qt, 'YXZ'); const inv = qt.clone().invert();
  const raw = { yaw: -eul.y, pitch: eul.x, roll: -eul.z, x: -((l[33].x + l[263].x) / 2 - .5) * 2, y: -((l[33].y + l[263].y) / 2 - .5) * 2, hR: browHeight(l, W, h, [63, 105, 66], 33, 133, inv), hL: browHeight(l, W, h, [293, 334, 296], 263, 362, inv), uR: b.browOuterUpRight - b.browDownRight, uL: b.browOuterUpLeft - b.browDownLeft };
  const P3 = i => new THREE.Vector3(l[i].x * W, l[i].y * h, l[i].z * W), wide3 = P3(33).distanceTo(P3(263)); raw.gap = P3(13).distanceTo(P3(14)) / wide3; raw.run = f.tg?.run ?? 0; raw_ = raw;
  const jump = !anchor || lastSeen - poseT > 500; state.anchor ??= raw; if (jump) calm = lastSeen + 900; const gone = clamp((lastSeen - poseT) / 1000, .008, .2); poseT = lastSeen; for (const k of POSE) { const n = raw[k] - anchor[k]; rate[k] = jump ? 0 : lerp(rate[k], (n - T[k]) / gone, .65); T[k] = n; }
  const wink = b.eyeBlinkRight - b.eyeBlinkLeft, brow = s => clamp((raw['h' + s] - anchor['h' + s]) * 3.2 + (raw['u' + s] - anchor['u' + s]) * .5, -1, 1);
  T.browR = clamp(brow('R') - smooth(wink, .3, .6), -1, 1); T.browL = clamp(brow('L') - smooth(-wink, .3, .6), -1, 1);
  // The door follows the real gap between the lips. A closed or resting mouth (up to about 3 mm) does nothing, speech opens it part way, a wide-open mouth (about 4 cm) opens it fully.
  const gap = Math.max(0, raw.gap - Math.min(anchor.gap, .05)); T.talk = clamp((gap + (gap - gap0) * .5 - .035) / (.40 / S.talk), 0, 1); gap0 = gap;
  tongue(f.tg, raw.gap, b);
  T.jaw = b.jawOpen; T.blinkR = clamp(b.eyeBlinkRight * 1.5 - .15, 0, 1); T.blinkL = clamp(b.eyeBlinkLeft * 1.5 - .15, 0, 1);
  T.gx = (b.eyeLookOutRight - b.eyeLookInRight + b.eyeLookInLeft - b.eyeLookOutLeft) / 2; T.gy = b.eyeLookUpLeft - b.eyeLookDownLeft;
  drawReal(f);
}
function idle(t) {
  if (!S.vt) { for (const k in T) T[k] = 0; return; }
  T.yaw = Math.sin(t * .7) * .3; T.pitch = Math.sin(t * .9 + 1) * .06; T.roll = Math.sin(t * .53) * .08; T.x = Math.sin(t * .4) * .1; T.y = 0; const c = t % 10;
  T.jaw = c > 2 && c < 5.5 ? Math.abs(Math.sin(t * 8) * Math.sin(t * 3.1)) * .7 : 0; T.browR = c > 6 && c < 7.2 ? 1 : c > 8.4 ? 1 : 0; T.browL = c > 7.2 && c < 8.4 ? 1 : c > 8.4 ? 1 : 0; T.talk = Math.min(1, T.jaw * .8); T.blinkL = T.blinkR = t % 3.3 < .13 ? 1 : 0; T.gx = Math.sin(t * .7 + .4) * .7; T.gy = Math.sin(t * .5) * .25;
}
