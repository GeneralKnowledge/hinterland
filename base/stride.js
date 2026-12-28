// How people step, when they walk and when they run: the way of one foot from heel to heel, as curves made from what is measured of people.
// The traveller walks by them (traveller.js), and `stepping` puts them under the recorded walks of everybody else (moves.js).
import { smooth, lerp } from './random.js';

// How a foot goes through two steps, from heel to heel, thirty-two parts of the way round: how far the toes point up (in radians), and how high the ankle is
// (in metres) while the foot is off the ground. From what is measured of people walking briskly and running.
export const ANKLE = 0.085; // how high an ankle is over the sole
const curve = (...keys) =>
    Float64Array.from({ length: 34 }, (_, i) => {
      const u = Math.min(1, i / 32),
        j = Math.max(
          1,
          keys.findIndex(k => k[0] >= u),
        ),
        [a, b] = [keys[j - 1], keys[j]];
      return lerp(
        a[1],
        b[1],
        smooth(0, 1, (u - a[0]) / (b[0] - a[0])) * 0.5 + (0.5 * (u - a[0])) / (b[0] - a[0]),
      );
    }),
  turned = (...keys) => curve(...keys.map(([u, d]) => [u, d / 57.3])),
  along = (c, at, run) => {
    const i = Math.min(31, Math.floor(at)),
      k = at - i;
    return lerp(lerp(c[0][i], c[0][i + 1], k), lerp(c[1][i], c[1][i + 1], k), run);
  },
  TIP = [
    turned(
      [0, 22],
      [0.05, 9],
      [0.1, 0],
      [0.32, 0],
      [0.4, -5],
      [0.46, -14],
      [0.52, -34],
      [0.57, -54],
      [0.63, -62],
      [0.69, -55],
      [0.75, -42],
      [0.81, -20],
      [0.87, 4],
      [0.93, 19],
      [0.97, 24],
      [1, 22],
    ),
    turned(
      [0, 8],
      [0.05, 0],
      [0.15, 0],
      [0.22, -14],
      [0.27, -36],
      [0.31, -52],
      [0.4, -66],
      [0.5, -76],
      [0.6, -72],
      [0.7, -48],
      [0.8, -14],
      [0.9, 8],
      [1, 8],
    ),
  ],
  HIGH = [
    curve(
      [0, 0.1],
      [0.5, 0.13],
      [0.57, 0.153],
      [0.64, 0.178],
      [0.71, 0.182],
      [0.77, 0.155],
      [0.84, 0.115],
      [0.91, 0.1],
      [1, 0.1],
    ),
    curve(
      [0, 0.09],
      [0.25, 0.13],
      [0.31, 0.155],
      [0.38, 0.19],
      [0.47, 0.28],
      [0.57, 0.37],
      [0.67, 0.38],
      [0.76, 0.3],
      [0.85, 0.19],
      [0.93, 0.12],
      [1, 0.09],
    ),
  ];
export { along, TIP, HIGH };

// Where the ankle is, ahead of and above where it is when the foot lies flat on the level, when the toes point up by a on ground that slopes by s:
// a foot turns about its heel one way and about its ball the other.
export function rolled(a, s) {
  const h = a > 0 ? 0.065 : -0.13,
    c = Math.cos(a),
    n = Math.sin(a),
    X = h * c - ANKLE * n - h,
    Y = h * n + ANKLE * c,
    C = Math.cos(s),
    S = Math.sin(s);
  return [X * C - Y * S, X * S + Y * C];
}

// Gives recorded walks and runs these legs instead of their own, which go about with bent knees. d: all frames; clips: where each clip is among them; both are changed.
// long: seconds for two steps, far: metres they cover, at the pace the clip is played at when nobody hurries it.
const LEGS = {
  walk: [1.12, 1.2, 0],
  'walk-relaxed': [1.16, 1.2, 0],
  'walk-female': [1.08, 1.14, 0],
  'walk-formal': [1.06, 1.26, 0],
  'walk-carry': [1.12, 1.06, 0],
  jog: [0.76, 2.05, 1],
  sprint: [0.68, 2.6, 1],
  'polearm-run': [0.7, 2.1, 1],
};
export function stepping(d, clips, wide) {
  const THIGH = 0.46,
    SHIN = 0.385,
    TOP = 0.93; // the crowd's legs: hip to knee, knee to ankle, and how high the hip joint is at rest
  for (const name in LEGS) {
    const [first, n, , , beat] = clips[name],
      [long, far, run] = LEGS[name],
      D = run ? 0.32 : 0.59,
      half = (D * far) / 2,
      front = half - (run ? 0.1 : 0.04),
      [end] = rolled(along(TIP, D * 32, run), 0),
      [heel] = rolled(along(TIP, 0, run), 0),
      hip = p =>
        TOP - (run ? 0.06 : 0.013) - (run ? 0.035 : 0.021) * Math.cos(12.566 * (p - (run ? 0.18 : 0.05)));
    for (let i = 0; i < n; i++) {
      const o = (first + i) * wide;
      // the runners were recorded sprinting, bent well forward: nobody here is chased like that for long
      if (run)
        for (const part of [0, 5, 6, 7, 8, 9, 10, 11, 12]) {
          const q = o + 3 + part * 4,
            c = Math.cos(0.13),
            k = Math.sin(0.13),
            [x, y, z, w] = d.subarray(q, q + 4);
          d[q] = c * x + k * w;
          d[q + 1] = c * y - k * z;
          d[q + 2] = c * z + k * y;
          d[q + 3] = c * w - k * x;
        }
      for (const s of [0, 1]) {
        const u = i / (n - 1) - beat + s / 2,
          p = u - Math.floor(u),
          tip = along(TIP, p * 32, run);
        let x, y;
        if (p < D) {
          const [X, Y] = rolled(tip, 0);
          x = front - p * far + X;
          y = Y;
        } else {
          const t = (p - D) / (1 - D),
            e = t * t * (3 - 2 * t);
          x =
            lerp(front - D * far - far * (1 - D) * t, front + far * (1 - D) * (1 - t), lerp(t, e, 0.8)) +
            lerp(end, heel, e);
          y = along(HIGH, p * 32, run) + 0.02 * Math.sin(Math.PI * t);
        }
        const h = hip(p),
          l = Math.min((THIGH + SHIN) * 0.998, Math.hypot(x, h - y)),
          to = Math.atan2(x, h - y),
          bent = Math.acos((THIGH * THIGH + l * l - SHIN * SHIN) / (2 * THIGH * l)),
          back = Math.acos((SHIN * SHIN + l * l - THIGH * THIGH) / (2 * SHIN * l)),
          put = (part, a, inward) => {
            const q = o + 3 + part * 4;
            d[q] = Math.sin(a / 2) * 32767;
            d[q + 1] = 0;
            d[q + 2] = (s ? -inward : inward) * 32767;
            d[q + 3] = Math.cos(a / 2) * 32700;
          };
        put(1 + s, to + bent, 0.018);
        put(3 + s, to - back, 0.018);
        put(13 + s, tip, 0);
        if (!s) d[o + 1] = (h - TOP) * 8192;
      }
    }
    clips[name] = [first, n, long, far / long, beat];
  }
}
