// Sword and shield at once: where both are held, so that the blade never lies through the boards. The movements were recorded of people without a shield, so moves.js asks here:
//   on guard   the shield stands in front, and what is in the other hand lies beside its edge, or at shoulder height over its rim with the point at whoever it is
//   a cut      the shield swings aside like a door while they strike, and comes back in front of them straight after: that is when they can be hit
//   a thrust   past the edge or over the rim, if it can go there; the shield gives way only as far as it has to
// and whatever else they do, the hand is turned until the blade is clear. Who strikes when, and what a blow meets, is not decided here: an open shield simply is not in the way.
import { BOARD } from './boards.js';
import { during, TAKES } from './swing.js';
import { hash } from './random.js';

const ARM_L = 5,
  ARM_R = 6,
  FORE_L = 7,
  CHEST = 10,
  HAND_L = 11,
  HAND_R = 12,
  UP = 0.36, // TALL of rig.js, which needs boards.js
  LOW = 0.76,
  WIDE = 0.33,
  ROUND = 0.325,
  // how far what they hold reaches beyond the fist
  LONG = { 1: 1.4, 4: 0.93, 5: 0.66, 8: 0.4 },
  SPEAR = 1,
  BUTT = 0.79, // how much of a spear is behind the fist
  { min, max, hypot, sqrt, exp, abs } = Math;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
  add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = v => {
    const l = hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  },
  clamp = v => max(0, min(1, v)),
  smooth = v => v * v * (3 - 2 * v);
// Where the shield arm is: the hand as seen from that shoulder, which way the forearm goes, and where its inner side looks.
const FRONT = { hand: [0.2, -0.22, -0.42], along: [0.93, 0.14, -0.2], back: [0.2, -0.16, 1] },
  OPEN = { hand: [-0.3, -0.34, -0.06], along: [-0.2, 0.06, -1], back: [1, 0, -0.15] },
  // where the other fist is as seen from its own shoulder, and which way the blade goes
  BESIDE = { hand: [0.2, -0.3, -0.16], way: [0.08, 0.42, -0.9] },
  OVER = { hand: [0.12, 0.2, -0.06], way: [-0.14, -0.02, -1] };
// The boards, out of the three directions of a forearm: { at, out, across, down }
export function boards(elbow, along, back, tall) {
  const Y = unit(along).map(v => -v),
    X = unit(add(back, Y, -dot(back, Y))),
    Z = cross(X, Y);
  return { at: add(add(elbow, Y, BOARD.at[1] - 1.13), X, BOARD.at[0] + 0.222), out: X.map(v => -v), across: Y, down: Z, tall }; // prettier-ignore
}
// How far along a thing from a to b goes through them, 0 at a to 1 at b, or -1. near: how much room there has to be besides.
export function pierced(B, a, b, near = 0) {
  const N = 14;
  let was = null;
  for (let i = 0; i <= N; i++) {
    const e = [0, 1, 2].map(c => a[c] + ((b[c] - a[c]) * i) / N - B.at[c]),
      u = dot(e, B.across),
      v = dot(e, B.down),
      d = dot(e, B.out) + (B.tall ? 0.9 * u * u : 0),
      on = B.tall
        ? abs(u) < WIDE + near && v > -UP - near && v < LOW + near
        : u * u + v * v < (ROUND + near) ** 2;
    if (on && (abs(d) < near * 0.6 || (was !== null && was * d < 0))) return i / N;
    was = on ? d : null;
  }
  return -1;
}
const SIDES = [[1, 0.3, 0], [0.3, 1, 0], [0, 1, 0.6], [1, 0, 0.6], [-0.4, 1, 0]]; // prettier-ignore
const shieldArm = (k, low) => ({
  hand: add(mix(FRONT.hand, OPEN.hand, k), [0, -low, 0]),
  along: mix(FRONT.along, OPEN.along, k),
  back: mix(FRONT.back, OPEN.back, k),
});
// The ways of giving room for a blow, the least first: [how far open, how much lower]
const ROOM = [
  [0, 0],
  [0, 0.14],
  [0.3, 0.1],
  [0.55, 0],
  [0.55, 0.2],
  [1, 0],
  [1, 0.25],
];
// Which of them a blow of swing.js needs: nothing it goes through on its way there and back.
function room(s, tall) {
  let best = ROOM[5],
    least = 99;
  for (const r of ROOM) {
    const A = shieldArm(...r);
    let n = 0;
    for (let i = 0; i <= 16; i++) {
      const q = during(s, (i / 16) * (s.lands + TAKES * 0.7)),
        c = Math.cos(q.turn),
        z = Math.sin(q.turn),
        S = [-0.185 * c, 1.42 - q.go[1], 0.185 * z - 0.45 * Math.sin(q.lean) - q.go[0]],
        turn = ([x, y, w], k) => (k ? [x * c + w * z, y, -x * z + w * c] : [x, y, w]),
        H = add(S, turn(A.hand, r[0]));
      if (q.w > 0.3 && pierced(boards(add(H, unit(turn(A.along, r[0])), -0.241), turn(A.along, r[0]), turn(A.back, r[0]), tall), q.hand, q.tip, 0.03) >= 0) n++; // prettier-ignore
    }
    if (n < least) {
      least = n;
      best = r;
    }
    if (!n) break;
  }
  return best;
}
export const holds = p => LONG[p.gear] && !p.plays && !p.mixes && !p.tug && !p.kneel && !p.down;
export class Shielded {
  constructor(id) {
    this.id = id;
    this.w = this.open = this.low = this.off = 0; // on guard; the shield aside, and lower; how far the hand is turned away
    this.high = hash(id, 3, 77) < 0.4 ? 1 : 0;
    this.up = this.high;
    this.n = 0;
  }
  // The arm with the weapon, before a blow takes it over. on: whether they are on guard at all; busy: a recorded blow has that arm; wall: they stand in one, shoulder to shoulder.
  weapon(moves, a, dt, out, o, { on, busy, wall, strokes, spear }) {
    this.w += ((on ? 1 : 0) - this.w) * (1 - exp(-dt * 9));
    this.arm = (this.arm ?? 0) + ((busy ? 0 : 1) - (this.arm ?? 0)) * (1 - exp(-dt * (busy ? 30 : 9)));
    // not always the same one
    if (strokes !== this.n) {
      this.n = strokes;
      this.high = hash(this.id, strokes, 78) < 0.4 ? 1 : 0;
    }
    this.up += ((wall ? 1 : this.high) - this.up) * (1 - exp(-dt * 6));
    const k = this.w * this.arm;
    if (k < 0.01) return;
    moves.write(a, out, o);
    const j = ARM_R * 3,
      u = smooth(clamp(this.up)),
      S = [moves.at[j], moves.at[j + 1], moves.at[j + 2]];
    moves.reach(
      a,
      1,
      add(S, mix(BESIDE.hand, OVER.hand, u)),
      mix([0.7, -0.6, 0.5], [0.9, -0.1, 0.5], u),
      out,
      o,
      k,
    );
    if (!spear) moves.along(a, HAND_R, mix(BESIDE.way, OVER.way, u), k);
  }
  // The arm with the shield. blow: the swing that is under way, or true for a recorded one; left: seconds until it has landed, less than nothing afterwards.
  // ward: how much of the arm is holding the shield against something already.
  shield(moves, a, dt, out, o, { blow, left, ward, tall }) {
    let to = [0, 0];
    if (blow && left > -0.24) {
      if (this.of !== blow) this.room = blow === true ? ROOM[5] : room(blow, tall);
      this.of = blow;
      to = this.room;
    } else this.of = null;
    const quick = 1 - exp(-dt * (to[0] > this.open ? 16 : 8));
    this.open += (to[0] - this.open) * quick;
    this.low += (to[1] - this.low) * quick;
    const k = this.w * (1 - ward);
    if (k < 0.01) return;
    moves.write(a, out, o);
    const q = o + CHEST * 8,
      [X, Y, Z, W] = [out[q], out[q + 1], out[q + 2], out[q + 3]],
      u = this.open,
      // aside means beside them, however they have turned
      about = v => {
        const t = [2 * (Y * v[2] - Z * v[1]), 2 * (Z * v[0] - X * v[2]), 2 * (X * v[1] - Y * v[0])];
        return mix(v, [v[0] + W * t[0] + Y * t[2] - Z * t[1], v[1] + W * t[1] + Z * t[0] - X * t[2], v[2] + W * t[2] + X * t[1] - Y * t[0]], u); // prettier-ignore
      },
      A = shieldArm(u, this.low),
      j = ARM_L * 3,
      along = about(A.along),
      back = about(A.back);
    moves.reach(a, 0, add([moves.at[j], moves.at[j + 1], moves.at[j + 2]], about(A.hand)), [-0.9, -0.6, 0.15], out, o, k); // prettier-ignore
    moves.point(a, FORE_L, along, back, k);
    moves.point(a, HAND_L, along, back, k);
  }
  // Last of all: whether what they hold is clear of it, and if not, the hand turns until it is. A spear is laid by spear() below.
  clear(moves, a, dt, out, o, { gear, tall }) {
    this.B = null;
    if (!LONG[gear]) return;
    moves.write(a, out, o);
    const at = i => [moves.at[i * 3], moves.at[i * 3 + 1], moves.at[i * 3 + 2]],
      dir = (part, v) => {
        const q = 3 + part * 4,
          [x, y, z, w] = [a[q], a[q + 1], a[q + 2], a[q + 3]],
          t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
        return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; // prettier-ignore
      };
    this.B = boards(at(FORE_L), dir(FORE_L, [0, -1, 0]), dir(FORE_L, [1, 0, 0]), tall);
    this.fist = add(at(HAND_R), dir(HAND_R, [0, -0.05, 0]));
    if (gear === SPEAR) return;
    const w = this.#turned(dir(HAND_R, [0, 0, -1]), dt, LONG[gear], 0);
    if (w) moves.along(a, HAND_R, w);
  }
  // Which way a spear lies that should lie along `way`.
  spear(way, dt) {
    return (this.B && this.#turned(unit(way), dt, LONG[SPEAR], BUTT)) || way;
  }
  // The nearest way to `way` that is clear of the boards, or null if that is.
  #turned(way, dt, long, butt) {
    const { B, fist } = this,
      bad = (w, near) => pierced(B, add(fist, w, -butt), add(fist, w, long), near) >= 0;
    let to = 0;
    if (bad(way, 0.025)) {
      // to the right, up, or both: whatever is the shortest
      search: for (let g = 0.12; g < 1.9; g += 0.12)
        for (let i = 0; i < SIDES.length; i++) {
          const n = (i + (this.by ?? 0)) % SIDES.length,
            t = unit(add(SIDES[n], way, -dot(SIDES[n], way)));
          if (bad(unit(add(way.map(v => v * Math.cos(g)), t, Math.sin(g))), 0.025)) continue; // prettier-ignore
          this.by = n;
          this.to = SIDES[n];
          to = g;
          break search;
        }
    }
    this.off = to > this.off ? to : this.off + (to - this.off) * (1 - exp(-dt * 7));
    if (this.off < 0.01 || !this.to) return null;
    const t = unit(add(this.to, way, -dot(this.to, way))),
      w = unit(add(way.map(v => v * Math.cos(this.off)), t, Math.sin(this.off))); // prettier-ignore
    // turned back only as far as that is clear too
    if (!to && bad(w, 0)) return ((this.off = 0), null);
    return w;
  }
}
