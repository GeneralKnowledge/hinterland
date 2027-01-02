// The parts of a city in which people from somewhere else live side by side: a third of its houses stood empty after the great sickness (fabric.js), and those who moved
// into them came, now and then, in a group from one place. What they mended and built since then they did as at home. And when a town is given up today (base/again.js), those
// who go to the city take a few houses next to each other as well.
// Nothing is rolled from the dice of the city for it, so its houses are the same ones as ever, only lived in by somebody.
//   Parts(site, seed, { nodes, land, sun, came })    nodes: where they can come from, [{ id, name }], came: [{ from, day, n }], trade.s.nodes[city].came
//   of(h)        the part a house belongs to, { from, name, since: a year of the city, build: { fill, roof, mark, dye } }, or null
import { builds } from 'base/again.js';
import { hash } from 'base/random.js';

const { max, min, hypot, floor, atan2, abs, PI } = Math,
  SICK = 186, // as in fabric.js
  MIXED = 0.13, // how many cities have such a part from of old,
  TWICE = 0.02, // and how many have two
  HOMES = new Set(['house', 'back', 'court', 'loft', 'work']);
export class Parts {
  constructor(site, seed, { nodes = [], land = () => 'vale', came = [] } = {}) {
    const q = (i, k) => hash(floor(seed * 1e5) + i * 17, k, 2521),
      { line } = site.plan,
      // between the middle and the wall, out to where that is in this direction
      at = (a, u) => {
        const p = line.reduce((b, p) => (off(p, a) < off(b, a) ? p : b));
        return [p[0] * u, p[1] * u];
      },
      off = (p, a) => abs(((atan2(p[1], p[0]) - a + 9 * PI) % (2 * PI)) - PI),
      R = max(...line.map(p => hypot(...p))),
      far = nodes.map(n => ({ n, k: q(n.id.length * 31 + n.id.charCodeAt(n.id.length - 1) + n.name.charCodeAt(0), 1) })).sort((a, b) => a.k - b.k), // prettier-ignore
      // most cities took their new people in one by one, and nobody can tell them apart; where a whole lot came together is the exception
      most = min(
        far.length,
        [MIXED, TWICE].reduce((n, v) => n + (q(0, 2) < v), 0),
      );
    this.seed = seed;
    this.list = Array.from({ length: most }, (_, i) => {
      const { id, name } = far[i].n;
      return { from: id, name, since: SICK + 3 + 40 * q(i, 3), at: at(2 * PI * (q(0, 4) + (i + 0.5 * q(i, 5)) / most), 0.45 + 0.25 * q(i, 6)), R: R * (0.27 + 0.13 * q(i, 7)), build: builds(land(id), id) }; // prettier-ignore
    });
    for (const [i, o] of came.entries()) {
      const a = 2 * PI * q(50 + i, floor(o.day) % 997);
      this.list.push({ from: o.from, name: o.name, day: o.day, n: o.n, at: at(a, 0.78), R: R * 0.17, build: builds(land(o.from), o.from) }); // prettier-ignore
    }
  }
  of(h) {
    if (h.grand || h.on || !HOMES.has(h.kind) || h.state !== 'stands') return null;
    // whoever came last has taken what the others had left
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i],
        d = hypot(h.mid[0] - p.at[0], h.mid[1] - p.at[1]) / p.R;
      if (d >= 1 || hash(h.id, i, 2523) > (p.day === undefined ? 0.95 - 0.5 * d * d : min(0.7, 0.05 * p.n)))
        continue;
      if (p.day === undefined && h.at < p.since) continue; // that one never stood empty
      return p;
    }
    return null;
  }
}
