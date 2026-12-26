# Running and publishing

1. **Web page:** GitHub Pages publishes `main` as it is, so **every push to `main` goes live**. The checks on GitHub run beside it: a failed one warns, but does not stop the page from going live. It sits in a subfolder: use relative addresses (`snd/x.flac`, never `/snd/x.flac`).
2. **Local server:** `node server.mjs`, http://localhost:8417. Set `STARSHIP_PORT` for another port. Only here does the OBS output work (`LOCAL` in `output.js`).

A new `.js` module must be added to the file list in `server.mjs`. `node test.mjs` checks that every imported file is there.
