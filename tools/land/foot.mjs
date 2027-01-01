// what the simulator itself builds on the ground, seen from straight above, 2 m cells: 1 = something stands there, 2 = painted yard
import fs from 'node:fs'; import {open} from './cdp.mjs'; import {ready} from './shoot.mjs'; import {B} from './fetch.mjs'; import {png} from './png.mjs';
const b=await open({w:800,h:450});try{await ready(b);await b.sleep(4000);
const r=await b.ev(`const T=await import('three');const s=ship,p=s.world.pad,B=${JSON.stringify(B)},W=${(B.E1-B.E0)/2},H=${(B.N1-B.N0)/2};const {toXZ,PAD}=EARTH;
 const rt=new T.WebGLRenderTarget(W,H,{type:T.UnsignedByteType});const cx=(B.E0+B.E1)/2+74.5-PAD.E,cy=(B.N0+B.N1)/2-18.5-PAD.N,[x,z]=toXZ(cx,cy),[ux,uz]=toXZ(0,1);const c=new T.OrthographicCamera(-W,W,H,-H,1,2000);c.position.set(x+p.position.x,p.position.y+900,z+p.position.z);c.up.set(ux,0,uz);c.lookAt(x+p.position.x,p.position.y,z+p.position.z);c.updateMatrixWorld();
 const sheets=[],hid=[];const all=[];p.traverse(o=>{if(!o.isMesh&&!o.isLine&&!o.isPoints)return;all.push(o);const m=Array.isArray(o.material)?o.material[0]:o.material;if(o.isMesh&&m.map&&m.transparent&&m.alphaTest===.02)sheets.push(o)});
 const vis=all.map(o=>o.visible);const only=f=>all.forEach((o,i)=>{o.visible=vis[i]&&f(o)});
 const kids=s.scene3.children.map(o=>o.visible);s.scene3.children.forEach(o=>{if(o!==p&&!o.isLight)o.visible=false});p.visible=true;
 const R=s.renderer;const fog=s.scene3.fog;s.scene3.fog=null;const cc=new T.Color();R.getClearColor(cc);const ca=R.getClearAlpha();R.setClearColor(0,0);const out=new Uint8Array(W*H);const go=(f,mat,bit)=>{only(f);s.scene3.overrideMaterial=mat;R.setRenderTarget(rt);R.clear();R.render(s.scene3,c);const d=new Uint8Array(W*H*4);R.readRenderTargetPixels(rt,0,0,W,H,d);for(let i=0;i<W*H;i++)if(d[i*4+3]>110)out[i]|=bit};
 const white=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide});
 go(o=>o.isMesh&&!sheets.includes(o)&&!o.userData.ghost&&!(o.material.isShaderMaterial),white,1);go(o=>sheets.includes(o),null,2);
 s.scene3.overrideMaterial=null;R.setRenderTarget(null);R.setClearColor(cc,ca);s.scene3.fog=fog;s.scene3.children.forEach((o,i)=>o.visible=kids[i]);all.forEach((o,i)=>o.visible=vis[i]);
 let q='';for(let i=0;i<out.length;i+=32768)q+=String.fromCharCode(...out.subarray(i,i+32768));return [sheets.length,all.length,btoa(q)]`);
console.log(r[0],r[1]);const W=(B.E1-B.E0)/2,H=(B.N1-B.N0)/2,s=Buffer.from(r[2],'base64'),o=Buffer.alloc(W*H);for(let y=0;y<H;y++)s.copy(o,y*W,(H-1-y)*W,(H-y)*W);fs.writeFileSync('data/foot.raw',o);const v=Buffer.alloc(W/2*H/2);let n=[0,0];for(let y=0;y<H/2;y++)for(let x=0;x<W/2;x++)v[y*W/2+x]=Math.max(o[y*2*W+x*2],o[y*2*W+x*2+1],o[(y*2+1)*W+x*2])*80;for(const k of o){n[0]+=k&1;n[1]+=k>>1}console.log(n);png('shots/foot.png',W/2,H/2,v,1)}finally{b.kill()}
