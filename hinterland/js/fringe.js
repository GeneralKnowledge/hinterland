// Who stops at the edge of a village: a pedlar, a carter for the night, and what those have about them who live in
// a hut there. The huts are the village's own (isHut in base/homes.js; base/trade.js says how many). Only sums: how many come and what
// is there already; outside.js finds them their places as it does before the gates of a city, and outsideview.js draws them.
// Most hamlets have nobody, because nobody comes by and there is nothing to spare.
import { hash } from 'base/random.js';
import { isHut } from 'base/homes.js';

const { hypot, max, min, round } = Math;
export const FRINGE = {
  kinds: {
    stall: (n, busy) => 0.55 * busy,
    wagons: (n, busy) => 0.5 * busy,
    rest: (n, busy) => 0.35 * busy,
    patch: n => (n.hut ? n.hut / 2 : -9),
    pen: n => (n.hut ? n.hut / 3 : -9),
    line: n => (n.hut ? n.hut / 3 : -9),
    fire: n => (n.hut ? n.hut / 4 : -9),
    heap: n => (n.hut ? n.hut / 5 : -9),
  },
  sizes: { wagons: h => [8.5 + 3 * h(1), 7 + 1.5 * h(2), 0.12, 0.8] },
  about: 26,
  bench: 80,
};
// Where the lord of the place or its faith has a say in who may stay, there are fewer, and they keep further off.
const STRICT = { hold: 0.45, zealot: 0.6 };

// h: a village as its land has it, with everything in metres from its middle. q: { houses, huts, more }, what its world has written of it. ways: the roads near it, as
// outskirts.js has them, of the world.
// Gives { off, gates, roads, near } for settling(), and state: how many come, how long they have been there.
export function fringe(h, q, ways) {
  const had = h.plots
      .filter((p, i) => isHut(h, i, q))
      .map(p => ({ ...p, kind: 'hut', wide: p.w, deep: p.d })),
    all = [
      ...h.plots.filter((p, i) => !isHut(h, i, q)).map(p => [p.x, p.z, p.r]),
      ...(h.spots ?? []).map(p => [p.x, p.z, p.r]),
      [0, 0, 34], // what they have put up together, and what lies about in the yards
    ],
    off = (x, z) => all.reduce((d, [a, b, r]) => min(d, hypot(a - x, b - z) - r), 1e9),
    roads = [],
    gates = [];
  for (const [x0, z0, x1, z1, half, busy] of ways) {
    const n = max(1, round(hypot(x1 - x0, z1 - z0) / 3));
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / n - h.x,
        z = z0 + ((z1 - z0) * i) / n - h.z,
        d = off(x, z);
      if (d < 0 || d > 130) continue;
      const p = { x, z, half, use: min(1, busy) };
      roads.push(p);
      // where it leaves the last house behind
      if (d > 7 && d < 16 && !gates.some(g => hypot(g.x - x, g.z - z) < 22)) gates.push(p);
    }
  }
  const luck = k => hash(round(h.x), round(h.z) + k, 2331),
    busy = gates.reduce((s, g) => s + g.use, 0),
    strict = STRICT[h.sort] ?? 1,
    many = round((0.2 * max(0, q.houses - 3) + 1.2 * max(0, busy - 0.4)) * (0.4 + 1.1 * luck(1)) * strict + 1.4 * had.length); // prettier-ignore
  return {
    off,
    gates,
    roads,
    near: 4,
    state: {
      many,
      years: 1 + round(14 * luck(2) ** 2),
      back: strict < 1 ? 20 : 0,
      dare: 0.5,
      had,
      ...FRINGE,
    },
  };
}
