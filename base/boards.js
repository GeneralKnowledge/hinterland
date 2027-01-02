// A shield on the arm stays outside whoever carries it. What people do with their arms was recorded of people without one, and the boards go wherever the forearm goes:
// across the belly they would lie flat through it. So whenever they come near the trunk or a leg, the arm is brought round to where a shield is held, in front and a
// little to the left, by as much as it takes. moves.js asks for it last, when everything else has had its say.

// Where the shield sits on the left forearm at rest, facing outwards; crowd.js draws it there.
export const BOARD = { at: [-0.3, 1.0, 0], out: [-1, 0, 0], r: 0.33 };
// What of `wear` is one: WEAR.shield and WEAR.tall of crowd.js.
export const BOARDS = 128 | 8388608;
// As PART in moves.js, which needs this file and so cannot be asked.
const PART = {
  hips: 0,
  thighL: 1,
  thighR: 2,
  shinL: 3,
  shinR: 4,
  armL: 5,
  foreL: 7,
  head: 9,
  chest: 10,
  handL: 11,
};

const R = BOARD.r,
  // what it must not go into: the part that carries it, from, to (at rest), how thick
  BODY = [
    [PART.chest, [0, 1.2, 0], [0, 1.42, 0], 0.17],
    [PART.hips, [0, 0.95, 0], [0, 1.1, 0], 0.155],
    [PART.head, [0, 1.56, 0], [0, 1.7, 0], 0.105],
    [PART.thighL, [-0.09, 0.9, 0], [-0.09, 0.47, 0], 0.09],
    [PART.thighR, [0.09, 0.9, 0], [0.09, 0.47, 0], 0.09],
    [PART.shinL, [-0.09, 0.47, 0], [-0.09, 0.2, 0], 0.075],
    [PART.shinR, [0.09, 0.47, 0], [0.09, 0.2, 0], 0.075],
  ],
  NEAR = 0.07, // from how near on the arm gives way
  RISE = 5, // how much of it in a second
  IN = 0.01; // and how deep it is when it has given way altogether
// Nine places on the boards, at rest: the middle, and round near the rim.
const SPOTS = [
  BOARD.at,
  ...Array.from({ length: 8 }, (_, i) => [
    BOARD.at[0],
    BOARD.at[1] + 0.94 * R * Math.cos((i * Math.PI) / 4),
    BOARD.at[2] + 0.94 * R * Math.sin((i * Math.PI) / 4),
  ]),
];
const spots = SPOTS.map(() => [0, 0, 0]),
  A = [0, 0, 0],
  B = [0, 0, 0],
  away = [0, 0, 0]; // the way out from where they are deepest
// How deep they are in it, metres; below nought: how far away from it. d: a pose as write() leaves it, from o on.
export function within(d, o) {
  let most = -1;
  SPOTS.forEach((p, i) => moved(d, o, PART.foreL, p, spots[i]));
  const [m] = spots;
  for (const [part, a, b, r] of BODY) {
    moved(d, o, part, a, A);
    moved(d, o, part, b, B);
    const x = B[0] - A[0],
      y = B[1] - A[1],
      z = B[2] - A[2],
      l = x * x + y * y + z * z,
      meets = (X, Y, Z) => {
        const t = clamp(((X - A[0]) * x + (Y - A[1]) * y + (Z - A[2]) * z) / l),
          u = X - A[0] - x * t,
          v = Y - A[1] - y * t,
          w = Z - A[2] - z * t,
          D = Math.sqrt(u * u + v * v + w * w) || 1;
        if (r - D <= most) return D;
        most = r - D;
        away[0] = u / D;
        away[1] = v / D;
        away[2] = w / D;
        return D;
      };
    if (meets(...m) > r + R + NEAR) continue;
    // round the rim, and halfway to the middle
    for (const p of spots) {
      meets(...p);
      meets((p[0] + m[0]) / 2, (p[1] + m[1]) / 2, (p[2] + m[2]) / 2);
    }
  }
  return most;
}
// Where a point of a part is now, and how a direction of the chest lies.
function moved(d, o, part, p, to) {
  const q = o + part * 8,
    v = turn(d, o, p, part);
  for (let i = 0; i < 3; i++) to[i] = v[i] + d[q + 4 + i];
}
function turn(d, o, [x, y, z], part = PART.chest) {
  const q = o + part * 8,
    [X, Y, Z, W] = [d[q], d[q + 1], d[q + 2], d[q + 3]],
    a = 2 * (Y * z - Z * y),
    b = 2 * (Z * x - X * z),
    c = 2 * (X * y - Y * x);
  return [x + W * a + Y * c - Z * b, y + W * b + Z * a - X * c, z + W * c + X * b - Y * a];
}
// a: the pose, out and o: where it is written to. was: { w, up, off } how far the arm had given way before, how far it is held out to the left because of a knee, and what it was pushed besides. They change.
export function clears(moves, a, out, o, was, dt, falls) {
  moves.write(a, out, o);
  // whoever is on the ground, or just getting up from it, has it lying beside them
  const low = falls || moves.at[PART.armL * 3 + 1] < 0.6,
    to = low ? 0 : clamp((within(out, o) + NEAR) / (NEAR + IN));
  // quick, but an arm still weighs something
  was.w += Math.max(-4 * dt, Math.min(RISE * dt, (to - was.w) * (1 - Math.exp(-dt * (to > was.w ? 45 : 7)))));
  if (was.w < 0.01) return void ((was.w = was.up = 0), was.off.fill(0));
  const j = PART.armL * 3,
    at = [moves.at[j], moves.at[j + 1], moves.at[j + 2]],
    k = Math.min(1, was.w * 1.7), // through the middle of it quickly: that is where a leg is
    s = k * k * (3 - 2 * k),
    elbow = turn(out, o, [-0.9, -0.5, 0.1]),
    holds = () => {
      const u = was.up,
        by = (p, q) =>
          turn(
            out,
            o,
            p.map((v, i) => v + (q[i] - v) * u),
          ),
        hand = by([0.16, -0.24, -0.46], [-0.2, -0.2, -0.42]).map((v, i) => v + at[i] + was.off[i]),
        along = by([0.8, 0.16, -0.3], [-0.15, 0.25, -1]),
        back = by([0.3, 0, 1], [1, 0.1, 0.1]);
      moves.reach(a, 0, hand, elbow, out, o, s);
      moves.point(a, PART.foreL, along, back, s);
      moves.point(a, PART.handL, along, back, s);
    };
  const arm = [PART.armL, PART.foreL, PART.handL].map(p => [3 + p * 4, a.slice(3 + p * 4, 7 + p * 4)]),
    again = () => {
      for (const [p, q] of arm) a.set(q, p);
      holds();
    };
  holds();
  moves.write(a, out, o);
  // that may still be where a knee comes up, or where it was on its way
  const up = clamp(was.up + (within(out, o) + 0.02) / 0.12);
  was.up += Math.min(RISE * dt, (up - was.up) * (1 - Math.exp(-dt * (up > was.up ? 40 : 4))));
  if (was.up > 0.02) again();
  // and what is left of it is pushed out the nearest way
  if (was.up < 0.3) return void was.off.fill(0);
  moves.write(a, out, o);
  const deep = within(out, o) + 0.01,
    most = 1.5 * dt;
  for (let i = 0; i < 3; i++) {
    const by = deep > 0 ? 1.3 * deep * away[i] : was.off[i] * (Math.exp(-dt * 5) - 1);
    was.off[i] = Math.max(-0.2, Math.min(0.2, was.off[i] + Math.max(-most, Math.min(most, by))));
  }
  if (deep > 0) again();
}
const clamp = v => Math.max(0, Math.min(1, v));
