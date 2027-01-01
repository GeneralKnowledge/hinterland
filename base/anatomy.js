// Heads and hands as people have them, worked out once as points and triangles and used by every figure there is: the traveller (traveller.js) and crowds (crowd.js).
// A head's own frame: its middle at 0, x to its left or right alike, y up, z the way it looks; metres. A hand's: the wrist at 0, fingers down along -y,
// z the way the thumb points when the arm hangs, x away from the body on the back of the hand. Every piece comes back as
// { P: points, N: normals, M: what each point is made of, G: how far each point goes when they laugh, I: triangles }.
import { smooth, lerp } from './random.js';

export const STUFF = { skin: 0, hair: 1, white: 2, iris: 3, lips: 4, mouth: 5 };
const { skin, hair, white, iris, lips, mouth } = STUFF,
  { sin, cos, abs, exp, hypot, PI, sign, min, max } = Math,
  TURN = 2 * PI;
// A smooth line through [at, value] pairs.
const line =
    (...k) =>
    x => {
      if (x <= k[0][0]) return k[0][1];
      for (let i = 1; i < k.length; i++)
        if (x <= k[i][0]) {
          const t = (x - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
          return lerp(k[i - 1][1], k[i][1], 0.5 * t + 0.5 * t * t * (3 - 2 * t));
        }
      return k.at(-1)[1];
    },
  bell = (x, w) => exp(-((x / w) ** 2));
// The skull, from under the chin to the crown: half as wide, how far the front comes, the back, and where its middle is.
const WIDE = line(
    [-0.119, 0.004],
    [-0.113, 0.026],
    [-0.1, 0.042],
    [-0.075, 0.0565],
    [-0.04, 0.066],
    [0, 0.0715],
    [0.04, 0.0745],
    [0.07, 0.068],
    [0.095, 0.05],
    [0.11, 0.031],
    [0.1165, 0.015],
    [0.1185, 0.002],
  ),
  FRONT = line(
    [-0.119, 0.056],
    [-0.113, 0.078],
    [-0.1, 0.085],
    [-0.075, 0.081],
    [-0.04, 0.084],
    [0, 0.085],
    [0.03, 0.091],
    [0.06, 0.088],
    [0.085, 0.073],
    [0.105, 0.05],
    [0.1165, 0.017],
    [0.1185, 0.002],
  ),
  BACK = line(
    [-0.119, 0.05],
    [-0.113, 0.02],
    [-0.1, 0],
    [-0.075, -0.035],
    [-0.04, -0.066],
    [0, -0.09],
    [0.04, -0.099],
    [0.07, -0.091],
    [0.095, -0.066],
    [0.11, -0.042],
    [0.1165, -0.02],
    [0.1185, -0.002],
  ),
  MIDDLE = line([-0.119, 0.053], [-0.1, 0.035], [-0.06, 0.004], [0, -0.004], [0.1185, 0]);
// What a face adds to that at (x, y), forwards.
const face = (x, y) => {
  const a = abs(x),
    ridge = line(
      [-0.036, 0],
      [-0.0315, 0.014],
      [-0.024, 0.0235],
      [-0.012, 0.018],
      [0.006, 0.0085],
      [0.022, 0.003],
      [0.035, 0],
    )(y);
  return (
    ridge * bell(x, line([-0.03, 0.0125], [-0.014, 0.0105], [0.02, 0.008])(y)) +
    0.005 * bell(a - 0.0125, 0.006) * bell(y + 0.0265, 0.0065) - // the wings of the nose
    0.0105 * bell(a - 0.0315, 0.0155) * bell(y - 0.011, 0.0115) + // the eyes lie deep
    0.0045 * bell(a - 0.03, 0.022) * bell(y - 0.032, 0.008) + // under the brows
    0.0045 * bell(a - 0.043, 0.014) * bell(y + 0.016, 0.013) + // cheekbones
    0.0058 * bell(a, 0.019) * bell(y + 0.0515, 0.0038) + // lips
    0.0066 * bell(a, 0.0175) * bell(y + 0.062, 0.0042) -
    0.0035 * bell(a, 0.021) * bell(y + 0.0567, 0.0018) - // and between them
    0.004 * bell(a, 0.018) * bell(y + 0.076, 0.006) +
    0.0055 * bell(a, 0.017) * bell(y + 0.097, 0.011) // the chin
  );
};
// The point of the head's surface at angle a (0 in front) and height y.
const surface = (a, y, bare) => {
  const c = cos(a),
    m = MIDDLE(y),
    x = WIDE(y) * sign(sin(a)) * abs(sin(a)) ** 0.9,
    z = c > 0 ? m + (FRONT(y) - m) * c ** 0.8 : m + (m - BACK(y)) * c;
  return [x, y, c > 0 && !bare ? z + face(x, y) * smooth(0, 0.45, c) : z];
};

// The front of a head as a net of points, for whatever is laid over it (likeness.js): p, one row after the other from the chin up, so many in a row.
export function front() {
  const rows = 41,
    p = [];
  for (let j = 0; j < 61; j++)
    for (let i = 0; i < rows; i++) p.push(surface(-1.35 + (2.7 * i) / (rows - 1), -0.119 + (0.2 * j) / 60));
  return { p, rows };
}

class Piece {
  constructor() {
    Object.assign(this, { P: [], N: [], M: [], G: [], I: [] });
  }
  // A net of points given as rows; round: its last column joins the first. stuff(p): what is there. keep(p): whether it is wanted. laugh(p): where it goes.
  net(rows, { round = true, stuff = () => skin, keep = () => true, laugh = () => [0, 0, 0] } = {}) {
    const n = rows[0].length,
      all = rows.flat(),
      normal = all.map(() => [0, 0, 0]),
      tri = [];
    for (let j = 0; j + 1 < rows.length; j++)
      for (let i = 0; i < (round ? n : n - 1); i++) {
        const k = (i + 1) % n,
          [a, b, c, d] = [j * n + i, j * n + k, (j + 1) * n + i, (j + 1) * n + k];
        tri.push([a, b, d], [a, d, c]);
      }
    for (const t of tri) {
      const [p, q, r] = t.map(i => all[i]),
        u = q.map((v, i) => v - p[i]),
        w = r.map((v, i) => v - p[i]),
        c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const i of t) for (let k = 0; k < 3; k++) normal[i][k] += c[k];
    }
    const seen = new Map(),
      put = (i, m) => {
        const key = i * 8 + m;
        if (!seen.has(key)) {
          seen.set(key, this.P.length / 3);
          const l = hypot(...normal[i]) || 1;
          this.P.push(...all[i]);
          this.N.push(...normal[i].map(v => v / l));
          this.M.push(m);
          this.G.push(...laugh(all[i]));
        }
        return seen.get(key);
      };
    for (const t of tri) {
      const mid = [0, 1, 2].map(k => (all[t[0]][k] + all[t[1]][k] + all[t[2]][k]) / 3);
      if (
        !keep(
          mid,
          t.map(i => all[i]),
        )
      )
        continue;
      const m = stuff(mid);
      this.I.push(...t.map(i => put(i, m)));
    }
    return this;
  }
  // A thin round thing along some points [x, y, z, thickness].
  cord(points, n, o) {
    return this.net(
      points.map(([x, y, z, r], j) => {
        const p = points[max(0, j - 1)],
          q = points[min(points.length - 1, j + 1)],
          d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
          l = hypot(...d) || 1,
          [dx, dy, dz] = d.map(v => v / l),
          up = abs(dy) > 0.8 ? [0, 0, 1] : [0, 1, 0],
          k = up[0] * dx + up[1] * dy + up[2] * dz,
          u = [up[0] - dx * k, up[1] - dy * k, up[2] - dz * k],
          ul = hypot(...u),
          [ux, uy, uz] = u.map(v => v / ul),
          w = [dy * uz - dz * uy, dz * ux - dx * uz, dx * uy - dy * ux];
        return Array.from({ length: n }, (_, i) => {
          const a = (-i / n) * TURN,
            c = cos(a) * r,
            s = sin(a) * r;
          return [x + ux * c + w[0] * s, y + uy * c + w[1] * s, z + uz * c + w[2] * s];
        });
      }),
      o,
    );
  }
}

const rowsOf = (from, to, n) => Array.from({ length: n }, (_, i) => lerp(from, to, i / (n - 1))),
  around = (n, dense = 0.42) =>
    Array.from({ length: n }, (_, i) => {
      const s = (i / n) * 2 - 1;
      return PI * ((1 - dense) * s + dense * s ** 3);
    });
// fine: close enough to talk to; without it ten times fewer points, for somebody across the street.
export function head(fine = true) {
  const o = new Piece(),
    ys = fine
      ? [
          -0.119, -0.114, -0.106, -0.097, -0.088, -0.079, -0.071, -0.0655, -0.062, -0.0588, -0.0567, -0.0545,
          -0.051, -0.047, -0.041, -0.035, -0.0305, -0.0255, -0.02, -0.012, -0.003, 0.004, 0.011, 0.018, 0.025,
          0.033, 0.043, 0.056, 0.071, 0.086, 0.1, 0.111, 0.1185,
        ]
      : [-0.119, -0.1, -0.07, -0.036, -0.021, 0.008, 0.034, 0.082, 0.1185],
    cs = around(fine ? 26 : 9, fine ? 0.5 : 0.35),
    laugh = ([x, y, z]) => {
      const a = abs(x),
        ahead = smooth(0.02, 0.06, z),
        jaw = smooth(-0.0562, -0.0585, y) * smooth(-0.125, -0.07, y) * bell(a, 0.05),
        corner = bell(a - 0.024, 0.011) * bell(y + 0.057, 0.012);
      return [
        sign(x) * 0.005 * corner * ahead,
        (0.0075 * corner - 0.013 * jaw + 0.002 * bell(a - 0.04, 0.014) * bell(y + 0.02, 0.015)) * ahead,
        -0.002 * jaw * ahead,
      ];
    };
  o.net(
    ys.map(y => cs.map(a => surface(a, y))),
    {
      laugh,
      stuff: ([x, y, z]) => {
        if (!fine || z < 0.05) return skin;
        const a = abs(x);
        if (y > -0.0589 && y < -0.0545 && a < 0.021) return mouth;
        return ((y + 0.0567) / (y > -0.0567 ? 0.0075 : 0.0085)) ** 2 + (a / 0.0245) ** 2 < 1 ? lips : skin;
      },
    },
  );
  for (const s of [-1, 1]) {
    const at = (x, y, out = 0) => {
        let a = 0.2 * s;
        for (let i = 0; i < 6; i++) a += (s * x - surface(a, y, true)[0]) / 0.08;
        const p = surface(a, y);
        return [s * x, y, p[2] + out];
      },
      squint = ([, y]) => [0, (0.0095 - y) * 0.5, 0];
    {
      const [X, Y] = [0.0315, 0.011],
        Z = at(X, Y)[2],
        disc = (rx, ry, h, bulge, n) =>
          [1, 0.55, 0.02].map(r =>
            Array.from({ length: n }, (_, i) => {
              const a = (i / n) * TURN,
                x = X + cos(a) * r * rx,
                y = Y + sin(a) * r * ry * (sin(a) > 0 ? 1.1 : 0.9);
              return [
                s * x,
                y,
                Z + h + bulge * (1 - r * r) - (x - X) * 0.32 - (x > X ? (x - X) ** 2 * 14 : 0),
              ];
            }),
          );
      const flip = l => (s < 0 ? l.map(r => [...r].reverse()) : l);
      if (!fine) o.net(flip(disc(0.0125, 0.0062, 0.0035, 0.002, 5)), { stuff: () => iris });
      else {
        o.net(flip(disc(0.0142, 0.0067, 0.0004, 0.0042, 10)), { stuff: () => white, laugh: squint });
        o.net(flip(disc(0.0058, 0.006, 0.0038, 0.0014, 8)), { stuff: () => iris, laugh: squint });
        // the upper lid with its lashes, the brow, the ear
        const over = [-1, -0.55, 0, 0.55, 1].map(t => {
          const x = X + t * 0.0148;
          return [
            s * x,
            Y + 0.0072 * (1 - t * t) + 0.0004 - 0.001 * t,
            Z + 0.0036 - t * t * 0.002 - (x - X) * 0.36,
            0.0021 - 0.0009 * t * t,
          ];
        });
        o.cord(over, 5, { laugh: () => [0, -0.003, 0] });
        o.cord(
          over.map(([x, y, z, r]) => [x, y - 0.0012, z + 0.0012, r * 0.62]),
          4,
          { stuff: () => hair, laugh: () => [0, -0.0032, 0] },
        );
      }
    }
    const brow = (fine ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1]).map(t => {
      const p = at(lerp(0.0145, 0.05, t), 0.0305 + 0.0045 * sin(PI * min(1, t * 1.25)) - 0.004 * t, 0.0014);
      return [...p, lerp(0.0052, 0.0022, t ** 1.4)];
    });
    o.cord(brow, fine ? 5 : 3, { stuff: () => hair, laugh: () => [0, 0.004, 0] });
    if (!fine) continue; // no ears from afar
    const e = [
      [-0.03, 0.002, 0.004],
      [-0.024, 0.005, 0.009],
      [-0.005, 0.0075, 0.013],
      [0.014, 0.0095, 0.0175],
      [0.026, 0.008, 0.013],
      [0.031, 0.002, 0.004],
    ];
    o.net(
      e.map(([y, w, d], j) =>
        Array.from({ length: 7 }, (_, i) => {
          const a = (i / 7) * TURN;
          return [s * (0.0725 + 0.0013 * j) + sin(a) * w, y, -0.008 - 0.0022 * j + cos(a) * d];
        }),
      ),
    );
  }
  return o;
}
// Hair on a head: a second surface a little way out of the first, which sinks into it at its edges. style: 'short', 'long',
// 'bald' or 'thin' (it has begun to go at the temples); or for a beard 'stubble', 'full', 'point' (chin and lip), 'lip' or 'great' (down to the breast).
export function locks(style, fine = true) {
  const o = new Piece(),
    beard = !['short', 'long', 'bald', 'thin'].includes(style),
    D = 180 / PI,
    from = {
      short: line(
        [0, 0.07],
        [32, 0.067],
        [50, 0.05],
        [62, 0.024],
        [72, 0.004],
        [80, 0.001],
        [100, 0.006],
        [115, -0.03],
        [140, -0.068],
        [180, -0.075],
      ),
      thin: line(
        [0, 0.082],
        [14, 0.087],
        [26, 0.104],
        [40, 0.1],
        [54, 0.066],
        [66, 0.026],
        [76, 0.004],
        [84, 0.001],
        [100, 0.004],
        [115, -0.03],
        [140, -0.068],
        [180, -0.075],
      ),
      bald: line([0, 0.2], [70, 0.1], [84, 0.024], [100, 0.02], [115, -0.03], [140, -0.068], [180, -0.075]),
      long: line([0, 0.07], [30, 0.066], [50, 0.045], [62, 0.004], [72, -0.06], [82, -0.15], [180, -0.165]),
    }[style],
    thick = {
      short: 0.011,
      bald: 0.007,
      thin: 0.0065,
      long: 0.014,
      stubble: 0.0048,
      full: 0.012,
      point: 0.01,
      lip: 0.0085,
      great: 0.015,
    }[style],
    jaw = line(
      [0, -0.0385],
      [16, -0.0405],
      [34, -0.052],
      [50, -0.044],
      [66, -0.022],
      [78, 0.012],
      [90, 0.016],
    ),
    inside = (a, y, x) => {
      const d = abs(a) * D;
      if (!beard) return y - from(d);
      const over = min(0.0075 - abs(y + 0.0455 + 9 * x * x), 0.036 - abs(x)); // on the lip, turned down at its ends
      if (style === 'lip') return over;
      if (style === 'point') return max(over, min(0.024 - abs(x) - 0.25 * (y + 0.119), -0.0655 - y));
      const lip = hypot(x / 1.75, (y + 0.0578) * 1.25) - 0.0112;
      return min(jaw(d) - y, (97 - d) * 0.0012, lip);
    },
    low = style === 'long' ? -0.17 : -0.119,
    ys = beard
      ? rowsOf(-0.119, style === 'lip' || style === 'point' ? -0.03 : 0.02, fine ? 18 : 6)
      : fine
        ? rowsOf(low, 0.1185, 18)
        : [low, -0.09, -0.035, 0.005, 0.045, 0.082, 0.107, 0.1185],
    cs = around(fine ? 26 : 9, beard ? 0.5 : 0.15),
    edge = beard ? 0.007 : 0.013,
    M = [];
  const rows = ys.map(y =>
    cs.map(a => {
      const p = surface(a, style === 'long' ? max(y, -0.035 + 0.12 * min(0, y + 0.035)) : y, !beard),
        m = inside(a, y, p[0]),
        t =
          m < 0
            ? max(-0.007, m * 0.6) // under the skin
            : thick *
                smooth(0, edge, m) *
                (beard ? 1 : 0.85 + 0.12 * sin(a * 9 + y * 60) + 0.25 * smooth(0.02, 0.1, y)) +
              (style === 'long' ? 0.013 * bell(abs(a) * D - 92, 22) * bell(y, 0.045) : 0), // over the ears
        c = [0, beard ? -0.04 : 0, beard ? 0.02 : -0.005],
        d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]],
        l = hypot(...d) || 1,
        q = d.map((v, i) => p[i] + (v / l) * t);
      if (style === 'long') {
        q[1] = y + (q[1] - p[1]) * smooth(0, 0.06, y);
        const hang = smooth(-0.03, -0.12, y); // it falls behind the shoulders and closes on the neck
        q[2] -= 0.012 * hang;
        q[0] *= 1 - 0.1 * hang;
      }
      const low = smooth(-0.075, -0.118, y) * smooth(-0.01, 0.05, p[2]);
      if (style === 'full') q[1] -= 0.028 * low;
      if (style === 'point') {
        q[1] -= 0.036 * low;
        q[0] *= 1 - 0.45 * low;
      }
      if (style === 'great') {
        q[1] -= 0.135 * low * (1 - 0.5 * min(1, abs(q[0]) / 0.045));
        q[2] += 0.012 * low;
      }
      M.push([q, m]);
      return q;
    }),
  );
  const of = new Map(M);
  return o.net(rows, {
    stuff: () => hair,
    keep: (_, t) => t.some(p => of.get(p) > 0),
    laugh: ([x, y, z]) =>
      beard && y < -0.0585 ? [0, -0.013 * bell(abs(x), 0.05) * smooth(0.02, 0.05, z), 0] : [0, 0, 0],
  });
}
// curl: 0 for a hand that hangs, 1 for one closed round something. side: 1 for the right, -1 for the left.
export function hand(side, curl = 0, fine = true) {
  const o = new Piece(),
    n = fine ? 8 : 6,
    back = 0.016 * curl, // what is held lies in the bend of the fingers
    at = ([x, y, z]) => [side * (x + back), y, z],
    turn = l => (side < 0 ? l : l.map(r => [...r].reverse()));
  o.net(
    turn(
      [
        [0.03, 0.0215, 0.026, 0],
        [0.0, 0.0195, 0.0275, 0],
        [-0.022, 0.0185, 0.0345, 0.002],
        [-0.05, 0.0165, 0.04, 0.001],
        [-0.075, 0.0135, 0.0405, 0.001],
        [-0.087, 0.009, 0.037, 0.001],
        [-0.09, 0.001, 0.03, 0.001],
      ].map(([y, a, b, z]) =>
        Array.from({ length: n }, (_, i) => {
          const t = (i / n) * TURN;
          return at([cos(t) * a, y, z + sin(t) * b]);
        }),
      ),
    ),
  );
  const cord = (p, k) =>
    o.net(
      turn(
        p.map(([x, y, z, r, d]) =>
          Array.from({ length: k }, (_, i) => {
            const t = (i / k) * TURN; // round the way d the finger goes, in the plane it bends in
            return at([x + cos(t) * r * d[1], y - cos(t) * r * d[0], z + sin(t) * r]);
          }),
        ),
      ),
    );
  [
    [0.0305, 0.0092, 0.07],
    [0.0105, 0.0097, 0.08],
    [-0.0095, 0.0092, 0.074],
    [-0.0278, 0.008, 0.057],
  ].forEach(([z, r, long], f) => {
    const bent = [
        lerp(0.1 + 0.05 * f, 1.25, curl),
        lerp(0.36 + 0.06 * f, 2.75, curl),
        lerp(0.62 + 0.08 * f, 3.7, curl),
      ],
      share = [0.46, 0.3, 0.24];
    let x = 0,
      y = -0.08;
    const p = [[x, y, z, r, [0, 1]]];
    bent.forEach((a, j) => {
      const d = [-sin(a), cos(a)],
        l = long * share[j];
      if (fine || j) p.push([x + d[0] * l * 0.5, y - d[1] * l * 0.5, z, r * (1 - 0.08 * j), d]);
      x += d[0] * l;
      y -= d[1] * l;
      p.push([x, y, z * (1 + 0.04 * j * (1 - curl)), r * [0.98, 0.9, 0.72][j], d]);
      if (j === 2) p.push([x + d[0] * 0.004, y - d[1] * 0.004, z, r * 0.3, d]);
    });
    cord(p, fine ? 6 : 4);
  });
  // the thumb, which goes its own way
  const T = [
    [-0.004, -0.004, 0.014, 0.0115],
    [lerp(-0.006, -0.018, curl), -0.036, lerp(0.046, 0.04, curl), 0.0118],
    [lerp(-0.012, -0.036, curl), lerp(-0.063, -0.056, curl), lerp(0.053, 0.034, curl), 0.0102],
    [lerp(-0.018, -0.044, curl), lerp(-0.086, -0.07, curl), lerp(0.05, 0.014, curl), 0.0085],
    [lerp(-0.0195, -0.045, curl), lerp(-0.092, -0.072, curl), lerp(0.049, 0.008, curl), 0.0015],
  ].map(([x, y, z, r]) => [...at([x, y, z]), r]);
  o.cord(T, fine ? 6 : 4);
  return o;
}
