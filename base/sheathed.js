// Weapons nobody is using: the sword in its scabbard at the left hip, a mace through a ring of the belt, the shield on the back by its strap, a bow over the
// shoulder with the arm between wood and string, arrows at the hip. And how they get from there into the hands and back, never through a body or an arm:
//   sword    the right hand goes across to the hilt, the left holds the scabbard; the blade stays in line with the scabbard's mouth until its point is out,
//            and only then swings forward, in front of the body, to where the fighting stance has it
//   mace     taken close under its head, lifted out of its ring, and let slip through the hand until that is at the end of the handle
//   shield   goes round the left side on its strap, under the arm that is lifted over it, and the arm comes down behind it
//   bow      slides down the arm it hangs on, into that hand
// Whoever draws people says for each whether they are at ease: `calm: true` in the crowd's list. What they own is `gear` and `wear` as ever.
// The same sums serve any figure: a new weapon is an entry in PLACES. Everything here is [x, y, z] of a body 1.8 m tall that faces -z, its right hand at +x.
import { PART, JOINT } from './moves.js';
import { WOOD, IRON } from './stuff.js';
import { stick, rag } from './goods.js';
import { add, sub, mix, unit, cross, dot, arm } from './grips.js';
import { hash } from './random.js';

const { min, max, sin, cos, hypot, PI } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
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
  boards = b => (b.dye === undefined ? { ...w, seed: 0.4 } : rag(b.dye, { seed: 0.4 }));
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
    },
    grips: [{ at: [0, 0.07, 0], r: 0.02 }],
    end: [0, 0.88, 0],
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
    disc(b, -0.03, -0.085, 0.09, 0.035, I, 8);
  }),
};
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
    at: [-0.235, 1.05, -0.075],
    way: [-0.1, -0.78, 0.62],
    ready: { at: [-0.17, 1.03, -0.22], way: [-0.22, -0.62, 0.75] },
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
const HIPS = JOINT[0],
  FRONT = [0.25, 0.25, -1],
  TAKES = 0.85, // seconds for a weapon, and
  ROUND = 0.95, // for a shield
  BACK = 1.7; // putting them away takes that much longer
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
  // How far it is for somebody who is calm or not. hurry: a blow falls or comes, there is no time for grace. Returns whether anything is still worn.
  step(dt, { gear, board, calm, hurry }) {
    const w = PLACES[gear] || gear === BOW,
      to = calm ? 0 : 1,
      go = (v, takes, on) => {
        if (v === null) return to;
        const d = (dt / takes) * (hurry ? 3 : 1);
        return !on ? v : to ? min(1, v + d) : max(0, v - d / BACK);
      };
    // another weapon altogether; whoever had none a moment ago and needs one now draws it
    if (gear !== this.gear) this.t = this.gear === -1 && !calm ? 0 : null;
    if (board !== this.board) this.s = this.board === 0 && !calm ? 0 : null;
    this.gear = gear;
    this.board = board;
    this.t = w ? go(this.t, TAKES, true) : 1;
    // the shield comes when the sword is half out; it goes away first
    this.s = board ? go(this.s, ROUND, !to || this.t > 0.55 || this.t === 1) : 1;
    return this.t < 1 || this.s < 1;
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
      const tip = smooth(0.05, 0.3, t) * (1 - smooth(0.66, 0.95, t)),
        at0 = on(PART.hips, mix(P.at, P.ready.at, tip)),
        way0 = unit(d(mix(P.way, P.ready.way, tip))),
        mouth = add(at0, way0, P.mouth),
        pull = smooth(0.32, 0.64, t),
        swing = smooth(0.6, 1, t),
        round = smooth(0, 0.5, swing),
        grip = add(at0, way0, P.hold), // where the fist takes it
        // up along itself at first, then out to where the arm can take it
        q = add(P.out, by),
        fist = add(mix(mix(grip, q, pull), add(P.front ?? [0.3, 1.4, -0.48], by), round), d([0.02, 0, -0.1]), sin(pull * PI)); // prettier-ignore
      // in line with what it comes out of; which then turns with it
      let way = way0;
      if (pull > 0) {
        const line = P.up ? unit(mix(way0, [0.1, 1, -0.35], pull)) : unit(sub(mouth, fist));
        way = unit(mix(way0, line, min(1, pull * 4)));
        // round by the front, never through the body
        if (round > 0) way = unit(mix(way, FRONT, round));
      }
      this.sheath = {
        at: mouth,
        ...frame(
          P.up || pull >= 1 || pull === 0 ? way0 : unit(mix(way, way0, smooth(0.62, 0.8, t))),
          d([1, 0, 0.2]),
        ),
      };
      const hold = P.hold * (1 - swing),
        T = { ...frame(way, d([1, 0, 0.2])) };
      T.at = add(fist, way, -hold);
      this.T = { ...T, swing, out: pull };
      this.hold = hold;
      const reach = smooth(0.02, 0.3, t) * (1 - smooth(0.8, 1, t));
      if (reach > 0) {
        // the hand is round it in line with it, until it leads it
        put(1, { at: fist, way, r: 0.016, pole: mix([0.5, -0.5, -0.7], [0.9, -0.5, 0.1], pull) }, reach);
        this.shut[1] = t > 0.24;
        // the left hand on the scabbard's mouth, unless the shield is on it
        const hand =
          tip *
          (P.up || P.alone ? 0 : 1) *
          (this.board ? 1 - smooth(0.45, 0.6, t) : 1) *
          (1 - (this.board ? this.s : 0));
        if (hand > 0)
          put(
            0,
            { at: add(mouth, this.sheath.Y, 0.08), way: this.sheath.Y.map(v => -v), r: 0.022, either: true },
            hand,
          );
        if (hand > 0.5) this.shut[0] = true;
      }
    }
    if (this.board && s < 1 && s > 0) {
      // the arm up and over while it goes by beneath
      const k = smooth(0.05, 0.3, s) * (1 - smooth(0.62, 0.95, s)),
        S = shoulder(0);
      put(0, { at: add(S, [-0.3, 0.22, -0.34]), way: [0, 0.3, -1], r: 0.05, pole: [-1, 0.6, 0.2] }, k);
    }
  }
  // Where the things are, once the pose is settled: moved(part, p) is where a point of the body at rest has got to. ends: where weapon and shield are when they
  // are out, for whoever holds them another way.
  things(moved, tall = false, dye = 0, ends = {}) {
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
          q = between(T, G, smooth(0.4, 1, u));
          q.at = mix(T.at, add(G.at, q.Y, -this.hold), smooth(0, 0.3, u));
        }
        l.push({ thing: P.thing, T: q, open: 0 });
      } else if (P.in) {
        const f = frame(P.way, [1, 0, 0.2]);
        l.push({ thing: P.in, T: fixed(PART.hips, add(P.at, unit(P.way), P.mouth), f.X, f.Y, f.Z), open: 0 });
      }
    }
    const q = hash(this.id, 72, 8) * 2 * DIRKS.length;
    if (P && !this.plain && q < DIRKS.length) {
      const { part, at, way } = DIRKS[Math.floor(q)],
        f = frame(way, part === PART.chest || way[0] < -0.5 ? [0, 0, 1] : [1, 0, 0]);
      l.push({ thing: 'dirk', T: fixed(part, at, f.X, f.Y, f.Z), open: 0 });
    }
    if (this.board && s < 1) {
      const u = smooth(0.12, 0.72, s),
        g = u * 2.15,
        c = [-0.37 * sin(g), 1.27 - 0.24 * smooth(0, 0.5, u), 0.245 * cos(g)],
        out = [-sin(g) * 0.9, 0, cos(g)],
        // its top is towards -z
        n = unit(out),
        Z = [0, -1, 0],
        X = n.map(v => -v),
        at = tall ? add(c, Z, 0.16) : c,
        A = fixed(PART.chest, at, X, cross(Z, X), Z),
        B = ends.arm ?? fixed(PART.foreL, [-0.3, 1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]),
        k = smooth(0.62, 1, s),
        q = between({ at: A.at, X: A.Y, Y: A.X }, { at: B.at, X: B.Y, Y: B.X }, k); // the face matters most
      // never through the arm: pushed out until that is behind it
      const face = q.Y.map(v => -v);
      let push = 0;
      for (const y of [1.14, 1.0, 0.86, 0.74]) {
        const p = sub(moved(y > 0.8 ? PART.foreL : PART.handL, [-0.23, y, 0]), q.at),
          d = dot(p, face),
          aside = hypot(...add(p, face, -d));
        push = max(push, (d + 0.07) * (1 - smooth(0.28, 0.42, aside)));
      }
      if (k < 1) q.at = add(q.at, face, push * (1 - smooth(0.85, 1, k)) * smooth(0.2, 0.5, s));
      l.push({
        thing: (tall ? 'tallshield' : 'roundshield') + (dye % 24),
        T: { at: q.at, X: q.Y, Y: q.X, Z: q.Z.map(v => -v) },
        open: 0,
      });
    }
    return l;
  }
}
// Whether somebody with this number has their arrows at the hip and not on the back.
export const atHip = id => hash(id, 71, 8) < 0.72;
