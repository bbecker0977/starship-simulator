import zlib from 'node:zlib'; import fs from 'node:fs';
const T=new Uint32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
const crc=b=>{let c=~0;for(const x of b)c=T[(c^x)&255]^(c>>>8);return ~c>>>0};
const ch=(t,d)=>{const l=Buffer.alloc(4),q=Buffer.concat([Buffer.from(t),d]),e=Buffer.alloc(4);l.writeUInt32BE(d.length);e.writeUInt32BE(crc(q));return Buffer.concat([l,q,e])};
// ch = 1 (grey), 3 (rgb), or palette array
export function png(f,w,h,d,n=3,pal=null,filter=2,level=9){const r=w*n,raw=Buffer.alloc((r+1)*h);for(let y=0;y<h;y++){const o=y*(r+1),F=pal?0:filter;raw[o]=F;for(let i=0;i<r;i++){const v=d[y*r+i];raw[o+1+i]=F===2?v-(y?d[(y-1)*r+i]:0):F===1?v-(i>=n?d[y*r+i-n]:0):v;}}
const H=Buffer.alloc(13);H.writeUInt32BE(w,0);H.writeUInt32BE(h,4);H[8]=8;H[9]=pal?3:n===3?2:n===4?6:n===2?4:0;const b=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',H),...(pal?[ch('PLTE',Buffer.from(pal.flat()))]:[]),ch('IDAT',zlib.deflateSync(raw,{level})),ch('IEND',Buffer.alloc(0))]);fs.writeFileSync(f,b);return b.length}
