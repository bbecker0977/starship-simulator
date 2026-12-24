# Traps in the code

- Many lines are very long. Make exact, small replacements rather than rewriting a line or reformatting a file.
- **Drawing from another camera** (booster picture, camera window, previews, satellite cameras) moves shared state. Set it for that camera and put it back: `world.aim(P)`, `glare(t)`, `lightUp()`, fog, shadows, exposure, viewport.
- Frame time comes in two kinds. `dt` in `step` is real time, `hd` is the time of the scene and is 0 while paused. Effects use `hd`, or they keep moving in a paused film.
- After a jump in time `dt` is large or 0. Smoothed values must catch up at once.
- Heights: 0 = foot of the ship; the booster is measured down from its top. The ground lies at `GY` = −90 on the pad.
- East and north to scene: `x = -.9973 E - .0729 N`, `z = -.0729 E + .9973 N`.
- A new setting needs a value in every preset of `GFX`, a default in `DEF`, and a check in the block that cleans up damaged settings.
- Three.js shares uniforms by object. A material made with `{...U}` doesn't see entries added to `U` later.
- The page's security rule (`Content-Security-Policy` in `index.html`) allows only its own site and the map servers. A new outside address must be added there, and never one that webcam data could be sent to.
