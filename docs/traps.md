# Traps in the code

- Many lines are very long. Make exact, small replacements rather than rewriting a line or reformatting a file.
- **Drawing from another camera** (booster picture, camera window, previews, satellite cameras) moves shared state. Set it for that camera and put it back: `world.aim(P)`, `glare(t)`, `lightUp()`, fog, shadows, exposure, viewport.
- Frame time comes in two kinds. `dt` in `step` is real time, `hd` is the time of the scene and is 0 while paused. Effects use `hd`, or they keep moving in a paused film.
- After a jump in time `dt` is large or 0. Smoothed values must catch up at once. The liquid is told so in `applySeek`.
- Heights: 0 = foot of the ship; the booster is measured down from its top. The ground lies at `PAD.gy` (`earth.js`): −84.6 on Pad 2, −90 on Pad 1, because the V3 booster sits deeper in its mount. On Pad 2 it follows from the height of the deck, `DECK.h`. Never write either number in new code. `LOW` in `site.js` is the same step of 5.4 m, for the arms, clamps and pipes of the tower of Pad 2.
- **Two pads.** V1 and V2 boosters fly from the old Pad 1, V3 from Pad 2 (`padFor` in `app.js`, `usePad` in `world.js`, `facePad` in `earth.js`). The scene always stands on the pad in use, with +z from its mount to its tower, so the compass turns with it: go from east and north to the scene with `toXZ`, back with `toEN`, and never write the numbers in. Things built once on the ground are laid out in the frame of Pad 2 (`toXZ0`, `fromSite`, `toSite`).
- A new setting needs a value in every preset of `GFX`, a default in `DEF`, and a check in the block that cleans up damaged settings.
- Three.js shares uniforms by object. A material made with `{...U}` doesn't see entries added to `U` later.
- The page's security rule (`Content-Security-Policy` in `index.html`) allows only its own site and the map servers. A new outside address must be added there, and never one that webcam data could be sent to.
- Two surfaces in the same plane flicker. On the vehicles move one of them a centimetre; around the pad `settle()` in `roll.js` decides by colour which one is in front.
- The hull is bent by `BEND` in the vertex shader. Lamps and rooms inside the tanks and the bay need the define `NOBEND`, or loose bright dots appear.
- Map servers widen a requested box that isn't square, unless `adjustAspectRatio=false`. They also hand out damaged pictures now and then: `torn()` in `earth.js` finds those. The graphics card's own `asin` and `atan` jump by up to 0.008°, enough for a seam on a globe; the corrected ones in `earth.js` and `map.js` must stay.
- While the film rushes, the ship and the booster on its way home run on different clocks (`boosterClock`, from film second 77 on). Anything that divides by the rate of the film needs the right one (`lapse`, `lapseB`).
- In thin air each lit engine has its own jet and unlit bells are dark. A shared plume alone makes all 33 look lit.
- The smoke, the fire at the pad and the shared plume stop at solid things with the help of a distance picture (`softSmoke` in `world.js`, `dz` and `dR`). It exists only for the full-size picture and leaves out parts under a metre; everywhere else `dR.z` is 0 and they must do without. A flame drawn from the back faces of its box needs it, or it vanishes wherever its far side is hidden.
- The bend of the hull is patched into `project_vertex` and into `worldpos_vertex`: without the second one shadows are looked up where the unbent ship would stand.
- The tower is cut away (`cutP` in `app.js`) where it would stand in front of the ship. Its arms have a cut of their own (`armClip`): seen from nearer than 20 m they stay whole.
- **A camera bolted to the ship** must go through `bendPt()`: the V1 ship is drawn 1.83 m shorter than its coordinates, and with a face the nose bends. Without it the camera ends up inside a flap.
