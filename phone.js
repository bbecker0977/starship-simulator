// Is this a phone or a tablet? There the page gets the layout of touch.css and touch.js and pictures small enough for the memory it has. ?phone in the address switches that on anywhere, ?desktop switches it off.
// Asked is what the main way of pointing is, so a laptop with a touch screen keeps the desktop layout
const q = new URLSearchParams(globalThis.location?.search);
export const PHONE = q.has('phone') || !q.has('desktop') && !!globalThis.matchMedia /* test.mjs has no window */ && (matchMedia('(hover: none) and (pointer: coarse)').matches || !!navigator.userAgentData?.mobile);
if (PHONE) { document.documentElement.classList.add('phone'); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('touch.css', import.meta.url); document.head.append(l);
  const meta = (name, content) => { let m = document.querySelector(`meta[name=${name}]`); if (!m) { m = document.createElement('meta'); m.name = name; document.head.append(m); } m.content = content; };      // the picture reaches under the notch, and a page put on the home screen opens without the browser's bars
  meta('viewport', 'width=device-width, initial-scale=1, minimum-scale=1, viewport-fit=cover'); meta('mobile-web-app-capable', 'yes'); meta('apple-mobile-web-app-capable', 'yes'); meta('apple-mobile-web-app-status-bar-style', 'black-translucent'); }
// Flat pictures (2D canvases) stay with the processor on a phone. On the graphics card, where Chrome puts them by itself, the small ones painted again and again (the attitude ball) brought Android's graphics to a stop in flights by hand
if (PHONE && globalThis.HTMLCanvasElement) { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, o) { return get.call(this, type, type === '2d' ? { willReadFrequently: true, ...o } : o); }; }
// A large painted picture gets half as many dots each way. A phone's graphics card reads neither of the squeezed formats a PC uses (pack.js, DXT in earth.js), so there every dot costs its full four bytes
export const dots = n => PHONE ? n >> 1 : n;
// Where the small extra picture may start, in dots of the screen. touch.js measures it, app/sidepicture.js draws there
export const SIDE = { top: 130, wide: false, a: 0, b: 1 };      // a, b: between which parts of the height the picture is free of cards on an upright phone. app/cameras.js puts what it shows there (FRAMED)
// The satellite pictures the same: none larger than about 2048 x 1536 dots. The launch site and the coast round it, which are looked at from nearby, keep more than the wide ones
export const thrift = o => {
  if (!PHONE) return o; const soft = o.px === 256; if (o.url) { const k = /USGSImageryOnly/.test(o.url) ? 2 : 4, less = n => Math.round(n / k); return { ...o, url: o.url.replace(/(WIDTH|HEIGHT)=(\d+)/g, (_, a, n) => a + '=' + less(n)).replace(/size=(\d+),(\d+)/, (_, a, b) => `size=${less(a)},${less(b)}`) }; }
  let { px, rows } = o; const n = rows.length * rows[0].length, near = /NAIP/.test(rows[0][0] || ''); while (px > 64 && n * px * px > (near ? 4.3e6 : 3.5e6)) px >>= 1; if (near) rows = rows.map(r => r.map(u => u.replace(/size=\d+,\d+/, `size=${px},${px}`))); return { ...o, px, rows, soft };
};
