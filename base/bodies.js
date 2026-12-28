// Bodies of animals, on four legs or two, drawn many at once: a trunk, a head on a neck, legs. What they do is for whoever moves them
// (beasts.js, farmyard.js); this only says how each kind is made and puts it where it is told, one draw call for each part of each kind.
import * as THREE from './vendor/three.module.min.js';
import { all, skin, capsule as cap, egg } from './forms.js';
import { homeV, homeF } from './glsl-folk.js';

const DYE = 10,
  SLOTS = 4; // colours each coat has, at least: 0 back, 1 belly or second colour, 2 horn, muzzle or comb, 3 dark: eyes, hooves, bare skin
const near = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < r,
  both = f => [-1, 1].flatMap(f); // left and right

// tall: height at the hip. trunk: the body and tail. The head hangs from `neck`, and is raised (up) and lowered (down) by those angles; the legs
// hang from hip and shoulder: [how far apart, how far forward, how far back]. mark(p, n, part): which colour a point has.
// Some have more: limb(h): the parts of a leg, where the usual one will not do; tail: { at, parts, turn: [low, high] }, a tail that is raised, or { side: true }, one that
// beats from side to side;
// wings: { at, near, tip }, each half of a wing as an outline [across, along], and how far out the second begins; beads: small round things put on
// a head, each head its own [[middle, radius or three of them, colour], ...]; jaw: { at, open, parts, beads }, one that opens; hip: [height, how far back], about which it stands up.
// claws: beads on each foot; fur: { trunk, head, leg }, hair that stands off it, see furred().
// heads: one, or more to choose from by `o.head`. thick: of the legs. cell: how finely it is made. far: from where on nobody sees it any more.
const belly = (p, n) => +(n[1] < -0.55);
const four = (h, l, w, tail) => [
  egg([0, h + 0.1, -l * 0.62], [w * 1.08, 0.25 * h + 0.03, l * 0.55]),
  egg([0, h + 0.1, 0], [w, 0.23 * h, l * 0.9]),
  egg([0, h + 0.12, l * 0.7], [w * 1.05, 0.24 * h, l * 0.5]),
  ...tail,
];
const deerHead = k => [
  cap([0, 0, 0.02], [0, 0.5, -0.2], 0.12, 0.075),
  cap([0, 0.52, -0.2], [0, 0.42, -0.5], 0.085, 0.045),
  cap([-0.05, 0.58, -0.17], [-0.17, 0.66, -0.12], 0.03, 0.02),
  cap([0.05, 0.58, -0.17], [0.17, 0.66, -0.12], 0.03, 0.02),
  ...(k
    ? both(s => [
        cap([s * 0.04, 0.6, -0.2], [s * 0.2, 0.86, -0.06], 0.02, 0.016),
        cap([s * 0.2, 0.86, -0.06], [s * 0.26, 1.14, -0.2], 0.018, 0.012),
        cap([s * 0.12, 0.74, -0.12], [s * 0.15, 0.86, -0.3], 0.016, 0.01),
        cap([s * 0.21, 0.9, -0.07], [s * 0.36, 1.06, -0.02], 0.016, 0.01),
        cap([s * 0.23, 1.0, -0.13], [s * 0.15, 1.16, -0.1], 0.014, 0.01),
      ])
    : []),
];
const hen = cock => ({
  tall: 0.13,
  wide: 0.08,
  trunk: [
    egg([0, 0.22, -0.01], [0.085, 0.09, 0.135]),
    egg([0, 0.21, -0.08], [0.07, 0.08, 0.08]),
    ...both(s => [egg([s * 0.07, 0.225, 0.02], [0.03, 0.06, 0.105])]),
    ...(cock
      ? [
          cap([0, 0.27, 0.1], [0, 0.45, 0.17], 0.045, 0.03),
          cap([0, 0.45, 0.17], [0, 0.4, 0.29], 0.032, 0.012),
          cap([0, 0.38, 0.15], [0, 0.29, 0.28], 0.03, 0.01),
        ]
      : [cap([0, 0.25, 0.09], [0, 0.35, 0.19], 0.045, 0.02)]),
  ],
  neck: [0, 0.27, -0.09],
  up: 0,
  down: 2,
  legs: [0.04, 0, 0],
  two: true,
  thick: 0.075,
  heads: [
    [
      cap([0, -0.02, 0.01], [0, 0.11, -0.03], cock ? 0.05 : 0.042, 0.027),
      egg([0, 0.125, -0.035], [0.027, 0.028, 0.034]),
      cap([0, 0.12, -0.06], [0, 0.112, -0.092], 0.012, 0.004),
      ...(cock
        ? [egg([0, 0.165, -0.035], [0.008, 0.03, 0.036]), egg([0, 0.085, -0.066], [0.01, 0.025, 0.01])]
        : [egg([0, 0.153, -0.035], [0.007, 0.016, 0.024])]),
    ],
  ],
  cell: cock ? 0.029 : 0.031,
  fine: 0.016,
  melt: 0.03,
  far: 75,
  mark: (p, n, part) =>
    part === 'leg'
      ? 3
      : part === 'head'
        ? p[2] < -0.066 && p[1] > 0.1
          ? 3
          : p[1] > 0.148 || (cock && p[1] < 0.1 && p[2] < -0.06)
            ? 2
            : 0
        : cock && p[1] > 0.3
          ? 1
          : +(Math.abs(p[0]) > 0.075),
});
const owlHead = shut => [
  ...both(s => [
    [[s * 0.034, 0.05, -0.076], shut ? 0.0225 : 0.0215, shut ? 0 : 2],
    ...(shut ? [] : [[[s * 0.0355, 0.05, -0.0885], 0.0128, 3]]),
  ]),
  [[0, 0.028, -0.094], 0.0095, 3],
  [[0, 0.018, -0.099], 0.006, 3],
];
export const KINDS = {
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
      ...both(s => [cap([s * 0.036, 0.1, -0.03], [s * 0.056, 0.165, -0.012], 0.017, 0.004)]),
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
    heads: [deerHead(false), deerHead(true)],
    fine: [0.032, 0.024],
    many: [24, 8],
    mark: belly,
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
        cap([0, 0, 0.05], [0, 0.26, -0.12], 0.13, 0.1),
        egg([0, 0.29, -0.17], [0.1, 0.09, 0.12]),
        cap([0, 0.27, -0.24], [0, 0.23, -0.4], 0.055, 0.034),
        cap([-0.05, 0.36, -0.12], [-0.075, 0.46, -0.1], 0.032, 0.01),
        cap([0.05, 0.36, -0.12], [0.075, 0.46, -0.1], 0.032, 0.01),
      ],
    ],
    mark: belly,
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
      cap([0, 1.27, 0.74], [0, 1.12, 0.84], 0.035, 0.025),
      cap([0, 1.12, 0.84], [0, 0.62, 0.86], 0.022, 0.018),
      egg([0, 0.55, 0.86], [0.04, 0.1, 0.04]),
    ],
    neck: [0, 1.1, -0.66],
    up: 0,
    down: 1.35,
    legs: [0.19, 0.46, 0.5],
    thick: 0.105,
    heads: [
      [
        cap([0, -0.06, 0.12], [0, 0.2, -0.36], 0.23, 0.14),
        cap([0, 0.25, -0.4], [0, 0.07, -0.72], 0.125, 0.085),
        egg([0, 0.05, -0.74], [0.088, 0.075, 0.07]),
        ...both(s => [
          cap([s * 0.1, 0.27, -0.36], [s * 0.27, 0.23, -0.33], 0.035, 0.045),
          cap([s * 0.07, 0.35, -0.38], [s * 0.23, 0.42, -0.42], 0.04, 0.03),
          cap([s * 0.23, 0.42, -0.42], [s * 0.27, 0.58, -0.47], 0.03, 0.012),
        ]),
      ],
    ],
    cell: 0.09,
    fine: 0.052,
    far: 260,
    mark: (p, n, part) =>
      part === 'leg'
        ? p[1] < -0.66
          ? 3
          : +(p[1] < -0.4)
        : part === 'head'
          ? p[2] < -0.72 || (p[1] > 0.38 && Math.abs(p[0]) > 0.1)
            ? 2
            : both(s => [near(p, [s * 0.11, 0.24, -0.46], 0.04)]).some(Boolean)
              ? 3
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
      cap([0, 1.02, 0.58], [0, 0.72, 0.68], 0.032, 0.024),
      egg([0, 0.55, 0.69], [0.036, 0.15, 0.036]),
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
        ...both(s => [
          cap([s * 0.05, 0.45, -0.15], [s * 0.1, 0.6, -0.12], 0.032, 0.036),
          cap([s * 0.1, 0.6, -0.12], [s * 0.125, 0.74, -0.1], 0.034, 0.012),
        ]),
      ],
    ],
    beads: [both(s => [[[s * 0.085, 0.36, -0.27], 0.017, 3]])],
    cell: 0.062,
    fine: 0.033,
    far: 240,
    mark: (p, n, part) =>
      part === 'leg'
        ? p[1] < -0.63
          ? 3
          : 0
        : part === 'head'
          ? p[2] < -0.42 || (p[1] < 0.34 && p[1] > 0.29 && p[2] < -0.3)
            ? 1
            : (Math.abs(p[0]) < 0.03 && p[2] > -0.1 + (0.47 - p[1]) * 0.5) || p[1] > 0.69
              ? 3
              : 0
          : p[2] > 0.6 && p[1] < 0.66
            ? 3
            : Math.abs(p[0]) < 0.035 && n[1] > 0.5
              ? 3
              : Math.abs(p[2] + 0.3) < 0.04 && p[1] > 1.02
                ? 3
                : +(p[1] < 0.72 || n[1] < -0.55),
  },
  // What it wears, drawn at the same place as the animal itself. A wooden saddle with two baskets and a sack:
  pack: {
    tall: 0.72,
    wide: 0.24,
    trunk: [
      egg([0, 1.13, 0.02], [0.17, 0.05, 0.25]),
      ...both(s => [
        cap([s * 0.13, 1.2, -0.13], [s * 0.02, 1.27, -0.13], 0.022, 0.022),
        cap([s * 0.13, 1.2, 0.17], [s * 0.02, 1.27, 0.17], 0.022, 0.022),
        egg([s * 0.36, 0.95, 0.02], [0.13, 0.19, 0.23]),
        egg([s * 0.36, 1.1, 0.02], [0.14, 0.03, 0.24]),
      ]),
      cap([0, 1.29, -0.16], [0, 1.31, 0.24], 0.1, 0.12),
    ],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    cell: 0.045,
    melt: 0.02,
    far: 160,
    mark: p => (Math.abs(p[0]) > 0.2 ? (p[1] > 1.06 ? 2 : 0) : p[1] > 1.2 && p[1] < 1.45 ? 1 : 2),
  },
  // and a collar with a girth, for shafts:
  collar: {
    tall: 0.72,
    wide: 0.24,
    trunk: [
      ...Array.from({ length: 12 }, (_, i) => {
        const at = a => [0.165 * Math.sin(a), 0.95 + 0.215 * Math.cos(a), -0.5 - 0.06 * Math.cos(a)];
        return cap(at((i / 12) * 6.2832), at(((i + 1) / 12) * 6.2832), 0.036, 0.036);
      }),
      egg([0, 1.13, 0.0], [0.15, 0.035, 0.1]),
      ...Array.from({ length: 12 }, (_, i) => {
        const at = a => [0.245 * Math.sin(a), 0.87 + 0.265 * Math.cos(a), 0];
        return cap(at((i / 12) * 6.2832), at(((i + 1) / 12) * 6.2832), 0.018, 0.018);
      }),
      ...both(s => [cap([s * 0.2, 0.9, -0.5], [s * 0.34, 0.76, -0.1], 0.014, 0.014)]),
    ],
    neck: [0, 0, 0],
    up: 0,
    down: 0,
    legs: [0, 0, 0],
    heads: [],
    cell: 0.032,
    melt: 0.012,
    far: 120,
    mark: p => (p[2] < -0.38 ? 0 : 2),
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
    legs: [0.09, 0.2, 0.24],
    heads: [
      [
        cap([0, -0.04, 0.05], [0, 0.22, -0.12], 0.095, 0.06),
        cap([0, 0.27, -0.13], [0, 0.17, -0.33], 0.065, 0.036),
        cap([0, 0.13, -0.29], [0, 0.03, -0.29], 0.024, 0.008),
        ...both(s => [
          cap([s * 0.05, 0.28, -0.12], [s * 0.15, 0.24, -0.1], 0.024, 0.016),
          cap([s * 0.03, 0.31, -0.13], [s * 0.06, 0.47, -0.06], 0.027, 0.021),
          cap([s * 0.06, 0.47, -0.06], [s * 0.1, 0.5, 0.1], 0.021, 0.008),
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
          ? p[1] > 0.345
            ? 2
            : both(s => [near(p, [s * 0.055, 0.26, -0.19], 0.026)]).some(Boolean)
              ? 3
              : +(p[1] < 0.12 && p[2] < -0.24)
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
        cap([0, 0.17, -0.15], [0, 0.06, -0.34], 0.07, 0.045),
        ...both(s => [cap([s * 0.06, 0.18, -0.15], [s * 0.17, 0.13, -0.14], 0.026, 0.02)]),
      ],
    ],
    cell: 0.066,
    fine: 0.036,
    far: 190,
    mark: (p, n, part) => (part === 'leg' ? 3 : part === 'head' ? (p[2] < -0.185 || Math.abs(p[0]) > 0.105 ? 3 : 0) : belly(p, n)), // prettier-ignore
  },
  dog: {
    tall: 0.4,
    wide: 0.11,
    trunk: [
      egg([0, 0.49, -0.15], [0.115, 0.15, 0.18]),
      egg([0, 0.5, 0.05], [0.098, 0.11, 0.25]),
      egg([0, 0.5, 0.21], [0.1, 0.115, 0.12]),
      cap([0, 0.56, 0.29], [0, 0.62, 0.42], 0.036, 0.034),
      cap([0, 0.62, 0.42], [0, 0.74, 0.5], 0.036, 0.024),
      cap([0, 0.74, 0.5], [0, 0.82, 0.49], 0.024, 0.01),
    ],
    neck: [0, 0.56, -0.24],
    up: 0,
    down: 1.55,
    legs: [0.07, 0.16, 0.2],
    thick: 0.095,
    heads: [
      [
        cap([0, -0.04, 0.05], [0, 0.1, -0.08], 0.1, 0.08),
        egg([0, 0.155, -0.12], [0.076, 0.062, 0.095]),
        cap([0, 0.135, -0.17], [0, 0.12, -0.31], 0.052, 0.036),
        egg([0, 0.142, -0.342], [0.018, 0.015, 0.014]),
        ...both(s => [
          cap([s * 0.05, 0.195, -0.09], [s * 0.078, 0.262, -0.085], 0.03, 0.018),
          cap([s * 0.078, 0.262, -0.085], [s * 0.1, 0.235, -0.13], 0.018, 0.01), // the tip hangs over
        ]),
      ],
    ],
    cell: 0.044,
    fine: 0.025,
    far: 150,
    mark: (p, n, part) =>
      part === 'leg'
        ? 0
        : part === 'head'
          ? p[2] < -0.328 || both(s => [near(p, [s * 0.044, 0.178, -0.2], 0.021)]).some(Boolean)
            ? 3
            : +(p[1] < 0.125 && p[2] < -0.16)
          : belly(p, n),
  },
  cat: {
    tall: 0.2,
    wide: 0.055,
    trunk: [
      egg([0, 0.25, -0.08], [0.058, 0.07, 0.1]),
      egg([0, 0.25, 0.03], [0.056, 0.062, 0.14]),
      egg([0, 0.255, 0.12], [0.06, 0.068, 0.075]),
      cap([0, 0.29, 0.18], [0, 0.42, 0.24], 0.02, 0.018),
      cap([0, 0.42, 0.24], [0, 0.5, 0.22], 0.018, 0.013),
    ],
    neck: [0, 0.28, -0.13],
    up: 0,
    down: 1.5,
    legs: [0.036, 0.09, 0.115],
    heads: [
      [
        cap([0, -0.02, 0.02], [0, 0.05, -0.04], 0.045, 0.04),
        egg([0, 0.075, -0.065], [0.052, 0.046, 0.05]),
        egg([0, 0.06, -0.108], [0.024, 0.02, 0.018]),
        ...both(s => [cap([s * 0.03, 0.105, -0.055], [s * 0.04, 0.142, -0.05], 0.02, 0.005)]),
      ],
    ],
    cell: 0.029,
    fine: 0.017,
    far: 80,
    mark: (p, n, part) =>
      part === 'leg'
        ? +(p[1] < -0.13)
        : part === 'head'
          ? both(s => [near(p, [s * 0.022, 0.085, -0.108], 0.012)]).some(Boolean)
            ? 2
            : +(p[1] < 0.066 && p[2] < -0.07)
          : belly(p, n),
  },
  hen: hen(false),
  cock: hen(true),
  chick: {
    tall: 0.035,
    wide: 0.03,
    trunk: [egg([0, 0.062, 0], [0.033, 0.034, 0.042])],
    neck: [0, 0.08, -0.025],
    up: 0,
    down: 1.8,
    legs: [0.014, 0, 0],
    two: true,
    heads: [[egg([0, 0.02, -0.008], [0.022, 0.022, 0.023]), cap([0, 0.018, -0.028], [0, 0.015, -0.04], 0.006, 0.003)]], // prettier-ignore
    cell: 0.016,
    fine: 0.011,
    melt: 0.012,
    far: 40,
    mark: (p, n, part) => (part === 'leg' || (part === 'head' && p[2] < -0.028) ? 3 : 0),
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
  for (const [c, r, slot] of beads) {
    const b = new THREE.SphereGeometry(1, 12, 8).scale(...(r.length ? r : [r, r, r])),
      o = P.length / 3,
      p = b.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      P.push(p[i] + c[0], p[i + 1] + c[1], p[i + 2] + c[2]);
      F.push(0, 0, 90, 90);
      M.push(DYE + slot, slot === 3 ? 1 : 0, 0.4, 0); // the darkest are eyes and noses, and wet
    }
    N.push(...b.attributes.normal.array);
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
export class Bodies {
  constructor(stage, uniforms, coats, { many = 24, h }) {
    this.stage = stage;
    this.coats = coats;
    this.h = h; // how high the ground is
    this.at = { x: 0, y: 0, z: 0 };
    this.sets = {};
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
      { ...uniforms, uFolk: { value: l }, uMarks: uniforms.uFolk },
      { defines: { FOLKS: l.length, COATS: 1 } },
    );
    this.many = many;
    for (const k in coats) this.#make(k);
    this.m = new THREE.Matrix4();
    this.over = [new THREE.Matrix4(), new THREE.Matrix4().makeRotationZ(Math.PI)];
    this.b = new THREE.Matrix4();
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
  #make(kind) {
    const K = KINDS[kind],
      { tall: h, thick = 0.085 } = K,
      geo = (parts, cell, part) =>
        all(
          skin({
            parts,
            cell,
            melt: Math.min(K.melt ?? 0.09, cell * 1.8),
            most: cell * 0.36,
            mark: (p, n) => ({ mat: DYE + K.mark(p, n, part), u: p[2] + p[0] * 0.7, v: p[1] }),
            seed: 0.4,
          }),
        ).geometry,
      set = (g, n) => {
        const m = new THREE.InstancedMesh(g, this.mat, n),
          a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        g.setAttribute('aCoat', a);
        m.count = 0;
        m.visible = false;
        m.frustumCulled = false;
        m.renderOrder = 1;
        this.stage.put(m, this.at);
        return m;
      },
      foot = g => hair(K.claws ? beaded(g, K.claws) : g, 'leg'),
      hair = (g, part) => (K.fur?.[part] ? furred(g, K.fur[part]) : g),
      fine = i => (Array.isArray(K.fine) ? K.fine[i] : (K.fine ?? 0.032)),
      n = typeof this.many === 'object' ? (this.many[kind] ?? 24) : this.many;
    this.sets[kind] = {
      K,
      n,
      body: set(hair(geo(K.trunk, K.cell ?? 0.055, 'trunk'), 'trunk'), n),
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
        const g = geo(p, fine(i), 'head');
        return set(hair(K.beads ? beaded(g, K.beads[i]) : g, 'head'), K.many?.[i] ?? n);
      }),
      jaw: K.jaw ? set(beaded(geo(K.jaw.parts, fine(0) * 0.6, 'jaw'), K.jaw.beads), n) : null,
      tail: K.tail ? set(geo(K.tail.parts, fine(0) * 1.3, 'tail'), n) : null,
      near: K.wings ? set(blade(K.wings.near, K.wings.bars), n * 2) : null,
      tip: K.wings ? set(blade(K.wings.tip, K.wings.bars), n * 2) : null,
    };
  }
  // Each: head: which of its heads; low 0..1: how far the head is down; bank: leaning into a turn; fall 0..1: dead on its side; lie 0..1: resting;
  // coat; pied 0..1: how much of its back has the second colour; mark: a colour of the peoples (homes.js, DYES) painted on it, and -1 for none;
  // look: the head turned aside; hop: off the ground; tip: standing up about its hips, legs hanging down and the head level (or, with climb, up
  // something steep, legs and all, and swing: which way up that it goes); tail 0..1: how high it is, or how far to one side, as an angle;
  // flat: how high it is of what it should be, for what is seen through the surface of water; jaw 0..1: how far open; reach: [how far forward the right foreleg is raised, how far across, how much of that there is 0..1, -1 for the left one];
  // wings: beat: where in the stroke, flap: how far they go, rise: how high they are held, fold 0..1: laid back along the body.
  draw(list) {
    const { at, m, b: B, w: W, q, q2, e, p, s, h } = this,
      now = performance.now();
    at.x = Math.round(this.stage.eye.x);
    at.y = Math.round(this.stage.eye.y);
    at.z = Math.round(this.stage.eye.z);
    for (const k in this.sets) for (const M of this.#meshes(k)) M.count = 0;
    for (const o of list) {
      const S = this.sets[o.kind],
        { K } = S;
      if (S.body.count >= S.n) continue;
      const head = S.heads[o.head ?? 0] && S.heads[o.head ?? 0].count < (K.many?.[o.head ?? 0] ?? S.n) ? S.heads[o.head ?? 0] : S.heads[0], // prettier-ignore
        i = S.body.count++,
        run = K.two ? 0 : Math.min(1, Math.max(0, (o.v / (K.tall < 0.6 ? 0.6 : 1) - 2.6) / 3)),
        t = o.step,
        g = Math.max(0.05, 0.6 * Math.min(1, K.tall)),
        tip = o.tip ?? 0,
        sl = K.tall < 0.05 || o.climb || K.wings ? 0 : Math.atan2(h(o.x - Math.sin(o.yaw) * g, o.z - Math.cos(o.yaw) * g) - h(o.x + Math.sin(o.yaw) * g, o.z + Math.cos(o.yaw) * g), 2 * g), // prettier-ignore
        hop = run * Math.max(0, Math.sin(t)) * 0.32 * K.tall + (o.hop ?? 0),
        lie = o.lie ?? 0;
      if (o.fall)
        B.compose(
          p.set(
            o.x - at.x,
            o.y - at.y + K.wide * o.size * Math.abs(o.fall) * 0.9 - lie * K.tall * 0.78 * o.size,
            o.z - at.z,
          ),
          q.setFromEuler(e.set(sl, o.yaw + (o.wag ?? 0), 1.5 * o.fall)),
          s.setScalar(o.size),
        );
      else
        B.compose(
          p.set(o.x - at.x, o.y - at.y + hop - lie * K.tall * 0.78 * o.size, o.z - at.z),
          q.setFromEuler(e.set(sl * 0.9 + run * 0.16 * Math.cos(t), o.yaw + (o.wag ?? 0), o.bank ?? 0)),
          s.setScalar(o.size),
        );
      if (o.flat) B.scale(this.v.set(1, o.flat, 1));
      if (tip) {
        const [y, z] = o.climb ? [0, 0] : (K.hip ?? [0, 0]);
        B.multiply(W.makeTranslation(0, y, z));
        B.multiply(W.makeRotationFromEuler(e.set(tip, 0, 0)));
        if (o.climb) B.multiply(W.makeRotationFromEuler(e.set(0, o.swing ?? 0, 0)));
        B.multiply(W.makeTranslation(0, -y, -z));
      }
      const level = o.climb ? 0 : tip,
        coat = [this.first[o.kind] + (o.coat ?? 0) * this.slots(o.kind), o.pied ?? 0, (o.mark ?? -1) + 1, o.seed ?? 0], // prettier-ignore
        put = (M, j) => {
          M.setMatrixAt(j, m);
          M.geometry.attributes.aCoat.setXYZW(j, coat[0], coat[1], M === S.body ? coat[2] : 0, coat[3]);
        };
      m.copy(B);
      put(S.body, i);
      if (head) {
        const nod =
          K.up +
          (K.down - K.up) * o.low +
          (o.low > 0.6
            ? (K.two ? 0.25 : 0.05) * Math.sin(t * 0.6 + now / (K.two ? 90 : 260) + (o.seed ?? 0) * 9)
            : 0) + // prettier-ignore
          run * 0.35 +
          (K.two && o.v > 0.05 ? 0.14 * Math.sin(t * 2) : 0);
        q.setFromEuler(e.set(-nod, (o.look ?? 0) + (o.jaw > 0.6 ? 0.03 * Math.sin(now / 34) : 0), 0)); // it shakes with a roar
        if (level) q.premultiply(q2.setFromEuler(e.set(-level, 0, 0)));
        m.compose(p.set(...K.neck), q, s.setScalar(1));
        m.premultiply(B);
        put(head, head.count++);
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
        m.compose(p.set(...K.tail.at), q, s.setScalar(1)); // prettier-ignore
        m.premultiply(B);
        put(S.tail, S.tail.count++);
      }
      if (S.near) {
        const fold = o.fold ?? 0,
          flap = (o.flap ?? 0) * (1 - fold),
          up = (o.rise ?? 0) * (1 - fold) + flap * Math.sin(o.beat ?? 0) - 0.95 * fold,
          up2 = flap * 0.7 * Math.sin((o.beat ?? 0) - 1.1) - 0.1 * (1 - fold),
          [x, y, z] = K.wings.at;
        for (const c of [1, -1]) {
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
        if (!M.visible) continue;
        M.instanceMatrix.needsUpdate = true;
        M.geometry.attributes.aCoat.needsUpdate = true;
      }
  }
  #meshes(k) {
    const S = this.sets[k];
    return [S.body, S.leg, S.jaw, S.tail, S.near, S.tip, ...S.heads].filter(Boolean);
  }
}
