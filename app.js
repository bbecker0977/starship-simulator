// The simulator, put together from its parts. They are started from top to bottom, and this order counts:
// - While a file is being loaded, it can only use what the files above it have made. Inside a function that runs later, it can use everything.
// - What is added to the scene first is drawn first, and the first to listen for a key hears it first.
// Every part gets what it needs from the others through this file: import { P, world } from '../app.js'.
// So a name can be given out only once in all of app/. Never import one part from another directly: that changes the order.
import './phone.js';                   // First, because on a phone it changes how pictures are painted
export * from './app/state.js';         // What several parts change: fly, P, sim, ... and how to change it
export * from './app/settings.js';      // Small helpers, the saved settings (S) and graphics presets, and the short messages at the edge of the screen
export * from './app/stage.js';         // The renderer, the scene with its lights, and the bending of the ship in the shaders
export * from './app/hull.js';          // The hull: its outline, the steel, frost, traces of re-entry and the heat shield
export * from './app/fittings.js';      // What is mounted on the hull: flaps, hardware on the bare side, engines
export * from './app/face.js';          // Eyes and mouth
export * from './app/tracking.js';      // Face tracking with the webcam, and teaching it the tongue
export * from './app/explosion.js';     // Explosions, and what comes after one
export * from './app/satellites.js';    // Starlink satellites as solid bodies, and the debris that flies about in space
export * from './app/scenes.js';        // Builds the world, the physics and the webcast graphics; how full the tanks are, frost and cold vapor
export * from './app/film.js';          // The weather, the clock of the mission film, which engines burn, and the picture of the scene that is due (sceneNow)
export * from './app/refueling.js';     // Refueling in the Orbit scene
export * from './app/light.js';         // What the steel mirrors, and the light on the ship
export * from './app/head.js';          // How the ship bends when the tracked head moves
export * from './app/hearing.js';       // What is to be heard right now, handed to sound.js
export * from './app/safing.js';        // Venting after the catch
export * from './app/loop.js';          // The main loop: step() moves everything on by one picture, paint() draws it
export * from './app/cameras.js';       // The views, rolling the picture, the free camera, the cameras on the vehicles
export * from './app/interior.js';      // The see-through hull and the cameras in the tanks and the payload bay
export * from './app/views.js';         // The Views tab with its small pictures, and hiding what can be seen up the skirt
export * from './app/catching.js';      // The landing game: the fall, the tower's arms, the touchdown
export * from './app/takeover.js';      // Taking over during the mission film; the gas thrusters
export * from './app/docking.js';       // The tanker beside the ship, docking, and handing a flight over to the landing game
export * from './app/handflight.js';    // The whole flight by hand. Its physics is in flight.js
export * from './app/orbitmap.js';      // The orbit map with its burns and journeys, and the instruments of a flight by hand
export * from './app/coach.js';         // The landing game on the screen: scorecard, steps, countdown, guide and small map
export * from './app/hangar.js';        // The hangar: which ship and which booster fly
export * from './app/road.js';          // The rollout, the panels of Studio and Orbit, and the keys that steer
export * from './app/testfire.js';      // The test fire of one Raptor at McGregor: panel, labels, sound
export * from './app/perches.js';       // The sneeze, and where the grackles sit
export * from './app/hidden.js';        // What is left out of a picture because its camera can't see it
export * from './app/sidepicture.js';   // The extra picture (booster, tank, satellite), and putting the whole picture together
export * from './app/wall.js';          // The camera window, and the window with the keys
export * from './app/sky.js';           // The real sky, the names of stars, and visits to them
export * from './app/encounters.js';    // What the ship meets in orbit: the space station, telescopes, the Roadster with Starman
export * from './app/instruments.js';   // The round instruments of the webcast, and the tracker
export * from './app/window.js';        // The mouse on the picture, OBS, the size of the picture and the clock that draws it
export * from './app/graphics.js';      // The Graphics tab
export * from './app/menus.js';         // The menus along the bottom, their buttons and keys, and changing the scene
export * from './app/reasons.js';       // Why an option can't be used right now (gate.js)
export * from './app/ready.js';         // Achievements, and getting everything ready behind the opening picture
export * from './app/start.js';         // The start screen and the tips, and window.ship for tests. Last, because it uses all the others
