// The roundabout where Highway 4 ends, between the pads and the beach: its shape, its picture and the way the cars take round it.
// Known: the place, and that the road ends in a ring (the map). Estimated: the widths, the flared mouths, the island that parts the lanes, and all paint.
// Places in here are metres from its middle: a = back along the highway, b = to the right of whoever arrives. Right-hand traffic goes round it counterclockwise, so it enters on the side of positive b
const C = [450, 72], L = Math.hypot(54, 13), A = [-54 / L, 13 / L], B = [-13 / L, -54 / L];
const IN = 9.3, OUT = 16.7, TIP = 26.5, NOSE = 18.4, HALF = 1.3;      // edge of the island in the middle and of the asphalt; the pointed island: tip, blunt end, half its width there
const MOUTH = [[1, 3.8, 12, 28], [-1, 3.4, 8, 40]];      // the highway and the short piece towards the beach: side, half the width of the asphalt, radius of the flare, how far it reaches
export const ring = { IN, OUT, TIP, NOSE, HALF, A0: -44, A1: 30, B1: 18.5, end: 28, place: (a, b) => [C[0] + A[0] * a + B[0] * b, C[1] + A[1] * a + B[1] * b], local: (E, N) => [(E - C[0]) * A[0] + (N - C[1]) * A[1], (E - C[0]) * B[0] + (N - C[1]) * B[1]] };
export const ROAD_END = ring.place(ring.end, 0);      // there the ribbon of the highway stops and the picture of the roundabout begins
const flare = (h, f, m = 0) => Math.sqrt((OUT + f) ** 2 - (h + f) ** 2);
// is there asphalt at this place?
export function paved(a, b) {
  const r = Math.hypot(a, b), y = Math.abs(b); if (r < IN) return false; if (a > NOSE && a < TIP && y < HALF * (TIP - a) / (TIP - NOSE)) return false; if (r <= OUT) return true;
  for (const [s, h, f, l] of MOUTH) { const x = a * s, c = flare(h, f); if (x > 0 && x <= l && (y <= h || x < c && y < h + f && Math.hypot(x - c, y - h - f) >= f && x > OUT * c / (OUT + f) - .01)) return true; }
  return a > ring.end && y <= 3.8;
}
// the middle of the way round, from the highway back to the highway; the cars keep 1.45 m to the right of it
export const roundWay = () => { const o = [[25, .1], [21.5, .6], [18, 1.8]]; for (let d = 35; d <= 326; d += 12.125) o.push([12.3 * Math.cos(d * Math.PI / 180), 12.3 * Math.sin(d * Math.PI / 180)]); o.push([18, -2.4], [21.5, -1.1], [25, -.1]); return o.map(p => ring.place(...p)); };
// its picture, k dots to the metre
export function drawRing(c, w, h) {
  const k = w / (ring.A1 - ring.A0), TAU = Math.PI * 2; let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; c.setTransform(k, 0, 0, k, -ring.A0 * k, ring.B1 * k);
  // asphalt with its mouths, made wider by m
  const shape = m => { c.beginPath(); c.arc(0, 0, OUT + m, 0, TAU); c.fill(); for (const [s, h, f, l] of MOUTH) { const x = flare(h, f), t = Math.atan2(h + f, x), F = f - m; c.beginPath(); c.moveTo(s * (l + 3), h + m); c.lineTo(s * x, h + m); for (let i = 0; i <= 24; i++) { const q = -Math.PI / 2 - (Math.PI / 2 - t) * i / 24; c.lineTo(s * (x + F * Math.cos(q)), h + f + F * Math.sin(q)); } c.lineTo(0, 0); for (let i = 24; i >= 0; i--) { const q = -Math.PI / 2 - (Math.PI / 2 - t) * i / 24; c.lineTo(s * (x + F * Math.cos(q)), -(h + f + F * Math.sin(q))); } c.lineTo(s * x, -h - m); c.lineTo(s * (l + 3), -h - m); c.fill(); } };
  c.fillStyle = '#8c8474'; shape(1.3); c.fillStyle = '#4b4a48'; shape(0);
  // where the tyres run
  c.strokeStyle = 'rgba(20,20,20,.12)'; c.lineWidth = .8; for (const r of [12.4, 14.1]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
  c.lineWidth = .11; c.strokeStyle = '#d8d6cf';
  // white along the outer edge, in the mouth of the highway too; open where the piece to the beach leaves
  { const [, h, f] = MOUTH[0], x = flare(h, f), t = Math.atan2(h + f, x), gap = Math.asin(6.5 / OUT); for (const e of [1, -1]) { c.beginPath(); c.moveTo(ring.A1, e * 3.5); c.lineTo(x, e * 3.5); for (let i = 0; i <= 24; i++) { const q = -Math.PI / 2 - (Math.PI / 2 - t) * i / 24; c.lineTo(x + (f + .3) * Math.cos(q), e * (h + f + (f + .3) * Math.sin(q))); } for (let i = 0; i <= 60; i++) { const q = t + (Math.PI - gap - t) * i / 60; c.lineTo((OUT - .3) * Math.cos(q), e * (OUT - .3) * Math.sin(q)); } c.stroke(); } }
  // yellow round the middle and round the pointed island, which the double line of the highway runs into
  c.strokeStyle = '#c9a93a'; c.beginPath(); c.arc(0, 0, IN + .45, 0, TAU); c.stroke(); for (const e of [1, -1]) { c.beginPath(); c.moveTo(ring.A1, e * .12); c.lineTo(TIP + .8, e * .12); c.lineTo(NOSE - .1, e * (HALF + .25)); c.stroke(); }
  // the row of teeth where those who arrive wait for those in the ring
  c.fillStyle = '#d8d6cf'; for (let b = HALF + .75; b < 6; b += .75) { const x = Math.sqrt((OUT + .1) ** 2 - b * b); c.beginPath(); c.moveTo(x, b - .22); c.lineTo(x, b + .22); c.lineTo(x + .65, b); c.fill(); }
  // stains and fine cracks
  for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? 'rgba(20,20,20,.05)' : 'rgba(190,178,150,.05)'; c.beginPath(); c.ellipse(ring.A0 + rnd() * 74, (rnd() * 2 - 1) * 17, .3 + rnd() * 2, .2 + rnd(), rnd() * 3, 0, TAU); c.fill(); }
  // sand blown over the end at the beach, in ragged tongues, and over the edges
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; for (let i = 0; i < 900; i++) { const x = -34.5 - 9.5 * Math.sqrt(rnd()), y = (rnd() * 2 - 1) * 6, r = .15 + rnd() * 1.1 * Math.min(1, (-34 - x) / 5); c.globalAlpha = .35 + .5 * rnd(); c.beginPath(); c.ellipse(x, y, r * 2.2, r * .6, 0, 0, TAU); c.fill(); } c.globalAlpha = 1; c.fillRect(ring.A0, -20, 1.2, 40);
  c.beginPath(); c.arc(0, 0, IN - .1, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; c.setTransform(1, 0, 0, 1, 0, 0);
}
