# How cars.bin is made

Only needed to make `cars.bin` anew. The page doesn't use these files. Needs Node 22 or newer.

1. In an empty folder: copy this folder there as `work`, put a copy of the project beside it as `sim`, and make the folder `obja/glb`.
2. Put the four models of `docs/credits.md` into `obja/glb` as binary glTF, named as in the list `CARS` at the top of `bake.mjs`.
3. In `work`: `npm install meshoptimizer`, then `node bake.mjs`. It takes a few seconds, writes `sim/cars.bin` and draws every car in all four amounts of detail into `obja/b.jpg`. That picture needs `ffmpeg`.

`glb.mjs` reads a model, `seen.mjs` finds the triangles that can be seen from outside, `ras.mjs` draws without a browser.

The file: length of the list, the list (for each car and amount of detail: where its corners and triangles start and how many there are), then 16 bytes per corner (place in tenths of a millimetre, direction, colour, and what it is made of), then the triangles.

`check.mjs` is a test: it builds both sites without a browser and lists cars that stand too close to each other or in something solid, solid things on the ways of the traffic (also on every level and slope of the garage), cars that leave the asphalt of the roundabout, wheels that would not turn, and cars that touch each other or get stuck while driving. `node test.mjs` runs it.
