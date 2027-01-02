// What people have a weakness for, and what that leaves standing about at home: dice and a wall of tallies, a cat, a cello nobody can play, eleven empty jugs, a chair
// that has been nearly finished for two years. Every household has one, some two; who lives there says which are likely (fits), and their number which it is.
//   habitsOf(who, q) → [name…]     q(i): a number from 0 to 1 for this household
//   HABITS[name] = { fits(who) how likely, stand: pieces on the floor, hang: on a wall, from: under the roof, near: 'fire', 'light' or 'bed' if it matters where }
// PIECES and HANGS are added to those of household.js, and arranged like all the others: so none stands in the way, and no two houses have it in one place.
import { hash } from './random.js';
import { put, stick, rag, sack, wheel, rock } from './goods.js';
import { IRON, STRAW, WOOD, STONE } from './homes.js';
import * as F from './furniture.js';
import { CARVED, shavings } from './whittle.js';
import { DYE, HUNG, cheese, shoes } from './homely.js';
import { cask, woven } from './stores.js';

const { floor, sin, cos, PI, min, max } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  iron = { mat: IRON, ...no },
  q = (k, i) => hash(floor(k * 7919), i, 2050),
  pick = (l, u) => l[floor(u * l.length * 0.9999)],
  CHALK = rag(DYE.bone),
  ball = (b, x, y, z, r, m, flat = 1) =>
    F.drum(b, [x, y, z], [x, y + 2 * r * flat, z], r, { ...m, thin: 0.75 }, 8);

// A small beast asleep, nose to tail: what one sees is a cushion with ears.
function curled(b, k, s, dyes) {
  const m = rag(pick(dyes, q(k, 1)));
  for (let i = 0; i < 9; i++) {
    const a = 0.5 + i * 0.6,
      r = s * (0.36 - 0.012 * i);
    ball(b, cos(a) * r * 0.55, 0, sin(a) * r * 0.55, s * (0.27 - 0.014 * i), m);
  }
  const [x, z] = [cos(0.1) * s * 0.42, sin(0.1) * s * 0.42];
  ball(b, x, 0.02, z, s * 0.15, m);
  for (const e of [-1, 1])
    b.block(x + e * s * 0.07, s * 0.27, z, s * 0.07, s * 0.1, s * 0.03, { ...m, tx: 0.2 });
}
function hen(b, k) {
  const m = rag(pick([DYE.rust, DYE.bone, DYE.clay, DYE.soot], q(k, 1)));
  ball(b, 0, 0, 0, 0.11, m, 0.8);
  b.block(0, 0.1, 0.12, 0.05, 0.13, 0.03, { ...m, pitch: -0.6 });
  F.drum(b, [0, 0.12, -0.07], [0, 0.24, -0.11], 0.034, m, 6);
  b.block(0, 0.24, -0.115, 0.012, 0.035, 0.045, rag(DYE.madder));
  b.block(0, 0.2, -0.15, 0.012, 0.012, 0.03, rag(DYE.ochre));
}
const jugs = (b, k, n, W, D) => {
  for (let i = 0; i < n; i++) {
    const o = put(b, (q(k, i) - 0.5) * W, 0, (q(k, 20 + i) - 0.5) * D, q(k, 40 + i) * 6);
    if (q(k, 60 + i) < 0.3) {
      // where it rolled
      F.drum(o, [-0.09, 0.07, 0], [0.09, 0.07, 0], 0.065, { ...rag(DYE.clay), thin: 0.8 }, 8);
      F.drum(o, [0.09, 0.07, 0], [0.15, 0.07, 0], 0.03, rag(DYE.clay), 6);
    } else F.jug(o, q(k, 80 + i));
  }
};
const post = (b, x, z, h, r = 0.03) => stick(b, [x, 0, z], [x, h, z], r, w);

export const PIECES = {
  gaming: {
    w: 0.6, d: 0.6, top: 0.55,
    draw(b, k) {
      cask(put(b, 0, 0, 0, k), k, { solid: false, high: 0.9 });
      const o = put(b, 0, 0.92, 0, k * 6);
      F.dice(put(o, 0.05, 0, 0.03), k, 2 + floor(2 * q(k, 2)));
      F.beaker(put(o, -0.12, 0, 0.06), k);
      for (let i = 0; i < 4 + 4 * q(k, 3); i++) F.drum(o, [0.1 * cos(i * 2), 0.004 * (i % 3), 0.1 * sin(i * 2) - 0.05], [0.1 * cos(i * 2), 0.004 * (i % 3) + 0.004, 0.1 * sin(i * 2) - 0.05], 0.013, iron, 6);
    },
  },
  empties: { w: 1.1, d: 0.5, draw: (b, k) => jugs(b, k, 6 + floor(7 * q(k, 90)), 0.9, 0.32) },
  keg: {
    w: 0.8, d: 0.6, top: 0.9,
    draw(b, k) {
      for (const e of [-0.24, 0.24]) b.block(e, 0, 0, 0.08, 0.34, 0.5, w);
      F.drum(b, [-0.34, 0.6, 0], [0.34, 0.6, 0], 0.26, { ...w, seed: k }, 12);
      for (const e of [-0.22, 0.22]) F.drum(b, [e - 0.02, 0.6, 0], [e + 0.02, 0.6, 0], 0.272, iron, 12);
      stick(b, [0.2, 0.42, -0.24], [0.2, 0.42, -0.36], 0.018, w);
      F.mug(put(b, 0.2, 0, -0.33), k);
    },
  },
  drum: {
    w: 0.6, d: 0.55,
    draw(b, k) {
      F.drum(b, [0, 0, 0], [0, 0.42, 0], 0.22, { ...w, seed: k }, 14);
      F.drum(b, [0, 0.42, 0], [0, 0.435, 0], 0.235, rag(DYE.bone), 14);
      for (let i = 0; i < 7; i++) stick(b, [0.23 * cos(i * 0.9), 0.41, 0.23 * sin(i * 0.9)], [0.23 * cos(i * 0.9 + 0.45), 0.05, 0.23 * sin(i * 0.9 + 0.45)], 0.006, rag(DYE.straw));
      for (const e of [-1, 1]) stick(b, [e * 0.03 - 0.1, 0.445, -0.1], [e * 0.06 + 0.1, 0.45, 0.12], 0.009, w);
    },
  },
  cat: {
    w: 0.55, d: 0.5,
    draw(b, k) {
      F.drum(b, [0, 0, 0], [0, 0.12, 0], 0.24, { mat: STRAW, ...no, thin: 1.12, seed: k }, 12);
      curled(put(b, 0, 0.09, 0, k * 6), k, 0.42, [DYE.soot, DYE.rust, DYE.ash, DYE.bone]);
      F.bowl(put(b, 0.36, 0, -0.16), k);
    },
  },
  dog: {
    w: 0.95, d: 0.7,
    draw(b, k) {
      b.block(0, 0, 0, 0.85, 0.035, 0.6, { ...rag(DYE.clay), yaw: 0.1, seed: k });
      curled(put(b, 0, 0.03, 0, k * 6), k, 0.78, [DYE.rust, DYE.soot, DYE.clay, DYE.straw]);
      stick(b, [0.42, 0.03, -0.24], [0.56, 0.03, -0.2], 0.016, rag(DYE.bone));
    },
  },
  hens: {
    w: 1, d: 0.55, top: 0.75,
    draw(b, k) {
      b.block(0, 0, 0, 0.92, 0.05, 0.48, w);
      b.block(0, 0.58, 0, 0.96, 0.04, 0.5, { ...w, seed: k });
      for (let i = 0; i < 8; i++) stick(b, [-0.44 + i * 0.126, 0.03, -0.22], [-0.44 + i * 0.126, 0.6, -0.22], 0.011, w);
      for (const e of [-0.44, 0.44]) b.block(e, 0, 0, 0.03, 0.6, 0.48, w);
      F.straw(put(b, 0, 0.05, 0), 0.8, 0.36, k);
      for (let i = 0; i < 2; i++) hen(put(b, -0.2 + 0.42 * i, 0.07, 0.04, (q(k, i) - 0.5) * 2), q(k, 5 + i));
      hen(put(b, 0.1, 0.62, 0.05, 1 + k), q(k, 9)); // one is always out
    },
  },
  carver: {
    w: 0.95, d: 0.6, top: 0.7,
    draw(b, k) {
      F.drum(b, [-0.2, 0, 0], [-0.2, 0.44, 0], 0.2, { ...w, seed: k }, 10);
      const l = Object.keys(CARVED);
      for (let i = 0; i < 3 + 3 * k; i++) CARVED[pick(l, q(k, i))](put(b, i < 2 ? -0.28 + 0.17 * i : 0.12 + 0.13 * (i - 2), i < 2 ? 0.44 : 0, i < 2 ? 0 : 0.12 - 0.2 * (i % 2), q(k, 9 + i) * 6));
      shavings(put(b, 0.05, 0, -0.1), 18, 0.32);
    },
  },
  hoard: {
    w: 1.35, d: 0.75, tall: true,
    draw(b, k) {
      // everything might come in useful
      for (let i = 0; i < 3; i++) b.block(-0.35 + 0.4 * i, 0, 0.12, 0.38, 0.32 + 0.12 * q(k, i), 0.4, { ...w, yaw: 0.2 * (q(k, 3 + i) - 0.5), seed: q(k, 6 + i) });
      wheel(put(b, 0.36, 0.34, 0.26, 0.1), 0.42, 0.22, 3);
      sack(put(b, -0.42, 0.38, 0.1, 1), 14);
      for (let i = 0; i < 5; i++) b.block(-0.1 + 0.1 * q(k, 20 + i), 0.42 + i * 0.05, 0.1, 0.42, 0.055, 0.34, { ...rag(floor(13 * q(k, 12 + i))), yaw: q(k, 30 + i) - 0.5 });
      woven(put(b, 0.1, 0, -0.18, 2), k, { form: 'market' });
      jugs(put(b, 0.42, 0, -0.18), k, 3, 0.3, 0.2);
      for (let i = 0; i < 4; i++) stick(b, [-0.6 + 0.07 * i, 0, 0.05], [-0.62 + 0.1 * i, 1.2 + 0.5 * q(k, 40 + i), 0.33], 0.018, w);
    },
  },
  potherbs: {
    w: 1.1, d: 0.4, top: 0.75,
    draw(b, k) {
      b.block(0, 0.3, 0, 1.05, 0.045, 0.3, { ...w, seed: k });
      for (const e of [-0.42, 0.42]) b.block(e, 0, 0, 0.05, 0.3, 0.26, w);
      for (let i = 0; i < 5; i++) {
        const o = put(b, -0.42 + 0.21 * i, i % 2 && k > 0.5 ? 0 : 0.345, i % 2 && k > 0.5 ? -0.1 : 0, q(k, i) * 6),
          h = 0.14 + 0.2 * q(k, 10 + i);
        F.drum(o, [0, 0, 0], [0, 0.13, 0], 0.062, { ...rag(DYE.clay), thin: 1.25 }, 9);
        for (let j = 0; j < 7; j++) stick(o, [0, 0.11, 0], [0.09 * cos(j * 0.95), 0.12 + h * (0.6 + 0.4 * q(k, 30 + j)), 0.09 * sin(j * 0.95)], 0.008, { ...rag(pick([DYE.moss, DYE.olive], q(k, 50 + i))), thin: 2.4 });
      }
    },
  },
  oldarms: {
    w: 0.6, d: 0.6, tall: true,
    draw(b, k) {
      post(b, 0, 0, 1.35);
      stick(b, [-0.24, 1.12, 0], [0.24, 1.12, 0], 0.022, w);
      b.block(0, 0.62, 0, 0.42, 0.54, 0.24, { ...rag(pick([DYE.madder, DYE.slate, DYE.wine], q(k, 1))), tx: 1.15 });
      F.drum(b, [0, 1.36, 0], [0, 1.52, 0], 0.12, { ...iron, thin: 0.7 }, 10);
      F.drum(b, [0, 1.34, 0], [0, 1.37, 0], 0.145, iron, 10);
      for (const e of [-1, 1]) stick(b, [0, 0.06, 0], [e * 0.24, 0, 0.16 * e], 0.025, w);
      shoes(put(b, 0.05, 0, -0.2), k, 1.1, 1);
    },
  },
  press: {
    w: 0.9, d: 0.55, top: 1.1,
    draw(b, k) {
      b.block(0, 0.42, 0, 0.8, 0.06, 0.46, w);
      for (const x of [-0.34, 0.34]) post(b, x, 0, 1.05, 0.035);
      b.block(0, 0.96, 0, 0.8, 0.07, 0.1, w);
      F.drum(b, [0, 0.48, 0], [0, 0.6, 0], 0.15, rag(DYE.bone), 12);
      b.block(0, 0.61, 0, 0.34, 0.04, 0.34, w);
      rock(put(b, 0, 0.72, 0), 0.13, floor(k * 9), false);
      for (let i = 0; i < 3; i++) cheese(put(b, -0.26 + 0.26 * i, 0, -0.02, i), q(k, i));
    },
  },
  brewing: {
    w: 1, d: 0.7, top: 0.8,
    draw(b, k) {
      F.drum(b, [-0.12, 0, 0], [-0.12, 0.6, 0], 0.3, { ...w, seed: k, thin: 1.12 }, 14);
      F.drum(b, [-0.12, 0.55, 0], [-0.12, 0.57, 0], 0.31, rag(DYE.straw), 14);
      stick(b, [-0.02, 0.5, 0.05], [0.26, 1.15, 0.2], 0.018, w);
      sack(put(b, 0.34, 0, 0.08, k), 14);
      F.beaker(put(b, 0.3, 0, -0.22), k);
    },
  },
  skeps: {
    w: 1, d: 0.6, top: 0.75,
    draw(b, k) {
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < (j ? 3 + floor(4 * k) : 7); i++) F.drum(b, [-0.22 + 0.46 * j, i * 0.062, 0.05], [-0.22 + 0.46 * j, i * 0.062 + 0.066, 0.05], 0.21 * (j ? 1 : cos(i * 0.2)), { mat: STRAW, ...no, seed: q(k, i) }, 12);
      for (let i = 0; i < 3; i++) F.drum(b, [-0.05 + 0.13 * i, 0, -0.2], [-0.05 + 0.13 * i, 0.12, -0.2], 0.05, rag(DYE.ochre), 8);
    },
  },
  halfchair: {
    w: 0.9, d: 0.75, top: 1,
    draw(b, k) {
      // nearly finished
      F.chair(put(b, 0, 0, 0.05, 0.3 + k), k);
      for (let i = 0; i < 3; i++) stick(b, [-0.36, 0.02 + 0.04 * i, -0.2 + 0.05 * i], [0.24, 0.02 + 0.04 * i, -0.3 + 0.05 * i], 0.022, w);
      shavings(put(b, 0.1, 0, -0.1), 26, 0.4);
      stick(b, [0.1, 0.47, 0], [0.1, 0.49, 0.22], 0.016, iron);
    },
  },
  halfboat: {
    w: 2.1, d: 0.85, top: 0.9,
    draw(b, k) {
      for (const x of [-0.6, 0.6]) {
        b.block(x, 0.36, 0, 0.07, 0.07, 0.7, w);
        for (const e of [-1, 1]) stick(b, [x, 0.38, e * 0.24], [x + 0.03, 0, e * 0.34], 0.028, w);
      }
      stick(b, [-0.98, 0.52, 0], [0.98, 0.52, 0], 0.035, w);
      for (let i = 0; i < 7; i++) {
        const x = -0.8 + i * 0.266,
          s = 0.34 * Math.sqrt(1 - (x / 1.05) ** 2);
        for (const e of [-1, 1]) {
          stick(b, [x, 0.5, 0], [x, 0.56, e * s * 0.8], 0.017, w);
          stick(b, [x, 0.56, e * s * 0.8], [x, 0.82, e * s], 0.017, w);
          if (i && (e < 0 || i < 3 + 3 * k)) stick(b, [x, 0.82, e * s], [x - 0.266, 0.82, e * 0.34 * Math.sqrt(1 - ((x - 0.266) / 1.05) ** 2)], 0.02, w);
        }
      }
    },
  },
  stones: {
    w: 1.3, d: 0.5,
    draw(b, k) {
      // each a little heavier than the one before
      let x = -0.55;
      for (let i = 0; i < 5; i++) {
        const r = 0.07 + 0.026 * i;
        rock(put(b, x + r, r * 0.7, 0.06 * (q(k, i) - 0.5), i), r, i + floor(k * 9), false);
        x += 2 * r + 0.03;
      }
    },
  },
  ferret: {
    w: 0.75, d: 0.5, top: 0.6,
    draw(b, k) {
      for (const y of [0.1, 0.46]) b.block(0, y, 0, 0.7, 0.03, 0.42, w);
      b.block(0.17, 0.1, 0, 0.36, 0.38, 0.42, { ...w, seed: k });
      for (let i = 0; i < 6; i++) stick(b, [-0.34 + i * 0.06, 0.12, -0.2], [-0.34 + i * 0.06, 0.47, -0.2], 0.007, iron);
      curled(put(b, -0.17, 0.13, 0.02, k), k, 0.24, [DYE.bone, DYE.straw]);
    },
  },
  books: {
    w: 0.6, d: 0.45, top: 0.7,
    draw(b, k) {
      F.stool(b, k);
      let y = 0.47;
      for (let i = 0; i < 3 + 3 * k; i++) {
        const h = 0.035 + 0.03 * q(k, i);
        b.block(0, y, 0, 0.26 - 0.04 * q(k, 9 + i), h, 0.2, { ...rag(pick([DYE.madder, DYE.moss, DYE.soot, DYE.wine, DYE.indigo], q(k, 20 + i))), yaw: 0.6 * (q(k, 30 + i) - 0.5) });
        y += h;
      }
      F.candle(put(b, 0, y, 0), k);
    },
  },
  merels: {
    w: 0.75, d: 0.7, top: 0.5,
    draw(b, k) {
      // two who play every evening, and neither puts it away
      b.block(0, 0, 0, 0.42, 0.4, 0.42, { ...w, seed: k });
      const L = (x, z, a, c) => stick(b, [x, 0.402, z], [a, 0.402, c], 0.004, CHALK);
      for (const s of [0.17, 0.11, 0.05]) for (let i = 0; i < 4; i++) L(s * [-1, 1, 1, -1][i], s * [-1, -1, 1, 1][i], s * [1, 1, -1, -1][i], s * [-1, 1, 1, -1][i]);
      for (let i = 0; i < 9; i++) F.drum(b, [pick([-0.17, 0, 0.17], q(k, i)), 0.4, pick([-0.17, 0.17, 0.11], q(k, 10 + i))], [pick([-0.17, 0, 0.17], q(k, i)), 0.415, pick([-0.17, 0.17, 0.11], q(k, 10 + i))], 0.016, i % 2 ? CHALK : rag(DYE.soot), 7);
    },
  },
  mending: {
    w: 0.7, d: 0.55,
    draw(b, k) {
      woven(put(b, -0.1, 0, 0, k), k, { form: 'bushel', size: 0.85 });
      for (let i = 0; i < 6; i++) b.block(-0.1 + 0.12 * (q(k, i) - 0.5), 0.2 + 0.035 * i, 0.12 * (q(k, 9 + i) - 0.5), 0.24, 0.045, 0.2, { ...rag(floor(13 * q(k, 19 + i))), yaw: q(k, 29 + i) * 3 });
      F.drum(b, [0.24, 0, -0.1], [0.24, 0.07, -0.1], 0.035, rag(floor(13 * k)), 8);
      shoes(put(b, 0.2, 0, 0.12, 1), k, 1, 0.2);
    },
  },
  // What somebody had from a far land (faraway.js), and what their grandchildren still have standing about.
  shoerow: {
    w: 1, d: 0.4,
    draw(b, k, h) {
      b.block(0, 0, 0, 0.95, 0.03, 0.36, { mat: STRAW, ...no, seed: k });
      for (let i = 0; i < min(5, max(2, h?.heads ?? 3)); i++) shoes(put(b, -0.36 + 0.18 * i, 0.03, 0.02), q(k, i), 0.75 + 0.25 * q(k, 9 + i), 1);
    },
  },
  handjug: {
    w: 0.55, d: 0.5, top: 0.75,
    draw(b, k) {
      F.stool(b, k);
      F.drum(b, [0, 0.45, 0], [0, 0.5, 0], 0.15, { ...rag(DYE.rust), seed: k, thin: 1.35 }, 14);
      F.jug(put(b, 0.02, 0.48, 0, 2), k);
      b.block(0.19, 0.3, 0, 0.02, 0.2, 0.16, CHALK);
    },
  },
  handtable: {
    w: 1.5, d: 1.2,
    draw(b, k) {
      for (const [x, z] of [[-0.56, 0], [0.56, 0], [0, 0.42], [0, -0.42]]) b.block(x, 0, z, 0.36, 0.05, 0.36, { ...rag(pick([DYE.indigo, DYE.straw, DYE.moss], k)), yaw: 0.2 * (q(k, 3) - 0.5) });
      b.block(0, 0.24, 0, 0.72, 0.035, 0.46, { ...w, seed: k });
      for (const x of [-0.3, 0.3]) for (const z of [-0.17, 0.17]) b.block(x, 0, z, 0.045, 0.24, 0.045, w);
      for (let i = 0; i < 3; i++) F.bowl(put(b, -0.22 + 0.22 * i, 0.275, 0.1 * (i % 2) - 0.05), q(k, 5 + i), i < 2);
    },
  },
  farrug: {
    w: 1.7, d: 1.15,
    draw(b, k) {
      const [a, c, e] = [[DYE.madder, DYE.indigo, DYE.bone], [DYE.wine, DYE.ochre, DYE.soot], [DYE.teal, DYE.madder, DYE.straw]][floor(3 * k) % 3];
      b.block(0, 0, 0, 1.6, 0.016, 1.05, rag(a));
      b.block(0, 0.004, 0, 1.36, 0.016, 0.82, rag(c));
      b.block(0, 0.008, 0, 1.24, 0.016, 0.7, rag(a));
      for (let i = 0; i < 3; i++) for (const y of [0, 1]) b.block(-0.4 + 0.4 * i, 0.012 + 0.003 * y, 0, 0.27 - 0.12 * y, 0.016, 0.27 - 0.12 * y, { ...rag(y ? c : e), yaw: PI / 4 });
      for (const x of [-0.82, 0.82]) for (let i = 0; i < 12; i++) b.block(x, 0, -0.48 + 0.087 * i, 0.07, 0.01, 0.018, rag(e));
    },
  },
  ownstools: {
    w: 1.1, d: 0.45, top: 0.45,
    draw(b, k) {
      for (let i = 0; i < 3; i++) {
        const x = -0.35 + 0.35 * i,
          y = 0.24 + 0.1 * q(k, i);
        F.drum(b, [x, 0, 0], [x, 0.05, 0], 0.14, { ...w, seed: q(k, 4) }, 12);
        for (let j = 0; j < 4; j++) stick(b, [x + 0.09 * cos(j * 1.57 + i), 0.05, 0.09 * sin(j * 1.57 + i)], [x + 0.1 * cos(j * 1.57 + i + 0.6), y, 0.1 * sin(j * 1.57 + i + 0.6)], 0.02, w);
        F.drum(b, [x, y, 0], [x, y + 0.05, 0], 0.15, { ...w, seed: q(k, 7 + i), thin: 1.1 }, 12);
      }
    },
  },
  furbench: {
    w: 1.9, d: 0.85, top: 0.5,
    draw(b, k) {
      b.block(0, 0, 0, 1.85, 0.34, 0.8, { ...w, seed: k });
      for (let i = 0; i < 6; i++) b.block(-0.75 + 0.3 * i, 0.33, 0.04 * (q(k, i) - 0.5), 0.44, 0.06 + 0.03 * q(k, 10 + i), 0.74, { ...rag(pick([DYE.soot, DYE.ash, DYE.bone, DYE.rust], q(k, 20 + i))), yaw: 0.5 * (q(k, 30 + i) - 0.5), tx: 0.92, tz: 0.9 });
    },
  },
  farkettle: {
    w: 0.65, d: 0.5, top: 0.6,
    draw(b, k) {
      b.block(0, 0.2, 0, 0.58, 0.03, 0.4, { ...w, seed: k });
      for (const x of [-0.24, 0.24]) b.block(x, 0, 0, 0.03, 0.2, 0.36, w);
      F.drum(b, [-0.1, 0.23, 0], [-0.1, 0.36, 0], 0.1, { ...iron, thin: 0.75 }, 12);
      F.drum(b, [-0.1, 0.36, 0], [-0.1, 0.385, 0], 0.03, iron, 8);
      stick(b, [-0.01, 0.28, 0], [0.07, 0.35, 0], 0.014, iron);
      for (let i = 0; i < 6; i++) stick(b, [-0.1 + 0.1 * cos(i * PI / 6), 0.34 + 0.12 * sin(i * PI / 6), 0], [-0.1 + 0.1 * cos((i + 1) * PI / 6), 0.34 + 0.12 * sin((i + 1) * PI / 6), 0], 0.007, iron);
      for (let i = 0; i < 3; i++) F.drum(b, [0.17, 0.23, -0.12 + 0.12 * i], [0.17, 0.27, -0.12 + 0.12 * i], 0.026, { ...rag(pick([DYE.bone, DYE.teal, DYE.rust], k)), thin: 1.4 }, 10);
    },
  },
  deeptub: {
    w: 1, d: 1, top: 0.9,
    draw(b, k) {
      F.drum(b, [0, 0, 0], [0, 0.78, 0], 0.44, { ...w, seed: k, thin: 1.06 }, 18);
      for (const y of [0.14, 0.6]) F.drum(b, [0, y, 0], [0, y + 0.035, 0], 0.455 + 0.02 * y, rag(DYE.straw), 18);
      F.drum(b, [0, 0.72, 0], [0, 0.785, 0], 0.42, rag(DYE.slate), 18); // the water, nearly to the rim
      b.block(0.1, 0.79, 0, 0.14, 0.02, 0.96, { ...w, yaw: 0.15 });
      b.block(0.1, 0.81, 0.15, 0.12, 0.03, 0.18, CHALK);
      F.stool(put(b, -0.1, 0, -0.62, k), k);
    },
  },
  farcushion: {
    w: 0.7, d: 0.7,
    draw(b, k) {
      b.block(0, 0, 0, 0.66, 0.025, 0.66, { mat: STRAW, ...no, seed: k });
      F.drum(b, [0, 0.025, 0], [0, 0.14, 0], 0.19, { ...rag(pick([DYE.wine, DYE.indigo, DYE.soot], k)), thin: 0.92 }, 14);
      F.bowl(put(b, 0.27, 0.025, 0.2), k);
    },
  },
}; // prettier-ignore

const board = (b, y, W, H, dye) => b.block(0, y, -0.03, W, H, 0.03, dye === undefined ? w : rag(dye));
export const HANGS = {
  tally: {
    w: 0.9, lo: 0.95, hi: 1.75,
    draw(b, k) {
      // who owes whom, in fives
      for (let j = 0; j < 4; j++)
        for (let i = 0, n = 3 + floor(12 * q(k, j)); i < n; i++) {
          const x = -0.4 + 0.045 * i + 0.03 * floor(i / 5),
            y = 1.65 - 0.19 * j;
          if (i % 5 === 4) stick(b, [x - 0.18, y - 0.1, -0.006], [x - 0.02, y, -0.006], 0.005, CHALK);
          else stick(b, [x, y - 0.11, -0.006], [x + 0.01 * (q(k, 50 + i) - 0.5), y, -0.006], 0.005, CHALK);
        }
    },
  },
  lute: {
    w: 0.6, lo: 0.8, hi: 1.9,
    draw(b, k) {
      F.drum(b, [0, 1.12, -0.03], [0, 1.12, -0.1], 0.17, { ...w, seed: k, thin: 1.06 }, 14);
      F.drum(b, [0, 1.27, -0.04], [0, 1.27, -0.1], 0.1, { ...w, seed: k }, 10);
      F.drum(b, [0, 1.12, -0.1], [0, 1.12, -0.103], 0.045, rag(DYE.soot), 10);
      stick(b, [0, 1.3, -0.085], [0, 1.74, -0.075], 0.021, w);
      b.block(0, 1.72, -0.06, 0.07, 0.12, 0.03, w);
      for (const x of [-0.009, 0, 0.009]) stick(b, [x, 1.02, -0.107], [x, 1.74, -0.1], 0.0015, CHALK);
      stick(b, [0, 1.84, 0], [0, 1.82, -0.08], 0.01, iron);
      if (k > 0.5) for (let i = 0; i < 5; i++) stick(b, [0.22 + 0.03 * i, 1.5, -0.03], [0.22 + 0.03 * i, 1.32 + 0.03 * i, -0.03], 0.011, w); // and a set of pipes
    },
  },
  finds: {
    w: 1, lo: 1.3, hi: 1.75,
    draw(b, k) {
      b.block(0, 1.32, -0.08, 0.95, 0.025, 0.15, { ...w, seed: k });
      for (let i = 0; i < 9; i++) {
        const o = put(b, -0.42 + 0.105 * i, 1.345, -0.08, q(k, i) * 6),
          u = q(k, 20 + i);
        if (u < 0.35) F.drum(o, [0, 0, 0], [0.02, 0.05, 0], 0.03, { ...rag(pick([DYE.bone, DYE.clay, DYE.ash], q(k, 40 + i))), thin: 0.3 }, 7);
        else if (u < 0.65) rock(o, 0.03 + 0.02 * q(k, 50 + i), i, false);
        else if (u < 0.85) b.block(-0.42 + 0.105 * i, 1.345, -0.08, 0.012, 0.2, 0.03, { ...rag(pick([DYE.soot, DYE.teal, DYE.bone, DYE.ash], q(k, 60 + i))), roll: 0.3 * (q(k, 70 + i) - 0.5), tx: 0.4 });
        else ball(o, 0, 0, 0, 0.032, { mat: STONE, ...no });
      }
    },
  },
  starwheel: {
    w: 0.9, lo: 0.95, hi: 1.85,
    draw(b, k) {
      // the nights of one year, and where the bright one stood
      F.drum(b, [0, 1.4, 0], [0, 1.4, -0.02], 0.42, rag(DYE.indigo), 24);
      for (const r of [0.38, 0.26, 0.14])
        for (let i = 0; i < 20; i++) stick(b, [r * cos(i * PI / 10), 1.4 + r * sin(i * PI / 10), -0.023], [r * cos((i + 1) * PI / 10), 1.4 + r * sin((i + 1) * PI / 10), -0.023], 0.003, CHALK);
      for (let i = 0; i < 22; i++) {
        const a = q(k, i) * 6.3,
          r = 0.05 + 0.34 * q(k, 30 + i);
        F.drum(b, [r * cos(a), 1.4 + r * sin(a), -0.02], [r * cos(a), 1.4 + r * sin(a), -0.027], 0.006 + 0.009 * q(k, 60 + i), rag(DYE.straw), 5);
      }
    },
  },
  letters: {
    w: 0.9, lo: 1, hi: 1.8,
    draw(b, k) {
      for (let i = 0; i < 5 + 4 * k; i++) {
        const o = put(b, -0.36 + 0.24 * (i % 4) + 0.05 * q(k, i), 1.1 + 0.27 * floor(i / 4) + 0.06 * q(k, 9 + i), -0.004 - 0.003 * i),
          a = 0.24 * (q(k, 19 + i) - 0.5);
        o.block(0, 0, 0, 0.16, 0.22, 0.003, { ...rag(DYE.bone), roll: a });
        for (let j = 0; j < 5; j++) o.block(0, 0.04 + 0.032 * j, -0.003, 0.1 - 0.04 * q(k, 40 + i * 5 + j), 0.006, 0.002, { ...rag(DYE.soot), roll: a });
      }
    },
  },
  bigfish: {
    w: 1.35, lo: 1.15, hi: 1.8,
    draw(b, k) {
      board(b, 1.2, 1.25, 0.48);
      const m = rag(pick([DYE.ash, DYE.olive, DYE.slate], q(k, 1)));
      for (let i = 0; i < 9; i++) b.block(-0.36 + 0.09 * i, 1.44 - 0.15 * sin((i + 0.7) * 0.33) * 1.05, -0.055, 0.094, 0.3 * sin((i + 0.7) * 0.33), 0.05, m);
      b.block(0.48, 1.3, -0.055, 0.14, 0.28, 0.025, { ...m, tx: 1.7 });
      F.drum(b, [-0.32, 1.46, -0.08], [-0.32, 1.46, -0.086], 0.014, CHALK, 7);
      for (let i = 0; i < 6; i++) b.block(-0.5 + 0.2 * i, 1.215, -0.048, 0.008, i % 2 ? 0.03 : 0.05, 0.004, CHALK); // and how long it was
    },
  },
  sign: {
    w: 0.95, lo: 1, hi: 1.75,
    draw(b, k) {
      // some innkeeper is still looking for it
      b.block(0, 1.08, -0.04, 0.8, 0.56, 0.04, { ...rag(pick([DYE.moss, DYE.wine, DYE.indigo], q(k, 1))), glyph: 2 + floor(8 * q(k, 2)), roll: 0.1 * (q(k, 3) - 0.5) });
      for (const y of [1.06, 1.62]) b.block(0, y, -0.05, 0.86, 0.04, 0.05, { ...w, roll: 0.1 * (q(k, 3) - 0.5) });
      for (const x of [-0.3, 0.3]) stick(b, [x, 1.66, -0.04], [x, 1.74, -0.04], 0.008, iron);
    },
  },
  handprints: {
    w: 1.2, lo: 0.8, hi: 1.75,
    draw(b, k, h) {
      const n = min(9, 3 + (h.heads ?? 2) + floor(3 * k));
      for (let i = 0; i < n; i++) {
        const s = 0.55 + 0.5 * q(k, i),
          o = put(b, -0.48 + 0.96 * q(k, 10 + i), 0.9 + 0.7 * q(k, 20 + i), -0.006),
          m = rag(pick([DYE.madder, DYE.ochre, DYE.soot, DYE.bone], q(k, 30 + (i % 4))));
        o.block(0, 0, 0, 0.075 * s, 0.085 * s, 0.003, m);
        for (let j = 0; j < 4; j++) o.block((j - 1.5) * 0.021 * s, 0.085 * s, 0, 0.015 * s, (0.06 + 0.02 * sin(j)) * s, 0.003, { ...m, roll: (1.5 - j) * 0.1 });
        o.block(-0.055 * s, 0.03 * s, 0, 0.05 * s, 0.016 * s, 0.003, { ...m, roll: 0.6 });
      }
    },
  },
  horseshoes: {
    w: 0.8, lo: 1.4, hi: 1.85,
    draw(b, k) {
      for (let j = 0, n = 1 + floor(3 * k); j < n; j++)
        for (let i = 0; i < 9; i++) {
          const a = -0.9 + (i * (PI + 1.8)) / 9,
            c = -0.9 + ((i + 1) * (PI + 1.8)) / 9,
            x = (j - (n - 1) / 2) * 0.25;
          stick(b, [x + 0.075 * cos(a + PI), 1.6 + 0.09 * sin(a + PI), -0.015], [x + 0.075 * cos(c + PI), 1.6 + 0.09 * sin(c + PI), -0.015], 0.012, iron);
        }
    },
  },
  map: {
    w: 1.15, lo: 0.95, hi: 1.75,
    draw(b, k) {
      b.block(0, 1, -0.012, 1.05, 0.7, 0.008, { ...rag(DYE.straw), roll: 0.03 * (k - 0.5) });
      let [x, y] = [-0.45, 1.1 + 0.4 * k];
      for (let i = 0; i < 9; i++) {
        const [X, Y] = [x + 0.1, min(1.62, Math.max(1.06, y + 0.24 * (q(k, i) - 0.5)))];
        stick(b, [x, y, -0.02], [X, Y, -0.02], 0.006, rag(i < 9 * q(k, 90) ? DYE.madder : DYE.teal));
        if (q(k, 20 + i) < 0.5) F.drum(b, [X, Y, -0.016], [X, Y, -0.026], 0.016, rag(DYE.soot), 6);
        [x, y] = [X, Y];
      }
      for (let i = 0; i < 5; i++) b.block(0.4 * (q(k, 40 + i) - 0.5) * 2, 1.1 + 0.5 * q(k, 50 + i), -0.02, 0.06, 0.05, 0.004, { ...rag(DYE.moss), tx: 0.05 });
    },
  },
  // And on the walls of those whose people came from far away (faraway.js).
  deadshelf: {
    w: 0.75, lo: 1.15, hi: 1.75,
    draw(b, k) {
      b.block(0, 1.2, -0.11, 0.66, 0.025, 0.2, { ...w, seed: k });
      for (const x of [-0.3, 0.3]) b.block(x, 1.06, -0.05, 0.03, 0.14, 0.09, w);
      F.bowl(put(b, 0.02, 1.225, -0.14), k, true);
      for (let i = 0; i < 2 + floor(3 * k); i++) b.block(-0.24 + 0.14 * i + (i > 1 ? 0.08 : 0), 1.225, -0.06, 0.055, 0.17 + 0.05 * q(k, i), 0.016, rag(pick([DYE.soot, DYE.wine, DYE.bone], q(k, 5 + i))));
      F.candle(put(b, 0.28, 1.225, -0.13), k);
    },
  },
  staffs: {
    w: 1.7, lo: 1.05, hi: 1.7,
    draw(b, k) {
      for (const x of [-0.5, 0.5]) b.block(x, 1.05, -0.04, 0.05, 0.6, 0.06, w);
      for (let i = 0; i < 3; i++) stick(b, [-0.78 + 0.05 * i, 1.16 + 0.18 * i, -0.085], [0.78 - 0.08 * i * k, 1.17 + 0.18 * i, -0.085], 0.016, { ...w, seed: q(k, i) });
    },
  },
  skinbag: {
    w: 0.55, lo: 0.6, hi: 1.6,
    draw(b, k) {
      const m = { ...rag(DYE.rust), seed: k };
      stick(b, [0, 1.6, 0], [0, 1.58, -0.09], 0.012, w);
      for (const e of [-1, 1]) stick(b, [0, 1.58, -0.08], [e * 0.1, 1.32, -0.12], 0.006, rag(DYE.straw));
      for (let i = 0; i < 7; i++) F.drum(b, [0, 0.74 + 0.085 * i, -0.14], [0, 0.825 + 0.085 * i, -0.14], 0.06 + 0.12 * sin(0.5 + i * 0.4), m, 10);
      stick(b, [0.02, 1.2, -0.14], [0.06, 1.66, -0.12], 0.014, w);
    },
  },
  mendedbowl: {
    w: 0.5, lo: 1.25, hi: 1.7,
    draw(b, k) {
      b.block(0, 1.3, -0.09, 0.42, 0.022, 0.17, w);
      F.drum(b, [0, 1.322, -0.09], [0, 1.43, -0.09], 0.07, { ...rag(pick([DYE.soot, DYE.teal, DYE.ash], k)), thin: 1.75 }, 14);
      let [x, y] = [-0.08, 1.345]; // where it broke, and nobody hides it
      for (let i = 0; i < 4; i++) {
        const X = x + 0.045, Y = 1.345 + 0.08 * q(k, 3 + i);
        stick(b, [x, y, -0.19 - 0.012 * (i % 2)], [X, Y, -0.195], 0.005, rag(DYE.ochre));
        [x, y] = [X, Y];
      }
    },
  },
  // What they had with them when they came, over the bed or the hearth: each household has wrapped and hung it in its own way.
  heirloom: {
    w: 1.25, lo: 1.35, hi: 1.75,
    draw(b, k) {
      for (const x of [-0.3, 0.3]) stick(b, [x, 1.46, 0], [x, 1.5, -0.09], 0.014, w);
      const m = rag(pick([DYE.wine, DYE.indigo, DYE.soot, DYE.straw], k));
      for (let i = 0; i < 9; i++) b.block(-0.48 + 0.12 * i, 1.5 + 0.05 * sin(i * 0.39), -0.07, 0.126, 0.06, 0.045, { ...m, roll: 0.07 * (4 - i) * 0.4 });
      for (const x of [-0.18, 0.2]) b.block(x, 1.53, -0.07, 0.03, 0.085, 0.06, rag(DYE.ochre));
    },
  },
}; // prettier-ignore

// From the far side of the world, in a smoky kitchen: red pods on a string, a lamp of paper, strips of cloth that say a prayer.
HUNG.pods = (b, k) => {
  for (let j = -1; j < 2; j++) {
    stick(b, [j * 0.1, 0, 0], [j * 0.1, -0.5, 0], 0.004, rag(DYE.straw));
    for (let i = 0; i < 11; i++) stick(b, [j * 0.1, -0.08 - 0.042 * i, 0], [j * 0.1 + 0.055 * cos(i * 2.4 + k * 6), -0.14 - 0.042 * i, 0.055 * sin(i * 2.4 + k * 6)], 0.011, rag(DYE.madder)); // prettier-ignore
  }
};
HUNG.paperlamp = (b, k) => {
  stick(b, [0, 0, 0], [0, -0.16, 0], 0.004, iron);
  for (let i = 0; i < 8; i++) F.drum(b, [0, -0.5 + 0.042 * i, 0], [0, -0.46 + 0.042 * i, 0], 0.07 + 0.075 * sin((i + 0.5) * 0.39), { ...rag(k < 0.6 ? DYE.bone : DYE.madder), thin: 1 }, 12); // prettier-ignore
  for (const y of [-0.52, -0.17]) F.drum(b, [0, y, 0], [0, y + 0.02, 0], 0.075, rag(DYE.soot), 12);
};
HUNG.strips = (b, k) => {
  stick(b, [-0.5, -0.03, 0], [0.5, -0.06, 0], 0.005, rag(DYE.straw));
  for (let i = 0; i < 9; i++) b.block(-0.44 + 0.11 * i, -0.3 - 0.05 * q(k, i), 0, 0.075, 0.25 + 0.05 * q(k, i), 0.004, rag([DYE.indigo, DYE.bone, DYE.madder, DYE.moss, DYE.ochre][i % 5])); // prettier-ignore
};

// One in a cage by the window. Hung like the hams (homely.js HUNG): 0 is the beam.
HUNG.cage = (b, k) => {
  stick(b, [0, 0, 0], [0, -0.2, 0], 0.005, iron);
  for (const y of [-0.24, -0.62]) F.drum(b, [0, y, 0], [0, y - 0.015, 0], 0.15, { ...w, seed: k }, 12);
  for (let i = 0; i < 12; i++)
    stick(
      b,
      [0.145 * cos(i * 0.524), -0.24, 0.145 * sin(i * 0.524)],
      [0.145 * cos(i * 0.524), -0.62, 0.145 * sin(i * 0.524)],
      0.004,
      w,
    );
  stick(b, [-0.13, -0.47, 0], [0.13, -0.47, 0], 0.006, w);
  const m = rag(pick([DYE.ochre, DYE.moss, DYE.madder, DYE.ash], q(k, 1)));
  F.drum(b, [0.03, -0.45, 0.03], [0.03, -0.39, -0.03], 0.027, m, 7);
  ball(b, 0.03, -0.4, -0.035, 0.019, m);
};

const poor = h => (h.means < 0.4 ? 1 : 0.3),
  is =
    (...l) =>
    h =>
      l.includes(h.trade) ? 1 : 0,
  grown = h => h.heads - h.kids - h.babes,
  men = h => 1 - (h.women ?? grown(h) / 2) / (grown(h) || 1);
export const HABITS = {
  dice: { fits: h => (h.faith ? 0.5 : 1) * (0.4 + 0.8 * men(h)) + is('guard', 'porter')(h), stand: ['gaming'], hang: ['tally'] },
  drink: { fits: h => 0.5 + 0.8 * men(h) - 0.3 * h.kids, stand: ['empties'], near: 'bed' },
  'own beer': { fits: h => 0.5 + is('farmer', 'baker', 'miller')(h), stand: ['brewing', 'keg'], near: 'fire' },
  music: { fits: () => 1, hang: ['lute'] },
  drumming: { fits: h => 0.5 + is('guard')(h), stand: ['drum'] },
  finds: { fits: h => 0.8 + 0.4 * h.kids + is('fisher', 'shepherd')(h), hang: ['finds'], near: 'light' },
  cat: { fits: h => 1 + is('miller', 'baker', 'mill')(h), stand: ['cat'], near: 'fire' },
  dog: { fits: h => 0.7 + 1.5 * is('hunter', 'shepherd', 'farmer', 'guard')(h), stand: ['dog'], near: 'fire' },
  hens: { fits: h => 0.8 * poor(h) + is('farmer')(h), stand: ['hens'] },
  finch: { fits: h => 0.5 + (h.home ?? 0.5), from: ['cage'], near: 'light' },
  whittling: { fits: h => 0.8 + is('woodcutter', 'shepherd', 'carpenter')(h), stand: ['carver'], near: 'fire' },
  hoarding: { fits: h => 0.5 + 0.02 * h.years + is('hawker')(h), stand: ['hoard'] },
  'pot herbs': { fits: h => 0.4 + 0.8 * (h.home ?? 0.5) + is('healer')(h), stand: ['potherbs'], near: 'light' },
  'the old war': { fits: h => 0.25 + 0.6 * !!h.old + is('guard')(h), stand: ['oldarms'] },
  cheese: { fits: h => 0.3 + 1.5 * is('farmer', 'shepherd')(h), stand: ['press'] },
  bees: { fits: h => 0.3 + is('farmer', 'healer', 'chandler')(h), stand: ['skeps'] },
  stars: { fits: h => 0.35 + is('fisher', 'reckoner', 'shepherd')(h) + 0.4 * (h.faith === 'sun'), hang: ['starwheel'] },
  letters: { fits: h => (h.means > 0.45 ? 0.8 : 0.08) + is('reckoner', 'trader')(h), hang: ['letters'], near: 'light' },
  'the big one': { fits: h => 0.15 + 2 * is('fisher')(h), hang: ['bigfish'] },
  'a stolen sign': { fits: h => 0.5 * men(h) * poor(h), hang: ['sign'] },
  hands: { fits: h => 0.25 + 0.5 * h.kids, hang: ['handprints'] },
  'nearly finished': { fits: h => 0.6 + 1.2 * is('carpenter', 'cooper', 'labourer')(h), stand: ['halfchair'] },
  'a boat': { fits: h => 0.1 + 0.9 * is('fisher', 'carpenter', 'woodcutter')(h), stand: ['halfboat'] },
  luck: { fits: h => 0.6 + is('smith', 'farmer')(h), hang: ['horseshoes'], from: ['charm', 'charm'] },
  'heavy stones': { fits: h => 0.2 + 0.4 * men(h) + is('porter', 'smith', 'guard')(h), stand: ['stones'] },
  ferrets: { fits: h => 0.3 * poor(h) + is('hunter', 'labourer')(h), stand: ['ferret'] },
  books: { fits: h => (h.means > 0.5 ? 0.9 : 0.05) + is('reckoner', 'faithful', 'healer')(h), stand: ['books'], near: 'light' },
  merels: { fits: h => (h.heads > 1 ? 0.8 : 0.1), stand: ['merels'], near: 'fire' },
  mending: { fits: h => 0.5 + 0.3 * h.kids + is('spinner', 'weaver')(h), stand: ['mending'], near: 'light' },
  'far places': { fits: h => 0.2 + is('trader', 'hawker', 'fisher', 'porter')(h), hang: ['map'] },
  // nobody has these by chance: who.brought says so (faraway.js, lives/afar.js)
  ...Object.fromEntries(Object.entries({
    shoesoff: { stand: ['shoerow'] },
    washjug: { stand: ['handjug'] },
    lowtable: { stand: ['handtable'] },
    rug: { stand: ['farrug'] },
    stools: { stand: ['ownstools'] },
    furs: { stand: ['furbench'] },
    kettle: { stand: ['farkettle'], near: 'fire' },
    skinbag: { hang: ['skinbag'] },
    pods: { from: ['pods'] },
    deeptub: { stand: ['deeptub'], near: 'fire' },
    deadshelf: { hang: ['deadshelf'] },
    paperlamp: { from: ['paperlamp'] },
    strips: { from: ['strips'] },
    mendedbowl: { hang: ['mendedbowl'] },
    staffs: { hang: ['staffs'] },
    handdrum: { stand: ['drum'] },
    cushion: { stand: ['farcushion'], near: 'light' },
    heirloom: { hang: ['heirloom'] },
  }).map(([k, o]) => [k, { fits: () => 0, brought: true, ...o }])),
}; // prettier-ignore
const ALL = Object.keys(HABITS);
export function habitsOf(who, q) {
  if (who.habits) return who.habits;
  const got = (who.brought ?? []).filter(k => HABITS[k]).slice(0, 5); // what the family has from somewhere else comes first (faraway.js)
  for (let n = 0; n < (q(0) < 0.4 && got.length < 3 ? 2 : 1); n++) {
    const l = ALL.map(k => (got.includes(k) ? 0 : Math.max(0, HABITS[k].fits(who))));
    let u = q(1 + n) * l.reduce((a, b) => a + b, 0);
    got.push(ALL[l.findIndex(v => (u -= v) <= 0)] ?? 'cat');
  }
  return got;
}
