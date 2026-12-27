// How fast the simulator runs: measures it, writes it under the graphics settings and, when switched on, on a thin line along the top.
// A web page may not read temperatures or how busy the whole graphics card or processor is. What it can measure is how long each works on one picture.
// Started from the own PC (server.mjs) there is more: the server asks Windows and the driver of an NVIDIA card (/pc)
const LOAD = { nominal: 'light load', fair: 'some load', serious: 'heavy load', critical: 'overloaded' }, SPAN = 1000, GAP = 3000 /* a longer pause was the PC asleep or the page loading, not a slow picture */;
const MB = b => b < 2 ** 30 ? Math.round(b / 2 ** 20) + ' MB' : (b / 2 ** 30).toFixed(1) + ' GB';

// gl: the drawing context. note: the line of text in the settings, asked for by noteOn(). on(): is the display wanted. local: is there a server on this PC. limit(): most pictures a second, 0 = as many as the screen shows
export function createOsd({ gl, note, noteOn, on, local, limit }) {
  const X = gl.getExtension('EXT_disjoint_timer_query_webgl2'), last = [], gaps = []; let q = null, open = false, n = 0, t0 = 0, prev = 0, start = 0, cpu = 0, worst = 0, gpu = 0, was = false, away = false; document.addEventListener('visibilitychange', () => { away = true; });      // the pause of a hidden page doesn't count
  let el = null, cells = null, ctx = null, W = 0, H = 0, dot = 1, press = '', watch = null, pc = null, asked = 0, noPc = !local;
  function build() {
    el = document.createElement('div'); el.id = 'osd'; el.setAttribute('aria-hidden', 'true'); const c = document.createElement('canvas'); el.append(c); cells = {};
    for (const k of ['fps', 'slow', 'gpu', 'cpu', 'ram']) { const s = document.createElement('span'), b = document.createElement('b'), i = document.createElement('i'); s.append(k === 'gpu' || k === 'cpu' ? k.toUpperCase() + ' ' : k === 'ram' ? 'Memory ' : k === 'slow' ? 'Slowest frame ' : '', b, i); if (k === 'slow') s.className = 'more'; el.append(s); cells[k] = [s, b, i]; }
    document.body.append(el); dot = Math.min(devicePixelRatio || 1, 2); W = 90; H = 16; c.width = W * dot; c.height = H * dot; ctx = c.getContext('2d');
  }
  const put = (k, main, more = '') => { const [s, b, i] = cells[k]; s.hidden = !main; if (b.textContent !== main) b.textContent = main; if (i.textContent !== more) i.textContent = more; };
  function flip(v) {
    was = v; if (v && !el) build(); document.documentElement.classList.toggle('osd', v); if (!el) return; el.hidden = !v; gaps.length = 0; press = ''; pc = null;
    if (v) { put('fps', '…'); for (const k of ['slow', 'gpu', 'cpu', 'ram']) put(k, ''); }
    watch?.disconnect(); watch = null; if (v && window.PressureObserver) try { const w = watch = new PressureObserver(l => { if (watch === w) press = LOAD[l.at(-1).state] || ''; }); w.observe('cpu', { sampleInterval: 2000 }).catch(() => {}); } catch {}
  }
  const ask = now => { if (noPc || now - asked < 1900) return; asked = now; fetch('pc').then(r => r.ok ? r.json() : Promise.reject()).then(d => { if (was) pc = d; }, () => { noPc = true; pc = null; }); };
  // one bar for each picture, as high as the time it took; the line is the time it may take
  function graph() { const want = 1000 / (limit() || 60), k = H / (want * 3); ctx.setTransform(dot, 0, 0, dot, 0, 0); ctx.clearRect(0, 0, W, H); gaps.forEach((g, i) => { ctx.fillStyle = g > want * 1.6 ? '#ffb45e' : '#ffffffb0'; const h = Math.max(1, Math.min(H, g * k)); ctx.fillRect(W - (gaps.length - i) * 2, H - h, 1.5, h); }); ctx.fillStyle = '#ffffff50'; ctx.fillRect(0, H - want * k, W, .5); }
  function show(now, f) {
    const each = cpu / n, part = v => 'about ' + Math.max(1, Math.min(100, Math.round(v * f / 10))) + '%';
    if (noteOn()) note.textContent = Math.round(f) + ' FPS' + (gpu ? ', ' + gpu.toFixed(1) + ' ms per frame, ' + part(gpu) + ' GPU' : '');
    if (!was) return; ask(now); const heap = performance.memory?.usedJSHeapSize, g = pc?.gpu;
    put('fps', Math.round(f) + ' FPS'); put('slow', Math.round(worst) + ' ms');
    put('gpu', g ? g.load + '%' : gpu ? gpu.toFixed(1) + ' ms' : X ? '…' : '–', g ? `, ${g.temp} °C` + (gpu ? `, ${gpu.toFixed(1)} ms per frame` : '') + `, ${MB(g.used)} of ${MB(g.all)}` : gpu ? ` per frame, ${part(gpu)} busy with this` : X ? '' : ' (this browser does not tell)');
    put('cpu', pc ? pc.cpu + '%' : each.toFixed(1) + ' ms', pc ? `, ${each.toFixed(1)} ms per frame` : ` per frame, ${part(each)} of one core` + (press ? `. Whole CPU: ${press}` : ''));
    put('ram', pc ? MB(pc.used) : heap ? MB(heap) : '', pc ? ' of ' + MB(pc.all) : ' used by the program');
  }
  return {
    begin() { start = performance.now(); if (!!on() !== was) flip(!!on()); if (!X || q || !was && !noteOn()) return; q = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, q); open = true; },
    end(now) {
      if (open) { gl.endQuery(X.TIME_ELAPSED_EXT); open = false; }
      else if (q && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(X.GPU_DISJOINT_EXT)) { last.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); if (last.length > 30) last.shift(); gpu = [...last].sort((a, b) => a - b)[last.length >> 3]; /* a slow one was mostly waiting behind another program, so the quick ones tell what the picture itself costs */ } gl.deleteQuery(q); q = null; }
      const gap = now - prev; prev = now; if (!was && !noteOn() || away || gap > GAP) { away = false; n = cpu = worst = 0; t0 = now; if (!was && !noteOn()) { gpu = 0; last.length = 0; } return; }
      n++; cpu += performance.now() - start; worst = Math.max(worst, gap); if (was) { gaps.push(gap); if (gaps.length > W / 2) gaps.shift(); graph(); }
      if (now - t0 < SPAN) return; show(now, n * 1000 / (now - t0)); n = cpu = worst = 0; t0 = now;
    }
  };
}
