// Quick checks, without a browser: node test.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), read = f => fs.readFileSync(path.join(here, f), 'utf8'); let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log((ok ? 'ok    ' : 'FAIL  ') + name + (ok ? '' : ' ' + more)); };
const names = s => s.match(/\['app',[^\]]*\]/)[0].match(/[\w-]+/g), served = names(read('server.mjs'));
const missing = []; for (const n of served) { const s = read(n + '.js'); for (const [, f] of s.matchAll(/(?:from|import) '\.\/([\w-]+)\.js'/g)) if (!served.includes(f)) missing.push(n + ' needs ' + f); } check('every imported file is served', !missing.length, missing.join(', '));
// the guide for new sessions stays complete
const guide = read('CLAUDE.md'), gone = [...guide.matchAll(/docs\/[\w-]+\.md/g)].map(m => m[0]).filter(f => !fs.existsSync(path.join(here, f))), arch = read('docs/architecture.md'), untold = served.filter(n => !arch.includes('`' + n + '`') && !arch.includes('`' + n + '.js`')); check('the guide names every document and every file', !gone.length && !untold.length, [...gone, ...untold].join(', '));
// every server the code asks for pictures or heights is allowed by the page's security rule
const rule = read('index.html').match(/connect-src ([^;]*)/)?.[1] || '', hosts = [...new Set(served.flatMap(n => read(n + '.js').match(/https:\/\/[\w.-]+/g) || []))].filter(h => !/w3\.org|vinish\.dev/.test(h)), shut = hosts.filter(h => !rule.includes(h)); check('the security rule lets every map server through', rule && !shut.length, shut.join(', '));
// every file has to be readable as a program
const errs = (await Promise.all([...served.map(n => n + '.js'), 'server.mjs'].map(f => new Promise(done => { const p = execFile(process.execPath, ['--input-type=module', '--check', '-'], (e, _, err) => done(e ? f + ': ' + err.split('\n').slice(0, 5).join(' ') : '')); p.stdin.end(read(f)); })))).filter(Boolean); check('no syntax errors', !errs.length, errs.join('\n'));
// the keys: the real handlers of app.js, in a pretend program
const lines = read('app.js').split(/\r?\n/), line = x => { const l = lines.find(l => l.startsWith(x)); if (!l) throw Error('app.js has no line that starts with ' + x); return l; };
const src = ['const rollQ', 'const SHIFTED', "addEventListener('keydown', e => { const f =", "addEventListener('keydown', e => { if (!rollOn()", 'const keys = {}', "addEventListener('keydown', e => { const k = LK", 'const playing', 'const engines', "addEventListener('keydown', e => { if (e.ctrlKey) return;"].map(line).join('\n').replace(/rollQ = new THREE\.Quaternion\(\), /, '').replace(/^const /gm, 'var ');
function press(state, key, shift = false) {
  const log = [], heard = [], call = n => (...a) => { log.push(n + '(' + a.map(x => typeof x === 'object' ? '' : x).join() + ')'); };
  const base = { S: { scene: 'night', vt: true }, fly: -1, sim: null, fall: null, ctl: null, arr: null, boomAt: -1, after: false, paused: false, pre: null, engineKey: '-', world: { roll: { keys: {} } }, console, Math, addEventListener: (t, f) => t === 'keydown' && heard.push(f), $: id => ({ click: call(id), classList: { toggle: call(id) } }), ...state };
  base.flying = () => base.fly >= 0 || base.after; base.simOn = () => !!base.sim; base.canFly = base.mapOn = () => false; base.film = () => base.fly;
  const scope = new Proxy(base, { has: (_, k) => typeof k === 'string' && k !== 'src', get: (t, k) => k === Symbol.unscopables ? undefined : k in t ? t[k] : t[k] = call(k) });
  new Function('scope', 'with(scope){' + src + '}')(scope); log.length = 0; let stop = false; const e = { key: shift ? key.toUpperCase() : key, shiftKey: shift, target: { tagName: 'BODY', blur() {} }, preventDefault() {}, stopImmediatePropagation() { stop = true; } }; for (const h of heard) { h(e); if (stop) break; } return { log: log.join(' '), base };
}
const land = () => ({ S: { scene: 'flop', vt: true }, fall: { game: { cat: 1, lever: .8 } } }), film = { fly: 50 }, own = { sim: { s: { mode: 'fly' } }, S: { scene: 'pad' } }, stays = 'msg(Shift+F ends the flight.)';
check('F starts the full mission', press({}, 'f').log === 'mission0()'); for (const [n, s] of [['the full mission', film], ['your own flight', own], ['the landing game', land()]]) check('F leaves ' + n + ' alone', press(s, 'f').log === stays, press(s, 'f').log);
check('Enter leaves the landing game alone', press(land(), 'Enter').log === stays); check('J leaves the full mission alone', press(film, 'j').log === stays);
check('7 starts the free camera', press({}, '7').log === 'freeKey()'); check('Shift+F ends the landing game', press(land(), 'f', true).log === 'setScene(flop)'); check('Shift+F ends your own flight', press(own, 'f', true).log === 'setScene(pad)'); check('X shuts the engines of the landing game', press(land(), 'x').base.fall.game.lever === 0);
// two transporters that meet on the road: nothing passes through, momentum is kept, and only a fast knock is above the limit
{ const { touch, knock, RIG, STAND, CRASH } = await import('./ram.js'), pair = (z, v, m) => ({ x: 0, z, yaw: 0, vx: 0, vz: v, om: 0, m, k: 45, boxes: [RIG, STAND] }), run = v => { const a = pair(0, v, 360e3), b = pair(19.5, 0, 440e3), t = touch(a, b); return { a, b, t, E: t && knock(a, b, t).E }; }, s = run(25 / 3.6), f = run(60 / 3.6);
  check('transporters bump, and crash only when fast', s.t?.n[1] === 1 && s.b.vz > s.a.vz && Math.abs(s.a.vz * 360 + s.b.vz * 440 - 25 / 3.6 * 360) < 1e-6 && s.E < CRASH && f.E > CRASH && !touch(pair(0, 0, 1), pair(24, 0, 1))); }
// a saved preset stays that preset when a new setting is added later
{ const G = vm.runInNewContext('(' + line('const GFX').match(/const GFX = (\{.*?\}\s*\});/)[1] + ')'), keys = Object.keys(G.high).join(); check('all graphics presets have the same settings', Object.values(G).every(q => Object.keys(q).join() === keys)); }
console.log(bad ? bad + ' failed' : 'All fine.'); process.exit(bad ? 1 : 0);
