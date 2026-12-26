// Face tracking runs here so it never stalls the drawing. Each camera frame comes in, and goes back out
// together with the landmarks found in that exact frame, so cutouts can't drift from the picture.
let lm, last = 0;
const CDN = '@BASE@lib/mediapipe'; // filled in by the page, which knows its own address
// The face model has no "tongue out" signal, so look at the picture: a small upright crop from the upper lip down to the chin.
const TW = 16, TH = 24, cv = new OffscreenCanvas(TW, TH + 1), cx = cv.getContext('2d', { willReadFrequently: true });
function mouth(bmp, l) {
  const W = bmp.width, H = bmp.height, P = i => [l[i].x * W, l[i].y * H], a = P(33), b = P(263), roll = Math.atan2(b[1] - a[1], b[0] - a[0]), span = Math.hypot(b[0] - a[0], b[1] - a[1], (b[0] - a[0]) * 0 + (l[263].z - l[33].z) * W), c = P(13), k = TH / (.62 * span);
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingQuality = 'medium'; cx.save(); cx.beginPath(); cx.rect(0, 0, TW, TH); cx.clip(); cx.translate(TW / 2, 0); cx.scale(k, k); cx.rotate(-roll); cx.translate(-c[0], -c[1]); cx.drawImage(bmp, 0, 0); cx.restore();
  const r = Math.max(2, span * .05); [50, 280].forEach((i, n) => { const p = P(i); cx.drawImage(bmp, p[0] - r, p[1] - r, 2 * r, 2 * r, n * TW / 2, TH, TW / 2, 1); });
  const d = cx.getImageData(0, 0, TW, TH + 1).data, ref = [0, 0, 0]; for (let x = 0; x < TW; x++) for (let j = 0; j < 3; j++) ref[j] += d[(TH * TW + x) * 4 + j] / TW;
  const lum = (ref[0] + ref[1] + ref[2]) / 3 + 1, pink = (r, g, b) => (r - (g + b) / 2) / (r + g + b + 1), skin = pink(...ref), f = [];
  // longest unbroken pink run down the middle: lips alone are short, a tongue hanging over the lower lip is long
  let run = 0, best = 0; for (let y = 0; y < TH; y++) { let hit = 0; for (let x = 6; x < 10; x++) { const i = (y * TW + x) * 4; if (pink(d[i], d[i + 1], d[i + 2]) > skin + .035 && (d[i] + d[i + 1] + d[i + 2]) / 3 > lum * .42) hit++; } run = hit > 1 ? run + 1 : 0; best = Math.max(best, run); }
  for (let y = 0; y < TH; y += 2) for (let x = 0; x < TW; x += 2) { let q = 0, v = 0; for (const [u, w] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = ((y + w) * TW + x + u) * 4; q += pink(d[i], d[i + 1], d[i + 2]) - skin; v += (d[i] + d[i + 1] + d[i + 2]) / 3 / lum; } f.push(q * 2, v / 4 - .7); }
  return { run: best / TH * .62, f };
}
// Where the tongue ends. The face model knows no tongues: it draws the lower lip straight across one, so what hangs below that line has to be found in the picture, on an upright grid measured in eye spans from the
// upper lip. Tongues can be pink, pale or coated, so the test is not "is it pink" but "is it unlike the skin beside the mouth, in the same light, and does it hang from the mouth in one piece".
// Comes back as [top, bottom, [[left, right] x 10], lower edge of the lip, how clearly it stands out], or null when nothing hangs below the lip
const LW = 64, LH = 64, CW = 1.1, lv = new OffscreenCanvas(LW, LH), lx = lv.getContext('2d', { willReadFrequently: true });
const mid = (l, q = .5) => l.length ? l.sort((x, y) => x - y)[Math.floor((l.length - 1) * q)] : null;
let bare = null, bareN = 0;                                 // how the chin below the lip differs from the cheeks while the mouth is shut: a beard, a red chin or a shadow is then not taken for a tongue
function lick(bmp, l) {
  const W = bmp.width, H = bmp.height, P = i => [l[i].x * W, l[i].y * H], a = P(33), b = P(263), roll = Math.atan2(b[1] - a[1], b[0] - a[0]), span = Math.hypot(b[0] - a[0], b[1] - a[1], (l[263].z - l[33].z) * W), c = P(13), k = LW / CW, co = Math.cos(roll), si = Math.sin(roll);
  const to = i => { const p = P(i), x = p[0] - c[0], y = p[1] - c[1]; return [(x * co + y * si) / span, (-x * si + y * co) / span]; }, inner = Math.max(0, to(14)[1]), lip = Math.max(inner + .02, to(17)[1]), chin = Math.max(lip + .1, to(152)[1]), cx0 = to(17)[0];
  lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, LW, LH); lx.imageSmoothingQuality = 'medium'; lx.translate(LW / 2, 4); lx.scale(k / span, k / span); lx.rotate(-roll); lx.translate(-c[0], -c[1]); lx.drawImage(bmp, 0, 0); const d = lx.getImageData(0, 0, LW, LH).data;
  const row = v => 4 + v * k, col = u => LW / 2 + u * k, F = new Float32Array(LW * LH * 3); for (let q = 0; q < LW * LH; q++) { const r = d[q * 4] + 6, g = d[q * 4 + 1] + 6, e = d[q * 4 + 2] + 6; F[q * 3] = Math.log(r / g) / .085; F[q * 3 + 1] = Math.log(g / e) / .13; F[q * 3 + 2] = Math.log(r + g + e) / .75; }
  const patch = (u, v, r) => { const x0 = Math.round(col(u)), y0 = Math.round(row(v)), s = [[], [], []]; for (let y = y0 - r; y <= y0 + r; y++) for (let x = x0 - r; x <= x0 + r; x++) if (x >= 0 && x < LW && y >= 0 && y < LH && d[(y * LW + x) * 4 + 3]) for (let j = 0; j < 3; j++) s[j].push(F[(y * LW + x) * 3 + j]); return s[0].length > 3 ? s.map(v => mid(v)) : null; };
  const refs = [[212, 214, 210], [432, 434, 430]].map(ids => { const s = ids.map(i => patch(...to(i), 2)).filter(Boolean); return s.length ? [0, 1, 2].map(j => mid(s.map(v => v[j]))) : null; }).filter(Boolean); if (!refs.length) return null; const mean = [0, 1, 2].map(j => refs.reduce((s, v) => s + v[j], 0) / refs.length);
  if (inner < .025) { const p = patch(cx0, lip + .09, 3); if (p) { bareN = Math.min(40, bareN + 1); const odd = bare && bareN > 20 && Math.hypot(...bare.map((v, j) => p[j] - mean[j] - v)) > 1;      /* suddenly quite different: more likely a tongue between closed lips than a new chin */ bare = bare ? bare.map((v, j) => v + (p[j] - mean[j] - v) / (odd ? 900 : bareN)) : p.map((v, j) => v - mean[j]); } return null; }
  const skins = [...refs, mean]; if (bare) skins.push(mean.map((v, j) => v + bare[j]));
  const far = q => { let m = 1e9; for (const s of skins) { const x = F[q * 3] - s[0], y = F[q * 3 + 1] - s[1], z = F[q * 3 + 2] - s[2]; m = Math.min(m, x * x + y * y + z * z); } return Math.sqrt(m); };
  const last = Math.min(LH - 1, Math.floor(row(chin + .04))), y0 = Math.max(0, Math.round(row(Math.max(inner - .04, lip - .1)))), on = new Uint8Array(LW * LH), todo = [], hit = (x, y) => { if (x < 1 || y < y0 || x >= LW - 1 || y > last) return; const q = y * LW + x; if (on[q] || !d[q * 4 + 3] || far(q) < 1) return; on[q] = 1; todo.push(q); };
  const xm = Math.round(col(cx0)); for (let y = y0; y <= row(lip + .01); y++) for (let x = xm - 6; x < xm + 6; x++) hit(x, y); while (todo.length) { const q = todo.pop(), x = q % LW, y = q / LW | 0; hit(x + 1, y); hit(x - 1, y); hit(x, y + 1); hit(x, y - 1); }
  // row by row down to the tip: the stretch that holds the middle, not odd patches off to one side
  const E = []; let end = y0, miss = 0, m = xm; for (let y = y0; y <= last; y++) { let best = null; for (let x = 0, s = -1; x <= LW; x++) { const o = x < LW && on[y * LW + x]; if (o && s < 0) s = x; if (!o && s >= 0) { if (s - 2 <= m + 4 && x + 2 >= m - 4 && (!best || x - s > best[1] - best[0])) best = [s, x]; s = -1; } }
    const low = y > row(lip) + .5; if (!best || low && best[1] - best[0] < 3) { E.push(null); if (low && ++miss > 1) break; continue; } if (low && best[1] - best[0] > .64 * k) break; miss = 0; end = y; E.push(best); if (low) m = (m * 2 + (best[0] + best[1]) / 2) / 3; }
  const v1 = (end + 1 - 4) / k, u = x => (x - LW / 2) / k; if (v1 - lip < .045) return null; for (let i = 0; i <= end - y0; i++) E[i] ??= E[i - 1] ?? E.find(Boolean);
  // it must stand out from what is left and right of it, be wide enough, sit in the middle, and stop by itself
  let inn = [], outn = [], w = 0, off = 0, n = 0; for (let y = Math.ceil(row(lip)); y <= end; y++) { const e = E[y - y0]; w = Math.max(w, e[1] - e[0]); off += (e[0] + e[1]) / 2 - xm; n++; for (let x = e[0]; x < e[1]; x++) inn.push(far(y * LW + x)); for (const x of [e[0] - 4, e[0] - 3, e[1] + 2, e[1] + 3]) if (x >= 0 && x < LW) outn.push(far(y * LW + x)); }
  const edge = mid(inn) - mid(outn), wn = w / k, tip = E[end - y0]; if (!n || edge < .45 || wn < .12 || Math.abs(off / n) / k > .16 || end >= last - 1 && tip[1] - tip[0] > .34 * k) return null;
  const nr = end - y0; return [(y0 - 4) / k, v1, Array.from({ length: 10 }, (_, i) => { const e = E[Math.round(nr * i / 9)]; return [Math.max(-.36, u(e[0])), Math.min(.36, u(e[1]))]; }), lip, edge];
}
onmessage = async ({ data }) => {
  if (data.init) {
    try {
      const V = await import(CDN + '/vision_bundle.mjs'), fs = await V.FilesetResolver.forVisionTasks(CDN + '/wasm');
      const make = delegate => V.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: CDN + '/face_landmarker.task', delegate }, canvas: new OffscreenCanvas(1, 1), runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
      let used = 'GPU'; try { if (data.cpu) throw 0; lm = await make('GPU'); } catch { used = 'CPU'; lm = await make('CPU'); }
      postMessage({ ready: used });
    } catch (e) { postMessage({ error: e.message || String(e) }); }
    return;
  }
  const { bmp } = data; let out = { bmp };
  try {
    last = Math.max(last + 1, performance.now());
    const t = performance.now(), r = lm.detectForVideo(bmp, last);
    if (r.faceLandmarks.length) { out = { bmp, lm: r.faceLandmarks[0], bs: Object.fromEntries(r.faceBlendshapes[0].categories.map(c => [c.categoryName, c.score])), m: Array.from(r.facialTransformationMatrixes[0].data) }; out.tg = mouth(bmp, out.lm); out.tg.lick = lick(bmp, out.lm); out.ms = performance.now() - t; }
  } catch (e) { out.warn = String(e); }
  postMessage(out, [bmp]);
};
