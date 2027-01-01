// Large painted pictures, squeezed on the graphics card itself to a quarter of their size (BC7, mode 6: every 4 x 4 points become two colours and sixteen steps between them).
// The card reads this format directly, so the picture never has to be unpacked. A card that doesn't know it keeps the original
import * as THREE from 'three';
const VS = '#version 300 es\nvoid main(){ gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.); }';
const FS = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D t; uniform int lod, srgb, al, y0; out uvec4 o; uvec4 r=uvec4(0u); const int W[16]=int[16](0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64);
void put(uint v,int p,int n){ int w=p>>5,s=p&31; r[w]|=v<<s; if(s+n>32) r[w+1]|=v>>(32-s); }
ivec4 snap(vec4 e,out int P){ ivec4 b=ivec4(0); P=0; float be=1e9; for(int p=0;p<2;p++){ ivec4 q=clamp(ivec4(floor((e-float(p))*.5+.5)),0,127); vec4 d=vec4(q*2+p)-e; d.w*=float(al); float x=dot(d,d); if(x<be){ be=x; b=q; P=p; } } return b; }
void main(){ vec4 px[16]; ivec2 b=(ivec2(gl_FragCoord.xy)+ivec2(0,y0))*4, s=textureSize(t,lod)-1; vec4 m=vec4(0.);
  for(int i=0;i<16;i++){ vec4 h=texelFetch(t,min(b+ivec2(i&3,i>>2),s),lod); vec3 c=h.rgb; if(srgb==1) c=mix(c*12.92,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c)); px[i]=floor(vec4(c,h.a*float(al))*255.+.5); m+=px[i]/16.; }
  mat4 C=mat4(0.); for(int i=0;i<16;i++){ vec4 d=px[i]-m; C+=outerProduct(d,d); }
  vec4 a=C[0][0]>C[1][1]?(C[0][0]>C[2][2]?C[0]:C[2]):(C[1][1]>C[2][2]?C[1]:C[2]); if(C[3][3]>max(C[0][0],max(C[1][1],C[2][2]))) a=C[3]; for(int i=0;i<8;i++){ float l=length(a); if(l<1e-6){ a=vec4(.577,.577,.577,0.); break; } a=C*(a/l); } a=length(a)<1e-6?vec4(.577,.577,.577,0.):normalize(a);
  float lo=1e9,hi=-1e9; for(int i=0;i<16;i++){ float d=dot(px[i]-m,a); lo=min(lo,d); hi=max(hi,d); } vec4 e0=clamp(m+a*lo,0.,255.),e1=clamp(m+a*hi,0.,255.);
  float best=1e18; ivec4 A,B; int Ap,Bp,p0,p1; int id[16],bi[16];
  for(int k=0;k<4;k++){ ivec4 q0=snap(e0,p0),q1=snap(e1,p1),v0=q0*2+p0,v1=q1*2+p1; if(al==0) v0.w=v1.w=0; float sum=0.; vec4 pal[16]; for(int j=0;j<16;j++) pal[j]=vec4(((64-W[j])*v0+W[j]*v1+32)>>6);
    float aa=0.,ab=0.,bb=0.; vec4 x0=vec4(0.),x1=vec4(0.); for(int i=0;i<16;i++){ float be=1e18; int n=0; for(int j=0;j<16;j++){ vec4 d=pal[j]-px[i]; float x=dot(d,d); if(x<be){ be=x; n=j; } } id[i]=n; sum+=be; float w=float(W[n])/64.,u=1.-w; aa+=u*u; ab+=u*w; bb+=w*w; x0+=u*px[i]; x1+=w*px[i]; }
    if(sum<best){ best=sum; A=q0; B=q1; Ap=p0; Bp=p1; bi=id; } float D=aa*bb-ab*ab; if(D<1e-4||sum<.5) break; e0=clamp((bb*x0-ab*x1)/D,0.,255.); e1=clamp((aa*x1-ab*x0)/D,0.,255.); }
  if(bi[0]>7){ ivec4 q=A; A=B; B=q; int p=Ap; Ap=Bp; Bp=p; for(int i=0;i<16;i++) bi[i]=15-bi[i]; }
  if(al==0) A.w=B.w=127; put(64u,0,7); for(int c=0;c<4;c++){ put(uint(A[c]),7+c*14,7); put(uint(B[c]),14+c*14,7); } put(uint(Ap),63,1); put(uint(Bp),64,1); put(uint(bi[0]),65,3); for(int i=1;i<16;i++) put(uint(bi[i]),64+i*4,4); o=r; }`;
export function squeeze(renderer, list) {
  const out = new Map(), gl = renderer.getContext(); if (!renderer.extensions.has('EXT_texture_compression_bptc')) return out; const made = [];
  try {
    const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); return x; }, pr = gl.createProgram(), v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); made.push(() => { gl.deleteShader(v); gl.deleteShader(f); gl.deleteProgram(pr); }); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getShaderInfoLog(f) || 'program');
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
// The same for a painted picture that is already in use, see-through parts included: a strip per bite, so that the picture on the screen never waits. Then it takes the place of the original on the card.
// Only for a picture that is never painted again. Its sides have to be multiples of four; anything else simply stays as it is
export function* press(renderer, t) {
  const gl = renderer.getContext(), ext = renderer.extensions.get('EXT_texture_compression_bptc'), pr = renderer.properties.get(t), id = pr.__webglTexture, G2 = gl.TEXTURE_2D; if (!ext || !id) return;
  renderer.resetState(); gl.bindTexture(G2, id); const srgb = t.colorSpace === THREE.SRGBColorSpace, P = [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER].map(p => [p, gl.getTexParameter(G2, p)]), an = renderer.extensions.get('EXT_texture_filter_anisotropic'); if (an) P.push([an.TEXTURE_MAX_ANISOTROPY_EXT, gl.getTexParameter(G2, an.TEXTURE_MAX_ANISOTROPY_EXT)]);
  const { width: w, height: h } = t.pressed, made = [], N = 32, F = srgb ? ext.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : ext.COMPRESSED_RGBA_BPTC_UNORM_EXT, end = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.resetState(); renderer.setRenderTarget(null); }; if (w % 4 || h % 4) { end(); return; } let to = null;
  try {
    const sh = (k, s) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); made.push(() => gl.deleteShader(x)); return x; }, pg = gl.createProgram(); made.push(() => gl.deleteProgram(pg)); gl.attachShader(pg, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pg); end(); const par = renderer.extensions.get('KHR_parallel_shader_compile'); yield; while (par && !gl.getProgramParameter(pg, par.COMPLETION_STATUS_KHR)) yield; if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) throw Error('program');
    const U = n => gl.getUniformLocation(pg, n), fb = gl.createFramebuffer(), va = gl.createVertexArray(), rt = gl.createTexture(), n = Math.floor(Math.log2(Math.max(w, h))) + 1, d = new Uint32Array(w / 4 * N * 4); made.push(() => { gl.deleteFramebuffer(fb); gl.deleteVertexArray(va); gl.deleteTexture(rt); });
    renderer.resetState(); gl.bindTexture(G2, rt); gl.texStorage2D(G2, 1, gl.RGBA32UI, w / 4, N); to = gl.createTexture(); gl.bindTexture(G2, to); gl.texStorage2D(G2, n, F, w, h); for (const [p, v] of P) gl.texParameterf(G2, p, v); if (gl.getError()) throw Error('no room');
    for (let l = 0; l < n; l++) { const x = Math.max(1, w >> l), y = Math.max(1, h >> l), bx = Math.ceil(x / 4), by = Math.ceil(y / 4);
      for (let r = 0; r < by; r += N) { const m = Math.min(N, by - r); renderer.resetState(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, G2, rt, 0); gl.useProgram(pg); gl.bindVertexArray(va); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(G2, id); gl.uniform1i(U('t'), 0); gl.uniform1i(U('srgb'), srgb ? 1 : 0); gl.uniform1i(U('al'), 1); gl.uniform1i(U('lod'), l); gl.uniform1i(U('y0'), r); for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(c); gl.colorMask(true, true, true, true); gl.pixelStorei(gl.PACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
        gl.viewport(0, 0, bx, m); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, bx, m, gl.RGBA_INTEGER, gl.UNSIGNED_INT, d); gl.bindTexture(G2, to); gl.compressedTexSubImage2D(G2, l, 0, r * 4, x, Math.min(m * 4, y - r * 4), F, new Uint8Array(d.buffer, 0, bx * m * 16)); end(); if (by > 8) yield; } }
    if (gl.getError() || gl.isContextLost() || pr.__webglTexture !== id) throw Error('card'); pr.__webglTexture = to; to = null; gl.deleteTexture(id);
  } catch (e) { console.warn('A picture stays as it is:', e.message); } finally { if (to) gl.deleteTexture(to); for (const f of made) f(); end(); }
}
