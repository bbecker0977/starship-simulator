// NAIP October 2024 -> one raw file, 1 m cells, 4 bands (r g b nir), rows from north
import fs from 'node:fs'; import zlib from 'node:zlib'; import {head,rng} from './cog.mjs'; import {B} from './fetch.mjs';
export function utm(lonD,latD){const a=6378137,f=1/298.257222101,k0=.9996,e2=f*(2-f),ep=e2/(1-e2),r=Math.PI/180,p=latD*r,l=(lonD+99)*r,s=Math.sin(p),c=Math.cos(p),N=a/Math.sqrt(1-e2*s*s),T=(s/c)**2,C=ep*c*c,A=l*c,M=a*((1-e2/4-3*e2*e2/64-5*e2**3/256)*p-(3*e2/8+3*e2*e2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2*e2/256+45*e2**3/1024)*Math.sin(4*p)-35*e2**3/3072*Math.sin(6*p));return[k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120)+5e5,k0*(M+N*s/c*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720))]}
const W=B.E1-B.E0,H=B.N1-B.N0,out=Buffer.alloc(W*H*4),G=64;
const j=JSON.parse(fs.readFileSync(new URL('../data/stac.json',import.meta.url)));const year=process.argv[2]||'2024';
// grid of projected points every 64 m, linear in between
const gx=W/G+1,gy=H/G+1,P=new Float64Array(gx*gy*2);for(let y=0;y<gy;y++)for(let x=0;x<gx;x++){const[u,v]=utm(-97.1573+(B.E0+x*G)/100055,25.9966+(B.N1-y*G)/110900);P[(y*gx+x)*2]=u;P[(y*gx+x)*2+1]=v}
if(process.argv[1].endsWith('mosaic.mjs')){
for(const f of j.features.filter(f=>String(f.properties['naip:year'])===year)){const u=f.assets.image.href,L=await head(u),o=L[0][33922],full=L[0][33550][0],t=L[1],w=t[256][0],h=t[257][0],px=full*L[0][256][0]/w,X0=o[3],Y0=o[4],nx=Math.ceil(w/512),cache=new Map();
 const need=new Set();const at=(x,y)=>{const gx0=Math.min(gx-2,x/G|0),gy0=Math.min(gy-2,y/G|0),a=x/G-gx0,b=y/G-gy0,q=(gy0*gx+gx0)*2;const m=k=>(P[q+k]*(1-a)+P[q+2+k]*a)*(1-b)+(P[q+gx*2+k]*(1-a)+P[q+gx*2+2+k]*a)*b;return[(m(0)-X0)/px-.5,(Y0-m(1))/px-.5]};
 for(let y=0;y<H;y+=32)for(let x=0;x<W;x+=32){const[a,b]=at(x,y);if(a>=0&&b>=0&&a<w-1&&b<h-1)need.add((b/512|0)*nx+(a/512|0))}
 for(let q of [...need])for(const d of[1,nx,nx+1,-1,-nx])if(t[324][q+d])need.add(q+d);
 const img=Buffer.alloc(w*h*4),todo=[...need];console.log(f.id,'tiles',todo.length);
 await Promise.all(Array.from({length:8},async()=>{for(let q;(q=todo.pop())!=null;){if(!t[325][q])continue;const d=zlib.inflateSync(await rng(u,t[324][q],t[325][q])),tx=q%nx,ty=q/nx|0;for(let y=0;y<512;y++){const r=y*2048;for(let i=4;i<2048;i++)d[r+i]+=d[r+i-4];if(ty*512+y<h)d.copy(img,((ty*512+y)*w+tx*512)*4,r,r+Math.min(512,w-tx*512)*4)}}}));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const[a,b]=at(x+.5,y+.5);if(a<0||b<0||a>=w-1||b>=h-1)continue;const i=a|0,k=b|0,p=(k*w+i)*4;if(!img[p]&&!img[p+1]&&!img[p+2])continue;const fa=a-i,fb=b-k;for(let c=0;c<4;c++)out[(y*W+x)*4+c]=(img[p+c]*(1-fa)+img[p+4+c]*fa)*(1-fb)+(img[p+w*4+c]*(1-fa)+img[p+w*4+4+c]*fa)*fb+.5}
}
fs.writeFileSync(new URL(`../data/naip${year}.raw`,import.meta.url),out);console.log('ok')}
