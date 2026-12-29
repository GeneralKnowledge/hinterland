// The island the years play on, as squares of 200 m: opened from lands/*.json (made by tools/land.mjs), and how long it takes to walk or sail across it.
// Nothing here knows of people. No drawing.
import { clamp, hash } from '../../history/sums.js';
export const COVER = Object.fromEntries(['sea', 'lake', 'snow', 'rock', 'heath', 'pine', 'leaf', 'grass', 'steppe', 'sand', 'stone', 'marsh', 'salt'].map((k, i) => [k, i])); // as in grown/js/cover.js
const { SEA, LAKE } = { SEA: 0, LAKE: 1 },
  { min, max, abs, sqrt } = Math;

export async function open(o) {
  const get = async (s, T) => {
    const raw = Uint8Array.from(atob(s), c => c.charCodeAt(0)),
      b = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
    return new T(b);
  };
  const [h, cover, soil, wood, wet, river] = await Promise.all([get(o.h, Int16Array), ...['cover', 'soil', 'wood', 'wet', 'river'].map(k => get(o[k], Uint8Array))]);
  return new Isle({ ...o, h, cover, soil, wood, wet, river });
}

export class Isle {
  constructor(o) {
    Object.assign(this, o); // name, seed, n, size, h (quarter metres), cover, soil, wood, wet, river, iron, stone, salt, silver
    const { n, cover, soil, wood, wet, river } = this,
      N = (this.N = n * n),
      near = (i, r, ok) => {
        const x = i % n,
          y = (i / n) | 0;
        for (let b = max(0, y - r); b <= min(n - 1, y + r); b++) for (let a = max(0, x - r); a <= min(n - 1, x + r); a++) if (ok(b * n + a)) return true;
        return false;
      };
    this.dry = Uint8Array.from(cover, c => (c > LAKE ? 1 : 0)); // land
    this.shore = new Uint8Array(N); // land beside the sea (1) or a lake (2)
    this.crop = new Float32Array(N); // how many people a square feeds when it is ploughed, in an ordinary year with wooden tools
    this.wild = new Float32Array(N); // and what it gives without a plough: sheep, pigs, game, fish
    this.ditch = new Float32Array(N); // what it would give besides if a river were led onto it
    this.fresh = new Uint8Array(N); // water to drink close by
    const area = (this.size / 200) ** 2; // the numbers below are for a square of 200 m
    for (let i = 0; i < N; i++) {
      const c = cover[i];
      if (c === SEA || c === LAKE) {
        if (near(i, 1, j => cover[j] > LAKE)) this.wild[i] = c === SEA ? 2.4 : 1.8;
        continue;
      }
      this.shore[i] = near(i, 1, j => cover[j] === SEA) ? 1 : near(i, 1, j => cover[j] === LAKE) ? 2 : 0;
      this.crop[i] = 6 * (soil[i] / 255) ** 1.2;
      this.wild[i] = { 4: 0.35, 5: 0.25, 6: 0.4, 7: 0.8, 8: 0.55, 11: 0.4 }[c] ?? 0.05;
      if (river[i] > 60) this.wild[i] += 0.8;
      this.fresh[i] = river[i] || near(i, 3, j => river[j] || cover[j] === LAKE) ? 1 : 0;
      if (wet[i] < 75 && near(i, 5, j => river[j] > 24)) this.ditch[i] = 2.6 * clamp((90 - wet[i]) / 50, 0, 1) * (this.steep(i) < 0.08 ? 1 : 0);
    }
    if (area !== 1) for (const a of [this.crop, this.wild, this.ditch]) for (let i = 0; i < N; i++) a[i] *= area;
    // what lies within a kilometre of a square, added up once
    this.rich = new Float32Array(N);
    const disk = [];
    for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if ((x * x + y * y) * area <= 26) disk.push([x, y]);
    this.disk = disk;
    for (let i = 0; i < N; i++) if (this.dry[i]) for (const [x, y] of disk) this.rich[i] += this.worth(this.off(i, x, y));
    this.d = new Float32Array(N);
    this.back = new Int32Array(N);
    this.mark = new Uint32Array(N);
    this.stamp = 0;
    this.land = this.dry.reduce((a, b) => a + b, 0);
  }
  worth(i) {
    return i < 0 ? 0 : this.crop[i] + this.wild[i];
  }
  off(i, x, y) {
    const { n } = this,
      X = (i % n) + x,
      Y = ((i / n) | 0) + y;
    return X < 0 || Y < 0 || X >= n || Y >= n ? -1 : Y * n + X;
  }
  steep(i) {
    const { n, h, size } = this,
      x = i % n;
    return x && x < n - 1 && i >= n && i < n * n - n ? sqrt((h[i + 1] - h[i - 1]) ** 2 + (h[i + n] - h[i - n]) ** 2) / 8 / size : 0;
  }
  gap(a, b) {
    const { n } = this;
    return (sqrt((a % n - b % n) ** 2 + (((a / n) | 0) - ((b / n) | 0)) ** 2) * this.size) / 1000;
  } // km as the crow flies
  // Hours from one square to the next with a load: slower uphill, through woods and marsh, over rivers; a boat is quick but has to be loaded.
  hop(i, j) {
    const { cover, h, size, wood, river } = this,
      far = (size / 4000) * (abs(i - j) === 1 || abs(i - j) === this.n ? 1 : 1.414),
      a = cover[i] > LAKE,
      b = cover[j] > LAKE;
    if (!b) return -far * 0.62 - (a ? 0.5 : 0); // below 0: on the water, where a better ship helps
    const rise = abs(h[j] - h[i]) / 4 / size;
    return far * (1 + 7 * rise + (0.5 * wood[j]) / 255 + (cover[j] === COVER.marsh ? 1.5 : 0) + (cover[j] <= 3 ? 1 : 0)) + (river[j] > 36 && river[i] <= 36 ? 0.12 + river[j] / 500 : 0) + (a ? 0 : 0.25);
  }
  #hops() {
    const { n, N } = this,
      t = (this.hops = new Float32Array(N * 8).fill(1e9));
    this.dirs = [1, -1, n, -n, n + 1, 1 - n, n - 1, -n - 1];
    for (let i = 0; i < N; i++)
      for (let q = 0; q < 8; q++) {
        const j = i + this.dirs[q];
        if (j >= 0 && j < N && abs((j % n) - (i % n)) < 2) t[i * 8 + q] = this.hop(i, j);
      }
  }
  // Everything within `limit` hours of a square, nearest first: see(square, hours) for each; return true to stop. this.back leads home.
  walk(from, limit, see, sail = 1) {
    if (!this.hops) this.#hops();
    const { d, back, mark, N, hops, dirs } = this,
      s = ++this.stamp,
      W = 0.05,
      pails = [[from]],
      done = (this.done ??= new Uint32Array(N));
    d[from] = 0;
    back[from] = -1;
    mark[from] = s;
    for (let k = 0; k < pails.length; k++) {
      const l = pails[k];
      if (!l) continue;
      for (let e = 0; e < l.length; e++) {
        const i = l[e];
        if (done[i] === s) continue;
        done[i] = s;
        if (see(i, d[i])) return;
        for (let q = 0; q < 8; q++) {
          const t = hops[i * 8 + q];
          if (t > 1e8) continue;
          const j = i + dirs[q],
            v = d[i] + (t < 0 ? -t * sail : t);
          if (v > limit || done[j] === s || (mark[j] === s && d[j] <= v)) continue;
          mark[j] = s;
          d[j] = v;
          back[j] = i;
          (pails[(v / W) | 0] ??= []).push(j);
        }
      }
    }
  }
  way(to) {
    const l = [];
    for (let i = to; i >= 0; i = this.back[i]) l.push(i);
    return l.reverse();
  }
  // Why somebody would give this place its name (the words history/names.js knows).
  look(i, c = hash(i, 'look')) {
    const near = (l, km) => l.some(j => this.gap(i, j) < km),
      { n } = this;
    if (near(this.iron, 1.2)) return 'iron';
    if (near(this.salt, 1.2)) return 'salt';
    const river = [0, 1, -1, n, -n, n + 1, n - 1, 1 - n, -n - 1].some(d => this.river[i + d] > 40);
    if (this.shore[i] === 1) return river ? 'mouth' : 'coast';
    if (this.shore[i] === 2) return 'lake';
    if (river) return c % 2 ? 'ford' : 'river';
    if (this.h[i] > 1200 || this.steep(i) > 0.09) return 'hill';
    return this.wood[i] > 110 ? 'wood' : 'field';
  }
}
// The nearest first: put(how far, what), take() gives back what is nearest.
export class Queue {
  k = [];
  v = [];
  put(d, x) {
    const { k, v } = this;
    let i = k.length;
    while (i) {
      const p = (i - 1) >> 1;
      if (k[p] <= d) break;
      k[i] = k[p];
      v[i] = v[p];
      i = p;
    }
    k[i] = d;
    v[i] = x;
  }
  take() {
    const { k, v } = this,
      x = v[0],
      d = k.pop(),
      y = v.pop(),
      n = k.length;
    if (!n) return x;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && k[c + 1] < k[c]) c++;
      if (k[c] >= d) break;
      k[i] = k[c];
      v[i] = v[c];
      i = c;
    }
    k[i] = d;
    v[i] = y;
    return x;
  }
  get size() {
    return this.k.length;
  }
}
