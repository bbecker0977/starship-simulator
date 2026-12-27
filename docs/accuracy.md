# Accuracy: models, physics, sound

- Model things from what can be seen: photos, footage, published figures. Don't invent internals. Where nothing is documented an estimate is fine, but say so in a comment and to the owner.
- Recordings and photos are reference only. Never put them, or sounds cut from them, in the project. All clips in `snd/` were generated.
- Physical effects follow physical causes. Example: shock waves show only above Mach 1, change shape with Mach number, and depend on the air's humidity.

## Liquid in the tanks
- Every liquid is made of the same drops (`gpufluid.js`): both main tanks, the methane pipe through the oxygen tank (`D`, counted as part of the methane tank) and the two header tanks (`HO`, `HM`). `innerview.js` steps them. The pipe and the headers only while the hull is see-through. There is one liquid per tank for every view, with the same number of drops: with more drops for a close look it moved differently and seemed to jump. Where the graphics card can't run the drops, the tanks look empty.
- The ship's methane pipe is open at the top: `trade()` in `innerview.js` lets methane run out into the tank when the ship tips and back when it is upright, with the total unchanged. How much stays in a pipe lying flat (12%) is a guess. Weightless, the pipe keeps what is in it: it is narrow, so its column holds together, and it is worked out as if a small push along the pipe held it still (`thin` in `innerview.js`). The booster's pipe has no such exchange.
- A long thin pipe (`slim`) is easily squashed when the engines light. It needs more pressure steps than it has cells in its length, no pull towards zero pressure at the wall (`leak`), and no dry wall cell counted as gas in a mostly full layer (`heal`). After changing the liquid, compare the room it takes up with drops × drop size: it should stay above 0.9 through a sudden 3.5 g.
- Push and turning come from the flight (`feel()` in `app.js`). A tank that nothing stirs is braked, small holes inside the liquid are closed (`heal`), and where the film rushes ahead waves die out at once. Before the burn in orbit the film assumes a small settling push.
- The pipe needs its fine grid (`THIN`): with four cells across, the column collapses under thrust.
- Loads: booster 3,400 t in V1 and V2, 3,650 t in V3; ship 1,200, 1,500 and 1,600 t. The split between oxygen and methane is an assumed 3.6 to 1. Load divided by tank volume should give about 1,130 to 1,235 kg/m³ for oxygen and 415 to 440 for methane. In V3 the methane pipe of the booster is 3 m wide and the ship's middle dome about 1.1 m lower than in V2 (both NASASpaceflight); the booster's middle dome is where films of booster 19 show the bare band between the frosty tanks, about 25.6 m below its top. The V3 booster has no dome at the bottom of its oxygen tank: photos from inside booster 18 show a round floor from wall to wall, the plate that carries the engines, so our tank ends just above the engine mounts, 69.5 m below the top (estimated from where the engines hang). The oxygen for the landing stands in a separate tank inside the big one, about 2.3 by 11 m on a photo of booster 19's; it takes no room away, since it is full of oxygen too. Loads then fill 99% (oxygen) and 97% (methane) of the V3 booster's tanks and 99% and 93% of the ship's, at 1,230 and 440 kg/m³.
- Frost and the loading graphic both take their heights from the real tank volumes (`tallAt`). Methane on the booster fills the pipe first.
- Loose drops are drawn only while a tank is weightless or stirred (`loose` in `innerview.js`). In a settled tank everything below the level counts as liquid (`sunk` in `gpufluid.js`), or thin places show up as layers of beads. A drop with liquid within a few cells belongs to that body and is never drawn as a ball of its own (`fNear`): a floating ball at rest sheds no droplets, only a splash does.
- Weightless, the liquid gathers into balls. Both propellants have about 13 mN/m of surface tension (water: 72), and at a millionth of a g that still rules over anything smaller than about a metre, so clumps are right and a mist of fine drops is not. Three things are not to scale: loose drops draw each other from a distance (`reach` and `gather`; real ones have to touch), the surface pulls thousands of times too hard, and gas slows loose drops (`drag`), all so that minutes to hours pass in seconds. Not shown: both liquids wet steel almost completely, so in the long run much of it would creep along the walls.
- When the engines stop, the liquid must be able to come off the steel (`peel` in `build`): without it the pressure holds it to the floor like glue.
- Slosh baffles (`RIB`, heights from `SPEC`) are thinner than a cell. They close the level faces of the nearest cells and stop every drop at their true height. A few drops a second seep through while something pushes (`seep`, a guess for the gaps along the wall), or puddles would stay on them as the tank drains. The hoops, pipes and brackets don't stop anything.
- Filling pipes (`fill` in `inside.js`, places from `setPorts`): on boosters 7 and later a pipe leads from the quick-disconnect into a lower hole of the methane sump, so methane fills the booster from below through the transfer tube (Ringwatchers, from photos). For V3 nothing is published: the same way is assumed, and so is which of the two connections is methane: number 0 (148.9°), because our big outside pipe up to the methane tank starts there. The landing tank stands opposite, also a guess.
- The ship keeps 2 % of its propellant after reaching orbit. That is an estimate.

## Engines
- The start clip is timed so that its bang (`BANG` in `sound.js`) falls together with the flame.
- Staging runs 33, 5, 33, 13, 3 as in `raptor.js`. A shutdown ends in an orange flame-out in the bell, as in SpaceX's film of Flight 5.

## Gas in the tanks, thrusters, boil-off
All in `rcs.js`; `flight.js` and `gasStep` in `app.js` call it.
- The thrusters blow off tank gas. When the pressure falls below what the liquid's warmth calls for, the liquid boils by itself until the two agree again, and cools as it does. Tests with 30 m³ of liquid hydrogen (Japan) show the pressure following the boiling pressure of the stirred liquid; NASA drop-tower tests (NTRS 19720010301) show weightless liquid boiling all through after 2 to 3 seconds. So with hundreds of tonnes on board the pressure is back in 5 to 10 minutes. With 30 t only part of it comes back, the rest needs heat and hours. With dry main tanks there is almost nothing but the Sun on the gas and a trickle from the headers.
- After the climb only a warm layer on top is ready to boil (`LAYER`, 45 t, a guess); the propellant below was loaded far colder. Heat in orbit slowly adds to it. Not shown: cold liquid sloshing through the gas and making the pressure drop.
- Heat from outside (`soak`): 15 to 110 kW round the Earth, 6 to 50 kW round Mars, by side and daylight. 100 kW boil off about 25 t a day. Casey Handmer's estimate (2025) agrees: 77 t a day at 300 kW. SpaceX has published no figure. How the bare steel and the tiles take up heat is from tables, not measured on a ship. **It is not taken off the propellant**: a flight of months would arrive empty without the insulation or shade a real one would need.
- While the engines run, hot gas from them goes back into both tanks (known for Starship). It is meant to fill the room of the burnt propellant; that it can also raise the pressure by 150 kg/s of cool gas (`PUMP`) is an estimate. Nearly empty tanks take about two minutes from 1 to 6 bar.
- The vents open at 6.3 bar and close at 5.4. They are drawn brighter than a real camera would show them, also at night, and for at least 1.5 seconds of real time however fast time runs, because the owner wants to see them.
- The bar (`mode`) leaves out the thrusters' single short pulses that hold the ship still.
- Pressure bottles (COPVs) don't feed the thrusters here, and nothing found says they do. Booster: in the chines, for spinning up the engines, next to CO2 bottles against fire. Ship: some round the methane header tank for starting the engines, twelve more at the foot of the payload bay (both Wikipedia); SpaceX says the one that burst on Ship 36 stored nitrogen in the payload bay, not what for.

## After staging
- `backWay` in `world.js` works out the booster's flight from separation on: weight, thrust along its axis (`FLIP`), drag and gravity, with the engine times of `raptor.js`. Mass (640 t at separation), thrust (about 58 % of full) and how fast it turns over (9 s) are estimates. `BACKK` and `BACKP` are solved so that it arrives where the last part begins (7.6 km out, 29 km up, at 331 s): after a change to any of them, to `FLIP` or to the ship's way round staging (`partWay`), solve them again. Check: about 86 km and 2,100 km/h at 182 s, as on SpaceX's display.
- The ship goes by the same clock there, so the distance between the two is real. From 67 to 77 film seconds the film slows down to real time and then speeds up (`backPace` in `app.js`), and its camera looks past the ship at the booster. Beyond 1.5 km a small glow, and after shutdown a glint, keep the booster visible (`spot33`); their brightness is chosen by eye.

## Fire and steam at the pad
- `createTrenchFire` in `fx.js` works the fire out along every line of sight. After photos of the 33-engine firings: on Pad 2 it fills the whole mouth of the trench on both sides, up along the slope of the mount to about deck height, nearly white at the bottom and orange at 50 to 80 m, where the steam starts. On Pad 1 it blazes under the table and licks out between the legs to about 30 m, inside a ring of low white steam.
- It races: about 300 m/s at the mouth of the trench on Pad 2, slowing to about 130 at the far end, and about 220 m/s on Pad 1. In 60-pictures-a-second films of the booster 19 firing the pattern in the flames is a new one after one or two pictures, while the steam round it hardly moves; ours was made to match that. The speeds in metres and how deep one sees into the fire are estimates. All its speeds must come out even over the 60 seconds its clock runs for, or it jumps once a minute.
- The steam (`world.js`, "launch smoke") must start where the fire ends, or it hides it. On Pad 2 a roof of slow steam also stands on top of the fire, close to the mount, lit from below. On Pad 1 it stays low. With all engines lit almost no water is left to see.

- **When the water starts.** SpaceX's published countdowns turn it on 17 seconds before liftoff on Pad 2 (Flights 12 and 15) and 10 seconds before on Pad 1 (Flights 8 and 11); `WATER` in `overlay.js` and `lead` in `world.js` hold the two numbers. On Pad 2 it reaches the open ends of the trench about 1.6 s later and the deck about 4.5 s later, judged from SpaceX's water tests. The published "ignition sequence" is T-3, but the engines are seen to light at T-1.6. A hand-flown launch has a count of only 12 seconds, so its water starts at T-10 on both pads: shortened on purpose.
- The countdown must take its real time on a slow device too. A picture moves the effects on by 0.05 s at most, and what is left over (`lost` in `app.js`) is added to the clock until liftoff. Without it, 17 seconds of water lasted 34 at ten pictures a second.

## Booster catch
- The catch pins of V1 and V2 sit level with the grid fins, their foot 3.7 m below the top of the hot-staging ring (give or take 0.2 m). Measured on NASASpaceflight's photo of booster 12 (October 2024), with the ring (1.8 m) and the hull's hoops (1.83 m) as rulers; the fitting is about 0.7 m tall there. A SpaceX photo of a booster hanging in the arms (2024) agrees: about 2 to 2.5 m of it stand above the arms without the ring. The ribs round the top end 5.9 m down, beside the pins about 7 m (same photo).
- So a V1 or V2 booster hangs 3.62 m lower in the arms than a V3 one, whose pins are 7.32 m down: `PAD.hang` in `earth.js`. V3's were not measured again.
- The catch pins of V1 and V2 are bare steel like the hull (NASASpaceflight's photo of booster 12, October 2024). Any brown in them is the ground mirrored in the metal, so it belongs to the reflections, not to the colour.
- `homecoming.js` flies a body with weight, drag, lift and thrust, with a guess for mass and drag. Its lean is one smooth curve over the whole flight, worked out so that it arrives at the tower: no separate legs, or it seems to jerk from one to the next. It should turn back once at most and stay near 2° a second. After a change check that, on both pads, and that the closing arms (`q.grab` in `world.js`) don't touch it before 388.6 s.

## Stars and planets
- Sources, all allowed here with credit: stars to magnitude 6.5 from the HYG database, galaxies, nebulae and clusters from OpenNGC (both CC BY-SA 4.0, and so is `stars.json`), the Milky Way from NASA's Deep Star Maps 2020 (Gaia). Distances of galaxies and nebulae are rounded, commonly published values.
- Planets: JPL's table of orbits (`wander` in `orbit.js`), checked against JPL Horizons for 26 December 2026: all seven within 0.07 degrees. The Moon: see the head of `orbit.js`.
- In a hand-flown flight the sky follows from the flight and its date. In the film and the standing scenes the Sun is placed by hand for good light, so today's sky is turned until its Sun stands there (`skyOf` in `app.js`): everything is right relative to the Sun and to each other, but not for the clock.
- Space is pure black. A real camera set for a sunlit ship would show hardly any stars; they are shown anyway, brighter than they would be, because the owner wants to see them.
- Visiting a star (`visit.js`, data from `tools/sky/visit.mjs`): 544 sizes are measured (JMMC catalogue, Duvert 2016); the rest are worked out from brightness, distance, color and dust. Against the measured ones two thirds are within about 15%, nine tenths within 0.69 to 1.41 times. Sizes that come out above 1,200 Suns are left out and shown as "Not known". Color follows the temperature; spin (Bright Star Catalogue) is a minimum, and the bulge follows from it with a mass guessed from the star's light.
- The worlds of the solar system (`worlds.js`): size, flattening, axis and turning after the IAU, light from where the Sun stands on the day of the flight. Saturn's rings have their real radii. Maps are photos (sources at the top of the file), Mercury's in its gray tone, Neptune's made paler, because the Voyager pictures were too blue. Saturn, Uranus and the clouds of Venus and the Earth are drawn, and the panel says so.
- Made up there, and said so on the page: the pattern on a star's surface, how close its companions stand, which way it leans. Not said: planets' orbits are drawn as circles, all in one plane, with planets at any place on them. Planets come from the NASA Exoplanet Archive (December 2026).
- The sky from another star has every star at its catalogued distance, so only stars visible from Earth are in it. The 206 without a distance stand at 5,000 light-years. The Milky Way behind them doesn't change.
- Photos: Digitized Sky Survey, colored by CDS, fetched from their server when asked for; nothing of it is stored here.

## Rollout: tipping and collisions
- Transporter, stand and vehicle rock as one block about the wheels (`sway`, `tilt` in `roll.js`). An empty ship needs about 0.33 g sideways to go over, an empty booster 0.21 g, from the width of the transporters and estimated masses. So neither can tip from steering at 25 km/h, and both do in a hard turn at 90.
- The two pairs are solid to each other (`ram.js`): momentum is shared, frames spring back 15 %, struck tyres scrape, and the load rocks because its wheels are jerked. Masses are 360 t (ship) and 440 t (booster) with transporter and stand, both estimates.
- Both blow up when a knock crushes more than 12 MJ of steel (about 40 km/h between two loaded pairs), when the leaning hulls meet with more than 1 MJ, or when one falls against the other. Those two limits are guesses. The empty tanks of a real rollout would hardly burn; the fireball is for show.

## Landing game
- It may help more than a real ship could, but only for a player on Easy, Normal and Hard: it pushes sideways up to 6 m/s² and leans about half of what that takes, is pushed across its hull while belly down, and brakes the speed of the flip off before it hands over. The autopilot, the film and "No help" fly without that ("No help" has twice the real thrusters).
- The booster answers more slowly than the ship (`quick` in `steer`), and every push builds up over a moment. Sudden pushes made it rock.
- The throttle guide (`calm`, `hover` in `landing.js`) always leads down, more slowly while the vehicle is still beside the arms, and never below `LOW`: the engines go out only once it is caught. The automatic throttle follows the same curve.
- A key must show within about 0.3 s and move the ship visibly within a second. Check that after any change to `steer`, `dropSteer`, `flipSteer` or `soft()` in `solid.js`, and let the thinking be done by a player who answers a quarter of a second late.

## Glow of re-entry
- Earth and Mars glow in different colours, because the gas is different (`ph` and `ma` in `world.js`, the light it throws on the hull in `app.js`, the sky behind it in `earth.js`). Earth: salmon and purple at orbital speed, gold as it slows down.
- Mars: whitish blue with some blue-green. NASA ran both gases in the same arc-jet (Splinter and others, HYMETS, Langley, NTRS 20110003632): air glowed "pinkish-orange", their Mars gas "whitish-blue". That gas held 24% nitrogen, the real air of Mars about 3%, so it may overstate the violet-blue of CN.
- It fits the bands measured in shock tubes at the speed of a Mars entry: CN violet (about 390 and 420 nm) and C2 Swan (about 470 to 560 nm, blue to green; in one test only above 6.3 km/s).
- Estimated: the exact shades, how much green, and that the glow is as bright and as large as on Earth. No colour picture of a real Mars entry was found. The hot heat shield itself glows orange on both.
- Shape: the glow lets go where the airflow last touches steel, so `outline()` in `world.js` works out the ship's outline as seen along the airflow, flaps included, for whatever angle it flies at. Nose ahead (64° in the entry scenes) that is the tip at one end and the edge of the skirt on the shield side at the other, not the middle of the tail. Check both ends close up from the side after any change.
- The wake ends nowhere sharply: each streak thins out at a length of its own (56 to 84 m, chosen by eye), inside the box that is looked through. Check with the picture brightened a lot: a cut shows there first.

## Lost heat shield tiles
- About one descent in three loses a tile, a few of them two. Any single tile can go, on the hull and on all flaps (`LOST` in `app.js`), except those hidden under the flap fairings and catch pins, and the smooth tip. The fairings and rounded hinges are painted, so they lose none.
- The tile is really gone. Below it lies the white ablative layer, charred along its edge. How it chars is a guess.
- The rust follows the air over everything: tiles, fairing, hinge, flap and bare steel (`scar` in `app.js`). It fades out by itself and ends hard only where a surface ends. Its colour and length are estimates.

## The old Pad 1
- `oldpad.js` and the `old` branches in `site.js` show it as it stood in 2025, before it was torn down: a ring on six legs, twenty clamps, the star-shaped steel plate that sprays water upwards. There is no trench: the exhaust hits the plate and spreads in all directions, and so do the smoke, the dust and the push on the cloud.
- Best sources: a San Antonio Express-News photo of November 2023 with a booster on the mount, NASASpaceflight pictures of November 2025 after the last flight, RGV's overhead view of 4 July 2025. Photos of April 2023 show an older state (small hood, no stairs at 120 degrees).
- Legs: the boxes in front are 4 m wide (a 9 m booster in the same photo gives the scale) and end about 3.5 m below the table. The leg under the hood has stairs in its outer side up to 10 m and open stairs from there; the leg at 120 degrees has stairs in a shaft that goes up over the edge of the table. Both survived the launches, so they are drawn.
- On launch day nothing stands on the table: no railings, lamps or boxes. The scaffolding there is from the time between flights.
- The hood of the quick-disconnect stands about 4.6 m above the table. Two rows of thick lagged lines run from it under the edge into the leg next to it.
- The water comes in through pipes that lie buried: the ground round the plate is flat, dark out to about 22 m.
- Tower: thick, pale grey, weathered columns with slightly darker grey bracing, and dark plates without a gap from the concrete foot up to about 49 m.
- Colours, from NASASpaceflight's photos of September and October 2024 and March 2025 and SpaceX's of October 2025: the frame is the same light grey as the tower of Pad 2; only the arms are dark. The sunlit columns are stained sand and rust low down, which is not drawn. The table is clad in dull tan, the legs are a greyish brown, the hood is dark brown with rust.
- Assumed: the three legs on the far side look like the one at 60 degrees, and the size of the plate is read off photos.

## Pad 2
- The bottom of the booster stands about half a metre above the deck, its clamps in a round recess: NASASpaceflight's ground photos of booster 19 (March 2026). The hoods of the quick-disconnects rise about 5 m above the deck. Their arms slide on rails and stay inside the hood at the back, connected or pulled back (they travel 4.75 m, the hood has no room for more); three hoses lie on each arm and hang in a loop to pipes in the floor. That, and the thickness of the hoses, are estimates: no photo shows the inside.
- Tower: light grey columns and bracing, dark blue-grey arms (NASASpaceflight, August 2025; a SpaceX photo before Flight 15 shows the same columns).
- The deck is grey steel with short pale weld marks, no lamps and no boxes (overhead photos by RGV Aerial, 2026).
- Size: `DECK` in `earth.js`. The deck stands 15.2 m high (give or take 0.8 m) and its top is 21.4 m along the trench by 22.2 m across it (give or take 0.7 m). No published figure was found, so it is measured:
  - Google's satellite picture (Airbus and Maxar, 2026), by its own scale: about 21.4 by 22 m, and the slope ends 19.5 to 20 m from the middle at the ground.
  - NASASpaceflight's ground photo of booster 19 on the pad (18 March 2026), camera worked out from the two towers and the 9 m wide booster: 21.0 m along the trench and 13.6 m high, plus up to about a metre hidden behind the kerb. The slope ends 19 m from the middle.
  - NASASpaceflight's photo straight into the trench (20 November 2025): the height is 0.68 of the width across, so about 15.1 m.
- The top (deck, clamps, quick-disconnects) was drawn for a deck 17.2 m high and is moved as a whole (`UP2` in `site.js`). The ground and the tower follow from `GY2`.
- The round recess is 12.4 m wide (give or take 0.6 m). Google's satellite picture gives 11.8 m by its own scale. NASASpaceflight's overhead photo of booster 19 on the pad (mid April 2026) gives about 12.2 m by the 9 m booster, and its aerial photo of the empty pad (22 July 2026) 12.4 to 13.2 m by the deck.
- The trench is 16.4 m wide between its walls (give or take 0.7 m), and off the middle: the wall under the slope is about 3.5 m thick, the one towards the tower 2.3 m. NASASpaceflight's night photo straight into the mouth (published 2025) shows the opening as 0.75 of the width across; the July aerial photo shows the same thick wall.
- Clamps and covers: NASASpaceflight's close-up of the recess (May 2026) and the July aerial photo. With a booster on the pad the 20 covers lean out over the rim. Afterwards they lie flush against a smooth pale wall that goes down about 5 m. How the covers are hinged and the exact shape of the hooks are estimates.

## Tank farm and buildings
- State of August 2026. Outlines and places: OpenStreetMap (© OpenStreetMap contributors). Looks: RGV Aerial's oblique and overhead photos of February and March 2026.
- Lying tanks, west to east: 8 oxygen, 4 nitrogen (cream), 2 newer oxygen, 2 of unknown content, 2 nitrogen (white), 2 old ribbed methane, 4 methane, 2 short fat methane.
- Estimated from photos: upright tanks 14 to 22 m tall (give or take 2 m), vaporisers 14 m, megabunker 10.5 m, power buildings 6.5 m. The number of pumps is counted roughly, what each pipe does is a guess.
- Air separation plant: the tower of 159 feet (48.5 m) comes from press reports about its building permit. The second block (22 m) and the places of the machines are estimates; it was still being built in the photos.

## Production site
- State of December 2026. Outlines and places: OpenStreetMap (© OpenStreetMap contributors). Looks: RGV Aerial's photos of August to December 2026.
- Mapped heights: Gigabay 116 m, Mega Bays 100 m, low hall of the Starfactory 16.3 m, Raptor Nest 15.8 m, big tent 14 m.
- Measured in two photos (one from the south-east, November; one from the west, December) whose camera was worked out from nine to thirteen known corners, error about 6 pixels or 1 to 2 m: Mega Bay rings every 9.45 m from 7.3 m up, windows at 91.4 to 97.8 m (Mega Bay 2) and 90.4 to 94.2 m (Mega Bay 1), Gigabay windows around 97.5 m and doorways 88 m, highway front of the Starfactory 30.5 m, garage 17 m, offices by the village 19.5 m.
- Each Mega Bay has one doorway, 27 % of its side wide, with one ring of steel passing above it. Its height (82.5 m) is where that ring hides the edge.
- Less certain: the Starfactory's roof steps in between (18, 24 and 28.5 m; the photos differ by up to 4 m), its slopes, the depth of the wells in the Gigabay's roof (2.4 m here so that they clear the cranes; deeper in reality), the back doors of the Gigabay, and the places of rings, containers and roof coolers, which are read off roughly.
- The picture on the garage is a free drawing of the real one, not a copy.

## Orbit scene and refueling
- The Orbit scene is a hand-flown flight (`flight.js`) that starts in orbit: Earth 210 km, Moon 100 km, Mars 250 km, all chosen by us, with 260, 700 and 900 t of propellant. Orbit, Sun, stars, thrusters and tank pressure are worked out as in any other flight. Left alone at normal speed it vented after 35 minutes at the Earth and 1.8 hours at the Moon, then every 2 to 2.6 hours, and not once in 8 hours at Mars. Small things shift this by hours: how the ship stands to the Sun, how often the thrusters fire, and how fast time runs.
- `refuel.js` is the refueling film. The ship goes to the tanker, as in NASA's plan for the Moon lander: a tanker that other flights have filled waits in low Earth orbit, and the lander docks with it and fills up. No published plan was found that puts a tanker round the Moon or Mars, so there the action is grayed out.
- The film plays on top of the flight: the flight gives place, Sun and time, the film turns the ship and fills its tanks, and the flight goes on from there. It needs a round orbit 150 to 1,000 km up (`refuelWhy` in `app.js`), chosen by us.
- The way up is half a lap from an orbit 40 km lower, by Clohessy and Wiltshire's equations. One burn on one centre engine starts it, the thrusters take out what speed is left. Heights, speeds, times and which engines burn are assumed.
- Two stretches are hurried: the way up (half a lap to one and a half in 16 seconds, as much as it takes to dock in daylight) and the filling (hours in 24 seconds, in which the flight itself goes on at normal speed). The tanker starts with 1,700 t, enough to fill the ship once.
- "Call a tanker" is the other way round: there the tanker comes to you (`rendezvous.js`), with 200 t.
- The tanker's two flashing lamps (`lamps` in `tanker.js`) are assumed, their shape and places too: a foot, a ring and a clear dome on the steel.
- Mars from orbit: the Murray Lab's mosaic of the Context Camera, `CTX1` on Esri's server. The first one, `CTX`, had 1.4 % without a picture at the start of our orbit, in strips up to about 250 km long that showed as blurred patches; the later one has 0.1 % in the tiles that could be measured, and marks them as clear, so dark ground is no longer taken for a gap. The camera itself is sharp to 5 or 6 m, but the scene loads about 80 m to a dot below the ship and 330 m farther out.
- `moon.webp` and `mars.webp` are the wide pictures of `earth.js` at 2048 dots round (LRO wide camera, NASA/GSFC/ASU; Viking, NASA/JPL/USGS). They come with the page and are shown until the pictures from the servers are there.

## Starlink V3
- Known: about 7 × 3.5 m folded. SpaceX has published no drawing. The rest is worked out from the two onboard cameras: the folded arms of the solar wings with coil springs at their hinges (`PACK` in `world.js`). How the wings are folded is a guess, marked as such there.

## Quick disconnects of the booster on the pad
- Housings after close photos of Pad 2 (bare steel, sea-green sloping rear cover). How deep their shafts go is not known.

## Onboard cameras

Placed by `mountCam()` (ship) and `bvCam()` (booster) in `app.js`, both through `lens()`. Position and direction are worked out from where the end of the hull and other parts stand in frames of SpaceX's films of Flights 5, 11, 14, 15 and 16. SpaceX publishes neither the places nor the lenses.

- **Front flaps** (ship): on the lower edge of the flap, about 2.6 m off the hull, looking back. The end of the hull stands at 57 % across, 60 % down with the flap out. The camera is fixed to the flap, so the picture rolls as it folds: during re-entry the hull hangs from the top. V2 films show the descent the other way up; that is not copied.
- **Rear flap** (ship): from the steel side at the inner face of the flap, hinge at the bottom.
- **Engine bay** (ship): on the wall between two vacuum engines, looking across.
- **Booster V3**: half way up beside the big outside pipe, looking down the hull, which fills the left fifth of the picture. No grid fin is in view. The view beside a grid fin is our own.
- **Booster V1, V2**: near the top, catch pin left of the middle at the bottom, grid fin standing up at the right, engines at the far left. Solved from a frame of Flight 5 (T+2:34) after the pins were moved; the lens is 90 degrees here. The solution would like to sit even higher, on the ring, but the ring is thrown off.
- **Down past the Raptors**: bells hang from the top edge, the ground is below.
- Assumed: a lens 100 degrees wide without the bulge of the real fisheye lenses (the rear flap needs 134 degrees to show the whole flap).

## Light and water
- Ship and booster have the same satin steel: roughness about .30 for both, equally bright. A close-up of the joint between them ("Space X booster Full Stack", Wikimedia Commons) shows no difference in finish. The number itself is judged by eye from how wide the Sun's streak is on the booster in "Starship full stack with Jeep" there; SpaceX has published no figure.
- The floor on top of the towers is worked out in the shader (`WORN` 3 in `surface.js`), so it stays sharp from close up. So are the welds and seams on Pad 2's deck (`WORN` 4). The size of its plates and the rust are estimates.
- Shade is lit by the sky and the ground only, so it is clearly darker than sunlight. Corners get less of that light (`createAO` in `surface.js`), and concrete and painted steel show joints, streaks and dirt (`worn`). The strength of the ageing is judged by eye, not measured.
- Waves are a sum of many small ones that come in groups. Those too small to see make the water rougher instead, which stretches reflections downwards. The slopes grow with the wind.
