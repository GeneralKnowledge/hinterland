// How the houses of a city came to look as they do, and how they go on: plots along its streets and alleys (base/townplan.js, townfill.js) divided and
// built over, sheds against the wall, a sickness, fires, and what was put up afterwards in the gaps.
// Only sums, no picture: raise.js draws it. The same rules make the past (a year at a time) and go on while somebody plays (a day at a time).
// Everything lies in metres from the middle of the city, [x, z]. An outline is a convex ring of such points, and nothing ever overlaps:
// whoever builds takes the room they would like and is then cut back by each neighbour in turn. That is where the odd corners come from.
import { ages, ageAt } from 'base/ages.js';
import { linesOf } from './wall.js';
import { avenues, dear, noble, riches } from './opulence.js';
import { draw, noise, lerp, smooth, hash } from 'base/random.js';
import { YEAR } from 'base/world.js';
import { along, beside, long } from 'base/townplan.js';
import { halfOf, squareOf } from 'base/townfill.js';
import { odd, bounds, useOf } from './infill.js';

const TAU = Math.PI * 2,
  { hypot, max, min, abs, cos, sin, atan2, round, floor } = Math;
export const VERSION = 5,
  UPSTAIRS = 1e6, // the number of a home on top of a house is that of the house and this
  LIFT = 1.44, // how far the court of a close lies above the street
  AGE = 320; // how old a city is on the first day of play
const BEFORE = 150, // years ago the streets were as full as they ever got, and from then on fires and builders have changed them
  EDGE = 2.5, // from the line of the wall to where somebody can lean a shed on it
  SICK = 186, // the year of the sickness
  HASTE = 3, // years go by faster for the houses than for the people while somebody plays, or nobody would ever see any of it
  LIFE = { wood: 45, daub: 85, stone: 230 },
  CATCH = { thatch: 0.62, shingle: 0.36, turf: 0.1, slab: 0.07, flat: 0.05 };

// ------------------------------------------------------------------ outlines
// Who has a home of their own, and who only a door for work, or none.
export const HOMES = ['house', 'back', 'court', 'loft'];
export const lives = h => HOMES.includes(h.kind);
export const area = o => {
  let s = 0;
  for (let i = 0; i < o.length; i++) {
    const p = o[i],
      q = o[(i + 1) % o.length];
    s += p[0] * q[1] - q[0] * p[1];
  }
  return s / 2;
};
export const middle = o => [0, 1].map(k => o.reduce((s, p) => s + p[k], 0) / o.length);
// What is left of an outline on this side of a line: x * nx + z * nz <= c.
export function clip(o, nx, nz, c) {
  const l = [];
  for (let i = 0; i < o.length; i++) {
    const p = o[i],
      q = o[(i + 1) % o.length],
      a = p[0] * nx + p[1] * nz - c,
      b = q[0] * nx + q[1] * nz - c;
    if (a <= 0) l.push(p);
    if (a < 0 !== b < 0 && a !== 0 && b !== 0) {
      const t = a / (a - b);
      l.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return l.filter((p, i) => {
    const q = l[(i + 1) % l.length];
    return hypot(p[0] - q[0], p[1] - q[1]) > 0.05;
  });
}
// The way out of each side: [nx, nz, c].
export const sides = o =>
  o.map((p, i) => {
    const q = o[(i + 1) % o.length],
      l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
      nx = (q[1] - p[1]) / l,
      nz = -(q[0] - p[0]) / l;
    return [nx, nz, p[0] * nx + p[1] * nz];
  });
export const inside = (o, x, z, by = 0) =>
  o.length > 2 && sides(o).every(([a, b, c]) => a * x + b * z < c - by);
const reach = (o, nx, nz) => o.reduce((m, p) => max(m, p[0] * nx + p[1] * nz), -1e9);
// How wide it is where it is narrowest.
export const narrow = o => min(...sides(o).map(([a, b, c]) => c + reach(o, -a, -b)));
export function apart(a, b, by = 0) {
  return (
    sides(a).some(([x, z, c]) => c - by < -reach(b, -x, -z)) ||
    sides(b).some(([x, z, c]) => c - by < -reach(a, -x, -z))
  );
}
// Cut back so far that it no longer touches what stands there, along whichever line leaves most and keeps the threshold.
export function giveWay(o, b, gap, at) {
  if (apart(o, b, -gap)) return o;
  let best = null,
    most = 0;
  const attempt = (nx, nz, c) => {
    const l = clip(o, nx, nz, c);
    if (l.length < 3 || !inside(l, at[0], at[1], 0.6)) return;
    const a = area(l);
    if (a > most) {
      most = a;
      best = l;
    }
  };
  for (const [x, z, c] of sides(b)) attempt(-x, -z, -c - gap);
  for (const [x, z] of sides(o)) attempt(x, z, -reach(b, -x, -z) - gap);
  return best;
}
const strip = (p, q, h, more = 0.4) => {
  const l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
    x = (q[0] - p[0]) / l,
    z = (q[1] - p[1]) / l;
  return [
    [p[0] - x * more + z * h, p[1] - z * more - x * h],
    [q[0] + x * more + z * h, q[1] + z * more - x * h],
    [q[0] + x * more - z * h, q[1] + z * more + x * h],
    [p[0] - x * more - z * h, p[1] - z * more + x * h],
  ];
};
const ring = ([x, z], R) =>
  Array.from({ length: 8 }, (_, i) => [x + cos((i * TAU) / 8) * R, z + sin((i * TAU) / 8) * R]);
// A house or plot in one line of text, because a browser has little room: numbers of its corners in centimetres, each from the one before.
const facing = to => ({
    to,
    fx: round(cos(to / 1000) * 1000) / 1000,
    fz: round(sin(to / 1000) * 1000) / 1000,
  }),
  QUARTER = 1570.796, // of a turn, in the thousandths that `to` counts
  LISTS = {
    way: ['street', 'lane', 'alley'],
    against: [undefined, 'terrace', 'wall', 'gap'],
    kind: ['house', 'back', 'shed', 'lean', 'court', 'work', 'wing', 'loft'],
    state: ['stands', 'empty', 'ruin', 'burnt'],
    mat: ['wood', 'daub', 'stone'],
    roof: ['thatch', 'shingle', 'turf', 'slab', 'flat'],
    foot: [false, true],
    reused: [false, true],
    flues: [false, true],
    close: [false, true],
  },
  KEPT = {
    plots: ['id', 'to', 'way', 'means', 'side', 'since', 'free', 'why', 'gap', 'against', 'close'],
    houses:
      'id plot kind since state at mat foot reused roof floors top jetty door look means flues why turn over up faced on use grand'.split(
        ' ',
      ),
  },
  // ground: whose outline it has as well, if it fills all of that
  line = (o, keys, ground) => {
    let was = [0, 0];
    const at = [];
    const same = ground?.length === o.out.length && ground.every((p, i) => p[0] === o.out[i][0] && p[1] === o.out[i][1]); // prettier-ignore
    for (const p of same ? [] : o.out) {
      const q = p.map(v => round(v * 100));
      at.push(...q.map((v, i) => (v - was[i]).toString(36)));
      was = q;
    }
    return `${at.join(' ')},${keys.map(k => (LISTS[k] ? LISTS[k].indexOf(o[k]) || '' : `${o[k] ?? 'x'}`.replace(/^0$/, '').replace(/^0\./, '.'))).join()}`.replace(/,+$/, ''); // prettier-ignore
  },
  unline = (text, keys, plots) => {
    const [at, ...l] = text.split(','),
      n = at ? at.split(' ').map(v => parseInt(v, 36)) : [],
      out = at ? [] : plots.get(+l[keys.indexOf('plot')]).out.map(p => [...p]);
    for (let i = 0, x = 0, z = 0; i < n.length; i += 2) out.push([(x += n[i]) / 100, (z += n[i + 1]) / 100]);
    const o = { out, mid: middle(out) };
    // what is left out is 0, or the first of a list
    keys.forEach((k, i) => (o[k] = LISTS[k] ? LISTS[k][+(l[i] ?? 0)] : l[i] === 'x' ? null : +(l[i] ?? 0)));
    return o;
  };
// Everything is kept to the centimetre from the start, so that a world that was saved goes on exactly as one that was not.
const snap = o => o.map(p => p.map(v => round(v * 100) / 100)),
  short = v => round(v * 1000) / 1000;
// Things by where they lie, so that nobody has to look through a whole city for a neighbour. Each has a middle and an R, how far it reaches from there.
const CELL = 24;
class Near {
  constructor(l = []) {
    this.of = new Map();
    for (const o of l) this.add(o);
  }
  #cells(o) {
    const l = [];
    for (let i = floor((o.mid[0] - o.R) / CELL); i <= floor((o.mid[0] + o.R) / CELL); i++)
      for (let j = floor((o.mid[1] - o.R) / CELL); j <= floor((o.mid[1] + o.R) / CELL); j++)
        l.push(i * 512 + j);
    return l;
  }
  add(o) {
    for (const k of this.#cells(o)) this.of.get(k)?.push(o) ?? this.of.set(k, [o]);
  }
  del(o) {
    for (const k of this.#cells(o)) {
      const l = this.of.get(k),
        i = l?.indexOf(o) ?? -1;
      if (i >= 0) l.splice(i, 1);
    }
  }
  // Whatever comes within so many metres of a place, each once, always in the same order.
  at(x, z, r) {
    const l = new Set();
    for (let i = floor((x - r) / CELL); i <= floor((x + r) / CELL); i++)
      for (let j = floor((z - r) / CELL); j <= floor((z + r) / CELL); j++)
        for (const o of this.of.get(i * 512 + j) ?? [])
          if (hypot(o.mid[0] - x, o.mid[1] - z) < r + o.R) l.add(o);
    return l;
  }
}
// The smallest convex outline round some points.
export function hull(l) {
  const p = [...l].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    half = l => {
      const o = [];
      for (const q of l) {
        while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) <= (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0])) o.pop(); // prettier-ignore
        o.push(q);
      }
      return o.slice(0, -1);
    };
  return [...half(p), ...half(p.reverse())];
}
export const ringed = o => {
  o.mid = middle(o);
  o.R = max(...o.map(p => hypot(p[0] - o.mid[0], p[1] - o.mid[1])));
  return o;
};
export const turned = ({ x, z, yaw, wide, deep }, by = 0) => {
  const c = cos(yaw),
    s = sin(yaw),
    w = wide / 2 + by,
    d = deep / 2 + by,
    o = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]); // prettier-ignore
  return area(o) < 0 ? o.reverse() : o;
};

export class Fabric {
  // site: a city as it lies there (cities.js). Its great buildings, its streets, its water and what is hidden in it are not built on.
  constructor(seed, site) {
    this.seed = seed;
    this.site = site;
    const { plan, fill } = site;
    this.tight = new WeakMap();
    this.lines = [...plan.ways, ...fill.alleys].map((w, i) => ({
      i,
      pts: w.pts,
      long: long(w.pts),
      half: halfOf(w),
      way: w.kind === 'road' ? 'street' : w.kind,
      kind: w.kind,
      court: w.court ?? 0,
      strips: w.pts
        .slice(1)
        .map((q, j) => Object.assign(ringed(strip(w.pts[j], q, halfOf(w), 0.2)), { way: true })),
    }));
    for (const w of this.lines) {
      w.mid = middle(w.pts);
      w.R = max(...w.pts.map(p => hypot(p[0] - w.mid[0], p[1] - w.mid[1])));
    }
    this.reach = this.lines.reduce((t, w) => t + w.long, 0);
    this.kept = [
      ...plan.places.map(p =>
        p.out ? Object.assign(hull(p.out), { way: true }) : turned(p, p.kind === 'seat' ? 3 : 0.5),
      ),
      ...fill.snugs.map(p => turned(p)),
      ...(site.apron ? [turned(site.apron)] : []),
      // nobody builds over the tree, the well or the shrine
      ...fill.gaps.filter(g => ['tree', 'orchard', 'well', 'shrine', 'landing', 'trough', 'loft', 'stall', 'booth', 'pub', 'charcoal', 'barrels'].includes(g.kind)).map(g => turned(g)), // prettier-ignore
      // nor over the stair to a house on top of another
      ...fill.tops.filter(t => t.how === 'stair').map(t => turned({ x: t.x + (sin(t.yaw) * t.long) / 2, z: t.z + (cos(t.yaw) * t.long) / 2, yaw: t.yaw, wide: t.wide, deep: t.long }, -0.08)), // prettier-ignore
      // nor over the steps up the city wall
      ...linesOf(site).at(-1).keeps().map(k => turned(k, 0.1)), // prettier-ignore
      ...this.lines.filter(w => w.court).map(w => Object.assign(ring(w.pts.at(-1), w.court), { way: true })),
      // and whoever has to go up there has a path between the houses to the foot of them, no wider than one with a spear needs
      ...linesOf(site)
        .at(-1)
        .keeps()
        .flatMap(k => this.#foot(k)),
    ].map(o => ringed(area(o) < 0 ? o.reverse() : o));
    if (plan.river)
      this.kept.push(...plan.river.pts.slice(1).flatMap((q, j) => (hypot(...q) < 300 ? [ringed(strip(plan.river.pts[j], q, plan.river.wide / 2 + 1.2))] : []))); // prettier-ignore
    // the line of the wall, and the outside of it
    const { line } = plan,
      turn = area(line) < 0 ? -1 : 1;
    this.wall = line.map((p, i) => {
      const q = line[(i + 1) % line.length],
        l = hypot(q[0] - p[0], q[1] - p[1]),
        x = ((q[1] - p[1]) / l) * turn,
        z = (-(q[0] - p[0]) / l) * turn; // straight outwards
      return { p, q, long: l, nx: x, nz: z };
    });
    for (const { p, q, long: l, nx, nz } of this.wall)
      for (let i = 0, n = Math.ceil(l / 14); i < n; i++) {
        const a = [0, 1].map(k => lerp(p[k], q[k], i / n)),
          b = [0, 1].map(k => lerp(p[k], q[k], (i + 1) / n)),
          o = [[-EDGE, a], [-EDGE, b], [9, b], [9, a]].map(([v, e]) => [e[0] + nx * v, e[1] + nz * v]); // prettier-ignore
        this.kept.push(ringed(area(o) < 0 ? o.reverse() : o));
      }
    // and one that stands inside
    for (const w of linesOf(site).slice(0, -1))
      for (const p of w.parts) if (w.alone(p.x, p.z)) this.kept.push(ringed(strip(w.at(p.side, p.u0), w.at(p.side, p.u1), 1.9))); // prettier-ignore
    this.free = new Near([...this.lines.flatMap(w => w.strips), ...this.kept]);
    this.log = [];
    this.changed = new Set(); // what stands otherwise than it did when somebody last looked
    this.s = {
      v: VERSION,
      seed,
      luck: {},
      year: AGE - BEFORE,
      day: null,
      next: 1,
      plots: [],
      houses: [],
      rule: false,
    };
    this.plots = new Near();
    this.folk = ages(seed, site.id, AGE);
  }
  // The nearest way: { x, z, d, line }, x and z on the middle of it.
  #way(x, z) {
    let b = null;
    for (const line of this.lines) {
      if (b && hypot(line.mid[0] - x, line.mid[1] - z) - line.R - line.half > b.d - b.line.half) continue;
      const [d, s] = beside(line.pts, x, z);
      if (!b || d - line.half < b.d - b.line.half) b = { d, s, line };
    }
    const [X, Z] = along(b.line.pts, b.s);
    return { x: X, z: Z, d: b.d, line: b.line };
  }
  #foot(k) {
    const x = k.x - sin(k.yaw) * 1.5,
      z = k.z - cos(k.yaw) * 1.5,
      w = this.#way(x, z);
    return [
      Object.assign(turned({ ...k, x, z, deep: 1.1 }), { way: true }),
      Object.assign(strip([x, z], [w.x, w.z], 0.6), { way: true }),
    ];
  }
  // Whom the city has taken in by now, and has not built for yet (base/district.js).
  *#join() {
    const { s } = this,
      l = this.site.plan.districts ?? [];
    while ((s.joined ?? 0) < l.length && l[s.joined ?? 0].year <= s.year) yield* this.#first((s.joined = (s.joined ?? 0) + 1)); // prettier-ignore
  }
  // As the streets were filled when the city was at its largest: every house of the plan (townfill.js), each cut back by those that were there before. With a
  // number, those of a settlement that was taken in: in the game itself some are still being built when one comes to see it.
  *#first(of = 0) {
    const { s } = this,
      { fill } = this.site,
      { length: said } = this.log,
      up = new Map(fill.tops.map((t, i) => [t.on, i + 1])),
      at = [];
    const begin = (q, i) => {
      if ((q.district ?? 0) !== of) return;
      const fx = sin(q.yaw),
        fz = cos(q.yaw),
        door = [q.x + fx * (q.deep / 2 - 0.75), q.z + fz * (q.deep / 2 - 0.75)],
        o = this.#room(turned(q), door);
      if (!o || area(o) < 11 || narrow(o) < 2.4) return;
      const way = q.way === 'road' ? 'street' : q.way,
        means = min(
          1,
          max(0, this.dear(q.x, q.z, way) + 0.4 * (this.#r() - 0.5) + (q.mat === 'stone' ? 0.15 : 0)),
        );
      if (!this.#front(o, fx, fz)) return;
      const p = this.#plot(o, fx, fz, way, means);
      this.#own(p);
      p.gap = 0;
      const h = this.#house(p, o, 'house', null, q.mat);
      if (!h) return this.#sold(p);
      p.since = h.since = h.at = short(s.year - (s.day !== null ? (HASTE * 26 * this.#r()) / YEAR : of ? 4 * this.#r() : 6 + 90 * this.#r())); // prettier-ignore
      at[i] = h;
      if (up.has(i) && h.mat === 'stone') Object.assign(h, { up: up.get(i), floors: 1, top: 0, roof: 'flat', over: 0, jetty: 0 }); // prettier-ignore
    };
    for (const [i, q] of fill.houses.entries()) {
      begin(q, i);
      if (i % 16 === 15) yield;
    }
    // over the landing of a neighbour only while the neighbour has one
    fill.tops.forEach((t, i) => {
      if (t.how !== 'landing' || !at[t.on]?.up) return;
      if (!at[fill.tops[t.from].on]?.up) at[t.on].up = 0;
    });
    // whoever has a stair up their front wall has the door beside its foot, or under where it arrives
    fill.tops.forEach((t, i) => {
      const h = at[t.on];
      if (t.how !== 'stair' || h?.up !== i + 1 || !this.#bars(t)) return;
      const { door } = h,
        { long: L } = this.#front(h.out, h.fx, h.fz),
        l = [];
      for (let u = 0.65; u <= L - 0.65; u += 0.15) l.push(short(u / L));
      l.sort((a, b) => abs(a - door) - abs(b - door));
      if (l.every(u => ((h.door = u), this.#bars(t)))) h.door = door;
    });
    yield* this.#packs(of ? 1500 : 6000, 70);
    this.most = of ? s.most + Object.keys(at).length : this.dwellings();
    s.most = this.most;
    this.log.length = said;
  }
  #own(p) {
    this.s.plots.push(p);
    this.plots.add(p);
  }
  #sold(p) {
    const i = this.s.plots.indexOf(p);
    if (i >= 0) this.s.plots.splice(i, 1);
    this.plots.del(p);
  }
  #r(of = 'fabric') {
    return draw(this.s, of);
  }
  get now() {
    return short(this.s.year);
  }
  get year() {
    return this.s.year;
  }
  note(kind, at, o = {}) {
    const e = {
      id: (this.s.told = (this.s.told ?? 0) + 1),
      year: this.s.year,
      day: this.s.day,
      kind,
      at,
      ...o,
    };
    this.log.push(e);
    if (this.s.day !== null && this.log.length > 160) this.log.splice(0, this.log.length - 160);
    return e;
  }
  // What the ground is worth there (opulence.js).
  dear(x, z, way = 'street') {
    return dear(this.site, this.seed, x, z, way);
  }
  // How rich the city is by now, and how much of the ruler's money lies on a piece of ground: round the seat, and along the ways that lead there.
  get rich() {
    const y = floor(this.s.year);
    if (this.fat?.y !== y) this.fat = { y, v: riches(this.site, this.seed, y) };
    return this.fat.v;
  }
  noble(x, z) {
    const { rich } = this,
      way = min(...avenues(this.site).map(l => beside(l, x, z)[0]));
    return max(noble(this.site, x, z, rich), 0.75 * rich * (1 - smooth(6, 13, way)));
  }
  // ------------------------------------------------------------------ room to build
  // Keeps an outline off the streets, the water, the great buildings and the wall. at: the point it has to keep.
  #clear(o, at) {
    ringed(o);
    const near = this.free.at(...o.mid, o.R);
    for (const b of near) if (!(o = giveWay(o, b, 0, at))) return null;
    return o.length > 2 && inside(o, at[0], at[1], 0.3) && this.site.plan.inside(at[0], at[1], 2) ? o : null;
  }
  // The room there is for somebody who would like o.
  #room(o, at, but) {
    o = this.#clear(o, at);
    if (!o) return null;
    const m = middle(o),
      R = max(...o.map(p => hypot(p[0] - m[0], p[1] - m[1])));
    for (const p of this.plots.at(...m, R)) {
      if (p === but) continue;
      if (!(o = giveWay(o, p.out, 0.02, at))) return null;
    }
    return o;
  }
  #place() {
    const p = this.#beside();
    p.means = this.dear(p.x, p.z, p.way);
    return p;
  }
  // Somewhere beside a way: a threshold and which way the house will look.
  #beside() {
    const r = () => this.#r();
    let s = r() * this.reach,
      w = this.lines[0];
    for (w of this.lines) if ((s -= w.long) < 0) break;
    const [x, z, tx, tz] = along(w.pts, r() * w.long),
      side = r() < 0.5 ? -1 : 1,
      nx = -tz * side,
      nz = tx * side,
      v = w.half + 0.12 + 0.5 * r() * r();
    return { x: x + nx * v, z: z + nz * v, fx: -nx, fz: -nz, way: w.way, means: 0.3 };
  }
  // Somebody takes a piece of ground beside a way and builds on it.
  #settle(at = this.#place(), why) {
    const r = () => this.#r(),
      { s } = this,
      wide = 4.2 + 4.6 * r() + 3.4 * at.means,
      deep = 7 + 7 * r(),
      { fx, fz } = at,
      tx = -fz,
      tz = fx,
      put = (u, v) => [at.x + tx * u - fx * v, at.z + tz * u - fz * v],
      off = (r() - 0.5) * 0.3,
      k = (r() - 0.5) * 0.12, // nobody had a square
      door = put(0, 0.75);
    let o = [
      put(-wide * (0.5 + off), 0),
      put(wide * (0.5 - off), 0),
      put(wide * (0.5 - off) + deep * k, deep),
      put(-wide * (0.5 + off) + deep * k, deep),
    ];
    if (area(o) < 0) o.reverse();
    o = this.#room(o, door);
    if (!o || area(o) < 15 || narrow(o) < 3.1) return null; // later any corner will do
    const F = this.#front(o, fx, fz);
    if (!F || F.long < 2.6) return null;
    const p = this.#plot(o, fx, fz, at.way, min(1, max(0, at.means + 0.4 * (r() - 0.5))), why);
    this.#own(p);
    if (!this.#build(p, why)) {
      this.#sold(p);
      return null;
    }
    return p;
  }
  #plot(out, fx, fz, way, means) {
    out = snap(out);
    const mid = middle(out);
    return {
      id: this.s.next++,
      out,
      ...facing(round(atan2(fz, fx) * 1000)),
      way,
      means: short(means),
      side: this.#r() < 0.5 ? 1 : -1,
      mid,
      R: max(...out.map(p => hypot(p[0] - mid[0], p[1] - mid[1]))),
      since: this.now,
      free: null, // the year it was left without a house, and why
      why: null,
      close: false, // whether there is a little court in it that several homes share
    };
  }
  // The side that looks at the way.
  #front(o, fx, fz) {
    let best = null;
    sides(o).forEach(([x, z], i) => {
      const k = x * fx + z * fz;
      if (k > 0.96 && (!best || k > best.k)) {
        const p = o[i],
          q = o[(i + 1) % o.length];
        best = { i, k, p, q, long: hypot(q[0] - p[0], q[1] - p[1]) };
      }
    });
    return best;
  }
  // The house towards the way, sometimes with a passage beside it into the yard.
  #build(p, why) {
    const r = () => this.#r(),
      { s } = this,
      { fx, fz, out, means } = p,
      face = reach(out, fx, fz),
      tx = -fz * p.side,
      tz = fx * p.side,
      full = reach(out, -fx, -fz) + face,
      wide = reach(out, tx, tz) + reach(out, -tx, -tz),
      deep = full < 9 ? full : min(full, 5.4 + 3.6 * r()),
      room = lerp(9.5, 6.5, smooth(40, 200, s.year));
    let o = out;
    if (full - deep > 0.6) o = clip(o, -fx, -fz, deep - face);
    p.gap = 0;
    if (wide > 6.6 && full - deep > 4 && r() < 0.62) {
      p.gap = short(1.25 + 0.5 * r());
      o = clip(o, tx, tz, reach(out, tx, tz) - p.gap);
    }
    const w = reach(o, tx, tz) + reach(o, -tx, -tz);
    if (w > room * 1.55) o = clip(o, -tx, -tz, reach(o, -tx, -tz) - (w - room * (1.05 + 0.4 * r()))); // the rest is garden
    if (o.length < 3 || area(o) < 14 || narrow(o) < 3) return null;
    p.free = null;
    const h = this.#house(p, o, 'house', why);
    return h;
  }
  #house(p, out, kind, why, must) {
    out = snap(out);
    const r = () => this.#r(),
      { s } = this,
      { means } = p,
      F = this.#front(out, p.fx, p.fz);
    if (!F) return null;
    const late = smooth(110, 260, s.year),
      old = s.houses.some(
        h => h.state === 'ruin' && h.mat === 'stone' && hypot(h.mid[0] - p.mid[0], h.mid[1] - p.mid[1]) < 45,
      ), // stones for the taking
      rank = this.noble(...middle(out)), // where people of rank go by nobody puts up boards
      q =
        r() +
        0.95 * (means - 0.45) +
        0.45 * late +
        (old ? 0.25 : 0) -
        (kind === 'house' ? 0 : 0.35) +
        1.1 * rank,
      dry = this.site.plan.dry, // where there is little wood, houses are of mud with flat roofs, and one sleeps up there
      mat = must === 'stone' || q > 1.2 ? 'stone' : q > (dry ? 0.05 : 0.42) ? 'daub' : 'wood',
      poor = means < 0.3,
      roof = dry
        ? (r(), r() < 0.9 || kind === 'house' ? 'flat' : 'thatch')
        : r() < (s.rule ? 0.1 : 0.78) - 0.3 * means - rank
          ? 'thatch'
          : mat === 'stone' && r() < 0.5
            ? 'slab'
            : poor && r() < 0.45
              ? 'turf'
              : 'shingle',
      mid = middle(out),
      a = area(out);
    const h = {
      id: s.next++,
      plot: p.id,
      kind,
      out,
      fx: p.fx,
      fz: p.fz,
      mid,
      way: p.way,
      since: this.now,
      state: 'stands',
      at: this.now,
      mat,
      foot: mat !== 'wood' || old,
      reused: old,
      roof,
      floors:
        kind === 'house' ? 1 + (r() < 0.08 + late * (0.1 + 1.1 * means)) + (r() < 0.5 * late * means) : 1,
      jetty:
        mat === 'daub' && kind === 'house' && r() < 0.5
          ? short((p.way === 'street' ? 0.45 : 0.25) + 0.3 * r())
          : 0,
      door: F.long < 3.4 ? 0.5 : short(0.28 + 0.44 * r()),
      look: short(r()),
      means: short(means),
      flues: mat === 'stone' || late * means > 0.25,
      size: short(a),
      turn: p.turn ?? 0, // which way it looks, in quarters of a turn from its plot
      over: p.over ?? 0, // on which side its upper floors go over a passage
      top: 0, // how many of its floors were put on later
      on: 0, // of which house it is one more room
      use: 0, // what somebody does there, counted from 1 (infill.js, USES)
      grand: 0, // whether somebody of rank had it built where others lived before
      up: 0, // which of the houses on top of others stands on it (townfill.js, tops), counted from 1
    };
    if (kind === 'court') h.floors = 1 + (r() < 0.3 + 0.7 * means) + (r() < 0.5 * late);
    if (h.over) h.floors = max(2, h.floors);
    else if (a < 24) h.floors = min(h.floors, 2);
    if (kind === 'shed' || kind === 'lean') h.flues = false;
    const l = this.at(p.id); // as it was until now
    s.houses.push(h);
    if (l.length) l.push(h);
    else this.on.of.set(p.id, [h]);
    Object.assign(this.on, { next: s.next, n: s.houses.length });
    this.changed.add(h.id);
    // of every shed that is put up between two houses nobody keeps an account
    if (kind !== 'work' && kind !== 'wing')
      this.note(kind === 'house' ? 'built' : `built ${kind}`, mid, { what: h.id, mat, why: why?.id ?? null });
    return h;
  }
  dwellings() {
    return this.s.houses.reduce((n, h) => n + (h.state === 'stands' && lives(h)), 0);
  }
  plot(h) {
    return this.s.plots.find(p => p.id === h.plot);
  }
  // The way beside a house into its yard, from the yard outwards, or nothing where it is too narrow for somebody with a basket.
  #passage(p, h) {
    const tx = -p.fz * p.side,
      tz = p.fx * p.side,
      wall = reach(h.out, tx, tz),
      front = reach(h.out, p.fx, p.fz),
      l = [];
    for (const v of [-reach(h.out, -p.fx, -p.fz), front]) {
      // how far the plot goes at this depth
      let u = 1e9;
      for (const [x, z, c] of sides(p.out)) {
        const k = x * tx + z * tz;
        if (k > 0.05) u = min(u, (c - v * (x * p.fx + z * p.fz)) / k);
      }
      if (u - wall < 1.05) return null;
      const m = min((u + wall) / 2, wall + 0.8);
      l.push([tx * m + p.fx * v, tz * m + p.fz * v]);
    }
    const [x, z] = l[1],
      e = reach(p.out, p.fx, p.fz) - front + 0.6;
    l.push([x + p.fx * e, z + p.fz * e]);
    return l;
  }
  // Behind the house, reached by the passage: first a shed, then somebody lives there.
  #behind(shed, whose) {
    const r = () => this.#r(),
      { s } = this,
      l = s.plots.filter(
        p =>
          p.gap &&
          !p.free &&
          (!whose || p.id === whose.plot) &&
          !s.houses.some(h => h.plot === p.id && h.kind !== 'house'),
      );
    if (!l.length) return null;
    const p = l[floor(r() * l.length)],
      h = s.houses.find(h => h.plot === p.id);
    if (!h || (!shed && !this.#passage(p, h))) return null;
    const back = reach(h.out, -p.fx, -p.fz),
      full = reach(p.out, -p.fx, -p.fz),
      left = full - back - 2.4;
    if (left < 2.4) return null;
    const deep = min(left, shed ? 2.4 + r() : 3.6 + 2.6 * r());
    let o = clip(p.out, p.fx, p.fz, deep - full);
    if (o.length < 3) return null;
    if (shed) {
      const tx = -p.fz * p.side,
        tz = p.fx * p.side,
        w = reach(o, tx, tz) + reach(o, -tx, -tz);
      if (w > 4.5) o = clip(o, tx, tz, reach(o, tx, tz) - (w - 2.8 - 1.2 * r()));
    }
    if (o.length < 3 || area(o) < (shed ? 5.5 : 14) || narrow(o) < (shed ? 2 : 2.9)) return null;
    return this.#house({ ...p, means: p.means * 0.5 }, o, shed ? 'shed' : 'back');
  }
  // How a close lies in its plot. u goes along the street from the passage, v away from it. A passage as wide as one person beside the first
  // house, a turn, some steps, and the court; two rows of homes with their backs or fronts to it.
  layout(p) {
    const fx = cos(p.to / 1000), // p.fx is rounded, which so far from the middle is ten centimetres
      fz = sin(p.to / 1000),
      tx = -fz * p.side,
      tz = fx * p.side,
      low = -reach(p.out, -tx, -tz),
      wide = reach(p.out, tx, tz) - low,
      face = reach(p.out, fx, fz),
      deep = face + reach(p.out, -fx, -fz),
      at = (u, v) => [tx * (low + u) + fx * (face - v), tz * (low + u) + fz * (face - v)],
      box = (u0, u1, v0, v1) => {
        const o = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
        return area(o) < 0 ? o.reverse() : o;
      },
      pass = 1.6,
      leg = 2.9,
      turn = 1.35,
      front = deep * 0.355,
      back = deep * 0.655,
      left = pass + leg,
      right = wide - max(3.4, wide * 0.27),
      half = (pass + wide) / 2;
    return {
      cells: [
        { out: box(pass, half, 0, front), over: -p.side },
        { out: box(half, wide, 0, front) },
        { out: box(0, wide / 2, back, deep), court: true },
        { out: box(wide / 2, wide, back, deep), court: true },
        { out: box(right, wide, front, back), court: true, turn: -p.side },
        { out: box(0, left, front + turn, back), court: true, turn: p.side },
      ],
      court: box(left, right, front, back),
      ways: [box(0, pass, -0.3, front + turn), box(pass, left, front, front + turn)],
      // from the street to where the court begins
      walk: [at(pass / 2, -0.7), at(pass / 2, front + turn / 2), at(left + 0.5, front + turn / 2)],
      steps: Array.from({ length: 8 }, (_, i) => ({
        at: at(pass + 0.25 + ((i + 0.5) * (leg - 0.25)) / 8, front + turn / 2),
        run: (leg - 0.25) / 8,
        wide: turn,
        high: ((i + 1) * LIFT) / 8,
      })),
      along: [tx, tz],
      from: tx * at(pass + 0.25, 0)[0] + tz * at(pass + 0.25, 0)[1],
      leg: leg - 0.25,
    };
  }
  closes() {
    if (this.known?.of !== this.s.plots.length + 1e4 * this.s.next) {
      const l = this.s.plots.filter(p => p.close).map(p => ({ p, ...this.layout(p) }));
      this.known = { of: this.s.plots.length + 1e4 * this.s.next, l };
    }
    return this.known.l;
  }
  // How far the ground there lies above the street.
  lift(x, z) {
    for (const c of this.closes()) {
      const u = x - c.p.mid[0],
        v = z - c.p.mid[1];
      if (u * u + v * v > c.p.R * c.p.R) continue;
      if (inside(c.court, x, z, -0.01)) return LIFT;
      if (inside(c.ways[1], x, z, -0.01))
        return LIFT * min(1, max(0, (x * c.along[0] + z * c.along[1] - c.from) / c.leg));
    }
    return 0;
  }
  // Yards that lie together are bought up and built full, with one way in for all of them.
  #close() {
    const r = () => this.#r(),
      { s } = this,
      at = this.#place(),
      wide = 12.6 + 2.6 * r(),
      deep = 12.2 + 2.2 * r(),
      { fx, fz } = at,
      put = (u, v) => [at.x - fz * u - fx * v, at.z + fx * u - fz * v];
    if (at.way === 'lane') return null;
    let o = [put(-wide / 2, 0), put(wide / 2, 0), put(wide / 2, deep), put(-wide / 2, deep)];
    if (area(o) < 0) o.reverse();
    const m = middle(o),
      free = this.#clear(o, m);
    if (!free || area(free) < wide * deep - 0.05) return null;
    if (this.site.plan.steep(...m) > 0.09) return null;
    const there = [...this.plots.at(...m, 12)].filter(p => !apart(o, p.out, 0.03)),
      homes = s.houses.filter(h => h.state === 'stands' && there.some(p => p.id === h.plot));
    if (
      there.some(p => p.close || p.against === 'wall') ||
      homes.some(h => h.up) ||
      homes.length > (s.day === null ? 5 : 1)
    )
      return null;
    if (homes.some(h => s.year - h.since < 8)) return null;
    const e = this.note('close', m);
    for (const p of there) {
      for (const h of s.houses.filter(h => h.plot === p.id)) this.#gone(h);
      this.#sold(p);
    }
    const p = this.#plot(o, fx, fz, at.way, at.means);
    p.close = true;
    p.gap = 0;
    this.#own(p);
    this.#fill(p, e);
    return p;
  }
  // Where along its front a home has its door, so that it opens onto the court.
  #onto(p, h) {
    const F = this.#front(h.out, h.fx, h.fz),
      tx = (F.q[0] - F.p[0]) / F.long,
      tz = (F.q[1] - F.p[1]) / F.long,
      l = this.layout(p).court.map(c => ((c[0] - F.p[0]) * tx + (c[1] - F.p[1]) * tz) / F.long),
      a = max(0.1, min(...l) + 0.9 / F.long),
      b = min(0.9, max(...l) - 0.9 / F.long);
    return short(min(max(h.door, a), b));
  }
  // Every home of a close that isn't there, or is only a ruin, is built.
  #fill(p, why) {
    const { s } = this;
    p.free = null;
    for (const { out, court, turn = 0, over = 0 } of this.layout(p).cells) {
      const m = middle(out),
        was = s.houses.find(h => h.plot === p.id && hypot(h.mid[0] - m[0], h.mid[1] - m[1]) < 0.5);
      if (was && (was.state === 'stands' || was.state === 'empty')) continue;
      if (was) this.#gone(was);
      const at = {
        ...p,
        ...facing(p.to + round(turn * QUARTER)),
        turn,
        over,
        means: p.means * (court ? 0.8 : 1),
      };
      const h = this.#house(at, out, court ? 'court' : 'house', why);
      if (court && h && !turn) h.door = this.#onto(p, h);
    }
  }
  // ------------------------------------------------------------------ gaps
  // What stands or lies round there, for whoever looks for a place between: ways, water, great buildings, other people's ground, and the way to every door.
  #round(x, z, r) {
    const l = [...this.free.at(x, z, r)];
    for (const p of this.plots.at(x, z, r + 2)) {
      l.push(p.out);
      for (const h of this.at(p.id)) if (lives(h) || h.kind === 'work') l.push(this.#step(h));
    }
    return l;
  }
  // How one gets to a door from where one would leave the street for it: null if straight on, otherwise first to where the ground before it is kept free.
  about(h, from) {
    const d = this.door(h),
      to = d.via?.[0] ?? [d.x, d.z],
      n = Math.ceil(hypot(to[0] - from[0], to[1] - from[1]) / 0.3),
      l = [...this.plots.at((to[0] + from[0]) / 2, (to[1] + from[1]) / 2, n * 0.15 + 0.5)].flatMap(p => this.at(p.id)); // prettier-ignore
    for (let i = 0; i < n; i++) {
      const x = from[0] + ((to[0] - from[0]) * i) / n,
        z = from[1] + ((to[1] - from[1]) * i) / n;
      if (!l.some(e => e.state !== 'burnt' && e.state !== 'ruin' && inside(e.out, x, z, -0.2))) continue;
      const w = this.#way(...to);
      return [w.x, w.z];
    }
    return null;
  }
  // The ground before a door, as far as the nearest way.
  #step(h) {
    const has = (this.steps ??= new Map()).get(h.id);
    if (has?.door === h.door && has.kind === h.kind) return has;
    const d = this.door(h),
      [x, z] = d.via?.[0] ?? [d.x, d.z],
      w = this.#way(x, z),
      o = ringed(strip([x, z], w.d > w.line.half ? [w.x, w.z] : [x + h.fx * 0.4, z + h.fz * 0.4], 0.55, 0.6));
    if (area(o) < 0) ringed(o.reverse());
    this.steps.set(h.id, Object.assign(o, { door: h.door, kind: h.kind }));
    return o;
  }
  // Between the houses nothing stays empty. Somebody looks at so many spots, and where there is room puts up something of wood that fits, whatever shape that has:
  // with a door of its own where it lies on a way, otherwise as one more room of the house it leans on. old: from how many years back.
  #pack(...a) {
    for (const _ of this.#packs(...a));
  }
  *#packs(tries, old = 0, all = false) {
    const { s, site } = this,
      { fill, plan } = site,
      r = () => this.#r('gaps');
    if (this.spots?.of !== plan) {
      this.spots = [];
      this.spots.of = plan;
      const R = site.most ?? 340;
      for (let x = -R; x < R; x += 1.5) {
        for (let z = -R; z < R; z += 1.5) {
          const v = fill.what[squareOf(x, z)];
          if ((v && v < 100) || !plan.inside(x, z, 2) || plan.steep(x, z) > 0.6) continue;
          this.spots.push([x, z]);
        }
        yield;
      }
    }
    const near = (x, z, q) => this.#round(x, z, q);
    // where every square metre belongs to somebody is quickly seen
    const N = 800,
      full = all && new Uint8Array(N * N),
      cell = (x, z) => floor(x + N / 2) * N + floor(z + N / 2);
    if (all)
      for (const { out: o, mid, R } of s.plots) {
        const S = sides(o);
        for (let x = floor(mid[0] - R) + 0.5; x < mid[0] + R; x++)
          for (let z = floor(mid[1] - R) + 0.5; z < mid[1] + R; z++)
            if (S.every(([a, b, c]) => a * x + b * z < c)) full[cell(x, z)] = 1;
      }
    for (tries = floor(tries) + (r() < tries % 1); tries > 0; tries--) {
      if (tries % 60 === 0) yield;
      const at = this.spots[all ? (tries * 7919) % this.spots.length : floor(r() * this.spots.length)];
      if (all && [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([a, b]) => full[cell(at[0] + a, at[1] + b)])) continue; // prettier-ignore
      const x = at[0] + 1.5 * (r() - 0.5),
        z = at[1] + 1.5 * (r() - 0.5),
        wide = 4.5 + 6.5 * r(),
        u = r(),
        v = r();
      if (this.#taken(x, z)) continue;
      let by = null,
        d = 1e9;
      for (const p of this.plots.at(x, z, 9)) {
        const e = hypot(p.mid[0] - x, p.mid[1] - z) - p.R;
        if (e < d) ((d = e), (by = p));
      }
      const o = odd([x, z], by ? atan2(by.fx, by.fz) : u * 3, near, {
        wide: all ? wide + 2 : wide,
        least: all ? 24 : 5,
        thin: all ? 4 : 1.75,
      });
      if (o) this.#wedge(o, u, short(s.year - old * v));
    }
  }
  #taken(x, z) {
    for (const p of this.plots.at(x, z, 0.1)) if (inside(p.out, x, z, -0.2)) return true;
    return false;
  }
  // What lies on that spot: a way, or somebody's house.
  #on(x, z) {
    for (const o of this.free.at(x, z, 0.2)) if (o.way && inside(o, x, z, -0.05)) return 'way';
    for (const p of this.plots.at(x, z, 0.2))
      for (const h of this.at(p.id)) if (inside(h.out, x, z, -0.05)) return h;
    return null;
  }
  // The house a piece of ground leans on most, or null: of those that are lived in, and never one that is itself only a room of another.
  #host(o, but) {
    const by = new Map();
    for (const b of bounds(o, (x, z) => this.#on(x, z))) {
      // behind a room of somebody's house is one more room of the same house
      const on = b.on?.kind === 'wing' ? this.s.houses.find(h => h.id === b.on.on) : b.on;
      if (on?.id && on !== but && ['house', 'back', 'court', 'work'].includes(on.kind) && on.state === 'stands' && !on.up) by.set(on, (by.get(on) ?? 0) + b.long); // prettier-ignore
    }
    let best = null;
    for (const [h, l] of by) if (l > 1.2 && l > (by.get(best) ?? 0)) best = h;
    return best;
  }
  // How far it is from there to the wall of the city.
  #edge([x, z]) {
    return min(...this.wall.map(({ p, q }) => beside([p, q], x, z)[0]));
  }
  #facing(l, m) {
    const w = this.#way(...m),
      n = Math.ceil(w.d / 0.4);
    if (w.d > 22) return null;
    for (let i = 0; i < n; i++)
      if (this.#taken(m[0] + ((w.x - m[0]) * i) / n, m[1] + ((w.z - m[1]) * i) / n)) return null;
    const by = b => (b.nx * (w.x - m[0]) + b.nz * (w.z - m[1])) / w.d;
    return l.filter(b => by(b) > 0.3).reduce((a, b) => (a && by(a) >= by(b) ? a : b), null);
  }
  #wedge(o, u, since) {
    o = snap(o);
    if (area(o) < 5 || narrow(o) < 1.7) return null;
    const all = bounds(o, (x, z) => this.#on(x, z)).filter(b => b.long > 1.5),
      ways = all.filter(b => b.on === 'way');
    let front = ways.reduce((a, b) => (a && a.long >= b.long ? a : b), null);
    const host = front ? null : this.#host(o);
    // out in the open, as on the bank of a river: with its face to the nearest way, and a path of its own as far as that
    if (!front && !host) front = this.#facing(all.filter(b => !b.on), middle(o)); // prettier-ignore
    if (!front && !host) return null;
    const m = middle(o),
      to = front ?? { nx: host.fx, nz: host.fz },
      way = this.#way(...m).line.way,
      p = this.#plot(o, to.nx, to.nz, way, min(1, this.dear(...m, way)));
    p.against = 'gap';
    p.since = since;
    this.#own(p);
    const h = this.#house(p, p.out, front ? 'work' : 'wing', null, 'wood');
    if (!h) return (this.#sold(p), null);
    h.since = h.at = since;
    h.use =
      1 + useOf({ size: h.size, long: front?.long ?? 0, way, dear: p.means, wall: this.#edge(m) < 9, u });
    if (!front) h.on = host.id;
    return h;
  }
  // Boards do not stay boards where the ground is worth something. The neighbour breaks through the wall and has a room more, in the same walls and under the same
  // roof as the rest of the house; or it is built anew, of better stuff, and higher. And who has a yard that nobody lives on sells it.
  #thrive(dt) {
    const { s } = this,
      r = () => this.#r('gaps'),
      of = new Map(s.houses.map(h => [h.id, h]));
    for (const h of [...s.houses]) {
      if (h.state !== 'stands') continue;
      if (h.kind === 'wing' && of.get(h.on)?.state !== 'stands') {
        // the house it belonged to is gone
        const host = this.#host(h.out, h),
          p = this.plot(h);
        if (host) ((h.on = host.id), this.#like(h, host));
        else {
          this.#gone(h);
          if (p) this.#sold(p);
        }
        continue;
      }
      if (h.kind !== 'work' && h.kind !== 'wing') continue;
      const age = s.year - h.at,
        dear = max(this.dear(...h.mid, h.way), 2.2 * this.noble(...h.mid));
      if (age < 8 || h.mat !== 'wood' || r() > 1 - Math.exp(-(0.012 + 0.07 * dear) * dt)) continue;
      const host = h.kind === 'wing' ? of.get(h.on) : r() < 0.3 ? this.#host(h.out, h) : null;
      if (host) {
        const e = this.note('knocked through', h.mid, { what: h.id, to: host.id });
        h.kind = 'wing';
        h.on = host.id;
        h.at = h.since = this.now;
        this.#like(h, host);
        e.mat = h.mat;
      } else {
        h.mat = r() < 0.15 + 0.5 * dear ? 'stone' : 'daub';
        h.floors = h.size > 9 && r() < 0.35 + dear ? (h.size > 16 && r() < dear ? 3 : 2) : 1;
        h.roof = s.rule || r() < 0.5 ? (h.mat === 'stone' && r() < 0.4 ? 'slab' : 'shingle') : 'thatch';
        if (this.site.plan.dry) h.roof = 'flat';
        h.jetty = h.mat === 'daub' && h.floors > 1 && r() < 0.5 ? short(0.2 + 0.3 * r()) : 0;
        h.since = h.at = this.now;
        this.note('built better', h.mid, { what: h.id, mat: h.mat });
      }
      this.changed.add(h.id);
    }
    for (const p of [...s.plots]) {
      // where a house burnt or fell and nobody came back for it, anybody may build
      if (p.free !== null && !p.close && s.year - p.free > 3 && !this.at(p.id).length && r() < 0.3 * dt) {
        this.#sold(p);
        continue;
      }
      if (p.close || p.against || p.free !== null || r() > 1 - Math.exp(-0.15 * dt)) continue;
      const l = this.at(p.id);
      if (l.length !== 1 || l[0].kind !== 'house' || area(p.out) - l[0].size < 2) continue;
      this.plots.del(p);
      p.out = l[0].out.map(q => [...q]);
      p.gap = 0;
      p.mid = middle(p.out);
      p.R = max(...p.out.map(q => hypot(q[0] - p.mid[0], q[1] - p.mid[1])));
      this.plots.add(p);
    }
  }
  // The workshop or shed beside it becomes a part of a house: the wall between them goes.
  #take(host) {
    for (const { on } of bounds(host.out, (x, z) => this.#on(x, z)))
      if (on?.kind === 'work' && on.state === 'stands') {
        Object.assign(on, { kind: 'wing', on: host.id, since: this.now, at: this.now });
        this.#like(on, host);
        return this.note('knocked through', on.mid, { what: on.id, to: host.id });
      }
    return null;
  }
  // A room more of that house: the same walls and roof, and as high as its own ground carries.
  #like(h, { mat, roof, floors, foot, reused, look, means, jetty }) {
    Object.assign(h, { mat, roof, foot, reused, look, means, floors: min(floors, h.size > 14 ? 3 : h.size > 8 ? 2 : 1), jetty: jetty && 0, top: 0, faced: 0 }); // prettier-ignore
    this.changed.add(h.id);
  }
  // Whoever needs a home and finds none moves in where somebody only worked. Where there is room for a stair along the front they live over the shop, and
  // whoever was there before keeps the ground floor.
  #lodge() {
    const r = () => this.#r('gaps'),
      l = this.s.houses.filter(h => h.kind === 'work' && h.state === 'stands' && h.size > 13);
    if (!l.length) return null;
    const h = l[floor(r() * l.length)],
      p = this.plot(h),
      F = this.#front(h.out, h.fx, h.fz);
    if (!p || !F || F.long < 2.2) return null;
    h.since = h.at = this.now;
    if (h.mat === 'wood' && r() < 0.6) h.mat = 'daub';
    if (F.long > 4.1 && r() < 0.75) {
      const o = clip(h.out, h.fx, h.fz, reach(h.out, h.fx, h.fz) - 0.97);
      if (o.length > 2 && area(o) > 11 && narrow(o) > 2.3 && this.#front(o, h.fx, h.fz)?.long > 4) {
        const was = { out: h.out, mid: h.mid, size: h.size, kind: h.kind, floors: h.floors, door: h.door, jetty: h.jetty }; // prettier-ignore
        Object.assign(h, { out: snap(o), kind: 'loft', floors: max(2, h.floors), jetty: 0 });
        h.mid = middle(h.out);
        h.size = short(area(h.out));
        const t = this.flight(h),
          G = this.#front(h.out, h.fx, h.fz);
        if (t) {
          h.door = short(((t.head[0] - G.p[0]) * (G.q[0] - G.p[0]) + (t.head[1] - G.p[1]) * (G.q[1] - G.p[1])) / G.long ** 2); // prettier-ignore
          this.changed.add(h.id);
          this.note('built loft', h.mid, { what: h.id });
          return h;
        }
        Object.assign(h, was);
      }
    }
    h.kind = 'house';
    this.changed.add(h.id);
    this.note('lived in again', h.mid, { what: h.id });
    return h;
  }
  // The stair along the front of a house whose door is up there: { x, z: its foot, yaw, long, wide, head: where it ends }, all on ground of its own.
  flight(h) {
    const F = this.#front(h.out, h.fx, h.fz),
      side = this.plot(h)?.side ?? 1,
      long = min(3.8, F.long - 0.1),
      [a, b] = side > 0 ? [F.p, F.q] : [F.q, F.p],
      x = (b[0] - a[0]) / F.long,
      z = (b[1] - a[1]) / F.long,
      at = u => [a[0] + x * u + h.fx * 0.5, a[1] + z * u + h.fz * 0.5],
      from = 0.05 + (F.long - 0.1 - long) * h.look;
    if (long < 3.6) return null;
    const [X, Z] = at(from);
    return { x: X, z: Z, yaw: atan2(x, z), long, wide: 0.85, head: at(from + long - 0.45) };
  }
  // Half a garden is sold to somebody who builds on it.
  #divide() {
    const r = () => this.#r(),
      { s } = this,
      l = [];
    const of = new Map(s.houses.filter(h => h.kind === 'house').map(h => [h.plot, h]));
    for (const p of s.plots) {
      const h = !p.free && of.get(p.id);
      if (!h || p.close) continue;
      for (const e of [-1, 1]) {
        const tx = -p.fz * e,
          tz = p.fx * e,
          spare = reach(p.out, tx, tz) - reach(h.out, tx, tz);
        if (spare > 4.4) l.push([p, h, tx, tz, spare]);
      }
    }
    if (!l.length) return null;
    const [p, h, tx, tz] = l[floor(r() * l.length)],
      c =
        reach(h.out, tx, tz) +
        (p.gap && tx * -p.fz * p.side + tz * p.fx * p.side > 0 ? p.gap : r() < 0.5 ? 0.02 : 1.3),
      a = clip(p.out, -tx, -tz, -c),
      b = clip(p.out, tx, tz, c);
    if (a.length < 3 || b.length < 3 || area(a) < 24 || narrow(a) < 3.6) return null;
    if (s.houses.some(q => q.plot === p.id && q !== h && !apart(q.out, a))) return null;
    const n = this.#plot(a, p.fx, p.fz, p.way, min(1, max(0, p.means + 0.4 * (r() - 0.6))));
    if (!this.#front(a, p.fx, p.fz) || !this.#build(n)) return null;
    this.#own(n);
    this.plots.del(p);
    p.out = snap(b);
    p.mid = middle(p.out);
    p.R = max(...p.out.map(q => hypot(q[0] - p.mid[0], q[1] - p.mid[1])));
    this.plots.add(p);
    this.note('divided', n.mid, { what: n.id });
    return n;
  }
  // Against the city wall.
  #lean() {
    const r = () => this.#r(),
      e = this.wall[floor(r() * this.wall.length)],
      t = r(),
      w = 3 + 4.5 * r(),
      d = 2.6 + 2.2 * r(),
      { nx, nz } = e,
      x = lerp(e.p[0], e.q[0], t) - nx * (EDGE + 0.03),
      z = lerp(e.p[1], e.q[1], t) - nz * (EDGE + 0.03),
      put = (u, v) => [x - nz * u - nx * v, z + nx * u - nz * v],
      fx = -nx,
      fz = -nz;
    if (this.site.plan.steep(x, z) > 0.45) return null;
    let o = [put(-w / 2, 0), put(w / 2, 0), put(w / 2, d), put(-w / 2, d)];
    if (area(o) < 0) o.reverse();
    if (!(o = this.#room(o, put(0, d - 0.7))) || area(o) < 6 || narrow(o) < 1.9) return null;
    const p = this.#plot(o, fx, fz, 'street', 0.05);
    p.against = 'wall';
    this.#own(p);
    const h = this.#house(p, o, 'lean');
    if (!h) this.#sold(p);
    else h.floors = 1;
    return h;
  }
  // ------------------------------------------------------------------ what goes
  // Ground that was given to somebody else after this was saved: whoever built there has moved.
  #cede() {
    for (const p of [...this.s.plots])
      if ([...this.free.at(...p.mid, p.R)].some(o => !apart(p.out, o, 0.25))) {
        for (const h of this.s.houses.filter(h => h.plot === p.id)) this.#gone(h);
        this.#sold(p);
      }
  }
  #gone(h) {
    const { s } = this;
    const l = this.at(h.plot);
    s.houses.splice(s.houses.indexOf(h), 1);
    l.splice(l.indexOf(h), 1);
    this.on.n--;
    this.steps?.delete(h.id);
    this.changed.add(h.id);
  }
  #state(h, state, why) {
    h.state = state;
    h.at = this.now;
    h.why = why?.id ?? null;
    this.changed.add(h.id);
  }
  // Fire goes from roof to roof, straw first. Everything it takes is gone but the stones.
  burn(h, by = 'a hearth', limit = 40) {
    const { s } = this,
      e = this.note('fire', h.mid, { what: h.id, by }),
      todo = [h],
      hit = new Set([h]),
      wind = this.#r('fire') < 0.22 ? 1.5 : 0.75; // most are put out; a dry wind takes a whole row
    while (todo.length && hit.size < limit) {
      const f = todo.shift();
      for (const n of s.houses)
        if (
          !hit.has(n) &&
          n.state === 'stands' &&
          hypot(n.mid[0] - f.mid[0], n.mid[1] - f.mid[1]) < 22 &&
          !apart(n.out, f.out, wind > 1 ? -6.4 : -3) &&
          this.#r('fire') < wind * CATCH[n.roof] * (n.mat === 'stone' ? 0.6 : 1)
        ) {
          hit.add(n);
          todo.push(n);
        }
    }
    for (const n of hit) {
      this.#state(n, 'burnt', e);
      const p = this.plot(n);
      if (p && n.kind !== 'shed') {
        p.free ??= this.now;
        p.why = e.id;
      }
    }
    e.n = hit.size;
    if (hit.size > 11 && !s.rule) {
      s.rule = true;
      this.note('rule', h.mid, { why: e.id });
    } // no more straw on roofs inside the wall
    return e;
  }
  // Something new where nobody has built since: on the old lines, or on new ones.
  #again() {
    const { s } = this,
      r = () => this.#r(),
      l = s.plots.filter(p => p.free !== null && s.year - p.free > 1.5);
    if (!l.length) return null;
    const p = l[floor(r() * l.length)],
      why = { id: p.why };
    if (p.close) return (this.#fill(p, why), p);
    for (const h of s.houses.filter(h => h.plot === p.id)) this.#gone(h);
    if (p.against || r() < 0.65) {
      if (p.against) {
        this.#sold(p);
        return p.against === 'wall' ? this.#lean() : null; // a gap is anybody's again
      }
      if (this.#build(p, why)) return p;
    }
    // the old lines are forgotten: whoever comes first takes what they need
    this.#sold(p);
    const F = this.#front(p.out, p.fx, p.fz),
      u = 0.3 + 0.4 * r(),
      at = F && [lerp(F.p[0], F.q[0], u), lerp(F.p[1], F.q[1], u)];
    return at && this.#settle({ x: at[0], z: at[1], fx: p.fx, fz: p.fz, way: p.way, means: p.means }, why);
  }
  // Whoever rules a rich city wants to see something better from the window than sheds. Now and then a few houses near the seat, or on the way there, are bought or simply
  // taken and pulled down, and one great house of stone stands in their place. Where it has burnt lately nobody has to be asked, so that comes first; then
  // whatever is poorest. (Its dice are its own.) pay: who hands over the money in the game itself (n) => whether there was enough; before that nobody counts.
  #splendid(dt) {
    const { s, rich } = this;
    if (rich < 0.5 || hash(floor(s.year * 26), floor(this.seed * 7) % 65521, 968) > 0.14 * rich * dt)
      return null;
    if (s.houses.reduce((n, h) => n + (h.grand > 0), 0) >= 3 + 14 * (rich - 0.4)) return null;
    const l = [];
    for (const h of s.houses) {
      if (h.grand || h.up || h.on) continue;
      const near = this.noble(...h.mid);
      if (near > 0.3) l.push([1.5 * near + (h.state === 'burnt' ? 1 : h.state === 'stands' ? 0 : 0.4) + 0.7 * (1 - h.means) + 0.5 * hash(h.id, floor(s.year), 969), h]); // prettier-ignore
    }
    l.sort((a, b) => b[0] - a[0]);
    for (const [, h] of l.slice(0, 30)) {
      const n = this.#cleared(h);
      if (n) return n;
    }
    return null;
  }
  #cleared(h) {
    const { s } = this,
      F = this.#front(h.out, h.fx, h.fz);
    if (!F) return null;
    // as large as the ways round it leave room for, with its face where the old one had its own
    const q = i => hash(h.id, i, 970),
      m = [lerp(F.p[0], F.q[0], 0.5) - h.fx * 0.8, lerp(F.p[1], F.q[1], 0.5) - h.fz * 0.8],
      deep = 10 + 4 * q(1),
      o = this.#clear(turned({ x: m[0] - h.fx * (deep / 2 - 1.2), z: m[1] - h.fz * (deep / 2 - 1.2), yaw: atan2(h.fx, h.fz), wide: 12 + 6 * q(2), deep }), m); // prettier-ignore
    if (!o || area(o) < 80 || narrow(o) < 7) return null;
    const mid = middle(o);
    if (this.noble(...mid) < 0.12) return null; // the new one is deeper, and would mostly stand where nobody of rank would live
    const R = max(...o.map(p => hypot(p[0] - mid[0], p[1] - mid[1]))),
      had = [...this.plots.at(...mid, R)].filter(p => !apart(p.out, o, -0.02)),
      homes = had.flatMap(p => this.at(p.id));
    if (had.some(p => p.close) || homes.some(h => h.grand || h.up)) return null;
    if (s.day !== null && this.pay && !this.pay(round(area(o) / 4))) return null;
    const fire = homes.find(h => h.state === 'burnt')?.why ?? null,
      e = this.note('cleared', mid, { what: h.id, n: homes.length, why: fire });
    for (const h of [...homes]) this.#gone(h);
    for (const p of had) this.#sold(p);
    // a room without its house is nobody's
    const gone = new Set(homes.map(h => h.id));
    for (const w of s.houses.filter(w => w.on && gone.has(w.on))) {
      Object.assign(w, { kind: 'work', on: 0, at: this.now });
      this.changed.add(w.id);
    }
    const p = this.#plot(o, h.fx, h.fz, h.way, 1);
    this.#own(p);
    p.gap = 0;
    const n = this.#house(p, p.out, 'house', e, 'stone');
    if (!n) return (this.#sold(p), null);
    Object.assign(n, { grand: 1, floors: 3, jetty: 0, over: 0, foot: true, flues: true, door: 0.5, faced: floor(s.year), roof: this.site.plan.dry ? 'flat' : 'slab' }); // prettier-ignore
    e.to = n.id;
    return n;
  }
  // ------------------------------------------------------------------ time
  // How many households would live here if there were room.
  #want() {
    const y = this.s.year,
      n = this.s.most + 14 * smooth(AGE - 20, AGE + 100, y);
    return n * (1 - 0.3 * smooth(SICK - 1, SICK + 1, y) * (1 - smooth(SICK + 8, SICK + 62, y)));
  }
  #tick(dt) {
    const { s } = this,
      r = () => this.#r(),
      chance = rate => r() < 1 - Math.exp(-rate * dt),
      was = s.year;
    s.year += dt;
    const want = this.#want(),
      have = this.dwellings();
    if (was < SICK && s.year >= SICK) {
      const e = this.note('sickness', middle(this.site.plan.line));
      for (const h of s.houses)
        if (h.state === 'stands' && lives(h) && r() < 0.36) this.#state(h, 'empty', e);
    }
    // people come, or grow up and need a house
    let n = max(0, want - have) * 0.3 * dt + (s.day === null ? 0 : 0.5 * dt);
    n = floor(n) + (r() < n % 1);
    for (let i = 0, room = true; i < n && room; i++) {
      room = false; // whoever finds none has looked everywhere, and nobody else tries this year
      for (let k = 0; k < 24 && !room; k++) {
        const q = r();
        room = !!(
          (q < 0.3 && this.#reuse()) ||
          (q < 0.45 && this.#again()) ||
          (q < 0.72
            ? this.#lodge() || this.#settle()
            : q < 0.88
              ? this.#divide()
              : s.year > 130 && this.#behind(false))
        );
      }
    }
    this.#splendid(dt);
    if (chance(0.9)) for (let i = 0; i < 4; i++) this.#lean();
    this.#pack(90 * dt);
    this.#thrive(dt);
    if (s.year > 60 && chance(0.7)) this.#behind(true);
    if (s.year > 130 && chance(0.2) && s.plots.filter(p => p.close).length < 9)
      for (let k = 0; k < 80 && !this.#close(); k++);
    for (const h of [...s.houses]) {
      const age = s.year - h.at;
      if (h.state === 'empty' && age > 9 && chance(0.12)) this.#state(h, 'ruin', { id: h.why });
      else if (
        (h.state === 'ruin' || h.state === 'burnt') &&
        age > (h.mat === 'stone' ? 14 : 5) &&
        chance(0.1)
      ) {
        // cleared, and what was any use has been carried off
        const p = this.plot(h);
        if (p && h.kind !== 'shed') {
          p.free ??= this.now;
          p.why = h.why;
        }
        if (h.mat === 'stone') this.note('stones carried off', h.mid, { what: h.id });
        this.#gone(h);
      } else if (h.state === 'stands') {
        const worn = s.year - h.since > LIFE[h.mat] * (0.7 + 0.7 * h.look);
        if (worn && chance(h.up ? 0.02 : 0.12)) this.#worn(h);
        else if (
          h.kind === 'house' &&
          h.floors < 4 &&
          !h.up &&
          !h.grand &&
          h.size > 20 &&
          this.#dearer(h) &&
          chance(0.0022 * (0.3 + 2 * h.means) * (h.mat === 'stone' ? 5 : 1.5) * smooth(120, 240, s.year))
        )
          this.#higher(h);
        else if (this.#proud(h, dt)) {
          h.faced = floor(s.year);
          this.changed.add(h.id);
          this.note('a new front', h.mid, { what: h.id });
        }
      }
    }
    const straw = s.houses.reduce((n, h) => n + (h.state === 'stands' && h.roof === 'thatch'), 0);
    if (chance(0.02 + 0.0006 * straw)) {
      const l = s.houses.filter(h => h.state === 'stands');
      if (l.length > 8) this.burn(l[floor(r() * l.length)]);
    }
  }
  // Whether the ground is worth another floor.
  #dearer(h) {
    const v = this.dear(h.mid[0], h.mid[1], h.way);
    return v > 0.3 && h.floors < (v > 0.6 ? 4 : 3);
  }
  // Whoever has money and lives where people go by puts a front of stone before an old house, as those build who rule. Most do it when a family is new: then it
  // is worth something to look like them. (Its dice are its own, so that nothing else in the city goes differently for it.)
  #proud(h, dt) {
    const { s } = this;
    if (h.kind !== 'house' || h.faced || h.means < 0.45 || h.way === 'alley' || s.year - h.since < 25) return false; // prettier-ignore
    const now = ageAt(this.folk, s.year),
      keen = now.hides * (s.year - now.from < 40 ? 3 : 1) * (h.way === 'street' ? 1.4 : 0.8);
    return (
      hash(h.id, floor(s.year * 20), 966) < 0.012 * h.means * keen * (h.mat === 'stone' ? 0.8 : 2.4) * dt
    );
  }
  // Up, where there is no room beside. On an old house it is never what the house is made of, but boards, and in a hurry.
  #higher(h) {
    h.floors++;
    if (h.mat === 'stone' || this.s.year - h.since > 12) {
      h.top = (h.top ?? 0) + 1;
      if (h.roof === 'slab' || (h.roof === 'thatch' && this.s.rule)) h.roof = 'shingle';
    }
    h.raised = this.s.year;
    this.changed.add(h.id);
    this.note('a floor more', h.mid, { what: h.id });
  }
  // Somebody moves into a house that was left.
  #reuse() {
    const l = this.s.houses.filter(h => h.state === 'empty');
    if (!l.length) return null;
    const h = l[floor(this.#r() * l.length)];
    this.#state(h, 'stands');
    this.note('lived in again', h.mid, { what: h.id });
    return h;
  }
  // Too old to mend. Most are taken down and built again on the same ground, in the way things are built now.
  #worn(h) {
    const p = this.plot(h),
      e = this.note('worn out', h.mid, { what: h.id });
    this.#gone(h);
    if (!p) return;
    if (p.close) return this.#fill(p, e);
    if (h.kind !== 'house') {
      if (p.against) this.#sold(p);
      return;
    }
    const back = this.s.houses.filter(q => q.plot === p.id);
    p.means = short(min(1, max(0, p.means + 0.3 * (this.#r() - 0.4))));
    if (back.length) {
      // as deep as it was: somebody lives behind
      const n = this.#house(p, h.out, 'house', e);
      if (n) return;
    }
    if (!back.length && this.#build(p, e)) return;
    p.free = this.now;
    p.why = e.id;
  }
  // The past, up to the first day of play. each(year) is told of every year.
  grow(to, each) {
    for (const _ of this.growing(to, each));
    return this;
  }
  // The same a few milliseconds at a time.
  *growing(to = AGE, each) {
    if (!this.s.plots.length && this.s.day === null) yield* this.#first();
    for (yield* this.#join(); this.s.year < to; yield* this.#join()) {
      this.#tick(1);
      each?.(this.s.year);
      yield;
    }
    // by now somebody has looked at every place where a house has room: what is left are corners for a bench or a wood pile, and what stands empty for long in a full city is only where it burnt lately
    // (once: a city in the game is grown ten years at a time)
    if (this.s.year >= AGE && !this.looked) yield* this.#packs((this.looked = this.spots.length), 9, true);
  }
  // What the lives of those in a house do to it. who: { name, rich 0..1, heads, trade, left } as whoever knows about them says; all may be missing.
  #lived(h, who, dt) {
    const chance = rate => this.#r('lives') < 1 - Math.exp(-rate * dt),
      say = (e, why) => Object.assign(e, { by: who.name, because: why }),
      last = () => this.log.at(-1);
    if (who.left) {
      if (chance(2)) {
        this.#state(h, 'empty', say(this.note('left', h.mid, { what: h.id }), who.left));
        return;
      }
    }
    if (h.kind !== 'house') return;
    if (who.heads > 5 && chance(0.5)) {
      // no room any more: up if it can be, otherwise into the yard
      if (h.floors < 3 && !h.up && !h.grand && h.size > 20 && (who.rich ?? 0.3) > 0.2) {
        this.#higher(h);
        say(last(), 'too many for the house');
      } else if (this.#behind(false, h) || this.#take(h)) say(last(), 'too many for the house');
    }
    if (who.trade && chance(0.35) && this.#behind(true, h)) say(last(), 'work');
    if (who.rich > 0.7 && h.mat !== 'stone' && this.s.year - h.since > 4 && chance(0.25)) {
      const p = this.plot(h);
      if (p) p.means = max(p.means, short(who.rich));
      this.#worn(h);
      say(last(), 'money');
    }
  }
  // The days since. Gives back whether anything looks different. owner(id of a house) says who lives there, if anybody knows.
  advance(day, owner) {
    const { s } = this;
    day = floor(day);
    if (s.day === null) {
      s.day = day;
      s.began = this.now; // whatever is older than this was there on the first day
    }
    let n = 0;
    while (s.day < day && n++ < YEAR * 40) {
      s.day++;
      const before = new Map(s.houses.map(h => [h.id, this.stage(h)]));
      this.#tick(HASTE / YEAR);
      if (owner)
        for (const h of [...s.houses]) {
          const who = h.state === 'stands' && lives(h) && this.stage(h) === 2 && owner(h.id);
          if (who) this.#lived(h, who, HASTE / YEAR);
        }
      for (const h of s.houses)
        if (before.has(h.id) && before.get(h.id) !== this.stage(h)) this.changed.add(h.id);
    }
    s.day = max(s.day, day);
    return this.changed.size > 0;
  }
  // How far a house has got: 0 posts and beams, 1 walls, 2 finished. Those of the past are all finished.
  stage(h) {
    const { began } = this.s;
    if (began === undefined || h.since <= began) return 2;
    const days = ((this.now - h.since) * YEAR) / HASTE,
      long = h.kind === 'house' ? 5 + 2 * h.floors : 2;
    return days < long ? 0 : days < long * 2 ? 1 : 2;
  }
  // The houses on a plot.
  at(id) {
    if (!this.on || this.on.n !== this.s.houses.length) {
      this.on = { next: this.s.next, n: this.s.houses.length, of: new Map() };
      for (const h of this.s.houses) this.on.of.get(h.plot)?.push(h) ?? this.on.of.set(h.plot, [h]);
    }
    return this.on.of.get(id) ?? [];
  }
  // What is round a building: for each side how many metres of air there are before it, whose it is that ends them, and how tall that is.
  near(h) {
    const l = [...this.plots.at(...h.mid, 20)]
        .flatMap(p => this.at(p.id))
        .filter(n => n !== h && n.state !== 'burnt' && n.state !== 'ruin'),
      walls = l.map(n => [n, sides(n.out)]);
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
          if (a < b && a < first) {
            first = max(0, a);
            who = n;
          }
        }
        if (first < 0.35) shared++;
        if (first < e.free) {
          e.free = first;
          e.other = who.id;
          e.high = who.floors * 2.4 + (who.up ? 2.4 : 0);
        }
      }
      if (h.kind === 'lean' && nx * h.fx + nz * h.fz < -0.9) return { free: 0, other: -1, high: 9 }; // the city wall
      if (shared && shared < 5) e.high = 0; // only partly hidden: it keeps a wall of its own
      return e;
    });
  }
  // ------------------------------------------------------------------ for whoever lives there
  // The threshold of a house, and the way to it from the nearest way: { i, x, z, by, via, way }. Everything in metres from the middle of the city.
  // by: a place beside the door to stand and work; via: the corners there are on the way in from the nearest way.
  door(h) {
    const F = this.#front(h.out, h.fx, h.fz),
      p = [lerp(F.p[0], F.q[0], h.door), lerp(F.p[1], F.q[1], h.door)],
      x = p[0] + h.fx * 0.8,
      z = p[1] + h.fz * 0.8,
      l =
        min(h.kind === 'court' ? 0.8 : 1.9, F.long * (h.door > 0.5 ? h.door : 1 - h.door)) *
        (h.door > 0.5 ? -1 : 1),
      ux = (F.q[0] - F.p[0]) / F.long,
      uz = (F.q[1] - F.p[1]) / F.long,
      d = {
        i: 1000 + h.id,
        x,
        z,
        yaw: atan2(h.fx, h.fz),
        by: [x + ux * l, z + uz * l],
        way: h.way,
        means: h.means,
        size: h.size,
      },
      via = [];
    if (h.kind === 'back') {
      // out through the passage
      const p = this.plot(h),
        l = this.#passage(p, this.s.houses.find(e => e.plot === p.id && e.kind === 'house') ?? h);
      if (l) {
        const [ix, iz] = l[0],
          v = x * h.fx + z * h.fz - (ix * h.fx + iz * h.fz);
        via.push(l[2], [ix + h.fx * v, iz + h.fz * v]);
      }
    }
    if (h.kind === 'court') via.push(...this.layout(this.plot(h)).walk);
    if (via.length) d.via = via;
    if (h.kind === 'loft') d.flight = this.flight(h);
    return d;
  }
  // The home on top of a house, if there is one, and how one gets up: by a stair (its own or the neighbour's), or by a ladder from below, and then it
  // is the same family's. { how, x, z (the foot), head: where the stair ends, yaw, of: the house that has the stair }
  top(h) {
    const { tops } = this.site.fill,
      t = h.up && h.state === 'stands' ? tops[h.up - 1] : null;
    if (!t) return null;
    if (t.how === 'hole' || (t.how === 'stair' && !this.#bars(t))) return { ...t, of: h };
    const s = t.how === 'landing' && this.s.houses.find(q => q.up === t.from + 1 && q.state === 'stands');
    return s && !this.#bars(tops[t.from])
      ? { ...tops[t.from], how: 'landing', of: s }
      : { how: 'hole', x: h.mid[0], z: h.mid[1], of: h };
  }
  // Whether that stair would stand before somebody's door: then nobody puts it there, and they go up from inside. Under its upper end one walks through.
  // Nor one that leaves no room to pass in an alley.
  #bars(t) {
    if (!this.tight.has(t))
      this.tight.set(
        t,
        [0.1, 0.3, 0.5, 0.7, 0.9].some(k => {
          const u = k * 0.62 * (t.long - 0.9),
            [x, z] = [t.x + sin(t.yaw) * u, t.z + cos(t.yaw) * u];
          return this.lines.some(w => beside(w.pts, x, z)[0] < t.wide / 2 + 0.3);
        }),
      );
    if (this.tight.get(t)) return true;
    const low = 0.62 * (t.long - 0.9),
      m = { x: t.x + (sin(t.yaw) * low) / 2, z: t.z + (cos(t.yaw) * low) / 2 },
      o = turned({ ...m, yaw: t.yaw, wide: t.wide, deep: low });
    return this.s.houses.some(h => {
      if (h.state !== 'stands' || hypot(h.mid[0] - m.x, h.mid[1] - m.z) > 16) return false;
      const { x, z, yaw } = this.door(h);
      return !apart(o, turned({ x: x - h.fx * 0.3, z: z - h.fz * 0.3, yaw, wide: 0.9, deep: 0.8 }));
    });
  }
  doors() {
    return this.s.houses
      .filter(h => h.state === 'stands' && lives(h) && this.stage(h) === 2)
      .map(h => this.door(h))
      .concat(
        this.s.houses.flatMap(h => {
          const t = this.top(h);
          return t && t.how !== 'hole' ? [{ ...this.door(h), i: 1000 + h.id + UPSTAIRS, up: t }] : [];
        }),
      );
  }
  // Ground where a house stood and nobody has built again.
  open() {
    return this.s.plots.filter(p => p.free !== null).map(p => ({ out: p.out, mid: p.mid, since: p.free }));
  }
  // Whether something of the plan that filled a gap is still there, or somebody has built on it since.
  still(g) {
    const o = turned(g, -0.25);
    return ![...this.plots.at(g.x, g.z, hypot(g.wide, g.deep) / 2)].some(p => !apart(o, p.out, 0.1));
  }
  // ------------------------------------------------------------------ keeping it
  save() {
    const { plots, houses, ...s } = this.s,
      of = new Map(plots.map(p => [p.id, p.out]));
    return {
      ...s,
      luck: { ...s.luck },
      plots: plots.map(p => line(p, KEPT.plots)),
      houses: houses.map(h => line(h, KEPT.houses, of.get(h.plot))),
      log: this.log.slice(-24).map(e => ({ ...e, at: e.at.map(v => round(v)) })),
    };
  }
  static load(o, site) {
    if (o.v !== VERSION) throw new Error(`a quarter of form ${o.v}`);
    const f = new Fabric(o.seed, site),
      { log, ...s } = structuredClone(o);
    s.plots = s.plots.map(l => {
      const p = unline(l, KEPT.plots);
      p.R = max(...p.out.map(q => hypot(q[0] - p.mid[0], q[1] - p.mid[1])));
      return Object.assign(p, facing(p.to));
    });
    const of = new Map(s.plots.map(p => [p.id, p]));
    s.houses = s.houses.map(l => {
      const h = unline(l, KEPT.houses, of),
        { to, way } = of.get(h.plot),
        { fx, fz } = facing(to + round(h.turn * QUARTER));
      return Object.assign(h, { fx, fz, way, size: short(area(h.out)) });
    });
    f.s = s;
    f.log = log ?? [];
    for (const p of s.plots) f.plots.add(p);
    f.#cede();
    for (const _ of f.#join());
    return f;
  }
}
