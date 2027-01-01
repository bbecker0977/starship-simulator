# How the files in space/ are made

Only needed to make them anew. The page doesn't use these files. Needs Node 22 or newer.

1. Get the folder `3D Models` of https://github.com/nasa/NASA-3D-Resources. Only the models named in `LIST` at the top of `make.mjs` are used.
2. Copy `make.mjs` into an empty folder and run `npm install @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer draco3dgltf sharp` there.
3. `node --max-old-space-size=9000 make.mjs "<that folder>" iss hubble webb chandra landsat mro lro` writes `out/*.glb`. Copy them to `space/`. The space station takes a few minutes and much memory the first time; after that it starts from `cache-iss.glb`.

What it does: throws away the pictures for bumps and shine, bits smaller than 0.7 m on the station (handrails, bolts), and triangles whose loss moves the surface by less than `err`; works out the shading anew; puts plain colours into the corners, so that few parts are left; makes the pictures smaller. It also adds the two solar arrays the station got in 2026 and repairs its white radiators, and leaves out Hubble's old arrays and shut lid, which `orbiters.js` builds anew.
