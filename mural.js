// The big picture on the garage at the production site, drawn anew after photos of October 2024: layout, colours and proportions follow the real one, no photo and no artwork is copied.
// Units are metres on the wall, 111 wide and 18 high, y downwards. It has its own chance numbers, so changing it leaves the rest of the site as it is.
export function drawMural(c, w, h) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd(), pick = l => l[Math.floor(rnd() * l.length)], TAU = Math.PI * 2;
  const shape = (col, l) => { c.fillStyle = col; c.beginPath(); l.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
  // ground under a crest line: small steps between the points, as cut with a brush
  const hill = (col, l, k = .16, low = 18) => { const p = []; for (let i = 0; i < l.length - 1; i++) { const [a, b] = l[i], [d, e] = l[i + 1], n = Math.max(1, Math.round((d - a) / .7)); for (let j = 0; j < n; j++) p.push([a + (d - a) * j / n, b + (e - b) * j / n + (j ? rr(-k, k) : 0)]); } const z = l[l.length - 1]; shape(col, [...p, z, [z[0], low], [l[0][0], low]]); };
  const blob = (x, y, a, b, rgb, o) => { c.save(); c.translate(x, y); c.scale(1, b / a); const g = c.createRadialGradient(0, 0, a * .3, 0, 0, a); g.addColorStop(0, `rgba(${rgb},${o})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(-a, -a, a * 2, a * 2); c.restore(); };
  const tree = (x, y, r, cols) => { for (let i = 0; i < 70; i++) { const f = rr(0, TAU), d = Math.sqrt(rnd()), v = d * Math.sin(f), big = i < 14 ? 2.1 : 1; c.fillStyle = i < 14 ? cols[0] : v < -.1 ? pick(cols) : cols[i % 3]; c.beginPath(); c.ellipse(x + d * Math.cos(f) * r, y - r * .6 + v * .48 * r, rr(.06, .17) * r * big, rr(.04, .11) * r * big, rr(-.5, .5), 0, TAU); c.fill(); } c.fillStyle = cols[0]; c.fillRect(x - r * .05, y - r * .4, r * .1, r * .75); };
  const streaks = (n, x0, x1, y0, y1, cols) => { for (let i = 0; i < n; i++) { const x = rr(x0, x1), y = rr(y0, y1), a = rr(1, 5), b = rr(.05, .2); c.fillStyle = pick(cols); c.beginPath(); c.moveTo(x - a, y + b * .4); c.quadraticCurveTo(x, y - b, x + a, y - b * .3); c.quadraticCurveTo(x, y + b, x - a, y + b * .4); c.fill(); } };
  c.save(); c.scale(w / 111, h / 18);
  // sky: pale green-beige, warmer above, with washes of violet, peach and blue around the rockets
  { const g = c.createLinearGradient(0, 0, 0, 13); g.addColorStop(0, '#cdb9a0'); g.addColorStop(.45, '#cfc6aa'); g.addColorStop(1, '#d6d3b6'); c.fillStyle = g; c.fillRect(0, 0, 111, 18); }
  for (const [x, y, a, b, rgb, o] of [[84, 6.6, 6, 2.6, '193,150,160', .6], [81, 4, 6, 2, '196,160,160', .4], [91, 5.2, 6, 3.4, '218,166,126', .6], [94, 9.4, 7, 2.2, '176,172,184', .75], [99, 10.6, 6, 1.6, '186,176,186', .6], [106, 3, 9, 5, '208,170,140', .5], [62, 2, 14, 3, '206,180,156', .4]]) blob(x, y, a, b, rgb, o);
  // far mountains, nearer hills, red plain
  hill('#a87672', [[70, 11.4], [75, 10.2], [77.5, 10.4], [80, 10], [82.6, 9.9], [84.5, 10.6], [89, 11.2], [97, 12.2]]);
  hill('#8e5752', [[70, 12.6], [77, 11.2], [80.5, 11.6], [83, 11], [90, 12.2], [96, 12.6]]);
  hill('#7d4238', [[82.5, 12.6], [84.2, 11.6], [87, 11.2], [90, 11.3], [93, 12.1], [96, 12], [99, 11.4], [101.5, 12], [104, 11.8], [107, 11.2], [109, 11], [111, 10.6]]);
  hill('#5e2f33', [[83, 13], [87, 12.2], [92, 12.7], [97, 12.4], [101, 12.8], [104, 12.6]]);
  hill('#9c3a28', [[66, 13.6], [84, 12.8], [92, 13], [98, 12.7], [104, 12.2], [111, 11.4]], .08);
  streaks(60, 82, 111, 12.8, 14.2, ['#b04a30', '#8a3226', '#a94530', '#6d2a26']);
  hill('#762b25', [[46, 17.2], [58, 17], [66, 15.6], [84, 14.6], [90, 14], [94, 14.3], [100, 13.8], [111, 13.4]], .1);
  streaks(110, 66, 111, 14, 17.6, ['#8f3527', '#5a2023', '#6a2624', '#451b22', '#7d2f26']);
  for (const [x, y] of [[108, 15.6], [109.6, 14.9], [110.6, 14.2]]) shape('#b06a50', [[x - 1.6, y + .5], [x, y - .25], [x + 1.2, y - .3], [x + .4, y + .15]]);
  // the long ridge that falls from the right dome to the plain: red crest, deep shadow, a gap with hills behind it
  shape('#2f1f2b', [[58, 8.2], [67.5, 8.3], [75, 10.7], [84, 13.1], [88, 14.1], [86, 14.8], [84, 15.3], [80, 14.6], [77, 14], [76, 13.1], [73, 11.9], [69, 11], [58, 11]]);
  shape('#a5402c', [[56, 6.6], [62, 7], [67.5, 7.8], [71, 8.7], [75, 10.1], [79.5, 11.4], [84, 12.6], [89, 13.7], [92, 14.1], [87.6, 14.2], [83, 13], [75, 10.8], [67.5, 8.7], [58, 7.8]]);
  shape('#c25a3c', [[67.5, 7.8], [71, 8.7], [75, 10.1], [79.5, 11.4], [84, 12.6], [79.5, 11.7], [75, 10.4], [71, 9.05]]);
  hill('#b08a80', [[70, 11.4], [73, 12], [75.4, 13], [76.6, 13.6]], .05, 14); hill('#80504c', [[70, 13], [73, 12.9], [75, 13.3], [77, 13.8]], .08, 14.2);
  // the red bank between the domes, falling into the hollow in which the right one sits
  hill('#9a4330', [[30, 9], [34, 7], [36.4, 5.6], [38.4, 5.1], [41, 7.4], [46, 12.5], [52, 16], [58, 17.4]], .1);
  shape('#6f2b26', [[38.4, 5.4], [40.2, 9.4], [43.5, 13], [48, 16], [54, 17.6], [58, 17.4], [50, 14], [44, 9]]);
  streaks(46, 37, 47, 9.5, 17.6, ['#ad5238', '#87382a', '#b65a3e', '#7a3128']);

  // right dome: storeys with lamps and trees behind a net of glass triangles
  const CX = 55, CY = 16.7, RY = 15.4, side = x => x < 0 ? 20.3 : 17.4, rim = () => { c.beginPath(); c.moveTo(38.6, 7.6); for (let i = 0; i <= 60; i++) { const a = -.94 + i / 60 * (.94 + Math.PI / 2 - .02), x = Math.sin(a); c.lineTo(CX + x * side(x), CY - Math.cos(a) * RY); } c.quadraticCurveTo(64, 17.5, 53, 17); c.bezierCurveTo(46.5, 15.6, 40, 11.6, 38.6, 7.6); c.closePath(); };
  c.save(); rim(); c.clip(); c.fillStyle = 'rgba(214,212,200,.45)'; c.fillRect(36, 0, 40, 18);
  hill('#4e3440', [[37, 6.8], [42, 5], [47, 4.1], [52, 4.2], [58, 5.4], [64, 7.4], [70, 10.2], [73, 12]], .06); hill('#33242f', [[37, 7.6], [43, 6], [49, 5.6], [56, 6.6], [62, 9], [66, 12], [70, 15]], .08); hill('#7c3a34', [[60, 13.6], [66, 14.2], [73, 14]], .05);
  const end = y => 57 + (y - 5.4) * 1.05;
  for (let y = 5.8, k = 0; y < 16; y += .98, k++) { const x1 = Math.min(68.5, end(y)); c.fillStyle = '#251b26'; c.fillRect(38, y + .18, x1 - 38, .34);
    for (let x = 38; x < x1;) { const l = rr(1.6, 6), m = Math.min(l, x1 - x); if (rnd() < .72) { c.fillStyle = pick(['#dfe0e6', '#c9cfdc', '#e6dccb', '#aab4c6']); c.fillRect(x, y, m, rr(.1, .22)); } x += l + rr(.1, 1); }
    for (let i = 0; i < 34; i++) { c.fillStyle = pick(['#4a5a5c', '#5e4a5a', '#3b4a44', '#6d6478', '#58765e', '#7f8a86']); c.fillRect(rr(38, x1 - .6), y + rr(.5, .8), rr(.08, .5), rr(.1, .3)); }
    if (k % 2) for (let i = 0; i < 3; i++) { const x = rr(40, x1 - 3); shape(pick(['#dccbb0', '#d8d0b4', '#cbb9a4']), [[x, y + .1], [x + 1.6, y + .1], [x + 2.3, y - .6], [x + .8, y - .65]]); }
    if (k % 3 !== 1) for (let i = 0; i < 4; i++) tree(rr(40, x1 - 1.5), y + .1, rr(.6, 1.25), ['#1b2a29', '#22382f', '#2f4a3b', '#15201f', '#48624a']); }
  hill('#5f7a56', [[50, 16.2], [58, 15.7], [66, 15.8], [70, 16.3]], .04); for (let i = 0; i < 7; i++) tree(rr(50, 66), 16.2, rr(.9, 1.7), ['#16221f', '#20352b', '#2d4a38', '#111a1a']);
  { const g = c.createLinearGradient(56, 0, 73, 0); g.addColorStop(0, 'rgba(190,150,140,0)'); g.addColorStop(.75, 'rgba(178,130,118,.3)'); g.addColorStop(1, 'rgba(214,190,170,.55)'); c.fillStyle = g; c.fillRect(56, 0, 17, 18); }
  { const N = 7, M = 9, q = (i, j) => { const t = i / N * 1.5, f = ((j + (i % 2) * .5) / M - .5) * Math.PI, x = Math.cos(t) * Math.sin(f); return [CX + x * side(x), CY - (Math.sin(t) * .995 - Math.cos(t) * Math.cos(f) * .09) * RY]; }; c.strokeStyle = 'rgba(34,26,34,.85)'; c.lineWidth = .1; c.beginPath(); for (let i = 0; i < N; i++) for (let j = -1; j <= M; j++) { const a = q(i, j); for (const b of [q(i, j + 1), q(i + 1, i % 2 ? j + 1 : j), q(i + 1, i % 2 ? j : j - 1)]) { c.moveTo(...a); c.lineTo(...b); } } c.stroke(); }
  c.restore(); rim(); c.strokeStyle = 'rgba(70,50,54,.8)'; c.lineWidth = .16; c.stroke(); c.beginPath(); for (let i = 0; i <= 30; i++) { const a = .42 + i / 30 * 1.12; c.lineTo(CX + Math.sin(a) * 17.2, CY - Math.cos(a) * (RY - .2)); } c.strokeStyle = 'rgba(226,208,186,.75)'; c.lineWidth = .28; c.stroke();
  // the road around it
  c.strokeStyle = '#3c2a35'; c.lineWidth = .8; c.beginPath(); c.moveTo(48, 17.2); c.bezierCurveTo(58, 18.2, 70, 17.6, 80, 16); c.stroke(); c.strokeStyle = 'rgba(226,220,214,.8)'; c.lineWidth = .08; c.setLineDash([.6, 1.6]); c.beginPath(); c.moveTo(54, 17.55); c.bezierCurveTo(62, 17.9, 71, 17.3, 79, 16.05); c.stroke(); c.setLineDash([]);

  // left dome, cut off by the end of the wall: two round terraces with bright blue edges, trees on and under them
  const big = () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(28.3, 0); c.bezierCurveTo(33.4, 4.4, 37.6, 10.6, 38.5, 18); c.lineTo(0, 18); c.closePath(); };
  c.save(); big(); c.clip(); { const g = c.createLinearGradient(0, 0, 0, 16); g.addColorStop(0, '#6f9fae'); g.addColorStop(.5, '#94b0b0'); g.addColorStop(1, '#a99a90'); c.fillStyle = g; c.fillRect(0, 0, 40, 18); }
  hill('#96503f', [[18, 14], [23, 11.4], [27, 8.9], [31, 7.4], [35, 7], [40, 6]], .1); streaks(40, 25, 38, 9.5, 16, ['#a65c46', '#7f4238', '#8d4a3c']);
  c.fillStyle = '#1b2a36'; c.fillRect(0, 9, 19, 9);
  const deck = (x, y, a, b) => { c.fillStyle = '#15202b'; c.beginPath(); c.ellipse(x, y - .35, a + .7, b + .55, 0, 0, TAU); c.fill(); for (const [k, col, l] of [[1, '#3f7f9c', .5], [.965, '#a9dcec', .26], [.9, '#e2f4f8', .12]]) { c.strokeStyle = col; c.lineWidth = l; c.beginPath(); c.ellipse(x, y, a * k, b * k, 0, 0, TAU); c.stroke(); } c.fillStyle = '#1a2833'; c.beginPath(); c.ellipse(x, y, a * .87, b * .8, 0, 0, TAU); c.fill(); };
  const dk = ['#101a20', '#16262a', '#1d3334', '#0c1318', '#27433f'], tl = ['#17434e', '#1f5a64', '#2b7a80', '#123039', '#3f9a9c'];
  for (let i = 0; i < 9; i++) tree(rr(8, 24), .9, rr(.8, 1.6), dk);
  deck(5, 2.5, 21, 1.5); for (let i = 0; i < 20; i++) tree(rr(0, 28), 8, rr(1.4, 3), dk); shape('#c7d3d4', [[14, 7.6], [17.4, 5.4], [19, 5.1], [16.6, 7.6]]); for (let i = 0; i < 14; i++) tree(rr(0, 27), 8.2, rr(1, 1.8), dk);
  deck(5, 9.4, 25, 1);
  for (let i = 0; i < 90; i++) { c.fillStyle = pick(['#6fa9b4', '#9cc3c4', '#3d6b78', '#c7d8d2', '#54707c']); c.fillRect(rr(0, 20), rr(11.4, 15), rr(.1, .5), rr(.2, 1.1)); }
  for (let i = 0; i < 20; i++) tree(rr(0, 22), 13.2, rr(1.1, 2.1), tl); for (let i = 0; i < 13; i++) tree(rr(0, 24), 16, rr(.9, 1.7), dk);
  c.fillStyle = '#59616a'; c.beginPath(); c.ellipse(20, 17.6, 14, 1.6, 0, 0, TAU); c.fill(); c.strokeStyle = '#a9b6bb'; c.lineWidth = .12; for (const k of [1, .8]) { c.beginPath(); c.ellipse(20, 17.6, 14 * k, 1.6 * k, 0, 0, TAU); c.stroke(); }
  { const g = c.createLinearGradient(20, 0, 38.5, 0); g.addColorStop(0, 'rgba(150,190,200,0)'); g.addColorStop(1, 'rgba(170,190,196,.42)'); c.fillStyle = g; c.fillRect(20, 0, 19, 18); }
  c.strokeStyle = 'rgba(38,52,62,.55)'; c.lineWidth = .1; c.beginPath(); for (const x of [6, 13, 20, 27, 32]) { c.moveTo(x * .74, 0); c.quadraticCurveTo(x * .97, 8, x, 18); } for (const y of [1.2, 5.4, 10, 14.4]) { c.moveTo(0, y - 1.2); c.quadraticCurveTo(20, y - 1, 38.5, y + 1.4); } c.stroke();
  c.restore(); c.strokeStyle = 'rgba(84,100,110,.9)'; c.lineWidth = .3; c.beginPath(); c.moveTo(28.3, 0); c.bezierCurveTo(33.4, 4.4, 37.6, 10.6, 38.5, 18); c.stroke(); c.strokeStyle = 'rgba(206,218,218,.8)'; c.lineWidth = .12; c.beginPath(); c.moveTo(27.7, 0); c.bezierCurveTo(32.8, 4.4, 37, 10.6, 37.9, 18); c.stroke();

  // three ships, lit from the left: the far one pale in the haze
  const ship = (x, y, H, [lit, mid, dark, line]) => { const r = H * .092, Y = k => y - H * k, body = (a, b, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x + a * r, y); c.lineTo(x + a * r, Y(.76)); c.quadraticCurveTo(x + a * r, Y(.9), x, Y(1)); c.quadraticCurveTo(x + b * r, Y(.9), x + b * r, Y(.76)); c.lineTo(x + b * r, y); c.fill(); };
    c.fillStyle = 'rgba(40,20,28,.6)'; c.fillRect(x - r * 1.6, y - H * .01, r * 6, H * .02);
    for (const k of [-1, 1]) { shape(dark, [[x + k * r * .6, Y(.93)], [x + k * r * 1.95, Y(.8)], [x + k * r * 1.95, Y(.74)], [x + k * r * .8, Y(.74)]]); shape(dark, [[x + k * r * .8, Y(.25)], [x + k * r * 1.75, Y(.15)], [x + k * r * 1.8, Y(.02)], [x + k * r * .8, Y(.02)]]); }
    body(-1, 1, mid); body(-1, -.62, dark); c.fillStyle = lit; c.beginPath(); c.moveTo(x - r * .62, y); c.lineTo(x - r * .62, Y(.74)); c.quadraticCurveTo(x - r * .5, Y(.88), x - r * .12, Y(.94)); c.quadraticCurveTo(x + r * .2, Y(.86), x + r * .2, Y(.74)); c.lineTo(x + r * .2, y); c.fill();
    shape(dark, [[x - r * .3, Y(.95)], [x, Y(1.005)], [x + r * .3, Y(.95)]]); c.fillStyle = dark; c.fillRect(x + r * .5, Y(.27), r * .2, H * .25); c.fillStyle = line; for (let i = 1; i < 10; i++) c.fillRect(x - r * .62, Y(i * .078), r * 1.6, H * .003); c.fillStyle = dark; c.fillRect(x - r * .95, y - H * .012, r * 1.9, H * .022); };
  ship(95.5, 12.6, 4.9, ['#c3a098', '#a27773', '#83585c', 'rgba(90,56,60,.3)']); ship(90.7, 13.1, 6.5, ['#e4dcbf', '#97685e', '#4d2a35', 'rgba(70,40,46,.4)']); ship(102.6, 15.1, 9.8, ['#ebe3c8', '#8a5347', '#3f222c', 'rgba(70,40,46,.4)']);
  // the bays under the picture at both ends, and the joints of the boards it is printed on
  c.fillStyle = '#33363c'; c.fillRect(93.5, 16, 17.5, 2); c.fillStyle = '#121418'; c.fillRect(94.4, 16.4, 3.6, 1.6); c.fillRect(99.6, 16.3, 3, 1.7); c.fillStyle = '#292326'; c.fillRect(0, 16, 13.5, 2);
  c.fillStyle = 'rgba(60,50,46,.07)'; for (let x = 2.4; x < 111; x += 2.4) c.fillRect(x, 0, .05, 18); for (let y = 1.2; y < 18; y += 1.2) c.fillRect(0, y, 111, .04);
  c.restore();
}
