// The start screen and the tips, and window.ship for tests. Last, because it uses all the others
import { createTips } from '../tips.js';
import { createWelcome } from '../welcome.js';
import { PHONE } from '../phone.js';
import { tileCount, fleet, queue, fall, shake, sim, ctl, fly, P, pre, held, arr, after, paused, refuel, boost, menu, landMsg, msg, state, $, GFX,
  S, G, save, gate, renderer, scene, cam, body, BEND, bendPt, fuel, uBurn, uWear, uStk, uHol, LOST, rollWear, flaps, blush, T, E, live, stats,
  setFace, startTracking, tongueOn, teach, brain, boomAt, boom, sats, deploy, roasted, world, solid, LV, setWx, film, seek, clearHold, rigid, snd,
  open, frames, drop0, step, C0, CAMS, CT, view, film1, useCam, RL, rollOf, rollLevel, FC, freeOff, freeKey, freeTurn, inner, roomNow, xrayKey,
  insideKey, sayNo, keys, land0, setAssist, gVel, canFly, gasNow, jetFx, tankCall, hand0, bare, mapOn, map, setVer, tanker, rollOn, birds, BV, WALL,
  WL, wallOn, wallSel, wallWin, wallOpen, stars, visit, tick, applyGfx, gPre, setMenu, setTab, opt, refresh, setScene, mission0, redraw, engines,
  doFuel, awards, warmed, meet, meeting } from '../app.js';

// ---------- for people who are new here: the start screen (welcome.js) and the tips (tips.js). What a new tip or a new picture on the start screen has to do or to know goes in here
const leave = f => () => { setMenu(''); if (fly >= 0 || sim) setScene(S.scene); f(); };      // like the Fly tab: what is running ends first
// a moment at which nobody wants to be talked to: a landing, a launch, staging, a flight by hand on its way up or down, a hold that waits for an answer
const tense = () => boomAt >= 0 || !!arr || !!fall && !fall.game?.done || !!ctl || pre != null || fly >= 0 && !TALK.some(([a, b]) => fly > a && fly < b) || !!sim && !(sim.s.mode === 'fly' && P?.alt > 1e5 && !(sim.s.lever > 0) && !sim.s.mate) || !!refuel || !!teach;
const TALK = [[24, 54], [78, 90], [113, 155]];      // seconds of the film in which little happens
const tips = createTips({
  why: gate.why, changed: on => opt('bTips', 'Tips while you explore', on),
  look: () => ({ quiet: !tense() && !visit.busy && !menu && !bare() && !mapOn() && !paused && !wallSel() && !welcome.open, scene: S.scene, fly, after, sim: !!sim, stand: fly < 0 && !after && (!sim || !!sim.calm) && !fall, near: film1() ? CT.h < .7 : CT.h < 40, ship: body.visible, xray: !!S.xray, inside: !!roomNow(), free: FC.on, fuel: fuel.on || fuel.t > 0, wx: S.wx, wall: !!wallWin(), caught: !!fall?.game?.done && !fall.game.heavy, sats: sats.length > 0, slowable: gPre.value !== 'low', frames }),
  act: { inside: insideKey, fuel: () => doFuel(), booster: leave(() => land0(true)), weather: () => setMenu('wx'), graphics: () => { setMenu('set'); setTab('dGfx'); }, scenes: () => setMenu('scenes') }
});
const welcome = createWelcome({
  tips, act: { mission: leave(mission0), booster: leave(() => land0(true)), hand: leave(() => hand0('pad')), orbit: leave(() => { S.orb = 'earth'; setScene('orbit'); if (!S.cams.orbit) { state.pickAt = 1; useCam(CAMS.orbit[1][1], true); refresh(); } /* the whole ship with the Earth */ save(); }), keys: () => { setMenu('set'); setTab('dKeys'); }, scene: v => { setMenu(''); setScene(v); save(); },
    // the ship at the tower with its hull open, and the tanks filling
    xray: leave(() => { setScene('pad'); if (!S.xray) xrayKey(); fuel.on = true; useCam({ ...C0, a: 0, e: .05, h: 74, y: 22 }); }) }
});
$('bTips').onclick = () => { tips.on = !tips.on; }; $('bHello').onclick = () => { setMenu(''); if (FC.on) freeOff(); welcome.show(); };
window.ship = { meet, meeting, tips, welcome, awards, birds, stars, visit, FC, freeKey, freeTurn, get WL() { return WL; }, wallOpen, wallOn, WALL, tanker, tankCall, solid, gVel, get map() { return map; }, snd, inner, xrayKey, insideKey, LV, ver: setVer, get BV() { return BV; }, look: (c, now = true) => useCam(c, now), rollWear, wear: { w: uWear.value, s: uStk.value, h: uHol.value, lost: LOST }, get burn() { return uBurn.value; }, get warmed() { return warmed; }, renderer, setAssist, CAMS, hand0, get sim() { return sim; }, jetFx, get gas() { return gasNow(); }, get refuel() { return refuel; }, frame: n => step(n, 1 / 60), set hold(v) { state.hold = v; }, boom, deploy, engines, startTracking, tiles: tileCount, S, T, E, stats, flaps, redraw, get live() { return live; }, get frames() { return frames; }, get open() { return open; }, sats, get queue() { return queue; }, set fly(v) { state.sim = null; state.pre = null; state.after = false; state.arr = null; state.fly = v; useCam(null, true); refresh(); }, seek, clearHold, get pre() { return pre; }, get held() { return held; }, get arr() { return arr; }, film, get roasted() { return roasted; }, fleet, get boost() { return boost; }, set paused(v) { state.paused = v; }, get fly() { return fly; }, set scene(v) { setScene(v); }, BEND, world, body, scene3: scene, cam, CT, view, useCam, bendPt, rigid, get P() { return P; }, get tongue() { return tongueOn; }, fuel, solid, setWx, drop0, get fall() { return fall; }, get shake() { return shake; }, get boomAt() { return boomAt; }, get brain() { return brain; }, get teach() { return teach; }, get blush() { return blush; }, setFace, step, tick, G, applyGfx, GFX };
if (PHONE) import('../touch.js').then(m => window.ship.touch = m.createTouch({ ship: window.ship, keys, G, applyGfx, canFly, get ctl() { return ctl; }, get rolling() { return rollOn(); }, get done() { return !!landMsg; }, close() { state.landMsg = null; }, get help() { return S.assist; }, sayNo, msg, map, roll(box, a) { RL.ease = null; const w = rollOf(box); w[0][w[1]] = (w[0][w[1]] || 0) + a; }, level(box) { const w = rollOf(box), a = w[0][w[1]] || 0; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .1) rollLevel(w); } })).catch(e => { window.bootStop?.(); reportError(e); });      // the layout for phones and tablets
