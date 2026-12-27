import * as THREE from 'three';
// A picture as a texture without stopping the film: the browser unpacks it beside the page, not in the middle of the first picture that shows it (a large one took over 100 ms there)
export async function picture(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(b);
  t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; b.close(); /* the graphics card has its own copy now */ }; return t;
}
