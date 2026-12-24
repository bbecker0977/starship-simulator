import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Everything around the ship: sky and ground, re-entry plasma, booster, launch tower, V3 satellites and the mission timeline.
const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils, NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}`;
export const fixed = m => { m.defines = { ...m.defines, NOBEND: '' }; return m; };   // things that must not flop along with the ship
const std = (color, metalness, roughness, o = {}) => fixed(new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o }));
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// ---------- Starlink V3, laid out from HEO's on-orbit photo (30 Sep 2026) and Starlink's own Flight 13 pictures:
// about 7 x 3.5 m bus, one long narrow blanket off the middle of each long side, about 60 m tip to tip
const BUS = [7, .22, 3.5], WING = 25.5, WW = 3.4;
const satM = {
  white: std(0xd9dce0, .35, .5), dark: std(0x1a1d23, .5, .5), metal: std(0xb9b2a4, 1, .32),
  cell: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 2048; const g = c.getContext('2d'); g.fillStyle = '#15233f'; g.fillRect(0, 0, 256, 2048);
    for (let y = 0; y < 36; y++) for (let x = 0; x < 5; x++) { g.fillStyle = `hsl(${214 + (x * 7 + y * 3) % 9},48%,${15 + (x * 5 + y * 11) % 6}%)`; g.fillRect(x * 51.2 + 3, y * 56.9 + 3, 46, 51); }
    g.fillStyle = 'rgba(190,205,225,.75)'; for (let y = 0; y <= 36; y++) g.fillRect(0, y * 56.9 - 2, 256, 4); for (let x = 0; x <= 5; x++) g.fillRect(x * 51.2 - 1, 0, 2, 2048);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return std(0xffffff, .3, .38, { map: t, side: THREE.DoubleSide, emissive: 0x16233c, emissiveIntensity: .5 }); })()
};
const cylX = (r, l, x, y, z, ax = 'z') => { const g = new THREE.CylinderGeometry(r, r, l, 16); ax === 'z' ? g.rotateX(Math.PI / 2) : ax === 'x' ? g.rotateZ(Math.PI / 2) : 0; return g.translate(x, y, z); };
const busG = (() => {
  const w = [box(BUS[0], .1, BUS[2])], d = [], m = [];
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) w.push(box(3.3, .05, 1.55, s * 1.72, -.08, (i - .5) * 1.68));          // phased arrays, split down the middle
  for (const s of [-1, 1]) { d.push(box(6.4, .1, .3, 0, .08, s * 1.5), box(.8, .09, 2.4, s * 2.9, .08, 0)); m.push(box(6.9, .16, .06, 0, 0, s * 1.74)); }   // stowed blankets and edge rails
  for (const x of [-2.6, 2.6]) for (const s of [-1, 1]) { m.push(cylX(.13, .5, x, .1, s * .95, 'x')); for (let k = -2; k <= 2; k++) m.push(cylX(.16, .025, x + k * .1, .1, s * .95, 'x')); }  // ribbed laser terminals
  d.push(box(1.6, .1, 1.3, 0, .09, 0)); m.push(cylX(.12, .22, 3.5, .02, .4, 'x'), cylX(.12, .22, 3.5, .02, -.4, 'x'));
  return { white: mergeGeometries(w), dark: mergeGeometries(d), metal: mergeGeometries(m) };
})();
const dishG = (() => { const p = []; for (const x of [-2.5, 2.5]) for (const s of [-1, 1]) { p.push(new THREE.SphereGeometry(.52, 20, 8, 0, 7, 0, 1.1).rotateX(Math.PI).translate(x, -.05, s * 2.35), cylX(.05, .8, x, .1, s * 2)); } return mergeGeometries(p); })();
const yokeG = mergeGeometries([-1, 1].map(s => { const g = box(.07, .07, 3.0, 0, 0, 1.5); g.rotateY(s * .3); return g.translate(0, 0, 0); }));
const wingG = new THREE.PlaneGeometry(WW, WING).rotateX(-Math.PI / 2).translate(0, 0, WING / 2), endG = box(WW + .1, .16, .7);
export function makeSat() {
  const g = new THREE.Group(); for (const k in busG) g.add(new THREE.Mesh(busG[k], satM[k])); const dish = new THREE.Mesh(dishG, satM.white); g.add(dish);
  const wings = [-1, 1].map(s => { const a = new THREE.Group(), y = new THREE.Mesh(yokeG, satM.metal), b = new THREE.Mesh(wingG, satM.cell), r = new THREE.Mesh(endG, satM.white), t = new THREE.Mesh(endG, satM.white); a.position.z = s * 1.75; a.rotation.order = 'YXZ'; a.rotation.y = s < 0 ? Math.PI : 0; a.add(y, b, r, t); g.add(a); return { a, y, b, r, t }; });
  // e = 0 stowed, 1 fully open. The arms swing up first, the blankets run out in a V, then settle flat.
  g.userData.open = e => { const arm = smooth(e, 0, .25), run = smooth(e, .15, .8), flat = smooth(e, .6, 1); dish.scale.setScalar(Math.max(.001, arm)); for (const w of wings) { w.a.visible = e > .001; w.a.rotation.x = -1.25 * arm * (1 - flat); w.y.scale.setScalar(Math.max(.01, arm)); w.r.position.z = 3 * arm; w.b.position.z = 3 * arm; w.b.scale.z = Math.max(.002, run); w.t.position.z = 3 * arm + WING * run; } };
  g.userData.open(0); return g;
}
export function satStack(n, pitch) {                 // the racked satellites, stacked UP from the slot
  const g = new THREE.Group(), m = new THREE.Matrix4(); for (const k in busG) { const i = new THREE.InstancedMesh(busG[k], satM[k].clone(), n); delete i.material.defines.NOBEND; i.material.emissive.setHex(k === 'dark' ? 0x20242c : 0x4a4640); i.material.emissiveIntensity = .55; for (let j = 0; j < n; j++) i.setMatrixAt(j, m.makeTranslation(0, j * pitch, 0)); i.frustumCulled = false; g.add(i); } return g;
}

// ---------- mission timeline. Altitude in metres; hgt / cy = how much of the ship the camera frames and where
const COL = ['t', 'alt', 'look', 'roll', 'pitch', 'hgt', 'cy', 'bo', 'en', 'pl', 'sh'];
const KEYS = [
  [0, 0, 0, 0, 0, 205, -16, 0, 0, 0, 0], [3, 0, 0, 0, 0, 205, -16, 0, 0, 0, 0], [5.5, 0, 0, 0, 0, 27, 40, 0, 0, 0, 0], [9, 0, 0, 0, 0, 27, 40, 0, 0, 0, 0], [10.5, 0, 0, 0, 0, 205, -16, .5, 0, 0, .3], [12, 0, 0, 0, 0, 205, -16, 1, 0, 0, 1],
  [18, 260, 0, .02, 0, 190, -20, 1, 0, 0, .8], [22, 1800, 0, .05, 0, 34, 38, 1, 0, 0, .7], [28, 14000, 0, .1, 0, 30, 39.5, 1, 0, 0, 1], [32, 42000, 0, .14, 0, 165, -14, 1, 0, 0, .4], [34, 60000, 0, .14, 0, 165, -14, .25, 0, 0, .2], [35, 64000, 0, .14, 0, 165, -14, .1, 1, 0, .5],
  [39, 88000, 0, .16, 0, 90, 12, 0, 1, 0, .3], [44, 140000, 0, .1, 0, 30, 40, 0, 1, 0, .25], [47, 180000, 0, .06, 0, 30, 40, 0, 0, 0, 0], [51, 200000, 0, .12, .05, 44, 36, 0, 0, 0, 0], [68, 200000, 0, .05, 0, 40, 37, 0, 0, 0, 0],
  [73, 105000, -.1, .22, .08, 40, 37, 0, 0, .05, .05], [78, 78000, -.16, .3, .1, 50, 33, 0, 0, 1, .35], [85, 68000, -.2, .22, .1, 30, 39.5, 0, 0, 1, .5], [91, 48000, -.3, .1, .1, 46, 34, 0, 0, .8, .5], [95, 28000, -.7, -.5, .05, 64, 27, 0, 0, 0, .25],
  [99, 11000, -1.1, -1.05, 0, 64, 27, 0, 0, 0, .15], [106, 1700, -1.1, -.95, 0, 64, 27, 0, 0, 0, .15], [108.5, 900, -.35, .28, 0, 90, 20, 0, 1, 0, .5], [111, 420, 0, -.06, 0, 120, 6, 0, .85, 0, .4], [116, 26, 0, .01, 0, 120, 6, 0, .6, 0, .4], [119, 0, 0, 0, 0, 105, 10, 0, .4, 0, .2], [120, 0, 0, 0, 0, 90, 16, 0, 0, 0, 0], [124, 0, 0, 0, 0, 27, 40.6, 0, 0, 0, 0], [134, 0, 0, 0, 0, 27, 40.6, 0, 0, 0, 0]];
const LABEL = [[0, 'On the pad'], [10, 'Ignition'], [12, 'Liftoff'], [24, 'Max Q'], [33, 'Hot staging'], [39, 'Ship burn'], [47, 'Coast · Starlink deploy'], [72, 'Entry interface'], [77, 'Peak heating'], [94, 'Belly flop'], [106.5, 'Flip and landing burn'], [119, 'Caught by the tower'], [126, 'Mission complete']];
export const SEP = 35, END = 134;
export function mission(t) {
  let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), k = u * u * (3 - 2 * u), o = {};
  COL.forEach((c, j) => o[c] = lerp(a[j], b[j], k)); o.alt = a[1] > 1e3 && b[1] > 1e3 ? Math.exp(lerp(Math.log(a[1]), Math.log(b[1]), u)) : lerp(a[1], b[1], b[1] > a[1] ? u * u : 1 - (1 - u) ** 2); o.label = LABEL.filter(l => l[0] <= t).pop()[1]; return o;
}
export const STILL = {                                // standing scenes: same fields, held still
  pad: { alt: 0, pad: 1, boost: 1 }, orbit: { alt: 2e5, look: 0, roll: .08 }, reentry: { alt: 7.2e4, look: -.18, roll: .16, pitch: .08, pl: 1, sh: .35 }, flop: { alt: 6000, look: -1.1, roll: -.6, sh: .1, fall: 1 }, mars: { alt: 0, mars: 1 }
};

export function createWorld({ renderer, scene, cam, body, steel, uHeat }) {
  const quad = (frag, uniforms, order, blending = THREE.NoBlending) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, transparent: order > 0, blending, vertexShader: 'varying vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: 'varying vec2 vN;' + NOISE + frag })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return m; };
  const U = { uR: { value: new THREE.Vector2(1, 1) }, uLook: { value: 0 }, uAlt: { value: 0 }, uH: { value: 100 }, uT: { value: 0 }, uMars: { value: 0 }, uGo: { value: 0 }, uPl: { value: 0 }, uCam: { value: new THREE.Matrix3() } };
  // sky, stars and the ground, worked out per pixel from one viewing ray, so pad to orbit is one continuous picture
  const sky = quad(`uniform vec2 uR; uniform mat3 uCam; uniform float uLook,uAlt,uH,uT,uMars,uGo,uPl;
    void main(){ vec3 d=normalize(vec3(vN*uR,-1.)); float c=cos(uLook),s=sin(uLook); d=uCam*vec3(d.x,d.y*c+d.z*s,-d.y*s+d.z*c);
      float sp=smoothstep(9e3,8.5e4,uAlt), dip=.17*sp, e=asin(clamp(d.y,-1.,1.))+dip+.16*sp*d.x*d.x, th=smoothstep(0.,2.6e4,uAlt);
      vec3 hz=mix(vec3(.74,.83,.92),vec3(.45,.65,.95),th), zn=mix(vec3(.2,.42,.78),vec3(.015,.04,.13),th); if(uMars>.5){hz=vec3(.80,.60,.43);zn=vec3(.52,.36,.27);}
      vec3 col; if(e>0.){ col=mix(hz,zn,pow(clamp(e*2.4,0.,1.),.55)); float cl=smoothstep(.5,.8,fbm(vec2(atan(d.x,-d.z)*5.+uT*.004,e*22.)+3.))*exp(-e*9.)*(1.-th)*(1.-uMars); col=mix(col,vec3(1.),cl*.7);
        vec2 g=vec2(atan(d.x,-d.z),e)*190.; vec2 id=floor(g); float r=h1(id); float st=step(.985,r)*smoothstep(.32,.0,length(fract(g)-.5))*(.4+.6*h1(id+9.)); vec3 space=vec3(.003,.005,.012)+st+vec3(.25,.5,1.)*exp(-e*48.)*.95+vec3(.7,.85,1.)*exp(-e*190.)*.7; col=mix(col,space,sp); }
      else { float dep=(uH+uAlt)/max(-e,.0004); vec2 p=vec2(d.x,-d.z)/max(length(d.xz),.02)*min(dep,(uH+uAlt)*length(d.xz)/max(-d.y,.0004)+dep*sp); p.y+=uGo;
        float big=mix(mix(1.,.45,smoothstep(500.,4000.,uAlt)),62.,sp), far=exp(-dep/(big*26000.)); vec2 q=p/(big*2600.); float lo=.09*smoothstep(600.,3000.,uAlt)*(1.-sp), land=smoothstep(.47-lo,.53-lo,fbm(q*.6+4.7)), fine=mix(.5,fbm(p/(big*260.)+2.),far)*.75+.25*mix(.5,fbm(p/(big*22.)),exp(-dep/(big*1500.)));
        vec3 sea=mix(vec3(.03,.13,.24),vec3(.06,.24,.36),fine), gr=mix(vec3(.31,.33,.2),vec3(.52,.47,.33),fine); if(uAlt<3e3){ float pad=smoothstep(1500.,500.,dep); land=max(land,pad); gr=mix(gr,vec3(.50,.48,.43)*(.8+.35*fine),pad); }
        vec3 gnd=mix(sea,gr,land); if(uMars>.5) gnd=mix(vec3(.44,.23,.13),vec3(.66,.39,.24),fbm(p/90.)*.6+.4*fbm(p/14.));
        float cc=smoothstep(.46,.72,fbm(q*1.7+vec2(uT*.002,0.)+fbm(q*4.)*.35))*smoothstep(1200.,9e3,uAlt); gnd=mix(gnd,vec3(.93,.95,.98),mix(.35*smoothstep(1200.,9e3,uAlt),cc*.9,far));
        float haze=uMars>.5?1.-exp(-dep/2600.):mix(1.-exp(-dep/22000.),smoothstep(-.10,0.,e)*.8,smoothstep(3e3,3e4,uAlt)); col=mix(gnd,mix(hz,vec3(.35,.6,1.),sp),haze); }
      col=mix(col,col*vec3(.45,.3,.42)+vec3(.05,.008,.03),uPl*.75);
      gl_FragColor=vec4(pow(col,vec3(1./1.12)),1.); }`, U, -20);
  // cloud decks rushing past on the way up and down
  const mistU = { uR: U.uR, uT: U.uT, k: { value: 0 }, v: { value: 0 } }, mist = quad(`uniform vec2 uR; uniform float uT,k,v; void main(){ vec2 p=vN*uR*7.; float f=fbm(vec2(p.x*.7,p.y*.35+v)); float a=smoothstep(.42,.85,f)*k; gl_FragColor=vec4(vec3(.96,.97,1.),a*.8); }`, mistU, 40, THREE.NormalBlending);

  // Plasma is built from the ship's own silhouette, so it wraps the flaps and every pose exactly.
  const mk = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), mask = mk(), plas = mk(), white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
  const pU = { m: { value: mask.texture }, asp: { value: 1 }, t: { value: 0 }, dir: { value: new THREE.Vector2(0, 1) }, c: { value: new THREE.Vector2(.5, .5) } };
  const pScene = new THREE.Scene(), pCam = new THREE.Camera(); pScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: pU, depthTest: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D m; uniform float asp,t; uniform vec2 dir,c;' + NOISE + `
    void main(){ vec2 A=vec2(1./asp,1.), o=(u-c)*vec2(asp,1.), f=normalize(dir*1.1+o*vec2(1.7,.35)), pr=vec2(-f.y,f.x); float in0=texture2D(m,u).r, g=0., near=0.;
      float along=dot(o,f), acr=dot(o,pr); vec2 wob=vec2(ns(vec2(acr*9.,along*4.-t*5.)),ns(vec2(acr*9.+40.,along*4.-t*5.)))-.5;
      float jit=h1(gl_FragCoord.xy+fract(t)*61.); for(int i=1;i<=36;i++){ float s=(float(i)-jit)/36.; float a=texture2D(m,u-(f*s*.55+wob*s*.13)*A).r; g+=a*pow(max(1.-s,0.),1.7); near=max(near,a*exp(-s*13.)); }
      float ring=0.; for(int i=0;i<16;i++){ float a=float(i)*.3927; ring+=texture2D(m,u+vec2(cos(a),sin(a))*(i%2==0?.018:.045)*A).r; } ring/=16.; g/=13.2;
      float str=.45+.9*pow(ns(vec2(acr*34.,along*2.6-t*9.)),2.)+.5*ns(vec2(acr*80.,along*5.-t*16.)), fl=.86+.14*ns(vec2(t*13.,1.));
      vec3 hot=vec3(1.,.80,.72), mid=vec3(1.,.36,.20), far=vec3(.62,.16,.62); vec3 col=(mix(far,mid,smoothstep(.02,.45,g))*g*1.5*str+mid*ring*.9+hot*near*.8*(.6+.5*str))*fl;
      float rim=in0*pow(max(1.-ring,0.),1.5)*(1.1+.7*str); gl_FragColor=vec4(col*(1.-in0),rim*fl); }` })));
  const cU = { m: { value: plas.texture }, k: U.uPl }, back = quad('uniform sampler2D m; uniform float k; void main(){ vec4 p=texture2D(m,vN*.5+.5); gl_FragColor=vec4(p.rgb*k*1.15,1.); }', cU, -10, THREE.AdditiveBlending), front = quad('uniform sampler2D m; uniform float k; void main(){ vec2 u=vN*.5+.5; vec4 p=texture2D(m,u); gl_FragColor=vec4((vec3(1.,.42,.26)*p.a*.85+p.rgb*.22)*k,1.); }', cU, 41, THREE.AdditiveBlending);

  // ---------- Super Heavy V3: 72.3 m, 9 m across, three grid fins, open hot-stage truss, 33 engines
  const booster = new THREE.Group(), tex = steel.map.clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2.6); tex.needsUpdate = true;
  const skin = std(0xc9ccd0, 1, .34, { map: tex }), dk = std(0x202227, .6, .55), mt = std(0xb8bcc2, 1, .35), bk = std(0x101114, .2, .8);
  const add = (p, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  add(booster, new THREE.CylinderGeometry(4.5, 4.5, 69.5, 96, 1, true), skin, 0, -37.55); add(booster, new THREE.CylinderGeometry(4.44, 4.44, .3, 64), dk, 0, -2.9); add(booster, new THREE.CircleGeometry(4.4, 64).rotateX(Math.PI / 2), dk, 0, -71.4);
  for (const y of [-.12, -2.75]) add(booster, new THREE.CylinderGeometry(4.5, 4.5, .24, 96, 1, true), mt, 0, y);
  { const n = 48, i = new THREE.InstancedMesh(new THREE.BoxGeometry(.14, 2.8, .2), mt, n), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), qq = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1); for (let k = 0; k < n; k++) { const a = k / n * 6.2832; q.setFromAxisAngle(Y, a).multiply(qq.setFromAxisAngle(Z, k % 2 ? .2 : -.2)); i.setMatrixAt(k, m.compose(new THREE.Vector3(Math.sin(a) * 4.42, -1.45, Math.cos(a) * 4.42), q, new THREE.Vector3(1, 1, 1))); } booster.add(i); }
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) { const f = new THREE.Group(), p = []; for (let k = 0; k <= 7; k++) p.push(box(5.2, .75, .07, 2.6, 0, -2.4 + k * .686), box(.07, .75, 4.8, k * .743, 0, 0)); add(f, mergeGeometries(p), dk, .3); add(f, new THREE.CylinderGeometry(.5, .5, 1.6, 20).rotateZ(Math.PI / 2), mt, -.3); f.position.set(Math.sin(a) * 4.5, -6.4, Math.cos(a) * 4.5); f.rotation.y = a - Math.PI / 2; booster.add(f); }
  for (const a of [.75, -.75, 2.4, -2.4]) add(booster, new THREE.CapsuleGeometry(.55, 20, 6, 16), mt, Math.sin(a) * 4.5, -59, Math.cos(a) * 4.5);
  for (const s of [-1, 1]) add(booster, box(.5, 58, .22), mt, s * 1.2, -34, 4.42);
  { const b = new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .64, 1.7, 20, 1, true), std(0x7d7c80, 1, .4, { side: THREE.DoubleSide }), 33), m = new THREE.Matrix4(); let k = 0; for (const [n, r] of [[3, .95], [10, 2.35], [20, 3.85]]) for (let j = 0; j < n; j++) { const a = j / n * 6.2832; b.setMatrixAt(k++, m.makeTranslation(Math.sin(a) * r, -72, Math.cos(a) * r)); } booster.add(b); }
  booster.visible = false; scene.add(booster);

  // ---------- launch tower with chopsticks, launch mount. y = 0 is the ship's base while stacked; the ground is 90 m below
  const pad = new THREE.Group(), GY = -90, tz = -24, tr = [], col = std(0x3a3f48, .6, .6), T = 148;
  const strut = (a, b, w) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.BoxGeometry(w, A.distanceTo(B), w); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); const c = A.add(B).multiplyScalar(.5); return g.translate(c.x, c.y, c.z); };
  for (const x of [-6, 6]) for (const z of [-6, 6]) tr.push(box(1.3, T, 1.3, x, GY + T / 2, tz + z));
  for (let i = 0; i < 12; i++) { const y = GY + i * 12.3, y2 = y + 12.3; for (const s of [-6, 6]) { tr.push(strut([-6, y, tz + s], [0, y2, tz + s], .55), strut([6, y, tz + s], [0, y2, tz + s], .55), strut([-6, y2, tz + s], [6, y2, tz + s], .7), strut([s, y, tz - 6], [s, y2, tz + 6], .55), strut([s, y2, tz - 6], [s, y2, tz + 6], .7)); } }
  add(pad, mergeGeometries(tr), col); add(pad, box(9, 6, 9), col, 0, GY + T + 2, tz);
  const mount = [box(20, 3, 20, 0, -77, 0)]; for (const x of [-8, 8]) for (const z of [-8, 8]) mount.push(box(2.6, 14, 2.6, x, -84, z)); add(pad, mergeGeometries(mount), std(0x555960, .5, .65));
  add(pad, new THREE.CylinderGeometry(5.4, 5.4, 1.6, 48, 1, true), std(0x55585e, .5, .6, { side: THREE.DoubleSide }), 0, -75);
  const tanks = []; for (let i = 0; i < 7; i++) tanks.push(new THREE.CylinderGeometry(4.5, 4.5, 28, 32).translate(48 + (i % 4) * 12, GY + 14, -70 - (i > 3 ? 14 : 0))); add(pad, mergeGeometries(tanks), std(0xd4d6d8, .3, .5));
  // the arms run either side of the ship, tops level with the undersides of the catch pins
  const arms = [-1, 1].map(s => { const a = new THREE.Group(), p = []; for (const y of [0, -3.6]) for (const x of [-.55, .55]) p.push(box(.32, .32, 32, x, y - .2, 16)); for (let i = 0; i < 9; i++) { const z = i * 3.5 + .5; p.push(strut([-.55, -.2, z], [-.55, -3.8, z + 3.5], .2), strut([.55, -.2, z], [.55, -3.8, z + 3.5], .2), box(1.1, .2, .2, 0, -.2, z), box(1.1, .2, .2, 0, -3.8, z)); } p.push(box(1.0, .16, 13, 0, 0, 24)); add(a, mergeGeometries(p), std(0x23262c, .5, .6)); a.position.set(s * 4.75, 38.9, tz + 1); pad.add(a); return { a, s }; });
  add(pad, box(13.5, 9, 3), col, 0, 37, tz + 6.5); pad.visible = false; scene.add(pad);

  // billowing smoke at the pad
  const puffT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 40; i++) { const a = i * 2.4, d = Math.sqrt(i / 40) * 40, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 12 + i % 5 * 3, q = g.createRadialGradient(x, y - 3, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(205,208,215,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const smoke = Array.from({ length: 90 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false })); s.visible = false; s.renderOrder = 2; scene.add(s); return { s, t: 9, a: i * 2.399, r: .5 + (i * 37 % 100) / 100 }; }); let next = 0, due = 0;

  const shade = new THREE.Mesh(new THREE.PlaneGeometry(44, 44).rotateX(-Math.PI / 2), fixed(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 20, 128, 128, 126); r.addColorStop(0, 'rgba(20,8,4,.85)'); r.addColorStop(.25, 'rgba(20,8,4,.6)'); r.addColorStop(1, 'rgba(20,8,4,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })() }))); shade.visible = false; scene.add(shade);
  const pt = new THREE.Vector3(), B = { v: new THREE.Vector3(), on: false }; let go = 0;
  return {
    pad, booster, sky,
    detach() { if (B.on) return; B.on = true; B.v.set(0, -3, 0); },
    // P = current scene values, or null in the plain studio
    update(P, t, dt, amount) {
      const on = !!P, u = U; sky.visible = on; shade.visible = !!P?.mars; shade.position.set(body.position.x, -.6, 0); u.uT.value = t; if (!on) { pad.visible = booster.visible = mist.visible = back.visible = front.visible = false; uHeat.value = 0; for (const p of smoke) p.s.visible = false; return; }
      const space = smooth(P.alt, 9e3, 8.5e4), wide = lerp(1, 2.1, smooth(P.alt, 500, 2e4)), tf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * wide; go = P.alt < 45e3 ? 0 : go + dt * space * 7000; u.uR.value.set(tf * cam.aspect, tf); u.uLook.value = -P.look; u.uCam.value.setFromMatrix4(cam.matrixWorld); u.uAlt.value = P.alt; u.uH.value = P.mars ? Math.max(1, cam.position.y + .6) : cam.position.y - GY; u.uMars.value = P.mars ? 1 : 0; u.uGo.value = go;
      const near = P.alt < 900 && !P.mars && !P.fall; pad.visible = near && P.pad !== 0; pad.position.y = -P.alt; for (const { a, s } of arms) a.rotation.y = s * (1 - (P.grab || 0)) * .42;
      mist.visible = P.alt > 700 && P.alt < 11000; mistU.k.value = smooth(P.alt, 700, 1800) * (1 - smooth(P.alt, 6500, 11000)) * .75; mistU.v.value += dt * (P.fall ? -5 : P.up ? 9 : -7);
      // booster
      if (P.boost) { B.on = false; booster.visible = true; booster.quaternion.copy(body.quaternion); booster.position.copy(pt.set(0, 0, 0).applyMatrix4(body.matrixWorld)); } else if (B.on) { B.v.y -= dt * 9; booster.position.addScaledVector(B.v, dt); booster.rotateZ(dt * .22); booster.rotateX(-dt * .1); if (booster.position.y < -420) { B.on = false; booster.visible = false; } } else booster.visible = false;
      // smoke
      const blow = near && P.alt < 330 ? Math.max(P.bo || 0, (P.en || 0) * .35 * (P.alt < 120 ? 1 : 0)) : 0; due += dt * blow * 26; while (due > 1) { due--; smoke[next++ % smoke.length].t = 0; }
      for (const p of smoke) { p.t += dt; const k = p.t / 5.5; p.s.visible = k < 1 && near; if (!p.s.visible) continue; const d = 9 + 62 * (1 - Math.exp(-p.t * .8)) * p.r; p.s.position.set(Math.cos(p.a) * d, GY - P.alt + 7 + k * 26 * p.r, Math.sin(p.a) * d * .5 + 2); p.s.scale.setScalar(16 + 38 * Math.sqrt(k)); p.s.material.opacity = Math.min(1, p.t * 3) * (1 - k) * .85; p.s.material.rotation = p.a + p.t * .12; const w = Math.exp(-p.t * 1.5) * blow; p.s.material.color.setRGB(1, 1 - w * .3, 1 - w * .55); }
      const pl = u.uPl.value = (P.pl || 0) * amount; uHeat.value = pl; back.visible = front.visible = pl > .01;
    },
    // silhouette pass, then the plasma itself at a third of screen size
    prepass(t, hide) {
      if (!back.visible) return; const v = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(8, v.x / 3 | 0), h = Math.max(8, v.y / 3 | 0); if (plas.width !== w || plas.height !== h) { plas.setSize(w, h); mask.setSize(w, h); }
      const kids = scene.children.map(o => o.visible), inner = hide.map(o => o.visible); scene.children.forEach(o => { if (o !== body) o.visible = false; }); hide.forEach(o => o.visible = false); scene.overrideMaterial = white; renderer.setRenderTarget(mask); renderer.render(scene, cam); scene.overrideMaterial = null; scene.children.forEach((o, i) => o.visible = kids[i]); hide.forEach((o, i) => o.visible = inner[i]);
      pU.t.value = t; pU.asp.value = cam.aspect; pt.set(0, 30, 0).applyMatrix4(body.matrixWorld).project(cam); pU.c.value.set(pt.x * .5 + .5, pt.y * .5 + .5); { const a = pt.clone(), b = new THREE.Vector3(0, 45, 0).applyMatrix4(body.matrixWorld).project(cam), dx = (b.x - a.x) * cam.aspect, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; pU.dir.value.set(dx / l, dy / l); } renderer.setRenderTarget(plas); renderer.render(pScene, pCam); renderer.setRenderTarget(null);
    }
  };
}
