// A whole land that its own rain carves. Land rises slowly, rain runs downhill, and running water cuts: the more water and the steeper, the
// faster. Nobody draws a river; brooks find each other because each deepens its own way. No drawing in here.
//
// Cutting is the "stream power" rule (rate = K · water^0.5 · slope), solved from the sea upwards so that a step may be as long as one likes
// (after Braun and Willett 2013). Hollows fill to their brim and spill (Priority-Flood, after Barnes, Lehman and Mulla 2014). Both written
// here from the papers' descriptions. The sea rises at the end, as it did after the last ice, and drowns the lowest valleys: hence the wide mouths.
import { noise, hash, smooth, lerp } from 'base/random.js';

const YEAR = 31557600;
export const STEP = 40000, // years in one step
  STEPS = 90;
export class Land {
  constructor(seed = 1, { n = 256, size = 80, rain = 1.1 } = {}) {
    const N = n * n;
    Object.assign(this, { seed, n, size, rain, sea: 0, step: 0 });
    this.h = new Float32Array(N); // height in metres
    this.up = new Float32Array(N); // how fast it rises, metres a year
    this.hard = new Float32Array(N); // how easily it is cut
    this.wet = new Float32Array(N); // rain that runs off, metres a year
    this.brim = new Float32Array(N); // the height of water or ground: over h only in lakes
    this.to = new Int32Array(N); // where its water goes; -1 the sea
    this.q = new Float32Array(N); // what flows through it on an average day, m³/s
    this.order = new Int32Array(N); // from the sea upwards
    this.heap = new Int32Array(N + 1);
    this.seen = new Uint8Array(N);
    this.dirs = [-1, 1, -n, n, -n - 1, -n + 1, n - 1, n + 1];
    const s = seed * 7;
    for (let j = 0, i = 0; j < n; j++)
      for (let k = 0; k < n; k++, i++) {
        const x = (k / n) * 2 - 1,
          y = (j / n) * 2 - 1,
          a = noise(x * 1.6 + 9, y * 1.6, s + 1),
          b = noise(x * 4, y * 4 + 5, s + 2),
          c = noise(x * 11, y * 11, s + 3),
          // land here, sea there; high ground along a crooked spine
          in_ = 0.78 - Math.hypot(x * 0.95, y) + 0.34 * a + 0.16 * b + 0.05 * c,
          spine = Math.abs(x * Math.cos(s) + y * Math.sin(s) + 0.35 * noise(x * 1.7, y * 1.7 + 3, s + 4) - 0.1),
          land = smooth(0, 0.35, in_),
          // hills behind most of the coast, and one side where they are missing: there the inland water finds its way out
          gap = Math.cos(Math.atan2(y, x) - s * 2.4 + 0.5 * a),
          rim = smooth(0.03, 0.14, in_) * smooth(0.42, 0.2, in_) * smooth(0.93, 0.55, gap);
        this.h[i] = in_ > 0 ? 4 + 60 * land * (0.6 + 0.4 * b) - 34 * land * gap + 70 * rim + 5 * hash(k, j, s) : Math.max(-120, in_ * 260 - 6);
        this.up[i] = in_ > 0 ? 1e-3 * (0.015 + 0.2 * land * smooth(0.5, 0.05, spine) * smooth(0.9, 0.1, gap) + 0.13 * rim * (1 + 0.6 * b) + 0.02 * land * (1 + b)) : 0;
        // beds of harder and softer rock, tilted
        this.hard[i] = 6e-6 * (1 + 0.45 * Math.sin((x * 9 + y * 5 + 1.6 * b) * 2.2) * smooth(0.1, 0.5, in_) + 0.35 * (hash(j, k, s + 5) - 0.5));
      }
    this.start = this.h.slice();
    this.route();
  }
  // Water runs to the lowest neighbour; hollows fill first.
  route() {
    const { n, h, brim, to, q, order, heap, seen, dirs, size, sea, wet, rain } = this,
      N = n * n;
    let m = 0,
      k = 0;
    const push = i => {
        let c = ++m;
        while (c > 1 && brim[heap[c >> 1]] > brim[i]) ((heap[c] = heap[c >> 1]), (c >>= 1));
        heap[c] = i;
      },
      pop = () => {
        const t = heap[1],
          l = heap[m--];
        let c = 1;
        for (;;) {
          let d = c * 2;
          if (d > m) break;
          if (d < m && brim[heap[d + 1]] < brim[heap[d]]) d++;
          if (brim[heap[d]] >= brim[l]) break;
          heap[c] = heap[d];
          c = d;
        }
        heap[c] = l;
        return t;
      };
    seen.fill(0);
    for (let i = 0; i < N; i++) {
      const x = i % n,
        edge = x === 0 || x === n - 1 || i < n || i >= N - n;
      if (h[i] <= sea || edge) {
        seen[i] = 2;
        brim[i] = Math.max(sea, h[i]);
        to[i] = -1;
        q[i] = 0;
      }
    }
    for (let i = 0; i < N; i++)
      if (seen[i] === 2 && i > n && i < N - n)
        for (const d of dirs)
          if (!seen[i + d]) {
            push(i);
            break;
          }
    while (m) {
      const i = pop(),
        x = i % n;
      if (seen[i] !== 2) order[k++] = i;
      for (let e = 0; e < 8; e++) {
        const o = i + dirs[e];
        if (o < 0 || o >= N || seen[o] || Math.abs((o % n) - x) > 1) continue;
        seen[o] = 1;
        brim[o] = Math.max(h[o], brim[i] + 0.002);
        push(o);
      }
    }
    this.count = k;
    for (let a = 0; a < k; a++) {
      const i = order[a];
      let best = 0,
        go = -1;
      for (let e = 0; e < 8; e++) {
        const o = i + dirs[e],
          s = (brim[i] - brim[o]) / (e > 3 ? 1.4142 : 1);
        if (s > best) ((best = s), (go = o));
      }
      to[i] = go;
      // the hills wring more rain out of the wind, which comes from the west
      const x = i % n,
        rise = h[i] - h[Math.max(i - x, i - 12)];
      wet[i] = rain * Math.max(0.35, Math.min(2.4, 0.55 + h[i] / 520 + rise / 500)) * 0.55;
      q[i] = (wet[i] * size * size) / YEAR;
    }
    for (let a = k - 1; a >= 0; a--) {
      const i = order[a];
      if (to[i] >= 0) q[to[i]] += q[i];
    }
  }
  // One long step: rise, cut, and let the slopes creep.
  grow(years = STEP) {
    const { n, h, up, hard, to, q, order, count, size, brim, sea } = this;
    for (let a = 0; a < count; a++) {
      const i = order[a],
        r = to[i];
      let y = h[i] + up[i] * years;
      if (r >= 0) {
        const far = size * (Math.abs(r - i) === 1 || Math.abs(r - i) === n ? 1 : 1.4142),
          // q back into the square metres of ordinary rain that would give it
          F = (hard[i] * years * Math.sqrt((q[i] * YEAR) / 0.45)) / far,
          low = Math.max(h[r], sea);
        if (brim[i] > h[i] + 0.05) y += Math.min(brim[i] - h[i], 1.2e-4 * years); // a lake silts up
        else if (y > low) y = (y + F * low) / (1 + F);
      }
      h[i] = y;
    }
    const k = Math.min(0.2, (0.006 * years) / (size * size)),
      was = (this.was ??= new Float32Array(n * n));
    was.set(h);
    for (let a = 0; a < count; a++) {
      const i = order[a];
      h[i] += k * (was[i - 1] + was[i + 1] + was[i - n] + was[i + n] - 4 * was[i]);
    }
    this.step++;
    // the sea comes up at the end, some way into the valleys
    this.sea = 14 * smooth(STEPS - 6, STEPS, this.step);
    this.route();
  }
  // What a river of that size is like, and what people of the Middle Ages could do with it.
  // wide and deep are what it fills a few days a year, from many measured rivers; the fall is that of the valley here.
  river(i) {
    const { to, h, size, n } = this,
      q = this.q[i];
    let far = 0,
      a = i;
    for (let k = 0; k < 6 && to[a] >= 0; k++) {
      const b = to[a];
      far += size * (Math.abs(b - a) === 1 || Math.abs(b - a) === n ? 1 : 1.4142);
      a = b;
    }
    const slope = far ? Math.max(0, h[i] - Math.max(this.sea, h[a])) / far : 0,
      flood = 9 * q,
      wide = 3.4 * Math.sqrt(flood),
      deep = 0.3 * flood ** 0.36,
      lake = this.brim[i] > h[i] + 0.4;
    return { q, slope, wide, deep, lake, head: Math.min(4.5, slope * 500), ...use(q, slope) };
  }
  // From here to the sea: the squares the water goes through, and where others join it.
  trace(i) {
    const way = [i],
      joins = [];
    while (this.to[i] >= 0) {
      const r = this.to[i],
        more = this.q[r] - this.q[i];
      if (this.h[i] > this.sea && more > 0.25 * this.q[r] && this.q[r] > 0.08) joins.push({ at: r, mine: this.q[i], other: more });
      i = r;
      way.push(i);
    }
    return { way, joins };
  }
}
// A leat of half a kilometre gives a wheel the fall of that half kilometre, at most four and a half metres: wheels were hardly ever larger.
export function use(q, slope) {
  const head = Math.min(4.5, slope * 500),
    most = 0.35, // m³/s that one wooden wheel can take
    over = head >= 1.8 && q > 0.03,
    watts = over ? 9810 * Math.min(most, q * 0.6) * (head - 0.3) * 0.55 : q > 0.8 ? Math.min(2200, 0.5 * 1000 * 0.9 * Math.min(1.6, 0.6 + 14 * slope + 0.1 * q) ** 3 * 0.45) : 0,
    wheel = watts < 200 ? null : over ? 'over' : 'river';
  return {
    watts,
    wheel,
    drives: watts < 200 ? null : watts < 900 ? 'a fulling hammer' : watts < 1500 ? 'a millstone' : watts < 3000 ? 'a millstone or a saw' : 'two millstones, a saw or a forge hammer',
    dam: q < 0.02 ? null : q < 0.4 ? 'a few people in days' : q < 2.5 ? 'a village in a dry summer' : q < 12 ? 'a town in years, with oak piles, and only low' : 'nobody',
    cross: q < 0.03 ? 'a stride' : q < 0.25 ? 'stepping stones or a log' : q < 1.6 ? 'a ford, or a wooden bridge' : q < 8 ? 'a bridge of several spans; a ford in summer' : 'a great bridge or a ferry',
  };
}
