// What somebody leaves standing who does the same thing every day (folkways.js ASKS.days; the doing of it is in campday.js). One person began with it, alone; if there
// are more of them by now, they all do it. All of it is where HABIT says, beside the camp, and it has been there for longer than one would like.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, STRAW, EARTH } from './stuff.js';
import { stick, rag } from './goods.js';
import { drum } from './homestead.js';
import { HABIT } from './campday.js';

const { sin, cos, PI } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  pale = { mat: DAUB, ...no },
  stone = { mat: STONE, ...no },
  earth = { mat: EARTH, ...no },
  chance = (i, q) => hash(i, q, 2053);

// daymarks[is](b, h, of, token): with a Mason; h(x, z): how high the ground is; of: what it has to do with, token(b, thing, at, yaw, i, size) draws that where it can be drawn
export const daymarks = {
  // posts, and on each as many notches as there was room for
  counts(b, h) {
    for (let i = 0; i < 5; i++) {
      const [x, z] = [HABIT[0] - 1.6 + 0.8 * i, HABIT[1] - 0.25 * (i % 2)],
        y = h(x, z),
        tall = 1.75 + 0.3 * chance(i, 1);
      drum(b, [x, y - 0.3, z], [x + 0.05 * (chance(i, 2) - 0.5), y + tall, z], 0.12, w, 7);
      for (let k = 0; k < (i === 4 ? 6 : 15); k++)
        b.block(x + 0.012 * (k % 2), y + tall - 0.12 - 0.1 * k, z + 0.112, k % 5 === 4 ? 0.2 : 0.13, 0.024, 0.03, { ...pale, roll: k % 5 === 4 ? 0.5 : 0 }); // prettier-ignore
    }
  },
  // a seat, and another one across from it, better than the first, where it sits
  talks(b, h, of, token) {
    const [x, z] = HABIT,
      y = h(x, z);
    b.block(x, y - 0.05, z + 1.5, 0.5, 0.42, 0.4, w);
    b.block(x, y - 0.05, z - 0.3, 0.75, 0.62, 0.6, w);
    b.block(x, y + 0.5, z - 0.6, 0.75, 0.95, 0.09, w);
    b.hex([[x - 0.36, y + 0.6, z - 0.55], [x + 0.36, y + 0.6, z - 0.55], [x + 0.36, y + 0.6, z], [x - 0.36, y + 0.6, z], [x - 0.36, y + 0.63, z - 0.55], [x + 0.36, y + 0.63, z - 0.55], [x + 0.36, y + 0.63, z], [x - 0.36, y + 0.63, z]], { ...rag(5), ...no }); // prettier-ignore
    if (of) token(b, of, [x, y + 0.95, z - 0.3], PI, 3, 1.5);
    drum(b, [x + 0.45, y, z + 0.5], [x + 0.45, y + 0.12, z + 0.5], 0.14, earth, 8); // and a bowl for it
  },
  // the ground is worn away where they go round, and there is a stone where it begins
  walks(b, h) {
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * 2 * PI,
        [x, z] = [sin(a) * 9.6, cos(a) * 9.6];
      b.block(x, h(x, z) - 0.085, z, 1.5, 0.1, 0.55, { ...earth, yaw: a });
    }
    const [x, z] = [sin(2.45) * 10.3, cos(2.45) * 10.3];
    b.block(x, h(x, z) - 0.2, z, 0.5, 1.15, 0.35, { ...stone, yaw: 0.6 });
  },
  silent() {},
  sings() {},
  // heaps of stones in a row, each as high as one can reach, and the last one not done
  piles(b, h, of, token) {
    for (let i = 0; i < 4; i++) {
      const [x, z] = [HABIT[0] - 2.4 + 1.6 * i, HABIT[1] - 0.5 * chance(i, 3)],
        y = h(x, z),
        many = i === 3 ? 3 : 8;
      let up = y - 0.1;
      for (let k = 0; k < many; k++) {
        const s = 0.95 - 0.09 * k,
          t = 0.2 + 0.07 * chance(i * 9 + k, 4);
        b.block(x + 0.07 * (chance(i * 9 + k, 5) - 0.5), up, z, s, t, 0.85 * s, { ...stone, yaw: 3 * chance(i * 9 + k, 6), seed: chance(i * 9 + k, 7) }); // prettier-ignore
        up += t * 0.94;
      }
      if (of && !i) token(b, of, [x, up + 0.3, z], 0.4, 1, 0.9);
    }
    for (let k = 0; k < 7; k++) b.block(HABIT[0] + 3.6 + 0.9 * chance(k, 8), h(HABIT[0] + 4, HABIT[1]) - 0.05, HABIT[1] + 1.2 * chance(k, 9), 0.3, 0.2, 0.26, { ...stone, yaw: 3 * chance(k, 10) }); // prettier-ignore
  },
  // a seat up on four poles, higher than it would need to be, with a rail to hold on to
  sits(b, h) {
    const [x, z] = HABIT,
      y = h(x, z);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) drum(b, [x + 0.8 * s, h(x + 0.8 * s, z + 0.8 * t) - 0.3, z + 0.8 * t], [x + 0.5 * s, y + 3.1, z + 0.5 * t], 0.07, w, 6); // prettier-ignore
    for (let i = 0; i < 4; i++) b.block(x - 0.45 + 0.3 * i, y + 2.35, z, 0.27, 0.06, 1.15, w);
    for (const s of [-1, 1]) stick(b, [x - 0.55, y + 3, z + 0.53 * s], [x + 0.55, y + 3, z + 0.53 * s], 0.035, w); // prettier-ignore
    for (let i = 0; i < 5; i++) stick(b, [x - 0.28, y + 0.35 + 0.45 * i, z + 0.86 - 0.05 * i], [x + 0.28, y + 0.35 + 0.45 * i, z + 0.86 - 0.05 * i], 0.03, w); // prettier-ignore
    b.block(x, y + 2.41, z - 0.1, 0.8, 0.12, 0.7, { ...rag(9), ...no });
  },
  // a hole, and what has come out of it, which is more
  digs(b, h) {
    const [x, z] = HABIT;
    b.block(x, h(x, z) - 0.06, z, 2, 0.09, 1.6, { ...earth, seed: 0.02 });
    b.block(x, h(x, z) + 0.02, z, 1.45, 0.03, 1.05, { mat: EARTH, seed: 0, tint: 0.2, ...no });
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = 0.9 * Math.sqrt(chance(i, 11)),
        [X, Z] = [x - 2.2 + sin(a) * r, z + cos(a) * r];
      b.block(X, h(X, Z) - 0.1, Z, 0.75, 0.25 + 0.75 * (1 - r), 0.65, { ...earth, yaw: a, seed: chance(i, 12) });
    }
    for (const s of [-1, 1]) drum(b, [x + 0.3 * s, h(x, z) - 0.3, z + 0.45], [x + 0.3 * s, h(x, z) + 0.95, z + 0.95], 0.035, w, 5); // prettier-ignore
  },
  // nothing lies there but one broom of twigs
  sweeps(b, h) {
    const [x, z] = HABIT,
      y = h(x, z);
    b.block(x, y - 0.07, z, 4.4, 0.1, 3.6, { ...earth, yaw: 0.3 });
    drum(b, [x + 2.4, y - 0.2, z], [x + 2.4, y + 1.3, z], 0.06, w, 6);
    stick(b, [x + 2.25, y + 0.1, z + 0.15], [x + 2.4, y + 1.55, z + 0.12], 0.018, w);
    for (let i = 0; i < 9; i++) stick(b, [x + 2.25 + 0.03 * (i - 4), y + 0.02, z + 0.18], [x + 2.29, y + 0.5, z + 0.15], 0.012, { mat: STRAW, ...no }); // prettier-ignore
  },
  // a few branches leant against a pole, and dry stuff on the ground below: room for one more to lie, and nobody has lain there
  waits(b, h, of, token) {
    const [x, z] = HABIT,
      top = s => h(x + 1.15 * s, z + 0.7) + 1.2 + 0.1 * s;
    for (const s of [-1, 1]) {
      const X = x + 1.15 * s,
        y = h(X, z + 0.7);
      stick(b, [X + 0.1 * s, y - 0.25, z + 0.78], [X, top(s) + 0.05, z + 0.7], 0.04, w);
      stick(b, [X, top(s) - 0.12, z + 0.7], [X - 0.05 * s, top(s) + 0.14, z + 0.84], 0.025, w); // the fork it lies in
    }
    stick(b, [x - 1.5, top(-1) - 0.02, z + 0.72], [x + 1.45, top(1) + 0.03, z + 0.7], 0.038, w);
    // no two of them as long or as thick as each other, and one has slid down
    for (let i = 0; i < 11; i++) {
      const u = x - 1.2 + 0.235 * i + 0.1 * (chance(i, 13) - 0.5),
        v = u + 0.5 * (chance(i, 14) - 0.5),
        back = z - 0.95 - 0.35 * chance(i, 15),
        over = i === 7 ? -0.35 : 0.12 + 0.3 * chance(i, 16),
        low = h(v, back) - 0.05,
        high = top((u - x) / 1.15) + 0.05,
        rise = (high - low) / (z + 0.7 - back);
      stick(b, [v, low, back], [u + (u - v) * 0.1, high + rise * over, z + 0.7 + over], 0.022 + 0.03 * chance(i, 17), w); // prettier-ignore
    }
    for (let i = 0; i < 46; i++) {
      const a = 6.3 * chance(i, 18),
        X = x + 1.7 * (chance(i, 19) - 0.5),
        Z = z - 0.1 + 1.1 * (chance(i, 20) - 0.5),
        y = h(X, Z) + 0.03 + 0.05 * chance(i, 21),
        l = 0.2 + 0.16 * chance(i, 22);
      stick(b, [X - l * sin(a), y, Z - l * cos(a)], [X + l * sin(a), y + 0.05 * chance(i, 23), Z + l * cos(a)], 0.014, { mat: i % 3 ? STRAW : EARTH, ...no }); // prettier-ignore
    }
    if (of) token(b, of, [x + 0.95, top(1) - 0.3, z + 0.75], 0.4, 2, 0.8);
  },
}; // prettier-ignore
