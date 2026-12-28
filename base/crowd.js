// Many people at a distance or near by: one shape, posed by the graphics card. A game says each frame who is where and what they do,
// and the crowd sees to steps, turning and sitting down so that nobody jumps from one thing to another.
import * as THREE from 'base/vendor/three.module.min.js';
import * as G from './glsl-folk.js';
import { STUFF, head, locks, hand } from './anatomy.js';
import { Mover, PART, PARTS, poses } from './moves.js';
import { Solid, BOARD, moved } from './solid.js';
import { USES } from './uses.js';
import { Seated, home } from './seat.js';
import { Held } from './held.js';
import { AtWork, holding } from './atwork.js';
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
  OWN = { short: 40, long: 41, bald: 42, stubble: 43, full: 44, open: 45, shut: 46, openL: 47, shutL: 48 },
  FACE = [0, 1.655, -0.012],
  WRIST = [0.23, 0.9, 0];

// moved: for a body posed by clips (moves.js), whose limbs bend smoothly and where every point says which two parts carry it.
// far: for the hundreds in the distance. fine: for the few near enough to talk to, who have fingers.
export function shape(moved = false, far = false, fine = false) {
  const P = [],
    N = [],
    S = [],
    I = [];
  // Rings [x, y, z, half width, half depth] of n points, closed at both ends if they are small there. lean: which way along the tube is up its rings.
  const tube = (bone, mat, rings, n = 7, flat = false) => {
    if (fine) n = Math.round(n * 1.5);
    if (far) {
      if (bone === 10 || (bone > 11 && bone < 15) || bone === 21) return;
      n = bone === 0 ? 6 : bone === 11 ? 3 : 4;
    }
    if (moved && !far && !flat && bone < 9)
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
    for (const style of ['short', 'long', 'bald', 'stubble', 'full'])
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
  tube(
    14,
    IRON,
    [
      [0.23, 0.84, 0.1, 0.022, 0.022],
      [0.23, 0.84, -0.02, 0.022, 0.022],
      [0.23, 0.84, -0.03, 0.1, 0.022],
      [0.23, 0.84, -0.055, 0.1, 0.022],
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
      [0.23, 0.84, 0.12, 0.018, 0.018],
      [0.23, 0.84, -0.5, 0.016, 0.016],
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
  const g = new THREE.InstancedBufferGeometry(),
    a = (d, k) => new THREE.BufferAttribute(new Float32Array(d), k);
  g.setAttribute('position', a(P, 3));
  g.setAttribute('normal', a(N, 3));
  g.setAttribute('aSkin', a(S, 4));
  g.setIndex(I);
  if (moved) g.setAttribute('aTwo', a(carried(P, S), 3));
  return g;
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
    else if (b < 9)
      q =
        y > 1.3
          ? [PART.armL + R, PART.chest, r(1.36, 1.46, y) * 0.85]
          : y > 1.0
            ? [PART.armL + R, PART.foreL + R, r(1.2, 1.06, y)]
            : [PART.foreL + R, PART.handL + R, r(0.93, 0.86, y)];
    else if (b === OWN.open || b === OWN.shut) q = [PART.foreR, PART.handR, r(0.93, 0.88, y)];
    else if (b === OWN.openL || b === OWN.shutL) q = [PART.foreL, PART.handL, r(0.93, 0.88, y)];
    else if (b >= 40) q = [PART.head, 0, 0];
    else if (b === 23) q = [PART.foreL, 0, 0];
    else if (b === 9) q = [PART.head, PART.chest, S[i * 4 + 1] === SKIN ? r(1.53, 1.47, y) * 0.7 : 0];
    else
      q = [
        b === 20 ? PART.head : b === 21 ? PART.chest : b === 12 || b === 13 ? PART.chest : PART.grip,
        0,
        0,
      ];
    if (b === 21 && Math.abs(x) > 0.15 && y > 1.3) q = [PART.chest, PART.armL + R, 0.4];
    o.push(...q);
  }
  return o;
}
const FEW = 10, // how many have fingers at once
  NEAR = 16; // metres
export const GEAR = { none: -1, tool: 0, spear: 1, pack: 2, basket: 3, sword: 4, mace: 5 },
  WEAR = { helmet: 16, plates: 32, shield: 128 };
const FIST = [512, 1024]; // added to those for a left and a right hand that is closed round something
export class Crowd {
  // uFolk: { value: [colour of each people] }; uFire: { value: Vector4 }, the nearest fire and how strong it is. mat: what things made with a Mason
  // are drawn with. With it (and stage.moves) people really hold their tools, baskets and buckets (uses.js); without, these are part of the body's shape.
  constructor(
    stage,
    { max = 64, uFolk, uFire, uBounce = { value: new THREE.Vector3(0.035, 0.035, 0.035) }, mat },
  ) {
    this.stage = stage;
    this.max = max;
    this.moves = stage.moves;
    if (mat && this.moves) {
      this.held = new Held(stage, mat, max * 2);
      this.moves.uses = USES;
    }
    this.from = { value: new THREE.Vector3() };
    this.known = new Map();
    this.n = 0;
    this.tick = 0;
    this.uniforms = { uFrom: this.from, uFolk, uFire, uBounce };
    this.rest = this.#layer(shape(!!this.moves), max);
    // Those near enough to be looked in the eye have faces and fingers. There are never more than FEW of them, so a crowd costs what it did.
    this.few = this.moves && this.#layer(shape(true, false, true), FEW, shape(true));
    this.base = { x: 0, y: 0, z: 0 };
    stage.before.push(() =>
      this.from.value.set(this.base.x - stage.eye.x, this.base.y - stage.eye.y, this.base.z - stage.eye.z),
    );
  }
  // So many bodies of one shape in one draw. dark: the shape their shadow has, if it is another.
  #layer(g, max, dark) {
    const { stage } = this,
      o = { max, n: 0, at: {}, shapes: dark ? [g, dark] : [g] },
      u = { ...this.uniforms },
      defines = { FOLKS: u.uFolk.value.length };
    for (const k of ['aAt', 'aHow', 'aDo', 'aWho']) {
      o.at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(
        THREE.DynamicDrawUsage,
      );
      for (const s of o.shapes) s.setAttribute(k, o.at[k]);
    }
    for (const s of o.shapes) s.instanceCount = 0;
    if (this.moves) {
      o.pose = new Float32Array(max * PARTS * 8);
      u.tPose = { value: (o.poses = poses(o.pose, max)) };
      defines.MOVES = 1;
    }
    o.mesh = new THREE.Mesh(g, stage.mat(G.crowdV, G.crowdF, u, { side: THREE.DoubleSide, defines }));
    o.shadow = new THREE.Mesh(
      dark ?? g,
      stage.mat(G.crowdShadeV, 'void main(){gl_FragColor=vec4(1.);}', u, {
        side: THREE.DoubleSide,
        defines: this.moves ? { MOVES: 1 } : {},
      }),
    );
    for (const m of [o.mesh, o.shadow]) m.frustumCulled = false;
    o.mesh.renderOrder = 1;
    stage.scene.add(o.mesh);
    stage.shade.add(o.shadow);
    return o;
  }
  // list: [{ id, x, y, z, yaw, tall, folk, tone, hood, stoop, work, sit, gear, look }]. dt in seconds. Returns nothing; what each is doing now is in `known`.
  show(list, dt) {
    const { eye } = this.stage;
    this.tick++;
    this.n = this.rest.n = 0;
    this.held?.begin();
    this.base = { x: eye.x, y: eye.y, z: eye.z };
    let close = 0;
    if (this.few) {
      // how near one must be to have a face: as near as leaves room for all who do
      this.few.n = 0;
      const d = (this.nearest ??= []);
      d.length = 0;
      for (const p of list) {
        const a = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2;
        if (a < NEAR * NEAR) d.push(a);
      }
      close = d.length > FEW ? d.sort((a, b) => a - b)[FEW - 1] : NEAR * NEAR;
    }
    const e = k => 1 - Math.exp(-dt * k);
    for (const p of list) {
      const o =
        close && (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2 <= close && this.few.n < FEW
          ? this.few
          : this.rest;
      if (o.n >= o.max) continue;
      const n = o.n++,
        { aAt: A, aHow: H, aDo: D, aWho: W } = o.at;
      let k = this.known.get(p.id);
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
            sit: p.sit,
            look: 0,
          }),
        );
      k.seen = this.tick;
      const dx = p.x - k.x,
        dz = p.z - k.z,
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
      k.x = p.x;
      k.z = p.z;
      k.y += (p.y - k.y) * (far > 0 ? e(12) : 1);
      k.go += (Math.min(this.moves ? 4 : 1.6, v / (1.35 * tall)) - k.go) * e(7);
      k.ph += (far / (0.68 * tall * (0.55 + 0.45 * Math.max(0.6, k.go)))) * 3.14159 * (v > 0.05 ? 1 : 0);
      k.yaw += wrap(p.yaw - k.yaw) * e(p.fray ? 14 : 5);
      const still = k.go < 0.25 ? 1 : 0;
      k.work += ((p.down ? 2 : p.work * still) - k.work) * e(p.down ? 9 : 5);
      k.sit += (p.sit * still - k.sit) * e(3);
      k.look += (Math.max(-1.1, Math.min(1.1, p.look ?? 0)) - k.look) * e(4);
      A.setXYZW(n, k.x - eye.x, k.y - eye.y, k.z - eye.z, tall);
      H.setXYZW(n, k.yaw, k.ph, k.go, p.stoop ?? 0);
      D.setXYZW(
        n,
        k.work,
        k.sit,
        (this.moves && k.sit > 0.5 && p.gear !== 4 ? -1 : (p.gear ?? -1)) + (p.wear ?? 0),
        (p.id * 0.618) % 1,
      );
      W.setXYZW(n, p.folk, p.tone ?? 0.5, +(p.hood ?? 0), k.look);
      k.row = n;
      k.pose = o.pose;
      k.p = p;
      if (this.moves) {
        const { held } = this;
        if (!k.mover) {
          k.mover = new Mover(p.id);
          if (held) {
            k.busy = new AtWork(p.id);
            k.mover.hands = (M, a, dt) => {
              const { mover: m } = k;
              k.has = holding(k.p, k.go * 1.35, m.busy > 0 ? '' : m.now, m.busy > 0 ? undefined : m.does);
              const { eye } = this.stage,
                sits = /^sitting/.test(m.now) ? 'seat' : m.now === 'sit-ground-idle' ? 'ground' : null;
              if (sits || k.seat) {
                const q = home(k.p.seat, k, k.p.tall ?? 1);
                (k.seat ??= new Seated(k.p.id)).pose(
                  M,
                  a,
                  dt,
                  m.busy > 0 ? null : sits,
                  q,
                  () => q?.floor ?? 0,
                );
                k.busy.by1 = k.seat.by;
              }
              k.busy.pose(M, a, dt, k.has, k.p, k, Math.hypot(k.x - eye.x, k.z - eye.z));
            };
            k.mover.second = (M, a, dt, out, o) => k.busy.second(M, a, dt, out, o, k.p, k.mover);
          }
        }
        k.mover.show(this.moves, p, k.go * 1.35 * tall, dt, this.stage.U.uTime.value, o.pose, n * PARTS * 8);
        if (held) this.#things(k, tall, D, n);
      }
      this.n++;
    }
    this.held?.end();
    for (const o of this.few ? [this.rest, this.few] : [this.rest]) {
      for (const s of o.shapes) s.instanceCount = o.n;
      o.mesh.visible = o.shadow.visible = o.n > 0;
      for (const k in o.at) o.at[k].needsUpdate = true;
      if (this.moves) o.poses.needsUpdate = true;
    }
    if (this.tick % 240 === 0)
      for (const [id, k] of this.known) if (k.seen < this.tick - 200) this.known.delete(id);
  }
  // What somebody holds, out in the world; and it is then no longer part of their body's shape.
  #things(k, tall, D, n) {
    const { busy: B, p } = k,
      c = Math.cos(k.yaw) * tall,
      s = Math.sin(k.yaw) * tall,
      way = v => [c * v[0] + s * v[2], v[1] * tall, c * v[2] - s * v[0]];
    for (const { thing, T, open } of B.list) {
      const at = way(T.at);
      this.held.add(
        thing,
        { at: [k.x + at[0], k.y + at[1], k.z + at[2]], X: way(T.X), Y: way(T.Y), Z: way(T.Z) },
        1,
        open,
      );
    }
    let gear = D.getZ(n);
    // a hoe or a basket that is held for real, or was put away for now
    if (k.has && k.sit <= 0.5 && (p.gear === GEAR.tool || p.gear === GEAR.basket)) gear += -1 - p.gear;
    if (B.shut[0]) gear += FIST[0];
    if (B.shut[1]) gear += FIST[1];
    D.setZ(n, gear);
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
        { gear: p.gear, board: !!(wear & WEAR.shield), guard: k.mover.wards ?? 0 },
      );
    }
    return k.solid;
  }
  // Where something fixed to one of their parts is now: at and way as `fix` gave them.
  stuck(id, { part, at, way }) {
    const k = this.known.get(id);
    if (!this.moves || !k || k.seen !== this.tick) return null;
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
        name === 'shield'
          ? PART.foreL
          : name === 'arm'
            ? side < 0
              ? PART.foreL
              : PART.foreR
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

// Hundreds more, further off: the same people drawn with a tenth of the points and posed from a table made beforehand, so that each costs next to nothing.
// uFolk, uFire, uBounce as for the crowd; clips: the names of those there may be.
export class Throng {
  constructor(
    stage,
    moves,
    clips,
    { max = 1000, uFolk, uFire, uBounce = { value: new THREE.Vector3(0.035, 0.035, 0.035) } },
  ) {
    this.stage = stage;
    this.max = max;
    this.moves = moves;
    this.table = moves.table(clips);
    this.g = shape(true, true);
    this.from = { value: new THREE.Vector3() };
    this.n = 0;
    const at = (this.at = {});
    for (const k of ['aAt', 'aHow', 'aDo', 'aWho']) {
      at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(
        THREE.DynamicDrawUsage,
      );
      this.g.setAttribute(k, at[k]);
    }
    this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      this.g,
      stage.mat(
        G.crowdV,
        G.crowdF,
        { uFrom: this.from, uFolk, uFire, uBounce, tPose: { value: this.table.texture } },
        { side: THREE.DoubleSide, defines: { FOLKS: uFolk.value.length, MOVES: 1, TABLE: 1 } },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    stage.scene.add(this.mesh);
    this.base = { x: 0, y: 0, z: 0 };
    stage.before.push(() =>
      this.from.value.set(this.base.x - stage.eye.x, this.base.y - stage.eye.y, this.base.z - stage.eye.z),
    );
  }
  begin() {
    const { eye } = this.stage;
    this.n = 0;
    this.base = { x: eye.x, y: eye.y, z: eye.z };
  }
  // One more. clip: what they do; t: how many seconds into it.
  add(x, y, z, yaw, tall, clip, t, folk, tone, hood, gear) {
    const { at, base: b, n } = this;
    if (n >= this.max) return;
    const [first, rows, long] = this.table.at[clip] ?? this.table.at['idle-a'],
      u = t / long;
    at.aAt.setXYZW(n, x - b.x, y - b.y, z - b.z, tall);
    at.aHow.setXYZW(n, yaw, first + Math.floor((u - Math.floor(u)) * rows), 0, 0);
    at.aDo.setXYZW(n, 0, 0, gear, tone);
    at.aWho.setXYZW(n, folk, tone, hood, 0);
    this.n = n + 1;
  }
  end() {
    this.g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const k in this.at) {
      const a = this.at[k];
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 4);
      a.needsUpdate = true;
    }
  }
}
