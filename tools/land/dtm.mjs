// lidar of 2018: ground height and height above ground, resampled to the 2 m grid
import fs from 'node:fs'; import zlib from 'node:zlib'; import {head,rng} from './cog.mjs'; import {lerc} from './lerc.mjs'; import {utm} from './mosaic.mjs'; import {B} from './fetch.mjs';
const W=(B.E1-B.E0)/2,H=(B.N1-B.N0)/2;
for(const c of ['dtm','hag']){const out=new Float32Array(W*H).fill(NaN),j=JSON.parse(fs.readFileSync(new URL('../data/st_3dep-lidar-'+c+'.json',import.meta.url)));
 for(const f of j.features){const u=Object.values(f.assets)[0].href,L=await head(u),t=L[0],w=t[256][0],h=t[257][0],nx=Math.ceil(w/512),X0=t[33922][3],Y0=t[33922][4],img=new Float32Array(w*h).fill(NaN);const lp=t[50674];
  const todo=t[324].map((_,i)=>i);await Promise.all(Array.from({length:8},async()=>{for(let q;(q=todo.pop())!=null;){if(!t[325][q])continue;let d=await rng(u,t[324][q],t[325][q]);if(d.toString('latin1',0,4)!=='Lerc')d=d[0]===0x28?zlib.zstdDecompressSync(d):zlib.inflateSync(d);const r=lerc(d),tx=q%nx*512,ty=(q/nx|0)*512;for(let y=0;y<512&&ty+y<h;y++)for(let x=0;x<512&&tx+x<w;x++){const v=r.o[y*512+x];if(v>-100&&v<500)img[(ty+y)*w+tx+x]=v}}}));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;const[E,N]=utm(-97.1573+(B.E0+x*2+1)/100055,25.9966+(B.N1-y*2-1)/110900),a=(E-X0)/2|0,b=(Y0-N)/2|0;if(E<X0||N>Y0||a>=w||b>=h)continue;const v=img[b*w+a];if(v===v)out[i]=v}
  console.log(f.id,lp)}
 let n=0,hist={};for(const v of out)if(v===v){n++;const k=Math.max(-3,Math.min(15,Math.floor(v*2)/2));hist[k]=(hist[k]||0)+1}console.log(c,'filled',(n/W/H).toFixed(3),Object.entries(hist).sort((a,b)=>a[0]-b[0]).map(x=>x.join(':')).join(' '));fs.writeFileSync(new URL('../data/'+c+'.raw',import.meta.url),Buffer.from(out.buffer))}
