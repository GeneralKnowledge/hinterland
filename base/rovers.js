// Foxes and wild boar: what goes about at night between the wood and the farms, and why. Off until a game makes one.
// A fox lives in an earth of its own. It comes out when it gets dark, trots about its ground on ways of its own, stands still to listen for a mouse under the
// grass and comes down on it from above, sends the rabbits below ground, takes its share of whatever lies dead, and tries for the hens, until a dog has seen it.
// In late spring there are cubs before the earth. Boar lie up by day, close together, and go out to turn over the ground at night: sows with their
// young, striped until the middle of summer, and the old boars alone. They go away from people; a sow with young says so first, and then she means it.
// Where wolves have a den, there are pups before it from late spring until autumn. One of the grown ones is always with them; another comes home from the hunt
// with meat in its belly, is mobbed, licked about the mouth, and gives it up to them. From people they withdraw: the pups go under, the others stand off and wait.
// How they are (what is Claude's own choice is said in hinterland/HABITATS.md): wildlifeonline.me.uk, red fox and wild boar.
import { within } from './paces.js';
import { Bodies } from './bodies.js';
import { among, wrap } from './kin.js';
import { hash, smooth } from './random.js';
import { habit, drop, post, busy, SOAKS } from './atease.js';

const { sin, cos, atan2, hypot, min, max, floor, abs, PI } = Math,
  R = (a, b) => a + (b - a) * Math.random(),
  to = (v, w, k) => v + (w - v) * (1 - Math.exp(-k)),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  way = (a, b) => atan2(a.x - b.x, a.z - b.z),
  any = l => l[floor(Math.random() * l.length)];
export const COATS = {
  fox: [[0x5e331a, 0xa9a090, 0x1a1412, 0x0c0a09], [0x50301c, 0x9a9182, 0x1a1412, 0x0c0a09]], // prettier-ignore
  boar: [[0x33291f, 0x4a3d30, 0x5a463c, 0x100d0b, 0xb9ad90], [0x231d18, 0x3a3027, 0x4a3a32, 0x0e0b0a, 0xb9ad90]], // prettier-ignore
  boarlet: [[0x553a24, 0x94794f, 0x5a463c, 0x17110d]],
};
const MANY = { fox: 6, boar: 9, boarlet: 12, hen: 1, wolf: 9 },
  SEEN = 190,
  HUDDLE = { room: 0.95, hold: 4 },
  BATHES = 100, // seconds at the water of an evening
  HOW = { wolf: { wide: 0.3, hp: 1, meat: 3, high: 0.6 }, fox: { wide: 0.2, hp: 0.35, meat: 1, high: 0.35 }, boar: { wide: 0.4, hp: 1.4, meat: 9, high: 0.65 }, boarlet: { wide: 0.18, hp: 0.25, meat: 2, high: 0.3 } }; // prettier-ignore

export class Rovers {
  // land: { h(x, z), dark(): 0..1, trunks(x, z, r), wet(x, z), day(): the date, whole days counted on,
  //   earths(x, z, r): [{ id, x, z, cubs }] where a fox lives; sounders(x, z, r): [{ id, x, z, sows, young, striped }], no sows: an old boar alone;
  //   dens(x, z, r): [{ id, x, z, pups, size }] where wolves have young, size: 0..1 how big these are;
  //   hens(x, z, r): [{ x, z, id }] that are out of doors, dogs(x, z, r): [{ x, z }], bay(dog, fox): it has been seen; take(hen): it has caught one, false if it has not;
  //   carrion(x, z, r): [{ x, z }], warrens(x, z, r): [{ x, z }], feed(sounder): where the boar go tonight, { x, z, r };
  //   abroad(): whether it is time for a fox to be about, calls(): and for it to scream; empty(id): nobody is left of a home, and it is not to be given again for a while }
  // Any but the first four may be left out. say(what, beast). hunt { off(), bite(b, n) }, for a game where they can be killed and a boar can hurt.
  // onBoar('seen' | 'warns' | 'comes', beast), onFox('hen' | 'seen', fox)
  hunt = null;
  onBoar = null;
  onFox = null;
  dead = [];
  guests = []; // wolves somebody else moves, drawn with these and nobody's quarry: functions that give bodies
  shown = [];
  constructor(stage, uniforms, land, { coats = COATS, say = () => {}, bodies } = {}) {
    Object.assign(this, { land, say, t: 0, look: 0, foxes: new Map(), boars: new Map(), wolves: new Map() });
    this.bodies = bodies ?? new Bodies(stage, uniforms, coats, { many: MANY, h: land.h });
  }
  #beast(kind, x, z, o = {}) {
    return { kind, x, z, y: this.land.h(x, z), yaw: R(0, 6.28), v: 0, step: R(0, 9), low: 0, look: 0, size: R(0.94, 1.07), seed: Math.random(), coat: 0, bank: 0, lie: 0, tip: 0, hop: 0, tail: 0.3, wait: R(0, 3), hp: HOW[kind].hp, ...o }; // prettier-ignore
  }
  hide() {
    this.bodies.draw((this.shown = []));
  }
  // Where a fox is just now, for those that fear it (small.js).
  // Where the grown boar are: nobody eats or drinks beside them (beasts.js).
  rough() {
    return [...this.boars.values()].flatMap(e => e.list.filter(b => !b.small && !b.lies));
  }
  threats() {
    return [
      ...[...this.foxes.values()].map(e => e.b),
      ...[...this.wolves.values()].flatMap(e => e.list),
      ...this.guests.flatMap(f => f()),
    ]
      .filter(b => !b.in)
      .map(b => ({ x: b.x, z: b.z, speed: b.v }));
  }
  update(dt, who, speed) {
    dt = min(dt, 0.1);
    this.t += dt;
    const { land } = this,
      out = [],
      dark = land.dark();
    if ((this.look -= dt) < 0) {
      this.look = 0.9;
      this.#keep(this.foxes, land.earths?.(who.x, who.z, SEEN) ?? [], who, e => this.#earth(e));
      this.#keep(this.boars, land.sounders?.(who.x, who.z, SEEN + 60) ?? [], who, e =>
        this.#sounder(e, dark),
      );
      this.#keep(this.wolves, land.dens?.(who.x, who.z, SEEN) ?? [], who, e => this.#den(e));
    }
    for (const e of this.foxes.values()) this.#fox(e, dt, who, speed, dark, out);
    for (const e of this.boars.values()) this.#troop(e, dt, who, speed, dark, out);
    for (const e of this.wolves.values()) this.#home(e, dt, who, speed, out);
    for (const b of this.dead) {
      b.gone += dt;
      b.fall = min(1, b.fall + dt * 2.4);
      out.push(b);
    }
    this.dead = this.dead.filter(b => b.gone < 900 && far(b, who) < SEEN * 1.5);
    this.bodies.draw([...out, ...this.guests.flatMap(f => f())]);
    this.shown = out.filter(b => b.kind !== 'hen');
  }
  #keep(map, l, who, make) {
    const seen = new Set(l.map(e => e.id));
    for (const e of l) if (!map.has(e.id)) map.set(e.id, make(e));
    for (const [id, e] of map) if (!seen.has(id) && !(e.list ?? [e.b]).some(b => !b.in && far(b, who) < SEEN)) map.delete(id); // prettier-ignore
  }
  // One step of any of them: round trunks and not into water.
  #move(b, dt, v, yaw, { low = 0, turn = 5 } = {}) {
    const { land } = this;
    if (v > 0.2) {
      if ((b.see = (b.see ?? 0) - dt) < 0) {
        b.see = 0.14;
        let q = 0;
        const X = b.x - sin(b.yaw) * 2.4,
          Z = b.z - cos(b.yaw) * 2.4;
        for (const t of land.trunks?.(X, Z, v > 3 ? 3.4 : 1.7) ?? []) {
          const a = wrap(way(b, t) - b.yaw);
          if (abs(a) < 1.3) q -= Math.sign(a || 1) * (1.3 - abs(a)) * 0.9;
        }
        if (land.wet?.(X, Z))
          q = land.wet(b.x - sin(b.yaw + 0.9) * 3, b.z - cos(b.yaw + 0.9) * 3) ? -1.5 : 1.5;
        b.off = max(-1.6, min(1.6, q));
      }
      yaw += b.off ?? 0;
    }
    const by = wrap(yaw - b.yaw);
    if (v > 0.05 || b.v > 0.1) b.yaw += by * (1 - Math.exp(-dt * turn));
    b.bank = to(b.bank, v > 3 ? -by * 0.2 : 0, dt * 4);
    b.v = within(b, to(b.v, v, dt * (v > b.v ? 5 : 7)), dt);
    if (b.v < 0.02) b.v = 0;
    const x = b.x - sin(b.yaw) * b.v * dt,
      z = b.z - cos(b.yaw) * b.v * dt;
    if (!land.wet?.(x, z) || land.wet(b.x, b.z)) [b.x, b.z] = [x, z];
    b.y = to(b.y, land.h(b.x, b.z), dt * 14);
    b.low = to(b.low, low, dt * (low < b.low ? 7 : 4));
    b.step += dt * (b.v < 3 ? b.v * (b.kind === 'boar' ? 4.6 : 6.2) : 11 + b.v * 0.5);
  }

  // ---- foxes
  #earth(e) {
    const b = this.#beast('fox', e.x, e.z, { in: R(1, 25), mood: 'in', coat: +(hash(floor(e.x), floor(e.z), 2701) < 0.3), id: e.id }); // prettier-ignore
    return { ...e, b, young: Array.from({ length: e.cubs ?? 0 }, () => this.#beast('fox', e.x, e.z, { size: 0.5, in: R(0, 9), cub: true })) }; // prettier-ignore
  }
  #plan(e, b) {
    const { land } = this,
      day = floor(land.day?.() ?? 0),
      l = [];
    const hens = e.stole === day ? [] : (land.hens?.(e.x, e.z, 230) ?? []),
      meat = land.carrion?.(b.x, b.z, 160) ?? [],
      holes = land.warrens?.(b.x, b.z, 120).filter(w => far(w, e) > 12) ?? [];
    if (hens.length)
      l.push(() => ({ mood: 'raid', hen: hens.reduce((a, h) => (far(h, b) < far(a, b) ? h : a)) }));
    if (meat.length) l.push(() => ({ mood: 'go', goal: any(meat), then: 'eat' }));
    if (holes.length) l.push(() => ({ mood: 'go', goal: any(holes), then: 'sit' }));
    const ducks = this.t > (b.next ?? 0) ? (land.fowl?.(e.x, e.z, 130) ?? []) : [];
    if (ducks.length) l.push(...Array(b.hungry ? 30 : 2).fill(() => ({ mood: 'stalk', duck: any(ducks), rush: false }))); // prettier-ignore
    l.push(() => {
      const a = R(0, 6.28),
        r = R(18, 95);
      return { mood: 'go', goal: { x: e.x + sin(a) * r, z: e.z + cos(a) * r }, then: 'mouse' };
    });
    Object.assign(b, { t: 0, hunts: floor(R(2, 5)), hen: null }, any(l)());
    if (b.goal && land.wet?.(b.goal.x, b.goal.z)) b.mood = 'home';
  }
  #fox(e, dt, who, speed, dark, out) {
    const { land } = this,
      { b } = e,
      d = far(b, who),
      night = (land.abroad?.() ?? dark > 0.1) && !((land.rain?.() ?? 0) > SOAKS); // in heavy rain it stays below ground
    this.#cubs(e, dt, who, dark, out);
    if (b.in) {
      b.in = max(0.01, b.in - dt);
      if (b.in > 0.02 || !night || far(e, who) < 13) return;
      Object.assign(b, { in: 0, x: e.x, z: e.z, y: land.h(e.x, e.z), mood: 'look', t: 0, loot: null });
    }
    b.t = (b.t ?? 0) + dt;
    b.scared = max(0, (b.scared ?? 0) - dt);
    let v = 0,
      yaw = b.yaw,
      low = 0,
      lie = 0,
      tip = 0,
      hop = 0,
      tail = 0.35,
      turn = 6,
      look = 0;
    // a dog, or somebody: first it stands and looks, and then it is gone
    const dog = !b.scared && land.dogs?.(b.x, b.z, 26)[0];
    if (dog) {
      land.bay?.(dog, b);
      Object.assign(b, { scared: 12, from: { x: dog.x, z: dog.z } });
    }
    const near = speed > 3 ? 26 : speed > 0.4 ? 14 : 6.5;
    if (d < near) {
      if (!b.scared) this.onFox?.('seen', b);
      Object.assign(b, { scared: 6, from: { x: who.x, z: who.z } });
    }
    if (b.scared) {
      b.leap = null;
      if (b.mood !== 'home') b.mood = 'home';
      v = 8.5;
      const home = way(b, e),
        off = b.from ? atan2(b.from.x - b.x, b.from.z - b.z) : home;
      yaw = b.from && far(b, b.from) < 22 && abs(wrap(home - off)) > 1.2 ? off : home;
      tail = 0.15;
    } else if (d < near * 1.9 && speed > 0.2 && b.mood !== 'raid') {
      look = wrap(way(b, who) - b.yaw);
      if (abs(look) > 1) yaw = way(b, who);
      if (abs(look) > 1) v = 0.06;
    } else if (b.mood === 'look') {
      look = 1.1 * sin(b.t * 1.3 + b.seed * 9);
      if (b.t > 3.5) this.#plan(e, b);
    } else if (b.mood === 'go') {
      // never straight, and never quite in a hurry
      const D = far(b, b.goal);
      v = 2.1;
      yaw = way(b, b.goal) + (D > 9 ? 0.5 * sin(this.t * 0.31 + b.seed * 20) : 0);
      low = 0.25;
      if (D < 1.6 || b.t > 90) Object.assign(b, { mood: b.then, t: 0, leap: null });
    } else if (b.mood === 'mouse') {
      [v, yaw, low, tip, hop, look, tail] = this.#mousing(e, b, dt);
      turn = 3;
    } else if (b.mood === 'eat' || b.mood === 'sit') {
      low = b.mood === 'eat' ? 0.95 + 0.05 * sin(b.t * 9) : 0;
      lie = b.mood === 'sit' ? 0.25 : 0;
      tip = b.mood === 'sit' ? 0.5 : 0;
      look = b.mood === 'sit' ? 0.8 * sin(b.t * 0.6) : 0;
      if (b.t > 24) this.#plan(e, b);
    } else if (b.mood === 'stalk') {
      // through the reeds to the bank, and the last of it in one rush. They have always seen it in time
      const q = b.duck,
        D = far(b, q),
        wet = d => land.wet?.(b.x - sin(b.yaw) * d, b.z - cos(b.yaw) * d) && D < 40,
        edge = b.rush && wet(1.6);
      yaw = way(b, q);
      if (q.up || b.t > 100 || edge)
        Object.assign(b, { mood: 'shore', t: 0, rush: false, next: this.t + R(240, 500) }); // prettier-ignore
      else if (b.rush || D < 8 || wet(9)) [b.rush, v] = [true, 7];
      else {
        v = D > 21 ? 2.4 : sin(b.t * 0.9) > -0.4 ? 0.85 : 0;
        lie = D > 21 ? 0 : 0.42;
        low = 0.3;
      }
    } else if (b.mood === 'shore') {
      // it looks after them, and then does as if nothing had been
      yaw = b.t < 2 && b.duck ? way(b, b.duck) : b.yaw;
      look = b.t < 4 ? 0.3 * sin(b.t) : 0.9 * sin(b.t * 1.4);
      tail = 0.5;
      if (b.t > 7) this.#plan(e, b);
    } else if (b.mood === 'raid') {
      const h = b.hen,
        D = far(b, h);
      yaw = way(b, h);
      if (h.in || h.fall || h.held || b.t > 110) this.#plan(e, b);
      else if (b.rush || D < 7) {
        b.rush = true;
        v = 7.5;
        if (D < 0.55) {
          b.rush = false;
          if (land.take?.(h) !== false) {
            Object.assign(b, { mood: 'home', loot: { ...h, kind: 'hen', in: false }, scared: 0 });
            e.stole = floor(land.day?.() ?? 0);
            this.onFox?.('hen', b);
          } else b.mood = 'home';
        } else if (b.t > 105) b.rush = false;
      } else {
        // along the hedge, and the last of it flat on the ground
        v = D > 26 ? 2.4 : sin(b.t * 0.9) > -0.4 ? 0.75 : 0;
        lie = D > 26 ? 0 : 0.42;
        low = D > 26 ? 0.2 : 0.35;
      }
    } else {
      // home, with or without something
      v = b.loot ? 4.6 : 2.3;
      yaw = way(b, e);
      if (!b.loot && b.t > 4 && night && d > 40 && Math.random() < dt * 0.05) this.#plan(e, b);
    }
    if (b.mood === 'home' && far(b, e) < 0.8) {
      b.in = b.scared ? R(40, 120) : R(8, 40);
      b.loot = null;
      b.scared = b.v = 0;
      return;
    }
    if (!night && b.mood !== 'home') b.mood = 'home';
    this.#move(b, dt, v, yaw, { low, turn: v > 4 ? 9 : turn });
    b.lie = to(b.lie, lie, dt * 6);
    b.tip = b.leap ? tip : to(b.tip, tip, dt * 6);
    b.hop = hop;
    b.look = to(b.look, max(-1.2, min(1.2, look)), dt * 6);
    b.tail = to(b.tail, tail, dt * 5);
    // in the cold months they scream for one another
    if (b.v < 0.3 && land.calls?.() && Math.random() < dt * 0.02) this.say('fox', b);
    if (d < SEEN) out.push(b);
    if (b.loot) out.push(Object.assign(b.loot, { x: b.x - sin(b.yaw) * 0.42 * b.size, z: b.z - cos(b.yaw) * 0.42 * b.size, y: b.y + 0.22, yaw: b.yaw + 1.4, lie: 1, tip: 0, v: 0, low: 1, hop: 0 })); // prettier-ignore
  }
  // It walks as if on eggs, stands and listens, with its head now to this side and now to that, goes up in a high bend, and comes down nose and forefeet first.
  #mousing(e, b, dt) {
    if (!b.leap) {
      if (b.t < 3) return [0.55, b.yaw + 0.25 * sin(b.t * 2 + b.seed * 9) * dt * 9, 0.1, 0, 0, 0, 0.4];
      if (b.t < 5.6) return [0, b.yaw, 0.32, 0, 0, 0.45 * Math.sign(sin(b.t * 4.2)), 0.45]; // under the grass, a little to the left
      b.leap = { t: 0, long: R(1.7, 2.9) };
    }
    const l = b.leap,
      T = 0.62;
    l.t += dt;
    if (l.t < T) {
      const u = l.t / T;
      b.v = l.long / T;
      return [b.v, b.yaw, u < 0.5 ? 0 : 0.6, 0.75 * (1 - 2.3 * u), 0.95 * 4 * u * (1 - u), 0, 0.9];
    }
    if (l.t < T + 1.3) return [0, b.yaw, 1, -0.42 * (1 - smooth(T + 0.8, T + 1.3, l.t)), 0, 0, 0.95]; // the tail stands up out of the grass
    l.got ??= Math.random() < 0.35;
    if (l.got && l.t < T + 4) return [0, b.yaw, 0.15 + 0.12 * sin(l.t * 16), 0, 0, 0, 0.4];
    Object.assign(b, { leap: null, t: 0, yaw: b.yaw + R(-0.4, 0.4) });
    if (--b.hunts < 0) b.mood = Math.random() < 0.3 ? 'home' : 'look';
    return [0, b.yaw, 0, 0, 0, 0, 0.4];
  }
  // They tumble about before the earth in the last light, and are below ground at the first step.
  #cubs(e, dt, who, dark, out) {
    const awake = dark > 0.03 && dark < 0.9;
    for (const c of e.young) {
      const d = far(c, who);
      if (c.in) {
        c.in = max(0.01, c.in - dt);
        if (c.in > 0.02 || !awake || far(e, who) < 24) continue;
        Object.assign(c, { in: 0, x: e.x, z: e.z, y: this.land.h(e.x, e.z), goal: null });
      }
      const flee = d < 17 || !awake;
      if ((c.wait -= dt) < 0) {
        const o = any(e.young);
        c.wait = R(0.7, 3.5);
        c.goal =
          Math.random() < 0.3
            ? null
            : o !== c && !o.in
              ? o
              : { x: e.x + R(-3.5, 3.5), z: e.z + R(-3.5, 3.5) };
      }
      const goal = flee ? e : c.goal,
        D = goal ? far(c, goal) : 0,
        v = flee ? 4 : D > 0.5 ? 1.9 : 0;
      if (flee && D < 0.5) {
        c.in = R(20, 60);
        continue;
      }
      this.#move(c, dt, v, goal && D > 0.3 ? way(c, goal) : c.yaw, { low: 0, turn: 8 });
      c.hop = c.v > 0.5 ? 0.09 * abs(sin(this.t * 8 + c.seed * 9)) : 0;
      c.tip = to(c.tip, goal && !flee && D < 0.7 ? 0.55 * sin(this.t * 6 + c.seed * 9) : 0, dt * 9);
      if (d < 120) out.push(c);
    }
  }

  // ---- wolves at their den
  #den(e) {
    const one = (r, o) => {
      const a = R(0, 6.28);
      return this.#beast('wolf', e.x + sin(a) * r, e.z + cos(a) * r, { id: e.id, size: R(0.92, 1.05), ...o });
    };
    return {
      ...e,
      list: [one(3, {}), one(7, {}), one(5, { in: R(25, 90) })], // the last one is out hunting
      young: Array.from({ length: e.pups }, () =>
        one(2, { size: e.size * R(0.93, 1.07), small: true, in: R(0, 12) }),
      ),
      wary: 0,
    };
  }
  #home(e, dt, who, speed, out) {
    const { land } = this,
      all = [...e.list, ...e.young],
      d = min(far(e, who), ...e.list.filter(b => !b.in).map(b => far(b, who))),
      near = speed > 3 ? 62 : speed > 0.4 ? 44 : 34;
    if (far(e, who) > SEEN + 60) return;
    if (d < near || (e.wary && far(e, who) < 60)) {
      if (!e.wary) this.say('huff', e.list.find(b => !b.in) ?? e);
      e.wary = 14; // so long they stay away after the last of it
    }
    e.wary = max(0, e.wary - dt);
    const out_ = e.list.filter(b => !b.in),
      seen = b => far(b, who) < SEEN && out.push(b);
    // when all are there, before long one of them goes out
    if (e.wary || out_.length < e.list.length || e.home || e.list.some(b => b.leaves)) e.idle = R(30, 90);
    else if ((e.idle -= dt) < 0 && e.list.length > 1) any(e.list).leaves = R(2, 12);
    let home = e.home; // the one that has come back with something
    if (home && (home.fall || home.in || e.wary)) home = e.home = null;
    for (const b of e.list) {
      const i = e.list.indexOf(b);
      if (b.in) {
        // away, or back at the edge of the wood
        if ((b.in = max(0.01, b.in - dt)) > 0.02 || e.wary || e.home) continue;
        const a = way({ x: 2 * e.x - who.x, z: 2 * e.z - who.z }, e) + R(-0.7, 0.7), // from the side where nobody is
          p = { x: e.x + sin(a) * 48, z: e.z + cos(a) * 48 };
        if (land.wet?.(p.x, p.z)) {
          b.in = 1;
          continue;
        }
        Object.assign(b, {
          in: 0,
          x: p.x,
          z: p.z,
          y: land.h(p.x, p.z),
          yaw: way(p, e),
          gave: 0,
          brings: true,
        });
        drop(b);
        home = e.home = b;
      }
      let v = 0,
        yaw = b.yaw,
        how = null,
        low = 0;
      if (e.wary) {
        // a good way off, away from whoever it is, and then they look
        drop(b);
        const D = far(b, who);
        yaw = D < 75 ? atan2(who.x - b.x, who.z - b.z) + 0.35 * (i - 1) : way(b, who);
        v = D < 40 ? 6 : D < 75 ? 2.6 : 0;
      } else if (b === home) {
        const D = far(b, e);
        if (D > 3.5 && !b.gave && !e.young.some(p => !p.in && far(p, b) < 0.9)) {
          busy(b, 'walk', dt);
          [v, yaw, low] = [D > 14 ? 2.4 : 1.2, way(b, e), 0.2];
        } else {
          // they have it by the mouth: it bows, and up it comes
          b.gave += dt;
          busy(b, b.gave < 3.5 ? 'stand' : 'eat', dt, 9);
          low = b.gave < 3.5 ? 0.45 : 0.95;
          if (b.gave > 3.5 && !e.food)
            e.food = { x: b.x - sin(b.yaw) * 0.75, z: b.z - cos(b.yaw) * 0.75, t: R(9, 15) };
          if (b.gave > 6) {
            Object.assign(b, { brings: false, gave: 0 });
            home = e.home = null;
            drop(b);
          }
        }
      } else if (b.leaves && (b.leaves -= dt) < 1) {
        b.leaves = 1;
        busy(b, 'walk', dt);
        [v, yaw, low] = [2.2, b.off_ ?? (b.off_ = way(e, who) + R(-0.6, 0.6)), 0.25];
        if (far(b, e) > 60) {
          Object.assign(b, { in: R(50, 140), leaves: 0, off_: undefined });
          continue;
        }
      } else {
        const lone = e.list.filter(q => !q.in).length < 2;
        how = habit(b, dt, { way: 'wolf', mood: lone || i % 2 ? 'rest' : 'graze', mates: out_, walk: 0.9, trunk: post(b, dt, land.trunks ?? (() => [])), home: { x: e.x, z: e.z, r: 7 } }); // prettier-ignore
        ({ v, yaw, low } = how);
        const o = all.find(o => o !== b && !o.in && far(o, b) < 0.8);
        if (o && !how.lie && v > 0 && b.doing !== 'play' && b.doing !== 'nuzzle') yaw = way(o, b);
      }
      this.#hold(b, how, dt);
      this.#move(b, dt, b.lie > 0.3 ? 0 : v, yaw, { low });
      seen(b);
    }
    if (e.food && (e.food.t -= dt) < 0) e.food = null;
    for (const [i, c] of e.young.entries()) {
      if (c.in) {
        c.in = max(0.01, c.in - dt);
        if (c.in > 0.02 || e.wary) continue;
        Object.assign(c, { in: 0, x: e.x, z: e.z, y: land.h(e.x, e.z) });
        drop(c);
      }
      let v = 0,
        yaw = c.yaw,
        low = 0,
        how = null,
        hop = 0;
      if (e.wary) {
        drop(c);
        if (far(c, e) < 0.6) {
          c.in = R(2, 14);
          continue;
        }
        [v, yaw] = [4.2, way(c, e)];
      } else if (e.food) {
        // round what lies there, each from its own side
        const a = (i / e.young.length) * 6.28 + c.seed,
          p = { x: e.food.x + sin(a) * 0.62 * c.size * 1.6, z: e.food.z + cos(a) * 0.62 * c.size * 1.6 },
          D = far(c, p);
        if (D > 0.2 && !(c.doing === 'eat')) {
          drop(c);
          [v, yaw] = [min(3, 0.4 + D * 2), way(c, p)];
        } else {
          busy(c, 'eat', dt, 30);
          [yaw, low] = [way(c, e.food), 1];
        }
      } else if (home && far(home, e) < 26) {
        // they have seen it come, and run to meet it, and leap at its mouth
        const a = home.yaw + (i - (e.young.length - 1) / 2) * 0.55,
          r = 0.75 + 0.35 * c.size,
          p = { x: home.x - sin(a) * r, z: home.z - cos(a) * r },
          D = far(c, p);
        drop(c);
        if (D > 0.3) [v, yaw] = [min(4, 0.5 + D * 2), way(c, p)];
        else {
          yaw = way(c, home);
          low = -0.35;
          c.tip = to(c.tip, 0.35 + 0.3 * sin(this.t * 5 + c.seed * 9), dt * 6);
          hop = 0.05 * max(0, sin(this.t * 7 + c.seed * 20));
        }
      } else {
        how = habit(c, dt, { way: 'wolf', mood: floor(this.t / 80 + e.x) % 3 ? 'young' : 'rest', mates: e.young, walk: 0.8, home: { x: e.x, z: e.z, r: 4.5 } }); // prettier-ignore
        ({ v, yaw, low, hop } = how);
      }
      this.#hold(c, how, dt);
      if (!how) c.hop = hop;
      this.#move(c, dt, c.lie > 0.3 && how ? 0 : v, yaw, { low, turn: 8 });
      if (far(c, who) < 130) out.push(c);
    }
  }
  // Head, back and side as the habit says, or level again when it has something else to do.
  #hold(b, how, dt) {
    b.lie = to(b.lie, how?.lie ?? 0, dt * (how ? 2 : 6));
    b.look = to(b.look, how?.look ?? 0, dt * 5);
    b.tip = to(b.tip, how?.tip ?? 0, dt * 4);
    b.hop = how?.hop ?? 0;
    if (how?.bank) b.bank = how.bank;
  }

  // ---- boar
  #sounder(e, dark) {
    const at = dark > 0.3 ? (this.land.feed?.(e) ?? e) : e,
      l = [];
    for (let i = 0; i < max(1, e.sows); i++) l.push(this.#beast('boar', at.x + R(-3, 3), at.z + R(-3, 3), { id: e.id, size: e.sows ? R(0.86, 0.98) : 1.14, tusks: !e.sows, head: +!e.sows, coat: +(Math.random() < 0.3) })); // prettier-ignore
    for (let i = 0; i < (e.sows ? e.young : 0); i++) l.push(this.#beast(e.striped ? 'boarlet' : 'boar', at.x + R(-3, 3), at.z + R(-3, 3), { id: e.id, size: e.striped ? R(0.85, 1.1) : R(0.55, 0.66), small: true, mum: l[i % e.sows] })); // prettier-ignore
    return { ...e, list: l, mood: 'calm', t: 0 };
  }
  #troop(e, dt, who, speed, dark, out) {
    const { land, hunt } = this,
      { list } = e;
    if (!list.length) return;
    const lead = list[0],
      d = list.reduce((m, b) => min(m, far(b, who)), 1e9),
      young = list.some(b => b.small),
      off = hunt?.off?.() ?? !hunt;
    if (d > SEEN + 80) return;
    e.t += dt;
    if (e.day !== floor(land.day?.() ?? 0) || !e.feed) {
      e.day = floor(land.day?.() ?? 0);
      e.feed = land.feed?.(e) ?? e;
      e.pool = land.wallow?.(e);
      e.wet = 0;
    }
    // first of all to the water, to drink and to lie in the mud, and only then to where they feed
    const abroad = dark > 0.25 || (e.pool && (land.evening?.() ?? dark > 0.02) && e.wet < BATHES),
      bathes = abroad && e.pool && e.wet < BATHES,
      place = bathes ? e.pool : abroad ? e.feed : e,
      there = far(lead, place) < (place.r ?? 7) + 4;
    if (bathes && there) e.wet += dt;
    // what it makes of whoever is there
    if (e.mood === 'calm' && d < (speed > 3 ? 34 : speed > 0.3 ? 19 : 9)) {
      e.mood = young && !(speed > 3 && d > 16) ? 'stand' : 'run';
      e.t = 0;
      e.from = { x: who.x, z: who.z };
      this.say('huff', lead);
      this.onBoar?.('seen', lead);
    } else if (e.mood === 'stand') {
      e.from = { x: who.x, z: who.z };
      if (!e.warned && d < 12) {
        e.warned = true;
        this.say('huff', lead);
        this.onBoar?.('warns', lead);
      }
      if (!off && (d < 6 || (speed > 3 && d < 9)) && e.t > 1.2) {
        Object.assign(e, { mood: 'charge', t: 0 });
        this.onBoar?.('comes', lead);
        this.say('pig', lead);
      } else if (d > 26 || e.t > 14) Object.assign(e, { mood: 'run', t: 0 });
    } else if (e.mood === 'charge' && (e.t > 5 || off)) Object.assign(e, { mood: 'run', t: 0 });
    else if (e.mood === 'run' && e.t > 7 && d > 30) Object.assign(e, { mood: 'calm', t: 0, warned: false });
    const mums = list.filter(b => !b.small);
    for (const b of list) {
      let v = 0,
        yaw = b.yaw,
        low = 0,
        lie = 0,
        look = 0,
        turn = 4,
        how = null;
      const n = among(list, b, b.small ? { room: 0.5, hold: 2.5 } : HUDDLE);
      if (e.mood === 'charge' && !b.small && (b === lead || b.hurt)) {
        v = 7.2;
        yaw = way(b, who);
        turn = 3.2; // it can't turn as sharply as a person can jump aside
        low = 0.35;
        if (far(b, who) < 1.25) {
          hunt?.bite?.(b, R(0.16, 0.26));
          Object.assign(e, { mood: 'run', t: 0 });
        }
      } else if (e.mood === 'run' || e.mood === 'charge') {
        v = (b.small ? 5.6 : 6) * (0.9 + 0.2 * b.seed);
        const f = e.from ?? who,
          a = atan2(f.x - b.x, f.z - b.z);
        yaw = a + 0.25 * sin(b.seed * 9);
        if (b.mum && b !== lead && far(b, b.mum) > 2) yaw = a + 0.6 * wrap(way(b, b.mum) - a);
      } else if (e.mood === 'stand') {
        if (b.small) {
          // behind her
          const m = b.mum ?? lead,
            a = atan2(m.x - who.x, m.z - who.z),
            g = { x: m.x + sin(a) * 1.7 + n.x, z: m.z + cos(a) * 1.7 + n.z };
          if (far(b, g) > 0.4) [v, yaw] = [2.6, way(b, g)];
          else yaw = way(b, who);
        } else {
          yaw = way(b, who);
          v = abs(wrap(yaw - b.yaw)) > 0.2 ? 0.12 : 0;
          low = 0.12 + 0.2 * max(0, sin(this.t * 3 + b.seed * 6));
        }
      } else if (!there || far(b, place) > (place.r ?? 7) + 9) {
        // off in single file, old and young
        const i = list.indexOf(b),
          g = i ? list[i - 1] : place;
        if (!i || far(b, g) > 1.3) [v, yaw] = [i ? min(2.6, 0.7 + far(b, g) * 0.5) : 1.25, way(b, g)];
        low = 0.35;
      } else if (abroad) {
        // nose in the ground, all of them a little apart, and the ground behind them looks like a ploughed field
        how = habit(b, dt, { way: 'boar', mood: b.small ? 'young' : 'graze', mates: list, trunk: b.small ? null : post(b, dt, (...a) => this.land.trunks?.(...a) ?? []), walk: 1, home: b.mum ? { x: b.mum.x, z: b.mum.z, r: 4 } : { x: place.x, z: place.z, r: place.r ?? 7 } }); // prettier-ignore
        ({ v, yaw, low, look, lie } = how);
        if (hypot(n.x, n.z) > 0.25 && !lie && b.doing !== 'nuzzle' && b.doing !== 'play')
          [v, yaw] = [max(v, 0.45), atan2(-n.x, -n.z)];
        if (b.small && Math.random() < dt * 0.02) this.say('squeak', b);
      } else {
        // the day: one heap, all lying the same way or not
        const i = list.indexOf(b),
          a = i * 2.4,
          r = 0.62 * Math.sqrt(i) * (b.small ? 0.8 : 1.05),
          g = { x: e.x + sin(a) * r, z: e.z + cos(a) * r };
        if (far(b, g) > 0.35 && !b.lies) [v, yaw] = [1, way(b, g)];
        else {
          // one gets up now and then, turns itself, scratches, and lies down again
          how = habit(b, dt, { way: 'boar', mood: 'rest', mates: list });
          ({ low, look } = how);
          [b.lies, lie] = [true, 1];
        }
      }
      if (v) b.lies = false;
      if (!how) drop(b);
      this.#move(b, dt, b.lie > 0.3 ? 0 : v, yaw, { low, turn });
      if (how?.bank) b.bank = how.bank;
      b.hop = how?.hop ?? 0;
      b.lie = to(b.lie, lie, dt * (lie ? 1.3 : 5));
      b.look = to(b.look, look, dt * 4);
      b.tail = to(b.tail, e.mood === 'calm' ? 0 : 1, dt * 5);
      if (far(b, who) < SEEN) out.push(b);
    }
    if (e.mood === 'run' && d > SEEN) e.mood = 'calm';
    if (mums.length === 0) for (const b of list) b.mum = null;
  }

  // ---- hunting them, as in beasts.js
  marks(st, r) {
    if (!this.hunt) return [];
    return this.shown
      .filter(b => !b.fall && far(b, st) < r)
      .map(b => ({ of: this, id: b, x: b.x, y: b.y, z: b.z, high: HOW[b.kind].high * b.size, foe: this.boars.get(b.id)?.mood === 'charge', prey: true })); // prettier-ignore
  }
  struck(st, yaw, reach, hurt, mark) {
    if (!this.hunt) return null;
    let who = null,
      best = reach + 0.6;
    for (const b of this.shown) {
      if (b.fall || (mark && mark.id !== b)) continue;
      const d = far(b, st);
      if (d < best && (mark || abs(wrap(way(st, b) - yaw)) < 0.95 || d < 1)) {
        best = d;
        who = b;
      }
    }
    if (!who) return null;
    who.hp -= hurt;
    const e = this.boars.get(who.id);
    if (e) {
      e.from = { x: st.x, z: st.z };
      who.hurt = !who.small;
      // one that is hurt turns round, more often than not
      Object.assign(e, {
        t: 0,
        mood: who.hp > 0 && !who.small && (e.mood === 'charge' || Math.random() < 0.65) ? 'charge' : 'run',
      });
      if (e.mood === 'charge') this.onBoar?.('comes', who);
      this.say('pig', who);
    } else if (this.wolves.has(who.id)) this.wolves.get(who.id).wary = 40;
    else Object.assign(who, { scared: 12, from: { x: st.x, z: st.z } });
    if (who.hp <= 0) this.kill(who);
    return who;
  }
  kill(b) {
    Object.assign(b, { fall: 0.01, gone: 0, v: 0, lie: 0, hop: 0, tip: 0, bank: 0, meat: max(1, Math.round(HOW[b.kind].meat * (b.small && b.kind === 'boar' ? 0.4 : 1))), y: this.land.h(b.x, b.z) }); // prettier-ignore
    const w = this.wolves.get(b.id);
    if (w) {
      w.wary = 60;
      w.list = w.list.filter(q => q !== b);
      w.young = w.young.filter(q => q !== b);
      if (!w.list.length) this.#empty(this.wolves, b.id);
      this.dead.push(b);
      this.onDead?.(b);
      return;
    }
    const e = this.boars.get(b.id);
    if (e) {
      e.list = e.list.filter(q => q !== b);
      if (!e.list.length) this.#empty(this.boars, b.id);
    } else if (!b.cub) this.#empty(this.foxes, b.id);
    else for (const f of this.foxes.values()) f.young = f.young.filter(q => q !== b);
    this.dead.push(b);
    this.onDead?.(b);
  }
  #empty(map, id) {
    map.delete(id);
    this.land.empty?.(id);
  }
}
