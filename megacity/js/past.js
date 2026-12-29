// Everything that ever stood, and when: grown beforehand (tools/bake.mjs), because it takes twenty seconds, and read here. What is asked of it is one year at a time.
import { Near, sides } from 'hinterland/js/fabric.js';
import { rulers } from './kings.js';
import { Line } from 'hinterland/js/wall.js';
import { ages } from 'base/ages.js';
import { middle, area } from 'hinterland/js/fabric.js';
import { Land } from './land.js';
import { within } from './edge.js';

const { hypot, max, min, round, abs } = Math,
  lerp = (a, b, t) => a + (b - a) * t,
  KINDS = ['house', 'shed'],
  WAYS = ['road', 'street', 'lane', 'alley'],
  MATS = ['wood', 'daub', 'stone'],
  ROOFS = ['thatch', 'shingle', 'turf', 'slab', 'flat'],
  STATES = ['stands', 'empty', 'ruin', 'burnt'],
  at = (l, v) => l.indexOf(v);
export const alive = (o, y) => o.born <= y && (o.died === null || o.died > y);

// ---- written down as short as it goes: a list of numbers for each thing, places in centimetres
const flat = o => o.flatMap(p => p.map(v => round(v * 100))),
  open = l => Array.from({ length: l.length / 2 }, (_, i) => [l[2 * i] / 100, l[2 * i + 1] / 100]),
  end = v => v ?? -1,
  back = v => (v < 0 ? null : v),
  k = v => round(v * 1000);
export function pack(g) {
  const plots = new Map(g.plots.map(p => [p.id, p]));
  return {
    seed: g.seed,
    years: g.year,
    met: g.met,
    union: g.union,
    how: g.how,
    name: g.name,
    ruler: g.ruler,
    count: g.count,
    towns: g.towns.map(t => ({ i: t.i, id: t.id, name: t.name, first: t.first })),
    houses: g.houses.map(h => [h.id, h.plot, h.town, at(KINDS, h.kind), +h.hut, flat(h.out), k(h.fx), k(h.fz), at(WAYS, h.way), h.since, at(STATES, h.state), at(MATS, h.mat), +h.foot, +h.reused, at(ROOFS, h.roof), h.floors, k(h.jetty), k(h.door), k(h.look), k(h.means), +h.flues, h.top, h.faced, h.born, end(h.died)]), // prettier-ignore
    plots: [...plots.values()].map(p => [p.id, p.town, flat(p.out), k(p.fx), k(p.fz), at(WAYS, p.way), k(p.means), p.side, p.born, end(p.died)]), // prettier-ignore
    ways: g.ways.map(w => [w.id, at(WAYS, w.kind), w.born, end(w.died), w.why ?? 0, flat(w.pts)]),
    places: g.places.map(({ ground, ...p }) => ({ ...p, x: round(p.x * 100) / 100, z: round(p.z * 100) / 100, out: p.out && flat(p.out), ground: flat(ground) })), // prettier-ignore
    rings: g.rings.map(r => ({ id: r.id, town: r.town, line: flat(r.line), gates: r.gates, born: r.born, done: r.done, left: end(r.left), over: r.over })), // prettier-ignore
    tale: g.tale,
  };
}
export class Past {
  constructor(d) {
    Object.assign(this, d);
    this.land = new Land(d.seed);
    this.houses = d.houses.map(
      ([
        id,
        plot,
        town,
        kind,
        hut,
        out,
        fx,
        fz,
        way,
        since,
        state,
        mat,
        foot,
        reused,
        roof,
        floors,
        jetty,
        door,
        look,
        means,
        flues,
        top,
        faced,
        born,
        died,
      ]) => {
        // prettier-ignore
        out = open(out);
        return { id, plot, town, kind: KINDS[kind], hut: !!hut, out, mid: middle(out), fx: fx / 1000, fz: fz / 1000, way: WAYS[way], since, state: STATES[state], mat: MATS[mat], foot: !!foot, reused: !!reused, roof: ROOFS[roof], floors, jetty: jetty / 1000, door: door / 1000, look: look / 1000, means: means / 1000, flues: !!flues, size: area(out), turn: 0, over: 0, top, up: 0, faced, born, died: back(died) }; // prettier-ignore
      },
    );
    this.plots = d.plots.map(([id, town, out, fx, fz, way, means, side, born, died]) => {
      out = open(out);
      const mid = middle(out);
      return { id, town, out, mid, R: max(...out.map(p => hypot(p[0] - mid[0], p[1] - mid[1]))), fx: fx / 1000, fz: fz / 1000, way: WAYS[way], means: means / 1000, side, gap: 0, free: null, born, died: back(died), houses: [] }; // prettier-ignore
    });
    const byId = new Map(this.plots.map(p => [p.id, p]));
    for (const h of this.houses) byId.get(h.plot)?.houses.push(h);
    this.lots = new Near(this.plots); // of all years
    this.ways = d.ways.map(([id, kind, born, died, why, pts]) => ({ id, kind: WAYS[kind], born, died: back(died), why: why || null, pts: open(pts), half: { road: 3, street: 2, lane: 1.3, alley: 0.75 }[WAYS[kind]] })); // prettier-ignore
    this.places = d.places.map(p => ({ ...p, out: p.out && open(p.out), ground: open(p.ground), mid: [p.x, p.z], R: hypot(p.wide, p.deep) / 2 + 1 })); // prettier-ignore
    this.rings = d.rings.map(r => ({ ...r, line: open(r.line), left: back(r.left) }));
    this.kings = d.towns.map(t => rulers(d.seed, t.id, t.i, d.years));
    this.folk = d.towns.map(t => ages(d.seed, t.id, d.years));
    this.#heights();
    for (const r of this.rings) {
      const site = this.site(r, r.born);
      r.L = new Line(site, { line: r.line, gates: r.gates, year: r.born, left: r.left });
    }
  }
  // The land asked again and again, so its heights are worked out once, every three metres.
  #heights() {
    const S = (this.step = 3),
      x0 = (this.x0 = -1290),
      z0 = (this.z0 = -1020),
      W = (this.W = round((-2 * x0) / S) + 1),
      H = (this.Hn = round((-2 * z0) / S) + 1),
      a = (this.high = new Float32Array(W * H));
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) a[j * W + i] = this.land.height(x0 + i * S, z0 + j * S);
  }
  y = (x, z) => {
    const u = (x - this.x0) / this.step,
      v = (z - this.z0) / this.step,
      i = Math.floor(u),
      j = Math.floor(v);
    if (i < 0 || j < 0 || i > this.W - 2 || j > this.Hn - 2) return this.land.height(x, z);
    const a = this.high,
      k = j * this.W + i,
      f = u - i,
      g = v - j;
    return lerp(lerp(a[k], a[k + 1], f), lerp(a[k + this.W], a[k + this.W + 1], f), g);
  };
  // What a wall wants to know of the place it goes round (hinterland/js/wall.js).
  site(ring, year, old = []) {
    const id = this.towns[ring.town === 2 ? 0 : ring.town].id,
      { line } = ring;
    return {
      id,
      name: id,
      y: this.y,
      years: year,
      plan: { id, line, gates: ring.gates, walled: ring.born, old: old.map(r => ({ line: r.line, gates: r.gates, year: r.born })), ways: this.ways.filter(w => alive(w, year)), river: this.land.river, dry: false, about: middle(line), inside: (x, z) => within(line, x, z) }, // prettier-ignore
    };
  }
  // What a town is called that year.
  called(town, year) {
    return this.union !== null && year >= this.union ? this.name : this.towns[town].name;
  }
  // Those who live round about, that year: plots with whatever stands on them.
  around(x, z, r, year) {
    const l = [];
    for (const p of this.lots.at(x, z, r)) if (alive(p, year)) l.push(p);
    return l;
  }
  on(p, year) {
    return p.houses.filter(h => alive(h, year));
  }
  // What a house has beside it, as raise() wants it: as Fabric.near in hinterland/js/fabric.js.
  near(h, walls) {
    return sides(h.out).map(([nx, nz], i) => {
      const p = h.out[i],
        q = h.out[(i + 1) % h.out.length],
        e = { free: 9, other: null, high: 0 };
      let shared = 0;
      for (const u of [0.12, 0.31, 0.5, 0.69, 0.88]) {
        const x = lerp(p[0], q[0], u),
          z = lerp(p[1], q[1], u);
        let first = 9,
          who = null;
        for (const [n, S] of walls) {
          if (n === h || hypot(n.mid[0] - h.mid[0], n.mid[1] - h.mid[1]) > 26) continue;
          let a = -0.3,
            b = 9;
          for (const [mx, mz, c] of S) {
            const k = nx * mx + nz * mz,
              d = c - x * mx - z * mz;
            if (abs(k) < 1e-6) {
              if (d < 0) b = -1;
            } else if (k < 0) a = max(a, d / k);
            else b = min(b, d / k);
          }
          if (a < b && a < first) ((first = max(0, a)), (who = n));
        }
        if (first < 0.35) shared++;
        if (first < e.free)
          ((e.free = first), (e.other = who?.id ?? null), (e.high = who ? 2.4 * who.floors : 0));
      }
      if (shared && shared < 5) e.high = 0; // only partly hidden: it keeps a wall of its own
      return e;
    });
  }
}
