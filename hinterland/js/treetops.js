// What is built in the trees: dreys, the balls of twigs that squirrels sleep in; the crows' nests in the wood where they sleep, close together, and the
// herons' by their water; and which hollow trees have owls. The same trees every time.
//   owlBrood(k, day)    how it stands with a pair of owls on a day of the year
//   Treetops            .dreys(x, z, r) and .owls(x, z, r), as base/squirrels.js and base/owls.js ask for them; .rookery and .heronry(at); step(dt) draws them
//   Crows: four or five eggs, 16 to 19 days on them, 30 to 36 in the nest, the hen on it early in the year and the cock bringing sticks, stolen ones too:
//     bto.org, Bird Table 75, rook. Herons: three or four eggs in the middle of March, 27 days, then 50 to 55 in the nest, in tree tops, the same ones for
//     many years: bto.org/understanding-birds/birdfacts/grey-heron. How many nests there are to a wood or a shore is Claude's own choice.
import { Mason } from 'base/blocks.js';
import { stick } from 'base/goods.js';
import { WOOD, EARTH } from 'base/stuff.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { roost } from './crows.js';

const { sin, cos, hypot, floor, min } = Math,
  mod = (a, b) => ((a % b) + b) % b,
  // a day here is nearly four of theirs, and the first one falls late in March
  OWN = 190, // metres that a pair of owls has round its tree
  WARM = 7.9, // thirty days on the eggs
  HOLE = 7.4, // four weeks in the hole
  BOUGHS = 3.2, // a week or two on the boughs before they can fly
  FED = 24, // and three months until the old ones send them away
  SHOWN = 48,
  AFAR = 260; // nests in the tops are seen from far off when the trees are bare
export function owlBrood(k, day) {
  const d = mod(day + 12, YEAR) - 12,
    t = d + 4 - 8 * mod(k * 17.3, 1),
    n = k < 0.14 ? 0 : k < 0.6 ? 2 : 3, // in some years nothing comes of it
    none = { eggs: 0, chicks: 0, size: 0, out: false, flies: false };
  if (!n || t < 0 || t > WARM + HOLE + BOUGHS + FED) return none;
  if (t < WARM) return { ...none, eggs: n };
  const u = t - WARM;
  return { eggs: 0, chicks: n, size: min(1, u / (HOLE + BOUGHS)), out: u > HOLE, flies: u > HOLE + BOUGHS };
}
// The young of a drey leave it at seven weeks, early in May and again in August, and keep near it for a time: how big they are, 0..1, or null.
export function kits(k, day) {
  const t = mod(day, YEAR) - (k < 0.5 ? 10 : 38) - 6 * mod(k * 23.7, 1);
  return t < 0 || t > 12 ? null : t / 12;
}
// A ball of twigs with their leaves still on, moss in it, and a way in at the side.
export function drey(b, seed) {
  const h = (i, q) => hash(i, floor(seed * 999), 3420 + q),
    r = 0.17;
  for (let i = 0; i < 74; i++) {
    const y = 1 - (2 * (i + 0.5)) / 74,
      a = i * 2.4,
      s = Math.sqrt(1 - y * y),
      p = [cos(a) * s * r, y * r * 0.86, sin(a) * s * r],
      t = [-sin(a) + 1.1 * (h(i, 0) - 0.5), 1.2 * (h(i, 1) - 0.5), cos(a) + 1.1 * (h(i, 2) - 0.5)],
      l = (0.09 + 0.1 * h(i, 3)) / hypot(...t);
    stick(b, p.map((v, j) => v - t[j] * l), p.map((v, j) => v + t[j] * l), 0.006 + 0.006 * h(i, 4), { mat: i % 6 ? WOOD : EARTH, solid: false, seed: h(i, 5) }); // prettier-ignore
  }
  for (const yaw of [0, 0.785])
    b.block(0, -r * 0.7, 0, r * 1.4, r * 1.4, r * 1.4, { mat: WOOD, solid: false, yaw });
}

// Whether crows are at their nests, and herons at theirs; how big the young herons are, or null while there are none.
export const rooks = day => mod(day + 12, YEAR) < 27;
export function heronets(k, day) {
  const t = mod(day + 12, YEAR) - 12 + 4 - 6 * k - 7;
  return t < 0 || t > 14 ? null : t / 14;
}
export const herons = day => mod(day + 14, YEAR) < 40;
// Sticks across one another, thicker below, with a hollow on top; its top is at 0. r: how wide it is.
export function platform(b, seed, r, at = { x: 0, y: 0, z: 0 }) {
  const h = (i, q) => hash(i, floor(seed * 9999), 3440 + q),
    n = 64;
  for (let i = 0; i < n; i++) {
    const u = i / n,
      a = i * 2.4 + h(i, 0),
      d = r * (0.25 + 0.6 * u) * (0.7 + 0.4 * h(i, 1)),
      y = at.y - r * 0.95 * (1 - u) - 0.02,
      l = r * (0.55 + 0.5 * h(i, 2)),
      t = a + 1.571 + 0.9 * (h(i, 3) - 0.5),
      up = 0.12 * r * (h(i, 4) - 0.5),
      [x, z] = [at.x + sin(a) * d, at.z + cos(a) * d];
    stick(b, [x - sin(t) * l, y - up, z - cos(t) * l], [x + sin(t) * l, y + up, z + cos(t) * l], 0.007 + 0.009 * h(i, 5), { mat: WOOD, solid: false, seed: h(i, 6) }); // prettier-ignore
  }
  for (const yaw of [0, 0.785])
    b.block(at.x, at.y - r * 0.85, at.z, r * 1.05, r * 0.72, r * 1.05, { mat: WOOD, solid: false, yaw });
}

export class Treetops {
  constructor(g) {
    Object.assign(this, { g, shown: new Set(), wait: 0 });
  }
  get day() {
    return mod(this.g.date(), YEAR);
  }
  // Which hollow trees have a pair, with the hole and what is in it.
  owls(x, z, r, day = this.day) {
    const all = (this.g.habitats?.near('hollow', x, z, r + OWN) ?? []).map(p => ({ p, k: hash(floor(p.x * 10), floor(p.z * 10), 3400) })); // prettier-ignore
    return all.flatMap(({ p, k }) => {
      if (hypot(p.x - x, p.z - z) > r) return [];
      if (all.some(o => o.k > k && hypot(o.p.x - p.x, o.p.z - p.z) < OWN)) return [];
      const e = p.out ?? 0.45;
      return [{ id: p.id, x: p.x - sin(p.yaw) * e, y: p.y, z: p.z - cos(p.yaw) * e, yaw: p.yaw, ...owlBrood(k, day) }]; // prettier-ignore
    });
  }
  // One tree in seventy or so has one, against the trunk, six metres up and more.
  dreys(x, z, r) {
    const { grove } = this.g,
      { trees } = this.g.woods.wild.land;
    return trees.about(x, z, r).flatMap(t => {
      const k = hash(floor(t.x * 8), floor(t.z * 8), 3410);
      if (k > 0.016) return [];
      const high = grove.kinds[t.kind].high * t.s;
      if (high < 9.5) return [];
      const q = k / 0.016,
        up = min(6 + 3.5 * mod(q * 7.7, 1), high * 0.72),
        a = 6.283 * mod(q * 31.1, 1),
        c = trees.trunk(t, up),
        s = c.r + 0.12,
        size = q < 0.45 ? kits(q / 0.45, this.day) : null;
      return [{ id: `drey ${t.x.toFixed(1)},${t.z.toFixed(1)}`, tree: t, up, a, seed: q, x: c.x + sin(a) * s, y: t.y + up, z: c.z + cos(a) * s, young: size === null ? 0 : 2, size }]; // prettier-ignore
    });
  }
  // The best forks near a place, high up against the trunk: n of them, the same ones each time, share: how many trees in ten may have one.
  #forks(at, r, n, key) {
    const { grove } = this.g,
      { trees } = this.g.woods.wild.land;
    return trees
      .about(at.x, at.z, r)
      .map(t => ({ t, high: grove.kinds[t.kind].high * t.s, k: hash(floor(t.x * 8), floor(t.z * 8), key) }))
      .filter(o => o.high > 11)
      .sort((a, b) => a.k - b.k)
      .slice(0, n)
      .map(({ t, high, k }) => {
        // where the trunk ends among its topmost boughs
        const c = trees.trunk(t, high * (0.86 + 0.1 * mod(k * 91, 1)));
        return { x: c.x, y: (c.y ?? t.y) + 0.12, z: c.z, k: mod(k * 131, 1), t };
      });
  }
  // In the wood where the crows of this land sleep: { x, z, nests: [{ x, y, z }] }, or null.
  get rookery() {
    const { st } = this.g,
      was = this.wood;
    if (was && hypot(was.from.x - st.x, was.from.z - st.z) < 90) return was.nests.length ? was : null;
    const at = roost(st.x, st.z, (x, z) => min(1, this.g.grove.about(x, z, 24).length / 7));
    this.wood = { x: at?.x, z: at?.z, r: 38, from: { x: st.x, z: st.z }, nests: [] };
    if (at) this.wood.nests = this.#forks(at, 34, 9 + floor(6 * hash(floor(at.x), floor(at.z), 3450)), 3451);
    if (was && was.x === this.wood.x && was.nests.length === this.wood.nests.length) return Object.assign(was, { from: this.wood.from }); // prettier-ignore
    return this.wood.nests.length ? this.wood : null;
  }
  // Two to four nests by a stretch of water that a heron keeps to.
  heronry(at) {
    const day = this.day;
    if (!herons(day)) return [];
    return this.#forks(at, 60, 2 + floor(3 * hash(floor(at.x), floor(at.z), 3460)), 3461).map(n => {
      const size = heronets(n.k, day);
      // on the very top of the crown, where they can open their wings
      let i = 0;
      const top = this.g.grove.tops(n.t.x, n.t.z, 0.4, 12, () => hash(i++, floor(n.k * 999), 3462)).reduce((a, p) => (!a || p.y > a.y ? p : a), null); // prettier-ignore
      return {
        x: top?.x ?? n.x,
        y: (top?.y ?? n.y) + 0.12,
        z: top?.z ?? n.z,
        k: n.k,
        chicks: size === null ? 0 : 2 + +(n.k > 0.5),
        size: size ?? 0,
      };
    });
  }
  // All the nests of one wood or shore in one piece.
  #nests(id, l, r, keep) {
    if (!l.length) return;
    const [o] = l,
      key = `${id} ${l.length} ${o.x.toFixed(1)},${o.z.toFixed(1)}`;
    keep.add(key);
    if (this.shown.has(key)) return;
    const b = new Mason(o.k);
    for (const n of l) platform(b, n.k, r * (0.85 + 0.3 * n.k), { x: n.x - o.x, y: n.y - o.y, z: n.z - o.z });
    this.g.edge.homes.thing(key, { x: o.x, y: o.y, z: o.z, yaw: 0 }, b, { reach: 40 });
    this.shown.add(key);
  }
  step(dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 2;
    const { st, edge, herons } = this.g,
      keep = new Set(),
      wood = this.rookery;
    if (wood && hypot(wood.x - st.x, wood.z - st.z) < AFAR) this.#nests('rookery', wood.nests, 0.3, keep);
    for (const f of herons?.list ?? []) if (f.at) this.#nests('heronry', herons.nests(f.at), 0.46, keep);
    for (const o of this.dreys(st.x, st.z, SHOWN)) {
      keep.add(o.id);
      if (this.shown.has(o.id)) continue;
      const b = new Mason(o.seed);
      drey(b, o.seed);
      edge.homes.thing(o.id, { x: o.x, y: o.y, z: o.z, yaw: 6.283 * o.seed }, b, { reach: 1 });
      this.shown.add(o.id);
    }
    for (const id of this.shown)
      if (!keep.has(id)) {
        edge.homes.drop(id);
        this.shown.delete(id);
      }
  }
}
