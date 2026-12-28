// The inside of a mountain, in cells of 0.4 m: what each is made of, and how to get from one to another. No drawing in it, and nobody.
// It answers the calls every underground space does, in metres: open, floor, roof, fits, way (see README.md).
import { hash, noise } from 'base/random.js';

export const C = 0.4,
  W = 96,
  H = 44,
  D = 80, // across, up, into the mountain
  ROCK = 0,
  OPEN = 1,
  IRON = 2,
  COPPER = 3,
  MURK = 4,
  WATER = 5, // a pocket nobody has found yet
  BOARD = 7, // shut with planks by somebody from above
  POOL = 6; // open, and under water
export const ORE = { iron: IRON, copper: COPPER, murk: MURK },
  NAMED = { [IRON]: 'iron', [COPPER]: 'copper', [MURK]: 'murk' };
const N = W * H * D,
  dY = W,
  dZ = W * H;
export const cell = (x, y, z) => (z * H + y) * W + x,
  place = c => [c % W, Math.floor(c / W) % H, Math.floor(c / dZ)],
  metres = c => {
    const [x, y, z] = place(c);
    return [(x + 0.5) * C, y * C, (z + 0.5) * C];
  },
  far = (a, b) => {
    const p = place(a),
      q = place(b);
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  },
  inside = (x, y, z, m = 2) => x >= m && y >= m && z >= m && x < W - m && y < H - m && z < D - m;
const SIDE = [
    [1, 0, 10],
    [-1, 0, 10],
    [0, 1, 10],
    [0, -1, 10],
    [1, 1, 14],
    [1, -1, 14],
    [-1, 1, 14],
    [-1, -1, 14],
  ],
  ROUND = [[0, 0], ...SIDE];

export class Rock {
  constructor(seed, kept) {
    this.seed = seed;
    this.k = new Uint8Array(N);
    this.version = 0;
    this.fields = new Map();
    this.uses = 0;
    this.fresh = []; // cells that have changed since somebody last looked: for whoever draws them
    this.veins = [];
    this.pockets = [];
    this.#grow();
    if (kept) {
      let i = 0;
      for (let j = 0; j < kept.length; j += 2) {
        this.k.fill(kept[j], i, i + kept[j + 1]);
        i += kept[j + 1];
      }
    }
    this.index();
  }
  // Open cells have numbers, so that what is known about the ways needs room for them only and not for the whole mountain.
  index() {
    this.no = new Int32Array(N);
    this.many = 1;
    this.pools = new Set(); // cells under water
    this.shut = []; // what has been boarded up, for whoever goes by how much room there is
    this.dug = []; // what has been opened since, for the fields to catch up with
    this.lost = 0;
    this.fields.clear();
    for (let c = 0; c < N; c++) {
      if (this.k[c] === OPEN || this.k[c] === POOL) this.no[c] = this.many++;
      if (this.k[c] === POOL) this.pools.add(c);
    }
  }
  save() {
    const l = [];
    let v = this.k[0],
      n = 0;
    for (const q of this.k)
      if (q === v) n++;
      else {
        l.push(v, n);
        v = q;
        n = 1;
      }
    l.push(v, n);
    return l;
  }
  // Ore lies in crooked sheets and strings; murk only far down. Water stands in closed pockets.
  #grow() {
    const { seed: s, k } = this,
      vein = (kind, i, y0, y1, long, thick) => {
        let x = 12 + (W - 24) * hash(i, 1, s),
          y = y0 + (y1 - y0) * hash(i, 2, s),
          z = 14 + (D - 26) * hash(i, 3, s),
          a = 6.283 * hash(i, 4, s),
          b = 0.5 * (hash(i, 5, s) - 0.5);
        const cells = [];
        for (let q = 0; q < long; q++) {
          a += 0.7 * (hash(i, q + 20, s) - 0.5);
          b += 0.35 * (hash(i, q + 220, s) - 0.5) - b * 0.1;
          x += Math.cos(a);
          z += Math.sin(a);
          y += b;
          const r = thick * (0.7 + 0.6 * hash(i, q + 420, s));
          for (let X = Math.floor(x - r); X <= x + r; X++)
            for (let Y = Math.floor(y - r * 0.7); Y <= y + r * 0.7; Y++)
              for (let Z = Math.floor(z - r); Z <= z + r; Z++) {
                if (!inside(X, Y, Z) || Math.hypot(X - x, (Y - y) * 1.4, Z - z) > r) continue;
                const c = cell(X, Y, Z);
                if (k[c] === ROCK) {
                  k[c] = kind;
                  cells.push(c);
                }
              }
        }
        if (cells.length > 8) this.veins.push({ id: this.veins.length, kind, cells });
      };
    for (let i = 0; i < 13; i++) vein(IRON, i, 6, H - 8, 16 + 14 * hash(i, 9, s), 1.35);
    for (let i = 20; i < 29; i++) vein(COPPER, i, 10, H - 6, 12 + 12 * hash(i, 9, s), 1.25);
    for (let i = 40; i < 44; i++) vein(MURK, i, 4, 9, 9 + 8 * hash(i, 9, s), 1.1);
    for (let i = 60; i < 65; i++) {
      const x = 14 + (W - 28) * hash(i, 1, s),
        y = 6 + 18 * hash(i, 2, s),
        z = 24 + (D - 36) * hash(i, 3, s),
        r = 3 + 2.4 * hash(i, 4, s),
        cells = [];
      for (let X = Math.floor(x - r); X <= x + r; X++)
        for (let Y = Math.floor(y - r * 0.6); Y <= y + r * 0.6; Y++)
          for (let Z = Math.floor(z - r); Z <= z + r; Z++) {
            if (!inside(X, Y, Z) || Math.hypot(X - x, (Y - y) / 0.6, Z - z) > r) continue;
            k[cell(X, Y, Z)] = WATER;
            cells.push(cell(X, Y, Z));
          }
      this.pockets.push({ at: cell(Math.round(x), Math.round(y), Math.round(z)), cells });
    }
  }
  is(c) {
    return this.k[c];
  }
  // Takes a cell away. Gives back what it was.
  dig(c) {
    const was = this.k[c];
    if (was === OPEN || was === POOL) return was;
    const by = [c + dY, c + 1, c - 1, c + dZ, c - dZ].filter(o => this.stand(o));
    this.k[c] = OPEN;
    this.no[c] ||= this.many++;
    this.version++;
    this.fresh.push(c);
    this.dug.push(c);
    if (by.some(o => !this.stand(o))) this.lost = this.version; // a floor or a wall somebody held on to has gone
    return was;
  }
  // Whether whoever stands in b could see somebody in a.
  sight(a, b) {
    const p = place(a).map((v, i) => v + (i === 1 ? 1 : 0)),
      q = place(b).map((v, i) => v + (i === 1 ? 3 : 0)),
      n = Math.ceil(2 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    for (let i = 1; i < n; i++) {
      const c = this.k[cell(...p.map((v, j) => Math.round(v + ((q[j] - v) * i) / n)))];
      if (c !== OPEN && c !== POOL) return false;
    }
    return true;
  }
  board(c) {
    if (this.k[c] !== OPEN) return;
    this.fill(c, BOARD);
    this.shut.push(c);
    this.lost = this.version;
    this.fields.clear();
  }
  fill(c, kind) {
    if (this.k[c] === POOL) this.pools.delete(c);
    if (kind === POOL) this.pools.add(c);
    this.k[c] = kind;
    this.no[c] ||= this.many++;
    this.version++;
    this.fresh.push(c);
  }
  // Water from a pocket runs down into what lies below: n cells of it from c on. Gives back the cells it now stands in.
  flood(from, n) {
    const { k } = this,
      seen = new Set([from]),
      q = [from],
      l = [];
    while (q.length && l.length < n) {
      let b = 0; // the lowest first
      for (let i = 1; i < q.length; i++) if (Math.floor(q[i] / W) % H < Math.floor(q[b] / W) % H) b = i;
      const c = q.splice(b, 1)[0];
      l.push(c);
      for (const o of [-dY, 1, -1, dZ, -dZ, dY])
        if (k[c + o] === OPEN && !seen.has(c + o)) {
          seen.add(c + o);
          q.push(c + o);
        }
    }
    for (const c of l) this.fill(c, POOL);
    this.fields.clear();
    return l;
  }
  // Whether one of them can be in this cell: room for it, and something to stand on or hold on to.
  stand(c) {
    const { k } = this;
    return k[c] === OPEN && k[c + dY] === OPEN && (k[c - dY] !== OPEN || this.wall(c));
  }
  wall(c) {
    const { k } = this;
    return k[c + 1] !== OPEN || k[c - 1] !== OPEN || k[c + dZ] !== OPEN || k[c - dZ] !== OPEN;
  }
  floored(c) {
    return this.stand(c) && this.k[c - dY] !== OPEN && this.k[c - dY] !== POOL;
  }
  // How far it is to `to` from everywhere, in tenths of a cell, by the numbers of open cells (`no`). What has been dug since is worked in;
  // where a floor has gone it can say a way is there that is not (see route), until it is renewed.
  field(to, renew) {
    let f = this.fields.get(to);
    if (f && !renew) {
      f.used = ++this.uses;
      if (f.dug < this.dug.length) this.#catchUp(f);
      return f.d;
    }
    if (!f && this.fields.size > 90) {
      let old = null;
      for (const [k, q] of this.fields) if (!old || q.used < old[1].used) old = [k, q];
      this.fields.delete(old[0]);
    }
    const { no } = this,
      d = f && f.d.length > this.many + 100 ? f.d.fill(0) : new Uint16Array(this.many + 1500),
      Q = (this.queue ??= Array.from({ length: 32 }, () => []));
    for (const q of Q) q.length = 0;
    d[no[to]] = 1;
    Q[1].push(to);
    let left = 1;
    for (let t = 1; left; t++) {
      const q = Q[t & 31];
      for (let i = 0; i < q.length; i++) {
        const c = q[i];
        left--;
        if (d[no[c]] !== t) continue;
        left += this.#spread(c, t, d, (n, v) => Q[v & 31].push(n));
      }
      q.length = 0;
    }
    f = { d, dug: this.dug.length, lost: this.version, used: ++this.uses };
    this.fields.set(to, f);
    return d;
  }
  // From a cell that is t away to those beside it: how many are nearer than was thought.
  #spread(c, t, d, put) {
    const { no, k } = this;
    let m = 0;
    const go = (n, v) => {
      const i = no[n];
      if (i && v < 65000 && (!d[i] || d[i] > v) && this.stand(n)) {
        d[i] = v;
        put(n, v);
        m++;
      }
    };
    for (const [x, z, w] of SIDE) {
      const n = c + x + z * dZ;
      if (w === 14 && (k[c + x] !== OPEN || k[c + z * dZ] !== OPEN)) continue;
      go(n, t + w);
      if (w === 14) continue; // slantwise only on the level, or the way there would not be the way back
      go(n + dY, t + w + 4);
      go(n - dY, t + w + 4);
    }
    go(c + dY, t + 22);
    go(c - dY, t + 18);
    return m;
  }
  #catchUp(f) {
    if (f.d.length <= this.many) {
      const d = new Uint16Array(this.many + 1500);
      d.set(f.d);
      f.d = d;
    }
    const { d } = f,
      { no } = this,
      q = [];
    for (let i = f.dug; i < this.dug.length; i++) {
      const c = this.dug[i];
      for (let y = -2; y <= 1; y++) for (const [x, z] of ROUND) { const o = c + x + y * dY + z * dZ; if (d[no[o]] && this.stand(o)) q.push(o); } // prettier-ignore
    }
    f.dug = this.dug.length;
    for (let i = 0; i < q.length; i++) this.#spread(q[i], d[no[q[i]]], d, n => q.push(n));
  }
  // The cells on the way from a to b, or null.
  route(a, b) {
    if (a === b) return [a];
    if (!this.stand(b) || !this.no[a]) return null;
    const { no, k } = this,
      d = this.field(b);
    if (!d[no[a]]) return null;
    const l = [a];
    for (let c = a, i = 0; c !== b && i < 900; i++) {
      let best = d[no[c]],
        n = -1;
      const look = o => {
        const v = d[no[o]];
        if (v && v < best && this.stand(o)) {
          best = v;
          n = o;
        }
      };
      for (const [x, z, w] of SIDE) {
        const o = c + x + z * dZ;
        if (w === 14 && (k[c + x] !== OPEN || k[c + z * dZ] !== OPEN)) continue;
        look(o);
        if (w === 14) continue;
        look(o + dY);
        look(o - dY);
      }
      look(c + dY);
      look(c - dY);
      if (n < 0) {
        // the way was there once
        if (this.fields.get(b).lost >= this.lost) return null;
        this.field(b, true);
        return this.route(a, b);
      }
      l.push(n);
      c = n;
    }
    return l;
  }
  // The nearest place to stand beside a cell that is to be dug, that can be got to from `home`.
  beside(c, home) {
    const d = home && this.field(home);
    for (const o of [
      0,
      -dY,
      1,
      -1,
      dZ,
      -dZ,
      1 - dY,
      -1 - dY,
      dZ - dY,
      -dZ - dY,
      dY,
      -2 * dY,
      2,
      -2,
      2 * dZ,
      -2 * dZ,
      1 + dZ,
      1 - dZ,
      -1 + dZ,
      -1 - dZ,
    ])
      if (this.stand(c + o) && (!d || d[this.no[c + o]])) return c + o;
    return -1;
  }
  // The nearest cell with a floor.
  near(c, r = 4) {
    if (this.floored(c)) return c;
    const [x, y, z] = place(c);
    let b = -1,
      e = 1e9;
    for (let Y = -r; Y <= r; Y++)
      for (let Z = -r; Z <= r; Z++)
        for (let X = -r; X <= r; X++) {
          const q = X * X + Y * Y * 2 + Z * Z;
          if (q >= e || !inside(x + X, y + Y, z + Z, 1)) continue;
          const o = cell(x + X, y + Y, z + Z);
          if (this.floored(o)) {
            e = q;
            b = o;
          }
        }
    return b;
  }
  // The cells of a passage two wide and two high (or `size`) from a to b, crooked the way hands make it, nearest first.
  bore(a, b, crook = 1, size = 2) {
    const p = place(a),
      q = place(b),
      n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], (q[1] - p[1]) * 2.2, q[2] - p[2]))),
      seen = new Set(),
      l = [],
      s = this.seed + a;
    const flat = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1,
      nx = -(q[2] - p[2]) / flat,
      nz = (q[0] - p[0]) / flat;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        w = Math.sin(t * Math.PI) * crook * Math.min(5, n * 0.14) * noise(t * n * 0.09, s % 97, 5),
        u = Math.sin(t * Math.PI) * crook * 1.6 * noise(t * n * 0.12, s % 89, 6),
        x = Math.round(p[0] + (q[0] - p[0]) * t + nx * w),
        y = Math.round(p[1] + (q[1] - p[1]) * t + u),
        z = Math.round(p[2] + (q[2] - p[2]) * t + nz * w);
      for (let X = 0; X < size; X++)
        for (let Y = 0; Y < size; Y++)
          for (let Z = 0; Z < size; Z++) {
            if (!inside(x + X, y + Y, z + Z)) continue;
            const c = cell(x + X, y + Y, z + Z);
            if (!seen.has(c)) {
              seen.add(c);
              if (this.k[c] !== OPEN) l.push(c);
            }
          }
    }
    return l;
  }
  // The cells of a hall with a level floor round c, half as wide as a and b, h high, from the middle outwards.
  hall(c, [a, b, h]) {
    const [x, y, z] = place(c),
      l = [];
    for (let Y = 0; Y < h; Y++)
      for (let Z = -b; Z <= b; Z++)
        for (let X = -a; X <= a; X++) {
          const r =
              ((X * X) / (a * a)) ** 1.5 +
              ((Z * Z) / (b * b)) ** 1.5 +
              0.28 * noise((x + X) * 0.31, (z + Z) * 0.31 + Y, this.seed % 1000),
            top = h * Math.sqrt(Math.max(0, 1.08 - r * 0.8));
          if (r > 1 || Y > top || !inside(x + X, y + Y, z + Z)) continue;
          l.push([cell(x + X, y + Y, z + Z), Math.hypot(X, Z) + Y * 0.5]);
        }
    return l.sort((p, q) => p[1] - q[1]).map(p => p[0]);
  }
  // Whether there is water in a block about c, or right beside it.
  wet(c, [a, b, h]) {
    const [x, y, z] = place(c);
    for (let Y = -2; Y <= h + 1; Y++)
      for (let Z = -b - 2; Z <= b + 2; Z++)
        for (let X = -a - 2; X <= a + 2; X++)
          if (inside(x + X, y + Y, z + Z) && this.k[cell(x + X, y + Y, z + Z)] === WATER) return true;
    return false;
  }
  // How much of a block about c is whole rock, 0 to 1; 0 where it would run out of the mountain.
  whole(c, [a, b, h]) {
    const [x, y, z] = place(c);
    if (!inside(x - a - 2, y - 2, z - b - 2) || !inside(x + a + 2, y + h + 2, z + b + 2)) return 0;
    let n = 0,
      m = 0;
    for (let Y = -2; Y <= h + 1; Y += 2)
      for (let Z = -b - 2; Z <= b + 2; Z += 2)
        for (let X = -a - 2; X <= a + 2; X += 2) {
          n++;
          const k = this.k[cell(x + X, y + Y, z + Z)];
          if (k !== OPEN && k !== POOL) m++;
        }
    return m / n;
  }

  // ---------------------------------------------------------------- the calls every underground space answers, in metres
  #c(x, y, z) {
    const X = Math.floor(x / C),
      Y = Math.floor(y / C + 1e-6),
      Z = Math.floor(z / C);
    return X < 0 || Y < 0 || Z < 0 || X >= W || Y >= H || Z >= D ? -1 : cell(X, Y, Z);
  }
  open(x, y, z) {
    const c = this.#c(x, y, z);
    return c >= 0 && (this.k[c] === OPEN || this.k[c] === POOL);
  }
  floor(x, y, z) {
    let c = this.#c(x, y + 0.2, z);
    if (c < 0) return null;
    while (c >= 0 && this.k[c] !== OPEN && this.k[c] !== POOL && c < N - dY && place(c)[1] * C < y + 0.6)
      c += dY;
    while (c >= dY && (this.k[c - dY] === OPEN || this.k[c - dY] === POOL)) c -= dY;
    return place(c)[1] * C;
  }
  roof(x, y, z) {
    let c = this.#c(x, y + 0.1, z);
    if (c < 0) return null;
    while (c < N - dY && (this.k[c] === OPEN || this.k[c] === POOL)) c += dY;
    return place(c)[1] * C;
  }
  fits(x, y, z, wide, tall) {
    const r = wide / 2 - 0.02;
    for (let h = 0.05; h < tall; h += C)
      for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) if (!this.open(x + a, y + h, z + b)) return false; // prettier-ignore
    return true;
  }
  way(from, to) {
    const a = this.near(this.#c(...from)),
      b = this.near(this.#c(...to));
    return a < 0 || b < 0 ? null : (this.route(a, b)?.map(metres) ?? null);
  }
}
