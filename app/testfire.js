// The test fire of one Raptor at McGregor: its panel, the labels of its X-ray, and what is heard of it. The engine is raptor3.js, the site puts it into world.test.engine and moves it on
import * as THREE from 'three';
import { createEnginePanel } from '../enginepanel.js';
import { S, $, cam, world, fly, sim, fall, renderer } from '../app.js';
export { testOn, testPanel, testSound };

const desk = createEnginePanel($('engP'), $('engL')), box = { x: 0, y: 0, w: 1, h: 1 }, at = new THREE.Vector3(), c = new THREE.Vector3(); let shown = null;
// the engine on the stand, or null anywhere else
const testOn = () => S.scene === 'mcgregor' && fly < 0 && !sim && !fall && world.test?.engine || null;
function testPanel() { const e = testOn(); if (e !== shown) { if (shown?.state.on) shown.stop(); if (shown) shown.xray = false; desk.show(shown = e); } if (!e) return; const r = renderer.domElement.getBoundingClientRect(); box.x = r.left; box.y = r.top; box.w = r.width; box.h = r.height; desk.step(cam, box); }
// for soundStep(): one engine in place of the ship's six. The bang of the clip falls on the moment the main chamber lights
function testSound(e, air) { const s = e.state, p = e.group.localToWorld(at.set(0, 0, 0)), d = p.distanceTo(cam.position); c.copy(p).project(cam); return { n: s.on && s.level > .02 ? 1 : 0, eta: s.on && s.t < 1 ? (1 - s.t) / e.rate : Infinity, of: 6, k: s.level, d, x: c.x * (c.z > 1 ? -1 : 1), air, gen: 3 }; }
