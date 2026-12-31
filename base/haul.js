// The dead when somebody takes hold of them: a limp body that hangs from the hands it is held by, trails over the ground behind them, sags between two who
// carry it, and gives way in every joint, but only as far as a joint does.
// Whoever lies face down is turned on their back first and stays that way up, so that nothing is ever bent or twisted over itself (Reuben, 29 December 2026). Nothing here is a recording, so any grip works, also with an arm or a leg missing.
// How the living do it is heaves.js; who comes, and where to, is for whoever asks (laid.js).
//   ways(lost)               what is left to take hold of, as [{ by, side }] for `drags` on a person; lifted(lost): whether two can carry them
//   stands(l, how, id, tall) { x, z, yaw }: where whoever wants to take hold like that has to stand first
//   way(how, id), pace(how, id)   1 if they then walk forwards, -1 backwards; metres a second
//   choose(l, to, id, two)   how to take them there without pulling them round over themselves: the grips at the end that points towards `to`. A list: one for
//                            one, one for each of two who drag, or [{ end: 'feet' }, { end: 'head' }] for `lifts`
//   beside(l, how)           for two who drag, an arm each: how far to the right of the way each of them walks
//   new Limp(l, up, life)    life: 0 to 1, how much of it is still in them: they take hold of whoever has them, if an arm is free for it. l: somebody lying there, as laid.js has them; up(x, z): how high the ground is
//     step(dt, helpers)      those who have hold: entries of the crowd with x, z, yaw and `drags` or `lifts`. Says in them where their hands are
//                            `hand` in it: where that hand is to be, in their own frame, for somebody who stays where they are and pulls with one arm (passes.js)
//     ready                  they have it off the ground and can go. until then they bend down and lift
//     steer(yaw)             which way they may go now if they want to go that way: along the body to begin with, and round only as fast as it comes after them
//     lower()                they put it down; low: it is down, and they can let go
//     write(out, o)          the pose, for the row at o; l.x and l.z go along
//     rest()                 how they lie now is how they lie from now on
import { PART, JOINT, OFF, PARTS } from './moves.js';
import { add, sub, dot, cross, unit, mix } from './grips.js';
import { times, rot, from } from './acting.js';
import { moved } from './solid.js';
import { grip } from './heaves.js';
import { hash } from './random.js';
export { APART, heldAt } from './heaves.js';

const { min, max, abs, hypot, sin, cos, atan2, exp, sqrt, PI } = Math,
  gone = (lost, what, side, low) =>
    !!lost?.some(l => l.what === what && (l.side === side || !l.side) && (low || !l.low));
// low: whether what is only cut off at the elbow or the knee also counts
export function ways(lost) {
  const arms = [-1, 1].filter(s => !gone(lost, 'arm', s, true)),
    legs = [-1, 1].filter(s => !gone(lost, 'leg', s, true)),
    out = [{ by: 'shoulders' }];
  if (arms.length > 1) out.push({ by: 'arms' });
  for (const side of arms) out.push({ by: 'arm', side });
  if (legs.length > 1) out.push({ by: 'legs' });
  for (const side of legs) out.push({ by: 'leg', side });
  return out;
}
export const lifted = lost => [-1, 1].some(s => !gone(lost, 'leg', s)); // a knee to hold is enough
export const way = (how, id) => grip(how, id).way;
export const pace = (how, id) => grip(how, id).pace;

// ---- the body as points: [the part it belongs to, where on somebody who stands there, how thick, how heavy]
const P = [
    [PART.hips, [-0.09, 0.93, 0], 0.1, 3],
    [PART.hips, [0.09, 0.93, 0], 0.1, 3],
    [PART.hips, [0, 1.1, 0], 0.1, 3],
    [PART.chest, [-0.185, 1.42, 0], 0.075, 2.5],
    [PART.chest, [0.185, 1.42, 0], 0.075, 2.5],
    [PART.chest, [0, 1.5, 0.01], 0.07, 2],
    [PART.head, [0, 1.66, 0], 0.1, 1.5],
    ...[0, 1].flatMap(i => {
      const x = i ? 1 : -1;
      return [
        [PART.foreL + i, [x * 0.222, 1.13, 0], 0.045, 0.8],
        [PART.handL + i, [x * 0.23, 0.89, 0], 0.035, 0.6],
        [PART.shinL + i, [x * 0.09, 0.47, 0], 0.065, 1.6],
        [PART.footL + i, [x * 0.09, 0.085, 0], 0.05, 1],
        [PART.footL + i, [x * 0.09, 0.03, -0.16], 0.03, 0.3],
      ];
    }),
    // two in front, so that hips and chest know which side that is
    [PART.hips, [0, 0.98, -0.09], 0.02, 1],
    [PART.chest, [0, 1.32, -0.08], 0.03, 1],
  ],
  [HIP, , BELLY, SHOULDER, , NECK, HEAD] = [0, 1, 2, 3, 4, 5, 6],
  [ELBOW, WRIST, KNEE, ANKLE, TOE] = [7, 8, 9, 10, 11],
  R = 5, // the same on the right side
  apart = (i, j) => hypot(...sub(P[i][1], P[j][1]));
// How far any two of them can be from each other: bones always the same, joints between two limits.
const BONES = [
    [0, 17], [1, 17], [2, 17], [2, 18], [3, 18], [4, 18], [5, 18], [0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6],
    ...[0, 1].flatMap(i => [[3 + i, 7 + R * i], [7 + R * i, 8 + R * i], [i, 9 + R * i], [9 + R * i, 10 + R * i], [10 + R * i, 11 + R * i]]),
  ].map(([i, j]) => [i, j, apart(i, j), apart(i, j)]), // prettier-ignore
  JOINTS = [
    [0, 3, 0.43, 0.505], [1, 4, 0.43, 0.505], [0, 4, 0.5, 0.572], [1, 3, 0.5, 0.572], // the back
    [2, 6, 0.46, 0.57], [3, 6, 0.2, 0.36], [4, 6, 0.2, 0.36], // the neck
    ...[0, 1].flatMap(i => [
      [3 + i, 8 + R * i, 0.2, 9], [2, 8 + R * i, 0.17, 9], [6, 8 + R * i, 0.14, 9], [2, 7 + R * i, 0.19, 9], [4 - i, 7 + R * i, 0.3, 9],
      [i, 10 + R * i, 0.28, 9], [2, 9 + R * i, 0.33, 9], [1 - i, 9 + R * i, 0.4, 9], [9 + R * i, 11 + R * i, 0.42, 0.52],
    ]),
    [9, 14, 0.14, 9], [10, 15, 0.12, 9], [8, 13, 0.08, 9],
  ]; // prettier-ignore
export { P as POINTS, BONES, JOINTS, frame }; // the same body, falling: tumble.js
const STEP = 1 / 90,
  FAST = 2.6 * STEP,
  LIFTS = 0.95, // seconds from the ground up
  BENDS = 0.55, // and before that, until the hands are there
  ROLLS = 2.1, // how fast they are turned on their back, in radians a second
  BOW = 0.6; // how far aside of the body's own line whoever pulls may go
const qy = a => [0, sin(a / 2), 0, cos(a / 2)],
  back = q => [-q[0], -q[1], -q[2], q[3]],
  one = q => q.map(v => v / (hypot(...q) || 1)),
  // three directions, square to one another, as a turn
  square = (X, Y, Z) => {
    const [a, b, c, d, e, f, g, h, i] = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]],
      t = a + e + i;
    if (t > 0) return one([h - f, c - g, d - b, 1 + t]);
    if (a > e && a > i) return one([1 + a - e - i, b + d, c + g, h - f]);
    if (e > i) return one([b + d, 1 + e - a - i, f + h, c - g]);
    return one([c + g, f + h, 1 + i - a - e, d - b]);
  },
  frame = (l, r, along) => {
    // l to r is its right hand; along: which way is up on it
    const X = unit(sub(r, l)),
      Y = unit(add(along, X, -dot(along, X)));
    return square(X, Y, cross(X, Y));
  };
// Where a point of somebody lying there is, in the world.
function lies(l, part, p, pose = l.pose, up = 0) {
  const [a, y, b] = moved(pose, 0, part, p),
    t = l.how?.tall ?? 1,
    c = cos(l.yaw),
    s = sin(l.yaw);
  return [l.x + (c * a + s * b) * t, up + y * t, l.z + (c * b - s * a) * t];
}
// What of them is held: the points, for the left and the right hand of whoever it is as seen by themselves.
function held(how) {
  const side = how.side > 0 ? R : 0;
  if (how.end === 'feet') return [KNEE, KNEE + R];
  if (how.end || !how.by || how.by === 'shoulders') return [SHOULDER, SHOULDER + 1];
  if (how.by === 'collar') return [NECK];
  if (how.by === 'arms') return [WRIST, WRIST + R];
  if (how.by === 'legs') return [ANKLE, ANKLE + R];
  return how.by === 'arm' ? [WRIST + side] : [ANKLE + side];
}
const isGone = (pose, part) => hypot(...pose.subarray(part * 8, part * 8 + 4)) < 0.9; // moves.js shrinks what is not there to a point
export function stands(l, how, id, tall = 1) {
  const g = grip(how, id),
    of = held(how).filter(i => !isGone(l.pose, P[i][0])),
    at = of.map(i => lies(l, P[i][0], P[i][1])),
    mid = at.reduce((s, p) => add(s, p, 1 / at.length), [0, 0, 0]),
    root = lies(l, PART.hips, [0, 1.1, 0]),
    legs = how.end === 'feet' || how.by === 'legs' || how.by === 'leg',
    // away from the middle of them, along the line on which they lie there
    chest = legs ? lies(l, PART.chest, [0, 1.42, 0]) : lies(l, PART.hips, [0, 0.93, 0]);
  // who is still to be turned over has that hand or foot on the other side by then
  if (
    how.side &&
    moved(l.pose, 0, PART.chest, [0, 1.3, -1])[1] < moved(l.pose, 0, PART.chest, [0, 1.3, 0])[1]
  ) {
    // prettier-ignore
    const [x, z] = headed(l),
      a = sub(mid, root),
      k = a[0] * -z + a[2] * x;
    mid[0] += 2 * k * z;
    mid[2] -= 2 * k * x;
  }
  let out = sub(mid, chest);
  if (/arm/.test(how.by)) {
    // at the head, on the side of that hand
    const [x, z] = headed(l),
      a = sub(mid, root),
      aside =
        how.by === 'arm'
          ? [a[0] - x * (a[0] * x + a[2] * z), 0, a[2] - z * (a[0] * x + a[2] * z)]
          : [0, 0, 0],
      n = max(0.12, hypot(aside[0], aside[2]));
    out = [x + aside[0] / n, 0, z + aside[2] / n];
    if (how.by === 'arms') Object.assign(mid, lies(l, PART.chest, [0, 1.75, 0]));
  }
  if (hypot(out[0], out[2]) < 0.1) out = [sin(l.yaw), 0, cos(l.yaw)];
  const face = how.end === 'feet' || (how.by === 'legs' && g.way > 0) ? -1 : 1, // the others look at whom they take hold of
    yaw = atan2(face * out[0], face * out[2]),
    front = face > 0 ? -0.42 : 0.04,
    s = sin(yaw);
  return { x: mid[0] - s * front * tall, z: mid[2] - cos(yaw) * front * tall, yaw };
}
// Which way their head lies, on the ground, as seen from the hips.
const headed = l => {
  const [a, , b] = lies(l, PART.chest, [0, 1.42, 0]),
    [c, , d] = lies(l, PART.hips, [0, 0.93, 0]),
    n = hypot(a - c, b - d) || 1;
  return [(a - c) / n, (b - d) / n];
};
export function choose(l, to, id, two = false) {
  const { lost } = l.how,
    all = ways(lost),
    [x, z] = headed(l),
    [px, , pz] = lies(l, PART.hips, [0, 1.1, 0]),
    d = hypot(to.x - px, to.z - pz) || 1,
    along = (x * (to.x - px) + z * (to.z - pz)) / d, // 1: straight on over their head, -1: over their feet
    q = hash(id % 65521, l.how.id % 65521, 5613),
    arms = all.filter(w => w.by === 'arm'),
    legs = all.filter(w => /leg/.test(w.by));
  if (two) {
    const both = arms.length > 1 ? arms.map(w => ({ ...w, both: true })) : null;
    // two who carry go feet first
    if (lifted(lost) && (along < 0.3 || !both) && !(both && along > -0.2 && q < 0.4)) return [{ end: 'feet' }, { end: 'head' }]; // prettier-ignore
    if (both) return both;
  }
  // by one arm or one leg only if that is nearly the way they lie: it pulls them aside
  const straight = abs(along) > 0.6,
    from = along < 0 && legs.length ? legs : all.filter(w => !/leg/.test(w.by)),
    list = from.filter(w => straight || !w.side);
  return [(list.length ? list : [{ by: 'shoulders' }])[Math.floor(q * 0.999 * (list.length || 1))]];
}
// They lie on their back by then, head first: their right is on the left of whoever walks ahead of them.
export const beside = (l, how) => -0.42 * how.side;

export class Limp {
  constructor(l, up, life = 0) {
    this.l = l;
    this.life = life;
    this.tall = l.how?.tall ?? 1;
    this.ground = (x, z) => up(x * this.tall, z * this.tall) / this.tall;
    const { pose } = l,
      t = this.tall,
      y = l.y ?? up(l.x, l.z),
      turn = qy(l.yaw);
    this.from = Float32Array.from(pose);
    this.there = P.map(([part]) => !isGone(pose, part));
    if (isGone(pose, PART.shinL)) this.there[KNEE] = !isGone(pose, PART.thighL);
    this.at = P.map(([part, p]) => lies(l, part, p, pose, y).map(v => v / t));
    this.was = this.at.map(p => [...p]);
    // how each part was turned, and against what it is carried by
    this.q = Array.from({ length: 15 }, (_, i) => isGone(pose, i) ? [0, 0, 0, 1] : one(times(turn, [...pose.subarray(i * 8, i * 8 + 4)]))); // prettier-ignore
    const F = this.#frames();
    this.hips = times(back(F[0]), this.q[PART.hips]);
    this.chest = times(back(F[1]), this.q[PART.chest]);
    this.arms = this.#ways();
    this.hold = new Map();
    this.t = 0;
    this.k = 0;
    this.turned = false; // on their back
    this.downs = false;
    this.left = 0; // seconds not yet gone through
    this.#keeps();
  }
  // Where the origin of l is, as seen from the hips.
  #keeps() {
    const m = mix(this.at[0], this.at[1], 0.5);
    this.off = [this.l.x / this.tall - m[0], this.l.z / this.tall - m[2]];
  }
  #frames() {
    const { at: p } = this;
    return [
      frame(p[0], p[1], sub(p[2], mix(p[0], p[1], 0.5))),
      frame(p[3], p[4], sub(mix(p[3], p[4], 0.5), p[2])),
    ];
  }
  // Which way each part goes that hangs from another: [part, its parent, direction].
  #ways() {
    const { at: p } = this,
      list = [[PART.head, PART.chest, unit(sub(p[HEAD], p[NECK]))]];
    for (const i of [0, 1]) {
      const r = R * i;
      list.push(
        [PART.armL + i, PART.chest, unit(sub(p[ELBOW + r], p[SHOULDER + i]))],
        [PART.foreL + i, PART.armL + i, unit(sub(p[WRIST + r], p[ELBOW + r]))],
        [PART.thighL + i, PART.hips, unit(sub(p[KNEE + r], p[HIP + i]))],
        [PART.shinL + i, PART.thighL + i, unit(sub(p[ANKLE + r], p[KNEE + r]))],
        [PART.footL + i, PART.shinL + i, unit(sub(p[TOE + r], p[ANKLE + r]))],
      );
    }
    return list;
  }
  // The middle of them, on the ground.
  get middle() {
    const p = this.at[BELLY];
    return { x: p[0] * this.tall, z: p[2] * this.tall };
  }
  get ready() {
    return this.k >= 1;
  }
  get low() {
    return this.downs && this.k <= 0;
  }
  lower() {
    this.downs = true;
  }
  // Takes hold: which hand has which point, and where that was.
  #takes(o) {
    const how = o.drags ?? o.lifts;
    // to turn somebody over from the head end one takes them by the shoulders
    if (!this.turned && /arm/.test(how.by)) return this.#gets(o, how, { by: 'shoulders' });
    return this.#gets(o, how, how);
  }
  #gets(o, how, by) {
    const g = grip(by, o.id),
      of = held(by).filter(i => this.there[i]),
      c = cos(o.yaw),
      s = sin(o.yaw),
      x = i => c * (this.at[i][0] * this.tall - o.x) - s * (this.at[i][2] * this.tall - o.z);
    of.sort((a, b) => x(a) - x(b));
    let hands;
    if (g.one) hands = g.right ? [null, of[0]] : [of[0], null];
    else hands = of.length > 1 ? of : [of[0], of[0]];
    if (how.both && by === how) {
      // the hand on the side of the one who lies there
      const mid = c * (this.at[BELLY][0] * this.tall - o.x) - s * (this.at[BELLY][2] * this.tall - o.z);
      hands = mid > 0 ? [null, of[0]] : [of[0], null];
    }
    const h = { how, g, hands, from: new Map(of.map(i => [i, [...this.at[i]]])), late: this.k > 0.2, t: 0, two: of.length < 2 && !g.one }; // prettier-ignore
    this.hold.set(o.id, h);
    return h;
  }
  // Where a hand of theirs wants to be, in their own frame: ahead of them, or behind once they have turned round to go forwards.
  #wants(o, h, i) {
    const { g } = h;
    // somebody who stands still and pulls with one hand says where it is
    const hand = (o.drags ?? o.lifts).hand;
    if (hand) return hand;
    if (!g.one) return g.hands[i];
    const c = cos(o.yaw),
      s = sin(o.yaw),
      b = this.at[BELLY],
      dx = b[0] * this.tall - o.x,
      dz = b[2] * this.tall - o.z,
      l = hypot(dx, dz) || 1,
      x = (c * dx - s * dz) / l,
      z = (s * dx + c * dz) / l,
      side = i ? 1 : -1,
      behind = max(0, min(1, (z + 1) / 2));
    return [x * 0.3 * (1 - behind) + side * (0.1 + 0.16 * behind), g.hands[i][1] - 0.12 * (1 - behind), -0.44 + (0.44 + g.hands[i][2]) * behind]; // prettier-ignore
  }
  step(dt, helpers) {
    const { l, tall } = this,
      T = tall;
    for (const id of [...this.hold.keys()]) if (!helpers.some(o => o.id === id)) this.hold.delete(id);
    const goes = this.hold.size + helpers.length ? dt : 0;
    this.t += goes;
    // all together: down to them, then up
    let laid = null;
    if (!this.turned && helpers.length) {
      laid = this.#rolls(dt);
      if (this.turned) {
        this.hold.clear();
        this.t = max(this.t, BENDS);
      }
    }
    const off = helpers.length && this.t > BENDS && this.turned;
    this.k = max(0, min(1, this.k + (this.downs ? -dt / LIFTS : off ? dt / LIFTS : 0)));
    const k = this.k * this.k * (3 - 2 * this.k),
      pins = new Map();
    for (const o of helpers) {
      let h = this.hold.get(o.id);
      // whoever is left alone lets go of the end they carried and drags
      if (h && (o.drags ?? o.lifts).by !== h.how.by) h = null;
      if (!this.turned) (this.hold.delete(o.id), (h = null));
      h ??= this.#takes(o);
      h.t += dt;
      const t = o.tall ?? 1,
        c = cos(o.yaw),
        s = sin(o.yaw);
      h.hands.forEach((i, n) => {
        if (i === null || (h.two && n) || !this.turned) return;
        const w = this.#wants(o, h, n),
          x = h.two ? 0 : w[0],
          to = [(o.x + (c * x + s * w[2]) * t) / T, (o.y ?? this.ground(o.x / T, o.z / T) * T) / T + (w[1] * t) / T, (o.z + (c * w[2] - s * x) * t) / T], // prettier-ignore
          was = h.from.get(i);
        // lowered: down to the ground where they are
        const low = this.downs ? [to[0], this.ground(to[0], to[2]) + P[i][2] + 0.02, to[2]] : was;
        // whoever comes to it later, or changes hands, takes a moment for it
        const e = h.late ? min(1, h.t / 0.8) : 1;
        pins.set(i, mix(low, to, this.downs ? k : k * e * e * (3 - 2 * e)));
      });
    }
    this.#clings(pins, helpers, dt);
    if (laid) for (const [i, p] of laid) if (!pins.has(i)) pins.set(i, p);
    this.left = min(0.12, this.left + dt);
    const n = Math.floor(this.left / STEP + 1e-6);
    this.left -= n * STEP;
    const start = new Map([...pins.keys()].map(i => [i, [...this.at[i]]]));
    for (let j = 1; j <= n; j++)
      this.#go(new Map([...pins].map(([i, to]) => [i, mix(start.get(i), to, j / n)])));
    // whoever holds is told where their hands are
    for (const o of helpers) {
      const h = this.hold.get(o.id),
        t = o.tall ?? 1,
        c = cos(o.yaw),
        s = sin(o.yaw),
        y0 = o.y ?? this.ground(o.x / T, o.z / T) * T;
      (o.drags ?? o.lifts).grips = h.hands.map((i, n) => {
        if (i === null) return null;
        const p = this.at[i],
          dx = p[0] * T - o.x,
          dz = p[2] * T - o.z;
        // under the arm, under the knee, round the wrist
        const under = i === SHOULDER || i === SHOULDER + 1 ? 0.09 : i === KNEE || i === KNEE + R ? 0.05 : 0;
        return [(c * dx - s * dz) / t + (h.two ? (n ? 0.035 : -0.035) : 0), max(0.04, (p[1] * T - y0) / t - under), (s * dx + c * dz) / t]; // prettier-ignore
      });
    }
    // while somebody is turned over, the hands stay side by side on them
    if (!this.turned)
      for (const o of helpers) {
        const how = o.drags ?? o.lifts,
          [a, b] = how.grips;
        if (!a || !b) continue;
        const mid = mix(a, b, 0.5),
          near = min(1, 0.62 / (hypot(mid[0], mid[2]) || 1)); // as far as arms go
        how.grips = [-0.15, 0.15].map(x => [mid[0] * near + x, mid[1], mid[2] * near]);
      }
    const m = mix(this.at[0], this.at[1], 0.5);
    l.x = (m[0] + this.off[0]) * T;
    l.z = (m[2] + this.off[1]) * T;
  }
  // Whoever is alive holds on to the arm that has them by the collar or the shoulders. It is only what that arm looks like: it carries nothing, and pulls at nobody.
  #clings(pins, helpers, dt) {
    const { at, there } = this,
      C = (this.cling ??= { i: hash(this.l.how.id % 65521, 3, 5617) < 0.5 ? 1 : 0, w: 0, to: null });
    let to = null;
    if (this.life > 0.25 && this.turned && !this.downs && this.k > 0.3)
      for (const o of helpers) {
        const h = this.hold.get(o.id),
          by = h?.how.end === 'head' ? 'shoulders' : h?.how.by;
        if (by !== 'collar' && by !== 'shoulders') continue;
        const hands = h.hands.filter(i => i !== null && pins.has(i));
        for (const i of there[WRIST + R * C.i] ? [C.i] : [0, 1])
          if (hands.length && there[WRIST + R * i] && there[ELBOW + R * i]) {
            C.i = i;
            const p = at[hands.length > 1 ? hands[i] : hands[0]],
              T = this.tall,
              v = [o.x / T - p[0], 0, o.z / T - p[2]],
              l = hypot(...v) || 1;
            to = [p[0] + (v[0] / l) * 0.13, p[1] + 0.1, p[2] + (v[2] / l) * 0.13];
          }
      }
    C.w = max(0, min(1, C.w + (to ? dt / 0.9 : -dt / 0.5)));
    if (to) C.to = to;
  }
  // The points of that arm as it goes to where it holds on: [elbow, wrist].
  #clung() {
    const { at, cling: C } = this;
    if (!(C?.w > 0) || !C.to) return null;
    const S = at[SHOULDER + C.i],
      a = apart(SHOULDER, ELBOW),
      b = apart(ELBOW, WRIST),
      w = C.w * C.w * (3 - 2 * C.w),
      v = sub(mix(at[WRIST + R * C.i], C.to, w), S),
      d = max(0.12, min(a + b - 0.01, hypot(...v))),
      u = unit(v),
      along = (a * a - b * b + d * d) / (2 * d),
      out = sqrt(max(0, a * a - along * along)),
      side = unit(sub(at[SHOULDER + C.i], at[SHOULDER + 1 - C.i])),
      pole = mix(sub(at[ELBOW + R * C.i], S), add(side, [0, 1, 0], -0.4), w),
      n = unit(add(pole, u, -dot(pole, u)));
    return [add(add(S, u, along), n, out), add(S, u, d)];
  }
  // How far hips and chest are from having their front up, about their own line; more than 0: over their right side.
  #tilts() {
    return this.#frames().map(q => {
      const f = rot(q, [0, 0, -1]),
        r = rot(q, [1, 0, 0]);
      return atan2(r[1], f[1]);
    });
  }
  // Turned on their back: hips, chest and head go round together, over whichever side they lie on, and arms and legs come after. Gives the places of those.
  #rolls(dt) {
    if (!this.roll) {
      const tilts = this.#tilts();
      if (max(...tilts.map(abs)) < 0.35) return new Map(void (this.turned = true));
      // both the same way round
      const round = tilts[1] > 0 ? 1 : -1;
      this.roll = { u: 0, t: 0, by: tilts.map(a => (a * round < -1 ? a + 2 * PI * round : a)), at: this.at.map(p => [...p]) }; // prettier-ignore
    }
    const { roll } = this;
    if (roll.t < BENDS) roll.at = this.at.map(p => [...p]); // they are still bending down to them
    const { at, by } = roll,
      h = mix(at[0], at[1], 0.5),
      c = mix(at[3], at[4], 0.5),
      axis = unit([c[0] - h[0], 0, c[2] - h[2]]),
      long = max(...by.map(abs)) / ROLLS;
    roll.t += dt;
    if (roll.t < BENDS) return new Map();
    roll.u = min(1, (roll.t - BENDS) / long);
    const u = roll.u * roll.u * (3 - 2 * roll.u),
      to = new Map();
    [
      [HIP, HIP + 1, BELLY, 17],
      [SHOULDER, SHOULDER + 1, NECK, HEAD, 18],
    ].forEach((list, n) => {
      // prettier-ignore
      const a = -by[n] * u,
        w = [...axis.map(v => v * sin(a / 2)), cos(a / 2)],
        mid = n ? c : h,
        flat = this.ground(mid[0], mid[2]) + (n ? 0.08 : 0.1),
        up = mid[1] + (flat - mid[1]) * u + 0.09 * abs(sin(a));
      for (const i of list) {
        const p = rot(w, sub(at[i], mid));
        to.set(i, [mid[0] + p[0], max(this.ground(mid[0], mid[2]) + 0.03, up + p[1]), mid[2] + p[2]]);
      }
    });
    if (roll.u >= 1) this.turned = true;
    return to;
  }
  // Which way they may go, as a yaw, if they want to go to `yaw`.
  steer(yaw) {
    const ends = [...this.hold.values()].map(h => h.hands.filter(i => i !== null)),
      mean = list => list.reduce((s, i) => add(s, this.at[i], 1 / list.length), [0, 0, 0]);
    if (!ends.length) return yaw;
    const feet = [...this.hold.values()].findIndex(h => h.how.end === 'feet'),
      lift = feet >= 0 && ends.length > 1,
      a = lift ? mean(ends[1 - feet]) : this.at[BELLY],
      b = lift ? mean(ends[feet]) : mean(ends.flat()),
      line = atan2(-(b[0] - a[0]), -(b[2] - a[2])),
      off = atan2(sin(yaw - line), cos(yaw - line));
    return line + max(-BOW, min(BOW, off));
  }
  // One small step of the points: they fall, are held together by bones and joints, and rub on the ground.
  #go(pins) {
    const { at, was, there } = this,
      keep = exp(-5 * STEP),
      fall = 9.8 * STEP * STEP,
      m = i => (pins.has(i) ? 0 : 1 / P[i][3]);
    at.forEach((p, i) => {
      const o = was[i],
        v = [0, 1, 2].map(c => max(-0.05, min(0.05, (p[c] - o[c]) * keep)));
      was[i] = [...p];
      for (let c = 0; c < 3; c++) p[c] += v[c];
      p[1] -= fall;
    });
    const pull = (i, j, least, most, by = 1) => {
      if (!there[i] || !there[j]) return;
      const a = at[i],
        b = at[j],
        d = sub(b, a),
        l = hypot(...d) || 1e-6,
        to = l < least ? least : l > most ? most : l,
        w = m(i) + m(j);
      if (to === l || !w) return;
      const k = ((l - to) / l / w) * by;
      for (let c = 0; c < 3; c++) {
        a[c] += d[c] * k * m(i);
        b[c] -= d[c] * k * m(j);
      }
    };
    // some one way and the others back, so that nobody pulls themselves along
    const both = (d, k, ...list) => {
      for (const [i, w] of list) if (m(i)) for (let c = 0; c < 3; c++) at[i][c] += d[c] * k * w; // prettier-ignore
    };
    // whatever way they fell, joints that were bent too far go back slowly
    const firm = min(1, 0.05 + this.t * 0.7);
    for (let n = 0; n < 14; n++) {
      for (const [i, p] of pins) at[i] = [...p];
      for (const [i, j, a, b] of JOINTS) pull(i, j, a, b, firm);
      for (const [i, j, a] of BONES) pull(i, j, a, a);
      // a knee bends one way only, and a thigh does not go far behind the back
      const F = frame(at[0], at[1], sub(at[2], mix(at[0], at[1], 0.5))),
        front = rot(F, [0, 0, -1]);
      for (const i of [0, 1]) {
        const [h, kn, an] = [i, KNEE + R * i, ANKLE + R * i];
        if (!there[kn]) continue;
        const thigh = sub(at[kn], at[h]),
          far = dot(thigh, front);
        if (far < -0.16) both(front, ((-0.16 - far) / 3) * firm, [kn, 1], [h, -0.5], [2, -0.5]);
        if (!there[an]) continue;
        const bend = dot(sub(at[kn], mix(at[h], at[an], 0.545)), front);
        if (bend < 0) both(front, (-bend / 3) * firm, [kn, 1], [h, -0.45], [an, -0.55]);
      }
      // the back is not wrung, and their front stays up
      const G = frame(at[3], at[4], sub(mix(at[3], at[4], 0.5), at[2])),
        h = mix(at[0], at[1], 0.5),
        c = mix(at[3], at[4], 0.5),
        u = unit(sub(c, h)),
        [r1, r2] = [rot(F, [1, 0, 0]), rot(G, [1, 0, 0])],
        wrung = dot(cross(r1, r2), u),
        spin = (list, mid, a) => {
          for (const i of list) if (m(i)) at[i] = add(at[i], cross(u, sub(at[i], mid)), a);
        },
        chest = [SHOULDER, SHOULDER + 1, 18],
        hips = [HIP, HIP + 1, 17];
      if (abs(wrung) > 0.25) {
        const a = (wrung - 0.25 * Math.sign(wrung)) * 0.35 * firm;
        spin(chest, c, -a);
        spin(hips, h, a);
      }
      if (this.turned)
        for (const [r, list, mid] of [
          [r1, hips, h],
          [r2, chest, c],
        ])
          // prettier-ignore
          if (abs(r[1]) > 0.2) spin(list, mid, (r[1] - 0.2 * Math.sign(r[1])) * -0.25 * firm);
      // no leg over the other, no arm over the chest
      const right = r1,
        across = r2;
      for (const [i, w] of [
        [KNEE, 0.1],
        [ANKLE, 0.08],
      ]) {
        // prettier-ignore
        const d = w - dot(sub(at[i + R], at[i]), right);
        if (d > 0 && there[i] && there[i + R]) both(right, (d / 3) * firm, [i + R, 1], [i, -1]);
      }
      for (const x of [0, 1])
        for (const i of [ELBOW, WRIST]) {
          const d = (dot(sub(at[i + R * x], at[SHOULDER + x]), across) * (x ? 1 : -1) + 0.04) * -1;
          if (d > 0 && there[i + R * x]) both(across, (d / 3) * firm * (x ? 1 : -1), [i + R * x, 1], [SHOULDER + x, -0.3]); // prettier-ignore
        }
      at.forEach((p, i) => {
        if (!there[i]) return;
        const g = this.ground(p[0], p[2]) + P[i][2];
        if (p[1] < g) p[1] = g;
      });
    }
    at.forEach((p, i) => {
      // nothing is flung about
      const d = sub(p, was[i]),
        far = hypot(...d);
      if (far > FAST && !pins.has(i)) for (let c = 0; c < 3; c++) p[c] = was[i][c] + (d[c] / far) * FAST;
      if (!there[i]) return;
      if (p[1] < this.ground(p[0], p[2]) + P[i][2] + 0.004) {
        const f = 0.35;
        was[i] = [p[0] - (p[0] - was[i][0]) * f, p[1], p[2] - (p[2] - was[i][2]) * f];
      }
    });
  }
  write(out, o) {
    const { at: p, q, l, tall, from: F0 } = this,
      [H, C] = this.#frames(),
      turn = qy(-l.yaw),
      origin = [l.x / tall, (l.y ?? this.ground(l.x / tall, l.z / tall) * tall) / tall, l.z / tall],
      J = [];
    const were = q.map(v => v);
    q[PART.hips] = one(times(H, this.hips));
    q[PART.chest] = one(times(C, this.chest));
    const arm = this.#clung(),
      e = arm && ELBOW + R * this.cling.i,
      kept = arm && [p[e], p[e + 1]];
    if (arm) [p[e], p[e + 1]] = arm;
    const ways = this.#ways();
    if (arm) [p[e], p[e + 1]] = kept;
    ways.forEach(([i, parent, d], n) => {
      if (isGone(F0, i)) return;
      const dad = isGone(F0, parent) ? PART.hips : parent,
        // as it was against what carries it, and from there the shortest turn to where it goes now
        carried = times(q[dad], times(back(were[dad]), were[i])),
        old = rot(times(q[dad], back(were[dad])), this.arms[n][2]);
      q[i] = one(times(from(unit(old), d), carried));
    });
    this.arms = ways;
    for (const i of [0, 1])
      if (!isGone(F0, PART.handL + i)) {
        const f = PART.foreL + i,
          h = PART.handL + i;
        q[h] = one(times(q[f], times(back(were[f]), were[h])));
      }
    const mid = mix(p[0], p[1], 0.5);
    J[PART.hips] = add(mid, rot(q[PART.hips], [0, 0.02, 0]));
    for (const [i, dad] of [
      [10, 0],
      [1, 0],
      [2, 0],
      [3, 1],
      [4, 2],
      [13, 3],
      [14, 4],
      [5, 10],
      [6, 10],
      [7, 5],
      [8, 6],
      [11, 7],
      [12, 8],
      [9, 10],
    ])
      // prettier-ignore
      J[i] = add(J[dad], rot(q[dad], OFF[i]));
    const put = (i, r, turned, joint) => {
      const at = rot(turn, sub(joint, origin)),
        w = times(turn, turned),
        s = rot(w, r);
      out.set(w, o + i * 8);
      for (let c = 0; c < 3; c++) out[o + i * 8 + 4 + c] = at[c] - s[c];
      out[o + i * 8 + 7] = F0[i * 8 + 7];
    };
    const FROM = [-1, 0, 0, 1, 2, 10, 10, 5, 6, 10, 0, 7, 8, 3, 4];
    for (let i = 0; i < 15; i++) {
      if (!isGone(F0, i)) {
        put(i, JOINT[i], q[i], J[i]);
        continue;
      }
      // a stump: a point that goes with what is left above it
      let dad = FROM[i];
      while (dad >= 0 && isGone(F0, dad)) dad = FROM[dad];
      const dot0 = moved(F0, 0, i, JOINT[i]),
        d = max(0, dad) * 8,
        Q = [...F0.subarray(d, d + 4)],
        r = rot(back(Q), sub(dot0, [F0[d + 4], F0[d + 5], F0[d + 6]])),
        to = rot(turn, sub(add(J[max(0, dad)], rot(q[max(0, dad)], sub(r, JOINT[max(0, dad)]))), origin));
      for (let c = 0; c < 8; c++) out[o + i * 8 + c] = F0[i * 8 + c];
      for (let c = 0; c < 3; c++) out[o + i * 8 + 4 + c] += to[c] - dot0[c];
    }
    // what they still have in their hand stays in it
    const g = PART.grip * 8,
      h = PART.handR * 8;
    if (isGone(F0, PART.handR) || isGone(F0, PART.grip))
      for (let c = 0; c < 8; c++) out[o + g + c] = (isGone(F0, PART.grip) ? F0 : out)[(isGone(F0, PART.grip) ? g : o + h) + c]; // prettier-ignore
    else {
      const Q = [...F0.subarray(h, h + 4)],
        G = times(back(Q), [...F0.subarray(g, g + 4)]),
        shift = rot(back(Q), sub([...F0.subarray(g + 4, g + 7)], [...F0.subarray(h + 4, h + 7)])),
        N = [...out.subarray(o + h, o + h + 4)],
        s = rot(N, shift);
      out.set(times(N, G), o + g);
      for (let c = 0; c < 3; c++) out[o + g + 4 + c] = out[o + h + 4 + c] + s[c];
      out[o + g + 7] = F0[g + 7];
    }
    return out;
  }
  // Whether nothing moves any more.
  get still() {
    return this.at.every((p, i) => hypot(...sub(p, this.was[i])) / STEP < 0.03);
  }
  rest() {
    const pose = new Float32Array(PARTS * 8);
    this.write(pose, 0);
    this.l.pose = pose;
    return pose;
  }
}
