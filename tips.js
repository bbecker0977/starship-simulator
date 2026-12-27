// Tips for people who are new here: one short line at the moment it is of use, with a button that does it. Each one shows once, never while it is tense (quiet, from app/start.js), and they can be switched off for good
// A new tip is one entry in TIPS. In its text {k:Free camera} becomes the key with that name in hotkeys.js, {b:#bFree} the name that is written on that button: names and keys are never copied, so a change there changes the tip too
//   when(w, t) = the moment for it (w = what app/start.js tells in look(), t = what somebody did, below). for = seconds that must hold. had(w, t) = they know it already, so it never shows. gate = a button that must be usable (gate.js)
//   touch = the text on a phone, where there are no keys; '' = not for phones
//   go = what the button of the tip does: '#id' presses that button, anything else is a name in act (app/start.js). say = what is written on it
import { keyOf, caps } from './hotkeys.js'; import { PHONE } from './phone.js';
export const TIPS = [
  { id: 'slow', text: 'Is the picture jerky? A lower quality makes it smoother.', go: 'graphics', say: 'Graphics settings', for: 15, when: (w, t) => w.slowable && t.fps > 0 && t.fps < 22 },
  { id: 'xray', touch: 'See through the hull, down to the propellant in the tanks.', text: 'Press {k:See-through hull} to see through the hull, down to the propellant in the tanks.', go: '#bXray2', say: 'Look inside', for: 1, when: (w, t) => w.ship && w.near && t.zoomed && !w.inside, had: w => w.xray },
  { id: 'rooms', touch: 'Go right inside the tanks and the payload bay.', text: 'Press {k:Inside the tanks and bay} to go right inside the tanks and the payload bay.', go: 'inside', say: 'Go inside', for: 10, when: w => w.xray && w.ship, had: w => w.inside },
  { id: 'free', touch: 'Fly the camera anywhere you like.', text: 'Press {k:Free camera} to fly the camera anywhere you like.', go: '#bFree', gate: 'bFree', say: 'Try it', for: 1, when: (w, t) => t.turns > 4, had: w => w.free },
  { id: 'clean', touch: '', text: 'Press {k:Hide everything but the picture} for a clean picture without any controls. The same key brings them back.', for: 20, when: w => w.free },
  { id: 'steer', touch: 'You can take over: touch the picture, then “Take control”.', text: 'You can take over: {k:Take the controls on the way up} steer the rocket, {k:Give them back} gives the controls back.', for: 2, when: w => w.fly > 26 && w.fly < 44 },
  { id: 'wall', touch: '', text: 'Press {k:All cameras in a window} to see every camera at once, in a window of its own.', go: '#bWall', say: 'Open it', for: 2, when: w => w.fly > 78 && w.fly < 86, had: w => w.wall },
  { id: 'skip', touch: 'Drag the timeline to move through the flight. Touch 1x to change the speed.', text: '{k:Skip 10 seconds} skip 10 seconds, and {k:Slower / faster} make the flight slower or faster.', for: 3, when: w => w.fly > 114 && w.fly < 148 },
  { id: 'booster', touch: 'Now bring a booster home yourself.', text: 'Now bring a booster home yourself. {k:Booster catch} starts the catch.', go: 'booster', say: 'Catch a booster', for: 3, when: w => w.after || w.caught },
  { id: 'sats', touch: 'Send Starlinks out of the payload bay.', text: 'Hold {k:Launch Starlinks (hold)} to send Starlinks out of the payload bay.', go: '#bSat', gate: 'bSat', say: 'Launch one', for: 12, when: w => w.scene === 'orbit' && w.stand, had: w => w.sats && w.stand },
  { id: 'fuel', touch: 'Fill the tanks, and watch the frost grow on the hull.', text: 'Press {k:Load propellant} to fill the tanks, and watch the frost grow on the hull.', go: 'fuel', say: 'Fill the tanks', for: 20, when: w => w.scene === 'pad' && w.stand, had: w => w.fuel && w.stand },
  { id: 'birds', touch: 'Call the grackles. They like to sit on the ship.', text: 'Press {k:Call the grackles} to call the grackles. They like to sit on the ship.', go: '#bCall', gate: 'bCall', say: 'Call them', for: 20, when: w => w.scene === 'caught' && w.stand },
  { id: 'weather', text: 'The weather is yours too. Under {b:#menu [data-m=wx]} there is even an “{b:#m_wx [data-w=extreme]}”.', go: 'weather', say: 'Change the weather', for: 45, when: w => w.scene === 'pad' && w.stand, had: w => w.wx !== 'clear' },
  { id: 'places', text: 'There is more to see than the launch pad: {b:[data-s=hangar]}, {b:[data-s=roll]}, {b:[data-s=mars]} and others are under {b:#menu [data-m=scenes]}.', go: 'scenes', say: 'Show the scenes', for: 80, when: w => w.stand && w.scene === 'pad', had: w => w.stand && !['pad', 'flop', 'orbit'].includes(w.scene) },
];
const FIRST = 12, GAP = 75, STAY = 14, READ = 4;      // seconds: before the first one, between two, on screen, and how long it must have stood there to count as read
const KEY = 'starshipTips', load = () => { try { const o = JSON.parse(localStorage[KEY] || '{}'); return { off: o.off === true, seen: Array.isArray(o.seen) ? o.seen.filter(x => typeof x === 'string') : [] }; } catch { return { off: false, seen: [] }; } };
export const nameOf = s => { const e = document.querySelector(s); return e ? [...e.childNodes].filter(n => n.nodeName !== 'KBD').map(n => n.textContent).join('').trim() : ''; };      // what is written on a button, without its key
export const write = (box, text) => box.replaceChildren(...text.split(/(\{[kb]:[^}]+\})/).filter(Boolean).flatMap(p => { const m = p.match(/^\{([kb]):(.+)\}$/); if (!m) return [p]; if (m[1] === 'b') return [nameOf(m[2])]; const s = document.createElement('span'); s.className = 'caps'; s.append(...caps(keyOf(m[2]))); return [s]; }));
// everything a tip must not lie on
const BUSY = '#sim,#orbP,#bgP,#land,#rollP,#hangP,#hangS,#trk,#bv,#navB,#ov,#load,#coach,#cnt,#simBig,#top>*,#pace,#msg:not(.gone):not(:empty),#map>*,#inHud,#slipm,#teach,.keepClear,#tTop,#tStrip,#who,#tMid,#tabs0,#dos button,#tHands>*,.pane,#star.on p';
const CSS = `.caps{display:inline-flex;gap:3px;vertical-align:baseline} .caps kbd{font:inherit;font-size:.86em;line-height:1.25;margin:0;color:#fff;background:#222a37;box-shadow:inset 0 -2px #0006,0 0 0 1px #ffffff24;padding:2px 7px 3px;min-width:10px;text-align:center}
#tip{position:fixed;left:0;top:0;box-sizing:border-box;width:max-content;max-width:min(400px,calc(100vw - 48px));background:#05070be6;border-left:3px solid #6fb4ff;padding:13px 18px 12px;line-height:1.45;opacity:0;visibility:hidden;translate:0 18px;transition:opacity .45s,translate .7s var(--soft),left .6s var(--soft),top .6s var(--soft),visibility 0s .45s} #tip.on{opacity:1;visibility:visible;translate:none;transition-delay:0s}
#tip p{margin:0} #tip div{display:flex;align-items:center;gap:8px 18px;margin-top:10px;font-size:15px} #tip button{color:#ffffffa8;padding:5px 0} #tip button:hover{color:#fff} #tip #tipGo{background:#fff;color:#0b0e13;padding:6px 14px} #tip #tipGo:hover{background:#dfe6f0} #tipGo[hidden]{display:none}`;
export function createTips({ look, why, act, changed }) {
  const mem = load(), save = () => { try { localStorage[KEY] = JSON.stringify(mem); } catch {} }, seen = id => { if (!mem.seen.includes(id)) { mem.seen.push(id); save(); } };
  const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
  const box = document.createElement('div'), p = document.createElement('p'), row = document.createElement('div'), btn = (id, t, f) => { const b = document.createElement('button'); b.id = id; b.textContent = t; b.onclick = f; row.append(b); return b; }; box.id = 'tip'; box.setAttribute('role', 'status'); box.append(p, row); document.body.append(box);
  let now = null, age = 0, wait = FIRST, frames = null, over = false; const since = {}, t = { fps: 0, turns: 0, zoomed: false }; let zoomAt = -1e9;
  const hide = () => { box.classList.remove('on'); box.inert = true; now = null; }, done = () => { if (now) seen(now.id); wait = GAP; hide(); }; box.inert = true;
  const go = btn('tipGo', '', () => { const n = now; done(); if (n?.go[0] === '#') document.querySelector(n.go)?.click(); else act[n?.go]?.(); }); btn('tipX', 'Got it', done); btn('tipOff', 'No more tips', () => { done(); api.on = false; });
  box.onpointerenter = () => { over = true; }; box.onpointerleave = () => { over = false; };
  // the lowest free place at the left edge, else in the middle, else at the right; null = there is none
  const spot = () => { const W = box.offsetWidth, H = box.offsetHeight, m = innerWidth < 700 ? 24 : 40, bar = document.getElementById('ui').getBoundingClientRect().bottom + 16, no = [...document.querySelectorAll(BUSY)].filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map(e => e.getBoundingClientRect()).filter(r => r.width > 1 && r.height > 1);
    for (const x of [...(PHONE ? [] : [m]), (innerWidth - W) / 2, innerWidth - W - m]) for (let y = innerHeight - H - 24; y > Math.max(bar, innerHeight * .3); y -= 12) if (!no.some(r => r.left < x + W + 12 && r.right > x - 12 && r.top < y + H + 12 && r.bottom > y - 12)) return [x, y]; return null; };
  const put = s => { box.style.left = Math.round(s[0]) + 'px'; box.style.top = Math.round(s[1]) + 'px'; };
  const show = n => { write(p, PHONE && n.touch || n.text); go.hidden = !n.go; go.textContent = n.say || ''; const s = spot(); if (!s) return false; box.style.transition = 'none'; put(s); void box.offsetWidth; box.style.transition = ''; now = n; age = 0; over = false; box.inert = false; box.classList.add('on'); return true; };
  // what somebody does with the picture
  const c = document.getElementById('c'); addEventListener('wheel', e => { if (e.target === c && e.deltaY < 0) zoomAt = performance.now(); }, { passive: true }); let from = null; c.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; }); addEventListener('pointerup', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 60) t.turns++; from = null; });
  const tick = dt => {
    if (mem.off || document.hidden) { if (now) hide(); frames = null; return; } const w = look();
    if (frames != null && dt < 2) t.fps = t.fps ? t.fps + ((w.frames - frames) / dt - t.fps) * .15 : (w.frames - frames) / dt; frames = w.frames; t.zoomed = performance.now() - zoomAt < 12e3;
    for (const n of TIPS) if (n.had?.(w, t) && !mem.seen.includes(n.id)) { if (now === n) { done(); wait = GAP / 2; } else seen(n.id); }
    if (now) { age += over ? 0 : dt; if (!w.quiet) { if (age > READ) done(); else { wait = GAP / 3; hide(); } } else if (age > STAY) done(); else { const s = spot(); if (!s) { if (age > READ) done(); else hide(); } else if (Math.abs(s[0] - box.offsetLeft) + Math.abs(s[1] - box.offsetTop) > 14) put(s); } return; }
    for (const n of TIPS) since[n.id] = w.quiet && !mem.seen.includes(n.id) && !(PHONE && n.touch === '') && n.when(w, t) && !(n.gate && why(n.gate)) ? (since[n.id] || 0) + dt : 0;
    if (!w.quiet) return; wait -= dt; if (wait > 0) return; const n = TIPS.find(n => since[n.id] >= n.for); if (n) show(n);
  };
  let last = performance.now(); setInterval(() => { const n = performance.now(), dt = Math.min(2, (n - last) / 1000); last = n; tick(dt); }, 500);
  const api = { tick, get now() { return now?.id || ''; }, get on() { return !mem.off; }, set on(v) { mem.off = !v; if (v) mem.seen = []; /* switched on again, they start over */ else hide(); wait = FIRST; save(); changed(api.on); }, start() { wait = FIRST; }, show: id => show(TIPS.find(n => n.id === id)) }; changed(api.on); return api;
}
