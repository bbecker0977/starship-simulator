// The test fire of one Raptor at McGregor: its panel, the labels of its X-ray, and what is heard of it. The engine is raptor3.js, the site puts it into world.test.engine and moves it on
import * as THREE from 'three';
import { PAD } from '../earth.js';
import { fixed } from '../world.js';
import { createEnginePanel } from '../enginepanel.js';
import { S, $, cam, world, fly, sim, fall, renderer, scene, state, P, fireLight, msg, lerp, setScene, refresh } from '../app.js';
export { testHere, testOn, testFire, testStep, testPanel, testSound };

const desk = createEnginePanel($('engP'), $('engL')), box = { x: 0, y: 0, w: 1, h: 1 }, at = new THREE.Vector3(), c = new THREE.Vector3(); let shown = null, xr = false;
const testHere = () => S.scene === 'mcgregor' && fly < 0 && !sim && !fall;
// the engine on the stand, or null anywhere else
const testOn = () => testHere() && world.test?.engine || null, testFire = on => { const e = testOn(); if (e) on ? e.fire() : e.stop(); };
// The site is only fetched and built when somebody goes there for the first time; the picture stays dark until then. Every frame: the engine runs on, shakes the camera and lights up the trench
let coming = null, here = false, turn = null;
function testStep(dt) {
  const on = testHere() && !!P?.away; if (on !== here) { here = on; world.puffs.clear(); fireLight.distance = 90; if (!on) world.test?.engine.rest(); } if (!on) return;
  const T = world.test; if (!T) { state.dipT = .5; coming ??= import('../mcgregor.js').then(m => m.createMcGregor({ U: world.U, fixed })).then(t => { t.group.visible = false; scene.add(t.group); world.test = t; }).catch(e => { console.error(e); coming = null; if (!testHere()) return; /* somebody has gone elsewhere meanwhile */ setScene('pad'); msg('The test site could not be loaded. Choose it again under Scenes to retry.'); }); return; }
  if (turn !== PAD.turn) { turn = PAD.turn; T.place(PAD.gy - P.alt); } const e = T.engine; e.update(dt); T.look(); const k = e.state.level; P.sh = Math.max(P.sh || 0, k * lerp(.9, .1, Math.min(1, cam.position.length() / 300)));
  e.group.getWorldPosition(at); fireLight.position.set(at.x, at.y - T.HIT * .55, at.z); fireLight.color.setHex(0xff9c5c); fireLight.distance = 42; /* it shines through walls and ground, so not far */ fireLight.intensity = k * (300 + 35 * Math.sin(e.state.t * 43) + 25 * Math.sin(e.state.t * 71));
}
function testPanel() { const e = testOn(); if (e !== shown) { if (shown?.state.on) shown.stop(); if (shown) shown.xray = false; desk.show(shown = e); } if (xr !== !!e?.xray) { xr = !!e?.xray; refresh(); /* the see-through buttons of the menus stand for this X-ray here */ } if (!e) return; const r = renderer.domElement.getBoundingClientRect(); box.x = r.left; box.y = r.top; box.w = r.width; box.h = r.height; desk.step(cam, box); }
// for soundStep(): one engine in place of the ship's six. The bang of the clip falls on the moment the main chamber lights
function testSound(e, air) { const s = e.state, p = e.group.localToWorld(at.set(0, 0, 0)), d = p.distanceTo(cam.position); c.copy(p).project(cam); return { n: s.on && s.level > .02 ? 1 : 0, eta: s.on && s.t < 1 ? (1 - s.t) / e.rate : Infinity, of: 6, k: s.level, d, x: c.x * (c.z > 1 ? -1 : 1), air, gen: 3 }; }
