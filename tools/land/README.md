# How land.bin is made

Only needed to make `land.bin` anew. The page doesn't use these files. Needs Node 22 or newer, about 1.5 GB of disk space and 5 GB of memory.

1. In an empty folder: copy this folder there as `tools`, put a copy of the whole project beside it as `land`, and make the empty folders `data` and `shots`.
2. Lists of the source files, from the STAC search of Microsoft's Planetary Computer (`https://planetarycomputer.microsoft.com/api/stac/v1/search`, box -97.224, 25.955, -97.141, 26.034): collection `naip` as `data/stac.json`, `3dep-lidar-dtm` as `data/st_3dep-lidar-dtm.json` and `3dep-lidar-hag` as `data/st_3dep-lidar-hag.json`.
3. Roads and trees from OpenStreetMap (Overpass, `out geom`): every way with `highway` and every node with `natural=tree` in the same box, as `data/osm.json`.
4. `node tools/mosaic.mjs 2022` and `node tools/mosaic.mjs 2024` (the village), then `node tools/dtm.mjs`.
5. `node tools/foot.mjs`: what the simulator builds itself, seen from above. Repeat it when buildings or yards change. It opens Chrome (its path is in `cdp.mjs`).
6. `node --max-old-space-size=5000 tools/bake.mjs` writes `land/land.bin` and two pictures to compare in `shots`.

To compare: `node tools/shoot.mjs name 560,600,450,0,-89.9,60` (east, north, height, direction, pitch, field of view) and `node tools/crop.mjs x 560,600,450` give the model and the photo at the same scale.
