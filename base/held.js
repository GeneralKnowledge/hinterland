// Things people hold, and where each is held. A new tool is an entry here (what it looks like, where its handles are) and, if it is used in a way of its
// own, an entry in uses.js (where its working end goes). Nobody writes down where a hand or an elbow goes: grips.js finds that.
//
// THINGS.name = {
//   build(b)   draws it with a Mason: held at about 0, the handle along y, the working end towards +y, its lower or cutting side towards -z.
//              What hangs from the hand (a bucket) is below 0, the bar one holds it by along x
//   grips: [{  its handles, the leading hand's first (the right, unless a use says otherwise)
//     at       the middle of the hand on it, in metres
//     way      which way the handle runs, [0, 1, 0] unless said
//     r        how thick, as a radius: the fingers close as far as that
//     free     [from, to]: how far along it a hand may slide
//     flat     true: nothing to close round, the palm lies on it, and way is which way that side faces
//   }],
//   end        the point of it that does the work, which uses.js says the place of
//   glow       where its flame is; the light itself is the caller's to make
//   level      in a recorded movement it is kept upright, tipped forward by this angle, whatever the recorded wrist does
//   bare       true: there is nothing to draw, only somewhere for a hand to be
//   parts      2: made of two halves that open like shears; build is given 0 or 1
// }
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from './blocks.js';
import { WOOD, IRON, STRAW, EARTH } from './homes.js';
import { TOOLS, drum, wicker } from './homestead.js';
import { stick, put, rag } from './goods.js';
import { hash } from './random.js';
import { THINGS as FARM } from './farmtools.js';
import { THINGS as HOUSE } from './housework.js';
import { THINGS as CAMP } from './camptools.js';
import { THINGS as TOYS } from './playthings.js';
import { THINGS as DRILL } from './drill.js';
import { THINGS as MEALS } from './mealtools.js';
import { THINGS as BEES } from './beetools.js';
import { THINGS as PIGEONS } from './pigeontools.js';
import { THINGS as STREET } from './streettools.js';
import { THINGS as ROAD } from './onroad.js';
import { THINGS as CRAFT } from './crafttools.js';
import { THINGS as BOWS } from './archery.js';
import { THINGS as DOORS } from './doorway.js';
import { THINGS as WORN } from './sheathed.js';
import { THINGS as AIDS } from './aids.js';
import { handed } from './handed.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  bar = (r, o) => ({ at: [0, 0, 0], way: [1, 0, 0], r, ...o }), // what hangs: held by a bar across
  // two hands on one long handle, the second below or behind the first
  pole = (r, first, second) => [
    { at: [0, first[0], 0], r, free: [first[1] - first[0], first[2] - first[0]] },
    { at: [0, second[0], 0], r, free: [second[1] - second[0], second[2] - second[0]] },
  ],
  shaft = (b, a, c, r) => drum(b, [0, a, 0], [0, c, 0], r, { ...w, thin: 0.9 }, 6);

export const THINGS = {
  broom: {
    build(b) {
      shaft(b, -0.62, 0.5, 0.0145);
      for (let i = 0; i < 16; i++) {
        const h = q => hash(i, q, 1941),
          a = i * 2.4,
          r = 0.022 * Math.sqrt(i / 16);
        stick(b, [Math.cos(a) * r, 0.4, Math.sin(a) * r], [Math.cos(a) * (0.05 + r * 3.4), 0.8 + 0.06 * h(1), Math.sin(a) * (0.02 + r * 1.6)], 0.011, { ...T, thin: 1.15, seed: h(2) }); // prettier-ignore
      }
      for (const y of [0.44, 0.52])
        drum(b, [0, y, 0], [0, y + 0.018, 0], 0.036 + (y - 0.44) * 0.12, rag(3), 6);
    },
    grips: pole(0.0145, [0, -0.2, 0.25], [-0.42, -0.56, -0.25]),
    end: [0, 0.83, 0],
  },
  // a stick as thick as a wrist, cut on the way
  staff: {
    build(b) {
      for (const [y0, y1, r, x0, x1] of [[-0.78, -0.2, 0.017, 0.012, -0.004], [-0.2, 0.4, 0.0165, -0.004, 0.006], [0.4, 0.98, 0.0185, 0.006, -0.01]])
        drum(b, [x0, y0, 0], [x1, y1, 0], r, { ...w, seed: 0.35, thin: 0.95 }, 6);
      stick(b, [0.002, 0.3, 0], [0.035, 0.34, 0.012], 0.008, w);
      stick(b, [-0.002, 0.66, 0], [-0.034, 0.7, -0.01], 0.009, w);
    }, // prettier-ignore
    grips: pole(0.0165, [0, -0.2, 0.3], [-0.42, -0.6, -0.2]),
    end: [0, 0.95, 0],
  },
  // a whole young ash tree, with a point on it: four metres and more
  pike: {
    build(b) {
      drum(b, [0.004, -1.2, 0], [-0.004, 0.6, 0], 0.0185, { ...w, seed: 0.35, thin: 0.97 }, 6);
      drum(b, [-0.004, 0.6, 0], [0.006, 2, 0], 0.018, { ...w, seed: 0.35, thin: 0.9 }, 6);
      drum(b, [0.006, 2, 0], [0, 2.92, 0], 0.016, { ...w, seed: 0.35, thin: 0.85 }, 6);
      drum(b, [0, 2.84, 0], [0, 2.95, 0], 0.019, { ...I }, 6);
      b.hex([[-0.026, 2.93, -0.005], [0.026, 2.93, -0.005], [0.026, 2.93, 0.005], [-0.026, 2.93, 0.005], [-0.002, 3.13, -0.001], [0.002, 3.13, -0.001], [0.002, 3.13, 0.001], [-0.002, 3.13, 0.001]], I);
    }, // prettier-ignore
    grips: pole(0.0165, [0, -0.2, 0.3], [-0.42, -0.6, -0.2]),
    end: [0, 3.1, 0],
  },
  // a length of firewood, thicker at the far end
  club: {
    build(b) {
      drum(b, [0, -0.1, 0], [0, 0.22, 0], 0.0165, { ...w, seed: 0.5 }, 6);
      drum(b, [0, 0.2, 0], [0.008, 0.62, 0], 0.031, { ...w, seed: 0.8, thin: 1.15 }, 7);
      stick(b, [0, 0.42, 0], [0.05, 0.46, 0.01], 0.01, w);
    },
    grips: [{ at: [0, 0, 0], r: 0.0165 }],
    end: [0, 0.58, 0],
  },
  // for dough, and, when there is no flour left, for the road
  rollingpin: {
    build(b) {
      drum(b, [0, -0.07, 0], [0, 0.07, 0], 0.014, { ...w, seed: 0.3 }, 6);
      drum(b, [0, 0.07, 0], [0, 0.37, 0], 0.034, { ...w, seed: 0.7, thin: 1 }, 9);
      drum(b, [0, 0.37, 0], [0, 0.47, 0], 0.013, { ...w, seed: 0.3 }, 6);
    },
    grips: [{ at: [0, 0, 0], r: 0.014 }],
    end: [0, 0.35, 0],
  },
  // as long as a forearm, with lead in the end of it: it goes under a belt
  cosh: {
    build(b) {
      drum(b, [0, -0.07, 0], [0, 0.1, 0], 0.014, { ...rag(3), ...no }, 6);
      drum(b, [0, 0.09, 0], [0, 0.27, 0], 0.021, { ...w, seed: 0.9, thin: 1.3 }, 7);
    },
    grips: [{ at: [0, 0, 0], r: 0.014 }],
    end: [0, 0.24, 0],
  },
  // to be lifted, and put down again, for no other reason
  boulder: {
    build(b) {
      b.block(0, -0.12, 0, 0.32, 0.25, 0.27, { mat: 9, ...no, course: -1, seed: 0.4, tx: 0.78, tz: 0.8 });
    },
    grips: [{ at: [0, 0, 0], r: 0.0145 }],
    end: [0, 0, 0],
  },
  // what hangs on a chain to be hit: the hook it hangs from is at 0, and the chain runs along y
  punchbag: {
    build(b) {
      drum(b, [0, -2.42, 0], [0, -1.28, 0], 0.21, { ...rag(9), seed: 0.4, ...no }, 11);
      for (const y of [-2.3, -1.95, -1.55])
        drum(b, [0, y, 0], [0, y + 0.03, 0], 0.217, { ...rag(11), ...no }, 11);
      b.block(0.12, -1.85, -0.18, 0.2, 0.17, 0.06, { ...rag(5), roll: 0.2, ...no }); // where it burst
      for (let y = -1.28; y < 0; y += 0.1) b.block(0, y, 0, 0.035, 0.085, 0.02, { ...I, yaw: (Math.round(-y * 10) % 2) * 1.57 }); // prettier-ignore
    },
    grips: [],
    end: [0, -1.8, 0],
  },
  // what is swept together: sand that has gone dark, straw, a tooth perhaps. Made smaller as there is less of it
  sweepings: {
    build(b) {
      for (let i = 0; i < 9; i++) {
        const h = q => hash(i, q, 1943),
          a = i * 2.4,
          r = 0.34 * Math.sqrt(i / 9);
        drum(b, [Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r, 0.014 + 0.014 * h(1), Math.sin(a) * r], 0.11 + 0.08 * h(2), { mat: EARTH, seed: 0.05 + 0.15 * h(3), ...no, thin: 0.6 }, 9); // prettier-ignore
      }
      for (let i = 0; i < 11; i++) {
        const h = q => hash(i, q, 1944),
          a = 6.3 * h(1),
          r = 0.42 * h(2);
        stick(b, [Math.cos(a) * r, 0.022, Math.sin(a) * r], [Math.cos(a) * r + 0.2 * (h(3) - 0.5), 0.034, Math.sin(a) * r + 0.2 * (h(4) - 0.5)], 0.005, { ...T, seed: h(5) }); // prettier-ignore
      }
    },
    grips: [],
    end: [0, 0, 0],
  },
  // water from above, as wide as a barrel
  waterround: {
    build: b => drum(b, [0, -0.02, 0], [0, 0, 0], 0.3, { ...rag(8), seed: 0.7, ...no }, 14),
    grips: [],
    end: [0, 0, 0],
  },
  // for people who are not to be killed with it: as long as an arm, and wound in rag
  stick: {
    build(b) {
      drum(b, [0, -0.1, 0], [0, 0.18, 0], 0.0145, { ...w, seed: 0.4 }, 6);
      for (let i = 0; i < 6; i++) drum(b, [0, 0.16 + i * 0.065, 0], [0.004 * (i % 2), 0.232 + i * 0.065, 0], 0.026 + 0.004 * (i % 2), { ...rag(5), ...no }, 7); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.0145 }],
    end: [0, 0.5, 0],
  },
  // a bar for four fingers, with a knob over each
  knuckles: {
    build(b) {
      stick(b, [0, -0.045, -0.052], [0, 0.045, -0.052], 0.0085, { ...I, thin: 1 });
      for (const y of [-0.034, -0.011, 0.012, 0.035]) stick(b, [0, y, -0.052], [0, y, -0.071], 0.008, { ...I, thin: 0.6 }); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.012 }],
    end: [0, 0, -0.07],
  },
  // three blades on a strap across the back of the hand (prowls.js). The fist is at 0, the knuckles towards -z
  claw: {
    build(b) {
      b.block(0, 0, -0.052, 0.034, 0.062, 0.006, { ...w, seed: 0.1 });
      for (const y of [-0.034, 0, 0.034]) {
        const l = [[0, y, -0.03], [0, y * 1.15, -0.1], [0, y * 1.35 + 0.004, -0.165], [0, y * 1.5 + 0.018, -0.215]]; // prettier-ignore
        for (let i = 1; i < 4; i++) stick(b, l[i - 1], l[i], 0.0085 - 0.0018 * i, { ...I, thin: 0.75 });
      }
    },
    grips: [{ at: [0, 0, 0], r: 0.014 }],
    end: [0, 0, -0.2],
  },
  hoe: {
    build(b) {
      shaft(b, -0.62, 0.68, 0.0155);
      b.block(0, 0.63, -0.02, 0.035, 0.05, 0.09, I);
      b.hex([[-0.075, 0.655, -0.05], [0.075, 0.655, -0.05], [0.085, 0.6, -0.225], [-0.085, 0.6, -0.225], [-0.075, 0.667, -0.05], [0.075, 0.667, -0.05], [0.085, 0.606, -0.225], [-0.085, 0.606, -0.225]], I); // prettier-ignore
    },
    grips: pole(0.0155, [0, -0.2, 0.25], [-0.42, -0.56, -0.25]),
    end: [0, 0.605, -0.22],
  },
  rake: {
    build(b) {
      shaft(b, -0.68, 0.74, 0.0145);
      b.block(0, 0.71, 0, 0.56, 0.035, 0.04, w);
      for (let i = 0; i < 9; i++)
        stick(b, [-0.25 + i * 0.0625, 0.73, 0], [-0.25 + i * 0.0625, 0.72, -0.1], 0.006);
    },
    grips: pole(0.0145, [0, -0.2, 0.25], [-0.42, -0.62, -0.25]),
    end: [0, 0.72, -0.1],
  },
  spade: {
    build: TOOLS.spade,
    grips: pole(0.016, [0, -0.2, 0.3], [-0.4, -0.42, 0.1]),
    end: [0, 0.86, 0],
  },
  pick: {
    build(b) {
      shaft(b, -0.35, 0.55, 0.018);
      b.block(0, 0.49, 0, 0.045, 0.06, 0.07, I);
      stick(b, [0, 0.52, -0.02], [0, 0.47, -0.3], 0.018, { ...I, thin: 0.2 });
      stick(b, [0, 0.52, 0.02], [0, 0.47, 0.28], 0.018, { ...I, thin: 0.5 });
    },
    grips: pole(0.018, [0, -0.1, 0.3], [-0.26, -0.3, -0.05]),
    end: [0, 0.47, -0.3],
  },
  axe: {
    build: TOOLS.axe,
    grips: pole(0.017, [0.05, -0.05, 0.35], [-0.1, -0.13, 0.05]),
    end: [0, 0.55, -0.19],
  },
  hammer: { build: TOOLS.hammer, grips: [{ at: [0, 0, 0], r: 0.014 }], end: [0, 0.275, -0.075] },
  tongs: {
    build(b) {
      for (const s of [-1, 1]) {
        stick(b, [s * 0.016, -0.16, 0], [s * 0.012, 0.2, 0], 0.007, { ...I, thin: 1 });
        stick(b, [-s * 0.012, 0.2, 0], [-s * 0.022, 0.29, 0], 0.008, { ...I, thin: 1 });
        stick(b, [-s * 0.022, 0.29, 0], [-s * 0.012, 0.36, 0], 0.007, { ...I, thin: 1 });
      }
      b.block(0, 0.33, 0, 0.022, 0.22, 0.022, I);
    },
    grips: [{ at: [0, 0, 0], r: 0.022 }],
    end: [0, 0.5, 0],
  },
  knife: {
    build(b) {
      drum(b, [0, -0.055, 0], [0, 0.055, 0], 0.0125, w, 6);
      b.hex([[-0.002, 0.055, 0.009], [0.002, 0.055, 0.009], [0.0004, 0.055, -0.011], [-0.0004, 0.055, -0.011], [-0.001, 0.155, 0.002], [0.001, 0.155, 0.002], [0.0003, 0.15, -0.002], [-0.0003, 0.15, -0.002]], I); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.0125 }],
    end: [0, 0.095, -0.01],
  },
  // the same knife, held to be driven downwards
  dirk: {
    build(b) {
      drum(b, [0, -0.055, 0], [0, 0.055, 0], 0.0125, w, 6);
      b.hex([[0.002, -0.055, 0.009], [-0.002, -0.055, 0.009], [-0.0004, -0.055, -0.011], [0.0004, -0.055, -0.011], [0.001, -0.2, 0.002], [-0.001, -0.2, 0.002], [-0.0003, -0.19, -0.002], [0.0003, -0.19, -0.002]], I); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.0125 }],
    end: [0, -0.19, 0],
  },
  whittled: {
    build(b) {
      drum(b, [0, -0.1, 0], [0, 0.17, 0], 0.013, { ...w, seed: 0.2 }, 6);
      drum(b, [0, 0.165, 0], [0, 0.27, 0], 0.0115, { ...T, thin: 0.25, seed: 0.7 }, 6);
    },
    grips: [{ at: [0, 0, 0], r: 0.013 }],
    end: [0, 0.2, 0],
  },
  shears: {
    // the two halves cross at 0, the blades beyond it, a bow for the fingers behind
    parts: 2,
    build(b, half = 0) {
      const s = half ? 1 : -1,
        z = s * 0.003;
      b.hex([[s * -0.004, 0, z - 0.0015], [s * 0.017, 0, z - 0.0015], [s * 0.017, 0, z + 0.0015], [s * -0.004, 0, z + 0.0015], [s * -0.001, 0.2, z - 0.001], [s * 0.001, 0.2, z - 0.001], [s * 0.001, 0.2, z + 0.001], [s * -0.001, 0.2, z + 0.001]], I); // prettier-ignore
      const ring = [[0.004, 0], [-0.012, -0.05], [-0.03, -0.07], [-0.034, -0.1], [-0.016, -0.115], [-0.004, -0.095], [-0.012, -0.05]]; // prettier-ignore
      for (let i = 1; i < ring.length; i++)
        stick(b, [s * ring[i - 1][0], ring[i - 1][1], z], [s * ring[i][0], ring[i][1], z], 0.0042, { ...I, thin: 1 }); // prettier-ignore
    },
    grips: [{ at: [0, -0.085, 0], r: 0.018 }],
    end: [0, 0.15, 0],
  },
  sprig: {
    build(b) {
      stick(b, [0, -0.12, 0], [0, 0.4, 0], 0.006, w);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4,
          y = 0.08 + i * 0.026;
        b.block(Math.cos(a) * 0.035, y, Math.sin(a) * 0.035, 0.03, 0.007, 0.055, { ...rag(2), yaw: -a + 1.57, pitch: 0.5 }); // prettier-ignore
      }
    },
    grips: [{ at: [0, 0, 0], r: 0.008 }],
    end: [0, 0.24, 0],
  },
  saw: { build: TOOLS.saw, grips: [{ at: [0, -0.02, 0], way: [0, 0, 1], r: 0.018 }], end: [0, 0.45, -0.05] },
  rod: {
    build: TOOLS.rod,
    grips: pole(0.015, [-0.12, -0.3, 0], [0.12, 0.05, 0.4]),
    end: [0, 2.9, 0],
  },
  fishstick: {
    build: TOOLS.fishstick,
    grips: pole(0.009, [0, -0.1, 0.1], [0.2, 0.14, 0.3]),
    end: [0, 0.62, 0],
  },
  paddle: {
    build: TOOLS.paddle,
    grips: pole(0.017, [-0.18, -0.24, 0.3], [0.05, -0.15, 0.4]),
    end: [0, 0.95, 0],
  },
  mug: { build: TOOLS.mug, grips: [{ at: [0.082, 0, 0], r: 0.01 }], end: [-0.04, 0.075, 0] },
  bucket: {
    build: TOOLS.bucket,
    grips: [bar(0.012)],
    end: [0, -0.18, -0.13],
  },
  can: {
    build: TOOLS.can,
    grips: [{ at: [0, 0.095, -0.03], way: [0, 0, 1], r: 0.012 }],
    level: 0.5,
    end: [0, 0.12, -0.32],
  },
  basket: {
    // a hoop over it to carry it by
    build(b) {
      wicker(put(b, 0, -0.4, 0), 1, 0.17, 0.2);
      const at = a => [0, -0.2 + Math.sin(a) * 0.2, Math.cos(a) * 0.19];
      for (let i = 0; i < 8; i++)
        stick(b, at((i * Math.PI) / 8), at(((i + 1) * Math.PI) / 8), 0.0115, { ...w, thin: 1 });
    },
    grips: [bar(0.0125, { way: [0, 0, 1] })],
    end: [0, -0.2, 0],
  },
  hamper: {
    // large, with an ear at each side
    build(b) {
      wicker(put(b, 0, -0.17, 0), 1, 0.25, 0.27);
      for (const s of [-1, 1]) {
        const p = [[0.27, 0.07, -0.07], [0.31, 0.1, -0.055], [0.31, 0.1, 0.055], [0.27, 0.07, 0.07]].map(([x, y, z]) => [x * s, y, z]); // prettier-ignore
        for (let i = 1; i < 4; i++) stick(b, p[i - 1], p[i], 0.011, { ...w, thin: 1 });
      }
    },
    grips: [1, -1].map(s => ({ at: [s * 0.31, 0.1, 0], way: [0, 0, -1], r: 0.012 })),
    end: [0, 0, 0],
  },
  lever: {
    // what one pumps a pair of bellows with: only the handle
    build: b => drum(b, [-0.28, 0, 0], [0.28, 0, 0], 0.016, w, 6),
    grips: [1, -1].map(s => ({ at: [s * 0.16, 0, 0], way: [1, 0, 0], r: 0.016 })),
    end: [0, 0, 0],
  },
  // a basket of fish, by its string
  catch: { build: TOOLS.catch, grips: [bar(0.01)], end: [0, -0.3, 0] },
  log: { build: TOOLS.log, grips: [{ at: [0, 0, 0], r: 0.1 }], end: [0, 1.1, 0] },
  bow: { build: TOOLS.bow, grips: [{ at: [0, 0, -0.03], r: 0.014 }], end: [0, 0.75, 0.2] },
  armful: {
    build: TOOLS.armful,
    grips: [1, -1].map(s => ({ at: [s * 0.2, 0.0, -0.04], way: [0, -1, 0], flat: true })),
    end: [0, 0, 0],
  },
  // lies along the shoulder; one hand on top of its front end keeps it there
  sack: {
    build(b) {
      drum(b, [0, 0, 0.3], [0, 0.02, 0.05], 0.12, { ...T, course: 0.2, thin: 1.3 });
      drum(b, [0, 0.02, 0.05], [0, 0, -0.24], 0.156, { ...T, course: 0.2, thin: 0.75 });
      drum(b, [0, 0, -0.24], [0, -0.01, -0.3], 0.05, { ...T, course: 0.2, thin: 1.4 });
    },
    grips: [{ at: [0.03, 0.115, -0.2], way: [0.2, 1, -0.25], flat: true }],
    end: [0, 0, 0],
  },
  tray: {
    build(b) {
      drum(b, [0, 0, 0], [0, 0.05, 0], 0.3, { ...T, thin: 1.1 }, 12);
      for (let i = 0; i < 7; i++) {
        const a = i * 1.047,
          r = i < 6 ? 0.18 : 0;
        drum(b, [Math.cos(a) * r, 0.045, Math.sin(a) * r], [Math.cos(a) * r, 0.115, Math.sin(a) * r], 0.082, { ...rag(0), thin: 0.6 }); // prettier-ignore
      }
    },
    grips: [1, -1].map(s => ({ at: [s * 0.21, 0, 0.03], way: [0, -1, 0], flat: true })),
    end: [0, 0, 0],
  },
  // stands on its wheel, which is at 0; the handles are behind
  barrow: {
    build(b) {
      drum(b, [-0.025, 0.21, 0], [0.025, 0.21, 0], 0.21, w, 12);
      drum(b, [-0.17, 0.21, 0], [0.17, 0.21, 0], 0.02, I, 6);
      for (const s of [-1, 1]) {
        stick(b, [s * 0.16, 0.21, -0.03], [s * 0.27, 0.8, 1.12], 0.019, { ...w, thin: 0.95 });
        stick(b, [s * 0.215, 0.5, 0.6], [s * 0.24, 0.12, 0.68], 0.018);
        b.block(s * 0.23, 0.42, 0.5, 0.025, 0.24, 0.62, w);
      }
      b.block(0, 0.4, 0.5, 0.46, 0.03, 0.62, w);
      b.block(0, 0.42, 0.2, 0.46, 0.24, 0.025, w);
      b.block(0, 0.43, 0.5, 0.4, 0.14, 0.54, T);
    },
    grips: [1, -1].map(s => ({ at: [s * 0.263, 0.765, 1.05], way: [s * -0.09, -0.45, -0.89], r: 0.02 })),
    end: [0, 0, 0],
  },
  lantern: {
    build(b) {
      shaft(b, -1.1, 0.95, 0.0155);
      stick(b, [0, 0.93, 0], [0, 0.98, -0.2], 0.009, I);
      stick(b, [0, 0.98, -0.2], [0, 0.9, -0.2], 0.004, I);
      for (const y of [0.66, 0.88]) drum(b, [0, y, -0.2], [0, y + 0.02, -0.2], 0.075, I, 6);
      for (let i = 0; i < 4; i++) {
        const [x, z] = [Math.cos(i * 1.57) * 0.062, Math.sin(i * 1.57) * 0.062 - 0.2];
        stick(b, [x, 0.67, z], [x, 0.89, z], 0.006, I);
      }
      drum(b, [0, 0.68, -0.2], [0, 0.78, -0.2], 0.022, { ...T, thin: 0.8 }, 6);
    },
    grips: [{ at: [0, 0, 0], r: 0.0155 }],
    end: [0, 0.95, 0],
    glow: [0, 0.8, -0.2], // where its flame is, for whoever makes the light
  },
  // Held where they stand, not carried: whoever draws them says where they are (`holds`, see uses.js). The shafts of cart() in homes.js.
  cart: { grips: [1, -1].map(s => ({ at: [s * 0.36, 0.895, -1.76], way: [0, 0, -1], r: 0.021, free: [-0.12, 0.2] })), end: [0, 0, 0] }, // prettier-ignore
  ...FARM,
  ...HOUSE,
  ...CAMP,
  ...TOYS,
  ...DRILL,
  ...MEALS,
  ...BEES,
  ...PIGEONS,
  ...STREET,
  ...ROAD,
  ...CRAFT,
  ...BOWS,
  ...WORN,
  ...AIDS,
  ...DOORS,
};

const shapes = {};
// The shape of a thing, built once. half: for what is in two parts.
export function shapeOf(name, half = 0) {
  const k = name + half;
  if (!shapes[k]) {
    const b = new Mason(0.31 + 0.07 * half);
    THINGS[name].build(b, half);
    shapes[k] = b.geometry();
  }
  return shapes[k];
}

// The same shape for another crowd: with one between them, the graphics chip would be told anew where everything in it lies each time the crowd changes.
function alike(g) {
  const o = new THREE.BufferGeometry();
  o.setIndex(g.index);
  for (const k in g.attributes) o.setAttribute(k, g.attributes[k]);
  return o;
}

// Every thing in every hand of a crowd: one draw for each kind there is. begin(), add(name, T, open) for each, end().
export class Held {
  constructor(stage, mat, max = 48, into = null) {
    Object.assign(this, { stage, mat, max, into, kinds: new Map(), base: { x: 0, y: 0, z: 0 } });
    this.m = new THREE.Matrix4();
    this.q = new THREE.Matrix4();
  }
  begin() {
    const { eye } = this.stage;
    Object.assign(this.base, { x: eye.x, y: eye.y, z: eye.z });
    for (const k of this.kinds.values()) k.n = 0;
  }
  // T: where it is in the world, as turned() and grips.js have it; k: how large; open: how far shears are open, as an angle.
  add(name, { at, X, Y, Z }, k = 1, open = 0) {
    if (THINGS[name].bare) return;
    const { base: b, m, q } = this;
    for (let half = 0; half < (THINGS[name].parts ?? 1); half++) {
      let e = this.kinds.get(name + half);
      if (!e) {
        const o = new THREE.InstancedMesh(alike(shapeOf(name, half)), this.mat, this.max);
        o.frustumCulled = false;
        o.renderOrder = 1;
        this.stage.put(o, this.base, !this.into);
        this.into?.add(o);
        this.kinds.set(name + half, (e = { o, n: 0 }));
      }
      if (e.n >= this.max) return;
      m.set(X[0] * k, Y[0] * k, Z[0] * k, at[0] - b.x, X[1] * k, Y[1] * k, Z[1] * k, at[1] - b.y, X[2] * k, Y[2] * k, Z[2] * k, at[2] - b.z, 0, 0, 0, 1); // prettier-ignore
      if (open) m.multiply(q.makeRotationZ(half ? open : -open));
      e.o.setMatrixAt(e.n++, m);
    }
  }
  end() {
    for (const { o, n } of this.kinds.values()) {
      o.count = n;
      o.visible = n > 0;
      handed(o.instanceMatrix, n);
    }
  }
}
