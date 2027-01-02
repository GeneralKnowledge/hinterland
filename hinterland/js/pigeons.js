// The messenger birds of the cities, as one sees and hears them; how they come by their news is in base/pigeons.js. Each city keeps its loft in a yard not far
// from the granary or the great houses, of clay in the desert and of boards on posts in the forest (gaps.js draws it). By day those that are at home sit on it or go
// round over it, whoever keeps them is there with grain in the morning and before evening, and a bird with news is really in the sky between the place where it
// was let go and its loft: one may see it leave the cart one has robbed, and shoot it, and then nobody knows until they have walked home.
import { Birds } from 'base/birds.js';
import { cry } from 'base/calls.js';
import { KEEPER } from 'base/pigeons.js';
import { pens } from 'base/pigeontools.js';
import { hash } from 'base/random.js';
import { CITIES } from './lands.js';
import { sample, water } from './map.js';
import { spoken } from './letters.js';

const { hypot, sin, cos, atan2, floor, max, min, random, PI } = Math,
  SEEN = 420, // from how far one sees a single bird
  HOME = 260, // and those at the loft
  HIGH = 24,
  DAY = 1800, // seconds
  TIES = 24, // so long it takes to tie a letter on, if one is watching
  LETS = 2.8;

// Whoever keeps them, in one city.
export class Keeper {
  constructor(city) {
    this.city = city;
  }
  get loft() {
    return this.city.trade?.lofts?.[this.city.side];
  }
  get body() {
    return KEEPER;
  }
  get gap() {
    return this.city.site.fill.gaps.find(g => g.kind === 'loft') ?? null;
  }
  // Where the birds sit: along the ledge and the ridge, in the world.
  perches(n) {
    const { gap: g, city } = this;
    if (!g) return [];
    const y = city.site.y(g.x, g.z) + city.at.y,
      dry = !!city.kind.sand;
    return Array.from({ length: n }, (_, i) => {
      const up = i % 3 > 0,
        [x, z] = city.site.from(g, ((i % 7) - 3) * (dry ? 0.22 : 0.3), up ? -0.15 : 0.98);
      return { x: x + city.at.x, y: y + (up ? (dry ? 4.42 : 3.72) : 2.2), z: z + city.at.z, exact: true };
    });
  }
  // Those that wait in the cages: whoever has learned a way, or is learning it.
  get caged() {
    return this.loft?.s.birds.filter(b => b.eats || b.learns).slice(0, 6) ?? [];
  }
  pens() {
    const { gap: g, city } = this;
    if (!g) return [];
    const y = city.site.y(g.x, g.z) + city.at.y;
    return pens(!!city.kind.sand).map(([u, v, w]) => {
      const [x, z] = city.site.from(g, u, w);
      return { x: x + city.at.x, y: y + v + 0.05, z: z + city.at.z, exact: true };
    });
  }
  // Where whoever keeps them stands when a bird is let go, in the world.
  get hands() {
    const { gap: g, city } = this;
    if (!g) return null;
    const [x, z] = city.site.from(g, 0.1, g.deep / 2 + 0.25);
    return { x: x + city.at.x, z: z + city.at.z };
  }
  // What they do with a letter, at the moment (city.js asks each frame). o: whoever it is, as drawn.
  does(o) {
    const { loft: L, city } = this;
    if (!L || L.post.yours) return null;
    const { now } = city,
      let0 = this.lets;
    if (let0 !== undefined && now - let0 < LETS / DAY && now >= let0) return 'letsgo';
    if (this.took !== undefined && now - this.took < 14 / DAY && now >= this.took) return 'tiesletter'; // this one has brought something
    const l = L.post.next;
    return l && l.goes - now < TIES / DAY && now - l.goes < 0.02 ? 'tiesletter' : null;
  }
  // For city.js. part: of the day.
  spot(m, k, part) {
    if (m.i !== KEEPER || !this.loft || !this.gap || part > 0.6) return null;
    const h = n => hash(m.i, k, 2392 + n);
    if (this.loft.post.next) {
      const { hands: p } = this,
        { gap: g, city } = this;
      return { x: p.x - city.at.x, z: p.z - city.at.z, act: 'holdsbird', yaw: g.yaw + PI, gear: 0 };
    }
    if (part > 0.14 && part < 0.42 && h(1) < 0.45) return null; // about the town like anybody
    const g = this.gap,
      a = g.wide / 2 - 0.4,
      [x, z] = this.city.site.from(g, (h(2) - 0.5) * 2 * min(a, 1.3), g.deep / 2 - 0.3);
    return {
      x,
      z,
      act: ['scatter', 'interact', 'holdsbird', 'scatter'][floor(h(3) * 4)],
      yaw: g.yaw,
      gear: 0,
    };
  }
  keeps(m) {
    return (
      m.i === KEEPER &&
      !!this.loft &&
      m.B?.act !== undefined &&
      ['scatter', 'interact', 'holdsbird'].includes(m.B.act)
    );
  }
  says(m, n) {
    const { loft: L, city } = this;
    if (m.i !== KEEPER || !L) return null;
    const { s, trade } = L,
      last = s.log.at(-1),
      name = id => trade.node[id]?.name ?? 'the road',
      people = id => trade.set.sides[id]?.name,
      when = d => (trade.day - d < 1 ? 'today' : trade.day - d < 2.5 ? 'the other day' : 'a while ago'),
      l = [];
    if (s.hungry) l.push('People look at my birds as they never have. I sleep up there now.');
    const told = new Set(); // one of each kind
    for (const e of s.log.slice(-5).reverse()) {
      if (told.has(e.what) || told.size > 2) continue;
      told.add(e.what);
      const w = when(e.day),
        b = e.bird,
        from = e.of ? name(e.of) : 'the road';
      l.push(
        {
          news: `${b} came in ${w}, from ${from}, with something bad tied to the leg. It went straight up to the seat.`,
          host: `${b} came in from ${from} ${w}. ${people(e.by) ?? 'Somebody'} is marching. We knew it before they had walked an hour.`,
          bread: `${b} came from ${name(e.of)} ${w}. They have no bread there. ${L.post.s.log.findLast(l => l.kind === 'ask' && l.from === e.of)?.sent ? 'A cart has gone.' : 'I took it upstairs. Nobody has said anything.'}`,
          lost: `${b} should have been here ${w}. I leave the door open at night.`,
          sent: `${b} left ${w}, for ${name(e.to)}. There and back by tomorrow, if the hawk is asleep.`,
          back: `${b} is back from ${name(e.of)}. Thinner. They do not feed them there as I do.`,
          learned: `${b} knows the way to ${name(e.to)} now. I had it fed there until it thought it was its own idea.`,
          eaten: `They ate ${b}. I do not want to talk about it.`,
          old: `${b} died ${w}, of nothing, on the ledge, in the sun.`,
          hatched: `There is a new one. ${b}. It looks like a boiled thumb.`,
        }[e.what],
      );
    }
    const best = L.ready()[0];
    if (best?.trips)
      l.push(
        `${best.name} has come home ${best.trips === 1 ? 'once' : `${best.trips} times`} with a letter. I do not say that where the others can hear it.`,
      );
    l.push(
      'Most of them cannot be sent anywhere. They can only come home. People never understand that.',
      ...(this.caged.length ? [`Those in the cages fly out. ${this.caged.filter(b => b.eats).slice(0, 2).map(b => `${b.name} eats in ${name(b.eats)} and sleeps here`).join(', and ')}.`] : []), // prettier-ignore
      'I do not read them. I do not even hold them up to the light.',
      `${s.birds.length} at home. The rest are out in baskets, wondering.`,
      city.kind.sand
        ? 'Clay keeps the heat out and the snakes in. You have to look every evening.'
        : 'It is martens. It is always martens.',
    );
    return l[min(n, l.length - 1) === n ? n : n % l.length] ?? (last ? null : l[0]);
  }
}

export class Pigeons {
  constructor(g) {
    Object.assign(this, { g, wait: 0, city: null, shown: new Map() });
    this.birds = new Birds(g.stage, {
      max: 24,
      ground: (x, z) => max(sample(x, z), water(x, z)),
      perches: () => [],
      call: (what, x, y, z, f) => this.#call(what, x, y, z, f),
    });
    const away = { x: 0, z: 1e6, r: 20 };
    this.flock = this.birds.flock({
      n: 12,
      look: 'pigeon',
      size: 0.42,
      home: away,
      high: 17,
      shy: 2.6,
      speed: 11,
    });
    this.flock.spots = n => this.city?.pigeons.perches(n) ?? [];
    this.caged = this.birds.flock({ n: 6, look: 'pigeon', size: 0.46, home: { ...away }, high: 1, shy: 0, ways: { restless: 0 } }); // prettier-ignore
    this.caged.spots = () => this.city?.pigeons.pens() ?? [];
    this.six = this.caged.birds;
    this.lone = Array.from({ length: 3 }, () =>
      this.birds.flock({
        n: 1,
        look: 'pigeon',
        size: 0.46,
        home: { ...away },
        high: HIGH,
        sits: false,
        speed: 20,
      }),
    );
  }
  #call(what, x, y, z, f) {
    const { eye } = this.g.stage,
      d = hypot(x - eye.x, y - eye.y, z - eye.z);
    if (what !== 'song' && d < 60) cry(this.g.sound, 'flap', (f.seed ??= random()), 0.6 / (1 + (d / 14) ** 1.6), sin(atan2(x - eye.x, eye.z - z) + eye.yaw) * 0.7); // prettier-ignore
  }
  get trade() {
    return this.g.roads?.trade;
  }
  #look() {
    const { st } = this.g,
      c = this.g.cities.find((_, i) => hypot(CITIES[i].x - st.x, CITIES[i].z - st.z) < 520),
      at = c?.built && c.pigeons.gap,
      L = at && c.pigeons.loft,
      part = this.g.date() % 1,
      { flock: f } = this;
    const T = this.trade;
    // the world goes on by quarters of an hour, and a bird that is let go before one's eyes starts now
    if (T && !T.onBird)
      T.onBird = (e, L) => {
        const now = this.g.date();
        if (e.out > now) return; // it sits where it was sent, until the morning
        const K = e.away && this.city?.side === L.side ? this.city.pigeons : null;
        if (K) K.lets = now;
        const out = now + (K ? (0.4 * LETS) / DAY : 0);
        e.there += out - e.out;
        e.out = out;
      };
    if (T && !T.onHome)
      T.onHome = L => {
        if (this.city?.side === L.side) this.city.pigeons.took = this.g.date();
      };
    const near = at && hypot(c.at.x + at.x - st.x, c.at.z + at.z - st.z) < HOME;
    if (!L || !near || part > 0.68 || part < 0.01) {
      if (this.city) f.home = this.caged.home = { x: 0, z: 1e6, r: 20 };
      this.city = null;
      return;
    }
    if (this.city === c) {
      if (this.many !== c.pigeons.caged.length) this.#pens();
      return;
    }
    this.city = c;
    this.all ??= f.birds;
    f.birds = this.all.slice(0, max(1, L.s.birds.length - c.pigeons.caged.length));
    this.birds.put(
      f,
      { x: c.at.x + at.x, z: c.at.z + at.z, r: 34 },
      { high: 17, round: random() < 0.5 ? 14 : 0 },
    );
    this.#pens();
  }
  // One in each cage, as many as there are.
  #pens() {
    const { pigeons: K, at } = this.city,
      f = this.caged;
    this.many = K.caged.length;
    f.birds = this.six.slice(0, this.many);
    if (!this.many) return;
    this.birds.put(f, { x: at.x + K.gap.x, z: at.z + K.gap.z, r: 3 }, { high: 1 });
    f.left = 1e9;
  }
  // A bird that is on its way flies where base/pigeons.js says it is, a little to this side and that.
  #ways(day) {
    const { st } = this.g,
      T = this.trade,
      now = [];
    for (const L of Object.values(T?.lofts ?? {}))
      for (const e of L.s.air) {
        if (day < e.out) continue;
        const q = L.at(e, day);
        // it comes down at the loft, and starts there, not in the middle of the city
        for (const [c, k] of [
          [L.node, e.away ? 1 - q.u : q.u],
          [e.away ?? e.from, e.away ? q.u : 1 - q.u],
        ]) {
          // prettier-ignore
          const C = this.g.cities.find(o => o.name === c),
            h = C?.built && C.pigeons.hands;
          if (h) ((q.x += (h.x - C.at.x) * k), (q.z += (h.z - C.at.z) * k)); // prettier-ignore
        }
        if (e.lost !== undefined && q.u >= e.lost) continue;
        if (hypot(q.x - st.x, q.z - st.z) < SEEN) now.push([e, L, q]);
      }
    for (const [e, f] of this.shown)
      if (!now.some(n => n[0] === e)) {
        f.home = { x: 0, z: 1e6, r: 20 };
        this.shown.delete(e);
      }
    for (const [e, L, q] of now) {
      let f = this.shown.get(e);
      const n = L.goal(e),
        a = atan2(n.x - q.x, n.z - q.z),
        by = 6 * sin(day * 900 + e.bird.id),
        on = { x: q.x + sin(a) * 34 + cos(a) * by, z: q.z + cos(a) * 34 - sin(a) * by, r: 3 };
      if (!f) {
        f = this.lone.find(f => ![...this.shown.values()].includes(f));
        if (!f) continue;
        this.shown.set(e, f);
        const young = (day - e.out) * 2100 < 6; // just let go: from somebody's hands
        this.birds.put(f, { x: q.x, z: q.z, r: 1 }, { high: young ? 1.6 : HIGH, round: 1e5 });
        // out of the hands, and nearly straight up
        if (young)
          Object.assign(f.birds[0], {
            x: q.x,
            y: sample(q.x, q.z) + 2,
            z: q.z,
            vx: 0,
            vy: 5,
            vz: 0,
            up: 0.5,
          });
        if (young) this.#call('up', q.x, sample(q.x, q.z) + 1.5, q.z, f);
      }
      const [b] = f.birds;
      if (hypot(b.x - q.x, b.z - q.z) > 90) this.birds.put(f, { x: q.x, z: q.z, r: 1 }, { round: 1e5 });
      f.home = on;
      f.high = q.u > 0.98 ? 9 : HIGH;
      f.left = 1e5;
    }
  }
  update(dt, { day, v = 0 }) {
    const { st } = this.g;
    if ((this.wait -= dt) < 0) {
      this.wait = 1;
      this.#look();
    }
    this.#ways(day);
    if (this.city || this.shown.size || this.birds.mesh.visible) this.birds.update(dt, { ...st, v });
  }

  // ---- for whoever has a bow (base/arrows.js, base/fight.js)
  marks(st, r) {
    const l = [];
    for (const [e, f] of this.shown) {
      const [b] = f.birds;
      if (hypot(b.x - st.x, b.z - st.z) < r) l.push({ of: this, id: e, x: b.x, y: b.y - 0.1, z: b.z, high: 0.1, foe: false, prey: true }); // prettier-ignore
    }
    return l;
  }
  struck(st, yaw, reach, hurt, mark) {
    const f = mark && this.shown.get(mark.id);
    if (!f) return null;
    for (const L of Object.values(this.trade.lofts)) L.shot(mark.id);
    f.home = { x: 0, z: 1e6, r: 20 };
    this.shown.delete(mark.id);
    const { news, host, bread, letter } = mark.id;
    if (letter) return this.g.hint?.(`There is a letter on its leg. ${spoken(letter, id => this.trade.node[id]?.name ?? 'somewhere', this.trade)}`, 9), { kind: 'pigeon', bird: mark.id.bird }; // prettier-ignore
    this.g.hint?.(news?.by === 'you' ? 'There is a letter on its leg. It is about you.' : news ? 'There is a letter on its leg. Somebody has been robbed.' : host ? 'There is a letter on its leg. It says that soldiers are coming.' : bread ? 'There is a letter on its leg. It asks for bread.' : 'There is a letter on its leg.', 5); // prettier-ignore
    return { kind: 'pigeon', bird: mark.id.bird };
  }
}
