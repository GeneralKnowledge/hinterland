// People who have gone to live in the wild, as someone finds them: round their fire at night, hunting on hands and feet, asleep under branches by day. What
// sort of people they are is not written here. base/bands.js lets it happen, or whoever else hands over a card of the same shape (g.village.wild), and
// everything seen and heard follows from its `ways`: what skins they wear, what they are painted with, whether they dance, stamp or keep still, under
// which moon, whether they call, and whether they have come to run like the animal they keep to.
// Whoever is playing can be taken in. Then they run on all fours as well, bite and leap instead of striking, have a pack that comes when they howl,
// and can use no tool, weapon or door of anybody's until they stand up again.
import { GEAR, SKINS, WEAR, WILD, guise, Crowd } from 'base/crowd.js';
import { JAWS } from 'base/arms.js';
import { hunt, follow } from 'base/pack.js';
import { gathers, site, BEASTS } from 'base/bands.js';
import { heavens } from 'base/moon.js';
import { dens, DRUMS, AT } from 'base/camp.js';
import { plan, at as during, yardAt, living } from 'base/campday.js';
import { TIERS } from 'base/trade.js';
import { bearing, YEAR } from 'base/world.js';
import { hash, lerp } from 'base/random.js';
import { DAY } from './peoples.js';
import { sample, water } from './map.js';
import { rite, voices, ROUND, CALL, BPM, R } from './gathering.js';

const TAG = 923,
  SEEN = 255,
  SLOT = 0.05, // how long somebody keeps at one thing, in days
  DUSK = 0.655,
  LATE = 0.93, // from when to when they gather
  DYES = [8, 10, 11, 9],
  any = (l, a, b = 0) => l[Math.floor(hash(a, b, 1541) * l.length) % l.length],
  num = i => (typeof i === 'number' ? i : 5e4 + (parseInt(String(i).replace(/\D/g, ''), 10) || 0)),
  part = d => d - Math.floor(d),
  flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Wild {
  constructor(g) {
    Object.assign(this, {
      g,
      met: new Map(),
      pack: [],
      heard: new Map(),
      wait: 0,
      joined: {},
      angry: new Map(),
      days: new Map(),
    });
    const you = f => this.of(f)?.own ?? 0,
      world = (this.world = {
        tag: TAG,
        s: {
          people: {},
          folks: {},
          parties: [],
          log: [],
          marks: [],
          places: {},
          roads: {},
          you: {},
          hour: 0,
        },
        set: { folks: {} },
        at: () => [],
        abroad: () => true,
        kin: () => 'human',
        age: p => -p.born,
        def: f => ((this.defs ??= new Map()).get(f) ?? this.defs.set(f, { name: 'people of the wild', wants: {}, arms: 0, dye: 8, sign: 3, unarmed: true, get pack() { return (this.of()?.ways.fours ?? 0) > 0.3; }, of: () => this.of(f) }).get(f)), // prettier-ignore
        leader: () => null,
        fighters: () => [],
        own: you,
        you,
        wrong: () => {},
        strike: (p, hurt) => this.#struck(p, hurt),
        talk: (o, n) => this.#say(o, n),
      });
    void world;
  }
  get bands() {
    const b = this.g.roads.trade?.bands;
    if (b && b !== this.had) {
      this.had = b;
      // nobody packs up while somebody is looking
      b.held = o => this.g.roads.watching && flat(o, this.g.st) < SEEN + 60;
      this.pack = [];
    }
    return b;
  }
  // All there are, whoever thought of them.
  cards() {
    // those of Birchholt and Ashcote who leave over what they believe look for a glade as well
    const faith = this.g.village?.L?.faith;
    if (faith && !faith.site)
      faith.site = (from, group) =>
        site({ near: from, from: 300, to: 1500, seed: Math.floor(97 * hash(num(group.id ?? 0), 1, 1553)), glades: this.g.roads.trade.set.glades ?? [], taken: this.bands?.list }); // prettier-ignore
    return [
      ...(this.bands?.list ?? []),
      ...(this.g.village?.wild?.() ?? []),
      ...(this.film ? [this.film] : []),
    ];
  }
  of(id) {
    return this.cards().find(b => b.id === id);
  }
  // Seconds since these people's evening began to count, the same for everybody: a film says it itself.
  #secs(b, day) {
    return b.film ? b.film.secs : (day % 64) * DAY;
  }
  gathering(b, day) {
    if (b.film) return true;
    const p = part(day);
    return p > DUSK && p < LATE && gathers(b.ways, this.bands ? this.bands.sky(day) : day);
  }
  // The yaw that looks at the moon, or at where it would be.
  #moon(day) {
    const { moon } = heavens(this.bands ? this.bands.sky(day) : day);
    return Math.atan2(-moon[0], -moon[2]);
  }
  yaw(b) {
    return b.yaw ?? hash(Math.round(b.x), Math.round(b.z), 1543) * 6.283;
  }

  // ---------------------------------------------------------------- where each of them is
  // From the fire and turned with the camp, to a place in the world.
  #out(b, x, z) {
    const yaw = this.yaw(b),
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    return [b.x + x * c + z * s, b.z - x * s + z * c];
  }
  // What the ground is like round a camp, for campday.js: looked at once, for as long as they stay.
  #land(b) {
    if (b.film) return {};
    const k = [b.id, Math.round(b.x), Math.round(b.z)].join();
    if (this.lands?.k !== k) {
      const dry = (x, z) => {
          const [X, Z] = this.#out(b, x, z);
          return sample(X, Z) > water(X, Z) + 0.25;
        },
        land = { dry, high: (x, z) => sample(...this.#out(b, x, z)), water: null };
      for (let r = 26; r < 190 && !land.water; r += 6)
        for (let i = 0; i < 40 && !land.water; i++) {
          const a = i * 0.157;
          if (dry(Math.sin(a) * r, Math.cos(a) * r)) continue;
          let q = r;
          while (q > r - 7 && !dry(Math.sin(a) * q, Math.cos(a) * q)) q -= 0.4;
          land.water = [Math.sin(a) * q, Math.cos(a) * q];
        }
      this.lands = { k, land };
    }
    return this.lands.land;
  }
  #danced(b, day) {
    return gathers(b.ways, (this.bands ? this.bands.sky(day) : day) - 1);
  }
  // Their working day, made once when it is first asked for, so that nobody is somewhere else all of a sudden when one of them is gone.
  plan(b, day) {
    const D = Math.floor(day),
      had = this.days.get(b.id);
    if (had?.day === D && had.x === b.x) return had.P;
    const P = plan(b, D, {
      wake: this.#danced(b, D) ? 0.15 : 0.05,
      gathers: gathers(b.ways, this.bands ? this.bands.sky(D) : D),
      land: this.#land(b),
    });
    if (this.days.size > 12) this.days.clear();
    this.days.set(b.id, { day: D, x: b.x, P });
    return P;
  }
  // What one of them is at during one stretch of the evening or the night: [x, z, more], from the fire and turned with it. By day the plan says it.
  #spot(b, i, k, day) {
    const p = part(k * SLOT + SLOT / 2),
      n = b.men.length,
      a = (i / n) * 6.283 + 0.4;
    if (b.home && !b.film) return null;
    if (this.#light(b, k, day)) {
      const o = during(this.plan(b, day), num(b.men[i].i), part(day));
      return o && [o.x, o.z, o];
    }
    if (p > DUSK - 0.02 && p < 0.82)
      return [Math.sin(a) * 3.1, Math.cos(a) * 3.1, { act: 'sit-ground-idle', sit: 1, yaw: a }];
    const l = dens(n),
      [x, z, y] = l[i % l.length],
      s = i < l.length ? -0.5 : 0.5;
    return [
      x + Math.cos(y) * s,
      z - Math.sin(y) * s,
      { act: 'sleeping', yaw: y + Math.PI / 2, asleep: true },
    ];
  }
  #light(b, k, day) {
    const p = part(k * SLOT + SLOT / 2);
    return p < DUSK - 0.02 && p > (this.#danced(b, day) ? 0.16 : 0.05);
  }
  // One of the young: with the others by day, by the fire but out of the way in the evening, and early in bed.
  child(b, i, day) {
    const p = part(day),
      yaw = this.yaw(b);
    let o;
    if (p < DUSK) o = during(this.plan(b, day), num(b.young[i].i), p);
    else {
      const l = dens(b.men.length),
        [x, z, y] = l[(i + 1) % l.length],
        a = 0.55 + i * 0.5,
        A = [Math.sin(a) * 7.6, Math.cos(a) * 7.6],
        k = Math.min(1, Math.max(0, ((p - 0.79 - 0.01 * i) * DAY * 1.2) / Math.hypot(x - A[0], z - A[1])));
      o =
        k >= 1
          ? { x, z, act: 'sleeping', yaw: y + Math.PI / 2 }
          : { x: lerp(A[0], x, k), z: lerp(A[1], z, k), ...(k > 0 ? { yaw: Math.atan2(A[0] - x, A[1] - z) } : { yaw: a, act: this.gathering(b, day) ? 'clapping' : 'sit-ground-idle', sit: 1 }) }; // prettier-ignore
    }
    if (!o) return null;
    const [x, z] = this.#out(b, o.x, o.z);
    return { ...o, x, z, yaw: o.yaw + yaw };
  }
  where(b, i, day, moon) {
    if (b.film?.act) return b.film.act(i, b.film.secs);
    if (b.men[i].out) return null;
    const n = b.men.length,
      id = num(b.men[i].i),
      drummers = this.drummers(b),
      yaw = this.yaw(b),
      gather = this.gathering(b, day),
      off = b.film ? 0 : 0.012 * hash(id, 1, 1546),
      k = Math.floor((day + off) / SLOT),
      t0 = k * SLOT - off,
      at = (k, d) => {
        const p = part(k * SLOT + SLOT / 2);
        if (
          b.film ||
          (gather &&
            p > DUSK - 0.02 &&
            p < LATE + 0.02 &&
            this.gathering(b, Math.max(d, Math.floor(d) + DUSK + 0.01)))
        ) {
          // prettier-ignore
          const s = this.#secs(b, d);
          if (i < drummers) {
            const [x, z] = DRUMS[i];
            return [
              x,
              z,
              { act: 'drumming', yaw: 0, gear: GEAR.drum, beats: (s * (b.film?.bpm ?? BPM)) / 60 },
            ];
          }
          const o = rite(b.ways, i - drummers, n - drummers, s, { moon: moon - yaw, bpm: b.film?.bpm });
          return [o.x, o.z, o];
        }
        return this.#spot(b, i, k, d);
      },
      B = at(k, day);
    if (!B) return null;
    if (!b.film && this.#light(b, k, day)) {
      const [x, z] = this.#out(b, B[0], B[1]),
        o = B[2];
      return { ...o, x, z, yaw: (o.yaw ?? 0) + yaw, tree: Math.hypot(B[0], B[1]) > 19 };
    }
    const A = b.film ? B : (at(k - 1, t0) ?? B),
      far = Math.hypot(B[0] - A[0], B[1] - A[1]),
      v = B[2].fours ? 3.4 : 1.3,
      u = far < 0.6 ? 1 : Math.min(1, ((day - t0) * DAY * v) / far);
    const x = lerp(A[0], B[0], u),
      z = lerp(A[1], B[1], u),
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      going = u < 1,
      { x: _x, z: _z, ...more } = B[2];
    return {
      busy: gather && !!B[2].beats,
      ...(going ? { fours: B[2].fours } : more),
      x: b.x + x * c + z * s,
      z: b.z - x * s + z * c,
      yaw: (going ? Math.atan2(A[0] - B[0], A[1] - B[1]) : (more.yaw ?? 0)) + yaw,
    };
  }
  // ---------------------------------------------------------------- how they look
  #person(b, m) {
    const id = num(m.i),
      { people } = this.world.s;
    let p = people[id];
    if (!p || p.name !== m.n)
      p = people[id] = {
        id,
        name: m.n,
        job: 'wild',
        home: null,
        bold: 0.3 + 0.7 * hash(id, 2, 1547),
        born: -(m.age ?? 19 + 34 * hash(id, 3, 1547)),
        grudge: {},
        parents: [],
        dye: b.ways.dye ?? DYES[id % 4],
      };
    p.folk = b.id;
    p.m = m;
    p.health = Math.max(0, m.hp === undefined ? 1 : m.hp / TIERS[m.tier ?? 1].hp);
    return p;
  }
  // new: somebody who only just came still looks like where they came from.
  dress(ways, id, since = -99, day = 0, first = false, made = undefined) {
    const has = (k, q) => hash(id, q, 1548) < (ways[k] ?? 0),
      raw = day - since > 12 || made !== undefined,
      { wear, ...body } = raw ? guise(id, { sign: ways.sign, skins: ways.skins ?? 0, first }) : { wear: 0 };
    return {
      ...body,
      worn: wear,
      hood: !raw ? 0 : ways.ink && has('paint', 2) ? WILD[ways.ink] : WILD.none,
      able: has('fours', 3), // whether this one goes on all fours
    };
  }
  #beats(o) {
    // a dance keeps time: so many beats to one time through it
    if (o.beats === undefined || !o.act || !this.g.stage.moves?.has(o.act)) return o;
    const long = this.g.stage.moves.long(o.act),
      n = Math.max(2, 2 * Math.round((long * BPM) / 120));
    return { ...o, at: ((o.beats % n) / n) * long };
  }
  // Called while the roads are peopled (wayfarers.js): bodies, and the fire they are round.
  show(add, day) {
    const { roads, stage } = this.g,
      { eye } = stage;
    this.day = day;
    this.world.s.hour = day * 24;
    const moon = this.#moon(day);
    for (const b of this.cards()) {
      const far = Math.hypot(b.x - eye.x, b.z - eye.z);
      if (far > SEEN + 270) continue; // whoever hunts or scouts goes that far from the fire
      const gather = this.gathering(b, day),
        big = this.big(b);
      if (far < SEEN + 60 && b.ways.fire !== false && (!b.home || gather))
        roads.fires.push({ x: b.x, y: roads.up(b.x, b.z) + (gather ? 0.5 * big : 0), z: b.z, wide: gather ? 1.4 + 1.3 * big : 1.2, hot: gather ? 1.2 : 0.8 }); // prettier-ignore
      b.men.forEach((m, i) => {
        if (this.pack.some(o => o.m === m)) return;
        const o = this.where(b, i, day, moon);
        if (!o || Math.hypot(o.x - eye.x, o.z - eye.z) > 260) return;
        if (o.tree) this.#between(o);
        if (o.watch) this.#watches(b, o);
        const p = this.#person(b, m),
          { able, ...d } = this.dress(b.ways, p.id, m.since, day, i === this.first(b), m.made),
          worn = d.worn | (m.pelt ? SKINS[m.pelt] : 0) | (m.scar ? WEAR.scar : 0);
        add(this.world, p, this.#beats({ gear: GEAR.none, ...d, worn, ...b.film?.look?.(i), ...o, fours: !!o.fours && (!!b.film || able) && b.ways.fours > 0.3, doing: 'wild' })); // prettier-ignore
      });
      if (b.home || b.film) continue;
      (b.young ?? []).forEach((m, i) => {
        const o = m.out ? null : this.child(b, i, day);
        if (!o) return;
        const p = this.#person(b, m);
        p.born = -(m.age + (day - m.since) / YEAR);
        const { wear: _w, tall: _t, build: _b, ...d } = guise(p.id, { sign: b.ways.sign, skins: 0.4 * (b.ways.skins ?? 0) });
        add(this.world, p, { gear: GEAR.none, ...d, ...o, fours: !!o.fours, doing: 'wild' });
      });
    }
    for (const o of this.pack) {
      const p = this.#person(o.b, o.m),
        { able: _, ...d } = this.dress(o.b.ways, p.id);
      add(this.world, p, { ...d, x: o.x, z: o.z, yaw: o.yaw, fours: true, wind: o.wind, gear: GEAR.none, doing: 'pack', net: { pack: true } }); // prettier-ignore
    }
  }
  // Round the trees that stand in the way.
  #between(o) {
    for (const { d } of this.g.grove.around(o.x, o.z, 1.2)) {
      const c = Math.hypot(o.x - d.x, o.z - d.z) || 1;
      if (c < 0.9) {
        o.x = d.x + ((o.x - d.x) / c) * 0.9;
        o.z = d.z + ((o.z - d.z) / c) * 0.9;
      }
    }
  }
  // Whoever keeps watch looks at whoever comes.
  #watches(b, o) {
    const { st } = this.g,
      d = Math.hypot(o.x - st.x, o.z - st.z);
    if (d < 45 && !b.in) o.yaw = Math.atan2(o.x - st.x, o.z - st.z);
    if (d < 34 && !b.in && this.met.get('watch' + b.id) !== Math.floor(this.day)) {
      this.met.set('watch' + b.id, Math.floor(this.day));
      this.alarm = { x: o.x, z: o.z, call: b.ways.call > 0.15, b };
    }
  }
  drummers({ ways, men }) {
    return ways.drums > 0.3 && men.length > 4 ? (men.length > 8 ? 2 : 1) : 0;
  }
  // Who leads: whoever has been there longest and does not drum.
  first(b) {
    return this.drummers(b);
  }
  big(b) {
    return b.ways.night && b.ways.fire !== false ? Math.min(1, 0.35 + b.men.length / 14) : 0;
  }
  // The camps themselves, for base/works.js.
  standing(at) {
    const day = this.day ?? this.g.date();
    return this.cards()
      .filter(b => !b.home && flat(b, at) < 420)
      .flatMap(b => {
        const big = Math.round(this.big(b) * 4) / 4,
          sign = b.ways.sign ?? null,
          drums = b.ways.drums > 0.3;
        const camp = { id: 'wild' + b.id, kind: 'wild', x: b.x, z: b.z, yaw: this.yaw(b), done: 1, sign, big, drums, many: b.men.length, sig: [sign, big, drums, dens(b.men.length).length, Math.round(b.x)].join('.') }; // prettier-ignore
        if (b.film) return [camp];
        const y = yardAt(this.plan(b, day), b, part(day));
        return [camp, { id: 'yard' + b.id, kind: 'yard', x: b.x, z: b.z, yaw: this.yaw(b), done: 1, ...y, sig: [y.kill, y.beam, y.wood, y.skins, y.racks.map(r => (r === undefined ? '-' : +(r > 0.34))).join(''), Math.round(b.x)].join('.') }]; // prettier-ignore
      });
  }

  // ---------------------------------------------------------------- what is heard, also from far beyond where they are seen
  #sound(dt, day) {
    const { nature, st } = this.g;
    if (!nature?.ready) return;
    for (const b of this.cards()) {
      const d = flat(b, st);
      if (d < 260 && !b.film && !b.home) this.#lesson(b, day);
      if (d > 1100 || !this.gathering(b, day)) {
        this.heard.delete(b.id);
        continue;
      }
      const s = this.#secs(b, day),
        was = this.heard.get(b.id) ?? s;
      this.heard.set(b.id, s);
      if (s <= was || s - was > 2) continue;
      const y = this.g.roads.up(b.x, b.z) + 1.5,
        t = s % ROUND,
        t0 = was % ROUND,
        turn = Math.floor(s / ROUND),
        n = b.men.length;
      // Not every time: a wood in which somebody howls twice a minute is no longer a quiet one.
      if (b.film || hash(turn, num(b.men[0]?.i ?? 1), 1549) < 0.55)
        for (const [i, at] of voices(b.ways, n))
          if (t0 < at && t >= at)
            nature.strike('howl', { x: b.x + Math.sin(i) * R, y, z: b.z + Math.cos(i) * R, loud: i ? 0.7 : 1 }, 0.6 + 0.18 * hash(i, num(b.men[0].i), 1550)); // prettier-ignore
      if (b.ways.drums > 0.3 && d < 260 && n > 4 && t < CALL) {
        const q = 30 / (b.film?.bpm ?? BPM), // half beats: low, nothing, low, high ...
          k = Math.floor(s / q);
        if (k !== Math.floor(was / q)) {
          const l = [1, 0, 0.45, 0.6, 1, 0.45, 0.6, 0][((k % 8) + 8) % 8];
          if (l)
            nature.strike(
              'drum',
              { x: b.x, y: y - 1, z: b.z, loud: l * b.ways.drums },
              l === 1 ? 0.36 : 0.47,
            );
        }
      }
    }
  }

  // The young learn to call, and one of the old shows them.
  #lesson(b, day) {
    const u = part(day),
      was = this.taught ?? u;
    this.taught = u;
    if (u <= was || u - was > 0.002) return;
    for (const c of this.plan(b, day).howls ?? [])
      if (was < c.u && u >= c.u) {
        const [x, z] = this.#out(b, -4.4, 7.4);
        this.g.nature.strike('howl', { x, y: this.g.roads.up(x, z) + (c.small ? 0.9 : 1.5), z, loud: c.small ? 0.35 : 0.5 }, c.small ? 1.15 : 0.7); // prettier-ignore
      }
  }
  // The deer of a hunt, for as long as somebody is there to see it: it feeds, it runs, it lies there until they lift it.
  #quarry(dt, day) {
    const { woods, stage } = this.g,
      { beasts } = woods,
      u = part(day),
      { eye } = stage;
    let on = null;
    for (const b of this.bands.list) {
      if (Math.hypot(b.x - eye.x, b.z - eye.z) > SEEN + 230) continue;
      const K = this.plan(b, day).kill;
      if (K && u > K.u - 0.03 && u < K.up + 0.004) on = { b, K };
    }
    const q = this.deer;
    if (q && (!on || on.b.id !== q.id)) {
      beasts.let(q.o);
      this.deer = null;
    }
    if (!on) return;
    const { K, b } = on,
      [x, z] = this.#out(b, K.x, K.z),
      a = K.yaw,
      left = (K.u - u) * DAY,
      RUN = 2.6;
    if (!this.deer) {
      const back = left > RUN ? 13 : 0;
      this.deer = { id: b.id, o: beasts.lead(x + Math.sin(a) * back, z + Math.cos(a) * back, a) };
      if (left <= 0) beasts.fell(this.deer.o);
      return;
    }
    const { o } = this.deer;
    if (o.fall) return;
    if (left <= 0) return beasts.fell(o);
    if (left > RUN) beasts.drive(o, dt, 0, a, left > 5 ? 1 : 0);
    else {
      const d = Math.hypot(o.x - x, o.z - z);
      beasts.drive(o, dt, Math.min(9, d / Math.max(0.2, left) + 1.2), Math.atan2(o.x - x, o.z - z), 0);
    }
  }

  // ---------------------------------------------------------------- meeting them
  update(dt, { day, playing }) {
    const { g } = this,
      { st, roads } = g;
    if (!this.bands) return;
    this.#sound(dt, day);
    this.#self(dt);
    this.#hunt(dt, playing);
    this.#quarry(dt, day);
    if (this.alarm) this.#alarmed();
    if (!playing || st.out || g.flight.on || g.inside()) return;
    if ((this.wait -= dt) > 0) return;
    const past = 0.25 - this.wait;
    this.wait = 0.25;
    this.#flee();
    const b = this.cards()
      .filter(b => !b.film)
      .sort((p, q) => flat(p, st) - flat(q, st))[0];
    this.near = b && flat(b, st) < 60 ? b : null;
    if (!this.near) return;
    const d = flat(b, st),
      here = roads.people.list.filter(o => o.world === this.world && o.p.folk === b.id && !o.dead),
      awake = here.filter(o => o.act !== 'sleeping'),
      own = b.own ?? 0,
      night = part(day) > 0.64,
      name = roads.trade.s.names?.[b.id] ?? b.name;
    if (here.length && d < 42 && !this.met.has(b.id)) {
      this.met.set(b.id, day);
      b.met ??= Math.floor(day);
      g.hint(this.#sight(b, name), 7);
    }
    if (here.some(o => roads.people.fray.get(o.id)?.foe === 'you')) return;
    const mine = st.savage?.id === b.id,
      v = Math.hypot(g.body.vx, g.body.vz),
      cold = (b.ways.guests ?? 0) < -0.3 && own < 0.2 && !b.in;
    if (mine || !awake.length) return;
    // An enemy is hunted, by night from further off. Anybody else is growled at first, for running in or for coming close when nobody is wanted.
    if (own < -0.45 && d < (night && b.ways.fours > 0.3 ? 58 : 20))
      return this.#rise(b, here, 'They remember you.');
    const bad = (d < 15 && v > 3.3 && own < 0.5) || (cold && d < 9);
    this.strain = Math.max(0, (this.strain ?? 0) + (bad ? past : -0.5 * past));
    if (this.strain > 0.2 && !this.warned) {
      this.warned = true;
      const o = awake.sort((p, q) => p.d - q.d)[0];
      this.growls = { id: o.id, t: 1.6 };
      g.nature?.strike('roar', { x: o.x, y: o.y + 1.4, z: o.z, loud: 0.8 });
      g.hint(cold ? 'One of them growls at you. Nobody is wanted here.' : 'They stop what they are doing. One of them growls. Go slowly.', 5); // prettier-ignore
    } else if (!this.strain) this.warned = false;
    if (this.strain > (cold ? 5 : 2.6)) {
      b.own = Math.min(own, -0.2);
      this.#rise(b, here, b.ways.fours > 0.3 ? 'They drop to their hands and spread out round you.' : 'They have had enough of you.'); // prettier-ignore
    }
  }
  // The one on watch has seen somebody.
  #alarmed() {
    const { x, z, call, b } = this.alarm,
      { nature, hint, roads } = this.g;
    this.alarm = null;
    if ((b.own ?? 0) > 0.5) return;
    if (call) nature?.strike('howl', { x, y: roads.up(x, z) + 1.4, z, loud: 0.6 }, 1.0);
    hint(call ? 'Somebody up there has seen you. One short call, and the camp knows.' : 'Somebody is standing between the trees, looking at you.', 5); // prettier-ignore
  }
  #sight(b, name) {
    const { ways } = b,
      A = { wolf: 'wolves', stag: 'stags', bear: 'bears', raven: 'ravens' }[ways.sign],
      l = [];
    if (A && ways.skins > 0.3) l.push(`in the skins of ${A}`);
    if (ways.ink && ways.paint > 0.35) l.push(`painted with ${{ ash: 'ash', clay: 'clay', red: 'something red', blue: 'something blue' }[ways.ink]}`); // prettier-ignore
    const what = `People living in the wood${l.length ? ', ' + l.join(' and ') : ''}.`;
    return name && !name.startsWith('the runaways') ? `${what} These must be ${name}.` : what;
  }
  #rise(b, here, words) {
    const { people } = this.g.roads;
    this.strain = 0;
    this.warned = false;
    this.g.hint(words, 5);
    for (const o of here.slice(0, 5)) people.rouse(o, o.world.age(o.p) < 60 ? 'fight' : 'flee');
  }
  #struck(p, hurt) {
    const b = this.of(p.folk),
      { m } = p;
    if (!b) return false;
    const dead = this.bands.of(b.id)
      ? this.bands.hit(b, m, hurt)
      : ((m.hp = (m.hp ?? 0.95) - hurt), m.hp <= 0.05);
    p.health = Math.max(0, m.hp / TIERS[m.tier ?? 1].hp);
    bearing.of?.wicked(dead ? 0.12 : 0.03);
    if (this.g.st.savage?.id === b.id)
      this.leave('You have struck one of your own. They want nothing more to do with you.');
    if (dead) p.dead = this.g.date();
    return dead;
  }
  // Knocked down by them. They are hungry; coin is nothing to them.
  beaten(o) {
    if (o?.world !== this.world) return null;
    const { bag } = this.g.st,
      b = this.of(o.p.folk),
      n = bag.food;
    bag.food = 0;
    if (b?.food !== undefined) b.food += n;
    if (b) b.own = Math.max(b.own ?? 0, -0.3); // for them it is over
    return n
      ? 'The food is gone. Everything else you had is still there.'
      : 'There are marks of teeth on your sleeve.';
  }

  // ---------------------------------------------------------------- what can be done there: [{ d, label, act }]
  hands(st) {
    const l = [],
      { g, near: b } = this,
      day = g.date(),
      { savage } = st;
    if (savage)
      for (const o of g.woods.beasts.dead ?? [])
        if (o.meat && flat(o, st) < 2.6) l.push({ d: 0.1, label: 'Eat', act: () => this.#eat(o) });
    if (!b || !b.men.length || g.crowd.hunted || (b.own ?? 0) < -0.45) return l;
    const d = flat(b, st),
      by = g.roads.people.list.some(o => o.world === this.world && !o.dead && Math.hypot(o.x - st.x, o.z - st.z) < 3.2), // prettier-ignore
      real = !!this.bands.of(b.id);
    if (by && real && st.bag.food > 0 && !savage) {
      const n = Math.min(4, st.bag.food);
      l.push({
        d: 0.8,
        label: `Give them food (${n})`,
        act: () => {
          st.bag.food -= n;
          this.bands.fed(b, n);
          g.hint(any(['They take it without a word, and share it out to the last crumb.', 'One of them smells it first. Then it is gone.', 'Somebody touches your sleeve, very lightly.'], Math.floor(day * 50)), 5); // prettier-ignore
        },
      });
    }
    if (d < 9.5 && this.gathering(b, day) && !savage) {
      const { ways } = b,
        k = `${b.id},${Math.floor(day)}`,
        done = this.joined[k] ?? 0,
        calls = ways.call > 0.15;
      if (done < 2)
        l.push({
          d: 0.9,
          label: calls ? 'Howl with them' : ways.rite === 'still' || ways.rite === 'kneel' ? 'Be still with them' : 'Dance with them', // prettier-ignore
          act: () => {
            if (calls) this.howl();
            else g.one.play(ways.rite === 'still' || ways.rite === 'kneel' ? 'kneel' : 'dance-simple', {});
            this.joined[k] = done + 1;
            b.own = Math.min(1, (b.own ?? 0) + 0.2);
            if (!done) return g.hint(calls ? 'It comes out thin. Two of them turn round. Then somebody answers.' : 'They look at you, and make a little room.', 5); // prettier-ignore
            const wanted = (ways.guests ?? 0) + b.own > -0.1;
            if (wanted && real && !b.in) {
              this.bands.takeIn(b);
              g.hint(this.can(b) ? 'They make room for you as if you had always been there. You could stay, and be as they are.' : 'They make room for you as if you had always been there. You will be welcome at this fire.', 8); // prettier-ignore
            } else if (!wanted)
              g.hint('They let you. That is all, for tonight. They look thin; food might help.', 5);
          },
        });
    }
    if (d < 9.5 && b.in && !savage && this.can(b))
      l.push({ d: 1, label: 'Become one of them', act: () => this.join(b) });
    return l;
  }
  can(b) {
    return (b.ways.fours ?? 0) > 0.3;
  }

  // ---------------------------------------------------------------- being one of them
  join(b) {
    const { st, hint } = this.g;
    st.savage = { id: b.id, since: this.g.date(), ways: structuredClone(b.ways) };
    st.sword = 0;
    this.g.sound.whoosh?.();
    hint('You leave everything you carried under a root, and go down on your hands. Run. Strike leaps. Howl, and they come. Tools are nothing to you now; “What you have” is the way back.', 12); // prettier-ignore
  }
  leave(words = 'You stand up. Your hands hurt. What you left under the root is still there.') {
    const { st } = this.g,
      b = this.bands?.of(st.savage?.id);
    if (b) this.bands.leaves(b);
    st.savage = null;
    this.pack = [];
    st.sword = st.arms[0] ?? 0;
    this.g.hint(words, 7);
  }
  // Wolves leave alone whoever is of their kind, or smells of it.
  spared() {
    const { savage } = this.g.st;
    return savage?.ways.sign === 'wolf' || (this.bands?.list ?? []).some(b => b.in && b.ways.sign === 'wolf');
  }
  howl() {
    const { st, nature, one } = this.g;
    this.calling = 3.4;
    if (!st.savage) one.play('cheer-two-arms', { arms: true, rate: 0.6 });
    nature?.strike('howl', { x: st.x, y: st.y + 1.6, z: st.z, loud: 0.9 }, 0.72);
  }
  // Those who are near enough come running, from behind, and stay until the morning after.
  call() {
    this.howl();
    const { st, hint } = this.g,
      b = this.bands.of(st.savage.id);
    if (!b) return hint('Nobody answers. They are gone.', 5);
    if (this.pack.length) return hint('They are here.', 2);
    const d = flat(b, st);
    if (d > 2600) return hint('You listen for a long time. Nobody is near enough to have heard.', 5);
    this.coming = { t: Math.min(16, 3 + d / 110), b };
    hint('Far off, somebody answers.', 4);
  }
  #come({ b }) {
    const { st } = this.g,
      hold = this.g.date() + 0.4;
    this.pack = [...b.men]
      .sort((p, q) => (q.hp ?? 1) - (p.hp ?? 1))
      .slice(0, 5)
      .map((m, i) => {
        const a = st.yaw + (i - 2) * 0.32;
        return { m, b, x: st.x + Math.sin(a) * 34, z: st.z + Math.cos(a) * 34, yaw: st.yaw, until: hold };
      });
  }
  // Whom they are after: whoever means harm, whoever was just leapt at, or the deer that was.
  #hunt(dt, playing) {
    const { st, crowd, fight, body } = this.g;
    if (this.coming && (this.coming.t -= dt) < 0) {
      this.#come(this.coming);
      this.coming = null;
    }
    if (!this.pack.length) return;
    this.pack = this.pack.filter(o => o.b.men.includes(o.m) && this.day < o.until && Math.hypot(o.x - st.x, o.z - st.z) < 150); // prettier-ignore
    if (!st.savage || !playing) return;
    if (fight.t < 0.7 && fight.mark && !fight.mark.low)
      this.quarry = { of: fight.mark.of, id: fight.mark.id, t: 0 };
    const marks = crowd.marks(st, 48),
      q = this.quarry,
      due = q && (q.t += dt) < 25 && marks.find(m => m.id === q.id && m.of === q.of && !m.low),
      prey = due || marks.filter(m => m.foe).sort((a, b) => flat(a, st) - flat(b, st))[0];
    if (!prey) this.quarry = null;
    const run = Math.hypot(body.vx, body.vz) > 5 ? 10 : 8.8;
    if (!prey)
      follow(this.pack, { x: st.x, z: st.z, yaw: this.g.one.yaw, vx: body.vx, vz: body.vz }, dt, run);
    else {
      const w = this.last?.id === prey.id && dt > 0 ? [(prey.x - this.last.x) / dt, (prey.z - this.last.z) / dt] : [0, 0]; // prettier-ignore
      this.last = { id: prey.id, x: prey.x, z: prey.z };
      const fast = Math.hypot(...w) < 14 ? 1 : 0;
      for (const o of hunt(this.pack, { x: prey.x, z: prey.z, vx: w[0] * fast, vz: w[1] * fast }, dt, {
        run: prey.prey ? 10.5 : 8.8,
      }))
        // prettier-ignore
        crowd.struck({ x: o.x, z: o.z }, o.yaw, 2.6, 0.16 + 0.1 * Math.random(), prey);
    }
    for (const o of this.pack)
      for (const { d } of this.g.grove.around(o.x, o.z, 1.2)) {
        const c = Math.hypot(o.x - d.x, o.z - d.z) || 1;
        if (c < 0.9) {
          o.x = d.x + ((o.x - d.x) / c) * 0.9;
          o.z = d.z + ((o.z - d.z) / c) * 0.9;
        }
      }
  }
  // A bear is dead, and a pack was in it: one of them will wear it. False if this was nobody's doing but one's own.
  bear() {
    const { st, hint } = this.g,
      b = this.bands?.of(st.savage?.id),
      m = b && this.pack.find(o => !o.m.pelt)?.m;
    if (!m) return false;
    this.bands.bear(b, m, undefined, true);
    hint(`The bear is dead. ${m.n} is already cutting the skin off it.`, 6);
    return true;
  }
  #eat(o) {
    const { st, hint } = this.g,
      b = this.bands.of(st.savage.id);
    if (b) b.food += o.meat;
    st.hp = 1;
    o.meat = 0;
    o.gone = Math.max(o.gone, 840);
    hint(
      this.pack.length
        ? 'You eat first. They wait until you look away.'
        : 'It is warm. You do not think about it.',
      5,
    );
  }
  // Nobody stays to talk to somebody who comes at them on hands and feet.
  #flee() {
    const { st, body } = this.g;
    if (!st.savage || Math.hypot(body.vx, body.vz) < 2.5) return;
    for (const { people } of this.g.folk())
      for (const o of people.list)
        if (
          o.d < 11 &&
          o.world !== this.world &&
          !o.dead &&
          !o.fray &&
          o.p.job !== 'guard' &&
          !o.net?.gang &&
          o.world.age(o.p) > 1
        )
          // prettier-ignore
          people.rouse(o, 'flee');
  }
  get on() {
    return !!this.g.st.savage;
  }
  // The body of whoever is playing, for as long as they are one of them: drawn as the others are, in place of the traveller's own.
  #self(dt) {
    const { st, stage, one, body, fight, roads } = this.g,
      { savage } = st;
    this.calling = Math.max(0, (this.calling ?? 0) - dt);
    fight.wild = savage ? JAWS : null;
    if (!savage) {
      if (this.skin) this.skin.show([], dt);
      return;
    }
    st.sword = 0;
    const b = this.bands.of(savage.id);
    if (b) savage.ways = { ...b.ways };
    const U = roads.homes.U;
    this.skin ??= new Crowd(stage, { max: 1, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce });
    const seen = one.mesh.visible,
      v = Math.hypot(body.vx, body.vz),
      leaps = fight.t < fight.time,
      { ways } = savage;
    one.mesh.visible = false;
    if (!seen) return this.skin.show([], dt);
    this.skin.show(
      [
        {
          id: 9.2e7,
          p: { health: 1 },
          x: st.x,
          y: st.y,
          z: st.z,
          yaw: one.yaw,
          tall: 1,
          folk: 8,
          tone: 0.42,
          hood: ways.ink ? WILD[ways.ink] : WILD.none,
          wear: SKINS[ways.sign] ?? 0,
          gear: GEAR.none,
          stoop: 0,
          work: 0,
          sit: 0,
          look: 0,
          fours: !(this.calling > 0) && (v > 2.6 || leaps || fight.people.hunted > 0 || this.pack.length > 0),
          call: this.calling > 0.4 ? 1 : 0,
          wind: leaps && !fight.hit ? fight.lands - fight.t : 0,
          stung: fight.sore > 0.8,
          down: st.out,
        },
      ],
      dt,
    );
  }
  // How much faster than on two legs.
  pace(body) {
    body.jog *= 1.55;
    body.walk *= 1.1;
  }

  // ---------------------------------------------------------------- what they say
  #say({ p }, n) {
    const b = this.of(p.folk),
      { m } = p,
      { ledger } = this.g,
      { trade } = this.g.roads,
      own = b?.own ?? 0;
    if (!b) return '...';
    if (own < -0.4) return any(['Go. While you can.', 'You should not have come back.'], p.id, n);
    const { ways } = b,
      place = id => trade.node[id]?.name ?? 'a village',
      from = place(m.from),
      why = ledger.s.deeds.find(e => e.id === ways.because?.sign),
      l = [
        {
          hungry: `I am from ${from}. There was nothing left to eat there. Here there is at least something to look for.`,
          robbed: `They robbed our cart on the road to ${from}, and nobody came. So I stopped waiting for anybody.`,
          empty: `${from} is where I was born. One morning I counted the smoke. Two houses. I walked.`,
          followed: `In ${from} I had a bed and a door. I heard them one night, over the hills. I could not sleep after that.`,
        }[m.why],
      ];
    if (BEASTS.includes(ways.sign)) {
      const A = { wolf: 'The wolves', stag: 'The stags', bear: 'The bear', raven: 'The ravens' }[ways.sign];
      l.push(
        why?.kind === 'beasts spared'
          ? `${A} came among us one night. They stood as near as you are. They touched nobody.`
          : `We were starving. ${A} left us half of what they had killed. You may say that was chance.`,
      );
      if (ways.skins > 0.3)
        l.push(`We do not kill them for it. We take the skin of one that has died, and it goes on running.`);
      if (ways.fours > 0.3) l.push('It hurts for a month. Then you wonder why anybody stands up.');
    }
    if (ways.night) {
      const day = this.g.date(),
        sky = this.bands.sky(day);
      let k = 0;
      while (k < 9 && !gathers(ways, Math.floor(sky) + k)) k++;
      l.push(`We come together ${{ full: 'when the moon is full', new: 'when there is no moon', every: 'every night' }[ways.night]}. ${ways.night === 'every' ? '' : k === 0 ? 'That is tonight.' : k === 1 ? 'That is tomorrow.' : k < 9 ? `That is in ${k} days.` : ''}`.trim()); // prettier-ignore
    }
    if (!b.name.startsWith('the runaways'))
      l.push(`${b.name[0].toUpperCase()}${b.name.slice(1)}. That is what they call us in the villages. We never called ourselves anything.`); // prettier-ignore
    else l.push('We are not anything. We are some people round a fire.');
    if (b.in) l.push('Sit. You do not have to say anything.');
    else if (b.food !== undefined && b.food < b.men.length) l.push('We have not eaten since yesterday.');
    const all = l.filter(Boolean);
    return all[(n + (p.id % all.length)) % all.length];
  }
  // Lines for “You, and the world”.
  notes() {
    const l = [],
      { savage } = this.g.st;
    if (savage) l.push({ text: `You live with ${this.of(savage.id)?.name ?? 'nobody any more'}, on hands and feet.`, small: 'You cannot use tools, weapons or a market until you stand up again, in “What you have”.' }); // prettier-ignore
    for (const b of this.bands?.list ?? [])
      if (b.met && b.id !== savage?.id)
        l.push({
          text: `${b.name[0].toUpperCase()}${b.name.slice(1)} ${b.in ? 'have taken you in' : (b.own ?? 0) < -0.45 ? 'hunt you' : b.own > 0.3 ? 'are glad to see you' : 'watch what you do'}.`, // prettier-ignore
          mark: b.own ?? 0,
        });
    return l;
  }
  marks() {
    return (this.bands?.list ?? [])
      .filter(b => b.met)
      .map(b => ({ x: b.x, z: b.z, name: b.name[0].toUpperCase() + b.name.slice(1), mark: 'wonder', note: `${b.men.length} people round a fire`, m: 60, dot: 60 })); // prettier-ignore
  }
  // The band that is most worth seeing, on the next night when it gathers: { x, z, day }, or null.
  best(sign) {
    const show = b =>
      (b.ways.sign === sign ? 2 : 0) +
      b.ways.skins +
      b.ways.call +
      (b.ways.night ? 1 : 0) +
      0.05 * b.men.length;
    const b = [...(this.bands?.list ?? [])].sort((p, q) => show(q) - show(p))[0];
    if (!b) return null;
    let day = Math.floor(this.g.date()) + 0.7;
    if (day < this.g.date()) day++;
    for (let i = 0; i < 9 && !this.gathering(b, day); i++) day++;
    return { b, day };
  }
  // For films: a camp of one's own wherever it is wanted, which does what is said at the second that is said. Nothing of it is part of the world.
  //   const f = wild.direct({ x, z, yaw, n: 10, ways: { sign: 'wolf', skins: 1, paint: 1, ink: 'ash', call: 1, drums: 1, fours: 1, rite: 'ring' }, bpm: 108 });
  //   f.at(12.5): twelve and a half seconds into the night (0 run, 14 dance, 27 howl, 36 again)      f.end()
  // act(i, secs), if given, says what each of them does instead of the rite: a place in the world and whatever else a body of crowd.js takes, or null.
  // look(i): how each of them looks, over what their ways would make of them.
  direct({ x, z, yaw = 0, n = 10, ways = {}, bpm = BPM, act = null, look = null }) {
    this.film = {
      id: 'film',
      name: 'the Wolfmen',
      x,
      z,
      yaw,
      own: 1,
      in: true,
      film: { secs: 0, bpm, act, look },
      men: Array.from({ length: n }, (_, i) => ({ i: 8e4 + i, n: 'X' + i, tier: 1, hp: 0.95, since: -99 })),
      ways: { sign: 'wolf', skins: 1, paint: 0.8, ink: 'ash', call: 1, drums: 1, fours: 1, night: 'full', rite: 'ring', guests: 0, fire: true, because: {}, ...ways }, // prettier-ignore
    };
    return { at: s => (this.film.film.secs = s), end: () => (this.film = null) };
  }
}
