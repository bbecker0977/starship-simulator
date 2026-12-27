import * as THREE from 'three';
import { small } from './surface.js';
// How water looks: waves, the sky and the Sun in them, and a mirrored picture of the ship, the tower and the smoke. WHERE there is water is decided by the ground that calls waterLook().
// G.water: 0 = only a glint of the Sun, 1 = sky and waves, 2 to 4 = the mirrored picture too, sharper with every step
export const WU = { uWq: { value: 1 }, uWi: { value: 3 }, uWp: { value: .001 }, tRf: { value: null }, uRm: { value: new THREE.Matrix4() }, uRe: { value: new THREE.Vector3() }, uRk: { value: 0 }, tDome: { value: null }, uDome: { value: 0 } };
// for reflections: the clouds in the direction d (axes of the scene), colour already multiplied by how much they cover
export const CLOUDS_LOW = 'uniform sampler2D tDome; uniform float uDome; vec4 cloudsLow(vec3 d){ if(uDome<=0.) return vec4(0.); d=normalize(vec3(d.x,max(d.y,.004),d.z)); return texture2D(tDome,d.xz/(1.+d.y)*.5+.5)*uDome; }';
// Needs before it: NOISE, uSun, uW, uT, uAx and vec3 skyLow(vec3 direction), which gives the colour of the sky without the Sun.
// e = metres east and north, X = the point as seen from the camera (scene axes), d = the way the eye looks, t = how far, base = the lit colour of the water itself, lit = 0 in the shade, calm = 1 for ponds and lagoons, tilt = slope of the surface to the east and north where it is a model with waves of its own
export const WATER = `
uniform float uWq,uWi,uWp,uRk; uniform sampler2D tRf; uniform mat4 uRm; uniform vec3 uRe;
// The slope of the surface: ten sizes of waves from 60 m down to half a metre. What is smaller than a dot of the picture can't be drawn as a wave any more; it goes into rest, how rough the water looks from here
vec2 swell(vec2 p, float fp, float total, out float rest){ vec2 s=vec2(0.); float L=61., an=2.75, a=sqrt(total*.2); rest=0.; int N=uWq<1.5?6:uWq<2.5?8:10; for(int i=0;i<10;i++){ float w=i<N?smoothstep(.42,.12,fp/L):0.; if(w>0.){ vec2 v=vec2(cos(an),sin(an)); float k=6.2831853/L, q=dot(p,v)*k-sqrt(9.81*k)*uT+(ns(p/(L*1.9)+float(i)*13.7)-.5)*7.; float gr=.25+1.5*ns(p/(L*4.3)+float(i)*7.9-uT*.02); /* waves come in groups */ s+=v*w*a*gr*(cos(q)+.35*cos(2.*q)); } rest+=(1.-w*w)*a*a*.55; L*=.60; an+=i%2==0?1.72:-1.31; } return s; }
vec3 waterLook(vec2 e, vec3 X, vec3 d, float t, vec3 base, float lit, float calm, vec2 tilt){
  float total=(.0015+.0034*uWi)*mix(1.,.10,calm), fp=t*uWp/sqrt(clamp(-d.y,.012,1.)), rest; vec2 g=swell(e,fp,total,rest)+tilt; vec3 n=normalize(vec3(uAx.x*g.x+uAx.y*g.y,1.,uAx.y*g.x-uAx.x*g.y)); if(dot(n,-d)<.01) n=normalize(n-d*(.01+dot(n,d)));
  float sg=sqrt(rest), c=clamp(dot(n,-d),0.,1.), F=.02+.98*pow(1.-c,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5)); vec3 r=reflect(d,n); r.y=abs(r.y)+sg*.55*(1.-abs(r.y)); r=normalize(r); vec3 sky=skyLow(r);
  if(uRk>0.){ // the thing in the mirror stands about as far away as the ship does. Waves draw a reflection out into a tall column: seen at a low angle they throw it far up and down, but hardly to the sides
    float far=clamp(length((X+uRe).xz),12.,4000.), near=far/(far+t); vec3 r2=mix(reflect(d,vec3(0.,1.,0.)),r,.85); vec2 pr=.5*vec2(length(vec3(uRm[0].x,uRm[1].x,uRm[2].x)),length(vec3(uRm[0].y,uRm[1].y,uRm[2].y))); vec4 q=vec4(0.); float ws=0.;
    for(int i=-1;i<2;i++){ float o=float(i)*1.1, w=exp(-o*o*.5); ws+=w; vec3 k=r2; k.y=abs(k.y+o*sg*1.6)+.001; vec4 m=uRm*vec4(X+uRe+normalize(k)*far,1.); vec2 uv=m.xy/max(m.w,1e-3)*.5+.5, ed=smoothstep(vec2(0.),vec2(.03),min(uv,1.-uv)); if(m.w>0.&&ed.x*ed.y>0.) q+=textureGrad(tRf,uv,vec2(.0012+2.*sg*max(-d.y,.01)*near*pr.x,0.),vec2(0.,.006+1.6*sg*near*pr.y))*ed.x*ed.y*w; }
    q*=uRk/ws; sky=sky*(1.-q.a)+pow(max(q.rgb,0.),vec3(2.2)); }
  // the Sun: how many of the small facets are turned just so that they throw it into the eye
  vec3 h=normalize(uSun-d); vec2 z=h.xz/max(h.y,.05)-n.xz/max(n.y,.05); float v2=rest*.5+.00035, sun=exp(-dot(z,z)/(2.*v2))/(6.2831853*v2)/(4.*max(-d.y,.06)*pow(max(h.y,.1),4.))*(.02+.98*pow(1.-max(dot(h,uSun),0.),5.));
  vec3 warm=mix(vec3(1.,.55,.25),vec3(1.,.95,.86),smoothstep(.02,.35,uSun.y)); return mix(base,sky,F)+warm*min(sun*3.6,5.)*lit*smoothstep(-.01,.05,uSun.y)*(1.-.97*uW.x);
}`;

export function createMirror(renderer, scene, cam) {
  let tex = null, n = 0; const M = new THREE.Matrix4(), V = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), q = new THREE.Vector4(), pl = new THREE.Plane(), nm = new THREE.Matrix3(), buf = new THREE.Vector2(), UP = new THREE.Vector3(0, 1, 0), S = [0, 0, .3, .55, 1];
  const drop = () => { tex?.dispose(); tex = null; WU.tRf.value = null; WU.uRk.value = 0; };
  const tiny = []; let isTiny; const seek = o => { if (!o.visible || o.isLight) return; if (o.isMesh && !o.children.length && isTiny(o)) { tiny.push(o); o.visible = false; return; } for (const c of o.children) seek(c); };
  return { drop,
    // floor = height of the water in the scene, hide = what is left out, aim = tells the smoke where the camera is
    draw(level, floor, hide, aim) {
      renderer.getDrawingBufferSize(buf); const k = S[level], pr = renderer.getPixelRatio(), w = Math.max(16, Math.round(buf.y * k * cam.aspect)), h = Math.max(16, Math.round(buf.y * k)); if (w > buf.x || h > buf.y) return; if (level === 2 && tex && n++ & 1) { WU.uRk.value = 1; return; }
      if (!tex || tex.image.width !== w || tex.image.height !== h) { drop(); tex = new THREE.FramebufferTexture(w, h); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; }
      const p0 = cam.position.clone(), q0 = cam.quaternion.clone(), was = hide.map(o => o.visible), sh = renderer.shadowMap.needsUpdate, bg = scene.background, sc = renderer.getScissorTest(), auto = cam.matrixAutoUpdate;
      cam.matrixWorld.extractBasis(x, y, z); x.set(-x.x, x.y, -x.z); y.y *= -1; z.y *= -1; y.normalize(); z.normalize(); x.crossVectors(y, z); V.makeBasis(x, y, z); cam.position.y = 2 * floor - p0.y; cam.quaternion.setFromRotationMatrix(V); cam.updateMatrixWorld(); WU.uRm.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); WU.uRe.value.copy(p0);
      // everything below the water is cut off by tilting the near plane of the camera into its surface (Lengyel)
      pl.setFromNormalAndCoplanarPoint(UP, x.set(0, floor + .02, 0)).applyMatrix4(cam.matrixWorldInverse, nm.getNormalMatrix(cam.matrixWorldInverse)); const e = cam.projectionMatrix.elements; M.copy(cam.projectionMatrix); q.set((Math.sign(pl.normal.x) + e[8]) / e[0], (Math.sign(pl.normal.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); const f = 2 / (pl.normal.x * q.x + pl.normal.y * q.y + pl.normal.z * q.z + pl.constant * q.w); e[2] = pl.normal.x * f; e[6] = pl.normal.y * f; e[10] = pl.normal.z * f + 1; e[14] = pl.constant * f; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      for (const o of hide) o.visible = false; isTiny = small(cam, h, 3); seek(scene); /* specks that the waves blur away anyway */ renderer.shadowMap.needsUpdate = false; scene.background = null; aim(); renderer.setViewport(0, 0, w / pr, h / pr); renderer.setScissor(0, 0, w / pr, h / pr); renderer.setScissorTest(true);
      try { renderer.render(scene, cam); renderer.copyFramebufferToTexture(tex); { const gl = renderer.getContext(); renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(tex).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D); renderer.state.unbindTexture(); } /* three doesn't make the smaller copies after a copy, and a rough sea reads only those */ WU.tRf.value = tex; WU.uRk.value = 1; }
      finally { for (const o of tiny) o.visible = true; tiny.length = 0; hide.forEach((o, i) => { o.visible = was[i]; }); renderer.shadowMap.needsUpdate = sh; scene.background = bg; cam.position.copy(p0); cam.quaternion.copy(q0); cam.projectionMatrix.copy(M); cam.projectionMatrixInverse.copy(M).invert(); cam.updateMatrixWorld(); cam.matrixAutoUpdate = auto; renderer.setScissorTest(sc); }
    } };
}
