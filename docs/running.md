# Running and publishing

1. **Web page:** `.github/workflows/check.yml` publishes `main` as it is once the checks have passed, so **every push to `main` goes live** a few minutes later. If a check fails, the page stays as it was. This needs Settings > Pages > Source = GitHub Actions. It sits in a subfolder: use relative addresses (`snd/x.flac`, never `/snd/x.flac`).
2. **Local server:** `node server.mjs`, http://localhost:8417. Set `STARSHIP_PORT` for another port. Only here does the OBS output work (`LOCAL` in `output.js`), and only here does the performance display know the load of the whole PC and the temperature of an NVIDIA card (`/pc`).

A new `.js` module must be added to the file list in `server.mjs` (parts in `app/` are taken from `app.js`) and to the preloaded files in `index.html`, which let the browser fetch all of them at once. `node test.mjs` checks both.

**Preview of a pull request:** `.github/workflows/preview.yml` puts a comment with a link under every pull request and renews it on each push and when the description is edited. The link goes through raw.githack.com, a free outside service that shows files of public repositories as web pages (no account, no promise that it is always up). It sends sounds, models, pictures and other data on to raw.githubusercontent.com, so the link opens a copy (`refs/previews/<number>`, not a branch) whose security rule allows that address; the live page's rule stays strict. The site asks for a click before it opens a page. Other people's pages share its address, so don't allow the webcam there.
