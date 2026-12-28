import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Raptor 3 engines and the inside of the ship's aft skirt, after ground-level photos looking up into a V3 ship and SpaceX's Raptor 3 pictures.
// Sizes: sea-level bell about 1.3 m across, vacuum bell about 2.4 m; the rest is scaled from photos.
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), v2 = l => l.map(p => new THREE.Vector2(...p));
const flat = l => mergeGeometries(l.map(g => { const k = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(k.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') k.deleteAttribute(n); return k; }));
const lathe = (p, n = 72) => new THREE.LatheGeometry(v2(p), n), ring = (R, r, y, n = 72) => new THREE.TorusGeometry(R, r, 10, n).rotateX(Math.PI / 2).translate(0, y, 0);
const tube = (a, b, r, n = 12) => { const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize())); const m = a.clone().add(b).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
const pipe = (pts, r, n = 28) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .35), n, r, 12, false);
const box = (w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
// smooth curve through the measured outline of a bell
const curve = (pts, n) => new THREE.SplineCurve(v2(pts)).getPoints(n).map(p => [p.x, p.y]);

function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }
// inside of a bell: hundreds of fine cooling channels running from throat to lip, faint heat bands. v = 0 at the lip
const channels = tint => canvas(2048, 512, (g, w, h) => { const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, tint[0]); q.addColorStop(.35, tint[1]); q.addColorStop(.8, tint[2]); q.addColorStop(1, '#2a2524'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,.20)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x + 4, 0, 2, h); } for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${i % 2 ? '20,14,12' : '255,240,220'},.035)`; g.fillRect(0, (i * 197) % h, w, 2 + i % 7); } });
const soot = canvas(512, 512, (g, w, h) => { g.fillStyle = '#c9c9cb'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(40,38,40,.06)'; g.fillRect((i * 89) % w, (i * 53) % h, 1 + i % 3, 20 + (i * 7) % 110); } });

export function buildEngines({ part, std, R }) {
  const m = {
    inS: new THREE.MeshStandardMaterial({ map: channels(['#d8d5d0', '#b9b1a8', '#7d7068']), metalness: .85, roughness: .34, side: THREE.BackSide, emissive: 0x3a3634, emissiveIntensity: .5 }),
    inV: new THREE.MeshStandardMaterial({ map: channels(['#eceae6', '#d3cfc9', '#8f857c']), metalness: .8, roughness: .3, side: THREE.BackSide, emissive: 0x45413e, emissiveIntensity: .55 }),
    outS: std(0x3b3c40, .9, .42, { map: soot }), outV: std(0xa9a8a8, .95, .36, { map: soot }), hoop: std(0x8f8f92, 1, .34), head: std(0x54565b, .95, .36), pipe: std(0x9a9ca1, 1, .3), dark: std(0x17181b, .5, .6), throat: std(0x050506, 0, 1, { side: THREE.DoubleSide }), wall: std(0x4b4e53, .8, .5, { side: THREE.BackSide, emissive: 0x15161a }), rib: std(0x7b7f86, .9, .42, { emissive: 0x101114 }), dome: std(0x5d6066, .85, .45, { side: THREE.DoubleSide, emissive: 0x0e0f12 }), wire: std(0x101114, 0, .8), box: std(0xc6c8ca, .3, .5), copper: std(0x9b6a45, 1, .4)
  };
  const label = n => { const t = canvas(256, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(240,240,240,.92)'; g.font = '700 74px "Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2); }); return std(0xffffff, 0, .6, { map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); };
  const build = (geo, g) => { for (const k in geo) { const o = new THREE.Mesh(flat(geo[k]), m[k]); o.userData.still = true; g.add(o); } return g; };

  // one Raptor 3. y = 0 at the bell's lip. The clean outside is the point of this version: smooth castings, two turbopumps, a handful of large pipes
  function raptor(v, n) {
    const g = new THREE.Group(), b = {}, p = (k, ...x) => (b[k] ??= []).push(...x);
    // [radius, height] from lip to throat, then the combustion chamber
    const bell = v ? curve([[1.2, 0], [1.175, .25], [1.09, .72], [.95, 1.22], [.76, 1.72], [.53, 2.16], [.30, 2.5], [.165, 2.68]], 40) : curve([[.65, 0], [.625, .2], [.555, .5], [.45, .82], [.315, 1.1], [.20, 1.28], [.135, 1.36]], 32);
    const [rt, yt] = bell[bell.length - 1], t = v ? .035 : .05, ch = [[rt, yt], [rt + .01, yt + .06], [rt + .07, yt + .17], [rt + .095, yt + .3], [rt + .095, yt + .62]];
    p(v ? 'inV' : 'inS', lathe(bell)); p('throat', new THREE.CircleGeometry(rt + .09, 32).rotateX(Math.PI / 2).translate(0, yt + .5, 0), lathe([[rt, yt], [rt + .08, yt + .2], [rt + .09, yt + .5]], 32));
    p(v ? 'outV' : 'outS', lathe(bell.map(([r, y]) => [r + t, y])), lathe(ch.map(([r, y]) => [r + .05, y]), 48)); p('hoop', ring(bell[0][0] + t * .5, t * .85, .02, 96));
    if (v) {                                                     // vacuum bell: light steel, stiffening hoops and eight long welds, a thick coolant ring where the extension joins
      for (const y of [.42, .8, 1.16, 1.5, 1.8]) { const i = bell.findIndex(q => q[1] >= y), r = bell[i][0]; p('hoop', lathe([[r + t, y - .03], [r + t + .055, y - .03], [r + t + .045, y + .03], [r + t - .01, y + .03]], 96)); }
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, c = bell.filter((_, i) => i % 5 === 0).map(([r, y]) => [Math.sin(a) * (r + t + .008), y, Math.cos(a) * (r + t + .008)]); p('hoop', pipe(c, .014, 30)); }
      const i = bell.findIndex(q => q[1] >= 2.12); p('pipe', ring(bell[i][0] + .09, .085, 2.12)); for (let k = 0; k < 24; k++) { const a = k / 24 * 6.2832, r = bell[i][0] + .06; p('hoop', box(.05, .16, .05, Math.sin(a) * r, 2.0, Math.cos(a) * r, a)); }
    } else { p('pipe', ring(.665, .045, .1), ring(.33, .06, 1.12)); for (const a of [.5, 2.6, 4.7]) p('pipe', pipe([[Math.sin(a) * .70, .1, Math.cos(a) * .70], [Math.sin(a) * .68, .45, Math.cos(a) * .68], [Math.sin(a) * .50, .92, Math.cos(a) * .50], [Math.sin(a) * .33, 1.32, Math.cos(a) * .33]], .032)); }
    const y0 = yt + .62, r0 = rt + .145;                       // injector head, dome, gimbal block
    p('head', lathe([[r0, y0 - .06], [r0 + .09, y0], [r0 + .10, y0 + .16], [r0 + .03, y0 + .27], [r0 - .04, y0 + .42], [.11, y0 + .52], [.11, y0 + .72], [0, y0 + .72]], 40), ring(r0 + .07, .03, y0 + .02, 40)); for (let k = 0; k < 20; k++) { const a = k / 20 * 6.2832; p('hoop', new THREE.CylinderGeometry(.014, .014, .05, 6).translate(Math.sin(a) * (r0 + .105), y0 + .19, Math.cos(a) * (r0 + .105))); }
    // oxygen turbopump on top of the line to the injector, methane pump standing beside the chamber
    const px = r0 + .27; p('head', lathe([[0, y0 - .62], [.10, y0 - .60], [.13, y0 - .48], [.12, y0 - .30], [.17, y0 - .22], [.17, y0 - .02], [.13, y0 + .06], [.13, y0 + .26], [.16, y0 + .32], [.15, y0 + .5], [.07, y0 + .56], [0, y0 + .56]], 28).translate(px, 0, 0));
    p('head', lathe([[0, y0 - .28], [.13, y0 - .26], [.19, y0 - .14], [.19, y0 + .10], [.14, y0 + .18], [.14, y0 + .40], [.19, y0 + .46], [.18, y0 + .62], [.08, y0 + .68], [0, y0 + .68]], 28).translate(-px + .02, 0, .05)); for (const [x, y, r] of [[px, y0 - .1, .175], [px, y0 + .4, .165], [-px + .02, y0, .195], [-px + .02, y0 + .52, .195]]) p('hoop', ring(r, .02, y, 28).translate(x, 0, x < 0 ? .05 : 0));
    p('pipe', pipe([[px, y0 + .5, 0], [px + .02, y0 + .78, .02], [px * .5, y0 + .92, .06], [.06, y0 + .8, .05]], .075), pipe([[-px, y0 - .24, .05], [-px - .02, y0 - .5, .08], [-px * .7, yt - .05, .16], [-.10, yt - .12, r0 + .02]], .06), pipe([[px, y0 - .58, 0], [px - .02, y0 - .85, .06], [px * .55, yt - .16, .2]], .05), pipe([[-px, y0 + .64, .05], [-px, y0 + 1, .05], [-px - .05, y0 + 1.5, .02]], .085), pipe([[px + .05, y0 + .1, .12], [px + .1, y0 + .5, .26], [px + .05, y0 + 1, .24], [px, y0 + 1.5, .2]], .075));
    p('copper', pipe([[r0 + .1, y0 + .1, .1], [.1, y0 + .14, r0 + .24], [-r0 - .08, y0 + .1, .16]], .022)); p('wire', pipe([[.05, y0 + .5, -.2], [.12, y0 + .2, -r0 - .14], [.02, yt + .1, -r0 - .12], [0, yt - .1, -r0 - .1]], .018)); p('dark', box(.22, .3, .12, .1, y0 - .1, -r0 - .16), box(.16, .16, .1, -.14, y0 + .1, -r0 - .14));
    build(b, g); const lab = new THREE.Mesh(new THREE.CylinderGeometry(v ? .96 : .53, v ? 1.13 : .625, v ? .34 : .24, 12, 1, true, -.26, .52), label(v ? 'V' + n : 'S' + n)); lab.position.y = v ? .98 : .46; lab.scale.setScalar(1.03); lab.scale.y = 1; g.add(lab); g.userData.top = y0 + .72; return g;
  }

  const engines = [];
  for (let i = 0; i < 6; i++) {
    const v = i % 2, a = i * Math.PI / 3, r = v ? 2.98 : .98, g = raptor(v, v ? (i >> 1) + 1 : (i >> 1) + 1); g.position.set(Math.sin(a) * r, v ? .06 : .55, Math.cos(a) * r); g.rotation.y = a + (v ? Math.PI / 2 : .5); const holder = new THREE.Group(); holder.position.copy(g.position); g.position.set(0, 0, 0); holder.add(g); part(holder, 2); engines.push({ g: holder, v });
  }
  // ---------- inside the skirt: ribbed wall, ring frames, the domed bottom of the oxygen tank with its thrust ring, feed lines, struts and avionics boxes
  const g = new THREE.Group(), b = {}, p = (k, ...x) => (b[k] ??= []).push(...x), Ri = R - .055, P = (a, r, y) => V(Math.sin(a) * r, y, Math.cos(a) * r), N = 84;
  p('wall', new THREE.CylinderGeometry(Ri, Ri, 4.5, 120, 1, true).translate(0, 2.27, 0)); p('rib', new THREE.CylinderGeometry(R + .004, R + .004, .05, 120, 1, true).translate(0, .025, 0));
  for (let i = 0; i < N; i++) { const a = (i + .5) / N * 6.2832; p('rib', box(.085, 4.3, .10, Math.sin(a) * (Ri - .05), 2.25, Math.cos(a) * (Ri - .05), a), box(.15, 4.3, .02, Math.sin(a) * (Ri - .012), 2.25, Math.cos(a) * (Ri - .012), a)); }
  for (const [y, w, h] of [[.07, .16, .1], [1.55, .22, .06], [3.05, .22, .06]]) p('rib', lathe([[Ri, y - h], [Ri - w, y - h], [Ri - w, y + h], [Ri, y + h]], 120)); 
  // oxygen tank dome bulging down into the skirt; outside it a flat closeout
  const dome = []; for (let i = 0; i <= 26; i++) { const s = i / 26, r = lerp(Ri, 1.75, s); dome.push([r, 3.62 + 1.25 * Math.sqrt(Math.max(0, (r / Ri) ** 2))]); } p('dome', lathe(dome, 96)); p('dome', lathe([[1.75, 4.1], [1.75, 3.74], [1.45, 3.66], [0, 3.66]], 64)); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; p('rib', box(.05, .4, .5, Math.sin(a) * 2.0, 4.02, Math.cos(a) * 2.0, a)); } p('hoop', ring(1.76, .05, 3.74), ring(2.9, .025, 4.42), ring(3.7, .025, 4.64));
  // propellant ring mains with a drop to each engine
  p('pipe', ring(1.95, .15, 3.45), ring(2.55, .11, 3.72)); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, v = i % 2, c = P(a, v ? 2.98 : .98, 0), q = s => { const d = P(a + Math.PI / 2, s, 0); return d; }, top = v ? 3.55 : 3.2;
    for (const s of [-1, 1]) { const e = c.clone().add(q(s * .3)); p('pipe', pipe([[e.x, top - .25, e.z], [e.x, top + .05, e.z], [...P(a + s * .16, v ? 2.6 : 1.5, top + .26).toArray()], [...P(a + s * .2, s > 0 ? 1.95 : 2.55, s > 0 ? 3.45 : 3.72).toArray()]], s > 0 ? .095 : .08)); }
    if (v) { for (const s of [-1, 1]) for (const [y1, y2, sp] of [[2.05, 1.55, .34], [2.6, 3.05, .24]]) { const w = P(a + s * sp, Ri - .1, y2), e = P(a + s * .10, 3.1, y1).add(P(a, .12, 0)); p('rib', tube(e, w, .045)); p('dark', new THREE.SphereGeometry(.075, 10, 8).translate(w.x, w.y, w.z)); } const w1 = P(a, 3.05, 3.3); p('head', tube(w1, P(a, 3.05, 4.4), .16)); }
    else { const c2 = P(a, .98, 3.1); p('head', tube(c2, P(a, 1.05, 3.7), .15)); for (const s of [-1, 1]) p('hoop', tube(P(a, .98, 2.05).add(q(s * .22)), P(a + s * .55, 1.7, 3.6), .042), tube(P(a, .98, 2.05).add(q(s * .22)).lerp(P(a + s * .55, 1.7, 3.6), .45), P(a + s * .55, 1.7, 3.6), .07)); } }
  // boxes, bottles and cable runs between the ribs, on the three wall sections without a big engine
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 3 * 0, K = (da, r, y) => P(a + da, r, y); for (const [da, y, w, h, k] of [[-.17, 2.4, .5, .62, 'box'], [.02, 2.35, .42, .5, 'dark'], [.19, 2.5, .5, .8, 'box'], [-.08, .95, .7, .4, 'dark'], [.2, .9, .34, .5, 'box']]) { const c = K(da, Ri - .24, y); p(k, box(w, h, .22, c.x, c.y, c.z, a + da)); }
    for (const da of [-.36, .38]) { const c = K(da, Ri - .32, 2.3); p('head', new THREE.CapsuleGeometry(.17, .95, 6, 16).translate(c.x, c.y, c.z)); } p('wire', pipe([-.45, -.25, -.05, .15, .35, .48].map((d, j) => K(d, Ri - .16, 1.72 + .07 * (j % 2)).toArray()), .03, 40), pipe([-.3, -.2, -.1, 0, .1].map((d, j) => K(d, Ri - .2, 3.2 - j * .16).toArray()), .024, 30)); }
  build(b, g); part(g, .8, 0, V(0, 1, 0)); return { engines, m };
}
const lerp = (a, b, t) => a + (b - a) * t;
// the bell used on Super Heavy: Raptor 3, with fewer corners than the ship's because there are 33 of it. 1.3 m wide inside at the lip (published), and closed all round: the lip joins the two walls, or one looks between them into whatever stands behind. The wall is thin at the lip, where neighbours nearly touch.
// The inside goes on past the throat into the chamber, up to the injector plate, and gets black on the way. Colors: the lip and the coolant ring are lighter than the bell
const tint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(f(p.getY(i)), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
const LIP = .668;
export const boosterBell = () => {
  const c = curve([[.65, 0], [.625, .2], [.555, .5], [.45, .82], [.315, 1.1], [.20, 1.28], [.135, 1.36]], 20), N = 56, wall = c.filter(p => p[1] > .06).map(([r, y]) => [r + .018 + .022 * Math.min(1, y / .3), y]);
  const out = mergeGeometries([tint(lathe([[.65, 0], [LIP, 0], [LIP, .05]], N), () => 9), tint(lathe([[LIP, .05], ...wall, [.24, 1.5], [.3, 1.7], [.3, 2.2], [0, 2.3]], N), () => 1), tint(new THREE.TorusGeometry(.35, .055, 8, 40).rotateX(Math.PI / 2).translate(0, 1.16, 0), () => 2.2)]);
  const room = lathe([[.135, 1.36], [.15, 1.45], [.21, 1.56], [.23, 1.7], [.23, 1.9], [0, 1.9]], 32), uv = room.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1);
  return { out, inn: mergeGeometries([tint(lathe(c, N), y => 1 - .75 * Math.max(0, (y - .8) / .56)), tint(room, y => y > 1.4 ? .02 : .25)]) };
};
export { channels, soot };
