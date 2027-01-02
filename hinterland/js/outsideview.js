// The settlement outside the gates of both cities, and the few who stop at the edge of a village (fringe.js), as outside.js reckons it, drawn with the pieces of base/shanty.js. outskirts.js keeps one of these.
// Everything stands together with what is within some thirty metres of it in one piece, which is built when somebody comes near.
import { Mason } from 'base/blocks.js';
import { put } from 'base/goods.js';
import { TOUCH } from 'base/stage.js';
import { hash } from 'base/random.js';
import { hut, narrow, well, booth, alebench, shelter, hearth, rest, wagons } from 'base/shanty.js';
import { washplace, line } from 'base/housework.js';
import { tannery } from 'base/tannery.js';
import { midden, coop } from 'base/barns.js';
import { fence } from 'base/handmade.js';
import { tufts } from 'base/leftovers.js';
import { CITIES } from './lands.js';
import { cities } from './cities.js';
import { linesOf } from './wall.js';
import { crowds } from 'base/gathered.js';
import { sample, water, treads, cleared, gathered } from './map.js';
import { settle, settling, grown } from './outside.js';
import { fringe } from './fringe.js';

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
  // villages(): every one that is awake; book(id): { folk, huts, since }, who lives there by now
  constructor(homes, { ways, free, date, changed, book, villages = () => [] }) {
    Object.assign(this, { homes, ways, free, date, changed, book, villages, towns: new Map(), work: new Map(), shown: new Map(), felled: new Map() }); // prettier-ignore
    this.state = structuredClone(NOW);
    cleared.at = (x, z) => this.cleared(x, z);
  }
  // What is there already, and how many come: { place, state }.
  #place(c) {
    if (!cities[c.id]) return this.#edge(c);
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
    const place = {
      off: (x, z) => line.off(x, z),
      near: 13, // no wall has a ditch now, but the guards want to see who comes
      leans: 3.9, // and do not see who sits right under them
      gates: line.gates.map((g, i) => ({ x: g.x, z: g.z, use: use[i] ?? 0.5 })),
      roads,
      ground: (x, z) => sample(x + c.x, z + c.z),
      free: (x, z) =>
        !kept.some(p => hypot(p[0] - x, p[1] - z) < 5) &&
        (line.off(x, z) > 9 || !line.nodes.some(t => hypot(t.x - x, t.z - z) < 5.4)) &&
        !line.gates.some(g => hypot(g.x - x, g.z - z) < 12) &&
        this.free(x + c.x, z + c.z) &&
        site.water(x, z, 3) === null &&
        water(x + c.x, z + c.z) < sample(x + c.x, z + c.z) - 0.3,
    };
    return { place, state: this.state[c.id] };
  }
  #edge({ x: X, z: Z, h }) {
    const { state, ...place } = fringe(h, h.world.s.places[h.id], this.ways(X, Z, 170));
    return {
      state,
      place: {
        ...place,
        ground: (x, z) => sample(x + X, z + Z),
        free: (x, z) =>
          !h.fields.some(f => hypot(f.x - x, f.z - z) < max(f.w, f.d) + 1.5) &&
          this.free(x + X, z + Z, h) &&
          water(x + X, z + Z) < sample(x + X, z + Z) - 0.3,
      },
    };
  }
  // Everywhere somebody may have settled within r of there: { id, x, z, h }, h for a village.
  #where(x, z, r) {
    const near = o => hypot(o.x - x, o.z - z) < r;
    return [
      ...CITIES.filter(c => hypot(c.x - x, c.z - z) < r + 420),
      ...this.villages().filter(h => near(h) && h.sort !== 'machine' && h.world?.s.places[h.id]?.folk).map(h => ({ id: `by ${h.id}`, x: h.x, z: h.z, h })), // prettier-ignore
    ];
  }
  // Another world, or another day on which it looks different: it is all reckoned again.
  begin(seed) {
    // there are as many people now as the book says
    gathered.clear();
    this.changed(0, 0, 1e6);
    if (this.seed === seed) return;
    this.clear();
    this.seed = seed;
    this.asked = null;
  }
  clear() {
    for (const id of this.shown.keys()) this.homes.drop(id);
    this.shown.clear();
    for (const id of [...this.towns.keys()]) this.#gone(id);
    this.work.clear();
  }
  #gone(id) {
    for (const l of this.towns.get(id).laid) treads.lay(l, null, 0, this.date());
    gathered.put(`outside ${id}`, null);
    this.towns.delete(id);
  }
  // More have come, or fewer are left; it is another year.
  set(id, state) {
    Object.assign(this.state[id], state);
    const { seed } = this;
    this.seed = null;
    this.begin(seed);
  }
  // Who lives there and where, as soon as that is known: at once with `all`, or some of it each time this is asked.
  town(c, all) {
    if (this.towns.has(c.id)) return this.towns.get(c.id);
    let w = this.work.get(c.id);
    if (!w) {
      const { place, state } = this.#place(c),
        key = this.#key(c);
      this.work.set(c.id, (w = { state, it: settling(key, place, state) }));
    }
    const from = performance.now();
    for (;;) {
      const { done, value } = w.it.next();
      if (done) {
        this.work.delete(c.id);
        return this.#laid(c, w.state, value);
      }
      if (!all && performance.now() - from > 2) return null;
    }
  }
  // Where its gates are, in metres from its middle.
  gates(c) {
    return linesOf(cities[c.id]).at(-1).gates;
  }
  // Everybody before the gates of a city has fled inside and their huts have been pulled down, so that nobody hides behind them: it is about to be stormed. The ground
  // stays as bare as it was. id: of the city; null: all is as before.
  flee(id) {
    this.fled = id;
    if (id)
      for (const k of this.shown.keys())
        if (k.startsWith(`outside ${id} `)) {
          this.homes.drop(k);
          this.shown.delete(k);
        }
  }
  // An army has lain before this gate (besieged.js), and has felled whatever stood between it and the wall: for its engines, its fires, and so that it could see.
  // gate: { x, z, nx, nz }, its middle and which way is out.
  fells({ x, z, nx, nz }) {
    const k = `${round(x)},${round(z)}`;
    if (this.felled.has(k)) return;
    this.felled.set(k, { x, z, nx, nz });
    this.changed(x + nx * 68, z + nz * 68, 92);
  }
  // Whether it has been felled there.
  stumps(x, z) {
    return this.felled.size > 0 && this.#stumps(x, z) > 0.4;
  }
  #stumps(x, z) {
    let much = 0;
    for (const f of this.felled.values()) {
      const u = abs(-(x - f.x) * f.nz + (z - f.z) * f.nx),
        v = (x - f.x) * f.nx + (z - f.z) * f.nz;
      if (v < -6 || v > 142 || u > 56) continue;
      much = max(much, min(1, (v + 6) / 6, (142 - v) / 16, (56 - u) / 12));
    }
    return much;
  }
  // Who has been taken into the city: whoever stood before its gates when there were n of them.
  settled(c, { n, day }) {
    const { place, state } = this.#place(c),
      { since } = this.book?.(c.id) ?? {},
      years = since ? max(state.years, (day - since) / 96) : state.years;
    return settle(this.#key(c), place, { ...state, many: many({ huts: n / 4.5 }), years });
  }
  #key(c) {
    return round(hash(this.seed | 0, c.h ? round(c.x * 3 + c.z) : c.id.length, 2321) * 1e6);
  }
  #laid(c, state, s) {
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
      if (['stall', 'ale', 'fire', 'wash', 'pits'].includes(o.kind)) lay(`out ${c.id} f${j}`, [to(-o.wide * 0.3, -o.deep * 0.45), to(o.wide * 0.3, -o.deep * 0.45)], 0.7, 0.8); // prettier-ignore
    });
    const t = { c, state, huts: state.had?.length, ...s, parts, laid, bare: this.#bare(s.things) },
      { many, years } = state;
    this.towns.set(c.id, t);
    gathered.put(`outside ${c.id}`, crowds(s.things.filter(o => o.kind === 'hut' || o.kind === 'shelter').map(o => ({ x: o.x + c.x, z: o.z + c.z, people: 2.5 + 2 * max(0, grown(o, many, years) - 1) })))); // prettier-ignore
    if (s.things.length)
      this.changed(c.x, c.z, max(...s.things.map(o => hypot(o.x, o.z))) + (c.h ? 90 : 240)); // prettier-ignore
    return t;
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
    if (this.felled.size) {
      const k = this.#stumps(x, z);
      if (k > 0) return max(k, this.#doors(x, z));
    }
    return this.#doors(x, z);
  }
  #doors(x, z) {
    for (const t of this.towns.values()) {
      const b = t.bare;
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
    for (const { c, parts } of this.towns.values()) {
      if (!parts.size || hypot(x - c.x, z - c.z) > 900) continue;
      const X = x - c.x,
        Z = z - c.z;
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const o of parts.get(`${floor(X / CHUNK) + i},${floor(Z / CHUNK) + j}`) ?? []) {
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
    // so has a village whose huts are more or fewer
    for (const [id, t] of this.towns)
      if (t.c.h && hypot(t.c.x - eye.x, t.c.z - eye.z) > SEEN && t.huts !== (t.c.h.world.s.places[t.c.h.id].huts ?? 0)) this.#gone(id); // prettier-ignore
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
    for (const c of this.#where(eye.x, eye.z, SEEN + 40)) {
      const t = this.town(c, all);
      if (!t || this.fled === c.id) continue;
      for (const [k, l] of t.parts) {
        const [a, b] = k.split(',').map(v => (+v + 0.5) * CHUNK);
        if (hypot(a + c.x - eye.x, b + c.z - eye.z) < SEEN) want.set(`outside ${c.id} ${k}`, [t, l, a, b]);
      }
    }
    for (const id of this.shown.keys())
      if (!want.has(id)) {
        const [x, z] = this.shown.get(id);
        if (hypot(x - eye.x, z - eye.z) < SEEN + 50) continue;
        this.homes.drop(id);
        this.shown.delete(id);
      }
    // a village one has long left behind is reckoned again when one comes back
    for (const [id, { c }] of this.towns)
      if (c.h && hypot(c.x - eye.x, c.z - eye.z) > SEEN + 500) this.#gone(id);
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
      this.#draw(put(m, o.x - a, y - at.y, o.z - z0, o.yaw), o, g, t.state);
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
    else if (o.kind === 'well') well(b, { seed, years, dry }, g);
    else if (o.kind === 'stall') booth(b, { W, seed, sells: o.sells }, g);
    else if (o.kind === 'wagons') wagons(b, { W, D, seed, carts: o.carts.filter(c => c.night < 0.75) }, g);
    else if (o.kind === 'ale') alebench(b, { W, D, seed }, g);
    else if (o.kind === 'shelter') shelter(b, { W, D, seed, years: age }, g);
    else if (o.kind === 'fire') hearth(b, { seed }, g);
    else if (o.kind === 'rest') rest(b, { seed }, g);
    else if (o.kind === 'pits') tannery(b, { W, D, seed }, g);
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
