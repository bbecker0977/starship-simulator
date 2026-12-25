# Accuracy: models, physics, sound

- Model things from what can be seen: photos, footage, published figures. Don't invent internals. Where nothing is documented an estimate is fine, but say so in a comment and to the owner.
- Recordings and photos are reference only. Never put them, or sounds cut from them, in the project. All clips in `snd/` were generated.
- Physical effects follow physical causes. Example: shock waves show only above Mach 1, change shape with Mach number, and depend on the air's humidity.

## Liquid in the tanks
- Every liquid is made of the same drops (`gpufluid.js`): both main tanks, the methane pipe through the oxygen tank (`D`, counted as part of the methane tank) and the two header tanks (`HO`, `HM`). `innerview.js` steps them. The pipe and the headers only while the hull is see-through. There is one liquid per tank for every view, with the same number of drops: with more drops for a close look it moved differently and seemed to jump. Where the graphics card can't run the drops, the tanks look empty.
- The ship's methane pipe is open at the top: `trade()` in `innerview.js` lets methane run out into the tank when the ship tips and back when it is upright, with the total unchanged. How much stays in a pipe lying flat (12%) and how much gas gets in when weightless (14%) are guesses. The booster's pipe has no such exchange.
- A long thin pipe (`slim`) is easily squashed when the engines light. It needs more pressure steps than it has cells in its length, no pull towards zero pressure at the wall (`leak`), and no dry wall cell counted as gas in a mostly full layer (`heal`). After changing the liquid, compare the room it takes up with drops × drop size: it should stay above 0.9 through a sudden 3.5 g.
- Push and turning come from the flight (`feel()` in `app.js`). A tank that nothing stirs is braked, small holes inside the liquid are closed (`heal`), and where the film rushes ahead waves die out at once. Before the burn in orbit the film assumes a small settling push.
- The pipe needs its fine grid (`THIN`): with four cells across, the column collapses under thrust.
- Frost and the loading graphic both take their heights from the real tank volumes (`tallAt`). Methane on the booster fills the pipe first.
- The ship keeps 2 % of its propellant after reaching orbit. That is an estimate.

## Engines
- The start clip is timed so that its bang (`BANG` in `sound.js`) falls together with the flame.
- Staging runs 33, 5, 33, 13, 3 as in `raptor.js`. A shutdown ends in an orange flame-out in the bell, as in SpaceX's film of Flight 5.

## Booster catch
- `homecoming.js` flies a body with weight, drag, lift and thrust, with a guess for mass and drag. Its lean is one smooth curve over the whole flight, worked out so that it arrives at the tower: no separate legs, or it seems to jerk from one to the next. It should turn back once at most and stay near 2° a second. After a change check that, on both pads, and that the closing arms (`q.grab` in `world.js`) don't touch it before 388.6 s.

## Landing game
- It may help more than a real ship could, but only for a player on Easy, Normal and Hard: it pushes sideways up to 6 m/s² and leans about half of what that takes, is pushed across its hull while belly down, and brakes the speed of the flip off before it hands over. The autopilot, the film and "No help" fly without that ("No help" has twice the real thrusters).
- The booster answers more slowly than the ship (`quick` in `steer`), and every push builds up over a moment. Sudden pushes made it rock.
- The throttle guide (`calm`, `hover` in `landing.js`) always leads down, more slowly while the vehicle is still beside the arms, and never below `LOW`: the engines go out only once it is caught. The automatic throttle follows the same curve.
- A key must show within about 0.3 s and move the ship visibly within a second. Check that after any change to `steer`, `dropSteer`, `flipSteer` or `soft()` in `solid.js`, and let the thinking be done by a player who answers a quarter of a second late.

## The old Pad 1
- `oldpad.js` and the `old` branches in `site.js` show it as it stood before it was torn down, from photos: a ring on six legs, twenty clamps, the star-shaped steel plate that sprays water upwards, and a tower on a plain concrete foot with dark plates round its lower part. The stair scaffolding seen between flights is left out on purpose (no source found for launch day; it would not survive one). There is no trench: the exhaust hits the plate and spreads in all directions, and so do the smoke, the dust and the push on the cloud. The sizes of the plate and of its feed pipes are read off photos.

## Starlink V3
- Known: about 7 × 3.5 m folded. SpaceX has published no drawing. The rest is worked out from the two onboard cameras: the folded arms of the solar wings with coil springs at their hinges (`PACK` in `world.js`). How the wings are folded is a guess, marked as such there.

## Quick disconnects of the booster on the pad
- Housings after close photos of Pad 2 (bare steel, sea-green sloping rear cover). How deep their shafts go is not known.
