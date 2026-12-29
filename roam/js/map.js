// The map: the same picture as the grown land has on its own page, with rivers, roads and names, and buttons to go to what is tapped.
import { Chart } from 'base/chart.js';
import { paint, rivers } from 'grown/js/paint.js';
import { COVER } from 'grown/js/cover.js';
import { land, kindAt, squareAt, isWet } from './land.js';

const WHAT = { sea: 'The sea', lake: 'A lake', snow: 'Snow', rock: 'Bare rock', heath: 'Heath', pine: 'Pine forest', leaf: 'Forest', grass: 'Grassland', steppe: 'Steppe', sand: 'Desert', stone: 'Stony desert', marsh: 'Marsh', salt: 'Salt flat' }, // prettier-ignore
  NAMES = Object.keys(COVER);
export const about = (x, z) => {
  const { g } = land,
    i = squareAt(x, z);
  if (g.pool[i] === 3) return 'A salt lake';
  return WHAT[NAMES[kindAt(x, z)]];
};
// The largest lakes, { x, z, km2, salt }, each at a place on its water.
export function lakes(least = 1) {
  const { g, n, size: C, half } = land,
    by = new Map();
  for (let i = 0; i < n * n; i++)
    if (isWet(i) === 2) {
      const k = g.pool_[i],
        o = by.get(k) ?? by.set(k, { n: 0, x: 0, z: 0, l: [], salt: g.pool[i] === 3 }).get(k);
      o.n++;
      o.x += i % n;
      o.z += (i / n) | 0;
      o.l.push(i);
    }
  return [...by.values()]
    .map(o => {
      const X = o.x / o.n,
        Z = o.z / o.n,
        d = i => Math.hypot((i % n) - X, ((i / n) | 0) - Z),
        i = o.l.reduce((a, b) => (d(b) < d(a) ? b : a));
      return { x: ((i % n) + 0.5) * C - half, z: (((i / n) | 0) + 0.5) * C - half, km2: (o.n * C * C) / 1e6, salt: o.salt, squares: o.l };
    })
    .filter(o => o.km2 >= least)
    .sort((a, b) => b.km2 - a.km2);
}
export function chart({ me, onShut, acts }) {
  const S = 3,
    { g, n, size: C, half, towns } = land,
    D = paint(g, S),
    W = n * S,
    to = p => [p[0] * C - half, p[1] * C - half],
    lines = rivers(g, 0.05).map(({ q, line }) => {
      const m = q > 1.5 ? 200 : q > 0.4 ? 60 : q > 0.12 ? 26 : 12;
      return { way: line.map(to), colour: '#4a7f97', wide: 2.7 * Math.sqrt(9 * q), m, box: null };
    }),
    marks = [
      ...towns.map((p, k) => ({
        x: p.x, z: p.z, name: p.name, mark: 'town', id: p.id, colour: p.small ? '#9a8f7c' : '#b2432f', dot: p.small ? 7 : p.n > 120 ? 400 : p.n > 50 ? 60 : 26, m: k < 6 ? 400 : k < 16 ? 110 : p.small ? 5 : p.n > 80 ? 45 : 16, small: p.small,
        note: p.small ? `A farm or a lone house, ${p.n} people` : `${p.n} people, founded in the year ${p.since}`,
      })), // prettier-ignore
      ...lakes(1).map(l => ({ x: l.x, z: l.z, name: `${l.salt ? 'Salt lake' : 'Lake'}, ${l.km2 < 10 ? l.km2.toFixed(1) : Math.round(l.km2)} km²`, mark: 'land', m: l.km2 > 15 ? 110 : l.km2 > 4 ? 50 : 25, note: 'Its water stands as high as its lowest way out, or as rain and sun leave it.' })),
    ];
  for (const l of lines) {
    const X = l.way.map(p => p[0]),
      Z = l.way.map(p => p[1]);
    l.box = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
  }
  const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const c = new Chart({
    paint(x, z, m, rgb) {
      if (Math.abs(x) > half || Math.abs(z) > half) {
        // nothing was grown there
        [rgb[0], rgb[1], rgb[2]] = [34, 27, 21];
        return 0;
      }
      const u = Math.max(0, Math.min(W - 1.001, ((x + half) / C) * S - 0.5)),
        v = Math.max(0, Math.min(W - 1.001, ((z + half) / C) * S - 0.5)),
        i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j,
        o = (j * W + i) * 4;
      for (let k = 0; k < 3; k++) rgb[k] = (D[o + k] * (1 - a) + D[o + 4 + k] * a) * (1 - b) + (D[o + W * 4 + k] * (1 - a) + D[o + W * 4 + 4 + k] * a) * b;
      return 0; // the picture has its own shadows
    },
    things: (box, m) => ({
      lines: lines.filter(l => m <= l.m && hits(l.box, box)),
      places: marks.filter(p => p.x > box[0] && p.x < box[2] && p.z > box[1] && p.z < box[3] && (p.mark === 'land' || m <= p.dot)),
    }),
    me,
    about,
    acts,
    first: { x: 0, z: 0, wide: 2 * half },
    key: [['#5d8250', 'Forest'], ['#d8bd84', 'Desert'], ['#b2432f', 'Town']], // prettier-ignore
    onShut,
  });
  return c;
}
