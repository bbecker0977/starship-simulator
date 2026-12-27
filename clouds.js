import * as THREE from 'three';
import { toXZ } from './earth.js';
// The clouds: real volumes in the air between two heights, worked out along every line of sight, so they look right from below, from inside, from above and from the side. They drift with the wind over the ground, on the same grid of metres
// east and north as the map. Above about 60 km the painted clouds and the day's satellite picture take over (earth.js).
// Drawn small and put over the picture in up to three layers: their shadows on the ground (shade), everything beyond the vehicle (far) and what is between it and the camera (near). Heights, sizes and brightness are chosen after ordinary cloud types, by eye.
const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v = value => ({ value });
export const HIGH = [45e3, 75e3];                                        // camera heights between which the volumes hand over to the painted clouds
const LW = 48000, LS = 5200, LD = 940, LF = 290, LI = 77000, CIR = 9400, f1 = x => x.toFixed(1);           // metres after which each noise repeats: where clouds stand, their lumps, their edges, the wisps close by, the ice clouds; and the height of those
// s = size against the picture, n = steps along a line of sight, l = steps towards the Sun, px = most dots it may work out
const LEVEL = [null, { s: .25, n: 30, l: 3, px: 1.3e5 }, { s: .34, n: 44, l: 4, px: 3.2e5 }, { s: .5, n: 64, l: 5, px: 9.5e5 }, { s: .67, n: 96, l: 6, px: 2.2e6 }];

// where clouds stand (r: evenly spread between 0 and 1, so that "more than 1 - c" covers just the part c of the sky), how tall they grow (g) and the streaks of the ice clouds (b). Also read by the processor, for the light on the ship
const N = 256, chart = (() => {
  // slopes instead of heights at the corners of each grid, and the place bent by a coarser pattern before it is looked up: otherwise the squares of the grid show as clouds with straight walls
  let s = 77; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, layer = (fx, fy) => { const g = Float32Array.from({ length: fx * fy }, () => rnd() * 6.2831853); return (x, y) => { x *= fx; y *= fy; const i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, h = (a, b) => { const t = g[((i + a) % fx + fx) % fx + ((j + b) % fy + fy) % fy * fx]; return Math.cos(t) * (p - a) + Math.sin(t) * (q - b); }, u = p * p * p * (p * (p * 6 - 15) + 10), w = q * q * q * (q * (q * 6 - 15) + 10); return lerp(lerp(h(0, 0), h(1, 0), u), lerp(h(0, 1), h(1, 1), u), w); }; };
  const bend = f => { const a = layer(f, f), b = layer(f, f), c = layer(f * 3, f * 3), d = layer(f * 3, f * 3); return (x, y) => [x + (a(x, y) + .4 * c(x, y)) * .4 / f, y + (b(x, y) + .4 * d(x, y)) * .4 / f]; }, warp = bend(11);
  const A = [[8, .5], [17, .6], [31, .42], [57, .22]].map(([f, a]) => [layer(f, f), a]), B = [[6, .5], [13, .4], [29, .2]].map(([f, a]) => [layer(f, f), a]), C = [[4, .45], [9, .3], [23, .17], [59, .08]].map(([f, a]) => [layer(f, f * 3), a]), sum = (l, x, y, w) => { if (w) [x, y] = w(x, y); return l.reduce((q, [f, a]) => q + a * f(x, y), 0); };
  const even = l => { const o = Array.from(l.keys()).sort((a, b) => l[a] - l[b]), r = new Uint8Array(l.length); o.forEach((k, i) => { r[k] = i * 256 / l.length; }); return r; }, a = new Float32Array(N * N), b = new Float32Array(N * N), c = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = x + y * N, u = x / N, w = y / N; a[i] = sum(A, u, w, warp); b[i] = sum(B, u, w, warp); c[i] = sum(C, u, w); }
  const [r, g, q] = [a, b, c].map(even), d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { d[i * 4] = r[i]; d[i * 4 + 1] = g[i]; d[i * 4 + 2] = q[i]; d[i * 4 + 3] = 255; } return d;
});

const TRI = 'out vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,1.,1.); }';
// lumps (r: soft billows with worked-out edges) and curls (g), without a seam
const LUMPS = `precision highp float; in vec2 vN; uniform float z; out vec4 o;
  vec3 h3(vec3 p){ uvec3 q=uvec3(ivec3(p))*uvec3(1597334673u,3812015801u,2798796415u); uint n=(q.x^q.y^q.z); q=n*uvec3(1597334673u,3812015801u,2798796415u); return vec3(q)/4294967295.; }
  float grad(vec3 i,vec3 f,float w,vec3 c){ return dot(h3(mod(i+c,w))*2.-1.,f-c); }
  float perlin(vec3 p,float w){ p*=w; vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); vec2 e=vec2(1.,0.); return mix(mix(mix(grad(i,f,w,e.yyy),grad(i,f,w,e.xyy),u.x),mix(grad(i,f,w,e.yxy),grad(i,f,w,e.xxy),u.x),u.y),mix(mix(grad(i,f,w,e.yyx),grad(i,f,w,e.xyx),u.x),mix(grad(i,f,w,e.yxx),grad(i,f,w,e.xxx),u.x),u.y),u.z); }
  float cells(vec3 p,float w){ p*=w; vec3 i=floor(p),f=p-i; float m=9.; for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int k=-1;k<=1;k++){ vec3 c=vec3(x,y,k), e=c+h3(mod(i+c,w)+37.)-f; m=min(m,dot(e,e)); } return 1.-min(1.,sqrt(m)); }
  float re(float a,float b,float c,float d,float e){ return d+(a-b)/(c-b)*(e-d); }
  void main(){ vec3 p=vec3(vN*.5+.5,z); float a=perlin(p,4.)*.62+perlin(p,8.)*.31+perlin(p,16.)*.155; a=clamp(a*.85+.5,0.,1.); float w1=cells(p,4.),w2=cells(p,9.),w3=cells(p,18.),w4=cells(p,33.);
    float body=re(a,0.,1.,w1*.55+w2*.3,1.), carve=w2*.6+w3*.28+w4*.12; o=vec4(clamp(re(body,(1.-carve)*.42,1.,0.,1.),0.,1.),clamp(w2*.5+w3*.32+w4*.18,0.,1.),0.,1.); }`;

// shared by everything that has to know where the clouds are
const HEAD = `precision highp float; precision highp sampler3D; in vec2 vN;
  uniform sampler2D tCh; uniform sampler3D tLu; uniform vec2 uR,uAx; uniform mat3 uCam; uniform float uH,uRad,uVo; uniform vec3 uSun; uniform vec4 uW,uF,uC0,uC1; uniform vec4 oW,oL,oD; uniform vec2 oF,oI,uSite,uLean; uniform vec4 uTor; uniform vec3 uA,uB;
  // uTor = where a tornado hangs from the clouds (east, north from the camera), how far they come down there in metres, and how closed they are round it; uLean = how far the wind pushes the upper part of a cloud ahead, for each metre up
  // uC0 = cover, base, top, how even the layer is; uC1 = ice clouds, density, darkness, how much of the haze is grey
  vec2 kE(vec3 d){ return vec2(-uAx.x*d.x-uAx.y*d.z,-uAx.y*d.x+uAx.x*d.z); }
  float high(float t,vec3 d){ return uH+d.y*t+t*t*(1.-d.y*d.y)/(2.*(uRad+uH)); }
  // where a line of sight crosses the height a: nearer and further, x > y when never
  vec2 cross_(float a,vec3 d){ float A=max((1.-d.y*d.y)/(2.*(uRad+uH)),1e-12), D=d.y*d.y-4.*A*(uH-a); if(D<0.) return vec2(1.,-1.); float q=-.5*(d.y+(d.y<0.?-1.:1.)*sqrt(D)), x=q/A, y=abs(q)<1e-9?x:(uH-a)/q; return vec2(min(x,y),max(x,y)); }
  float land_(vec3 d){ vec2 g=cross_(0.,d); return g.x<g.y&&g.x>0.?g.x:1e9; }
  vec2 span(vec3 d){ vec2 T=cross_(uC0.z,d); if(T.x>T.y||T.y<=0.) return vec2(1.,-1.); float a=max(T.x,0.), b=T.y; float lo=uC0.y-uTor.z; vec2 B=cross_(lo,d); if(B.x<=B.y){ if(uH<lo) a=max(a,B.y); else if(B.x>0.) b=min(b,B.x); } b=min(b,land_(d)); return vec2(a,min(b,2.2e5)); }
  // how far along this line of sight the vehicle is, and how far beside it (aside)
  float aside=0.; float split(vec3 d){ vec3 u=uB-uA; float a=dot(u,u), b=dot(u,d), c=dot(u,-uA), e=dot(d,-uA), q=max(a-b*b,1e-3), s=clamp((b*e-c)/q*-1.,0.,1.); if(a<1.) s=0.; vec3 p=uA+u*s; float v=max(0.,dot(p,d)); aside=length(p-d*v); return v; }
  float cover(vec2 k,out vec3 kind){ vec4 w3=textureLod(tCh,oW.xy*3.+k*3./${f1(LW)},0.), w=textureLod(tCh,oW.xy+k/${f1(LW)},0.), W=textureLod(tCh,oW.zw+vec2(k.x*.8-k.y*.6,k.x*.6+k.y*.8)/${f1(LW * 4.3)},0.); float far_=smoothstep(1.4e4,7e4,length(uSite+k)), c=max(uC0.x,.30*far_); c+=(W.r-.5)*.5*c*max(0.,1.15-c); kind=vec3(clamp(w.g*.75+w3.g*.5-.125,0.,1.),W.g,w3.b); c=clamp((w.r+(w3.r-.5)*.3*(1.-uC0.w)-(1.-c))/.36,0.,1.); /* a storm has no holes */ c=max(c,.9*smoothstep(.95,1.2,uC0.x)); if(uTor.w>0.) c=max(c,uTor.w*smoothstep(2600.,900.,length(k-uTor.xy))); return c; }
  // The same cloud has to come out from any distance: what a farther look leaves out (fine = 0: the worked-out edges, below 2: the wisps) stands in with its mean, MQ, or clouds would grow or vanish as one flies up to them
  const float MQ=.52; float near2=0.;
  float thick(vec3 e,float y,int fine,float near_){ float up_=max(0.,y-uC0.y); e.xy-=uLean*up_*(uTor.w>0.?smoothstep(300.,900.,up_):1.); vec2 f=vec2(.35,MQ); if(fine>0){ f=textureLod(tLu,oD.xyz+vec3(e.xy,y)/${f1(LD)},near_).rg; /* bulges: the whole cloud is pushed in and out by them */ e.xy+=(f-vec2(.35,MQ))*vec2(260.,-240.)*(1.-.5*uC0.w); y-=(f.y-MQ)*150.*smoothstep(0.,250.,up_); } vec2 l=textureLod(tLu,oL.xyz+vec3(e.xy,y)/${f1(LS)},near_*.8).rg; vec3 kind; float c=cover(e.xy+(l.yx-vec2(.5,.45))*vec2(1100.,-900.),kind); if(c<=0.) return 0.; float even=uC0.w, tall=kind.x, deep=uC0.z-uC0.y;
    // from flat rags over ordinary heaps to towers; the lumps break up their tops, and some hang higher than others
    float tp=mix(mix(.2,1.,pow(tall,mix(2.6,.75,kind.y)))*mix(.5,1.,c)*mix(.62,1.,smoothstep(.3,.72,l.y)),mix(.72,1.,tall),even), shut=smoothstep(.85,1.15,uC0.x), y0=uC0.y+(1.-even)*(1.-shut)*min(deep,1800.)*.3*smoothstep(.55,1.,kind.z)*(1.-kind.y)+shut*300.*l.y; if(uTor.z>0.){ float r=length(e.xy-uTor.xy)/720.; y0-=uTor.z*exp(-r*r)*(.75+.5*l.y); }
    float h=(y-y0)/(deep*tp+uC0.y-min(y0,uC0.y)); if(h<=0.||h>=1.) return 0.;
    float g=smoothstep(0.,.09,h)*smoothstep(1.,mix(.28,.72,even),h), cg=c*g; if(cg<.02) return 0.; float s=min(1.,l.x*1.25+mix(.1*even,.46,shut)); float n=clamp((s-(1.-cg))/cg,0.,1.)*mix(c,1.,.4); if(n<=0.) return n;
    float q=f.y; q=mix(1.-q,q,clamp(h*6.,0.,1.)); q=(1.-q)*mix(mix(.55,.9,kind.z),.5,even); n=clamp((n-q)/(1.-q),0.,1.);
    if(fine>1&&n>0.){ float r=textureLod(tLu,vec3(oF+e.xy/${f1(LF)},y/${f1(LF)}+oD.w),near_+1.).g; n=max(0.,n+(r-MQ)*1.5*n*(1.-n)*near2); } return n; }
  vec3 skyTint(vec3 d,out vec3 warm,out float low,out float day){ low=smoothstep(.42,.02,abs(uSun.y)); day=smoothstep(-.14,.16,uSun.y); low*=day; vec2 dh=d.xz/max(length(d.xz),1e-4), sh=uSun.xz/max(length(uSun.xz),1e-4); float air=exp(-uH/8500.); warm=vec3(1.,.55,.24); vec3 hz=mix(vec3(.70,.80,.90),vec3(.38,.58,.90),1.-air); return mix(hz,warm,low*(.25+.6*pow(max(dot(dh,sh),0.),3.))); }
  vec3 grey(){ return mix(vec3(.60,.65,.71),vec3(.15,.17,.20),uC1.z); }`;
const MARCH = HEAD + `
  layout(location=0) out vec4 oC; layout(location=1) out vec4 oT; uniform float uPart,uJ,uN,uWk,uWt; uniform vec3 uWv,uFl; uniform int uL;
  float ripple(vec3 p,float px){ float L=68.; vec3 e=p-uWv; float r=length(e); e/=max(r,1.); float q=(uWt-r)/L+.25*sin(e.x*3.+e.z*5.), i=floor(q), f=q-i, h=fract(sin(i*12.9898)*43758.5453); return uWk*(1.-2.*f)*smoothstep(0.,.12,f)*smoothstep(1.,.86,f)*(.4+.6*h)*smoothstep(-.3,.6,sin(e.x*4.+h*40.)+sin(e.z*4.7+h*23.)*.6)/(1.+r/900.)*smoothstep(L*.5,L*.15,px); }
  float hg(float c,float g){ return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.25; }
  void main(){
#ifdef DOME
    float rr=dot(vN,vN); if(rr>1.02) { oC=vec4(0.); oT=vec4(0.); return; } vec3 d=normalize(vec3(2.*vN.x,max(1.-rr,.002),2.*vN.y));
#else
    vec3 d=normalize(uCam*vec3(vN*uR,-1.));
#endif
    vec3 warm; float low,day; vec3 hz=skyTint(d,warm,low,day); hz=mix(hz,grey(),uC1.w); vec2 sp=span(d); vec2 k=kE(d); float cs=dot(d,uSun), sv=split(d), t0=sp.x, t1=sp.y;
    if(uPart>1.5) t1=min(t1,sv); else if(uPart>.5) t0=max(t0,sv);
    // the ice clouds: one thin sheet, high up
    float T=1., tc=0., wt=0.; vec3 L=vec3(0.); vec4 ice=vec4(0.); float ti=1e9; if(uC1.x>.01){ vec2 I=cross_(${f1(CIR)},d); if(I.x<=I.y){ ti=uH<${f1(CIR)}?I.y:I.x; if(ti<=0.||ti>land_(d)||uPart>1.5&&ti>sv||uPart>.5&&uPart<1.5&&ti<sv) ti=1e9; else { vec2 e=k*ti*uRad/(uRad+uH+ti*d.y); vec2 q=oI+e/${f1(LI)}; /* every factor from here on is a whole number: oI wraps round, and with any other the pattern would jump there */ q+=(textureLod(tCh,q*5.,1.).rg-.5)*.013; float a=textureLod(tCh,q,0.).b*.6+textureLod(tCh,q.yx*3.+.3,0.).b*.28+textureLod(tCh,q*11.,0.).b*.12; a=smoothstep(1.-uC1.x*.95,1.35-uC1.x*.5,a)*.62; a*=smoothstep(0.,700.,abs(uH-${f1(CIR)}))*exp(-ti/1.5e5);
          vec3 c=mix(vec3(1.,.99,.97),warm,low*.45)*(.72+.35*hg(cs,.6))*day; ice=vec4(mix(c,hz*day,1.-exp(-ti/1.1e5)),a); } } }
    if(ti<1e8&&uH>${f1(CIR)}&&ice.a>0.){ L+=ice.rgb*ice.a; T*=1.-ice.a; tc+=ti*ice.a; wt+=ice.a; }
    if(t1>t0){ /* the steps grow with the distance (+ a0, so that they also reach the end for a camera inside the layer, where sp.x = 0). Both parts, before and behind the vehicle, take the same steps, those of the whole line: how bright a cloud comes out depends a little on them, and the border between the parts showed as a line in the clouds */ float a0=60., kk=pow(max((sp.y+a0)/(sp.x+a0),1.0001),1./uN)-1., t=(sp.x+a0)*pow(1.+kk,floor(max(0.,log((t0+a0)/(sp.x+a0))/log(1.+kk)-.001)))-a0, j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uJ);
      vec3 sunC=mix(vec3(1.,.97,.92),warm*vec3(1.05,.95,.9),low*.85)*day*(1.-.8*uC1.z), skyC=mix(vec3(.44,.56,.74),warm*.55+vec3(.1,.12,.2),low*.5)*(day*.98+.02), baseC=mix(vec3(.36,.40,.47),vec3(.050,.058,.072),uC1.z)*(day*.985+.015); float ph[3]; for(int i=0;i<3;i++){ float q=pow(.55,float(i)); ph[i]=mix(hg(cs,-.15*q),hg(cs,.72*q),.62); }
      float deep=uC0.z-uC0.y, up=max(uSun.y,.06), sig=uC1.y;
      for(float i=0.;i<uN;i++){ float ds=(t+a0)*kk; float x=t+ds*j; if(x>t1||T<.012) break; t+=ds; if(x<t0) continue; float y=high(x,d); vec2 e=k*x*uRad/(uRad+uH+x*d.y); float lod=clamp(log2(x*.0022*(uN>50.?1.:1.6)/7.),0.,4.); near2=smoothstep(5e3,2e3,x); float n=thick(vec3(e,y),y,x<5e3?2:x<6e4?1:0,lod); /* from high up the air is too clear to hide where the look ends (span): there they thin out */ n*=mix(1.,smoothstep(2.15e5,1.1e5,x),smoothstep(1e4,3e4,uH));
        if(uWk>.01&&n>0.){ n*=1.-.5*ripple(d*x,x*.0015); }
        if(n>.003){ float od=0., q=45., s=0.; vec2 sk=kE(uSun); for(int m=0;m<uL;m++){ s+=q*.5; vec3 pl=vec3(e+sk*s,y+up*s); if(pl.z>uC0.z) break; od+=thick(pl,pl.z,m<2&&uL>3&&x<3e4?1:0,lod)*q; s+=q*.5; q*=2.1; } od*=sig*.62; float lit=ph[0]*exp(-od)+ph[1]*.62*exp(-od*.38)+ph[2]*.42*exp(-od*.12);
          float h=clamp((y-uC0.y)/deep,0.,1.), below=(uC0.z-y)*uC0.x*uC0.w*sig*.05; vec3 amb=mix(baseC,skyC,clamp(.12+1.1*h,0.,1.)*exp(-below)); amb*=.62+.38*exp(-n*2.); vec3 c=sunC*lit*(1.-.45*exp(-n*7.)*(1.-max(cs,0.)))*2.35+amb*.92; if(uW.z>.01){ vec3 q3=d*x-uFl; c+=uW.z*vec3(.62,.68,.9)*(.10+1.5*exp(-dot(q3.xz,q3.xz)/3.5e6)); }
          float tau=x/4.2e4*exp(-.5*(uH+y)/8500.), hA=1.-exp(-tau); c=mix(c,hz*day,hA); float a=1.-exp(-n*sig*ds); L+=T*a*c; tc+=T*a*x; wt+=T*a; T*=1.-a; } } }
    if(ti<1e8&&uH<=${f1(CIR)}&&ice.a>0.){ L+=T*ice.rgb*ice.a; tc+=T*ice.a*ti; wt+=T*ice.a; T*=1.-ice.a; }
    float A=1.-T; float e=max(asin(clamp(d.y,-1.,1.)),0.), fg=clamp(uF.a*6.,0.,1.)*exp(-e*5.)*exp(-uH/8500.); L=mix(L,uF.rgb*day*A,fg); if(A>.985){ L/=A; A=1.; } oC=vec4(L,A); oT=vec4(wt>0.?tc/wt:2e4,0.,0.,1.); }`;
const BLEND = `precision highp float; in vec2 vN; layout(location=0) out vec4 o; uniform sampler2D tC,tT,tP; uniform vec2 px,uR,pR; uniform mat3 uCam,pCam; uniform vec3 mv; uniform float keep;
  void main(){ vec2 u=vN*.5+.5; vec4 c=texture(tC,u), a=c, b=c, m=vec4(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ vec4 q=texture(tC,u+vec2(x,y)*px); a=min(a,q); b=max(b,q); m+=q*(x==0?2.:1.)*(y==0?2.:1.)/16.; }
    if(keep<=0.){ o=m; return; } float t=texture(tT,u).r; vec3 p=normalize(uCam*vec3(vN*uR,-1.))*t+mv, l=p*pCam; vec2 w=l.xy/max(-l.z,1e-4)/pR; if(l.z>=0.||max(abs(w.x),abs(w.y))>1.){ o=m; return; } vec4 h=texture(tP,w*.5+.5), g=(b-a)*.35+.004; o=mix(m,clamp(h,a-g,b+g),keep); }`;
const DEPTH = 'uniform vec2 uNF; float dep(float t){ float z=t/length(vec3(vN*uR,1.)); return z>=uNF.y?1.:clamp(uNF.y*(z-uNF.x)/(z*(uNF.y-uNF.x)),0.,1.); }';
const OVER = HEAD + DEPTH + `out vec4 o; uniform sampler2D tC,tB; uniform float uPart,most; vec3 show(vec3 l,float a){ return a<.001?vec3(0.):min(pow(max(l/a,0.),vec3(1./2.2)),vec3(1.))*a; }
  void main(){ vec4 c=texture(tC,vN*.5+.5); float a=c.a*uVo; if(a<.002) discard; vec3 q=pow(max(c.rgb/c.a,0.),vec3(1./2.2));
    // the part before the vehicle: beside the vehicle both parts together have to look like one cloud, so what lies behind (tB, already in the picture) is taken into account
    if(uPart>1.5){ split(normalize(uCam*vec3(vN*uR,-1.))); float w=smoothstep(60.,160.,aside); a=min(a,mix(most,1.,w)); vec3 l=c.rgb/c.a*a; vec4 b=texture(tB,vN*.5+.5)*uVo; gl_FragDepth=0.; o=vec4(mix(show(l,a),max(vec3(0.),show(l+(1.-a)*b.rgb,1.-(1.-a)*(1.-b.a))-(1.-a)*show(b.rgb,b.a)),w),a); return; }
   
    { vec3 d=normalize(uCam*vec3(vN*uR,-1.)); vec2 s=span(d), I=cross_(${f1(CIR)},d); float t=s.y>s.x?s.x:1e9; if(uC1.x>.01&&I.x<=I.y){ float ti=uH<${f1(CIR)}?I.y:I.x; if(ti>0.) t=min(t,ti); } gl_FragDepth=dep(max(t,split(d))); }
    o=vec4(min(q,vec3(1.))*a,a); }`;
const SHADE = HEAD + DEPTH + `out vec4 o; void main(){ vec3 d=normalize(uCam*vec3(vN*uR,-1.)); float t=land_(d); if(t>4e5) discard; vec2 e=kE(d)*t*uRad/(uRad+uH+t*d.y); float mid=mix(uC0.y,uC0.z,.3), up=max(uSun.y,.12), s=0.; for(int i=0;i<3;i++){ float y=mix(uC0.y,uC0.z,.14+.2*float(i)); s+=thick(vec3(e+kE(uSun)*y/up,y),y,0,clamp(log2(t/4e3),0.,4.)); }
    float low=smoothstep(.02,.2,uSun.y), sh=1.-exp(-s*2.6), far_=exp(-t/4.5e4), hz=(1.-exp(-t/3.4e4))*uC1.w*.85*exp(-uH/6e3); float k=1.-.58*sh*low*far_; float a=(1.-(1.-hz)*pow(k,1./2.2))*uVo; if(a<.003) discard;
    float day=smoothstep(-.14,.16,uSun.y); gl_FragDepth=dep(t*max(.35,1.-3./max(uH,3.1))*.996); o=vec4(pow(grey()*day,vec3(1./2.2))*hz*uVo,a); }`;
// for reflections: the clouds in the direction d (axes of the scene), colour already multiplied by how much they cover
export const CLOUDS_LOW = 'uniform sampler2D tDome; uniform float uDome; vec4 cloudsLow(vec3 d){ if(uDome<=0.) return vec4(0.); d=normalize(vec3(d.x,max(d.y,.004),d.z)); return texture2D(tDome,d.xz/(1.+d.y)*.5+.5)*uDome; }';

export function createClouds(renderer, scene, U, WV) {
  const map = new THREE.DataTexture(chart(), N, N); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.generateMipmaps = true; map.needsUpdate = true; const D = map.image.data;
  const M = 128, lumps = new THREE.WebGL3DRenderTarget(M, M, M, { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false }); Object.assign(lumps.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
  const C = { tCh: v(map), tLu: v(lumps.texture), uVo: U.uVo, uR: U.uR, uAx: U.uAx, uCam: U.uCam, uH: v(100), uRad: U.uRad, uSun: U.uSun, uW: U.uW, uF: U.uF, uC0: v(new THREE.Vector4(0, 1100, 1900, 0)), uC1: v(new THREE.Vector4(0, .03, 0, 0)), oW: v(new THREE.Vector4()), oL: v(new THREE.Vector4()), oD: v(new THREE.Vector4()), oF: v(new THREE.Vector2()), uLean: v(new THREE.Vector2()), uTor: v(new THREE.Vector4()), oI: v(new THREE.Vector2()), uSite: v(new THREE.Vector2()), uA: v(V()), uB: v(V()), uNF: v(new THREE.Vector2(.1, 1e4)), uWk: WV.uWk, uWt: WV.uWt, uWv: WV.uWv, uFl: v(V(0, 0, 1e6)), uJ: v(0), uN: v(64), uL: v(5) };
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const flat = new THREE.Camera(), raw = (fragmentShader, uniforms, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'in vec3 position; ' + TRI, fragmentShader, ...o });
  const job = m => { const s = new THREE.Scene(), q = new THREE.Mesh(tri, m); q.frustumCulled = false; s.add(q); s.m = m; return s; }, sLump = job(raw(LUMPS, { z: v(0) })), sFar = job(raw(MARCH, { ...C, uPart: v(0) })), sNear = job(raw(MARCH, { ...C, uPart: v(2) })), sDome = job(raw(MARCH, { ...C, uH: v(5), uPart: v(0), uN: v(26), uL: v(3), uJ: v(0) }, { defines: { DOME: 1 } })), sBlend = job(raw(BLEND, { tC: v(null), tT: v(null), tP: v(null), px: v(new THREE.Vector2()), uR: U.uR, pR: v(new THREE.Vector2()), uCam: U.uCam, pCam: v(new THREE.Matrix3()), mv: v(V()), keep: v(0) }));
  const layer = (frag, order, o = {}) => { const m = new THREE.Mesh(tri, raw(frag, { ...C, tC: v(null), tB: v(null), uPart: v(0), most: v(1), ...o.u }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: true, ...o.m })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; m.onBeforeRender = (r, s, c) => { C.uNF.value.set(c.near, c.far); }; scene.add(m); return m; };
  const shade = layer(SHADE, -1.5), far = layer(OVER, -1), near = layer(OVER, 39, { m: { depthTest: false }, u: { uPart: v(2), most: v(.93) } });
  const half = (w, h, two) => new THREE.WebGLRenderTarget(w, h, { count: two ? 2 : 1, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  let level = 3, shadows = true, slices = 0, fade = 0, dome = null, tick = 0, turn = 0; const drift = V(), slots = new Map(), low = { tDome: v(null), uDome: v(0) }, vp = new THREE.Vector4(), size = new THREE.Vector2(), here = V();
  const fr = x => x - Math.floor(x), SLOW = .55;      // the wide pattern that thickens and thins the field lags behind the clouds, so on their way they grow and dissolve by themselves
  // the place of the camera (metres east, north and height) as a place in each of the noises
  const place = (E, No, H) => { const x = E - drift.x, y = No - drift.z, X = E - drift.x * SLOW, Y = No - drift.z * SLOW; C.oW.value.set(fr(x / LW), fr(y / LW), fr((X * .8 - Y * .6) / LW / 4.3), fr((X * .6 + Y * .8) / LW / 4.3)); C.oI.value.set(fr((E - drift.x * 1.6) / LI), fr((No - drift.z * 1.6) / LI)); C.oL.value.set(fr(x / LS), fr(y / LS), fr(drift.y * .4 / LS), 0); C.oD.value.set(fr((x - drift.x * .12) / LD), fr((y - drift.z * .12) / LD), fr(-drift.y / LD), fr(-drift.y / LF)); C.oF.value.set(fr((x - drift.x * .2) / LF), fr((y - drift.z * .2) / LF)); C.uSite.value.set(E, No); };
  const texel = (u, w, k) => { u = fr(u) * N - .5; w = fr(w) * N - .5; const i = Math.floor(u), j = Math.floor(w), h = (a, b) => D[((a + N) % N + (b + N) % N * N) * 4 + k] / 255; return lerp(lerp(h(i, j), h(i + 1, j), u - i), lerp(h(i, j + 1), h(i + 1, j + 1), u - i), w - j); };
  // the part of the sky covered over a place, 0 to 1: the same sum as cover() above
  const over = (E, No, vol = C.uC0.value.x) => { const x = E - drift.x, y = No - drift.z, X = E - drift.x * SLOW, Y = No - drift.z * SLOW; let c = Math.max(vol, .3 * smooth(Math.hypot(E, No), 1.4e4, 7e4)); c += (texel((X * .8 - Y * .6) / LW / 4.3, (X * .6 + Y * .8) / LW / 4.3, 0) - .5) * .5 * c * Math.max(0, 1.15 - c); return Math.max(.9 * smooth(vol, .95, 1.2), clamp((texel(x / LW, y / LW, 0) + (texel(x * 3 / LW, y * 3 / LW, 0) - .5) * .3 * (1 - C.uC0.value.w) - 1 + c) / .36, 0, 1)); };
  // where the field stands when the page opens: somewhere with clouds over the launch site, now and for the next twenty minutes of wind (e, n = where to), neither shut nor empty
  const begin = (e, n) => { const x0 = drift.x, z0 = drift.z; let best = 9; const at = V(); for (let i = 0; i < 300 && best > .06; i++) { drift.x = Math.random() * LW * 4; drift.z = Math.random() * LW * 4; const x = drift.x, z = drift.z; let bad = 0; for (let k = 0; k < 7; k++) { let s = 0; for (let j = 0; j < 13; j++) { const r = j ? 900 + 1700 * (j % 2) : 0, a = j * .5236; s += over(r * Math.cos(a), r * Math.sin(a), .42) / 13; } bad += Math.max(0, .3 - s) + Math.max(0, s - .7); if (!k) bad += Math.abs(s - .48) * .5; drift.x += e * 2200; drift.z += n * 2200; } if (bad < best) { best = bad; at.set(x, 0, z); } } drift.x = at.x + x0; drift.z = at.z + z0; };
  let begun = false;
  const draw3 = (s, rt, z) => { renderer.setRenderTarget(rt, z); renderer.render(s, flat); };
  const guard = f => { const rt = renderer.getRenderTarget(), sh = renderer.shadowMap.needsUpdate, ac = renderer.autoClear; renderer.shadowMap.needsUpdate = false; renderer.autoClear = false; try { f(); } finally { renderer.setRenderTarget(rt); renderer.shadowMap.needsUpdate = sh; renderer.autoClear = ac; } };
  const slotOf = (id, w, h) => { let s = slots.get(id); if (!s) slots.set(id, s = { march: half(w, h, true), hist: [half(w, h), half(w, h)], i: 0, cam: new THREE.Matrix3(), R: new THREE.Vector2(), at: null, seen: 0 }); if (s.march.width !== w || s.march.height !== h) { s.march.setSize(w, h); for (const q of s.hist) q.setSize(w, h); s.at = null; } s.seen = tick; return s; };
  function pass(id, sc, w, h, keep, at) {
    const s = slotOf(id, w, h), b = sBlend.m.uniforms; let k = 0; if (keep && s.at && tick - s.last < 4) { const [dx, dz] = toXZ(at.x - s.at.x - drift.x + s.dx, at.z - s.at.z - drift.z + s.dz); b.mv.value.set(dx, at.y - s.at.y, dz); if (b.mv.value.length() < 2500) k = .9; } C.uJ.value = keep ? fr(turn * .618034) : 0; draw3(sc, s.march);
    b.tC.value = s.march.textures[0]; b.tT.value = s.march.textures[1]; b.tP.value = s.hist[s.i].texture; b.px.value.set(1 / w, 1 / h); b.pCam.value.copy(s.cam); b.pR.value.copy(s.R); b.keep.value = k; s.i ^= 1; draw3(sBlend, s.hist[s.i]); s.cam.copy(U.uCam.value); s.R.copy(U.uR.value); (s.at ??= V()).copy(at); s.dx = drift.x; s.dz = drift.z; s.last = tick; return s.hist[s.i].texture;
  }
  // tornado = { E, N, low, wall }: where the clouds reach down, see uTor
  let torn = null;
  return { far, near, shade, noise: C.tLu, set tornado(t) { torn = t; }, dome: low, wantDome: false, drift, sun: 1, map, get level() { return level; }, get ready() { return slices >= M; },
    // 0 = off (the flat painted sky), 1 to 4; and whether they throw shadows on the ground
    quality(l, s = shadows) { level = clamp(+l || 0, 0, 4); shadows = !!+s; },
    // one bite of the preparations; false when all is done
    warm() { if (slices > M) return false; guard(() => { if (slices < M) for (let i = 0; i < 8; i++) { sLump.m.uniforms.z.value = (slices + .5) / M; draw3(sLump, lumps, slices++); } else { slices++; const t = half(4, 4, true), q = half(4, 4); renderer.setRenderTarget(t); for (const s of [sFar, sNear, sDome]) renderer.compile(s, flat); renderer.setRenderTarget(q); renderer.compile(sBlend, flat); renderer.setRenderTarget(null); t.dispose(); q.dispose(); sLump.m.dispose(); } }); return true; },
    // once a picture: W = the weather as it is up there, wind in metres a second, dt = seconds of the scene
    step(W, wind, dt, real, on, flash) { tick++; turn = (turn + 1) % 1024; const w = Math.min(60, 8 + 1.1 * W.wind) /* up there it blows about twice as hard as on the ground, and without the gusts */, l = Math.hypot(wind.x, wind.z) || 1, [e, n] = [-U.uAx.value.x * wind.x - U.uAx.value.y * wind.z, -U.uAx.value.y * wind.x + U.uAx.value.x * wind.z]; { const k = Math.min(.45, .12 + .02 * W.wind) * (1 - .6 * W.even); C.uLean.value.set(e / l * k, n / l * k); } if (!begun) { begun = true; begin(e / l, n / l); } drift.x += e / l * w * dt; drift.z += n / l * w * dt; drift.y += (3 + .06 * W.wind) * dt;
      C.uC0.value.set(W.vol, W.base, W.top, W.even); C.uC1.value.set(W.ice, W.thick, W.dark, smooth(W.vol, .55, 1.05)); const want = level && slices > M && on ? 1 : 0; fade = real > .5 ? want : clamp(fade + Math.sign(want - fade) * real / .8, 0, 1); if (flash) C.uFl.value.copy(flash); this.flash = flash;
      if (!level) for (const [k, s] of slots) { s.march.dispose(); s.hist.forEach(q => q.dispose()); slots.delete(k); } else for (const [k, s] of slots) if (tick - s.seen > 900) { s.march.dispose(); s.hist.forEach(q => q.dispose()); slots.delete(k); } },
    // how strongly the volumes show for a camera at this height
    part: h => fade * (1 - smooth(h, ...HIGH)),
    // how much sunlight gets through to a place at this height
    light(E, No, alt, sun) { if (!fade || !sun) return 1; const { y: b, z: t } = C.uC0.value, up = Math.max(sun.y, .12), k = Math.max(0, b * 1.25 - alt) / up, e = -U.uAx.value.x * sun.x - U.uAx.value.y * sun.z, n = -U.uAx.value.y * sun.x + U.uAx.value.x * sun.z; return 1 - fade * .88 * smooth(over(E + e * k, No + n * k), .1, .8) * (1 - smooth(alt, b, lerp(b, t, .8))); },
    over,
    // is the sky in the direction d (axes of the scene) behind a cloud for the camera of the last picture? 0 to 1, roughly: for the names of the stars
    veil(d) { const vo = U.uVo.value, H = U.uH.value, { y: b, z: t } = C.uC0.value, A = (1 - d.y * d.y) / (2 * (U.uRad.value + H)) + 1e-12; let m = 0; if (vo > .01) for (const k of [.12, .3]) { const y = lerp(b, t, k); if (H > y) continue; const x = 2 * (y - H) / (d.y + Math.sqrt(d.y * d.y + 4 * A * (y - H))), en = U.uEN.value; m = Math.max(m, over(en.x + x * (-U.uAx.value.x * d.x - U.uAx.value.y * d.z), en.y + x * (-U.uAx.value.y * d.x + U.uAx.value.x * d.z))); } return vo * smooth(m, .1, .45); },
    // before a picture is drawn: works the clouds out for this camera. slot = name of a picture that comes every time (it may build on the one before), a and b = both ends of the vehicle in the scene
    draw(cam, slot, a, b) {
      const vo = U.uVo.value; far.visible = near.visible = shade.visible = false; low.uDome.value = this.wantDome && dome ? vo : 0; if (vo <= .001 || !level) return; const q = LEVEL[level], H = U.uH.value, en = U.uEN.value; C.uH.value = Math.max(1.2, H); place(en.x, en.y, H); if (torn) C.uTor.value.set(torn.E - en.x, torn.N - en.y, torn.low, torn.wall); else C.uTor.value.set(0, 0, 0, 0); here.set(en.x, H, en.y);
      renderer.getCurrentViewport(vp); let k = slot ? q.s : 1, w = vp.z, h = vp.w; if (slot) k *= Math.min(1, Math.sqrt(q.px / (w * h * k * k))); else { w = level > 2 ? 480 : 320; h = w * 9 / 16; } w = Math.max(16, Math.round(w * k)); h = Math.max(16, Math.round(h * k)); C.uN.value = slot ? q.n : Math.min(q.n, 40); C.uL.value = slot ? q.l : 3; C.uA.value.copy(a).sub(cam.position); C.uB.value.copy(b).sub(cam.position); if (this.flash) C.uFl.value.copy(this.flash).sub(cam.position);
      // is there cloud between the camera and the vehicle at all?
      const { y: lo, z: hi } = C.uC0.value, ys = [H, H + C.uA.value.y, H + C.uB.value.y], cut = Math.max(...ys) > lo && Math.min(...ys) < hi || (Math.min(...ys) < CIR && Math.max(...ys) > CIR && C.uC1.value.x > .01); sFar.m.uniforms.uPart.value = cut ? 1 : 0;
      guard(() => { far.material.uniforms.tC.value = pass(slot + 'f', sFar, w, h, !!slot, here); near.material.uniforms.tB.value = far.material.uniforms.tC.value; if (cut) near.material.uniforms.tC.value = pass(slot + 'n', sNear, w, h, !!slot, here); if (this.wantDome && slot === 'm' && tick % 6 === 0) { dome ??= half(256, 256, true); draw3(sDome, dome); low.tDome.value = dome.textures[0]; } });
      /* close to the vehicle a little of it always shines through; from far off (the free camera) thick cloud hides everything */ near.material.uniforms.most.value = lerp(.93, 1, smooth(Math.min(C.uA.value.length(), C.uB.value.length()), 600, 2000)); far.visible = true; near.visible = cut; shade.visible = shadows && H < 4e4;
    } };
}
