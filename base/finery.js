// What is put on to be looked at, each piece where it sits on somebody who stands upright: piece i of FINERY in looks.js has bone 60 + i. Made for shape() in
// crowd.js, whose `tube` lays rings [x, y, z, half width, half depth] along a line; o holds its points, normals, marks and triangles. Forward is -z, and somebody's left is -x.
export const GILT = 15, // whatever metal the court likes best
  ERMINE = 16, // white fur, with the black tips of its tails
  COURT = 17, // cloth in the second colour of the court
  JEWEL = 18,
  EMBER = 19; // it glows
const BOOT = 3,
  TIMBER = 4,
  IRON = 6,
  SECOND = 11,
  WHITE = 7,
  LINEN = 13,
  { sin, cos, PI, max, min, abs, hypot } = Math,
  TURN = 2 * PI;
// How wide and how deep somebody is at a height, with a tunic on.
const ROUND = [[0.9, 0.166, 0.13], [0.98, 0.156, 0.117], [1.06, 0.15, 0.111], [1.22, 0.176, 0.126], [1.38, 0.195, 0.117], [1.43, 0.187, 0.105], [1.46, 0.15, 0.088], [1.5, 0.07, 0.066]], // prettier-ignore
  body = y => {
    for (let i = 1; i < ROUND.length; i++) {
      const [a, b] = [ROUND[i - 1], ROUND[i]];
      if (y <= b[0] || i === ROUND.length - 1) {
        const k = max(0, min(1, (y - a[0]) / (b[0] - a[0])));
        return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      }
    }
  };
export const round = body;
// Just before the cloth there, off metres from it.
export const before = (x, y, off = 0.006) => {
  const [w, d] = body(y);
  return -d * Math.sqrt(max(0, 1 - (x / w) ** 2)) - off;
};

// A crown by itself, for somebody who is not of a crowd (traveller.js): about the middle of the head, forward is z.
export function crown(form) {
  const o = { P: [], N: [], S: [], I: [] },
    out = { P: [], N: [], G: [], M: [], I: [] },
    at = [];
  finery(() => {}, o, true);
  o.S.forEach((bone, i) => {
    if (i % 4 || bone !== 60 || (o.S[i + 2] === 2 && !(form & 2))) return;
    const k = (i / 4) * 3,
      y = o.P[k + 1];
    at[i / 4] = out.M.length;
    out.M.push(o.S[i + 1]);
    out.P.push(-o.P[k], (y > 1.752 ? 1.752 + (y - 1.752) * (0.7 + 0.75 * (form & 1)) : y) - 1.655, -o.P[k + 2] - 0.012); // prettier-ignore
    out.N.push(-o.N[k], o.N[k + 1], -o.N[k + 2]);
    out.G.push(0, 0, 0);
  });
  for (let i = 0; i < o.I.length; i += 3) {
    const t = o.I.slice(i, i + 3).map(v => at[v]);
    if (!t.includes(undefined)) out.I.push(...t);
  }
  return out;
}

// For laying a net, a cord or a ball into a shape: o holds its points, normals, marks and triangles.
export function draws(o) {
  const { P, N, S, I } = o;
  // A net of points at(u, v), u and v from 0 to 1. mark: a number the drawing can go by, or one for each u.
  const net = (bone, mat, across, up, at, { mark = 0, out = null } = {}) => {
      const b = P.length / 3,
        w = across + 1;
      for (let j = 0; j <= up; j++)
        for (let i = 0; i <= across; i++) {
          const u = i / across,
            v = j / up,
            p = at(u, v),
            e = 0.01,
            a = at(min(1, u + e), v),
            c = at(max(0, u - e), v),
            f = at(u, min(1, v + e)),
            g = at(u, max(0, v - e)),
            [x1, y1, z1] = [a[0] - c[0], a[1] - c[1], a[2] - c[2]],
            [x2, y2, z2] = [f[0] - g[0], f[1] - g[1], f[2] - g[2]],
            q = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2],
            l = hypot(...q) || 1,
            to = out ? out(p) : [p[0], 0, p[2]],
            s = q[0] * to[0] + q[1] * to[1] + q[2] * to[2] < 0 ? -1 : 1;
          P.push(...p);
          N.push(...q.map(v => (s * v) / l));
          S.push(bone, mat, mark.call ? mark(u) : mark, p[1]);
        }
      for (let j = 0; j < up; j++)
        for (let i = 0; i < across; i++) {
          const k = b + j * w + i;
          I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w);
        }
    },
    // a cord along points [x, y, z, thickness]
    cord = (bone, mat, l, k = 5, mark = 0) => {
      const b = P.length / 3;
      l.forEach(([x, y, z, r], j) => {
        const p = l[max(0, j - 1)],
          q = l[min(l.length - 1, j + 1)],
          d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
          m = hypot(...d) || 1,
          [dx, dy, dz] = d.map(v => v / m),
          up = abs(dy) > 0.8 ? [0, 0, 1] : [0, 1, 0],
          t = up[0] * dx + up[1] * dy + up[2] * dz,
          u = [up[0] - dx * t, up[1] - dy * t, up[2] - dz * t],
          h = hypot(...u),
          [ux, uy, uz] = u.map(v => v / h),
          w = [dy * uz - dz * uy, dz * ux - dx * uz, dx * uy - dy * ux];
        for (let i = 0; i <= k; i++) {
          const a = (i / k) * TURN,
            v = [ux * cos(a) + w[0] * sin(a), uy * cos(a) + w[1] * sin(a), uz * cos(a) + w[2] * sin(a)];
          P.push(x + v[0] * r, y + v[1] * r, z + v[2] * r);
          N.push(...v);
          S.push(bone, mat, mark, y);
        }
      });
      for (let j = 0; j < l.length - 1; j++)
        for (let i = 0; i < k; i++) {
          const a = b + j * (k + 1) + i;
          I.push(a, a + 1, a + k + 1, a + 1, a + k + 2, a + k + 1);
        }
    },
    ball = (bone, mat, [x, y, z], r, mark = 0, k = 5) =>
      cord(bone, mat, [[x, y + r, z, 0.15 * r], [x, y + 0.5 * r, z, 0.87 * r], [x, y - 0.5 * r, z, 0.87 * r], [x, y - r, z, 0.15 * r]], k, mark); // prettier-ignore
  return { net, cord, ball };
}

export function finery(tube, o, fine) {
  const { P, N, S, I } = o,
    n = fine ? 20 : 12,
    { net, cord, ball } = draws(o),
    both = f => [-1, 1].forEach(f);

  // ---- a crown. What glsl-folk.js makes of its marks: 0 the band, 1 its points, 2 balls on them, 3 a cap inside
  const band = (bone, y0, y1, r, d, mark, mat = GILT) => tubeOf(bone, mat, [[y0, r - 0.004, d - 0.004], [y0, r, d], [(y0 + y1) / 2, r + 0.002, d + 0.002], [y1, r, d], [y1, r - 0.005, d - 0.005]], mark), // prettier-ignore
    tubeOf = (bone, mat, rows, mark) => net(bone, mat, n, rows.length - 1, (u, v) => {
      const i = min(rows.length - 2, Math.floor(v * (rows.length - 1))), k = v * (rows.length - 1) - i, [y, r, d] = rows[i].map((x, c) => x + (rows[i + 1][c] - x) * k); // prettier-ignore
      return [sin(u * TURN) * r, y, cos(u * TURN) * d + 0.002];
    }, { mark }); // prettier-ignore
  band(60, 1.708, 1.75, 0.102, 0.118, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TURN + PI,
      at = (s, y, k = 1) => [sin(a + s) * 0.103 * k, y, cos(a + s) * 0.119 * k + 0.002];
    net(60, GILT, 2, 2, (u, v) => at((u - 0.5) * 0.62 * (1 - 0.86 * v), 1.748 + (0.062 - 0.03 * (i % 2)) * v, 1 + 0.05 * v), { mark: 1 }); // prettier-ignore
    cord(
      60,
      GILT,
      [
        [...at(0, 1.748), 0.008],
        [...at(0, 1.81 - 0.03 * (i % 2), 1.05), 0.0035],
      ],
      4,
      1,
    ); // a rib up the middle: from the side a point would be nothing
    ball(60, i % 2 ? GILT : JEWEL, at(0, 1.816 - 0.03 * (i % 2), 1.05), 0.0085, 2);
    ball(60, JEWEL, at(0, 1.729, 1.03), 0.0075, 0, 4);
  }
  tube(60, COURT, [[0, 1.735, 0.002, 0.098, 0.113], [0, 1.79, 0.004, 0.098, 0.112], [0, 1.83, 0.006, 0.07, 0.08], [0, 1.845, 0.006, 0.01, 0.012]], n); // prettier-ignore
  for (let i = S.length / 4 - 1; i >= 0 && S[i * 4 + 1] === COURT && S[i * 4] === 60; i--) S[i * 4 + 2] = 3;
  // ---- a circlet: a band one could sleep in, and one stone
  band(61, 1.706, 1.722, 0.099, 0.115, 0);
  ball(61, JEWEL, [0, 1.717, -0.115], 0.01);

  // ---- a sabre in its scabbard at the left hip
  {
    const at = [[-0.165, 1.005, -0.1], [-0.185, 0.93, -0.005], [-0.2, 0.83, 0.1], [-0.21, 0.71, 0.205], [-0.215, 0.57, 0.3], [-0.213, 0.49, 0.34]]; // prettier-ignore
    cord(62, BOOT, at.map(([x, y, z], i) => [x, y, z, [0.017, 0.02, 0.0195, 0.0185, 0.016, 0.006][i]]), 6); // prettier-ignore
    for (const [i, k] of [[0, 0.12], [1, 0.4], [4, 0.5]]) { const [a, b] = [at[i], at[i + 1]], p = j => a.map((v, c) => v + (b[c] - v) * j); cord(62, GILT, [[...p(k), 0.0225], [...p(k + 0.22), 0.0225]], 6); } // prettier-ignore
    cord(62, BOOT, [[-0.163, 1.02, -0.12, 0.0125], [-0.158, 1.05, -0.165, 0.014], [-0.158, 1.067, -0.215, 0.0125]]); // prettier-ignore
    cord(62, GILT, [[-0.163, 1.052, -0.088, 0.008], [-0.163, 1.012, -0.112, 0.011], [-0.163, 0.97, -0.137, 0.008], [-0.16, 0.985, -0.19, 0.006], [-0.158, 1.035, -0.23, 0.006], [-0.158, 1.07, -0.225, 0.014]]); // prettier-ignore
    cord(
      62,
      BOOT,
      [
        [-0.12, 1.03, -0.095, 0.006],
        [-0.175, 0.985, -0.07, 0.006],
      ],
      4,
    );
    cord(62, COURT, [[-0.166, 1.045, -0.222, 0.004], [-0.176, 0.98, -0.226, 0.005], [-0.178, 0.93, -0.226, 0.012], [-0.178, 0.9, -0.226, 0.008]], 4); // prettier-ignore
  }

  // ---- badges on the left breast, a ribbon and a star each. Their mark is how many one must have for this one to be there
  [
    [-0.075, 1.375, 1.25],
    [-0.115, 1.355, 0.9],
    [-0.04, 1.335, 0.8],
    [-0.09, 1.295, 0.8],
  ].forEach(([x, y, k], i) => {
    net(63, COURT, 1, 1, (u, v) => { const X = x + (u - 0.5) * 0.024 * k, Y = y + (0.034 * v + 0.004) * k; return [X, Y, before(X, Y, 0.007)]; }, { mark: i }); // prettier-ignore
    const m = 16,
      z = before(x, y - 0.014 * k, 0.013),
      b = P.length / 3;
    P.push(x, y - 0.014 * k, z - 0.006);
    N.push(0, 0, -1);
    S.push(63, GILT, i, y);
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * TURN,
        r = (j % 2 ? 0.0105 : 0.023) * k;
      P.push(x + sin(a) * r, y - 0.014 * k + cos(a) * r, z + 0.004);
      N.push(sin(a) * 0.7, cos(a) * 0.7, -0.7);
      S.push(63, GILT, i, y);
    }
    for (let j = 1; j <= m; j++) I.push(b, b + j, b + j + 1);
  });

  // ---- a chain of office: links over the shoulders, and something heavy at the end of it
  const beads = fine ? 21 : 13;
  for (let i = 0; i < beads; i++) {
    const s = (i / (beads - 1)) * 2 - 1,
      a = abs(s),
      y = 1.478 - 0.2 * (1 - a ** 1.7),
      x = Math.sign(s) * 0.128 * a ** 0.62;
    ball(64, i % 4 === 2 ? JEWEL : GILT, [x, y, before(x, y, 0.009) * (1 - 0.75 * max(0, a - 0.75) * 4)], 0.0125, 0, fine ? 6 : 4); // prettier-ignore
  }
  {
    const z = before(0, 1.24, 0.012);
    cord(64, GILT, [[0, 1.24, z + 0.008, 0.012], [0, 1.24, z, 0.034], [0, 1.24, z - 0.006, 0.03], [0, 1.24, z - 0.009, 0.004]], 9); // prettier-ignore
    ball(64, JEWEL, [0, 1.24, z - 0.008], 0.012);
  }

  // ---- glasses: two rounds of horn, a bridge, and a wire behind each ear
  both(s => {
    const m = fine ? 14 : 8;
    cord(65, BOOT, Array.from({ length: m + 1 }, (_, i) => { const a = (i / m) * TURN, x = cos(a) * 0.0195; return [s * (0.0325 + x), 1.664 + sin(a) * 0.0175, -0.1035 + 0.28 * max(0, x), 0.0021]; }), 4); // prettier-ignore
    cord(65, BOOT, [[s * 0.052, 1.667, -0.098, 0.002], [s * 0.0745, 1.669, -0.06, 0.0018], [s * 0.079, 1.668, 0.0, 0.0018], [s * 0.077, 1.65, 0.012, 0.0015]], 4); // prettier-ignore
  });
  cord(65, BOOT, [[-0.0135, 1.668, -0.1035, 0.002], [0, 1.672, -0.1075, 0.002], [0.0135, 1.668, -0.1035, 0.002]], 4); // prettier-ignore

  // ---- a sash, from the right shoulder to the left hip, with its ends hanging there
  net(
    66,
    COURT,
    fine ? 30 : 18,
    2,
    (u, v) => {
      const a = u * TURN,
        c = cos(a),
        y = 1.215 + 0.262 * c + (v - 0.5) * 0.085,
        [w, d] = body(y),
        x = c * w * (c > 0 ? 1 - 0.42 * c ** 3 : 1);
      return [x, y, -sin(a) * (d + 0.004) * (1 + 0.12 * max(0, c) ** 4)];
    },
    { mark: 0 },
  );
  for (const [x, l] of [[-0.15, 0.27], [-0.172, 0.21]]) net(66, COURT, 1, 3, (u, v) => [x + (u - 0.5) * 0.02, 0.985 - l * v, -0.07 + (u - 0.5) * 0.075 - 0.03 * v], { mark: 1 }); // prettier-ignore
  ball(66, GILT, [-0.163, 0.985, -0.075], 0.017);

  // ---- a ruff: linen, starched and pleated
  {
    const m = fine ? 72 : 40;
    for (const k of [0, 1])
      net(67, LINEN, m, 2, (u, v) => {
        const a = u * TURN,
          r = 0.056 + 0.082 * v,
          y = 1.522 + 0.013 * k + (0.5 + 0.5 * v) * 0.011 * sin((u * m * PI) / 2 + k * PI) - 0.012 * v * cos(a) * -1; // prettier-ignore
        return [sin(a) * r, y, cos(a) * r * 1.02 - 0.006];
      }, { out: () => [0, 1, 0] }); // prettier-ignore
  }

  // ---- a mantle to the ground, edged with white fur, and a cape of it over the shoulders
  {
    const rows = [[1.53, 0.0, 0.08, 0.085, 2.3], [1.49, 0.0, 0.2, 0.135, 2.1], [1.4, 0.0, 0.285, 0.165, 1.85], [1.2, 0.0, 0.275, 0.19, 1.6], [0.96, 0.02, 0.28, 0.215, 1.5], [0.72, 0.04, 0.3, 0.25, 1.42], [0.4, 0.07, 0.33, 0.3, 1.35], [0.07, 0.12, 0.37, 0.37, 1.3]], // prettier-ignore
      at = (t, k = 0) => {
        const i = min(rows.length - 2, Math.floor(t * (rows.length - 1))),
          f = t * (rows.length - 1) - i,
          [y, back, w, d, round] = rows[i].map((v, c) => v + (rows[i + 1][c] - v) * f);
        return a => [sin(a * round) * (w + k), y, back + cos(a * round) * (d + k)];
      };
    net(68, COURT, n, rows.length - 1, (u, v) => at(v)(u * 2 - 1));
    both(s => cord(68, ERMINE, rows.slice(1).map((_, i) => [...at((i + 1) / (rows.length - 1))(s), 0.026]), 6)); // prettier-ignore
    net(68, ERMINE, n, 1, (u, v) => at(0.945 + 0.055 * v, 0.012)(u * 2 - 1));
    tube(68, ERMINE, [[0, 1.55, 0.008, 0.078, 0.082], [0, 1.52, 0.006, 0.135, 0.112], [0, 1.45, 0, 0.238, 0.142], [0, 1.36, 0, 0.268, 0.156], [0, 1.31, 0, 0.268, 0.158], [0, 1.305, 0, 0.21, 0.12]], n); // prettier-ignore
    ball(68, JEWEL, [0, 1.47, -0.142], 0.018, 0, 6);
  }

  // ---- a hat with a brim turned up at one side, and a feather
  net(69, COURT, n, 2, (u, v) => {
    const a = u * TURN,
      r = 0.098 + 0.085 * v;
    return [sin(a) * r, 1.735 + 0.055 * v * v * max(0, sin(a)) - 0.006 * v, cos(a) * r * 1.08];
  }, { out: () => [0, 1, 0] }); // prettier-ignore
  tube(69, COURT, [[0, 1.73, 0.002, 0.1, 0.115], [0, 1.8, 0.004, 0.098, 0.11], [0, 1.822, 0.006, 0.085, 0.096], [0, 1.826, 0.006, 0.01, 0.012]], n); // prettier-ignore
  tube(69, GILT, [[0, 1.738, 0.002, 0.1, 0.115], [0, 1.74, 0.002, 0.104, 0.119], [0, 1.756, 0.003, 0.1035, 0.1185], [0, 1.758, 0.003, 0.1, 0.115]], n); // prettier-ignore
  net(69, WHITE, 2, 7, (u, v) => {
    const w = 0.052 * sin(PI * min(1, 0.12 + v * 0.95)) * (u - 0.5) * 2;
    return [0.1 + 0.025 * sin(v * PI) + 0.25 * abs(w), 1.755 + 0.17 * sin(v * 2.1) + 0.5 * w, -0.06 + 0.32 * v - 0.4 * w];
  }, { out: () => [1, 0, 0] }); // prettier-ignore

  // ---- braid on the shoulders
  both(s => {
    tube(70, GILT, [[s * 0.165, 1.492, 0, 0.03, 0.035], [s * 0.178, 1.488, 0, 0.056, 0.062], [s * 0.19, 1.468, 0, 0.066, 0.073], [s * 0.192, 1.46, 0, 0.055, 0.06]], n); // prettier-ignore
    const m = fine ? 14 : 8;
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TURN,
        x = s * 0.194 + cos(a) * 0.064,
        z = sin(a) * 0.071;
      cord(
        70,
        GILT,
        [
          [x, 1.466, z, 0.006],
          [x + cos(a) * 0.004, 1.425, z * 1.04, 0.0055],
        ],
        3,
      );
    }
  });

  // ---- what people in the wild put on so that one knows them by it (camps.js `attired`)
  // half a collar: the front of it is missing, where it was cut, and some of the chain is not
  {
    const m = fine ? 16 : 9,
      at = u => {
        const a = (u - 0.5) * 2 * 2.55;
        return [sin(a) * 0.088, 1.478 + 0.012 * cos(a), 0.004 + cos(a) * 0.088];
      };
    for (const y of [0, 0.016, 0.032]) cord(71, IRON, Array.from({ length: m + 1 }, (_, i) => { const [a, b, c] = at(i / m); return [a, b + y, c, 0.0125]; }), 5); // prettier-ignore
    both(s => ball(71, IRON, [s * 0.062, 1.488, -0.082], 0.02)); // the ears of it, where the bolt went
    for (let i = 0; i < 6; i++) {
      const y = 1.455 - 0.032 * i,
        [d, e] = i % 2 ? [0.013, 0.003] : [0.003, 0.012];
      const z = before(-0.055, y, 0.016);
      cord(71, IRON, Array.from({ length: 7 }, (_, j) => [-0.055 + d * sin((j / 6) * TURN), y + 0.021 * cos((j / 6) * TURN), z - e * sin((j / 6) * TURN), 0.0052]), 4); // prettier-ignore
    }
  }
  // strips of two banners, knotted on the right shoulder and at the belt, none as long as the next
  {
    const strip = (x, y, z, long, wide, lean, mat, k) => net(72, mat, 2, 5, (u, v) => {
      const t = v * long, w = wide * (1 - 0.35 * v * (k % 2)), X = x + lean * t + (u - 0.5) * w, Y = y - t - 0.03 * v * abs(u - 0.5 + 0.2 * (k % 3)), over = Y > 0.92 && Y < 1.46;
      return [X, Y, over ? (z < 0 ? before(X, Y, 0.014 + 0.004 * (k % 3)) : -before(X, Y, 0.014 + 0.004 * (k % 3))) : z * (1 + 0.25 * v) + 0.008 * sin(5 * v + k)];
    }, { mark: k }); // prettier-ignore
    for (let i = 0; i < 5; i++) {
      const mat = i % 2 ? SECOND : COURT;
      strip(
        0.135 - 0.032 * i,
        1.452,
        -0.1,
        [0.42, 0.55, 0.34, 0.5, 0.27][i],
        0.042,
        -0.16 + 0.03 * i,
        mat,
        i,
      );
      strip(0.15 - 0.045 * i, 1.452, 0.1, [0.5, 0.36, 0.58, 0.41, 0.3][i], 0.05, -0.1 + 0.03 * i, i % 2 ? COURT : SECOND, i + 5); // prettier-ignore
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TURN + 0.3,
        [w, d] = [0.182, 0.15];
      net(72, i % 2 ? SECOND : COURT, 1, 3, (u, v) => { const q = a + (u - 0.5) * 0.36; return [sin(q) * (w + 0.03 * v), 0.965 - [0.24, 0.33, 0.19, 0.29][i % 4] * v, cos(q) * (d + 0.035 * v)]; }, { mark: i }); // prettier-ignore
    }
    ball(72, COURT, [0.14, 1.468, -0.03], 0.034);
    cord(72, SECOND, Array.from({ length: 13 }, (_, i) => [sin((i / 12) * TURN) * 0.182, 0.968, cos((i / 12) * TURN) * 0.15, 0.014]), 5); // prettier-ignore
  }
  // a pot with a fire in it, in a cradle of sticks on the back
  tube(73, BOOT, [[0, 1.08, 0.255, 0.03, 0.03], [0, 1.09, 0.255, 0.085, 0.085], [0, 1.18, 0.255, 0.128, 0.122], [0, 1.28, 0.255, 0.118, 0.112], [0, 1.335, 0.255, 0.085, 0.08], [0, 1.365, 0.255, 0.1, 0.095], [0, 1.355, 0.255, 0.075, 0.07]], n); // prettier-ignore
  tube(73, EMBER, [[0, 1.33, 0.255, 0.078, 0.073], [0, 1.352, 0.255, 0.05, 0.045], [0, 1.36, 0.255, 0.008, 0.008]], n); // prettier-ignore
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TURN;
    ball(73, EMBER, [sin(a) * 0.04, 1.362, 0.255 + cos(a) * 0.035], 0.02, i);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN + 0.4; // holes in the side of it, for the draught
    ball(73, EMBER, [sin(a) * 0.112, 1.2, 0.255 + cos(a) * 0.107], 0.017, i, 4);
  }
  both(s => {
    cord(73, TIMBER, [[s * 0.1, 0.98, 0.15, 0.012], [s * 0.115, 1.2, 0.15, 0.012], [s * 0.13, 1.5, 0.165, 0.01]], 5); // prettier-ignore
    cord(73, BOOT, [[s * 0.115, 1.42, 0.14, 0.012], [s * 0.125, 1.484, 0.03, 0.014], [s * 0.12, 1.42, before(0.12, 1.42, 0.012), 0.013], [s * 0.125, 1.26, before(0.125, 1.26, 0.012), 0.012], [s * 0.165, 1.08, -0.05, 0.012], [s * 0.13, 1.05, 0.13, 0.012]], 5); // prettier-ignore
  });
  for (const y of [1.05, 1.42])
    cord(
      73,
      TIMBER,
      [
        [-0.125, y, 0.155, 0.011],
        [0.125, y, 0.155, 0.011],
      ],
      5,
    );
  cord(73, TIMBER, [[-0.11, 1.075, 0.155, 0.011], [-0.06, 1.07, 0.35, 0.01], [0.06, 1.07, 0.35, 0.01], [0.11, 1.075, 0.155, 0.011]], 5); // prettier-ignore
  // ribs and long bones over the breast, a cord down the middle
  for (let i = 0; i < 6; i++) {
    const y = 1.4 - 0.052 * i,
      w = 0.142 - 0.007 * abs(i - 2);
    both(s => cord(74, WHITE, [0.06, 0.3, 0.55, 0.8, 1].map((k, j) => { const x = s * w * k, Y = y - 0.024 * k * k + 0.004 * ((i * 3 + s) % 3); return [x, Y, before(x, Y, 0.013), [0.013, 0.0095, 0.0085, 0.009, 0.011][j]]; }), 5)); // prettier-ignore
  }
  cord(
    74,
    BOOT,
    [1.45, 1.36, 1.25, 1.12, 1.06].map(y => [0, y, before(0, y, 0.02), 0.006]),
    4,
  );
  both(s => cord(74, BOOT, [[s * 0.012, 1.44, before(0, 1.44, 0.014), 0.006], [s * 0.1, 1.492, -0.03, 0.007], [s * 0.1, 1.47, 0.085, 0.007]], 4)); // prettier-ignore
  ball(74, WHITE, [0, 1.055, before(0, 1.055, 0.03)], 0.03, 0, 6);
  // two boards before the face, and one looks out between them
  for (const [y0, y1, k] of [[1.545, 1.652, 1], [1.676, 1.775, 1]])
    net(75, TIMBER, 6, 2, (u, v) => { const a = (u - 0.5) * 1.75, y = y0 + (y1 - y0) * v; return [sin(a) * 0.112 * k, y - 0.012 * abs(u - 0.5), -cos(a) * 0.13 - 0.012 + (y < 1.6 ? 0.1 * (1.6 - y) : 0)]; }); // prettier-ignore
  both(s => cord(75, TIMBER, [[s * 0.09, 1.56, -0.088, 0.011], [s * 0.094, 1.665, -0.092, 0.012], [s * 0.09, 1.782, -0.088, 0.011]], 5)); // prettier-ignore
  cord(
    75,
    TIMBER,
    [
      [0, 1.55, -0.142, 0.011],
      [0, 1.6, -0.152, 0.014],
      [0, 1.655, -0.15, 0.01],
    ],
    5,
  );
  for (const y of [1.625, 1.72]) cord(75, BOOT, Array.from({ length: 9 }, (_, i) => { const a = PI / 2 + 0.2 + (i / 8) * (-PI - 0.4); return [sin(a) * 0.1, y, 0.0 + cos(a) * 0.108 * (cos(a) < 0 ? 1 : 1), 0.006]; }).map(([x, y, z, r]) => [x, y, abs(z), r]), 4); // prettier-ignore
  // something on a string
  both(s => cord(76, BOOT, [[s * 0.085, 1.5, 0.03, 0.005], [s * 0.088, 1.45, before(s * 0.088, 1.45, 0.008), 0.005], [s * 0.012, 1.31, before(0, 1.31, 0.01), 0.005]], 4)); // prettier-ignore
  {
    const z = before(0, 1.27, 0.02);
    cord(76, WHITE, [[0, 1.315, z, 0.008], [0.006, 1.285, z - 0.004, 0.02], [0, 1.25, z - 0.004, 0.024], [-0.008, 1.215, z, 0.013], [-0.004, 1.19, z, 0.004]], 6); // prettier-ignore
    both(s => cord(76, TIMBER, [[s * 0.014, 1.312, z, 0.006], [s * 0.04, 1.285, z, 0.008], [s * 0.046, 1.25, z + 0.002, 0.004]], 4)); // prettier-ignore
  }
  // the iron shoulder of somebody who had two: three plates, one over the next, on the right only, and a strap across
  for (const [i, x, y, r, d] of [[0, 0.17, 1.5, 0.072, 0.082], [1, 0.2, 1.46, 0.072, 0.084], [2, 0.218, 1.41, 0.066, 0.078]])
    tube(77, IRON, [[x - 0.012, y + 0.022, 0, 0.02, 0.024], [x - 0.006, y + 0.016, 0, r * 0.7, d * 0.7], [x, y - 0.012, 0, r, d], [x + 0.004, y - 0.055, 0, r + 0.006, d + 0.007], [x + 0.004, y - 0.058, 0, r - 0.004, d - 0.003]].map(q => (i ? q : q)), n); // prettier-ignore
  for (let i = 0; i < 3; i++) cord(77, IRON, [[0.165 + 0.026 * i, 1.518 - 0.014 * i, -0.036 + 0.036 * i, 0.011], [0.185 + 0.036 * i, 1.578 - 0.02 * i, -0.044 + 0.044 * i, 0.0015]], 5); // prettier-ignore
  both(s => cord(77, BOOT, [[0.15, 1.46, s * 0.085, 0.012], [0.05, 1.37, -s * before(0.05, 1.37, 0.012) * 1, 0.012], [-0.08, 1.26, -s * before(-0.08, 1.26, 0.012), 0.012], [-0.17, 1.19, s * 0.04, 0.012]].map(([x, y, z, r]) => [x, y, z, r]), 5)); // prettier-ignore
  // sticks out of the fire, tied round the head
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TURN + 0.15,
      l = 0.075 + (0.06 * ((i * 7) % 5)) / 4,
      at = (k, y) => [
        sin(a + 0.12 * k) * (0.1 + 0.035 * k),
        y,
        0.002 + cos(a + 0.12 * k) * (0.116 + 0.035 * k),
      ];
    cord(78, BOOT, [[...at(0, 1.7), 0.0085], [...at(0.5, 1.735 + l * 0.5), 0.0095], [...at(1, 1.735 + l), 0.007]], 5); // prettier-ignore
    if (i % 3 !== 1) ball(78, EMBER, at(1.05, 1.742 + l), 0.0085, i, 4);
  }
  cord(78, BOOT, Array.from({ length: 15 }, (_, i) => [sin((i / 14) * TURN) * 0.104, 1.716, 0.002 + cos((i / 14) * TURN) * 0.12, 0.011]), 5); // prettier-ignore
}
