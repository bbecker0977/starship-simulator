# Look and controls

- Nothing pops in or out. Everything fades or eases.
- The controls are mostly visual, with little text, but always make clear what to do next.
- The tabs stay in one place, at the top. An open tab takes precedence over everything else, and panels must not overlap.
- Keys that throw something away need Shift (`SHIFTED` in `app.js`). A single key must never end a flight in progress. Every key belongs in `hotkeys.js`.
- In the landing game the keys beside the ship are orange when they would help and white with a running green arrow while they are held.
- First visit: launch pad scene, face tracking off. Everything that belongs to the avatar has the class `av` and is hidden while `body.plain` is set (face off); its keys do nothing then. The avatar tab is the last but one in the settings.
- The icon shows the full stack at the tower, and the nose alone at small sizes.
