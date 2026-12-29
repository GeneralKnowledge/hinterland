// What stands on a piece of ground that serves one purpose: the six trades at their four heights (trades.js), and the places where people meet. Each is a list
// of pieces, laid out in the frame of its own ground: x across, z towards the street, y = 0 at its middle. The buildings are houses like all the others.
import { Mason } from 'base/blocks.js';
import { STONE, DAUB, WOOD, OLD, IRON, EARTH, STRAW, BURNT, GLOW } from 'base/stuff.js';
import * as F from 'base/furniture.js';
import { put, stick, sack, barrel, horse, stacked, rag, chopping } from 'base/goods.js';
import { oven, dyers, sign, fountain, stocks, handcart } from 'base/oldways.js';
import { well, booth, alebench } from 'base/shanty.js';
import { smithy, tavern, stable } from 'base/hall.js';
import { fence } from 'base/handmade.js';
import { hash } from 'base/random.js';
import { great, plan as layout } from 'base/great.js';
import { minster } from 'hinterland/js/monuments.js';
import { lineage, ages } from 'base/ages.js';
import { raise } from 'hinterland/js/raise.js';
import { GREAT } from 'hinterland/js/greats.js';
import { monument } from 'base/statues.js';
import { flowers } from 'base/homely.js';
import { windowOf } from 'base/homes.js';
import { beside } from 'base/townplan.js';
import { chance } from 'hinterland/js/palace.js';

const { PI, floor, round, min, max, cos, sin, sqrt, hypot } = Math,
  no = { solid: false },
  cut = { mat: OLD, course: 0.45 },
  boards = { mat: WOOD },
  GILT = { mat: 10 + 14, ...no },
  LEAF = { mat: 10 + 2, ...no, caps: 1 },
  SIGN = { smith: 'hammer', baker: 'loaf', weaver: 'shears', ale: 'ale', healer: 'jug', joiner: 'key' };

class Yard {
  constructor(p, past) {
    this.p = p;
    this.past = past;
    this.parts = [];
    this.q = i => hash(p.id, i, 4501);
    this.n = 0;
    this.y0 = past.y(p.x, p.z);
    this.c = cos(p.yaw);
    this.s = sin(p.yaw);
  }
  // How high the ground is there, over the middle.
  g(x, z) {
    return this.past.y(this.p.x + x * this.c + z * this.s, this.p.z - x * this.s + z * this.c) - this.y0;
  }
  // draw(b, f) round a place of its own; b throws shadows, f is only seen from near by. big: also from far off
  at(x, z, yaw, draw, y = this.g(x, z)) {
    const b = new Mason(this.q(200 + this.n)),
      f = new Mason(this.q(300 + this.n++));
    draw(b, f);
    this.parts.push({ b, f, x, y, z, yaw });
  }
  // A house with its front towards +z of `yaw`, w wide and d deep.
  house(x, z, yaw, w, d, o = {}) {
    const k = 400 + 7 * this.n,
      h = { id: this.p.id * 10 + this.n, kind: 'house', out: [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], mid: [0, 0], fx: 0, fz: 1, way: 'street', state: 'stands', mat: 'stone', foot: true, reused: false, roof: 'shingle', floors: 1, jetty: 0, door: 0.5, look: this.q(k), means: 0.6, flues: true, size: w * d, turn: 0, over: 0, top: 0, up: 0, faced: 0, stage: 2, down: 1.2, ...o }; // prettier-ignore
    const corners = [[-w / 2, -d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, d / 2]].map(([u, v]) => this.g(x + u * cos(yaw) + v * sin(yaw), z - u * sin(yaw) + v * cos(yaw))); // prettier-ignore
    h.down = max(0.4, max(...corners) - min(...corners));
    this.at(x, z, yaw, (b, f) => raise(b, f, h, h.out.map(() => ({ free: 6, other: null, high: 0 }))), max(...corners) - 0.05); // prettier-ignore
  }
  // A wall round it with a gate in front; piers: how high those of the gate are.
  wall(W, D, { high = 2, th = 0.45, gate = 3.2, mat = STONE, piers = 0, open = 0 } = {}) {
    const side = (x, z, w, d) => {
      const n = max(1, round(max(w, d) / 5));
      for (let i = 0; i < n; i++) {
        const u = w > d ? x - w / 2 + ((i + 0.5) * w) / n : x,
          v = w > d ? z : z - d / 2 + ((i + 0.5) * d) / n;
        this.at(u, v, 0, b => b.block(0, -1.3, 0, w > d ? w / n + 0.02 : w, high + 1.3, w > d ? d : d / n + 0.02, { mat, course: mat === OLD ? 0.45 : 0, seed: 0.3 + 0.1 * this.q(i) })); // prettier-ignore
      }
    };
    side(0, -D / 2, W, th);
    side(-W / 2, 0, th, D);
    side(W / 2, 0, th, D);
    const l = (W - gate) / 2;
    if (l > 0.5) for (const e of [-1, 1]) side(e * (gate / 2 + l / 2) + open, D / 2, l, th);
    if (piers)
      for (const e of [-1, 1])
        this.at(e * (gate / 2 + 0.4) + open, D / 2, 0, (b, f) => {
          b.block(0, -1.3, 0, 1, piers + 1.3, 1, { ...cut, seed: 0.4 });
          b.block(0, piers, 0, 1.3, 0.3, 1.3, { ...cut, ...no });
          f.block(0, piers + 0.3, 0, 0.8, 0.9, 0.8, { ...cut, ...no, tx: 0.1, tz: 0.1 });
        });
  }
  banner(x, z, dye, glyph, high = 6) {
    this.at(x, z, 0, b => {
      b.block(0, -0.5, 0, 0.16, high + 0.5, 0.16, { mat: WOOD });
      b.block(0.62, high - 2.5, 0, 1.1, 2.3, 0.05, { mat: 10 + dye, glyph, ...no });
    });
  }
  hang(x, z, yaw, what) {
    this.at(x, z, yaw + PI, (b, f) => {
      f.block(0, 0, 0, 0.14, 2.9, 0.14, boards);
      sign(put(f, 0, 0, 0), what, 2.6, this.p.id);
    });
  }
  // A roof on posts, open all round.
  shed(x, z, yaw, w, d, h = 2.4) {
    this.at(x, z, yaw, b => {
      for (const u of [-1, 0, 1]) for (const v of [-1, 1]) if (u || w > 5) b.block((u * (w - 0.4)) / 2, -0.8, (v * (d - 0.4)) / 2, 0.2, h + 0.8 + (v < 0 ? 0.5 : 0), 0.2, { ...boards, seed: 0.3 + u * 0.1 }); // prettier-ignore
      b.hex([[-w / 2 - 0.3, h + 0.6, -d / 2 - 0.3], [w / 2 + 0.3, h + 0.6, -d / 2 - 0.3], [w / 2 + 0.3, h, d / 2 + 0.4], [-w / 2 - 0.3, h, d / 2 + 0.4], [-w / 2 - 0.3, h + 0.75, -d / 2 - 0.3], [w / 2 + 0.3, h + 0.75, -d / 2 - 0.3], [w / 2 + 0.3, h + 0.15, d / 2 + 0.4], [-w / 2 - 0.3, h + 0.15, d / 2 + 0.4]], { mat: WOOD, course: 0.3, seed: this.q(this.n) }); // prettier-ignore
    });
  }
}

// ------------------------------------------------------------------ what each trade needs to have about it. i: which of several
const STATION = {
  smith(Y, x, z, yaw, i, fine) {
    Y.at(x, z, yaw, (b, f) => {
      F.forge(put(b, 0, 0, -0.9), Y.q(i), { H: 3, lit: true });
      F.anvil(put(b, 0.3, 0, 1), Y.q(i + 9));
      F.trough(put(b, -1.4, 0, 0.6, PI / 2), 1.2, Y.q(i), 0.5, 0.5);
      F.charcoal(put(f, 1.6, 0, -0.6), Y.q(i), 0.9);
      if (fine)
        F.rack(put(f, 2.5, 0, 0.8), 1.9, ['sword', 'helmet', 'shield', 'plates', 'long', 'mace', 'spear']);
      else F.bars(put(f, -1.6, 0, -0.8), 7, Y.q(i));
    });
  },
  baker(Y, x, z, yaw, i, fine) {
    Y.at(x, z, yaw, (b, f) => {
      oven(b, Y.q(i) * 99);
      for (let k = 0; k < (fine ? 4 : 2); k++)
        sack(put(f, 2.2 + 0.5 * (k % 2), 0, -0.6 + 0.6 * floor(k / 2), k));
      stacked(put(f, -2.6, 0, 0), 1.6, 0.8);
    });
  },
  weaver(Y, x, z, yaw, i, fine) {
    // a loom that stands upright, with what is done of the cloth on it
    Y.at(x, z, yaw, (b, f) => {
      const dye = [4, 3, 13, 6][i % 4];
      for (const e of [-1, 1]) b.block(e * 0.85, -0.3, 0, 0.12, 2.4, 0.12, { ...boards, seed: 0.4 });
      b.block(0, 1.95, 0, 1.9, 0.14, 0.14, { ...boards, ...no });
      b.block(0, 0.75, 0.02, 1.5, 1.2, 0.03, { mat: 10 + dye, glyph: fine ? 9 : -1, ...no });
      for (let k = 0; k < 9; k++) stick(f, [-0.7 + k * 0.175, 0.15, 0.02], [-0.7 + k * 0.175, 0.76, 0.02], 0.008, { mat: STRAW, ...no }); // prettier-ignore
      F.stool(put(f, 0, 0, 0.9), i);
      sack(put(f, 1.4, 0, 0.5), 5);
    });
  },
  ale(Y, x, z, yaw, i) {
    Y.at(x, z, yaw, (b, f) => {
      F.table(b, 'trestle', { L: 2.4, W: 0.75, k: Y.q(i) });
      for (const e of [-1, 1]) F.bench(put(b, 0, 0, e * 0.8), 2.2, Y.q(i));
      for (let k = 0; k < 4; k++) F.mug(put(f, -0.9 + 0.6 * k, F.TOP, 0.2 * (k % 2) - 0.1), k, k % 2 > 0);
    });
  },
  healer(Y, x, z, yaw, i, fine) {
    // beds of herbs with boards round them
    Y.at(x, z, yaw, (b, f) => {
      const w = fine ? 3 : 2.2;
      for (const e of [-1, 1]) {
        b.block(0, -0.4, e * 0.55, w, 0.7, 0.08, { mat: fine ? OLD : WOOD, ...no });
        b.block((e * w) / 2, -0.4, 0, 0.08, 0.7, 1.15, { mat: fine ? OLD : WOOD, ...no });
      }
      b.block(0, -0.4, 0, w - 0.1, 0.62, 1.05, { mat: EARTH });
      for (let k = 0; k < 14; k++) f.block(-w / 2 + 0.25 + ((k % 7) * (w - 0.5)) / 6, 0.2, k < 7 ? -0.25 : 0.25, 0.26, 0.22 + 0.3 * Y.q(k + i * 9), 0.26, { mat: k % 3 ? STRAW : 12, tx: 0.4, tz: 0.4, yaw: k, ...no }); // prettier-ignore
    });
  },
  joiner(Y, x, z, yaw, i, fine) {
    Y.at(x, z, yaw, (b, f) => {
      for (const e of [-1, 1]) for (const u of [-1, 1]) stick(b, [e * 0.9 + u * 0.25, 0, -0.2], [e * 0.9, 0.72, 0], 0.045); // prettier-ignore
      b.block(0, 0.72, 0, 2.7, 0.22, 0.3, { mat: WOOD, course: 0.9, seed: Y.q(i) });
      F.hammer(put(f, 0.4, 0.95, 0), i);
      if (fine) F.chest(put(b, 0, 0, 1.5), i, 1.1);
    });
  },
};
const timber = (Y, x, z, yaw, n = 5, L = 5) =>
  Y.at(x, z, yaw, b => {
    for (let j = 0; j < n - 2; j++)
      for (let i = 0; i < n - j; i++) b.block(0, j * 0.32 - 0.1, (i - (n - j - 1) / 2) * 0.38, L - 0.3 * Y.q(i + j * 7), 0.33, 0.34, { mat: WOOD, seed: Y.q(20 + i + j * 9), solid: j < 2, course: 0.5 }); // prettier-ignore
  });
const stores = {
  smith: (Y, x, z) =>
    Y.at(x, z, 0.3, (b, f) => (F.charcoal(put(b, 0, 0, 0), 3, 1.8), F.bars(put(f, 2, 0, 0), 14, 2))),
  baker: (Y, x, z) => Y.at(x, z, 0.1, (b, f) => { for (let k = 0; k < 9; k++) sack(put(k < 5 ? b : f, (k % 5) * 0.55 - 1, k > 4 ? 0.42 : 0, 0.3 * (k % 2), k)); }), // prettier-ignore
  weaver: (Y, x, z, i = 0) => Y.at(x, z, 0.2 * i, b => dyers(b, i, [[4, 3, 0, 7], [13, 6, 2, 4]][i % 2])), // prettier-ignore
  ale: (Y, x, z) => Y.at(x, z, 0, b => F.casks(b, 4, 3, 2)),
  healer: (Y, x, z) => Y.at(x, z, 0, b => well(b, { seed: Y.q(3), years: 1 })),
  joiner: (Y, x, z) => timber(Y, x, z, 0.05),
};
const WORK = [
  // beside their own door: a roof on four posts, and what one needs least
  (Y, t, { wide: W, deep: D }) => {
    if (t === 'ale') return Y.at(0, 0, 0, b => alebench(b, { W, D, seed: Y.q(1) }));
    if (t === 'smith' || t === 'weaver' || t === 'joiner') Y.shed(0, -0.2, 0, W, D - 0.6, 2.2);
    if (t === 'healer') {
      Y.at(0, -0.4, 0, (b, f) => {
        F.bench(b, 1.6, 3);
        for (let k = 0; k < 3; k++) F.jug(put(f, -0.5 + 0.45 * k, F.SEAT, 0), k);
        for (const e of [-1, 1]) f.block(e * 1.4, 0, -0.6, 0.1, 2, 0.1, boards);
        f.block(0, 1.95, -0.6, 2.9, 0.07, 0.07, boards);
        for (let k = 0; k < 7; k++) f.block(-1.2 + 0.4 * k, 1.5, -0.6, 0.14, 0.44, 0.1, { mat: k % 2 ? STRAW : 12, tx: 0.3, ...no }); // prettier-ignore
      });
      return STATION.healer(Y, 0, 0.7, 0, 1);
    }
    STATION[t](Y, 0, t === 'baker' ? -0.1 : -0.3, t === 'weaver' ? PI : 0, 1);
  },
  // a shop with its name on a board, and a house over or behind it
  (Y, t, { wide: W, deep: D }) => {
    if (t === 'smith') return Y.at(0, 0, PI, (b, f) => (smithy.shell(b, { k: Y.q(1) }), smithy.fit(f, { k: Y.q(2), has: ['hoe', 'sickle', 'axe', 'dagger', 'pot', 'sword', 'hoe'] }))); // prettier-ignore
    if (t === 'ale') {
      Y.at(0, -0.2, PI, (b, f) => (tavern.shell(b, { k: Y.q(1) }), tavern.fit?.(f, { k: Y.q(2) })));
      return;
    }
    Y.house(-W * 0.06, -D / 2 + 2.9, 0, W * 0.86, 5.6, { floors: 2, mat: Y.q(4) < 0.5 ? 'daub' : 'stone', jetty: 0.3, means: 0.55 }); // prettier-ignore
    const z = D / 2 - 1.3;
    Y.at(-W * 0.12, z, PI, (b, f) => F.counter(b, 2.8, Y.q(5)));
    Y.hang(W * 0.36, z + 0.6, 0, SIGN[t]);
    if (t === 'baker') STATION.baker(Y, W / 2 - 2, 0.6, PI / 2, 3);
    else STATION[t](Y, W * 0.24, z - 0.2, 0, 3);
  },
  // a yard with a wall round it, the master's house at the back, workshops down the side for those who work for him
  (Y, t, { wide: W, deep: D }) => {
    Y.wall(W, D, { high: 1.9, gate: 3.4, piers: 2.7 });
    Y.house(-1, -D / 2 + 3.9, 0, W * 0.62, 6, { floors: 3, mat: 'stone', means: 0.8, jetty: 0 });
    if (t === 'ale') {
      Y.at(
        -W / 2 + 4.9,
        1.6,
        PI / 2,
        (b, f) => (stable.shell(b, { k: Y.q(1) }), stable.fit?.(f, { k: Y.q(2) })),
      );
      Y.house(W / 2 - 3.1, 0.5, -PI / 2, 9, 5, { floors: 2, mat: 'daub', means: 0.6 });
    } else {
      Y.shed(-W / 2 + 2.8, 1.8, PI / 2, D * 0.55, 4.2, 2.7);
      for (let i = 0; i < 2; i++) STATION[t](Y, -W / 2 + 2.6, -1.4 + i * 5.2, PI / 2, 5 + i);
      Y.house(W / 2 - 3, -1.5, -PI / 2, D * 0.42, 4.8, { floors: 2, mat: 'daub', means: 0.5 });
      if (t === 'healer')
        for (let i = 0; i < 3; i++) STATION.healer(Y, 0.5 + (i - 1) * 2.8, 3.4, PI / 2, 9 + i);
    }
    stores[t](Y, t === 'joiner' ? 2 : W / 2 - 3.4, D / 2 - 2.6);
    if (t === 'ale') for (let i = 0; i < 2; i++) STATION.ale(Y, 0.6, 1.2 + i * 2.7, 0.1, i);
    Y.hang(2.7, D / 2 + 0.25, 0, SIGN[t]);
    Y.at(1.8, 0.6, 0.7, b => handcart(b, 3));
  },
  // for whoever rules: a court with a gatehouse, a hall as long as the court, a row of workplaces under one roof, and the ruler's colours over it
  (Y, t, { wide: W, deep: D }) => {
    const { town } = Y.p,
      dye = [3, 4, 6][town],
      glyph = [2, 4, 5][town] + 1,
      rich = { mat: 'stone', means: 1, reused: true, roof: 'slab' };
    Y.wall(W, D, { high: 3, gate: 4.2, piers: 5, mat: OLD, th: 0.7 });
    Y.house(0, -D / 2 + 5, 0, W * 0.74, 8, { ...rich, floors: 3, door: 0.5 });
    for (const e of [-1, 1]) Y.house(e * (W / 2 - 3.4), D / 2 - 3.3, 0, 5.6, 5.2, { ...rich, floors: 3 });
    for (const e of [-1, 1]) {
      const n = 3,
        L = D * 0.4;
      Y.shed(e * (W / 2 - 2.9), -1.6, (-e * PI) / 2, L, 4.4, 3.1);
      for (let i = 0; i < n; i++) STATION[t](Y, e * (W / 2 - 2.8), -1.6 + ((i + 0.5) / n - 0.5) * L, (-e * PI) / 2, 20 + i + 5 * (e > 0), true); // prettier-ignore
    }
    if (t === 'healer')
      for (let i = 0; i < 8; i++) STATION.healer(Y, (i % 2 ? 1 : -1) * (2.7 + (i % 4 > 1 ? 3.6 : 0)), -1.5 + 2.6 * floor(i / 4) * 2, 0, 30 + i, true); // prettier-ignore
    else stores[t](Y, -W * 0.15, 4.4, 1);
    if (t === 'ale')
      for (let i = 0; i < 4; i++) STATION.ale(Y, (i % 2 ? 1 : -1) * 4, 0.5 + 3.2 * floor(i / 2), 0, i);
    Y.at(0, 1.2, 0, b => fountain(b, 3));
    for (const e of [-1, 1]) Y.banner(e * 3.4, D / 2 + 0.9, dye, glyph, 8);
    Y.hang(4.4, D / 2 + 0.6, 0, SIGN[t]);
  },
];

// ------------------------------------------------------------------ where people meet
const spire = (b, x, z, w, h, up, st) => {
  b.block(x, -1.6, z, w, h + 1.6, w, { ...cut, ...st });
  for (const y of [h * 0.55, h * 0.8]) for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) b.block(x + (u * w) / 2, y, z + (v * w) / 2, u ? 0.1 : 0.7, 1.5, u ? 0.7 : 0.1, { mat: BURNT, ...no }); // prettier-ignore
  b.block(x, h, z, w + 0.5, 0.3, w + 0.5, { ...cut, ...no });
  b.block(x, h + 0.3, z, w + 0.2, up, w + 0.2, { mat: WOOD, course: 0.3, tx: 0.04, tz: 0.04, ...no, big: true }); // prettier-ignore
};
const MEET = {
  well: Y => Y.at(0, 0, Y.q(1), b => well(b, { seed: Y.q(2), years: 1 + 2 * Y.q(3) })),
  church(Y, { wide: W, deep: D }) {
    const H = 5.2 + W * 0.18,
      L = D * 0.72,
      w = W * 0.72,
      seed = 0.3 + 0.2 * Y.q(1);
    Y.at(0, 0, 0, (b, f) => {
      const z = -D / 2 + L / 2;
      b.block(0, -1.6, z, w, H + 1.6, L, { ...cut, seed });
      b.block(0, H - 0.1, z, w + 0.9, w * 0.62, L + 0.4, {
        mat: WOOD,
        course: 0.35,
        tx: 0.03,
        ...no,
        big: true,
      });
      for (const e of [-1, 1]) {
        b.block(e * (w / 2 + 1.1), -1.6, z, 2.2, 4.4, L * 0.86, { ...cut, seed: seed + 0.1 });
        b.block(e * (w / 2 + 1.1), 2.7, z, 2.6, 1.3, L * 0.9, {
          mat: WOOD,
          course: 0.35,
          tx: 0.2,
          dx: -e * 0.8,
          ...no,
        });
        for (let i = 0; i < 4; i++) {
          const v = z + ((i + 0.5) / 4 - 0.5) * L * 0.84;
          f.block(e * (w / 2 + 2.22), 0.9, v, 0.1, 1.3, 0.55, { mat: GLOW, course: -1.6, seed: 0.3, ...no });
          f.block(e * (w / 2 + 0.03), H - 1.5, v, 0.1, 1.1, 0.5, {
            mat: GLOW,
            course: -1.6,
            seed: 0.3,
            ...no,
          });
        }
      }
      const t = D / 2 - W * 0.2 - 0.3;
      spire(b, 0, t, W * 0.4, H + 6 + 5 * Y.q(2), 5 + 4 * Y.q(3), { seed });
      b.block(0, 0, t + W * 0.2, 1.5, 2.6, 0.2, { mat: WOOD, course: 0.2, ...no });
      for (const e of [-1, 1]) b.block(e * 1, -0.6, t + W * 0.2 + 0.1, 0.4, 3.6, 0.5, { ...cut, ...no });
      b.block(0, 2.9, t + W * 0.2 + 0.1, 2.5, 0.5, 0.5, { ...cut, ...no });
    });
  },
  bath(Y, { wide: W, deep: D }) {
    Y.house(0, -D / 2 + 3.4, 0, W * 0.92, 6, { floors: 2, mat: 'stone', means: 0.7, roof: 'slab' });
    Y.wall(W, D, { high: 1.6, gate: 2.6 });
    Y.at(0, 2.1, 0, (b, f) => {
      for (const x of [-4.4, 0, 4.4]) {
        b.block(x, -0.6, 0, 3.4, 1.15, 3, { ...cut });
        b.block(x, 0.55, 0, 2.7, 0.03, 2.3, { mat: 17, ...no });
      }
      f.block(-2.2, 0, 1.9, 0.1, 2, 0.1, boards);
      f.block(2.2, 0, 1.9, 0.1, 2, 0.1, boards);
      f.block(0, 1.1, 1.9, 4.2, 0.85, 0.04, { mat: 15, ...no });
    });
    stores.ale(Y, W / 2 - 2.4, D / 2 - 1.4);
  },
  guildhall(Y, { wide: W, deep: D }) {
    // below it is open on arches, and there is a market in there when it rains
    Y.at(0, 0, 0, b => {
      for (let i = 0; i < 6; i++) for (const e of [-1, 0, 1]) if (e || i === 0 || i === 5) b.block(-W / 2 + 0.9 + (i * (W - 1.8)) / 5, -1.2, (e * (D - 1.4)) / 2, 0.8, 4.6, 0.8, { ...cut, seed: 0.4 }); // prettier-ignore
      b.block(0, 3.3, 0, W - 0.6, 0.5, D - 0.6, { ...cut, solid: true });
    });
    Y.at(0, 0, 0, (b, f) => {
      const h = { id: Y.p.id, kind: 'house', out: [[-W / 2 + 0.4, -D / 2 + 0.4], [W / 2 - 0.4, -D / 2 + 0.4], [W / 2 - 0.4, D / 2 - 0.4], [-W / 2 + 0.4, D / 2 - 0.4]], mid: [0, 0], fx: 0, fz: 1, way: 'street', state: 'stands', mat: 'daub', foot: false, reused: false, roof: 'shingle', floors: 2, jetty: 0.4, door: null, look: Y.q(7), means: 0.95, flues: true, size: 160, turn: 0, over: 0, top: 0, up: 0, faced: 0, stage: 2, down: -0.8 }; // prettier-ignore
      raise(b, f, h, h.out.map(() => ({ free: 6, other: null, high: 0 })));
    }, Y.g(0, 0) + 3.8); // prettier-ignore
    Y.banner(W / 2 - 0.6, D / 2 + 0.3, 13, 3, 7);
  },
  stage(Y, { wide: W, deep: D }) {
    // a ring of galleries round a yard open to the sky, and the stage in it
    const n = 10,
      R = W / 2 - 2.2;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * 2 * PI,
        L = 2 * R * Math.tan(PI / n);
      if (i === n - 1 || i === 0) {
        if (i) Y.at(0, R, 0, b => { for (const e of [-1, 1]) b.block(e * 2.4, -0.8, 0, 0.4, 6.4, 0.4, boards); b.block(0, 4.4, 0, 6.4, 1.2, 0.5, { mat: DAUB, ...no }); }); // prettier-ignore
        continue;
      }
      Y.at(sin(a) * R, cos(a) * R, a, (b, f) => {
        b.block(0, -1.2, 1.6, L + 1.1, 7.6, 0.3, { mat: DAUB, seed: 0.4 });
        for (const y of [2.1, 4.4]) {
          b.block(0, y, 0.2, L + 0.3, 0.16, 2.7, { mat: WOOD, ...no });
          f.block(0, y + 0.16, -1.05, L, 0.8, 0.08, { mat: WOOD, course: 0.4, ...no });
        }
        for (const e of [-1, 1]) b.block((e * L) / 2, -1, -1.05, 0.22, 7.2, 0.22, boards);
        b.block(0, 6.3, 0.2, L + 1.2, 0.9, 3.7, { mat: 3, tz: 0.15, ...no });
      });
    }
    Y.at(0, -R + 4.2, 0, (b, f) => {
      b.block(0, -1, 0, 8, 2.3, 5.4, { mat: WOOD, course: 0.2 });
      for (const e of [-1, 1]) b.block(e * 3.2, 1.3, 1.9, 0.4, 4, 0.4, boards);
      b.block(0, 5.2, 0, 8, 0.3, 5, { mat: WOOD, ...no });
      f.block(0, 1.4, -2.2, 7, 3.6, 0.06, { mat: 23, ...no });
      f.block(2.2, 1.3, 0.6, 0.8, 0.8, 0.6, boards);
    });
    Y.banner(4, R + 0.6, 3, 7, 9);
  },
  market(Y, { wide: W, deep: D }) {
    const { p } = Y,
      many = min(9, round((W * D) / 85)),
      goods = ['bread', 'clothes'];
    if (p.first || p.rank === undefined)
      Y.at(0, 0, 0, b => {
        for (let i = 0; i < 3; i++) b.block(0, -0.5 + i * 0.28, 0, 3.6 - i, 0.78, 3.6 - i, { ...cut });
        b.block(0, 0.8, 0, 0.55, 3.2, 0.55, { ...cut, tx: 0.7, tz: 0.7 });
        b.block(0, 3.4, 0, 1.6, 0.34, 0.34, { ...cut, ...no });
      });
    for (let i = 0; i < many; i++) {
      const a = (i / many) * 2 * PI + Y.q(1),
        x = sin(a) * W * 0.27,
        z = cos(a) * D * 0.27;
      Y.at(x, z, a + 0.5 * (Y.q(20 + i) - 0.5), b => booth(b, { W: 2.4 + 0.9 * Y.q(40 + i), seed: Y.q(60 + i), sells: goods[floor(Y.q(80 + i) * goods.length)] })); // prettier-ignore
    }
    if (p.first) Y.at(-W * 0.2, D * 0.05, 0.4, b => stocks(b, 3));
  },
  seat(Y, p) {
    // as every family that has had it by then left it
    const { past } = Y,
      folk = ages(past.seed, past.towns[p.town].id, max(1, p.year ?? past.years));
    // no more moss on the roof once there are wings beside it
    const rich = past.places.some(q => q.kind === 'forecourt' && q.town === p.town && q.level > 1 && q.born < (p.year ?? past.years)); // prettier-ignore
    Y.at(0, 0, 0, b =>
      GREAT.seat(b, p, {
        folk,
        q: chance(p),
        dry: false,
        flag: [3, 4][p.town],
        sign: [2, 4][p.town],
        roof: rich ? OLD : undefined,
      }),
    );
  },
  // The court before the castle: 1 paved, with gate posts and whoever built it in stone; 2 long wings to both sides; 3 towers with gilded heads.
  forecourt(Y, { wide: W, deep: D, level }) {
    const { p, past } = Y,
      year = p.year ?? p.born + 6,
      ways = past.ways.filter(w => w.born <= year && (w.died === null || w.died > year) && w.why !== 'grand' && hypot(w.pts[0][0] - p.x, w.pts[0][1] - p.z) < 400), // prettier-ignore
      // a lane that was there before still goes through
      way = (x, z, r) => {
        const X = p.x + x * Y.c + z * Y.s,
          Z = p.z - x * Y.s + z * Y.c;
        return ways.some(w => beside(w.pts, X, Z)[0] < w.half + r);
      },
      flag = [3, 4][p.town] ?? 3,
      tower = (x, z, R, H) =>
        Y.at(x, z, 0, (b, f) => {
          b.round([0, -2.5, 0], [0, H, 0], R * 1.06, R, { ...cut, seed: 0.4, caps: 0 }, 14);
          for (const y of [H * 0.36, H * 0.7, H]) b.round([0, y, 0], [0, y + 0.4, 0], R * 1.14, R * 1.14, { ...cut, ...no }, 14); // prettier-ignore
          let r = R * 1.02,
            y = H + 0.4;
          for (const [k, h] of [[0.93, 0.32], [0.78, 0.3], [0.52, 0.26], [0.12, 0.22]]) (b.round([0, y, 0], [0, y + h * R, 0], r, R * k, { ...GILT, caps: 0 }, 14), (y += h * R), (r = R * k)); // prettier-ignore
          b.round([0, y - 0.1, 0], [0, y + 2.4, 0], 0.12, 0.06, GILT, 6);
          b.round([0, y + 0.7, 0], [0, y + 1.3, 0], 0.34, 0.34, GILT, 8);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * 2 * PI;
            f.block(sin(a) * R * 1.0, H * 0.76, cos(a) * R * 1.0, 0.6, H * 0.15, 0.2, { ...windowOf(0.71, 1, i / 6), ...no, yaw: a }); // prettier-ignore
          }
        });
    // posts of the gate, open to the wide street, and a low wall to either side of it
    for (const e of [-1, 1]) {
      Y.at(e * 5.6, D / 2 - 0.8, 0, (b, f) => {
        b.block(0, -1.5, 0, 1.5, 6.1, 1.5, { ...cut, seed: 0.4 });
        b.block(0, 4.6, 0, 1.9, 0.35, 1.9, { ...cut, ...no });
        b.round([0, 4.95, 0], [0, 5.3, 0], 0.3, 0.55, level > 2 ? GILT : { ...cut, ...no }, 8);
        b.round([0, 5.3, 0], [0, 5.9, 0], 0.55, 0.25, level > 2 ? GILT : { ...cut, ...no }, 8);
        f.block(0, 1.7, 0.78, 0.9, 2.5, 0.06, { mat: 10 + flag, glyph: 3, ...no });
      });
      const l = W / 2 - 6.4,
        n = max(1, round(l / 3.2));
      for (let i = 0; i < n; i++) {
        const x = e * (6.4 + ((i + 0.5) * l) / n);
        if (way(x, D / 2 - 0.8, 1.6)) continue;
        Y.at(x, D / 2 - 0.8, 0, b => {
          b.block(0, -1.4, 0, l / n + 0.03, 2.3, 0.5, { ...cut, seed: 0.42 });
          b.block(0, 0.9, 0, l / n + 0.03, 0.16, 0.66, { ...cut, ...no });
        });
      }
    }
    // the one who had it laid, or by and by a fountain
    if (level > 2) Y.at(0, 0, 0, b => fountain(b, 5));
    else Y.at(0, 0, PI, b => monument(b, { k: Y.q(5) }, { s: 1.5, plinth: 2.2 }));
    // beds with a kerb, and trees cut to a point, all of one size
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const u = x * (level > 1 ? W * 0.21 : W * 0.29),
          v = z * D * 0.23,
          [w, d] = [W * 0.17, D * 0.24];
        if ([[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]].some(([a, b]) => way(u + (a * w) / 2, v + (b * d) / 2, 0.8))) continue; // prettier-ignore
        Y.at(u, v, 0, (b, f) => {
          for (const e of [-1, 1]) {
            b.block((e * w) / 2, -0.7, 0, 0.3, 1.05, d + 0.3, { ...cut, seed: 0.5 });
            b.block(0, -0.7, (e * d) / 2, w, 1.05, 0.3, { ...cut, seed: 0.5 });
          }
          b.block(0, -0.7, 0, w, 0.92, d, { mat: EARTH, ...no });
          for (const [a, c] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ]) {
            const [X, Z] = [a * (w / 2 - 0.9), c * (d / 2 - 0.9)];
            b.block(X, 0.2, Z, 0.16, 0.6, 0.16, { mat: WOOD, ...no });
            b.round([X, 0.6, Z], [X, 1.0, Z], 0.45, 0.72, LEAF, 8);
            b.round([X, 1.0, Z], [X, 3.3, Z], 0.72, 0.06, LEAF, 8);
          }
          const n = round(w * 1.2);
          for (let i = 0; i < n; i++) flowers(put(f, ((i + 0.5) / n - 0.5) * (w - 2.4), 0.2, 0.9 * (Y.q(30 + i) - 0.5)), Y.q(50 + i)); // prettier-ignore
        });
      }
    if (level < 2) return;
    // the wings, in pieces, with a passage where a lane was
    const o = { mat: 'stone', means: 1, floors: 3, roof: 'slab', look: 0.62, faced: 0 },
      n = max(2, round((D - 3) / 9)),
      L = (D - 3) / n;
    for (const e of [-1, 1])
      for (let i = 0; i < n; i++) {
        const z = -D / 2 + 1 + (i + 0.5) * L,
          x = e * (W / 2 - 3);
        if ([-0.5, -0.25, 0, 0.25, 0.5].some(k => way(x, z + k * L, 2.6))) continue;
        Y.house(x, z, (-e * PI) / 2, L - 0.02, 5.4, o);
      }
    if (level < 3) return;
    for (const e of [-1, 1])
      for (const [z, R, H] of [[D / 2 - 2.6, 3, 17], [-D / 2 + 1.5, 2.6, 21]]) if (!way(e * (W / 2 - 2.6), z, R)) tower(e * (W / 2 - 2.6), z, R, H); // prettier-ignore
  },
  castle: (Y, p) => MEET.seat(Y, p),
  // Beside the road out: how far it still is, and those who ruled.
  milestone(Y) {
    Y.at(0, 0, 0, b => {
      b.block(0, -0.7, 0, 0.95, 0.95, 0.8, { ...cut, seed: 0.5 });
      b.round([0, 0.25, 0], [0, 1.75, 0], 0.32, 0.27, { ...cut, seed: 0.4, caps: 0 }, 12);
      b.round([0, 1.75, 0], [0, 1.98, 0], 0.27, 0.1, { ...cut, ...no }, 12);
      b.block(0, 0.8, 0.27, 0.36, 0.5, 0.08, { ...cut, ...no, seed: 0.8 });
    });
  },
  ruler(Y) {
    Y.at(0, 0, PI, b => monument(b, { k: Y.q(5) }, { s: 1.35, plinth: 2.3 }));
  },
  exchange(Y, { wide: W, deep: D }) {
    // four wings round a court, open to it on arches
    const o = { mat: 'stone', means: 0.95, floors: 3, roof: 'slab', reused: true };
    Y.house(0, -D / 2 + 2.6, 0, W - 0.6, 4.8, o);
    for (const e of [-1, 1]) Y.house(e * (W / 2 - 2.6), 1.6, (-e * PI) / 2, D - 6, 4.6, { ...o, floors: 2 });
    Y.at(0, D / 2 - 1.2, 0, b => {
      for (const x of [-4.6, -2.3, 2.3, 4.6]) b.block(x, -1, 0, 0.8, 5, 0.8, { ...cut });
      b.block(0, 4, 0, 11, 1.1, 1.3, { ...cut, ...no });
      b.block(0, 5.1, 0, 3, 3, 1.3, { ...cut, ...no, tx: 0.2 });
    });
    Y.at(0, 1.4, 0, b => fountain(b, 5));
    for (const e of [-1, 1]) Y.banner(e * 5.8, D / 2, e > 0 ? 3 : 4, e > 0 ? 3 : 5, 8);
  },
  cathedral(Y, p) {
    const { past } = Y,
      m = minster(lineage(past.seed, past.towns[0].id), [sin(p.yaw), cos(p.yaw)], [['Al'], ['ric']]),
      P = layout(m.rec);
    // its door towards the street
    Y.at(0, P.end / 2, PI, (b, f) => great(b, f, m.rec, { lit: false }), 0.2);
  },
};

export function build(p, past) {
  const Y = new Yard(p, past);
  if (p.trade) WORK[p.rank](Y, p.trade, p);
  else (MEET[p.kind] ?? MEET.well)(Y, p);
  return Y;
}
export const isBig = p => !!(p.rank > 1 || ['seat', 'castle', 'church', 'cathedral', 'exchange', 'stage', 'guildhall', 'forecourt'].includes(p.kind)); // prettier-ignore
