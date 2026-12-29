// How much people have taken from the ground round where they live: wood, mushrooms, nuts, game, everything one can carry home. One rule for a hut, a village, a
// shanty town and a city: everybody goes out for what they need, most of them no further than they must, so what counts is how many live how near.
// Only sums. Whoever draws the ground, plants trees or lets animals out asks at(x, z): 0 where nobody goes, 1 where nothing is left.
import { noise } from './random.js';

const { exp, floor, hypot, max, round } = Math,
  REACH = 52, // metres after which only a third as many still go
  MUCH = 15, // so many people at one's elbow, and two thirds of it is gone
  CELL = 12,
  N = 16, // cells to a block
  SIDE = CELL * N;
export const FUEL = new Set([
  'fallen',
  'fallen2',
  'rotten',
  'deadwood',
  'branch',
  'twigs',
  'twigs2',
  'log',
  'mushrooms',
  'cones',
  'antler',
  'ring',
]); // what nobody leaves lying

export class Gathered {
  // near(x, z, r): everybody who lives within r of there and always has, as [{ x, z, people }]. Others come and go: put().
  constructor(near = () => []) {
    this.near = near;
    this.more = new Map();
    this.clear();
  }
  // Those of one place that changes: [{ x, z, people }], or null when it is gone.
  put(id, l) {
    if (l) this.more.set(id, l);
    else if (!this.more.delete(id)) return;
    this.clear();
  }
  clear() {
    this.blocks = new Map();
    this.last = null;
  }
  // How many people's worth is asked of the ground there.
  asked(x, z, l) {
    let n = 0;
    for (const o of l) n += o.people * exp(-hypot(o.x - x, o.z - z) / REACH);
    return n;
  }
  #block(i, j) {
    const key = i * 65536 + j;
    if (this.last === key) return this.now;
    let b = this.blocks.get(key);
    if (b === undefined) {
      if (this.blocks.size > 1500) this.blocks.clear();
      const x = (i + 0.5) * SIDE,
        z = (j + 0.5) * SIDE,
        R = SIDE * 0.71 + REACH * 5,
        l = [...this.near(x, z, R), ...[...this.more.values()].flat()].filter(
          o => hypot(o.x - x, o.z - z) < R,
        );
      b = null;
      if (l.length) {
        b = new Float32Array((N + 1) * (N + 1));
        for (let v = 0; v <= N; v++)
          for (let u = 0; u <= N; u++) {
            // they go where it is easy to go, so its edge is no circle
            const X = (i * N + u) * CELL,
              Z = (j * N + v) * CELL,
              k = 1 - exp((-this.asked(X, Z, l) * (1 + 0.7 * noise(X / 47, Z / 47, 2401))) / MUCH);
            b[v * (N + 1) + u] = max(0, (k - 0.06) / 0.94);
          }
        if (b.every(k => k <= 0)) b = null;
      }
      this.blocks.set(key, b);
    }
    this.last = key;
    return (this.now = b);
  }
  at(x, z) {
    const i = floor(x / SIDE),
      j = floor(z / SIDE),
      b = this.#block(i, j);
    if (!b) return 0;
    const u = x / CELL - i * N,
      v = z / CELL - j * N,
      p = floor(u),
      q = floor(v),
      k = q * (N + 1) + p,
      s = u - p,
      t = v - q;
    return (b[k] * (1 - s) + b[k + 1] * s) * (1 - t) + (b[k + N + 1] * (1 - s) + b[k + N + 2] * s) * t;
  }
}
// A crowd of single places as a few of them together: [{ x, z, people }], a square of so many metres each.
export function crowds(l, size = 30) {
  const m = new Map();
  for (const { x, z, people = 1 } of l) {
    const k = `${round(x / size)},${round(z / size)}`,
      o = m.get(k) ?? m.set(k, { x: 0, z: 0, people: 0 }).get(k);
    o.x += x * people;
    o.z += z * people;
    o.people += people;
  }
  return [...m.values()].map(o => ({ x: o.x / o.people, z: o.z / o.people, people: o.people }));
}
