// The renderer, the scene with its lights, and the bending of the ship in the shaders
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SURF } from '../surface.js';
import { PHONE } from '../phone.js';
import { $, clamp, AA } from '../app.js';
export { renderer, scene, cam, pmrem, studio, key, rim, rim2, body, BEND, CUTZ, RINGH, cutY, bendPt, PIVOT };

// ---------- scene
const renderer = (() => { try { return new THREE.WebGLRenderer({ canvas: $('c'), antialias: !!AA, alpha: true }); } catch (e) { const b = $('bootS'), o = $('boot'); if (b) { /* a browser also says no for a while after it lost the picture a few times. So the opening picture stays, with a way out */ o.dataset.stay = 1; b.textContent = PHONE ? 'The graphics of this phone are not answering. Close some other apps, then load again. If that does not help, close the browser completely and open it again.' : 'The graphics card is not answering. Close some other programs, then load again. If that does not help, close the browser completely and open it again.'; const r = document.createElement('button'); r.textContent = 'Load again'; r.onclick = () => location.reload(); o.append(r); } throw e; } })();
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 1, 900);
const pmrem = new THREE.PMREMGenerator(renderer), studio = pmrem.fromScene(new RoomEnvironment(), .03).texture; scene.environment = studio; scene.environmentIntensity = .8;
const key = new THREE.DirectionalLight(0xfff1de, 2); key.position.set(-5, 6, 8); scene.add(key);
const rim = new THREE.DirectionalLight(0x9fc2ff, 5); rim.position.set(7, 4, -5); scene.add(rim);
const rim2 = new THREE.DirectionalLight(0xffd9b0, 3); rim2.position.set(-8, 2, -4); scene.add(rim2);
const body = new THREE.Group(); scene.add(body);
// The ship bends as one piece, in the vertex shader. uHead = where the head points (lean x, lean z, twist): everything below the neck stays put, the neck curves, the nose turns.
// uBend = the loose wobble on top (Floppiness). uNeck = where the curve starts and ends. uPin 1 = hung from the catch pins: the top stays put and the tail swings.
const PIN = 38.93, BEND = { uShip: { value: new THREE.Matrix4() }, uShipI: { value: new THREE.Matrix4() }, uBend: { value: new THREE.Vector4() }, uHead: { value: new THREE.Vector3() }, uNeck: { value: new THREE.Vector2(13, 35) }, uPin: { value: 0 }, uCut: { value: new THREE.Vector2(0, 0) }, ...SURF };
// V1 is one ring shorter. uCut.x = how much is taken out just below CUTZ, uCut.y = how far the whole ship is moved up again: in the tower's arms its lifting points hang where the pins of a longer ship would
const CUTZ = 18.3, RINGH = 1.83, cutY = y => { const c = BEND.uCut.value; return y - clamp(y - CUTZ + c.x, 0, c.x) + c.y; };
THREE.ShaderChunk.logdepthbuf_pars_vertex += `
#ifndef NOBEND
uniform mat4 uShip,uShipI; uniform vec4 uBend; uniform vec3 uHead; uniform vec2 uNeck; uniform float uPin;
uniform vec2 uCut;
void bendAll(inout vec3 p, inout vec3 n){ p.y+=uCut.y-clamp(p.y-18.3+uCut.x,0.,uCut.x); float q=uPin>.5?-1.:1., y=uPin>.5?${PIN}-p.y:p.y, L=uNeck.y-uNeck.x, u=clamp((y-uNeck.x)/L,0.,1.), o=max(0.,y-uNeck.y), u2=u*u, u3=u2*u, S=u2*(3.-2.*u), I=L*u3*(1.-.5*u)+o, J=L*u3*u2*(1.8-2.*u+.5714*u2)+o, k=max(0.,(y-8.)/44.);
 vec2 A=uHead.xy*S+uBend.xy*k; float l=length(A), a=uHead.z*S+uBend.z*k, c=cos(a), s=sin(a), t=1.-uBend.w*.6*min(k,1.); mat2 T=mat2(c,-s,s,c); vec2 d=l>1e-5?A/l:vec2(1.,0.); float cl=cos(l), sl=sin(l);
 vec2 r=T*p.xz*t; float e=dot(r,d); n.xz=T*n.xz; float f=dot(n.xz,d), ny=n.y; n.xz+=d*(f*(cl-1.)+ny*sl); n.y=ny*cl-f*sl;
 p=vec3(r+d*e*(cl-1.)+q*(uHead.xy*I+uBend.xy*22.*k*k), p.y+q*uBend.w*44.*k-q*(.5*dot(uHead.xy,uHead.xy)*J+dot(uBend.xy,uBend.xy)*7.3*k*k*k)-e*sl).xzy; }
vec4 shipBend(vec4 w, inout vec3 n){ vec3 p=(uShipI*w).xyz, m=mat3(uShipI)*n; bendAll(p,m); n=mat3(uShip)*m; return uShip*vec4(p,1.); }
#else
#define shipBend(w,n) (w)
#endif
`;
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', `{ vec3 bn=vec3(0.,1.,0.);
#if defined(STANDARD) && !defined(FLAT_SHADED)
 bn=transpose(mat3(viewMatrix))*vNormal;
#endif
 mvPosition = viewMatrix*shipBend(modelMatrix*mvPosition,bn);
#if defined(STANDARD) && !defined(FLAT_SHADED)
 vNormal=mat3(viewMatrix)*bn;
#endif
 }`);
// shadows are looked up where the bent ship is, not where it would stand unbent
THREE.ShaderChunk.worldpos_vertex = THREE.ShaderChunk.worldpos_vertex.replace('worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition;\n\t{ vec3 wn=vec3(0.,1.,0.); worldPosition = shipBend(worldPosition,wn); }');
// no shadow in this scene: don't look one up nine times for every pixel
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/(float getShadow\([^{]*\{)/, '$1\n if(shadowIntensity<=0.) return 1.;');
THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, BEND); };
function bendPt(p, n) {                                  // the same bend for things handled on the CPU
  p.y = cutY(p.y); const h = BEND.uHead.value, b = BEND.uBend.value, N = BEND.uNeck.value, top = BEND.uPin.value > .5, q = top ? -1 : 1, y = top ? PIN - p.y : p.y, L = N.y - N.x, u = clamp((y - N.x) / L, 0, 1), o = Math.max(0, y - N.y), S = u * u * (3 - 2 * u), I = L * u ** 3 * (1 - .5 * u) + o, J = L * u ** 5 * (1.8 - 2 * u + .5714 * u * u) + o, k = Math.max(0, (y - 8) / 44);
  const ax = h.x * S + b.x * k, az = h.y * S + b.y * k, l = Math.hypot(ax, az), a = h.z * S + b.z * k, c = Math.cos(a), s = Math.sin(a), t = 1 - b.w * .6 * Math.min(k, 1), dx = l > 1e-5 ? ax / l : 1, dz = l > 1e-5 ? az / l : 0, cl = Math.cos(l), sl = Math.sin(l), turn = (v, m) => [(v.x * c + v.z * s) * m, (-v.x * s + v.z * c) * m];
  if (n) { const [x, z] = turn(n, 1), f = x * dx + z * dz; n.set(x + dx * (f * (cl - 1) + n.y * sl), n.y * cl - f * sl, z + dz * (f * (cl - 1) + n.y * sl)); }
  const [x, z] = turn(p, t), e = x * dx + z * dz; return p.set(x + dx * e * (cl - 1) + q * (h.x * I + b.x * 22 * k * k), p.y + q * b.w * 44 * k - q * (.5 * (h.x * h.x + h.y * h.y) * J + (b.x * b.x + b.y * b.y) * 7.3 * k ** 3) - e * sl, z + dz * e * (cl - 1) + q * (h.y * I + b.y * 22 * k * k));
}
const PIVOT = 33;
