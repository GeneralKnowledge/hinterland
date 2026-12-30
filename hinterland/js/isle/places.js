// Where the famous places stand on the island. The names go to towns that grew there: Hartholm is the largest in the forest, Meridian the largest in the dry
// country, Saltwick a town with the sea to its west. The storm circle and the old desert's temple are set down where the ground suits them.
import { isle } from './kept.js';
import { spot, kinds, inland, raw, stream, lake } from './ground.js';

const { min, max, hypot, floor, cos, sin } = Math,
  SHIRE = 2560,
  REALM = 3200,
  W = [0, 0, 0, 0],
  kind = (x, z) => kinds(W, x, z),
  around = (x, z, r, f) => {
    for (let i = 0; i < 12; i++) if (!f(x + r * cos(i * 0.5236), z + r * sin(i * 0.5236))) return false;
    return f(x, z);
  };
// The most level place within `far` of one, with r metres free all round it: no water, one sort of country.
function gentle(x, z, far, r, good, least = 0) {
  let best = null,
    e = 1e9;
  for (let a = -far; a <= far; a += r > 200 ? 100 : 60)
    for (let b = -far; b <= far; b += r > 200 ? 100 : 60) {
      const X = x + a,
        Z = z + b,
        d = hypot(a, b);
      if (d > far || d < least) continue;
      let low = 1e9,
        top = -1e9;
      const ok = [r, r * 0.55].every(q =>
        around(X, Z, q, (u, v) => {
          if (!good(u, v) || (stream(u, v)?.d ?? 99) < 25 || lake(u, v) > raw(u, v) - 1) return false;
          const h = raw(u, v);
          low = min(low, h);
          top = max(top, h);
          return true;
        }),
      );
      const v = top - low + (12 * d) / far;
      if (ok && v < e) {
        e = v;
        best = { x: Math.round(X), z: Math.round(Z), steep: top - low };
      }
    }
  return best;
}
const forest = (x, z) => kind(x, z)[3] > 0.97 && inland(x, z) > 300,
  dry = (x, z) => kind(x, z)[1] > 0.97 && inland(x, z) > 300,
  towns = isle.of.towns.filter(t => !t[4]).map(([id, at, name, n]) => ({ id, name, n, at: spot(at) })), // the largest first
  city = (good, r, among) => {
    const l = among ? towns.filter(among).sort((a, b) => hypot(...a.at) - hypot(...b.at)) : towns;
    for (const t of l) {
      const p = good(...t.at) && (gentle(...t.at, 700, r, good) ?? gentle(...t.at, 1800, r, good));
      if (p) return { ...p, y: null, grew: t.name, n: t.n };
    }
  };
// Hartholm is one of the largest in the forest: of those nearly as large as the largest, the one nearest to the old valley, or it could lie anywhere.
const first = city(forest, 380)?.n ?? 0;
export const cities = { hartholm: city(forest, 380, t => t.n >= 0.85 * first), meridian: city(dry, 400) };
// The nearest whole square of a sort of country to a city, which does not stand in the middle of it.
function square(c, size, good) {
  let best = null,
    e = 1e9;
  const I = floor(c.x / size),
    J = floor(c.z / size);
  for (let i = I - 3; i <= I + 3; i++)
    for (let j = J - 3; j <= J + 3; j++) {
      const at = [600, size / 2, size - 600];
      if (!at.every(a => at.every(b => good(i * size + a, j * size + b)))) continue;
      const d = hypot((i + 0.5) * size - c.x, (j + 0.5) * size - c.z);
      if (d > 1300 && d < e) {
        e = d;
        best = [i, j];
      }
    }
  return best;
}
export const home = {
  shire: square(cities.hartholm, SHIRE, forest),
  realm: square(cities.meridian, REALM, dry),
};
// The middle of the empty sand.
let temple = null;
for (let x = -28000, e = 0; x < 34000; x += 800)
  for (let z = -36000; z < 22000; z += 800) {
    let s = 0;
    for (let i = 0; i < 24; i++)
      s += kind(x + 260 * Math.sqrt(i) * cos(i * 2.4), z + 260 * Math.sqrt(i) * sin(i * 2.4))[0];
    if (s > e) ((e = s), (temple = [x, z]));
  }
export const at = {
  erg: temple,
  ashlar: home.realm?.map(v => v * REALM),
  weald: home.shire?.map(v => v * SHIRE),
};
export const ring = gentle(cities.meridian.x, cities.meridian.z, 4200, 100, dry, 1900);
// The harbour was drawn for a coast that runs from north to south at x = -5150 with its middle at z = 2890 (coast.js): how far to move it.
export const haven = (() => {
  let best = null,
    e = 1e9;
  for (const t of towns.filter(t => t.n > 60))
    for (let z = t.at[1] - 1500; z <= t.at[1] + 1500; z += 50) {
      const edge = v => {
        if (!(inland(t.at[0] + 900, v) > 0)) return NaN;
        for (let x = t.at[0] + 900; x > t.at[0] - 1800; x -= 25) if (inland(x, v) < 0) return x;
        return NaN;
      };
      const l = [-400, -200, 0, 200, 400].map(d => edge(z + d)),
        m = l[2];
      if (!l.every(x => Math.abs(x - m) < 260) || inland(m - 500, z) > -300) continue;
      const row = ((z % SHIRE) + SHIRE) % SHIRE,
        i = floor(m / SHIRE + 0.5),
        off = Math.abs(m + 30 - i * SHIRE);
      if (row < 330 || row > 2150 || off > 420) continue;
      // and the square behind it has to be one people live in (weald/js/shire.js)
      const I = i * SHIRE,
        J = floor(z / SHIRE) * SHIRE,
        q = [600, SHIRE / 2, SHIRE - 600];
      if (!q.every(a => q.every(b => kind(I + a, J + b)[3] > 0.97 && inland(I + a, J + b) > 200))) continue;
      const v = l.reduce((s, x) => s + Math.abs(x - m), 0) + hypot(m - t.at[0], z - t.at[1]) * 0.3 + off;
      if (v < e)
        ((e = v), (best = { x: i * SHIRE - 30 + 5150, z: Math.round(z) - 2890, grew: t.name, coast: m }));
    }
  return best;
})();
