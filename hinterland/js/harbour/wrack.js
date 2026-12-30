// What the tide leaves behind. Every high water draws a line on the beach, and along it lies whatever it carried: weed, shells, a starfish, a board of
// somebody's boat. It stays until a tide comes higher and takes it away again. So between full moon and half moon there are several lines, the oldest on top.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { WOOD, OLD, STONE } from 'base/stuff.js';
import { rag, stick, put, basket } from 'base/goods.js';
import { TOUCH } from 'base/stage.js';
import { hash } from 'base/random.js';
import { level, turn, shore, sea } from '../coast.js';
import { sample } from '../map.js';
import { strand } from './gulls.js';

const { hypot, floor, cos, sin, round, PI } = Math,
  CELL = 5.5, // metres of beach for each thing
  REACH = TOUCH ? 42 : 70,
  w = { mat: WOOD, solid: false },
  h = (a, b) => hash(a, b, 2960);
// Kinds, and how often each lies there.
const weed = seed => b => {
    for (let i = 0; i < 26; i++) {
      const a = h(i, seed) * 6.28,
        r = 0.75 * h(i, seed + 1) ** 0.7,
        l = 0.25 + 0.45 * h(i, seed + 2),
        t = h(i, seed + 3) * 6.28,
        x = 1.5 * r * cos(a),
        z = 0.6 * r * sin(a),
        y = 0.02 + 0.1 * (1 - r) + 0.03 * h(i, 9);
      stick(b, [x, y, z], [x + l * cos(t), 0.015, z + l * sin(t)], 0.02 + 0.03 * h(i, seed + 4), {
        ...rag([10, 8, 10, 13, 8, 0][i % 6]),
        thin: 1,
      });
    }
  },
  shells = seed => b => {
    for (let i = 0; i < 16; i++) {
      const s = 0.035 + 0.05 * h(i, seed),
        o = put(b, 1.3 * (h(i, seed + 1) - 0.5), 0, 0.9 * (h(i, seed + 2) - 0.5), 6 * h(i, seed + 3));
      o.hex([[-s, 0, -s * 0.7], [s, 0, -s * 0.7], [s * 0.5, 0, s], [-s * 0.5, 0, s], [-s * 0.6, s * 0.7, -s * 0.3], [s * 0.6, s * 0.7, -s * 0.3], [s * 0.3, s * 0.4, s * 0.6], [-s * 0.3, s * 0.4, s * 0.6]], rag([5, 5, 14, 12][i % 4])); // prettier-ignore
    }
  },
  star = b => {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.15 * h(i, 5),
        x = cos(a),
        z = sin(a);
      stick(b, [0, 0.03, 0], [0.08 * x, 0.028, 0.08 * z], 0.026, rag(11));
      stick(b, [0.07 * x, 0.028, 0.07 * z], [0.17 * x - 0.02 * z, 0.012, 0.17 * z + 0.02 * x], 0.015, rag(9));
    }
  },
  log = b => {
    b.round([-1.6, 0.1, 0], [0.4, 0.16, 0.2], 0.13, 0.1, { mat: OLD, solid: false });
    b.round([0.4, 0.16, 0.2], [1.7, 0.2, -0.1], 0.1, 0.05, { mat: OLD, solid: false });
    stick(b, [0.3, 0.16, 0.2], [0.7, 0.62, 0.5], 0.035, w);
    stick(b, [-0.7, 0.14, 0.1], [-0.9, 0.55, -0.15], 0.03, w);
    weed(31)(put(b, -0.6, 0, 0.3));
  },
  plank = b => {
    put(b, 0, 0, 0, 0.3).hex([[-0.9, 0, -0.1], [0.8, 0.02, -0.1], [0.8, 0.02, 0.1], [-0.9, 0, 0.1], [-0.9, 0.05, -0.1], [0.95, 0.09, -0.1], [0.8, 0.07, 0.1], [-0.9, 0.05, 0.1]], w); // prettier-ignore
    stick(b, [-0.5, 0.05, -0.02], [-0.5, 0.15, -0.02], 0.012, w);
    weed(41)(put(b, 0.7, 0, 0.1));
  },
  lost = b => {
    basket(put(b, 0, -0.12, 0));
    shells(51)(b);
  },
  stones = b => {
    for (let i = 0; i < 9; i++) b.block(1.4 * (h(i, 60) - 0.5), -0.03, 0.8 * (h(i, 61) - 0.5), 0.08 + 0.16 * h(i, 62), 0.07 + 0.06 * h(i, 63), 0.08 + 0.1 * h(i, 64), { mat: STONE, course: -1, yaw: 6 * h(i, 65), tx: 0.7, tz: 0.7, solid: false }); // prettier-ignore
  };
const KINDS = [weed(1), weed(11), weed(21), shells(1), shells(11), star, log, plank, lost, stones],
  ODDS = [0, 1, 2, 0, 1, 2, 0, 1, 2, 3, 4, 3, 4, 3, 5, 5, 6, 7, 7, 8, 9, 9];

// The lines that lie on a beach on that date, newest first: [{ n: which tide, y }].
export function lines(date) {
  const l = [];
  let t = date;
  for (let i = 0; i < 5; i++) {
    const p = turn(t - 0.5715, true),
      last = p.date > date ? turn(p.date - 0.62, true) : p,
      y = level(last.date);
    if (last.date <= date && !l.some(o => o.n === round(last.date / 0.5714)) && l.every(o => o.y < y - 0.12)) l.push({ n: round(last.date / 0.5714), y }); // prettier-ignore
    t = last.date - 0.02;
  }
  return l;
}
export class Wrack {
  constructor(g) {
    this.g = g;
    this.now = new Map(); // what lies here: `z,n` > { mesh, kind }
    this.spare = KINDS.map(() => []);
    this.wait = 0;
  }
  #mesh(kind) {
    const { stage, homes } = this.g.edge;
    this.shapes ??= [];
    if (!this.shapes[kind]) {
      const b = new Mason(0.3 + 0.07 * kind);
      KINDS[kind](b);
      this.shapes[kind] = b.geometry();
    }
    const at = { x: 0, y: -999, z: 0 },
      m = new THREE.Mesh(this.shapes[kind], homes.mat);
    m.renderOrder = 1;
    stage.put(m, at);
    return { m, at, kind };
  }
  update(dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.6;
    const { eye } = this.g.stage,
      near = shore(eye.x, eye.z) < 160 + REACH && !this.g.inside(),
      want = new Set();
    if (near)
      for (const { n, y } of lines(this.g.date()))
        for (let j = floor((eye.z - REACH) / CELL); j <= (eye.z + REACH) / CELL; j++) {
          if (h(j, n) < 0.25) continue;
          const key = `${j},${n}`;
          if (this.now.has(key)) {
            want.add(key);
            continue;
          }
          const z = (j + h(n, j)) * CELL,
            high = y - 0.02 - 0.13 * h(j + 7, n);
          if (sea.y > high + 0.1) continue; // it is being brought just now
          const x = strand(z, high, eye.x);
          if (x === null || hypot(x - eye.x, z - eye.z) > REACH) continue;
          const kind = ODDS[floor(h(j + 3, n + 5) * ODDS.length)],
            o = this.spare[kind].pop() ?? this.#mesh(kind);
          Object.assign(o.at, { x, z, y: sample(x, z) - 0.015 });
          o.m.rotation.y = 0.6 * (h(j, n + 9) - 0.5) + PI / 2 + (kind > 5 ? 2 * h(j, n + 8) : 0); // along the line, more or less
          o.m.scale.setScalar(0.75 + 0.6 * h(j, n + 10));
          o.m.visible = true;
          this.now.set(key, o);
          want.add(key);
        }
    for (const [key, o] of this.now)
      if (!want.has(key) || hypot(o.at.x - eye.x, o.at.z - eye.z) > REACH * 1.25) {
        o.m.visible = false;
        o.at.y = -999;
        this.spare[o.kind].push(o);
        this.now.delete(key);
      }
  }
}
