// The Graphics tab
import { SURF } from '../surface.js';
import { WU } from '../water.js';
import { SHOWS } from '../osd.js';
import { LOCAL } from '../output.js';
import { $, S, GFX, G, AA, save, renderer, rim, world, LE, inner, pool, resize } from '../app.js';
export { applyGfx, gSel, gPre, BG };

// ---------- controls
function applyGfx() {
  resize(); const px = [0, 1024, 2048, 4096][G.shadow] || 2048; if (rim.shadow.mapSize.x !== px) { rim.shadow.mapSize.set(px, px); rim.shadow.map?.dispose(); rim.shadow.map = null; renderer.shadowMap.needsUpdate = true; }
  world.detail(G.smoke, G.land, G.plasma, G.sky); world.roll.cars.amount = G.cars; world.clouds?.quality?.(G.clouds, G.cloudsh); SURF.uWorn.value = G.worn; WU.uWq.value = G.water; if (G.water < 2) pool.drop(); if (G.refl < 2) { LE.on = false; LE.key = ''; for (const x of LE.tex) x.dispose(); LE.tex.length = LE.i = 0; } inner.fine = G.liq; for (const [k, s] of Object.entries(gSel)) s.value = String(G[k]); const same = n => Object.entries(GFX[n]).every(([k, v]) => G[k] === v); gPre.value = Object.keys(GFX).find(same) || 'custom'; for (const k of ['clouds', 'cloudsh']) gSel[k].parentNode.hidden = !world.clouds;  $('gRe').hidden = !!G.aa === !!AA;
}
const gSel = {}; let gPre; { const row = (name, opts, on) => { const l = document.createElement('label'), s = document.createElement('select'); l.className = 'row'; for (const [v, t] of opts) s.add(new Option(t, v)); let byKey = false; s.onkeydown = () => { byKey = true; }; s.onpointerdown = () => { byKey = false; }; s.onchange = () => { on(s.value); save(); applyGfx(); if (!byKey) s.blur(); }; /* chosen with the arrow keys it keeps the focus, or the next arrow would steer the ship */ l.append(name, s); (/^Camera window/.test(name) ? $('wallS') : $('gfx')).append(l); return s; };
  gPre = row('Quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra'], ['custom', 'Custom']], v => { if (GFX[v]) Object.assign(G, GFX[v]); });
  // every row: setting, name, levels, how much it asks of the graphics card (0 to 3), what it does. A name alone starts a group
  { const p = document.createElement('p'); p.className = 'costs'; p.textContent = 'Speed cost is how much a setting slows the picture down. If it stutters, turn down the heavy ones first.'; $('gfx').append(p); }
  const LMH = [[0, 'Off'], [1, 'Low'], [2, 'Medium'], [3, 'High']], GROWS = [['Picture'],
    ['res', 'Resolution', [[.5, '50%'], [.75, '75%'], [1, '100%'], [1.5, '150% (extra sharp)']], 3, 'How many dots are drawn. The strongest lever of all when it runs slowly.'],
    ['fps', 'Frame rate', [[30, '30 FPS'], [60, '60 FPS'], [90, '90 FPS'], [120, '120 FPS'], [0, 'Match display']], 3, 'The most pictures drawn in a second.'],
    ['aa', 'Anti-aliasing', [[0, 'Off'], [1, 'On']], 1, 'Smooth edges.'],
    ['Light'],
    ['shadow', 'Shadows', LMH, 1, 'How sharp the shadows are. High also renews them in every picture.'],
    ['ao', 'Shaded corners', LMH, 2, 'Ambient occlusion: corners, gaps and the inside of the tower get less light from the sky.'],
    ['worn', 'Surface detail', [[0, 'Off'], [1, 'Low'], [2, 'High']], 1, 'Stains, dust, streaks and uneven shine on steel and concrete. High adds relief.'],
    ['Reflections'],
    ['refl', 'On steel', [[0, 'Studio lights'], [1, 'Sky'], [2, 'Sky + ground'], [3, 'Everything']], 1, 'What the ship, the tower and everything of metal mirror. It also decides the light on the shaded side.'],
    ['water', 'On water', [[0, 'Off'], [1, 'Sky and waves'], [2, 'Low'], [3, 'Medium'], [4, 'High']], 3, 'From Low on, the ship, the tower and the smoke are mirrored too: the scene is drawn a second time whenever water can show it.'],
    ['Sky and ground'],
    ['clouds', 'Clouds', [[0, 'Off'], [1, 'Low'], [2, 'Medium'], [3, 'High'], [4, 'Ultra']], 3, '3D clouds.'],
    ['cloudsh', 'Cloud shadows', [[0, 'Off'], [1, 'On']], 1, 'Shadows of the clouds on the ground.'],
    ['sky', 'Sky and haze', [[0, 'Low'], [1, 'High']], 1, 'How fine the patterns in the sky, the haze and the ground are.'],
    ['land', 'Satellite pictures', [[0, 'Low'], [1, 'High']], 0, 'Sharper ground from high up. Takes graphics memory and downloads more.'],
    ['cars', 'Traffic on the roads', [[0, 'None'], [1, 'Light'], [2, 'Normal'], [3, 'Heavy']], 1, 'How many cars drive at Starbase. Parked cars and the roadblock during a launch are always there.'],
    ['Effects'],
    ['smoke', 'Smoke and steam', [[0, 'Low'], [1, 'Medium'], [2, 'High']], 2, 'How many clouds of smoke and steam there are.'],
    ['plasma', 'Re-entry plasma', [[0, 'Low'], [1, 'Medium'], [2, 'High']], 2, 'How sharp the glow round the ship is.'],
    ['liq', 'Propellant in the tanks', [[0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Ultra']], 2, 'How finely the liquid moves. Only counts while you look into a tank.'],
    ['wall', 'Camera window: frame rate limit', [[10, '10 FPS'], [15, '15 FPS'], [30, '30 FPS'], [60, '60 FPS']], 2, ''], ['wallr', 'Camera window: resolution limit', [[180, '180p'], [270, '270p'], [360, '360p'], [540, '540p'], [720, '720p']], 1, '']];
  for (const [k, n, o, cost, tip] of GROWS) { if (!n) { const h = document.createElement('h4'); h.textContent = k; { const q = document.createElement('i'); q.textContent = 'Speed cost'; h.append(q); } $('gfx').append(h); continue; } const s = gSel[k] = row(n, o, v => { G[k] = +v; }), l = s.parentNode; if (tip) l.title = tip; if (cost && l.parentNode === $('gfx')) { const i = document.createElement('i'); i.className = 'cost'; i.textContent = ['', 'light', 'moderate', 'heavy'][cost]; i.dataset.c = cost; i.title = 'How much this setting slows the picture down'; s.before(i); } } }
// what the performance display shows, one button to tick for each
for (const [k, name, tip, own] of SHOWS) { if (own && !LOCAL) continue; const b = document.createElement('button'), has = () => S.osdx.split(' ').includes(k), mark = () => b.setAttribute('aria-pressed', has()); b.textContent = name; b.title = tip; b.onclick = () => { S.osdx = SHOWS.map(s => s[0]).filter(i => i === k ? !has() : S.osdx.split(' ').includes(i)).join(' '); save(); mark(); }; mark(); $('osdI').append(b); }
$('gRe').onclick = () => location.reload();
const BG = { night: 'radial-gradient(circle at 50% 42%,#33415a,#10151f 75%)', green: '#00ff00', magenta: '#ff00ff', clear: 'transparent' };
