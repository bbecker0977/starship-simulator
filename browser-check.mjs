// Opens the page in a real browser without a window, flies in it, and fails if anything goes wrong: node browser-check.mjs [part] [address]
// Without a part it does all of them, one after the other. GitHub does each part on a machine of its own, at the same time.
// Needs Playwright (docs/testing.md). With an address it looks at that page instead of the files here.
import path from 'node:path'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), START = 300e3;

// ---------- what is tried. The parts take about equally long, so that no machine waits for another: a new test goes into the shortest one. These run inside the page: click(id) presses a button, go(seconds, step, until) lets time run without waiting for it, ok(what, right, saw) is one thing to be true
const down = (where, id, body) => [`landing on ${where}, on autopilot`, `async () => {
  click('${id}'); go(.3); const s = ship.sim.s; ok('it starts there', s.body === ${body}, s.body); click('simQ'); fast(400, () => s.mode === 'down'); ok('it stands on the ground', s.mode === 'down' && ship.boomAt < 0, s.mode + ' at ' + ship.sim.alt() + ' m ' + s.why); click('bMap'); go(1); }`];
const PARTS = {
  // every scene and every version, and real pictures of some of them
  scenes: [
    ['every scene', async () => {
      const all = [...document.querySelectorAll('#scene [data-s]')]; ok('there are scenes to choose from', all.length > 8, all.length);
      for (const b of [...all, all[0], all.at(-1)]) { b.click(); go(1); ok('scene ' + b.dataset.s + ' opens', ship.S.scene === b.dataset.s && (!ship.P || Number.isFinite(ship.P.alt + ship.P.v)), ship.S.scene + ', ' + ship.P?.alt); }
    }],
    ['every version', async () => {
      for (const [s, b] of [[1, 1], [2, 2], [3, 3]]) for (const scene of ['pad', 'caught']) { ship.ver(s, b); ship.scene = scene; go(1); ok('ship and booster ' + s + ' in scene ' + scene, ship.S.ship === s && ship.S.boost === b && ship.S.scene === scene); }
    }],
    ['firing the booster on the pad', async () => {
      const f = ship.fuel; ship.scene = 'pad'; go(.5); ship.engines(true); go(1); ok('empty tanks, no fire', ship.boost < .01); click('bFuel'); f.t = 7; go(4); ok('both load', f.has('ship') && f.has('boost'), JSON.stringify(f.level)); f.fill();
      ship.engines(true); go(3); const l = f.level.boost.O; ok('it burns propellant', l < .995 && l > .96 && f.isFull('ship'), l); f.level.boost.O = f.level.boost.M = .005; go(3); ok('it runs dry and goes out', f.dry('boost') && ship.boost < .01 && f.isFull('ship'), ship.boost); ship.engines(true); go(.5); ok('it stays out', ship.boost < .01);
      click('bFuel'); go(4); ok('only the booster is loaded', !f.dry('boost') && !f.isFull('boost') && f.isFull('ship')); ship.scene = 'roll'; go(.5); ship.engines(true); go(1); ok('no fire on the road', !ship.P.en && document.getElementById('msg').textContent.includes('launch pad'));
    }],
    ['the see-through view of the water farm', async () => {
      const { site } = ship.world, tanks = () => site.site.children.filter(o => [site.mats.farm, site.mats.ring].includes(o.material)), was = ship.S.xray; ship.scene = 'pad'; ship.S.xray = true; go(.5); ok('the tanks open', tanks().length === 2 && tanks().every(o => !o.visible) && site.wet.group.visible, tanks().map(o => o.visible));
      ship.S.xray = false; go(.5); ok('and close again', tanks().length === 2 && tanks().every(o => o.visible) && !site.wet.group.visible, tanks().map(o => o.visible)); ship.S.xray = was;
    }],
    ['pictures', async () => {
      for (const s of ['pad', 'orbit']) { ship.scene = s; go(.5); await picture(s); }
    }],
  ],
  mission: [['the full mission', async () => {
    ship.scene = 'pad'; click('fAll'); go(1); ok('the countdown runs', ship.pre < 0, ship.pre); click('gFuel');
    let top = 0, apart = false, bad = false, n = 0;
    go(900, .2, () => { const P = ship.P; if (ship.held && n++ % 20 === 0) click('gGo'); top = Math.max(top, P.alt); apart ||= !!ship.world.B.on; bad ||= !Number.isFinite(P.alt + P.v); return ship.S.scene === 'caught' && ship.fly < 0; });
    ok('it reaches space', top > 1.5e5, top); ok('the booster separates', apart); ok('every height and speed is a number', !bad); ok('the ship ends up caught by the tower', ship.S.scene === 'caught' && ship.fly < 0, ship.S.scene + ', film second ' + ship.fly + ', before lift-off ' + ship.pre);
  }]],
  catches: [['the physics engine', async () => { await ship.solid.load(); ok('it loads', !!ship.solid.ready); }], ...[['the ship', 'fShip'], ['the booster', 'fBoost']].map(([who, id]) => [`the autopilot lands ${who} in the arms${id === 'fBoost' ? ', in a storm' : ''}`, `async () => {
    ship.setWx('${id === 'fBoost' ? 'storm' : 'clear'}'); ship.S.wind = ${id === 'fBoost'}; /* its wind pushes the booster about */ click('${id}'); go(.5); ok('the landing begins', !!ship.fall?.game); if (!ship.fall.game.auto) click('landQ'); go(150, 1 / 20, () => ship.fall?.game?.done || ship.boomAt >= 0);
    ok('it is caught', ship.fall?.game?.done && ship.boomAt < 0, 'height ' + ship.fall?.p?.y + ' m, exploded: ' + (ship.boomAt >= 0)); go(3); }`])],
  flights: [['by hand from the pad to orbit, on autopilot', async () => {
    click('fHand'); go(.3); click('bMap'); go(.5); ok('the orbit map opens on the pad', !document.getElementById('mapB').hidden); click('bMap'); click('simQ'); const s = ship.sim.s; fast(400, () => s.stage && s.pilot === false); const o = ship.sim.orbit(); ok('it reaches orbit', s.stage && !o.open && o.pe > 1e5, `lowest point ${o.pe} m, ${s.mode} ${s.why}`);
  }], down('the Moon', 'bMoon', 1), down('Mars', 'bMars', 2)],
  // the layout for phones: the page is opened anew with it, upright
  phone: [['the phone layout', async () => {
    ok('it is there', document.documentElement.classList.contains('phone') && !!document.getElementById('touch')); for (const b of document.querySelectorAll('#scene [data-s]')) { b.click(); go(.5); ok('scene ' + b.dataset.s + ' opens', ship.S.scene === b.dataset.s); }
    click('fHand'); go(.5); ok('a flight by hand begins', !!ship.sim); ship.scene = 'pad'; click('fAll'); go(3); ok('the countdown runs', ship.pre < 0, ship.pre); ship.scene = 'pad'; await picture('pad');
  }]],
};

// These two run with low graphics, which is quicker to start. The others have what a first visit gets
const LOW = ['catches', 'flights'], low = { res: .5, fps: 30, aa: 0, cars: 1, shadow: 0, ao: 0, worn: 0, refl: 1, water: 1, smoke: 0, plasma: 0, liq: 0, land: 0, sky: 0, clouds: 1, cloudsh: 0, wall: 15, wallr: 180 };

const args = process.argv.slice(2), part = args.find(a => a in PARTS), other = args.find(a => /^https?:/.test(a)); if (args.some(a => a !== part && a !== other)) { console.log('Parts: ' + Object.keys(PARTS).join(', ')); process.exit(1); }
// The files here, answered as GitHub Pages would: from another address than localhost, in a subfolder, and upper and lower case count. server.mjs is no stand-in: it hands out a fixed list from the root, and on localhost the page looks for OBS
const PAGE = 'https://starship.test/starship-simulator/', TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', wasm: 'application/wasm', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', flac: 'audio/flac', glb: 'model/gltf-binary' };
const url = other || PAGE, own = new URL(url).origin, mine = u => !/^https?:/.test(u) || u.startsWith(own + '/');
const local = async r => {
  const u = decodeURIComponent(r.request().url().split(/[?#]/)[0]), f = path.join(here, u.slice(PAGE.length) || 'index.html');
  try { if (!u.startsWith(PAGE) || !f.startsWith(here + path.sep)) throw 0; await r.fulfill({ body: await readFile(f), contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' }); } catch { await r.fulfill({ status: 404 }).catch(() => {}); }
};

// Put into the page before anything of it runs
const prepare = () => {
  // Drawing without a graphics card took nearly all of the time. So every call to draw is still made and still checked by the browser, and every program is still built, but for no triangles at all. Only picture() draws for real
  const G = WebGL2RenderingContext.prototype; let real = false, stopped = false;
  for (const [k, count] of [['drawArrays', 2], ['drawElements', 1], ['drawArraysInstanced', 2], ['drawElementsInstanced', 1], ['drawRangeElements', 3]]) { const f = G[k]; G[k] = function (...a) { if (!real) a[count] = 0; return f.apply(this, a); }; }
  // the same dice every time: a landing that works in one run has to work in the next
  let seed; window.dice = n => { seed = n; }; dice(1); Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const next = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => stopped ? 0 : next(f);
  window.takeOver = () => {       // from here on the page draws only when it is told to
    stopped = true; let now = performance.now();
    window.go = (secs, dt = .1, until) => { for (let t = 0; t < secs; t += dt) { now += dt * 1000; ship.step(now, dt); if (until?.()) return; } };
    window.fast = (secs, until) => { let n = 0; go(secs, .1, () => { if (n++ % 20 === 0) click('simP'); return until() || ship.boomAt >= 0; }); };       // with time running faster wherever the flight allows it
    window.click = id => document.getElementById(id).click();
    window.ok = (what, right, saw = '') => { if (!right) throw new Error(`not so: ${what} (${saw})`); };
    window.picture = async name => {
      const gl = ship.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = new Uint8Array(w * h * 4); real = true;
      try { go(.1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); } finally { real = false; }
      const seen = new Set(); for (let i = 0; i < p.length; i += 4) seen.add(p[i] >> 3 << 10 | p[i + 1] >> 3 << 5 | p[i + 2] >> 3); ok(`the picture of ${name} shows something`, seen.size > 20, seen.size + ' colors');
    };
  };
};

const errors = new Set(), t0 = Date.now(), log = s => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' s  ' + s);
// WebGL2 is worked out by the processor (SwiftShader), so no graphics card is needed. BROWSER=chrome takes the Chrome that is installed instead of Playwright's own
const browser = await chromium.launch({ channel: process.env.BROWSER || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try { for (const phone of part ? [part === 'phone'] : [false, true]) {
  if (errors.size) break; const page = await browser.newPage({ viewport: phone ? { width: 206, height: 440 } : { width: 320, height: 180 } }), parts = part ? PARTS[part] : phone ? PARTS.phone : Object.keys(PARTS).filter(k => k !== 'phone').flatMap(k => PARTS[k]); await page.addInitScript(prepare);
  if (LOW.includes(part)) await page.addInitScript(gfx => { localStorage.starship3 = JSON.stringify({ v: 5, gfx }); }, low);
  // the map servers are left out: whether they answer says nothing about this project
  await page.context().route(/^https?:/, r => !mine(r.request().url()) ? r.abort() : url === PAGE ? local(r) : r.continue());
  page.on('pageerror', e => errors.add('Uncaught: ' + (e.stack || e.message)));
  // two warnings count as errors: 'Preparing stopped', since app.js catches what goes wrong while it builds the scene, and what WebGL refuses to draw
  page.on('console', m => { const at = m.location().url || '', t = m.text(); if ((m.type() === 'error' || t.startsWith('Preparing stopped') || /GL_INVALID|INVALID_/.test(t)) && mine(at)) errors.add(`Console: ${t} (${at.replace(url, '')})`); });
  page.on('response', r => { if (mine(r.url()) && r.status() >= 400) errors.add(`${r.status()}: ${r.url().replace(url, '')}`); });
  page.on('crash', () => errors.add('The page crashed'));
  const work = (async () => {
    await page.goto(url + (phone ? '?phone' : ''), { waitUntil: 'load', timeout: START }); log('loaded');
    // running = app.js got to its end, everything was built, and pictures are being drawn
    await page.waitForFunction(() => window.ship?.warmed && window.ship.frames >= 3 && (!document.documentElement.classList.contains('phone') || document.getElementById('touch')), null, { timeout: START, polling: 200 }).catch(e => { throw new Error('The simulator did not start: ' + e.message.split('\n')[0]); }); log('running');
    await page.evaluate(() => takeOver());
    for (const [name, f] of parts) { await page.evaluate(`dice(1), (${f})()`).catch(e => { throw new Error(name + ', ' + e.message.replace(/^page\.evaluate: (Error: )?/, '').replace(/\n +at [^\n]*<anonymous>[^\n]*/g, '')); }); log(name); if (errors.size) return; }
  })().catch(e => { if (!page.isClosed()) errors.add(e.message); });
  const failed = (async () => { while (!errors.size && !page.isClosed()) await new Promise(ok => setTimeout(ok, 500)); })();
  await Promise.race([work, failed]); await new Promise(ok => setTimeout(ok, 500));       // a moment more, for errors that come in a row
  if (!part) await page.close();
} } catch (e) { errors.add(e.stack || e.message); }
// the browser is not closed but ended together with this program: closing it takes seconds
for (const e of errors) console.log('FAIL  ' + e);
console.log(errors.size ? errors.size + ' problem(s).' : 'Everything works.'); process.exit(errors.size ? 1 : 0);
