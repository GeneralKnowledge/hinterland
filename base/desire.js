// Who walks where in a town: from every door to the nearest market, to church, for water, to work and out of the gate, each by the shortest way there is, whether
// somebody called it a street or not. Where many go the ground is worn bare; where nobody goes there is room to leave something. Squares of one metre, only
// sums, and as many of them at a time as one wants. (First made for Two Towns, megacity/.)
import { noise } from './random.js';

const { floor, ceil, min, max, hypot, log2 } = Math,
  RING = 256; // longer than any step costs
// Whether a place lies in an outline with any number of corners.
export function holds(l, x, z) {
  let k = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++)
    if (l[i][1] > z !== l[j][1] > z && x < ((l[j][0] - l[i][0]) * (z - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) k = !k; // prettier-ignore
  return k;
}
export class Desire {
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
        if (k >= 0 && holds(o, x, z)) f(k);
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
  #round({ x, z, R = 3 }) {
    const o = [];
    this.#along([[x, z], [x + 0.1, z]], R + 2, k => this.cost[k] && (k * 7) % 5 === 0 && o.push(k)); // prettier-ignore
    return o;
  }
  // Works it out for a town as it is now, a little at a time:
  //   box: [x0, z0, x1, z1]      wet(x, z): how many metres to the nearest water, 0 in it, anything large where it is far
  //   walls: [{ line, gates: [{ x, z }] }]      solid: outlines nobody walks through      free: outlines of open places      ways: [{ pts, half }]
  //   doors: [x, z, how many live behind it, ...]
  //   goals: [{ to: [{ x, z, R }] or 'water', share: how many of those who live there go in a day, carts: whether people come in by the gates for it }]
  *of({ box: [x0, z0, x1, z1], wet, walls = [], solid, free = [], ways, doors, goals }) {
    this.ready = false;
    Object.assign(this, { x0: floor(x0), z0: floor(z0), W: ceil(x1 - x0), H: ceil(z1 - z0) });
    const { W, H } = this,
      N = W * H,
      cost = (this.cost = new Uint8Array(N)),
      flow = (this.flow = new Float32Array(N)),
      wear = (this.wear = new Uint8Array(N)),
      bank = [];
    // open ground; the water, and where one can fill a bucket from it
    for (let j = 0; j < H; j += 8) {
      for (let i = 0; i < W; i += 8) {
        const far = wet(this.x0 + i + 4, this.z0 + j + 4) > 9;
        for (let b = j; b < min(H, j + 8); b++)
          for (let a = i; a < min(W, i + 8); a++) {
            const x = this.x0 + a + 0.5,
              z = this.z0 + b + 0.5,
              k = b * W + a,
              w = far ? 99 : wet(x, z);
            cost[k] = w < 0.8 ? 0 : 15 + 2.5 * noise(x / 9, z / 9, 4501);
            if (w >= 0.8 && w < 2 && (a + b) % 3 === 0) bank.push(k);
          }
      }
      if (j % 16 === 0) yield;
    }
    for (const r of walls) {
      const gate = new Set();
      for (const g of r.gates) this.#along([[g.x, g.z], [g.x + 0.1, g.z]], 4, k => cost[k] && gate.add(k)); // prettier-ignore
      this.#along([...r.line, r.line[0]], 1.8, k => gate.has(k) || (cost[k] = 0));
      yield;
    }
    let n = 0;
    for (const o of free) this.#fill(o, k => cost[k] && (cost[k] = 11));
    for (const o of solid) {
      this.#fill(o, k => (cost[k] = 0));
      if (++n % 150 === 0) yield;
    }
    for (const w of ways) {
      this.#along(w.pts, w.half, k => {
        if (cost[k] || wet(this.x0 + (k % W) + 0.5, this.z0 + floor(k / W) + 0.5) < 0.8) cost[k] = 10; // over a bridge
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
    const from = [];
    for (let i = 0; i < doors.length; i += 3) {
      let k = this.at(doors[i], doors[i + 1]);
      if (k >= 0 && !cost[k]) k = [k + 1, k - 1, k + W, k - W].find(k => cost[k]) ?? -1;
      if (k >= 0) from.push(k, doors[i + 2]);
    }
    // and who comes in from outside with a cart
    const carts = walls.flatMap(w => w.gates).flatMap(g => [this.at(g.x, g.z), 60]).filter((_, i, l) => l[i - (i % 2)] >= 0); // prettier-ignore
    for (const g of goals) {
      const to = g.to === 'water' ? bank : g.to.flatMap(p => this.#round(p));
      if (to.length) yield* this.#go(to, g.share, g.carts ? [...from, ...carts] : from);
    }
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
    this.ready = true;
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
