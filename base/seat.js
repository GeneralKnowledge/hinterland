// Sitting on things, not in them. What can be sat on says where: a seat is
//   { x, y, z: the top of it, where the middle of somebody sits, in the world; lip: how far in front of that its edge is; floor: how high the ground
//     under their feet is, if whoever draws them does not know }
// and `Seated` puts a sitting body there: hips on top, thighs over the edge, feet on the ground, or hanging if it is too far down.
//   seatOn('stool', { x, y, z, yaw })          for something from goods.js or homestead.js that stands there; yaw: the way they look, as a body's
//   seatOn('bench', { x, y, z, yaw }, 0.4)     0.4 m to their right of its middle
//   { ..., astride: 0.3 }                     on somebody's back, the feet so far out to either side
//   seat: 'bench'                             one of SEATS, or [high, lip], right where they are
//   seatOn(1.2, ...)                           anything else that is so high; or [high, lip]
// One of a crowd has it as `seat`, with a movement in which one sits (act: 'sitting-idle', or a use from uses.js that sits); so has a Doer (doer.js).
import { PART, JOINT, OFF } from './moves.js';
import { bones, add, sub, unit } from './grips.js';

// How high things are to sit on, and how far their edge is from where one sits.
export const SEATS = {
  stool: [0.42, 0.17],
  bench: [0.44, 0.16],
  stump: [0.45, 0.24],
  trunk: [0.39, 0.15],
  porch: [0.455, 0.18],
};
export function seatOn(kind, { x, y, z, yaw = 0 }, along = 0) {
  const [high, lip] = Array.isArray(kind) ? kind : (SEATS[kind] ?? [kind, 0.17]);
  return { x: x + Math.cos(yaw) * along, y: y + high, z: z - Math.sin(yaw) * along, lip, floor: y };
}
const { hypot, max, min, sin, cos } = Math,
  THIGH = hypot(...OFF[PART.shinL]),
  SHIN = hypot(...OFF[PART.footL]),
  UNDER = 0.125, // from the joint of the hip down to what is sat on
  ANKLE = JOINT[PART.footL][1],
  CALF = 0.085; // how far a knee has to be past an edge for the leg to hang free of it
const rot = (a, i, [x, y, z]) => {
  const p = 3 + i * 4,
    [X, Y, Z, W] = [a[p], a[p + 1], a[p + 2], a[p + 3]],
    k = 2 / (X * X + Y * Y + Z * Z + W * W || 1),
    u = k * (Y * z - Z * y),
    v = k * (Z * x - X * z),
    w = k * (X * y - Y * x);
  return [x + W * u + Y * w - Z * v, y + W * v + Z * u - X * w, z + W * w + X * v - Y * u];
};
export class Seated {
  constructor(id = 0) {
    this.id = id;
    this.k = 0;
    this.by = [0, 0, 0]; // how far the hips have been moved, for whoever has to find the hands again
    this.t = id * 1.7;
  }
  // M: the Moves; a: a pose, not yet written out. how: 'seat', 'ground' or null, by what they are doing. seat: as above but in the body's own space
  // (home() below), or null if nobody said what they sit on; floor(x, z): how high the ground is there, in the same space.
  pose(M, a, dt, how, seat, floor = () => 0) {
    const on = how === 'ground' || (how === 'seat' && seat && hypot(seat.x, seat.z) < 1.3);
    if (on) Object.assign(this, { how, seat });
    this.k += ((on ? 1 : 0) - this.k) * (dt > 0 && this.seen ? 1 - Math.exp(-dt * 7) : 1);
    this.seen = true;
    this.t += dt;
    const { k } = this;
    this.by = [0, 0, 0];
    if (k < 0.01) return;
    const hips = add(JOINT[0], [a[0], a[1], a[2]]),
      joint = i => add(hips, rot(a, 0, OFF[PART.thighL + i])),
      legs = [0, 1].map(i => {
        const h = joint(i),
          n = add(h, rot(a, PART.thighL + i, OFF[PART.shinL + i]));
        return { h, n, f: add(n, rot(a, PART.shinL + i, OFF[PART.footL + i])) };
      });
    if (this.how === 'ground') {
      // the recording sits a little way into the ground
      this.by[1] = max(0, floor(0, hips[2]) + UNDER - 0.01 - legs[0].h[1]) * k;
      a[1] += this.by[1];
      legs.forEach((l, i) => this.#leg(M, a, i, add(l.h, this.by), [l.f[0], max(l.f[1], floor(l.f[0], l.f[2]) + ANKLE), l.f[2]], [0, 1, -0.4], k)); // prettier-ignore
      return;
    }
    const s = this.seat,
      y = s.y + UNDER,
      ground = floor(s.x, s.z - s.lip - 0.2),
      drop = y - ground - ANKLE - SHIN, // how much higher the hips are than knees over feet that stand
      hangs = drop > THIGH * 0.42,
      dip = hangs ? THIGH * 0.12 : max(-THIGH * 0.72, drop),
      far = Math.sqrt(THIGH * THIGH - dip * dip),
      back = max(0, s.lip + CALF - far), // so near the edge that the knees are past it
      to = [s.x, y, s.z - back],
      mid = [hips[0], legs[0].h[1], hips[2]];
    this.by = sub(to, mid).map(v => v * k);
    for (let i = 0; i < 3; i++) a[i] += this.by[i];
    if (s.astride)
      // a leg to either side of whoever carries them, the heels down
      return legs.forEach((l, i) => {
        const h = add(l.h, this.by),
          e = i ? -1 : 1,
          w = Math.sign(l.h[0]) || e;
        this.#leg(M, a, i, h, [w * s.astride, h[1] - 0.68, h[2] - 0.12], [w * 1.2, 0.3, -1], k, 0.1);
      });
    legs.forEach((l, i) => {
      const h = add(l.h, this.by),
        // knees and feet are as far apart as they were
        n = [h[0] + l.n[0] - l.h[0], h[1] - dip, h[2] - far],
        // hanging legs swing a little, each for itself, and never back under the edge
        swing = hangs
          ? 0.05 + 0.05 * sin(this.t * (1.1 + 0.13 * i) + i * 2 + this.id)
          : min(0.12, 0.04 + 0.05 * i),
        f = [
          n[0] + (l.f[0] - l.n[0]) * 0.6,
          hangs ? n[1] - SHIN * cos(swing * 2.5) : ground + ANKLE,
          n[2] - swing,
        ];
      this.#leg(M, a, i, h, f, [l.n[0] - l.h[0], 1, -1], k, hangs ? 0.35 : 0);
    });
  }
  // One leg from the hip h to an ankle at f, its knee towards pole. toes: how far they point down.
  #leg(M, a, i, h, f, pole, k, toes = 0) {
    const [n, e] = bones(h, f, THIGH, SHIN, pole),
      X = [1, 0, 0];
    M.point(a, PART.thighL + i, unit(sub(n, h)), X, k);
    M.point(a, PART.shinL + i, unit(sub(e, n)), X, k);
    M.point(a, PART.footL + i, [0, -cos(toes), sin(toes)], X, k);
  }
}
// A seat as somebody at { x, y, z, yaw } sees it, who is `tall`.
export function home(s, { x, y, z, yaw }, tall = 1) {
  if (typeof s === 'string' || Array.isArray(s)) s = seatOn(s, { x, y, z, yaw });
  if (s?.y === undefined) return null;
  const [c, n] = [cos(yaw), sin(yaw)],
    [u, v] = [(s.x - x) / tall, (s.z - z) / tall];
  return { x: c * u - n * v, y: (s.y - y) / tall, z: n * u + c * v, lip: s.lip / tall, floor: s.floor === undefined ? undefined : (s.floor - y) / tall }; // prettier-ignore
}
