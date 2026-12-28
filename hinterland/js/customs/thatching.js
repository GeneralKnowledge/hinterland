// Thatchers. Between the end of winter and the end of autumn some roof in every village is always due: whoever knows how is on it for a few days with a bat and
// a lapful of split sticks, and somebody below brings straw and throws it up. What they have laid is brighter than the rest of the roof, and stays there,
// greying, for most of a year. How it is done, and what lies about: base/thatching.js.
import { Mason } from 'base/blocks.js';
import { roofOf } from 'base/homes.js';
import { put } from 'base/goods.js';
import { site, worksite } from 'base/thatching.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { ASHLAR, shares } from '../lands.js';

const SAYS = {
  up: ['It has to be steep. Water is lazy, and you must never give it time to think.', 'Mind your head. I drop things.', 'Whoever did this last time should be ashamed. It was me.', 'There was a nest in it, and a shoe.'], // prettier-ignore
  down: ['He says more straw, so I bring more straw.', 'I would like to go up there once. I am told that everybody says that once.', 'Hold this. No, it itches less if you do not think about it.'], // prettier-ignore
};
const HOURS = [
    [0.05, 0.28],
    [0.345, 0.555],
  ],
  A_DAY = 2, // strips
  WIDE = 0.95,
  LASTS = 72, // days until it looks like the rest
  { floor, max, min, round, ceil } = Math,
  any = (l, ...k) => l[floor(hash(...k, 2051) * l.length)];

export class Thatching {
  constructor(g, busy) {
    Object.assign(this, { g, busy }); // busy(v, date): the house that is in use for something else then
  }
  // The roof that is done as number no, which begins on day `from`: { i, p, e, strips: [[x0, x1]], days, roof }.
  job(v, no) {
    const jobs = (v.roofs ??= new Map());
    if (jobs.has(no)) return jobs.get(no);
    const every = this.every(v),
      from = no * every - floor(every * v.luck(1, 2052)),
      u = (((from % YEAR) + YEAR) % YEAR) / YEAR,
      h = q => v.luck(no, q, 2053);
    let job = null;
    if (v.n && u > 0.03 && u < 0.7) {
      let i = floor(h(1) * v.n);
      for (let d = 0; d < 5; d++) if (this.busy(v, from + d) === i) i = (i + 1) % v.n; // prettier-ignore
      const p = v.h.plots[i],
        roof = roofOf(p, i ? {} : { means: 0.8 }),
        all = round((2 * roof.half) / WIDE),
        n = max(3, round(all * (0.4 + 0.6 * h(2)))), // hardly ever the whole of it
        first = floor(h(3) * (all - n + 1)),
        w = (2 * roof.half) / all;
      job = { no, i, p, roof, from, e: h(4) < 0.65 ? -1 : 1, days: ceil(n / A_DAY), strips: Array.from({ length: n }, (_, k) => [-roof.half + (first + k) * w, -roof.half + (first + k + 1) * w]) }; // prettier-ignore
    }
    if (jobs.size > 40) jobs.clear();
    jobs.set(no, job);
    return job;
  }
  every(v) {
    return 9 + floor(6 * v.luck(2, 2052));
  }
  // The number of the job that began last.
  #last(v, day) {
    const every = this.every(v);
    return floor((day + floor(every * v.luck(1, 2052))) / every);
  }
  // How many strips are laid, parts of one included.
  laid(job, day) {
    const d = floor(day) - job.from,
      t = day - floor(day),
      part = HOURS.reduce((n, [a, b]) => n + max(0, min(1, (t - a) / (b - a))), 0);
    return d < 0 ? 0 : min(job.strips.length, d * A_DAY + part);
  }
  now(v, date) {
    const job = this.job(v, this.#last(v, date));
    return job && date - job.from < job.days ? job : null;
  }
  // Where the ladder is for a strip, and on which side of it the straw lies: neither of them before the door.
  #place(job, k) {
    const [x0, x1] = job.strips[k],
      door = max(-0.5, min(0.5, job.p.seed - 0.5)) * job.p.w * 0.35,
      mid = (x0 + x1) / 2,
      x = job.e < 0 && Math.abs(mid - door) < 0.85 ? door + (mid > door ? 0.85 : -0.85) : mid,
      side = job.e < 0 ? (x > door ? 1 : -1) : x > 0 ? -1 : 1;
    return { x, side };
  }
  plan(v, date, free) {
    const job = this.now(v, date);
    if (!job) return [];
    // It is always the same one who knows how.
    const able = free.filter(p => v.age(p) >= 17 && v.age(p) < 62 && !['guard', 'leader'].includes(p.job)).sort((a, b) => hash(a.id, v.K, 2054) - hash(b.id, v.K, 2054)), // prettier-ignore
      up = able[0],
      down =
        free.find(p => p !== up && v.age(p) >= 10 && v.home(p) === job.i && p.job !== 'guard') ?? able[1], // whoever lives under it
      l = [];
    if (!up) return l;
    const { h } = v,
      { p, e, roof } = job,
      d = date - job.from;
    HOURS.forEach(([from, to], n) => {
      const k = d * A_DAY + n;
      if (k >= job.strips.length) return;
      const { x, side } = this.#place(job, k),
        { foot, pass, heap } = worksite(p, e, x, side),
        W = q => v.to(p, ...q),
        steps = 3;
      for (let s = 0; s < steps; s++) {
        // higher and higher up the slope as the strip grows
        const u = 0.05 + (0.58 * s) / (steps - 1),
          q = roof.on(e, x, u, 0.16),
          lip = roof.on(e, x, 0.0, 0.16),
          a = W(foot),
          at = W([x, q[2]]),
          rim = W([x, lip[2] + e * 0.1]),
          high = (y, [X, Z]) => max(0.05, h.y + y - v.ground(X, Z)),
          ridge = W([x, 0]),
          A = from + ((to - from) * s) / steps,
          B = from + ((to - from) * (s + 1)) / steps,
          on = (act, stay) => ({ x: at[0], z: at[1], up: high(q[1], at), stay, act, look: ridge }),
          edge = { x: rim[0], z: rim[1], up: high(lip[1], rim), stay: 0, look: ridge };
        l.push([up, A, B, { at: a, look: ridge, act: 'pick-up', says: any(SAYS.up, date, n), turns: [{ x: a[0], z: a[1], stay: 1.5, act: 'pick-up', look: ridge }, edge, on('pin', 5), on('thatch', 8), on('pin', 4), on('thatch', 5), edge] }]); // prettier-ignore
      }
      if (!down) return;
      const at = W(pass),
        by = W([heap[0] - side * 0.65, heap[1] + e * 0.1]),
        look = W([x + side * 0.6, 0]);
      l.push([down, from, to, { at, look, act: 'idle-foldarms', carry: 'armful', says: any(SAYS.down, date, n), turns: [{ x: at[0], z: at[1], stay: 12, act: 'pitch', look }, { x: by[0], z: by[1], stay: 5, act: 'bundle', look: W(heap) }, { x: at[0], z: at[1], stay: 7, act: 'idle-foldarms', look, carry: 'armful' }] }]); // prettier-ignore
    });
    return l;
  }
  things(v, day) {
    if (this.sand(v)) return [];
    const last = this.#last(v, day),
      l = [];
    for (let no = last; no > last - ceil(LASTS / this.every(v)) - 1; no--) {
      const job = this.job(v, no),
        n = job ? this.laid(job, day) : 0;
      if (!job || job.i >= v.n || !n || day - job.from > LASTS) continue;
      const done = floor(n * 5) / 5,
        old = floor((day - job.from - job.days) / 8);
      l.push(this.#thing(v, `thatch ${v.h.id} ${no}`, `${done} ${old}`, job, (b, g) => {
        job.strips.forEach(([x0, x1], k) => {
          const u = min(1, done - k);
          if (u <= 0) return;
          const r = q => hash(no, k, q, 2055),
            fresh = max(0, 1 - max(0, old) / (LASTS / 8 - 1)) * (0.8 + 0.2 * r(1));
          job.roof.lay(b, job.e, x0 - 0.02, x1 + 0.03 * r(2), -0.012 * r(3), max(0.06, 0.94 * u), { thick: 0.05 + 0.035 * r(4), course: fresh, seed: r(5) }); // prettier-ignore
        });
        void g;
      })); // prettier-ignore
    }
    const job = this.now(v, floor(day));
    if (job && job.i < v.n) {
      const n = this.laid(job, day),
        k = min(job.strips.length - 1, floor(n)),
        { x, side } = this.#place(job, k),
        full = 1 - round((n / job.strips.length) * 6) / 7;
      l.push(this.#thing(v, 'thatchers ' + v.h.id, `${job.no} ${k} ${full}`, job, (b, g) => site(b, job.p, job.roof, { e: job.e, x, side, full, k: job.no, g }))); // prettier-ignore
    }
    return l;
  }
  #thing(v, id, sig, { p }, draw) {
    return {
      id,
      sig,
      make: () => {
        const [x, z] = v.to(p, 0, 0),
          { y } = v.h,
          b = new Mason(p.seed);
        draw(put(b, 0, 0, 0), (a, c) => v.ground(...v.to(p, a, c)) - y);
        return { at: { x, y, z, yaw: p.yaw }, b, reach: 8 };
      },
    };
  }
  sand(v) {
    return (v.sand ??= shares(v.h.x, v.h.z)[ASHLAR] > 0.5); // there the roofs are of mud
  }
  hands() {
    return [];
  }
}
