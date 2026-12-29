// Who walks where: from every door to the nearest market, to church, for water, to work and out of the gate, each by the shortest way there is, whether
// somebody called it a street or not. Where many go the ground is worn bare; where nobody goes there is room to leave something. Squares of one metre.
import { noise } from 'base/random.js';
import { within } from './edge.js';
import { alive } from './past.js';

const { floor, ceil, min, max, hypot, log2 } = Math,
  RING = 256; // longer than any step costs
export class Treads {
  constructor(past) {
    this.past = past;
    this.year = null;
  }
  at(x, z) {
    const i = floor(x - this.x0),
      j = floor(z - this.z0);
    return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i;
  }
  open(x, z) {
    const k = this.at(x, z);
    return k >= 0 && this.cost[k] > 0;
  }
  // How many go there on a day; and how worn it is, 0..1.
  many(x, z) {
    return this.flow[this.at(x, z)] ?? 0;
  }
  worn(x, z) {
    return (this.wear[this.at(x, z)] ?? 0) / 255;
  }
  #fill(o, f) {
    const xs = o.map(p => p[0]),
      zs = o.map(p => p[1]);
    for (let z = floor(min(...zs)) + 0.5; z <= max(...zs); z++)
      for (let x = floor(min(...xs)) + 0.5; x <= max(...xs); x++) {
        const k = this.at(x, z);
        if (k >= 0 && within(o, x, z)) f(k);
      }
  }
  #along(pts, half, f) {
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i - 1],
        [X, Z] = pts[i],
        n = max(1, ceil(hypot(X - x, Z - z) * 1.5));
      for (let q = 0; q <= n; q++) {
        const u = x + ((X - x) * q) / n,
          v = z + ((Z - z) * q) / n,
          r = ceil(half);
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (hypot(a, b) <= half) { const k = this.at(u + a, v + b); if (k >= 0) f(k); } // prettier-ignore
      }
    }
  }
  // Works it out for one year, a little at a time.
  *of(year) {
    const { past } = this,
      houses = past.houses.filter(h => alive(h, year) && h.state !== 'burnt' && h.state !== 'ruin'),
      places = past.places.filter(p => alive(p, year)),
      ways = past.ways.filter(w => alive(w, year)),
      rings = past.rings.filter(r => r.born <= year && (r.left === null || r.left > year));
    this.year = null;
    let x0 = 1e9,
      z0 = 1e9,
      x1 = -1e9,
      z1 = -1e9;
    for (const { mid: [x, z] } of [...houses, ...places]) ((x0 = min(x0, x)), (x1 = max(x1, x)), (z0 = min(z0, z)), (z1 = max(z1, z))); // prettier-ignore
    Object.assign(this, {
      x0: floor(x0) - 40,
      z0: floor(z0) - 40,
      W: ceil(x1 - x0) + 80,
      H: ceil(z1 - z0) + 80,
    });
    const { W, H } = this,
      N = W * H,
      cost = (this.cost = new Uint8Array(N)),
      flow = (this.flow = new Float32Array(N)),
      wear = (this.wear = new Uint8Array(N)),
      bank = [];
    // open ground; the river, and where one can fill a bucket from it
    for (let j = 0; j < H; j += 8) {
      for (let i = 0; i < W; i += 8) {
        const far = past.land.wet(this.x0 + i + 4, this.z0 + j + 4) > 9;
        for (let b = j; b < min(H, j + 8); b++)
          for (let a = i; a < min(W, i + 8); a++) {
            const x = this.x0 + a + 0.5,
              z = this.z0 + b + 0.5,
              k = b * W + a,
              wet = far ? 99 : past.land.wet(x, z);
            cost[k] = wet < 0.8 ? 0 : 15 + 2.5 * noise(x / 9, z / 9, 4501);
            if (wet >= 0.8 && wet < 2 && (a + b) % 3 === 0) bank.push(k);
          }
      }
      if (j % 16 === 0) yield;
    }
    for (const r of rings) {
      const gate = new Set();
      for (const g of r.gates) this.#along([[g.x, g.z], [g.x + 0.1, g.z]], 4, k => cost[k] && gate.add(k)); // prettier-ignore
      this.#along([...r.line, r.line[0]], 1.8, k => gate.has(k) || (cost[k] = 0));
      yield;
    }
    let n = 0;
    for (const p of places)
      if (p.kind === 'market' && p.out) this.#fill(p.out, k => cost[k] && (cost[k] = 11));
    for (const p of places)
      if (p.kind !== 'market' && p.kind !== 'well') this.#fill(p.ground, k => (cost[k] = 0));
    for (const h of houses) {
      this.#fill(h.out, k => (cost[k] = 0));
      if (++n % 150 === 0) yield;
    }
    const on = new Uint8Array(N);
    for (const w of ways) {
      this.#along(w.pts, w.half, k => {
        const wet = past.land.wet(this.x0 + (k % W) + 0.5, this.z0 + floor(k / W) + 0.5) < 0.8;
        if (cost[k] || wet) ((cost[k] = 10), (on[k] = 1));
      });
      if (++n % 60 === 0) yield;
    }
    // nobody walks along a wall who can walk in the middle
    const c0 = cost.slice();
    for (let k = W + 1; k < N - W - 1; k++) {
      if (k % 300000 === 0) yield;
      if (c0[k] && (!c0[k - 1] || !c0[k + 1] || !c0[k - W] || !c0[k + W])) cost[k] += 4;
    }
    yield;
    this.room = { far: new Uint32Array(N), back: new Int32Array(N), order: new Int32Array(N), load: new Float32Array(N) }; // prettier-ignore
    // the doors, and how many live behind them
    const doors = [];
    for (const h of houses) {
      if (h.door === null || h.kind !== 'house' || h.state !== 'stands') continue;
      const [x, z] = past.door(h, 0.9);
      let k = this.at(x, z);
      if (k >= 0 && !cost[k]) k = [k + 1, k - 1, k + W, k - W].find(k => cost[k]) ?? -1;
      if (k >= 0) doors.push(k, h.work ? 0.6 : 0.6 + 0.4 * h.floors);
    }
    const round = l => l.flatMap(p => {
        const o = [];
        this.#along([[p.x, p.z], [p.x + 0.1, p.z]], (p.R ?? 3) + 2, k => cost[k] && (k * 7) % 5 === 0 && o.push(k)); // prettier-ignore
        return o;
      }),
      kind = (...l) => places.filter(p => l.includes(p.kind)),
      gates = rings.flatMap(r => r.gates.map(g => ({ x: g.x, z: g.z, R: 1 }))),
      market = kind('market').flatMap(p => { const k = this.at(p.x, p.z); return [k, k + 3, k - 3, k + 3 * W, k - 3 * W].filter(k => cost[k]); }); // prettier-ignore
    // everybody, and who comes in from outside with a cart
    const carts = gates.flatMap(g => [this.at(g.x, g.z), 60]).filter((v, i, l) => (i & 1 ? l[i - 1] >= 0 : v >= 0)); // prettier-ignore
    for (const [to, share, from] of [
      [market, 1, [...doors, ...carts]],
      [round(kind('church', 'cathedral')), 0.4, doors],
      [[...bank, ...round(kind('well'))], 0.8, doors],
      [round(places.filter(p => p.rank >= 1)), 0.7, doors],
      [round(gates), 0.5, doors],
    ])
      if (to.length) yield* this.#go(to, share, from);
    this.room = null;
    // where one walks alone the grass stays; where ten go it does not
    for (let k = 0; k < N; k++) {
      if (flow[k] > 0.8) wear[k] = min(255, 26 * log2(1 + flow[k]) + 10);
      if (k % 300000 === 0) yield;
    }
    yield;
    // nobody treads exactly in somebody else's steps
    for (let t = 0; t < 2; t++) {
      const a = wear.slice(),
        by = t ? 60 : 30;
      for (let k = W + 1; k < N - W - 1; k++) {
        if (cost[k]) wear[k] = max(a[k], a[k - 1] - by, a[k + 1] - by, a[k - W] - by, a[k + W] - by);
        if (k % 300000 === 0) yield;
      }
      yield;
    }
    this.on = on;
    this.year = year;
  }
  // Everybody from their door to the nearest of those places: the ways there form a tree, and every branch carries all who come from further out.
  *#go(to, share, from) {
    const { W, H, cost, flow } = this,
      N = W * H,
      { far, back, order, load } = this.room,
      lots = Array.from({ length: RING }, () => []),
      steps = [[1, 10], [-1, 10], [W, 10], [-W, 10], [W + 1, 14], [W - 1, 14], [1 - W, 14], [-W - 1, 14]]; // prettier-ignore
    far.fill(4e9);
    back.fill(-1);
    load.fill(0);
    yield;
    let n = 0,
      todo = 0,
      left = 0;
    for (const k of to) if (far[k]) ((far[k] = 0), lots[0].push(k), left++);
    for (let d = 0; left; d++) {
      const l = lots[d % RING];
      for (let q = 0; q < l.length; q++) {
        const k = l[q];
        left--;
        if (far[k] !== d) continue;
        order[n++] = k;
        const i = k % W;
        if (!i || i === W - 1) continue;
        for (const [s, e] of steps) {
          const m = k + s;
          if (m < 0 || m >= N || !cost[m]) continue;
          const c = d + max(1, floor(((cost[k] + cost[m]) * e) / 28));
          if (c < far[m]) ((far[m] = c), (back[m] = k), lots[c % RING].push(m), left++);
        }
      }
      if ((todo += l.length) > 12000) yield (todo = 0);
      l.length = 0;
    }
    for (let i = 0; i < from.length; i += 2) load[from[i]] += from[i + 1] * share;
    for (let i = n - 1; i >= 0; i--) {
      const k = order[i];
      if (!load[k]) continue;
      flow[k] += load[k];
      if (back[k] >= 0) load[back[k]] += load[k];
      if (i % 60000 === 0) yield;
    }
  }
}
