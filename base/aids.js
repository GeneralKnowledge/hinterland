// What somebody goes about with who has been hurt and has got up again: a crutch under the arm or two, a stick, and once a stump has healed a wooden leg, or
// something where the hand was. Which of them it is follows from the wounds (wounds.js) and from who they are: one has a peg made, another keeps the crutch.
//   helps(w, day, id, more)   w: as Wounds.now() gives it. null, or { crutch: [sides], stick: side, peg: side, hand: { side, kind } }; sides -1 left, 1 right.
//                             more: { old: 0..1, free: false for somebody whose hands are not free }
//   new Aid(id)               puts them on a body: bend() while its pose is worked out, and then `list`, where the things are, in the body's own space
// The crutch goes forward with the leg it stands in for, stands while that would stand, and its top stays under the arm. Everything here is [x, y, z] of a body
// 1.8 m tall that faces -z, its right hand at +x.
import { PART, JOINT, OFF } from './moves.js';
import { WOOD, IRON } from './stuff.js';
import { stick, rag } from './goods.js';
import { drum } from './homestead.js';
import { add, sub, unit, cross, dot, arm } from './grips.js';
import { hash } from './random.js';

const { max, min, hypot, exp } = Math,
  w = { mat: WOOD, solid: false },
  I = { mat: IRON, solid: false },
  HEALED = 20, // days until something may be strapped to a stump
  PEGS = 0.62, // so many have a wooden leg made; the others keep the crutch
  BAD = 0.42, // from here on a leg does not carry
  SORE = 0.16, // and from here on a stick is a help
  GRIP = 0.86, // how high the hand is on a crutch
  TOP = 0.45, // and how far above that the bar under the arm
  STICK = 0.84;
export const KINDS = ['hook', 'woodenhand', 'fork'];

export const THINGS = {
  // a forked ash pole, a bar for the hand, and one wound in rag for under the arm. The hand is at 0
  crutch: {
    build(b) {
      stick(b, [0, -GRIP, 0], [0, -0.3, 0], 0.016, { ...w, seed: 0.35 });
      for (const s of [-1, 1]) stick(b, [0, -0.32, 0.004 * s], [0, TOP, 0.062 * s], 0.0115, { ...w, seed: 0.35 + 0.1 * s }); // prettier-ignore
      stick(b, [0, 0, -0.05], [0, 0, 0.05], 0.015, { ...w, seed: 0.6 });
      stick(b, [0, TOP, -0.085], [0, TOP, 0.085], 0.024, { ...rag(5), solid: false });
      stick(b, [0, -GRIP - 0.005, 0], [0, -GRIP + 0.045, 0], 0.021, I);
    },
    grips: [{ at: [0, 0, 0], way: [0, 0, -1], r: 0.015 }],
    end: [0, -GRIP, 0],
  },
  // a walking stick with a bent head
  cane: {
    build(b) {
      stick(b, [0, -STICK, 0], [0.004, -0.4, 0], 0.0105, { ...w, seed: 0.2 });
      stick(b, [0.004, -0.4, 0], [0, 0, 0.012], 0.0125, { ...w, seed: 0.2 });
      stick(b, [0, -0.004, 0.03], [0, 0, -0.055], 0.0145, { ...w, seed: 0.5 });
    },
    grips: [{ at: [0, 0, -0.012], way: [0, 0, -1], r: 0.0145 }],
    end: [0, -STICK, 0],
  },
  // the knee is at 0
  pegleg: {
    build(b) {
      drum(b, [0, -0.13, 0], [0, 0.05, 0], 0.06, { ...w, seed: 0.7, thin: 1.15 }, 9);
      for (const y of [-0.015, 0.03])
        drum(b, [0, y, 0], [0, y + 0.02, 0], 0.07, { ...rag(11), solid: false }, 9);
      drum(b, [0, -0.2, 0], [0, -0.13, 0], 0.026, { ...w, seed: 0.7, thin: 2 }, 9);
      stick(b, [0, -0.45, 0], [0, -0.19, 0], 0.0215, { ...w, seed: 0.4 });
      stick(b, [0, -0.47, 0], [0, -0.44, 0], 0.025, I);
    },
    grips: [{ at: [0, 0, 0], r: 0.03 }],
    end: [0, -0.47, 0],
  },
  // the elbow is at 0, the hand would be at -0.24
  hook: {
    build(b) {
      cuff(b);
      const at = [[0, -0.235, 0], [0, -0.285, 0], [0, -0.325, -0.018], [0, -0.345, -0.052], [0, -0.325, -0.084], [0, -0.29, -0.092]]; // prettier-ignore
      for (let i = 1; i < at.length; i++) stick(b, at[i - 1], at[i], 0.0085 - 0.0011 * i, I);
    },
    grips: [{ at: [0, -0.3, 0], r: 0.01 }],
    end: [0, -0.34, -0.05],
  },
  woodenhand: {
    build(b) {
      cuff(b);
      b.block(0, -0.325, -0.002, 0.034, 0.1, 0.078, { ...w, seed: 0.5, tx: 0.9, tz: 0.9 });
      b.block(0, -0.39, -0.006, 0.026, 0.075, 0.068, { ...w, seed: 0.55, tx: 0.9, tz: 0.9 });
      stick(b, [0, -0.275, -0.035], [0, -0.33, -0.062], 0.011, { ...w, seed: 0.5 });
    },
    grips: [{ at: [0, -0.3, 0], r: 0.02 }],
    end: [0, -0.4, 0],
  },
  // two tines, to hold down what the other hand works on
  fork: {
    build(b) {
      cuff(b);
      stick(b, [0, -0.28, 0], [0, -0.23, 0], 0.011, I);
      stick(b, [0, -0.28, -0.022], [0, -0.28, 0.022], 0.0075, I);
      for (const s of [-1, 1]) stick(b, [0, -0.4, 0.019 * s], [0, -0.28, 0.022 * s], 0.0055, I);
    },
    grips: [{ at: [0, -0.3, 0], r: 0.01 }],
    end: [0, -0.4, 0],
  },
};
// leather round what is left, and wood below it
function cuff(b) {
  drum(b, [0, -0.1, 0], [0, 0.045, 0], 0.045, { ...rag(11), solid: false, thin: 1.15 }, 9);
  for (const y of [-0.06, 0.01]) drum(b, [0, y, 0], [0, y + 0.014, 0], 0.053, { ...w, seed: 0.1 }, 9);
  drum(b, [0, -0.24, 0], [0, -0.09, 0], 0.026, { ...w, seed: 0.45, thin: 1.4 }, 8);
}

// The same for the same person, whoever asks.
export function helps(q, day, id, { old = 0, free = true } = {}) {
  const lost = q?.lost ?? [],
    gone = (what, side) => lost.find(l => l.what === what && l.side === side),
    f = q?.frail ?? {},
    o = {},
    bad = [];
  let sore = 0;
  for (const side of [-1, 1]) {
    const l = gone('leg', side),
      a = gone('arm', side),
      n = f[side < 0 ? 'legL' : 'legR'] ?? 0;
    // it has to have healed first, and there has to be a knee, or an elbow, to strap it to
    if (l && l.low && day - l.day > HEALED && n < 0.45 && hash(id, 3 + side, 2741) < PEGS) o.peg = side;
    else if (l || n > BAD) bad.push(side);
    else if (n > SORE) sore = side;
    if (a && a.low && day - a.day > HEALED && hash(id, 7 + side, 2741) < 0.75)
      o.hand = { side, kind: KINDS[min(2, Math.floor(hash(id, 11, 2741) * 3.6) % 3)] };
  }
  if (free) {
    const can = s => !gone('arm', s) && (f[s < 0 ? 'armL' : 'armR'] ?? 0) < 0.6,
      both = bad.length > 1;
    // under the arm of the side that is gone; for a leg that only hurts, the other one
    if (bad.length) {
      const first = gone('leg', bad[0]) ? bad[0] : -bad[0];
      o.crutch = both ? [-1, 1].filter(can) : [first, -first].filter(can).slice(0, 1);
      o.bad = bad;
      o.hops = !both && (!!gone('leg', bad[0]) || f[bad[0] < 0 ? 'legL' : 'legR'] > 0.92);
    } else if (sore || (old > 0.5 && hash(id, 17, 2741) < 0.55) || (o.peg && hash(id, 13, 2741) < 0.4)) {
      const s = sore ? -sore : o.peg ? -o.peg : 1;
      o.stick = can(s) ? s : can(-s) ? -s : undefined;
      o.bad = [sore || o.peg || -s];
    }
    if (!o.crutch?.length) delete o.crutch;
    if (!o.stick) delete o.stick;
  }
  return o.peg || o.hand || o.crutch || o.stick ? o : null;
}

const turn = (a, i, [x, y, z]) => {
    const p = 3 + i * 4,
      [X, Y, Z, W] = [a[p], a[p + 1], a[p + 2], a[p + 3]],
      k = 2 / (X * X + Y * Y + Z * Z + W * W || 1),
      u = k * (Y * z - Z * y),
      v = k * (Z * x - X * z),
      n = k * (X * y - Y * x);
    return [x + W * u + Y * n - Z * v, y + W * v + Z * u - X * n, z + W * n + X * v - Y * u];
  },
  // +y along way, +x as near to side as it can
  frame = (at, way, side) => {
    const Y = unit(way),
      X = unit(add(side, Y, -dot(side, Y)));
    return { at, X, Y, Z: cross(X, Y) };
  };
export class Aid {
  constructor(id) {
    this.id = id;
    this.k = 0;
    this.list = [];
    this.shut = [false, false];
    this.tips = [null, null];
  }
  // M: the Moves, a: a pose that is not yet written out. aids: of helps(), or null; free: their hands are free, they stand or walk; go: how fast, in m/s;
  // BODY, shoulder, put(i, g, k): what atwork.js knows of arms.
  bend(M, a, dt, aids, { free, go, BODY, shoulder, put }) {
    this.list = [];
    this.shut = [false, false];
    const poles = aids?.crutch ?? (aids?.stick ? [aids.stick] : null),
      hips = add(JOINT[0], [a[0], a[1], a[2]]),
      knee = s => {
        const i = s > 0 ? 1 : 0;
        return add(add(hips, turn(a, PART.hips, OFF[PART.thighL + i])), turn(a, PART.thighL + i, OFF[PART.shinL + i])); // prettier-ignore
      },
      foot = s => {
        const i = s > 0 ? 1 : 0;
        return add(knee(s), turn(a, PART.shinL + i, OFF[PART.footL + i]));
      };
    this.k += ((poles && free ? 1 : 0) - this.k) * (dt > 0 && this.seen ? 1 - exp(-dt * 6) : 1);
    this.seen = true;
    if (poles)
      this.was = { poles, thing: aids.crutch ? 'crutch' : 'cane', bad: aids.bad ?? [], hops: aids.hops };
    if (this.k > 0.02 && this.was) {
      const { k } = this,
        { thing, bad } = this.was,
        high = thing === 'crutch';
      if (high) M.spin(a, [PART.chest, PART.head, PART.armL, PART.armR, PART.foreL, PART.foreR, PART.handL, PART.handR], [1, 0, 0], -0.07 * k); // prettier-ignore
      for (const s of this.was.poles) {
        const i = s > 0 ? 1 : 0,
          // it goes with the leg it is there for: with two of them each with the one across
          leg = this.was.poles.length > 1 ? -s : (bad[0] ?? -s),
          f = foot(leg),
          // where a leg is missing it goes forward while the other one carries
          whole = foot(-leg),
          gone = this.was.hops,
          z = max(-0.38, min(0.34, (gone ? -whole[2] * 0.9 : f[2]) - hips[2] * 0.2)),
          t = (this.tips[i] ??= { z, up: 0 }),
          // in the air it comes forward; on the ground it is left behind
          ahead = dt > 0 ? (t.z - z) / dt : 0,
          up = go > 0.15 ? max(0, min(0.05, ahead * 0.045)) : 0;
        t.z = z;
        t.up += (up - t.up) * (1 - exp(-dt * 18));
        const tip = [s * (high ? 0.3 : 0.33), t.up, z - (high ? 0.05 : 0.1)];
        let T;
        if (high) {
          // its top in the armpit
          const S = shoulder(a, i),
            pit = add(S, turn(a, PART.chest, [s * -0.04, -0.115, 0.01])),
            way = unit(sub(pit, tip));
          // whoever bends their knees comes down on it: it gives way below, for it is as long as it is
          const over = GRIP + TOP - hypot(...sub(pit, tip));
          T = frame(add(add(tip, way, GRIP), way, -max(0, over - 0.02)), way, [1, 0, 0]);
        } else {
          const hand = [s * 0.29, STICK + 0.02 + a[1] * 0.6, tip[2] * 0.45 - 0.1];
          T = frame(hand, sub(hand, tip), [1, 0, 0]);
          T.at = add(tip, T.Y, STICK);
        }
        this.arms ??= [null, null];
        this.arms[i] = arm(shoulder(a, i), s, { at: T.at, way: T.Z.map(v => -v), r: 0.015, pole: [0.8 * s, -0.4, 0.8] }, BODY, this.arms[i]); // prettier-ignore
        put(i, this.arms[i], k);
        this.shut[i] = k > 0.4;
        if (k > 0.5) this.list.push({ thing, T });
      }
    } else this.was = null;
    if (aids?.peg) {
      const s = aids.peg,
        i = s > 0 ? 1 : 0;
      this.list.push({ thing: 'pegleg', T: frame(knee(s), turn(a, PART.shinL + i, [0, 1, 0]), turn(a, PART.shinL + i, [1, 0, 0])) }); // prettier-ignore
    }
    if (aids?.hand) {
      const { side: s, kind } = aids.hand,
        i = s > 0 ? 1 : 0,
        e = add(shoulder(a, i), turn(a, PART.armL + i, OFF[PART.foreL + i])),
        h = add(e, turn(a, PART.foreL + i, OFF[PART.handL + i]));
      // a hook looks ahead, as a thumb does
      this.list.push({ thing: kind, T: frame(e, sub(e, h), turn(a, PART.foreL + i, [1, 0, 0])) });
    }
  }
}
// How much of a walk somebody still has with what they go about with: a part of what it was, for those who ask frail.js.
export const carries = aids => (aids?.peg ? 0.72 : aids?.crutch?.length > 1 ? 0.45 : aids?.crutch ? 0.55 : aids?.stick ? 0.85 : 0); // prettier-ignore
