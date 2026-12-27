import * as THREE from 'three';
import { DECK } from './earth.js';
// The water of Pad 2's deluge: where the big pipes run, and the X-ray view of the tanks and pipes with the water in them.
// After CSI Starbase's film "Why SpaceX Is Using Flamethrowers To Power Their Insane New Water Deluge System" (6:08 to 12:40 and 17:00 to 18:10) and "The Absurd Complexity of Starship's Water Deluge System" (25:00 to 28:10):
// known are the sizes (60, 48, 42, 36 and 24 inches), the trench 30 feet deep, the volumes, the weirs, the split before the trench wall and the order of the bends, seen in RGV Aerial's photos of the open trench.
// Estimated: every place in metres (give or take 3 m, read off those photos by the tanks and the trench), the depths between the ends, and where the pipe of the deck crosses the other two.
// Places are metres east and north as in site.js; y = 0 is the ground.

const V = (x, y, z) => new THREE.Vector3(x, y, z), IN = .0254 / 2, ss = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
export const UPT = 1.5;     // the tanks stand this much higher than they were first drawn, so that the discharge pipe and the short outlets down to it fit underneath
const R = 1.68, TY = 2.6 + UPT, HY = .95;
export const TANKS = { big: [1, 2, 3, 4, 5].map(i => [[-26.6 + 3.55 * i, 77 - .75 * i], [-17 + 3.55 * i, 112 - .75 * i]]), small: [1, 2, 3, 4, 5, 6].map(i => [[2 + 3.75 * i, 74.6 - .5 * i], [8 + 3.7 * i, 98 - .6 * i]]) };
const on = (t, f) => [mix(t[0][0], t[1][0], f), mix(t[0][1], t[1][1], f)], groups = [TANKS.big, TANKS.small.slice(0, 3), TANKS.small.slice(3)];
// the trench: a = along it, c = across it towards the farm, both from the middle of the mount
const F = (a, c, y) => [-74.5 + .8393 * a + .5437 * c, 18.5 - .5437 * a + .8393 * c, y];
// the weir: n runs from the tank side over the top to where it goes into the ground
export const WS = -8, weirAt = (E, n, y) => [E + (n - 88) * .27, n + WS, y], WEIRS = [[-.4, 60 * IN], [3.4, 48 * IN]];
const hump = E => [[95.5, HY], [93.4, 2], [90.6, 6.2], [88.6, 7.9], [86.6, 6.2], [83.8, 2], [81.7, .6], [80, -1.2]].map(([n, y]) => weirAt(E, n, y));
const under = [[-3.2, 69.5, -4.2], [-.2, 63.5, -6.9], [-3.2, 54, -7.2], [-7.5, 52.6, -7.4], [-26, 54.6, -7.7], [-33, 46.5, -8.1], [-52, 39.5, -8.2]];
// the same way, d metres further to the left as the water runs
const beside = (l, d) => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], n = (u, v) => { const x = v[0] - u[0], y = v[1] - u[1], q = Math.hypot(x, y) || 1; return [x / q, y / q]; }, u = i ? n(a, p) : n(p, b), v = i < l.length - 1 ? n(p, b) : u, m = [u[0] + v[0], u[1] + v[1]], q = Math.hypot(...m), k = d / Math.max(.6, (m[0] * u[0] + m[1] * u[1]) / q); return [p[0] - m[1] / q * k, p[1] + m[0] / q * k, p[2]]; });
const AT = [.42, .57, .43];      // where along its tanks each group's discharge pipe crosses under them, clear of the concrete feet at 12, 50 and 88 %
const RIDGE = -2.55, BED = -6.3, RING = DECK.h - 1.2, SIDE = DECK.x - .55, OUT = 12;      // heights of the pipe along the top of the flame bucket, of the two that feed its steel tubes from below, and of the square of pipes round the deck; SIDE and OUT = how far that one lies from the middle
// each run: [points, radius there], id = the group of tanks it belongs to. tail = a branch at the end of that group's main pipe
function runs() {
  const [A, B, C] = groups, r60 = 60 * IN, r48 = 48 * IN, r42 = 42 * IN, r36 = 36 * IN, r24 = 24 * IN, w = (l, r) => l.map(p => [...p, r]), split = F(-1.6, 18.5, -8.2), first = (l, d) => { const [a, b] = l, q = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] - (b[0] - a[0]) / q * d, a[1] - (b[1] - a[1]) / q * d, a[2]]; }, bed = a => [[...split, r48], [...F(a, 14, -7.4), r48], [...F(a, 10.6, BED), r42], [...F(a, -8.7, BED), r42]], ring = s => [[...F(-4.4, OUT, RING), .5], [...F(s * SIDE, OUT, RING), .5], [...F(s * SIDE, 9.5, RING), .66], [...F(s * SIDE, -9, RING), .66]];
  const h0 = A.map(t => [...on(t, AT[0]), HY]), h1 = [...B].reverse().map(t => [...on(t, AT[1]), HY]), h2 = [...C, ...B].sort((a, b) => b[0][0] - a[0][0]).map(t => [...on(t, AT[2]), HY]);
  const e = beside(under, 2.2), d = beside(under, 4.7), left = weirAt(5.4, 80, 0);
  return [
    { id: 0, p: [...w([first(h0, 1.3), h0[4], weirAt(-.4, 98, HY), ...hump(-.4), ...under, split], r60)] },
    { id: 0, tail: 1, p: bed(-1.9) }, { id: 0, tail: 1, p: bed(1.9) },
    { id: 1, p: [...w([first(h1, 1.3), h1[2], weirAt(3.4, 96.6, HY), ...hump(3.4), ...e, F(1.2, 19, -8), F(.3, 13.4, RIDGE)], r48), [...F(0, 11.4, RIDGE), r24], [...F(0, 10.4, RIDGE), r24]] },
    { id: 1, tail: 1, p: [[...F(0, 10.4, RIDGE), r24], [...F(0, 9.3, RIDGE), r24], [...F(0, 8.6, RIDGE), .6], [...F(0, -8.9, RIDGE), .6]] },
    { id: 2, p: [...w([first(h2, 1.3), h2[5], weirAt(5.4, 91, HY), weirAt(5.4, 81.5, HY), [left[0], left[1] - 3, -2.4], ...d.slice(1, 4).map((q, i) => [q[0], q[1], [-2.6, -2.8, -3.2][i]]), [d[4][0], d[4][1], -5.3], [d[5][0], d[5][1], -5.6], F(4.6, 27, -5.7), F(-4.4, 22, -5.8), F(-4.4, 12, -5.8)], r48), [...F(-4.4, 12, -2.5), r36], [...F(-4.4, OUT, RING), r36]] },
    { id: 2, tail: 1, p: ring(-1) }, { id: 2, tail: 1, p: ring(1) }];
}
// the short outlets from the bottom of each tank down into the discharge pipe of its group
const outlets = P => { const [A, B, C] = groups, all = [A, B, C]; return all.flatMap((ts, id) => { const l = ts.map(t => on(t, AT[id])); if (id) l.reverse(); return l.map(([E, N]) => { const [x, z] = P(E, N), q = P(...l[0]), s = 1.3 + Math.hypot(x - q[0], z - q[1]), n = 8; return { id, line: Array.from({ length: n + 1 }, (_, i) => { const y = mix(TY - R + .08, HY, i / n); return { v: V(x, y, z), r: mix(.46, .36, Math.min(1, i / 3)), s: s - (y - HY) }; }) }; }); }); };
// a smooth line through the corners, each one rounded, with its length so far
function trace(p, P) {
  const q = p.map(([E, N, y, r]) => { const [x, z] = P(E, N); return { v: V(x, y, z), r }; }), out = [{ v: q[0].v, r: q[0].r }];
  for (let i = 1; i < q.length - 1; i++) { const a = q[i - 1].v, b = q[i].v, c = q[i + 1].v, la = a.distanceTo(b), lc = b.distanceTo(c), t = Math.min(2.6, la * .48, lc * .48), u = b.clone().lerp(a, t / la), w = b.clone().lerp(c, t / lc); for (let k = 0; k <= 8; k++) { const s = k / 8; out.push({ v: u.clone().multiplyScalar((1 - s) ** 2).addScaledVector(b, 2 * s * (1 - s)).addScaledVector(w, s * s), r: mix(mix(q[i - 1].r, q[i].r, .5 + .5 * Math.min(1, s * 2)), q[i].r, s) }); } }
  const l = q[q.length - 1]; out.push({ v: l.v, r: l.r }); let s = 0; out.forEach((o, i) => { if (i) s += o.v.distanceTo(out[i - 1].v); o.s = s; }); return out;
}
// rounded ends, so that no pipe is open
function capped(l, a = 1, b = 1) { const end = (o, q) => { const d = o.v.clone().sub(q.v).normalize(), f = Math.sign(o.s - q.s); return [.3, .6, .85, .97, 1].map(t => ({ v: o.v.clone().addScaledVector(d, o.r * .5 * t), r: Math.max(.001, o.r * Math.sqrt(1 - t * t)), s: o.s, n: f * t })); }; return [...(a ? end(l[0], l[1]).reverse() : []), ...l, ...(b ? end(l[l.length - 1], l[l.length - 2]) : [])]; }
function tube(line, n, extra, s0 = 0) {
  const pos = [], nor = [], w = [], idx = [], N = V(0, 1, 0), T = V(0, 0, 0), B = V(0, 0, 0), m = line.length;
  line.forEach((o, i) => { T.copy(line[Math.min(m - 1, i + 1)].v).sub(line[Math.max(0, i - 1)].v).normalize(); if (!i && Math.abs(T.y) > .9) N.set(1, 0, 0); N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
    for (let k = 0; k <= n; k++) { const a = k / n * 6.283185, c = Math.cos(a), s = Math.sin(a), x = N.x * c + B.x * s, y = N.y * c + B.y * s, z = N.z * c + B.z * s; pos.push(o.v.x + x * o.r, o.v.y + y * o.r, o.v.z + z * o.r); const e = o.n || 0, u = Math.sqrt(1 - e * e); nor.push(x * u + T.x * e, y * u + T.y * e, z * u + T.z * e); w.push(o.s + s0, a, extra); }
    if (i) for (let k = 0; k < n; k++) { const a = (i - 1) * (n + 1) + k, b = a + n + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('w', new THREE.Float32BufferAttribute(w, 3)); g.setIndex(idx); return g;
}
function join(l) { const g = new THREE.BufferGeometry(), idx = []; let o = 0; for (const q of l) { for (const i of q.index.array) idx.push(i + o); o += q.attributes.position.count; } for (const n of Object.keys(l[0].attributes)) { const k = l[0].attributes[n].itemSize, a = new Float32Array(o * k); let j = 0; for (const q of l) { a.set(q.attributes[n].array, j); j += q.attributes[n].array.length; } g.setAttribute(n, new THREE.BufferAttribute(a, k)); } g.setIndex(idx); return g; }

// what stands above the ground, for the ordinary view, as [material, shape]: site.js puts it with the tanks, which are taken away together in the X-ray view
export function solidPipes(P) { const bare = g => { g.deleteAttribute('w'); return g; }, stubs = outlets(P).flatMap(({ line }) => { const v = line[0].v, ring = (y, r, h) => new THREE.CylinderGeometry(r, r, h, 22).translate(v.x, y, v.z); return [bare(tube(line, 20, 0)), ring(TY - R - .12, .6, .16), ring(HY + .74, .5, .12)]; }).map(g => ['farm', g]);
  return stubs.concat(runs().filter(r => !r.tail || r.id === 2).map(r => { const l = capped(trace(r.p, P), !r.tail, r.tail), keep = l.filter((o, i) => o.v.y > -1.5 || l[i - 1]?.v.y > -1.5 || l[i + 1]?.v.y > -1.5), out = []; let a = []; keep.forEach((o, i) => { if (i && l.indexOf(o) !== l.indexOf(keep[i - 1]) + 1) { out.push(a); a = []; } a.push(o); }); out.push(a); return out.filter(q => q.length > 1).map(q => [r.id === 2 && (r.tail || q[q.length - 1].v.y > 9) ? 'ring' : 'farm', bare(tube(q, 22, 0))]); }).flat()); }

const RUN = 57;                                  // full tanks last this long: the longest tests ran for 57 seconds
const START = [.4, .4, 3.6], GAIN = 2.5, STOP = 3;   // when each group's water sets off, how long it takes to full flow, and to stop
const SPEED = [15.6, 9.6, 9.6];                  // m/s in the pipe, from 450,000 and 177,000 US gallons in that time
// seconds at full flow that have gone through by then: t since the start, off since the valves closed (or less than 0)
export const passed = (t, off, i) => { const x = Math.max(0, t - START[i]), k = Math.min(1, x / GAIN), a = GAIN * (k ** 3 - k ** 4 / 2) + Math.max(0, x - GAIN), f = ss(x, 0, GAIN), o = Math.min(1, Math.max(0, off) / STOP); return a + f * STOP * (o - o ** 3 + o ** 4 / 2); };
// how high the water stands above the middle of a lying tank that is filled to the share f
export const heightOf = f => { let a = -1, b = 1; for (let i = 0; i < 30; i++) { const h = (a + b) / 2; if ((Math.acos(-h) + h * Math.sqrt(1 - h * h)) / Math.PI < f) a = h; else b = h; } return (a + b) / 2 * R; };

const FULL = .97, HAZE = `
  uniform vec3 lit; uniform float up; uniform mat4 projectionMatrix; varying vec3 vW; varying vec3 vN;
  // What lies under the ground is drawn as if it lay on it: whatever stands on the ground in front of it still hides it, the ground doesn't. A trace of the real distance is kept, so that the nearer pipe covers the farther one
  float deep(){ vec3 q=vW; float h=up; if(q.y<h&&cameraPosition.y>h){ vec3 g=cameraPosition+(vW-cameraPosition)*((cameraPosition.y-h)/(cameraPosition.y-vW.y)); q=mix(g,vW,.004); } vec4 c=projectionMatrix*viewMatrix*vec4(q,1.); return clamp(c.z/c.w*.5+.5,0.,1.); }
  float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }`;

export function createWaterworks(P) {
  const group = new THREE.Group(), U = { lit: { value: V(1, 1, 1) }, up: { value: 0 }, clk: { value: 0 }, run: { value: V(0, 0, 0) }, go: { value: V(0, 0, 0) }, lo: { value: V(1e9, 1e9, 1e9) }, hi: { value: V(-1, -1, -1) }, tail: { value: V(0, 0, 0) }, hgt: { value: V(1, 1, 1) } }, LIFT = .7;      // LIFT: the ground may rise this far above y = 0 and still be seen through
  const mat = (o, order, geo) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, uniforms: U, ...o })); m.renderOrder = order - 3; /* before the clouds, or it shines through them */ m.frustumCulled = false; m.userData.ghost = true; group.add(m); return m; };
  const list = runs().map(r => ({ ...r, line: trace(r.p, P) })), main = list.filter(r => !r.tail), len = main.map(r => r.line[r.line.length - 1].s), all = [...list.map(r => tube(capped(r.line, !r.tail, r.tail), 20, r.id + (r.tail ? .5 : 0), r.tail ? len[r.id] : 0)), ...outlets(P).map(o => tube(o.line, 16, o.id))];
  // where the air stands while nothing runs: over the top of the weir, or in the upper part of the deck's riser
  const at = (l, y, from, dir) => { for (let i = from; i > 0 && i < l.length; i += dir) if ((l[i].v.y - y) * (l[i - dir]?.v.y - y) <= 0 && l[i].v.y !== l[i - dir].v.y) return mix(l[i - dir].s, l[i].s, (y - l[i - dir].v.y) / (l[i].v.y - l[i - dir].v.y)); return l[from].s; }, top = main.map(r => r.line.reduce((b, o, i, a) => o.v.y > a[b].v.y ? i : b, 0));
  // the bed: a dark, soft-edged band under the pipes, so that they read as lying in the ground
  { const pos = [], uv = [], idx = []; for (const r of list) { const l = r.line.filter((o, i, a) => { const p = a[Math.max(0, i - 1)].v, q = a[Math.min(a.length - 1, i + 1)].v; return o.v.y < -.6 && Math.hypot(q.x - p.x, q.z - p.z) > Math.abs(q.y - p.y); }); l.forEach((o, i) => { const a = l[Math.max(0, i - 1)].v, b = l[Math.min(l.length - 1, i + 1)].v, x = b.x - a.x, z = b.z - a.z, q = Math.hypot(x, z) || 1, k = o.r + 1.5; for (const e of [-1, 1]) { pos.push(o.v.x - z / q * k * e, o.v.y - o.r - .3, o.v.z + x / q * k * e); uv.push(e, Math.min(o.s - l[0].s, l[l.length - 1].s - o.s)); } if (i && o.s - l[i - 1].s < 40) { const j = pos.length / 3 - 4; idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    mat({ side: THREE.DoubleSide, depthWrite: false, vertexShader: 'varying vec3 vW,vN; varying vec2 u; void main(){ u=uv; vN=vec3(0.,1.,0.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: HAZE + ' varying vec2 u; void main(){ gl_FragDepth=deep(); float a=.62*(1.-smoothstep(.35,1.,abs(u.x)))*smoothstep(0.,2.5,u.y); if(a<.01) discard; gl_FragColor=vec4(vec3(.10,.085,.07)*lit,a); }' }, -1.75, g); }
  // the pipes: glass, and in it the water with streaks that move at the real speed
  mat({ depthWrite: true, vertexShader: 'attribute vec3 w; varying vec3 vW,vN,q; void main(){ q=w; vN=normalize(mat3(modelMatrix)*normal); vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: HAZE + ` varying vec3 q; uniform float clk; uniform vec3 tail,run,go,lo,hi; void main(){ int id=int(q.z+.25); bool end=fract(q.z+.25)>.5; float f=run[id], g=go[id], s=q.x, a=q.y>3.141593?q.y-6.283185:q.y; gl_FragDepth=deep();
      vec3 e=normalize(cameraPosition-vW), n=normalize(vN); float c=abs(dot(e,n)), rim=pow(1.-c,2.4);
      bool dry=end?s-vec3(LENS)[id]>tail[id]:s>lo[id]&&s<hi[id];
      if(dry){ gl_FragColor=vec4(vec3(.74,.86,.96)*lit,.10+.6*rim); return; }
      // clear water, dark where it is thick. What moves with it shows the flow: clouds of fine bubbles every few metres, with bubbles and streaks of foam in them that are drawn out along the pipe. At rest all of that is gone
      float d=s-f, z=ns(vec2(d*.16,a*2.+3.))*.6+ns(vec2((s-f*1.07)*.45,a*4.+11.))*.4, still=ns(vec2(s*.25+clk*.04,a*1.3)), body=smoothstep(.0,.9,c);
      float cloud=smoothstep(.40,.74,ns(vec2(d*.13,float(id)*9.+.5))*.62+ns(vec2(d*.42,a*1.1+5.))*.38), foam=smoothstep(.50,.80,ns(vec2(d*.55,a*4.5))*.6+ns(vec2((s-f*.96)*1.5,a*9.+4.))*.4), bub=0.;
      for(int k=0;k<2;k++){ float m=1.5+float(k)*1.3; vec2 p=vec2((s-f*(1.-.05*float(k)))*m*.62,a*m*1.15), i=floor(p), t=fract(p)-.5; float h1=hs(i+float(k)*17.), w=.05+.26*hs(i+5.3)*hs(i+8.1); t-=vec2(h1-.5,hs(i+2.7)-.5)*.5; bub+=step(.55,h1)*smoothstep(w,w*.55,length(t*vec2(.55,1.))); }
      vec3 k=mix(vec3(.24,.52,.56),vec3(.025,.17,.23),body)*(.88+.24*mix(still,z,g)); k=mix(k,vec3(.34,.64,.68),cloud*.62*g); k=mix(k,vec3(.86,.95,.96),clamp(foam*(.22+.62*cloud)+bub*(.25+.45*cloud),0.,.9)*g*(.35+.65*c)); k=mix(k,vec3(.82,.91,.97),.04+.55*pow(1.-c,4.)+.10*smoothstep(.86,.97,max(0.,n.y))); vec4 o=vec4(k,.90);
      gl_FragColor=vec4(o.rgb*(lit*.8+.2),o.a); }`.replace('LENS', len.map(v => v.toFixed(3)).join()) }, -1.7, join(all));
  // the tanks. l = the place in the tank's own frame: along it from the middle, up, sideways
  const shell = (rr, surf) => groups.map((ts, id) => ts.map(t => { const [x1, z1] = P(...t[0]), [x2, z2] = P(...t[1]), L = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / L, dz = (z2 - z1) / L, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, pos = [], w = [], idx = [], put = (a, y, s) => { pos.push(a, y, s); w.push(L / 2, id); };
    if (surf) { for (let i = 0; i <= 40; i++) for (const s of [-1, 1]) { put((i / 40 * 2 - 1) * (L / 2 + R * .45), 0, s); if (i && s > 0) { const j = i * 2; idx.push(j - 2, j - 1, j, j, j - 1, j + 1); } } }
    else { const m = 9, line = []; for (let i = 0; i <= m; i++) { const a = i / m * Math.PI / 2; line.push([-L / 2 - .45 * rr * Math.cos(a), rr * Math.sin(a)]); } for (let i = m; i >= 0; i--) { const a = i / m * Math.PI / 2; line.push([L / 2 + .45 * rr * Math.cos(a), rr * Math.sin(a)]); } line.forEach(([a, r], i) => { for (let k = 0; k <= 28; k++) { const b = k / 28 * 6.283185; put(a, r * Math.cos(b), r * Math.sin(b)); if (i && k < 28) { const j = (i - 1) * 29 + k; idx.push(j, j + 29, j + 1, j + 1, j + 29, j + 30); } } }); }
    const g = new THREE.BufferGeometry(), n = w.length / 2, c = new Float32Array(n * 4); for (let i = 0; i < n; i++) c.set([cx, cz, dx, dz], i * 4); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('w', new THREE.Float32BufferAttribute(w, 2)); g.setAttribute('c', new THREE.BufferAttribute(c, 4)); g.setIndex(idx); return g; })).flat();
  const VS = surf => `attribute vec2 w; attribute vec4 c; uniform vec3 hgt; varying vec3 vW,vN,l,eye; varying float hl,h; void main(){ int id=int(w.y+.5); h=hgt[id]; hl=w.x; l=position; ${surf ? 'l.y=h; l.z*=sqrt(max(0.,' + (R * R * .97).toFixed(4) + '-h*h));' : ''} vec3 n=${surf ? 'vec3(0.,1.,0.)' : 'vec3(sign(l.x)*max(0.,abs(l.x)-hl)/.2025,l.yz)'}; mat3 M=mat3(c.z,0.,c.w,0.,1.,0.,-c.w,0.,c.z); eye=((inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-vec3(c.x,${TY.toFixed(3)},c.y))*M; vN=normalize(mat3(modelMatrix)*(M*n)); vec4 p=modelMatrix*vec4(vec3(c.x,${TY.toFixed(3)},c.y)+M*l,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`, HEAD = HAZE + ` varying vec3 l,eye; varying float hl,h; uniform float clk;
    // how far the look goes on through the water from here, along d: to the wall of the tank, its end or the surface
    float deepness(vec3 d){ float a=max(1e-4,dot(d.yz,d.yz)), b=dot(l.yz,d.yz), c=min(0.,dot(l.yz,l.yz)-${(R * R * .95).toFixed(4)}), t=(-b+sqrt(max(0.,b*b-a*c)))/a; float e=hl+.5; if(abs(d.x)>1e-4) t=min(t,max(0.,(d.x>0.?e-l.x:-e-l.x)/d.x)); if(d.y>1e-4) t=min(t,max(0.,(h-l.y)/d.y)); return t; }
\n`;
  mat({ depthWrite: true, side: THREE.DoubleSide, vertexShader: VS(false), fragmentShader: HEAD + `void main(){ gl_FragDepth=gl_FragCoord.z; if(l.y>h) discard; vec3 d=normalize(l-eye), n=normalize(vN), e=normalize(cameraPosition-vW); if(dot(n,e)<0.) discard;
      float c=dot(n,e), th=deepness(d), under=h-l.y, edge=1.-smoothstep(.0,.045,under), k=ns(vec2(l.x*.4+clk*.06,l.y*1.1-clk*.04)); vec4 o;
      vec3 w=mix(vec3(.30,.60,.62),vec3(.022,.17,.23),1.-exp(-th*.75))*(.92+.16*k); float a=1.-exp(-th*1.1-.35); w=mix(w,vec3(.80,.90,.97),.02+.6*pow(1.-c,5.)); o=vec4(mix(w,vec3(.72,.90,.92),edge*.7),max(a,edge*.8)); 
      gl_FragColor=vec4(o.rgb*(lit*.8+.2),o.a); }` }, -1.65, join(shell(R * .975, false)));
  mat({ depthWrite: true, side: THREE.DoubleSide, vertexShader: VS(true), fragmentShader: HEAD + `void main(){ gl_FragDepth=gl_FragCoord.z; float q=max(0.,abs(l.x)-hl)/.45, in2=${(R * R * .95).toFixed(4)}-h*h-q*q*1.0-l.z*l.z; if(in2<0.) discard; float wall=sqrt(max(0.,${(R * R * .95).toFixed(4)}-h*h))-length(vec2(q,l.z)); vec3 d=normalize(l-eye); float th=d.y<0.?deepness(d):0.; vec2 p=l.xz; float t=clk;
      #define W(u) (ns((u)*vec2(1.1,1.7)+vec2(t*.35,t*.22))+.5*ns((u)*vec2(2.6,3.1)-vec2(t*.5,-t*.3)))
      float a0=W(p), ax=W(p+vec2(.12,0.)), az=W(p+vec2(0.,.12)); vec3 n=normalize(vec3((a0-ax)*.55,1.,(a0-az)*.55)); float c=max(0.,dot(-d,n)), fr=.02+.98*pow(1.-c,5.), edge=1.-smoothstep(.0,.05,wall); vec4 o;
      vec3 w=mix(vec3(.26,.56,.58),vec3(.022,.17,.23),1.-exp(-th*.75)); vec3 r=reflect(d,n); float sun=pow(max(0.,dot(r,normalize(vec3(.35,.8,.45)))),160.); w=mix(w,mix(vec3(.80,.88,.94),vec3(.42,.62,.82),clamp(r.y,0.,1.)),min(.85,fr*1.6))+sun*.8; o=vec4(mix(w,vec3(.80,.92,.94),edge*.45),.94); 
      gl_FragColor=vec4(o.rgb*(lit*.8+.2),o.a); }` }, -1.65, join(shell(R, true)));
  mat({ depthWrite: false, side: THREE.DoubleSide, vertexShader: VS(false), fragmentShader: HEAD + 'void main(){ gl_FragDepth=gl_FragCoord.z; float c=abs(dot(normalize(cameraPosition-vW),normalize(vN))); float hoop=smoothstep(.10,.0,abs(fract(l.x/3.+.5)-.5)*3.)*.10; gl_FragColor=vec4(vec3(.78,.88,.97)*lit,.05+hoop+.55*pow(1.-c,3.)); }' }, -1.6, join(shell(R, false)));
  group.visible = false; let was = false, base = [0, 0, 0], left = [1, 1, 1];
  return { group, get left() { return left; }, U,
    // d = the water system in fx.js, whose clock says since when the valves are open or shut. So a jump in the film needs no care here
    step(show, d, day) {
      const c = d.U.clk.value, t0 = d.U.t0.value, t1 = d.U.t1.value, ran = t0 < 1e8, off = t1 < 1e8 ? c - t1 : -1, t = ran ? (off >= 0 ? t1 : c) - t0 : -1;
      if (d.on && !was) base = left.map(f => t < .5 ? FULL - f : 0); if (!ran) base = [0, 0, 0]; was = d.on;
      const gone = [0, 1, 2].map(i => ran ? passed(t, off, i) : 0), back = ss(off, 25, 85);      // afterwards the tanks fill again within a minute. In reality the pumps in the trench take about an hour and a half
      left = gone.map((g, i) => Math.max(.03, mix(FULL - base[i] - g / RUN, FULL, back))); group.visible = show; if (!show) return;
      U.clk.value = c % 600; U.up.value = group.getWorldPosition(V(0, 0, 0)).y + LIFT; U.lit.value.setScalar(.25 + .75 * day);
      for (let i = 0; i < 3; i++) { const h = heightOf(left[i]), l = main[i].line, y = TY + h, set = (k, v) => U[k].value.setComponent(i, v); set('hgt', h); set('run', gone[i] * SPEED[i]); set('go', ran ? ss(t, START[i], START[i] + 1.2) * (1 - ss(off, 0, STOP)) : 0);
        const fill = ran ? ss(t, START[i], START[i] + 1.5) : 0, e = ss(off, .5, 4), a = i < 2 ? at(l, Math.min(y, 7.8), top[i], -1) : at(l, y, l.length - 1, -1), b = i < 2 ? at(l, RIDGE, top[i] + 1, 1) : len[2] + 1, m = i < 2 ? l[top[i]].s : len[2] + 1;
        set('lo', off >= 0 ? mix(mix(a, b, fill), mix(m, a, e), e > 0 ? 1 : 0) : mix(a, b, fill)); set('hi', off >= 0 && e > 0 ? mix(m, b, e) : b); }
      for (let i = 0; i < 3; i++) U.tail.value.setComponent(i, (ran ? 45 * ss(t, START[i] + 1, START[i] + 2.6) * (1 - ss(off, 1, 5)) : 0) + (i ? 0 : 3));      // the pipes in the flame bucket and round the deck are empty until it runs
    } };
}
