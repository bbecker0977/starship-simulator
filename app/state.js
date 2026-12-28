// What several parts change while the program runs. Every part reads these by name (import { fly } from '../app.js'),
// and changes them through state: state.fly = -1. JavaScript lets no file change what it has imported, so a plain fly = -1 fails.
// What only one part changes is kept in that part.

// The flight
export let fly = -1;              // second of the mission film, -1 when it isn't running
export let pre = null;            // the same clock before second 0: the countdown
export let after = false;         // the film has ended
export let sim = null;            // the flight by hand; sim.s is its state, sim.calm = nobody has taken control
export let ctl = null;            // manual control taken during the film
export let fall = null;           // the ship's fall; fall.game = the landing game
export let P = null;              // what the main vehicle does right now (docs/architecture.md)
export let sceneT = 0;            // seconds since the scene began
export let arr = null;            // a new stack flies in
export let refuel = null;         // the refueling film
export let refuelCam = '';        // where its camera is
export let refuelPh = '';         // the part of the film its camera has moved to

// The film's clock
export let held = false;          // the countdown waits
export let cleared = false;       // it was let go
export let loadAt = null;         // the second of the film at which the propellant began to flow in
export let paused = false;         // by the pause button or key
export let grabbing = false;      // the timeline is being dragged
export let seekTo = null;         // the second to jump to
export let roll = false;          // after a jump: the seconds before it are worked out quickly, so that smoke and engines are there
export let lost = 0;              // real time beyond the longest step
export let prev;                  // when the last picture was drawn
export let wantTurn = null;       // how far the engines are swung, when somebody steers or the flight by hand runs

// Engines and effects
export let thrust = 0;            // of the ship, 0 to 1
export let boost = 0;             // of the booster
export let engineKey = false;     // the engines are switched on by hand
export let wide = 0;              // how long the mouth has been wide open
export let shake = 0;             // how hard the head is shaken; above 1 a ship in the arms falls
export let lift = 0;              // 1 once the stack has left the pad: the wind tears at its cold vapor
export let dipT = 0;              // the picture is dark for a moment
export let hold = null;           // a pose of the face for tests, instead of the webcam
export let tileCount = 0;         // tiles on the heat shield
export let lostAt = 0;            // the graphics card has given up

// Satellites
export let fleet = null;          // the drawn ones
export let queue = 0;             // asked for and not yet out
export let holdDeploy = false;    // the button is held down
export let paidN = 0;             // how many the film has put out
export let late = 0;              // put out by hand after that
export let debris = null;         // models of things in orbit (createDebris in fun.js)

// The landing game
export let landHv = false;        // the booster lands, not the ship
export let landDue = false;       // it begins as soon as the physics is loaded
export let landMsg = null;        // the scorecard

// The screen
export let menu = '';             // which one is open
export let tab = 'dFly';          // of the settings
export let pickAt = 0;            // the chosen view, -1 = the saved one
export let viewK = '';            // what the pictures in the Views tab were made for
export let mapAt = 0;             // the picture in which the map's text was last renewed

// Starting, and the webcam
export let booting;               // the opening picture is up
export let blind = true;          // nothing is painted yet
export let ghost0 = () => false;  // a program is still being prepared
export let anchor = null;         // the head's resting place
export let camPump = null;        // keeps the webcam going in a covered window

export const state = {
  get fly() { return fly; }, set fly(v) { fly = v; },
  get pre() { return pre; }, set pre(v) { pre = v; },
  get after() { return after; }, set after(v) { after = v; },
  get sim() { return sim; }, set sim(v) { sim = v; },
  get ctl() { return ctl; }, set ctl(v) { ctl = v; },
  get fall() { return fall; }, set fall(v) { fall = v; },
  get P() { return P; }, set P(v) { P = v; },
  get sceneT() { return sceneT; }, set sceneT(v) { sceneT = v; },
  get arr() { return arr; }, set arr(v) { arr = v; },
  get refuel() { return refuel; }, set refuel(v) { refuel = v; },
  get refuelCam() { return refuelCam; }, set refuelCam(v) { refuelCam = v; },
  get refuelPh() { return refuelPh; }, set refuelPh(v) { refuelPh = v; },
  get held() { return held; }, set held(v) { held = v; },
  get cleared() { return cleared; }, set cleared(v) { cleared = v; },
  get loadAt() { return loadAt; }, set loadAt(v) { loadAt = v; },
  get paused() { return paused; }, set paused(v) { paused = v; },
  get grabbing() { return grabbing; }, set grabbing(v) { grabbing = v; },
  get seekTo() { return seekTo; }, set seekTo(v) { seekTo = v; },
  get roll() { return roll; }, set roll(v) { roll = v; },
  get lost() { return lost; }, set lost(v) { lost = v; },
  get prev() { return prev; }, set prev(v) { prev = v; },
  get wantTurn() { return wantTurn; }, set wantTurn(v) { wantTurn = v; },
  get thrust() { return thrust; }, set thrust(v) { thrust = v; },
  get boost() { return boost; }, set boost(v) { boost = v; },
  get engineKey() { return engineKey; }, set engineKey(v) { engineKey = v; },
  get wide() { return wide; }, set wide(v) { wide = v; },
  get shake() { return shake; }, set shake(v) { shake = v; },
  get lift() { return lift; }, set lift(v) { lift = v; },
  get dipT() { return dipT; }, set dipT(v) { dipT = v; },
  get hold() { return hold; }, set hold(v) { hold = v; },
  get tileCount() { return tileCount; }, set tileCount(v) { tileCount = v; },
  get lostAt() { return lostAt; }, set lostAt(v) { lostAt = v; },
  get fleet() { return fleet; }, set fleet(v) { fleet = v; },
  get queue() { return queue; }, set queue(v) { queue = v; },
  get holdDeploy() { return holdDeploy; }, set holdDeploy(v) { holdDeploy = v; },
  get paidN() { return paidN; }, set paidN(v) { paidN = v; },
  get late() { return late; }, set late(v) { late = v; },
  get debris() { return debris; }, set debris(v) { debris = v; },
  get landHv() { return landHv; }, set landHv(v) { landHv = v; },
  get landDue() { return landDue; }, set landDue(v) { landDue = v; },
  get landMsg() { return landMsg; }, set landMsg(v) { landMsg = v; },
  get menu() { return menu; }, set menu(v) { menu = v; },
  get tab() { return tab; }, set tab(v) { tab = v; },
  get pickAt() { return pickAt; }, set pickAt(v) { pickAt = v; },
  get viewK() { return viewK; }, set viewK(v) { viewK = v; },
  get mapAt() { return mapAt; }, set mapAt(v) { mapAt = v; },
  get booting() { return booting; }, set booting(v) { booting = v; },
  get blind() { return blind; }, set blind(v) { blind = v; },
  get ghost0() { return ghost0; }, set ghost0(v) { ghost0 = v; },
  get anchor() { return anchor; }, set anchor(v) { anchor = v; },
  get camPump() { return camPump; }, set camPump(v) { camPump = v; },
};
