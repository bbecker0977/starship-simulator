// How fast the simulator runs: measures it, writes it under the graphics settings and, when switched on, on a thin line along the top.
// A web page may not read temperatures or how busy the whole graphics card or processor is. What it can measure is how long each works on one picture.
// Started from the own PC (server.mjs) there is more: the server asks Windows and the driver of an NVIDIA card (/pc)
const SPAN = 1000, LOW = 1e4 /* how far back the 1% low looks: a drop is gone from it 10 seconds later */, GAP = 3000 /* a longer pause was the PC asleep or the page loading, not a slow picture */;
const MB = b => b < 2 ** 30 ? Math.round(b / 2 ** 20) + ' MB' : (b / 2 ** 30).toFixed(1) + ' GB';
// What can be shown: id, name in the settings, what it is, 1 = only with the local server. S.osdx holds the ids that are ticked
export const SHOWS = [['graph', 'Graph', 'One bar for each frame, as high as the time it took. Orange ones came too late'], ['fps', 'FPS', 'Frames per second'], ['low', '1% low', 'How low the frame rate drops: the average of the slowest 1% of frames in the last 10 seconds'], ['ms', 'Frame time', 'Time from one frame to the next, on average'], ['max', 'Slowest', 'The longest frame of the last second: stutters show here'],
  ['gpu', 'GPU', 'On the web page: how busy the simulator keeps the graphics card. Started from the PC: its whole load'], ['temp', 'GPU temp', 'Temperature of the graphics card. NVIDIA cards only', 1], ['vram', 'VRAM', 'Memory in use on the graphics card. NVIDIA cards only', 1], ['cpu', 'CPU', 'On the web page: how busy the simulator keeps one core. Started from the PC: the load of the whole processor'], ['ram', 'RAM', 'On the web page: what the program uses. Started from the PC: all that is in use']];
// gl: the drawing context. note: the line of text in the settings, asked for by noteOn(). on(): is the display wanted. shows(): the ids of what it shows. local: is there a server on this PC. limit(): most pictures a second, 0 = as many as the screen shows
export function createOsd({ gl, note, noteOn, on, shows, local, limit }) {
  const X = gl.getExtension('EXT_disjoint_timer_query_webgl2'), last = [], gaps = [], recent = []; let sum = 0; let q = null, open = false, n = 0, t0 = 0, prev = 0, start = 0, cpu = 0, worst = 0, gpu = 0, was = false, away = false; document.addEventListener('visibilitychange', () => { away = true; });      // the pause of a hidden page doesn't count
  let el = null, cells = null, ctx = null, W = 0, H = 0, dot = 1, pc = null, asked = 0, noPc = !local;
  function build() {
    el = document.createElement('div'); el.id = 'osd'; el.setAttribute('aria-hidden', 'true'); const c = document.createElement('canvas'); el.append(c); cells = {};
    for (const [k, tag] of [['fps', ''], ['low', '1% low'], ['gpu', 'GPU'], ['vram', 'VRAM'], ['cpu', 'CPU'], ['ram', 'RAM']]) { const e = document.createElement('span'), b = document.createElement('b'); e.append(tag && tag + ' ', b); el.append(e); cells[k] = [e, b]; }
    document.body.append(el); dot = Math.min(devicePixelRatio || 1, 2); W = 90; H = 16; c.width = W * dot; c.height = H * dot; ctx = c.getContext('2d');
  }
  const put = (k, ...t) => { const [e, b] = cells[k], l = t.filter(Boolean).join('  '); e.hidden = !l; if (b.textContent !== l) b.textContent = l; };
  function flip(v) {
    was = v; if (v && !el) build(); document.documentElement.classList.toggle('osd', v); if (!el) return; el.hidden = !v; gaps.length = recent.length = sum = 0; pc = null; if (v) for (const k in cells) put(k);
  }
  const ask = now => { if (noPc || now - asked < 1900) return; asked = now; fetch('pc').then(r => r.ok ? r.json() : Promise.reject()).then(d => { if (was) pc = d; }, () => { noPc = true; pc = null; }); };
  // one bar for each picture, as high as the time it took; the line is the time it may take
  function graph() { const want = 1000 / (limit() || 60), k = H / (want * 3); ctx.setTransform(dot, 0, 0, dot, 0, 0); ctx.clearRect(0, 0, W, H); gaps.forEach((g, i) => { ctx.fillStyle = g > want * 1.6 ? '#ffb45e' : '#ffffffb0'; const h = Math.max(1, Math.min(H, g * k)); ctx.fillRect(W - (gaps.length - i) * 2, H - h, 1.5, h); }); ctx.fillStyle = '#ffffff50'; ctx.fillRect(0, H - want * k, W, .5); }
  function show(now, f) {
    const part = v => Math.max(1, Math.min(100, Math.round(v * f / 10))) + '%', ms = v => v.toFixed(1) + ' ms';
    if (noteOn()) note.textContent = Math.round(f) + ' FPS' + (gpu ? ', ' + ms(gpu) + ' per frame, about ' + part(gpu) + ' GPU' : '');
    if (!was) return; ask(now); const has = shows().split(' '), heap = performance.memory?.usedJSHeapSize, g = pc?.gpu, on = (k, v) => has.includes(k) && v; ctx.canvas.hidden = !has.includes('graph');
    put('fps', on('fps', Math.round(f) + ' FPS'), on('ms', ms(1000 / f)), on('max', 'max ' + ms(worst)));
    { const l = has.includes('low') ? [...recent].sort((a, b) => b - a).slice(0, Math.ceil(recent.length / 100)) : []; put('low', l.length && Math.round(1000 * l.length / l.reduce((a, b) => a + b)) + ''); }
    put('gpu', on('gpu', g ? g.load + '%' : gpu ? part(gpu) : '–'), on('temp', g && g.temp + ' °C')); put('vram', on('vram', g && MB(g.used)));
    put('cpu', on('cpu', pc ? pc.cpu + '%' : part(cpu / n))); put('ram', on('ram', pc ? MB(pc.used) : heap ? MB(heap) : '–'));
  }
  return {
    begin() { start = performance.now(); if (!!on() !== was) flip(!!on()); if (!X || q || !was && !noteOn()) return; q = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, q); open = true; },
    end(now) {
      if (open) { gl.endQuery(X.TIME_ELAPSED_EXT); open = false; }
      else if (q && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(X.GPU_DISJOINT_EXT)) { last.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); if (last.length > 30) last.shift(); gpu = [...last].sort((a, b) => a - b)[last.length >> 3]; /* a slow one was mostly waiting behind another program, so the quick ones tell what the picture itself costs */ } gl.deleteQuery(q); q = null; }
      const gap = now - prev; prev = now; if (!was && !noteOn() || away || gap > GAP) { away = false; n = cpu = worst = 0; t0 = now; if (!was && !noteOn()) { gpu = 0; last.length = 0; } return; }
      n++; cpu += performance.now() - start; worst = Math.max(worst, gap); if (was) { gaps.push(gap); if (gaps.length > W / 2) gaps.shift(); graph(); recent.push(gap); sum += gap; while (sum > LOW && recent.length > 1) sum -= recent.shift(); }
      if (now - t0 < SPAN) return; show(now, n * 1000 / (now - t0)); n = cpu = worst = 0; t0 = now;
    }
  };
}
