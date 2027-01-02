// Bodies of animals, on four legs or two, drawn many at once: a trunk, a head on a neck, legs. What they do is for whoever moves them
// (beasts.js, farmyard.js); this only says how each kind is made and puts it where it is told, one draw call for each part of each kind.
import * as THREE from './vendor/three.module.min.js';
import { coarser } from './coarser.js';
import { all, skin, capsule as cap, egg } from './forms.js';
import { homeV, homeF, bowedShade } from './glsl-folk.js';
import { MENAGERIE } from './menagerie.js';
import { room } from './room.js';
import { skinning, bentShade, COUNT, AT } from './rig.js';
import { shaped } from './shape.js';
import { Gait } from './fourlegs.js';
import { handed } from './handed.js';
import { spare } from './spare.js';
import { stored, known } from './shapes.js';
import { BURDEN, lading } from './burden.js';
import { saddle } from './saddle.js';

const NONE = new THREE.BufferGeometry();

const SKINS = new WeakMap(); // each is made once, whoever draws it
const DYE = 10,
  SLOTS = 4; // colours each coat has, at least: 0 back, 1 belly or second colour, 2 horn, muzzle or comb, 3 dark: eyes, hooves, bare skin
const both = f => [-1, 1].flatMap(f), // left and right
  near = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < r;
// Small things put on a skin, for what it is too coarse to show. A bead: [middle, radius or three of them, colour, { n: how many sides, wet, up, out, taper }].
// A leaf is a flat one from a to b, as an ear is, its broad side towards `out`; a line is a tapering tube through [x, y, z, radius], as a horn is; flat: how thick it is of what it is wide.
const leaf = (a, b, wide, slot, out, thick = 0.25, taper = 0.4) => [
    a.map((v, i) => (v + b[i]) / 2),
    [wide, Math.hypot(...a.map((v, i) => b[i] - v)) / 2, wide * thick],
    slot,
    { n: 10, up: a.map((v, i) => b[i] - v), out, taper },
  ],
  line = (slot, ...points) => ({ slot, points });
// An ear, and the paler inside of it a little in front.
const ears = (a, b, wide, out, inside = 1, slot = 0, sharp = 0.4) =>
  both(s => {
    const f = p => [s * p[0], p[1], p[2]],
      o = f(out),
      l = Math.hypot(...o),
      on = (p, q, t) => f(p.map((v, i) => v + (q[i] - v) * t)).map((v, i) => v + (o[i] / l) * wide * 0.16);
    return [
      leaf(f(a), f(b), wide, slot, o, 0.25, sharp),
      ...(inside < 0 ? [] : [leaf(on(a, b, 0.12), on(a, b, 0.86), wide * 0.66, inside, o, 0.2, sharp)]),
    ];
  });
// Eyes on both sides of a head, set into its skin (see `surface`), under a lid of colour `lid`; iris: a colour round a pupil that lies level.
const eyes = (on, y, z, r, { lid = 0, iris } = {}) =>
  both(s => {
    const x = on.side(y, z) - r * 0.4;
    return [
      [[s * x, y, z], r, iris ?? 3, { wet: true }],
      ...(iris === undefined
        ? []
        : [[[s * (x + r * 0.62), y, z], [r * 0.46, r * 0.42, r * 0.7], 3, { n: 8 }]]),
      ...(lid < 0 ? [] : [[[s * (x - r * 0.14), y + r * 0.44, z + r * 0.05], r * 1.12, lid, { n: 8 }]]),
    ];
  });
const nostrils = (on, x, y, r) =>
  both(s => [[[s * x, y, on.front(x, y) + r * 0.35], [r, r * 0.75, r * 0.6], 3, { n: 6 }]]);
// Where the skin of these parts is: how far to the side at a height y and a distance z, and how far to the front.
const surface = (parts, melt) => {
  const d = (x, y, z) =>
      parts.reduce((a, p) => {
        const b = p.d(x, y, z),
          h = Math.max(melt - Math.abs(a - b), 0) / melt;
        return Math.min(a, b) - h * h * melt * 0.25;
      }, 1e9),
    first = (f, far) => {
      let v = far;
      for (let i = 0; i < 60 && f(v) > 1e-4; i++) v -= Math.max(1e-4, 0.7 * f(v));
      return v;
    };
  return { side: (y, z) => first(x => d(x, y, z), 0.6), front: (x, y) => -first(z => d(x, y, -z), 1.2) };
};

// tall: height at the hip. trunk: the body and tail. The head hangs from `neck`, and is raised (up) and lowered (down) by those angles; the legs
// hang from hip and shoulder: [how far apart, how far forward, how far back]. mark(p, n, part): which colour a point has.
// Some have more: limb(h): the parts of a leg, where the usual one will not do; tail: { at, parts, turn: [low, high] }, a tail that is raised, or { side: true }, one that
// beats from side to side;
// hung: small things on the trunk, as beads are on a head: a thin tail;
// wings: { at, near, tip }, each half of a wing as an outline [across, along], and how far out the second begins; shut: not drawn while they are
// folded, because the trunk has them laid back on it; beads: small round things put on a head, each head its own [[middle, radius or three of them, colour], ...], or a function that is given its `surface` and says them; jaw: { at, open, parts, beads }, one that opens; hip: [height, how far back], about which it stands up.
// claws: beads on each foot; fur: { trunk, head, leg }, hair that stands off it, see furred().
// heads: one, or more to choose from by `o.head`. thick: of the legs. cell: how finely it is made. far: from where on nobody sees it any more.
const belly = (p, n) => +(n[1] < -0.55);
const four = (h, l, w, tail) => [
  egg([0, h + 0.1, -l * 0.62], [w * 1.08, 0.25 * h + 0.03, l * 0.55]),
  egg([0, h + 0.1, 0], [w, 0.23 * h, l * 0.9]),
  egg([0, h + 0.12, l * 0.7], [w * 1.05, 0.24 * h, l * 0.5]),
  ...tail,
];
const deerHead = [
  cap([0, 0, 0.02], [0, 0.48, -0.19], 0.12, 0.07),
  egg([0, 0.53, -0.23], [0.07, 0.075, 0.1]),
  cap([0, 0.52, -0.27], [0, 0.435, -0.47], 0.056, 0.034),
];
const deerFace = stag => on => [
  ...eyes(on, 0.548, -0.27, 0.0205),
  ...ears([0.045, 0.58, -0.17], [0.19, 0.69, -0.13], 0.043, [0.35, -0.1, -1]),
  [[0, 0.445, -0.5], [0.024, 0.02, 0.014], 3],
  ...(stag
    ? both(s => [
        line(2, [s * 0.035, 0.585, -0.2, 0.021], [s * 0.12, 0.73, -0.11, 0.018], [s * 0.2, 0.87, -0.05, 0.017], [s * 0.255, 1.01, -0.09, 0.013], [s * 0.25, 1.15, -0.2, 0.002]), // prettier-ignore
        line(
          2,
          [s * 0.05, 0.61, -0.19, 0.014],
          [s * 0.075, 0.65, -0.3, 0.011],
          [s * 0.09, 0.74, -0.37, 0.002],
        ),
        line(
          2,
          [s * 0.13, 0.745, -0.1, 0.013],
          [s * 0.15, 0.79, -0.21, 0.01],
          [s * 0.16, 0.88, -0.28, 0.002],
        ),
        line(
          2,
          [s * 0.21, 0.89, -0.055, 0.013],
          [s * 0.3, 0.97, -0.03, 0.01],
          [s * 0.36, 1.09, -0.03, 0.002],
        ),
        line(
          2,
          [s * 0.25, 0.99, -0.08, 0.011],
          [s * 0.2, 1.08, -0.08, 0.008],
          [s * 0.17, 1.18, -0.08, 0.002],
        ),
      ])
    : []),
];
const swan = busk => ({
  tall: 0.2,
  wide: 0.17,
  trunk: [
    egg([0, 0.34, 0.02], [0.17, 0.145, 0.33]),
    egg([0, 0.35, -0.17], [0.13, 0.13, 0.16]),
    ...both(s =>
      busk
        ? [egg([s * 0.15, 0.47, 0.04], [0.045, 0.13, 0.25]), egg([s * 0.125, 0.56, 0.13], [0.035, 0.12, 0.2])]
        : [egg([s * 0.11, 0.4, 0.09], [0.05, 0.09, 0.27])],
    ),
    cap([0, 0.38, 0.27], [0, 0.44, 0.42], 0.075, 0.02),
  ],
  neck: [0, 0.4, -0.26],
  up: 0,
  down: 1.9,
  legs: [0.075, 0, 0],
  two: true,
  thick: 0.07,
  heads: [
    busk
      ? [
          cap([0, -0.07, 0.05], [0, 0.07, 0.03], 0.08, 0.05),
          cap([0, 0.07, 0.03], [0, 0.2, 0.1], 0.05, 0.036),
          cap([0, 0.2, 0.1], [0, 0.31, 0.03], 0.036, 0.034),
          egg([0, 0.32, -0.03], [0.037, 0.037, 0.06]),
          cap([0, 0.312, -0.075], [0, 0.29, -0.145], 0.021, 0.012),
        ]
      : [
          cap([0, -0.07, 0.05], [0, 0.06, -0.035], 0.08, 0.05),
          cap([0, 0.06, -0.035], [0, 0.22, 0.02], 0.048, 0.036),
          cap([0, 0.22, 0.02], [0, 0.42, -0.0], 0.036, 0.031),
          egg([0, 0.45, -0.035], [0.034, 0.036, 0.058]),
          cap([0, 0.44, -0.075], [0, 0.405, -0.145], 0.021, 0.012),
        ],
  ],
  // the black knob at the root of the bill, and the eyes
  beads: [
    on => {
      const y = busk ? 0.33 : 0.46;
      return [
        [[0, y - 0.002, on.front(0, y - 0.002) + 0.004], 0.013, 3, { n: 8 }],
        ...eyes(on, y + 0.002, busk ? -0.055 : -0.06, 0.0066, { lid: -1 }),
      ];
    },
  ],
  cell: 0.045,
  fine: 0.019,
  melt: 0.035,
  far: 190,
  mark: (p, n, part) => (part === 'leg' ? 3 : part === 'head' && p[2] < (p[1] > 0.3 ? -0.088 : -0.5) ? 2 : 0),
});
const hen = cock => ({
  tall: 0.13,
  wide: 0.08,
  trunk: [
    egg([0, 0.22, -0.02], [0.082, 0.088, 0.115]),
    egg([0, 0.215, -0.08], [0.066, 0.078, 0.075]),
    egg([0, 0.235, 0.07], [0.055, 0.06, 0.085]),
    ...both(s => [egg([s * 0.066, 0.232, 0.015], [0.027, 0.052, 0.1])]),
  ],
  // a fan of feathers, or a cock's long ones that hang over in a bow
  hung: cock
    ? [0, 1, 2, 3].flatMap(i =>
        both(s => ({
          slot: 1,
          flat: 0.35,
          points: [0, 1, 2, 3, 4, 5, 6].map(j => {
            const t = j / 6,
              far = 0.24 - 0.022 * i;
            return [
              s * (0.008 + 0.009 * i * t + 0.004 * i),
              0.24 - 0.005 * i + (0.62 - 0.1 * i) * t * (1 - 0.86 * t),
              0.08 + far * t * (0.6 + 0.4 * t),
              0.022 * Math.sqrt(Math.max(0.004, 1 - t ** 3)) * (0.75 + 0.5 * t * (1 - t)),
            ];
          }),
        })),
      )
    : [
        ...both(s => [
          leaf([s * 0.014, 0.23, 0.09], [s * 0.026, 0.345, 0.2], 0.03, 1, [s, 0.1, 0.1], 0.3),
          leaf([s * 0.02, 0.22, 0.09], [s * 0.044, 0.31, 0.215], 0.027, 0, [s, 0.2, 0.1], 0.3),
        ]),
        leaf([0, 0.24, 0.08], [0, 0.365, 0.18], 0.032, 0, [1, 0, 0], 0.35),
      ],
  neck: [0, 0.27, -0.09],
  up: 0,
  down: 2,
  legs: [0.04, 0, 0],
  two: true,
  thick: 0.075,
  heads: [
    [
      cap([0, -0.035, 0.02], [0, 0.03, -0.012], cock ? 0.062 : 0.054, cock ? 0.044 : 0.036),
      cap([0, 0.03, -0.012], [0, 0.1, -0.028], cock ? 0.042 : 0.035, 0.022),
      egg([0, 0.122, -0.035], [0.023, 0.025, 0.031]),
    ],
  ],
  beads: [
    on => [
      line(3, [0, 0.12, -0.056, 0.0115], [0, 0.118, -0.074, 0.008], [0, 0.109, -0.09, 0.001]),
      ...eyes(on, 0.127, -0.044, 0.0052, { lid: -1 }).map(b => [b[0], b[1], 4, { wet: true, n: 8 }]),
      // the comb in its points, and the wattles
      ...(cock ? [0, 1, 2, 3, 4] : [0, 1, 2]).map(i => {
        const k = cock ? 1.7 : 1,
          z = cock ? -0.064 + 0.0165 * i : -0.056 + 0.014 * i;
        return leaf(
          [0, 0.136, z * 0.9 - 0.006],
          [0, 0.148 + 0.011 * k * (1 + Math.sin(0.6 + i * 0.75)), z + 0.004 * i],
          0.0115 * (cock ? 1.2 : 1),
          2,
          [1, 0, 0],
          0.45,
        );
      }),
      ...both(s => [
        [[s * 0.007, cock ? 0.084 : 0.096, -0.063], [0.0045, cock ? 0.02 : 0.0095, cock ? 0.011 : 0.007], 2, { n: 8 }], // prettier-ignore
        [[s * 0.0195, 0.121, -0.045], [0.005, 0.0125, 0.0125], 2, { n: 8 }],
      ]),
    ],
  ],
  cell: 0.029,
  fine: 0.0175,
  melt: 0.03,
  far: 75,
  mark: (p, n, part) =>
    part === 'leg' ? 3 : part === 'head' ? 0 : +(Math.abs(p[0]) > 0.066 || (cock && p[2] > 0.09)),
});
// A cock that is bred to fight: leaner and higher on its legs than one in a yard, clipped of comb and wattles, with spurs. Its legs bend and its neck does, and its wings open:
// see `shank` and `skull` in draw. The second of its necks has the hackle up, a wheel of feathers round the face.
const COLLAR = up =>
  Array.from({ length: up ? 26 : 16 }, (_, i) => {
    const n = up ? 13 : 8,
      row = Math.floor(i / n),
      a = ((i % n) + 0.5 * row) * ((2 * Math.PI) / n) + 0.02,
      [x, y] = [Math.sin(a), Math.cos(a)],
      r = 0.019 + 0.011 * row,
      long = up ? 0.082 - 0.012 * row : 0.075;
    // the neck goes up along y; each lies back along it, or stands off all round
    return leaf(
      [x * r, 0.105 - 0.03 * row, y * r - 0.008],
      up
        ? [x * (r + long * 0.88), 0.105 - 0.03 * row - long * 0.42, y * (r + long * 0.88) - 0.008]
        : [x * (r + long * 0.3), 0.105 - 0.03 * row - long * 0.94, y * (r + long * 0.3) - 0.004],
      up ? 0.0125 : 0.014,
      row ? 0 : 5,
      up ? [x * 0.42, 0.9, y * 0.42] : [x, 0.3, y],
      0.2,
      0.55,
    );
  });
const GAMECOCK = {
  tall: 0.215,
  wide: 0.075,
  trunk: [
    egg([0, 0.262, -0.005], [0.066, 0.068, 0.112]),
    egg([0, 0.283, -0.066], [0.056, 0.066, 0.062]),
    egg([0, 0.268, 0.075], [0.042, 0.043, 0.075]),
    ...both(s => [egg([s * 0.049, 0.275, 0.02], [0.02, 0.037, 0.094]), egg([s * 0.043, 0.222, 0.012], [0.029, 0.045, 0.04])]), // prettier-ignore
  ],
  hung: hen(true).hung.map(q => ({ ...q, points: q.points.map(([x, y, z, r]) => [x, y + 0.035, z * 0.92, r * 0.85]) })), // prettier-ignore
  neck: [0, 0.31, -0.088],
  up: 0,
  down: 2,
  legs: [0.042, 0, 0.012],
  two: true,
  limb: h => [cap([0, 0.015, 0], [0, -h * 0.46, -0.018], 0.031, 0.0125)],
  shank: {
    at: [0, -0.099, -0.018],
    parts: [cap([0, 0, 0], [0, -0.108, 0], 0.0085, 0.0068), egg([0, -0.108, -0.004], [0.011, 0.007, 0.012])],
    beads: [
      ...[-0.42, 0, 0.42].map(a => line(3, [0, -0.108, 0, 0.0062], [Math.sin(a) * 0.028, -0.107, -Math.cos(a) * 0.028, 0.0055], [Math.sin(a) * 0.056, -0.113, -Math.cos(a) * 0.056, 0.0015])), // prettier-ignore
      line(3, [0, -0.108, 0.003, 0.0055], [0, -0.113, 0.03, 0.0015]),
      line(4, [0, -0.078, 0.004, 0.0062], [0, -0.076, 0.022, 0.0048], [0, -0.066, 0.04, 0.0008]),
    ],
  },
  heads: [0, 1].map(up => [
    cap([0, -0.012, 0.006], [0, 0.04, 0], 0.038, up ? 0.027 : 0.029),
    cap([0, 0.04, 0], [0, 0.122, -0.008], up ? 0.027 : 0.029, 0.0165),
  ]),
  beads: [COLLAR(false), COLLAR(true)],
  skull: {
    at: [0, 0.128, -0.01],
    parts: [egg([0, 0.006, -0.01], [0.0175, 0.0185, 0.026]), cap([0, -0.012, 0.004], [0, 0.004, -0.002], 0.0155, 0.015)], // prettier-ignore
    beads: [
      line(3, [0, 0.005, -0.03, 0.0095], [0, 0.004, -0.045, 0.0068], [0, -0.005, -0.06, 0.0008]),
      ...both(s => [[[s * 0.0152, 0.011, -0.018], 0.0046, 4, { wet: true, n: 8 }]]),
      ...both(s => [[[s * 0.0125, 0.006, -0.017], [0.005, 0.011, 0.013], 2, { n: 8 }]]),
      leaf([0, 0.02, -0.03], [0, 0.031, -0.016], 0.013, 2, [1, 0, 0], 0.5, 0.7),
    ],
  },
  wings: {
    at: [0.03, 0.3, -0.045],
    out: 0.1,
    shut: true,
    bars: 5,
    near: [
      [0, -0.008],
      [0.05, -0.022],
      [0.1, -0.02],
      [0.103, 0.082],
      [0.05, 0.094],
      [0, 0.07],
    ],
    tip: [
      [0, -0.02],
      [0.045, -0.014],
      [0.098, 0.004],
      [0.142, 0.034],
      [0.135, 0.052],
      [0.108, 0.068],
      [0.06, 0.084],
      [0.002, 0.083],
    ],
  },
  cell: 0.022,
  fine: 0.0125,
  melt: 0.024,
  far: 75,
  mark: (p, n, part) => (part === 'shank' ? 3 : part === 'skull' ? 2 : part === 'head' ? 0 : part === 'leg' ? 1 : +(n[1] < 0.25 || p[2] > 0.09)), // prettier-ignore
};
const owlHead = shut => [
  ...both(s => [
    [[s * 0.034, 0.05, -0.076], shut ? 0.0225 : 0.0215, shut ? 0 : 2],
    ...(shut ? [] : [[[s * 0.0355, 0.05, -0.0885], 0.0128, 3]]),
  ]),
  [[0, 0.028, -0.094], 0.0095, 3],
  [[0, 0.018, -0.099], 0.006, 3],
];
// A chick in the nest: all belly and beak. Open, the beak is a bright funnel turned up.
const gape = open => () =>
  open
    ? [
        leaf([0, 0.02, -0.004], [0, 0.05, -0.012], 0.0125, 2, [0, 0.3, 1], 0.2, 0.55),
        leaf([0, 0.017, -0.008], [0, 0.03, -0.036], 0.0125, 2, [0, 1, 0.5], 0.2, 0.55),
        [[0, 0.022, -0.009], 0.0075, 4, { n: 8 }],
      ]
    : [line(2, [0, 0.013, -0.012, 0.005], [0, 0.0115, -0.021, 0.0025]), ...both(s => [[[s * 0.0095, 0.017, -0.004], 0.0036, 3, { n: 6 }]])]; // prettier-ignore
export const KINDS = {
  // yellow about the bill in the cock's coat, brown in the hen's
  blackbird: {
    tall: 0.07,
    wide: 0.035,
    trunk: [
      egg([0, 0.077, -0.012], [0.034, 0.034, 0.058]),
      egg([0, 0.086, -0.048], [0.026, 0.028, 0.034]),
      egg([0, 0.078, 0.045], [0.024, 0.021, 0.042]),
      egg([0, 0.079, 0.115], [0.017, 0.0065, 0.062]),
      ...both(s => [cap([s * 0.027, 0.09, -0.03], [s * 0.017, 0.083, 0.072], 0.017, 0.005)]), // its wings, laid back
    ],
    neck: [0, 0.098, -0.066],
    up: 0,
    down: 1.5,
    hip: [0.06, 0],
    legs: [0.014, 0, 0],
    two: true,
    thick: 0.05,
    heads: [[egg([0, 0.014, -0.006], [0.0205, 0.0195, 0.0245])]],
    beads: [
      on => [
        line(2, [0, 0.012, -0.024, 0.0072], [0, 0.0105, -0.038, 0.0045], [0, 0.0075, -0.051, 0.0008]),
        ...eyes(on, 0.0165, -0.0145, 0.0034, { lid: -1 }),
      ],
    ],
    wings: {
      at: [0.02, 0.094, -0.042],
      out: 0.075,
      shut: true,
      bars: 4,
      near: [
        [0, -0.012],
        [0.04, -0.024],
        [0.075, -0.022],
        [0.077, 0.045],
        [0.035, 0.052],
        [0, 0.046],
      ],
      tip: [
        [0, -0.022],
        [0.05, -0.014],
        [0.108, 0.012],
        [0.104, 0.024],
        [0.08, 0.036],
        [0.04, 0.044],
        [0.002, 0.045],
      ],
    },
    cell: 0.0088,
    fine: 0.0062,
    melt: 0.011,
    far: 45,
    mark: (p, n, part) => (part === 'leg' ? 3 : +(part !== 'head' && n[1] < -0.35)),
  },
  nestling: {
    tall: 0.012,
    wide: 0.02,
    trunk: [
      egg([0, 0.017, 0.006], [0.0185, 0.017, 0.024]),
      ...both(s => [egg([s * 0.015, 0.02, 0.01], [0.006, 0.008, 0.015])]),
      cap([0, 0.024, -0.008], [0, 0.036, -0.013], 0.0075, 0.0065),
    ],
    neck: [0, 0.036, -0.013],
    up: 0,
    down: 1.3,
    legs: [0, 0, 0],
    two: true,
    heads: [true, false].map(() => [egg([0, 0.012, -0.002], [0.0125, 0.012, 0.0135])]),
    beads: [gape(true), gape(false)],
    cell: 0.0055,
    fine: 0.0042,
    melt: 0.006,
    far: 20,
    mark: (p, n) => +(n[1] < 0.15),
  },
  beaver: {
    tall: 0.12,
    wide: 0.17,
    trunk: [
      egg([0, 0.2, -0.14], [0.135, 0.13, 0.2]),
      egg([0, 0.215, 0.06], [0.175, 0.17, 0.24]),
      egg([0, 0.17, 0.25], [0.12, 0.11, 0.14]),
    ],
    neck: [0, 0.23, -0.27],
    up: 0,
    down: 0.7,
    hip: [0.14, 0.2],
    legs: [0.1, -0.17, 0.17],
    limb: () => [
      cap([0, 0.03, 0], [0, -0.075, 0.01], 0.05, 0.032),
      cap([0, -0.095, 0.0], [0, -0.105, -0.06], 0.026, 0.024),
    ],
    leg: 0.13,
    heads: [
      [
        cap([0, -0.03, 0.05], [0, 0.0, -0.03], 0.105, 0.09),
        egg([0, 0.02, -0.07], [0.078, 0.075, 0.1]),
        egg([0, 0.0, -0.145], [0.05, 0.045, 0.045]),
        ...both(s => [egg([s * 0.066, 0.08, -0.02], [0.018, 0.022, 0.014])]),
      ],
    ],
    beads: [
      [
        ...both(s => [[[s * 0.056, 0.05, -0.115], 0.0095, 3], [[s * 0.0085, -0.045, -0.172], [0.0075, 0.02, 0.006], 2]]),
        [[0, 0.018, -0.186], [0.02, 0.014, 0.012], 3],
      ],
    ], // prettier-ignore
    // flat as a paddle: along the ground behind it, and up to be slapped on the water
    tail: {
      at: [0, 0.14, 0.34],
      turn: [-0.28, 1.0],
      parts: [cap([0, 0, 0], [0, 0, 0.06], 0.05, 0.04), egg([0, 0, 0.19], [0.075, 0.016, 0.16])],
    },
    cell: 0.036,
    fine: 0.021,
    melt: 0.05,
    far: 90,
    mark: (p, n, part) => (part === 'tail' ? 3 : part === 'leg' ? 3 : +(n[1] < -0.5)),
  },
  // a grey seal: a sack of fat on the land, whose back bends (spine)
  seal: {
    tall: 0.26,
    span: 0.8,
    wide: 0.25,
    spine: [-0.1, 0.2, 0.24],
    trunk: [
      egg([0, 0.25, -0.08], [0.27, 0.245, 0.5]),
      egg([0, 0.2, 0.34], [0.205, 0.185, 0.46]),
      cap([0, 0.15, 0.6], [0, 0.1, 0.88], 0.125, 0.065),
      cap([0, 0.24, -0.4], [0, 0.26, -0.68], 0.195, 0.128),
    ],
    neck: [0, 0.265, -0.7],
    up: 0,
    down: 0.6,
    legs: [0.2, 0.33, 0],
    root: 0.17,
    limb: () => [
      cap([0, 0.04, 0], [0, -0.06, 0], 0.055, 0.045),
      egg([0, -0.15, 0.02], [0.026, 0.125, 0.07]),
      ...[-0.045, -0.02, 0.005, 0.03].map(z =>
        cap([0, -0.22, z], [0, -0.275 - z * 0.5, z - 0.01], 0.014, 0.006),
      ),
    ],
    leg: 0.09,
    heads: [
      [
        egg([0, 0.02, -0.02], [0.122, 0.118, 0.145]),
        egg([0, 0.02, -0.14], [0.078, 0.075, 0.105]),
        egg([0, -0.005, -0.2], [0.062, 0.05, 0.06]),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.055, -0.115, 0.0235, { lid: 0 }),
        ...nostrils(on, 0.017, 0.028, 0.011),
        ...both(s =>
          [-0.02, 0, 0.02].map(y =>
            line(
              1,
              [s * 0.05, y, -0.22, 0.0016],
              [s * 0.1, y * 1.5 - 0.008, -0.219, 0.0013],
              [s * 0.145, y * 2 - 0.026, -0.206, 0.0008],
            ),
          ),
        ),
      ],
    ],
    tail: {
      at: [0, 0.1, 0.88],
      side: true,
      parts: both(s => [
        cap([s * 0.02, 0, -0.04], [s * 0.05, 0, 0.06], 0.045, 0.035),
        egg([s * 0.085, 0, 0.16], [0.052, 0.018, 0.13]),
        egg([s * 0.125, 0, 0.2], [0.025, 0.014, 0.1]),
      ]),
    },
    cell: 0.06,
    fine: 0.026,
    melt: 0.09,
    far: 160,
    mark: (p, n, part) =>
      part === 'leg' || part === 'tail'
        ? 2
        : part === 'head'
          ? +(p[1] < -0.02)
          : +(p[1] < 0.17 && n[1] < 0.1),
  },
  owl: {
    tall: 0.06,
    wide: 0.09,
    trunk: [
      egg([0, 0.142, -0.12], [0.074, 0.07, 0.07]),
      egg([0, 0.135, -0.03], [0.09, 0.09, 0.13]),
      egg([0, 0.12, 0.07], [0.07, 0.066, 0.12]),
      egg([0, 0.115, 0.2], [0.055, 0.016, 0.1]),
      egg([0, 0.12, 0.24], [0.062, 0.012, 0.07]),
    ],
    neck: [0, 0.15, -0.13],
    up: 0,
    down: 0.7,
    hip: [0.06, 0.05],
    legs: [0.032, -0.04, 0.04],
    two: true,
    thick: 0.24,
    heads: [0, 1].map(() => [
      egg([0, 0.045, -0.008], [0.086, 0.076, 0.074]),
      egg([0, 0.043, -0.05], [0.074, 0.066, 0.034]),
    ]),
    beads: [owlHead(false), owlHead(true)],
    wings: {
      at: [0.06, 0.15, -0.07],
      out: 0.21,
      bars: 5,
      near: [
        [0, -0.05],
        [0.1, -0.075],
        [0.21, -0.08],
        [0.215, 0.12],
        [0.1, 0.13],
        [0, 0.11],
      ],
      tip: [
        [0, -0.08],
        [0.12, -0.07],
        [0.22, -0.03],
        [0.265, 0.03],
        [0.245, 0.045],
        [0.25, 0.075],
        [0.21, 0.07],
        [0.2, 0.105],
        [0.15, 0.09],
        [0.13, 0.125],
        [0.07, 0.105],
        [0, 0.12],
      ],
    },
    cell: 0.019,
    fine: 0.0125,
    melt: 0.03,
    far: 160,
    mark: (p, n, part) =>
      part === 'leg'
        ? 1
        : part === 'head'
          ? p[2] < -0.052 && Math.hypot(p[0], (p[1] - 0.042) * 1.1) < 0.058
            ? 1
            : p[1] > 0.14
              ? 3
              : 0
          : p[2] < 0.12 && n[1] < -0.1
            ? Math.sin(p[0] * 210 + 2 * Math.sin(p[2] * 41)) > 0.72 // streaks down the breast
              ? 0
              : 1
            : Math.sin(p[2] * 130 + 2.6 * Math.sin(p[0] * 90)) > 0.86
              ? 1
              : 0,
  },
  bat: {
    tall: 0.01,
    wide: 0.02,
    trunk: [
      egg([0, 0, 0.005], [0.017, 0.016, 0.034]),
      egg([0, 0.004, -0.036], [0.013, 0.012, 0.015]),
      ...both(s => [cap([s * 0.007, 0.012, -0.036], [s * 0.012, 0.028, -0.036], 0.006, 0.003)]),
    ],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    wings: {
      at: [0.01, 0.005, -0.015],
      out: 0.085,
      near: [
        [0, -0.012],
        [0.05, -0.034],
        [0.085, -0.03],
        [0.09, 0.05],
        [0.055, 0.03],
        [0.03, 0.062],
        [0, 0.045],
      ],
      tip: [
        [0, -0.03],
        [0.06, -0.026],
        [0.125, 0.012],
        [0.09, 0.012],
        [0.075, 0.045],
        [0.045, 0.022],
        [0.005, 0.05],
      ],
    },
    cell: 0.009,
    melt: 0.01,
    far: 60,
    mark: (p, n) => +(n[1] < -0.4),
  },
  squirrel: {
    tall: 0.05,
    wide: 0.035,
    trunk: [egg([0, 0.072, -0.03], [0.029, 0.031, 0.048]), egg([0, 0.073, 0.03], [0.037, 0.04, 0.05])],
    neck: [0, 0.088, -0.068],
    up: 0,
    down: 1,
    hip: [0.045, 0.045],
    legs: [0.022, 0.04, 0.045],
    limb: () => [
      cap([0, 0.01, 0], [0, -0.028, 0.006], 0.014, 0.008),
      cap([0, -0.028, 0.006], [0, -0.044, -0.018], 0.0075, 0.006),
    ],
    leg: 0.14,
    heads: [
      [
        cap([0, -0.012, 0.012], [0, 0.008, -0.01], 0.022, 0.02),
        egg([0, 0.016, -0.02], [0.022, 0.021, 0.027]),
        egg([0, 0.009, -0.041], [0.013, 0.012, 0.012]),
        ...both(s => [cap([s * 0.013, 0.032, -0.012], [s * 0.017, 0.062, -0.006], 0.0075, 0.0025)]),
      ],
    ],
    beads: [[...both(s => [[[s * 0.0185, 0.021, -0.03], 0.0052, 3]]), [[0, 0.012, -0.053], 0.004, 3]]],
    // from low behind it while it runs to a plume up its back while it sits
    tail: {
      at: [0, 0.075, 0.068],
      turn: [0.1, 1.7],
      parts: [
        cap([0, 0, 0], [0, 0.004, 0.06], 0.014, 0.027),
        cap([0, 0.004, 0.06], [0, 0.012, 0.13], 0.028, 0.03),
        cap([0, 0.012, 0.13], [0, -0.022, 0.18], 0.029, 0.015),
      ],
    },
    cell: 0.0125,
    fine: 0.0085,
    melt: 0.014,
    far: 70,
    mark: (p, n, part) =>
      part === 'head' ? +(p[1] < 0.008 && n[1] < -0.2) : part === 'trunk' ? +(n[1] < -0.5) : 0,
  },
  marmot: {
    tall: 0.1,
    wide: 0.12,
    trunk: [egg([0, 0.145, 0.07], [0.115, 0.115, 0.16]), egg([0, 0.14, -0.08], [0.092, 0.095, 0.13])],
    neck: [0, 0.165, -0.18],
    up: 0,
    down: 1,
    hip: [0.06, 0.13],
    legs: [0.062, 0.12, 0.13],
    thick: 0.24,
    heads: [
      [
        cap([0, -0.02, 0.03], [0, 0.012, -0.02], 0.074, 0.06),
        egg([0, 0.028, -0.05], [0.052, 0.05, 0.066]),
        egg([0, 0.012, -0.105], [0.032, 0.03, 0.03]),
        ...both(s => [egg([s * 0.043, 0.068, -0.03], [0.014, 0.015, 0.009])]),
      ],
    ],
    beads: [[...both(s => [[[s * 0.043, 0.042, -0.078], 0.0085, 3]]), [[0, 0.024, -0.135], 0.011, 3]]],
    tail: {
      at: [0, 0.12, 0.21],
      turn: [-0.35, 0.6],
      parts: [cap([0, 0, 0], [0, 0, 0.1], 0.03, 0.034), cap([0, 0, 0.1], [0, -0.01, 0.16], 0.034, 0.018)],
    },
    cell: 0.032,
    fine: 0.02,
    melt: 0.035,
    far: 170,
    // yellowish below, the head and the end of the tail dark
    mark: (p, n, part) =>
      part === 'head'
        ? p[1] > 0.03 || p[2] > -0.03
          ? 2
          : 1
        : part === 'tail'
          ? 2
          : part === 'trunk'
            ? +(n[1] < -0.2)
            : 1,
  },
  rabbit: {
    tall: 0.095,
    wide: 0.055,
    trunk: [
      egg([0, 0.12, 0.055], [0.062, 0.078, 0.085]),
      egg([0, 0.108, -0.05], [0.047, 0.055, 0.08]),
      egg([0, 0.145, 0.142], [0.025, 0.028, 0.024]),
    ],
    neck: [0, 0.135, -0.115],
    up: 0,
    down: 1,
    hip: [0.05, 0.075],
    legs: [0.032, 0.07, 0.07],
    thick: 0.17,
    heads: [
      [
        cap([0, -0.02, 0.012], [0, 0.015, -0.02], 0.034, 0.032),
        egg([0, 0.024, -0.036], [0.032, 0.034, 0.046]),
        egg([0, 0.012, -0.07], [0.019, 0.018, 0.018]),
        ...both(s => [cap([s * 0.014, 0.05, -0.012], [s * 0.021, 0.122, 0.014], 0.0135, 0.0075)]),
      ],
    ],
    beads: [[...both(s => [[[s * 0.029, 0.032, -0.044], 0.0075, 3]]), [[0, 0.018, -0.087], 0.005, 2]]],
    cell: 0.02,
    fine: 0.0125,
    melt: 0.025,
    far: 90,
    mark: (p, n, part) =>
      part === 'trunk'
        ? +(p[2] > 0.125 || n[1] < -0.55)
        : part === 'head'
          ? +(p[1] < 0.005 && n[1] < -0.3)
          : 0,
  },
  // a brown hare: half as big again as a rabbit and leaner, long in the leg, its long ears tipped with black
  hare: {
    tall: 0.15,
    wide: 0.07,
    trunk: [
      egg([0, 0.21, 0.09], [0.078, 0.1, 0.115]),
      egg([0, 0.19, -0.07], [0.06, 0.075, 0.12]),
      egg([0, 0.235, 0.215], [0.028, 0.032, 0.028]),
    ],
    neck: [0, 0.235, -0.165],
    up: 0,
    down: 1,
    hip: [0.062, 0.14],
    legs: [0.04, 0.13, 0.11],
    thick: 0.13,
    heads: [
      [
        cap([0, -0.02, 0.014], [0, 0.022, -0.026], 0.04, 0.036),
        egg([0, 0.032, -0.048], [0.037, 0.039, 0.058]),
        egg([0, 0.018, -0.096], [0.023, 0.022, 0.025]),
        ...both(s => [cap([s * 0.017, 0.064, -0.018], [s * 0.034, 0.205, 0.03], 0.017, 0.009)]),
      ],
    ],
    beads: [[...both(s => [[[s * 0.034, 0.042, -0.058], 0.0095, 3]]), [[0, 0.024, -0.118], 0.006, 2]]],
    cell: 0.024,
    fine: 0.015,
    melt: 0.028,
    far: 120,
    mark: (p, n, part) =>
      part === 'trunk'
        ? +(p[2] > 0.19 || n[1] < -0.55)
        : part === 'head'
          ? p[1] > 0.172
            ? 3
            : +(p[1] < 0.005 && n[1] < -0.3)
          : 0,
  },
  frog: {
    tall: 0.022,
    wide: 0.03,
    trunk: [
      egg([0, 0.03, 0.006], [0.029, 0.021, 0.036]),
      egg([0, 0.034, -0.026], [0.025, 0.016, 0.022]),
      ...both(s => [
        egg([s * 0.014, 0.05, -0.026], [0.0075, 0.0075, 0.008]),
        cap([s * 0.026, 0.021, 0.026], [s * 0.036, 0.02, -0.006], 0.0105, 0.0075), // its hind legs, folded
        cap([s * 0.036, 0.018, -0.006], [s * 0.034, 0.006, 0.026], 0.007, 0.005),
        cap([s * 0.034, 0.005, 0.026], [s * 0.042, 0.004, 0], 0.005, 0.0045),
        cap([s * 0.021, 0.024, -0.02], [s * 0.027, 0.004, -0.031], 0.0065, 0.0045),
      ]),
    ],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [[egg([0, 0.034, -0.026], [0.014, 0.01, 0.014])]],
    beads: [
      both(s => [
        [[s * 0.0175, 0.0515, -0.03], 0.0055, 2],
        [[s * 0.0195, 0.052, -0.032], 0.0036, 3],
      ]),
    ],
    cell: 0.0078,
    fine: 0.008,
    melt: 0.01,
    far: 30,
    mark: (p, n) => (n[1] < -0.2 ? 1 : 0),
  },
  lizard: {
    tall: 0.014,
    wide: 0.016,
    trunk: [
      cap([0, 0.016, -0.034], [0, 0.015, 0.03], 0.0115, 0.0095),
      ...both(s => [
        cap([s * 0.008, 0.014, -0.024], [s * 0.026, 0.012, -0.03], 0.0045, 0.0035),
        cap([s * 0.026, 0.012, -0.03], [s * 0.03, 0.002, -0.04], 0.0035, 0.003),
        cap([s * 0.008, 0.014, 0.024], [s * 0.026, 0.012, 0.02], 0.005, 0.0035),
        cap([s * 0.026, 0.012, 0.02], [s * 0.032, 0.002, 0.034], 0.0035, 0.003),
      ]),
    ],
    neck: [0, 0.018, -0.04],
    up: -0.2,
    down: 0.4,
    legs: [0, 0, 0],
    heads: [
      [cap([0, 0, 0.004], [0, 0.002, -0.018], 0.0095, 0.0085), egg([0, 0, -0.028], [0.0065, 0.005, 0.01])],
    ],
    beads: [both(s => [[[s * 0.0078, 0.005, -0.02], 0.0026, 3]])],
    tail: {
      at: [0, 0.014, 0.034],
      side: true,
      parts: [
        cap([0, 0, 0], [0, -0.004, 0.05], 0.0085, 0.0055),
        cap([0, -0.004, 0.05], [0.004, -0.009, 0.11], 0.0055, 0.0025),
      ],
    },
    cell: 0.0068,
    fine: 0.0055,
    melt: 0.007,
    far: 25,
    mark: (p, n) =>
      n[1] < -0.3 ? 1 : Math.abs(p[0]) > 0.0045 && Math.abs(p[0]) < 0.009 && n[1] > 0.2 ? 2 : 0,
  },
  dragonfly: {
    tall: 0.01,
    wide: 0.01,
    trunk: [
      egg([0, 0, -0.008], [0.0055, 0.006, 0.01]),
      egg([0, 0, -0.021], [0.0062, 0.005, 0.005]),
      cap([0, 0, 0], [0, 0.001, 0.05], 0.0032, 0.0024),
    ],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    wings: {
      at: [0.003, 0.005, -0.006],
      out: 0.02,
      near: [
        [0, -0.004],
        [0.02, -0.008],
        [0.02, -0.001],
        [0.006, 0.001],
        [0.02, 0.004],
        [0.02, 0.013],
        [0, 0.007],
      ],
      tip: [
        [0, -0.008],
        [0.026, -0.011],
        [0.03, -0.006],
        [0.02, 0],
        [0.004, 0.001],
        [0.022, 0.008],
        [0.027, 0.013],
        [0.02, 0.018],
        [0, 0.013],
      ],
    },
    cell: 0.0042,
    melt: 0.003,
    far: 22,
    mark: (p, n) => (p[2] > 0.004 ? (Math.sin(p[2] * 560) > 0.4 ? 3 : 0) : p[2] < -0.018 ? 1 : 0),
  },
  fly: {
    tall: 0.01,
    wide: 0.01,
    trunk: [egg([0, 0, 0], [0.0032, 0.0032, 0.0055])],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    cell: 0.0042,
    melt: 0.003,
    far: 14,
    mark: () => 0,
  },
  // twice as large as life, or nobody would see it
  bee: {
    tall: 0.01,
    wide: 0.01,
    trunk: [egg([0, 0, -0.006], [0.0055, 0.0055, 0.006]), egg([0, -0.001, 0.007], [0.0055, 0.0052, 0.0095])],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    cell: 0.0026,
    melt: 0.0015,
    far: 15,
    mark: p => (p[2] > 0.003 && Math.sin(p[2] * 1150) > 0 ? 1 : p[2] < -0.009 ? 3 : 0),
  },
  // a hive of straw rope on a stump, its way in towards the front
  skep: {
    tall: 0.01,
    wide: 0.24,
    trunk: [
      cap([0, 0.0, 0], [0, 0.3, 0], 0.2, 0.17),
      egg([0, 0.4, 0], [0.31, 0.03, 0.31]),
      ...[0.245, 0.255, 0.25, 0.235, 0.205, 0.16, 0.095].map((r, i) =>
        egg([0, 0.45 + i * 0.056, 0], [r, 0.043, r]),
      ),
    ],
    neck: [0, 0.45, -0.245],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [[egg([0, 0, 0], [0.045, 0.024, 0.014])]],
    cell: 0.026,
    fine: 0.012,
    melt: 0.012,
    far: 90,
    mark: (p, n, part) => (part === 'head' ? 3 : p[1] < 0.43 ? 2 : 0),
  },
  // where wild ones live in a trunk: a dark split, and a little of the comb. It is put on the bark, facing outwards
  comb: {
    tall: 0.01,
    wide: 0.1,
    trunk: [-0.05, 0, 0.05].map(x =>
      egg([x, -0.07 - 0.6 * Math.abs(x), 0.0], [0.012, 0.1 - 0.7 * Math.abs(x), 0.035]),
    ),
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [[egg([0, 0, 0.03], [0.1, 0.24, 0.05])]],
    cell: 0.018,
    fine: 0.022,
    melt: 0.008,
    far: 40,
    mark: (p, n, part) => (part === 'head' ? 3 : +(Math.sin(p[1] * 190) > 0.4)),
  },
  fish: {
    tall: 0.01,
    wide: 0.02,
    trunk: [
      egg([0, 0, -0.015], [0.013, 0.027, 0.055]),
      cap([0, 0, 0.02], [0, 0, 0.058], 0.013, 0.007),
      egg([0, 0.026, 0], [0.003, 0.012, 0.014]),
    ],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    tail: {
      at: [0, 0, 0.056],
      side: true,
      parts: [egg([0, 0.01, 0.02], [0.003, 0.014, 0.018]), egg([0, -0.01, 0.02], [0.003, 0.014, 0.018])],
    },
    cell: 0.0095,
    fine: 0.007,
    melt: 0.006,
    far: 30,
    mark: (p, n, part) => (part === 'tail' || p[1] > 0.031 ? 2 : p[1] < 0.002 ? 1 : 0),
  },
  pike: {
    tall: 0.05,
    wide: 0.05,
    trunk: [
      egg([0, 0, 0.02], [0.048, 0.062, 0.27]),
      cap([0, 0.004, -0.22], [0, -0.006, -0.38], 0.04, 0.02),
      egg([0, 0.07, 0.17], [0.006, 0.04, 0.045]),
      egg([0, -0.06, 0.18], [0.006, 0.035, 0.04]),
    ],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    tail: {
      at: [0, 0, 0.27],
      side: true,
      parts: [
        cap([0, 0, -0.04], [0, 0, 0.03], 0.028, 0.018),
        egg([0, 0.035, 0.07], [0.006, 0.05, 0.05]),
        egg([0, -0.035, 0.07], [0.006, 0.05, 0.05]),
      ],
    },
    cell: 0.024,
    fine: 0.016,
    melt: 0.02,
    far: 40,
    mark: (p, n) => (n[1] < -0.4 ? 1 : Math.sin(p[2] * 70 + p[1] * 60) > 0.7 ? 1 : 0),
  },
  crocodile: {
    tall: 0.2,
    wide: 0.3,
    trunk: [
      egg([0, 0.27, -0.42], [0.21, 0.13, 0.36]),
      egg([0, 0.27, 0.12], [0.31, 0.165, 0.58]),
      egg([0, 0.27, 0.62], [0.2, 0.135, 0.36]),
      ...[-0.5, -0.32, -0.14, 0.04, 0.22, 0.4, 0.58, 0.76].flatMap(z =>
        both(s => [
          egg(
            [s * (z < -0.2 || z > 0.5 ? 0.06 : 0.1), z < -0.4 || z > 0.7 ? 0.385 : 0.425, z],
            [0.03, 0.035, 0.06],
          ),
        ]),
      ),
    ],
    neck: [0, 0.29, -0.7],
    up: 0,
    down: 0.25,
    legs: [0.25, 0.36, 0.5],
    limb: () => [
      cap([0, 0.06, 0], [0, -0.09, 0.05], 0.085, 0.06),
      cap([0, -0.09, 0.05], [0, -0.165, -0.03], 0.055, 0.045),
      egg([0, -0.18, -0.07], [0.065, 0.022, 0.085]),
    ],
    leg: 0.22,
    heads: [
      [
        egg([0, 0.01, 0.02], [0.17, 0.1, 0.2]),
        egg([0, 0.02, -0.14], [0.15, 0.075, 0.16]),
        egg([0, 0.008, -0.4], [0.092, 0.044, 0.3]),
        egg([0, 0.022, -0.66], [0.066, 0.042, 0.06]),
        ...both(s => [egg([s * 0.08, 0.092, -0.13], [0.034, 0.04, 0.05])]),
      ],
    ],
    beads: [
      [
        ...both(s => [
          [[s * 0.099, 0.103, -0.15], 0.021, 2],
          [[s * 0.111, 0.104, -0.156], [0.0115, 0.017, 0.008], 3],
          [[s * 0.026, 0.062, -0.675], 0.011, 3],
          ...[0, 1, 2, 3, 4, 5, 6].map(i => [
            [s * (0.082 - 0.005 * i + (i > 5 ? 0.008 : 0)), -0.028, -0.28 - i * 0.062],
            [0.009, i % 3 ? 0.017 : 0.028, 0.009],
            4,
          ]),
        ]),
      ],
    ],
    jaw: {
      at: [0, -0.03, -0.05],
      open: 0.6,
      parts: [egg([0, -0.028, -0.12], [0.125, 0.04, 0.17]), egg([0, -0.022, -0.38], [0.078, 0.03, 0.27])],
      beads: [
        ...both(s =>
          [0, 1, 2, 3, 4, 5].map(i => [
            [s * (0.068 - 0.005 * i), 0.012, -0.26 - i * 0.064],
            [0.0085, i % 3 ? 0.015 : 0.024, 0.0085],
            4,
          ]),
        ),
      ],
    },
    tail: {
      at: [0, 0.27, 0.86],
      side: true,
      parts: [
        cap([0, 0, 0], [0, -0.06, 0.6], 0.13, 0.085),
        cap([0, -0.06, 0.6], [0, -0.13, 1.25], 0.085, 0.03),
        ...[0.1, 0.28, 0.46, 0.64, 0.82, 1].map(z => egg([0, 0.12 - 0.13 * z, z], [0.016, 0.06, 0.06])),
      ],
    },
    cell: 0.06,
    fine: 0.032,
    melt: 0.05,
    far: 200,
    mark: (p, n, part) =>
      part === 'jaw'
        ? n[1] > 0.55
          ? 5
          : 1
        : part === 'head'
          ? n[1] < -0.55 && p[2] < -0.15
            ? 5
            : 0
          : +(n[1] < -0.35),
  },
  bear: {
    tall: 0.6,
    wide: 0.36,
    trunk: [
      egg([0, 0.82, -0.44], [0.3, 0.34, 0.36]),
      egg([0, 1.02, -0.4], [0.18, 0.17, 0.26]), // the hump over its shoulders
      egg([0, 0.78, 0.02], [0.34, 0.35, 0.52]),
      egg([0, 0.8, 0.44], [0.33, 0.35, 0.36]),
      egg([0, 0.86, 0.78], [0.06, 0.07, 0.06]),
    ],
    neck: [0, 0.9, -0.66],
    up: 0,
    down: 1,
    hip: [0.62, 0.46],
    legs: [0.2, 0.46, 0.46],
    limb: () => [
      cap([0, 0.12, 0], [0, -0.26, 0.02], 0.17, 0.115),
      cap([0, -0.26, 0.02], [0, -0.5, 0], 0.115, 0.09),
      cap([0, -0.525, 0.03], [0, -0.535, -0.13], 0.075, 0.066),
    ],
    leg: 0.1,
    heads: [
      [
        cap([0, -0.08, 0.14], [0, 0.03, -0.1], 0.23, 0.17),
        egg([0, 0.06, -0.2], [0.165, 0.15, 0.17]),
        cap([0, 0.05, -0.3], [0, 0.026, -0.47], 0.085, 0.054),
        ...both(s => [egg([s * 0.125, 0.2, -0.14], [0.055, 0.06, 0.03])]),
      ],
    ],
    // four claws on each paw
    claws: [-0.054, -0.018, 0.018, 0.054].map(x => [
      [x, -0.553, -0.2 + 6 * x * x],
      [0.0095, 0.012, 0.042],
      2,
    ]),
    fur: {
      trunk: { n: 2600, long: 0.095, lie: [0, -0.5, 1], where: p => (p.z < -0.2 ? 1 : 0.62) },
      head: { n: 900, long: 0.07, lie: [0, -0.35, 1], where: p => Math.min(1, Math.max(0, (p.z + 0.3) * 4)) },
      leg: { n: 330, long: 0.075, lie: [0, -1, 0.35], where: p => (p.y < -0.44 ? 0 : 1) },
    },
    beads: [
      [
        ...both(s => [
          [[s * 0.077, 0.114, -0.334], 0.02, 3],
          [[s * 0.026, -0.022, -0.474], [0.0085, 0.027, 0.009], 4],
          ...[0, 1, 2].map(i => [[s * 0.036, -0.02, -0.42 + i * 0.03], [0.008, 0.014, 0.014], 4]),
          [[s * 0.007, -0.02, -0.494], [0.0075, 0.012, 0.006], 4],
          [[s * 0.018, -0.02, -0.489], [0.0075, 0.013, 0.006], 4],
        ]),
        [[0, 0.05, -0.517], [0.036, 0.026, 0.022], 3],
      ],
    ],
    jaw: {
      at: [0, -0.02, -0.26],
      open: 0.62,
      parts: [cap([0, -0.014, 0.03], [0, -0.02, -0.196], 0.064, 0.042)],
      beads: [
        ...both(s => [
          [[s * 0.026, 0.02, -0.205], [0.0085, 0.027, 0.0085], 4],
          ...[0, 1, 2].map(i => [[s * 0.031, 0.018, -0.165 + i * 0.03], [0.007, 0.012, 0.013], 4]),
          [[s * 0.008, 0.014, -0.219], [0.0065, 0.011, 0.005], 4],
        ]),
        [[0, 0.017, -0.11], [0.025, 0.011, 0.085], 5],
      ],
    },
    cell: 0.075,
    fine: 0.036,
    far: 260,
    mark: (p, n, part) =>
      part === 'head'
        ? p[2] < -0.3 && n[1] < -0.72 && Math.abs(p[0]) < 0.05
          ? 5
          : p[2] < -0.36
            ? 2
            : 0
        : part === 'jaw'
          ? n[1] > 0.55
            ? 5
            : 2
          : part === 'leg'
            ? p[1] < -0.49
              ? 3
              : 0
            : +(n[1] < -0.6),
  },
  deer: {
    leg: 0.036,
    tall: 0.98,
    wide: 0.2,
    trunk: four(0.98, 0.5, 0.2, [cap([0, 1.12, 0.56], [0, 0.98, 0.64], 0.05, 0.03)]),
    neck: [0, 1.12, -0.52],
    up: 0.1,
    down: 1.75,
    legs: [0.15, 0.42, 0.44],
    heads: [deerHead, deerHead],
    beads: [deerFace(false), deerFace(true)],
    fine: 0.031,
    many: [24, 8],
    mark: (p, n, part) =>
      part === 'leg'
        ? p[1] < -0.9
          ? 3
          : 0
        : part === 'head'
          ? +(n[1] < -0.45 && p[2] < -0.2)
          : +(n[1] < -0.55 || p[2] > 0.63),
  },
  gazelle: {
    leg: 0.032,
    tall: 0.66,
    hip: [0.6, 0.3],
    wide: 0.13,
    trunk: four(0.66, 0.33, 0.125, [cap([0, 0.78, 0.36], [0, 0.62, 0.42], 0.03, 0.014)]),
    neck: [0, 0.78, -0.33],
    up: 0.05,
    down: 1.8,
    legs: [0.09, 0.28, 0.29],
    thick: 0.06,
    heads: [
      [
        cap([0, -0.02, 0.03], [0, 0.32, -0.12], 0.075, 0.046),
        cap([0, 0.35, -0.12], [0, 0.28, -0.32], 0.055, 0.027),
        ...both(s => [
          cap([s * 0.035, 0.39, -0.08], [s * 0.13, 0.45, -0.03], 0.02, 0.01),
          cap([s * 0.022, 0.39, -0.13], [s * 0.06, 0.52, -0.06], 0.017, 0.014),
          cap([s * 0.06, 0.52, -0.06], [s * 0.045, 0.66, 0.0], 0.014, 0.007),
        ]),
      ],
    ],
    cell: 0.05,
    fine: 0.024,
    far: 260,
    // white below, with a dark line between that and the sand colour above
    mark: (p, n, part) =>
      part === 'leg'
        ? p[1] < -0.6
          ? 3
          : 0
        : part === 'head'
          ? p[1] > 0.43 && Math.abs(p[0]) < 0.085
            ? 2
            : both(s => [near(p, [s * 0.045, 0.36, -0.18], 0.02)]).some(Boolean)
              ? 3
              : +(p[1] < 0.31 && p[2] < -0.13)
          : p[1] < 0.69 || (p[2] > 0.33 && p[1] < 0.84)
            ? 1
            : p[1] < 0.735 && p[2] < 0.25 && p[2] > -0.25
              ? 4
              : 0,
  },
  wolf: {
    leg: 0.036,
    tall: 0.66,
    wide: 0.15,
    trunk: four(0.66, 0.42, 0.15, [cap([0, 0.7, 0.46], [0, 0.42, 0.72], 0.06, 0.035)]),
    neck: [0, 0.74, -0.44],
    up: 0.75,
    down: 1.2,
    legs: [0.11, 0.36, 0.34],
    heads: [
      [
        cap([0, 0, 0.05], [0, 0.24, -0.1], 0.135, 0.105),
        egg([0, 0.29, -0.17], [0.092, 0.08, 0.105]),
        ...both(s => [egg([s * 0.055, 0.245, -0.16], [0.05, 0.055, 0.07])]), // its cheeks
        cap([0, 0.275, -0.24], [0, 0.25, -0.37], 0.055, 0.036),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.317, -0.24, 0.0135, { iris: 2 }),
        ...ears([0.05, 0.325, -0.13], [0.074, 0.445, -0.115], 0.04, [0.3, 0, -1], 1, 0, 0.85),
        [[0, 0.262, on.front(0, 0.262) + 0.004], [0.019, 0.015, 0.012], 3],
      ],
    ],
    fur: {
      head: {
        n: 260,
        long: 0.075,
        lie: [0, -0.7, 1],
        where: p => Math.min(1, Math.max(0, (p.z + 0.13) * 9)),
      },
      trunk: { n: 420, long: 0.07, lie: [0, -0.35, 1], where: p => (p.z > 0.42 || p.z < -0.2 ? 1 : 0.6) },
    },
    mark: (p, n, part) =>
      part === 'head'
        ? +(p[2] < -0.1 && (p[1] < 0.27 || (Math.abs(p[0]) > 0.075 && p[1] < 0.3)))
        : +(n[1] < -0.45),
  },
  cow: {
    tall: 0.76,
    wide: 0.33,
    trunk: [
      egg([0, 1.0, -0.42], [0.29, 0.37, 0.36]),
      egg([0, 0.95, 0.08], [0.35, 0.36, 0.62]),
      egg([0, 1.02, 0.52], [0.3, 0.33, 0.3]),
      cap([0, 1.27, -0.55], [0, 1.27, 0.66], 0.09, 0.08),
      egg([0, 0.62, 0.42], [0.13, 0.12, 0.16]), // the udder
    ],
    hung: [
      line(0, [0, 1.27, 0.68, 0.045], [0, 1.24, 0.79, 0.032], [0, 1.1, 0.85, 0.022], [0, 0.66, 0.87, 0.015]),
      line(3, [0, 0.72, 0.868, 0.014], [0, 0.6, 0.87, 0.04], [0, 0.48, 0.87, 0.032], [0, 0.38, 0.865, 0.003]),
    ],
    neck: [0, 1.1, -0.66],
    up: 0,
    down: 1.35,
    legs: [0.19, 0.46, 0.5],
    thick: 0.105,
    heads: [
      [
        cap([0, -0.06, 0.12], [0, 0.18, -0.33], 0.23, 0.145),
        cap([0, -0.2, -0.02], [0, 0.0, -0.38], 0.07, 0.05), // the loose skin under its throat
        egg([0, 0.25, -0.42], [0.118, 0.115, 0.14]),
        cap([0, 0.2, -0.47], [0, 0.095, -0.7], 0.1, 0.07),
        egg([0, 0.07, -0.735], [0.082, 0.064, 0.06]),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.245, -0.49, 0.026),
        ...ears([0.1, 0.29, -0.36], [0.31, 0.235, -0.31], 0.056, [0.1, -0.25, -1]),
        ...both(s => [
          line(2, [s * 0.06, 0.335, -0.41, 0.036], [s * 0.16, 0.375, -0.42, 0.032], [s * 0.24, 0.43, -0.46, 0.025], [s * 0.265, 0.52, -0.5, 0.014], [s * 0.255, 0.585, -0.51, 0.002]), // prettier-ignore
        ]),
        [[0, 0.09, on.front(0, 0.09) + 0.018], [0.066, 0.031, 0.026], 3],
      ],
    ],
    cell: 0.09,
    fine: 0.05,
    far: 260,
    mark: (p, n, part) =>
      part === 'leg'
        ? p[1] < -0.66
          ? 3
          : +(p[1] < -0.4)
        : part === 'head'
          ? p[2] < -0.69 - 0.3 * (p[1] - 0.09)
            ? 1
            : 0
          : p[1] < 0.68 && p[2] < 0.6
            ? 2
            : belly(p, n),
  },
  // Long ears, a mane that stands up, a pale belly and muzzle, and the dark cross over its shoulders.
  donkey: {
    tall: 0.72,
    wide: 0.24,
    trunk: [
      egg([0, 0.92, -0.33], [0.19, 0.245, 0.25]),
      egg([0, 0.87, 0.04], [0.235, 0.255, 0.44]),
      egg([0, 0.94, 0.38], [0.205, 0.23, 0.23]),
    ],
    hung: [
      line(0, [0, 1.05, 0.55, 0.035], [0, 0.98, 0.63, 0.026], [0, 0.7, 0.68, 0.017]),
      line(
        3,
        [0, 0.76, 0.673, 0.016],
        [0, 0.62, 0.69, 0.034],
        [0, 0.5, 0.69, 0.028],
        [0, 0.38, 0.685, 0.003],
      ),
    ],
    neck: [0, 1.0, -0.46],
    up: 0,
    down: 1.55,
    legs: [0.12, 0.34, 0.38],
    thick: 0.088,
    heads: [
      [
        cap([0, -0.05, 0.1], [0, 0.33, -0.18], 0.15, 0.085),
        cap([0, 0.38, -0.19], [0, 0.17, -0.47], 0.098, 0.062),
        egg([0, 0.145, -0.5], [0.06, 0.055, 0.055]),
        cap([0, 0.14, 0.07], [0, 0.47, -0.13], 0.03, 0.026),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.37, -0.26, 0.0175),
        ...nostrils(on, 0.03, 0.165, 0.011),
        ...ears([0.045, 0.43, -0.15], [0.12, 0.755, -0.11], 0.046, [0.45, 0, -1]),
      ],
    ],
    cell: 0.062,
    fine: 0.033,
    far: 240,
    mark: (p, n, part) =>
      part === 'leg'
        ? p[1] < -0.63
          ? 3
          : 0
        : part === 'head'
          ? p[2] < -0.42 || Math.hypot(p[1] - 0.365, p[2] + 0.262) < 0.043
            ? 1
            : Math.abs(p[0]) < 0.036 && p[2] > -0.1 + (0.47 - p[1]) * 0.5
              ? 3
              : 0
          : Math.abs(p[0]) < 0.045 && n[1] > 0.5
            ? 3
            : Math.abs(p[2] + 0.3) < 0.031 && p[1] > 0.93
              ? 3
              : +(p[1] < 0.72 || n[1] < -0.55),
  },
  // Small and thickset, as they were: a mane that falls to one side, and a long tail.
  horse: {
    tall: 1.0,
    wide: 0.28,
    trunk: [
      egg([0, 1.24, -0.46], [0.235, 0.32, 0.32]),
      egg([0, 1.2, 0.04], [0.275, 0.3, 0.56]),
      egg([0, 1.27, 0.5], [0.265, 0.3, 0.3]),
    ],
    hung: [
      line(
        3,
        [0, 1.43, 0.75, 0.034],
        [0, 1.37, 0.86, 0.05],
        [0.01, 1.05, 0.92, 0.066],
        [0, 0.72, 0.9, 0.05],
        [0, 0.5, 0.88, 0.006],
      ),
    ],
    neck: [0, 1.34, -0.6],
    up: 0,
    down: 1.6,
    legs: [0.15, 0.47, 0.52],
    thick: 0.1,
    heads: [
      [
        cap([0, -0.1, 0.14], [0, 0.5, -0.3], 0.2, 0.105),
        cap([0, 0.56, -0.31], [0, 0.3, -0.69], 0.115, 0.07),
        egg([0, 0.275, -0.72], [0.068, 0.066, 0.066]),
        cap([0.03, 0.18, 0.06], [0.03, 0.62, -0.24], 0.07, 0.045),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.52, -0.42, 0.021),
        ...nostrils(on, 0.036, 0.3, 0.014),
        ...ears([0.05, 0.63, -0.28], [0.075, 0.78, -0.27], 0.034, [0.35, 0, -1]),
      ],
    ],
    cell: 0.075,
    fine: 0.04,
    far: 440,
    mark: (p, n, part) =>
      part === 'leg'
        ? +(p[1] < -0.5) * 3
        : part === 'head'
          ? p[2] < -0.68
            ? 2
            : p[2] > -0.27 + (0.62 - p[1]) * 0.62 && p[0] > -0.03 && p[1] > 0.05
              ? 3
              : 0
          : 0,
  },
  // As pigs were: long in the leg and the snout, with bristles along the back.
  pig: {
    tall: 0.4,
    wide: 0.2,
    trunk: [
      egg([0, 0.6, -0.26], [0.165, 0.2, 0.22]),
      egg([0, 0.55, 0.04], [0.185, 0.19, 0.36]),
      egg([0, 0.55, 0.3], [0.165, 0.18, 0.18]),
    ],
    hung: [line(0, [0, 0.62, 0.44, 0.014], [0.03, 0.58, 0.51, 0.011], [0.02, 0.51, 0.53, 0.01], [-0.025, 0.52, 0.52, 0.009], [-0.01, 0.58, 0.53, 0.008], [0.025, 0.55, 0.555, 0.002])], // prettier-ignore
    neck: [0, 0.6, -0.4],
    up: 0.05,
    down: 0.75,
    legs: [0.1, 0.25, 0.29],
    thick: 0.115,
    heads: [
      [
        cap([0, 0.0, 0.08], [0, -0.01, -0.12], 0.155, 0.115),
        cap([0, -0.03, -0.14], [0, -0.09, -0.33], 0.088, 0.046),
        cap([0, -0.075, -0.1], [0, -0.115, -0.27], 0.075, 0.035),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.02, -0.185, 0.0125),
        ...ears([0.075, 0.1, -0.03], [0.15, 0.075, -0.19], 0.05, [0.9, 0.55, -0.1], -1),
        // the disc it digs with
        { slot: 2, sides: 12, points: [[0, -0.09, -0.34, 0.043], [0, -0.092, -0.375, 0.049], [0, -0.0925, -0.386, 0.044], [0, -0.0925, -0.3865, 0.001]] }, // prettier-ignore
        ...both(s => [[[s * 0.0165, -0.092, -0.387], [0.0085, 0.012, 0.003], 3, { n: 6 }]]),
      ],
    ],
    fur: { trunk: { n: 420, long: 0.06, lie: [0, -0.1, 1], where: p => (p.y > 0.7 ? Math.max(0, 1 - Math.abs(p.x) * 11) : 0) } }, // prettier-ignore
    cell: 0.05,
    fine: 0.026,
    far: 170,
    mark: (p, n, part) => (part === 'leg' ? (p[1] < -0.36 ? 3 : 0) : part === 'head' ? 0 : +(n[1] < -0.6)), // prettier-ignore
  },
  // Lower and longer than a dog, a sharp face, great ears, and a brush as long as half of it.
  fox: {
    tall: 0.27,
    wide: 0.09,
    trunk: [
      egg([0, 0.345, -0.13], [0.078, 0.098, 0.13]),
      egg([0, 0.345, 0.03], [0.07, 0.078, 0.2]),
      egg([0, 0.345, 0.17], [0.074, 0.085, 0.09]),
    ],
    neck: [0, 0.385, -0.2],
    up: 0,
    down: 1.5,
    hip: [0.3, 0.16],
    legs: [0.05, 0.14, 0.16],
    thick: 0.085,
    heads: [
      [
        cap([0, -0.02, 0.05], [0, 0.07, -0.05], 0.07, 0.06),
        egg([0, 0.105, -0.085], [0.06, 0.05, 0.062]),
        cap([0, 0.092, -0.125], [0, 0.078, -0.215], 0.027, 0.0135),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.113, -0.128, 0.0085, { iris: 2 }),
        ...ears([0.034, 0.142, -0.065], [0.052, 0.222, -0.055], 0.03, [0.25, 0, -1], 1, 0, 0.85),
        [[0, 0.08, on.front(0, 0.08) + 0.002], [0.0095, 0.008, 0.007], 3],
      ],
    ],
    tail: {
      at: [0, 0.38, 0.24],
      parts: [
        cap([0, 0, 0], [0, -0.03, 0.12], 0.024, 0.045),
        cap([0, -0.03, 0.12], [0, -0.05, 0.3], 0.05, 0.05),
        cap([0, -0.05, 0.3], [0, -0.045, 0.41], 0.046, 0.012),
      ],
      turn: [-0.55, 1.1],
    },
    cell: 0.03,
    fine: 0.016,
    melt: 0.04,
    far: 150,
    // white under the chin, on the breast and at the end of the brush; black stockings
    mark: (p, n, part) =>
      part === 'leg'
        ? p[1] < -0.09
          ? 2
          : 0
        : part === 'head'
          ? +(p[1] < 0.088 && p[2] < 0.02 && n[1] < 0.35)
          : part === 'tail'
            ? +(p[2] > 0.32)
            : +(n[1] < -0.6 || (p[2] < -0.19 && p[1] < 0.35)),
  },
  // Wild, and nothing like a pig from the farm: all shoulder, a long wedge of a head, bristles along the back.
  boar: {
    tall: 0.44,
    wide: 0.19,
    trunk: [
      egg([0, 0.68, -0.27], [0.165, 0.25, 0.25]),
      egg([0, 0.62, 0.03], [0.17, 0.2, 0.36]),
      egg([0, 0.58, 0.3], [0.145, 0.175, 0.17]),
    ],
    hung: [line(0, [0, 0.64, 0.44, 0.014], [0.0, 0.56, 0.5, 0.011], [0.0, 0.44, 0.51, 0.009], [0.0, 0.36, 0.5, 0.018], [0, 0.3, 0.5, 0.003])], // prettier-ignore
    neck: [0, 0.68, -0.42],
    up: 0.12,
    down: 0.8,
    legs: [0.09, 0.26, 0.29],
    thick: 0.095,
    heads: [0, 1].map(old => [
      cap([0, 0.03, 0.1], [0, -0.01, -0.12], 0.17, 0.115),
      cap([0, -0.03, -0.14], [0, -0.125, -0.42], 0.085, 0.04 + 0.004 * old),
      cap([0, -0.08, -0.1], [0, -0.15, -0.34], 0.07, 0.03),
    ]),
    beads: [0, 1].map(old => on => [
      ...eyes(on, 0.03, -0.185, 0.0115),
      ...ears([0.075, 0.115, -0.03], [0.125, 0.225, -0.05], 0.045, [0.6, 0.1, -1], 1),
      { slot: 2, sides: 12, points: [[0, -0.127, -0.43, 0.037], [0, -0.129, -0.462, 0.042], [0, -0.1295, -0.472, 0.037], [0, -0.1295, -0.4725, 0.001]] }, // prettier-ignore
      ...both(s => [[[s * 0.014, -0.129, -0.473], [0.007, 0.01, 0.003], 3, { n: 6 }]]),
      ...(old ? both(s => line(4, [s * 0.04, -0.15, -0.31, 0.012], [s * 0.075, -0.125, -0.335, 0.0105], [s * 0.085, -0.075, -0.33, 0.007], [s * 0.078, -0.045, -0.31, 0.001])) : []), // prettier-ignore
    ]),
    fur: {
      head: { n: 160, long: 0.07, lie: [0, 0.1, 1], where: p => (p.z > -0.12 && p.y > 0.03 ? 1 : 0) },
      trunk: { n: 560, long: 0.085, lie: [0, 0.05, 1], where: p => (p.y > 0.74 ? Math.max(0.15, 1 - Math.abs(p.x) * 9) : 0.12) }, // prettier-ignore
    },
    cell: 0.05,
    fine: 0.026,
    far: 190,
    mark: (p, n, part) => (part === 'leg' ? (p[1] < -0.2 ? 3 : 0) : part === 'head' ? +(p[2] < -0.2 && p[1] < -0.02) : +(n[1] < -0.6)), // prettier-ignore
  },
  // Its young, light stripes along brown sides until the end of their first summer.
  boarlet: {
    tall: 0.17,
    wide: 0.075,
    trunk: [
      egg([0, 0.255, -0.09], [0.07, 0.085, 0.09]),
      egg([0, 0.245, 0.02], [0.07, 0.078, 0.14]),
      egg([0, 0.24, 0.12], [0.062, 0.073, 0.07]),
    ],
    neck: [0, 0.265, -0.15],
    up: 0.05,
    down: 0.85,
    legs: [0.036, 0.1, 0.11],
    thick: 0.11,
    heads: [
      [
        cap([0, 0.01, 0.03], [0, 0, -0.045], 0.062, 0.05),
        cap([0, -0.01, -0.06], [0, -0.032, -0.135], 0.035, 0.02),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.016, -0.075, 0.0065),
        ...ears([0.03, 0.045, -0.015], [0.055, 0.09, -0.02], 0.02, [0.7, 0.1, -1], 1),
        [[0, -0.033, -0.152], [0.017, 0.016, 0.007], 2],
      ],
    ],
    cell: 0.017,
    fine: 0.013,
    melt: 0.03,
    far: 90,
    mark: (p, n, part) => (part === 'trunk' ? +(n[1] < -0.5 || (p[1] > 0.23 && Math.abs(Math.sin(p[1] * 105 + Math.abs(p[0]) * 12)) > 0.72)) : part === 'leg' ? 0 : 0), // prettier-ignore
  },
  goose: {
    tall: 0.17,
    wide: 0.12,
    trunk: [
      egg([0, 0.31, -0.02], [0.115, 0.115, 0.2]),
      egg([0, 0.27, 0.05], [0.1, 0.09, 0.14]),
      ...both(s => [egg([s * 0.095, 0.325, 0.05], [0.032, 0.07, 0.17])]),
      cap([0, 0.35, 0.16], [0, 0.4, 0.27], 0.05, 0.016),
    ],
    neck: [0, 0.35, -0.14],
    up: 0,
    down: 1.9,
    legs: [0.055, 0, 0],
    two: true,
    thick: 0.075,
    heads: [
      [
        cap([0, -0.05, 0.03], [0, 0.1, -0.05], 0.062, 0.034),
        cap([0, 0.1, -0.05], [0, 0.32, -0.04], 0.034, 0.027),
        egg([0, 0.345, -0.06], [0.031, 0.032, 0.045]),
        cap([0, 0.34, -0.09], [0, 0.325, -0.145], 0.021, 0.011),
      ],
    ],
    beads: [both(s => [[[s * 0.027, 0.355, -0.068], 0.0062, 3]])],
    cell: 0.038,
    fine: 0.019,
    melt: 0.03,
    far: 110,
    mark: (p, n, part) => (part === 'leg' ? 2 : part === 'head' ? (p[2] < -0.1 ? 2 : 0) : +(Math.abs(p[0]) > 0.085 && p[1] > 0.29)), // prettier-ignore
  },
  // Upright it is a post with a bill; at `low` 1 the bill is under the water.
  heron: {
    tall: 0.53,
    wide: 0.09,
    trunk: [
      egg([0, 0.57, 0.02], [0.085, 0.1, 0.19]),
      ...both(s => [egg([s * 0.06, 0.585, 0.08], [0.035, 0.08, 0.2])]),
      cap([0, 0.54, 0.2], [0, 0.47, 0.32], 0.045, 0.014),
    ],
    neck: [0, 0.62, -0.13],
    up: 0,
    down: 1.95,
    legs: [0.04, 0, 0],
    two: true,
    thick: 0.042,
    heads: [
      [
        cap([0, -0.05, 0.05], [0, 0.08, -0.06], 0.05, 0.027),
        cap([0, 0.08, -0.06], [0, 0.2, 0.0], 0.027, 0.021),
        cap([0, 0.2, 0.0], [0, 0.33, -0.03], 0.021, 0.019),
        egg([0, 0.345, -0.06], [0.024, 0.024, 0.05]),
        cap([0, 0.342, -0.1], [0, 0.33, -0.235], 0.014, 0.004),
        cap([0, 0.36, -0.03], [0, 0.335, 0.075], 0.01, 0.003),
      ],
    ],
    beads: [both(s => [[[s * 0.021, 0.352, -0.082], 0.0062, 3]])],
    cell: 0.03,
    fine: 0.013,
    melt: 0.02,
    far: 150,
    mark: (p, n, part) => (part === 'leg' ? 2 : part === 'head' ? (p[2] < -0.105 ? 2 : p[1] > 0.35 && p[2] > -0.07 ? 3 : 1) : p[1] < 0.5 && p[2] > 0.2 ? 0 : +(p[2] < -0.1 && Math.abs(p[0]) < 0.05)), // prettier-ignore
  },
  // On the water they are drawn so much lower that it comes up to their flanks (fowl.js). A duck's colours: back, flank, bill and feet, tail, head, breast, neck ring.
  duck: {
    tall: 0.1,
    wide: 0.08,
    trunk: [
      egg([0, 0.165, 0], [0.085, 0.07, 0.15]),
      egg([0, 0.17, -0.09], [0.066, 0.068, 0.075]),
      ...both(s => [egg([s * 0.062, 0.18, 0.03], [0.026, 0.047, 0.115])]),
      cap([0, 0.185, 0.11], [0, 0.222, 0.2], 0.036, 0.01),
    ],
    neck: [0, 0.21, -0.12],
    up: 0,
    down: 1.75,
    legs: [0.035, 0, 0],
    two: true,
    thick: 0.06,
    heads: [
      [
        cap([0, -0.035, 0.02], [0, 0.055, -0.004], 0.044, 0.03),
        egg([0, 0.085, -0.016], [0.031, 0.034, 0.041]),
        egg([0, 0.073, -0.07], [0.0145, 0.008, 0.032]),
      ],
    ],
    beads: [on => eyes(on, 0.095, -0.03, 0.0052, { lid: -1 }).map(b => [b[0], b[1], 3, { wet: true, n: 8 }])],
    cell: 0.024,
    fine: 0.012,
    melt: 0.016,
    far: 100,
    mark: (p, n, part) => (part === 'leg' ? 2 : part === 'head' ? (p[2] < -0.054 ? 2 : p[1] > 0.032 ? 4 : p[1] > 0.018 ? 6 : 5) : p[2] < -0.095 ? 5 : p[2] > 0.13 ? 3 : +(Math.abs(p[0]) > 0.052 && p[1] < 0.19)), // prettier-ignore
  },
  duckling: {
    tall: 0.04,
    wide: 0.035,
    trunk: [egg([0, 0.07, 0], [0.034, 0.031, 0.052]), cap([0, 0.075, 0.03], [0, 0.09, 0.062], 0.016, 0.006)],
    neck: [0, 0.085, -0.036],
    up: 0,
    down: 1.7,
    legs: [0.014, 0, 0],
    two: true,
    heads: [[egg([0, 0.024, -0.008], [0.02, 0.021, 0.024]), egg([0, 0.018, -0.036], [0.008, 0.005, 0.013])]],
    beads: [on => eyes(on, 0.03, -0.018, 0.0036, { lid: -1 }).map(b => [b[0], b[1], 3, { wet: true, n: 8 }])],
    cell: 0.016,
    fine: 0.01,
    melt: 0.01,
    far: 45,
    mark: (p, n, part) =>
      part === 'leg' ? 2 : part === 'head' ? (p[2] < -0.03 ? 2 : +(p[1] < 0.026)) : +(p[1] < 0.066),
  },
  swan: swan(false),
  busk: swan(true), // with its wings raised over its back, against somebody
  // What a beast of burden wears is in burden.js. A horse's saddle (saddle.js), which is stiff and drawn at the same place as the animal itself:
  saddle: {
    worn: ['loin', 'chest'],
    tall: 1.0,
    wide: 0.28,
    made: () => {
      const { P, N, M, I } = saddle(MENAGERIE.horse[0]);
      return plain(P, N, M, I);
    },
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    far: 160,
  },
  goat: {
    tall: 0.46,
    wide: 0.15,
    trunk: [
      egg([0, 0.6, -0.2], [0.135, 0.17, 0.2]),
      egg([0, 0.57, 0.05], [0.165, 0.17, 0.32]),
      egg([0, 0.62, 0.27], [0.14, 0.15, 0.16]),
      egg([0, 0.4, 0.2], [0.06, 0.06, 0.08]),
      cap([0, 0.72, 0.4], [0, 0.82, 0.46], 0.032, 0.015),
    ],
    neck: [0, 0.66, -0.32],
    up: 0,
    down: 1.75,
    hip: [0.44, 0.24],
    legs: [0.09, 0.2, 0.24],
    heads: [
      [
        cap([0, -0.04, 0.05], [0, 0.22, -0.12], 0.095, 0.06),
        egg([0, 0.27, -0.155], [0.058, 0.062, 0.075]),
        cap([0, 0.255, -0.19], [0, 0.175, -0.33], 0.049, 0.034),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.275, -0.185, 0.0135),
        ...nostrils(on, 0.014, 0.19, 0.006),
        ...ears([0.045, 0.28, -0.125], [0.165, 0.225, -0.115], 0.031, [0.2, -0.3, -1]),
        line(1, [0, 0.16, -0.29, 0.02], [0, 0.12, -0.3, 0.018], [0, 0.075, -0.295, 0.011], [0, 0.04, -0.285, 0.001]), // prettier-ignore
        ...both(s => [
          line(2, [s * 0.026, 0.305, -0.15, 0.022], [s * 0.04, 0.38, -0.135, 0.021], [s * 0.06, 0.445, -0.08, 0.017], [s * 0.085, 0.475, 0.0, 0.012], [s * 0.105, 0.455, 0.08, 0.002]), // prettier-ignore
        ]),
      ],
    ],
    cell: 0.056,
    fine: 0.029,
    far: 190,
    mark: (p, n, part) =>
      part === 'leg'
        ? p[1] < -0.39
          ? 3
          : 1
        : part === 'head'
          ? +(p[2] < -0.315 || (p[2] < -0.2 && n[1] < -0.5))
          : belly(p, n),
  },
  sheep: {
    tall: 0.4,
    wide: 0.21,
    trunk: [
      egg([0, 0.62, -0.2], [0.21, 0.225, 0.22]),
      egg([0, 0.6, 0.06], [0.245, 0.235, 0.3]),
      egg([0, 0.62, 0.28], [0.21, 0.215, 0.2]),
      egg([0.09, 0.78, -0.08], [0.1, 0.08, 0.12]),
      egg([-0.08, 0.79, 0.13], [0.11, 0.08, 0.12]),
      cap([0, 0.64, 0.44], [0, 0.5, 0.5], 0.04, 0.025),
    ],
    neck: [0, 0.7, -0.34],
    up: 0,
    down: 1.45,
    legs: [0.1, 0.2, 0.24],
    heads: [
      [
        cap([0, -0.05, 0.06], [0, 0.12, -0.12], 0.14, 0.095),
        egg([0, 0.165, -0.19], [0.068, 0.07, 0.08]),
        cap([0, 0.15, -0.22], [0, 0.075, -0.345], 0.055, 0.037),
        egg([0, 0.215, -0.15], [0.07, 0.05, 0.075]), // the wool over its brow
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.165, -0.235, 0.0125, { iris: 2, lid: 3 }),
        ...nostrils(on, 0.014, 0.09, 0.006),
        ...ears([0.055, 0.165, -0.17], [0.18, 0.125, -0.165], 0.032, [0.1, -0.2, -1], -1, 3),
      ],
    ],
    cell: 0.066,
    fine: 0.036,
    far: 190,
    mark: (p, n, part) => (part === 'leg' ? 3 : part === 'head' ? (p[2] < (p[1] > 0.185 ? -0.215 : -0.175) ? 3 : 0) : belly(p, n)), // prettier-ignore
  },
  dog: {
    tall: 0.4,
    wide: 0.11,
    trunk: [
      egg([0, 0.49, -0.15], [0.115, 0.15, 0.18]),
      egg([0, 0.5, 0.05], [0.098, 0.11, 0.25]),
      egg([0, 0.5, 0.21], [0.1, 0.115, 0.12]),
    ],
    hung: [line(0, [0, 0.54, 0.26, 0.036], [0, 0.6, 0.37, 0.03], [0, 0.7, 0.455, 0.031], [0, 0.8, 0.465, 0.026], [0, 0.88, 0.42, 0.003])], // prettier-ignore
    neck: [0, 0.56, -0.24],
    up: 0,
    down: 1.55,
    hip: [0.4, 0.2],
    legs: [0.07, 0.16, 0.2],
    thick: 0.095,
    heads: [
      [
        cap([0, -0.04, 0.05], [0, 0.1, -0.08], 0.1, 0.08),
        egg([0, 0.16, -0.12], [0.07, 0.062, 0.085]),
        cap([0, 0.14, -0.18], [0, 0.128, -0.295], 0.04, 0.03),
      ],
    ],
    beads: [
      on => [
        ...eyes(on, 0.175, -0.178, 0.0105),
        ...ears([0.05, 0.215, -0.085], [0.1, 0.095, -0.115], 0.036, [1, 0.35, -0.3], -1),
        [[0, 0.147, on.front(0, 0.147) + 0.003], [0.0165, 0.0125, 0.011], 3],
      ],
    ],
    cell: 0.044,
    fine: 0.025,
    far: 150,
    mark: (p, n, part) =>
      part === 'leg' ? 0 : part === 'head' ? +(p[1] < 0.135 && p[2] < -0.13) : belly(p, n),
  },
  cat: {
    tall: 0.2,
    wide: 0.055,
    trunk: [
      egg([0, 0.25, -0.08], [0.058, 0.07, 0.1]),
      egg([0, 0.25, 0.03], [0.056, 0.062, 0.14]),
      egg([0, 0.255, 0.12], [0.06, 0.068, 0.075]),
    ],
    hung: [line(0, [0, 0.275, 0.17, 0.018], [0, 0.33, 0.215, 0.0135], [0, 0.42, 0.235, 0.0125], [0, 0.49, 0.215, 0.012], [0, 0.535, 0.185, 0.0095], [0, 0.55, 0.165, 0.002])], // prettier-ignore
    neck: [0, 0.28, -0.13],
    up: 0,
    down: 1.5,
    legs: [0.036, 0.09, 0.115],
    heads: [
      [
        cap([0, -0.02, 0.02], [0, 0.05, -0.04], 0.045, 0.036),
        egg([0, 0.077, -0.065], [0.05, 0.043, 0.047]),
        ...both(s => [egg([s * 0.012, 0.061, -0.105], [0.016, 0.013, 0.014])]),
      ],
    ],
    beads: [
      on => [
        ...both(s => {
          const z = on.front(0.022, 0.084);
          return [
            [[s * 0.022, 0.084, z + 0.006], [0.0105, 0.0095, 0.0095], 2, { wet: true, up: [0, 1, 0], out: [s * 0.4, 0, -1] }], // prettier-ignore
            [[s * 0.0232, 0.084, z - 0.0022], [0.0026, 0.0068, 0.0022], 3, { n: 8 }],
            [[s * 0.0215, 0.0905, z + 0.0085], [0.0125, 0.0072, 0.0095], 0, { n: 8 }],
          ];
        }),
        ...ears([0.027, 0.096, -0.05], [0.041, 0.145, -0.046], 0.021, [0.25, 0, -1], 1, 0, 0.8),
        [[0, 0.0665, on.front(0, 0.0665) + 0.001], [0.0052, 0.0036, 0.004], 3, { n: 8 }],
      ],
    ],
    cell: 0.029,
    fine: 0.017,
    far: 80,
    mark: (p, n, part) =>
      part === 'leg' ? +(p[1] < -0.13) : part === 'head' ? +(p[1] < 0.068 && p[2] < -0.06) : belly(p, n),
  },
  hen: hen(false),
  cock: hen(true),
  gamecock: GAMECOCK,
  chick: {
    tall: 0.035,
    wide: 0.03,
    trunk: [egg([0, 0.062, 0], [0.033, 0.034, 0.042])],
    neck: [0, 0.08, -0.025],
    up: 0,
    down: 1.8,
    legs: [0.014, 0, 0],
    two: true,
    heads: [[egg([0, 0.02, -0.008], [0.022, 0.022, 0.023])]],
    beads: [
      on => [
        line(3, [0, 0.018, -0.026, 0.0062], [0, 0.015, -0.042, 0.0008]),
        ...eyes(on, 0.024, -0.017, 0.0036, { lid: -1 }).map(b => [b[0], b[1], 4, { wet: true, n: 8 }]),
      ],
    ],
    cell: 0.016,
    fine: 0.011,
    melt: 0.012,
    far: 40,
    mark: (p, n, part) => (part === 'leg' ? 3 : 0),
  },
  mouse: {
    tall: 0.018,
    wide: 0.02,
    trunk: [
      egg([0, 0.028, 0.01], [0.02, 0.02, 0.034]),
      cap([0, 0.026, -0.02], [0, 0.02, -0.052], 0.014, 0.005),
      ...both(s => [egg([s * 0.013, 0.043, -0.022], [0.009, 0.01, 0.004])]),
      cap([0, 0.02, 0.04], [0, 0.012, 0.1], 0.004, 0.002),
    ],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    cell: 0.011,
    melt: 0.012,
    far: 25,
    mark: () => 0,
  },
  // a brown rat: humped, long in the nose, small round ears, and a bare tail as long as itself
  rat: {
    tall: 0.05,
    wide: 0.05,
    trunk: [
      egg([0, 0.055, 0.03], [0.045, 0.046, 0.075]),
      egg([0, 0.05, -0.04], [0.034, 0.036, 0.055]),
      cap([0, 0.047, -0.075], [0, 0.038, -0.14], 0.024, 0.006),
      ...both(s => [
        egg([s * 0.026, 0.085, -0.066], [0.016, 0.018, 0.006]),
        egg([s * 0.03, 0.012, -0.05], [0.01, 0.014, 0.022]),
        egg([s * 0.04, 0.018, 0.07], [0.014, 0.022, 0.03]),
      ]),
      cap([0, 0.04, 0.095], [0, 0.012, 0.19], 0.01, 0.006),
      cap([0, 0.012, 0.19], [0.02, 0.008, 0.29], 0.006, 0.003),
    ],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    cell: 0.014,
    melt: 0.016,
    far: 45,
    mark: p => (p[2] > 0.11 || p[1] < 0.02 ? 1 : p[2] < -0.13 ? 1 : 0),
  },
};
// Mules and camels are only ever drawn from their skins (menagerie.js): what else is asked of a kind, the donkey's will do.
KINDS.mule = { ...KINDS.donkey, tall: 0.9, wide: 0.28 };
KINDS.camel = { ...KINDS.donkey, tall: 1.25, wide: 0.32, neck: [0, 1.3, -0.7] };
KINDS.badger = { ...KINDS.donkey, tall: 0.26, wide: 0.14, neck: [0, 0.25, -0.2] };
KINDS.otter = { ...KINDS.donkey, tall: 0.23, wide: 0.11, neck: [0, 0.22, -0.2] };
KINDS.ferret = { ...KINDS.donkey, tall: 0.11, wide: 0.05, neck: [0, 0.1, -0.1] };
KINDS.roe = { ...KINDS.deer, tall: 0.62, wide: KINDS.deer.wide * 0.66 };
// Voles and shrews are mice to look at, in other coats.
KINDS.vole = KINDS.mouse;
KINDS.shrew = { ...KINDS.mouse, tall: 0.012 };
// A game bird: the blackbird's build, k times as big, with as long a tail as is asked for.
const gamebird = (k, tail) => {
  const b = KINDS.blackbird,
    v = l => l.map(x => x * k);
  return {
    ...b,
    tall: 0.07 * k,
    wide: 0.035 * k,
    trunk: [
      egg(v([0, 0.077, -0.012]), v([0.038, 0.04, 0.06])),
      egg(v([0, 0.092, -0.048]), v([0.024, 0.028, 0.03])),
      egg(v([0, 0.078, 0.045]), v([0.03, 0.027, 0.045])),
      cap(v([0, 0.082, 0.075]), v([0, 0.07, 0.075 + tail]), 0.014 * k, 0.002 * k),
      ...both(s => [cap(v([s * 0.03, 0.09, -0.03]), v([s * 0.02, 0.083, 0.072]), 0.018 * k, 0.006 * k)]),
    ],
    neck: v([0, 0.108, -0.066]),
    hip: [0.06 * k, 0],
    legs: [0.014 * k, 0, 0],
    heads: [
      [
        egg(v([0, 0.014, -0.006]), v([0.019, 0.019, 0.022])),
        cap(v([0, 0.012, -0.026]), v([0, 0.008, -0.04]), 0.006 * k, 0.001 * k),
      ],
    ],
    beads: [on => eyes(on, 0.016 * k, -0.014 * k, 0.0032 * k, { lid: -1 })],
    wings: {
      ...b.wings,
      at: v(b.wings.at),
      out: b.wings.out * k,
      near: b.wings.near.map(v),
      tip: b.wings.tip.map(v),
    },
    cell: 0.0088 * k,
    fine: 0.0062 * k,
    melt: 0.011 * k,
    far: 90,
  };
};
// the cock pheasant: a dark head, a white ring, copper all over; the partridge is round, brown and short in the tail
KINDS.pheasant = {
  ...gamebird(2.6, 0.2),
  mark: (p, n, part) => (part === 'leg' ? 3 : part === 'head' ? 1 : p[1] > 0.262 && p[2] < -0.12 ? 2 : 0),
};
KINDS.partridge = {
  ...gamebird(1.8, 0.035),
  mark: (p, n, part) => (part === 'leg' ? 3 : part === 'head' ? 1 : +(n[1] < -0.4)),
};
// Snakes lie in loose curves. An adder has a dark zigzag down its back; a grass snake a pale collar behind its head.
const snake = (long, r, mark) => {
  const at = u => [0.07 * long * Math.sin(u * 7.2), r, (u - 0.5) * long];
  return {
    tall: 0.02,
    wide: 0.04,
    trunk: Array.from({ length: 14 }, (_, i) => cap(at(i / 14), at((i + 1) / 14), r * Math.min(1, 0.6 + i / 6) * Math.min(1, (14 - i) / 6), r * Math.min(1, 0.6 + (i + 1) / 6) * Math.min(1, (13.3 - i) / 6))).concat(egg(at(-0.02), [r * 1.15, r * 0.75, r * 2])), // prettier-ignore
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    beads: [],
    cell: r * 0.8,
    melt: r,
    far: 30,
    mark: (p, n) => mark(p[0] - 0.07 * long * Math.sin((p[2] / long + 0.5) * 7.2), p[2] / long, n),
  };
};
KINDS.adder = snake(0.62, 0.017, (x, u, n) => (n[1] < -0.3 ? 1 : n[1] > 0.5 && Math.abs(x - 0.006 * (Math.abs(((u * 26) % 2) + 2 - 2 * Math.floor(((u * 26) % 2 + 2) / 2) - 1) * 2 - 1)) < 0.005 ? 3 : 0)); // prettier-ignore
KINDS.grassnake = snake(0.9, 0.016, (x, u, n) => (n[1] < -0.3 ? 1 : u > -0.43 && u < -0.39 ? 1 : n[1] > 0.3 && Math.abs(x) > 0.007 && Math.sin(u * 90) > 0.8 ? 3 : 0)); // prettier-ignore
KINDS.polecat = { ...KINDS.donkey, tall: 0.12, wide: 0.055, neck: [0, 0.11, -0.1] };
KINDS.stoat = { ...KINDS.donkey, tall: 0.09, wide: 0.04, neck: [0, 0.08, -0.08] };
KINDS.weasel = { ...KINDS.donkey, tall: 0.055, wide: 0.025, neck: [0, 0.05, -0.05] };
// a crayfish: a jointed brown shell, two claws held out in front, a fan of a tail
KINDS.crayfish = {
  tall: 0.02,
  wide: 0.025,
  trunk: [
    egg([0, 0.02, -0.01], [0.018, 0.016, 0.034]),
    ...[0, 1, 2, 3].map(i =>
      egg([0, 0.017, 0.024 + i * 0.015], [0.015 - i * 0.0015, 0.012 - i * 0.001, 0.01]),
    ),
    egg([0, 0.012, 0.09], [0.022, 0.004, 0.014]),
    ...both(s => [
      cap([s * 0.012, 0.018, -0.035], [s * 0.032, 0.014, -0.058], 0.005, 0.005),
      egg([s * 0.033, 0.015, -0.076], [0.01, 0.007, 0.022]),
      cap([s * 0.004, 0.026, -0.042], [s * 0.04, 0.03, -0.1], 0.0014, 0.0008),
      ...[0, 1, 2, 3].map(i =>
        cap([s * 0.013, 0.014, -0.02 + i * 0.012], [s * 0.038, 0.002, -0.026 + i * 0.018], 0.0032, 0.002),
      ),
    ]),
  ],
  neck: [0, 0, 0],
  up: 0,
  down: 0,
  legs: [0, 0, 0],
  heads: [],
  cell: 0.006,
  melt: 0.006,
  far: 20,
  mark: p => (p[1] < 0.008 ? 1 : 0),
};
// a hedgehog: a dome of spines, and a small pointed face down at the front
KINDS.hedgehog = {
  tall: 0.07,
  wide: 0.08,
  trunk: [
    egg([0, 0.062, 0.012], [0.07, 0.056, 0.098]),
    cap([0, 0.042, -0.065], [0, 0.028, -0.135], 0.032, 0.008),
    ...Array.from({ length: 130 }, (_, i) => {
      // spread evenly over the dome, each leaning back
      const u = 1 - (i + 0.5) / 130,
        a = i * 2.39996,
        r = Math.sqrt(1 - u * u * 0.9),
        d = [Math.sin(a) * r, u * 0.95, Math.cos(a) * r],
        from = [d[0] * 0.064, 0.062 + d[1] * 0.05, 0.012 + d[2] * 0.092];
      return cap(
        from,
        [from[0] + d[0] * 0.024, from[1] + d[1] * 0.024, from[2] + d[2] * 0.012 + 0.016],
        0.0045,
        0.0008,
      );
    }),
    ...both(s => [
      egg([s * 0.035, 0.012, -0.05], [0.012, 0.012, 0.018]),
      egg([s * 0.04, 0.012, 0.06], [0.012, 0.012, 0.018]),
    ]),
  ],
  neck: [0, 0, 0],
  up: 0,
  down: 0,
  legs: [0, 0, 0],
  heads: [],
  beads: [],
  cell: 0.009,
  melt: 0.004,
  far: 45,
  mark: p =>
    p[2] < -0.07
      ? p[2] < -0.128
        ? 3
        : 1
      : p[1] < 0.03
        ? 1
        : Math.hypot(p[0] / 0.07, (p[1] - 0.062) / 0.056, (p[2] - 0.012) / 0.098) > 1.22
          ? 2
          : 0,
};
KINDS.marten = { ...KINDS.donkey, tall: 0.16, wide: 0.07, neck: [0, 0.15, -0.13] };
KINDS.wildcat = { ...KINDS.cat, tall: KINDS.cat.tall * 1.25 };
KINDS.lynx = { ...KINDS.donkey, tall: 0.5, wide: 0.14, neck: [0, 0.5, -0.3] };
KINDS.elk = { ...KINDS.deer, tall: 1.35, wide: KINDS.deer.wide * 1.4 };
KINDS.auroch = { ...KINDS.cow, tall: KINDS.cow.tall * 1.25, wide: KINDS.cow.wide * 1.25 };
KINDS.toad = KINDS.frog;
KINDS.newt = KINDS.lizard;
// a great spotted woodpecker: black and white, red under the tail and at the nape
KINDS.woodpecker = { ...KINDS.blackbird, mark: (p, n, part) => (part === 'leg' ? 3 : part === 'head' ? (p[1] > 0.02 && p[2] > 0 ? 2 : n[1] < -0.1 ? 1 : 0) : p[2] > 0.07 && n[1] < 0 ? 2 : n[1] < -0.3 || Math.abs(Math.abs(p[0]) - 0.02) < 0.008 ? 1 : 0) }; // prettier-ignore
KINDS.jackal = { ...KINDS.fox, tall: KINDS.fox.tall * 1.2 };
// the peacock: blue neck, green back and a long train full of eyes
KINDS.peacock = { ...gamebird(3.1, 0.42), mark: (p, n, part) => (part === 'leg' ? 3 : part === 'head' ? 0 : p[2] > 0.3 ? (Math.sin(p[2] * 70) * Math.sin(p[0] * 120) > 0.35 ? 2 : 1) : p[2] < 0 ? 0 : 1) }; // prettier-ignore
KINDS.scorpion = {
  tall: 0.02,
  wide: 0.02,
  trunk: [
    egg([0, 0.012, 0], [0.016, 0.008, 0.028]),
    ...[0, 1, 2, 3, 4].map(i =>
      egg([0, 0.014 + i * i * 0.0035, 0.03 + i * 0.012 - i * i * 0.0018], [0.007, 0.006, 0.008]),
    ),
    cap([0, 0.072, 0.048], [0, 0.064, 0.03], 0.005, 0.001),
    ...both(s => [
      cap([s * 0.01, 0.012, -0.022], [s * 0.03, 0.012, -0.036], 0.0035, 0.0035),
      egg([s * 0.031, 0.012, -0.048], [0.008, 0.005, 0.014]),
      ...[0, 1, 2, 3].map(i =>
        cap([s * 0.012, 0.01, -0.012 + i * 0.01], [s * 0.034, 0.001, -0.02 + i * 0.017], 0.0022, 0.0015),
      ),
    ]),
  ],
  neck: [0, 0, 0],
  up: 0,
  down: 0,
  legs: [0, 0, 0],
  heads: [],
  cell: 0.0045,
  melt: 0.004,
  far: 18,
  mark: p => (p[1] > 0.06 ? 3 : 0),
};
KINDS.snail = {
  tall: 0.02,
  wide: 0.012,
  trunk: [
    egg([0, 0.02, 0.006], [0.011, 0.016, 0.017]),
    cap([0, 0.005, -0.028], [0, 0.004, 0.026], 0.006, 0.003),
    cap([0, 0.008, -0.026], [0, 0.02, -0.034], 0.0035, 0.003),
    ...both(s => [cap([s * 0.002, 0.02, -0.034], [s * 0.008, 0.032, -0.038], 0.0012, 0.0012)]),
  ],
  neck: [0, 0, 0],
  up: 0,
  down: 0,
  legs: [0, 0, 0],
  heads: [],
  cell: 0.0032,
  melt: 0.003,
  far: 15,
  mark: p => (p[1] > 0.012 && p[2] > -0.014 ? 0 : 1),
};
KINDS.beetle = {
  tall: 0.012,
  wide: 0.01,
  trunk: [
    egg([0, 0.009, 0.005], [0.009, 0.007, 0.013]),
    egg([0, 0.008, -0.011], [0.0055, 0.005, 0.006]),
    ...both(s =>
      [0, 1, 2].map(i =>
        cap([s * 0.006, 0.006, -0.006 + i * 0.007], [s * 0.016, 0.001, -0.012 + i * 0.012], 0.0013, 0.001),
      ),
    ),
  ],
  neck: [0, 0, 0],
  up: 0,
  down: 0,
  legs: [0, 0, 0],
  heads: [],
  cell: 0.0028,
  melt: 0.002,
  far: 10,
  mark: () => 0,
};
KINDS.wasp = KINDS.fly;
// Things of the shore, the sea and the night. None of them has legs that walk as a beast's do.
const small = o => ({ neck: [0, 0, 0], up: 0, down: 0, legs: [0, 0, 0], heads: [], mark: () => 0, ...o });
KINDS.crab = small({
  tall: 0.05,
  wide: 0.08,
  trunk: [
    egg([0, 0.045, 0], [0.072, 0.028, 0.05]),
    ...both(s => [
      cap([s * 0.02, 0.06, -0.04], [s * 0.022, 0.082, -0.048], 0.005, 0.007),
      cap([s * 0.055, 0.045, -0.025], [s * 0.09, 0.048, -0.06], 0.012, 0.012),
      egg([s * 0.082, 0.05, -0.085], [0.017, 0.014, 0.03]),
      ...[0, 1, 2, 3].flatMap(i => [
        cap([s * 0.06, 0.042, -0.012 + i * 0.018], [s * 0.105, 0.05, -0.03 + i * 0.032], 0.007, 0.006),
        cap([s * 0.105, 0.05, -0.03 + i * 0.032], [s * 0.135, 0.004, -0.04 + i * 0.042], 0.006, 0.003),
      ]),
    ]),
  ],
  cell: 0.013,
  melt: 0.01,
  far: 40,
  mark: p => (p[1] < 0.035 || Math.abs(p[0]) > 0.075 ? 1 : 0),
});
KINDS.spider = small({
  tall: 0.012,
  wide: 0.012,
  trunk: [
    egg([0, 0.012, 0.009], [0.01, 0.008, 0.013]),
    egg([0, 0.011, -0.006], [0.0065, 0.0055, 0.007]),
    ...both(s =>
      [0, 1, 2, 3].flatMap(i => [
        cap([s * 0.004, 0.011, -0.006 + i * 0.003], [s * 0.016, 0.019, -0.014 + i * 0.009], 0.0026, 0.0022),
        cap([s * 0.016, 0.019, -0.014 + i * 0.009], [s * 0.028, 0.002, -0.024 + i * 0.016], 0.0022, 0.0017),
      ]),
    ),
  ],
  cell: 0.0028,
  melt: 0.0018,
  far: 14,
});
KINDS.moth = small({
  tall: 0.012,
  wide: 0.025,
  trunk: [
    egg([0, 0, 0], [0.004, 0.004, 0.012]),
    ...both(s => [egg([s * 0.016, 0.001, 0.001], [0.015, 0.0018, 0.01])]),
  ],
  cell: 0.0045,
  melt: 0.003,
  far: 25,
});
KINDS.turtle = small({
  tall: 0.2,
  wide: 0.32,
  trunk: [
    egg([0, 0.13, 0.05], [0.28, 0.11, 0.4]),
    egg([0, 0.07, 0.05], [0.24, 0.06, 0.36]),
    cap([0, 0.1, -0.3], [0, 0.13, -0.45], 0.07, 0.065),
    egg([0, 0.135, -0.48], [0.072, 0.062, 0.09]),
    ...both(s => [
      cap([s * 0.2, 0.08, -0.22], [s * 0.46, 0.03, -0.28], 0.055, 0.045),
      egg([s * 0.52, 0.025, -0.2], [0.07, 0.02, 0.16]),
      egg([s * 0.24, 0.035, 0.44], [0.08, 0.02, 0.12]),
    ]),
  ],
  cell: 0.035,
  melt: 0.03,
  far: 120,
  mark: p => (p[1] > 0.13 && p[2] > -0.35 ? 0 : 1),
});
KINDS.dolphin = small({
  tall: 0.5,
  wide: 0.3,
  trunk: [
    egg([0, 0, -0.1], [0.24, 0.26, 0.8]),
    cap([0, 0, 0.4], [0, 0.02, 1.15], 0.18, 0.06),
    cap([0, -0.04, -0.8], [0, -0.07, -1.15], 0.09, 0.04),
    egg([0, 0.04, -0.68], [0.15, 0.17, 0.2]),
    cap([0, 0.22, 0], [0, 0.48, 0.22], 0.07, 0.015),
    ...both(s => [
      cap([s * 0.18, -0.12, -0.35], [s * 0.46, -0.28, -0.15], 0.06, 0.015),
      egg([s * 0.2, 0.02, 1.2], [0.2, 0.02, 0.1]),
    ]),
  ],
  cell: 0.06,
  melt: 0.05,
  far: 320,
  mark: p => (p[1] < -0.08 ? 1 : 0),
});
KINDS.whale = small({
  tall: 2.2,
  wide: 1.8,
  trunk: [
    egg([0, 0, -1], [1.6, 1.5, 5]),
    egg([0, -0.2, -4.4], [1.3, 1.1, 2]),
    cap([0, 0, 2.5], [0, 0.2, 6.6], 1.1, 0.25),
    cap([0, 1.35, 1.6], [0, 1.9, 2.2], 0.28, 0.06),
    ...both(s => [
      egg([s * 1.3, 0.25, 7.1], [1.4, 0.12, 0.65]),
      cap([s * 1.3, -0.8, -2.6], [s * 3.2, -1.6, -1.2], 0.35, 0.1),
    ]),
  ],
  cell: 0.35,
  melt: 0.3,
  far: 1200,
  mark: p => (p[1] < -0.7 ? 1 : 0),
});
// the stork: a heron's shape, white with black wings and red bill and legs
KINDS.stork = {
  ...KINDS.heron,
  mark: (p, n, part) =>
    part === 'leg'
      ? 2
      : part === 'head'
        ? p[2] < -0.105
          ? 2
          : 0
        : p[2] > 0.1 || Math.abs(p[0]) > 0.07
          ? 1
          : 0,
};
KINDS.cormorant = {
  ...KINDS.duck,
  tall: 0.13,
  mark: (p, n, part) => (part === 'leg' ? 3 : part === 'head' ? (p[2] < -0.054 ? 2 : 0) : p[2] > 0.1 ? 3 : 0),
};
// An owlet in its down: as round as a ball of wool, barred, with no tail yet and wings too short to carry it.
{
  const { owl } = KINDS,
    short = l => l.map(([x, z]) => [x * 0.62, z * 0.8]);
  KINDS.owlet = {
    ...owl,
    trunk: [
      egg([0, 0.14, -0.1], [0.094, 0.09, 0.08]),
      egg([0, 0.13, -0.02], [0.112, 0.11, 0.12]),
      egg([0, 0.115, 0.06], [0.094, 0.09, 0.09]),
    ],
    heads: [0, 1].map(() => [
      egg([0, 0.045, 0], [0.094, 0.084, 0.084]),
      egg([0, 0.043, -0.048], [0.074, 0.066, 0.034]),
    ]),
    wings: { ...owl.wings, at: [0.082, 0.15, -0.06], out: 0.13, bars: 3, near: short(owl.wings.near), tip: short(owl.wings.tip) }, // prettier-ignore
    mark: (p, n, part) =>
      part === 'leg'
        ? 1
        : part === 'head'
          ? +(p[2] < -0.05 && Math.hypot(p[0], (p[1] - 0.042) * 1.1) < 0.058)
          : +(Math.sin(p[2] * 150 + 1.5 * Math.sin(p[0] * 60)) > -0.1),
  };
}
// An ox is a cow without the udder, heavier in front.
// Wild goats of the mountains. He has a beard and long horns with a knob for every few months; hers are short. Both are dark below the knee.
const wildGoat = (scale, horn, beard) => ({
  ...KINDS.goat,
  far: 420,
  cell: 0.056 * scale,
  trunk: [
    egg([0, 0.62, -0.22], [0.15, 0.2, 0.2]),
    egg([0, 0.59, 0.04], [0.17, 0.18, 0.32]),
    egg([0, 0.62, 0.27], [0.15, 0.17, 0.17]),
    cap([0, 0.68, 0.41], [0, 0.66, 0.5], 0.03, 0.014),
    ...(beard ? [egg([0, 0.7, -0.3], [0.115, 0.15, 0.13])] : []),
  ],
  beads: [
    on => [
      ...eyes(on, 0.275, -0.185, 0.0135),
      ...nostrils(on, 0.014, 0.19, 0.006),
      ...ears([0.045, 0.28, -0.125], [0.135, 0.29, -0.09], 0.026, [0.2, -0.1, -1]),
      ...(beard
        ? [line(4, [0, 0.16, -0.28, 0.018], [0, 0.11, -0.29, 0.014], [0, 0.075, -0.285, 0.001])]
        : []),
      ...both(s => [line(2, ...horn(s))]),
    ],
  ],
  mark: (p, n, part) =>
    part === 'leg'
      ? p[1] < -0.14
        ? 3
        : 0
      : part === 'head'
        ? p[1] < 0.2 && n[1] < -0.3
          ? 4
          : 0
        : p[1] < 0.5 && Math.abs(p[2]) < 0.3
          ? 1
          : 0,
});
// Up from the brow and back over the neck in one curve, thick and thin by turns where the knobs are.
KINDS.ibex = wildGoat(1, s =>
  Array.from({ length: 25 }, (_, i) => {
    const u = i / 24,
      a = 0.2 + 2.25 * u,
      r = 0.29;
    return [
      s * (0.03 + 0.13 * u),
      0.3 + r * Math.sin(a) * 1.02 - 0.05,
      -0.13 + r * (Math.cos(0.2) - Math.cos(a)),
      (0.031 - 0.021 * u) * (i % 2 && u < 0.85 ? 1.22 : 0.92) * (i === 24 ? 0.2 : 1),
    ];
  }),
  true,
); // prettier-ignore
KINDS.nanny = wildGoat(0.95, s => [[s * 0.026, 0.3, -0.15, 0.018], [s * 0.034, 0.37, -0.135, 0.016], [s * 0.045, 0.43, -0.09, 0.012], [s * 0.056, 0.455, -0.03, 0.002]], false); // prettier-ignore
KINDS.ox = {
  ...KINDS.cow,
  trunk: [...KINDS.cow.trunk.filter((_, i) => i !== 4), egg([0, 1.2, -0.46], [0.2, 0.24, 0.32])],
};

// A geometry like those of forms.js, made of flat pieces and small balls.
const plain = (P, N, M, I) => {
  const g = new THREE.BufferGeometry(),
    f = (d, k) => new THREE.BufferAttribute(new Float32Array(d), k);
  g.setAttribute('position', f(P, 3));
  g.setAttribute('normal', f(N, 3));
  g.setAttribute(
    'aFace',
    f(
      M.flatMap((_, i) => [P[i * 3 + 2] + P[i * 3] * 0.7, P[i * 3 + 1], 90, 90]),
      4,
    ),
  );
  g.setAttribute(
    'aMat',
    f(
      M.flatMap(m => [DYE + m, 0, 0.4, 0]),
      4,
    ),
  );
  g.setIndex(I);
  return g;
};
// Half a wing, the same above and below, so that turned over it is the other side's.
// bars: how many dark and light ones cross it, for feathers.
const blade = (l, bars = 0) => {
  const P = [],
    N = [],
    M = [],
    I = [],
    n = l.length,
    c = l.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
  for (const s of [1, -1]) {
    const o = P.length / 3;
    for (const [x, z] of [c, ...l]) {
      P.push(x, s * 0.0025, z);
      N.push(0, s, 0);
      M.push(s > 0 ? 0 : 1);
    }
    for (let i = 0; i < n; i++) {
      const a = o + 1 + i,
        b = o + 1 + ((i + 1) % n);
      I.push(o, ...(s > 0 ? [b, a] : [a, b]));
    }
  }
  if (bars) {
    // cut across, and each piece coloured by itself
    P.length = N.length = M.length = I.length = 0;
    const wide = Math.max(...l.map(p => p[0])),
      ends = x => {
        const z = [];
        l.forEach((a, i) => {
          const b = l[(i + 1) % n];
          if (a[0] <= x !== b[0] <= x) z.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
        });
        return [Math.min(...z), Math.max(...z)];
      },
      cuts = bars * 2,
      rows = 4,
      at = Array.from({ length: cuts + 1 }, (_, i) => (0.002 + (0.985 * (i % 2 ? i + 0.45 : i)) / cuts) * wide).map(x => [x, ...ends(x)]); // prettier-ignore
    for (const s of [1, -1])
      for (let i = 0; i < cuts; i++)
        for (let j = 0; j < rows; j++) {
          const o = P.length / 3,
            dark = i % 2 && j > 0;
          for (const [a, k] of [
            [at[i], j],
            [at[i + 1], j],
            [at[i + 1], j + 1],
            [at[i], j + 1],
          ]) {
            // prettier-ignore
            P.push(a[0], s * 0.0025, a[1] + ((a[2] - a[1]) * k) / rows);
            N.push(0, s, 0);
            M.push(s > 0 ? (dark ? 1 : 0) : dark ? 0 : 1);
          }
          I.push(...(s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map(q => q + o));
        }
  }
  return plain(P, N, M, I);
};
const beaded = (g, beads) => {
  const from = k => [...g.attributes[k].array],
    P = from('position'),
    N = from('normal'),
    F = from('aFace'),
    M = from('aMat'),
    I = [...g.index.array];
  for (const B of beads) {
    const o = P.length / 3,
      point = (p, n, slot, wet) => {
        P.push(...p);
        N.push(...n);
        F.push(p[2] + p[0] * 0.7, p[1], 90, 90);
        M.push(DYE + slot, +wet, 0.4, 0);
      };
    if (B.points) {
      const l = B.points.map(p => new THREE.Vector3(...p)),
        n = B.sides ?? 6,
        u = new THREE.Vector3(),
        v = new THREE.Vector3(),
        w = new THREE.Vector3();
      l.forEach((p, i) => {
        w.subVectors(l[Math.min(i + 1, l.length - 1)], l[Math.max(0, i - 1)]).normalize();
        u.set(...(Math.abs(w.x) < 0.8 ? [1, 0, 0] : [0, 1, 0]))
          .cross(w)
          .normalize();
        v.crossVectors(w, u);
        for (let j = 0; j < n; j++) {
          const a = (j / n) * 6.2832,
            q = u
              .clone()
              .multiplyScalar(Math.cos(a))
              .addScaledVector(v, Math.sin(a) * (B.flat ?? 1));
          point(p.clone().addScaledVector(q, B.points[i][3]).toArray(), q.toArray(), B.slot, false);
          const k = o + i * n + j,
            m = o + i * n + ((j + 1) % n);
          if (i) I.push(k - n, m - n, k, m - n, m, k);
        }
      });
      continue;
    }
    const [c, r, slot, { n = 12, wet = slot === 3, up, out, taper } = {}] = B, // the darkest are eyes and noses, and wet
      b = new THREE.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.66)));
    if (taper) {
      const p = b.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - taper * Math.max(0, p.getY(i)))); // it ends in a point
    }
    b.scale(...(r.length ? r : [r, r, r]));
    if (up) {
      const y = new THREE.Vector3(...up).normalize(),
        z = new THREE.Vector3(...out).addScaledVector(y, -y.dot(new THREE.Vector3(...out))).normalize();
      b.applyMatrix4(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
    }
    const p = b.attributes.position,
      m = b.attributes.normal;
    for (let i = 0; i < p.count; i++)
      point(
        [p.getX(i) + c[0], p.getY(i) + c[1], p.getZ(i) + c[2]],
        [m.getX(i), m.getY(i), m.getZ(i)],
        slot,
        wet,
      );
    I.push(...[...b.index.array].map(i => i + o));
  }
  const q = new THREE.BufferGeometry(),
    f = (d, k) => new THREE.BufferAttribute(new Float32Array(d), k);
  q.setAttribute('position', f(P, 3));
  q.setAttribute('normal', f(N, 3));
  q.setAttribute('aFace', f(F, 4));
  q.setAttribute('aMat', f(M, 4));
  q.setIndex(I);
  return q;
};

// Hair that stands off a skin, so that its outline is ragged and the sun shines through it: n tufts of about that length, lying the way `lie` says.
// where(p): how long it is there, 0 to 1.
const furred = (g, { n, long, lie, where = () => 1 }) => {
  const [P, N, F, M] = ['position', 'normal', 'aFace', 'aMat'].map(k => [...g.attributes[k].array]),
    I = [...g.index.array],
    sum = [];
  let s = 77,
    all = 0;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
    at = (A, i) => new THREE.Vector3(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]),
    way = new THREE.Vector3(...lie);
  for (let i = 0; i < I.length; i += 3) {
    const a = at(P, I[i]);
    sum.push(
      (all += at(P, I[i + 1])
        .sub(a)
        .cross(at(P, I[i + 2]).sub(a))
        .length()),
    );
  }
  for (let k = 0; k < n; k++) {
    const r = rnd() * all;
    let lo = 0,
      hi = sum.length - 1;
    while (lo < hi) sum[(lo + hi) >> 1] < r ? (lo = ((lo + hi) >> 1) + 1) : (hi = (lo + hi) >> 1);
    const [a, b, c] = [0, 1, 2].map(j => I[lo * 3 + j]);
    let u = rnd(),
      v = rnd();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const mix = A =>
        at(A, a)
          .multiplyScalar(1 - u - v)
          .addScaledVector(at(A, b), u)
          .addScaledVector(at(A, c), v),
      p = mix(P),
      m = mix(N).normalize(),
      l = long * where(p) * (0.65 + 0.7 * rnd());
    if (l < long * 0.1) continue;
    const d = way
        .clone()
        .addScaledVector(m, -way.dot(m))
        .normalize()
        .addScaledVector(m, 0.3 + 0.35 * rnd()),
      side = d
        .clone()
        .cross(m)
        .normalize()
        .multiplyScalar(l * 0.2),
      o = P.length / 3;
    p.addScaledVector(m, -0.008);
    for (const [q, tip] of [
      [p.clone().sub(side), 0],
      [p.clone().add(side), 0],
      [p.clone().addScaledVector(d, l), 1],
    ]) {
      P.push(q.x, q.y, q.z);
      N.push(m.x, m.y, m.z);
      F.push(q.z + q.x * 0.7, q.y, 90 + tip, 90);
      M.push(M[a * 4], 2, 0.4, 0);
    }
    I.push(o, o + 1, o + 2, o, o + 2, o + 1);
  }
  const q = new THREE.BufferGeometry();
  for (const [name, l, k] of [
    ['position', P, 3],
    ['normal', N, 3],
    ['aFace', F, 4],
    ['aMat', M, 4],
  ])
    q.setAttribute(name, new THREE.BufferAttribute(new Float32Array(l), k));
  q.setIndex(I);
  return q;
};

// coats: { deer: [[back, belly, horn, dark], ...], ... }, only for the kinds that are wanted. at most `many` of each are drawn.
// Then draw([{ kind, x, y, z, yaw, size, step, v, low, coat, ... }]) every frame, nearest first if there may be too many.
// A back that bends, for those that have one (`spine` in KINDS: from where forwards it bends, from where backwards, and how high it lies). o.bow: how much for each
// metre along it: up in front, up behind, and to its right behind and in front. The frame of what grows at y and z on such a back; the skin does the same in SPINE (glsl-folk.js).
export function bowed([front, back, mid], bow, y, z, into = new THREE.Matrix4()) {
  const l = Math.max(front - z, z - back, 0),
    fore = z < front,
    k = bow[fore ? 0 : 1],
    side = bow[fore ? 3 : 2],
    a = k * l,
    up = Math.abs(a) < 1e-3 ? 0.5 * k * l * l : (1 - Math.cos(a)) / k,
    on = Math.abs(a) < 1e-3 ? l : Math.sin(a) / k;
  into.makeRotationFromEuler(EULER.set(fore ? a : -a, (fore ? -side : side) * l, 0, 'YXZ'));
  const e = into.elements,
    d = y - mid;
  return into.setPosition(0.5 * side * l * l + e[4] * d, mid + up + e[5] * d, (l ? (fore ? front - on : back + on) : z) + e[6] * d); // prettier-ignore
}
const EULER = new THREE.Euler(),
  STRAIGHT = [0, 0, 0, 0];
// What every animal has of its own, in the fractions of two numbers the card gets anyway: how light and how warm its colour is, and how broad it is. Where nobody
// says (strain.js does, for those that can be bred), it follows from its seed: no two alike, the wild ones neither.
const part = v => v - Math.floor(v),
  tint = o => {
    const s = o.seed,
      a = o.shade ?? (s === undefined ? 0.5 : part(s * 13.7)),
      b = o.warm ?? (s === undefined ? 0.5 : part(s * 29.3));
    return 0.05 + (0.9 * (Math.floor(Math.min(0.999, a) * 16) * 16 + Math.floor(Math.min(0.999, b) * 16) + 0.5)) / 256;
  },
  broad = o => Math.min(0.99, Math.max(0.01, ((o.girth ?? (o.seed === undefined ? 1 : 0.94 + 0.12 * part(o.seed * 5.1))) - 0.7) / 0.6)); // prettier-ignore
const HALF = 18, // metres: from here on legs move for every second picture while the game is thrifty, as with people (crowd.js)
  FAR = 30, // so many times its own height away nobody can tell a plainer animal from a fine one
  SHAPES = 120, // so many shapes of animals at once (shape.js); 255 would fit
  WIDE = COUNT + 1, // what is written of each: every bone, and how hairy it is
  BALL = new THREE.Sphere();
export class Bodies {
  // into: a room's own group, whose middle is 0, 0, 0 here: then they stand in the light of its lamps, and somebody else sees to it that they are drawn there.
  constructor(stage, uniforms, coats, { many = 24, h, into = null }) {
    this.into = into;
    this.stage = stage;
    this.coats = coats;
    this.h = h; // how high the ground is
    if (!into) (stage.herds ??= []).push(this);
    this.at = { x: 0, y: 0, z: 0 };
    this.sets = {};
    this.plain = {};
    const l = [];
    this.first = {};
    for (const k in coats) {
      this.first[k] = l.length;
      const n = this.slots(k);
      for (const c of coats[k]) for (let i = 0; i < n; i++) l.push(new THREE.Color(c[i] ?? c[0]));
    }
    this.marks = uniforms.uFolk;
    this.mat = stage.mat(
      homeV,
      homeF,
      { ...uniforms, uFolk: { value: l }, uMarks: uniforms.uFolk, ...(into && stage.deepU) },
      { defines: { FOLKS: l.length, COATS: 1, ...(into && { DEEP: 1, WITHIN: 1 }) }, ...(into && { side: THREE.DoubleSide }) }, // prettier-ignore
    );
    this.many = many;
    // Those with bones under their skin (menagerie.js), and everybody else, made of stiff parts.
    this.bent = {};
    this.asked = [];
    this.drawn = 0;
    this.poses = new WeakMap();
    this.named = new Map();
    this.rowOf = new Map();
    this.cutOf = new WeakMap();
    this.loads = new Map(); // what they carry (burden.js): `name kind head which`: { near, far }
    this.uniforms = uniforms;
    for (const k in coats) if (!MENAGERIE[k] && !BURDEN[k]) this.#make(k);
    const rows = Object.keys(coats).reduce((n, k) => n + (MENAGERIE[k] ? this.#many(k) : 0), 0);
    if (rows) this.#bones(rows);
    this.m = new THREE.Matrix4();
    this.over = [new THREE.Matrix4(), new THREE.Matrix4().makeRotationZ(Math.PI)];
    this.b = new THREE.Matrix4();
    this.g = new THREE.Matrix4();
    this.w = new THREE.Matrix4();
    this.v = new THREE.Vector3();
    this.q2 = new THREE.Quaternion();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3(1, 1, 1);
  }
  slots(k) {
    return Math.max(SLOTS, this.coats[k][0].length);
  }
  #many(k) {
    return typeof this.many === 'object' ? (this.many[k] ?? 24) : this.many;
  }
  // One skin for each form a kind has (a hind, a stag), near and far, and one table in which everybody's bones are.
  #bones(rows) {
    const { stage } = this;
    this.bones = new Float32Array(rows * COUNT * 8);
    this.table = new THREE.DataTexture(this.bones, COUNT * 2, rows, THREE.RGBAFormat, THREE.FloatType);
    this.shapes = new Map(); // `kind form shape`: { row, gait, used }
    this.cut = new THREE.DataTexture(new Float32Array(SHAPES * WIDE * 4), WIDE, SHAPES, THREE.RGBAFormat, THREE.FloatType); // prettier-ignore
    this.cut.needsUpdate = true;
    const uni = { tBone: { value: this.table }, tShape: { value: this.cut } },
      defines = { ...this.mat.defines, BONES: 1 };
    this.skin = stage.mat(homeV, homeF, { ...this.mat.uniforms, ...uni }, { defines, side: this.mat.side });
    this.dark = stage.mat(bentShade, 'void main(){gl_FragColor=vec4(1.);}', uni, { side: THREE.DoubleSide, defines: { BONES: 1 } }); // prettier-ignore
    stage.shadeFor ??= () => {};
    stage.soon?.(new THREE.Mesh(NONE, this.skin));
    stage.soon?.(new THREE.Mesh(NONE, this.dark), { shade: true });
    for (const k in this.coats) {
      const forms = MENAGERIE[k];
      if (!forms) continue;
      this.bent[k] = { K: KINDS[k], n: this.#many(k), used: 0, forms: forms.map(rig => ({ rig, gait: new Gait(rig, this.h), fine: null, far: null })) }; // prettier-ignore
    }
  }
  // Whoever is built otherwise than its kind was drawn has joints of its own, and a row in a table that is written once and then left alone.
  #shape(f, kind, o) {
    const key = `${kind} ${o.head ?? 0} ${o.shape}`;
    let s = this.shapes.get(key);
    if (!s) {
      let row = this.shapes.size;
      if (row >= SHAPES) {
        // the one that has not been seen for longest, if there is one that is not here any more; asked once in a picture, or a whole army would change places every time
        if (this.crowded === this.drawn) return null;
        const [old, was] = [...this.shapes].reduce((a, b) => (b[1].used < a[1].used ? b : a));
        if (this.drawn - was.used < 90) {
          this.crowded = this.drawn;
          return null; // all of them are here: then it looks like an ordinary one
        }
        row = was.row;
        this.shapes.delete(old);
      }
      const rig = shaped(f.rig, o.shape);
      for (const b in AT) this.cut.image.data.set(rig.S[b], (row * WIDE + AT[b]) * 4);
      this.cut.image.data[(row * WIDE + COUNT) * 4] = rig.hair;
      this.cut.needsUpdate = true;
      this.shapes.set(key, (s = { row, rig, gait: new Gait(rig, this.h) }));
    }
    s.used = this.drawn;
    return s;
  }
  // A skin is made when it is first wanted: `coarse` for whoever is far away, and for every shadow.
  // That takes a tenth of a second or more, so it is done a little in every picture, those that are wanted now before the others; only while the first
  // pictures are drawn, behind a title, is it done at once.
  #want(k, f, coarse) {
    const what = coarse ? 'far' : 'fine';
    if (f[what] || !this.stage.shade) return f[what]; // no light, no picture: only somebody who counts them
    let made = SKINS.get(f.rig)?.[what];
    if (!made && !f.jobs?.[what] && (made = stored(f.rig, what)))
      SKINS.set(f.rig, { ...SKINS.get(f.rig), [what]: made });
    if (made) return (f[what] = this.#skin(made, this.bent[k].n, coarse));
    const job = ((f.jobs ??= {})[what] ??= { k, f, what, coarse, work: skinning(f.rig, { coarse }) });
    if (this.drawn < 3)
      while (!this.#step(job)); // prettier-ignore
    else if (!this.asked.includes(job)) this.asked.push(job);
    return f[what] ?? null;
  }
  #step(job) {
    const { done, value } = job.work.next();
    if (done) {
      SKINS.set(job.f.rig, { ...SKINS.get(job.f.rig), [job.what]: value });
      job.f[job.what] = this.#skin(value, this.bent[job.k].n, job.coarse);
    }
    return done;
  }
  #build() {
    let job = this.asked[0];
    const asked = !!job;
    this.asked.length = 0;
    // nothing is asked for: what may be, the plain ones first
    if (!job && !known() && this.drawn > 200 && this.stage.shade)
      for (const coarse of [true, false])
        for (const k in this.bent) for (const f of this.bent[k].forms) if (!job && !f[coarse ? 'far' : 'fine'] && !SKINS.get(f.rig)?.[coarse ? 'far' : 'fine']) job = (f.jobs ??= {})[coarse ? 'far' : 'fine'] ??= { k, f, what: coarse ? 'far' : 'fine', coarse, work: skinning(f.rig, { coarse }) }; // prettier-ignore
    // what somebody looks at comes first; the rest in the spare time of a frame
    if (job) asked ? spare.takes(() => spare.work('shapes', 5, () => this.#step(job))) : this.stage.size.ms < 20 && spare.work('shapes ahead', 0.7, () => this.#step(job)); // prettier-ignore
  }
  #skin(g, n, coarse) {
    const put = (g, mat, into) => {
      const q = new THREE.InstancedBufferGeometry();
      for (const a in g.attributes) q.setAttribute(a, g.attributes[a]);
      q.setIndex(g.index);
      q.instanceCount = 0;
      const row = new THREE.InstancedBufferAttribute(new Float32Array(n), 1),
        coat = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      q.setAttribute('aRow', row);
      q.setAttribute('aCoat', coat);
      const mesh = new THREE.Mesh(q, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      if (into === this.stage.shade || this.into) {
        (this.into ?? into).add(mesh);
        this.stage.placed.add({ object: mesh, at: this.at });
      } else {
        mesh.renderOrder = 1;
        this.stage.put(mesh, this.at, false);
      }
      return { mesh, q, row, coat, count: 0, tris: g.index.count / 3 };
    };
    return coarse && !this.into
      ? { ...put(g, this.skin), shade: put(g, this.dark, this.stage.shade) }
      : put(g, this.skin);
  }
  #bend(o, d, zoom, t) {
    const S = this.bent[o.kind];
    if (S.used >= S.n) return;
    const f = S.forms[o.head ?? 0] ?? S.forms[0],
      own = o.shape ? this.#shape(f, o.kind, o) : null,
      gait = own?.gait ?? f.gait,
      far = d * zoom > FAR * Math.max(0.35, S.K.tall) * o.size,
      row = this.rows++;
    S.used++;
    // whoever is made anew every time has a name, if it wants to be known again
    const known = this.poses.get(o) ?? (o.id !== undefined ? this.named.get(o.id) : undefined),
      { kept } = known ?? {}, // while the game is thrifty (spare.js) whoever is further off is moved for every second picture only
      waits = spare.thrifty && d * zoom > HALF && kept && !kept.shown && kept.f === f && !o.fall && Math.hypot(o.x - kept.x, o.z - kept.z) < 0.6; // prettier-ignore
    if (waits) kept.shown = true;
    const p = waits ? known : gait.pose(o, t, known);
    if (p !== known && o.id !== undefined) {
      if (this.named.size > 500) this.named.delete(this.named.keys().next().value);
      this.named.set(o.id, p);
    }
    this.poses.set(o, p);
    const { hooves, ripples } = this.into ? {} : this.stage;
    // each leg by itself where it stands in water, and the whole of it when it swims
    if (ripples?.near(o.x, o.z)) {
      const H = f.rig.H * (o.size ?? 1);
      p.feet?.forEach((q, i) => ripples.body((p.wet ??= [{}, {}, {}, {}])[i], q.x, q.y, q.z, 0.09 * H + 0.08, 0.5 * H, 0.8)); // prettier-ignore
      ripples.body(o, o.x, o.y + 0.5 * H, o.z, 0.3 * H, 0.4 * H);
    }
    if (hooves && p.trod && d * zoom < 45)
      for (let i = 0; i < 4; i++) {
        const down = (p.trod >> i) & 1,
          { x, y, z } = p.feet[i];
        if (down || (p.trod >> (4 + i)) & 1) hooves.step(x, y, z, { v: o.v ?? 0, yaw: o.yaw, tall: f.rig.H * (o.size ?? 1), down: !!down }); // prettier-ignore
      }
    this.rowOf.set(o, row);
    if (own) this.cutOf.set(o, own);
    else this.cutOf.delete(o);
    const at = row * COUNT * 8,
      { bones } = this;
    if (waits) {
      const { l, X, Y, Z } = kept,
        x = X - this.at.x,
        y = Y - this.at.y,
        z = Z - this.at.z;
      bones.set(l, at);
      for (let i = at + 4; i < at + COUNT * 8; i += 8) {
        bones[i] += x;
        bones[i + 1] += y;
        bones[i + 2] += z;
      }
    } else {
      gait.write(bones, at, o, o.x - this.at.x, o.y - this.at.y, o.z - this.at.z);
      if (spare.thrifty && d * zoom > HALF) {
        const k = (p.kept ??= { l: new Float32Array(COUNT * 8) });
        k.l.set(bones.subarray(at, at + COUNT * 8));
        Object.assign(k, { f, shown: false, x: o.x, z: o.z, X: this.at.x, Y: this.at.y, Z: this.at.z });
      } else p.kept = null;
    }
    const coat = [
      this.first[o.kind] + (o.coat ?? 0) * this.slots(o.kind) + tint(o),
      // how much is patched (under 1), which markings, and how tall its kind stands, by which the markings are placed
      Math.min(0.99, o.pied ?? 0) + (o.pattern ?? 0) + 16 * Math.round(MENAGERIE[o.kind][0].H * 100),
      (o.mark ?? -1) + 1 + broad(o),
      o.patch ?? o.seed ?? 0, // where its patches are
    ];
    const plain = this.#want(o.kind, f, true),
      fine = far ? null : this.#want(o.kind, f, false);
    for (const M of [fine ?? plain, plain?.shade]) {
      if (!M) continue;
      M.row.setX(M.count, row + (own ? (own.row + 1) / 256 : 0));
      M.coat.setXYZW(M.count++, ...coat);
    }
  }
  // What one of them carries moves with the very bones of whoever wears it, `o.on`, drawn a moment ago; how it is laden follows from which animal it is.
  #wears(o, d, zoom) {
    const row = this.rowOf.get(o.on),
      f = this.bent[o.on.kind]?.forms[o.on.head ?? 0];
    if (row === undefined || !f) return;
    const B = BURDEN[o.kind],
      mine = o.load ?? part((o.seed ?? 0) * 7.9),
      which = Math.floor(mine * B.many) % B.many,
      key = `${o.kind} ${o.on.kind} ${o.on.head ?? 0} ${which}`,
      n = this.#many(o.kind);
    let L = this.loads.get(key);
    if (!L) this.loads.set(key, (L = { near: null, far: null }));
    const close = d * zoom <= FAR * 0.7 * o.size;
    for (const what of ['far', 'near']) {
      // sewn a piece at a time, while there is time; only behind a title at once
      if (L[what] || !this.stage.shade || (what === 'near' && !(close && L.far))) continue;
      const work = ((L.work ??= {})[what] ??= lading(o.kind, f.rig, which, { coarse: what === 'far' })),
        step = () => {
          const { done, value } = work.next();
          if (done) L[what] = this.#skin(value, n, what === 'far');
          return done;
        };
      if (this.drawn < 3)
        while (!step()); // prettier-ignore
      else spare.work('loads', 4, step);
    }
    const coats = this.coats[o.kind].length,
      own = this.cutOf.get(o.on),
      at =
        this.first[o.kind] +
        (Math.floor(part((o.seed ?? 0) * 23.3) * coats) % coats) * this.slots(o.kind) +
        tint(o);
    for (const M of [(close && L.near) || L.far, L.far?.shade]) {
      if (!M || M.count >= n) continue;
      M.row.setX(M.count, row + (own ? (own.row + 1) / 256 : 0));
      M.coat.setXYZW(M.count++, at, 0, broad(o), 0);
    }
  }
  // Where a bone of somebody drawn a moment ago is, and how it is turned: for a saddle, a rider, a rope. A matrix that takes what is measured on the animal as it
  // stands at ease into the picture's numbers (add `at` for the world's). name: a bone of rig.js, or two, for what lies between them. Nothing for who is not drawn.
  bone(o, name, into = new THREE.Matrix4()) {
    const row = this.rowOf.get(o);
    if (row === undefined) return null;
    const l = [name].flat().map(n => row * COUNT * 8 + AT[n] * 8),
      B = this.bones;
    this.q.fromArray(B, l[0]);
    this.p.fromArray(B, l[0] + 4);
    if (l[1] !== undefined) {
      this.q.slerp(this.q2.fromArray(B, l[1]), 0.5);
      this.p.lerp(this.v.fromArray(B, l[1] + 4), 0.5);
    }
    into.compose(this.p, this.q, this.s.setScalar(B[l[0] + 7]));
    const S = this.cutOf.get(o)?.rig.S,
      [a, b = a] = [name].flat(),
      c = S && S[a].map((v, i) => (v + S[b][i]) / 2);
    return c
      ? into.multiply(this.g.set(c[0], 0, 0, 0, 0, c[1], c[2], 0, 0, c[2], c[3], 0, 0, 0, 0, 1))
      : into;
  }
  // Under its chin, in the world: where a halter is tied. Nothing for who is not drawn, or has no bones.
  chin(o, into = new THREE.Vector3()) {
    const f = this.bent[o.kind]?.forms[0],
      B = f && this.bone(o, 'head', (this.b2 ??= new THREE.Matrix4()));
    if (!B) return null;
    const { J, nose } = f.rig;
    return into.set(0, J.jaw[1] * 0.7 + nose[1] * 0.3 - 0.05 * f.rig.H, J.jaw[2] * 0.7 + nose[2] * 0.3).applyMatrix4(B).add(this.at); // prettier-ignore
  }
  // where the face is, for somebody who takes its picture
  face(k, i = 0) {
    const r = this.bent[k]?.forms[i]?.rig;
    if (!r) return null;
    const p = r.lofts.find(l => l.part === 'head').c;
    return { y: p[1] + 0.1 * r.H * 0.4, z: p[2], size: 2.3 * r.lofts.find(l => l.part === 'head').R };
  }
  count(k) {
    return this.bent[k]?.forms.map(f => [f.fine?.tris, f.far?.tris]);
  }
  #supple(spine) {
    const v = spine.map(x => x.toFixed(3)).join(','),
      defines = { ...this.mat.defines, SPINE: `vec3(${v})` };
    return ((this.bends ??= {})[v] ??= {
      skin: this.stage.mat(homeV, homeF, this.mat.uniforms, { defines }),
      dark: this.stage.mat(bowedShade, 'void main(){gl_FragColor=vec4(1.);}', {}, { side: THREE.DoubleSide, defines }), // prettier-ignore
    });
  }
  #make(kind) {
    const K = KINDS[kind],
      { tall: h, thick = 0.085 } = K,
      geo = (parts, cell, part) =>
        all(
          skin({
            parts,
            cell,
            melt: melt(cell),
            most: cell * 0.36,
            mark: (p, n) => ({ mat: DYE + K.mark(p, n, part), u: p[2] + p[0] * 0.7, v: p[1] }),
            seed: 0.4,
          }),
        ).geometry,
      set = (g, n, bends) => {
        const m = new THREE.InstancedMesh(g, bends ? this.#supple(K.spine).skin : this.mat, n),
          a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        g.setAttribute('aCoat', a);
        if (bends) g.setAttribute('aBow', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
        m.count = 0;
        m.visible = false;
        m.frustumCulled = false;
        m.renderOrder = 1;
        if (this.into) {
          this.into.add(m);
          this.stage.placed.add({ object: m, at: this.at });
          return m;
        }
        this.stage.put(m, this.at, !bends);
        if (bends && this.stage.shade) {
          // its shadow bends as well, so it is not one of those that everything solid has
          const d = (m.shade = new THREE.InstancedMesh(g, this.#supple(K.spine).dark, n));
          d.instanceMatrix = m.instanceMatrix;
          d.frustumCulled = d.visible = false;
          this.stage.shade.add(d);
          this.stage.placed.add({ object: d, at: this.at });
          this.stage.shadeFor ??= () => {};
        }
        return m;
      },
      foot = g => hair(K.claws ? beaded(g, K.claws) : g, 'leg'),
      hung = g => (K.hung ? beaded(g, K.hung) : g),
      hair = (g, part) => (K.fur?.[part] ? furred(g, K.fur[part]) : g),
      fine = i => (Array.isArray(K.fine) ? K.fine[i] : (K.fine ?? 0.032)),
      melt = cell => Math.min(K.melt ?? 0.09, cell * 1.8),
      face = (i, p) =>
        typeof K.beads[i] === 'function' ? K.beads[i](surface(p, melt(fine(i)))) : K.beads[i],
      n = typeof this.many === 'object' ? (this.many[kind] ?? 24) : this.many;
    this.sets[kind] = {
      K,
      n,
      body: set(K.made ? K.made() : hung(hair(geo(K.trunk, K.cell ?? 0.055, 'trunk'), 'trunk')), n, K.spine),
      leg: K.legs[0]
        ? set(
            foot(
              geo(
                K.limb
                  ? K.limb(h)
                  : K.two
                    ? [
                        cap([0, 0.02 * h, 0], [0, -h * 0.9, 0], thick * h * 0.9, thick * h * 0.7),
                        cap([0, -h * 0.94, 0], [0, -h * 0.96, -h * 0.34], thick * h * 0.7, thick * h * 0.45),
                      ]
                    : [
                        cap([0, 0.05, 0], [0, -h * 0.42, 0.03 * h], thick * h + 0.01, 0.55 * thick * h),
                        cap([0, -h * 0.42, 0.03 * h], [0, -h * 0.93, -0.02 * h], 0.45 * thick * h + 0.004, 0.36 * thick * h), // prettier-ignore
                        cap([0, -h * 0.93, -0.02 * h], [0, -h * 0.98, -0.06 * h], 0.46 * thick * h, 0.4 * thick * h), // prettier-ignore
                      ],
                K.two ? thick * h * 1.2 : (K.leg ?? 0.05) * h,
                'leg',
              ),
            ),
            n * (K.two ? 2 : 4),
          )
        : null,
      heads: K.heads.map((p, i) => {
        const g = hair(geo(p, fine(i), 'head'), 'head');
        return set(K.beads ? beaded(g, face(i, p)) : g, K.many?.[i] ?? n);
      }),
      jaw: K.jaw ? set(beaded(geo(K.jaw.parts, fine(0) * 0.6, 'jaw'), K.jaw.beads), n) : null,
      skull: K.skull ? set(beaded(geo(K.skull.parts, fine(0) * 0.6, 'skull'), K.skull.beads), n) : null,
      shank: K.shank ? set(beaded(geo(K.shank.parts, 0.0055, 'shank'), K.shank.beads), n * 2) : null,
      tail: K.tail ? set(geo(K.tail.parts, fine(0) * 1.3, 'tail'), n) : null,
      near: K.wings ? set(blade(K.wings.near, K.wings.bars), n * 2) : null,
      tip: K.wings ? set(blade(K.wings.tip, K.wings.bars), n * 2) : null,
    };
    // and all of it again with a quarter of the triangles, for whoever is too far off to show it
    const S = this.sets[kind],
      far = M => {
        if (!M) return null;
        M.geometry.computeBoundingSphere();
        return set(coarser(M.geometry, M.geometry.boundingSphere.radius * (K.spine ? 0.1 : 0.2)), M.instanceMatrix.count, K.spine && M === S.body); // prettier-ignore
      };
    this.plain[kind] = { K, n };
    for (const k of ['body', 'leg', 'jaw', 'tail', 'near', 'tip', 'skull', 'shank'])
      this.plain[kind][k] = far(S[k]);
    this.plain[kind].heads = S.heads.map(far);
  }
  // Each: head: which of its heads; low 0..1: how far the head is down; bank: leaning into a turn; fall 0..1: dead on its side; lie 0..1: resting;
  // coat; pied 0..1: how much of its back has the second colour; mark: a colour of the peoples (homes.js, DYES) painted on it, and -1 for none;
  // look: the head turned aside; hop: off the ground; tip: standing up about its hips, legs hanging down and the head level (or, with climb, up
  // something steep, legs and all, and swing: which way up that it goes); tail 0..1: how high it is, or how far to one side, as an angle;
  // flat: how high it is of what it should be, for what is seen through the surface of water; jaw 0..1: how far open; reach: [how far forward the right foreleg is raised, how far across, how much of that there is 0..1, -1 for the left one];
  // on: whoever wears it, for a saddle or a pack; doing, did, long, side: what it is at (doings.js); water: how high the water is that it drinks;
  // bow, roll, paddle, splay: for a back that bends (bowed, above); pitch, nod: how the body and the head lie, when whoever moves it knows better;
  // legs, peck, face, tilt: for those with legs and a neck that bend (`shank` and `skull` in KINDS): see there;
  // wings: beat: where in the stroke, flap: how far they go, rise: how high they are held, fold 0..1: laid back along the body.
  // A beast that another has made hold itself differently (meet.js) is drawn so, and then has its own ways back.
  draw(list) {
    const was = [];
    for (const o of list)
      if (o.pose) {
        was.push([o, Object.fromEntries(Object.keys(o.pose).map(k => [k, o[k]]))]);
        Object.assign(o, o.pose);
      }
    this.#paint(list);
    for (const [o, own] of was) Object.assign(o, own);
  }
  #paint(list) {
    this.list = list;
    room(
      list,
      k => MENAGERIE[k]?.[0].H,
      o => Math.abs(o.x - this.stage.eye.x) > 90 || Math.abs(o.z - this.stage.eye.z) > 90,
    );
    const { at, m, b: B, w: W, q, q2, e, p, s, h } = this,
      now = performance.now();
    at.x = Math.round(this.stage.eye.x);
    at.y = Math.round(this.stage.eye.y);
    at.z = Math.round(this.stage.eye.z);
    for (const k in this.sets) for (const M of this.#meshes(k)) M.count = 0;
    for (const k in this.bent) {
      this.bent[k].used = 0;
      for (const f of this.bent[k].forms) for (const M of [f.fine, f.far, f.far?.shade]) if (M) M.count = 0;
    }
    for (const L of this.loads.values()) for (const M of [L.near, L.far, L.far?.shade]) if (M) M.count = 0;
    this.rows = 0;
    this.rowOf.clear();
    const time = this.stage.U?.uTime.value ?? now / 1000;
    const { eye, frustum, cam } = this.stage,
      zoom = cam ? Math.tan((cam.fov * Math.PI) / 360) / 0.7 : 1; // through a long lens what is far is near
    for (const o of list) {
      const { K } = this.sets[o.kind] ?? this.bent[o.kind] ?? {},
        d = Math.hypot(o.x - eye.x, o.y - eye.y, o.z - eye.z);
      // behind the walker's back only those are drawn whose shadow might be seen
      BALL.center.set(o.x - eye.x, o.y - eye.y, o.z - eye.z);
      BALL.radius = 12 + 2 * o.size + 0.15 * d; // and room for a quick turn
      if (frustum && !this.into && !frustum.intersectsSphere(BALL)) continue;
      if (BURDEN[o.kind]) {
        if (o.on) this.#wears(o, d, zoom);
        continue;
      }
      if (this.bent[o.kind]) {
        this.#bend(o, d, zoom, time);
        continue;
      }
      const S = (d * zoom > FAR * Math.max(0.35, K.span ?? K.tall) * o.size ? this.plain : this.sets)[o.kind];
      if (S.body.count >= S.n) continue;
      if (!this.into) this.stage.ripples?.body(o, o.x, o.y - 0.05, o.z, 0.35 * K.tall * o.size, K.tall * o.size, Math.min(1, 0.35 + K.tall)); // prettier-ignore
      const head = S.heads[o.head ?? 0] && S.heads[o.head ?? 0].count < (K.many?.[o.head ?? 0] ?? S.n) ? S.heads[o.head ?? 0] : S.heads[0], // prettier-ignore
        i = S.body.count++,
        run = K.two || K.spine ? 0 : Math.min(1, Math.max(0, (o.v / (K.tall < 0.6 ? 0.6 : 1) - 2.6) / 3)),
        t = o.step,
        g = Math.max(0.05, 0.6 * Math.min(1, K.tall)),
        tip = o.tip ?? 0,
        sl = K.tall < 0.05 || o.climb || K.wings || o.pitch !== undefined ? 0 : Math.atan2(h(o.x - Math.sin(o.yaw) * g, o.z - Math.cos(o.yaw) * g) - h(o.x + Math.sin(o.yaw) * g, o.z + Math.cos(o.yaw) * g), 2 * g), // prettier-ignore
        hop = run * Math.max(0, Math.sin(t)) * 0.32 * K.tall + (o.hop ?? 0),
        lie = o.lie ?? 0;
      // what somebody wears moves with their back
      if (o.on && this.bone(o.on, K.worn, B)) void 0;
      else if (o.fall)
        B.compose(
          p.set(
            o.x - at.x,
            o.y - at.y + K.wide * o.size * Math.abs(o.fall) * 0.9 - lie * K.tall * 0.78 * o.size,
            o.z - at.z,
          ),
          q.setFromEuler(e.set(sl, o.yaw + (o.wag ?? 0), 1.5 * o.fall)),
          s.set(o.size * (o.girth ?? 1), o.size, o.size),
        );
      else
        B.compose(
          p.set(o.x - at.x, o.y - at.y + hop - lie * K.tall * 0.78 * o.size, o.z - at.z),
          q.setFromEuler(
            e.set(o.pitch ?? sl * 0.9 + run * 0.16 * Math.cos(t), o.yaw + (o.wag ?? 0), o.bank ?? 0),
          ),
          s.set(o.size * (o.girth ?? 1), o.size, o.size),
        );
      if (o.flat) B.scale(this.v.set(1, o.flat, 1));
      if (tip) {
        const [y, z] = o.climb ? [0, 0] : (K.hip ?? [0, 0]);
        B.multiply(W.makeTranslation(0, y, z));
        B.multiply(W.makeRotationFromEuler(e.set(tip, 0, 0)));
        if (o.climb) B.multiply(W.makeRotationFromEuler(e.set(0, o.swing ?? 0, 0)));
        B.multiply(W.makeTranslation(0, -y, -z));
      }
      const bow = K.spine && (o.bow ?? STRAIGHT);
      if (K.spine && o.roll) {
        // over on its side, about its own middle
        B.multiply(W.makeTranslation(0, K.spine[2], 0));
        B.multiply(W.makeRotationZ(o.roll));
        B.multiply(W.makeTranslation(0, -K.spine[2], 0));
      }
      const level = o.climb ? 0 : tip,
        coat = [this.first[o.kind] + (o.coat ?? 0) * this.slots(o.kind) + tint(o), o.pied ?? 0, (o.mark ?? -1) + 1, o.patch ?? o.seed ?? 0], // prettier-ignore
        put = (M, j) => {
          M.setMatrixAt(j, m);
          M.geometry.attributes.aCoat.setXYZW(j, coat[0], coat[1], M === S.body ? coat[2] : 0, coat[3]);
        };
      m.copy(B);
      put(S.body, i);
      if (bow) S.body.geometry.attributes.aBow.setXYZW(i, ...bow);
      if (head) {
        const nod =
          o.nod ??
          K.up +
            (K.down - K.up) * o.low +
            (o.low > 0.6
              ? (K.two ? 0.25 : 0.05) * Math.sin(t * 0.6 + now / (K.two ? 90 : 260) + (o.seed ?? 0) * 9)
              : 0) + // prettier-ignore
            run * 0.35 +
            (K.two && o.v > 0.05 ? 0.14 * Math.sin(t * 2) : 0);
        q.setFromEuler(e.set(-nod, (o.look ?? 0) + (o.jaw > 0.6 ? 0.03 * Math.sin(now / 34) : 0), 0)); // it shakes with a roar
        if (level) q.premultiply(q2.setFromEuler(e.set(-level, 0, 0)));
        if (bow)
          m.makeRotationFromQuaternion(q).premultiply(bowed(K.spine, bow, K.neck[1], K.neck[2], this.g));
        else m.compose(p.set(...K.neck), q, s.setScalar(1));
        m.premultiply(B);
        put(head, head.count++);
        if (S.skull) {
          // level, however the neck goes, unless whoever moves it knows better
          W.compose(p.set(...K.skull.at), q.setFromEuler(e.set(nod - (o.pitch ?? 0) - (o.peck ?? 0), o.face ?? 0, o.tilt ?? 0)), s.setScalar(1)); // prettier-ignore
          m.multiply(W);
          put(S.skull, S.skull.count++);
        }
        if (S.jaw) {
          W.compose(p.set(...K.jaw.at), q.setFromEuler(e.set(0.11 - K.jaw.open * (o.jaw ?? 0), 0, 0)), s);
          m.multiply(W);
          put(S.jaw, S.jaw.count++);
        }
      }
      if (S.tail) {
        const [a, b] = K.tail.turn ?? [0, 0];
        if (K.tail.side) q.setFromEuler(e.set(0, o.tail ?? 0, 0));
        else q.setFromEuler(e.set(-(a + (b - a) * (o.tail ?? 0)) - level * 0.35, 0, 0));
        if (bow) m.makeRotationFromQuaternion(q).premultiply(bowed(K.spine, bow, K.tail.at[1], K.tail.at[2], this.g));
        else m.compose(p.set(...K.tail.at), q, s.setScalar(1)); // prettier-ignore
        m.premultiply(B);
        put(S.tail, S.tail.count++);
      }
      if (S.near) {
        const fold = o.fold ?? 0,
          flap = (o.flap ?? 0) * (1 - fold),
          up = (o.rise ?? 0) * (1 - fold) + flap * Math.sin(o.beat ?? 0) - 0.95 * fold,
          up2 = flap * 0.7 * Math.sin((o.beat ?? 0) - 1.1) - 0.1 * (1 - fold),
          [x, y, z] = K.wings.at;
        for (const c of K.wings.shut && fold > 0.9 ? [] : [1, -1]) {
          const over = c < 0 ? Math.PI : 0; // the left one is the right one turned over
          W.compose(p.set(c * x, y, z), q.setFromEuler(e.set(0, -c * 1.42 * fold, 0)).premultiply(q2.setFromEuler(e.set(0, 0, c * up))), s.setScalar(1)); // prettier-ignore
          W.premultiply(B);
          m.makeRotationZ(over).premultiply(W);
          put(S.near, S.near.count++);
          m.compose(p.set(c * K.wings.out * (1 - 0.45 * fold), 0, 0), q.setFromEuler(e.set(0, -c * 0.12 * fold, 0)).premultiply(q2.setFromEuler(e.set(0, 0, c * up2))), s.setScalar(1 - 0.35 * fold)); // prettier-ignore
          m.multiply(this.over[over ? 1 : 0]);
          m.premultiply(W);
          put(S.tip, S.tip.count++);
        }
      }
      if (!S.leg) continue;
      if (bow) {
        // flippers, on the part of the back they grow on. paddle: how far forward; splay: how far out, each its own way if there are two
        for (const c of [1, -1]) {
          const [a, b] = [o.paddle, o.splay].map((v, j) =>
            v?.length ? v[c > 0 ? 0 : 1] : (v ?? [-0.9, 0.8][j]),
          );
          m.makeRotationFromEuler(e.set(a, 0, c * b));
          m.setPosition(c * K.legs[0], 0, 0);
          m.premultiply(bowed(K.spine, bow, K.root, -K.legs[1], this.g)).premultiply(B);
          put(S.leg, S.leg.count++);
        }
        continue;
      }
      const [w, f, r] = K.legs,
        amp = K.two
          ? Math.min(0.7, o.v * 1.6)
          : Math.min(0.55, (o.v * 0.3) / Math.min(1, K.tall + 0.2)) * (1 - run) + run * 0.85;
      for (let j = 0; j < (K.two ? 2 : 4); j++) {
        const front = j < 2,
          side = j % 2 ? 1 : -1,
          ph = K.two
            ? side > 0
              ? 0
              : Math.PI
            : run
              ? (front ? 0 : 2.5) + side * 0.25
              : front === side > 0
                ? 0
                : Math.PI;
        if (S.shank) {
          // legs that bend: [how far forward the thigh is, how far back from there the shank], right and left; else they walk by themselves
          const u = t + ph,
            [a, b] = o.legs?.[j] ?? [
              0.25 + amp * (0.2 + Math.sin(u)),
              0.35 + 1.5 * amp * Math.max(0, Math.cos(u)),
            ],
            wide = o.legs?.[j]?.[2] ?? 0;
          m.compose(p.set(side * w, K.tall, -f + r), q.setFromEuler(e.set(a, 0, side * wide)), s.setScalar(1)).premultiply(B); // prettier-ignore
          put(S.leg, S.leg.count++);
          m.multiply(W.compose(p.set(...K.shank.at), q.setFromEuler(e.set(-b, 0, 0)), s));
          put(S.shank, S.shank.count++);
          continue;
        }
        const arm = front && side === (o.reach?.[3] ?? 1) && o.reach,
          swing = amp * Math.sin(t + ph) * (1 - lie) + lie * (front ? 1.42 : 1.5) - level * (front && !K.two ? 0.45 : 1); // prettier-ignore
        m.compose(
          p.set(side * w, K.tall, front ? -f : r),
          q.setFromEuler(
            e.set(arm ? arm[0] * arm[2] + swing * (1 - arm[2]) : swing, 0, arm ? arm[1] * arm[2] : 0),
          ),
          s.setScalar(1),
        );
        m.premultiply(B);
        put(S.leg, S.leg.count++);
      }
    }
    for (const k in this.sets)
      for (const M of this.#meshes(k)) {
        M.visible = M.count > 0;
        if (M.shade) [M.shade.visible, M.shade.count] = [M.visible, M.count];
        if (!M.visible) continue;
        if (M.shade) handed(M.geometry.attributes.aBow, M.count);
        handed(M.instanceMatrix, M.count);
        handed(M.geometry.attributes.aCoat, M.count);
      }
    this.#show();
    if (list.length || this.drawn) this.drawn++;
    this.#build();
  }
  // One animal by itself for whoever makes a picture of it (studio.js), on level ground and in the light of a room: look(meshes) is called while nobody else of its kind
  // is there, and then everybody is back. False while its skin is not made yet; ask again, it comes.
  // step(i): 1/30 of a second goes by, before each of n times that it is moved.
  sits(o, look, step = null, n = 2) {
    const { stage, list = [], h } = this,
      { frustum, ripples, hooves } = stage,
      B = this.bent[o.kind],
      f = B && (B.forms[o.head ?? 0] ?? B.forms[0]),
      gait = f?.gait;
    if (f && !f.fine && !this.#want(o.kind, f, false)) {
      this.asked.push(((f.jobs ??= {}).fine ??= { k: o.kind, f, what: 'fine', coarse: false, work: skinning(f.rig, { coarse: false }) })); // prettier-ignore
      this.#build();
      if (!f.fine) return false;
    }
    this.lamplit ??= new Map();
    const lit = m => {
      let l = this.lamplit.get(m);
      if (!l) this.lamplit.set(m, (l = stage.mat(m.vertexShader, m.fragmentShader, { ...m.uniforms, ...stage.deepU }, { side: THREE.DoubleSide, defines: { ...m.defines, DEEP: 1, WITHIN: 1 } }))); // prettier-ignore
      return l;
    };
    const own = [];
    try {
      Object.assign(stage, { frustum: null, ripples: null, hooves: null });
      this.h = () => o.y;
      if (f) f.gait = new Gait(f.rig, this.h);
      for (let i = 0; i < n; i++) {
        step?.(i);
        this.draw([o]);
      }
      const l = f ? [f.fine.mesh] : this.#meshes(o.kind).filter(M => M.visible);
      for (const M of l) {
        own.push([M, M.material]);
        M.material = lit(M.material);
      }
      look(l);
    } finally {
      for (const [M, mat] of own) M.material = mat;
      if (f) f.gait = gait;
      this.h = h;
      this.draw(list);
      Object.assign(stage, { frustum, ripples, hooves });
    }
    return true;
  }
  #show() {
    const skins = [...this.loads.values()].flatMap(L => [L.near, L.far, L.far?.shade]);
    for (const k in this.bent) for (const f of this.bent[k].forms) skins.push(f.fine, f.far, f.far?.shade);
    for (const M of skins) {
      if (!M) continue;
      M.mesh.visible = M.count > 0;
      M.q.instanceCount = M.count;
      handed(M.row, M.count);
      handed(M.coat, M.count);
    }
    if (this.rows) this.table.needsUpdate = true;
  }
  #meshes(k) {
    return [this.sets[k], this.plain[k]]
      .flatMap(S => [S.body, S.leg, S.jaw, S.tail, S.near, S.tip, S.skull, S.shank, ...S.heads])
      .filter(Boolean);
  }
}
