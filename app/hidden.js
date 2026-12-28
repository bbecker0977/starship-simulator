// Which parts of the ship and the booster are left out of a picture because its camera can't see them (unseen.js)
import * as THREE from 'three';
import { unseen, lookOut } from '../unseen.js';
import { S, scene, body, bay, tiles, TILE, ENG, boomAt, open, popT2, xrayed, world } from '../app.js';

const closed = () => boomAt < 0 && !xrayed && !S.xray, size = new THREE.Vector2(), opaque = o => { const l = []; o.traverse(q => { if (q.isMesh && !q.material.transparent && !q.material.isShaderMaterial) l.push(q); }); return l; };
// the satellites and their rack: only through the slot once its door moves, or while a sneeze has the nose off
unseen(bay, () => closed() && open < .001 && popT2 < 0);
// the ship's engines end inside the skirt: seen from below its rim, or by a camera between them. On top of the booster only a close camera finds them, through the openings of the ring
const onTop = () => { const a = body.matrixWorld.elements, b = world.booster.matrixWorld.elements; return world.booster.visible && Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) < .5; };
unseen(body, p => closed() && Math.hypot(p.x, p.z) > 4.6 && (p.y > .1 || p.dot < 8 && onTop()), ENG.engines.flatMap(e => opaque(e.g)));
// the inside of the booster's 33 bells, seen from below. They swing by up to 15°, so a camera only a little above their mouths may still look into some
unseen(world.booster, p => closed() && p.y > -72 + .3 * Math.hypot(p.x, p.z), world.booster.userData.eng.children.filter(o => o.isInstancedMesh && o.material.side === THREE.BackSide));
// the heat shield: nobody sees the underside of a tile, and once its edge of 5 cm is less than a third of a dot, a flat piece does (tileShape in hull.js)
unseen(body, p => { const up = Math.max(0, Math.min(50, p.y)), far = Math.hypot(p.x, p.y - up, p.z) - 5, near = Math.hypot(p.x, p.y, p.z), r = boomAt >= 0 ? TILE.loose : far > 0 && .05 * p.dot * near / far < .33 ? TILE.far : TILE.near; for (const g of tiles) g.setDrawRange(...r); return false; }, []);
scene.onBeforeRender = (r, s, cam, to) => lookOut(cam, to ? to.height : r.getDrawingBufferSize(size).y);
