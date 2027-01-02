// Honey bees near the walker: on the flowers, in and out of their nests, and after whoever breaks one open.
// As they are: they fly when it is warm, dry and light, and in winter hang together inside. A wild swarm wants a hollow trunk with a small way in, some
// way off the ground. A few guards sit at the entrance and warn whoever stays too close, by flying at them. A bee that stings dies of it, and the
// smell calls the others; after some forty metres they turn back. What one sees from afar is the coming and going before a nest, tens of them at a time, so that is
// drawn as such (swarm.js); only those on the flowers near by, and the angry ones, are followed one by one. Humble bees go about alone, from flower to flower.
// Smoke quiets them. They do not follow into water or the dark.
// Nests in woods: https://peerj.com/articles/4602 (one to a square kilometre where there are many; a game may want more).
import { Bodies } from './bodies.js';
import { Swarm, DOES } from './swarm.js';

const COATS = {
    skep: [[0x96804f, 0x7d6234, 0x5b4a33, 0x120d08], [0x857048, 0x6e582f, 0x5b4a33, 0x120d08]],
    comb: [[0xa87a30, 0x7a5822, 0x5a4630, 0x120c08]],
  }, // prettier-ignore
  MANY = { skep: 14, comb: 6 },
  NEAR = 14, // so near they are followed one by one as well
  GOING = 44, // how many are in the air before a nest at noon in summer
  SHY = 1.7, // closer than this the guards mind
  TURN = 42, // here they give up
  FAST = 6.2,
  TAU = 6.2832,
  R = (a, b) => a + Math.random() * (b - a),
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Honey. A nest fills in half a year, and holds so many jars; by the season it is hungry in spring and best at the end of summer, and in winter they need
// what they have. day: of a year of YEAR days that begins with spring; taken: the day somebody last emptied it.
const YEAR = 96;
export const MOST = { comb: 4, skep: 3 },
  FULL = 48;
export const ripe = day => {
  const s = (day % YEAR) / (YEAR / 4);
  return s < 1 ? 0.35 : s < 2 ? 0.35 + 0.65 * (s - 1) : s < 3 ? 1 : 0.6;
};
export const jars = (kind, day, taken = -1e9) => Math.floor(MOST[kind] * ripe(day) * Math.min(1, (day - taken) / FULL) + 1e-6); // prettier-ignore

export class Bees {
  // land: { h(x, z), warm(): 0..1 how gladly insects fly, nests(x, z, r): [{ id, kind: 'skep' | 'comb', x, y, z, yaw, coat }] where y is its foot,
  //   mouth(nest): { x, y, z } the way in, flower(x, z): whether anything blooms there, smoke(x, z): true where smoke hangs, safe(who): true in water or indoors }
  // sting(n): one of them has stung; warn(nest): the guards mind; say('buzz', bee); busy(): 0..1 by the season; swarms(x, z, r): [{ x, y, z, long, gone }] that hang somewhere (gone: 0..1, on their way)
  constructor(
    stage,
    uniforms,
    land,
    { share = 1, say = () => {}, sting = () => {}, warn = () => {}, bodies, cloud } = {},
  ) {
    Object.assign(this, { land, say, sting, warn, share });
    this.bodies = bodies ?? new Bodies(stage, uniforms, COATS, { many: MANY, h: land.h });
    this.cloud = cloud ?? (stage ? new Swarm(stage, Math.round(560 * share)) : null);
    this.nests = [];
    this.swarms = [];
    this.bees = [];
    this.anger = new Map(); // by nest: 0..1
    this.wait = 0;
    this.hum = 0;
    this.t = 0;
  }
  #bee(x, y, z, o) {
    const b = { kind: 'bee', x, y, z, yaw: R(0, TAU), v: 0, step: 0, low: 0, size: R(0.55, 0.68), seed: Math.random(), at: R(0, 3), rest: 0, ...o }; // prettier-ignore
    this.bees.push(b);
    return b;
  }
  // Somebody has broken it open. Smoke makes most of the difference.
  rob(nest) {
    this.rouse(nest, this.land.smoke?.(nest.x, nest.z) ? 0.12 : 1);
  }
  rouse(nest, much) {
    if (this.land.warm() < 0.05) much *= 0.25; // cold or dark: they crawl more than they fly
    this.anger.set(nest.id, Math.max(this.anger.get(nest.id) ?? 0, much));
  }
  get angry() {
    return Math.max(0, ...this.anger.values());
  }
  hide() {
    this.bodies.draw([]);
    this.cloud?.begin();
    this.cloud?.end();
  }
  update(dt, who, speed = 0) {
    const { land } = this;
    this.t += dt;
    if ((this.wait -= dt) < 0) {
      this.wait = 0.8;
      this.nests = land.nests(who.x, who.z, 60);
      this.swarms = land.swarms?.(who.x, who.z, 60) ?? [];
      this.#fill(who);
    }
    for (const n of this.nests) this.#mind(n, who, dt, speed);
    for (const [id, a] of this.anger) {
      const next = a - dt / 24;
      next > 0 ? this.anger.set(id, next) : this.anger.delete(id);
    }
    this.bees = this.bees.filter(b => this.#fly(b, who, dt));
    if ((this.hum -= dt) < 0) {
      this.hum = 0.9;
      const angry = this.bees.find(b => b.after),
        n = [...this.swarms, ...this.nests]
          .filter(n => !n.empty && far(n, who) < 16)
          .sort((a, b) => far(a, who) - far(b, who))[0];
      if (angry) this.say('buzz', angry, true);
      else if (n && land.warm() > 0.05) this.say('buzz', { x: n.x, z: n.z, seed: n.seed ?? 0.5 }, false);
    }
    this.shown = this.nests;
    this.bodies.draw(this.shown);
    this.#show(who);
  }
  // Everything that flies, in one drawing: the traffic before each nest, whoever circles there to learn where home is, swarms, and those one by one.
  #show(who) {
    const { cloud: c, land, share } = this;
    if (!c) return;
    c.begin();
    c.warm.value = land.warm();
    for (const b of this.bees)
      c.put(b.x, b.y, b.z, b.seed, b.yaw, b.big ? 0.05 * b.size : 0.034 * b.size, 1, DOES.told);
    for (const s of this.swarms) {
      if (far(s, who) > 60) continue;
      if (s.gone)
        for (let i = 0; i < 150 * share; i++) c.put(s.x, s.y, s.z, (0.3 + i * 0.61803) % 1, 0, 0.036, 2.6, DOES.flies); // prettier-ignore
      else c.hang(s, s.long, Math.round(130 * share));
    }
    const busy = land.busy?.() ?? 1;
    for (const n of this.nests) {
      const m = land.mouth(n),
        k = GOING * share * (n.kind === 'comb' ? 0.7 : 1);
      if (n.empty || far(n, who) > 56) continue;
      for (let i = 0; i < k; i++) c.put(m.x, m.y, m.z, ((n.seed ?? 0.5) + i * 0.61803 + 0.01 * i) % 1, n.yaw, 0.034, busy, i % 4 ? DOES.fields : DOES.looks); // prettier-ignore
    }
    c.end();
  }
  // As many as belong here now: on the flowers round the walker, and to and fro at each nest.
  #fill(who) {
    const { land, share } = this,
      warm = land.warm(),
      count = f => this.bees.filter(f).length;
    for (let n = count(b => !b.nest), k = 0; n < 24 * share * warm * (land.busy?.() ?? 1) && k < 20; k++) {
      const p = this.#bloom(who, 1.5, 11);
      if (p) (this.#bee(p.x, p.y + 0.5, p.z, { goal: p, big: Math.random() < 0.3 }), n++);
    }
    for (const nest of this.nests) {
      if (nest.empty || far(nest, who) > NEAR) continue;
      const m = land.mouth(nest);
      for (let n = count(b => b.nest === nest.id && !b.after); n < 9 * share * warm; n++) {
        const a = nest.yaw + R(-0.9, 0.9);
        this.#bee(m.x - Math.sin(a) * R(1, 5), m.y + R(0, 1.5), m.z - Math.cos(a) * R(1, 5), { nest: nest.id, m, way: a, home: Math.random() < 0.5 }); // prettier-ignore
      }
    }
  }
  // The nearest nest, swarm or bee on a flower, for a film: what is 'nest', 'swarm' or 'flower'.
  nearest(what, x, z) {
    const at = { x, z },
      l =
        what === 'nest'
          ? this.nests
          : what === 'swarm'
            ? this.swarms
            : this.bees.filter(b => !b.nest && b.rest > 0);
    return [...l].sort((a, b) => far(a, at) - far(b, at))[0] ?? null;
  }
  #bloom(who, a, b) {
    const q = R(0, TAU),
      d = R(a, b),
      x = who.x + Math.sin(q) * d,
      z = who.z + Math.cos(q) * d;
    return this.land.flower(x, z) ? { x, y: this.land.h(x, z) + R(0.18, 0.42), z } : null;
  }
  // The guards at the way in.
  #mind(nest, who, dt, speed) {
    if (nest.empty) return;
    const d = far(nest, who),
      { land } = this;
    nest.near = d < SHY && land.warm() > 0.1 && !land.smoke?.(nest.x, nest.z) ? (nest.near ?? 0) + dt * (1 + speed * 0.4) : 0; // prettier-ignore
    if (nest.near > 5 && !this.anger.has(nest.id)) {
      this.warn(nest);
      this.rouse(nest, 0.2);
      nest.near = -8;
    }
    const a = this.anger.get(nest.id) ?? 0,
      out = this.bees.filter(b => b.after && b.nest === nest.id).length;
    if (a > 0.05 && out < Math.ceil(26 * a * Math.sqrt(this.share)) && d < TURN && Math.random() < dt * 14) {
      const m = land.mouth(nest);
      this.#bee(m.x, m.y, m.z, { nest: nest.id, m, way: nest.yaw, after: true, next: R(0.4, 2.5) });
    }
  }
  // One of them. False when it is gone.
  #fly(b, who, dt) {
    b.at += dt;
    const wob = (k, s) => Math.sin(b.at * k + b.seed * 40) * s;
    if (b.after) {
      if (
        !this.anger.has(b.nest) ||
        Math.hypot(b.m.x - who.x, b.m.z - who.z) > TURN ||
        this.land.safe?.(who)
      ) {
        b.after = false;
        b.home = true;
        return true;
      }
      const p = { x: who.x + wob(5.1, 0.45), y: (who.y ?? this.land.h(who.x, who.z)) + 1.5 + wob(6.3, 0.35), z: who.z + wob(4.3, 0.45) }; // prettier-ignore
      this.#to(b, p, FAST, dt);
      if (Math.hypot(b.x - who.x, b.z - who.z) < 0.7 && (b.next -= dt) < 0) {
        b.next = R(2, 7);
        // a warning only bumps; in earnest it stings, and that is its end
        if (this.anger.get(b.nest) > 0.3 || Math.random() < 0.12) {
          this.sting(1);
          return false;
        }
      }
      return true;
    }
    if (b.nest) {
      const out = { x: b.m.x - Math.sin(b.way) * 7, y: b.m.y + 1.6 + b.seed, z: b.m.z - Math.cos(b.way) * 7 },
        p = b.home ? b.m : out;
      this.#to(b, { x: p.x + wob(3.1, 0.12), y: p.y + wob(4.7, 0.1), z: p.z + wob(3.7, 0.12) }, b.home ? 1.5 : 2.4, dt); // prettier-ignore
      return Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z) > 0.25 && far(b.m, who) < NEAR + 6; // gone in, or off to the fields
    }
    if (this.land.warm() < 0.05 || far(b, who) > 16) return false;
    if (b.rest > 0) {
      b.rest -= dt;
      b.yaw += wob(2, dt);
      if (b.rest <= 0) {
        // mostly the next flower but one; from time to time it has enough
        for (let k = 0; k < 6 && !(b.goal = this.#bloom(b, 0.4, 2.4)); k++);
        if (!b.goal || Math.random() < 0.06)
          b.goal = { x: b.x + R(-9, 9), y: b.y + 6, z: b.z + R(-9, 9), off: true };
      }
      return true;
    }
    const g = b.goal;
    this.#to(
      b,
      { x: g.x + wob(4, 0.05), y: g.y + wob(5, 0.04), z: g.z + wob(3.6, 0.05) },
      g.off ? 4 : 1.1,
      dt,
    );
    if (Math.hypot(b.x - g.x, b.y - g.y, b.z - g.z) < 0.09) {
      if (g.off) return false;
      Object.assign(b, g);
      b.rest = R(2, 8);
    }
    return true;
  }
  #to(b, p, v, dt) {
    const x = p.x - b.x,
      y = p.y - b.y,
      z = p.z - b.z,
      d = Math.hypot(x, y, z) || 1,
      k = Math.min(1, (v * dt) / d);
    b.x += x * k;
    b.y += y * k;
    b.z += z * k;
    if (d > 0.05) b.yaw = Math.atan2(-x, -z);
  }
}
