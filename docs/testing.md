# Testing

- Run `node test.mjs` (about a second: syntax, file lists, keys, presets).
- For anything visible, look at it in a browser. The page exposes `window.ship` for tests: `ship.step(now, dt)` draws one frame, `ship.seek(f, true)` jumps in the film, `ship.scene = 'pad'` changes the scene, `ship.sim` is the hand-flown flight.
- After the page has loaded there must be no errors in the console.
- The program is heavy on the graphics card and on memory. Run one test browser at a time, close it right afterwards, and check that there is free memory first.
- Don't start the server on port 8417 or use the webcam unless asked. Test on another port.
