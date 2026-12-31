# How it is put together

`app.js` is the table of contents: it lists the parts in `app/` in the order they start, with a line on what each does. Together they are the heart: they build the ship, read the controls and draw. `step(now, dt)` in `app/loop.js` runs once a frame and calls everything else in a fixed order. The files beside `app.js` know nothing of these parts and get handed what they need.

At the top of each part stand its imports from `../app.js` (what it takes from the others) and its `export { }` (what it gives them). Sections inside are marked `// ---------- name`.

State worth knowing. What several parts change is in `app/state.js`, all with a comment; it is changed through `state`, as in `state.fly = -1`:
| Name | Meaning |
|---|---|
| `S` | Saved settings (`localStorage.starship3`); `S.gfx`, also called `G`, holds the graphics settings |
| `fly` | Second of the mission film, −1 when it isn't running. `after` = it has ended |
| `sim` | The hand-flown flight; `sim.s` is its state. The Orbit scene is one too, with `sim.calm` set until somebody takes control |
| `fall.game` | The landing game |
| `ctl` | Manual control taken during the film |
| `P` | What the main vehicle does right now: `alt` in m, `v` in **km/h**, `flow` = where the air blows to, `boost` = the full stack, `heavy` = the booster alone, `mars` = 1 for Mars and 2 for the Moon |
| `world.B.pose` | The booster after staging, a state of its own like `P` |

## Files
| Files | What they do |
|---|---|
| `app`, `app/` | The simulator itself, see above |
| `clouds` | The clouds as volumes, their shadows, and how they look to other cameras. What the weather is right now is worked out in `createWeather` (`fx.js`) |
| `wind` | The wind as whatever flies feels it: how hard it blows at each height, the gusts, how hard it pushes. Strength and direction come from the weather in `fx.js` |
| `tornado` | The tornado of the absurd sideways storm |
| `world`, `earth`, `site`, `oldpad`, `starbase`, `relief`, `maplod` | Sky, planets, launch site, production site, Moon and Mars terrain, map tiles |
| `land` | The land around both sites as a model: ground, water, surf, grass, brush. Where everything stands comes from `land.bin`. `world.land.at(x, z)` gives the height of the ground |
| `grain` | The grain of all ground: two repeating pictures (close by, and patches for further off), painted once at the start. `dress(material)` gives it to a painted sheet, `land.js` uses it directly |
| `flight`, `orbit`, `rendezvous`, `refuel`, `landing`, `solid`, `flaps`, `rcs`, `filmland`, `homecoming` | Physics: free flight, orbits, docking, refueling as a film in the Orbit scene, landing rules, collisions (Rapier), flaps, thrusters, the ship's landing in the film (a recorded flight), the booster's last 50 seconds (worked out when first needed) |
| `waterworks` | Pad 2's deluge pipes, and the X-ray view of its tanks and pipes with the water in them |
| `engines`, `raptor`, `jets`, `fx`, `shock`, `wreck` | Engines, which of them burn, plumes, smoke, shock waves, explosions |
| `raptor3`, `enginepanel` | One Raptor 3 for the test stand, outside and inside (`outside()` gives `booster.js` its outside in one piece for the 33 of V3), with its start, stop and X-ray; its panel and labels. Knows nothing of the site: `createRaptor3()` gives a group in metres (0 = middle of the bell's lip, +y up the engine, any direction in the world), `MOUNT`, `LOX`, `CH4` for the stand, `fire()`, `stop()`, `update(dt)`, `state`. `app/testfire.js` ties it to the page and the sound through `world.test.engine` |
| `mcgregor` | The engine test site at McGregor, Texas: the stand Raptor North with the engine in it, its twin Raptor South, the land round them (`mcgregor.webp`, `mcgregor-wide.webp`). Loaded only when somebody first goes there (`testStep` in `app/testfire.js`), then found as `world.test`. The pose has `away`: no ship, no booster, no Starbase, the ground at y = 0, and view angles that count from the south |
| `booster`, `tanker`, `spmt`, `roll`, `garden`, `satcam`, `starlink` | Other vehicles and models |
| `orbiters`, `space/` | What the ship meets in orbit: models built here, and NASA's (made with `tools/space`). They are loaded when their turn comes. When and how they fly by is in `app/encounters.js`; `ship.meet('iss')` calls one for a test |
| `cars` | Every car: parked, driving, at the roadblock. The shapes are in `cars.bin`, made with `tools/cars`; whose models they are is in `docs/credits.md` |
| `propellant` | Propellant on the launch pad: loading, draining, firing the booster there. Ship and booster each on its own. Knows nothing of the screen; `frostStep` in `app/scenes.js` moves it on, and the frost, the liquid and the loading graphic take their levels from it (`LV`) |
| `ram` | Collisions between the two transporters on the road |
| `fluid`, `gpufluid`, `inside`, `innerview`, `tankview` | Propellant in the tanks and the see-through hull |
| `map`, `overlay`, `hotkeys`, `output`, `wall.html`, `keys.html`, `obs.html` | Orbit map, webcast graphics, key list, OBS output, camera window, hotkey window |
| `surface`, `water` | Wear and shaded corners on every surface; how water looks, with the mirrored picture |
| `unseen` | Leaves out of a picture what its camera can't see: `unseen(part, gone)`. For the ship and the booster the parts are named in `app/hidden.js`, for the production site in `garden.js` |
| `ui.css` | The parts all panels are made of: cards, buttons, choices, steps, lists. The rest of the look is in `index.html` |
| `phone`, `touch`, `touch.css` | Phones and tablets. `phone` decides whether this is one and how much smaller its pictures get, `touch` has the touch controls and `touch.css` the layout. The last two are loaded only there |
| `osd` | The performance display, and the same numbers in the Graphics tab. With the local server it also asks `/pc` (`server.mjs`) how busy the whole PC is |
| `gate` | Grays out options that can't be used right now and says why |
| `welcome`, `tips` | For people who are new here: the start screen and the tips. Its pictures are in `welcome/` |
| `awards` | Achievements: the list, noticing them, the pop-up with its sound, the panel. It only looks at the simulator, through the object handed to it in `app/ready.js` |
| `sound`, `crackle` | Sound |
| `nature` | The sounds round about: surf, wind, rain, birds, crickets, traffic, transporters, tornado. `outside()` in `app/hearing.js` tells it where the camera is, `hear()` decides how much of each it hears |
| `birds` | The grackles: their color, skeleton, flying, landing and what they do while they sit. Where they can land is `ROOST` in `app/perches.js` |
| `fun` | The score of the landing game |
| `stars` | Stars, planets, galaxies and Milky Way in the sky, and what the pointer is on. Its data, `stars.json` and `milkyway.webp`, come from `tools/sky/make.mjs` |
| `visit` | Flying to a star that was clicked, and photos of galaxies and nebulae. Its data, `visit.json`, comes from `tools/sky/visit.mjs`; run that again whenever `stars.json` is made anew. The fun facts are in `funfacts.json`, by the name of the star, the world, or the number of the object such as "Messier 31" |
| `worlds` | The Sun, the planets and the Moon for `visit`: their facts, maps, how they stand, and the drawing of a globe with rings |
| `mural` | The Mars picture on the garage of the production site, painted once at the start, in metres of wall |
| `homes` | The houses of the village: walls, hipped roofs, windows, doors, and the painted shingles, bricks and boards. Their rectangles are `HOMES` in `starbase-data.js`, fitted to the mapped outlines by `node tools/homes.mjs write` |
| `roundabout` | The roundabout at the end of Highway 4 between the pads and the beach: shape, picture, and the way of the cars round it |
| `garage` | The parking garage inside: levels, slopes, stairs, lamps. `GARAGE` is its plan for the cars: the way up (`way()`), the parking spaces (`stalls()`), heights and doors |
| `starbase-data` | Outlines of the production site and the road (OpenStreetMap) |
| `pack` | Squeezes large painted pictures on the graphics card |
| `picture` | Loads a picture file as a texture without stopping the film |
| `worker`, `tongue` | Face tracking |
| `lib/` | Third-party code, kept here so it also works offline. Don't edit |

## Good next steps for the structure
1. One shared helper for "draw from another camera, then put everything back". It is written by hand in about eleven places.

A new part: a file in `app/`, a line in `app.js` and one in the list of preloaded files in `index.html`. `node test.mjs` says what is missing.

Leave `step()`, `world.update`, the landing game and the manual flight as they are unless there is a reason: splitting them brings no speed.
