# Look and controls

- Nothing pops in or out. Everything fades or eases.
- The controls are mostly visual, with little text, but always make clear what to do next.
- The tabs stay in one place, at the top. An open tab takes precedence over everything else, and panels must not overlap. A press on the picture closes any open tab, Views and Settings too.
- An option that can't be used right now stays where it is, grayed out, and a press on it says why in a short sentence. One place does that: `gate.add(id, () => reason)` (`gate.js`), with all reasons in one list near the end of `app.js`. An empty reason means it can be used. Never use `hidden` or `disabled` for this in a tab: `disabled` swallows the press. The reason says what to do instead, where there is something. A key asks `sayNo(id)` first, so it gives the same answer. What belongs to the avatar stays hidden with the face off.
- Alt and drag rolls the picture in its own plane, in every view, also the orbit map and the extra picture; Alt and a double-click level it, and letting go nearly level does too. After a roll a drag and a pan still follow the mouse on the screen. New cameras get their roll from `rollCam` and turn their drags with `unroll` (`app.js`).
- H leaves only the picture: everything in `body` is hidden except what the `#ui.off` rule in `index.html` names, so a new panel needs nothing. Guides drawn into the scene itself, like the landing rings, ask `bare()` in `app.js`. The extra camera picture stays, it has its own key (0). OBS is not affected.
- Frame rates are written "60 FPS".
- Keys that throw something away need Shift (`SHIFTED` in `app.js`). A single key must never end a flight in progress. Every key belongs in `hotkeys.js`.
- Landing game: `coach()` in `app.js` shows the three steps (line up, flip or light the engines, land) and one short line. The path and its ring say where to steer; no direction keys are spelled out. The one timed moment is two rings that meet, with Space. Only a press inside the window counts, not a key held since before (`tapped()`). A ship taken over after the best moment gets no timing score.
- W A S D belong to the vehicle, never to the camera. The one exception is the free camera (key 7, `FC` in `app.js`): it moves with them, so it is grayed out while somebody flies by hand, and ends when somebody takes over. There Space goes up instead of pausing, and C goes down instead of opening the camera window (Q and E also work). Never Ctrl for down: with W it closes the tab, and no page can stop that. Every view of the landing game (`CAMS.catch`, key V) must show the path beside the ship, not behind it. Their angles are offsets for `catchCam()`, which also draws their small pictures.
- What each level of help does is one table, `ASSIST` in `fun.js`. It must match `steer`, `dropStep` and the throttle in `app.js`.
- First visit: launch pad scene, face tracking off. Everything that belongs to the avatar has the class `av` and is hidden while `body.plain` is set (face off); its keys do nothing then. The avatar tab is the last but one in the settings.
- The icon shows the full stack at the tower, and the nose alone at small sizes.
- Pointing at a star, planet, galaxy or the Milky Way shows its name, what it is and how far away (`starTip` in `app.js`), in every scene with a visible night or space sky. It never shows for something behind the vehicle or the horizon, and hides with H.
- The see-through hull key (9) in a tank camera colors only the liquid (blue oxygen, orange methane) and leaves the picture as it is (`inner.color`). Pressed again, the liquid looks real.

## Phones and tablets
- `touch.css` gives the panels of `index.html` another place; `touch.js` adds what a phone lacks. Every rule is under `html.phone`, so the desktop page stays as it is. The tabs are at the bottom, or down the right side when the phone lies on its side, and an open one is a sheet.
- The controls press the program's own keys, so a rule for a key holds for touch too. While somebody flies, drives or uses the free camera (`mode()`) the tabs make room for the stick and the big button; the menu button brings them back.
- One finger is the left button. Two fingers become the wheel and the right button. Two quick touches are V. A touch on the bare picture brings hidden controls back.
- Texts name keys. `WORDS` in `touch.js` turns them into what is on the phone's screen. A new hint with a key in it needs a line there, and its element a place in the list that `speak` goes through.
- A new panel needs a place in `touch.css`, clear of the stick at the lower left, the buttons at the lower right and the cards at the top. `--card` says how far down the cards reach, `--foot` how high the tabs are, `--low` how high everything at the bottom is. Something to press is at least 42 dots high.
- Left out on phones: camera window, OBS, key list, face tracking.
