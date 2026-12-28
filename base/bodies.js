// Bodies of animals, on four legs or two, drawn many at once: a trunk, a head on a neck, legs. What they do is for whoever moves them
// (beasts.js, farmyard.js); this only says how each kind is made and puts it where it is told, one draw call for each part of each kind.
import * as THREE from './vendor/three.module.min.js';
import { all, skin, capsule as cap, egg } from './forms.js';
import { homeV, homeF } from './glsl-folk.js';

const DYE = 10,
  SLOTS = 4; // colours each coat has: 0 back, 1 belly or second colour, 2 horn, muzzle or comb, 3 dark: eyes, hooves, bare skin
const near = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < r,
  both = f => [-1, 1].flatMap(f); // left and right

// tall: height at the hip. trunk: the body and tail. The head hangs from `neck`, and is raised (up) and lowered (down) by those angles; the legs
// hang from hip and shoulder: [how far apart, how far forward, how far back]. mark(p, n, part): which colour a point has.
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
export const KINDS = {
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

// coats: { deer: [[back, belly, horn, dark], ...], ... }, only for the kinds that are wanted. at most `many` of each are drawn.
// Then draw([{ kind, x, y, z, yaw, size, step, v, low, coat, ... }]) every frame, nearest first if there may be too many.
export class Bodies {
  constructor(stage, uniforms, coats, { many = 24, h }) {
    this.stage = stage;
    this.h = h; // how high the ground is
    this.at = { x: 0, y: 0, z: 0 };
    this.sets = {};
    const l = [];
    this.first = {};
    for (const k in coats) {
      this.first[k] = l.length / SLOTS;
      for (const c of coats[k]) for (let i = 0; i < SLOTS; i++) l.push(new THREE.Color(c[i] ?? c[0]));
    }
    this.marks = uniforms.uFolk;
    this.mat = stage.mat(
      homeV,
      homeF,
      { ...uniforms, uFolk: { value: l }, uMarks: uniforms.uFolk },
      { defines: { FOLKS: l.length, COATS: 1 } },
    );
    this.coats = coats;
    this.many = many;
    for (const k in coats) this.#make(k);
    this.m = new THREE.Matrix4();
    this.b = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3(1, 1, 1);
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
      fine = i => (Array.isArray(K.fine) ? K.fine[i] : (K.fine ?? 0.032)),
      n = typeof this.many === 'object' ? (this.many[kind] ?? 24) : this.many;
    this.sets[kind] = {
      K,
      n,
      body: set(geo(K.trunk, K.cell ?? 0.055, 'trunk'), n),
      leg: K.legs[0]
        ? set(
            geo(
              K.two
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
            n * (K.two ? 2 : 4),
          )
        : null,
      heads: K.heads.map((p, i) => set(geo(p, fine(i), 'head'), K.many?.[i] ?? n)),
    };
  }
  // Each: head: which of its heads; low 0..1: how far the head is down; bank: leaning into a turn; fall 0..1: dead on its side; lie 0..1: resting;
  // coat; pied 0..1: how much of its back has the second colour; mark: a colour of the peoples (homes.js, DYES) painted on it, and -1 for none;
  // look: the head turned aside; hop: off the ground.
  draw(list) {
    const { at, m, b: B, q, e, p, s, h } = this,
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
        sl = K.tall < 0.05 ? 0 : Math.atan2(h(o.x - Math.sin(o.yaw) * g, o.z - Math.cos(o.yaw) * g) - h(o.x + Math.sin(o.yaw) * g, o.z + Math.cos(o.yaw) * g), 2 * g), // prettier-ignore
        hop = run * Math.max(0, Math.sin(t)) * 0.32 * K.tall + (o.hop ?? 0),
        lie = o.lie ?? 0;
      if (o.fall)
        B.compose(
          p.set(o.x - at.x, o.y - at.y + K.wide * o.size * o.fall * 0.9, o.z - at.z),
          q.setFromEuler(e.set(sl, o.yaw, 1.5 * o.fall)),
          s.setScalar(o.size),
        );
      else
        B.compose(
          p.set(o.x - at.x, o.y - at.y + hop - lie * K.tall * 0.78 * o.size, o.z - at.z),
          q.setFromEuler(e.set(sl * 0.9 + run * 0.16 * Math.cos(t), o.yaw + (o.wag ?? 0), o.bank ?? 0)),
          s.setScalar(o.size),
        );
      const coat = [this.first[o.kind] * SLOTS + (o.coat ?? 0) * SLOTS, o.pied ?? 0, (o.mark ?? -1) + 1, o.seed ?? 0], // prettier-ignore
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
        m.compose(p.set(...K.neck), q.setFromEuler(e.set(-nod, o.look ?? 0, 0)), s.setScalar(1));
        m.premultiply(B);
        put(head, head.count++);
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
        m.compose(
          p.set(side * w, K.tall, front ? -f : r),
          q.setFromEuler(e.set((amp * Math.sin(t + ph)) * (1 - lie) + lie * (front ? 1.42 : 1.5), 0, 0)), // prettier-ignore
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
    return [S.body, S.leg, ...S.heads].filter(Boolean);
  }
}
