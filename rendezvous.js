// A tanker comes to the ship in orbit, docks side by side and pumps propellant across.
// Known: Version 3 ships carry four docking receivers on the bare side (two under the payload door, two at the skirt) and the tanker brings the matching probes and does the active part; small jets push the liquid to the bottom of the tanks and pressure moves it across.
// Not published, so assumed: how it comes closer (here: from below, as cargo ships go to the space station), all speeds and distances, how fast it pumps, and how hard its thrusters push.
// The tanker always comes with full tanks, as one that other flights have filled in orbit: a tanker straight from the ground would have about 200 t to give. So one is enough to fill any ship.
// What is real here: the way between the two is worked out from the pull of the Earth on each and from the tanker's own thrusters. Only its start is a gift: it appears where a tanker launched to meet you would be, a few kilometres behind and below in the same plane.
export const SEP = 10.6, CARRY = 1890e3, DRY = 150e3, PUMP = 1000, SETTLE = .0015;
/* CAP = how fast time may run at most: 20 while the two are close, because the ship turns along at up to 20 times and no more (turnStep in flight.js). PACE = what each step starts with, until somebody picks a speed by hand (m.mine) */
const PUSH = 8e4, CAP = ph => ph === 'far' ? 100 : 20, PACE = { far: 100, close: 10, look: 4, final: 5, soft: 1, settle: 5, flow: 20, drain: 5, part: 3, leave: 20 }, HOLD = 250, STOP = 30;
export const SAY = { far: 'On its way to you', close: 'Coming closer', look: 'Waiting, probes going out', final: 'Docking', soft: 'Latching', settle: 'Settling the liquid', flow: 'Pumping', drain: 'Emptying the lines', part: 'Letting go', leave: 'Flying away' };
export function createMate({ s, grav, orbit, room, dot, cross, add, mul, len, unit, cl }) {
  const m = { ph: 'far', t: 0, all: 0, d: null, u: null, n: null, b: null, w: [0, 0, 0], fuel: CARRY, given: 0, due: 0, rate: 0, gas: 0, probes: 0, lock: false, fire: [0, 0, 0], push: [0, 0, 0], shown: 0, gap: 9e9, v: 0, off: 0, cap: 1, mine: false, settle: false, over: false, tries: 0 }; let left = 2100, need = null, next = 0, on = false, pull = null;
  const frame = (r, v) => { const X = unit(r), h = cross(r, v), Z = unit(h); return { X, Y: cross(Z, X), Z, w: mul(Z, len(h) / dot(r, r)), n: len(h) / dot(r, r) }; }, out = (F, a) => add(add(mul(F.X, a[0]), F.Y, a[1]), F.Z, a[2]), into = (F, a) => [dot(a, F.X), dot(a, F.Y), dot(a, F.Z)], mass = () => DRY + m.fuel;
  const say = (ph, note) => { m.ph = ph; m.t = 0; m.cap = CAP(ph); s.warp = m.mine ? Math.min(s.warp, m.cap) : PACE[ph]; if (note) s.note = note; };
  // the speed that brings it from p to g in T seconds, both seen from the ship in the turning frame (Clohessy and Wiltshire's equations)
  const reach = (p, g, T, n) => { const c = Math.cos(n * T), q = Math.sin(n * T), a = q / n, b = 2 * (1 - c) / n, d = (4 * q - 3 * n * T) / n, x = g[0] - (4 - 3 * c) * p[0], y = g[1] - 6 * (q - n * T) * p[0] - p[1], D = a * d + b * b; return [(d * x - b * y) / D, (b * x + a * y) / D, (g[2] - c * p[2]) / a]; };
  { const F = frame(s.r, s.v), p = [-1200, -4200, 40]; m.d = out(F, p); m.u = add(out(F, [0, 1.5 * F.n * 1200, 0]), cross(F.w, m.d)); m.n = F.Y; m.b = mul(F.X, -1);
    // like real crews it comes when the Sun is up: of all the times the way may take, the one with the most daylight on the docking and the pumping
    let best = -1; const lit = t => dot(add(mul(F.X, Math.cos(F.n * t)), F.Y, Math.sin(F.n * t)), s.sun) > -.22 ? 1 : 0; for (let T = 1600; T <= Math.min(4300, 5.1 / F.n); T += 100) { let k = 0; for (let t = 100; t <= 2300; t += 100) k += lit(T + t); if (k > best) { best = k; left = T; } }
    say('far', 'A tanker is on its way to you: four kilometres behind and a little below. Your ship turns its docking ports towards the Earth.'); s.hold = 'dock'; s.pilot = false; }
  const thrust = (e, db, h) => { const l = len(e), M = mass(); if (l > db) on = true; if (l < db * .3) on = false; if (!on || l < 1e-6) { m.fire = [0, 0, 0]; return; } const a = Math.min(l / Math.max(h, .6), PUSH / M), f = mul(e, a / l); m.u = add(m.u, f, h); m.fire = m.push = f; m.shown++; const kg = M * a * h / 590; m.fuel -= kg; m.gas += kg; };
  // what the ship is like: its axes and how it turns
  const ship = () => { const z = mul(s.b, -1); return { y: s.n, z, x: cross(s.n, z) }; };
  const face = (n, b, w, h) => { const e = add(cross(m.n, n), m.n, dot(cross(m.b, b), m.n)), a = len(e), want = add(w, e, a > 1e-9 ? Math.min(.35, .012 / a) : 0), q = add(want, m.w, -1), l = len(q); m.w = add(m.w, q, l > .004 * h ? .004 * h / l : 1); const an = len(m.w) * h; if (an > 1e-10) { const ax = unit(m.w), T = v => { const c = Math.cos(an), k = Math.sin(an), d = dot(ax, v) * (1 - c), x = cross(ax, v); return [v[0] * c + x[0] * k + ax[0] * d, v[1] * c + x[1] * k + ax[1] * d, v[2] * c + x[2] * k + ax[2] * d]; }; m.n = unit(T(m.n)); m.b = T(m.b); m.b = unit(add(m.b, m.n, -dot(m.b, m.n))); } };
  const tick = (r, h) => {
    const F = frame(r, s.v), A = ship(); m.t += h; m.all += h;
    if (m.lock) { // one piece now
      const to = mul(A.z, SEP), k = m.ph === 'soft' ? 1 - Math.exp(-h * .6) : 1; pull = mul(pull, 1 - k); m.d = add(to, pull); m.u = cross(s.w, m.d); m.n = A.y; m.b = A.z; m.w = s.w; m.fire = [0, 0, 0]; m.v = 0; m.gap = 0; m.rate = 0; m.off = len(pull);
      if (m.ph === 'soft' && m.t > 8) say('settle', 'Docked. Small jets at the foot of both ships push the liquid to the bottom of the tanks.');
      else if (m.ph === 'settle' && m.t > 60) say('flow', 'Pumping: gas pressure in the tanker pushes the propellant across. The see-through hull (9) shows it.');
      else if (m.ph === 'flow') { const more = Math.max(0, Math.min(room(), m.fuel - 5e3)); m.due = m.given + more; m.rate = PUMP * cl(m.t / 30, .05, 1) * cl(more / 24e3, .12, 1); const q = Math.min(m.rate * h, more); m.fuel -= q; m.given += q; s.fS += q; s.hu = Math.max(0, s.hu - q); if (more <= 1) { m.rate = 0; say('drain', Math.round(m.given / 1000) + ' t have come across.'); } }
      else if (m.ph === 'drain' && m.t > 20) letGo();
      m.settle = m.ph === 'settle' && m.t > 2 || m.ph === 'flow'; if (m.settle) { s.v = add(s.v, s.n, SETTLE * h); m.gas += (mass() + DRY + s.fS) * SETTLE * h / 590; } if (m.ph !== 'soft') m.probes = 1; return;
    }
    m.settle = false; const l2 = add(grav(add(r, m.d)), grav(r), -1); m.u = add(m.u, l2, h);
    const rot = add(m.u, cross(F.w, m.d), -1), p = into(F, m.d), v = into(F, rot), at = [dot(m.d, A.x), dot(m.d, A.y), dot(m.d, A.z)]; m.gap = at[2] - SEP; m.off = Math.hypot(at[0], at[1]); m.v = -dot(add(m.u, cross(s.w, m.d), -1), unit(m.d)); const steady = dot(A.z, mul(F.X, -1)) > .9995 && len(add(s.w, F.w, -1)) < 6e-4;
    if (m.ph === 'far') { left -= h; const g = [-HOLD, 0, 0]; if (m.t >= next && left > 60) { const w = reach(p, g, left, F.n); need = [w[0] - v[0], w[1] - v[1], w[2] - v[2]]; next = m.t + Math.max(90, left * .3); } if (need) { const l = len(need), a = Math.min(PUSH / mass(), l / h), f = mul(need, a / (l || 1)); if (l < .01) { need = null; m.fire = [0, 0, 0]; } else { const q = out(F, f); m.u = add(m.u, q, h); m.fire = m.push = q; m.shown++; need = add(need, f, -h); const kg = mass() * a * h / 590; m.fuel -= kg; m.gas += kg; } } face(F.Y, mul(F.X, -1), F.w, h); if (left < 60) say('close', 'The tanker is straight below you, ' + Math.round(-p[0]) + ' m away. It comes up slowly.'); }
    else { // straight along the line of the docking ports: a speed for the way that is left, and back onto the line if it strays
      const along = m.ph === 'close' ? STOP : m.ph === 'look' ? STOP : m.ph === 'final' ? -.3 : m.t > 160 ? 900 : STOP * 1.4, e = m.gap - along, sp = m.ph === 'close' ? cl(e * .016, .15, 1.1) : m.ph === 'final' ? cl(m.gap * .02, .05, .3) : m.ph === 'part' ? -.12 : m.ph === 'leave' ? -(m.gap > STOP ? 1.2 : .3) : cl(e * .02, -.2, .2);
      const near = m.ph !== 'leave' && (m.gap < 60 || m.ph === 'final'), Z = near ? A.z : mul(F.X, -1), Y = near ? A.y : F.Y, X = near ? A.x : cross(F.Y, Z), w = near ? s.w : F.w, q = [dot(m.d, X), dot(m.d, Y)], k = -.03, side = [cl(q[0] * k, -.3, .3), cl(q[1] * k, -.3, .3)], want = add(add(add(cross(w, m.d), Z, -sp), X, side[0]), Y, side[1] - (m.ph === 'leave' && m.gap > STOP ? .8 : 0));
      thrust(add(want, m.u, -1), m.ph === 'final' ? m.gap < 6 ? .006 : .015 : m.ph === 'look' ? .02 : .04, h); if (near) face(A.y, A.z, s.w, h); else face(F.Y, mul(F.X, -1), F.w, h);
      if (m.ph === 'close' && m.gap < STOP + 1.5) say('look', 'Thirty metres. The tanker stops and runs out its four probes.');
      else if (m.ph === 'look') { m.probes = Math.min(1, m.probes + h / 25); if (m.t > 35 && steady && m.off < .3 && dot(m.n, A.y) > .9998) say('final'); }
      else if (m.ph === 'final') { if (!steady && m.gap > 1.5) { say('look', 'Your ship is turning. The tanker waits.'); } else if (m.gap <= .01) { if (m.off < .25 && dot(m.n, A.y) > .9986 && dot(m.b, A.z) > .9986) { m.lock = true; pull = add(m.d, A.z, -SEP); m.hit = m.v; const du = add(m.u, cross(s.w, m.d), -1), k2 = mass() / (mass() + DRY + s.fS); s.v = add(s.v, du, k2); s.rev++; say('soft', 'Contact, at ' + Math.round(m.v * 100) + ' cm/s. The probes sit in the receivers.'); } else { m.tries++; say('look', 'Not straight enough. The tanker backs off and tries again.'); } } }
      else if (m.ph === 'part') { m.probes = Math.max(0, m.probes - (m.gap > 2 ? h / 25 : 0)); if (m.gap > 4) say('leave'); }
      else if (m.ph === 'leave') { m.probes = Math.max(0, m.probes - h / 25); if (m.gap > 90) m.cap = 1e4; if (len(m.d) > 700 || m.t > 2400) { m.over = true; if (!m.mine) s.warp = 1; } }
    }
    m.d = add(m.d, m.u, h);
  };
  function letGo() { if (m.lock) { m.lock = false; const A = ship(), k = mass() / (mass() + DRY + s.fS); m.d = mul(A.z, SEP); m.u = add(cross(s.w, m.d), A.z, .12 * (1 - k)); s.v = add(s.v, A.z, -.12 * k); s.rev++; on = false; say('part', 'The tanker lets go and backs away.'); } else if (m.ph !== 'leave' && m.ph !== 'part') { need = null; say(len(m.d) < SEP + 6 ? 'part' : 'leave'); } }
  // dt = seconds of the flight since the last call, r0 = where the ship was then
  m.move = (dt, r0) => { const h0 = m.ph === 'far' ? 1 : m.ph === 'leave' ? .25 : .1, n = Math.max(1, Math.ceil(dt / h0)), r1 = s.r; for (let i = 0; i < n && !m.over; i++) tick(add(r0, add(r1, r0, -1), (i + .5) / n), dt / n); };
  m.leave = letGo; return m;
}
