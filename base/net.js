// Ways people go, as one net: the streets of a city with its alleys, stairs, bridges and passages, one above the other where they are.
//   new Net(ways, { open, bars, reach })
//     ways: [{ pts: [[x, z] or [x, z, h], ..], half, slow }]: h is how high above the ground there, 0 if left out; half: how wide it is to either side; slow: what a metre
//       of it costs more, 1.35 by itself for what is narrower than two can pass. A stair is a way whose h rises.
//     open: [{ x, z, h, half, holds(x, z) }]: places that can be crossed every way. bars(a, b): whether nobody gets from one spot to another in a straight line
//     reach: how far from the middle it goes
//   way(a, b, side): the easiest way on foot from one place to another, as points, those above the ground with their height; a, b: [x, z] or [x, z, h]
// Two ways meet where they come within a step of each other and are as high as each other: a street that runs under a bridge does not meet it, but at the stairs.
import { easiest } from './easiest.js';

const { hypot, floor, round, max, min, abs } = Math,
  NARROW = 1, // half as wide as this and wider: no waiting for each other
  LEVEL = 0.9, // what is so much higher is another storey
  CELL = 12;
const long = l => l.reduce((v, q, i) => v + (i ? hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0);
// The point so many metres along a line, with its height.
function on(l, s) {
  let i = 1,
    e = 0;
  for (; i < l.length; i++) {
    e = hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
    if (s <= e || i === l.length - 1) break;
    s -= e;
  }
  const [a, b] = [l[i - 1], l[i]],
    u = e ? min(1, s / e) : 0;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * u];
}
export class Net {
  constructor(ways, { open = [], bars = () => false, reach = 1e9 } = {}) {
    const knots = (this.knots = []),
      by = new Map(),
      // two ways that come within a step of each other are joined
      knot = (x, z, h, half) => {
        const i = round(x / 1.2),
          j = round(z / 1.2);
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++)
            for (const k of by.get((i + a) * 4096 + j + b) ?? [])
              if (hypot(knots[k].x - x, knots[k].z - z) < 1.1 && abs(knots[k].h - h) < LEVEL) {
                knots[k].half = max(knots[k].half, half);
                return k;
              }
        const c = i * 4096 + j;
        if (!by.has(c)) by.set(c, []);
        by.get(c).push(knots.length);
        knots.push({ x, z, h, half, to: [] });
        return knots.length - 1;
      },
      join = (a, b, slow) => {
        if (a === b || knots[a].to.some(t => t[0] === b) || bars(knots[a], knots[b])) return;
        const d = hypot(knots[a].x - knots[b].x, knots[a].z - knots[b].z, 2 * (knots[a].h - knots[b].h)); // climbing takes longer
        knots[a].to.push([b, d, slow]);
        knots[b].to.push([a, d, slow]);
      };
    this.ways = ways;
    for (const w of ways) {
      const L = long(w.pts),
        n = max(1, round(L / 3));
      let was = -1;
      for (let i = 0; i <= n; i++) {
        const [x, z, h] = on(w.pts, (i / n) * L);
        if (hypot(x, z) > reach) {
          was = -1;
          continue;
        }
        const k = knot(x, z, h, w.half);
        if (was >= 0) join(was, k, w.slow);
        was = k;
      }
      // where it begins and ends it meets another, which may have its knots elsewhere
      for (const [x, z, h = 0] of [w.pts[0], w.pts.at(-1)])
        if (hypot(x, z) < reach - 10) {
          const k = knot(x, z, h, w.half),
            near = knots
              .map((q, i) => [hypot(q.x - x, q.z - z), i])
              .filter(([d, i]) => i !== k && d < 3.4 && abs(knots[i].h - h) < LEVEL)
              .sort((a, b) => a[0] - b[0]);
          for (const [, i] of near.slice(0, 2)) join(k, i);
        }
    }
    for (const { x, z, h = 0, half, holds } of open) {
      const m = knot(x, z, h, half),
        level = q => abs(q.h - h) < LEVEL;
      knots.forEach((q, i) => {
        if (i !== m && level(q) && holds(q.x, q.z)) join(m, i);
      });
      if (!knots[m].to.length) {
        const near = knots.map((q, i) => [level(q) ? hypot(q.x - x, q.z - z) : 1e9, i]).sort((a, b) => a[0] - b[0]); // prettier-ignore
        for (const [, i] of near.slice(1, 4)) join(m, i);
      }
    }
    // only what hangs together counts
    let best = [];
    const seen = new Set();
    for (let i = 0; i < knots.length; i++) {
      if (seen.has(i)) continue;
      const l = [i];
      seen.add(i);
      for (const k of l) for (const [t] of knots[k].to) if (!seen.has(t)) (seen.add(t), l.push(t));
      if (l.length > best.length) best = l;
    }
    this.main = new Set(best);
    // where to look for the nearest
    this.cells = new Map();
    for (const k of best) {
      const c = this.#cell(knots[k].x, knots[k].z);
      if (!this.cells.has(c)) this.cells.set(c, []);
      this.cells.get(c).push(k);
    }
    this.trees = new Map();
  }
  #cell(x, z) {
    return floor(x / CELL) * 1000 + floor(z / CELL);
  }
  // The nearest place on a way: the number of its knot. What lies over somebody's head is far, however near it is.
  near(x, z, h = 0) {
    let b = -1,
      d = 1e9;
    const { knots, cells } = this;
    for (let R = 1; b < 0 && R < 60; R *= 3)
      for (let i = -R; i <= R; i++)
        for (let j = -R; j <= R; j++) {
          const l = cells.get(this.#cell(x + i * CELL, z + j * CELL));
          if (!l) continue;
          for (let n = 0; n < l.length; n++) {
            const q = knots[l[n]],
              dx = q.x - x,
              dz = q.z - z;
            if (dx > d || dx < -d || dz > d || dz < -d) continue; // that is asked thousands of times for every day of a street
            const e = hypot(dx, dz) + 6 * max(0, abs(q.h - h) - LEVEL / 2);
            if (e < d) ((d = e), (b = l[n]));
          }
        }
    return b;
  }
  // The ways from everywhere to this knot. People go to the same places again and again.
  #tree(to) {
    let t = this.trees.get(to);
    if (t) {
      this.trees.delete(to); // the last used is the last to go
      this.trees.set(to, t);
      return t;
    }
    const { knots } = this;
    // whoever can choose takes the wider way
    t = easiest(
      to,
      (k, go) => {
        for (const [j, l, slow] of knots[k].to) go(j, l * (slow ?? (knots[j].half < NARROW ? 1.35 : 1)));
      },
      { size: knots.length, least: 1e-4 },
    );
    this.trees.set(to, t);
    if (this.trees.size > 220) this.trees.delete(this.trees.keys().next().value);
    return t;
  }
  // Somewhere on the ways, some thirty steps or so from there: n turns at random. pick(i) is a number from 0 to 1.
  stroll(x, z, n, pick) {
    let k = this.near(x, z),
      was = -1;
    for (let i = 0; i < n; i++) {
      const l = this.knots[k].to.filter(t => t[0] !== was && this.main.has(t[0]));
      if (!l.length) break;
      was = k;
      k = l[floor(pick(i) * l.length)][0];
    }
    const q = this.knots[k],
      t = this.knots[q.to[0]?.[0]] ?? q,
      d = hypot(t.x - q.x, t.z - q.z) || 1;
    return { x: q.x, z: q.z, half: q.half, dx: (t.x - q.x) / d, dz: (t.z - q.z) / d };
  }
  // side: -1 to 1, how far to one side of the way somebody keeps, seen the way they go. Gives points between a and b, without either.
  way(a, b, side = 0) {
    const s = this.near(...a),
      e = this.near(...b);
    // it is the same way back, and that may be known already
    if (!this.trees.has(e) && this.trees.has(s) && s !== e) return this.way(b, a, -side).reverse();
    const steps = this.#tree(e).steps(s);
    if (!steps) return [];
    const l = [...steps.map(q => q.n).reverse(), e];
    const q = l.map(k => this.knots[k]);
    // nobody goes back a step to get onto the way
    const flat = (u, v) => abs(u.h - v.h) < 0.3;
    if (
      q.length > 1 &&
      flat(q[0], q[1]) &&
      hypot(q[1].x - a[0], q[1].z - a[1]) < hypot(q[1].x - q[0].x, q[1].z - q[0].z)
    )
      q.shift();
    if (q.length > 1 && flat(q.at(-1), q.at(-2)) && hypot(q.at(-2).x - b[0], q.at(-2).z - b[1]) < hypot(q.at(-2).x - q.at(-1).x, q.at(-2).z - q.at(-1).z)) q.pop(); // prettier-ignore
    const at = (x, z, { h }) => (h > 0.02 ? [x, z, h] : [x, z]);
    if (!side) return q.map(p => at(p.x, p.z, p));
    return q.map((p, i) => {
      const u = q[max(0, i - 1)],
        v = q[min(q.length - 1, i + 1)],
        dx = v.x - u.x,
        dz = v.z - u.z,
        d = hypot(dx, dz) || 1,
        w = side * max(0, p.half - 0.45);
      return at(p.x - (dz / d) * w, p.z + (dx / d) * w, p);
    });
  }
}
