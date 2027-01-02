// Many people at a distance or near by: one shape, posed by the graphics card. A game says each frame who is where and what they do,
// and the crowd sees to steps, turning and sitting down so that nobody jumps from one thing to another.
import * as THREE from 'base/vendor/three.module.min.js';
import * as G from './glsl-folk.js';
import { STUFF, head, locks, hand } from './anatomy.js';
import { Mover, PART, PARTS, poses } from './moves.js';
import { Solid, BOARD, TALL, moved } from './solid.js';
import { hash } from './random.js';
import { finery } from './finery.js';
import { tailoring } from './tailoring.js';
import { LOTS, lots, needs } from './wears.js';
import { topped } from './looks.js';
import { USES } from './uses.js';
import { Seated, home } from './seat.js';
import { SHED } from './shed.js';
import { AtWork, holding } from './atwork.js';
import { Touch } from './touch.js';
import { Worn } from './sheathed.js';
import { Aid } from './aids.js';
import { NEAR as IRON_NEAR } from './suited.js';
import { BODY, shoulder, rot } from './atwork.js';
import { Pictures, SIDES, ACROSS } from './pictures.js';
import { WIDE, apart, bends, body, hangs, write as bloods } from './gore.js';
import { together } from './handed.js';
import { spare } from './spare.js';
import { cross, unit } from './grips.js';
import { Held, THINGS } from './held.js';
import { bags } from './bags.js';
const CLOTH = 0,
  HOSE = 1,
  SKIN = 2,
  BOOT = 3,
  WOOD = 4,
  HAIR = 5,
  IRON = 6,
  WHITE = 7,
  IRIS = 8,
  LIPS = 9,
  FUR = 10,
  SECOND = 11, // cloth of the second colour; clothes.js says which
  PLAITED = 12, // straw
  LINEN = 13,
  APRON = 14, // linen or leather; 15 to 18 are in finery.js
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);

// What the ready-made heads and hands (anatomy.js) are of, in these numbers; and the numbers of the pieces of which everybody has some: a cut of hair or a hood,
// a beard or none, hands that are open or closed round something. glsl-folk.js decides who has which.
const OF = {
    [STUFF.skin]: SKIN,
    [STUFF.hair]: HAIR,
    [STUFF.white]: WHITE,
    [STUFF.iris]: IRIS,
    [STUFF.lips]: LIPS,
    [STUFF.mouth]: IRIS,
  },
  OWN = {
    short: 40,
    long: 41,
    bald: 42,
    stubble: 43,
    full: 44,
    open: 45,
    shut: 46,
    openL: 47,
    shutL: 48,
    thin: 80,
    point: 81,
    lip: 82,
    great: 83,
  },
  FACE = [0, 1.655, -0.012],
  WRIST = [0.23, 0.9, 0];

// moved: for a body posed by clips (moves.js), whose limbs bend smoothly and where every point says which two parts carry it.
// far: for the hundreds in the distance; 'armed' if one is to see what they fight with. fine: for the few near enough to talk to, who have fingers.
// coarse: everything that `rest` has on, with fewer corners: for whoever is a street's width off, and for everybody's shadow.
export function shape(moved = false, far = false, fine = false, coarse = false) {
  const P = [],
    N = [],
    S = [],
    I = [];
  // Rings [x, y, z, half width, half depth] of n points, closed at both ends if they are small there. lean: which way along the tube is up its rings.
  const tube = (bone, mat, rings, n = 7, flat = false) => {
    if (fine) n = Math.round(n * 1.5);
    if (coarse) n = Math.max(3, Math.round(n * 0.6));
    if (far === 'armed' && (bone === 10 || bone === 14 || bone === 15 || bone === 20)) n = 4;
    else if (far) {
      if (bone === 10 || (bone > 11 && bone < 15) || bone > 20) return;
      n = bone === 0 ? 6 : bone === 11 ? 3 : 4;
    }
    if (moved && !far && !coarse && !flat && bone < 9)
      rings = rings.flatMap((r, i) => {
        const q = rings[i + 1],
          k = q ? Math.min(3, Math.floor(Math.abs(q[1] - r[1]) / 0.075)) : 0;
        return [
          r,
          ...Array.from({ length: k }, (_, j) => r.map((v, c) => v + ((q[c] - v) * (j + 1)) / (k + 1))),
        ];
      });
    const b0 = P.length / 3;
    rings.forEach(([x, y, z, a, b], j) => {
      const p = rings[Math.max(0, j - 1)],
        q = rings[Math.min(rings.length - 1, j + 1)],
        len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1,
        g = -(q[3] - p[3]) / len;
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * 6.2831853,
          c = Math.cos(t),
          s = Math.sin(t);
        if (flat) {
          P.push(x + c * a, y + s * b, z);
          N.push(c, s, g);
        } else {
          P.push(x + c * a, y, z + s * b);
          N.push(c, g * Math.sign(q[1] - p[1] || 1), s);
        }
        S.push(bone, mat, i / n, y);
      }
    });
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = b0 + j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        I.push(a, b, c, b, d, c);
      }
  };
  // A ready-made piece in its place, turned to look the way we do, along -z.
  const piece = (bone, o, [x, y, z]) => {
    const b0 = P.length / 3;
    for (let i = 0; i < o.M.length; i++) {
      const k = i * 3;
      P.push(x + o.P[k], y + o.P[k + 1], z - o.P[k + 2]);
      N.push(o.N[k], o.N[k + 1], -o.N[k + 2]);
      S.push(bone, OF[o.M[i]], o.P[k] * 3 + o.P[k + 2] * 2, y + o.P[k + 1]);
    }
    for (const i of o.I) I.push(b0 + i);
  };
  for (const s of [-1, 1]) {
    const o = s < 0 ? 0 : 1,
      x = s * 0.09;
    tube(1 + o, HOSE, [
      [x, 0.95, 0, moved ? 0.055 : 0.085, moved ? 0.06 : 0.09],
      [x, 0.7, 0, moved ? 0.066 : 0.078, moved ? 0.07 : 0.085],
      [x, 0.46, 0, 0.058, 0.062],
    ]);
    tube(3 + o, BOOT, [
      [x, 0.5, 0, 0.056, 0.06],
      [x, 0.34, 0.012, 0.056, 0.064],
      [x, 0.1, 0.01, 0.042, 0.05],
      [x, 0.05, 0.01, 0.045, 0.06],
      [x, 0, 0.0, 0.03, 0.05],
    ]);
    tube(
      3 + o,
      BOOT,
      [
        [x, 0.04, 0.05, 0.04, 0.035],
        [x, 0.045, -0.06, 0.046, 0.04],
        [x, 0.03, -0.15, 0.04, 0.026],
        [x, 0.025, -0.18, 0.01, 0.01],
      ],
      7,
      true,
    );
    tube(5 + o, CLOTH, [
      ...(moved
        ? [
            [s * 0.155, 1.466, 0, 0.001, 0.001],
            [s * 0.162, 1.461, 0, 0.026, 0.034],
            [s * 0.177, 1.443, 0, 0.043, 0.054],
          ]
        : [[s * 0.17, 1.46, 0, 0.03, 0.03]]),
      [s * (moved ? 0.194 : 0.2), 1.41, 0, moved ? 0.057 : 0.062, moved ? 0.063 : 0.066],
      [s * 0.215, 1.27, 0, 0.056, 0.06],
      [s * 0.225, 1.11, 0, 0.05, 0.052],
    ]);
    tube(7 + o, CLOTH, [
      [s * 0.225, 1.15, 0, 0.049, 0.051],
      [s * 0.228, 1.02, 0, 0.044, 0.046],
      [s * 0.23, 0.92, 0, 0.04, 0.042],
    ]);
    if (fine) {
      const at = [s * WRIST[0], WRIST[1], WRIST[2]];
      piece(s > 0 ? OWN.open : OWN.openL, hand(s), at);
      piece(s > 0 ? OWN.shut : OWN.shutL, hand(s, 0.92), at);
    } else
      tube(
        7 + o,
        SKIN,
        [
          [s * 0.23, 0.93, 0, 0.028, 0.032],
          [s * 0.23, 0.86, 0, 0.024, 0.042],
          [s * 0.23, 0.79, 0, 0.008, 0.014],
        ],
        6,
      );
  }
  tube(
    0,
    CLOTH,
    [
      [0, 0.56, 0, 0.215, 0.195],
      [0, 0.75, 0, 0.185, 0.155],
      [0, 0.98, 0, 0.15, 0.11],
      [0, 1.06, 0, 0.142, 0.104],
      [0, 1.22, 0, 0.168, 0.118],
      [0, 1.38, 0, moved ? 0.187 : 0.175, 0.108],
      ...(moved ? [[0, 1.43, 0, 0.18, 0.096]] : []),
      [0, 1.46, 0, moved ? 0.142 : 0.12, moved ? 0.078 : 0.085],
      [0, 1.5, 0, 0.058, 0.056],
    ],
    11,
  );
  tube(
    0,
    BOOT,
    [
      [0, 1.0, 0, 0.15, 0.112],
      [0, 1.005, 0, 0.158, 0.119],
      [0, 1.05, 0, 0.152, 0.114],
      [0, 1.055, 0, 0.14, 0.1],
    ],
    11,
  );
  if (moved && !far) {
    tube(
      9,
      SKIN,
      [
        [0, 1.44, 0.004, 0.052, 0.052],
        [0, 1.51, 0, 0.046, 0.049],
        [0, 1.57, 0.002, 0.043, 0.05],
        [0, 1.6, 0.004, 0.04, 0.05],
      ],
      8,
    );
    piece(9, head(fine), FACE);
    for (const style of ['short', 'long', 'bald', 'thin', 'stubble', 'full', 'point', 'lip', 'great'])
      piece(OWN[style], locks(style, fine), FACE);
  } else {
    tube(
      9,
      SKIN,
      [
        [0, 1.46, 0, 0.05, 0.05],
        [0, 1.53, -0.005, 0.05, 0.052],
        [0, 1.56, -0.02, 0.062, 0.078],
        [0, 1.64, -0.015, 0.073, 0.092],
        [0, 1.71, -0.005, 0.066, 0.085],
        [0, 1.755, 0, 0.02, 0.03],
      ],
      9,
    );
    tube(
      9,
      HAIR,
      [
        [0, 1.5, 0.045, 0.085, 0.06],
        [0, 1.58, 0.035, 0.09, 0.075],
        [0, 1.66, 0.022, 0.088, 0.088],
        [0, 1.73, 0.012, 0.076, 0.085],
        [0, 1.785, 0.012, 0.02, 0.03],
      ],
      9,
    );
  }
  const pole = (bone, x, z, y0, y1, r) =>
      tube(
        bone,
        WOOD,
        [
          [x, y0, z, r, r],
          [x, y1, z, r, r],
        ],
        5,
      ),
    bar = (bone, mat, x0, x1, y, z0, z1, h) => {
      const b = P.length / 3;
      for (const [f, u, v] of [
        [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ],
        [
          [0, 1, 0],
          [0, 0, 1],
          [1, 0, 0],
        ],
        [
          [0, 0, 1],
          [1, 0, 0],
          [0, 1, 0],
        ],
      ])
        for (const s of [-1, 1]) {
          const k = P.length / 3,
            c = [(x0 + x1) / 2, y, (z0 + z1) / 2],
            e = [(x1 - x0) / 2, h / 2, (z1 - z0) / 2];
          for (const [i, j] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ]) {
            for (let m = 0; m < 3; m++) P.push(c[m] + e[m] * (f[m] * s + u[m] * i + v[m] * j));
            N.push(f[0] * s, f[1] * s, f[2] * s);
            S.push(bone, mat, i, j);
          }
          I.push(...(s > 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2]));
        }
      void b;
    };
  tube(
    10,
    WOOD,
    [
      [0.23, 0.84, 0.35, 0.016, 0.016],
      [0.23, 0.84, -0.8, 0.016, 0.016],
    ],
    5,
    true,
  );
  bar(10, IRON, 0.215, 0.245, 0.72, -0.84, -0.76, 0.3); // hoe, axe or pick: from where one stands they are much alike
  pole(11, 0.25, -0.03, 0.0, 2.05, 0.014);
  tube(
    11,
    IRON,
    [
      [0.25, 2.0, -0.03, 0.02, 0.012],
      [0.25, 2.1, -0.03, 0.03, 0.01],
      [0.25, 2.26, -0.03, 0.003, 0.003],
    ],
    5,
  );
  if (!moved) {
    // the plain walker has a sack; for everybody else see bags.js
    tube(
      12,
      WOOD,
      [
        [0, 0.98, 0.2, 0.1, 0.06],
        [0, 1.02, 0.22, 0.17, 0.11],
        [0, 1.32, 0.23, 0.18, 0.13],
        [0, 1.5, 0.21, 0.13, 0.09],
        [0, 1.53, 0.21, 0.02, 0.02],
      ],
      9,
    );
    tube(
      12,
      BOOT,
      [
        [-0.24, 1.48, 0.21, 0.055, 0.055],
        [0.24, 1.48, 0.21, 0.055, 0.055],
      ].map(([x, y, z, a]) => [x, y + 0.05, z, a, 0.05]),
      6,
    );
  }
  // the grip is leather, thin enough for the fingers to go round; the guard lies in line with the edges, above and below the hand
  tube(
    14,
    BOOT,
    [
      [0.23, 0.84, 0.105, 0.016, 0.016],
      [0.23, 0.84, -0.04, 0.016, 0.016],
    ],
    6,
    true,
  );
  tube(
    14,
    IRON,
    [
      [0.23, 0.84, -0.035, 0.018, 0.09],
      [0.23, 0.84, -0.055, 0.018, 0.09],
      [0.23, 0.84, -0.06, 0.008, 0.034],
      [0.23, 0.84, -0.8, 0.007, 0.028],
      [0.23, 0.84, -0.93, 0.002, 0.003],
    ],
    6,
    true,
  );
  tube(
    15,
    WOOD,
    [
      [0.23, 0.84, 0.12, 0.016, 0.016],
      [0.23, 0.84, -0.5, 0.015, 0.015],
    ],
    5,
    true,
  );
  tube(
    15,
    IRON,
    [
      [0.23, 0.84, -0.47, 0.02, 0.02],
      [0.23, 0.84, -0.52, 0.055, 0.055],
      [0.23, 0.84, -0.6, 0.062, 0.062],
      [0.23, 0.84, -0.67, 0.045, 0.045],
      [0.23, 0.84, -0.7, 0.01, 0.01],
    ],
    6,
    true,
  );
  // a round shield on the left arm: boards, a rim and a boss
  if (moved) {
    const [cx, cy, cz] = BOARD.at,
      disc = (mat, rings, n) => {
        const b = P.length / 3;
        for (const [out, r] of rings)
          for (let i = 0; i <= n; i++) {
            const t = (i / n) * 6.2831853;
            P.push(cx - out, cy + Math.cos(t) * r, cz + Math.sin(t) * r);
            N.push(-1, Math.cos(t) * 0.25, Math.sin(t) * 0.25);
            S.push(23, mat, i / n, 1.2 + r);
          }
        for (let j = 0; j < rings.length - 1; j++)
          for (let i = 0; i < n; i++) {
            const a = b + j * (n + 1) + i,
              c = a + n + 1;
            I.push(a, a + 1, c, a + 1, c + 1, c);
          }
      },
      n = far ? 8 : 16;
    disc(
      WOOD,
      [
        [0.03, 0],
        [0.025, 0.15],
        [0, 0.3],
        [-0.02, 0.3],
        [-0.005, 0],
      ],
      n,
    );
    disc(
      IRON,
      [
        [0.004, 0.292],
        [0.012, 0.315],
        [-0.022, 0.325],
        [-0.026, 0.292],
      ],
      n,
    );
    disc(
      IRON,
      [
        [0.075, 0],
        [0.065, 0.04],
        [0.03, 0.075],
      ],
      far ? 5 : 10,
    );
  }
  // a tall one, bent round whoever is behind it: painted boards, leather behind, an iron edge and boss. It hangs across the arm, so that it stands when
  // that is held up.
  if (moved) {
    const [cx, cy, cz] = BOARD.at,
      { up, low, wide } = TALL,
      sheet = (mat, out, u0, u1, v0, v1, m = 6, n = 2) => {
        const b = P.length / 3;
        for (let j = 0; j <= n; j++)
          for (let i = 0; i <= m; i++) {
            const u = u0 + ((u1 - u0) * i) / m,
              v = v0 + ((v1 - v0) * j) / n;
            P.push(cx - out + 0.9 * u * u, cy + u, cz + v);
            N.push(...(out < 0 ? [1, 0, 0] : [-1, 1.8 * u, 0]));
            S.push(39, mat, i / m, 1.2 + v);
          }
        for (let j = 0; j < n; j++)
          for (let i = 0; i < m; i++) {
            const a = b + j * (m + 1) + i,
              c = a + m + 1;
            I.push(a, a + 1, c, a + 1, c + 1, c);
          }
      },
      e = 0.028;
    sheet(WOOD, 0.03, -wide, wide, -up, low);
    sheet(BOOT, -0.001, -wide, wide, -up, low);
    sheet(IRON, 0.036, -wide, wide, -up, e - up, 6, 1);
    sheet(IRON, 0.036, -wide, wide, low - e, low, 6, 1);
    sheet(IRON, 0.036, -wide, e - wide, -up, low, 1, 1);
    sheet(IRON, 0.036, wide - e, wide, -up, low, 1, 1);
    const mid = (low - up) / 2;
    // the boss stands on the boards: its rim is on them, its middle further out
    const boss = P.length / 3;
    sheet(IRON, 0.07, -0.06, 0.06, mid - 0.06, mid + 0.06, 2, 2);
    for (let i = 0; i < 9; i++) if (i !== 4) P[(boss + i) * 3] += 0.034;
  }
  tube(
    20,
    IRON,
    [
      [0, 1.6, 0.012, 0.1, 0.118],
      [0, 1.66, 0.008, 0.098, 0.114],
      [0, 1.74, 0.004, 0.08, 0.094],
      [0, 1.8, 0.002, 0.03, 0.036],
      [0, 1.835, 0.002, 0.004, 0.004],
    ],
    9,
  );
  tube(
    20,
    IRON,
    [
      [0, 1.52, 0.06, 0.098, 0.066],
      [0, 1.6, 0.05, 0.1, 0.08],
    ],
    8,
  );
  tube(
    21,
    IRON,
    [
      [0, 1.06, 0, 0.155, 0.118],
      [0, 1.22, 0, 0.18, 0.134],
      [0, 1.36, 0, 0.186, 0.126],
      [0, 1.44, 0, 0.15, 0.1],
    ],
    11,
  );
  for (const s of [-1, 1])
    tube(
      21,
      IRON,
      [
        [s * 0.2, 1.34, 0, 0.082, 0.09],
        [s * 0.2, 1.42, 0, 0.078, 0.084],
        [s * 0.18, 1.475, 0, 0.04, 0.05],
      ],
      7,
    );
  tube(
    13,
    WOOD,
    [
      [0.0, 0.96, -0.3, 0.1, 0.08],
      [0, 1.0, -0.3, 0.16, 0.12],
      [0, 1.14, -0.3, 0.19, 0.15],
      [0, 1.14, -0.3, 0.15, 0.11],
      [0, 1.08, -0.3, 0.02, 0.02],
    ],
    9,
  );
  if (moved && !far) garments(tube, { P, N, S, I }, fine);
  // What only the rich wear, and after it what only the wild do, come last, and are left out of the draw while nobody there has any of it.
  const poor = I.length;
  if (moved && !far) finery(tube, { P, N, S, I }, fine);
  if (moved && !far) tailoring({ P, N, S, I }, fine);
  if (moved && !far) bags({ P, N, S, I }, { fine });
  const plain = I.length;
  if (moved && !far) worn(tube, { P, N, S, I }, fine);
  const g = new THREE.InstancedBufferGeometry(),
    a = (d, k) => new THREE.BufferAttribute(new Float32Array(d), k);
  g.setAttribute('position', a(P, 3));
  g.setAttribute('normal', a(N, 3));
  g.setAttribute('aSkin', a(S, 4));
  g.setIndex(I);
  g.userData.plain = plain;
  g.userData.poor = poor;
  if (moved) g.setAttribute('aTwo', a(carried(P, S), 3));
  return g;
}
// Cloth laid round somebody, open in front; or behind, for front = -1. fold(a): how much further out it stands at that angle, if it lies in folds. rows: [y, how far back its middle is, half as wide, how deep, how far round it comes: 1.57 to the sides].
function wrapped({ P, N, S, I }, bone, mat, rows, n, front = 1, fold) {
  const b = P.length / 3;
  rows.forEach(([y, back, w, d, round], j) => {
    for (let i = 0; i <= n; i++) {
      const a = ((i / n) * 2 - 1) * round,
        x = Math.sin(a),
        z = Math.cos(a) * front,
        k = fold && j ? 1 + (fold(a) - 1) * Math.min(1, j / 2) : 1,
        t = fold && j ? (fold(a + 0.02) - fold(a - 0.02)) * 25 : 0; // how steeply the fold goes out there
      P.push(x * w * k, y, back + z * d * k);
      N.push(x - t * z * front, 0.15, z + t * x * front);
      S.push(bone, mat, a * w, y);
    }
  });
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const a = b + j * (n + 1) + i,
        c = a + n + 1;
      I.push(a, a + 1, c, a + 1, c + 1, c);
    }
}
// The pieces of clothes.js, bone 50 and up in the order of KIT there. Under all of them is the tunic everybody has.
function garments(tube, o, fine) {
  const n = fine ? 15 : 9;
  tube(50, CLOTH, [[0, 1.0, 0, 0.152, 0.112], [0, 0.88, 0, 0.18, 0.142], [0, 0.72, 0, 0.21, 0.178], [0, 0.54, 0, 0.234, 0.208], [0, 0.34, 0, 0.256, 0.234], [0, 0.11, 0, 0.276, 0.258]], n); // prettier-ignore
  wrapped(o, 51, APRON, [[1.33, 0, 0.17, 0.134, 0.5], [1.16, 0, 0.172, 0.138, 0.6], [1.03, 0, 0.166, 0.13, 0.95], [0.9, 0, 0.19, 0.158, 1.0], [0.74, 0, 0.218, 0.19, 1.0], [0.56, 0, 0.242, 0.216, 0.95], [0.44, 0, 0.254, 0.228, 0.9]], fine ? 9 : 5, -1); // prettier-ignore
  wrapped(o, 52, SECOND, [[1.53, 0.0, 0.075, 0.08, 2.5], [1.49, 0.0, 0.19, 0.13, 2.2], [1.4, 0.0, 0.275, 0.158, 1.9], [1.2, 0.0, 0.262, 0.18, 1.55], [0.96, 0.01, 0.262, 0.2, 1.4], [0.72, 0.02, 0.272, 0.225, 1.3], [0.48, 0.03, 0.282, 0.245, 1.2], [0.36, 0.03, 0.286, 0.25, 1.15]], n); // prettier-ignore
  tube(52, IRON, [[0.05, 1.475, -0.098, 0.004, 0.004], [0.05, 1.468, -0.106, 0.018, 0.008], [0.05, 1.446, -0.114, 0.018, 0.008], [0.05, 1.438, -0.11, 0.004, 0.004]], 6); // prettier-ignore
  tube(53, SECOND, [[0, 1.535, 0.008, 0.075, 0.08], [0, 1.5, 0.006, 0.145, 0.11], [0, 1.43, 0, 0.226, 0.132], [0, 1.33, 0, 0.246, 0.14], [0, 1.24, 0.01, 0.246, 0.142], [0, 1.235, 0.01, 0.2, 0.12]], n); // prettier-ignore
  // On the head. What goes round the face is open in front as far down as the brow, and closed over the crown.
  wrapped(o, 54, LINEN, [[1.565, 0.0, 0.09, 0.1, 1.55], [1.62, 0.0, 0.102, 0.116, 1.6], [1.7, 0.0, 0.106, 0.122, 1.75], [1.742, 0.0, 0.102, 0.118, 3.1416], [1.785, 0.002, 0.078, 0.092, 3.1416], [1.812, 0.004, 0.02, 0.024, 3.1416]], n); // prettier-ignore
  wrapped(o, 55, SECOND, [[1.36, 0.03, 0.2, 0.12, 1.3], [1.46, 0.02, 0.17, 0.115, 1.6], [1.545, 0.005, 0.102, 0.106, 1.9], [1.62, 0.0, 0.103, 0.118, 1.65], [1.7, 0.0, 0.108, 0.125, 1.75], [1.742, 0.0, 0.104, 0.121, 3.1416], [1.788, 0.004, 0.08, 0.095, 3.1416], [1.818, 0.008, 0.02, 0.024, 3.1416]], n); // prettier-ignore
  tube(56, PLAITED, [[0, 1.73, 0, 0.09, 0.105], [0, 1.725, 0, 0.235, 0.25], [0, 1.735, 0, 0.235, 0.25], [0, 1.755, 0, 0.108, 0.125], [0, 1.83, 0.002, 0.088, 0.102], [0, 1.85, 0.002, 0.03, 0.034]], fine ? 18 : 11); // prettier-ignore
  tube(57, SECOND, [[0, 1.715, 0.004, 0.1, 0.116], [0, 1.72, 0.004, 0.11, 0.126], [0, 1.76, 0.004, 0.108, 0.124], [0, 1.765, 0.004, 0.102, 0.118], [0, 1.82, 0.01, 0.078, 0.088], [0, 1.845, 0.014, 0.014, 0.016]], n); // prettier-ignore
  tube(58, BOOT, [[-0.135, 1.03, -0.09, 0.02, 0.012], [-0.14, 0.99, -0.105, 0.045, 0.026], [-0.144, 0.92, -0.12, 0.056, 0.036], [-0.144, 0.88, -0.122, 0.044, 0.028], [-0.144, 0.87, -0.122, 0.01, 0.01]], 7); // prettier-ignore
  tube(59, SECOND, [[0, 1.545, 0.012, 0.072, 0.078], [0, 1.55, 0.016, 0.094, 0.1], [0, 1.515, 0.02, 0.118, 0.118], [0, 1.47, 0.006, 0.176, 0.122], [0, 1.39, 0, 0.226, 0.136], [0, 1.385, 0, 0.18, 0.11]], n); // prettier-ignore
  // To be looked at in: a wide skirt in folds, open in front over the one below it, a bodice laced up the front, and sleeves that are full at the shoulder (`dress` in looks.js).
  const fold = (round, deep, n) => a =>
    1 + deep * Math.cos(a * n) * Math.min(1, Math.max(0, 1.15 * (round - Math.abs(a))));
  wrapped(o, 96, SECOND, [[1.03, 0, 0.16, 0.125, 0.55], [0.9, 0, 0.215, 0.178, 0.62], [0.7, 0, 0.274, 0.245, 0.7], [0.45, 0, 0.318, 0.298, 0.75], [0.07, 0, 0.36, 0.342, 0.8]], fine ? 12 : 6, -1, fold(1.2, 0.03, 9)); // prettier-ignore
  wrapped(o, 96, CLOTH, [[1.05, 0, 0.162, 0.126, 2.9], [0.97, 0, 0.212, 0.17, 2.78], [0.86, 0.005, 0.262, 0.222, 2.68], [0.68, 0.01, 0.31, 0.278, 2.6], [0.42, 0.02, 0.356, 0.332, 2.54], [0.05, 0.03, 0.4, 0.386, 2.5]], fine ? 46 : 22, 1, fold(3.2, 0.055, 11)); // prettier-ignore
  tube(97, SECOND, [[0, 0.985, -0.004, 0.158, 0.122], [0, 1.0, -0.004, 0.17, 0.134], [0, 1.08, 0, 0.161, 0.127], [0, 1.2, 0, 0.172, 0.136], [0, 1.31, 0, 0.187, 0.146], [0, 1.37, 0, 0.186, 0.142], [0, 1.376, 0, 0.166, 0.118]], n); // prettier-ignore
  for (const s of [-1, 1]) tube(98, CLOTH, [[s * 0.2, 1.475, 0, 0.05, 0.05], [s * 0.214, 1.465, 0, 0.082, 0.086], [s * 0.226, 1.41, 0, 0.097, 0.104], [s * 0.228, 1.33, 0, 0.092, 0.098], [s * 0.226, 1.262, 0, 0.066, 0.068], [s * 0.226, 1.25, 0, 0.05, 0.05]], n); // prettier-ignore
  tube(59, SECOND, [[0, 1.55, 0.09, 0.06, 0.03], [0, 1.5, 0.13, 0.085, 0.05], [0, 1.4, 0.15, 0.05, 0.036], [0, 1.31, 0.15, 0.01, 0.01]], 7); // prettier-ignore
}
// What people wear who live outside, and one thing they carry. Each is a piece of its own, there for whoever has its bit in `wear` (WEAR below).
function worn(tube, { P, N, S, I }, fine) {
  const both = f => [-1, 1].forEach(f),
    rag = (i, k) => 0.5 - hash(i, k, 1551);
  // A skin laid round somebody from behind. rows: [y, how far back its middle is, half as wide, how deep, how far round it comes: 1.57 to the sides], ragged below.
  const drape = (bone, rows, rough, n = fine ? 14 : 8) => {
    const b = P.length / 3;
    rows.forEach(([y, back, w, d, round], j) => {
      const last = j === rows.length - 1;
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * 2 - 1,
          a = u * round,
          x = Math.sin(a),
          z = Math.cos(a);
        const edge = i && i < n ? 0 : 0.1 * rag(j, i); // ragged down the sides as well
        P.push(
          x * w * (1 - Math.abs(edge)),
          y + (last ? rough * rag(i, bone) * 2 : 0) + 0.3 * edge,
          back + z * d,
        );
        N.push(x, 0.12, z);
        S.push(bone, FUR, u * 0.5, 1 - y);
      }
    });
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = b + j * (n + 1) + i,
          c = a + n + 1;
        I.push(a, a + 1, c, a + 1, c + 1, c);
      }
  };
  drape(
    22,
    [
      [1.565, 0.0, 0.095, 0.105, 1.5],
      [1.5, 0.0, 0.17, 0.125, 1.75],
      [1.4, 0.0, 0.245, 0.15, 1.6],
      [1.2, 0.0, 0.235, 0.165, 1.35],
      [0.96, 0.01, 0.23, 0.17, 1.2],
      [0.76, 0.02, 0.22, 0.18, 1.05],
      [0.58, 0.03, 0.17, 0.18, 0.95],
    ],
    0.07,
  );
  // its forepaws, over the shoulders and down in front
  both(s =>
    tube(
      22,
      FUR,
      [
        [s * 0.16, 1.5, -0.02, 0.05, 0.02],
        [s * 0.11, 1.4, -0.135, 0.045, 0.014],
        [s * 0.075, 1.26, -0.15, 0.034, 0.013],
        [s * 0.06, 1.14, -0.152, 0.03, 0.014],
        [s * 0.055, 1.1, -0.152, 0.01, 0.008],
      ],
      6,
    ),
  );
  // Its head over one's own: from the nape over the crown, and out over the brow as far as there is of it. wide: how broad; ends: the snout's rings.
  const cap = (bone, mat, wide, ends) =>
    tube(
      bone,
      mat,
      [
        [0, 1.56, 0.112, 0.07 * wide, 0.025],
        [0, 1.68, 0.115, 0.1 * wide, 0.035],
        [0, 1.775, 0.07, 0.11 * wide, 0.045],
        [0, 1.808, -0.005, 0.108 * wide, 0.045],
        ...ends,
      ],
      fine ? 11 : 8,
    );
  // hair of it hanging down at the sides of the face
  const cheeks = (bone, k = 1) =>
    both(s =>
      tube(
        bone,
        FUR,
        [
          [s * 0.085, 1.79, 0.02, 0.02, 0.06],
          [s * 0.103 * k, 1.68, 0.03, 0.019, 0.066],
          [s * 0.112 * k, 1.57, 0.035, 0.022, 0.06],
          [s * 0.125 * k, 1.47, 0.02, 0.016, 0.034],
          [s * 0.125 * k, 1.42, 0.01, 0.004, 0.006],
        ],
        6,
      ),
    );
  const dot = (bone, mat, [x, y, z], r) => tube(bone, mat, [[x, y + r, z, 0.2 * r, 0.2 * r], [x, y + 0.5 * r, z, 0.9 * r, 0.9 * r], [x, y - 0.5 * r, z, 0.9 * r, 0.9 * r], [x, y - r, z, 0.2 * r, 0.2 * r]], 5); // prettier-ignore
  const fangs = (bone, y, z) =>
    both(s => tube(bone, WHITE, [[s * 0.024, y, z, 0.007, 0.007], [s * 0.022, y - 0.04, z - 0.004, 0.001, 0.001]], 4)); // prettier-ignore
  // a wolf
  cap(24, FUR, 1, [
    [0, 1.795, -0.075, 0.084, 0.044],
    [0, 1.76, -0.13, 0.05, 0.036],
    [0, 1.738, -0.19, 0.036, 0.028],
    [0, 1.728, -0.218, 0.014, 0.012],
  ]);
  cheeks(24);
  fangs(24, 1.715, -0.185);
  dot(24, BOOT, [0, 1.738, -0.214], 0.014);
  both(s => {
    dot(24, BOOT, [s * 0.046, 1.797, -0.104], 0.0085);
    tube(24, FUR, [[s * 0.06, 1.795, 0.02, 0.038, 0.02], [s * 0.076, 1.87, 0.022, 0.022, 0.01], [s * 0.086, 1.93, 0.018, 0.003, 0.003]], 5); // prettier-ignore
  });
  // a bear: broader, blunt, with round ears
  cap(28, FUR, 1.22, [
    [0, 1.81, -0.08, 0.112, 0.058],
    [0, 1.765, -0.145, 0.066, 0.05],
    [0, 1.742, -0.205, 0.054, 0.042],
    [0, 1.735, -0.23, 0.024, 0.02],
  ]);
  cheeks(28, 1.2);
  fangs(28, 1.71, -0.195);
  dot(28, BOOT, [0, 1.762, -0.23], 0.024);
  both(s => {
    dot(28, BOOT, [s * 0.056, 1.812, -0.124], 0.009);
    tube(28, FUR, [[s * 0.095, 1.83, 0.02, 0.036, 0.018], [s * 0.112, 1.875, 0.022, 0.036, 0.016], [s * 0.118, 1.905, 0.02, 0.014, 0.008]], 6); // prettier-ignore
  });
  // antlers on a cap of hide
  const horn = (bone, mat, l) => both(s => tube(bone, mat, l.map(([x, y, z, r]) => [s * x, y, z, r, r]), 5)); // prettier-ignore
  cap(25, FUR, 1, [[0, 1.79, -0.08, 0.075, 0.03], [0, 1.765, -0.105, 0.03, 0.01]]); // prettier-ignore
  horn(25, WOOD, [[0.05, 1.82, 0, 0.017], [0.13, 1.93, 0.05, 0.015], [0.23, 2.05, 0.05, 0.012], [0.22, 2.22, -0.03, 0.004]]); // prettier-ignore
  horn(25, WOOD, [[0.12, 1.91, 0.045, 0.011], [0.12, 2.0, -0.06, 0.008], [0.11, 2.07, -0.12, 0.003]]); // prettier-ignore
  horn(25, WOOD, [[0.22, 2.04, 0.05, 0.01], [0.3, 2.11, 0.03, 0.007], [0.35, 2.2, 0.0, 0.003]]); // prettier-ignore
  // Feathers: from a to b, so wide, with a dark tip.
  const feather = (bone, a, b, w, mats = [WHITE, BOOT]) => {
    const at = k => a.map((v, i) => v + (b[i] - v) * k);
    tube(bone, mats[0], [[...at(0), 0.003, 0.003], [...at(0.2), w * 0.8, 0.003], [...at(0.7), w, 0.003]], 4); // prettier-ignore
    tube(bone, mats[1], [[...at(0.7), w, 0.0032], [...at(0.88), w * 0.8, 0.003], [...at(1), 0.002, 0.002]], 4); // prettier-ignore
  };
  // a raven: its beak over the brow, its feathers standing up behind
  cap(26, FUR, 1, [
    [0, 1.785, -0.08, 0.07, 0.04],
    [0, 1.755, -0.12, 0.028, 0.028],
    [0, 1.715, -0.2, 0.017, 0.02],
    [0, 1.665, -0.26, 0.003, 0.004],
  ]);
  cheeks(26);
  for (let i = -2; i < 3; i++) feather(26, [i * 0.035, 1.76, 0.1], [i * 0.1, 1.98 - 0.02 * i * i, 0.22], 0.022, [FUR, FUR]); // prettier-ignore
  // a band with feathers all round the back of it
  tube(29, BOOT, [[0, 1.685, -0.004, 0.094, 0.112], [0, 1.7, -0.004, 0.096, 0.114], [0, 1.728, -0.002, 0.094, 0.11], [0, 1.735, -0.002, 0.086, 0.1]], fine ? 12 : 8); // prettier-ignore
  for (let i = -4; i < 5; i++) {
    const a = i * 0.36,
      l = 0.25 - 0.008 * i * i;
    feather(29, [Math.sin(a) * 0.095, 1.7, Math.cos(a) * 0.105], [Math.sin(a) * (0.1 + 0.5 * l), 1.7 + l, Math.cos(a) * (0.11 + 0.35 * l)], 0.018); // prettier-ignore
  }
  // the bare skull of a ram, with its horns
  cap(30, WHITE, 0.94, [
    [0, 1.8, -0.08, 0.07, 0.04],
    [0, 1.755, -0.15, 0.036, 0.03],
    [0, 1.715, -0.215, 0.026, 0.018],
    [0, 1.705, -0.23, 0.01, 0.008],
  ]);
  both(s => dot(30, BOOT, [s * 0.06, 1.8, -0.09], 0.021));
  horn(30, WOOD, [[0.07, 1.83, 0.0, 0.032], [0.14, 1.86, 0.06, 0.03], [0.19, 1.79, 0.1, 0.026], [0.2, 1.69, 0.06, 0.021], [0.2, 1.66, -0.02, 0.014], [0.22, 1.7, -0.08, 0.004]]); // prettier-ignore
  // a collar of thick fur over both shoulders
  tube(
    31,
    FUR,
    [
      [0, 1.55, 0.012, 0.08, 0.085],
      [0, 1.515, 0.01, 0.13, 0.115],
      [0, 1.46, 0.005, 0.225, 0.145],
      [0, 1.36, 0.0, 0.272, 0.162],
      [0, 1.31, 0.0, 0.262, 0.155],
      [0, 1.3, 0.0, 0.2, 0.12],
    ],
    fine ? 14 : 9,
  );
  // teeth on a string
  for (let i = -3; i < 4; i++) {
    const x = i * 0.03,
      y = 1.39 + 0.007 * i * i;
    tube(32, WHITE, [[x, y, -0.128 + 0.004 * i * i, 0.006, 0.005], [x, y - 0.038, -0.134 + 0.004 * i * i, 0.0015, 0.0015]], 4); // prettier-ignore
  }
  // furs round the hips
  tube(
    33,
    FUR,
    [
      [0, 1.04, 0, 0.16, 0.125],
      [0, 1.0, 0, 0.178, 0.142],
      [0, 0.86, 0, 0.21, 0.165],
      [0, 0.7, 0, 0.226, 0.18],
      [0, 0.64, 0, 0.215, 0.17],
    ],
    fine ? 13 : 9,
  );
  // and round forearms and shins
  both(s => {
    tube(38, FUR, [[s * 0.222, 1.1, 0, 0.046, 0.046], [s * 0.224, 1.06, 0, 0.056, 0.056], [s * 0.228, 0.96, 0, 0.05, 0.05], [s * 0.229, 0.94, 0, 0.034, 0.034]], 7); // prettier-ignore
    tube(38, FUR, [[s * 0.09, 0.45, 0, 0.06, 0.06], [s * 0.09, 0.4, 0, 0.082, 0.084], [s * 0.09, 0.2, 0.005, 0.072, 0.076], [s * 0.09, 0.15, 0.005, 0.05, 0.055]], 7); // prettier-ignore
  });
  // a drum between the knees, or carried before one
  tube(16, WOOD, [[0, 0.5, -0.44, 0.12, 0.12], [0, 0.62, -0.44, 0.14, 0.14], [0, 0.84, -0.44, 0.165, 0.165], [0, 0.945, -0.44, 0.16, 0.16]], fine ? 14 : 9); // prettier-ignore
  tube(16, WHITE, [[0, 0.9, -0.44, 0.171, 0.171], [0, 0.955, -0.44, 0.169, 0.169], [0, 0.962, -0.44, 0.155, 0.155], [0, 0.964, -0.44, 0.004, 0.004]], fine ? 14 : 9); // prettier-ignore
}
// Which two parts of moves.js carry each point of the shape, and how much the second does.
function carried(P, S) {
  const o = [],
    r = (a, b, x) => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
  for (let i = 0; i < S.length / 4; i++) {
    const b = S[i * 4],
      x = P[i * 3],
      y = P[i * 3 + 1],
      z = P[i * 3 + 2],
      R = x > 0 ? 1 : 0;
    let q;
    if (b === 0)
      q =
        y < 0.97
          ? [PART.hips, PART.thighL + R, r(0.97, 0.62, y) * r(0, 0.075, Math.abs(x)) * 0.92]
          : y > 1.36 && Math.abs(x) > 0.1
            ? [PART.chest, PART.armL + R, 0.25]
            : [PART.hips, PART.chest, r(0.98, 1.32, y)];
    else if (b < 5)
      q =
        b > 2 && (z < -0.07 || y < 0.045)
          ? [PART.footL + R, 0, 0]
          : y > 0.6
            ? [PART.thighL + R, PART.hips, r(0.84, 0.95, y) * 0.5]
            : y > 0.25
              ? [PART.thighL + R, PART.shinL + R, r(0.55, 0.4, y)]
              : [PART.shinL + R, PART.footL + R, r(0.13, 0.06, y)];
    else if (b < 9 || b === 89)
      q =
        y > 1.3
          ? [PART.armL + R, PART.chest, r(1.36, 1.46, y) * 0.85]
          : y > 1.0
            ? [PART.armL + R, PART.foreL + R, r(1.2, 1.06, y)]
            : [PART.foreL + R, PART.handL + R, r(0.93, 0.86, y)];
    else if (b === OWN.open || b === OWN.shut) q = [PART.foreR, PART.handR, r(0.93, 0.88, y)];
    else if (b === OWN.openL || b === OWN.shutL) q = [PART.foreL, PART.handL, r(0.93, 0.88, y)];
    else if ((b >= 40 && b < 50) || (b >= 80 && b < 88)) q = [PART.head, 0, 0];
    else if (b === 23 || b === 39) q = [PART.foreL, 0, 0];
    else if (b === 9) q = [PART.head, PART.chest, S[i * 4 + 1] === SKIN ? r(1.53, 1.47, y) * 0.7 : 0];
    else
      q = [
        b === 20 || (b > 23 && b < 31)
          ? PART.head
          : b === 16
            ? PART.hips
            : b === 21
              ? PART.chest
              : b === 12 || b === 13
                ? PART.chest
                : PART.grip,
        0,
        0,
      ];
    if (b >= 60 && b < 80) {
      const on = b - 60;
      if (on < 2 || on === 5 || on === 9 || on === 15 || on === 18) q = [PART.head, 0, 0];
      else if (on === 2) q = [PART.hips, PART.thighL, 0.3];
      else if (on === 7) q = [PART.head, PART.chest, 0.75];
      else if (on === 10 || on === 17) q = on === 10 || x > 0.1 ? [PART.chest, PART.armL + R, 0.4] : [PART.chest, 0, 0];
      else if (on === 11 || on === 13) q = [PART.chest, 0, 0];
      else if (on === 12 && y < 0.95) q = [PART.hips, PART.thighL + R, r(0.95, 0.6, y) * 0.6];
      else if (on !== 8) q = y > 1.36 && Math.abs(x) > 0.1 ? [PART.chest, PART.armL + R, 0.25] : [PART.hips, PART.chest, r(0.98, 1.32, y)]; // prettier-ignore
    }
    if (b === 85 && y < 1.7) q = [PART.head, PART.chest, r(1.7, 1.45, y)]; // what hangs down from a hat
    if (b === 87 && y < 1.6) q = [PART.head, PART.chest, r(1.6, 1.46, y) * 0.8]; // a wig that lies on the shoulders
    if (
      b === 22 ||
      b === 31 ||
      b === 32 ||
      b === 52 ||
      b === 53 ||
      b === 59 ||
      b === 68 ||
      b === 86 ||
      b === 88
    ) {
      // over the back it bends with it, at the shoulders with the arms, and what hangs lower goes with the legs
      const leg =
        b === 22 || b === 52 || b === 68 || b === 86
          ? r(1.0, 0.7, y) * (0.45 + 0.35 * r(0, 0.1, Math.abs(x)))
          : 0;
      q = leg
        ? [PART.hips, PART.thighL + R, leg]
        : y > 1.5
          ? [PART.head, PART.chest, r(1.62, 1.5, y)]
          : y > 1.24 && Math.abs(x) > 0.16
            ? [PART.chest, PART.armL + R, r(0.16, 0.27, Math.abs(x)) * 0.45]
            : [PART.chest, PART.hips, r(1.25, 0.98, y)];
    }
    if (b === 33) q = [PART.hips, PART.thighL + R, r(0.97, 0.62, y) * r(0, 0.075, Math.abs(x)) * 0.92];
    // a gown: from the hips to the thighs, and below the knee to the shins. glsl-folk.js holds it back from following every step.
    if (b === 50 || b === 96 || ((b === 51 || b === 88) && y < 0.97))
      q =
        y > 0.5
          ? [PART.hips, PART.thighL + R, r(0.97, 0.62, y) * r(0, 0.06, Math.abs(x)) * 0.92]
          : [PART.thighL + R, PART.shinL + R, r(0.5, 0.34, y) * 0.8];
    else if (b === 51) q = [PART.hips, PART.chest, r(0.98, 1.32, y)];
    if (b === 97) q = [PART.hips, PART.chest, r(0.98, 1.32, y)];
    if (b === 98) q = [PART.armL + R, PART.chest, r(1.33, 1.47, y) * 0.45];
    // what hangs at the side goes with the hips, its strap with the back
    if (b === 93) q = y < 0.96 ? [PART.hips, x > 0 ? PART.thighR : PART.thighL, r(0.95, 0.7, y) * 0.25] : [PART.chest, PART.hips, r(1.25, 0.98, y)]; // prettier-ignore
    if (b === 94) q = [PART.chest, PART.hips, r(1.25, 0.98, y)];
    if (b > 53 && b < 58) q = [PART.head, PART.chest, r(1.56, 1.44, y)];
    if (b === 58) q = [PART.hips, PART.thighL, 0.3];
    if (b === 38) q = [y > 0.8 ? PART.foreL + R : PART.shinL + R, 0, 0];
    if (b === 21 && Math.abs(x) > 0.15 && y > 1.3) q = [PART.chest, PART.armL + R, 0.4];
    o.push(...q);
  }
  return o;
}
const NONE = [0, 0, 0, 0, 0, 0, 0, 0], // nobody in particular's clothes
  SITS = 2 ** 18; // with the first number of `fit`, above what clothes.js has in it: how far they have sat down, in 7 steps
const FEW = 10, // how many have fingers at once
  NEAR = 10, // metres: beyond that a finger is thinner than a dot or two
  HALF = 18, // metres: from here on limbs move in every second picture while the game is thrifty (spare.js), and from there on in every third
  THIRD = 36,
  OFF = 22, // from here on nobody can count the corners of a sleeve
  DIM = 46, // from here on a tenth of the points will do, and a hat is a colour
  APART = 18, // how many pieces of those a blade has opened can be drawn at once, two or three for each of them
  DARK = 75, // beyond the finest map of shadows nobody's own can be told
  ROW = ['aAt', 'aHow', 'aDo', 'aWho', 'aFit', 'aLook'],
  PLAIN = 13, // metres, from which somebody who only stands there (packed.js) has no features
  SEEN = new THREE.Frustum(),
  VIEW = new THREE.Matrix4(),
  BALL = new THREE.Sphere();
export const GEAR = {
    none: -1,
    tool: 0,
    spear: 1,
    pack: 2,
    basket: 3,
    sword: 4,
    mace: 5,
    drum: 6,
    bow: 7,
    pike: 15,
  }, // (8 to 14: shed.js. A pike is a spear in every way, but for its length)
  // What is worn, one bit each: 16 * 2 ** (its piece in shape() - 20). dark, bare, face, chest and scar only colour what is there: a hide that is nearly black,
  // no shirt, fresh wounds across the face or the chest, an old one.
  WEAR = { helmet: 16, plates: 32, hide: 64, shield: 128, wolf: 256, antlers: 512, beak: 1024, dark: 2048, bear: 4096, feathers: 8192, skull: 16384, mantle: 32768, teeth: 65536, loins: 131072, bare: 262144, face: 524288, chest: 1048576, scar: 2097152, wraps: 4194304, tall: 8388608 }, // prettier-ignore
  // Whole skins, by the animal they came from.
  SKINS = {
    wolf: WEAR.hide + WEAR.wolf,
    bear: WEAR.hide + WEAR.bear + WEAR.dark,
    stag: WEAR.hide + WEAR.antlers,
    raven: WEAR.hide + WEAR.beak,
  },
  // `hood` for somebody who has lived outside: bare arms, wild hair, and what they have painted themselves with, if anything.
  WILD = { none: 5, ash: 6, clay: 7, red: 8, blue: 9 };
const CARRIED = new Set([GEAR.none, GEAR.tool, GEAR.spear, GEAR.sword, GEAR.mace]); // what of all they carry the plainest shape has
const FURS = ~(WEAR.helmet | WEAR.plates | WEAR.shield | WEAR.tall); // whatever is not armour
// What the one with this number puts on out there, so that no two look alike: { wear, build }. sign: the animal they all hold to, or null; first: whoever
// leads them. Everything follows from the number, so it is the same every time.
export function guise(id, { sign = null, skins = 1, first = false } = {}) {
  const h = k => hash(id, k, 1552),
    has = (k, much) => h(k) < much * skins,
    { hide, mantle, wolf, antlers, feathers, skull, teeth, loins, bare, scar, wraps } = WEAR,
    q = h(1) / Math.max(0.05, skins);
  let wear = 0;
  // on the head: mostly the animal, and then whatever else somebody found
  if (first) wear += sign === 'stag' ? SKINS.stag : (SKINS[sign] ?? hide + feathers);
  else if (q < 0.42 && SKINS[sign]) wear += SKINS[sign] - (h(2) < 0.35 ? hide : 0);
  else if (q < 0.52) wear += feathers;
  else if (q < 0.62) wear += skull;
  else if (q < 0.7) wear += sign === 'stag' ? wolf : antlers;
  if (!(wear & hide)) wear += has(3, 0.3) ? hide : has(4, 0.5) ? mantle : 0;
  if (has(5, 0.5)) wear += loins;
  if (has(6, 0.5)) wear += wraps;
  if (has(7, 0.45) || first) wear += teeth;
  if (h(8) < 0.5) wear += bare;
  if (h(9) < 0.3) wear += scar;
  return { wear, build: h(11) + h(12) - 0.7 };
}
const NOGAP = [0, 0];
export class Crowd {
  // uFolk: { value: [colour of each people] }; uFire: { value: Vector4 }, the nearest fire and how strong it is. mat: what things made with a Mason
  // are drawn with. packed: there may be some with `packed` (packed.js), who only stand there: they are plain from nearer on, and who is behind the eye is not drawn. into: a THREE.Group that stands at 0, 0, 0, for people in a room of their own (stage.enter): they are put in it, and lit by its lamps. With mat (and stage.moves) people really hold their tools, baskets and buckets (uses.js); without, these are part of the body's shape.
  constructor(
    stage,
    {
      max = 64,
      uFolk,
      uFire,
      uBounce = { value: new THREE.Vector3(0.035, 0.035, 0.035) },
      mat,
      into = null,
      packed = false,
    },
  ) {
    this.stage = stage;
    this.max = max += stage.moves ? FEW : 0;
    this.moves = stage.moves;
    this.into = into;
    if (mat && this.moves) {
      this.held = new Held(stage, mat, max * 2, into);
      this.moves.uses = USES;
    }
    this.from = { value: new THREE.Vector3() };
    this.known = new Map();
    this.n = 0;
    this.tick = 0;
    this.packed = packed;
    this.still = packed && new Uint8Array(max); // which rows are such people
    this.uniforms = { uFrom: this.from, uFolk, uFire, uBounce };
    // What is known of each, a row for a person: where they are, how they stand, what they have on.
    this.row = {};
    for (const k of ROW) this.row[k] = new Float32Array(max * 4);
    if (this.moves) {
      this.pose = new Float32Array(max * PARTS * 8);
      this.uniforms.tPose = { value: (this.poses = poses(this.pose, max)) };
      this.gore = new Float32Array(max * WIDE * 4);
      this.uniforms.tGore = { value: (this.gores = poses(this.gore, max, WIDE)) };
    }
    const see = [
        G.crowdV,
        G.crowdF,
        {
          side: THREE.DoubleSide,
          defines: {
            FOLKS: uFolk.value.length,
            ...(into && { DEEP: 1 }),
            ...(this.moves && { GORE: 1, RUFFLED: 1 }),
          },
        },
      ],
      room = into ?? stage.scene, // a room of its own has no sun, and so no shadows of it
      dark = [G.crowdShadeV, 'void main(){gl_FragColor=vec4(1.);}', { side: THREE.DoubleSide, defines: {} }];
    // Those near enough to be looked in the eye have faces and fingers, never more than FEW of them; the rest are plainer from OFF on. Only those who
    // can be in the picture are drawn. Their shadows are everybody's, also of whoever stands behind one, and there the plain shape will always do.
    let split = null; // of the finest shape, before it is laid out in lots
    if (this.moves) {
      const fine = shape(true, false, true);
      split = body(fine);
      this.few = this.#layer(fine, FEW, see, room);
      this.off = this.#layer(shape(true, false, false, true), max, see, room);
      this.dim = (!into || packed) && this.#layer(shape(true, 'armed'), max, [see[0], see[1], { ...see[2], defines: { ...see[2].defines, PLAIN: 1, RUFFLED: false } }], room); // prettier-ignore
      this.shadow = !into && this.#layer(shape(true, false, false, true), max, dark, stage.shade);
      this.gloom = !into && this.#layer(shape(true, 'armed'), max, [dark[0], dark[1], { ...dark[2], defines: { PLAIN: 1 } }], stage.shade); // prettier-ignore
    } else this.shadow = !into && this.#layer(shape(), max, dark, stage.shade);
    this.rest = this.#layer(shape(!!this.moves), max, see, room);
    // and those who have come apart (gore.js)
    this.cleft = this.moves && this.#layer(split, Math.min(APART, max * 4), [see[0], see[1], { ...see[2], defines: { ...see[2].defines, CLEFT: 1 } }], room); // prettier-ignore
    this.open = new Map(); // in how many pieces they are, by their row
    this.layers = [this.cleft, this.few, this.rest, this.off, this.dim, this.shadow, this.gloom].filter(
      Boolean,
    );
    this.base = { x: 0, y: 0, z: 0 };
    if (!into) stage.before.push(() => this.settle());
  }
  // The eye has moved since show(). In a room of its own whoever has this calls it (stage.deep.before).
  settle() {
    const { base: b, from } = this,
      { eye } = this.stage;
    from.value.set(b.x - eye.x, b.y - eye.y, b.z - eye.z);
    this.#sort();
  }
  // So many bodies of one shape in one draw.
  #layer(g, max, [v, f, how], into) {
    const mat = this.stage.mat(v, f, { ...this.uniforms, ...(this.into && this.stage.deepU) }, { ...how, defines: { ...how.defines, ...(this.moves && { MOVES: 1 }) } }), // prettier-ignore
      o = this.#draw(g, max, mat, into);
    // those with everything on them: a draw for the bodies, and one for each lot of what is worn, with those who wear any of it (wears.js)
    if (this.moves && !how.defines.PLAIN && !how.defines.CLEFT) {
      const [body, ...rest] = lots(g);
      g.setDrawRange(...body);
      o.lots = rest;
      o.parts = [];
      o.part = k => {
        const h = new THREE.InstancedBufferGeometry();
        h.index = g.index;
        for (const a of ['position', 'normal', 'aSkin', 'aTwo']) h.setAttribute(a, g.attributes[a]);
        h.setDrawRange(...rest[k]);
        return this.#draw(h, max, mat, into);
      };
    }
    return o;
  }
  #draw(g, max, mat, into) {
    const sizes = Object.fromEntries(ROW.map(k => [k, 4])),
      o = { g, max, n: 0, ...together(g, this.moves ? { ...sizes, aRow: 1 } : sizes, max) };
    g.instanceCount = 0;
    o.mesh = new THREE.Mesh(g, mat);
    o.mesh.frustumCulled = false;
    if (into !== this.stage.shade) o.mesh.renderOrder = 1;
    into.add(o.mesh);
    return o;
  }
  // The meshes of these people, however many there are by now: for whoever hides them, or counts.
  get meshes() {
    return this.layers.flatMap(o => [o, ...(o.parts ?? [])]).filter(Boolean).map(o => o.mesh); // prettier-ignore
  }
  // Which lots the one in this row needs. They are mostly the same person as in the picture before, with the same things on: asked again only if not.
  #needs(i) {
    const { row: r } = this,
      q = i * 4,
      a = [r.aDo[q + 2], r.aDo[q + 3], r.aWho[q + 2], r.aAt[q + 3], r.aFit[q], r.aFit[q + 3], r.aLook[q], r.aLook[q + 1]], // prettier-ignore
      was = (this.asked ??= [])[i];
    if (was && a.every((v, k) => v === was.a[k])) return was.n;
    return (this.asked[i] = { a, n: needs(r, i) }).n;
  }
  // Before every picture: who is in it, and how closely one can look at them.
  #sort() {
    const { stage, row, layers, few, rest, off, dim, shadow, gloom, open } = this,
      { x, y, z } = this.from.value,
      A = row.aAt,
      zoom = Math.tan((stage.cam.fov * Math.PI) / 360) / 0.7, // through a long lens what is far is near
      far = [];
    for (const o of layers) {
      o.n = 0;
      if (o.parts) for (const q of o.parts) if (q) q.n = 0;
    }
    const write = (o, i, piece = 0) => {
        const n = o.n++;
        let p = n * o.each;
        for (const k of ROW) for (let j = 0; j < 4; j++) o.data[p++] = row[k][i * 4 + j];
        if (o.at.aRow) o.data[p] = i + piece * 0.1;
      },
      put = (o, i, piece) => {
        if (!o.lots) return write(o, i, piece);
        if (row.aFit[i * 4] > -0.5) write(o, i); // else it is a shield by itself (pieces.js)
        const w = (wears[i] ??= this.#needs(i));
        for (let k = 0; k < LOTS.length; k++)
          if (w & (1 << k) && o.lots[k][1]) write((o.parts[k] ??= o.part(k)), i);
      },
      wears = [];
    // a room has no frustum of its own, and mostly needs none
    if (this.packed) SEEN.setFromProjectionMatrix(VIEW.multiplyMatrices(stage.cam.projectionMatrix, stage.cam.matrixWorldInverse)); // prettier-ignore
    for (let i = 0; i < this.n; i++) {
      const X = A[i * 4] + x,
        Y = A[i * 4 + 1] + y,
        Z = A[i * 4 + 2] + z;
      const d = Math.hypot(X, Y, Z) * Math.min(1, zoom);
      const kit = row.aDo[i * 4 + 2],
        wear = Math.floor((kit + 1) / 16) * 16,
        fur = wear & FURS || !CARRIED.has(kit - wear); // which only the full shape has
      if (shadow && (d < DARK || !gloom)) put(gloom && d > 12 && !fur ? gloom : shadow, i);
      BALL.center.set(X, Y + 1, Z);
      BALL.radius = 1.7 * A[i * 4 + 3];
      if (this.packed) {
        if (!SEEN.intersectsSphere(BALL)) continue;
        // those who only stand there are plainer sooner: there are four of them in front of each other
        const o = this.still[i] ? (d > PLAIN ? dim : d > PLAIN / 3 ? off : null) : null;
        if (o) {
          put(o, i);
          continue;
        }
      } else if (!this.into && !stage.frustum.intersectsSphere(BALL)) continue;
      far.push([d, i, fur]);
    }
    if (few && far.length > 1) far.sort((a, b) => a[0] - b[0]);
    for (const [d, i, fur] of far) {
      const pieces = d < OFF * 2 ? (open.get(i) ?? 0) : 0;
      if (pieces && this.cleft.n + pieces <= this.cleft.max) {
        for (let j = 0; j < pieces; j++) put(this.cleft, i, j);
        continue;
      }
      put(
        few && d < NEAR && few.n < FEW ? few : dim && d > DIM && !fur ? dim : off && d > OFF ? off : rest,
        i,
      );
    }
    const done = o => {
      o.g.instanceCount = o.n;
      o.mesh.visible = o.n > 0;
      o.sends(o.n);
    };
    for (const o of layers) {
      done(o);
      if (o.parts) for (const q of o.parts) if (q) done(q);
    }
  }
  // list: [{ id, x, y, z, yaw, tall, build (0; -1 lean .. 1 stout), folk, tone, hood, stoop, work, sit, gear, look, fit (clothes.js: 4 numbers for what they have on, 4 for hair and finery) }]. dt in seconds. Returns nothing; what each is doing now is in `known`.
  show(list, dt) {
    const { eye } = this.stage;
    this.tick++;
    this.n = 0;
    this.open.clear();
    let bloody = false;
    this.held?.begin();
    this.suits?.begin();
    for (const { thing, T } of this.also ?? []) this.held?.add(thing, T); // things of the world that move with them, such as doors (doorway.js)
    this.#lie(dt);
    this.base = { x: eye.x, y: eye.y, z: eye.z };
    const wild = list.some(p => p.gear === GEAR.drum || (p.wear ?? 0) & FURS),
      rich = list.some(p => p.fit?.[5] > 0 || p.fit?.[7] % 2 ** 21 >= 1024),
      set = (l, n, a, b, c, d) => (
        (l[n * 4] = a),
        (l[n * 4 + 1] = b),
        (l[n * 4 + 2] = c),
        (l[n * 4 + 3] = d)
      );
    const e = k => 1 - Math.exp(-dt * k);
    for (const p of list) {
      if (this.n >= this.max) break;
      if (p.gear === GEAR.pike) ((p.gear = GEAR.spear), (p.pike = true));
      const n = this.n,
        { aAt: A, aHow: H, aDo: D, aWho: W, aFit: F, aLook: K } = this.row,
        fit = p.fit ?? NONE;
      let k = this.known.get(p.id);
      if (this.still) this.still[n] = 0;
      if (p.packed) {
        if (!k) this.known.set(p.id, (k = { mover: {}, yaw: p.yaw }));
        this.#packs(p, k, n, dt, set, fit);
        this.n++;
        continue;
      }
      if (k && !k.mover?.show) k = null; // they only stood there until now
      if (!k || Math.hypot(p.x - k.x, p.z - k.z) > 5)
        this.known.set(
          p.id,
          (k = {
            x: p.x,
            z: p.z,
            y: p.y,
            yaw: p.yaw,
            ph: p.id * 1.7,
            go: 0,
            work: p.work,
            sit: p.sit || +!!p.seat,
            look: 0,
          }),
        );
      const { x: px, z: pz } = k;
      const begins = this.moves && p.from && !(k.seen >= this.tick - 1) && p.from; // they were a picture until now (Throng), and go on as they were
      if (begins) Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, go: Math.min(4, (p.go ?? 0) / (1.35 * (p.tall ?? 1))) }); // prettier-ignore
      // Nobody is suddenly somewhere else. Where whoever moves them puts them further on than anybody can run, they walk the rest: gap is how far they still are from there.
      if (this.moves && !begins && dt > 0 && dt < 0.12) {
        const g = k.gap,
          gx = p.x + (g?.[0] ?? 0) - px,
          gz = p.z + (g?.[1] ?? 0) - pz,
          loose = !p.down && !p.fray && !p.plays && !p.seat && !p.hauls && !p.touch && !p.piece;
        if (!loose) k.gap = null;
        else if (k.seen === this.tick - 1 && Math.hypot(gx, gz) > 9 * dt + 0.05) k.gap = [px - p.x, pz - p.z];
        if (k.gap) {
          const d = Math.hypot(...k.gap),
            q = Math.max(0, 1 - ((1.6 + 0.8 * d) * dt) / d);
          k.gap = q > 0 ? k.gap.map(v => v * q) : null;
        }
      } else k.gap = null;
      const [ox, oz] = k.gap ?? NOGAP;
      k.seen = this.tick;
      const dx = p.x + ox - k.x,
        dz = p.z + oz - k.z,
        far = Math.hypot(dx, dz),
        v = dt > 0 ? far / dt : 0,
        tall = p.tall ?? 1;
      if (this.moves && far > 1e-4) {
        // which way they go, as they see it
        const c = Math.cos(k.yaw),
          s = Math.sin(k.yaw);
        p.aside = (c * dx - s * dz) / far;
        p.ahead = -(s * dx + c * dz) / far;
      }
      k.x = p.x + ox;
      k.z = p.z + oz;
      k.y += (p.y - k.y) * (far > 0 && !p.piece ? e(12) : 1);
      k.go += (Math.min(this.moves ? 4 : 1.6, v / (1.35 * tall)) - k.go) * e(7);
      k.ph += (far / (0.68 * tall * (0.55 + 0.45 * Math.max(0.6, k.go)))) * 3.14159 * (v > 0.05 ? 1 : 0);
      // flips: how often they have rolled over, for which a pose does the turning
      if (p.flips !== k.flips && k.flips !== undefined) k.yaw += Math.PI;
      k.flips = p.flips;
      // the same when somebody on the ground goes from one movement into another that begins the other way round
      const { turn = 0, body } = p.plays ?? {};
      if (body && body === k.body) k.yaw += turn - k.turn;
      k.turn = turn;
      k.body = body;
      k.yaw += wrap(p.yaw - k.yaw) * e(p.fray ? 14 : 5);
      const still = k.go < 0.25 ? 1 : 0;
      // what they own and are not using hangs on them (sheathed.js)
      let gear = p.gear ?? -1,
        wear = p.wear ?? 0;
      if (this.held && (p.calm || k.worn)) {
        const boards = wear & (WEAR.shield | WEAR.tall);
        k.worn ??= new Worn(p.id);
        if (
          k.worn.step(dt, {
            gear,
            board: boards,
            calm: p.calm,
            hurry: p.hurry ? 2 : p.fray && k.mover?.busy > 0,
          })
        ) {
          if (k.worn.t < 1) gear = -1;
          if (k.worn.s < 1) wear -= boards;
        }
      }
      k.work += ((p.down ? 2 : p.work * still) - k.work) * e(p.down ? 9 : 5);
      k.sit += ((p.sit || +!!p.seat) * still - k.sit) * e(3); // on a seat a gown goes with the knees
      k.look += (Math.max(-1.1, Math.min(1.1, p.look ?? 0)) - k.look) * e(4);
      set(A, n, k.x - eye.x, k.y - eye.y, k.z - eye.z, tall);
      // how many steps they have taken: with each their clothes fall anew (RUFFLED in glsl-folk.js)
      set(
        H,
        n,
        k.yaw,
        this.moves ? 0 : k.ph,
        this.moves ? (k.ph / Math.PI) % 64 : k.go,
        this.moves ? (p.build ?? 0) : (p.stoop ?? 0),
      );
      set(
        D,
        n,
        k.work,
        this.moves ? (p.mouth ?? Math.max(k.mover?.roar ?? 0, 0.6 * (k.mover?.call ?? 0))) : k.sit,
        (this.moves && k.sit > 0.5 && gear !== GEAR.sword && gear !== GEAR.drum ? -1 : gear) + wear,
        (p.id * 0.618) % 1,
      );
      set(W, n, p.folk, p.tone ?? 0.5, +(p.hood ?? 0), k.look);
      set(F, n, fit[0] + Math.round(k.sit * 7) * SITS, fit[1], fit[2], fit[3]);
      set(K, n, fit[4] ?? 0, fit[5] ?? 0, fit[6] ?? 0, topped(fit[7] ?? 0, wear));
      k.row = n;
      k.pose = this.pose;
      k.p = p;
      if (this.moves) {
        const { held } = this;
        if (!k.mover) {
          k.mover = new Mover(p.id);
          if (held) {
            k.busy = new AtWork(p.id);
            k.mover.hands = (M, a, dt) => {
              const { mover: m } = k;
              k.has = holding(
                k.p,
                k.go * 1.35,
                m.busy > 0 || m.player?.full ? '' : m.now,
                m.busy > 0 ? undefined : m.does,
              );
              const { eye } = this.stage,
                sits = /^sitting/.test(m.now) ? 'seat' : m.now === 'sit-ground-idle' ? 'ground' : null;
              if (sits || k.seat) {
                const q = home(k.p.seat, k, k.p.tall ?? 1);
                (k.seat ??= new Seated(k.p.id)).pose(
                  M,
                  a,
                  dt,
                  m.busy > 0 || m.player?.full ? null : sits,
                  q,
                  () => q?.floor ?? 0,
                );
                k.busy.by1 = k.seat.by;
              }
              k.busy.pose(M, a, dt, k.has, k.p, k, Math.hypot(k.x - eye.x, k.z - eye.z));
              if (k.p.touch || k.touch) {
                (k.touch ??= new Touch()).pose(M, a, dt, k.p.touch, k, k.p.tall ?? 1, k.busy.arm);
                k.touch.shut.forEach((r, i) => r >= 0 && k.touch.w[i] > 0.4 && (k.busy.shut[i] = true));
                if (!k.p.touch && !k.touch.still) k.touch = null;
              }
              if (k.worn) {
                // with nothing else to do, the left hand lies on the hilt
                k.worn.rests(dt, !k.has && !k.p.touch && !m.player?.full && !(m.busy > 0) && !k.p.down && k.sit < 0.1 && (!k.p.act || /^(idle-(a|subtle)|walk|march)/.test(k.p.act))); // prettier-ignore
                k.worn.bend(M, a, { BODY, shoulder, rot, turn: (...l) => k.busy.arm(...l) });
                k.worn.shut.forEach((v, i) => v && (k.busy.shut[i] = true));
              }
              // a crutch, a wooden leg (aids.js)
              if (k.p.aids || k.aid) {
                const q = k.p;
                (k.aid ??= new Aid(q.id)).bend(M, a, dt, q.aids, {
                  free: !q.fray && !q.down && !(k.sit > 0.3) && !k.has && !(m.busy > 0) && !m.player?.full && !((q.gear ?? -1) >= 0 && !q.calm), // prettier-ignore
                  go: k.go * 1.35,
                  BODY,
                  shoulder,
                  put: (i, g, w) => k.busy.arm(M, a, i, g, w),
                });
                k.aid.shut.forEach((v, i) => v && (k.busy.shut[i] = true));
                if (!q.aids && !k.aid.list.length) k.aid = null;
              }
            };
            k.mover.second = (M, a, dt, out, o) => k.busy.second(M, a, dt, out, o, k.p, k.mover);
          }
        }
        if (begins?.clip && this.moves.has(begins.clip))
          Object.assign(k.mover, { now: begins.clip, t: begins.t, was: null, fade: 1, busy: 0 });
        // Far off nobody sees whether limbs move in every picture or in every second or third; where somebody is and which way they go is always new.
        const o = n * PARTS * 8,
          off = Math.hypot(k.x - eye.x, k.z - eye.z),
          waits =
            spare.thrifty && off > HALF && !p.fray && !p.down && !p.gore && !p.piece
              ? off > THIRD
                ? 2
                : 1
              : 0;
        if (waits && !begins && k.kept && (k.owes ?? 0) < 0.12 && k.waited < waits) {
          k.waited++;
          k.owes += dt;
          this.pose.set(k.kept, o);
        } else {
          k.mover.slung = k.worn?.s < 1; // the shield hangs on their back
          k.mover.show(
            this.moves,
            p,
            k.go * 1.35 * tall,
            dt + (k.owes ?? 0),
            this.stage.U.uTime.value,
            this.pose,
            o,
          );
          if (waits) (k.kept ??= new Float32Array(PARTS * 8)).set(this.pose.subarray(o, o + PARTS * 8));
          else k.kept = null;
          k.waited = k.owes ? 0 : k.waited === undefined ? p.id % (waits + 1) : 0; // not all of them in the same picture
          k.owes = 0;
        }
        if (p.gore)
          (hangs(this.pose, n * PARTS * 8, p.gore.open), bends(this.pose, n * PARTS * 8, p.gore.broken));
        if (this.bleeds(n, p.gore)) bloody = true;
        if (held) this.#things(k, tall, D, H, n);
        if (p.plate && (p.d ?? 0) < IRON_NEAR) this.suits?.puts(k, tall, this.pose, n * PARTS * 8, p); // suited.js
      }
      this.n++;
    }
    this.held?.end();
    this.suits?.end();
    for (const { g, lots } of this.layers)
      if (!lots) g.setDrawRange(0, wild ? Infinity : rich ? g.userData.plain : g.userData.poor);
    if (this.moves) this.poses.needsUpdate = true;
    if (bloody || this.bloody) this.gores.needsUpdate = true;
    this.bloody = bloody;
    if (this.tick % 240 === 0)
      for (const [id, k] of this.known) if (k.seen < this.tick - 200) this.known.delete(id);
  }
  // Somebody in a house so full that all they can do is stand there (packed.js).
  #packs(p, k, n, dt, set, fit) {
    const { eye, U } = this.stage,
      { aAt: A, aHow: H, aDo: D, aWho: W, aFit: F, aLook: K } = this.row,
      { packed: q } = p,
      tall = p.tall ?? 1,
      o = n * PARTS * 8,
      own = q.kept && k.was === n; // still in the same row, so what was there last time still is
    this.still[n] = 1;
    set(A, n, p.x - eye.x, p.y - eye.y, p.z - eye.z, tall);
    // every other picture is enough for them, and for those further off every third
    q.owes = (q.owes ?? 0) + dt;
    if (!own || (this.tick + p.id) % (p.d > 6 ? 3 : 2) === 0) {
      q.pose(this.pose, o, U.uTime.value, q.owes);
      q.owes = 0;
      q.kept = true;
    }
    if (!own || k.p !== p) {
      set(W, n, p.folk, p.tone ?? 0.5, +(p.hood ?? 0), 0);
      set(F, n, fit[0], fit[1], fit[2], fit[3]);
      set(K, n, fit[4] ?? 0, fit[5] ?? 0, fit[6] ?? 0, topped(fit[7] ?? 0, p.wear));
    }
    set(H, n, p.yaw, q.holds ? (q.holds.side < 0 ? 1 : 2) : 0, 0, p.build ?? 0);
    set(D, n, 0, q.now * (0.35 + 0.35 * Math.sin(U.uTime.value * (2 + 2 * q.pace[0]) + p.id)), -1, (p.id * 0.618) % 1); // prettier-ignore
    Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, row: n, was: n, pose: this.pose, p, go: 0, seen: this.tick }); // prettier-ignore
    const { holds } = q;
    if (!holds || !this.held) return;
    // whatever it is, a mug above all, stays upright however the hand goes; paper goes with the arm
    const s = holds.side < 0 ? -1 : 1,
      hand = s < 0 ? PART.handL : PART.handR,
      palm = moved(this.pose, o, hand, [s * 0.23, 0.79, -0.01]),
      wrist = moved(this.pose, o, hand, [s * 0.225, 0.87, 0]),
      c = Math.cos(p.yaw) * tall,
      e = Math.sin(p.yaw) * tall,
      way = v => [c * v[0] + e * v[2], v[1] * tall, c * v[2] - e * v[0]],
      along = palm.map((v, i) => v - wrist[i]),
      l = Math.hypot(...along) || 1,
      up = holds.along ? along.map(v => v / l) : unit([along[0] * 1.2, 1, along[2] * 1.2]),
      flat = Math.hypot(along[0], along[2]) || 1,
      ahead = holds.along ? null : [along[0] / flat, 0, along[2] / flat],
      X = unit(ahead ? cross(up, ahead) : cross(up, Math.abs(up[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])),
      Z = cross(X, up),
      g = THINGS[holds.thing].grips[0].at,
      at = way(palm.map((v, i) => v - X[i] * g[0] - up[i] * g[1] - Z[i] * g[2]));
    this.held.add(holds.thing, { at: [p.x + at[0], p.y + at[1], p.z + at[2]], X: way(X), Y: way(up), Z: way(Z) }, 1, 0); // prettier-ignore
  }
  // What is on the one in this row (gore.js). Whether there is anything.
  bleeds(n, g) {
    const pieces = apart(g);
    if (pieces) this.open.set(n, pieces);
    return bloods(this.gore, n * WIDE * 4, g, this.pose, n * PARTS * 8);
  }
  // What was put down stays there for a while, until somebody has taken it in.
  #lie(dt) {
    this.lying = (this.lying ?? []).filter(q => (q.left -= dt) > 0);
    for (const { thing, T, left } of this.lying) this.held?.add(thing, left < 1.5 ? { ...T, at: [T.at[0], T.at[1] - 0.5 * (1.5 - left), T.at[2]] } : T); // prettier-ignore
  }
  // What somebody holds, out in the world; and it is then no longer part of their body's shape.
  #things(k, tall, D, H, n) {
    const { busy: B, p } = k,
      c = Math.cos(k.yaw) * tall,
      s = Math.sin(k.yaw) * tall,
      way = v => [c * v[0] + s * v[2], v[1] * tall, c * v[2] - s * v[0]];
    for (const { thing, T, open } of B.list) {
      const at = way(T.at),
        W = { at: [k.x + at[0], k.y + at[1], k.z + at[2]], X: way(T.X), Y: way(T.Y), Z: way(T.Z) };
      this.held.add(thing, W, 1, open);
      if (B.lays && B.up < 0.05) B.left = { thing, T: W, left: 9 + 8 * hash(p.id, this.tick, 6041) };
      // and here somebody has come for it
      if (B.up < 0.05 && !B.lays) this.lying = this.lying.filter(q => q.thing !== thing || Math.hypot(q.T.at[0] - W.at[0], q.T.at[2] - W.at[2]) > 1.2); // prettier-ignore
    }
    if (B.left && !B.lays) {
      this.lying.push(B.left);
      if (this.lying.length > 24) this.lying.shift();
      B.left = null;
    }
    for (const { thing, T } of k.aid ? [...(k.mover.props ?? []), ...k.aid.list] : (k.mover.props ?? [])) {
      const at = way(T.at);
      this.held.add(thing, { at: [k.x + at[0], k.y + at[1], k.z + at[2]], X: way(T.X), Y: way(T.Y), Z: way(T.Z) }, 1, 0); // prettier-ignore
    }
    if (k.worn) {
      const o = n * PARTS * 8;
      for (const { thing, T } of k.worn.things(
        (part, q) => moved(this.pose, o, part, q),
        k.worn.board === WEAR.tall,
        p.folk,
        {},
        p.slung,
      )) {
        // prettier-ignore
        const at = way(T.at);
        this.held.add(thing, { at: [k.x + at[0], k.y + at[1], k.z + at[2]], X: way(T.X), Y: way(T.Y), Z: way(T.Z) }, 1, 0); // prettier-ignore
      }
    }
    // a sickle goes through the belt until the corn is reached
    if (p.task === 'reap' && !p.fray && k.has?.use !== 'reap') {
      const o = n * PARTS * 8,
        at = (x, y, z) => moved(this.pose, o, PART.hips, [x, y, z]),
        u = at(-0.205, 0.99, 0.05),
        to = q => way(q.map((e, i) => e - u[i])),
        a = way(u);
      this.held.add('sickle', { at: [k.x + a[0], k.y + a[1], k.z + a[2]], X: to(at(-0.205, 0.99, 1.05)), Y: to(at(-0.245, -0.007, 0.05)), Z: to(at(0.795, 0.95, 0.05)) }, 1, 0); // prettier-ignore
    }
    // something out of the shed is held as a weapon is: along the hand, its lower side down
    const shed = p.grips ?? SHED[p.gear]?.thing ?? (p.claw ? 'claw' : null); // grips: or anything else of held.js in the right hand
    if (shed && !k.has) {
      const o = n * PARTS * 8,
        [u, v, w, z] = [
          [0, 0, 0],
          [1, 0, 0],
          [0, 0, -1],
          [0, 1, 0],
        ].map(([a, b, c]) => way(moved(this.pose, o, PART.grip, [0.23 + a, 0.84 + b, c]))),
        off = q => q.map((e, i) => (e - u[i]) / tall);
      this.held.add(shed, { at: [k.x + u[0], k.y + u[1], k.z + u[2]], X: off(v), Y: off(w), Z: off(z) }, 1, 0); // prettier-ignore
    }
    if (p.pike && !p.down && p.gear === GEAR.spear) {
      const o = n * PARTS * 8,
        [u, X, Y, Z] = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([a, b, c]) => way(moved(this.pose, o, PART.grip, [0.25 + a, 0.84 + b, c - 0.03]))), // prettier-ignore
        off = q => q.map((e, i) => (e - u[i]) / tall);
      this.held.add(
        'pike',
        { at: [k.x + u[0], k.y + u[1], k.z + u[2]], X: off(X), Y: off(Y), Z: off(Z) },
        1,
        0,
      );
      D[n * 4 + 2] = -1;
    }
    let gear = D[n * 4 + 2];
    // a hoe or a basket that is held for real, or was put away for now
    if (
      k.has &&
      k.sit <= 0.5 &&
      (p.gear === GEAR.tool || p.gear === GEAR.basket || /^(march|display|bears)$/.test(p.act))
    )
      gear += -1 - p.gear;
    D[n * 4 + 2] = gear;
    H[n * 4 + 1] =
      p.fists ?? (B.shut[0] || p.tug?.some(T => T.holds && !T.right) ? 1 : 0) + (B.shut[1] ? 2 : 0); // which hands are closed
  }
  // The pose of somebody who is fighting, as they were drawn last (63 numbers, as moves.js has them), or null.
  posed(id) {
    const k = this.known.get(id);
    return (this.moves && k && k.seen >= this.tick - 1 && k.mover?.broken?.last) || null;
  }
  // Somebody as something that can be hit, as they were drawn last; null for whoever is not drawn, or has no pose of their own.
  solid(id) {
    const k = this.known.get(id);
    if (!this.moves || !k || k.seen !== this.tick || k.row === undefined) return null;
    if (k.made !== this.tick) {
      const { p } = k,
        wear = Math.max(0, p.wear ?? 0);
      k.made = this.tick;
      k.solid = Solid.from(
        k.pose,
        k.row * PARTS * 8,
        { x: k.x, y: k.y, z: k.z, yaw: k.yaw, tall: p.tall },
        {
          gear: k.worn?.t < 1 ? -1 : p.pike ? GEAR.pike : p.gear,
          board: k.worn?.s < 1 ? false : wear & WEAR.tall ? 'tall' : !!(wear & WEAR.shield),
          guard: k.mover.wards ?? 0,
        },
      );
    }
    return k.solid;
  }
  // Where something fixed to one of their parts is now: at and way as `fix` gave them.
  stuck(id, { part, at, way }) {
    const k = this.known.get(id);
    if (!this.moves || !k || k.seen !== this.tick) return this.laid?.stuck(id, { part, at, way }) ?? null; // or they have come to rest
    const o = k.row * PARTS * 8,
      t = k.p.tall ?? 1,
      c = Math.cos(k.yaw),
      s = Math.sin(k.yaw),
      a = moved(k.pose, o, part, at),
      b = moved(
        k.pose,
        o,
        part,
        at.map((v, i) => v + way[i]),
      ),
      v = b.map((e, i) => e - a[i]);
    return {
      x: k.x + (c * a[0] + s * a[2]) * t,
      y: k.y + a[1] * t,
      z: k.z + (c * a[2] - s * a[0]) * t,
      way: [c * v[0] + s * v[2], v[1], c * v[2] - s * v[0]],
    };
  }
  // The other way about: a place and a direction in the world, as they are for one part of somebody at rest.
  fix(id, name, side, p, way) {
    const k = this.known.get(id);
    if (!this.moves || !k || k.row === undefined) return null;
    const part =
        typeof name === 'number' // one of PART, as solid.js says it (bone)
          ? name
          : name === 'shield'
            ? PART.foreL
            : name === 'arm'
              ? side < 0
                ? PART.foreL
                : PART.foreR
              : name === 'neck'
                ? PART.chest
                : name === 'leg'
                  ? side < 0
                    ? PART.thighL
                    : PART.thighR
                  : name === 'belly'
                    ? PART.hips
                    : PART[name],
      q = k.row * PARTS * 8 + part * 8,
      d = k.pose,
      t = k.p.tall ?? 1,
      c = Math.cos(k.yaw),
      s = Math.sin(k.yaw),
      home = (x, y, z) => {
        const a = c * x - s * z,
          b = s * x + c * z,
          [X, Y, Z, W] = [-d[q], -d[q + 1], -d[q + 2], d[q + 3]],
          u = 2 * (Y * b - Z * y),
          v = 2 * (Z * a - X * b),
          w = 2 * (X * y - Y * a);
        return [a + W * u + Y * w - Z * v, y + W * v + Z * u - X * w, b + W * w + X * v - Y * u];
      },
      l = c * d[q + 4] + s * d[q + 6],
      m = c * d[q + 6] - s * d[q + 4];
    return {
      part,
      at: home((p.x - k.x) / t - l, (p.y - k.y) / t - d[q + 5], (p.z - k.z) / t - m),
      way: home(...way),
    };
  }
}

// Hundreds more, further off, posed from a table made beforehand. Whoever is only a few dots tall is a picture of themselves (pictures.js), two triangles; as
// long as there is no picture yet, or through a long lens, they are bodies with a tenth of the points. Nobody who uses this has to know which.
// clad: so many of the nearest of them have faces and clothes, in a crowd so close that there are not bodies for all.
// uFolk, uFire, uBounce as for the crowd; clips: the names of those there may be.
const FADE = 0.3, // seconds for a body to become a picture, or the other way about
  CLAD = 20, // metres within which one sees what those have on who have no body of their own
  FAR = 1.25; // how many dots of the screen one dot of a picture may cover
export class Throng {
  constructor(
    stage,
    moves,
    clips,
    {
      max = 1000,
      armed = false,
      clad = 0,
      uFolk,
      uFire,
      uBounce = { value: new THREE.Vector3(0.035, 0.035, 0.035) },
    },
  ) {
    this.stage = stage;
    this.max = max;
    this.moves = moves;
    this.table = moves.table(clips);
    this.from = { value: new THREE.Vector3() };
    this.tick = 0;
    this.dt = 0;
    this.n = 0;
    const root = stage.root ?? stage;
    this.pictures = root.pictures ??= new Pictures(root, shape(true, 'armed'));
    const u = { uFrom: this.from, uFolk, uFire, uBounce },
      defines = { FOLKS: uFolk.value.length };
    this.bodies = this.#layer(
      shape(true, armed ? 'armed' : true),
      ['aAt', 'aHow', 'aDo', 'aWho', 'aFit', 'aLook'],
      stage.mat(G.crowdV, G.crowdF, { ...u, tPose: { value: this.table.texture } }, { side: THREE.DoubleSide, defines: { ...defines, MOVES: 1, TABLE: 1, PLAIN: 1 } }), // prettier-ignore
    );
    if (clad) {
      const g = shape(true, false, false, true);
      g.setDrawRange(0, g.userData.plain);
      this.clad = this.#layer(g, ['aAt', 'aHow', 'aDo', 'aWho', 'aFit', 'aLook'], stage.mat(G.crowdV, G.crowdF, { ...u, tPose: { value: this.table.texture } }, { side: THREE.DoubleSide, defines: { ...defines, MOVES: 1, TABLE: 1 } }), clad); // prettier-ignore
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); // prettier-ignore
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.flat = this.#layer(
      g,
      ['aAt', 'aDo', 'aWho', 'aFit', 'aLook', 'aCell', 'aBox'],
      stage.mat(
        G.pictureV,
        G.pictureF,
        { ...u, ...this.pictures.uniforms },
        {
          defines,
          alphaToCoverage: true, // how much of a dot they fill goes there, and must not end up in the page's own see-through
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.ZeroFactor,
          blendSrcAlpha: THREE.ZeroFactor,
          blendDstAlpha: THREE.OneFactor,
        },
      ),
    );
    this.base = { x: 0, y: 0, z: 0 };
    stage.before.push(() =>
      this.from.value.set(this.base.x - stage.eye.x, this.base.y - stage.eye.y, this.base.z - stage.eye.z),
    );
  }
  #layer(g, names, mat, max = this.max) {
    const o = { g, n: 0, max, ...together(g, Object.fromEntries(names.map(k => [k, 4])), max), mesh: new THREE.Mesh(g, mat) }; // prettier-ignore
    g.instanceCount = 0;
    o.mesh.frustumCulled = false;
    o.mesh.renderOrder = 1;
    this.stage.scene.add(o.mesh);
    return o;
  }
  begin() {
    const { eye, U } = this.stage,
      t = U.uTime.value;
    this.dt = Math.max(0, Math.min(0.2, t - (this.last ?? t)));
    this.last = t;
    this.tick++;
    this.n = this.bodies.n = this.flat.n = 0;
    if (this.clad) this.clad.n = 0;
    this.px = this.pictures.px;
    this.base = { x: eye.x, y: eye.y, z: eye.z };
  }
  // What is remembered of somebody from one frame to the next, so that they go from body to picture and back without a jerk; kept on whatever stands for them.
  of(who) {
    return (who.afar ??= { clip: '', t: 0, w: 1, seen: -9, bodied: -9 });
  }
  // Whether somebody who has just become a picture should keep their body for the moment it takes.
  lingers(who) {
    const q = this.of(who);
    return q.bodied >= this.tick - 1 && (q.w < 1 || q.seen < this.tick - 1);
  }
  // Said of everybody who has a body now: a picture they were a moment ago goes slowly. Returns how much of it there still is.
  bodied(who, over = false) {
    const q = this.of(who);
    q.bodied = this.tick;
    if (over) {
      // on their way to being a picture
      if (q.seen < this.tick - 1) q.w = 0;
      return (q.w = Math.min(1, q.w + this.dt / FADE));
    }
    return (q.w = q.seen < this.tick - 1 ? 0 : Math.max(0, q.w - this.dt / FADE));
  }
  // How far into which movement somebody is. does: as habit() in moves.js has it: [clip, how fast]; mover: that of their body, if they have or just had one,
  // which they go on from.
  step(who, [clip, rate], mover) {
    const q = this.of(who),
      { at } = this.table;
    if (!at[clip]) clip = 'idle-a';
    const had = q.seen >= this.tick - 1,
      from = q.bodied >= this.tick - 1 && mover?.now ? mover : had && q.clip !== clip ? { now: q.clip, t: q.t } : null, // prettier-ignore
      legs = /^walk|^jog|^sprint|-run$/;
    if (from) {
      if (from.now === clip) q.t = from.t;
      else if (legs.test(clip) && legs.test(from.now))
        q.t = (from.t / this.moves.long(from.now)) * at[clip][2];
    } else if (!had) q.t = hash(who.i ?? who.id ?? 0, 8, 931) * at[clip][2];
    if (!(from && from === mover)) q.t += this.dt * rate;
    q.clip = clip;
    if (q.bodied < this.tick - 1) q.w = 1;
    q.seen = this.tick;
    return q;
  }
  // One more. clip: what they do; t: how many seconds into it; w: how much of them is there, while they change from a body or into one.
  add(x, y, z, yaw, tall, clip, t, folk, tone, hood, gear, fit = NONE, w = 1) {
    const { base: b, table, pictures } = this;
    if (this.n >= this.max) return;
    const [row, rows, long] = table.at[clip] ?? table.at['idle-a'],
      X = x - b.x,
      Y = y - b.y,
      Z = z - b.z,
      d = Math.hypot(X, Y + 0.9 * tall, Z) || 1,
      wear = Math.floor((gear + 1) / 16),
      own = gear - wear * 16,
      seen = (own === GEAR.spear || own === GEAR.sword || own === GEAR.mace ? own : -1), // prettier-ignore
      on = (wear * 16) & (WEAR.helmet | WEAR.shield | WEAR.tall),
      high = Math.asin(Math.min(1, -(Y + 0.9 * tall) / d)), // how far they are looked down on
      p = pictures.of(
        table,
        table.at[clip] ? clip : 'idle-a',
        fit[3] > 0 ? (fit[0] % 2 ? 2 : 1) : 0,
        seen,
        on,
        high,
      ),
      u = t / long - Math.floor(t / long);
    let o = this.bodies;
    if (p && (this.px * tall) / d < p.sharp * FAR) o = this.flat;
    else if (w < 0.5) return;
    else if (this.clad && d < CLAD && this.clad.n < this.clad.max) o = this.clad;
    // near enough to see it, not everybody walks in the same way
    const many = o !== this.flat && table.many[clip],
      first = many ? many[Math.floor(tone * 997) % many.length] : row,
      n = o.n++,
      { at } = o;
    this.n++;
    at.aAt.setXYZW(n, X, Y, Z, tall);
    at.aDo.setXYZW(n, 0, 0, gear, tone);
    at.aWho.setXYZW(n, folk, tone, hood, 0);
    at.aFit.setXYZW(n, fit[0], fit[1], fit[2], fit[3]);
    at.aLook.setXYZW(n, fit[4] ?? 0, fit[5] ?? 0, fit[6] ?? 0, topped(fit[7] ?? 0, on));
    if (o !== this.flat) return void at.aHow.setXYZW(n, yaw, first + Math.floor(u * rows), 0, 0);
    const s = p.strips[Math.floor(u * p.strips.length)],
      away = yaw - Math.atan2(-X, -Z), // 0: they turn their back
      side = Math.round((away / 6.2831853) * SIDES);
    at.aCell.setXYZW(
      n,
      (s % ACROSS) * SIDES + (((side % SIDES) + SIDES) % SIDES),
      Math.floor(s / ACROSS),
      w,
      Math.cos(away),
    );
    at.aBox.setXYZW(n, p.box[0], p.box[1], p.box[2], Pictures.stretch(p, high));
  }
  end() {
    for (const o of [this.bodies, this.flat, this.clad]) {
      if (!o) continue;
      o.g.instanceCount = o.n;
      o.mesh.visible = o.n > 0;
      o.sends(o.n);
    }
  }
}
