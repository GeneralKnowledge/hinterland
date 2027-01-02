// Weapons nobody is using: the sword in its scabbard at the left hip, a mace through a ring of the belt, the shield on the back by its strap, a bow over the
// shoulder with the arm between wood and string, arrows at the hip. And how they get from there into the hands and back, never through a body or an arm:
//   sword    the right hand goes across to the hilt, the left holds the scabbard; the blade stays in line with the scabbard's mouth until its point is out,
//            and from there goes round in one sweep, without a stop, to where the fighting stance has it
//   mace     taken close under its head, lifted out of its ring, and let slip through the hand until that is at the end of the handle
//   shield   comes first: the right hand reaches over the left shoulder, takes it by the rim and brings it round in front, where the left arm goes into its
//            straps. Only then does the right hand let go, and draw. It is always on the back, in a hand or on the arm. Who has a spear in the right hand
//            fetches it with the left
//   bow      slides down the arm it hangs on, into that hand
// Whoever draws people says for each whether they are at ease: `calm: true` in the crowd's list. What they own is `gear` and `wear` as ever.
// The same sums serve any figure: a new weapon is an entry in PLACES. Everything here is [x, y, z] of a body 1.8 m tall that faces -z, its right hand at +x.
import { TO } from './rites.js';
import { PART, JOINT } from './moves.js';
import { WOOD, IRON } from './stuff.js';
import { stick, rag } from './goods.js';
import { add, sub, mix, unit, cross, dot, arm } from './grips.js';
import { hash } from './random.js';

const { min, max, sin, cos, hypot, PI } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  L = rag(8, { seed: 0.2 }), // as dark as leather
  smooth = (a, b, u) => ((u = max(0, min(1, (u - a) / (b - a)))), u * u * (3 - 2 * u));
const SWORD = 4,
  MACE = 5,
  BOW = 7;
// A disc with its face towards -x, for shields.
const disc = (b, x0, x1, r0, r1, o, n = 14) => {
  const at = (x, r, i) => [x, cos((i / n) * 2 * PI) * r, sin((i / n) * 2 * PI) * r];
  if (b.round) return void b.round([x0, 0, 0], [x1, 0, 0], r0, r1, { ...o, seed: 0.4 }, n);
  for (let i = 0; i < n / 2; i++)
    b.hex([at(x0, r0, i), at(x0, r0, i + 1), at(x0, r0, i + 1 + n / 2), at(x0, r0, i + n / 2), at(x1, r1, i), at(x1, r1, i + 1), at(x1, r1, i + 1 + n / 2), at(x1, r1, i + n / 2)], o); // prettier-ignore
};
const board = build => ({ build, grips: [{ at: [0.05, 0, 0], r: 0.02 }], end: [0, 0, 0] }),
  boards = b => b.boards ?? (b.dye === undefined ? { ...w, seed: 0.4 } : rag(b.dye, { seed: 0.4 }));
// The hand is at 0 and the point towards +y, an edge towards +z and one towards -z.
export const THINGS = {
  sword: {
    build(b) {
      stick(b, [0, -0.105, 0], [0, 0.04, 0], 0.015, { ...w, seed: 0.1 });
      stick(b, [0, -0.13, 0], [0, -0.1, 0], 0.022, I);
      b.block(0, 0.036, 0, 0.034, 0.02, 0.18, I);
      b.hex([[-0.006, 0.055, -0.027], [0.006, 0.055, -0.027], [0.006, 0.055, 0.027], [-0.006, 0.055, 0.027], [-0.002, 0.93, -0.004], [0.002, 0.93, -0.004], [0.002, 0.93, 0.004], [-0.002, 0.93, 0.004]], I); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.0155 }],
    end: [0, 0.93, 0],
  },
  // its mouth at 0
  scabbard: {
    build(b) {
      b.hex([[-0.014, 0, -0.036], [0.014, 0, -0.036], [0.014, 0, 0.036], [-0.014, 0, 0.036], [-0.009, 0.87, -0.016], [0.009, 0.87, -0.016], [0.009, 0.87, 0.016], [-0.009, 0.87, 0.016]], { ...w, seed: 0.15 }); // prettier-ignore
      b.block(0, 0, 0, 0.034, 0.05, 0.08, I);
      b.block(0, 0.82, 0, 0.024, 0.07, 0.042, I);
      // what the straps are sewn to
      b.block(0, 0.055, 0, 0.031, 0.028, 0.074, L);
      b.block(0, 0.215, 0, 0.029, 0.028, 0.068, L);
    },
    grips: [{ at: [0, 0.07, 0], r: 0.02 }],
    end: [0, 0.88, 0],
  },
  // from the belt to the scabbard: a metre long here, and stretched from one to the other
  hangstrap: {
    build(b) {
      b.block(0, 0, 0, 0.007, 1, 0.026, L);
    },
    grips: [{ at: [0, 0, 0], r: 0.02 }],
    end: [0, 1, 0],
  },
  // the blade in its leather, only the handle to be seen
  dirk: {
    build(b) {
      stick(b, [0, -0.075, 0], [0, 0.045, 0], 0.013, { ...w, seed: 0.1 });
      stick(b, [0, -0.09, 0], [0, -0.072, 0], 0.019, I);
      b.block(0, 0.045, 0, 0.022, 0.016, 0.075, I);
      b.hex([[-0.011, 0.062, -0.024], [0.011, 0.062, -0.024], [0.011, 0.062, 0.024], [-0.011, 0.062, 0.024], [-0.006, 0.31, -0.008], [0.006, 0.31, -0.008], [0.006, 0.31, 0.008], [-0.006, 0.31, 0.008]], { ...w, seed: 0.15 }); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.0135 }],
    end: [0, 0.31, 0],
  },
  mace: {
    build(b) {
      stick(b, [0, -0.12, 0], [0, 0.5, 0], 0.0155, w);
      stick(b, [0, 0.46, 0], [0, 0.7, 0], 0.026, I);
      for (let i = 0; i < 3; i++) b.block(0, 0.53, 0, 0.014, 0.13, 0.13, { ...I, yaw: (i * PI) / 3 });
    },
    grips: [{ at: [0, 0, 0], r: 0.016, free: [-0.05, 0.44] }],
    end: [0, 0.7, 0],
  },
  // the middle of its boards at 0, its face towards -x; the arm lies behind it
  roundshield: board(b => {
    disc(b, 0.02, -0.028, 0.305, 0.17, boards(b));
    for (let i = 0; i < 14; i++) {
      const at = k => [-0.002, cos((k / 14) * 2 * PI) * 0.308, sin((k / 14) * 2 * PI) * 0.308];
      stick(b, at(i), at(i + 1.05), 0.014, { ...I, seed: 0.2 });
    }
    disc(b, -0.024, -0.072, 0.075, 0.03, I, 8);
  }),
  // the same, its top towards -z
  tallshield: board(b => {
    const bow = v => 0.9 * v * v,
      N = 6;
    for (let i = 0; i < N; i++) {
      const [u, v] = [-0.33 + (0.66 * i) / N, -0.33 + (0.66 * (i + 1)) / N],
          slab = (z0, z1, out, o) =>
            b.hex([[bow(u) - out, u, z0], [bow(v) - out, v, z0], [bow(v) - out, v, z1], [bow(u) - out, u, z1], [bow(u) + 0.005, u, z0], [bow(v) + 0.005, v, z0], [bow(v) + 0.005, v, z1], [bow(u) + 0.005, u, z1]], o); // prettier-ignore
      slab(-0.36, 0.76, 0.03, boards(b));
      slab(-0.366, -0.34, 0.034, I);
      slab(0.74, 0.766, 0.034, I);
    }
    if (!b.boards) disc(b, -0.03, -0.085, 0.09, 0.035, I, 8);
  }),
};
// The signs of sworn brothers as 22 rows of 22 squares, five letters a row: what CREST in glsl-folk.js draws, in the same order, for a shield that hangs on a back.
const SIGNS = [
  '0000000000005xc01czk02pz405fy80avwg0avwg0avwg0m4g00m4g00m4g00mark0b2800b5ds0b7rc05m9c02t4001eio005xc0000000000',
  '00000002dc002dc002dc04a4004x2o023xc00cg000p6o00p6o16u8u16u8u00p6o00p6o00cg0023xc04x2o04a40002dc002dc002dc00000',
  '000000000000000006bs01d180gum40luxs0jon40000001d1802sfw0luxs0l41s0000000m5802sfw0mar80l41s05mgw000000000000000',
  '0000000000000000068000p9c01bsg02gl40252w0534s04dxo04css0523004xcc02gss0e1lo01ee005y6002t800248000p6o0000000000',
  '000000000000cg000cg000p6o00p6o01eio02t4005m9c05m9c05m9c05m9c02pk0002dc002dc002dc002dc002dc005xc00p6o018lc00000',
  '0000000000000000mh300mh300mh3002go002go002go002go002go002go002go002go002go002go002go002go002go002go00000000000',
  '000000000000000000sg002dc005j400buo00ohs00ow000p3401egw01eio01dr401ddc01ddc00o2o00mhs00mgw00cg0000000000000000',
  '0000000000005xc00p6o02t4005ipc04zg009we009we00jqcc0mh300mh300jqcc09we009we004zg005ipc02t4000p6o005xc0000000000',
  '00000000000000000pc00122o02go002n6o02t4002t40029uo02j1c02t4002t4001eio01eio00p6o00cg000cg0005xc002dc0000000000',
  '0000002t5c02zo002zo01121i0ada005gc0018lc00j9c00a2o00a2o005xc005xc005xc005xc002dc002dc002dc00000000000000000000',
  '0000000000000000000000mtc00p6o00mtc0a0jc09u0o09u0o00cg000p6o01eio02t4002t4001eio01eio00p6o005xc000000000000000',
  '0000000000000000000000000002rk01bcw0b8jc18y6618y6612mk6005xc005xc005xc00cg000cg000cg000cg000cg000cg00000000000',
  '00000000000000000cg001eio01eio02t4002t40026ao01gyo026ao02t4001c5c01c5c00p6o00p6o00lmo00lmo00lmo00lmo0000000000',
];
const N = 22,
  SIDE = 0.53;
// The squares of the sign of a faith, as strips across: [from, to, height], all 0 to 1 from the lower left, and the dye it is painted in.
export function signOf(to) {
  const s = Math.max(0, Object.keys(TO).indexOf(to)),
    l = [];
  for (let j = 0; j < N; j++) {
    const row = parseInt(SIGNS[s].slice(j * 5, j * 5 + 5), 36);
    for (let i = 0; i < N; i++) {
      if (!((row >> (N - 1 - i)) & 1)) continue;
      const from = i;
      while (i < N && (row >> (N - 1 - i)) & 1) i++;
      l.push([from / N, i / N, j / N]);
    }
  }
  return { strips: l, one: 1 / N, dye: Object.values(TO)[s].dye };
}
// s: which of them, in which dye; on: that of the boards
SIGNS.forEach((rows, s) => {
  for (const [name, on] of [
    ['sworn', rag(5, { seed: 0.4 })],
    ['squire', { ...w, seed: 0.4 }],
  ])
    // prettier-ignore
    THINGS[name + s] = {
      ...THINGS.tallshield,
      build(b) {
        THINGS.tallshield.build(Object.assign(b, { boards: on }));
        const o = rag(name === 'sworn' ? TO[Object.keys(TO)[s]].dye : 5, { seed: 0.2 }),
          bow = v => 0.9 * v * v - 0.0335;
        for (let j = 0; j < N; j++) {
          const row = parseInt(rows.slice(j * 5, j * 5 + 5), 36),
            z = 0.2 + (j / N - 0.5) * SIDE,
            y = z + SIDE / N;
          for (let i = 0; i < N; ) {
            if (!((row >> (N - 1 - i)) & 1)) {
              i++;
              continue;
            }
            const from = i;
            while (i < N && (row >> (N - 1 - i)) & 1 && i - from < 7) i++;
            const u = (from / N - 0.5) * SIDE,
              v = (i / N - 0.5) * SIDE;
            b.hex([[bow(u), u, z], [bow(v), v, z], [bow(v), v, y], [bow(u), u, y], [bow(u) + 0.006, u, z], [bow(v) + 0.006, v, z], [bow(v) + 0.006, v, y], [bow(u) + 0.006, u, y]], o); // prettier-ignore
          }
        }
      },
    };
});
// painted for each people
for (const n of ['roundshield', 'tallshield']) {
  const { build, ...rest } = THINGS[n];
  for (let i = 0; i < 24; i++) THINGS[n + i] = { ...rest, build: b => ((b.dye = i), build(b)) };
}
// Where each hangs, on the hips: the middle of the fist that will hold it, and which way it points. ready: the same as the hand takes it, when the left hand has
// tipped it forward or the hip has. hold: how far up the handle the hand takes it. free: how much of it has to come out before it may turn.
export const PLACES = {
  [SWORD]: {
    thing: 'sword',
    in: 'scabbard',
    mouth: 0.055,
    at: [-0.228, 1.0, -0.095],
    way: [-0.1, -0.78, 0.62],
    ready: { at: [-0.17, 1.03, -0.22], way: [-0.22, -0.62, 0.75] },
    slung: { at: [-0.228, 1.0, -0.105], way: [-0.15, -0.95, 0.2] }, // with a tall shield on the back
    hold: 0,
    free: 0.93,
    out: [0.33, 1.78, -0.42], // where the hand is when the point leaves
  },
  [MACE]: {
    thing: 'mace',
    mouth: 0.4,
    at: [-0.225, 0.68, -0.12],
    way: [0.04, 0.99, -0.13],
    ready: { at: [-0.21, 0.68, -0.2], way: [0.1, 0.96, -0.26] },
    hold: 0.4,
    free: 0.54,
    out: [-0.02, 1.62, -0.42],
    up: true,
  },
  // an axe through the belt, by its head
  axe: {
    thing: 'axe',
    mouth: 0.4,
    at: [-0.225, 0.47, -0.13],
    way: [0.04, 0.99, -0.13],
    ready: { at: [-0.21, 0.5, -0.21], way: [0.1, 0.96, -0.26] },
    hold: 0.4,
    free: 0.54,
    out: [-0.02, 1.62, -0.42],
    up: true,
  },
  // a short blade at the right hip comes straight up with the hand of that side
  dagger: {
    thing: 'dagger',
    in: 'scabbard',
    mouth: 0.055,
    at: [0.215, 1.05, -0.07],
    way: [0.05, -0.93, 0.25],
    ready: { at: [0.21, 1.07, -0.09], way: [0.05, -0.93, 0.3] },
    hold: 0,
    free: 0.32,
    out: [0.27, 1.36, -0.24],
    alone: true,
  },
};
// A second, short blade, for those who have one: at the right hip, across the back of the belt, on the chest with its handle down, in the boot. The one on the
// chest and the one across the belt are for the other hand; whatever sits below the hip comes out with the hand of its own side.
const DIRKS = [
  { part: PART.hips, at: [0.205, 1.06, -0.05], way: [0.06, -0.9, 0.3] },
  { part: PART.hips, at: [0.12, 1.06, 0.155], way: [-0.95, -0.12, 0.1] },
  { part: PART.chest, at: [0.07, 1.2, -0.165], way: [-0.25, 0.95, 0.08] },
  { part: PART.shinR, at: [0.165, 0.46, -0.02], way: [-0.06, -1, 0.02] },
];
// The two straps a scabbard hangs by: where on the belt, and how far below its mouth they meet it.
const STRAPS = [
  [[-0.118, 1.005, -0.135], 0.07],
  [[-0.172, 1.005, 0.02], 0.23],
];
const TALL = 8388608; // WEAR.tall of crowd.js
const HIPS = JOINT[0],
  FRONT = [0.35, 0.4, -0.85],
  TAKES = 1.05, // seconds for a weapon, and
  ROUND = 1.4, // for a shield
  BACK = 1.4; // putting them away takes that much longer
// The way of a shield from the back to the arm, as the chest has it: where the hand is that has it by the rim, where it faces and where its top is.
const RIM = [0.17, 0.25], // from its middle to that hand: aside, and towards its top
  WAY = [
    { at: [-0.17, 1.54, 0.235], out: [0, 0, 1], top: [0, 1, 0] },
    { at: [-0.31, 1.64, 0.02], out: [-0.6, 0.5, 0.62], top: [-0.1, 0.72, -0.68] },
    { at: [-0.24, 1.42, -0.36], out: [-0.85, 0.2, -0.3], top: [0.25, 0.85, -0.45] },
    { at: [-0.09, 1.44, -0.47], out: [-0.62, 0, -0.78], top: [0, 1, 0] },
  ],
  // from there on the arm has it
  TAKEN = 0.66;
const spline = (l, u) => {
  const n = l.length - 1,
    i = min(n - 1, Math.floor(u * n)),
    f = u * n - i,
    q = j => l[max(0, min(n, j))],
    [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
  return a.map((v, k) => b[k] + 0.5 * f * (c[k] - v + f * (2 * v - 5 * b[k] + 4 * c[k] - d[k] + f * (3 * (b[k] - c[k]) + d[k] - v)))); // prettier-ignore
};
// Where it is at u, 0 on the back to 1 at the arm: { hand, at, out, top, aside }.
const along = u => {
  const out = unit(spline(WAY.map(q => q.out), u)), // prettier-ignore
    t = spline(WAY.map(q => q.top), u), // prettier-ignore
    top = unit(add(t, out, -dot(t, out))),
    aside = cross(out, top),
    hand = spline(WAY.map(q => q.at), u); // prettier-ignore
  return { hand, out, top, aside, at: add(add(hand, aside, -RIM[0]), top, -RIM[1]) };
};
// One direction after another by the shortest way, at an even pace
const veer = (a, b, u) => {
  const c = max(-1, min(1, dot(a, b))),
    g = Math.acos(c);
  return g < 0.01 ? b : unit(add(a.map(v => v * sin((1 - u) * g)), b, sin(u * g))); // prettier-ignore
};
// +y along way, +x as near to face as it can: what lies flat has its thin side there
const frame = (way, face) => {
  const Y = unit(way),
    X = unit(add(face, Y, -dot(face, Y)));
  return { X, Y, Z: cross(X, Y) };
};
// half-way between two ways a thing may lie
export const between = (A, B, u) => {
  const Y = unit(mix(A.Y, B.Y, u)),
    x = mix(A.X, B.X, u),
    X = unit(add(x, Y, -dot(x, Y)));
  return { at: mix(A.at, B.at, u), X, Y, Z: cross(X, Y) };
};
export class Worn {
  constructor(id) {
    this.id = id;
    this.list = [];
    this.shut = [false, false];
    this.arms = [null, null];
    this.t = this.s = null; // how far weapon and shield are out: 0 worn, 1 in the hand
  }
  // on: whether the left hand may lie on the hilt of a sword that hangs at their side.
  rests(dt, on) {
    this.lies = (this.lies ?? +on) + ((on ? 1 : 0) - (this.lies ?? +on)) * (1 - Math.exp(-dt * 5));
  }
  // How far it is for somebody who is calm or not; calm 'blade': only the weapon is worn, the shield is on the arm. hurry: a blow falls or comes, there is no time for
  // grace; 2: none at all. Returns whether anything is still worn.
  step(dt, { gear, board, calm, hurry, busy = false }) {
    const w = PLACES[gear] || gear === BOW,
      to = calm ? 0 : 1,
      arm = calm && calm !== 'blade' ? 0 : 1,
      go = (v, takes, on, to) => {
        if (v === null) return to;
        const d = (dt / takes) * (hurry ? (hurry === 2 ? 4.2 : 3) : 1);
        return !on ? v : to ? min(1, v + d) : max(0, v - d / BACK);
      };
    // another weapon altogether; whoever had none a moment ago and needs one now draws it
    if (gear !== this.gear) this.t = this.gear === -1 && !calm ? 0 : null;
    if (board !== this.board) this.s = this.board === 0 && arm ? 0 : null;
    this.gear = gear;
    this.board = board;
    // the shield is on the arm before the hand goes to the sword, and goes back after it
    const was = this.t;
    this.t = w ? go(this.t, TAKES, !to || !board || this.s === null || this.s > TAKEN + 0.04, to) : 1;
    this.s = board ? go(this.s, ROUND, arm || !w || was === 0, arm) : 1;
    this.left = busy || (!w && gear >= 0);
    return this.t < 1 || this.s < 1;
  }
  // Where it hangs. A tall shield on the back leaves no room behind them: then it hangs straighter down.
  #hangs(P) {
    const k = P.slung && this.board === TALL && this.s < 1 ? 1 - smooth(0, 0.3, this.s) : 0;
    return k ? { at: mix(P.at, P.slung.at, k), way: unit(mix(P.way, P.slung.way, k)) } : P;
  }
  // Bends the arms of somebody in the crowd. a: their pose; the rest is what atwork.js knows of arms.
  bend(M, a, { BODY, shoulder, rot, turn }) {
    this.pose({
      by: [a[0], a[1], a[2]],
      on: (part, p) => add(add(JOINT[0], [a[0], a[1], a[2]]), rot(a, part, sub(p, HIPS))),
      turned: v => rot(a, PART.hips, v),
      shoulder: i => shoulder(a, i),
      BODY,
      put: (i, g, k) => turn(M, a, i, g, k),
    });
  }
  // The same for any figure. by: how far its hips are from where they are at rest; on(part, p), turned(v): where a point, or a direction, of its hips is; put(i, g, k):
  // brings arm i there, by k, as arm() in grips.js gave it.
  pose({ by, on, turned, shoulder, BODY, put: bring }) {
    if (this.t === 1 && this.s === 1) return void (this.T = this.shut[0] = this.shut[1] = null);
    const d = turned,
      { t, s, gear } = this,
      P = PLACES[gear],
      put = (i, g, k) => {
        this.arms[i] = arm(shoulder(i), i ? 1 : -1, g, BODY, this.arms[i]);
        if (k > 0.001) bring(i, this.arms[i], k);
      };
    this.shut = [false, false];
    this.T = null;
    if (P && t < 1) {
      const H = this.#hangs(P),
        tip = smooth(0.03, 0.26, t) * (1 - smooth(0.66, 0.95, t)),
        at0 = on(PART.hips, mix(H.at, P.ready.at, tip)),
        way0 = unit(d(mix(H.way, P.ready.way, tip))),
        mouth = add(at0, way0, P.mouth),
        // one long pull: out of the scabbard by the middle of it, and round to the front in the same breath
        go = 2 * smooth(0.24, 1, t),
        pull = min(1, go),
        swing = max(0, go - 1),
        grip = add(at0, way0, P.hold), // where the fist takes it
        // up along itself at first, then out to where the arm can take it
        q = add(P.out, by),
        end = add(P.front ?? [0.34, 1.08, -0.42], by),
        over = add(add(q, sub(q, grip), 0.2), d([0.16, 0, -0.26])), // it does not turn a corner there
        fist = swing > 0
          ? mix(mix(q, over, swing), mix(over, end, swing), swing)
          : add(mix(grip, q, pull), d([0.02, 0, -0.1]), sin(pull * PI) * (1 - pull * 0.5)); // prettier-ignore
      // in line with what it comes out of; which then turns with it
      let way = way0;
      if (pull > 0) {
        const line = P.up ? unit(mix(way0, [0.1, 1, -0.35], pull)) : unit(sub(mouth, swing > 0 ? q : fist));
        way = unit(mix(way0, line, min(1, pull * 4)));
        if (swing > 0) way = veer(way, unit(FRONT), smooth(-0.04, 1, swing));
      }
      this.sheath = {
        at: mouth,
        ...frame(
          P.up || pull >= 1 || pull === 0 ? way0 : unit(mix(way, way0, smooth(0.62, 0.8, t))),
          d([1, 0, 0.2]),
        ),
      };
      const lies = gear === SWORD ? (this.lies ?? 0) * (1 - smooth(0, 0.06, t)) : 0;
      if (lies > 0.01) {
        put(0, { at: add(at0, way0, -0.045), way: way0, r: 0.017, pole: [-0.9, -0.2, 0.6], either: true }, lies); // prettier-ignore
        this.shut[0] = lies > 0.5;
      }
      const hold = P.hold * (1 - swing),
        T = { ...frame(way, d([1, 0, 0.2])) };
      T.at = add(fist, way, -hold);
      this.T = { ...T, swing, out: pull };
      this.hold = hold;
      const reach = smooth(0.02, 0.24, t) * (1 - smooth(0.78, 1, t));
      if (reach > 0) {
        // the hand is round it in line with it, until it leads it
        put(1, { at: fist, way, r: 0.016, pole: mix([0.5, -0.5, -0.7], [0.9, -0.5, 0.1], pull) }, reach);
        this.shut[1] = t > 0.2;
        // the left hand on the scabbard's mouth, unless the shield is on it
        const hand = tip * (P.up || P.alone || this.board ? 0 : 1);
        if (hand > 0)
          put(
            0,
            { at: add(mouth, this.sheath.Y, 0.08), way: this.sheath.Y.map(v => -v), r: 0.022, either: true },
            hand,
          );
        if (hand > 0.5) this.shut[0] = true;
      }
    }
    // the shield arm out of the way of the blade
    if (this.board && P && t > 0 && t < 1) {
      const k = smooth(0.02, 0.2, t) * (1 - smooth(0.6, 0.95, t));
      put(
        0,
        { at: on(PART.chest, [-0.34, 1.17, -0.36]), way: [0.2, 1, 0.1], r: 0.018, pole: [-1, -0.5, 0.2] },
        k,
      );
    }
    if (this.board && s < 1 && s > 0) {
      const by1 = this.left ? 0 : 1,
        C = v => sub(on(PART.chest, v), on(PART.chest, [0, 0, 0])),
        { hand, out, top, aside } = along(smooth(0.2, TAKEN, s)),
        spoke = unit(add(add([0, 0, 0], aside, RIM[0]), top, RIM[1])),
        takes = smooth(0.02, 0.2, s) * (1 - smooth(TAKEN + 0.05, 0.88, s));
      // over the shoulder the elbow is in front of the chin
      const pole = mix([by1 ? 0.2 : -1, 0.35, -1], by1 ? [0.8, -0.7, -0.1] : [-1, -0.6, 0], smooth(0.45, 0.7, s)); // prettier-ignore
      // the arm that goes into the straps
      const arms = smooth(this.left ? TAKEN : 0.26, this.left ? 0.85 : 0.46, s) * (1 - smooth(0.82, 1, s)); // prettier-ignore
      if (takes > 0) {
        put(by1, { at: on(PART.chest, hand), way: C(cross(out, spoke)), r: 0.016, pole, either: true }, takes * (this.left ? 1 - smooth(TAKEN, 0.85, s) : 1)); // prettier-ignore
        this.shut[by1] = s > 0.18 && s < TAKEN + 0.1;
      }
      put(0, { at: on(PART.chest, add(add(add(hand, aside, 0.12 - RIM[0]), top, 0.02 - RIM[1]), out, -0.1)), way: [0.2, 1, 0], r: 0.018, pole: [-1, -0.7, 0.3] }, arms); // prettier-ignore
      if (s > TAKEN - 0.05) this.shut[0] = true;
    }
  }
  // Where the things are, once the pose is settled: moved(part, p) is where a point of the body at rest has got to. ends: where weapon and shield are when they
  // are out, and hands, left and right, for whoever holds them another way.
  things(moved, tall = false, dye = 0, ends = {}, sign = undefined) {
    const l = (this.list = []),
      fixed = (part, at, X, Y, Z) => {
        const o = moved(part, at),
          d = v => sub(moved(part, add(at, v)), o);
        return { at: o, X: d(X), Y: d(Y), Z: d(Z) };
      },
      { t, s, gear } = this,
      P = PLACES[gear];
    if (P) {
      const { T } = this;
      if (T) {
        P.in && l.push({ thing: P.in, T: this.sheath, open: 0 });
        const G = ends.grip ?? fixed(PART.grip, [0.23, 0.84, 0], [1, 0, 0], [0, 0, -1], [0, 1, 0]);
        let q = T;
        if (T.swing > 0) {
          const u = T.swing;
          q = between(T, G, smooth(0.3, 1, u));
          q.at = mix(T.at, add(G.at, q.Y, -this.hold), smooth(0, 0.4, u));
        }
        l.push({ thing: P.thing, T: q, open: 0 });
      } else if (P.in) {
        const H = this.#hangs(P),
          f = frame(H.way, [1, 0, 0.2]);
        l.push({ thing: P.in, T: fixed(PART.hips, add(H.at, unit(H.way), P.mouth), f.X, f.Y, f.Z), open: 0 });
      }
      // and what it hangs by goes with it
      if (P === PLACES[SWORD]) {
        const S = l.find(q => q.thing === P.in).T;
        for (const [belt, down] of STRAPS) {
          const from = moved(PART.hips, belt),
            Y = sub(add(add(S.at, S.Y, down), S.X, 0.012), from), // its side towards the body
            f = frame(Y, S.X);
          l.push({ thing: 'hangstrap', T: { at: from, X: f.X, Y, Z: f.Z }, open: 0 });
        }
      }
    }
    const q = hash(this.id, 72, 8) * 2 * DIRKS.length;
    if (P && !this.plain && q < DIRKS.length) {
      const { part, at, way } = DIRKS[Math.floor(q)],
        f = frame(way, part === PART.chest || way[0] < -0.5 ? [0, 0, 1] : [1, 0, 0]);
      // never across the sign of sworn brothers
      if (!sign || part !== PART.chest) l.push({ thing: 'dirk', T: fixed(part, at, f.X, f.Y, f.Z), open: 0 });
    }
    if (this.board && s < 1) {
      const w = along(smooth(0.2, TAKEN, s)),
        // a tall one stands off at the bottom, where the cloak is
        back = tall ? 1 - smooth(0, 0.25, s) : 0,
        top = unit(add(w.top, w.out, -0.24 * back)),
        out = unit(add(w.out, w.top, 0.24 * back)),
        at = tall ? add(add(w.at, w.top, -0.1), w.out, 0.045 * back) : w.at,
        // its face towards -x and its top towards -z
        A = fixed(
          PART.chest,
          at,
          out.map(v => -v),
          w.aside,
          top.map(v => -v),
        ),
        B = ends.arm ?? fixed(PART.foreL, [-0.3, 1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]),
        k = smooth(TAKEN - 0.04, 0.84, s);
      // it is where the hand really is, not where that ought to be
      const has = smooth(0.2, 0.3, s) * (1 - k);
      if (has > 0) {
        const fist = ends.hands?.[this.left ? 0 : 1] ?? moved(this.left ? PART.handL : PART.grip, [this.left ? -0.23 : 0.23, 0.84, 0]), // prettier-ignore
          rim = moved(PART.chest, w.hand);
        this.miss = hypot(...sub(fist, rim));
        A.at = add(A.at, sub(fist, rim), has);
      }
      const q = between({ at: A.at, X: A.X, Y: A.Z }, { at: B.at, X: B.X, Y: B.Z }, k); // prettier-ignore
      l.push({
        thing: sign ?? (tall ? 'tallshield' : 'roundshield') + (dye % 24),
        T: { at: q.at, X: q.X, Y: cross(q.Y, q.X), Z: q.Y },
        open: 0,
      });
    }
    return l;
  }
}
// Whether somebody with this number has their arrows at the hip and not on the back.
export const atHip = id => hash(id, 71, 8) < 0.72;
