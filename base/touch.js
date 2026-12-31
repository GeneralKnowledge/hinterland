// Hands, and shoulders, on something that stands in the world: a pole on the shoulder, a barrel that is rolled, a wheel, a door, the neck of a donkey. Whoever
// draws the thing knows where it is; the body goes to it, whatever else it is doing: the back bends as far as it has to, the arms reach, the fingers close.
//   touch: { hands: [left, right], load, most }     on somebody in the crowd's list
//     a hand   { x, y, z, way, r } in the world, metres. way: which way what it holds runs, [x, y, z]; r: how thick it is (its radius);
//              flat: true and it lies on something, and way is where the surface looks; or null: that hand is free
//     load     { x, y, z, way, r }: any point of a pole that lies on a shoulder, and which way it runs. The knees give until it does lie there, the head
//              goes out of its way, and the hand of that side is on it. y: its middle. How high it may be: TOP times how tall they are, plus r
//     most     how far the back may bend for it, 0.8 unless said
// on(thing, points) makes such places from a thing that stands somewhere: { x, y, z, yaw, pitch, roll } and [[right, up, back], ...] in its own frame.
import { PART, JOINT, OFF } from './moves.js';
import { BODY, REACH, chest, shoulder } from './atwork.js';
import { add, sub, unit, arm } from './grips.js';
import { bent } from './uses.js';
import { legOf, leg } from './seat.js';

const { hypot, max, min, cos, sin } = Math;
// How high the top of a shoulder is on somebody 1.8 m tall, and how far from their middle something rests on it.
export const TOP = 1.468,
  ASIDE = 0.14;
const UPPER = [10, 9, 5, 6, 7, 8, 11, 12],
  // over whatever thickness a palm lies on
  GIVES = 0.16; // how far the knees go down for a load; whoever is taller than that carries it badly

export function on({ x, y, z, yaw = 0, pitch = 0 }, points, way = [0, 0, -1], more) {
  const c = cos(yaw),
    s = sin(yaw),
    cp = cos(pitch),
    sp = sin(pitch),
    turn = ([a, b, d]) => {
      const e = cp * b - sp * d,
        f = sp * b + cp * d;
      return [c * a + s * f, e, c * f - s * a];
    },
    w = turn(way);
  return points.map(p => {
    const q = p && turn(p);
    return q && { x: x + q[0], y: y + q[1], z: z + q[2], way: p.way ? turn(p.way) : w, ...more };
  });
}
export class Touch {
  constructor() {
    this.w = [0, 0];
    this.k = 0;
    this.lean = this.turn = 0;
    this.arms = [null, null];
    this.was = [null, null];
    this.shut = [-1, -1];
  }
  // Whether anything of it is still to be seen.
  get still() {
    return this.k > 0.01 || this.w[0] > 0.01 || this.w[1] > 0.01;
  }
  // M: the Moves; a: the pose; T: what they touch, or nothing any more; k: where they are drawn { x, y, z, yaw }; bend(M, a, i, g, w): AtWork's arm().
  pose(M, a, dt, T, k, tall, bend) {
    const c = cos(k.yaw),
      s = sin(k.yaw),
      dir = ([x, y, z]) => unit([c * x - s * z, y, s * x + c * z]),
      home = p => {
        const [u, v] = [(p.x - k.x) / tall, (p.z - k.z) / tall];
        return { at: [c * u - s * v, (p.y - k.y) / tall, s * u + c * v], way: dir(p.way ?? [0, 1, 0]), r: (p.r ?? 0.015) / tall, flat: p.flat, either: !p.flat }; // prettier-ignore
      },
      e = n => (dt > 0 && this.seen ? 1 - Math.exp(-dt * n) : 1),
      want = [0, 1].map(i => (T?.hands?.[i] ? home(T.hands[i]) : null));
    this.k += ((T?.load ? 1 : 0) - this.k) * e(8);
    if (T?.load) this.load = home(T.load);
    if (this.k > 0.01 && this.load) {
      const { at, way, r } = this.load,
        to = z => add(at, way, Math.abs(way[2]) > 0.2 ? (z - at[2]) / way[2] : 0),
        i = to(0)[0] > 0 ? 1 : 0,
        side = i ? 1 : -1;
      this.#under(M, a, to(shoulder(a, i)[2])[1] - r, side);
      if (T?.load && !want[i]) want[i] = { at: to(-0.27), way, r, either: true };
    }
    const least = want.filter(Boolean);
    let lean = 0,
      turn = 0;
    const hinge = chest(a);
    if (least.length) {
      const m = least.reduce((q, g) => add(q, g.at, 1 / least.length), [0, 0, 0]);
      if (!this.load || !T.load) turn = max(-0.5, min(0.5, 0.5 * Math.atan2(m[0], 0.3 - m[2])));
      for (let n = 0; n < 5; n++) {
        const short = max(...want.map((g, i) => (g ? hypot(...sub(g.at, bent(shoulder(a, i, hinge), hinge, lean, turn))) - REACH * 0.95 : 0))); // prettier-ignore
        if (short < 0.004) break;
        lean = min(T.most ?? 0.8, lean + short * 1.5);
      }
    }
    this.lean += (lean - this.lean) * e(9);
    this.turn += (turn - this.turn) * e(9);
    if (this.lean > 0.002 || Math.abs(this.turn) > 0.002) {
      M.turn(a, UPPER, -this.lean);
      M.turn(a, UPPER, -this.turn, 1);
      a[2] += 0.13 * this.lean;
    }
    for (const i of [0, 1]) {
      const g = want[i];
      this.shut[i] = -1;
      let to = 0;
      if (g) {
        const q = (this.arms[i] = arm(shoulder(a, i), i ? 1 : -1, g, BODY, this.arms[i]));
        // what cannot be reached is let go of
        to = max(0, min(1, (0.14 - q.miss) / 0.08));
        if (!g.flat) this.shut[i] = g.r;
      }
      this.w[i] += (to - this.w[i]) * e(10);
      if (this.arms[i] && this.w[i] > 0.01) bend(M, a, i, this.arms[i], this.w[i]);
      else this.arms[i] = null;
    }
    this.seen = true;
  }
  // Down in the knees until the top of the shoulder is at y; the feet stay where they are.
  #under(M, a, y, side) {
    const i = side > 0 ? 1 : 0,
      { k } = this;
    // the back upright first, and a little away from the load
    M.spin(a, [PART.chest, ...UPPER.slice(1)], [0, 0, 1], -0.03 * side * k);
    M.spin(a, [PART.head], [0, 0, 1], -0.13 * side * k);
    const down = max(0, min(GIVES, shoulder(a, i)[1] + TOP - JOINT[PART.armL][1] - y)) * k;
    if (down < 0.002) return;
    const legs = [0, 1].map(j => legOf(a, j));
    a[1] -= down;
    legs.forEach((l, j) => leg(M, a, j, add(l.h, [0, -down, 0]), l.f, [0, 0, -1], 1, null));
  }
}
