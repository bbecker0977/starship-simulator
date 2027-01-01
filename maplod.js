import * as THREE from 'three';
import { tile, VIIRS, WELD, NIGHT, CTX, MTREK, KAG, TREK } from './earth.js'; import { PHONE } from './phone.js';
// The orbit map gets sharper where you look: the planets are cut into squares, each of four smaller ones and so on, and only the ones on the screen are fetched, just as sharp as the screen can show.
// They all lie on one large picture on the graphics card, and a small table says which square is where. Between two degrees of sharpness the picture is blended by distance, and a square that has just arrived is faded in, so nothing ever jumps
const PX = 512, NX = 8, TAB = 32, MAXL = 12, ROWS = MAXL * 2;
const sheet = (f, z) => (y, x) => [[f(z, y, x)]];
// all: levels whose pictures come from somewhere else than the one below: there a single square would stand out, so all of them on the screen appear together
// one: how many degrees the squares of level 0 are wide; lo..hi: the levels; get(level): where they come from
const SETS = {
  0: { one: 288, lo: 5, hi: 11, all: [5, 9], geo: l => l < 9, get: l => sheet(l < 9 ? VIIRS : WELD, l) },                        // the Earth: one day's picture down to 250 m, from there Landsat without clouds, 30 m
  1: { one: 180, lo: 3, hi: 10, all: [3, 8], geo: () => true, get: l => l < 8 ? (y, x) => [0, 1].map(j => [0, 1].map(i => MTREK(l + 1, y * 2 + j, x * 2 + i))) : sheet(KAG, l) },      // the Moon: the wide camera of LRO, 100 m, from there the camera of Kaguya, about 10 m
  2: { one: 180, lo: 3, hi: 11, all: [3], geo: () => false, get: l => sheet(CTX, l) },                                        // Mars: the context camera of MRO, about 10 m
  n: { one: 288, lo: 5, hi: 8, all: [5], geo: () => false, get: l => sheet(NIGHT, l) },                                      // the lights of the cities
  c: { one: 180, lo: 3, hi: 6, all: [3], geo: () => false, get: l => (y, x) => [0, 1].map(j => [0, 1].map(i => TREK(l + 1, y * 2 + j, x * 2 + i))) } };      // the colours of Mars, from the Viking orbiters
export const LODGL = `uniform sampler2D tLa,tLp; uniform vec4 uLo; uniform float uLn;
    vec4 lod(vec4 under, vec2 L, float one, float lo, float hi, float row, float dark){
      vec2 g=vec2(L.x+180.,90.-L.y), a=dFdx(g), b=dFdy(g); a.x=mod(a.x+540.,360.)-180.; b.x=mod(b.x+540.,360.)-180.; float w=max(length(a),length(b)), v=min(length(a),length(b)), s=log2(one/${PX}./max(mix(v,w,.65),1e-7)); vec4 col=under;
      for(float l=lo;l<=hi;l+=1.){ float k=clamp(s-l+1.,0.,1.); if(k<=0.) break; vec2 q=g*exp2(l)/one, i=floor(q); vec4 e=texelFetch(tLp,ivec2(int(mod(i.x,${TAB}.)),int(mod(i.y,${TAB}.)+(l+row)*${TAB}.)),0); if(e.w<=0.||e.y!=i.x||e.z!=i.y) continue;
        vec2 f=clamp(q-i,.5/${PX}.,1.-.5/${PX}.); vec3 c=textureLod(tLa,(vec2(mod(e.x,${NX}.),floor(e.x/${NX}.))+f)/uLo.xy,0.).rgb; float m=max(c.r,max(c.g,c.b)); k*=k*(3.-2.*k); col=mix(col,vec4(c,1.),k*e.w*(dark>0.?1.:smoothstep(.012,.05,m))); }
      return col; }`;
export function createLod(renderer, M) {
  const gl = renderer.getContext(), thin = renderer.extensions.has('WEBGL_compressed_texture_s3tc'), ny = thin ? 16 : PHONE ? 4 : 8, N = NX * ny, none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
  const data = new Float32Array(TAB * TAB * ROWS * 4), tab = new THREE.DataTexture(data, TAB, TAB * ROWS, THREE.RGBAFormat, THREE.FloatType); tab.minFilter = tab.magFilter = THREE.NearestFilter; tab.needsUpdate = true;
  Object.assign(M, { tLa: { value: none }, tLp: { value: tab }, uLo: { value: new THREE.Vector4(NX, ny, 0, 0) }, uLn: { value: 0 } });
  let atlas = null, slots = [], have = new Map(), bad = new Map(), busy = new Map(), gone = 0, planT = 0, need = [], body = -1, frame = 0, inbox = [], wait = new Map(), since = 0;
  const make = () => { atlas = thin ? new THREE.CompressedTexture([{ width: NX * PX, height: ny * PX, data: null }], NX * PX, ny * PX, THREE.RGB_S3TC_DXT1_Format) : new THREE.DataTexture(null, NX * PX, ny * PX); atlas.minFilter = atlas.magFilter = THREE.LinearFilter; atlas.generateMipmaps = false; atlas.colorSpace = THREE.NoColorSpace; atlas.source.dataReady = false; atlas.needsUpdate = true; renderer.initTexture(atlas); M.tLa.value = atlas; slots = Array.from({ length: N }, (_, i) => N - 1 - i); };
  const cell = t => ((t.l + (t.set === 'n' || t.set === 'c' ? MAXL : 0)) * TAB + t.y % TAB) * TAB * 4 + t.x % TAB * 4;
  const drop = (k, t) => { const o = cell(t); if (data[o] === t.slot && data[o + 1] === t.x && data[o + 2] === t.y) data[o + 3] = 0; have.delete(k); slots.push(t.slot); };
  const empty = () => { for (const [k, t] of [...have]) drop(k, t); data.fill(0); tab.needsUpdate = true; need = []; inbox = []; wait.clear(); since = performance.now(); };
  const free = () => { empty(); atlas?.dispose(); atlas = null; M.tLa.value = none; body = -1; };
  const put = (t, px) => { const id = renderer.properties.get(atlas).__webglTexture, x = t.slot % NX * PX, y = Math.floor(t.slot / NX) * PX, st = renderer.state; st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, id); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); if (thin) gl.compressedTexSubImage2D(gl.TEXTURE_2D, 0, x, y, PX, PX, 0x83F0, px); else gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, PX, PX, gl.RGBA, gl.UNSIGNED_BYTE, px); st.unbindTexture(); };
  // which squares are on the screen: a net of rays, a little wider than the screen, so that what comes in at the edge is there already
  const v = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), GX = 34, GY = 20;
  const plan = H => {
    const balls = [[M.eP.value, M.rr.value.x], [M.mP.value, M.rr.value.y], [M.rP.value, M.rr.value.z]], q = M.q.value, th = M.th.value; let best = -1, big = .0; balls.forEach(([p, r], i) => { const s = r / Math.max(p.length(), r); if (p.dot(M.cF.value) > 0 && s > big) { big = s; best = i; } });
    if (best !== body) { empty(); body = best; } need = []; if (best < 0 || big / q.y * H < 500) return; const [p, r] = balls[best], pts = [];
    for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { const sx = (i / GX * 2 - 1) * 1.12, sy = (j / GY * 2 - 1) * 1.12; v.copy(M.cF.value).addScaledVector(M.cR.value, sx * q.x).addScaledVector(M.cU.value, sy * q.y).normalize(); const k = p.dot(v), o2 = p.lengthSq() - k * k; if (k <= 0 || o2 >= r * r) { pts.push(null); continue; } n.copy(v).multiplyScalar(k - Math.sqrt(r * r - o2)); const far = n.length(); n.sub(p).divideScalar(r); const lit = n.dot(best === 2 ? M.rS.value : M.sun.value), slope = Math.max(.04, -n.dot(v));
      if (best) { const [X, Y, Z] = best === 1 ? [M.mX, M.mY, M.mZ] : [M.rX, M.rY, M.rZ]; c.set(n.dot(X.value), n.dot(Y.value), n.dot(Z.value)); } else c.set(n.x * Math.cos(th) + n.y * Math.sin(th), -n.x * Math.sin(th) + n.y * Math.cos(th), n.z);
      const one = far * q.y * 2 / H / r * 57.29578, z = Math.min(1, Math.max(-1, c.z)), cos = Math.max(.02, Math.sqrt(1 - z * z)); pts.push({ lon: Math.atan2(c.y, c.x) * 57.29578 + 180, lat: 90 - Math.asin(z) * 57.29578, px: one * (.35 + .65 / slope) / (slope < .5 || cos > .5 ? 1 : cos), lit, d: Math.hypot(sx, sy) }); }
    const seen = new Map(); for (const name of best === 1 ? [1] : best ? ['c', 2] : [0, 'n']) { const S = SETS[name]; for (const e of pts) { if (!e || !best && (name === 'n' ? e.lit > .18 : e.lit < -.12)) continue; const top = Math.min(S.hi, Math.ceil(Math.log2(S.one / PX / e.px) + .6)); for (let l = S.lo; l <= top; l++) { const g = S.one / 2 ** l, x = Math.floor(e.lon % 360 / g), y = Math.floor(Math.min(179.999, e.lat) / g), k = name + '/' + l + '/' + y + '/' + x, o = seen.get(k), rank = (l - S.lo) * .7 + e.d; if (!o) seen.set(k, { k, set: name, l, x, y, rank }); else if (rank < o.rank) o.rank = rank; } } }
    need = [...seen.values()].sort((a, b) => a.rank - b.rank).slice(0, N - 6);
  };
  return {
    get state() { return { body, need: need.length, have: have.size, busy: busy.size, bad: bad.size, missing: need.filter(t => !have.has(t.k)).length }; }, free,
    M, hook: null,
    update(dt, H) { this.hook?.();
      clearTimeout(gone); gone = setTimeout(free, 90000); if (!atlas) make(); frame++; const now = performance.now(); if (now - planT > 120) { planT = now; plan(H); for (const t of need) { const h = have.get(t.k); if (h) h.used = now; } }
      // at most one arrival is handed to the graphics card in each picture
      const a = inbox.shift(); if (a && !have.has(a.k) && (a.set === 'n' ? 0 : a.set === 'c' ? 2 : +a.set) === body) { if (!slots.length) { let old = null, ok = null; for (const [k, t] of have) if (t.used < now - 400 && (!old || t.used < old.used)) { old = t; ok = k; } if (old) drop(ok, old); } if (slots.length) { a.slot = slots.pop(); a.used = now; a.f = 0; put(a, a.px); a.px = null; const o = cell(a); for (const [k, t] of have) if (cell(t) === o) { drop(k, t); break; } have.set(a.k, a); data[o] = a.slot; data[o + 1] = a.x; data[o + 2] = a.y; data[o + 3] = .0001; tab.needsUpdate = true; } }
      const base = now - since > 15000 || (body === 0 ? Math.max(M.kv.value.x, M.h1_.value.x) : body === 1 ? M.kMo.value : M.h2_.value.z) > .98, open = new Map(), ready = t => { if (!base) return false; const S = SETS[t.set], id = t.set + '/' + t.l; if (S.all.includes(t.l)) { if (!open.has(id)) { const miss = need.some(e => e.set === t.set && e.l === t.l && !have.has(e.k) && now >= (bad.get(e.k) || 0)); if (!miss) wait.delete(id); else if (!wait.has(id)) wait.set(id, now); open.set(id, !miss || now - wait.get(id) > 9000); } if (!open.get(id)) return false; } if (t.l === S.lo) return true; const p = have.get(t.set + '/' + (t.l - 1) + '/' + (t.y >> 1) + '/' + (t.x >> 1)); return !p || p.f > .5; };
      for (const t of have.values()) if (t.f < 1 && (t.f > 0 || ready(t))) { t.f = Math.min(1, t.f + Math.min(dt, .05) / .7); data[cell(t) + 3] = t.f * t.f * (3 - 2 * t.f); tab.needsUpdate = true; }
      for (const t of need) { if (busy.size >= 8) break; if (have.has(t.k) || busy.has(t.k) || now < (bad.get(t.k) || 0) || inbox.some(e => e.k === t.k)) continue; const S = SETS[t.set], g = S.one / 2 ** t.l, cols = Math.round(360 / g), f = S.get(t.l); busy.set(t.k, 1);
        tile({ rows: f(t.y, t.x), px: PX, geo: S.geo(t.l) ? { w: -180 + t.x * g, n: 90 - t.y * g, deg: g, nb: f(t.y, 0).map((r, j) => [f(t.y, cols - 1)[j].at(-1), r[0]]) } : null }).then(px => { inbox.push({ ...t, px }); }, () => { bad.set(t.k, performance.now() + 60000); if (bad.size > 2000) bad.clear(); }).finally(() => busy.delete(t.k)); }
    } };
}
