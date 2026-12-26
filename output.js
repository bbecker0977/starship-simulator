// The clean picture for OBS. While an OBS page is watching, every drawn frame is packed into one video picture (colour, below it the transparency when the scene has any, below that the two round webcast instruments),
// compressed by the graphics card and sent through the local server together with what the webcast graphics need. The OBS page unpacks it and draws the webcast graphics itself, so nothing of the controls can ever get in.
export const STRIP = 208, LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export function createOutput({ changed, error }) {
  let ws = null, viewers = 0, ready = null, H = 1080, enc = null, conf = '', codec = '', wantKey = true, sinceKey = 0, stopped = false, last = 0, tmp = null, tx = null, out = null, ox = null, cs = null; const O = {};
  const hellos = new Map(), bad = new Set(); let turn = 0; const W = () => Math.round(H * 16 / 9 / 2) * 2, metas = new Map(), say = o => ws?.readyState === 1 && ws.send(JSON.stringify(o));
  const CODECS = ['avc1.640034', 'avc1.4d0034', 'vp09.00.51.08', 'vp8'];
  const config = (c, w, h) => ({ codec: c, width: w, height: h, bitrate: Math.round(w * h * 15), framerate: 60, latencyMode: 'realtime', ...(c.startsWith('avc') ? { avc: { format: 'annexb' } } : {}) });
  // several OBS pages can watch at once: the largest wanted size and a format all of them understand
  function settle() { const all = [...hellos.values()]; if (!all.length) return; H = Math.max(...all.map(m => m.h)); choose(CODECS.filter(c => !bad.has(c) && all.every(m => m.codecs.includes(c)))); }
  async function choose(list) { const my = ++turn; ready = null; for (const c of CODECS) if (list.includes(c)) for (const hw of ['prefer-hardware', 'no-preference']) { const k = { ...config(c, W(), H * 2 + STRIP), hardwareAcceleration: hw }; try { if ((await VideoEncoder.isConfigSupported(k)).supported) { if (my !== turn) return; codec = c; conf = ''; ready = hw; wantKey = true; changed(O); return; } } catch {} } if (my === turn) error('This browser can\'t compress video for OBS. Chrome or Edge can.'); }
  function close() { ready = null; conf = ''; if (enc && enc.state !== 'closed') enc.close(); enc = null; metas.clear(); }
  function link() {
    if (stopped) return; let s; try { s = ws = new WebSocket(`ws://${location.host}/link?src`); } catch { return; } ws.binaryType = 'arraybuffer';
    ws.onmessage = e => { if (ws !== s) return; const m = JSON.parse(e.data); if (m.replaced) { stopped = true; viewers = 0; close(); changed(O); error('Another tab of this page has taken over the OBS picture.'); return; }
      if (m.viewers != null) { viewers = m.viewers; let left = false; for (const i of hellos.keys()) if (!m.ids.includes(i)) { hellos.delete(i); left = true; } if (!viewers) { turn++; close(); } else if (left) settle(); changed(O); } if (m.hello) { hellos.set(m.id, { h: Math.min(2160, Math.max(480, Math.round((+m.h || 1080) / 2) * 2)), codecs: m.codecs || [] }); if (typeof VideoEncoder === 'undefined') error('This browser can\'t compress video for OBS. Chrome or Edge can.'); else settle(); } if (m.key) wantKey = true; };
    ws.onclose = () => { if (ws !== s) return; viewers = 0; hellos.clear(); turn++; close(); changed(O); if (!stopped) setTimeout(link, 3000); };
  }
  if (LOCAL) link();
  addEventListener('focus', () => { if (stopped) { stopped = false; error('This tab feeds OBS again.'); link(); } });          // two tabs open: the one last used feeds OBS
  return Object.defineProperties(O, Object.getOwnPropertyDescriptors({
    get live() { return viewers > 0 && !!ready; }, get size() { return [W(), H]; },
    // canvas = the finished picture, straight after it was drawn. state = small plain object that travels with it
    push(canvas, alpha, pics, state) {
      const now = performance.now(); if (!this.live || now - last < 12 || ws.bufferedAmount > 6e6 || enc?.encodeQueueSize > 3) return; last = now;
      const w = W(), h = H * (alpha ? 2 : 1) + STRIP, k = codec + w + 'x' + h + ready;
      if (!out || out.width !== w || out.height !== h) { out = new OffscreenCanvas(w, h); ox = out.getContext('2d', { alpha: false, desynchronized: true }); }
      ox.fillStyle = '#000'; ox.fillRect(0, 0, w, h); ox.drawImage(canvas, 0, 0, w, H);
      if (alpha) { if (!tmp || tmp.width !== w || tmp.height !== H) { tmp = new OffscreenCanvas(w, H); tx = tmp.getContext('2d'); } tx.globalCompositeOperation = 'copy'; tx.fillStyle = '#fff'; tx.fillRect(0, 0, w, H); tx.globalCompositeOperation = 'destination-in'; tx.drawImage(canvas, 0, 0, w, H); ox.drawImage(tmp, 0, H); }
      if (pics) { ox.fillStyle = '#0b1017'; ox.fillRect(0, h - STRIP, STRIP * 2, STRIP); pics.forEach((p, i) => p && ox.drawImage(p, i * STRIP + 4, h - STRIP + 4, 200, 200)); }
      if (!enc || enc.state === 'closed') { conf = ''; const mine = enc = new VideoEncoder({ error: e => { if (enc === mine) { enc = null; conf = ''; if (ready === 'prefer-hardware') ready = 'no-preference'; else { bad.add(codec); console.warn('Sending to OBS failed:', e.message); settle(); } } }, output: (c, md) => { if (md?.decoderConfig) { const q = md.decoderConfig.colorSpace; cs = q?.matrix ? { primaries: q.primaries, transfer: q.transfer, matrix: q.matrix, fullRange: q.fullRange } : null; } const m = metas.get(c.timestamp) || {}; if (cs && c.type === 'key') m.cs = cs; for (const t of metas.keys()) if (t <= c.timestamp) metas.delete(t); if (ws?.readyState !== 1) return; const j = new TextEncoder().encode(JSON.stringify(m)), b = new Uint8Array(12 + j.length + c.byteLength), v = new DataView(b.buffer); v.setFloat64(0, c.timestamp); v.setUint16(8, j.length); b[10] = c.type === 'key' ? 1 : 0; b.set(j, 12); c.copyTo(b.subarray(12 + j.length)); ws.send(b); } }); }
      if (conf !== k) { enc.configure({ ...config(codec, w, h), hardwareAcceleration: ready }); conf = k; wantKey = true; }
      const key = wantKey || now - sinceKey > 4000, ts = Math.round(now * 1000); if (key) { wantKey = false; sinceKey = now; } metas.set(ts, { ...state, c: codec, w, h: H, a: alpha ? 1 : 0 });
      const f = new VideoFrame(out, { timestamp: ts }); enc.encode(f, { keyFrame: key }); f.close();
    }
  }));
}
