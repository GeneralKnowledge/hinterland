// A village on its spot: the plan of the place (townplan.js, townfill.js, the same that cities grow by) joined to the land and to the ways that lead there.
// Only sums, nothing is drawn. base/worth.js says where a place is and how many households it feeds; this says how they lie.
import { hash } from './random.js';
import { TownPlan } from './townplan.js';
import { TownFill } from './townfill.js';

const { hypot, min, max, PI } = Math;
// The shortest way over lines of points, from one point to the nearest that is `there`; lines join where they come within `gap` of each other.
function through(lines, from, to, gap = 5) {
  const P = lines.flatMap((l, i) => l.map((p, k) => ({ p, i, k, d: 1e9, by: null }))),
    far = (a, b) => hypot(a[0] - b[0], a[1] - b[1]),
    nearest = q => P.reduce((a, b) => (far(b.p, q) < far(a.p, q) ? b : a)),
    a = nearest(from),
    z = nearest(to),
    open = new Set([a]);
  a.d = 0;
  while (open.size) {
    let q = null;
    for (const e of open) if (!q || e.d < q.d) q = e;
    if (q === z) break;
    open.delete(q);
    for (const e of P) {
      const d = far(e.p, q.p);
      if ((e.i === q.i ? Math.abs(e.k - q.k) !== 1 : d > gap) || q.d + d >= e.d) continue;
      e.d = q.d + d;
      e.by = q;
      open.add(e);
    }
  }
  if (z.d > 1e8) return null;
  const l = [];
  for (let q = z; q; q = q.by) l.unshift(q.p);
  return l;
}

// The same answers from a net of points, asked once each: the land is asked for the same few places thousands of times.
function coarse(f, step = 12) {
  const known = new Map(),
    at = (i, j) => {
      const k = i * 4096 + j;
      let v = known.get(k);
      if (v === undefined) known.set(k, (v = f(i * step, j * step)));
      return v;
    };
  return (x, z) => {
    const i = Math.floor(x / step),
      j = Math.floor(z / step),
      u = x / step - i,
      v = z / step - j;
    return (
      (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
    );
  };
}

// p: { id, x, z, plots: how many houses the place has a living for }. lines: the ways of the country, { a, b, way }, of which those that begin or end at p are led
// through the place by its own streets (their points are changed). land: { height(x, z), wet(x, z): metres to water }. most: how far from the
// green anybody may build. small: how the houses of this country are, { w: [from, to], d: [from, to], h: [from, to] }.
// Gives the place R (how far it is built), homes (after the `plots` of them come the outer spots, `out`, for whoever finds no house: its house spots in the order in which they were built, each with its age in years), its age, and returns its lanes, { way, use }.
export function township(p, lines, land, { most = 58, small, use = 0.35, keep = [] } = {}) {
  const people = max(12, p.plots * 4.6 * 2), // some spots will not do, and whoever comes later needs one too
    mine = lines.filter(l => l.a === p || l.b === p),
    reach = TownPlan.reach(people),
    height = coarse((x, z) => land.height(p.x + x, p.z + z)),
    ends = [];
  for (const l of mine)
    for (const last of [l.a === p, l.b === p].flatMap((is, k) => (is ? [k === 1] : []))) {
      const way = last ? [...l.way].reverse() : l.way;
      let i = way.length - 1;
      while (i > 0 && hypot(way[i - 1][0] - p.x, way[i - 1][1] - p.z) > reach) i--;
      if (i < 1) continue;
      const q = [way[i][0] - p.x, way[i][1] - p.z];
      ends.push({ l, last, q, rest: way.slice(i), a: Math.atan2(q[1], q[0]) });
    }
  // two that come in side by side come in as one
  const roads = [];
  for (const e of ends) {
    const k = roads.findIndex(a => Math.abs(Math.atan2(Math.sin(a - e.a), Math.cos(a - e.a))) < 0.16);
    e.k = k < 0 ? roads.push(e.a) - 1 : k;
  }
  if (!roads.length) roads.push(6.283 * hash(Math.round(p.x), Math.round(p.z), 831));
  const plan = new TownPlan(p.id, 0, {
      people,
      first: [0, 0], // where the ways meet; the houses are where they are for reasons of their own
      roads,
      land: height,
      wet: coarse((x, z) => min(999, land.wet(p.x + x, p.z + z))),
    }),
    fill = new TownFill(plan, { gaps: false }),
    ways = plan.ways.map(w => w.pts),
    out = [];
  for (const e of ends) {
    const { x, z } = plan.ends[e.k],
      l = through(ways, hypot(...e.q) < reach ? e.q : [x, z], [0, 0]); // one that begins close by leaves the street where that is nearest
    if (!l) continue;
    const way = [[0, 0], ...l.reverse()].filter((q, i, a) => !i || hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 2).map(q => [q[0] + p.x, q[1] + p.z]); // prettier-ignore
    way.push(...e.rest);
    e.l.way.splice(0, 1e9, ...(e.last ? way.reverse() : way));
  }
  for (const w of plan.ways) if (w.kind !== 'road') out.push({ a: {}, b: {}, way: w.pts.map(q => [q[0] + p.x, q[1] + p.z]), use: w.kind === 'street' ? use * 1.3 : use }); // prettier-ignore
  const clamp = (v, [a, b]) => max(a, min(b, v)),
    H = (i, k) => hash(Math.round(p.x) + i * 7, Math.round(p.z) - i * 13, k);
  p.homes = [];
  for (const [i, o] of fill.houses.entries()) {
    const w = clamp(max(o.wide, o.deep), small.w) + (p.homes.length ? 0 : 1.6),
      d = clamp(min(o.wide, o.deep), small.d),
      r = hypot(w, d) / 2 + 0.4;
    if (p.homes.length >= p.plots * 1.6 + 1) break;
    if (hypot(o.x, o.z) + r > most || hypot(o.x, o.z) < r + 6.5) continue;
    if (p.homes.some(q => hypot(q.x - o.x, q.z - o.z) < q.r + r)) continue;
    if (keep.some(q => hypot(q.x - o.x, q.z - o.z) < q.r + r)) continue;
    p.homes.push({
      x: o.x,
      z: o.z,
      r,
      yaw: o.yaw + PI + (o.deep > o.wide && H(i, 832) < 0.5 ? PI / 2 : 0), // some stand with the gable to the lane
      w,
      d,
      h: small.h[0] + (small.h[1] - small.h[0]) * H(i, 833),
      seed: H(i, 834),
      ...(p.homes.length >= p.plots && { out: true }),
    });
  }
  p.plots = min(p.plots, p.homes.length);
  // How many years ago the first people came, and when each house was built: a big place is an old one, and it grew faster than it had.
  const first = p.homes.filter(q => !q.out);
  p.age = Math.round(12 + 6 * first.length + 40 * H(0, 836));
  for (const [i, q] of first.entries())
    q.age = max(1, Math.round(p.age * (1 - (i / first.length) ** 0.8) * (0.9 + 0.1 * H(i, 837))));
  p.R = max(34, ...first.map(q => hypot(q.x, q.z) + q.r + 3));
  return out;
}
// How far a point (from the middle of the place) is from the nearest house or from the green; below 0 on them. The outer spots are only trees gone.
export function built(p, x, z) {
  let d = hypot(x, z) - 9;
  for (const q of p.homes ?? []) d = min(d, hypot(q.x - x, q.z - z) - q.r + (q.out ? 9 : 0));
  return d;
}
// Finds a field a place clear of houses and ways, as near as it can: f { w, d }, turned any way. ways: [[[x, z], ...], ...]. Sets its x, z, c, s.
export function acre(p, f, k, ways, others, ok = () => true, from = 26) {
  const big = hypot(f.w, f.d);
  for (let i = 0; i < 220; i++) {
    const a = 6.283 * hash(Math.round(p.x) + k * 31, Math.round(p.z), 835) + i * 2.399,
      r = from + big * 0.5 + i * 0.32,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (p.homes.some(q => hypot(q.x - x, q.z - z) < q.r + big * 0.8)) continue;
    if (others.some(q => hypot(q.x - x, q.z - z) < big * 0.8 + hypot(q.w, q.d) * 0.8)) continue;
    if (!ok(p.x + x, p.z + z, big)) continue;
    let near = 1e9;
    for (const w of ways)
      for (let j = 1; j < w.length; j++) {
        const [A, B] = [w[j - 1], w[j]], dx = B[0] - A[0], dz = B[1] - A[1], X = p.x + x - A[0], Z = p.z + z - A[1], t = clamp01((X * dx + Z * dz) / (dx * dx + dz * dz || 1)); // prettier-ignore
        near = min(near, hypot(X - dx * t, Z - dz * t));
      }
    if (near < max(f.w, f.d) + 2) continue;
    return Object.assign(f, { x, z });
  }
  return null;
}
const clamp01 = v => max(0, min(1, v));
