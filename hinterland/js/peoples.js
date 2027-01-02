// The three lands where people live. Each is its own game's (ashlar/, valley/, weald/), with what that game's main.js does to keep it
// going, and is switched off whole when nobody is near enough to see it.
import { deck } from './bridges.js';
import { Part } from './part.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { TOUCH } from 'base/stage.js';
import { WIND } from 'base/dunes.js';
import { Realms } from 'base/realms.js';
import { World, YEAR } from 'base/world.js';
import { People } from 'base/people.js';
import { Birds } from 'base/birds.js';
import { Beasts } from 'base/beasts.js';
import { herdAt } from './deer.js';
import { Puffs } from 'base/water.js';
import { shore } from 'base/shore.js';
import { Rings, Splash } from 'base/splash.js';
import { Rooms } from 'base/rooms.js';
import { build } from 'base/ruins.js';
import { hash, smooth } from 'base/random.js';
import * as sand from 'ashlar/js/land.js';
import { mine as realmAt, realm, realmsNear, SIZE as REALM } from 'ashlar/js/realm.js';
import { Towns, town } from 'ashlar/js/towns.js';
import { Things as Relics } from 'ashlar/js/things.js';
import { sites, river, half, middle, level, SIDE, END, brook as stream } from 'valley/js/land.js';
import { setting, homes as villages } from 'valley/js/folk.js';
import { Homes } from 'valley/js/homes.js';
import { Ruins } from 'valley/js/ruins.js';
import { Waters } from 'valley/js/waters.js';
import { hollow, outside, mouth, head } from 'valley/js/hollow.js';
import { shiresNear, brook, fen, mere, SIZE as SHIRE } from 'weald/js/shire.js';
import { Brooks } from 'weald/js/brooks.js';
import { Steads, stead } from 'weald/js/steads.js';
import { Things as Litter } from 'weald/js/things.js';
import { where } from 'base/where.js';
import { sample, water, deep, linkWays } from './map.js';
import { Village, keeps } from './village.js';
import { Wilds } from './wilds.js';
import { Caves } from './caves/caves.js';
import { rough } from './caves/dwellers.js';
import { LAKE, cityAt } from './lands.js';

// Whether a place lies over a marsh or a lake of the forest's.
const pooled = (x, z) => {
  const { f, e } = fen(x, z);
  if (f && e < f.r + 6) return true;
  const o = mere(x, z);
  return !!o.m && o.e < o.m.r + 6;
};

export const HISTORY = 130, // how long people have been going, in days, when one first comes to them
  START = 300, // the date on which a game begins: day 12 of spring, in the fourth year (YEAR in base/world.js)
  DAY = 2100; // seconds in a day
// Small things lie only well inside their own land, and never on the roads that join one to another.
const only = (things, game) => {
  const { choose } = things;
  things.choose = (i, j, x, z) =>
    where.fits(game, x, z, 0) && !cityAt(x, z, 35) && !linkWays(x, z, 18).length ? choose(i, j, x, z) : null;
  return things;
};
const call = g => (kind, x, y, z, f) => {
  const { eye } = g.stage,
    dx = x - eye.x,
    dz = z - eye.z,
    d = Math.hypot(dx, y - eye.y, dz);
  g.sound.bird(
    kind,
    f.size,
    (f.seed ??= Math.random()),
    1 / (1 + (d / 28) ** 1.6),
    Math.sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7,
  );
};

// ------------------------------------------------------------------ the desert that is lived in
export class Sands extends Part {
  constructor(g) {
    super();
    this.g = g;
    const stage = (this.stage = g.stage.part()),
      { eye } = stage;
    this.name = 'ashlar';
    this.homes = new Towns(stage);
    this.things = only(new Relics(stage, this.homes.mat, g.st.taken.ashlar), 'ashlar');
    this.people = new People(stage, this.homes, { up: (x, z) => stage.clip.h(x, z) }, { day: DAY, max: 80 });
    this.people.throwers = 0.3;
    this.ruined = new Map();
    this.looking = 0;
    this.old = new THREE.Color();
    const extra = sand.extra;
    this.realms = new Realms(this.homes, {
      size: REALM,
      near: realmsNear,
      date: g.date,
      seed: () => g.st.seed,
      history: HISTORY,
      keep: 5,
      saved: 2,
      always: ['0,1'], // the towns on the roads: living.js
      ledger: () => g.ledger,
      name: 'a',
      book: id => g.roads?.trade?.book('sand:' + id),
      onWorld: (w, key) => key === '0,1' && g.countryfolk.joins(w, 'sand:0,1', this.people),
      home: (p, world, r) => town(p, world, r.folks[p.folk]?.sort ?? 'human'),
      onOpen: e => extra.push(...e.homes),
      onPut(e) {
        for (let i = extra.length; i--;) if (extra[i].world === e.world) extra.splice(i, 1);
      },
    });
    this.eye = eye;
  }
  get villages() {
    return this.homes.list;
  }
  // Out of sight: every square is put away.
  hide() {
    for (const e of [...this.realms.live.values()]) this.realms.put(e);
  }
  prepare() {
    this.realms.tend(this.g.st, this.eye, false);
  }
  get ready() {
    const { live } = this.realms;
    return (
      !realmsNear(this.eye.x, this.eye.z, 1000).length ||
      (live.size > 0 && [...live.values()].every(e => e.ready))
    );
  }
  tend(dt, all) {
    const { eye, stage, homes, ruined, g } = this;
    if ((this.looking -= dt) <= 0 || all) {
      this.looking = 0.5;
      homes.tend(eye, all, 1700);
    }
    this.realms.tend(g.st, eye, all);
    const near = realmsNear(eye.x, eye.z, 1700)
        .flatMap(r => r.ruins)
        .filter(q => Math.hypot(q.x - eye.x, q.z - eye.z) < 1700),
      keep = new Set(near.map(q => q.id));
    for (const [id, e] of ruined)
      if (!keep.has(id) && Math.hypot(e.d.x - eye.x, e.d.z - eye.z) > 1900) {
        stage.take(e.on);
        e.mesh.geometry.dispose();
        ruined.delete(id);
      }
    const wait = near.filter(q => !ruined.has(q.id));
    if (wait.length) {
      wait.sort((a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z));
      for (const q of all ? wait : [wait[0]]) {
        const b = build(q, sand.sample),
          mesh = new THREE.Mesh(b.geometry(), homes.mat);
        mesh.rotation.y = q.yaw;
        mesh.renderOrder = 1;
        ruined.set(q.id, {
          d: q,
          mesh,
          solids: b.solids,
          rooms: [],
          R: mesh.geometry.boundingSphere.radius + mesh.geometry.boundingSphere.center.length(),
          on: stage.put(mesh, q),
        });
      }
    }
    const i = Math.floor(eye.x / REALM),
      j = Math.floor(eye.z / REALM);
    if (realmAt(i, j)) this.old.setRGB(...realm(i, j).old);
    if (all) homes.U.uOld.value.copy(this.old);
    else homes.U.uOld.value.lerp(this.old, 1 - Math.exp(-dt * 0.2));
    this.things.update(all);
  }
  around(x, z, r) {
    const l = this.things.around(x, z, r);
    for (const e of this.ruined.values()) if (Math.hypot(e.d.x - x, e.d.z - z) < r + e.R) l.push(e);
    return l.concat(this.homes.around(x, z, r));
  }
  update(dt, { day, playing }) {
    this.people.update(dt, day, this.g.st, playing);
    if (playing) this.g.countryfolk.shy(dt, this.people);
    this.homes.update(dt, day, this.people.carts, this.people.camps, { x: WIND[0], y: WIND[1] });
  }
  advance() {
    this.g.living.advance(this.g.date());
    this.realms.advance();
  }
  save() {
    return this.realms.save();
  }
  load(w) {
    this.realms.load(w);
  }
  clear() {
    this.realms.clear();
  }
  amount(v) {
    this.things.amount = 0.5 + 0.5 * v;
  }
}

// ------------------------------------------------------------------ the valley in the mountains
const span = sites.find(q => q.id === 'bridge'),
  hw = half(span.z) + 9;
export class Valley extends Part {
  constructor(g) {
    super();
    this.g = g;
    const stage = (this.stage = g.stage.part()),
      { st } = g,
      main = g.stage;
    this.name = 'verdure';
    this.eye = stage.eye;
    this.world = null;
    this.looking = 0;
    this.waters = new Waters(stage);
    this.waters.w.disc(LAKE.x, LAKE.y, LAKE.z, LAKE.r + 44, undefined, 16);
    this.ruins = new Ruins(stage);
    this.homes = new Homes(stage);
    this.villages = villages;
    this.up = (x, z) => {
      let y = deck(x, z, stage.clip.h(x, z));
      if (Math.abs(z - span.z) < 9 && Math.abs(x - span.x) < hw + 16) {
        const e = Math.abs(x - span.x);
        y = Math.max(
          y,
          span.y +
            (e < hw
              ? 1.1 + 3.6 * Math.cos((e / hw) * 1.45)
              : (1.1 + 3.6 * Math.cos(1.45)) * (1 - (e - hw) / 16)),
        );
      }
      return y;
    }; // the bridge counts as ground
    this.people = new People(
      stage,
      this.homes,
      {
        up: this.up,
        clear: (x, z) => Math.abs(x - river(z)) > half(z) + 3,
        posts: setting.roads
          .filter(r => r.crossing)
          .map(r => {
            const q = r.gate,
              side = q[0] > river(q[1]) ? 1 : -1;
            return {
              world: () => this.world,
              road: r.id,
              at: i => ({
                x: q[0] + side * (2.5 + 1.4 * i),
                z: q[1] + (i % 2 ? -2.4 : 2.6),
                yaw: (side * -Math.PI) / 2 + i * 0.5,
              }),
            };
          }),
      },
      { day: DAY },
    );
    this.ledges = [];
    this.birds = new Birds(stage, {
      max: TOUCH ? 420 : 760, // some of them are bats
      ground: (x, z) => Math.max(stage.clip.h(x, z), water(x, z)),
      perches: (x, z, r, n) => {
        const near = this.ledges.filter(p => Math.hypot(p.x - x, p.z - z) < r * 1.6);
        if (near.length > 3 && Math.random() < 0.7)
          return Array.from({ length: n }, () => near[Math.floor(Math.random() * near.length)]);
        return g.grove.tops(x, z, r, n);
      },
      call: call(g),
    });
    this.hidden = outside(stage);
    this.rooms = new Rooms(main, { st, body: g.body, one: g.one, out: () => g.outside() });
    this.rooms.add(mouth, head, () => hollow(this.ruins.face));
    // no owls and squirrels of its own; a few bears, and bats where there is a cave for them to come out of
    this.wild = new Wilds({ __proto__: g, stage }, this.homes, {
      ...{ owls: null, holes: null, squirrels: null, wet: rough },
      bats: () => (this.wild.season < 3 && this.caves.roost(st.x, st.z) ? 1 - (g.air?.rain ?? 0) : 0),
      den: (i, j) => this.caves.den(i, j),
      roost: (x, z) => this.caves.roost(x, z),
    });
    this.caves = new Caves(g, stage, this.rooms, { wild: this.wild, birds: this.birds });
  }
  *build() {
    yield* this.ruins.build();
    this.#hatch();
  }
  begin(seed) {
    this.#take(new World(setting, seed, null, 0));
  }
  #take(w) {
    this.world = w;
    for (const h of villages) h.world = w;
    this.g.countryfolk.joins(w, 'vale', this.people);
  }
  // Its people were here long before the others are looked at, so their days are counted from further back.
  get ready() {
    return this.until(this.now);
  }
  // As far as the one clock has come, and no further: whoever looks must not live an hour before the others have (living.js).
  get now() {
    return this.g.living?.day || this.g.date();
  }
  until(day) {
    return this.world.s.hour >= Math.floor(day * 24);
  }
  // The years behind them; from then on it goes by the clock (living.js). True when they have caught up.
  lives(ms = Infinity, day = this.now) {
    const { world } = this,
      end = performance.now() + ms;
    // one that was read back is counted by others already, and that goes before its next hour
    if (villages.some(h => world.s.places[h.id].count != null)) this.#shares();
    while (!this.until(day)) {
      world.advance(Math.min(day, world.s.hour / 24 + 4));
      if (performance.now() > end) break;
    }
    if (!this.until(day)) return false;
    this.#shares();
    return true;
  }
  // The books of its villages are the ones the roads keep too (base/trade.js), and that has to be so before its next hour.
  get shared() {
    return villages.every(h => this.world.books[h.id] || !this.g.roads?.trade?.book('vale:' + h.id));
  }
  #shares() {
    const { trade } = this.g.roads ?? {};
    for (const h of villages)
      if (!this.world.books[h.id] && trade?.book('vale:' + h.id))
        this.world.share(h.id, () => trade.book('vale:' + h.id));
  }
  tend(dt, all) {
    if (!this.lives(all ? undefined : 0)) return;
    if ((this.looking -= dt) <= 0 || all) {
      this.looking = 1;
      if (this.homes.ground() && all !== 'soft') this.g.redraw(villages, all);
      this.homes.tend(this.g.st, all);
    }
    this.caves.tend(dt, all);
    if (!this.rooms.now) this.ruins.tend(this.g.st, all);
  }
  around(x, z, r) {
    if (this.rooms.now) return this.rooms.now.things;
    return this.ruins.around(x, z, r).concat(
      this.homes.around(x, z, r),
      this.hidden.filter(e => Math.hypot(e.d.x - x, e.d.z - z) < e.r + r),
      this.caves.around(x, z, r),
    );
  }
  update(dt, { day, playing, rate, mist, v, calm }) {
    const { st, stage } = this.g,
      w = stage.U.uBreeze.value;
    this.waters.update(dt, st, mist);
    this.caves.update(dt);
    if (this.rooms.now || !this.ready) return;
    this.people.update(dt, day, st, playing);
    if (playing) this.g.countryfolk.shy(dt, this.people);
    this.homes.update(dt, day, this.people.carts, this.people.camps, { x: w.x, y: w.y });
    this.birds.update(dt * Math.min(rate, 4), { x: st.x, y: st.y, z: st.z, v }, calm);
    this.wild.step(dt * Math.min(rate, 3), v);
  }
  sound() {
    const { st, eye } = { st: this.g.st, eye: this.eye };
    if (this.rooms.now?.shape) return { river: 0, fall: this.caves.loud(), leaves: 0 };
    if (this.rooms.now?.still) return { river: 0, fall: 0, leaves: 0 };
    if (this.rooms.now) {
      const q = st.z - this.rooms.now.at.z;
      return { river: 0, fall: 0.5 / (1 + (Math.max(0, q) / 9) ** 2), leaves: 0.12 * smooth(24, 40, q) };
    }
    let fall = 0;
    for (const m of this.waters.marks)
      fall += m.loud / (1 + (Math.hypot(m.x - eye.x, m.y - eye.y, m.z - eye.z) / m.r) ** 2);
    const d = Math.max(0, Math.abs(st.x - river(st.z)) - half(st.z), st.z - END);
    return { river: 1 / (1 + (d / 16) ** 2), fall: Math.min(1, fall) };
  }
  spots() {
    const { st } = this.g,
      now = this.rooms.now;
    if (now?.shape) return this.caves.spots();
    if (now?.club) return now.club.spots();
    if (now) return [{ kind: 'fall', x: now.at.x, z: Math.min(st.z, now.at.z), loud: 0.5, near: 9 }];
    const l = this.waters.marks.map(m => ({
        kind: 'fall',
        x: m.x,
        y: m.y,
        z: m.z,
        loud: m.loud,
        near: m.r * 0.6,
      })),
      z = Math.min(st.z, END),
      x = river(z),
      w = half(z);
    l.push({ kind: 'river', x: x + Math.max(-w, Math.min(w, st.x - x)), y: level(z), z, loud: 1 });
    for (let i = 1; i < stream.length; i++) {
      const [ax, az, ay] = stream[i - 1],
        [bx, bz] = stream[i],
        t = Math.max(
          0,
          Math.min(
            1,
            ((st.x - ax) * (bx - ax) + (st.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2),
          ),
        );
      l.push({ kind: 'brook', x: ax + (bx - ax) * t, y: ay, z: az + (bz - az) * t, loud: 1 });
    }
    return l;
  }
  advance() {
    this.g.living.advance(this.g.date());
  }
  save() {
    return this.world?.save();
  }
  load(w) {
    this.world = null;
    try {
      if (w) this.#take(new World(setting, 0, JSON.parse(w)));
    } catch (e) {
      console.warn('The valley could not be read, and is grown again from its seed.', e);
    }
  }
  clear() {
    this.rooms.empty();
  }
  amount(v) {
    this.homes.crop.amount = v;
  }
  clouds(v) {
    this.waters.spray.amount = this.waters.banks.amount = this.waters.low.amount = v;
  }
  #hatch() {
    // who lives where
    const { birds, ledges } = this;
    for (const s of sites) {
      const e = this.ruins.list.find(q => q.d === s);
      if (!e) continue;
      for (const h of e.solids)
        if (h.hi[1] > 3.5 && h.hi[1] < 90) {
          const x = (h.lo[0] + h.hi[0]) / 2,
            z = (h.lo[2] + h.hi[2]) / 2,
            c = Math.cos(s.yaw),
            q = Math.sin(s.yaw);
          if (
            e.solids.every(
              o =>
                o === h ||
                x < o.lo[0] ||
                x > o.hi[0] ||
                z < o.lo[2] ||
                z > o.hi[2] ||
                o.hi[1] < h.hi[1] + 0.05,
            )
          )
            for (const t of [-0.35, 0, 0.35]) {
              const wide = Math.abs(h.hi[0] - h.lo[0]) > Math.abs(h.hi[2] - h.lo[2]),
                X = x + t * (h.hi[0] - h.lo[0]) * +wide,
                Z = z + t * (h.hi[2] - h.lo[2]) * +!wide;
              ledges.push({ x: s.x + X * c + Z * q, y: s.y + h.hi[1] + 0.08, z: s.z - X * q + Z * c });
            }
        }
    }
    const at = (id, r) => {
      const s = sites.find(q => q.id === id);
      return { x: s.x, z: s.z, r };
    };
    birds.flock({ n: 18, look: 'dark', size: 0.55, home: at('gate', 60), high: 16, shy: 15 });
    birds.flock({ n: 26, look: 'white', size: 0.8, home: at('aqueduct', 150), high: 48, shy: 26, speed: 11 });
    birds.flock({ n: 20, look: 'dark', size: 0.6, home: at('temple', 80), high: 34, shy: 24 });
    birds.flock({ n: 14, look: 'bright', size: 0.42, home: at('temple', 60), high: 22, shy: 14, speed: 8 });
    birds.flock({ n: 14, look: 'bright', size: 0.4, home: at('round', 70), high: 16, shy: 14, speed: 8 });
    birds.flock({
      n: 30,
      look: 'white',
      size: 0.95,
      home: { x: river(-1190), z: -1190, r: 130 },
      high: 42,
      sits: false,
      speed: 11,
      spread: 1.8,
    });
    birds.flock({
      n: 3,
      look: 'dark',
      size: 2.3,
      home: { x: middle(150), z: 150, r: 330 },
      high: 190,
      sits: false,
      speed: 13,
      spread: 6,
    });
    for (let i = 0; i < 9; i++) {
      const z = 520 - i * 200,
        x = middle(z) + (i % 2 ? 1 : -1) * 150;
      birds.flock({
        n: 9 + (i % 4) * 3,
        look: i % 3 ? 'dark' : 'bright',
        size: 0.36 + 0.08 * (i % 3),
        home: { x, z, r: 70 },
        high: 20,
        shy: 17,
        speed: 8.5,
      });
    }
  }
}
export { level, SIDE };

// ------------------------------------------------------------------ the forest
const FLOCKS = [
  ['dark', 0.5, 12, 24],
  ['bright', 0.36, 9, 15],
  ['bright', 0.4, 8, 14],
  ['dark', 0.7, 7, 30],
  ['bright', 0.34, 10, 15],
  ['dark', 0.42, 9, 17],
];
export class Forest extends Part {
  constructor(g) {
    super();
    this.g = g;
    const stage = (this.stage = g.stage.part()),
      { grove } = g;
    this.name = 'weald';
    this.eye = stage.eye;
    this.looking = 0;
    this.lie = { x: 1e9, z: 1e9 };
    this.flown = 0;
    this.homes = new Steads(stage);
    this.things = only(new Litter(stage, this.homes.mat, g.st.taken.weald), 'weald');
    this.brooks = new Brooks(stage);
    this.brooks.water.freezes.value = 1;
    this.mist = new Puffs(stage, 26);
    this.people = new People(
      stage,
      this.homes,
      {
        up: (x, z) => deck(x, z, stage.clip.h(x, z)),
        clear: (x, z) => {
          const b = brook(x, z);
          return b.d > b.w + 2;
        },
      },
      { day: DAY, max: 70 },
    );
    this.realms = new Realms(this.homes, {
      size: SHIRE,
      near: shiresNear,
      home: stead,
      date: g.date,
      seed: () => g.st.seed,
      history: HISTORY,
      keep: 5,
      saved: 2,
      always: ['-1,1'], // the towns on the roads: living.js
      ledger: () => g.ledger,
      name: 'w',
      book: id => g.roads?.trade?.book('wood:' + id),
      onWorld: (w, key) => key === '-1,1' && keeps(w) && g.countryfolk.joins(w, 'wood:-1,1', this.people),
    });
    this.village = new Village(g, this.realms); // the people of two places in it, who live by themselves
    this.beasts = new Beasts(stage, this.homes, {
      h: (x, z) => sample(x, z),
      trunks: (x, z, r) => grove.around(x, z, r).map(e => e.d),
      dark: () => smooth(0.02, -0.12, stage.sky.sun.y),
      season: () => Math.floor((g.date() % YEAR) / (YEAR / 4)),
      home: herdAt,
      part: () => g.date() % 1,
      shore: (x, z, r, n) => shore(x, z, r, { wet: deep, h: sample }, n),
      wet: deep,
      day: g.date,
      rain: () => g.air?.rain ?? 0,
      lee: () => Math.atan2(-stage.U.uWind.value.x, -stage.U.uWind.value.y), // down the wind
      rough: () => g.rovers?.rough() ?? [],
    });
    this.beasts.onCry = (what, b) => this.wild.hear(what, b);
    // what a paw or a leap throws up
    const rings = new Rings(stage, 16),
      drops = [0, 1, 2].map(() => new Splash(stage));
    this.wet = {
      n: 0,
      at(x, y, z, size = 1) {
        rings.add(x, y, z, 2.6 * size, 0.7, 2.4 + size);
        if (size > 0.3) drops[this.n++ % 3].at(x, y, z, size);
      },
      update: dt => [rings, ...drops].forEach(o => o.update(dt)),
    };
    this.wild = new Wilds({ __proto__: g, stage }, this.homes);
    this.birds = new Birds(stage, {
      max: TOUCH ? 90 : 140,
      ground: (x, z) => Math.max(stage.clip.h(x, z), water(x, z)),
      perches: (x, z, r, n) => grove.tops(x, z, r, n),
      call: call(g),
    });
    this.flocks = FLOCKS.map(([look, size, n, shy], i) => ({
      look,
      size,
      n,
      shy,
      home: { x: 0, z: 1e6, r: 60 },
      i,
    }));
    for (const f of this.flocks)
      this.birds.flock({ n: f.n, look: f.look, size: f.size, home: f.home, high: 20, shy: f.shy, speed: 9 });
  }
  get villages() {
    return this.homes.list;
  }
  // Out of sight: every square is put away.
  hide() {
    for (const e of [...this.realms.live.values()]) this.realms.put(e);
  }
  prepare() {
    this.village.tend();
    this.realms.tend(this.g.st, this.eye, false);
  }
  get ready() {
    const { live } = this.realms;
    if (live.has('-1,1') && !this.village.ready) return false;
    return (
      !shiresNear(this.eye.x, this.eye.z, 1000).length ||
      (live.size > 0 && [...live.values()].every(e => e.ready))
    );
  }
  #follow() {
    // a few families of birds that move on as the walker does
    const { st } = this.g;
    for (const f of this.flocks) {
      const h = f.home;
      if (Math.hypot(h.x - st.x, h.z - st.z) < 300) continue;
      const a = f.i * 1.05 + 1.3 * hash(this.flown++, f.i, 952),
        r = 60 + 150 * hash(this.flown, f.i, 953);
      h.x = st.x + Math.sin(a) * r;
      h.z = st.z + Math.cos(a) * r;
      const q = this.birds.flocks?.[f.i];
      if (q) {
        q.mood = 'fly';
        q.left = 3;
        q.goal = { x: h.x, y: 0, z: h.z };
        for (const b of q.birds)
          Object.assign(b, {
            x: h.x + 16 * (Math.random() - 0.5),
            z: h.z + 16 * (Math.random() - 0.5),
            y: sample(h.x, h.z) + 22 + 6 * Math.random(),
            spot: null,
          });
      }
    }
  }
  #fog() {
    // mist that lies along the brooks and in the hollows
    const { eye, lie, mist } = this;
    lie.x = eye.x;
    lie.z = eye.z;
    mist.list.length = 0;
    const C = 34,
      ci = Math.floor(eye.x / C),
      cj = Math.floor(eye.z / C),
      l = [];
    for (let i = ci - 7; i <= ci + 7; i++)
      for (let j = cj - 7; j <= cj + 7; j++) {
        const x = (i + hash(i, j, 954)) * C,
          z = (j + hash(i, j, 955)) * C,
          b = brook(x, z),
          over = pooled(x, z), // still water breathes more of it than any brook
          low = over ? 1.6 : b.d < 26 ? 1 : hash(i, j, 956) < 0.14 && this.g.forested(x, z) ? 0.7 : 0;
        if (!low) continue;
        const y = sample(x, z),
          wet = water(x, z),
          h = 2.6 + 2 * hash(i, j, 958);
        l.push({
          x,
          z,
          low,
          y: wet > y + 0.7 ? wet + h : y + 1.4, // over deep water it lies on it, and is not cut by it
          w: 15 + 14 * hash(i, j, 957),
          h,
          seed: hash(i, j, 959),
          thick: 0,
          far: 230,
        });
      }
    mist.add(...l);
  }
  tend(dt, all) {
    const { eye, homes, g } = this;
    this.village.tend();
    this.realms.tend(g.st, eye, all);
    if ((this.looking -= dt) <= 0 || all) {
      this.looking = 0.5;
      if (homes.ground())
        g.redraw(
          homes.list.filter(h => Math.hypot(h.x - eye.x, h.z - eye.z) < 700),
          all,
        );
      homes.tend(eye, all, 1100);
      this.#follow();
      if (Math.hypot(this.lie.x - eye.x, this.lie.z - eye.z) > 60 || all) this.#fog();
    }
    homes.old(all);
    this.brooks.tend(all);
    this.things.update(all);
  }
  around(x, z, r) {
    return this.things.around(x, z, r).concat(this.homes.around(x, z, r));
  }
  update(dt, { day, playing, rate, mist, v, calm }) {
    const { st, stage } = this.g,
      w = stage.U.uBreeze.value,
      dawn = smooth(0.13, 0.05, Math.abs(((day + 0.5) % 1) - 0.51)); // the cold hour, whatever the weather: day turns at sunrise
    for (const p of this.mist.list)
      p.thick =
        p.low * Math.min(0.62, 0.2 * (mist + dawn * p.low * calm) * (day % YEAR > YEAR / 2 ? 1.25 : 1));
    this.mist.update();
    this.people.update(dt, day, st, playing);
    if (playing) this.g.countryfolk.shy(dt, this.people);
    this.homes.update(dt, day, this.people.carts, this.people.camps, { x: w.x, y: w.y });
    const seen = this.g.hunts?.on?.hunter; // somebody else is hunting: it is them the deer watch
    this.wet.update(dt);
    this.beasts.update(dt * Math.min(rate, 3), seen ?? st, seen?.v ?? v);
    this.wild.step(dt * Math.min(rate, 3), v);
    this.birds.update(dt * Math.min(rate, 4), { x: st.x, y: st.y, z: st.z, v }, calm);
  }
  sound() {
    const [river, fall] = this.brooks.sound(this.g.st.x, this.g.st.z);
    return { river, fall };
  }
  spots() {
    return this.brooks.spots(this.g.st.x, this.g.st.z);
  }
  advance() {
    this.g.living.advance(this.g.date());
    this.realms.advance();
  }
  save() {
    return { ...this.realms.save(), village: this.village.save() };
  }
  load(w) {
    const { village, ...squares } = w ?? {};
    this.realms.load(squares);
    this.village.load(village);
  }
  clear() {
    this.realms.clear();
    this.village.clear();
  }
  amount(v) {
    this.homes.crops.cover.amount = v;
    this.things.amount = v;
  }
  clouds(v) {
    this.mist.amount = v;
  }
}
