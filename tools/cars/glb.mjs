// reads a GLB into flat lists of triangles per material, in the model's own space
import fs from 'fs';import{execFileSync}from'child_process';
const mul=(a,b)=>{const o=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
const trs=n=>{if(n.matrix)return n.matrix;const[t,q,s]=[n.translation||[0,0,0],n.rotation||[0,0,0,1],n.scale||[1,1,1]],[x,y,z,w]=q;return[(1-2*(y*y+z*z))*s[0],2*(x*y+z*w)*s[0],2*(x*z-y*w)*s[0],0,2*(x*y-z*w)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+x*w)*s[1],0,2*(x*z+y*w)*s[2],2*(y*z-x*w)*s[2],(1-2*(x*x+y*y))*s[2],0,...t,1]};
export function load(f,tex=false){const b=fs.readFileSync(f),L=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+L)),bin=b.subarray(28+L);
 const acc=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],[sz,rd]={5126:[4,'readFloatLE'],5123:[2,'readUInt16LE'],5125:[4,'readUInt32LE'],5121:[1,'readUInt8']}[a.componentType],st=v.byteStride||n*sz,o=new Float64Array(a.count*n),s=(v.byteOffset||0)+(a.byteOffset||0);for(let k=0;k<a.count;k++)for(let c=0;c<n;c++)o[k*n+c]=bin[rd](s+k*st+c*sz);return o};
 const parts=[];const walk=(i,m)=>{const n=j.nodes[i],w=mul(m,trs(n));if(n.mesh!=null)for(const p of j.meshes[n.mesh].primitives){if(p.mode!=null&&p.mode!==4)continue;const P=acc(p.attributes.POSITION),N=p.attributes.NORMAL!=null?acc(p.attributes.NORMAL):null,U=p.attributes.TEXCOORD_0!=null?acc(p.attributes.TEXCOORD_0):null,I=p.indices!=null?acc(p.indices):Float64Array.from({length:P.length/3},(_,k)=>k),pos=new Float64Array(P.length),nor=new Float64Array(P.length);
  for(let k=0;k<P.length;k+=3)for(let r=0;r<3;r++){pos[k+r]=w[r]*P[k]+w[4+r]*P[k+1]+w[8+r]*P[k+2]+w[12+r];if(N)nor[k+r]=w[r]*N[k]+w[4+r]*N[k+1]+w[8+r]*N[k+2]}
  if(N)for(let k=0;k<nor.length;k+=3){const l=Math.hypot(nor[k],nor[k+1],nor[k+2])||1;for(let r=0;r<3;r++)nor[k+r]/=l}
  parts.push({node:n.name,mat:j.materials?.[p.material]||{name:'?'},pos,nor:N&&nor,uv:U,idx:I})}
  for(const c of n.children||[])walk(c,w)};for(const r of j.scenes[j.scene||0].nodes)walk(r,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 const images={};if(tex)for(const p of parts){const t=p.mat.pbrMetallicRoughness?.baseColorTexture?.index;if(t==null)continue;const s=j.textures[t].source;if(!images[s]){const v=j.bufferViews[j.images[s].bufferView];images[s]=execFileSync('ffmpeg',['-v','error','-i','pipe:0','-vf','scale=512:512','-f','rawvideo','-pix_fmt','rgba','pipe:1'],{input:bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),maxBuffer:1e8})}p.img=images[s]}
 return parts}
