// Serves only the app files, only to this computer, and passes the clean picture from the control tab on to the OBS page.
import http from 'node:http'; import { readFileSync } from 'node:fs'; import { readFile } from 'node:fs/promises'; import { createHash } from 'node:crypto';
// STARSHIP_PORT: another port for testing
const PORT = +process.env.STARSHIP_PORT || 8417, js = n => [n, 'text/javascript'], files = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/obs': ['obs.html', 'text/html'], '/wall': ['wall.html', 'text/html'], '/keys': ['keys.html', 'text/html'] };
for (const n of ['app', 'world', 'earth', 'clouds', 'tornado', 'orbit', 'flight', 'map', 'site', 'waterworks', 'oldpad', 'engines', 'fx', 'wind', 'raptor', 'overlay', 'solid', 'tongue', 'fun', 'birds', 'output', 'worker', 'booster', 'spmt', 'starbase', 'roll', 'ram', 'cars', 'garden', 'land', 'grain', 'starbase-data', 'mural', 'sound', 'crackle', 'nature', 'relief', 'fluid', 'gpufluid', 'tankview', 'inside', 'innerview', 'satcam', 'starlink', 'pack', 'wreck', 'rcs', 'jets', 'landing', 'maplod', 'flaps', 'rendezvous', 'refuel', 'tanker', 'filmland', 'homecoming', 'hotkeys', 'gate', 'awards', 'shock', 'surface', 'water', 'stars', 'tips', 'welcome', 'visit', 'worlds', 'picture']) files[`/${n}.js`] = js(n + '.js'); for (const n of ['boost', 'land', 'ship', 'vent', 'wind', 'water', 'start3', 'start2', 'one3', 'stop', 'boom', 'blast', 'clank', 'purge', 'thunder0', 'thunder1', 'thunder2', 'thunder3', 'thunder4']) files[`/snd/${n}.flac`] = [`snd/${n}.flac`, 'audio/flac']; for (const n of ['mission', 'booster', 'hand', 'xray', 'orbit']) files[`/welcome/${n}.jpg`] = [`welcome/${n}.jpg`, 'image/jpeg']; files['/funfacts.json'] = ['funfacts.json', 'application/json']; files['/visit.json'] = ['visit.json', 'application/json']; files['/stars.json'] = ['stars.json', 'application/json']; files['/milkyway.webp'] = ['milkyway.webp', 'image/webp']; for (const n of ['moon', 'mars', 'mercury', 'venus', 'jupiter', 'neptune']) files[`/${n}.webp`] = [`${n}.webp`, 'image/webp']; files['/grackle.glb'] = ['grackle.glb', 'model/gltf-binary'];
for (const [, n] of readFileSync(new URL('app.js', import.meta.url), 'utf8').matchAll(/'\.\/(app\/\w+\.js)'/g)) files['/' + n] = js(n);      // the parts of the simulator, as listed in app.js
for (const n of ['phone', 'touch']) files[`/${n}.js`] = js(n + '.js'); files['/touch.css'] = ['touch.css', 'text/css'];      // the layout for phones
// 3D, face tracking and physics code, kept with the app so it also starts without internet
for (const [n, t] of [['three/build/three.module.js'], ...['environments/RoomEnvironment', 'loaders/GLTFLoader', 'utils/BufferGeometryUtils', 'utils/SkeletonUtils'].map(n => [`three/jsm/${n}.js`]), ['rapier/rapier.es.js'], ['mediapipe/vision_bundle.mjs'], ['mediapipe/wasm/vision_wasm_internal.js'], ['mediapipe/wasm/vision_wasm_internal.wasm', 'application/wasm'], ['mediapipe/face_landmarker.task', 'application/octet-stream']]) files['/lib/' + n] = ['lib/' + n, t || 'text/javascript'];
files['/cars.bin'] = ['cars.bin', 'application/octet-stream']; files['/land.bin'] = ['land.bin', 'application/octet-stream'];      // what lies where, for land.js
const HOSTS = ['localhost:' + PORT, '127.0.0.1:' + PORT];
const server = http.createServer(async (q, r) => {
  const f = HOSTS.includes(q.headers.host) && files[q.url.split('?')[0]]; if (!f) return r.writeHead(404).end();
  try { const b = await readFile(new URL(f[0], import.meta.url)); r.writeHead(200, { 'content-type': f[1] + (f[1].startsWith('text/') ? '; charset=utf-8' : ''), 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'" }).end(b); } catch { r.writeHead(500).end('Could not read ' + f[0]); }
});
// A very small WebSocket relay: whatever the control tab ("src") sends goes to every OBS page ("obs") and the other way round. Only pages of this app may connect.
const peers = { src: new Set(), obs: new Set() }, MAX = 32e6; let ids = 0;
const frame = (op, b) => { const n = b.length, h = Buffer.alloc(n < 126 ? 2 : n < 65536 ? 4 : 10); h[0] = 0x80 | op; if (n < 126) h[1] = n; else if (n < 65536) { h[1] = 126; h.writeUInt16BE(n, 2); } else { h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); } return [h, b]; };
const send = (s, op, b) => { if (s.destroyed) return; const [h, d] = frame(op, b); s.cork(); s.write(h); s.write(d); s.uncork(); };
const text = o => Buffer.from(JSON.stringify(o));
server.on('upgrade', (q, s) => {
  s.on('error', () => s.destroy());
  const role = q.url === '/link?src' ? 'src' : q.url === '/link?obs' ? 'obs' : '', key = q.headers['sec-websocket-key'];
  if (!role || !key || !HOSTS.includes(q.headers.host) || !HOSTS.some(h => q.headers.origin === 'http://' + h)) return s.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n', () => s.destroy());
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); s.setNoDelay(true); s.setTimeout(0);
  if (role === 'src') for (const o of peers.src) { peers.src.delete(o); send(o, 1, text({ replaced: 1 })); setTimeout(() => o.destroy(), 1000); }                // the newest control tab wins
  const mine = peers[role], other = peers[role === 'src' ? 'obs' : 'src']; s.id = ++ids; mine.add(s); const count = () => { for (const o of peers.src) send(o, 1, text({ viewers: peers.obs.size, ids: [...peers.obs].map(o => o.id) })); }; count(); if (role === 'src') for (const o of peers.obs) send(o, 1, text({ src: 1 }));
  let got = [], size = 0, need = 2, parts = [], total = 0, op = 0; const gone = () => { if (mine.delete(s)) { count(); if (role === 'src') for (const o of peers.obs) send(o, 1, text({ gone: 1 })); } s.destroy(); };
  s.on('data', d => { got.push(d); size += d.length; while (size >= need) {
    let b = got.length > 1 ? Buffer.concat(got) : got[0]; got = [b]; if (size < 2) { need = 2; return; } let n = b[1] & 127, o = 2; if (n === 126) { if (size < 4) { need = 4; return; } n = b.readUInt16BE(2); o = 4; } else if (n === 127) { if (size < 10) { need = 10; return; } n = Number(b.readBigUInt64BE(2)); o = 10; }
    if (!(b[1] & 128) || n + total > MAX) return gone(); const end = o + 4 + n; if (size < end) { need = end; return; } const m = b.subarray(o, o + 4), p = Buffer.from(b.subarray(o + 4, end)); for (let i = 0; i < n; i++) p[i] ^= m[i & 3];
    const code = b[0] & 15, fin = b[0] & 128; got = size > end ? [b.subarray(end)] : []; size -= end; need = 2;
    if (code === 8) return gone(); if (code === 9) { send(s, 10, p); continue; } if (code === 10) continue; if (code) op = code; parts.push(p); total += n; if (!fin) continue;
    let all = parts.length > 1 ? Buffer.concat(parts) : parts[0]; parts = []; total = 0;
    if (op === 1) { if (role === 'obs') try { all = text({ ...JSON.parse(all), id: s.id }); } catch { continue; } for (const o2 of other) send(o2, 1, all); continue; }
    // a viewer that can't keep up misses pictures instead of falling behind, and starts again at the next picture that doesn't build on an earlier one
    for (const o2 of other) { if (o2.writableLength > 8e6) o2.wait = true; else if (o2.wait && all[10] === 1) o2.wait = false; if (!o2.wait) send(o2, op, all); else if (o2.writableLength < 1e6 && Date.now() - (o2.asked || 0) > 500) { o2.asked = Date.now(); send(s, 1, text({ key: 1 })); } }
  } }); s.on('close', gone); s.on('error', gone); s.on('end', gone);
});
const ready = new Promise((ok, no) => { server.on('error', no); server.listen(PORT, '127.0.0.1', () => ok('http://localhost:' + PORT)); });
ready.then(u => console.log('Starship Simulator: ' + u + '\nFor OBS:      ' + u + '/obs'), e => { console.log(e.code === 'EADDRINUSE' ? 'Starship Simulator is already running: http://localhost:' + PORT : e.message); process.exit(1); });
