# Running and publishing

1. **Web page:** `.github/workflows/check.yml` publishes `main` as it is once the checks have passed, so **every push to `main` goes live** a few minutes later. If a check fails, the page stays as it was. This needs Settings > Pages > Source = GitHub Actions. It sits in a subfolder: use relative addresses (`snd/x.flac`, never `/snd/x.flac`).
2. **Local server:** `node server.mjs`, http://localhost:8417. Set `STARSHIP_PORT` for another port. Only here does the OBS output work (`LOCAL` in `output.js`).

A new `.js` module must be added to the file list in `server.mjs`. `node test.mjs` checks that every imported file is there.
