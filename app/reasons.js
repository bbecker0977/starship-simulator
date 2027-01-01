// Why an option can't be used right now (gate.js)
import { ASSIST } from '../fun.js';
import { fall, sim, ctl, fly, P, arr, after, refuel, engineKey, $, S, G, gate, body, boomAt, refuelWhy, where, FC, freeWhy, canFly, popT2, birdSpot,
  wallSel, trackIn, gSel, engOn, fuel, pre, boost, cleared, testHere, testOn } from '../app.js';

export { padWhy, fuelWhy };

// why the engines can't be lit on the ground: they need propellant, and that is only loaded on the launch pad
function padWhy() {
  if (sim || fall || refuel) return ''; if (pre != null) return 'The engines light by themselves at the end of the countdown.'; if (fly >= 0) return '';
  if (S.scene === 'roll' || S.scene === 'hangar') return 'There is no propellant in the tanks. It is only loaded on the launch pad.';
  return S.scene !== 'pad' ? '' : arr ? 'Wait until the new stack stands on the pad.' : fuel.dry('boost') ? 'There is no propellant in the booster. Load it first (L).' : '';
}
// why propellant can't be loaded or drained right now
const fuelWhy = () => arr ? 'Wait until the new stack stands on the pad.' : pre != null ? cleared ? 'The countdown is running. The tanks stay full.' : '' : fly >= 0 || sim || S.scene !== 'pad' ? 'Propellant is loaded on the launch pad. Choose Launch pad under Scenes.' : engineKey || boost > .05 ? 'Switch the engines off first (X).' : '';
// ---------- what can't be used right now, and why (gate.js). A new option that only works at times gets a line here
const noShip = () => P?.away ? 'The ship is not in this scene.' : '';
const gone = () => boomAt >= 0 ? 'It has just exploded. This works again in a moment.' : '';
function engineWhy(on) {
  if (testHere()) return !testOn() ? 'The test stand is still loading.' : on === testOn().state.on ? on ? 'The engine is already running.' : 'The engine is already off.' : '';
  if (boomAt >= 0) return gone(); if (refuel) return 'The engines light by themselves while it refuels.'; const g = fall?.game, already = on ? 'The engines are already on.' : 'The engines are already off.';
  if (sim && !fall) { const s = sim.s; if (sim.calm && !on) return already; return s.mode === 'pad' ? s.count ? 'The engines light by themselves at the end of the countdown.' : 'Start the countdown first, with Space.' : on && (s.stage ? s.fS : s.fB) <= 0 ? 'The tanks are empty.' : !s.pilot && (on ? s.lever >= 1 : s.lever <= 0) ? on ? 'The engines are already at full power.' : already : ''; }
  if (g) return g.done ? 'This landing is over.' : g.fuel <= 0 ? 'The tanks are empty.' : g.intro != null ? 'Wait until the landing has begun.' : g.cat && g.auto ? 'The autopilot works the engines. T gives you the controls.' : g.cat && S.assist < 2 ? 'With the help on ' + ASSIST[S.assist][0] + ' the throttle is automatic. Hard and No help leave it to you.' : (on ? engineKey || g.lever >= 1 : !engineKey && !(g.lever > 0)) ? already : '';
  if (ctl && !ctl.auto) return on ? 'You are flying: ↑ and ↓ are the throttle.' : ctl.lever > 0 || engineKey ? '' : already;
  if (on && !engineKey && padWhy()) return padWhy();
  return on === engineKey ? !on && fly >= 0 ? 'The flight plan works the engines.' + (canFly() ? ' W, A, S or D takes over the controls.' : '') : already : '';
}
for (const [id, f] of Object.entries({
  fEnd: () => fly >= 0 || sim && !sim.calm || fall?.game || after ? '' : 'No flight is running.',
  ...Object.fromEntries(['bFuelB', 'bFuelS'].map(id => [id, () => gone() || fuelWhy()])),
  bFire: () => engineWhy(!engOn()),
  bSat: () => noShip() || (!S.sat ? 'Starlinks are switched off. Turn them on in Settings, under Flight.' : gone() || (refuel ? 'The payload door stays shut while the tanker is near.' : fall ? 'The payload door stays shut while the ship comes down to land.' : '')),
  bAchoo: () => gone() || (popT2 >= 0 ? 'It is still sneezing.' : !body.visible ? 'The ship is not in this scene.' : ''),
  bCall: () => gone() || (birdSpot() ? '' : arr ? 'Wait until the new stack stands on the pad.' : fly >= 0 || sim || fall ? 'Grackles only land on a ship that stands still, not on one in flight.' : 'There are no grackles here. Call them at the launch pad, at the tower catch or in front of a plain background.'),
  bWater: () => fly < 0 && !sim && S.scene === 'pad' ? '' : fly >= 0 || sim ? 'The water can only be tested while no flight is running.' : 'The water deluge is part of the launch pad. Choose Launch pad under Scenes.',
  bSlipNow: () => fly >= 0 || sim || S.scene !== 'caught' ? 'The ship has to hang in the arms of the tower. Choose Tower catch under Scenes.' : arr ? 'Wait until the new ship hangs in the arms.' : gone(),
  bRefuel: () => refuel ? '' : gone() || refuelWhy(),
  bBoom: () => noShip() || gone(),
  bFree: freeWhy, bKeep: () => FC.on ? 'The free camera has no fixed place to save. Leave it first, with 7.' : wallSel() ? 'Only the views of the scene itself can be saved, not this camera.' : '', bDrop: () => S.cams[where()] ? '' : 'You have not saved a view for this scene yet.',
  bTrk: () => trackIn() ? '' : 'The orbit tracker works in the Orbit scene and during a flight.',
  bDrift: () => S.sat ? '' : 'Starlinks are switched off, just above.', bTeach: () => S.sat ? '' : 'Your tongue launches Starlinks, and they are switched off under Flight.',
  ...Object.fromEntries(['bBvc', 'bTankW'].map(id => [id, () => S.bv === 'off' ? 'The booster picture is switched off, at the top of this tab.' : ''])),
  bVac: () => S.vol > 0 ? '' : 'The sound is switched off.', bAmb: () => S.vol > 0 ? '' : 'The sound is switched off.'
})) gate.add(id, f);
for (const b of $('osdI').children) gate.add(b, () => S.osd ? '' : 'The performance display is off.');
gate.add(gSel.cloudsh.parentElement, () => G.clouds ? '' : 'The clouds are off.');
for (const b of $('m_wx').children) if (b.dataset.w && b.dataset.w !== 'clear') gate.add(b, () => P?.mars === 2 ? 'The Moon has no air, so it has no weather.' : '');
