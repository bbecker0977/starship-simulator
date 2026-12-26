import fs from 'node:fs'; import zlib from 'node:zlib'; import {B} from './fetch.mjs'; import {png} from './png.mjs';
const W=(B.E1-B.E0)/2,H=(B.N1-B.N0)/2,N=W*H,F=n=>{const b=fs.readFileSync(`data/${n}.raw`);return new Float32Array(b.buffer,b.byteOffset,b.length/4)};
const clamp=(v,a,b)=>v<a?a:v>b?b:v,sm=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
// 1 m photo -> 2 m
const rgb=new Uint8Array(N*4);{const f=fs.openSync('data/naip2022.raw'),b=Buffer.alloc(W*2*4*2);for(let y=0;y<H;y++){fs.readSync(f,b,0,b.length,y*b.length);for(let x=0;x<W;x++)for(let c=0;c<4;c++){const p=x*8+c;rgb[(y*W+x)*4+c]=(b[p]+b[p+4]+b[p+W*8]+b[p+W*8+4]+2)>>2}}fs.closeSync(f)}
// two strips of photos meet at E 585 south of N -440: the eastern one is matched to its neighbour, less and less over 200 m
{const s=Math.round((585-B.E0)/2),y0=Math.round((B.N1+440)/2);for(let c=0;c<4;c++){const l=new Float32Array(H),q=new Float32Array(H);for(let y=y0;y<H;y++)for(let k=2;k<16;k++){l[y]+=rgb[(y*W+s-k)*4+c];q[y]+=rgb[(y*W+s+k)*4+c]}for(let y=y0;y<H;y++){let a=0,b=0;for(let j=Math.max(y0,y-120);j<Math.min(H,y+121);j++){a+=l[j];b+=q[j]}const g=Math.max(1,Math.min(1.1,a/b))-1;if(c===0&&y%300===0)console.log('seam',y,g.toFixed(3));for(let x=s;x<s+100;x++){const i=(y*W+x)*4+c;rgb[i]=Math.min(255,rgb[i]*(1+g*(1-(x-s)/100)))}}}}
const box=(a,r,w=W,h=H)=>{const o=new Float32Array(a.length),t=new Float32Array(a.length);for(let y=0;y<h;y++){let s=0;for(let x=-r;x<w;x++){if(x+r<w)s+=a[y*w+x+r];if(x-r-1>=0)s-=a[y*w+x-r-1];if(x>=0)t[y*w+x]=s/(Math.min(w-1,x+r)-Math.max(0,x-r)+1)}}for(let x=0;x<w;x++){let s=0;for(let y=-r;y<h;y++){if(y+r<h)s+=t[(y+r)*w+x];if(y-r-1>=0)s-=t[(y-r-1)*w+x];if(y>=0)o[y*w+x]=s/(Math.min(h-1,y+r)-Math.max(0,y-r)+1)}}return o};
const foot=fs.readFileSync('data/foot.raw'),dtm=F('dtm'),hag=F('hag');
const nd=new Float32Array(N),wd=new Float32Array(N),lu=new Float32Array(N);for(let i=0;i<N;i++){const r=rgb[i*4],g=rgb[i*4+1],b=rgb[i*4+2],n=rgb[i*4+3];nd[i]=(n-r)/(n+r+1);wd[i]=(g-n)/(g+n+1);lu[i]=.3*r+.55*g+.15*b}
const ndS=box(nd,1),wdS=box(wd,2);
// ---- the waterline of the sea, one place per row
const wdB=box(wd,3);let coast=new Float32Array(H);for(let y=0;y<H;y++){let x=W-1;while(x>W*.8&&wdB[y*W+x]>.09)x--;coast[y]=x}
{const m=new Float32Array(H);for(let y=0;y<H;y++){const q=[];for(let k=-60;k<=60;k+=3)q.push(coast[clamp(y+k,0,H-1)]);q.sort((a,b)=>a-b);m[y]=q[q.length>>1]}for(let y=0;y<H;y++){let s=0,k=0;for(let j=-25;j<=25;j++){s+=m[clamp(y+j,0,H-1)];k++}coast[y]=s/k}}
// ---- classes: 0 sea 1 still water 2 wet mud 3 dry flat 4 beach 5 bare dune 6 dry grass 7 green grass 8 brush 9 mangrove 10 dirt road 11 paved 12 gravel yard
const C=new Uint8Array(N);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,d=dtm[i],off=coast[y]-x;let c;
 if(off<0)c=0;else if(off<26&&ndS[i]<.09)c=4;
 else if(wdS[i]>.13&&!(d>.75))c=1;
 else if(ndS[i]>.055||(ndS[i]>.03&&lu[i]<135)){c=hag[i]>.7&&ndS[i]>.1||(ndS[i]>.36&&lu[i]<75&&d>1.6)?8:ndS[i]>.2?7:6}
 else c=lu[i]>158?3:lu[i]>90||d>.9?(d>1.3&&off<450?5:lu[i]>140?3:2):2;
 if(c===3&&d>1.1&&off<450)c=5;
 C[i]=c}
// mangrove: green right beside still water, low ground, north of the road
{const w=new Float32Array(N);for(let i=0;i<N;i++)w[i]=C[i]===1?1:0;const n=box(w,12);for(let i=0;i<N;i++)if((C[i]===7||C[i]===8)&&n[i]>.05&&!(dtm[i]>.95)&&(i/W|0)<(B.N1-300)/2)C[i]=9}
// bits of one or two cells go
const maj=()=>{const o=C.slice(),k=new Uint8Array(16);for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){k.fill(0);let b=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const c=o[(y+j)*W+x+i];if(++k[c]>k[b])b=c}if(k[o[y*W+x]]<=3)C[y*W+x]=b}};maj();maj();
// ---- roads and tracks of the map
const osm=JSON.parse(fs.readFileSync('data/osm.json')),en=p=>[((p.lon+97.1573)*100055-B.E0)/2,(B.N1-(p.lat-25.9966)*110900)/2],hw=new Uint8Array(N);let nr=0;
for(const e of osm.elements){const t=e.tags||{};if(e.type!=='way'||!t.highway||/foot|path|construct|steps|cycle|proposed/.test(t.highway))continue;const main=t.highway==='secondary',dirt=/track/.test(t.highway)||/dirt|sand|unpaved|ground|gravel|compact/.test(t.surface||'');const w=main?4.6:dirt?1.7:2.6,g=e.geometry.map(en);nr++;for(let k=1;k<g.length;k++){const[a,b]=g[k-1],[c,d]=g[k],L=Math.hypot(c-a,d-b);for(let s=0;s<=L;s+=.5){const X=a+(c-a)*s/(L||1),Y=b+(d-b)*s/(L||1);for(let y=Math.floor(Y-w/2);y<=Y+w/2;y++)for(let x=Math.floor(X-w/2);x<=X+w/2;x++)if(x>=0&&y>=0&&x<W&&y<H&&Math.hypot(x+.5-X,y+.5-Y)<=w/2+.2){const i=y*W+x;if(C[i]!==0&&C[i]!==1&&C[i]!==4||main)C[i]=dirt?10:11;if(main)hw[i]=1}}}}
// ---- distance to what the simulator builds itself (metres, up to 60)
const dist=(f,max)=>{const o=new Float32Array(N).fill(1e4);for(let i=0;i<N;i++)if(f(i))o[i]=0;const D=Math.SQRT2;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;let v=o[i];if(x)v=Math.min(v,o[i-1]+1);if(y){v=Math.min(v,o[i-W]+1);if(x)v=Math.min(v,o[i-W-1]+D);if(x<W-1)v=Math.min(v,o[i-W+1]+D)}o[i]=v}for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const i=y*W+x;let v=o[i];if(x<W-1)v=Math.min(v,o[i+1]+1);if(y<H-1){v=Math.min(v,o[i+W]+1);if(x)v=Math.min(v,o[i+W-1]+D);if(x<W-1)v=Math.min(v,o[i+W+1]+D)}o[i]=v}for(let i=0;i<N;i++)o[i]*=2;return o};
const dF=dist(i=>foot[i]),dA=dist(i=>foot[i]||hw[i]);
// in the village and on the yards of today: buildings of the photo go, short grass between the houses
const vil=(x,y)=>{const e=B.E0+x*2,n=B.N1-y*2;return e>-3400&&e<-2150&&n>-1680&&n<-260};
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(dF[i]>46)continue;const v=vil(x,y);if(v&&dF[i]<34&&C[i]>=1&&C[i]<=3)C[i]=12;if(v&&dF[i]<14&&(C[i]!==10&&C[i]!==11)){if(foot[i]&2)C[i]=12;else if(C[i]===8&&hag[i]>1.5&&!(foot[i]))C[i]=8;else C[i]=ndS[i]>.1||C[i]===1?7:C[i]===2||C[i]===3?12:C[i]}
 if(!v&&(foot[i]&2))C[i]=12;if(!v&&dF[i]<30&&(C[i]===1)&&dtm[i]>.8)C[i]=12}
// ---- heights: holes filled from round about, the sea at its mean level, all measured from the yard (1.45 m above the datum)
const D0=1.45,SEA=.1-D0;let h=new Float32Array(N);{let lv=[{w:W,h:H,v:new Float32Array(N),k:new Float32Array(N)}];const a=lv[0];for(let i=0;i<N;i++){const d=dtm[i];if(d===d&&C[i]!==1&&C[i]!==0&&d<14){a.v[i]=d;a.k[i]=1}}while(lv.at(-1).w>8){const p=lv.at(-1),w=p.w>>1,q=p.h>>1,v=new Float32Array(w*q),k=new Float32Array(w*q);for(let y=0;y<q;y++)for(let x=0;x<w;x++){let s=0,n=0;for(const j of[0,1])for(const i of[0,1]){const z=(y*2+j)*p.w+x*2+i;s+=p.v[z]*p.k[z];n+=p.k[z]}v[y*w+x]=n?s/n:0;k[y*w+x]=n?1:0}lv.push({w,h:q,v,k})}for(let l=lv.length-2;l>=0;l--){const a=lv[l],b=lv[l+1];for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){const i=y*a.w+x;if(a.k[i])continue;const X=clamp(x/2-.25,0,b.w-1.001),Y=clamp(y/2-.25,0,b.h-1.001),X0=X|0,Y0=Y|0,f=X-X0,g=Y-Y0,q=Y0*b.w+X0;a.v[i]=(b.v[q]*(1-f)+b.v[q+1]*f)*(1-g)+(b.v[q+b.w]*(1-f)+b.v[q+b.w+1]*f)*g}}h=a.v}
const soft=box(h,14);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,off=(x-coast[y])*2;if(C[i]===1)h[i]=Math.min(soft[i],.32)-.12;h[i]-=D0;if(off>-70){/* the beach rises 1 in 22 up to the foot of the dunes */const u=Math.max(0,-off),ramp=SEA+.03+u*.045;h[i]=off>0?SEA-Math.min(1.2,off*.02):u<30?ramp:Math.min(Math.max(h[i],ramp-.5),ramp+(u-30)*.28)}
 const k=1-sm(dA[i],3,24);h[i]=h[i]*(1-k)+(-.1)*k}
{const s=box(h,1);for(let i=0;i<N;i++)h[i]=C[i]===5||C[i]===8?(h[i]+s[i])/2:s[i]}
// ---- colours: one per class, plus what the photo says about the place, softly
const pal=Array.from({length:16},()=>[0,0,0,0]);for(let i=0;i<N;i++){if(dF[i]<40)continue;const p=pal[C[i]];for(let c=0;c<3;c++)p[c]+=rgb[i*4+c];p[3]++}for(const p of pal)if(p[3])for(let c=0;c<3;c++)p[c]/=p[3];pal[12]=pal[12][3]?pal[12]:[158,150,136,1];if(!pal[11][3])pal[11]=[110,108,104,1];
const q=4,tw=W/q,th=H/q,tint=[0,1,2].map(c=>{const s=new Float32Array(tw*th),n=new Float32Array(tw*th);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,j=(y/q|0)*tw+(x/q|0);n[j]++;if(dF[i]<20||C[i]>=10)continue;s[j]+=rgb[i*4+c]-pal[C[i]][c]}for(let j=0;j<s.length;j++)s[j]/=n[j];return box(s,1,tw,th)});
// ---- plants: how much of a 4 m cell they cover, and how tall
const vw=W/2,vh=H/2,V=new Uint8Array(vw*vh);for(let y=0;y<vh;y++)for(let x=0;x<vw;x++){let cov=0,mx=0,g=0;for(const j of[0,1])for(const k of[0,1]){const i=(y*2+j)*W+x*2+k,c=C[i],a=hag[i]===hag[i]&&hag[i]<9?hag[i]:0;if(dA[i]<3||c<2)continue;if(c===8||c===9){cov+=.25;mx=Math.max(mx,a,c===9?.9:1.1)}else if(c===6||c===7){g+=.25*sm(nd[i],-.02,.16);if(a>.5){cov+=.1;mx=Math.max(mx,a)}}else if(c===5)g+=.06}V[y*vw+x]=Math.round(clamp(Math.max(cov,g),0,1)*15)|Math.round(clamp(mx/.4,0,15))<<4}
// ---- packing: differences to the neighbours, squeezed
const hw4=W/2,hh4=H/2,h4=new Int16Array(hw4*hh4);for(let y=0;y<hh4;y++)for(let x=0;x<hw4;x++){const i=y*2*W+x*2;h4[y*hw4+x]=Math.round((h[i]+h[i+1]+h[i+W]+h[i+W+1])/4*33)}
const pred=(a,w,h)=>{const lo=Buffer.alloc(w*h),hi=Buffer.alloc(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,A=x?a[i-1]:0,U=y?a[i-w]:0,K=x&&y?a[i-w-1]:0,p=!y?A:!x?U:K>=Math.max(A,U)?Math.min(A,U):K<=Math.min(A,U)?Math.max(A,U):A+U-K,d=(a[i]-p),z=d<0?-2*d-1:2*d;lo[i]=z&255;hi[i]=z>>8}return Buffer.concat([lo,hi])};
const p4=Buffer.alloc(N/2);for(let i=0;i<N;i+=2)p4[i/2]=C[i]|C[i+1]<<4;const tb=tint.map(t=>Int16Array.from(t,v=>Math.round(clamp(v,-90,90)/3)));
// brightness of every 2 m cell, in steps; water and what the simulator builds itself stay even
const LS=+process.env.LS||12,lum=new Int16Array(N);{const w=box(Float32Array.from(C,c=>c<2?1:0),1);const f=box(lu,1),g=box(lu,3);for(let i=0;i<N;i++){const v=C[i]===0?0:C[i]>=10?.3*pal[C[i]][0]+.55*pal[C[i]][1]+.15*pal[C[i]][2]:dF[i]<16?g[i]:C[i]===1&&w[i]>.99?g[i]:lu[i]*.8+f[i]*.2;lum[i]=C[i]===0?0:Math.round(v/LS)}}
// the single trees of the map, unless the simulator has built something there: metres east and north, times 4
const trees=[];for(const e of osm.elements)if(e.type==='node'&&e.tags?.natural==='tree'){const [x,y]=en(e),i=(y|0)*W+(x|0);if(x>0&&y>0&&x<W&&y<H&&!(foot[i]&1))trees.push(Math.round((B.E0+x*2)*4),Math.round((B.N1-y*2)*4),e.tags.taxon||e.tags.denotation==='avenue'?1:0)}console.log('trees',trees.length/3);
const parts={p:Buffer.from(Int16Array.from(trees).buffer),l:pred(lum,W,H).subarray(0,N),h:pred(h4,hw4,hh4),c:p4,v:Buffer.from(V),t:Buffer.concat(tb.map(t=>pred(t,tw,th).subarray(0,tw*th))),k:Buffer.from(Int16Array.from({length:H/2},(_,y)=>Math.round(coast[y*2]*2*4)).buffer)};
const z=Object.entries(parts).map(([k,b])=>[k,b.length,zlib.gzipSync(b,{level:9})]);const headr=Buffer.from(JSON.stringify({box:B,W,H,sea:SEA,step:LS,pal:pal.map(p=>p.slice(0,3).map(Math.round)),parts:z.map(([k,n,b])=>[k,n,b.length])}));const l=Buffer.alloc(4);l.writeUInt32LE(headr.length);const all=Buffer.concat([l,headr,...z.map(x=>x[2])]);fs.writeFileSync('land/land.bin',all);console.log(z.map(([k,n,b])=>k+' '+(b.length/1e3|0)+'k').join(', '),'total',all.length,'roads',nr);
const cnt={};for(const c of C)cnt[c]=(cnt[c]||0)+1;console.log(cnt,pal.map((p,i)=>i+':'+p.slice(0,3).map(Math.round)).join(' '));
fs.writeFileSync('data/class.raw',C);fs.writeFileSync('data/h.raw',Buffer.from(h.buffer));
// ---- pictures to compare: classes, and what classes + tint give
const show=[[20,90,160],[60,130,150],[110,95,85],[225,215,195],[250,225,160],[255,250,220],[150,125,90],[120,190,60],[20,90,30],[0,140,110],[230,120,40],[60,60,60],[180,180,190]],cl=(S,f,o)=>{const w=W/S|0,g=H/S|0,b=Buffer.alloc(w*g*3);for(let y=0;y<g;y++)for(let x=0;x<w;x++){const i=(y*S+(S>>1))*W+x*S+(S>>1);b.set(o(i),(y*w+x)*3)}png(f,w,g,b)};cl(4,'shots/class.png',i=>show[C[i]]);
const syn=i=>{const x=i%W,y=i/W|0,j=(y/q|0)*tw+(x/q|0);return pal[C[i]].slice(0,3).map((v,c)=>clamp(v+tint[c][j],0,255))};cl(4,'shots/synth.png',syn);
