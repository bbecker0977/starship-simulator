// The propellant in one tank: where it lies while something pushes on it, and what it does when nothing does.
// Here is only the shape of the tanks and how much they hold; the liquid itself is worked out in gpufluid.js.
// A tank is a barrel of radius R with a cap at each end; caps are half ellipsoids of height hb / ht, positive = bulging out of the tank, negative = into it. y0 and y1 are the seams where the caps meet the barrel.
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// how deep a cap is at a distance from the middle, 1 = at the middle: half an ellipse, or the older kind, a straight cone with a rounded rim and a small bowl at the tip
export const BELL = [[0, 1], [.09, .965], [.17, .90], [.26, .82], [.38, .72], [.60, .54], [.82, .36], [.90, .285], [.955, .20], [.988, .10], [1, 0]];
const bellAt = q => { if (q >= 1) return 0; let i = 1; while (q > BELL[i][0]) i++; const a = BELL[i - 1], b = BELL[i]; return a[1] + (b[1] - a[1]) * (q - a[0]) / (b[0] - a[0]); };
// the k-th smallest of the first n numbers, without sorting them all; everything after it is at least as big
const kth = (a, n, k) => { let l = 0, r = n - 1; while (l < r) { const p = a[(l + r) >> 1]; let i = l, j = r; while (i <= j) { while (a[i] < p) i++; while (a[j] > p) j--; if (i <= j) { const t = a[i]; a[i++] = a[j]; a[j--] = t; } } if (k <= j) r = j; else if (k >= i) l = i; else break; } return a[k]; };
export function shape({ R, y0, y1, hb, ht, cone = [false, false], pipe = 0, pipeY = [-1e9, 1e9], balls = [], down = null }) {
  const cap = (r, k) => k ? bellAt(r / R) : Math.sqrt(Math.max(0, 1 - r * r / (R * R))), lo = r => y0 - hb * cap(r, cone[0]), hi = r => y1 + ht * cap(r, cone[1]);
  let vol = 0; const N = 400; for (let i = 0; i < N; i++) { const r = (i + .5) / N * R; if (r < pipe) continue; vol += TAU * r * (R / N) * Math.max(0, hi(r) - lo(r)); }
  const ymin = Math.min(y0, y0 - hb), ymax = Math.max(y1, y1 + ht);
  // even points through the tank, from a low-discrepancy sequence: they tell how high the liquid stands for any direction of the push
  const P = []; for (let i = 1; P.length < 6000 && i < 60000; i++) { const u = (i * .8191725134) % 1, v = (i * .6710436067) % 1, w = (i * .5497004779) % 1, r = R * Math.sqrt(u), a = TAU * v, y = ymin + (ymax - ymin) * w; if (r >= pipe && y > lo(r) && y < hi(r)) P.push(r * Math.cos(a), y, r * Math.sin(a)); }
  // down = [radius, foot, top]: the downcomer, the pipe out of the lowest point of this tank. It belongs to the tank and runs dry last
  const nb = P.length / 3, dv = down ? Math.PI * down[0] ** 2 * (down[2] - down[1]) : 0, share = dv / (vol + dv); if (down) for (let i = 1, m = Math.max(40, Math.round(nb * dv / vol)); i <= m; i++) { const r = down[0] * Math.sqrt((i * .6180339887) % 1), a = TAU * ((i * .7548776662) % 1); P.push(r * Math.cos(a), down[1] + (down[2] - down[1]) * (i - .5) / m, r * Math.sin(a)); }
  const pts = new Float32Array(P), n = pts.length / 3, key = new Float32Array(n);
  return { R, y0, y1, hb, ht, cone, lo, hi, vol, down, share, big: f => down ? Math.max(0, (f - share) / (1 - share)) : f, pipeFull: f => down ? Math.min(1, f / share) : 0, ymin, ymax, pipe, pipeY, balls, pts, n,
    // the plane d·x = level that closes off this share of the tank on the side the push points away from (d = unit vector away from the push: "up")
    level(d, f) { for (let i = 0; i < n; i++) key[i] = pts[i * 3] * d.x + pts[i * 3 + 1] * d.y + pts[i * 3 + 2] * d.z; const k = clamp(f, 0, 1) * (n - 1), i = Math.floor(k), a = kth(key, n, i); if (f <= 0) return a - .05; let b = Infinity; for (let j = i + 1; j < n; j++) if (key[j] < b) b = key[j]; return i + 1 < n ? a + (b - a) * (k - i) : a; },
    // the same for the wide part alone, f = share of that part
    wide(d, f) { const key = new Float32Array(nb); for (let i = 0; i < nb; i++) key[i] = pts[i * 3] * d.x + pts[i * 3 + 1] * d.y + pts[i * 3 + 2] * d.z; return kth(key, nb, Math.floor(clamp(f, 0, 1) * (nb - 1))); } };
}
