// What a camera can't see is not drawn: parts behind a closed wall, and small ones that would not fill a dot of the picture. Decided anew for every picture and every camera, also the mirrored one in the water
const items = [], P = { x: 0, y: 0, z: 0, dot: 0, small: false }, all = o => { const l = []; o.traverse(q => { if (q.isMesh && ![].concat(q.material).some(m => m.transparent || m.isShaderMaterial)) l.push(q); }); return l; };      // glow, gas and flames stay: they reach beyond the part they hang on
// o: a part, or a group of them. gone(p) says whether it can be left out. p: where the camera is, seen from the middle of o (x, y, z in metres along its own axes, which must not be stretched), p.dot: how large a metre next to o is in the picture, in dots
// The test for layers is asked for every mesh in every picture, and the visible flag is left to those who show and hide parts for reasons of their own
export function unseen(o, gone, meshes = all(o)) { const it = { o, gone, off: false }; items.push(it); for (const m of meshes) { const was = m.layers.test; m.layers.test = function (l) { return !it.off && was.call(this, l); }; } return it; }
// before the scene is drawn. high: height of the picture in dots
export function lookOut(cam, high) {
  const c = cam.matrixWorld.elements, f = high / 2 * cam.projectionMatrix.elements[5];
  for (const it of items) { const e = it.o.matrixWorld.elements, x = c[12] - e[12], y = c[13] - e[13], z = c[14] - e[14]; P.x = x * e[0] + y * e[1] + z * e[2]; P.y = x * e[4] + y * e[5] + z * e[6]; P.z = x * e[8] + y * e[9] + z * e[10]; P.dot = f / Math.max(.1, Math.hypot(x, y, z)); it.off = !!it.gone(P); }
}
