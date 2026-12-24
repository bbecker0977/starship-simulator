// Learns what one person's tongue looks like. The lesson goes at the person's own pace: every step waits until the camera shows what was asked for, keeps it up for a moment, says so, and only then moves on.
export const guess = (brain, f) => { let z = brain.b; for (let i = 0; i < f.length; i++) z += f[i] * brain.w[i]; return 1 / (1 + Math.exp(-z)); };
// mean squared distance to the three nearest examples
export const near = (f, set) => { let a = 1e9, b = 1e9, c = 1e9; for (const p of set) { let s = 0; for (let i = 0; i < f.length && s < c; i++) s += (p[i] - f[i]) ** 2; if (s < a) { c = b; b = a; a = s; } else if (s < b) { c = b; b = s; } else if (s < c) c = s; } return (a + b + c) / 3; };
function train(rows, turns) {
  const n = rows[0][0].length, w = new Array(n).fill(0), share = rows.filter(r => r[1]).length / rows.length; let b = 0;
  for (let k = 0; k < turns; k++) { const g = new Array(n).fill(0); let gb = 0; for (const [x, y] of rows) { const e = (guess({ w, b }, x) - y) * (y ? .5 / share : .5 / (1 - share)); for (let i = 0; i < n; i++) g[i] += e * x[i]; gb += e; } for (let i = 0; i < n; i++) w[i] -= 1.2 * (g[i] / rows.length + .002 * w[i]); b -= 1.2 * gb / rows.length; }
  return { w, b };
}
const pickN = (l, m) => l.length <= m ? l : Array.from({ length: m }, (_, i) => l[Math.floor(i * l.length / m)]);

const HOLD = 350, PRAISE = 1300, HINT = 7000, LIMIT = 40000;             // ms: pose must be steady this long before it counts, pause after a step, when to give a hint, when to give up
export function createLesson(ui) {                                     // ui.say(text, share done, mood), ui.end(brain or null, text)
  const rows = []; let step = -1, t0 = 0, got = 0, ok = 0, since = 0, praise = 0, last = 0, seen = 0, gaps = [], first = null, typical = 0, runIn = 0, over = false, hinted = '', lost = false, good = 0, inAt = 0, low = 0, asked = 0;
  const inRows = () => rows.filter(r => !r[1]).map(r => r[0]);
  // before the first tongue there is nothing to compare with, so look for a mouth unlike anything seen with the tongue in, or a long pink run below the lip
  const strange = s => s.gap > .035 && (near(s.f, inRows()) > typical * 2.2 || s.run > runIn + .06);
  const STEPS = [
    { say: 'Look at the camera with your mouth closed.', hint: 'Close your lips and relax.', need: 700, want: s => s.gap < .06 && s.jaw < .2 },
    { say: 'Open your mouth WIDE. Keep your tongue inside.', hint: 'A bit wider, like at the dentist.', need: 1500, want: s => s.gap > .2 || s.jaw > .45 },
    { say: 'Now talk. Count out loud to ten.', hint: 'Keep talking, I need to see your lips move.', need: 2600, want: () => gaps.length > 10 && Math.max(...gaps) - Math.min(...gaps) > .035 },
    { say: 'Give me a big smile with teeth. Tongue inside.', hint: 'Bigger smile!', need: 900, want: s => s.smile > .4 },
    { say: 'Stick your tongue OUT, as far as it goes.', hint: 'I don\'t see a tongue yet. Stick it out over your lower lip, with some light on your face.', need: 1800, y: 1, start() { const l = inRows(), d = pickN(rows.filter(r => !r[1]), 60).map(r => near(r[0], rows.filter(q => !q[1] && Math.abs(q[2] - r[2]) > 250).map(q => q[0]))).sort((a, b) => a - b); typical = Math.max(.02, d[Math.floor(d.length * .8)] || 0); runIn = rows.reduce((m, r) => r[1] ? m : Math.max(m, r[3]), 0); if (!l.length) typical = 1e9; }, want: strange },
    { say: 'Tongue back IN. Open and close your mouth a few times.', hint: 'Tongue inside, and keep your mouth moving.', need: 1800, start() { first = train(pickN(rows, 400), 200); inAt = low = asked = 0; },
      // the first guess only tells when the tongue has gone in (or 4 s have passed). After that every picture counts, above all the ones that still look like a tongue: those are the mistakes to learn from
      want: s => { if (!inAt) { asked ||= s.now; low = guess(first, s.f) < .5 ? low || s.now : 0; if (low && s.now - low > 300 || s.now - asked > 4000) inAt = s.now; return false; } return gaps.length > 10 && Math.max(...gaps) - Math.min(...gaps) > .03; } },
    { say: 'Last one: tongue OUT again, and turn your head a little.', hint: 'Tongue out over your lower lip, please.', need: 1600, y: 1, start() { first = train(pickN(rows, 400), 200); }, want: s => s.gap > .03 && guess(first, s.f) > .5 },
  ];
  const share = () => (Math.max(0, step) + Math.min(1, got / (STEPS[step]?.need || 1))) / STEPS.length;
  const go = now => { step++; got = ok = good = 0; gaps = []; t0 = now; since = 0; hinted = ''; if (step >= STEPS.length) return finish(); STEPS[step].start?.(); ui.say(`Step ${step + 1} of ${STEPS.length}: ${STEPS[step].say}`, share(), 'ask'); };
  function finish() {
    over = true; const test = rows.filter((_, i) => (i / 8 | 0) % 4 === 3), fit = rows.filter((_, i) => (i / 8 | 0) % 4 !== 3), side = (l, y) => l.filter(r => !!r[1] === y);
    const b = train(pickN(fit, 700), 500), noP = side(rows, false).map(r => guess(b, r[0])).sort((x, y) => x - y); b.th = Math.min(.93, Math.max(.6, noP[Math.floor(noP.length * .985)] + .05));     // the bar sits above nearly everything seen with the tongue in
    const rate = l => l.filter(r => guess(b, r[0]) > b.th).length / Math.max(1, l.length), hit = rate(side(test, true)), slip = rate(side(test, false)), pc = v => Math.round(v * 100) + '%', short = v => v.map(x => +x.toFixed(3));
    b.yes = pickN(side(fit, true), 40).map(r => short(r[0])); b.no = pickN(side(fit, false), 80).map(r => short(r[0]));
    if (hit >= .6 && slip <= .06) ui.end(b, `Success! I learned what your tongue looks like. On pictures I had not studied I recognised it ${pc(hit)} of the time. Stick it out to launch Starlinks.`);
    else ui.end(null, hit < .6 ? `That didn't work: I only recognised your tongue ${pc(hit)} of the time. More light on your face helps. Press T to try again.` : `That didn't work: I mistook your mouth for a tongue ${pc(slip)} of the time. Press T to try again.`);
  }
  return {
    get over() { return over; }, get step() { return step; }, rows,
    cancel() { if (!over) { over = true; ui.end(null, 'Stopped. Nothing was changed.', true); } },
    // one camera picture: f = mouth picture features, gap = lip gap, run = pink run, jaw and smile from the face tracker
    feed(s, now) {
      if (over) return; s.now = now; const dt = Math.min(100, now - last); last = seen = now; if (step < 0) return go(now); if (lost) { lost = false; if (!praise) { since = 0; t0 = now; ui.say(`Step ${step + 1} of ${STEPS.length}: ${hinted || STEPS[step].say}`, share(), 'ask'); } } gaps.push(s.gap); if (gaps.length > 24) gaps.shift();
      if (praise) { if (now > praise) { praise = 0; go(now); } return; } const S = STEPS[step];
      if (S.want(s)) { since ||= now; ok = now; if (now - since > HOLD) { good = now; rows.push([s.f, S.y ? 1 : 0, now, s.run]); got += dt; ui.say(S.y ? 'I see your tongue. Hold it there…' : 'Good, keep going…', share(), 'hold'); } } else if (now - ok > 200) { if (since) ui.say(`Step ${step + 1} of ${STEPS.length}: ${hinted || S.say}`, share(), 'ask'); since = 0; }
      if (got >= S.need) { praise = now + PRAISE; ui.say(['Yeah, that looks good!', 'Got it!', 'Perfect.', 'Nice, that\'s what I needed.'][step % 4], share(), 'good'); return; }
      if (now - Math.max(t0, good) > HINT && !hinted) { hinted = S.hint; ui.say(`Step ${step + 1} of ${STEPS.length}: ${S.hint}`, share(), 'ask'); }
      if (now - Math.max(t0, good) > LIMIT) { over = true; ui.end(null, `That didn't work: I waited but never saw step ${step + 1} (“${S.say}”). Press T to try again.`); }
    },
    // called all the time, so a lost face is noticed
    tick(now) { if (over) return; if (!seen) seen = t0 = now; if (now - seen > 1500) lost = true, ui.say('I can\'t see your face. Look at the camera.', share(), 'lost'); if (now - seen > 30000) { over = true; ui.end(null, 'That didn\'t work: I lost sight of your face. Press T to try again.'); } }
  };
}
