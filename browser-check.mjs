// Opens the page in a real browser without a window and fails if it doesn't start cleanly: node browser-check.mjs
// Needs Playwright (docs/testing.md). With an address it looks at that page instead of the files here, with the word phone at the layout for phones.
import path from 'node:path'; import { readFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), START = 900e3, FRAMES = 3;

// The files here, answered as GitHub Pages would: from another address than localhost, in a subfolder, and upper and lower case count. server.mjs is no stand-in: it hands out a fixed list from the root, and on localhost the page looks for OBS
const PAGE = 'https://starship.test/starship-simulator/', TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', wasm: 'application/wasm', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', flac: 'audio/flac', glb: 'model/gltf-binary' };
const phone = process.argv[2] === 'phone', url = !phone && process.argv[2] || PAGE, own = new URL(url).origin, mine = u => !/^https?:/.test(u) || u.startsWith(own + '/');
const local = async r => {
  const u = decodeURIComponent(r.request().url().split(/[?#]/)[0]), f = path.join(here, u.slice(PAGE.length) || 'index.html');
  try { if (!u.startsWith(PAGE) || !f.startsWith(here + path.sep)) throw 0; await r.fulfill({ body: await readFile(f), contentType: TYPES[path.extname(f).slice(1)] || 'application/octet-stream' }); } catch { await r.fulfill({ status: 404 }).catch(() => {}); }
};

const errors = new Set(), t0 = Date.now(), secs = () => Math.round((Date.now() - t0) / 1000) + ' s';
// WebGL2 is worked out by the processor (SwiftShader), so no graphics card is needed
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: phone ? { width: 206, height: 440 } : { width: 320, height: 180 } });
  // while the page is still building, a picture every 2 s is enough: without a graphics card the pictures take most of the time
  await page.addInitScript(() => { const next = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => window.ship?.warmed ? next(f) : setTimeout(() => next(f), 2000); });
  // the map servers are left out: whether they answer says nothing about this project
  await page.context().route(/^https?:/, r => !mine(r.request().url()) ? r.abort() : url === PAGE ? local(r) : r.continue());
  page.on('pageerror', e => errors.add('Uncaught: ' + (e.stack || e.message)));
  // 'Preparing stopped' is the one warning that hides an error: app.js catches what goes wrong while it builds the scene
  page.on('console', m => { const at = m.location().url || ''; if ((m.type() === 'error' || m.text().startsWith('Preparing stopped')) && mine(at)) errors.add(`Console: ${m.text()} (${at.replace(url, '')})`); });
  page.on('response', r => { if (mine(r.url()) && r.status() >= 400) errors.add(`${r.status()}: ${r.url().replace(url, '')}`); });
  page.on('crash', () => errors.add('The page crashed'));
  await page.goto(url + (phone ? '?phone' : ''), { waitUntil: 'load', timeout: START });
  console.log('loaded   ' + secs());
  // running = app.js got to its end, everything was built, and pictures are being drawn
  const running = page.waitForFunction(n => window.ship?.warmed && window.ship.frames >= n && (!document.documentElement.classList.contains('phone') || document.getElementById('touch')), FRAMES, { timeout: START, polling: 500 }).then(() => console.log('running  ' + secs()), e => { if (!errors.size) errors.add('The simulator did not start: ' + e.message.split('\n')[0]); });
  const failed = (async () => { while (!errors.size && !page.isClosed()) await new Promise(ok => setTimeout(ok, 500)); })();
  await Promise.race([running, failed]); await new Promise(ok => setTimeout(ok, 2000));       // a moment more, for errors that come in a row
  if (!errors.size) console.log('drawing with ' + await page.evaluate(() => { const gl = window.ship.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); }));
} finally { await browser.close(); }
for (const e of errors) console.log('FAIL  ' + e);
console.log(errors.size ? errors.size + ' problem(s).' : 'The page starts without errors.'); process.exit(errors.size ? 1 : 0);
