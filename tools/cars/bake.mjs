import{load}from'./glb.mjs';import{seen}from'./seen.mjs';import{draw,sheet}from'./ras.mjs';import{MeshoptSimplifier as MS}from'meshoptimizer';import fs from'fs';await MS.ready;
// colour (sRGB 0-255), kind: 0 paint 1 glass 2 matt dark/plastic 3 metal 4 headlamp 5 tail lamp 6 steel sheet (Cybertruck)
const lin=c=>c;
const CARS={
 cyber:{f:'a686ae',len:5.683,yaw:0,m:{body:[6,170,172,174],panoramic:[1,16,18,20],headlight:[4,235,240,245],blackglossy:[2,20,21,23],kaca:[1,14,16,18],black:[2,30,31,33],redlight:[5,170,16,14],material_0:[2,22,22,24],bankaret:[2,24,24,26],velg:[3,58,60,64]}},
 pickup:{f:'c2d411',len:5.60,yaw:0,tex:p=>{const[r,g,b]=p,mx=Math.max(r,g,b);if(r>28&&r>1.7*g&&r>1.7*b)return[0,0,0,0].fill(255,1);return null}},
 suv:{f:'2866ef',len:4.75,yaw:Math.PI/2,m:{dust_void:[2,14,14,15],dust_glass_rim:[2,14,14,15],dust_glass:[1,20,23,26],dust_body:[0,255,255,255]}},
 sedan:{f:'7fd6e1',len:4.72,yaw:Math.PI/2,m:{solar_void:[2,14,14,15],solar_glass_rim:[2,14,14,15],solar_glass:[1,20,23,26],solar_body:[0,255,255,255],'07_-_Default':[2,30,30,32]}}};
const out={};const cells=[];
for(const[name,C]of Object.entries(CARS)){const parts=load(`../obja/glb/${C.f}.glb`,true);let P=[],N=[],K=[];
 for(const p of parts){const m=p.mat.name,fix=C.m?.[m]||C.m?.[m.replace(/ /g,'_')];for(let i=0;i<p.idx.length;i+=3){const a=[p.idx[i],p.idx[i+1],p.idx[i+2]];let k=fix;if(!k){// mean of the picture over the triangle
   let s=[0,0,0],n=0,red=0;for(const[u,v]of[[.34,.33],[.6,.2],[.2,.6],[.2,.2],[.5,.4],[.4,.1],[.1,.4],[.8,.1],[.1,.8],[.1,.1]]){const w=1-u-v,U=p.uv[a[0]*2]*w+p.uv[a[1]*2]*u+p.uv[a[2]*2]*v,V=p.uv[a[0]*2+1]*w+p.uv[a[1]*2+1]*u+p.uv[a[2]*2+1]*v,e=(((Math.floor(V*512)%512)+512)%512*512+((Math.floor(U*512)%512)+512)%512)*4,c=[p.img[e],p.img[e+1],p.img[e+2]];if(C.tex?.(c))red++;s=s.map((x,j)=>x+c[j]);n++}s=s.map(x=>x/n);const mx=Math.max(...s),red2=s[0]>1.7*s[1]&&s[0]>60;
   const zc=a.reduce((q,i)=>q+p.pos[i*3+2]/3,0),xc=Math.abs(a.reduce((q,i)=>q+p.pos[i*3]/3,0)),yc=a.reduce((q,i)=>q+p.pos[i*3+1]/3,0);if(C.tex&&zc<-104&&xc>30&&yc>4&&yc<22)k=[5,150,18,16];else if(C.tex&&red>=5)k=[0,255,255,255];else if(C.tex&&s[0]>1.35*s[1])k=[2,26,26,28];else if(C.tex)k=[s[2]>s[0]*1.25&&mx>40?1:mx>150?4:2,...s];else if(/headl/.test(m))k=red2?[5,150,20,18]:mx>120?[4,...s]:[2,...s];else if(/tier/.test(m))k=[2,26,26,28];else k=[mx>150?3:2,...s]}
   for(const q of a){P.push(p.pos[q*3],p.pos[q*3+1],p.pos[q*3+2]);N.push(...(p.nor?p.nor.subarray(q*3,q*3+3):[0,1,0]))}K.push(k)}}
 // turn so that the front looks along +z, to size, wheels on the ground
 const cy=Math.cos(C.yaw),sy=Math.sin(C.yaw);for(let i=0;i<P.length;i+=3)for(const A of[P,N]){const x=A[i],z=A[i+2];A[i]=x*cy+z*sy;A[i+2]=-x*sy+z*cy}
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];P.forEach((x,i)=>{lo[i%3]=Math.min(lo[i%3],x);hi[i%3]=Math.max(hi[i%3],x)});const s=C.len/(hi[2]-lo[2]);P=P.map((x,i)=>(x-(i%3===1?lo[1]:(lo[i%3]+hi[i%3])/2))*s);
 const top=C.f==='2866ef'?1.5:9;const hit=seen(P,K.length);for(let t=0;t<K.length;t++)if(K[t][0]===2&&Math.min(P[t*9+1],P[t*9+4],P[t*9+7])>top)hit[t]=0;const keep=[];for(let t=0;t<K.length;t++)if(hit[t]>1)keep.push(t);
 console.log(name,K.length,'->',keep.length,'size',hi.map((h,i)=>((h-lo[i])*s).toFixed(2)).join(' '));
 // parts the model shows from both sides: turn them to the side they are seen from
 let nf=0;for(const t of keep)if(hit.back[t]>hit[t]/2){nf++;const o=t*9;for(let c=0;c<3;c++){[P[o+c],P[o+3+c]]=[P[o+3+c],P[o+c]];[N[o+c],N[o+3+c]]=[N[o+3+c],N[o+c]]}for(let c=0;c<9;c++)N[o+c]*=-1}console.log('  turned',nf,'seen from both sides',keep.filter(t=>Math.min(hit.back[t],hit[t]-hit.back[t])>hit[t]*.25).length);
 // weld
 const map=new Map(),pos=[],att=[],idx=[],kk=[];for(const t of keep)for(let c=0;c<3;c++){const i=t*9+c*3,k=K[t],key=[P[i],P[i+1],P[i+2]].map(x=>Math.round(x*500)).join()+'|'+[N[i],N[i+1],N[i+2]].map(x=>Math.round(x*6)).join()+'|'+k[0]+'|'+k.slice(1).map(x=>x>>4).join();let j=map.get(key);if(j==null){j=pos.length/3;map.set(key,j);pos.push(P[i],P[i+1],P[i+2]);att.push(N[i],N[i+1],N[i+2],k[1]/255,k[2]/255,k[3]/255,k[0]);kk.push(k)}idx.push(j)}
 const L=[];for(const[tris,err]of[[5200,.004],[name==='cyber'||name==='pickup'?1300:2300,.03]]){const fp=new Float32Array(pos),fa=new Float32Array(att);let ix=new Uint32Array(idx),e=0;if(idx.length/3>tris){[ix,e]=MS.simplifyWithAttributes(ix,fp,3,fa,7,[.25,.25,.25,.5,.5,.5,.5],null,tris*3,err,tris<5000?['Permissive']:[])}
  if(ix.length/3>tris*1.6){[ix,e]=MS.simplifySloppy(ix,fp,3,null,tris*3,.2)}L.push(ix);console.log('  lod',ix.length/3,'err',e.toFixed(4));
  const T=[];for(let i=0;i<ix.length;i+=3){const g=[ix[i],ix[i+1],ix[i+2]],k=kk[g[0]],c=k[0]===0?[205,207,210]:k.slice(1);T.push({p:g.flatMap(q=>pos.slice(q*3,q*3+3)),n:g.flatMap(q=>att.slice(q*7,q*7+3)),c})}cells.push(draw(T,480,300,.7,.3),draw(T,480,300,.7+Math.PI,.25))}
 if(name==='cyber'){ // the mirrors and the long wiper are missing in the model
  const add=(x0,x1,y0,y1,z0,z1,k)=>{const v=(x,y,z)=>[x,y,z],f=[[[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[x1,y0,z1],[1,0,0]],[[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[x0,y0,z0],[-1,0,0]],[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0]],[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1]],[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1]]];const ix=[];for(const[a,b,c,d,n]of f){const o=pos.length/3;for(const p of[a,b,c,d]){pos.push(...p);att.push(...n,k[1]/255,k[2]/255,k[3]/255,k[0]);kk.push(k)}ix.push(o,o+1,o+2,o,o+2,o+3)}return ix};
  for(const s of[-1,1]){const m=[...add(Math.min(s*.95,s*1.2),Math.max(s*.95,s*1.2),1.17,1.33,1.02,1.12,[2,24,25,27])];L[0]=Uint32Array.from([...L[0],...m]);L[1]=Uint32Array.from([...L[1],...m])}
  const bar=[...add(-.62,-.03,1.85,1.93,.18,.42,[9,200,20,16]),...add(.03,.62,1.85,1.93,.18,.42,[10,20,50,200]),...add(-.66,.66,1.81,1.85,.15,.45,[2,20,20,22])];out.police={pos,att,kk,L:L.map(l=>Uint32Array.from([...l,...bar])),cop:1}}
 out[name]={pos,att,kk,L}}


// ---------- the far-off shape, built from cross sections: [z, bottom, shoulder, top, half width at the shoulder, at the top], and what covers the side windows and the top up to the next section
const g=[1,20,23,26],p=[0,255,255,255],d=[2,24,24,26],st=[6,170,172,174];
const SH={sedan:[[2.34,.35,.72,.76,.8,.76,p,p],[1.05,.28,.92,.97,.88,.78,g,g],[.2,.28,.95,1.43,.9,.6,g,p],[-1,.28,.97,1.45,.9,.6,g,g],[-1.85,.3,1,1.08,.88,.72,p,p],[-2.33,.4,.95,1,.82,.72]],
 suv:[[2.34,.42,.95,1,.88,.8,p,p],[1.25,.36,1.06,1.12,.92,.8,g,g],[.55,.36,1.08,1.62,.93,.68,g,p],[-1.95,.36,1.12,1.64,.93,.68,g,g],[-2.33,.45,1.1,1.2,.88,.76]],
 pickup:[[2.76,.55,1.2,1.24,.92,.86,p,p],[1.45,.5,1.28,1.34,.97,.86,g,g],[.7,.5,1.3,1.86,.98,.7,g,p],[-.8,.5,1.32,1.88,.98,.7,g,d],[-1.2,.5,1.3,1.34,.98,.9,p,d],[-2.78,.6,1.28,1.32,.96,.9]],
 cyber:[[2.83,.55,1,1.04,.93,.88,st,st],[2.05,.5,1.08,1.2,1,.84,g,g],[.32,.5,1.22,1.8,1.01,.7,g,g],[-.95,.5,1.3,1.62,1.01,.74,st,d],[-2.82,.62,1.3,1.33,.97,.84]]};
SH.police=SH.cyber;const WH={sedan:[1.42,-1.33,.33],suv:[1.42,-1.3,.35],pickup:[1.72,-1.6,.42],cyber:[1.9,-1.74,.44]};WH.police=WH.cyber;
for(const[name,S]of Object.entries(SH)){const o=out[name],ix=[],q=(a,b,c,e,k)=>{const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,j=o.pos.length/3;for(const t of[a,b,c,e]){o.pos.push(...t);o.att.push(...n.map(x=>x/l),k[1]/255,k[2]/255,k[3]/255,k[0]);o.kk.push(k)}ix.push(j,j+1,j+2,j,j+2,j+3)};
 const body=name==='cyber'||name==='police'?st:p,box=(x,y0,y1,z,r,k)=>{for(const s of[-1,1]){const X=s*x,w=s*.02;q([X+w,y0,z+(s>0?r:-r)],[X+w,y0,z-(s>0?r:-r)],[X+w,y1,z-(s>0?r:-r)],[X+w,y1,z+(s>0?r:-r)],k)}};
 S.forEach((a,i)=>{const b=S[i+1];if(!b)return;const[z,y0,y1,y2,w1,w2,ks,kt]=a,[Z,Y0,Y1,Y2,W1,W2]=b;for(const s of[1,-1]){const f=(A,B,C,D,k)=>s>0?q(A,B,C,D,k):q(B,A,D,C,k);f([s*w1,y0,z],[s*W1,Y0,Z],[s*W1,Y1,Z],[s*w1,y1,z],body);f([s*w1,y1,z],[s*W1,Y1,Z],[s*W2,Y2,Z],[s*w2,y2,z],ks)}q([-w2,y2,z],[w2,y2,z],[W2,Y2,Z],[-W2,Y2,Z],kt)});
 const F=S[0],R=S[S.length-1];for(const[c,s,lamp]of[[F,1,[4,235,240,245]],[R,-1,[5,170,16,14]]]){const[z,y0,y1,y2,w1,w2]=c,m=(a,b)=>s>0?q([-a,y0,z],[a,y0,z],[a,b,z],[-a,b,z],body):q([a,y0,z],[-a,y0,z],[-a,b,z],[a,b,z],body);m(w1,y2);const e=z+s*.03;if(name==='cyber'||name==='police')q([-s*w2,y2-.1,e],[s*w2,y2-.1,e],[s*w2,y2-.02,e],[-s*w2,y2-.02,e],lamp);else for(const t of[-1,1]){const a=t>0?w1-.32:-w1,b=t>0?w1:-w1+.32,[l,r]=s>0?[a,b]:[b,a];q([l,y1-.18,e],[r,y1-.18,e],[r,y1-.02,e],[l,y1-.02,e],lamp)}q([-s*w1,y0,e],[s*w1,y0,e],[s*w1,y0+.16,e],[-s*w1,y0+.16,e],d)}
 const[f,r,h]=WH[name];for(const z of[f,r]){box(S[1][4],0,h*2,z,h,d);q([-.9,0,z+h],[.9,0,z+h],[.9,h,z+h],[-.9,h,z+h],d);q([.9,0,z-h],[-.9,0,z-h],[-.9,h,z-h],[.9,h,z-h],d)}
 if(name==='police')for(const[x,k]of[[-.62,[9,200,20,16]],[.03,[10,20,50,200]]])q([x,1.92,.42],[x+.59,1.92,.42],[x+.59,1.92,.18],[x,1.92,.18],k);
 o.L[2]=Uint32Array.from(ix)}
// ---------- the file: length of the head, the head as JSON, then for each model and distance 16 bytes a corner (place in units of 0.1 mm as four 16-bit numbers, normal, colour with the kind of surface in the fourth byte) and 16-bit corner numbers
const head={},bufs=[];let at=0;const push=b=>{const o=at;bufs.push(b);at+=b.length;const pad=(4-at%4)%4;if(pad){bufs.push(Buffer.alloc(pad));at+=pad}return o};cells.length=0;
for(const name of['cyber','pickup','suv','sedan','police']){const o=out[name];head[name]=o.L.map(ix=>{const m=new Map(),v=[],I=new Uint16Array(ix.length);ix.forEach((q,i)=>{if(!m.has(q)){m.set(q,v.length);v.push(q)}I[i]=m.get(q)});const b=Buffer.alloc(v.length*16);v.forEach((q,i)=>{for(let c=0;c<3;c++){b.writeInt16LE(Math.round(o.pos[q*3+c]*1e4),i*16+c*2);b.writeInt8(Math.round(o.att[q*7+c]*127),i*16+8+c)}const k=o.kk[q];let kind=k[0];if(o.cop&&kind===6)kind=8;for(let c=0;c<3;c++)b[i*16+12+c]=Math.round(k[1+c]);b[i*16+15]=kind});
  const T=[];for(let i=0;i<ix.length;i+=3){const g=[ix[i],ix[i+1],ix[i+2]],k=o.kk[g[0]];T.push({p:g.flatMap(q=>o.pos.slice(q*3,q*3+3)),n:g.flatMap(q=>o.att.slice(q*7,q*7+3)),c:k[0]===0?[205,207,210]:k.slice(1)})}cells.push(draw(T,480,300,.7,.3),draw(T,480,300,.7+Math.PI,.25));console.log(name,v.length,ix.length/3);
  return[push(b),v.length,push(Buffer.from(I.buffer)),I.length]})}
sheet(cells,480,300,6,'../obja/b.jpg');const h=Buffer.from(JSON.stringify(head));const H=Buffer.concat([h,Buffer.alloc((4-h.length%4)%4,32)]),n=Buffer.alloc(4);n.writeUInt32LE(H.length);fs.writeFileSync('../sim/cars.bin',Buffer.concat([n,H,...bufs]));console.log('cars.bin',(at/1e3|0)+' kB');
