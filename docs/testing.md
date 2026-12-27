# Testing

- Run `node test.mjs` (about a second: syntax, file lists, keys, presets).
- `node browser-check.mjs` opens the page in Chromium without a window and tries it out: every scene, every version, real pictures of the pad and of orbit, the full mission from the countdown to the catch, both catches, and flights by hand to orbit, on the Moon and on Mars, on autopilot. It fails on any error, and when a flight doesn't end as it should. One part alone: `node browser-check.mjs mission` (or `scenes`, `catches`, `flights`). With an address behind it, it checks that page instead, such as the live one. It needs Playwright once: `npm install --no-save playwright`, then `npx playwright install chromium`; or set `BROWSER=chrome` to use the installed Chrome.
  - It says nothing about speed or looks. Drawing without a graphics card took nearly all of the time, so every call to draw is made with no triangles in it, except for a few pictures. The map servers are left out.
  - Time doesn't pass by itself in there: `go(seconds, step, until)` calls `ship.step` as fast as it can. The dice (`Math.random`) are the same in every run.
  - Keep it quick: it stands between a push and the live page. GitHub runs the parts side by side, so a new test goes into the shortest one, and no part should get longer than the others.
- `node fluid-check.mjs` (a few seconds, same Playwright, on Windows it uses the installed Chrome) runs the tanks of both vehicles through burn, cutoff, coast and relight. It fails if the liquid drawn is not about as much as the tank holds, if drops are hidden, or if any are outside the tank. Run it after every change to the liquid. GitHub doesn't run it.
- GitHub runs `test.mjs` and `browser-check.mjs` on every pull request and every push to `main` (`.github/workflows/check.yml`).
- For anything visible, look at it in a browser. The page exposes `window.ship` for tests: `ship.step(now, dt)` draws one frame, `ship.seek(f, true)` jumps in the film, `ship.scene = 'pad'` changes the scene, `ship.sim` is the hand-flown flight.
- After the page has loaded there must be no errors in the console.
- The program is heavy on the graphics card and on memory. Run one test browser at a time, close it right afterwards, and check that there is free memory first.
- Don't start the server on port 8417 or use the webcam unless asked. Test on another port.
