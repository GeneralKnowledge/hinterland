// What lives in the forest and belongs to nobody, besides deer and wolves: owls, bats, squirrels, bears. How they behave is in base/wild.js;
// this says where and when, what a bear does to a traveller, and which bears are dead: st.book.wild.bears, { id: day }.
import { Wild } from 'base/wild.js';
import { Small } from 'base/small.js';
import { shore } from 'base/shore.js';
import { cry } from 'base/calls.js';
import { hash, smooth } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { YEAR } from 'base/world.js';
import { glade } from 'weald/js/land.js';
import { shiresNear, brook } from 'weald/js/shire.js';
import { voices } from './nerve.js';
import { ERG, shares, LAKE } from './lands.js';
import { sample, water, deep } from './map.js';

// Trees that owls and squirrels have a use for: none of the bushes and thorns of the dry lands and the heights.
const NOT = new Set(['palm', 'acacia', 'tamarisk', 'mountain pine', 'green alder']);
const woodland = grove => ({
  about: (x, z, r) => grove.about(x, z, r).filter(t => !NOT.has(grove.kinds[t.kind].name)),
  bough: (...a) => grove.bough(...a),
  trunk: (...a) => grove.trunk(...a),
});
const RANGE = 900,
  HEARD = { stag: 90, deer: 40, roar: 60, huff: 22, chuck: 18, squeak: 6, owlet: 26, kewick: 60 },
  SAID = {
    seen: 'A bear. It has seen you too. Stand still, or go back the way you came.',
    warns: 'It is telling you to go. Go slowly.',
    comes: 'It is coming.',
    sleeps: 'Something large is breathing in there, very slowly. Go out the way you came in.',
  };
export class Wilds extends Wild {
  // own: what is different where they live, as base/wild.js asks for it.
  constructor(g, homes, own = {}) {
    const { grove, sky } = g,
      still = () => 1 - smooth(0.1, 0.5, g.air?.rain ?? 0),
      winter = () => (g.date() % YEAR) / (YEAR / 4) >= 3;
    super(
      g.stage,
      homes.U,
      {
        h: sample,
        trees: woodland(grove),
        trunks: (x, z, r) => grove.around(x, z, r).map(e => e.d),
        dark: () => smooth(0.02, -0.12, sky.sun.y),
        wet: (x, z) => water(x, z) > sample(x, z) - 0.1,
        owls: still,
        bats: () => (winter() ? 0 : still()),
        squirrels: () => (winter() ? 0.34 : 1) * still(),
        holes: (x, z, r) => g.treetops?.owls(x, z, r) ?? [],
        dreys: (x, z, r) => g.treetops?.dreys(x, z, r) ?? [],
        // nuts are hidden in autumn and dug up in winter; from midwinter into spring one runs after another
        stores: () => [0, 0, 1, -1][this.season],
        courts: () => ((g.date() % YEAR) / YEAR > 0.68 || (g.date() % YEAR) / YEAR < 0.06 ? 0.4 : 0.06),
        den: (i, j) => this.#den(i, j),
        roost: (x, z) => this.#roost(x, z),
        deep,
        shore: (x, z, r, n) => shore(x, z, r, { wet: deep, h: sample }, n),
        splash: (...a) => g.woods?.wet.at(...a),
        runs: (x, z, r) => g.shoals?.runs(x, z, r) ?? [],
        leap: run => g.shoals.leap(run),
        // one that leaps by, or one that is under its paws; mostly it is quicker than the bear
        catch: (at, leap) => {
          const { shoals } = g,
            b = leap
              ? Math.random() < 0.4
                ? leap.b
                : null
              : Math.random() < 0.6
                ? shoals?.near(at.x, at.z, 1.5)[0]
                : null;
          shoals?.scare(at.x, at.z, 3);
          return b ? { held: shoals.take(b) } : leap || Math.random() > 0.2 ? null : { size: 5 };
        },
        eaten: c => c.held && g.shoals.drop(c.held),
        ...own,
      },
      { share: TOUCH ? 0.6 : 1, say: (what, b) => this.#say(what, b) },
    );
    this.g = g;
    this.told = {};
    this.onBear = (what, b) => {
      if (what === 'dead') return this.#died(b);
      const now = performance.now();
      if (now < (this.told[what] ?? 0)) return;
      this.told[what] = now + 90e3;
      g.hint(
        b.mum || !this.#cubs(b)
          ? SAID[what]
          : what === 'seen'
            ? 'A bear, with young. Do not go near them.'
            : SAID[what],
        6,
      );
    };
  }
  get dens() {
    const w = (this.g.st.book.wild ??= {});
    return (w.bears ??= {});
  }
  #cubs(b) {
    return [...this.bears.values()].find(e => e?.b === b)?.kids.length ?? 0;
  }
  // Whether that one is dead, and nobody has taken its place yet.
  gone(id) {
    return this.g.date() - (this.dens[id] ?? -1e9) < 2 * YEAR;
  }
  #died(b) {
    if (b.id) this.dens[b.id] = Math.floor(this.g.date());
    if (!this.g.wild?.bear()) this.g.hint('The bear is dead. There is a great deal of meat on it.', 5);
  }
  // One square of 900 m in four has a bear, deep in the woods and away from everybody. In winter it sleeps, in a den in the rocks if there is one
  // near by, and otherwise where nobody finds it. A dead one's place is taken after two years.
  #den(i, j) {
    const { g } = this,
      id = i + ',' + j;
    if (hash(i, j, 975) > 0.27) return null;
    if (this.gone(id)) return null;
    for (let k = 0; k < 16; k++) {
      const x = (i + 0.1 + 0.8 * hash(i, j, 980 + k)) * RANGE,
        z = (j + 0.1 + 0.8 * hash(j, i, 980 + k)) * RANGE;
      if (
        g.forested(x, z) &&
        glade(x, z) < 0.6 &&
        brook(x, z).d > 20 &&
        Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 260 &&
        shiresNear(x, z, 10).every(o => o.places.every(p => Math.hypot(p.x - x, p.z - z) > 280))
      )
        return this.#asleep({ id, x, z, cubs: hash(i, j, 976) < 0.45 ? 1 + Math.floor(2 * hash(i, j, 977)) : 0, small: this.young(hash(i, j, 978)) }); // prettier-ignore
    }
    return null;
  }
  // Cubs are born asleep in the snow and stay for two years and more: some are of this year, some of the last.
  young(k) {
    const part = (this.g.date() % YEAR) / YEAR;
    return k < 0.5 ? 0.24 + 0.2 * part : 0.46 + 0.14 * part;
  }
  #asleep(d) {
    if (this.season < 3) return d;
    const bed = this.g.habitats
      ?.near('den', d.x, d.z, 430)
      .filter(p => !p.taken)
      .reduce(
        (a, p) => (!a || Math.hypot(p.x - d.x, p.z - d.z) < Math.hypot(a.x - d.x, a.z - d.z) ? p : a),
        null,
      );
    return bed ? { ...d, x: bed.x, y: bed.y, z: bed.z, yaw: bed.yaw, asleep: true } : null;
  }
  // The mouth of a cave near by, if there is one: at dusk the bats come out of it.
  #roost(x, z) {
    return this.g.habitats?.near('cave', x, z, 70)[0] ?? null;
  }
  get season() {
    return Math.floor((this.g.date() % YEAR) / (YEAR / 4));
  }
  #say(what, b) {
    if (what === 'splash') {
      const d = Math.hypot(b.x - this.g.stage.eye.x, b.z - this.g.stage.eye.z);
      return void (d < 60 && this.g.sound.slap(0.7 / (1 + d / 9), 0));
    }
    const { eye } = this.g.stage,
      dx = b.x - eye.x,
      dz = b.z - eye.z,
      d = Math.hypot(dx, dz),
      far = HEARD[what];
    if (d < 4 * far)
      cry(
        this.g.sound,
        what,
        b.seed,
        1 / (1 + (d / far) ** 2),
        Math.sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7,
      );
  }
  hear(what, b) {
    this.#say(what, b);
  }
  // Fires near the traveller, where the moths are, and so the bats.
  get lights() {
    const { g } = this,
      { st } = g;
    return [
      ...g.ledger.made(st.x, st.z, 45, 'fire').filter(o => o.lit !== false),
      ...(g.roads.fires ?? []),
      ...g.folk().flatMap(p => p.people.camps ?? []),
    ];
  }
  step(dt, v) {
    if ((this.look = (this.look ?? 0) - dt) < 0) {
      this.look = 1;
      this.lit = this.lights;
      // they go to bed, and get up, while nobody looks
      if (this.season !== this.was) {
        this.was = this.season;
        this.ci = null;
        for (const [k, e] of this.bears)
          if (!e || (!e.b.put && Math.hypot(e.b.x - this.g.st.x, e.b.z - this.g.st.z) > 150))
            this.bears.delete(k);
      }
    }
    this.update(dt, this.g.st, v, this.lit);
  }
  // The owl that sits near by, if there is one: it is the one that calls.
  get caller() {
    return this.owls.find(b => b.mood === 'sit');
  }
}

// Small life everywhere (base/small.js): what lives in the burrows, stones, reeds and marshes that habitats.js gives, and in the lake by the hut.
export class Smalls extends Small {
  constructor(g) {
    const winter = () => (g.date() % YEAR) / (YEAR / 4) >= 3;
    super(
      g.stage,
      g.woods.homes.U,
      {
        h: sample,
        level: (x, z) => {
          const y = water(x, z);
          return y > sample(x, z) ? y : -1e9;
        },
        dark: () => smooth(0.02, -0.12, g.sky.sun.y),
        winter,
        spring: () => (g.date() % YEAR) / (YEAR / 4) < 1,
        low: () => smooth(0.65, 0.3, g.sky.sun.y),
        frogs: () => voices(g.date()).frogs,
        warm: () => (winter() ? 0 : smooth(0, 0.3, g.sky.sun.y) * (1 - (g.air?.rain ?? 0))),
        get summer() {
          return !winter();
        },
        places: (kind, x, z, r) =>
          kind === 'rats'
            ? this.#holes(x, z, r)
            : kind === 'forms'
              ? this.#open(x, z, r)
              : kind === 'sett'
                ? this.#woods(x, z, r)
                : kind === 'trunk'
                  ? this.#trunks(x, z, r)
                  : kind === 'dunes'
                    ? this.#sand(x, z, r)
                    : kind === 'lawn'
                      ? this.#lawns(x, z, r)
                      : (g.habitats?.near(kind, x, z, r) ?? [])
                          .map(p => (p.pool ? { ...p, ...p.pool } : p))
                          .concat(this.#shore(kind, x, z, r)),
        hunters: () => [...(g.rovers?.threats() ?? []), ...(g.hound?.threats() ?? [])],
        fewer: id => this.#gone(id).n,
        lost: id => {
          const w = this.#gone(id);
          (this.g.st.book.wild ??= {}).warrens = { ...this.g.st.book.wild.warrens, [id]: { n: w.n + 1, day: Math.floor(this.g.date()) } }; // prettier-ignore
        },
        reeks: () => this.#reeks(),
        empty: id => g.cabinet?.empty(id),
        emptied: id => g.cabinet?.emptied(id),
      },
      {
        share: TOUCH ? 0.6 : 1,
        say: (what, b) => this.#say(what, b),
        ring: (x, z, size) => g.life?.now?.water?.ring?.(x, z, size),
      },
    );
    this.g = g;
    this.told = 0;
    this.onCroc = what => {
      const now = performance.now();
      if (what === 'seen' && now < this.told) return;
      this.told = now + 60e3;
      g.hint(what === 'seen' ? 'That was no log. Stay away from the water.' : 'Get away from the edge!', 5);
    };
  }
  // Rabbits that were caught in a warren: st.book.wild.warrens, { id: { n, day } }. One is born again every eight days.
  #gone(id) {
    const w = this.g.st.book.wild?.warrens?.[id];
    return { n: w ? Math.max(0, w.n - Math.floor((this.g.date() - w.day) / 8)) : 0 };
  }
  // The edge of the lake, in 90 places: where frogs sit.
  #shore(kind, x, z, r) {
    if (kind !== 'bank' && kind !== 'reeds') return [];
    if (Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 60 + r) return [];
    this.edge ??= Array.from({ length: 90 }, (_, i) => {
      const a = ((i + 0.8 * hash(i, 1, 985)) / 90) * 6.2832;
      for (let d = LAKE.r + 40; d > LAKE.r * 0.4; d -= 0.4) {
        const X = LAKE.x + Math.sin(a) * d,
          Z = LAKE.z + Math.cos(a) * d,
          y = sample(X, Z);
        if (water(X, Z) > y - 0.03)
          return { id: 'lake' + i, x: X, y: Math.max(y, water(X, Z)), z: Z, yaw: a, r: 0.6 };
      }
      return null;
    }).filter(Boolean);
    return this.edge.filter((p, i) => (kind === 'bank') === i % 3 > 0 && Math.hypot(p.x - x, p.z - z) < r);
  }
  // Open grass with no tree, house or water by, where a hare lies up: one in some squares of sixty metres.
  #open(x, z, r) {
    const { g } = this,
      C = 60,
      l = [];
    this.open ??= new Map();
    for (let i = Math.floor((x - r) / C); i <= (x + r) / C; i++)
      for (let j = Math.floor((z - r) / C); j <= (z + r) / C; j++) {
        const k = i * 8192 + j;
        let p = this.open.get(k);
        if (p === undefined) {
          const X = (i + 0.2 + 0.6 * hash(i, j, 1014)) * C,
            Z = (j + 0.2 + 0.6 * hash(i, j, 1015)) * C,
            free =
              hash(i, j, 1016) < 0.3 &&
              water(X, Z) < sample(X, Z) - 0.2 &&
              [
                [6, 0],
                [-6, 0],
                [0, 6],
                [0, -6],
              ].every(([a, b]) => Math.abs(sample(X + a, Z + b) - sample(X, Z)) < 1.2) && // on the level
              !g.grove.around(X, Z, 18).length &&
              !(g.cities ?? []).some(c => Math.hypot(c.at.x - X, c.at.z - Z) < c.at.wide) &&
              !(g.yard?.places() ?? []).some(q => Math.hypot(q.h.x - X, q.h.z - Z) < 70);
          this.open.set(k, (p = free ? { id: `form ${k}`, x: X, z: Z } : null));
        }
        if (p) l.push(p);
      }
    return l;
  }
  // A sett here and there among trees, on a slope or the flat, away from houses: one in some squares of a hundred and fifty metres.
  #woods(x, z, r) {
    const { g } = this,
      C = 150,
      l = [];
    this.dens ??= new Map();
    for (let i = Math.floor((x - r) / C); i <= (x + r) / C; i++)
      for (let j = Math.floor((z - r) / C); j <= (z + r) / C; j++) {
        const k = i * 8192 + j;
        let p = this.dens.get(k);
        if (p === undefined) {
          const X = (i + 0.2 + 0.6 * hash(i, j, 1031)) * C,
            Z = (j + 0.2 + 0.6 * hash(i, j, 1032)) * C,
            free =
              hash(i, j, 1033) < 0.5 &&
              water(X, Z) < sample(X, Z) - 0.5 &&
              g.grove.around(X, Z, 14).length > 2 &&
              !(g.cities ?? []).some(c => Math.hypot(c.at.x - X, c.at.z - Z) < c.at.wide + 60);
          this.dens.set(k, (p = free ? { id: `sett ${k}`, x: X, z: Z } : null));
        }
        if (p) l.push(p);
      }
    return l;
  }
  // Open places on the sand, one to a square of forty metres.
  #sand(x, z, r) {
    const C = 40,
      l = [];
    for (let i = Math.floor((x - r) / C); i <= (x + r) / C; i++)
      for (let j = Math.floor((z - r) / C); j <= (z + r) / C; j++) {
        const X = (i + 0.2 + 0.6 * hash(i, j, 1101)) * C,
          Z = (j + 0.2 + 0.6 * hash(i, j, 1102)) * C;
        if (shares(X, Z)[ERG] > 0.6 && water(X, Z) < sample(X, Z) - 0.2) l.push({ id: `dune ${i} ${j}`, x: X, z: Z, dry: true }); // prettier-ignore
      }
    return l;
  }
  // Peacocks walk before one great house in each city: the door farthest up its hill.
  #lawns(x, z, r) {
    return (this.g.cities ?? [])
      .filter(c => c.doors?.length && Math.hypot(c.at.x - x, c.at.z - z) < c.at.wide + r)
      .map(c => {
        this.lawn ??= new Map();
        let p = this.lawn.get(c);
        if (!p) {
          const d = c.doors.filter(d => !d.aloft).reduce((a, b) => (sample(c.at.x + b.x, c.at.z + b.z) > sample(c.at.x + a.x, c.at.z + a.z) ? b : a)); // prettier-ignore
          this.lawn.set(c, (p = { id: `lawn ${c.at.id}`, x: c.at.x + d.x + 2, z: c.at.z + d.z + 2 }));
        }
        return p;
      })
      .filter(p => Math.hypot(p.x - x, p.z - z) < r);
  }
  #trunks(x, z, r) {
    return this.g.grove.around(x, z, r).map(e => ({ id: `trunk ${Math.round(e.d.x * 3)} ${Math.round(e.d.z * 3)}`, x: e.d.x, z: e.d.z, r: e.d.r })); // prettier-ignore
  }
  // Where rats have something to eat: the rubbish heaps outside the villages, the farms' stores, and in the cities a door here and there, its house's
  // hole beside it.
  #holes(x, z, r) {
    const { g } = this,
      near = o => Math.abs(o.x - x) < r && Math.abs(o.z - z) < r,
      l = [];
    for (const [id, m] of g.edge?.middens.at ?? []) if (m && near(m)) l.push({ id: `midden ${id}`, x: m.x + 0.9, z: m.z, r: 3 }); // prettier-ignore
    for (const { key, h } of g.yard?.places() ?? []) {
      const s = h.store && { x: h.x + h.store.x + 1.8, z: h.z + h.store.z };
      if (s && near(s)) l.push({ id: `store ${key}`, ...s, r: 2.5 });
    }
    // and a house in the two villages that really has some (lives/pests.js)
    for (const d of g.village?.rats?.() ?? []) {
      const s = { x: d.x + 1.6 * Math.cos(d.yaw), z: d.z - 1.6 * Math.sin(d.yaw) };
      if (near(s)) l.push({ id: `house ${d.id}`, ...s, r: 2.5, sure: true });
    }
    for (const c of g.cities ?? []) {
      const at = c.at;
      if (Math.abs(x - at.x) > at.wide + r || Math.abs(z - at.z) > at.wide + r) continue;
      for (const d of c.doors ?? []) {
        // (its doors are measured from the middle of the city)
        const p = { x: at.x + d.x, z: at.z + d.z };
        if (!d.aloft && near(p) && hash(Math.round(p.x), Math.round(p.z), 1006) < 0.12) l.push({ id: `door ${Math.round(p.x)} ${Math.round(p.z)}`, ...p, r: 2 }); // prettier-ignore
      }
    }
    return l;
  }
  // Flies go to the dead, and to cows.
  #reeks() {
    const { g } = this,
      at = b => ({ x: b.x, y: (b.y ?? sample(b.x, b.z)) + (b.fall ? 0.2 : 0.9), z: b.z });
    return [
      ...g.woods.beasts.dead,
      ...g.woods.wild.dead,
      ...g.vale.wild.dead,
      ...g.yard.farm.dead,
      ...g.yard.farm.shown.filter(b => b.kind === 'cow'),
    ].map(at);
  }
  #say(what, b) {
    const { eye } = this.g.stage,
      d = Math.hypot(b.x - eye.x, b.z - eye.z),
      pan = Math.sin(Math.atan2(b.x - eye.x, eye.z - b.z) + eye.yaw) * 0.7;
    if (what === 'thump') cry(this.g.sound, what, b.seed, 1 / (1 + (d / 14) ** 2), pan);
    else if (d < 40) this.g.sound.slap((what === 'splash' ? 0.6 : 0.05) / (1 + d / 8), pan);
  }
  // Whoever croaks: one of the frogs that sit near by.
  get croaker() {
    const l = [...this.frogs.values()].filter(b => b && !b.away && !b.leap);
    return l[Math.floor(Math.random() * l.length)];
  }
}
