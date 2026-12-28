// Achievements: what counts as one (LIST), who has earned which (kept by the browser on this device), the pop-up, its sound and the panel.
// The simulator never has to report anything: ten times a second createTracker looks at what is going on and notices by itself. To add one, give it a line in LIST and a picture in ICON. An id must never change afterwards, or whoever has earned it loses it.
// key = the shortcut that leads there; is(q, m) = has it just happened (q = what app/ready.js lets it see, m = what the tracker remembers); of = how many it takes, counted by the tracker under the same id
const RING = 1.3e5, own = q => q.sim && !q.sim.calm ? q.sim : null, round = (f, low) => { if (!f || f.s.mode !== 'fly' || !f.s.stage) return false; const o = f.orbit(); return !o.open && o.pe > low; }, down = (q, body) => { const f = own(q); return !!f && f.s.mode === 'down' && f.s.body === body && !f.s.end; };
const caught = q => { const g = q.fall?.game; return g?.cat && g.done && g.score != null && !(q.boomAt >= 0) ? g : null; }, mine = q => { const g = caught(q); return g && !g.helped && !g.auto ? g : null; }, alone = (q, n) => q.S.assist === 3 && mine(q)?.score >= n;
export const LIST = [
  { name: 'Look around', items: [
    { id: 'film', n: 'Front row seat', d: 'Watch the full mission to the end, skipping no more than half of it.', key: 'F', is: (q, m) => m.filmEnd },
    { id: 'xray', n: 'X-ray vision', d: 'Look through the hull at the propellant inside.', key: '9', is: q => !!q.S.xray },
    { id: 'inside', n: 'Inside job', d: 'Look out of a camera inside a tank or the payload bay.', key: '8', is: q => q.room > 0 },
    { id: 'pipes', n: 'Under pressure', d: 'Test the water deluge of Pad 2 and look through the ground at the water in its pipes.', key: '6', is: q => q.wet && !!q.S.xray },
    { id: 'beach', n: 'Beach day', d: 'Fly the free camera from the launch pad down to the beach.', key: '7', is: (q, m) => m.beach },
    { id: 'mural', n: 'Street art', d: 'Find the big painting of Mars at the production site with the free camera. The road leads there.', key: '7', is: (q, m) => m.mural },
    { id: 'twister', n: 'Eye to eye', d: 'Fly the free camera to within 150 m of a tornado on the ground. Only the absurd sideways storm brings one.', key: '7', is: (q, m) => m.twister },
    { id: 'visit', n: 'Interstellar', d: 'Pick a star in the sky and visit it.', is: (q, m) => m.wentStar },
    { id: 'photo', n: 'Deep field', d: 'Pick a galaxy, nebula or star cluster in the sky and look at its photo.', is: (q, m) => m.wentPhoto },
    { id: 'worlds', n: 'Grand tour', d: 'Visit the Sun, the Moon and the seven other planets in the sky.', of: 9 },
    { id: 'sats', n: 'Bars everywhere', d: 'Launch 50 Starlinks. Hold the key for a whole stream of them.', key: 'P', of: 50 },
    { id: 'birds', n: 'Grackle season', d: 'Call the grackles until three of them sit there at once.', key: 'Y', is: q => q.birds >= 3 } ] },
  { name: 'Landing game', items: [
    { id: 'ship', n: 'Chopsticks', d: 'Catch the ship without the autopilot.', key: 'J', is: q => !!mine(q) && !q.fall.game.heavy },
    { id: 'boost', n: 'Skyscraper, caught', d: 'Catch the booster without the autopilot.', key: 'Shift+J', is: q => !!mine(q)?.heavy },
    { id: 'best', n: 'Dead center', d: 'Make a perfect catch on Normal or harder: more than 92 points.', is: q => q.S.assist > 0 && mine(q)?.score > 92 },
    { id: 'fumes', n: 'Running on fumes', d: 'Make a catch with less than 10% of the fuel left.', is: q => mine(q)?.fuel < .1 },
    { id: 'shipx', n: 'Steady hands', d: 'Catch the ship on No help and score at least 90 points.', is: q => alone(q, 90) && !q.fall.game.heavy },
    { id: 'boostx', n: 'Thread the needle', d: 'Catch the booster on No help and score at least 90 points.', is: q => alone(q, 90) && !!q.fall.game.heavy },
    { id: 'gale', n: 'Hold my chopsticks', d: 'Catch the ship or the booster in the absurd sideways storm, on Normal or harder, with the wind switched on in the Weather tab.', is: q => q.S.assist > 0 && q.wx === 'extreme' && !!q.S.wind && !!mine(q) && !q.fall.game.calm },
    { id: 'ice', n: 'Ice in your veins', d: 'Catch three in a row on No help, without a miss.', of: 3 } ] },
  { name: 'Your own flight', items: [
    { id: 'lift', n: 'Liftoff', d: 'Launch a flight of your own.', key: 'Enter', is: q => { const f = own(q); return f?.kind === 'pad' && f.s.mode === 'fly' && f.alt() > 150; } },
    { id: 'stage', n: 'A lift home', d: 'Hot stage with enough propellant left for the booster to fly home.', is: q => own(q)?.kind === 'pad' && !!q.sim.boost?.ok },
    { id: 'orbit', n: 'Falling around', d: 'Reach orbit from the launch pad. The autopilot may help.', is: q => own(q)?.kind === 'pad' && !q.sim.s.body && round(q.sim, RING) },
    { id: 'hand', n: 'Look, no autopilot', d: 'Reach orbit from the launch pad without ever using the autopilot.', is: (q, m) => own(q)?.kind === 'pad' && !q.sim.s.body && !m.pilot && round(q.sim, RING) },
    { id: 'home', n: 'There and back again', d: 'Fly from the pad into orbit and land the ship back in the arms.', is: (q, m) => !!caught(q) && m.homeGame === q.fall.game },
    { id: 'storm', n: 'Storm chaser', d: 'Launch a flight of your own in a thunderstorm, or something worse.', is: q => /storm|extreme/.test(q.wx) && !!q.P?.boost && !q.P.mars && q.P.alt > 60 && q.P.alt < 9e3 && !!own(q) },
    { id: 'full', n: 'Nobody but you', d: 'Reach orbit from the pad by hand, then catch the ship by hand as well, on Normal or harder. The autopilot may fly the part in between.', is: (q, m) => !!caught(q) && m.handGame === q.fall.game && m.spoiled !== q.fall.game } ] },
  { name: 'Further out', items: [
    { id: 'tank', n: 'Fill it up', d: 'Dock with a tanker in orbit and take on propellant.', is: q => !!q.sim?.s.mate?.lock && q.sim.s.mate.given > 1000 },
    { id: 'moon', n: 'One giant leap', d: 'Land on the Moon.', is: q => down(q, 1) },
    { id: 'mars', n: 'Red dust', d: 'Land on Mars.', is: q => down(q, 2) },
    { id: 'planet', n: 'Interplanetary', d: 'Leave from Earth and arrive at Mars.', key: 'M', is: q => /pad|orbit/.test(own(q)?.kind) && q.sim.s.body === 2 },
    { id: 'eagle', n: 'Contact light', d: 'Land on the Moon by hand, all the way down from orbit.', is: (q, m) => m.byHand && down(q, 1) },
    { id: 'terror', n: 'Seven minutes of terror', d: 'Land on Mars by hand, all the way down from orbit.', is: (q, m) => m.byHand && down(q, 2) },
    { id: 'tour', n: 'To the Moon and back', d: 'Launch from the pad, land on the Moon and bring the ship back down to Earth in one piece.', is: (q, m) => m.tour } ] },
  { name: 'Rollout', items: [
    { id: 'stack', n: 'Some assembly required', d: 'Take a rocket down the road from the production site to the pad, then stack the ship on the booster with the arms of the tower.', is: (q, m) => q.S.scene === 'roll' && !!q.roll.done && m.hauled },
    { id: 'tip', n: 'Timber!', d: 'Tip over or crash a rocket on its way to the pad.', is: q => q.S.scene === 'roll' && !!q.roll.fallen } ] },
  { name: 'Things that go wrong', items: [
    { id: 'boom', n: 'Rapid unscheduled disassembly', d: 'Lose a vehicle, on purpose or not.', key: 'Shift+B', is: q => q.boomAt >= 0 },
    { id: 'slip', n: 'Butterfingers', d: 'Slip off the tower’s pins, then save the ship and land it on the ground.', key: 'Shift+S', is: q => !!q.fall?.game && !q.fall.game.cat && !!q.fall.game.landed && !(q.boomAt >= 0) } ] },
  { name: 'The last one', items: [ { id: 'all', n: 'Flight proven', d: 'Earn every other achievement.' } ] }
];
export const ALL = LIST.flatMap(g => g.items), BY = Object.fromEntries(ALL.map(a => [a.id, a]));
// no longer on the list, which is kept to 40 at most. Whoever has earned one still sees its name in the panel; it counts for nothing else. Their ids must not be used again
export const GONE = { free: 'Off the leash', cams: 'Mission control', stars: 'Stargazer', mix: 'Mix and match', three: 'Hat trick', dot: 'On the dot', alone: 'No training wheels', take: 'My turn', far: 'The long way there', road: 'Wide load' };

// ---------- what is saved: { got: { id: time }, n: { id: count }, worlds: [names] }. Anything damaged is left out
const SKY = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']; // what the grand tour asks for, by the ids of worlds.js. The Earth isn't there: from the launch pad nobody can visit it
const KEY = 'starshipAwards', obj = o => !!o && typeof o === 'object' && !Array.isArray(o);
export function clean(o) {
  const r = { got: {}, n: {}, worlds: [] }; if (!obj(o)) return r;
  if (obj(o.got)) for (const k in o.got) if (Number.isFinite(o.got[k])) r.got[k] = o.got[k];      // also what this version doesn't know: another one, such as a preview, may have earned it
  if (obj(o.n)) for (const k in o.n) if (Number.isFinite(o.n[k]) && o.n[k] > 0) r.n[k] = o.n[k];
  if (Array.isArray(o.worlds)) r.worlds = SKY.filter(w => o.worlds.includes(w)); r.n.worlds = r.worlds.length; return r;
}
const read = () => { try { return clean(JSON.parse(localStorage[KEY] || '{}')); } catch { return clean(); } };

// ---------- noticing. Counted is only what changes while it looks: what is already so when the page opens, or right after a reset, is not an achievement
// Places for the free camera, in metres east and north of the mount of Pad 2, as it counts itself. WALL = the middle of the painted wall of the garage (GAR in starbase.js) and the way it faces
const WALL = { E: -3013.5, N: -1313, e: -.693, n: -.721 };
export function createTracker(q, data) {
  const m = {}, was = new Map(), seen = new WeakSet(), at = { x: 0, y: 0, z: 0 }, road = new Map(); let first = true, lastFly = -1, played = 0, trip = null, free = false, out = 0, went = { ...q.went };
  const T = { data, m, dirty: false, prime() { was.clear(); first = true; m.hauled = m.filmEnd = m.beach = m.mural = m.twister = false; road.clear(); out = 0; played = 0; trip = null; m.homeGame = m.handGame = m.tourGame = null; m.byHand = m.tour = false; },
    count(id, by) { const a = BY[id]; if (data.got[id] || !(by > 0)) return; data.n[id] = Math.min(a.of, (data.n[id] || 0) + by); T.dirty = true; },
    look() {
      // the film: how much of it was really played, and whether it came to its own end
      const f = q.fly, d = f - lastFly; if (f >= 0 && lastFly >= 0 && d > 0 && d < 3) played += d; m.filmEnd = f < 0 && lastFly > q.end - 4 && q.after && !(q.boomAt >= 0) && played >= q.end / 2; if (f < 0) played = 0; lastFly = f;
      // your own flight: whether the autopilot ever had it, whether it was in orbit, and which landing it ended in
      const s = own(q); if (s) { if (trip?.sim !== s) trip = { sim: s, pilot: false, orbit: false, hand: false, down: false, moon: false }; if (s.s.pilot) trip.pilot = true; if (s.kind === 'pad' && !s.s.body && !trip.orbit && round(s, RING)) { trip.orbit = true; trip.hand = !trip.pilot; } m.pilot = trip.pilot;
        // down = nobody but the player has flown it since it last went round the Moon or Mars, or was still on its way in
        if (s.s.pilot || !s.s.body) trip.down = false; else if (!trip.down && s.s.mode === 'fly') { const o = s.orbit(); trip.down = o.open ? o.vr < 0 : o.pe > 8e3; } m.byHand = trip.down; if (s.kind === 'pad' && down(q, 1)) trip.moon = true; m.tour = trip.moon && down(q, 0); }
      else { m.byHand = m.tour = false; if (trip) { const g = q.fall?.game; if (g?.cat && g.sun) { if (trip.orbit) m.homeGame = g; if (trip.hand) m.handGame = g; if (trip.moon) m.tourGame = g; } trip = null; } const g = q.fall?.game; if (g && g === m.handGame && !g.done && (g.auto || !q.S.assist) && !(q.fall.p?.y > 1000)) m.spoiled = g; m.tour = !!g && g === m.tourGame && !!caught(q); }
      // catches in a row, by hand. One that is broken off counts as neither, and so does one on Easy, which lines itself up
      const g = q.fall?.game; if (g?.cat && !seen.has(g)) { const done = g.done && g.score != null, miss = q.boomAt >= 0 && !g.done; if (done || miss) { seen.add(g); if (!first) if (!data.got.ice && q.S.assist === 3) { if (miss) { if (data.n.ice) { data.n.ice = 0; T.dirty = true; } } else if (!g.helped && !g.auto) T.count('ice', 1); } } }
      if (!first) { let n = 0; for (const o of q.sats) if (!seen.has(o)) { seen.add(o); n++; } if (q.fly < 0) /* the film launches its own */ T.count('sats', n); } else for (const o of q.sats) seen.add(o);
      // where the free camera has gone. It must have flown there: at least 100 m since it was switched on, or a view that happens to stand there would count
      { const f = q.free, p = f.p, l = Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z); out = f.on ? free && l < 400 ? out + l : out : 0; free = f.on; at.x = p.x; at.y = p.y; at.z = p.z; m.beach = m.mural = m.twister = false;
        if (f.on && f.at && out > 100 && q.P && !q.P.mars) { const s = q.shore(p.x, p.z); m.beach = s != null && s > -45 && s < 25 && p.y < 15;
          const a = p.x - WALL.E, b = p.z - WALL.N, away = a * WALL.e + b * WALL.n; m.mural = away > 3 && away < 90 && Math.abs(a * WALL.n - b * WALL.e) < 60 && p.y < 40 && f.b[0] * WALL.e + f.b[1] * WALL.n > .5; /* and looks at it: b points backward */
          const w = q.twister; m.twister = !!w && w.t > 28 && !w.end && p.y < 500 && Math.hypot(p.x - w.E, p.z - w.N) < w.foot + 150; } }
      // the road: at least a kilometre of it in one go, standing on the transporter, up to the tower
      const R = q.roll; if (q.S.scene !== 'roll' || R.fallen) m.hauled = false; if (q.S.scene === 'roll' && q.fly < 0 && !q.sim && R.ready && !R.fallen) for (const k of ['ship', 'booster']) { const u = R.U[k]; if (k === 'booster' && R.cargo === 'ship') continue; const w = road.get(k) || { x: u.rig.x, z: u.rig.z, d: 0 }, l = Math.hypot(u.rig.x - w.x, u.rig.z - w.z); w.d = l < 40 && u.on ? w.d + l : 0; w.x = u.rig.x; w.z = u.rig.z; road.set(k, w); if (w.d > 1000 && !R.st && R.way.len - R.way.near2(w.x, w.z) < 6) m.hauled = true; } else road.clear();
      { const w = q.went; m.wentStar = w.star > went.star; m.wentPhoto = w.photo > went.photo; if (w.world !== went.world && SKY.includes(w.world) && !data.worlds.includes(w.world)) { data.worlds.push(w.world); data.n.worlds = data.worlds.length; T.dirty = true; } went = { ...w }; }
      const won = []; for (const a of ALL) { if (data.got[a.id] || a.id === 'all') continue; const now = a.of ? (data.n[a.id] || 0) >= a.of : !!a.is(q, m); if (now && was.get(a.id) === false) won.push(a.id); was.set(a.id, now); }
      first = false; for (const id of won) data.got[id] = Date.now(); if (won.length && !data.got.all && ALL.every(a => a.id === 'all' || data.got[a.id])) { data.got.all = Date.now(); won.push('all'); } if (won.length) T.dirty = true; return won;
    } };
  return T;
}

// ---------- pictures, on a grid of 24. Each sits on a heat shield tile: cold and dark until it is earned, then it glows as on the way back through the air
const ICON = {
  pipes: 'M3 8h7a4 4 0 014 4v5M3 13h5a1 1 0 011 1v3M8 17h7M3 6v9M17.5 4c1.7 2.2 2.5 3.4 2.5 4.6a2.5 2.5 0 01-5 0c0-1.2.8-2.4 2.5-4.6M9.5 20v1M12 20v1.5M14 20v1',
  beach: 'M4 11a8 8 0 0114-4zM11 9l4 10M3 20c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M20 11v.1', mural: 'M3 5h18v14H3zM10 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM7 11c2-.8 3 .8 6 .2M17 16v-5c0-1 .3-1.7 1-2.3.7.6 1 1.3 1 2.3v5z', twister: 'M4 4h16M6 7.5h13M8 11h9M10 14.5h6M11 18h3.5M12.5 21h.6',
  worlds: 'M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM4 17.5c-3 3.5 3 2.5 9-2.5s9.5-10.5 6.5-11c-1.5-.2-3.5.8-5.5 2.2M5 5v.1M8 3.5v.1M19 19v.1M16 20.5v.1',
  film: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4', xray: 'M9 21V9c0-3 1-5 3-6 2 1 3 3 3 6v12zM9 12h6M9 17c2-1.5 4 1.5 6 0', inside: 'M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7zM12 9a3 3 0 100 6 3 3 0 000-6z', 
  visit: 'M15 5.5a5 5 0 100 10 5 5 0 000-10zM3 21l6.5-6.5M3 16l3.5-3.5M8 21l3.5-3.5', photo: 'M4 7h3l1.5-2.5h7L17 7h3v12H4zM12 9.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 12.9v.2',
  sats: 'M10 9h4v6h-4zM3 10h5v4H3zM16 10h5v4h-5zM8 12h2M14 12h2M12 15v4M9.5 20a3.5 3.5 0 015 0', birds: 'M4 9l4-1c1-3 5-3 6 0 0 3 3 5 7 9-6 0-13 0-13-6zM10.5 7.6v.1M11 17v3M13.5 17v3', 
  ship: 'M10 20V9c0-3 .7-4.5 2-6 1.3 1.5 2 3 2 6v11zM3 12h7M14 12h7M3 9v6M21 9v6', boost: 'M9.5 4h5v14h-5zM9.5 7h5M11 18l-1 3M13 18l1 3M3 9h6.5M14.5 9H21M3 6v6M21 6v6', best: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8zM12 11.8v.4', fumes: 'M4 17a8.5 8.5 0 1116 0M12 17l-6-4M4 17h2M18 17h2M12 8.5v2', shipx: 'M10 20V10c0-3 .7-4.5 2-6 1.3 1.5 2 3 2 6v10zM3 7l2 2 3-4M16.5 7l2 2 3-4M5 13v7M19 13v7', boostx: 'M10 21V8h4v13zM12 3v5M5 5a9 9 0 000 13M19 5a9 9 0 010 13M7.5 12H10M14 12h2.5', ice: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
  gale: 'M9 4v16M15 4v16M9 9h6M1.5 8H6M3 12h3M1.5 16H6M18 8h4.5M18 12h3M18 16h4.5',
  lift: 'M10 14V8c0-2.5.7-4 2-5 1.3 1 2 2.5 2 5v6zM10 11l-2 3h2M14 11l2 3h-2M12 16v5M9.5 17v3M14.5 17v3', stage: 'M10 9V6c0-1.7.8-3 2-4 1.2 1 2 2.3 2 4v3zM10 14h4v7h-4zM8 11.5h8M18 13v6M18 19l-2-2M18 19l2-2', orbit: 'M12 8a4 4 0 100 8 4 4 0 000-8zM4 16c-3 5 4 4 10-1s9-11 6-11.5c-2-.3-4.5 1-6.5 2.5', hand: 'M8 21c-2-2-4-5-4.5-7 1.5-.8 2.5.5 3.5 2V6c0-1.5 2-1.5 2 0v5V4c0-1.5 2-1.5 2 0v7V5c0-1.5 2-1.5 2 0v6.5V8c0-1.5 2-1.5 2 0v8c0 3-1 4-1.5 5z', home: 'M4 12l8-8 8 8M6.5 10v10h11V10M12 20v-7M9.5 15.5L12 13l2.5 2.5', full: 'M12 21c-5 0-8-4-8-9s3-9 8-9 8 4 8 9M20 12l-2.5-2M20 12l2-2.5M12 8a2 2 0 100 4 2 2 0 000-4zM8.5 17c0-2 1.5-3 3.5-3s3.5 1 3.5 3', storm: 'M7 14a4 4 0 01.5-8 5 5 0 019.5 1 3.5 3.5 0 010 7M13 11l-3 5h4l-3 5',
  tank: 'M7 21V7c0-2 .7-3 2-4 1.3 1 2 2 2 4v14zM13 21V7c0-2 .7-3 2-4 1.3 1 2 2 2 4v14zM11 13h2M11 16h2', moon: 'M19 15A8 8 0 019 5a8 8 0 1010 10z', mars: 'M12 4a8 8 0 100 16 8 8 0 000-16zM4.5 10c3-1 5 2 8 1s4-2 7-1M6 17c3-2 7 1 11-1M15 7.5v.1', eagle: 'M9 6h6l2 4-2 4H9l-2-4zM9 14l-4 6M15 14l4 6M3 20h4M17 20h4M12 14v3', terror: 'M7 3h10M7 21h10M8 3c0 5 3 6 4 9 1-3 4-4 4-9M8 21c0-5 3-6 4-9 1 3 4 4 4 9M10.5 18h3', tour: 'M7 12a4 4 0 100 8 4 4 0 000-8zM18 4a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM5 9c1-4 5-6 9-5M12 4l2 0-1 2M20 12c0 4-3 7-7 7M15 20.5L13 19l1.5-2',
  planet: 'M12 10a2 2 0 100 4 2 2 0 000-4zM12 5a7 7 0 017 7M12 19a7 7 0 01-7-7M5 5l14 14M19 14v5h-5',
  stack: 'M9 13h6v8H9zM9.5 9V6c0-1.5 1-3 2.5-4 1.5 1 2.5 2.5 2.5 4v3zM12 9v4M10.5 11.5L12 13l1.5-1.5M4 4v17M4 6h5', boom: 'M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z', tip: 'M3 20h18M7 17L16.5 7.5c1.5-1.5 3-2 4.5-2 0 1.5-.5 3-2 4.5L9.5 19.5zM4 13c0-4 2-7 5-8M9 5L6.5 4.5M9 5l-.5 2.5', slip: 'M4 3h16M7 3v4M17 3v4M10.5 17v-6c0-2 .5-3 1.5-4 1 1 1.5 2 1.5 4v6zM7 10v4M17 10v4M6 21h12', all: 'M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1 5 3.5 5M17 6h3c0 3-1 5-3.5 5M12 14v4M8 21h8M9.5 18h5'
};
export const ART = Object.keys(ICON);
const tile = (id, big) => `<span class="awT${big ? ' big' : ''}" aria-hidden="true"><svg viewBox="0 0 48 52"><path class="b" d="M24 1.5L46 14v24L24 50.5 2 38V14z"/><path class="i" transform="translate(9.6 11.6) scale(1.2)" d="${ICON[id]}"/></svg></span>`;
const CSS = `
.awT{display:block;flex:none;width:44px;color:#ffffff70} .awT.big{width:60px} .awT svg{display:block;width:100%;overflow:visible} .awT .b{fill:#12161e;stroke:#ffffff2e;stroke-width:1.5} .awT .i{fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.got .awT{color:#1c0c04} .got .awT .b{fill:#ff9d52;stroke:#ffd9b0}
#awP{position:fixed;cursor:pointer;left:0;top:0;z-index:0;box-sizing:border-box;width:min(372px,calc(100vw - 48px));display:flex;align-items:center;gap:16px;padding:14px 20px 14px 16px;border-radius:var(--round);background:#070a10f5;text-align:left;text-shadow:none;box-shadow:0 0 0 1px #ffffff1f,0 8px 30px #000a;visibility:hidden;opacity:0;transform:translateY(38px) scale(.94);transition:opacity .45s ease-in,transform .5s ease-in,visibility 0s .5s,left .6s var(--soft),top .6s var(--soft)} #awP.on{visibility:visible;opacity:1;transform:none;transition:opacity .3s,transform .8s var(--spring),visibility 0s,left .6s var(--soft),top .6s var(--soft)} #awP.set{transition:none}
#awP small{display:block;margin:0;font-size:13px;color:#ffb277} #awP b{display:block;font-size:19px;font-weight:400;line-height:1.25;margin:1px 0 3px} #awP em{display:block;font-style:normal;font-size:14px;line-height:1.3;color:#ffffffb0}
#awP.on .awT{animation:awIn .9s .12s var(--spring) backwards} #awP.on .awT .b{animation:awHot 2.6s .12s ease-out backwards} @keyframes awIn{from{opacity:0;transform:scale(.3) rotate(-60deg)}} @keyframes awHot{0%,18%{fill:#fff6e6;stroke:#fff}55%{fill:#ffc37d}}
#menu [data-m=ach] svg{display:none;width:19px;height:22px;vertical-align:-4px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round} @media (max-width:1500px){#menu [data-m=ach] span{display:none} #menu [data-m=ach] svg{display:inline}} /* with a flight on, the bar has no room for the word */
#m_ach{width:min(1060px,calc(100vw - 80px));overflow-x:hidden} #m_ach.in{animation:grow .65s var(--spring) backwards} #m_ach.in :is(#awH,h3,.awC){animation:slip .6s var(--soft) backwards;animation-delay:calc(40ms + var(--i,0)*14ms)} #m_ach.in i>i{animation:awBar 1s .3s var(--soft) backwards} @keyframes awBar{from{width:0}} #awH{display:flex;align-items:center;gap:20px;margin-bottom:4px} #awH b{font-size:20px;font-weight:400;white-space:nowrap} #awH>i,.awC i{display:block;background:#ffffff26;overflow:hidden} #awH>i{flex:1;height:6px} #awH>i>i,.awC i>i{display:block;height:100%;background:#ff9d52;transition:width .8s var(--soft)} #awH button{white-space:nowrap} #awH button.sure{background:#ff9a8c;color:#1a0602}
#m_ach small.no{color:#ffb277} #awO{display:block;margin-top:20px} #awO[hidden]{display:none} #m_ach h3{margin:18px 0 8px} .awG{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px 26px} .awC{display:flex;gap:13px;align-items:flex-start;min-width:0} .awC>div{flex:1;min-width:0} .awC p{margin:0;font-size:14px;line-height:1.35;color:#ffffffa8} .awC p:first-child{display:flex;justify-content:space-between;gap:10px;font-size:16px;color:#ffffffd0} .awC.got p:first-child{color:#fff} .awC kbd{flex:none;align-self:center;margin:0;padding:0 7px;border-radius:5px;background:#ffffff1c;font-size:13px;line-height:1.55;color:#ffffffc0} .awC div>i{height:4px;margin-top:7px} .awC em{font-style:normal;white-space:nowrap;color:#ffffffd0}`;

// ---------- the sound, made here from plain tones: a soft knock, like a clamp letting go, and three struck tubes going up. Its own small audio device, because the one of the engines goes to sleep in a quiet scene
export function chime(ctx, out, t, vol) {
  const g = ctx.createGain(); g.gain.value = vol; g.connect(out);
  const hit = (f, at, len, v, to) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + len * .6); a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(v, at + .006); a.gain.exponentialRampToValueAtTime(1e-4, at + len); o.connect(a).connect(g); o.start(at); o.stop(at + len + .02); };
  hit(150, t, .22, .5, 62); for (const [i, f] of [392, 587.33, 880].entries()) { const a = t + .1 + i * .115, l = i === 2 ? 1.7 : .9; hit(f, a, l, .3); hit(f * 1.004, a, l * .8, .12); hit(f * 2.76, a, l * .28, .09); hit(f * 5.4, a, l * .1, .035); }
}

// ---------- the pop-up and the panel. q = what the tracker sees, and besides vol = the volume, bare = only the picture is wanted (H), open = opens the panel, gate = grays out what can't be used
export function createAwards(q, { gate, open }) {
  const D = document, css = D.createElement('style'); css.textContent = CSS; D.head.append(css); const T = createTracker(q, read()); let data = T.data, keeps = true;
  const pane = D.createElement('div'); pane.className = 'pane'; pane.id = 'm_ach'; pane.hidden = true; D.getElementById('ui').insertBefore(pane, D.getElementById('line'));
  const tab = D.createElement('button'); tab.dataset.m = 'ach'; tab.setAttribute('aria-expanded', false); tab.title = 'Achievements'; tab.setAttribute('aria-label', 'Achievements'); tab.innerHTML = `<span>Achievements</span><svg viewBox="3 2 18 21" aria-hidden="true"><path d="${ICON.all}"/></svg>`; D.querySelector('#tabs0 [data-m=set]').before(tab);
  const pop = D.createElement('div'); pop.id = 'awP'; pop.className = 'keepClear'; /* the tips stay off it */ pop.setAttribute('role', 'status'); pop.onclick = () => { hide(); open(); }; D.getElementById('ui').before(pop); /* under an open tab, which comes first */
  const won = () => ALL.filter(a => data.got[a.id]).length;

  // saved at once when one is earned, counts every few seconds. Another window may have earned something meanwhile: its achievements stay
  const save = () => { T.dirty = false; try { const o = read(); for (const k in o.got) data.got[k] ??= o.got[k]; localStorage[KEY] = JSON.stringify({ v: 1, ...data }); keeps = true; } catch { keeps = false; } };
  const swap = d => { data.got = d.got; data.n = d.n; data.worlds = d.worlds; };
  addEventListener('storage', e => { if (e.key === KEY || e.key === null) { swap(read()); T.dirty = false; T.prime(); draw(); } }); addEventListener('pagehide', () => { if (T.dirty) save(); });

  // the panel
  let sure = 0; const el = (t, c, s) => { const e = D.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; }, bar = k => { const a = el('i'), b = el('i'); b.style.width = (k * 100).toFixed(1) + '%'; a.append(b); return a; };
  const head = el('div'); head.id = 'awH'; const sum = el('b'), all = bar(0), reset = el('button', '', 'Reset progress'); head.append(sum, all, reset); const no = el('small', 'no', 'This browser does not let the page save anything, so your achievements are gone when you close it.'), body = el('div'), old = el('small'); old.id = 'awO'; pane.append(head, no, body, old);
  const calm = () => { clearTimeout(sure); sure = 0; reset.classList.remove('sure'); reset.textContent = 'Reset progress'; };
  reset.onclick = () => { if (!sure) { sure = setTimeout(calm, 6000); reset.classList.add('sure'); reset.textContent = 'Press again to erase it all'; return; } calm(); swap(clean()); try { localStorage.removeItem(KEY); } catch {} T.dirty = false; T.prime(); line.length = 0; draw(); };
  gate.add(reset, () => Object.keys(data.got).length || Object.values(data.n).some(Boolean) ? '' : 'There is nothing to reset yet.');
  const cards = new Map(); for (const g of LIST) { const box = el('div', 'awG'); for (const a of g.items) { const c = el('div', 'awC'), d = el('div'), p = el('p'); c.innerHTML = tile(a.id); p.append(el('span', '', a.n)); if (a.key) p.append(el('kbd', '', a.key)); d.append(p, el('p', '', a.d)); if (a.of) { c.bar = bar(0); c.num = el('em'); d.lastChild.append(' ', c.num); d.append(c.bar); } c.append(d); cards.set(a.id, c); box.append(c); } body.append(el('h3', '', g.name), box); } pane.querySelectorAll('#awH,h3,.awC').forEach((e, i) => e.style.setProperty('--i', i)); /* they come in one after the other */
  const draw = () => { const n = won(); sum.textContent = n + ' of ' + ALL.length + ' earned'; all.firstChild.style.width = n / ALL.length * 100 + '%'; no.hidden = keeps; { const l = Object.keys(GONE).filter(k => data.got[k]).map(k => GONE[k]); old.hidden = !l.length; old.textContent = 'Earned before, no longer on the list: ' + l.join(', ') + '.'; } for (const [id, c] of cards) { const t = data.got[id], a = BY[id]; c.classList.toggle('got', !!t); c.title = t ? 'Earned on ' + new Date(t).toLocaleDateString('en-US', { dateStyle: 'long' }) : ''; if (a.of) { const k = Math.min(a.of, Math.floor(data.n[id] || 0)); c.bar.hidden = c.num.hidden = !!t; c.num.textContent = k + ' of ' + a.of + (a.unit || ''); c.bar.firstChild.style.width = k / a.of * 100 + '%'; } } }; draw();

  // where the pop-up goes: bottom right, else further up on the right, else the left side. Whatever lies on the picture counts as taken, also panels that are added later
  const SKIP = new Set(['c', 'mapC', 'cue', 'shade', 'flash', 'dim', 'boot', 'awP', 'why']), taken = () => { const l = [], W = innerWidth, H = innerHeight, go = (e, deep) => { if (SKIP.has(e.id) || !e.getClientRects) return; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05) return; const r = e.getBoundingClientRect(); if (/^(ui|map|top)$/.test(e.id) || deep < 4 && r.width * r.height > W * H * .5 && !e.classList.contains('pane')) { for (const c of e.children) go(c, deep + 1); return; } if (r.width > 1 && r.height > 1) l.push(r); }; for (const e of D.body.children) if (!/^(SCRIPT|STYLE)$/.test(e.tagName)) go(e, 0); return l; };
  const GAP = 14, place = () => { if (document.documentElement.classList.contains('phone')) return true; /* touch.css gives it its place there */ const E = innerWidth < 700 ? 24 : 40; const w = pop.offsetWidth, h = pop.offsetHeight, W = innerWidth, H = innerHeight, l = taken(), hits = (x, y) => l.filter(r => r.left < x + w + GAP && r.right > x - GAP && r.top < y + h + GAP && r.bottom > y - GAP); const x0 = parseFloat(pop.style.left), y0 = parseFloat(pop.style.top); if (pop.classList.contains('on') && x0 + w < W && y0 + h < H && !hits(x0, y0).length) return true;
    for (const x of [W - w - E, E]) for (let y = H - h - 24, i = 0; y > 60 && i < 20; i++) { const b = hits(x, y); if (!b.length) { pop.style.left = x + 'px'; pop.style.top = y + 'px'; return true; } y = Math.min(y - 1, Math.min(...b.map(r => r.top)) - h - GAP - 1); }
    pop.style.left = W - w - E + 'px'; pop.style.top = H - h - 24 + 'px'; return false; };

  let ctx = null; const ring = () => { const v = q.vol; if (!(v > 0)) return; try { ctx ??= new AudioContext(); const t0 = performance.now(); ctx.resume().then(() => { if (performance.now() - t0 < 600) chime(ctx, ctx.destination, ctx.currentTime + .02, .55 * v ** 1.5); }, () => {}); clearTimeout(ring.t); ring.t = setTimeout(() => ctx.suspend().catch(() => {}), 4000); } catch {} };

  // one after the other. They wait while a landing is flown, so that nothing moves in the corner of the eye then, while only the picture is wanted (H), while there is no free place, such as under a large open tab, and while nobody looks
  const line = []; let on = null, tries = 0, until = 0, since = 0, next = 0; const landing = () => { const g = q.fall?.game; return !!g && !g.done && !g.landed && !(q.boomAt >= 0); }, wait = () => q.bare || D.hidden || landing() || !!D.getElementById('boot') || !!D.querySelector('dialog[open]');
  const show = id => { const a = BY[id], n = ALL.length; on = id; pop.className = 'keepClear got set'; pop.innerHTML = tile(id, true) + '<span><small></small><b></b><em></em></span>'; pop.querySelector('small').textContent = 'Achievement unlocked'; pop.querySelector('b').textContent = a.n; pop.querySelector('em').textContent = a.d; if (!place() && ++tries < 40) { on = null; next = performance.now() + 500; return false; } tries = 0; pop.offsetWidth; pop.classList.remove('set'); pop.classList.add('on'); since = performance.now(); until = since + (line.length > 1 ? 4200 : 6500); ring(); return true; };
  const hide = () => { on = null; pop.classList.remove('on'); next = performance.now() + 700; };
  let clock = 0, saved = 0;
  return { list: ALL, data, line, tracker: T, show: id => { line.push(id); }, get on() { return on; },
    step(dt) {
      if ((clock += dt) < .1) return; clock = 0; const n = performance.now(), l = T.look(); if (l.length) { line.push(...l); save(); draw(); } else if (T.dirty && n - saved > 3000) { saved = n; save(); if (!pane.hidden) draw(); }
      if (on) { if (n > until) hide(); else if (q.bare || landing() || !place() && !D.getElementById('m_ach').hidden) { if (n - since < 2500) line.unshift(on); hide(); } } else if (line.length && n > next && !wait()) { if (show(line[0])) line.shift(); }
    } };
}
