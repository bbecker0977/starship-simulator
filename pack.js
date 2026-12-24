// Large painted pictures, squeezed on the graphics card itself to a quarter of their size (BC7, mode 6: every 4 x 4 points become two colours and sixteen steps between them).
// The card reads this format directly, so the picture never has to be unpacked. A card that doesn't know it keeps the original
import * as THREE from 'three';
const FS = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D t; uniform int lod, srgb; out uvec4 o; uvec4 r=uvec4(0u); const int W[16]=int[16](0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64);
void put(uint v,int p,int n){ int w=p>>5,s=p&31; r[w]|=v<<s; if(s+n>32) r[w+1]|=v>>(32-s); }
ivec4 snap(vec3 e){ ivec4 b=ivec4(0); float be=1e9; for(int p=0;p<2;p++){ ivec3 q=clamp(ivec3(floor((e-float(p))*.5+.5)),0,127); vec3 d=vec3(q*2+p)-e; float x=dot(d,d); if(x<be){ be=x; b=ivec4(q,p); } } return b; }
void main(){ vec3 px[16]; ivec2 b=ivec2(gl_FragCoord.xy)*4, s=textureSize(t,lod)-1; vec3 m=vec3(0.);
  for(int i=0;i<16;i++){ vec3 c=texelFetch(t,min(b+ivec2(i&3,i>>2),s),lod).rgb; if(srgb==1) c=mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c)); px[i]=floor(c*255.+.5); m+=px[i]/16.; }
  mat3 C=mat3(0.); for(int i=0;i<16;i++){ vec3 d=px[i]-m; C+=outerProduct(d,d); }
  vec3 a=C[0][0]>C[1][1]?(C[0][0]>C[2][2]?C[0]:C[2]):(C[1][1]>C[2][2]?C[1]:C[2]); for(int i=0;i<8;i++){ float l=length(a); if(l<1e-6){ a=vec3(.577); break; } a=C*(a/l); } a=length(a)<1e-6?vec3(.577):normalize(a);
  float lo=1e9,hi=-1e9; for(int i=0;i<16;i++){ float d=dot(px[i]-m,a); lo=min(lo,d); hi=max(hi,d); } vec3 e0=clamp(m+a*lo,0.,255.),e1=clamp(m+a*hi,0.,255.);
  float best=1e18; ivec4 A,B; int id[16],bi[16];
  for(int k=0;k<4;k++){ ivec4 q0=snap(e0),q1=snap(e1); ivec3 v0=q0.xyz*2+q0.w,v1=q1.xyz*2+q1.w; float sum=0.; vec3 pal[16]; for(int j=0;j<16;j++) pal[j]=vec3(((64-W[j])*v0+W[j]*v1+32)>>6);
    float aa=0.,ab=0.,bb=0.; vec3 x0=vec3(0.),x1=vec3(0.); for(int i=0;i<16;i++){ float be=1e18; int n=0; for(int j=0;j<16;j++){ vec3 d=pal[j]-px[i]; float x=dot(d,d); if(x<be){ be=x; n=j; } } id[i]=n; sum+=be; float w=float(W[n])/64.,u=1.-w; aa+=u*u; ab+=u*w; bb+=w*w; x0+=u*px[i]; x1+=w*px[i]; }
    if(sum<best){ best=sum; A=q0; B=q1; bi=id; } float D=aa*bb-ab*ab; if(D<1e-4||sum<.5) break; e0=clamp((bb*x0-ab*x1)/D,0.,255.); e1=clamp((aa*x1-ab*x0)/D,0.,255.); }
  if(bi[0]>7){ ivec4 q=A; A=B; B=q; for(int i=0;i<16;i++) bi[i]=15-bi[i]; }
  put(64u,0,7); for(int c=0;c<3;c++){ put(uint(A[c]),7+c*14,7); put(uint(B[c]),14+c*14,7); } put(127u,49,7); put(127u,56,7); put(uint(A.w),63,1); put(uint(B.w),64,1); put(uint(bi[0]),65,3); for(int i=1;i<16;i++) put(uint(bi[i]),64+i*4,4); o=r; }`;
export function squeeze(renderer, list) {
  const out = new Map(), gl = renderer.getContext(); if (!renderer.extensions.has('EXT_texture_compression_bptc')) return out; const made = [];
  try {
    const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); return x; }, pr = gl.createProgram(), v = sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.); }'), f = sh(gl.FRAGMENT_SHADER, FS); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); made.push(() => { gl.deleteShader(v); gl.deleteShader(f); gl.deleteProgram(pr); }); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getShaderInfoLog(f) || 'program');
    const fb = gl.createFramebuffer(), va = gl.createVertexArray(); made.push(() => { gl.deleteFramebuffer(fb); gl.deleteVertexArray(va); });
    for (const t of list) {
      const id = renderer.properties.get(t).__webglTexture, w = t.image.width, h = t.image.height; if (!id || w < 512 || w % 4 || h % 4) continue; const mips = [], rt = gl.createTexture(); renderer.resetState(); gl.bindTexture(gl.TEXTURE_2D, rt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, w / 4, h / 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0);
      gl.useProgram(pr); gl.bindVertexArray(va); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, id); gl.uniform1i(gl.getUniformLocation(pr, 't'), 0); gl.uniform1i(gl.getUniformLocation(pr, 'srgb'), t.colorSpace === THREE.SRGBColorSpace ? 1 : 0); for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(c); gl.colorMask(true, true, true, true); gl.pixelStorei(gl.PACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      for (let l = 0, x = w, y = h; ; l++, x = Math.max(1, x >> 1), y = Math.max(1, y >> 1)) { const bx = Math.ceil(x / 4), by = Math.ceil(y / 4), d = new Uint32Array(bx * by * 4); gl.uniform1i(gl.getUniformLocation(pr, 'lod'), l); gl.viewport(0, 0, bx, by); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, bx, by, gl.RGBA_INTEGER, gl.UNSIGNED_INT, d); mips.push({ data: new Uint8Array(d.buffer), width: x, height: y }); if (x === 1 && y === 1) break; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(rt); if (gl.isContextLost()) throw Error('card lost'); renderer.resetState();
      const n = new THREE.CompressedTexture(mips, w, h, THREE.RGBA_BPTC_Format); n.colorSpace = t.colorSpace; n.anisotropy = t.anisotropy; n.wrapS = t.wrapS; n.wrapT = t.wrapT; n.magFilter = t.magFilter; n.minFilter = t.minFilter; n.needsUpdate = true; renderer.initTexture(n); for (const m of mips) m.data = null; n.source.dataReady = false; out.set(t, n);
    }
  } catch (e) { console.warn('Pictures stay as they are:', e.message); for (const n of out.values()) n.dispose(); out.clear(); } finally { for (const f of made) f(); renderer.resetState(); renderer.setRenderTarget(null); }
  return out;
}
