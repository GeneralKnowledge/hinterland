// The ground both towns stand on, before anybody came and ever since: a river from the west to the east, a rock on one bank, a long low rise on the
// other, and round both the fields, whose furrows run each their own way. Only sums. Everything in metres, x to the east and z to the south.
import { hash, lerp, noise, smooth } from 'base/random.js';
import { beside } from 'base/townplan.js';

const { sin, cos, hypot, floor, PI, min, max } = Math;
export const EAST = 990, // how far from the middle anybody looks, to either side
  SOUTH = 720,
  WIDE = 17; // the river

export class Land {
  constructor(seed) {
    this.seed = seed;
    const h = i => hash(seed, i, 4101),
      bend = 60 + 45 * h(1),
      long = 300 + 90 * h(2),
      turn = 6.28 * h(3);
    this.river = {
      wide: WIDE,
      dry: false,
      pts: Array.from({ length: 118 }, (_, i) => {
        const x = -1755 + i * 30;
        return [x, bend * sin(x / long + turn) + 26 * noise(x / 160, 1, 4102 + (seed % 97))];
      }),
    };
    const at = x => this.bank(x);
    // one by a ford under a rock, the other on the opposite bank, where a second road comes down to the water
    const a = -330 - 35 * h(4),
      b = 330 + 35 * h(5);
    this.first = [
      [a, at(a) - 62],
      [b, at(b) + 58],
    ];
    this.heights = [
      { x: a + 45 * (h(6) - 0.5), z: at(a) - 178, high: 15, R: 62, long: 1.4, turn: 0.5 * h(7), crag: true },
      { x: b + 60 * (h(8) - 0.5), z: at(b) + 205, high: 8, R: 95, long: 1.7, turn: 0.4 - 0.8 * h(9) },
      {
        x: 60 * (h(10) - 0.5),
        z: at(0) + (h(11) < 0.5 ? -190 : 190),
        high: 6,
        R: 110,
        long: 1.3,
        turn: h(12),
      },
    ];
  }
  // Where the middle of the river is.
  bank(x) {
    const l = this.river.pts,
      i = min(l.length - 2, max(0, floor((x + 1755) / 30))),
      t = (x - l[i][0]) / 30;
    return lerp(l[i][1], l[i + 1][1], t);
  }
  // How high the water stands there.
  level(x) {
    return -1.2 - 0.0016 * x;
  }
  // Metres to the edge of the water, less than nothing in it.
  wet(x, z) {
    const d = z - this.bank(x);
    if (d > 190 || d < -190) return Math.abs(d) - 40;
    const i = max(1, min(this.river.pts.length - 2, floor((x + 1755) / 30) + 1));
    return beside(this.river.pts.slice(max(0, i - 7), i + 7), x, z)[0] - WIDE / 2;
  }
  hill(x, z) {
    let y = 6.5 * noise(x / 430, z / 430, 4103 + (this.seed % 89)) + 2 * noise(x / 130, z / 130, 4104);
    for (const h of this.heights) {
      const c = cos(h.turn),
        s = sin(h.turn),
        u = ((x - h.x) * c + (z - h.z) * s) / h.long,
        v = -(x - h.x) * s + (z - h.z) * c,
        d = hypot(u, v) / h.R + 0.14 * noise(x / 37, z / 37, 4105);
      y += h.high * (h.crag ? 1 - smooth(0.42, 1.05, d) : 1 - smooth(0, 1.25, d));
    }
    return y + 5;
  }
  height(x, z) {
    const w = this.wet(x, z),
      l = this.level(x);
    if (w > 150) return this.hill(x, z);
    const dry = lerp(l + 1.5 + 0.012 * max(0, w), max(l + 1.8, this.hill(x, z)), smooth(8, 140, w));
    return w > 3 ? dry : lerp(l - 2.4, dry, smooth(-6, 3, w));
  }
  // How the fields lie: whose piece a spot is in, which way its furrows run, and how far it is to the edge of that piece. On the west side
  // everybody cleared what they could, small and crooked; on the east one lord had the land measured out in long strips.
  field(x, z) {
    const east = smooth(-90, 90, x + 60 * noise(z / 200, 3, 4106)),
      size = lerp(105, 165, east),
      stray = lerp(0.95, 0.35, east),
      i0 = floor(x / size),
      j0 = floor(z / size);
    let a = 1e9,
      b = 1e9,
      who = null;
    for (let i = i0 - 1; i <= i0 + 1; i++)
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const k = i * 97 + this.seed,
          px = (i + 0.5 + stray * (hash(k, j, 4107) - 0.5)) * size,
          pz = (j + 0.5 + stray * (hash(k, j, 4108) - 0.5)) * size,
          d = hypot(px - x, pz - z);
        if (d < a) [b, a, who] = [a, d, [k, j]];
        else if (d < b) b = d;
      }
    const h = hash(who[0], who[1], 4109);
    return { id: who[0] * 1009 + who[1], turn: east > 0.5 ? 0.32 + 0.35 * (h - 0.5) + (hash(who[0], who[1], 4110) < 0.25 ? PI / 2 : 0) : h * PI, edge: (b - a) / 2 }; // prettier-ignore
  }
}
