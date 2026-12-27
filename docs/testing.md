# Testing

- Run `node test.mjs` (a few seconds: syntax, file lists, keys, presets, cars that stand in each other or drive through things).
- `node browser-check.mjs` opens the page in Chromium without a window and fails on any error while it loads, builds everything and draws its first pictures. The processor does the drawing, so it takes a few minutes (until everything is built it draws only one picture every 2 seconds) and says nothing about speed or looks. The map servers are left out. It needs Playwright once: `npm install --no-save playwright`, then `npx playwright install chromium`. With an address behind it, it checks that page instead, such as the live one.
- `node fluid-check.mjs` (a few seconds, same Playwright, on Windows it uses the installed Chrome) runs the tanks of both vehicles through burn, cutoff, coast and relight. It fails if the liquid drawn is not about as much as the tank holds, if drops are hidden, or if any are outside the tank. Run it after every change to the liquid. GitHub doesn't run it.
- GitHub runs the other two on every pull request and every push to `main` (`.github/workflows/check.yml`).
- For anything visible, look at it in a browser. The page exposes `window.ship` for tests: `ship.step(now, dt)` draws one frame, `ship.seek(f, true)` jumps in the film, `ship.scene = 'pad'` changes the scene, `ship.sim` is the hand-flown flight.
- After the page has loaded there must be no errors in the console.
- The program is heavy on the graphics card and on memory. Run one test browser at a time, close it right afterwards, and check that there is free memory first.
- Don't start the server on port 8417 or use the webcam unless asked. Test on another port.
- `?phone` in the address shows the layout for phones and tablets on a PC, `?desktop` the desktop one on a phone. `node browser-check.mjs phone` checks that it starts; do that after a change to `phone.js`, `touch.js`, `touch.css`, or to a panel or key they use. Narrow the window for an upright phone. For the touch gestures, switch the browser's developer tools to a phone.
