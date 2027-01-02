// A place to try the fighting: two sides on open ground, one against one or five against five, with whoever is playing among them or only
// looking on. When one side is down the next bout begins, until somebody has had enough. Nothing here belongs to the world: nobody in it
// has a home or remembers anything, nothing is taken, and the traveller gets back whatever they came with.
import { People } from 'base/people.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { Battle, uprising } from 'base/battle.js';
import { grind } from 'base/respite.js';
import { VILLAGES, start as lines, muster, said, ended, orders, remember } from './lines.js';
import { alone } from 'base/plated.js';
import { Battlefield } from 'base/battlefield.js';
import { TOUCH } from 'base/stage.js';
import { Air } from 'base/flight.js';
import { Part } from './part.js';
import { START } from './visit.js';
import { livery } from 'base/livery.js';
import { Throngs, ALL } from './throngs.js';
import { marches, gateOf, stormed } from './sieges.js';
import { Enginery } from 'base/enginery.js';
import { din } from 'base/din.js';
import { parley } from './settled.js';
import { PART, JOINT } from 'base/moves.js';

const TAG = 931,
  FAR = 75, // whoever walks further off has had enough
  SIDES = [
    { id: 'blue', dye: 4 },
    { id: 'red', dye: 3 },
  ],
  NAMES = ['Ald', 'Bren', 'Cor', 'Dag', 'Edda', 'Fenn', 'Gar', 'Hild', 'Isk', 'Jor'],
  // what each of a side carries, the first of them first
  KITS = [
    [GEAR.sword, WEAR.shield + WEAR.helmet],
    [GEAR.mace, WEAR.shield],
    [GEAR.spear, WEAR.helmet],
    [GEAR.sword, WEAR.helmet + WEAR.plates],
    [GEAR.tool, 0],
  ],
  LENT = ['x', 'y', 'z', 'yaw', 'pitch', 'hp', 'sword', 'darts', 'shield', 'wear'];
// Each tries out one thing more than the one before. sizes: how many of blue and of red, besides whoever is playing. arms: what the traveller
// is lent. kits: what the others carry, instead of KITS. leg: how badly a leg of theirs is hurt from the start. watch: the traveller only looks on.
const ARMED = { sword: 1, shield: 1 },
  PLAIN = [[GEAR.sword, 0]];
export const BOUTS = {
  plain: { name: 'One against one, no armour', sizes: [0, 1], arms: { sword: 1, shield: 0 }, kits: PLAIN },
  shield: {
    name: 'One against one, with shields',
    sizes: [0, 1],
    arms: ARMED,
    kits: [
      [GEAR.sword, WEAR.shield],
      [GEAR.mace, WEAR.shield],
    ],
  },
  armour: {
    name: 'One against one, against armour',
    sizes: [0, 1],
    arms: ARMED,
    kits: [
      [GEAR.sword, WEAR.helmet + WEAR.plates],
      [GEAR.spear, WEAR.helmet + WEAR.plates],
    ],
  },
  leg: {
    name: 'One against one, with a hurt leg',
    sizes: [0, 1],
    arms: ARMED,
    kits: [[GEAR.sword, WEAR.shield]],
    leg: [0.35, 0.8],
  },
  bare: { name: 'Bare hands against a sword', sizes: [0, 1], arms: { sword: 0, shield: 0 }, kits: PLAIN },
  bow: {
    name: 'A bow against a shield',
    sizes: [0, 1],
    arms: { sword: 7, shield: 0 },
    kits: [[GEAR.sword, WEAR.shield + WEAR.helmet]],
    apart: 9,
  },
  darts: {
    name: 'Throwing spears, two against three',
    sizes: [1, 3],
    arms: { sword: 9, darts: 3, shield: 1 },
    apart: 10,
    darts: 2,
    kits: [[GEAR.sword, WEAR.shield + WEAR.helmet]],
  },
  two: { name: 'One against two', sizes: [0, 2], arms: ARMED },
  five: { name: 'Five against five', sizes: [4, 5], arms: ARMED },
  // those who have learnt to fight together: guards of a city (brawl.js, archery.js)
  ten: {
    name: 'One against ten guards',
    sizes: [0, 10],
    arms: ARMED,
    apart: 9,
    skill: 0.7,
    kits: [
      [GEAR.spear, WEAR.helmet],
      [GEAR.spear, WEAR.helmet],
      [GEAR.sword, WEAR.helmet + WEAR.shield],
    ],
  },
  archers: {
    name: 'One against three archers',
    sizes: [0, 3],
    arms: ARMED,
    apart: 13,
    skill: 0.7,
    kits: [[GEAR.bow, WEAR.helmet]],
  },
  watch: { name: 'Watch five against five', sizes: [5, 5], watch: true },
  // many: a battle (base/battle.js), to the death, and then the wounded are seen to
  uprising: {
    name: 'Watch ten soldiers against fifty peasants',
    many: { soldiers: 10, peasants: 50 },
    watch: true,
    arms: { sword: 0, shield: 0 },
  },
  // spears and shields against a crowd that takes hold of them (base/grapple.js)
  mob: {
    name: 'Watch ten soldiers with spears against a hundred peasants',
    many: { soldiers: 10, peasants: 100, spears: true },
    watch: true,
    arms: { sword: 0, shield: 0 },
  },
  army: {
    name: 'Watch fifty soldiers against five hundred peasants',
    many: { soldiers: 50, peasants: 500, spears: true, apart: 40 },
    watch: true,
    arms: { sword: 0, shield: 0 },
  },
  peasants: { name: 'Watch fifty peasants against fifty peasants', as: VILLAGES },
  // two walls that press, draw apart for breath and press again, and those who fetch the wounded out (base/respite.js)
  grind: { name: 'Watch two shield walls wear each other down', many: { grind: 30 }, watch: true, arms: { sword: 0, shield: 0 } }, // prettier-ignore
  // one man whom iron does not stop (base/plated.js)
  plate: { name: 'Watch the man in plate against fifty', many: { plate: 50 }, watch: true, arms: { sword: 0, shield: 0 } }, // prettier-ignore
  plates: { name: 'Watch the man in plate against a hundred', many: { plate: 100 }, watch: true, arms: { sword: 0, shield: 0 } }, // prettier-ignore
  // a stone among people who march in ranks (sieges.js)
  order: { name: 'Watch the Order march on a hedge of spears', many: { sets: 'order' }, watch: true, arms: { sword: 0, shield: 0 } }, // prettier-ignore
  // two armies who let one from each side settle it (settled.js)
  settled: { name: 'Watch two armies settle it with one fight', many: { sets: 'settled' }, watch: true, arms: { sword: 0, shield: 0 } }, // prettier-ignore
  // the gate of a real city, with everybody in it indoors
  storm: { name: 'Watch a city gate being stormed', many: { sets: 'storm' }, watch: true, arms: { sword: 0, shield: 0 } }, // prettier-ignore
  // how a crowd goes through itself (throngs.js), and what it does when whoever is playing lays hands on one of them (base/stir.js)
  street: { name: 'Walk in a packed street', street: true, arms: { sword: 0, shield: 0 }, sizes: [0, 0] },
  // two lines who run at each other, set up on a page (lines.js)
  lines: {
    name: 'Set two lines against each other',
    lines: true,
    watch: true,
    arms: { sword: 0, shield: 0 },
    many: {},
  },
  // a column of soldiers through that same street, and what people make of it
  march: { name: 'Watch a triumph', street: true, troops: 'triumph', watch: true, sizes: [0, 0] },
  force: {
    name: 'Watch soldiers put a street in its place',
    street: true,
    troops: 'force',
    watch: true,
    sizes: [0, 0],
  },
  raid: { name: 'Watch soldiers search a street', street: true, troops: 'raid', watch: true, sizes: [0, 0] },
};
const { hypot } = Math,
  // where on a body a flame sits
  SPOT = { legL: 'thighL' };
export class Arena extends Part {
  constructor(g, homes, day) {
    super();
    this.homes = homes;
    this.g = g;
    this.name = 'arena';
    this.stage = g.stage.part();
    this.stage.show(false);
    this.bout = null; // which of BOUTS is going on
    this.was = null; // how the traveller was before
    this.round = this.won = this.lost = 0;
    this.lines = lines(); // how two lines are set against each other, as last chosen
    for (const S of this.lines.sides) S.darts = 'half';
    const arena = this,
      you = { blue: 1, red: -0.4 },
      defs = Object.fromEntries(
        SIDES.map(({ id, dye }) => [id, { name: id, wants: {}, arms: 1, dye, sign: 3 }]),
      ),
      s = {
        people: {},
        folks: { blue: { leader: null, regard: {} }, red: { leader: null, regard: {} } },
        parties: [],
        log: [],
        marks: [],
        places: {},
        roads: {},
        you,
        hour: 0,
      };
    this.world = {
      tag: TAG,
      s,
      set: { folks: defs },
      at: () => [],
      abroad: () => true,
      kin: () => 'human',
      age: () => 30,
      def: f => defs[f],
      leader: () => null,
      fighters: () => [],
      own: f => you[f],
      you: f => you[f],
      wrong() {},
      friend: p => p.folk === 'blue' && !this.throng?.open, // in the packed street anybody may be had a go at
      bold: p => p.bold,
      bond: (p, q) => this.throng?.bond(p, q) ?? 0,
      // somebody has drawn a blade in the street: whoever has a spear comes, and everybody near runs
      get answers() {
        const { throng } = arena;
        if (!throng) return null;
        return (o, who) =>
          o.p.job === 'guard' && !o.march
            ? { how: 'fight', end: 25 }
            : hypot(o.x - who.x, o.z - who.z) < (o === who ? 1 : 11)
              ? { how: 'flee', end: 7 }
              : null;
      },
      strike: (p, n) => {
        p.health -= n;
        return p.health < 0.05 && (p.dead = true);
      },
      // they beat each other down, not dead
      harm: (p, n) => {
        if (n >= 9) return (p.dead = true); // nobody gets up from that
        p.health = Math.max(0.1, p.health - n);
        return false;
      },
      // comes a moment after they went down, and by then they may have left, or begun another bout
      out: () => this.on && this.g.st.out && (this.throng ? this.#left() : this.#over('red', true)),
      talk: o => o.says ?? (o.party ? 'Not now.' : null),
    };
    this.people = new People(
      this.stage,
      homes,
      { up: (x, z) => (this.throng?.city ?? this.stormed)?.up(x, z) ?? this.stage.clip.h(x, z), clear: () => true }, // prettier-ignore
      { day, max: Math.max(160, ALL) },
    );
    g.shut = (x, z) => !!this.on && !!this.throng?.raided?.shut(x, z);
    g.marches.push(() => (this.on && this.throng?.marches()) || []);
    this.people.trodden = o => this.throng?.dies(o.id);
    this.people.more = add => {
      if (this.throng) return this.throng.show(add, this.world);
      if (this.field) {
        this.field.show(add);
        return this.battle.two?.forEach(q => !q.p.dead && add(q.world, q.p, this.scene.shows(q)));
      }
      for (const p of Object.values(s.people))
        if (!p.dead) add(this.world, p, { x: p.at[0], z: p.at[1], yaw: p.at[2], gear: p.kit.gear });
    };
  }
  get on() {
    return !!this.bout;
  }
  // Level open ground near where the roads part, the best first.
  #grounds() {
    const { g } = this,
      { x, z } = START();
    const l = [];
    for (let k = 0; k < 260; k++) {
      const a = k * 2.4,
        r = 40 + 24 * Math.sqrt(k),
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r,
        h = g.sample(X, Z);
      let bad = Math.max(0, g.out.hue) * 40 + r / 60;
      for (let i = 0; i < 12; i++) {
        const b = i * 0.5236,
          R = i % 2 ? 9 : 18,
          p = X + Math.cos(b) * R,
          q = Z + Math.sin(b) * R,
          y = g.sample(p, q);
        bad += Math.abs(y - h) * 1.2 + Math.max(0, g.out.hue) * 8 + (g.water(p, q) > y - 0.2 ? 60 : 0);
      }
      l.push([bad, X, Z]);
    }
    return l
      .sort((a, b) => a[0] - b[0])
      .slice(0, 12)
      .map(([, X, Z]) => [X, Z]);
  }
  // Where two lines can meet: level, or sloping one way, and open. From the middle, blue goes along yaw.
  #lay(to, sets) {
    const { g } = this,
      hill = sets ? 0 : this.lines.hill,
      { x, z } = START(),
      l = [],
      is = sets ?? hill,
      kept = (this.fields ??= {})[is]; // found once, and kept
    if (kept) {
      this.ground = kept;
      return void to((this.at = [kept.x, kept.z]));
    }
    for (let k = 0; k < 420; k++) {
      const a = k * 2.4,
        r = 40 + 30 * Math.sqrt(k),
        X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r,
        at = (p, q) => g.sample(X + p, Z + q),
        gx = (at(24, 0) - at(-24, 0)) / 48,
        gz = (at(0, 24) - at(0, -24)) / 48,
        steep = Math.hypot(gx, gz),
        // up the slope, or simply along the one side of it that is level
        yaw = hill ? Math.atan2(-gx, -gz) + (hill > 0 ? Math.PI : 0) : Math.atan2(-gz, gx),
        h = at(0, 0);
      let bad =
        Math.max(0, g.out.hue) * 40 + r / 90 + Math.abs(steep - (hill ? 0.16 : 0)) * (hill ? 160 : 260);
      for (let i = 0; i < 18; i++) {
        const b = i * 1.0472,
          R = [10, 22, 36][i % 3],
          p = Math.cos(b) * R,
          q = Math.sin(b) * R,
          y = at(p, q);
        bad +=
          Math.abs(y - h - gx * p - gz * q) * 1.5 +
          Math.max(0, g.out.hue) * 5 +
          (g.water(X + p, Z + q) > y - 0.2 ? 60 : 0);
      }
      l.push([bad, { x: X, z: Z, yaw }]);
    }
    let best = null;
    for (const [bad, o] of l.sort((a, b) => a[0] - b[0]).slice(0, sets ? 9 : 4)) {
      this.ground = o;
      this.at = [o.x, o.z];
      to(this.at);
      let n = 0;
      for (const r of [0, 14, 28])
        for (let i = 0; i < (r ? 6 : 1); i++) n += g.walls(o.x + Math.cos(i * 1.05) * r, o.z + Math.sin(i * 1.05) * r, 7).length; // prettier-ignore
      // where they stand and where they march nothing may lie in their rows
      if (sets)
        for (const u of [-13, -4.5, 4.5, 13])
          for (let b = -25; b < 42; b += 8.5)
            n += g.walls(o.x + Math.cos(o.yaw) * u + Math.sin(o.yaw) * b, o.z - Math.sin(o.yaw) * u + Math.cos(o.yaw) * b, 4.5).length; // prettier-ignore
      const v = bad + n * 4;
      if (!best || v < best.v) best = { v, o };
      if (n < 2) break;
    }
    this.fields[is] = best.o;
    if (best.o === this.ground) return;
    this.ground = best.o;
    this.at = [best.o.x, best.o.z];
    to(this.at);
  }
  // Before the gate of a city that can best be stormed.
  #before(to) {
    const { g } = this;
    this.place = null;
    for (const city of g.cities) {
      to((this.at = [city.at.x, city.at.z]));
      while (!city.built) city.tend(0, true);
      city.rampart.look(true);
      const place = gateOf(city, {
        ground: (x, z) => this.stage.clip.h(x, z),
        clear: (x, z) => 2 * g.walls(x, z, 2.5).length + (g.water(x, z) > g.sample(x, z) - 0.1 ? 20 : 0),
      });
      if (place && (!this.place || place.bad < this.place.bad)) Object.assign(this, { place, stormed: city });
      if (place?.bad < 12) break; // as good as it gets: the others need not be built for it
    }
    this.stormed.cleared = true;
    g.edge.outside.flee(this.stormed.name);
    // a place behind the gate from where one can see those who wait there, with no house in between
    const { at } = this.place;
    this.place.behind = [-5, 5, -2, 2, -8, 8, 0]
      .flatMap(u => [-20, -23, -17, -26].map(v => [u, v]))
      .find(([u, v]) =>
        [0, 0.25, 0.5, 0.75].every(k => {
          const q = at(u * (1 - k), v + (-8 - v) * k);
          return !g.walls(q.x, q.z, k ? 0.5 : 1.2).length;
        }),
      ) ?? [0, -15];
    // and one before it, over those who come, with no tree in the way
    this.place.before = [-19, 19, -14, 14, -9, 9, -25, 25, -4, 4]
      .flatMap(u => [62, 56, 50].map(v => [u, v]))
      .find(([u, v]) =>
        [0, 0.2, 0.4, 0.6, 0.8].every(k => {
          const q = at(u * (1 - k), v + (16 - v) * k);
          return !g.walls(q.x, q.z, 3.2).length;
        }),
      ) ?? [-19, 62];
    const p = at(0, 30);
    this.at = [p.x, p.z];
    to(this.at);
  }
  // To the side of where they will meet, looking along the front.
  #beside() {
    const { x, z, yaw } = this.ground,
      r =
        6 +
        Math.max(
          ...this.lines.sides.map(
            s =>
              (s.form === 'line' ? 0.24 : s.form === 'loose' ? 0.28 : 0) * s.n +
              (s.form === 'wall' ? 0.15 * s.n : 3),
          ),
        ),
      X = x + Math.cos(yaw) * r,
      Z = z - Math.sin(yaw) * r;
    return { x: X, z: Z, yaw: yaw + Math.PI / 2, pitch: -0.08 };
  }
  // kind: one of BOUTS.
  start(kind) {
    if (BOUTS[kind].as) {
      this.lines = BOUTS[kind].as();
      kind = 'lines';
    }
    const { g } = this,
      { st } = g,
      { s } = this.world;
    if (st.out) g.fight.wake();
    this.was ??= Object.fromEntries(LENT.map(k => [k, st[k]]));
    this.bout = kind;
    this.round = this.won = this.lost = 0;
    const { arms, many } = BOUTS[kind],
      to = ([x, z]) =>
        g.visit(
          BOUTS[kind].lines
            ? this.#beside()
            : many
              ? { x: x + (many.peasants > 100 ? 26 : 15), z: z + 5, yaw: 1.45, pitch: -0.12 }
              : { x, z: z + 11, yaw: 0, pitch: -0.06 },
        );
    if (arms) Object.assign(st, arms, { wear: 0 });
    this.world.s.people = {};
    this.people.fray.clear();
    this.people.lying.length = 0;
    this.people.pieces.list.length = 0;
    if (BOUTS[kind].street) {
      this.#clears();
      const city = g.cities[0];
      this.throng = new Throngs(city, {
        troops: BOUTS[kind].troops,
        things: g.walls,
        inWall: (x, y, z) => g.stage.inWall(x, y, z),
        stage: this.stage,
        homes: this.homes,
      });
      s.people = this.throng.folk();
      const { stand } = this.throng;
      this.at = [stand.x, stand.z];
      g.visit(stand);
      while (!city.built) city.tend(0, true);
      this.throng.settle();
      if (this.throng.open) return g.visit(stand); // among them
      const on = this.throng.scaffold();
      this.at = [on.x, on.z];
      g.visit({ ...on, y: on.y + 0.3, drop: true });
      return;
    }
    this.#clears();
    this.over = true; // nobody has won while nobody is there yet
    this.wait = 1e9;
    if (many?.sets === 'storm') this.#before(to);
    else if (BOUTS[kind].lines || many?.sets) this.#lay(to, many?.sets);
    else if (this.at) to(this.at);
    else
      // what stands about there is only known once one is there
      for (this.at of this.#grounds()) {
        to(this.at);
        if (!g.walls(...this.at, 15).length) break;
      }
    this.#begin();
  }
  // Back to where they were, with what they had.
  stop() {
    if (!this.on) return;
    const { was, g } = this;
    if (g.st.out) g.fight.wake(); // left while lying beaten
    this.bout = this.was = null;
    this.world.s.people = {};
    this.people.fray.clear();
    this.people.lying.length = 0;
    this.people.pieces.list.length = 0;
    this.stage.show(false);
    this.#clears();
    Object.assign(g.st, was);
    g.visit({ x: was.x, z: was.z, yaw: was.yaw, pitch: was.pitch });
  }
  // What is to be kept of the traveller while they are here: how they were before.
  lent() {
    return this.was ?? {};
  }
  #begin() {
    this.#clears();
    if (BOUTS[this.bout].many) return this.#musters(BOUTS[this.bout].many);
    const { sizes, watch, apart = 5, kits, leg, skill, darts, arms } = BOUTS[this.bout],
      { st, body, one } = this.g,
      { s } = this.world,
      [X, Z] = this.at;
    this.round++;
    this.wait = 0;
    this.over = false;
    s.people = {};
    this.people.fray.clear();
    this.people.lying.length = 0;
    this.people.pieces.list.length = 0;
    if (!watch) {
      Object.assign(st, { x: X, z: Z + apart, yaw: 0, hp: 1 });
      if (darts) Object.assign(st, arms);
      st.y = this.stage.clip.h(st.x, st.z);
      body.vx = body.vz = 0;
      one.yaw = 0;
    }
    SIDES.forEach(({ id: folk }, side) => {
      for (let i = 0; i < sizes[side]; i++) {
        const id = this.round * 200 + side * 100 + i,
          n = side || watch ? i : i + 1, // whoever is playing stands in the middle of theirs
          [gear, wear] = kits ? kits[(this.round - 1 + i) % kits.length] : KITS[(i + side) % KITS.length],
          x = X + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 1.9,
          z = Z + (side ? -apart : apart) + 0.8 * hash(id, 1, 1601),
          p = (s.people[id] = {
            id,
            name: NAMES[(id * 7) % NAMES.length],
            folk,
            job: 'guard',
            home: null,
            health: 1,
            bold: 0.8,
            born: -30,
            grudge: {},
            parents: [],
            kit: { gear, wear },
            skill: skill ?? 0.45 + 0.35 * hash(id, 2, 1601),
            at: [x, z, side ? Math.PI : 0],
          });
        this.people.fray.set(this.people.id(this.world, p), {
          world: this.world,
          p,
          x,
          z,
          yaw: p.at[2],
          mode: 'fight',
          foe: null,
          t: 0,
          next: 0.4 + hash(id, 3, 1601),
          end: 1e9,
          pick: f => this.#pick(f),
          darts,
        });
        if (leg && side) this.people.brawls.leg(p, leg[(this.round - 1) % leg.length]);
      }
    });
  }
  #clears() {
    this.g.stage.stuck?.clear(this.people);
    if (this.at) this.g.stage.stuck?.sweep(...this.at, 160);
    this.field?.stop();
    if (this.throng) this.at = null; // the fights want open ground
    this.throng?.gives();
    this.engines?.end();
    this.battle = this.field = this.throng = this.engines = this.scene = null;
    if (this.stormed && BOUTS[this.bout]?.many?.sets !== 'storm') {
      this.stormed.cleared = false;
      this.g.edge.outside.flee(null);
      this.stormed = this.at = null;
    }
  }
  // Two sides who mean it. Everybody is somebody new each time.
  #musters(many) {
    const [x, z] = this.at,
      { s } = this.world;
    this.round++;
    this.wait = 0;
    this.over = false;
    s.people = {};
    this.people.fray.clear();
    this.people.lying.length = 0;
    this.people.pieces.list.length = 0;
    this.battle = new Battle({
      seed: this.round * 7919,
      wet: this.g.air?.rain ?? 0,
      up: (x, z) => this.stormed?.up(x, z) ?? this.stage.clip.h(x, z),
      air: new Air(this.stage),
    });
    if (BOUTS[this.bout].lines) return this.#lines();
    if (many.sets === 'settled') return this.#settles();
    if (many.sets) return this.#sets(many);
    if (many.plate) return this.#plate(many.plate);
    if (many.grind) return this.#grind(many.grind);
    uprising(this.battle, {
      x,
      z,
      ...many,
      who: (side, i) => {
        const id = this.round * 2000 + side * 1000 + i,
          p = (s.people[id] = {
            id,
            name: NAMES[id % NAMES.length],
            folk: SIDES[side].id,
            job: side ? 'farmer' : 'guard',
            trade: side ? ['farmer', 'woodcutter', 'digger', 'gatherer'][i % 4] : undefined,
            home: null,
            health: 1,
            bold: 0.5,
            born: -20 - 30 * hash(id, 4, 1601),
            grudge: {},
            parents: [],
          });
        return { id: this.people.id(this.world, p), p, world: this.world };
      },
    });
    this.field = new Battlefield(this.people, this.battle, { near: TOUCH ? 40 : 64 });
    this.battle.onOver = won => {
      const [a, b] = this.battle.tally();
      this.g.hint(
        won === 0
          ? `The wall held. ${b.hurt + b.dead} peasants are down and ${b.ran} ran; of ${a.of} soldiers ${a.stand} still stand.`
          : `The wall is broken. It cost ${b.hurt + b.dead} peasants.`,
        7,
      );
    };
  }
  #lines() {
    const { battle, people, world } = this,
      { s } = world;
    orders(this.lines);
    muster(battle, this.lines, this.ground, (side, i) => {
      const id = this.round * 2000 + side * 1000 + i,
        p = (s.people[id] = {
          id,
          name: NAMES[id % NAMES.length],
          folk: SIDES[side].id,
          job: this.lines.sides[side].drill === 'peasants' ? 'farmer' : 'guard',
          home: null,
          health: 1,
          bold: 0.6,
          born: -18 - 25 * hash(id, 4, 1601),
          grudge: {},
          parents: [],
        });
      return { id: people.id(world, p), p, world };
    });
    this.field = new Battlefield(people, battle, { near: TOUCH ? 40 : 64 });
    people.onMaimed = () => this.battle?.tale?.maimed();
    this.told = null;
    this.battle.onOver = () => {
      remember(this.lines, battle);
      this.g.hint(ended(battle), 8);
    };
  }
  // What sieges.js sets up. What is heavy, and what burns, is drawn by base/enginery.js.
  #sets({ near = TOUCH ? 48 : 110 }) {
    const { battle, people, world, g, ground } = this,
      who = (side, i, as) => {
        const id = this.round * 2000 + side * 1000 + i,
          p = (world.s.people[id] = { id, name: NAMES[id % NAMES.length], folk: SIDES[side].id, job: side ? 'farmer' : 'guard', trade: side ? ['farmer', 'woodcutter', 'digger', 'gatherer'][i % 4] : undefined, home: null, health: 1, bold: 0.6, born: -18 - 30 * hash(id, 4, 1601), grudge: {}, parents: [] }); // prettier-ignore
        if (as === 'brother') {
          p.livery = { to: 'sun', white: true };
          p.sex = 'm';
          const { kit } = livery(p.livery);
          return { id: people.id(world, p), p, world, gear: kit.gear, wear: kit.wear + WEAR.plates };
        }
        return { id: people.id(world, p), p, world };
      },
      // level, dry and with nothing standing on it
      level = ({ x, z }) => {
        const h = g.sample(x, z);
        let bad = g.walls(x, z, 9).length * 3;
        for (let i = 0; i < 8; i++) {
          const p = x + Math.cos(i * 0.785) * 7,
            q = z + Math.sin(i * 0.785) * 7,
            y = g.sample(p, q);
          bad += Math.abs(y - h) + (g.water(p, q) > y - 0.1 ? 20 : 0);
        }
        return bad;
      };
    this.scene = this.stormed ? stormed(battle, this.place, who) : marches(battle, ground, who, { level });
    this.field = new Battlefield(people, battle, { near });
    this.engines = new Enginery(this.stage, this.homes.mat, battle, {
      sound: din(g.sound, () => this.stage.eye),
      at: (m, part) => ((part = SPOT[part] ?? part), people.atPart?.(m.id, PART[part], JOINT[PART[part]])),
    });
    battle.onOver = () => g.hint(this.scene.says(), 10);
  }
  // Two armies of whom only two fight, and those mean it.
  #settles() {
    const { people, world } = this;
    this.battle = parley({
      people,
      ground: this.ground,
      seed: this.round,
      up: (x, z) => this.stage.clip.h(x, z),
      who: (side, i, more) => {
        const id = this.round * 2000 + side * 1000 + i,
          p = (world.s.people[id] = { id, name: NAMES[id % NAMES.length], folk: SIDES[side].id, job: 'guard', home: null, health: 1, bold: 0.6, born: -18 - 25 * hash(id, 4, 1601), grudge: {}, parents: [], ...more }); // prettier-ignore
        // whoever fights for all of them does not fight for show
        return { id: people.id(world, p), p, world: more ? this.#real : world };
      },
    });
    this.scene = this.battle.scene;
    this.field = new Battlefield(people, this.battle, { near: TOUCH ? 56 : 120 });
  }
  get #real() {
    const { world } = this;
    return (this.earnest ??= Object.assign(Object.create(world), { harm: (p, n) => ((p.health = Math.max(0, p.health - n)), p.health < 0.03 && (p.dead = true)) })); // prettier-ignore
  }
  // Equally many and equally good.
  #grind(n) {
    const { battle, people, world } = this,
      [x, z] = this.at;
    grind(battle, {
      x,
      z,
      n,
      who: (side, i) => {
        const id = this.round * 2000 + side * 1000 + i,
          p = (world.s.people[id] = { id, name: NAMES[id % NAMES.length], folk: SIDES[side].id, job: i < n ? 'guard' : 'farmer', home: null, health: 1, bold: 0.6, born: -18 - 25 * hash(id, 4, 1601), grudge: {}, parents: [] }); // prettier-ignore
        // one in five has stood in a wall before, and it shows
        if (i < n && hash(id, 9, 1601) < 0.2) {
          const old = { side: hash(id, 11, 1601) < 0.5 ? -1 : 1, day: people.wounds.day - 300 };
          people.wounds.lose(p, { ...old, what: hash(id, 10, 1601) < 0.3 ? 'eye' : 'scar', part: 'head' });
          if (hash(id, 12, 1601) < 0.5)
            people.wounds.lose(p, { ...old, side: -old.side, what: 'scar', part: 'head' });
        }
        return { id: people.id(world, p), p, world };
      },
    });
    this.field = new Battlefield(people, battle, { near: TOUCH ? 40 : 64 });
    battle.onOver = won => {
      const [a, b] = battle.tally(),
        { pauses, saved } = battle.relief,
        l = won ? a : b,
        w = won ? b : a;
      this.g.hint(
        `One wall has broken after ${Math.max(1, Math.round(battle.t / 60))} minutes and ${pauses} pauses for breath. It lost ${l.hurt + l.dead}, the other ${w.hurt + w.dead}; ${saved[0] + saved[1] || 'none'} of the wounded were dragged out in time.`,
        9,
      );
    };
  }
  // Him against so many of them.
  #plate(n) {
    const { battle, people, world } = this,
      [x, z] = this.at;
    const him = alone(battle, {
      x,
      z,
      n,
      who: (side, i) => {
        const id = this.round * 2000 + side * 1000 + i,
          p = (world.s.people[id] = { id, name: NAMES[id % NAMES.length], folk: SIDES[side].id, job: 'guard', home: null, health: 1, bold: 0.6, born: -18 - 25 * hash(id, 4, 1601), grudge: {}, parents: [] }); // prettier-ignore
        return { id: people.id(world, p), p, world };
      },
    });
    this.field = new Battlefield(people, battle, { near: TOUCH ? 40 : 64, mat: this.g.fight.mesh.material });
    battle.onOver = won => {
      const b = battle.tally()[1],
        { iron } = him;
      this.g.hint(
        won
          ? `He is down. It took ${n} of them: ${b.hurt + b.dead} lie there, and iron reached him ${iron.wounds} times.`
          : `Nobody is left to stop him. ${b.hurt + b.dead} are down and ${b.ran} ran; they struck him ${iron.glanced + iron.wounds} times, and ${iron.wounds || 'none'} got through.`,
        9,
      );
    };
  }
  // What there is to say about it: as soon as they have met, and at the end.
  get tale() {
    const { battle } = this;
    return battle?.tale?.told ? [...said(battle, this.lines), ended(battle)] : null;
  }
  #up(folk) {
    const l = [];
    for (const [id, f] of this.people.fray) if (f.p?.folk === folk && f.mode === 'fight') l.push([id, f]);
    return l;
  }
  // Beaten down in the street: they have had enough of it by the time one looks up, and go on.
  #left() {
    this.g.fight.wake(0.5);
    this.people.stir?.ends('you');
    this.g.hint('You come to in the street. Nobody has moved you.', 5);
  }
  // Whom somebody goes for: whoever is near, and rather one that nobody else has.
  #pick(f) {
    const { st } = this.g,
      l = this.#up(f.p.folk === 'red' ? 'blue' : 'red'),
      busy = foe => this.#up(f.p.folk).filter(([, q]) => q !== f && q.foe === foe).length;
    if (f.p.folk === 'red' && !BOUTS[this.bout].watch && !st.out) l.push(['you', st]);
    let best = null,
      least = 1e9;
    for (const [id, q] of l) {
      // somebody of theirs who is down on the ground or reeling, and has this one over them
      const help = this.people.fray.get(q.foe),
        d =
          Math.hypot(q.x - f.x, q.z - f.z) +
          2.4 * busy(id) -
          (id === f.foe ? 1.2 : 0) -
          (help && help !== f && (help.flat > 0 || help.stun > 0 || help.kneel) ? 1.8 : 0);
      if (d < least) {
        least = d;
        best = id;
      }
    }
    return best;
  }
  #over(winner, you) {
    if (this.over) return;
    this.over = true;
    this.wait = you ? 0.1 : 4.5;
    const { watch, sizes } = BOUTS[this.bout],
      mine = winner === 'blue';
    if (mine) this.won++;
    else this.lost++;
    if (watch) this.g.hint(`${mine ? 'Blue' : 'Red'} wins. Blue ${this.won}, red ${this.lost}.`, 4);
    else
      this.g.hint(
        `${mine ? (sizes[0] ? 'Your side wins' : 'You win') : 'You are beaten'}. Won ${this.won}, lost ${this.lost}. The menu ends it.`,
        4,
      );
  }
  // The boards one looks on from are there to stand on.
  around(x, z, r) {
    const e = this.throng?.board;
    return e && Math.hypot(e.d.x - x, e.d.z - z) < r + 3 ? [e] : [];
  }
  update(dt, { day, playing }) {
    if (!this.on) return;
    const { st, fight } = this.g,
      [X, Z] = this.at;
    this.world.s.hour = day * 24;
    if (playing && Math.hypot(st.x - X, st.z - Z) > FAR) {
      // gone off by themselves: they keep where they are, and get their things back
      const { was } = this;
      if (st.out) fight.wake();
      for (const k of ['sword', 'shield', 'wear', 'hp']) st[k] = was[k];
      this.bout = this.was = this.#clears();
      this.people.fray.clear();
      this.world.s.people = {};
      this.stage.show(false);
      return;
    }
    if (this.throng) this.throng.update(dt);
    else if (this.field) {
      this.field.update(dt);
      this.engines?.update(dt);
      if (BOUTS[this.bout].lines) {
        const T = this.battle.tale;
        if (T.told && !this.told && this.battle.t > T.at + 7)
          this.g.hint((this.told = said(this.battle, this.lines)).join(' '), 14);
      } else if (this.battle.after > 90) this.#begin();
    } else if (this.over) {
      if ((this.wait -= dt) < 0) {
        if (st.out) fight.wake();
        this.#begin();
      }
    } else if (!this.#up('red').length) this.#over('blue');
    else if (BOUTS[this.bout].watch && !this.#up('blue').length) this.#over('red');
    this.people.update(dt, day, st, playing);
  }
}
