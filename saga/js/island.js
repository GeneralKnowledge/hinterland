// An island out of nothing: a volcano comes up from the floor of the sea, layer upon layer of lava, goes out, and is carved by its own rain for four million
// years. The volcano is a demonstration, not a study: how high it is at last was chosen so that the rain leaves an island people can live on. From there on
// nothing is drawn by hand: the rivers, the valleys and where soil and forest come are worked out by the rule of weir/land/carve.js (its Land).
// A square grid, 256 by 256, 150 m a square, x to the east and z to the south, 0 0 in the middle. No drawing in here.
import { Land as Carved } from '../../weir/land/carve.js';
import { noise, hash, smooth, lerp } from 'base/random.js';

const { min, max, hypot, atan2, sqrt, abs, cos, sin, exp } = Math;
export const N = 256,
  SIZE = 150, // metres a square
  FLOOR = -520, // the bottom of the sea round it
  BUILDS = 46, // layers of lava
  STEP = 50000, // years in one step of rain
  STEPS = 84,
  EVERY = 2, // so many steps between two moments that are kept
  LAND_AT = 600000; // years until the fires go out
// The volcanoes: where, how wide in metres, how high above the sea floor, and when they work (0 to 1 of the time of fire).
const VENTS = [
  { x: -1500, z: -1900, R: 14800, high: 2350, from: 0, to: 0.86 },
  { x: 5200, z: 1700, R: 11200, high: 1620, from: 0.22, to: 0.95 },
  { x: -5600, z: 4300, R: 9200, high: 1310, from: 0.34, to: 1 },
  { x: 2600, z: -7000, R: 7600, high: 1080, from: 0.5, to: 1 },
];
export class Island extends Carved {
  constructor(seed = 5) {
    super(seed, { n: N, size: SIZE, rain: 3 });
    this.vents = VENTS;
    this.lava = new Float32Array(N * N); // how hot: 1 where it ran just now
    this.green = new Float32Array(N * N); // soil and what grows on it, 0 to 1
    this.piled = new Float32Array(N * N);
    this.age = 0;
    this.built = 0;
    this.kept = [];
    this.sea = 0;
    const s = seed * 13;
    for (let i = 0; i < N * N; i++) {
      const [x, z] = this.spot(i);
      this.up[i] = 0;
      // old lava is hard, ash and cinders are not; and it lies in tilted beds
      const b = noise(x / 5200, z / 5200, s + 2);
      this.hard[i] = 6.5e-7 * (1 + 0.5 * noise(x / 2300, z / 2300, s + 6) + 0.3 * sin(x / 900 + z / 1700 + 2 * b) + 0.3 * (hash(i, 3, s) - 0.5)); // prettier-ignore
    }
    this.luck = Float32Array.from({ length: N * N * 8 }, (_, i) => 0.45 + 1.1 * hash(i >> 3, i & 7, s + 8));
    // lava is rough: humps, hollows and cracks
    this.rough = Float32Array.from({ length: N * N }, (_, i) => {
      const [x, z] = this.spot(i);
      return 34 * noise(x / 1300, z / 1300, s + 21) + 22 * noise(x / 560, z / 560, s + 22) + 18 * (hash(i, 5, s) - 0.5); // prettier-ignore
    });
    this.#shape();
    this.route();
    this.#keep();
  }
  // Water does not know of squares: where two ways are about as steep it takes now this one, now that, but the same one every time.
  route() {
    super.route();
    const { order, count, to, brim, q, wet, dirs, luck } = this;
    if (!luck) return;
    for (let a = 0; a < count; a++) {
      const i = order[a];
      let best = 0;
      for (let e = 0; e < 8; e++) {
        const o = i + dirs[e],
          s = ((brim[i] - brim[o]) / (e > 3 ? 1.4142 : 1)) * luck[i * 8 + e];
        if (s > best) ((best = s), (to[i] = o));
      }
      q[i] = (wet[i] * SIZE * SIZE) / 31557600;
    }
    for (let a = count - 1; a >= 0; a--) if (to[order[a]] >= 0) q[to[order[a]]] += q[order[a]];
  }
  spot(i) {
    return [((i % N) - N / 2 + 0.5) * SIZE, (((i / N) | 0) - N / 2 + 0.5) * SIZE];
  }
  at(x, z) {
    const k = Math.floor(x / SIZE + N / 2),
      j = Math.floor(z / SIZE + N / 2);
    return j * N + k;
  }
  // How it stands after so much of the time of fire: every volcano a flat shield that grows in both ways, with ridges where it has split.
  #shape() {
    const t = this.built / BUILDS,
      s = this.seed * 13;
    for (let i = 0; i < N * N; i++) {
      const [x, z] = this.spot(i);
      let y = 0;
      for (const [v, V] of VENTS.entries()) {
        const g = smooth(V.from, V.to, t) ** 0.8;
        if (!g) continue;
        const dx = x - V.x,
          dz = z - V.z,
          a = atan2(dz, dx),
          split = 0.13 * cos(3 * a + v * 2 + 0.6 * sin(2 * a)) + 0.12 * noise(cos(a) * 1.7 + v * 9, sin(a) * 1.7, s + 11), // prettier-ignore
          d = hypot(dx, dz) / (V.R * (0.35 + 0.65 * g) * (1 + split)),
          // steep at the top, flat below, and a crater
          c = d < 1 ? 0.62 * (1 - d) ** 1.25 + 0.38 * (1 - d) ** 3.2 : 0;
        const p = V.high * g * c * (1 + 0.09 * noise(x / 1900, z / 1900, s + 12));
        // where two of them meet the one runs up against the other
        y = y + p - (0.55 * y * p) / (y + p + 1);
      }
      this.h[i] = FLOOR + 40 * noise(x / 6000, z / 6000, s + 13) + 14 * noise(x / 900, z / 900, s + 14) + y + this.piled[i] + this.rough[i] * smooth(0, 500, y); // prettier-ignore
    }
  }
  // One layer: some streams of lava run down from the craters to the sea and lie there.
  build() {
    this.built++;
    this.age = (this.built / BUILDS) * LAND_AT;
    this.#shape();
    this.route();
    const t = this.built / BUILDS;
    for (let i = 0; i < N * N; i++) this.lava[i] *= 0.45;
    for (const [v, V] of VENTS.entries()) {
      if (t < V.from + 0.02 || t > V.to + 0.05) continue;
      for (let k = 0; k < 5; k++) {
        const r = q => hash(this.built * 40 + k, v * 9 + q, this.seed + 70),
          a = r(1) * 6.283,
          d = r(2) * 900;
        let i = this.at(V.x + cos(a) * d, V.z + sin(a) * d),
          n = 0;
        if (this.h[i] <= 0) this.lava[i] = max(this.lava[i], 0.8);
        while (i >= 0 && this.h[i] > -30 && n++ < 200) {
          for (const [o, w] of [[0, 1], [1, 0.5], [-1, 0.5], [N, 0.5], [-N, 0.5]]) { // prettier-ignore
            this.lava[i + o] = max(this.lava[i + o], w * (1 - n / 260));
            this.piled[i + o] += 5 * w * r(n % 7);
          }
          i = this.to[i];
        }
      }
    }
    // it spreads before it is hard
    const was = this.piled.slice();
    for (let i = N; i < N * N - N; i++)
      this.piled[i] += 0.12 * (was[i - 1] + was[i + 1] + was[i - N] + was[i + N] - 4 * was[i]);
    this.route();
    if (this.built < BUILDS) this.#keep();
  }
  // One step of rain. The cutting is Land's; what is added here is that a river which has reached its depth wanders and widens its floor, and that soil comes.
  rain_() {
    this.grow(STEP);
    this.age = LAND_AT + this.step * STEP;
    const { h, q, order, count, sea } = this,
      late = smooth(0.25, 0.9, this.step / STEPS);
    for (let i = 0; i < N * N; i++) {
      this.lava[i] = 0;
    }
    for (let a = 0; a < count; a++) {
      const i = order[a];
      if (q[i] < 0.35 || h[i] <= sea) continue;
      const R = min(4, 1 + sqrt(q[i])) * late;
      for (let v = -4; v <= 4; v++)
        for (let u = -4; u <= 4; u++) {
          const o = i + v * N + u,
            d = hypot(u, v);
          if (!d || d > R || o < 0 || o >= N * N || h[o] <= h[i]) continue;
          const floor = h[i] + 1.5 + 3 * d;
          if (h[o] > floor) h[o] -= min(h[o] - floor, (h[o] - floor) * 0.05 + 0.4) * late;
        }
    }
    // the sea comes up at the end, some way into the valleys
    this.sea = 3.5 * smooth(STEPS - 14, STEPS, this.step);
    this.route();
    this.#soil();
    if (this.step % EVERY === 0) this.#keep();
  }
  #soil() {
    const { h, wet, q, green, sea } = this,
      t = this.step / STEPS;
    for (let i = N + 1; i < N * N - N - 1; i++) {
      if (h[i] <= sea) {
        green[i] = 0;
        continue;
      }
      const steep = hypot(h[i + 1] - h[i - 1], h[i + N] - h[i - N]) / (2 * SIZE),
        up = h[i] - sea,
        // it begins where water comes together, spreads, and gets thin high up and where it is too steep to stay
        good =
          0.5 +
          0.5 * smooth(0.3, 1.5, wet[i]) +
          0.3 * smooth(0.02, 0.6, q[i]) -
          1.2 * smooth(0.45, 1, steep) -
          0.9 * smooth(1050, 1700, up),
        [x, z] = this.spot(i),
        when = 0.02 + 0.2 * (1 - min(1, good)) + 0.07 * (1 + noise(x / 2600, z / 2600, 91));
      green[i] = max(0, min(1, good)) * smooth(when, when + 0.16, t);
    }
  }
  #keep() {
    this.kept.push({
      age: this.age,
      fire: this.built < BUILDS || this.step < 1 ? this.built / BUILDS : 1,
      rain: this.step / STEPS,
      sea: this.sea,
      h: this.h.slice(),
      lava: this.lava.slice(),
      green: this.green.slice(),
      q: this.q.slice(),
      to: this.to.slice(),
      brim: this.brim.slice(),
    });
  }
  // All of it, a little at a time: for (const how far of island.run()).
  *run() {
    while (this.built < BUILDS) {
      this.build();
      yield (0.2 * this.built) / BUILDS;
    }
    this.step = 0;
    this.#keep();
    while (this.step < STEPS) {
      this.rain_();
      yield 0.2 + (0.8 * this.step) / STEPS;
    }
  }
  // Smooth height, between the squares.
  height(x, z, h = this.h) {
    const u = min(N - 2.001, max(1, x / SIZE + N / 2 - 0.5)),
      v = min(N - 2.001, max(1, z / SIZE + N / 2 - 0.5)),
      i = u | 0,
      j = v | 0,
      f = u - i,
      g = v - j,
      k = j * N + i;
    return lerp(lerp(h[k], h[k + 1], f), lerp(h[k + N], h[k + N + 1], f), g);
  }
}
