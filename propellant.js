// What is in the tanks while the stack stands on the launch pad: loading, draining, and firing the booster there. The ship and the booster are filled each on its own.
// Loading takes 34 minutes in a real countdown, here 45 seconds, in the same order: the lines are chilled first, then oxygen, and methane a little later. LOAD = seconds from cold lines to both full
export const LOAD = 52, CHILL = 7;
// seconds each tank takes from empty to full; both of a vehicle are full together, so the methane begins once the oxygen is 1 - M / O full
const RATE = { ship: { O: 45, M: 43.4 }, boost: { O: 43.8, M: 41.2 } }, KINDS = ['ship', 'boost'], DRAIN = 9;
export function createFuel() {
  const none = () => ({ ship: { O: 0, M: 0 }, boost: { O: 0, M: 0 } }), copy = l => ({ ship: { ...l.ship }, boost: { ...l.boost } }); let kept = null, keptT = 0;
  // mode: 1 = filled, and kept full afterwards; 0 = left as it is; -1 = drained. t = how long it has been loading, for the cold lines and the timeline
  const f = {
    t: 0, level: none(), mode: { ship: 0, boost: 0 },
    get on() { return KINDS.some(k => f.mode[k] > 0); }, set on(v) { for (const k of KINDS) f.mode[k] = v ? 1 : -1; },
    has: k => Math.max(f.level[k].O, f.level[k].M) > 0, dry: k => Math.min(f.level[k].O, f.level[k].M) <= 0, isFull: k => Math.min(f.level[k].O, f.level[k].M) > .9999,
    fills: k => f.mode[k] > 0 && !f.isFull(k), drains: k => f.mode[k] < 0 && f.has(k),
    get full() { return KINDS.every(f.isFull); }, get any() { return KINDS.some(f.has); }, get filling() { return KINDS.some(f.fills); }, get draining() { return KINDS.some(f.drains); },
    clear() { if (!f.t && !f.on && !f.any) return; f.t = 0; f.level = none(); f.mode.ship = f.mode.boost = 0; kept = null; },
    fill() { f.t = LOAD; f.on = true; for (const k of KINDS) f.level[k].O = f.level[k].M = 1; },
    // the button: load what isn't full, else drain. Pressed while something still fills, it drains that and leaves the full one alone
    press(only) { const l = only ? [only] : KINDS, part = l.filter(f.fills); if (l.every(k => f.mode[k] > 0)) for (const k of part.length ? part : l) f.mode[k] = -1; else for (const k of l) f.mode[k] = 1; },
    step(dt) {
      if (f.on) { rise(f.t, dt); f.t = Math.min(LOAD, f.t + dt); }
      for (const k of KINDS) if (f.mode[k] < 0) for (const n of ['O', 'M']) f.level[k][n] = Math.max(0, f.level[k][n] - dt / DRAIN);
      if (!f.on && !f.any) f.t = Math.max(0, Math.min(f.t, CHILL) - dt * 5);
    },
    // the booster burns this share of its load. Meanwhile nothing flows in or out, and afterwards the tanks stay as they are. True in the moment it runs dry
    burn(share) {
      const l = f.level.boost; if (f.dry('boost')) return false; f.mode.boost = 0; if (!f.isFull('ship')) f.mode.ship = 0;
      const d = Math.min(share, l.O, l.M); for (const n of ['O', 'M']) if ((l[n] -= d) < 1e-6) l[n] = 0; return f.dry('boost');
    },
    // the timeline of the countdown: keep() remembers the tanks as they are now, seek(t) gives them as they are after t seconds of loading
    keep() { kept = copy(f.level); keptT = f.t; }, forget() { kept = null; },
    seek(t) { const k = kept && t >= keptT; f.level = k ? copy(kept) : none(); if (t > 0) rise(k ? keptT : 0, k ? t - keptT : t); f.t = Math.max(0, Math.min(LOAD, t)); }
  };
  function rise(t, dt) {
    const go = Math.max(0, dt - Math.max(0, CHILL - t)); for (const k of KINDS) { if (f.mode[k] <= 0) continue; const l = f.level[k], r = RATE[k], wait = l.M > 0 ? 0 : Math.max(0, 1 - r.M / r.O - l.O) * r.O; l.O = Math.min(1, l.O + go / r.O); l.M = Math.min(1, l.M + Math.max(0, go - wait) / r.M); }
  }
  return f;
}
