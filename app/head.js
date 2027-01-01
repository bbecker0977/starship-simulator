// How the ship bends when the tracked head moves
import { P, clamp, soft, S, BEND, E, V, boomAt, world } from '../app.js';
export { rigid, poseHead };

// ---------- head motion. Four ways to try, all from the same tracked head:
// still = only the top turns, the tail never moves · sway = the tail answers a little, late and the other way · curve = the whole length bends · rigid = the whole ship turns (the old way)
const HEADS = { still: { n: [15, 35], r: 0, t: 0, b: .16 }, sway: { n: [13, 35], r: .10, t: .16, b: .2 }, curve: { n: [1, 47], r: .22, t: 0, b: .3 }, rigid: { n: [13, 35], r: 1, t: 0, b: .55 } };
const flopS = [0, 1, 2, 3].map(() => ({ x: 0, v: 0 })), tail = [0, 1, 2].map(() => ({ x: 0, v: 0 })), rigid = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0 }, spring = (s, to, w, z, dt) => { const N = 4, h = dt / N; for (let j = 0; j < N; j++) { s.v += ((to - s.x) * w * w - 2 * z * w * s.v) * h; s.x += s.v * h; } return s.x; };
let headK = { n0: 13, n1: 35, r: .1, t: .16, b: .2 };
let gustX = 0; function poseHead(dt) { const wx = world.weather; gustX = wx.dir.x * (wx.now.x * (.17 + .07 * wx.gust) + clamp(wx.now.wind - 12, 0, 6) * .002 * (1 + wx.gust));
  const H = HEADS[S.head] || HEADS.sway, e = 1 - Math.exp(-dt * 6), free = P ? P.free : 1, pin = P?.pin || 0, m = S.move, on = P?.hold ?? 1; for (const [k, v] of [['n0', H.n[0]], ['n1', H.n[1]], ['r', H.r], ['t', H.t], ['b', H.b]]) headK[k] += (v - headK[k]) * e;
  const yaw = soft(E.yaw * m, .85), pitch = soft(E.pitch * .8 * m, .42), roll = soft(E.roll * .8 * m, .42), x = soft(E.x * 5 * m, 5), y = soft(E.y * 3 * m, 3), r = headK.r * free, keep = 1 - r;
  const f = S.flop * (boomAt < 0 ? 1 : 0), sh = P?.sh || 0, n = () => (Math.random() - .5) * sh * .25 * Math.sqrt(1 / 60 / Math.max(dt, .004)), tgt = [(V.roll * .2 - V.x * .05) * m + n(), -V.pitch * .2 * m + n(), -V.yaw * .22 * m, soft(V.y * .035 * m, .12)], w = [8.5, 8.5, 10, 13], L = [.42, .42, .6, .12]; flopS.forEach((s, i) => spring(s, tgt[i], w[i], .16, dt)); const flop = flopS.map((s, i) => soft(s.x * f * 1.6, L[i]));
  if (!S.vt) { BEND.uPin.value = pin === 2 ? 1 : 0; for (const s of [...flopS, ...tail]) s.x = s.v = 0; for (const k in rigid) rigid[k] = 0; for (const k in V) V[k] = E[k] = 0; BEND.uHead.value.set(0, 0, 0); BEND.uBend.value.set(0, 0, 0, 0); return; }
  spring(tail[0], yaw, 5, .35, dt); spring(tail[1], pitch, 5, .35, dt); spring(tail[2], roll, 5, .35, dt);
  BEND.uPin.value = pin === 2 ? 1 : 0;
  if (pin === 2) {                                                          // hanging from the pins: a pendulum. The nose and the pins don't move at all
    rigid.yaw = rigid.pitch = rigid.roll = rigid.x = rigid.y = 0; BEND.uNeck.value.set(.5, 12); BEND.uHead.value.set((tail[2].x * .34 - x * .012 - gustX * 1.2) * on, -tail[1].x * .34 * on, 0); BEND.uBend.value.set(flop[0] * .22 * on, flop[1] * .22 * on, 0, 0); return; }
  const back = headK.t * free; rigid.yaw = yaw * r - tail[0].x * back; rigid.pitch = pitch * r - tail[1].x * back * .8; rigid.roll = roll * r - tail[2].x * back * .8; rigid.x = x * (.25 + .75 * r) * free; rigid.y = y * free;
  // three's yaw/pitch/roll turned into a lean towards x / z and a twist, less whatever the rigid part already did
  // just before the catch the pose fades out, so nothing snaps when the pins take over
  const ry = yaw - rigid.yaw, rp = pitch - rigid.pitch, rr_ = roll - rigid.roll; BEND.uNeck.value.set(headK.n0, headK.n1); BEND.uHead.value.set(-rr_ * Math.cos(ry) + rp * Math.sin(ry) + x * .012 * (1 - free * .5) + gustX, rp * Math.cos(ry) + rr_ * Math.sin(ry), ry).multiplyScalar(on); BEND.uBend.value.set(...flop.map(v => v * on));
}
