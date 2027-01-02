// Repeatable chance: the same place always gives the same answer, on every machine.
const SEED = 7919;

export function hash(ix, iz, s = 0) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(s + SEED, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// n people or things round something, as they came and sat down, not measured out: [[angle, how far off, about 1] ...]. k: which circle this is.
export function about(n, k = 0) {
  const gaps = Array.from({ length: n }, (_, i) => 0.6 + 0.8 * hash(k, i, 641)),
    all = gaps.reduce((v, g) => v + g, 0) || 1;
  let a = 6.2832 * hash(k, n, 642);
  return gaps.map((g, i) => [(a += (g / all) * 6.2832), 0.93 + 0.2 * hash(k, i, 643)]);
}
export function rng(seed) {
  let a = (seed * 4294967296) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// The same for a simulation that is saved and goes on another day, and with a stream of its own for every kind of thing (`of`: 'weather', 'names' ...):
// one more draw for the weather then changes nothing about who is born. s: the simulation's own state, with a `seed`; it keeps where each stream
// has got to in `s.luck`.
export function draw(s, of) {
  const luck = (s.luck ??= {});
  let a = luck[of];
  if (a === undefined) {
    a = Math.imul((s.seed | 0) + 1, 2654435761);
    for (let i = 0; i < of.length; i++) a = Math.imul(a ^ of.charCodeAt(i), 16777619);
  }
  luck[of] = a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// Smooth value noise, -1..1.
export function noise(x, z, s) {
  const ix = Math.floor(x),
    iz = Math.floor(z);
  let fx = x - ix,
    fz = z - iz;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  fz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  // hash() at the four corners, written out, because most of the time a game takes to begin goes into this
  const X = Math.imul(ix, 374761393),
    U = (X + 374761393) | 0,
    S = Math.imul((s ?? 0) + SEED, 1442695041),
    Z = Math.imul(iz, 668265263),
    V = ((Z + 668265263) | 0) ^ S,
    W = Z ^ S;
  let a = X ^ W,
    b = U ^ W,
    c = X ^ V,
    d = U ^ V;
  a = Math.imul(a ^ (a >>> 13), 1274126177);
  b = Math.imul(b ^ (b >>> 13), 1274126177);
  c = Math.imul(c ^ (c >>> 13), 1274126177);
  d = Math.imul(d ^ (d >>> 13), 1274126177);
  a = Math.imul(a ^ (a >>> 15), 2246822519);
  b = Math.imul(b ^ (b >>> 15), 2246822519);
  c = Math.imul(c ^ (c >>> 15), 2246822519);
  d = Math.imul(d ^ (d >>> 15), 2246822519);
  a = (a ^ (a >>> 16)) >>> 0;
  b = (b ^ (b >>> 16)) >>> 0;
  c = (c ^ (c >>> 16)) >>> 0;
  d = (d ^ (d >>> 16)) >>> 0;
  return ((a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz) / 4294967296) * 2 - 1;
}
export const smooth = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
export const lerp = (a, b, t) => a + (b - a) * t;
// How far the edge of a trodden way strays from where a ruler would have it, in metres: in long bends, in tongues, and in tufts that hold on.
export const strays = (x, z, s) => 0.7 * noise(x / 5, z / 5, s) + 0.62 * noise(x / 1.9, z / 1.9, s + 9000) + 0.42 * noise(x / 0.8, z / 0.8, s + 9001); // prettier-ignore
// The same in three directions, for rock.
export function noise3(x, y, z, s) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const at = (a, b, c) => hash(a + Math.imul(b, 7349), c, s),
    f = (b, c) => {
      const p = at(i, b, c);
      return p + (at(i + 1, b, c) - p) * u;
    },
    g = c => {
      const p = f(j, c);
      return p + (f(j + 1, c) - p) * v;
    },
    p = g(k);
  return (p + (g(k + 1) - p) * w) * 2 - 1;
}
