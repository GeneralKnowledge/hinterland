// The ages of a city: which family ruled it when, and how each of them built. A family brings the ways of its people: their stone, the shape of their
// towers, how they finish the top of a wall. Whoever comes after builds in a way of their own, on top of what stands, beside it, or in front of it, and seldom
// has the money to hide all of it. Only sums, and nothing kept: the same world always has the same families.
import { hash } from './random.js';
import { manner, quarry } from './great.js';

const { floor, min, max } = Math;

// Which world and which city, as one number. The first city that had families counts from nought.
export const lineage = (seed, id) =>
  hash(floor(seed) % 1e6, floor((seed % 1) * 1e6), 2100 + (id && id !== 'hartholm' ? 7 * [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 0) : 0)); // prettier-ignore
export const clanOf = (seed, house) => hash(floor(seed * 9973), house, 2104);

// Everybody who ruled up to a year: [{ k, house, from, to, end: 'died' | 'overthrown', just, call }]. A house rules until somebody takes it from them.
// seed: from lineage(). call: two dice for a name.
export function reigns(seed, until) {
  const h = (i, j) => hash(floor(seed * 9973) + i, j, 2101),
    l = [];
  let y = 0,
    house = 0;
  for (let i = 0; y < until; i++) {
    const to = y + 9 + 27 * h(i, 1),
      end = h(i, 2) < 0.2 ? 'overthrown' : 'died';
    l.push({ call: [h(i, 3), h(i, 4)], k: h(i, 5), house, from: floor(y), to: floor(min(to, until)), end: to >= until ? 'died' : end, just: h(i, 6) }); // prettier-ignore
    y = to;
    if (end === 'overthrown') house++;
  }
  return l;
}

// How a family builds that came to rule in a year. Towers were square almost everywhere once; only some peoples ever took to round ones, others to eight sides,
// to an edge turned against whoever attacks, or to low broad ones.
//   stone: which quarry (QUARRIES in great.js)   tower: 'square' | 'round' | 'eight' | 'beak' | 'broad'   tip: how the teeth of a wall end
//   roof: how steep   hides: how gladly it puts a new front over an old wall
const EARLY = [['square', 0.62], ['round', 0.2], ['broad', 0.18]], // prettier-ignore
  LATE = [['square', 0.24], ['round', 0.24], ['eight', 0.2], ['beak', 0.17], ['broad', 0.15]], // prettier-ignore
  pick = (l, v) => l.find(([, w]) => (v -= w) < 0)?.[0] ?? l[0][0];
export function hand(clan, year) {
  const h = i => hash(floor(clan * 9973), i, 2106),
    m = manner(clan, min(1, year / 260));
  return {
    clan,
    stone: quarry(clan),
    tower: pick(year < 110 ? EARLY : LATE, h(1)),
    tip: ['flat', 'slope', 'notch'][floor(h(2) * 3)],
    roof: 0.9 + 1.5 * h(3),
    hides: 0.35 + 0.65 * h(4),
    point: m.point,
    band: m.band,
  };
}

// The ages up to a year, the first one first: [{ house, from, to, ...hand }].
export function ages(seed, id, until) {
  const l = [],
    s = lineage(seed, id);
  for (const r of reigns(s, until)) {
    const a = l.at(-1);
    if (a?.house === r.house) a.to = r.to;
    else l.push({ house: r.house, from: r.from, to: r.to, ...hand(clanOf(s, r.house), r.from) });
  }
  return l;
}
export const ageAt = (l, year) => l.findLast(a => a.from <= year) ?? l[0];

// Where a new front does not hide what is behind it, because the stones fell off or the money ran out before the top: [{ u, y, w, h }], from the
// middle of each. L, H: how long and high the front is; r(i): dice; old: 0..1, how long it has stood; short: whether it was never finished.
export function bare(L, H, r, old, short) {
  const l = [],
    n = floor((0.6 + 2.2 * old) * (0.5 + (L * H) / 260) + r(1));
  for (let i = 0; i < n; i++) {
    const w = 1.6 + 4.2 * r(10 + i * 5) ** 2,
      h = 1.1 + 2.6 * r(11 + i * 5);
    l.push({ u: L * r(12 + i * 5), y: H * (0.12 + 0.8 * r(13 + i * 5)), w: min(w, L * 0.6), h });
  }
  if (short) {
    // stopped, and higher at one end than at the other
    const e = r(2) < 0.5 ? 0 : 1;
    for (let i = 0; i < 3; i++) {
      const h = H * (0.62 - 0.17 * i) * (0.6 + 0.5 * r(3 + i));
      l.push({
        u: L * (e ? 1 - (i + 0.5) / 3 : (i + 0.5) / 3),
        y: H - h / 2 + 0.3,
        w: L / 3 + 0.1,
        h: h + 0.6,
      });
    }
  }
  return l;
}
// Such a front, in rows of stones that end raggedly where it is bare. at(u, y, out): a place on the wall, `out` 0 or 1 at its new face. o: its stuff.
export function front(b, at, L, y0, y1, gaps, r, o) {
  // the courses it is cut into: at the top and bottom of every door and window, and elsewhere where that leaves no sliver
  const rows = [y0, y1],
    add = (y, near) => y > y0 && y < y1 && rows.every(v => Math.abs(v - y) > near) && rows.push(y);
  for (const g of gaps) if (g.door) for (const e of [-1, 1]) add(g.y + (e * g.h) / 2, 0.01);
  for (const g of gaps) if (!g.door) for (const e of [-1, 0, 1]) add(g.y + (e * g.h) / 2, 0.35);
  rows.sort((a, c) => a - c);
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1],
      c = rows[i],
      m = (a + c) / 2,
      off = gaps
        .map((g, k) => {
          // a gap is widest in its middle, unless it is a door
          const e = g.door ? 1 : 1 - 0.35 * min(1, (2 * Math.abs(m - g.y)) / g.h),
            j = q => (g.door ? 0 : 0.7 * (r(100 + k * 37 + i * 3 + q) - 0.5));
          return Math.abs(m - g.y) < g.h / 2
            ? [g.u - (g.w / 2) * e + j(0), g.u + (g.w / 2) * e + j(1)]
            : null;
        })
        .filter(Boolean)
        .sort((p, q) => p[0] - q[0]);
    let u = 0;
    for (const [e, q] of [...off, [L, L]]) {
      const p = min(L, e);
      if (p - u > 0.3) b.hex([at(u, a, 0), at(p, a, 0), at(p, a, 1), at(u, a, 1), at(u, c, 0), at(p, c, 0), at(p, c, 1), at(u, c, 1)], o); // prettier-ignore
      u = max(u, min(L, q));
    }
  }
}
