// The settlement outside the gates of both cities, as outside.js reckons it, drawn with the pieces of base/shanty.js. outskirts.js keeps one of these.
// Everything stands together with what is within some thirty metres of it in one piece, which is built when somebody comes near.
import { Mason } from 'base/blocks.js';
import { put } from 'base/goods.js';
import { TOUCH } from 'base/stage.js';
import { hash } from 'base/random.js';
import { hut, narrow, well, booth, alebench, shelter, hearth, rest, wagons } from 'base/shanty.js';
import { washplace, line } from 'base/housework.js';
import { midden, coop } from 'base/barns.js';
import { fence } from 'base/handmade.js';
import { tufts } from 'base/leftovers.js';
import { CITIES } from './lands.js';
import { cities } from './cities.js';
import { linesOf } from './wall.js';
import { sample, water, treads, cleared } from './map.js';
import { settling, grown } from './outside.js';

const { hypot, floor, cos, sin, max, min, round, abs } = Math,
  CHUNK = 30,
  SEEN = TOUCH ? 260 : 360,
  // Which gates have the most traffic. How many live there and since when is in the city's book (outside() in base/trade.js); until that is read, a middling year.
  NOW = {
    meridian: { many: 60, years: 5, dry: true, use: [0.9, 0.35, 0.3, 0.75] },
    hartholm: { many: 60, years: 5, use: [1, 0.55, 0.25, 0] },
  },
  // Beside every two huts stands something else, and what stands by the road for whoever comes with a cart is there when nobody lives there at all.
  many = o => 12 + 2 * o.huts;

export class Outside {
  // ways(x, z, r): the roads, as outskirts.js has them; free(x, z): whether nobody else has anything there; date(): today
  // changed(x, z, r): what grows there has to be planted again
  // book(id): { folk, huts, since }, who lives there by now
  constructor(homes, { ways, free, date, changed, book }) {
    Object.assign(this, { homes, ways, free, date, changed, book, towns: [], work: [], shown: new Map() });
    this.state = structuredClone(NOW);
    cleared.at = (x, z) => this.cleared(x, z);
  }
  #place(c) {
    const site = cities[c.id],
      line = linesOf(site).at(-1),
      { use } = this.state[c.id],
      roads = [],
      // where somebody is set down who comes to the city or is thrown out of it (city.js: front, outside)
      kept = site.gates.flatMap(g => [g.at(46, 1), g.at(62, 2)]),
      along = (x0, z0, x1, z1, half, busy) => {
        const n = max(1, round(hypot(x1 - x0, z1 - z0) / 3));
        for (let i = 0; i < n; i++) {
          const x = x0 + ((x1 - x0) * i) / n,
            z = z0 + ((z1 - z0) * i) / n;
          if (hypot(x, z) < 460 && line.off(x, z) > 0)
            roads.push({ x, z, half, use: min(1, 0.4 + 0.6 * busy) });
        }
      };
    // from the gates by the city's own ways, and on by the roads of the country
    for (const w of site.plan.ways) if (w.kind === 'road') w.pts.forEach((p, i) => i && along(...w.pts[i - 1], ...p, 3, 0.8)); // prettier-ignore
    for (const [x0, z0, x1, z1, half, busy] of this.ways(c.x, c.z, 460)) along(x0 - c.x, z0 - c.z, x1 - c.x, z1 - c.z, half, busy); // prettier-ignore
    return {
      off: (x, z) => line.off(x, z),
      near: 13, // no wall has a ditch now, but the guards want to see who comes
      gates: line.gates.map((g, i) => ({ x: g.x, z: g.z, use: use[i] ?? 0.5 })),
      roads,
      ground: (x, z) => sample(x + c.x, z + c.z),
      free: (x, z) =>
        !kept.some(p => hypot(p[0] - x, p[1] - z) < 5) &&
        this.free(x + c.x, z + c.z) &&
        site.water(x, z, 3) === null &&
        water(x + c.x, z + c.z) < sample(x + c.x, z + c.z) - 0.3,
    };
  }
  // Another world, or another day on which it looks different: it is all reckoned again.
  begin(seed) {
    if (this.seed === seed) return;
    this.clear();
    this.seed = seed;
    this.asked = null;
  }
  clear() {
    for (const id of this.shown.keys()) this.homes.drop(id);
    this.shown.clear();
    for (const t of this.towns) for (const id of t?.laid ?? []) treads.lay(id, null, 0, this.date());
    this.towns = [];
    this.work = [];
  }
  // More have come, or fewer are left; it is another year.
  set(id, state) {
    Object.assign(this.state[id], state);
    const { seed } = this;
    this.seed = null;
    this.begin(seed);
  }
  // Who lives there and where, as soon as that is known: at once with `all`, or some of it each time this is asked.
  town(i, all) {
    if (this.towns[i]) return this.towns[i];
    const c = CITIES[i];
    this.work[i] ??= settling(
      round(hash(this.seed | 0, c.id.length, 2321) * 1e6),
      this.#place(c),
      this.state[c.id],
    );
    const from = performance.now();
    for (;;) {
      const { done, value } = this.work[i].next();
      if (done) return this.#laid(i, c, value);
      if (!all && performance.now() - from > 2) return null;
    }
  }
  #laid(i, c, s) {
    const parts = new Map(),
      day = this.date(),
      laid = [];
    for (const o of s.things) {
      const k = `${floor(o.x / CHUNK)},${floor(o.z / CHUNK)}`;
      (parts.get(k) ?? parts.set(k, []).get(k)).push(o);
    }
    const lay = (id, pts, share, wide) => {
      laid.push(id);
      treads.lay(id, pts.map(([x, z]) => [x + c.x, z + c.z]), share, day, wide); // prettier-ignore
    };
    s.ways.forEach((w, j) => lay(`out ${c.id} ${j}`, w.pts, 0.75));
    s.things.forEach((o, j) => {
      const to = this.#frame(o);
      if (o.kind === 'wagons') for (const v of [-0.3, 0, 0.28]) lay(`out ${c.id} w${j} ${v}`, [to(-o.wide * 0.4, v * o.deep), to(0, v * o.deep), to(o.wide * 0.4, v * o.deep)], 0.8, 2); // prettier-ignore
      if (['hut', 'shelter', 'line'].includes(o.kind)) lay(`out ${c.id} f${j}`, [to(-o.wide * 0.35, -o.deep / 2 - 0.6), to(o.wide * 0.35, -o.deep / 2 - 0.6)], 0.5, 0.5); // prettier-ignore
      if (['stall', 'ale', 'fire', 'wash'].includes(o.kind)) lay(`out ${c.id} f${j}`, [to(-o.wide * 0.3, -o.deep * 0.45), to(o.wide * 0.3, -o.deep * 0.45)], 0.7, 0.8); // prettier-ignore
    });
    this.towns[i] = { c, ...s, parts, laid, bare: this.#bare(s.things) };
    if (s.things.length)
      this.changed(c.x, c.z, linesOf(cities[c.id]).at(-1).most + 60 + max(...s.things.map(o => o.off)));
    return this.towns[i];
  }
  // How much of a wood is left round them, in squares of 3 m: nothing beside a door, all of it again some fifteen metres off.
  #bare(l) {
    if (!l.length) return null;
    const edge = (k, s) => l.reduce((a, o) => (s * o[k] > s * a ? o[k] : a), l[0][k]) + s * 24,
      x0 = edge('x', -1),
      z0 = edge('z', -1),
      w = floor((edge('x', 1) - x0) / 3) + 1,
      h = floor((edge('z', 1) - z0) / 3) + 1,
      a = new Uint8Array(w * h);
    for (const o of l) {
      const r = hypot(o.wide, o.deep) / 2 + (o.kind === 'rest' ? 7 : 15);
      for (let j = max(0, floor((o.z - r - z0) / 3)); j <= min(h - 1, (o.z + r - z0) / 3); j++)
        for (let i = max(0, floor((o.x - r - x0) / 3)); i <= min(w - 1, (o.x + r - x0) / 3); i++) {
          const d = hypot(x0 + i * 3 - o.x, z0 + j * 3 - o.z);
          a[j * w + i] = max(a[j * w + i], 255 * min(1, max(0, (r - d) / 9)));
        }
    }
    return { x0, z0, w, h, a };
  }
  cleared(x, z) {
    for (const t of this.towns) {
      const b = t?.bare;
      if (!b) continue;
      const u = (x - t.c.x - b.x0) / 3,
        v = (z - t.c.z - b.z0) / 3,
        i = floor(u),
        j = floor(v);
      if (i < 0 || j < 0 || i >= b.w - 1 || j >= b.h - 1) continue;
      const k = j * b.w + i,
        { a, w } = b,
        [p, q] = [u - i, v - j];
      return ((a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + w] * (1 - p) + a[k + w + 1] * p) * q) / 255;
    }
    return 0;
  }
  #frame({ x, z, yaw }) {
    const c = cos(yaw),
      s = sin(yaw);
    return (u, v) => [x + u * c + v * s, z - u * s + v * c];
  }
  // Whether anything of it stands at a place of the world, or somebody walks there all day: no tree grows and nothing else lies about.
  test(x, z, r = 0.6) {
    for (let i = 0; i < CITIES.length; i++) {
      const c = CITIES[i],
        d = hypot(x - c.x, z - c.z);
      if (d > 900) continue;
      const t = this.towns[i];
      if (!t) continue;
      const X = x - c.x,
        Z = z - c.z;
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const o of t.parts.get(`${floor(X / CHUNK) + i},${floor(Z / CHUNK) + j}`) ?? []) {
            const u = X - o.x,
              v = Z - o.z;
            if (hypot(u, v) > hypot(o.wide, o.deep) / 2 + r) continue;
            const s = sin(o.yaw),
              k = cos(o.yaw);
            if (abs(u * k - v * s) < o.wide / 2 + r && abs(u * s + v * k) < o.deep / 2 + r) return true;
          }
    }
    return false;
  }
  // Once a day it is looked at how many there are. A few more or fewer are built, or gone, while nobody looks; when it has all been torn down, that is seen.
  #count(eye) {
    const day = floor(this.date());
    if (this.asked === day) return;
    this.asked = day;
    for (const c of CITIES) {
      const o = this.book?.(c.id);
      if (!o) continue;
      const was = this.state[c.id],
        now = { many: many(o), years: o.since === null ? 0 : round((day - o.since) / 9.6) / 10 },
        more = abs(now.many - was.many);
      if (more < 5 && abs(now.years - was.years) < 0.5) continue;
      if (hypot(c.x - eye.x, c.z - eye.z) < SEEN + 420 && now.many > 0.6 * was.many) continue;
      this.set(c.id, now);
      this.asked = day;
    }
  }
  tend(eye, left, all) {
    this.#count(eye);
    const want = new Map();
    CITIES.forEach((c, i) => {
      if (hypot(c.x - eye.x, c.z - eye.z) > SEEN + 420) return;
      const t = this.town(i, all);
      if (!t) return;
      for (const [k, l] of t.parts) {
        const [a, b] = k.split(',').map(v => (+v + 0.5) * CHUNK);
        if (hypot(a + c.x - eye.x, b + c.z - eye.z) < SEEN) want.set(`outside ${c.id} ${k}`, [t, l, a, b]);
      }
    });
    for (const id of this.shown.keys())
      if (!want.has(id)) {
        const [x, z] = this.shown.get(id);
        if (hypot(x - eye.x, z - eye.z) < SEEN + 50) continue;
        this.homes.drop(id);
        this.shown.delete(id);
      }
    for (const [id, [t, l, a, b]] of want) {
      if (this.shown.has(id) || left < 1) continue;
      left--;
      this.#build(id, t, l, a, b);
      this.shown.set(id, [a + t.c.x, b + t.c.z]);
    }
    return left;
  }
  #build(id, t, l, a, z0) {
    const at = { x: a + t.c.x, z: z0 + t.c.z, yaw: 0 },
      m = new Mason(hash(floor(a), floor(z0), 2322));
    at.y = sample(at.x, at.z);
    for (const o of l) {
      const to = this.#frame(o),
        high = (u, v) => {
          const [x, z] = to(u, v);
          return sample(x + t.c.x, z + t.c.z);
        },
        y = high(0, 0),
        g = (u, v) => high(u, v) - y;
      this.#draw(put(m, o.x - a, y - at.y, o.z - z0, o.yaw), o, g, this.state[t.c.id]);
    }
    m.stretch = 6;
    this.homes.thing(id, at, m, { reach: CHUNK * 0.75 + 12 });
  }
  #draw(b, o, g, { many, years, dry }) {
    const { seed, wide: W, deep: D } = o,
      k = grown(o, many, years),
      age = min(1, k);
    if (o.kind === 'hut' && k > 1) narrow(b, { W, D, seed, floors: k - 1, dry }, g);
    else if (o.kind === 'hut') hut(b, { W, D, seed, years: age * 0.95 }, g);
    else if (o.kind === 'well') well(b, { seed }, g);
    else if (o.kind === 'stall') booth(b, { W, seed, sells: o.sells }, g);
    else if (o.kind === 'wagons') wagons(b, { W, D, seed, carts: o.carts.filter(c => c.night < 0.75) }, g);
    else if (o.kind === 'ale') alebench(b, { W, D, seed }, g);
    else if (o.kind === 'shelter') shelter(b, { W, D, seed, years: age }, g);
    else if (o.kind === 'fire') hearth(b, { seed }, g);
    else if (o.kind === 'rest') rest(b, { seed }, g);
    else if (o.kind === 'wash') washplace(b, seed, { g, busy: true });
    else if (o.kind === 'line')
      line(b, seed, { g, has: [0, 1, 2, 4, 5, 6].filter(i => hash(floor(seed * 999), i, 2323) < 0.75), which: floor(seed * 7) }); // prettier-ignore
    else if (o.kind === 'heap') midden(put(b, 0, g(0, 0), 0), 0.95, seed);
    else {
      const x = W / 2,
        z = D / 2;
      fence(b, [[-x, -z], [x, -z], [x, z], [-x, z], [-x, -z]], g, { seed, years: 0.8, means: 0.1, high: o.kind === 'pen' ? 0.95 : 0.6, gap: (i, k) => i === 0 && k === 0 }); // prettier-ignore
      if (o.kind === 'pen') coop(put(b, 0.2, g(0.2, z - 0.7), z - 0.7), seed);
      else
        for (let v = -z + 0.5; v < z - 0.2; v += 0.62)
          for (let u = -x + 0.4; u < x - 0.2; u += 0.55)
            tufts(put(b, u, g(u, v), v), 4, 0.16, floor(seed * 99 + u * 7 + v * 3), 0.24);
    }
  }
}
