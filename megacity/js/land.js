// The ground both towns stand on, before anybody came and ever since: a river from the west to the east, a rock on one bank, a long low rise on the
// other, and round both the fields, whose furrows run each their own way. Only sums. Everything in metres, x to the east and z to the south.
import { hash, lerp, noise, smooth } from 'base/random.js';
import { beside } from 'base/townplan.js';
import { area, middle, clip, narrow } from 'hinterland/js/fabric.js';

const { sin, cos, hypot, floor, PI, min, max, abs, atan2, sqrt } = Math;
export const EAST = 990, // how far from the middle anybody looks, to either side
  SOUTH = 720,
  WIDE = 17; // the river

export class Land {
  // place, if it lies somewhere: { bank: where the river goes, every 30 m, round(x, z): how high the land about it is }
  constructor(seed, place = null) {
    this.seed = seed;
    this.place = place;
    const h = i => hash(seed, i, 4101),
      bend = 60 + 45 * h(1),
      long = 300 + 90 * h(2),
      turn = 6.28 * h(3);
    this.river = {
      wide: WIDE,
      dry: false,
      pts: Array.from({ length: 118 }, (_, i) => {
        const x = -1755 + i * 30;
        return [x, place ? place.bank[i] : bend * sin(x / long + turn) + 26 * noise(x / 160, 1, 4102 + (seed % 97))];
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
    if (!this.place) return this.#own(x, z);
    const far = smooth(0.72, 1.35, hypot(x / 1150, (z - this.bank(x)) / 560));
    return far === 0 ? this.#own(x, z) : lerp(far < 1 ? this.#own(x, z) : 0, this.place.round(x, z) + 5 * noise(x / 90, z / 90, 4116) + 1.5 * noise(x / 31, z / 31, 4117), far); // prettier-ignore
  }
  #own(x, z) {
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
    // where a river runs out into the sea nothing holds its banks up
    const H = this.hill(x, z),
      dry = this.place && H < l + 1 && x > 700 ? H : lerp(l + 1.5 + 0.012 * max(0, w), max(l + 1.8, H), smooth(8, 140, w)); // prettier-ignore
    return w > 3 ? dry : lerp(l - 2.4, dry, smooth(-6, 3, w));
  }
  // How the land is parted. Nobody measured it: a piece is halved whenever there are two heirs, along the slope or down it, by the river towards the water,
  // now and then from a corner, so that a wedge is left over. So there are three-cornered pieces, long ones round a hill and small ones near a town. A tree
  // of cuts, made once; to find a spot in it takes ten small sums.
  #part(p, n, way) {
    const c = middle(p),
      size = abs(area(p)),
      h = i => hash(way, i, 4107 + (this.seed % 53)),
      home = min(...this.first.map(f => hypot(f[0] - c[0], f[1] - c[1]))),
      east = smooth(-90, 90, c[0]),
      most = lerp(3600, 11500, smooth(120, 520, home)) * lerp(0.6, 1.5, h(1)) * lerp(0.9, 1.15, east),
      e = 18,
      gx = this.height(c[0] + e, c[1]) - this.height(c[0] - e, c[1]),
      gz = this.height(c[0], c[1] + e) - this.height(c[0], c[1] - e),
      wet = this.wet(...c),
      bank = atan2(this.bank(c[0] + 30) - this.bank(c[0] - 30), 60),
      along =
        wet < 90
          ? bank
          : hypot(gx, gz) > 0.5
            ? atan2(gx, -gz)
            : 0.4 + 0.9 * noise(c[0] / 300, c[1] / 300, 4106), // level
      span = a => {
        const l = p.map(q => q[0] * cos(a) + q[1] * sin(a));
        return [min(...l), max(...l)];
      };
    const leaf = () => {
      // the plough goes the long way, and on a slope never straight down it
      let best = along,
        long = 0;
      for (const a of [
        along,
        along + PI / 2,
        ...p.map((q, i) => atan2(p[(i + 1) % p.length][1] - q[1], p[(i + 1) % p.length][0] - q[0])),
      ]) {
        const [u, v] = span(a),
          k = (v - u) * (1 - 0.5 * min(1, hypot(gx, gz) / 5) * abs(sin(a - along)));
        if (k > long * 1.02) ((long = k), (best = a));
      }
      return { id: way, turn: best, c, size };
    };
    if (n > 13 || size < most * 1.3) return leaf();
    for (let i = 0; i < 6; i++) {
      let a, k; // which way the cut looks, and where it is
      if (h(10 + i) < 0.1 && size < 40000) {
        const q = p[floor(h(20 + i) * p.length)];
        a = atan2(c[1] - q[1], c[0] - q[0]) + PI / 2 + 0.7 * (h(30 + i) - 0.5);
        k = q[0] * cos(a) + q[1] * sin(a);
      } else {
        const s = [along, along + PI / 2].map(b => span(b)),
          w = s.map(([u, v]) => v - u),
          j = w[0] * (0.8 + 0.4 * h(40 + i)) > w[1] * lerp(1, 1.5, east) ? 0 : 1; // the lord’s side likes them long
        a = along + (j * PI) / 2 + lerp(0.6, 0.3, east) * (h(50 + i) - 0.5);
        const [u, v] = span(a);
        k = lerp(u, v, 0.5 + 0.34 * (h(60 + i) - 0.5));
      }
      const x = cos(a),
        z = sin(a),
        l = clip(p, x, z, k),
        r = clip(p, -x, -z, -k);
      if (l.length < 3 || r.length < 3) continue;
      const s = [l, r].map(o => abs(area(o)));
      if (min(...s) < size * 0.2 || min(...[l, r].map(narrow)) < 26 + 0.06 * sqrt(size)) continue;
      return { x, z, k, l: this.#part(l, n + 1, way * 2), r: this.#part(r, n + 1, way * 2 + 1) };
    }
    return leaf();
  }
  // Whose piece a spot is in (id, c: its middle, size), which way its furrows run, and how far it is to the edge of that piece.
  field(x, z) {
    this.parted ??= this.#part([[-1010, -740], [1010, -740], [1010, 740], [-1010, 740]], 0, 1); // prettier-ignore
    // no boundary is quite straight: it goes round a stone here and a tree there
    const u = x + 9 * noise(x / 71, z / 71, 4111) + 2.2 * noise(x / 17, z / 17, 4112),
      v = z + 9 * noise(x / 71, z / 71, 4113) + 2.2 * noise(x / 17, z / 17, 4114);
    let o = this.parted,
      edge = 1e9;
    while (o.l) {
      const d = u * o.x + v * o.z - o.k;
      edge = min(edge, abs(d));
      o = d < 0 ? o.l : o.r;
    }
    return { id: o.id, turn: o.turn, edge, c: o.c, size: o.size };
  }
}
