// How somebody goes up a ladder, and how they bear or push something together with others: poses that are held for as long as somebody asks for them (moves.js, HOLDS).
//   climbs { at, tilt }        at: how many rungs they have gone, tilt: how far the ladder leans
//   hefts { hands: [left, right], lean, give }   where their hands are, in their own space (x to the right, y up, z back); lean: how far they lean into it
import { PART } from './moves.js';

const { sin, cos, max } = Math;
export function climbs(moves, a, k, { at = 0, tilt = 0.28, hangs = 0 }, t, out, o) {
  const s = sin(at * 3.1416), // right foot and left hand up, then the others
    { point } = moves,
    leg = (part, way) => point.call(moves, a, part, way, [1, 0, 0], k),
    back = [0, -cos(tilt), sin(tilt)],
    turn = 0.12 * s;
  point.call(moves, a, PART.hips, [0.05 * s, back[1], back[2]], [1, 0, turn], k);
  point.call(moves, a, PART.chest, [-0.05 * s, -cos(tilt + 0.08), sin(tilt + 0.08)], [1, 0, -turn], k);
  point.call(moves, a, PART.head, [0, -cos(0.34), -sin(0.34)], [1, 0, 0], k); // looking up
  for (const e of [-1, 1]) {
    const u = 0.5 + 0.5 * s * e, // 1: this foot is the one further up
      [thigh, shin, foot] =
        e < 0 ? [PART.thighL, PART.shinL, PART.footL] : [PART.thighR, PART.shinR, PART.footR];
    leg(thigh, [0.14 * e, -0.95 + 0.5 * u, -0.1 - 0.72 * u]);
    leg(shin, [0.02 * e, -0.96 + 0.08 * u, 0.2 + 0.28 * u]);
    if (foot !== undefined) leg(foot, [0, -1, -0.1]);
  }
  a[0] *= 1 - k;
  a[1] = a[1] * (1 - k) - 0.05 * k;
  a[2] = a[2] * (1 - k) + 0.12 * k;
  for (const side of [0, 1]) {
    const e = side ? 1 : -1,
      u = 0.5 - 0.5 * s * e;
    moves.reach(a, side, [0.2 * e, 1.42 + 0.3 * u - 0.1 * hangs, -0.36 - 0.1 * u], [0.5 * e, -0.9, 0.3], out, o, k); // prettier-ignore
  }
}
export function hefts(moves, a, k, { hands, lean = 0, give = 0 }, t, out, o) {
  if (lean) {
    const down = f => [0, -cos(lean * f), sin(lean * f)];
    moves.point(a, PART.hips, down(0.5), [1, 0, 0], k);
    moves.point(a, PART.chest, down(1), [1, 0, 0], k);
    a[1] -= 0.06 * k * max(0, lean);
  }
  hands.forEach((to, side) => {
    if (!to) return;
    const e = side ? 1 : -1;
    moves.reach(a, side, [to[0], to[1], to[2] + give], [0.6 * e, -0.9, 0.35], out, o, k);
  });
}
