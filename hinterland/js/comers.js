// Those who come in from the country for a great funeral: from the villages and farms that belong to the city, by its gates, to wherever there is still room, and home again
// when it is over. They are there for that day only and nobody keeps a book about them, but as long as there are people out there whom somebody knows by name, it is those who come.
//   const c = new Comers(city)
//   c.come(n, job)      n more of them, as people of the city (city.js, settle): { i, p, job, home, q, .. }
//   c.sets(m, x, z)     where m will stand: the way there, from the gate that lies best
//   c.on(m, t, o)       where m is, t seconds from when it begins, if they are still or again on their way: true, or false if they are at their place, null if nowhere
import { Line } from 'base/makeway.js';
import { hash } from 'base/random.js';
import { GEAR } from 'base/crowd.js';

const { hypot, floor, max, min, atan2, sin } = Math,
  FIRST = 4000, // their numbers, which nobody of the thousand has
  A = ['Ald', 'Ber', 'Cor', 'Dun', 'Ed', 'Fen', 'Gar', 'Hal', 'Ive', 'Jor', 'Ket', 'Lam', 'Mar', 'Nor', 'Os', 'Per', 'Ros', 'Sel', 'Tam', 'Wen'], // prettier-ignore
  B = ['a', 'by', 'da', 'den', 'e', 'elin', 'ett', 'ick', 'in', 'is', 'mund', 'o', 'ric', 'wen', 'y'],
  FROM = 330, // so long before it begins the first of them come through the gate, and
  TILL = 25, //  so long before it the last should be in their places
  OUT = 55; // metres before the gate

export class Comers {
  constructor(city) {
    this.city = city;
    this.list = [];
    this.roads = null;
  }
  clear() {
    this.list = [];
    this.roads = this.known = null;
  }
  of(i) {
    return this.list[i - FIRST];
  }
  // Everybody grown out there who has a name already, in no order.
  get names() {
    if (this.known) return this.known;
    const { trade, side } = this.city,
      l = [];
    for (const n of trade?.set?.nodes ?? [])
      if (trade.s.nodes[n.id]?.side === side && n.id !== this.city.name)
        for (const p of trade.residents?.at?.(n.id) ?? [])
          l.push({ name: p.name, sex: p.sex, from: n.name ?? n.id });
    return (this.known = l
      .map((p, i) => [hash(i, l.length, 2701), p])
      .sort((a, b) => a[0] - b[0])
      .map(q => q[1]));
  }
  come(n, job) {
    const { city, list, names } = this,
      { dyes, look, def } = city.kind,
      more = [];
    for (let j = 0; j < n; j++) {
      const i = FIRST + list.length,
        q = k => hash(i + look, k, 2702),
        does = job ?? (q(3) < 0.09 ? 'child' : q(3) < 0.12 ? 'faithful' : q(3) < 0.4 ? 'carrier' : q(3) < 0.55 ? 'maker' : 'townsman'), // prettier-ignore
        child = does === 'child',
        known = child || job ? null : names[list.filter(m => m.known).length],
        m = {
          i,
          job: does,
          home: null,
          q,
          known: !!known,
          from: known?.from,
          gear: GEAR.none,
          pace: (child ? 1.35 : 1.1) + 0.4 * q(4),
          p: {
            id: i + 1,
            name: known?.name ?? A[floor(q(5) * A.length)] + B[floor(q(6) * B.length)],
            folk: city.folk[0].p.folk,
            sex: known?.sex,
            job: does === 'guard' ? 'guard' : 'townsman',
            trade: does,
            home: 'city',
            health: 1,
            bold: does === 'guard' ? 1 : 0.2 * q(7),
            born: child ? -6 - 6 * q(8) : -18 - 48 * q(8),
            dye: does === 'guard' ? def.dye : does === 'faithful' ? 5 : dyes[floor(q(2) * dyes.length)],
            grudge: {},
            parents: [],
            thin: does === 'guard' ? 0 : max(0, 0.7 * q(11) - 0.3),
          },
          tone: q(9),
          hood: +(q(10) < 0.35),
        };
      m.p.guest = m;
      list.push(m);
      more.push(m);
    }
    return more;
  }
  // From every gate to the middle of the market, once for everybody.
  #roads() {
    const { city } = this,
      M = city.site.place('market'),
      mid = city.funerals.middle ?? [M.x, M.z];
    return (this.roads ??= city.site.gates.map(g => {
      const out = [];
      for (let v = OUT; v > -2; v -= 4) out.push(g.at(v, 0));
      const into = city.site.net.way(out.at(-1), mid);
      return new Line([...out, ...into, mid].filter((p, i, l) => !i || hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 0.2)); // prettier-ignore
    }));
  }
  sets(m, x, z) {
    // by the gate from which it is not far out of their way; from which side they come nobody has chosen
    const l = this.#roads(),
      best = l
        .map((r, i) => {
          const at = r.of(x, z, 60);
          return { r, till: max(OUT, (at?.[0] ?? r.long) - 2.5), k: r.long * (0.6 + 0.8 * m.q(20 + i)) };
        })
        .reduce((a, b) => (b.k < a.k ? b : a)),
      [a, b] = best.r.at(best.till),
      off = (m.q(12) - 0.5) * 2.6,
      long = best.till + hypot(x - a, z - b);
    // whoever comes early stands in front, more or less; everybody walks as fast as they do
    m.trip = { ...best, x, z, off, long, from: -max(TILL + long / m.pace, FROM - (FROM - TILL) * 0.75 * m.q(13)), back: 50 * m.q(14) + 190 * m.q(15) ** 2 }; // prettier-ignore
  }
  on(m, t, o, ends) {
    const { trip: T } = m;
    if (!T) return null;
    const goes = (t - T.from) * m.pace,
      home = (t - ends - T.back) * m.pace;
    if (goes < 0 || home > T.long) return null;
    if (goes >= T.long && home <= 0) return false;
    const d = home > 0 ? T.long - home : goes,
      s = home > 0 ? -1 : 1,
      { at: C } = this.city;
    let x, z, fx, fz;
    if (d < T.till) {
      [x, z, fx, fz] = T.r.at(d);
      // beside one another, and nobody quite straight; at the end of it they come over to where they leave it
      const v = (T.off + 0.35 * sin(d * 0.21 + m.i)) * min(1, (T.till - d) / 5);
      x -= fz * v;
      z += fx * v;
    } else {
      const [a, b] = T.r.at(T.till),
        e = hypot(T.x - a, T.z - b) || 1,
        u = (d - T.till) / e;
      x = a + (T.x - a) * u;
      z = b + (T.z - b) * u;
      [fx, fz] = [(T.x - a) / e, (T.z - b) / e];
    }
    Object.assign(o, { x: x + C.x, z: z + C.z, yaw: atan2(-fx * s, -fz * s), go: m.pace, act: null, exact: false }); // prettier-ignore
    o.y = this.city.up(o.x, o.z);
    return true;
  }
}

// Places for a crowd, the nearest first: squares of a grid round one point, everybody a little beside the middle of theirs. fits(x, z): whether anybody can stand there.
export class Places {
  constructor([x, z], fits, { step = 0.68, most = 95 } = {}) {
    Object.assign(this, { x, z, fits, step, taken: new Set(), n: 0 });
    const l = [],
      R = floor(most / step);
    for (let i = -R; i <= R; i++)
      for (let j = -R; j <= R; j++) {
        const d = hypot(i, j) * step;
        // no hard edge: some stand further off though there was room
        if (d < most) l.push([d * (1 + 0.16 * hash(i, j, 2711)) + 1.4 * hash(j, i, 2712), i, j]);
      }
    this.l = l.sort((a, b) => a[0] - b[0]);
  }
  #cell(x, z) {
    return floor((x - this.x) / this.step + 0.5) * 4096 + floor((z - this.z) / this.step + 0.5);
  }
  has(x, z) {
    return !this.taken.has(this.#cell(x, z));
  }
  takes(x, z) {
    this.taken.add(this.#cell(x, z));
  }
  next() {
    const { l, step } = this;
    while (this.n < l.length) {
      const [, i, j] = l[this.n++],
        x = this.x + (i + 0.36 * (hash(i, j, 2713) - 0.5)) * step,
        z = this.z + (j + 0.36 * (hash(i, j, 2714) - 0.5)) * step;
      if (!this.has(x, z) || !this.fits(x, z)) continue;
      this.takes(x, z);
      return [x, z];
    }
    return null;
  }
}
