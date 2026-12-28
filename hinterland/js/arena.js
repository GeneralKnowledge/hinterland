// A place to try the fighting: two sides on open ground, one against one or five against five, with whoever is playing among them or only
// looking on. When one side is down the next bout begins, until somebody has had enough. Nothing here belongs to the world: nobody in it
// has a home or remembers anything, nothing is taken, and the traveller gets back whatever they came with.
import { People } from 'base/people.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { Part } from './part.js';
import { START } from './visit.js';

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
  LENT = ['x', 'y', 'z', 'yaw', 'pitch', 'hp', 'sword', 'shield', 'wear'];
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
  two: { name: 'One against two', sizes: [0, 2], arms: ARMED },
  five: { name: 'Five against five', sizes: [4, 5], arms: ARMED },
  watch: { name: 'Watch five against five', sizes: [5, 5], watch: true },
};
export class Arena extends Part {
  constructor(g, homes, day) {
    super();
    this.g = g;
    this.name = 'arena';
    this.stage = g.stage.part();
    this.stage.show(false);
    this.bout = null; // which of BOUTS is going on
    this.was = null; // how the traveller was before
    this.round = this.won = this.lost = 0;
    const you = { blue: 1, red: -0.4 },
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
      friend: p => p.folk === 'blue',
      strike: (p, n) => {
        p.health -= n;
        return p.health < 0.05 && (p.dead = true);
      },
      // they beat each other down, not dead
      harm: (p, n) => {
        p.health = Math.max(0.1, p.health - n);
        return false;
      },
      // comes a moment after they went down, and by then they may have left, or begun another bout
      out: () => this.on && this.g.st.out && this.#over('red', true),
      talk: () => null,
    };
    this.people = new People(
      this.stage,
      homes,
      { up: (x, z) => this.stage.clip.h(x, z), clear: () => true },
      { day, max: 12 },
    );
    this.people.more = add => {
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
  // kind: one of BOUTS.
  start(kind) {
    const { g } = this,
      { st } = g;
    if (st.out) g.fight.wake();
    this.was ??= Object.fromEntries(LENT.map(k => [k, st[k]]));
    this.bout = kind;
    this.round = this.won = this.lost = 0;
    const { arms } = BOUTS[kind],
      to = ([x, z]) => g.visit({ x, z: z + 11, yaw: 0, pitch: -0.06 });
    if (arms) Object.assign(st, arms, { wear: 0 });
    this.world.s.people = {};
    this.people.fray.clear();
    this.people.lying.length = 0;
    if (this.at) to(this.at);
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
    this.stage.show(false);
    Object.assign(g.st, was);
    g.visit({ x: was.x, z: was.z, yaw: was.yaw, pitch: was.pitch });
  }
  // What is to be kept of the traveller while they are here: how they were before.
  lent() {
    return this.was ?? {};
  }
  #begin() {
    const { sizes, watch, apart = 5, kits, leg } = BOUTS[this.bout],
      { st, body, one } = this.g,
      { s } = this.world,
      [X, Z] = this.at;
    this.round++;
    this.wait = 0;
    this.over = false;
    s.people = {};
    this.people.fray.clear();
    this.people.lying.length = 0;
    if (!watch) {
      Object.assign(st, { x: X, z: Z + apart, yaw: 0, hp: 1 });
      st.y = this.stage.clip.h(st.x, st.z);
      body.vx = body.vz = 0;
      one.yaw = 0;
    }
    SIDES.forEach(({ id: folk }, side) => {
      for (let i = 0; i < sizes[side]; i++) {
        const id = this.round * 20 + side * 10 + i,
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
            skill: 0.45 + 0.35 * hash(id, 2, 1601),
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
        });
        if (leg && side) this.people.brawls.leg(p, leg[(this.round - 1) % leg.length]);
      }
    });
  }
  #up(folk) {
    const l = [];
    for (const [id, f] of this.people.fray) if (f.p?.folk === folk && f.mode === 'fight') l.push([id, f]);
    return l;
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
      this.bout = this.was = null;
      this.people.fray.clear();
      this.world.s.people = {};
      this.stage.show(false);
      return;
    }
    if (this.over) {
      if ((this.wait -= dt) < 0) {
        if (st.out) fight.wake();
        this.#begin();
      }
    } else if (!this.#up('red').length) this.#over('blue');
    else if (BOUTS[this.bout].watch && !this.#up('blue').length) this.#over('red');
    this.people.update(dt, day, st, playing);
  }
}
