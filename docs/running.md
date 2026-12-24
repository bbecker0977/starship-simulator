# Running, building and publishing

1. **Web page:** GitHub Pages publishes `main` as it is, so **every push to `main` goes live**. It sits in a subfolder: use relative addresses (`snd/x.flac`, never `/snd/x.flac`).
2. **Local server:** `node server.mjs`, http://localhost:8417. Set `STARSHIP_PORT` for another port. Only here does the OBS output work (`LOCAL` in `output.js`).
3. **Windows program:** `desktop/` (Electron). In `desktop`: `npm install` once, then `node build.mjs`. The result lands in `desktop/out`.

A new `.js` module must be added to the file lists in **both** `server.mjs` and `desktop/build.mjs`. `node test.mjs` checks that.
