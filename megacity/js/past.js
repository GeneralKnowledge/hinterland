// Everything that ever stood, and when: grown beforehand (tools/bake.mjs), because it takes twenty seconds, and read here. What is asked of it is one year at a time.
import { Near, sides } from 'hinterland/js/fabric.js';
import { rulers } from './kings.js';
import { Line } from 'hinterland/js/wall.js';
import { ages } from 'base/ages.js';
import { middle, area } from 'hinterland/js/fabric.js';
import { Land } from './land.js';
import { within } from './edge.js';
import { useOf } from 'hinterland/js/infill.js';
import { hash } from 'base/random.js';
import { beside, long } from 'base/townplan.js';
import { verge } from './verge.js';

const { hypot, max, min, round, abs } = Math,
  lerp = (a, b, t) => a + (b - a) * t,
  KINDS = ['house', 'shed', 'wing', 'work'],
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
    houses: g.houses.map(h => [h.id, h.plot, h.town, at(KINDS, h.kind === 'house' && !h.up && plots.get(h.plot)?.odd && (h.why === 'gap' || (h.floors < 3 && hash(h.plot, 1, 4402) < 0.5)) ? 'work' : h.kind), +h.hut, flat(h.out), k(h.fx), k(h.fz), at(WAYS, h.way), h.since, at(STATES, h.state), at(MATS, h.mat), +h.foot, +h.reused, at(ROOFS, h.roof), h.floors, k(h.jetty), k(h.door), k(h.look), k(h.means), +h.flues, h.top, h.faced, h.born, end(h.died), h.up | 0]), // prettier-ignore
    plots: [...plots.values()].map(p => [p.id, p.town, flat(p.out), k(p.fx), k(p.fz), at(WAYS, p.way), k(p.means), p.side, p.born, end(p.died)]), // prettier-ignore
    ways: g.ways.map(w => [w.id, at(WAYS, w.kind), w.born, end(w.died), w.why ?? 0, flat(w.pts), k(w.half)]),
    places: g.places.map(({ ground, ...p }) => ({ ...p, x: round(p.x * 100) / 100, z: round(p.z * 100) / 100, out: p.out && flat(p.out), ground: flat(ground) })), // prettier-ignore
    rings: g.rings.map(r => ({ id: r.id, town: r.town, line: flat(r.line), gates: r.gates, born: r.born, done: r.done, left: end(r.left), over: r.over, breach: r.breach })), // prettier-ignore
    tale: g.tale,
  };
}
// The stair up the front of a house that has another on top (up: at which end it arrives), as aloft() and stair() in hinterland/js/raise.js want it.
export function climb(h) {
  const [[nx, nz], i] = sides(h.out).map((s, i) => [s, i]).reduce((a, b) => (b[0][0] * h.fx + b[0][1] * h.fz > a[0][0] * h.fx + a[0][1] * h.fz ? b : a)), // prettier-ignore
    p = h.out[i],
    q = h.out[(i + 1) % h.out.length],
    L = hypot(q[0] - p[0], q[1] - p[1]),
    long = min(4.7, L - 0.1),
    at = u => [lerp(p[0], q[0], u / L) + nx * 0.46, lerp(p[1], q[1], u / L) + nz * 0.46],
    [a, b] = h.up === 1 ? [at(L - long), at(L)] : [at(long), at(0)];
  return {
    how: 'stair',
    x: a[0],
    z: a[1],
    yaw: Math.atan2(b[0] - a[0], b[1] - a[1]),
    head: b,
    wide: 0.8,
    long,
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
        up,
      ]) => {
        // prettier-ignore
        out = open(out);
        const wing = KINDS[kind] === 'wing', // a room of the house beside it: no door of its own
          work = KINDS[kind] === 'work'; // somebody works or keeps something there
        return { id, plot, town, wing, work, kind: wing || work ? 'house' : KINDS[kind], hut: !!hut, out, mid: middle(out), fx: fx / 1000, fz: fz / 1000, way: WAYS[way], since, state: STATES[state], mat: MATS[mat], foot: !!foot, reused: !!reused, roof: ROOFS[roof], floors, jetty: jetty / 1000, door: wing ? null : door / 1000, look: look / 1000, means: means / 1000, flues: !!flues, size: area(out), turn: 0, over: 0, top, up, faced, born, died: back(died) }; // prettier-ignore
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
    this.ways = d.ways.map(([id, kind, born, died, why, pts, half]) => ({ id, kind: WAYS[kind], born, died: back(died), why: why || null, pts: open(pts), half: half / 1000 })); // prettier-ignore
    for (const w of this.ways) {
      const [X, Z] = [0, 1].map(i => w.pts.map(p => p[i]));
      w.box = [min(...X), max(...X), min(...Z), max(...Z)];
      w.long = long(w.pts);
    }
    this.places = d.places.map(p => ({ ...p, out: p.out && open(p.out), ground: open(p.ground), mid: [p.x, p.z], R: hypot(p.wide, p.deep) / 2 + 1 })); // prettier-ignore
    this.rings = d.rings.map(r => ({ ...r, line: open(r.line), left: back(r.left) }));
    // what they do there: the same trade as long as the plot is there, whoever builds on it
    for (const h of this.houses) {
      if (!h.work) continue;
      const wall = this.rings.some(r => r.done <= h.born && (r.left === null || r.left > h.born) && beside([...r.line, r.line[0]], ...h.mid)[0] < 9); // prettier-ignore
      h.use = 1 + useOf({ size: h.size, long: this.front(h), way: h.way === 'road' ? 'street' : h.way, dear: h.means, wall, u: hash(h.plot, 2, 4402) }); // prettier-ignore
    }
    this.kings = d.towns.map(t => rulers(d.seed, t.id, t.i, d.years));
    this.folk = d.towns.map(t => ages(d.seed, t.id, d.years));
    this.#heights();
    for (const r of this.rings) {
      const site = this.site(r, r.born);
      r.L = new Line(site, { line: r.line, gates: r.gates, year: r.born, left: r.left });
    }
    this.verge = verge(this); // what stands beside the paved roads outside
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
  // Which pieces of a wall are gone by then because a wide street goes through there.
  holes = (r, year) => Object.keys(r.breach ?? {}).filter(i => r.breach[i] <= year).map(Number); // prettier-ignore
  // What a wall wants to know of the place it goes round (hinterland/js/wall.js).
  site(ring, year, old = []) {
    const id = this.towns[ring.town === 2 ? 0 : ring.town].id,
      { line } = ring;
    return {
      id,
      name: id,
      y: this.y,
      years: year,
      plan: { id, line, gates: ring.gates, walled: ring.born, old: old.map(r => ({ line: r.line, gates: r.gates, year: r.born, breach: this.holes(r, year) })), ways: this.ways.filter(w => alive(w, year)), river: this.land.river, dry: false, about: middle(line), inside: (x, z) => within(line, x, z) }, // prettier-ignore
    };
  }
  // The side with the door: which, and how long.
  face(h) {
    const i = sides(h.out).reduce((b, s, i, S) => (s[0] * h.fx + s[1] * h.fz > S[b][0] * h.fx + S[b][1] * h.fz ? i : b), 0), // prettier-ignore
      q = h.out[(i + 1) % h.out.length];
    return [i, hypot(q[0] - h.out[i][0], q[1] - h.out[i][1])];
  }
  front(h) {
    return this.face(h)[1];
  }
  // So far before the door.
  door(h, off) {
    const [i] = this.face(h),
      [a, b] = [h.out[i], h.out[(i + 1) % h.out.length]],
      [nx, nz] = sides(h.out)[i];
    return [a[0] + (b[0] - a[0]) * h.door + nx * off, a[1] + (b[1] - a[1]) * h.door + nz * off];
  }
  // Whether that is behind a wall in force.
  inner(x, z, year) {
    return this.rings.some(r => r.done <= year && (r.left === null || r.left > year) && within(r.line, x, z));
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
