import * as THREE from 'three';
import { toXZ, toEN } from './earth.js';
// The tornado of the absurd sideways storm, kilometres off. It sinks out of the clouds as a funnel, touches the ground and whirls up dust, wanders for a few minutes, then grows thin and crooked like a rope and dissolves. Then another one, somewhere else.
// Worked out along the line of sight like the clouds, with their noise (clouds.js). Size and life after ordinary tornadoes, by eye: about 90 m wide at the ground, 12 m/s.
const { clamp, smoothstep: smooth } = THREE.MathUtils, v = value => ({ value }), rr = (a, b) => a + Math.random() * (b - a);
const GROW = 28, ROPE = 45;                                             // seconds it takes to come down, and to die
export function createTornado(scene, U, noise) {
  // c = its foot, from the camera; hgt = height of the clouds; tip = how far up the point of the funnel is (1 = still in the clouds); fat, bend, op = width, crookedness, how solid; dust = whirl at the ground
  const T = { uCam: U.uCam, uR: U.uR, uSun: U.uSun, uW: U.uW, tLu: noise, c: v(new THREE.Vector3()), hgt: v(600), tip: v(1), fat: v(1), bend: v(1), op: v(0), dust: v(0), t: v(0), spin: v(0), z: v(.9999) };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: T, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'in vec3 position; uniform float z; out vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,z,1.); }',
    fragmentShader: `precision highp float; precision highp sampler3D; in vec2 vN; out vec4 o; uniform mat3 uCam; uniform vec2 uR; uniform vec3 uSun,c; uniform vec4 uW; uniform sampler3D tLu; uniform float hgt,tip,fat,bend,op,dust,t,spin;
      vec2 axis(float h){ float k=1.-h; return bend*vec2(sin(h*3.4+t*.21)*k*95.-k*k*130.,cos(h*2.7-t*.17)*k*70.+sin(h*6.1+t*.33)*k*h*60.); }
      float wide(float h){ float f=smoothstep(tip-.03,tip+.34,h); return fat*f*(46.+75.*h*h+300.*smoothstep(.35,1.,h)*smoothstep(.35,1.,h)); }
      // x = the funnel, y = the dust round its foot, z = distance to either
      vec3 at(vec3 p){ float h=p.y/hgt; vec2 q=p.xz-axis(clamp(h,0.,1.)); float r=length(q), w=wide(h), a=spin*(1.+.25*h)+h*5., s=sin(a), k=cos(a); vec2 e=vec2(k*q.x-s*q.y,s*q.x+k*q.y); float m=max(w,8.);
        float n=textureLod(tLu,vec3(e.x,p.y*.35-t*3.,e.y)/620.+.37,0.).g*.65+textureLod(tLu,vec3(e.x,p.y*.5-t*6.,e.y)/190.,0.).g*.35, x=r/m+(.62-n)*1.05; float f=w<2.?0.:smoothstep(1.12,.72,x)*smoothstep(tip-.02,tip+.12,h);
        float D=150.*fat+30., y=p.y/(85.*(.4+.6*dust)); float d=0.; if(dust>.01&&y<1.6){ float u=r/D; d=dust*smoothstep(1.25,.25,length(vec2(u,y*.8))+(.6-n)*1.3); }
        return vec3(f,d,max(4.,min(w<2.?1e4:r-m*1.25,dust>.01?length(vec2(max(0.,r-D*1.3),max(0.,p.y-130.))):1e4))); }
      void main(){ vec3 d=normalize(uCam*vec3(vN*uR,-1.)); vec2 e=-c.xz; float R=900., A=dot(d.xz,d.xz), B=dot(e,d.xz), C=dot(e,e)-R*R, q=B*B-A*C; if(q<0.||A<1e-6) discard; q=sqrt(q); float a=max(0.,(-B-q)/A), b=(-B+q)/A; float y0=c.y/d.y, y1=(c.y+hgt)/d.y; a=max(a,min(y0,y1)); b=min(b,max(y0,y1)); if(b<=a) discard;
        float x=a+6.*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), Tr=1.; vec3 L=vec3(0.); float day=smoothstep(-.14,.16,uSun.y); vec2 sd=normalize(uSun.xz+1e-4);
        for(int i=0;i<56;i++){ if(x>b||Tr<.02) break; vec3 p=d*x-c; vec3 s=at(p); float st=clamp(s.z*.75,9.,220.), h=p.y/hgt, f=s.x*smoothstep(.95,.38,h)*smoothstep(.95,.38,h), n=f*.030+s.y*.012; if(n>.0002){ float al=1.-exp(-n*st); vec2 k=p.xz-axis(clamp(h,0.,1.)); float side=dot(k,sd)/max(wide(h),30.); vec3 col=mix(vec3(.215,.225,.245),vec3(.37,.385,.41),clamp(.42+.38*side,0.,1.)); col=mix(col,vec3(.33,.30,.27),s.y*.012/n*.8); col+=uW.z*vec3(.20,.22,.28); L+=Tr*al*col; Tr*=1.-al; } x+=st; }
        float far_=1.-exp(-length(c.xz)/11000.), al=(1.-Tr)*op; if(al<.004) discard; vec3 col=mix(L/(1.-Tr),vec3(.40,.42,.45),far_)*(day*.93+.07); o=vec4(col*al,al); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 1.2; mesh.userData.back = true; mesh.visible = false; scene.add(mesh);
  // t = age, stay = how long it stands on the ground, E, N = metres from the launch site, way = the way it goes
  let s = null, wait = 6; const p = [0, 0];
  // seen by whatever camera draws just now
  mesh.onBeforeRender = (r, sc, cam) => { if (!s) return; const e = U.uEN.value, [x, z] = toXZ(s.E - e.x, s.N - e.y), H = U.uH.value; T.c.value.set(x, -H, z); T.op.value = s.op * (1 - smooth(H, T.hgt.value * .7, T.hgt.value)); const n = cam.near, f = cam.far, d = Math.max(n * 1.01, Math.hypot(x, z) - 500); T.z.value = Math.min(.99999, d >= f ? 1 : (f + n) / (f - n) - 2 * f * n / ((f - n) * d)); };
  return { mesh, get now() { return s; }, get wait() { return wait; }, soon() { wait = 0; },
    // want = is it the weather for one, base = height of the clouds, look = the way the camera looks and wind = the way the wind blows, both in the scene, here = P
    step(dt, want, base, look, wind, here) {
      if (!here) { mesh.visible = false; return; }
      if (!s) { mesh.visible = false; if (!want || (wait -= dt) > 0) return;
        // in view, about 3 km beyond the launch site, and it crosses the picture
        const l = Math.hypot(look.x, look.z) || 1, a = rr(-.35, .35), x = look.x / l * Math.cos(a) - look.z / l * Math.sin(a), z = look.x / l * Math.sin(a) + look.z / l * Math.cos(a), [e, n] = toEN(x, z), [we, wn] = toEN(wind.x, wind.z), D = rr(2600, 3600); s = { t: 0, stay: rr(150, 230), end: 0, op: 0, way: Math.atan2(wn, we) + rr(-.6, .6), turn: 0, E: e * D, N: n * D, fat: rr(.8, 1.35), T: rr(0, 60) }; s.E -= Math.cos(s.way) * 700; s.N -= Math.sin(s.way) * 700; }
      s.t += dt; s.T += dt; if (s.end || !want || s.t > GROW + s.stay || Math.hypot(s.E, s.N) > 9000) s.end += dt * (want ? 1 : 1.8); const q = clamp(s.end / ROPE, 0, 1), down = smooth(s.t, 0, GROW);
      // it wanders, but never comes nearer to the launch site than about 1.5 km
      s.turn += (rr(-1, 1) * .05 - s.turn * .25) * Math.sqrt(dt); s.way += s.turn * dt; { const r = Math.hypot(s.E, s.N) || 1, k = 1 - smooth(r, 1500, 2400), out = Math.atan2(s.N, s.E), d = Math.atan2(Math.sin(out - s.way), Math.cos(out - s.way)); s.way += d * k * Math.min(1, dt * .3); } const speed = 12 * (.4 + .6 * down); s.E += Math.cos(s.way) * speed * dt; s.N += Math.sin(s.way) * speed * dt;
      const touch = smooth(s.t, GROW * .8, GROW * 1.35); T.t.value = s.T; T.spin.value = (T.spin.value + dt * 1.5) % (Math.PI * 200); T.hgt.value = base * 1.7;      // its upper part widens and thins out into the clouds, so no edge shows where it comes out of them
      // it dies the way it came: thinner, more and more crooked, the dust sinks, and what is left of it draws up into the clouds
      T.tip.value = (1 - down) * 1.02 - .06 + (1 - down) * down * .10 * Math.sin(s.T * 1.3) + smooth(q, .55, 1) * .95; T.fat.value = s.fat * (.45 + .55 * down) * (1 - .80 * smooth(q, 0, .7)); T.bend.value = .55 + .25 * Math.sin(s.T * .07) + 1.5 * smooth(q, .05, .8); T.dust.value = touch * (1 - smooth(q, .1, .55)); s.op = smooth(s.t, 0, 7) * (1 - smooth(q, .6, 1));
      mesh.visible = !here.mars && here.alt < 14000 && s.op > .003; if (q >= 1) { s = null; wait = rr(25, 60); mesh.visible = false; } } };
}
