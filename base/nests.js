// A nest of blackbirds and the two that keep it. She sits on the eggs and he sings somewhere near; when the young are out both look for worms on the ground
// round about, a few steps and a stop with the head aside, fly in with what they have, and put it into the widest beak. The chicks lie still until one of the old
// ones lands, then all of them shoot up at once. Whoever comes close is scolded from a distance, and the chicks lie flat.
// Blackbirds: three or four eggs, twelve to fourteen days on them, two weeks more until the young leave, two or three broods from the end of March on.
//   bto.org/learn/about-birds/birdfacts/blackbird. Where they land, how often they come and how fast is Claude's own choice.
import { Bodies } from './bodies.js';
import { wrap } from './kin.js';
import { SOAKS } from './atease.js';
import { hash } from './random.js';
import { stick } from './goods.js';
import { STRAW, WOOD, EARTH } from './stuff.js';

const { sin, cos, atan2, hypot, min, max, exp, floor } = Math,
  R = (a, b) => a + (b - a) * Math.random(),
  to = (v, w, k) => v + (w - v) * (1 - exp(-k)),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  way = (a, b) => atan2(a.x - b.x, a.z - b.z);
export const COATS = {
  blackbird: [
    [0x141317, 0x1a191d, 0xc98414, 0x0b0a09], // he
    [0x3a2a1d, 0x5a4430, 0x6e5424, 0x0c0a08], // she
  ],
  nestling: [[0x40302a, 0x9a6a56, 0xd98a1c, 0x0d0a09, 0xa8301c]],
};
export const HIGH = 0.075, // the rim over whatever the nest stands on
  WIDE = 0.075;
const SEEN = 45,
  SHY = 5.5, // nearer than this, and they stay away
  FLIES = 7;
// The cup itself: straw and thin twigs wound round, mud in the middle, and eggs of a dull blue green in it. For homes.thing().
export function cup(b, seed = 0.5, eggs = 0) {
  const h = (i, q) => hash(i, floor(seed * 999), 3300 + q);
  for (let i = 0; i < 110; i++) {
    const u = i / 110,
      a = i * 2.4,
      y = 0.008 + HIGH * 0.9 * u,
      r = WIDE * (0.72 + 0.36 * u) + 0.008 * (h(i, 0) - 0.5),
      l = 0.055 + 0.05 * h(i, 1),
      up = 0.026 * (h(i, 2) - 0.5),
      [s, c] = [sin(a), cos(a)];
    stick(b, [s * r - c * l * 0.5, y - up, c * r + s * l * 0.5], [s * r + c * l * 0.5, y + up, c * r - s * l * 0.5], 0.0018 + 0.0024 * h(i, 3), { mat: [STRAW, WOOD, STRAW, EARTH][i % 4], solid: false, thin: 1, seed: h(i, 4) }); // prettier-ignore
  }
  for (const yaw of [0, 0.785])
    b.block(0, 0, 0, WIDE * 1.5, 0.028, WIDE * 1.5, { mat: EARTH, solid: false, yaw });
  for (let i = 0; i < eggs; i++) {
    const a = i * 1.7;
    b.block(sin(a) * 0.024, 0.028, cos(a) * 0.024, 0.02, 0.02, 0.026, { mat: 22, solid: false, yaw: a });
  }
}

export class Nests {
  // land: { h(x, z), nests(x, z, r): [{ id, x, y, z, eggs, chicks, size: 0..1 how big these are }], y is what the nest stands on; day(): whether it is light;
  //   wet(x, z) } say('nestling' | 'scold', bird)
  constructor(stage, uniforms, land, { say = () => {}, bodies } = {}) {
    Object.assign(this, { land, say, on: new Map(), look: 0, t: 0, shown: [] });
    this.bodies = bodies ?? new Bodies(stage, uniforms, COATS, { many: { blackbird: 4, nestling: 8 }, h: land.h }); // prettier-ignore
  }
  hide() {
    if (this.shown.length) this.bodies.draw((this.shown = []));
    this.on.clear();
  }
  #new(kind, x, y, z, o = {}) {
    return { kind, x, y, z, yaw: R(0, 6.28), v: 0, step: R(0, 9), low: 0, look: 0, tip: 0, bank: 0, lie: 0, hop: 0, size: 1, seed: Math.random(), coat: 0, fold: 1, flap: 0, rise: 0, beat: 0, ...o }; // prettier-ignore
  }
  #start(n) {
    const spot = () => this.#ground(n),
      e = { n, old: [], young: [], wary: 0 };
    for (const coat of [0, 1]) {
      const p = spot(),
        b = this.#new('blackbird', p.x, p.y, p.z, { coat, at: 'ground', t: R(2, 25) });
      e.old.push(b);
    }
    for (let i = 0; i < n.chicks; i++) {
      const a = (i / n.chicks) * 6.28 + 0.6,
        r = n.chicks > 1 ? 0.027 : 0;
      e.young.push(
        this.#new('nestling', n.x + sin(a) * r, n.y + 0.03, n.z + cos(a) * r, { size: n.size, head: 1, yaw: a + Math.PI + R(-0.3, 0.3), hungry: R(0, 1), up: 0 }), // prettier-ignore
      );
    }
    return e;
  }
  // Somewhere on open ground near the nest.
  #ground(n, who) {
    let p = null;
    for (let i = 0; i < 12; i++) {
      const a = R(0, 6.28),
        r = R(4, 13);
      p = { x: n.x + sin(a) * r, z: n.z + cos(a) * r };
      p.y = this.land.h(p.x, p.z);
      if (!this.land.wet?.(p.x, p.z) && !(who && far(p, who) < SHY + 2)) break;
    }
    return p;
  }
  #fly(b, to_, then) {
    Object.assign(b, { at: 'air', from: { x: b.x, y: b.y, z: b.z }, goal: to_, then, u: 0, long: max(0.35, hypot(to_.x - b.x, to_.y - b.y, to_.z - b.z) / FLIES) }); // prettier-ignore
  }
  update(dt, who) {
    dt = min(dt, 0.1);
    this.t += dt;
    const out = [];
    if ((this.look -= dt) < 0) {
      this.look = 1;
      const l = this.land.nests(who.x, who.z, SEEN).filter(n => n.eggs || n.chicks),
        seen = new Set(l.map(n => n.id));
      for (const n of l) {
        const e = this.on.get(n.id);
        if (e?.n.chicks !== n.chicks) this.on.set(n.id, this.#start(n));
        else for (const c of e.young) c.size = n.size * (0.94 + 0.12 * c.seed); // days may have gone by
      }
      for (const id of this.on.keys()) if (!seen.has(id)) this.on.delete(id); // they have flown
    }
    if (this.land.day?.() ?? true) for (const e of this.on.values()) this.#keep(e, dt, who, out);
    else for (const e of this.on.values()) this.#night(e, out);
    if (out.length || this.shown.length) this.bodies.draw((this.shown = out));
  }
  // By night she sits on them, and nothing stirs.
  #night(e, out) {
    const [, hen] = e.old,
      { n } = e;
    Object.assign(hen, {
      at: 'rim',
      t: 1,
      x: n.x,
      y: n.y + HIGH - 0.055,
      z: n.z,
      low: 0.25,
      look: 1.6,
      fold: 1,
      flap: 0,
      v: 0,
    });
    out.push(hen);
  }
  #keep(e, dt, who, out) {
    const { n } = e,
      d = hypot(n.x - who.x, n.z - who.z);
    if (d < SHY) {
      if (!e.wary) this.say('scold', e.old[0]);
      e.wary = 6;
    }
    e.wary = max(0, e.wary - dt);
    const wet = (this.land.rain?.() ?? 0) > SOAKS && !e.wary;
    for (const b of e.old) {
      // in heavy rain she spreads herself over them, and he waits where he is
      if (wet && b.at !== 'air' && !(b.at === 'rim' && b.has)) {
        if (b.coat === 1 && b.at !== 'rim') this.#fly(b, { x: n.x, y: n.y + HIGH - 0.055, z: n.z }, 'rim');
        else if (b.coat === 1) {
          this.#night(e, out);
          continue;
        } else b.t = max(b.t, 3);
      }
      this.#one(e, b, dt, who);
      out.push(b);
    }
    // is one of them there, or as good as there, with something in its beak
    const comes = e.old.find(b => b.has && (b.at === 'rim' || (b.at === 'air' && b.then === 'rim' && b.long * (1 - b.u) < 0.5))); // prettier-ignore
    for (const c of e.young) {
      c.hungry = min(1.2, c.hungry + dt / 70);
      const begs = comes && !e.wary && c !== comes.fed ? 1 : 0;
      c.up = to(c.up, begs, dt * (begs ? 9 + 5 * c.seed : 3));
      c.head = +(c.up < 0.35);
      c.y = n.y + 0.022 + 0.022 * c.up * c.size;
      c.low =
        0.55 * (1 - c.up) + (c.up > 0.4 ? 0.05 + 0.06 * sin(this.t * (17 + 4 * c.seed) + c.seed * 9) : 0);
      const w = comes ? way(c, comes) : c.yaw;
      if (begs) c.yaw += wrap(w - c.yaw) * (1 - exp(-dt * 6));
      c.look = c.up > 0.4 ? 0.16 * sin(this.t * (13 + 5 * c.seed)) : 0;
      if (far(n, who) < 25 && !(wet && e.old[1].at === 'rim')) out.push(c);
    }
    if (comes && (e.cheep = (e.cheep ?? 0) - dt) < 0) {
      e.cheep = R(0.5, 1.1);
      this.say('nestling', n);
    }
  }
  #one(e, b, dt, who) {
    const { n } = e,
      { land } = this,
      sits = b.coat === 1 && !e.young.length; // she, on the eggs
    b.t -= dt;
    b.beat += dt * 46;
    if (b.at === 'air') {
      b.u = min(1, b.u + dt / b.long);
      const { from: f, goal: g } = b,
        u = b.u,
        k = u * u * (3 - 2 * u),
        l = hypot(g.x - f.x, g.z - f.z);
      b.x = f.x + (g.x - f.x) * k;
      b.z = f.z + (g.z - f.z) * k;
      b.y = f.y + (g.y - f.y) * k + 4 * u * (1 - u) * min(1.6, 0.25 + 0.09 * l);
      b.yaw += wrap(way(b, u < 0.98 ? g : n) - b.yaw) * (1 - exp(-dt * 12));
      b.v = 0;
      b.low = to(b.low, 0, dt * 8);
      b.look = to(b.look, 0, dt * 8);
      b.fold = to(b.fold, u > 0.93 ? 1 : 0, dt * 16);
      b.flap = 0.95;
      b.rise = 0.12;
      b.tip = to(b.tip, u > 0.8 ? 0.5 : -0.05, dt * 9); // it stands up in the air to land
      if (u >= 1) Object.assign(b, { at: b.then, t: b.then === 'rim' ? (sits ? R(60, 150) : R(5, 9)) : R(12, 34), fed: null, stay: 0 }); // prettier-ignore
      return;
    }
    Object.assign(b, { fold: to(b.fold, 1, dt * 14), flap: 0, rise: 0, tip: to(b.tip, 0, dt * 10) });
    const D = far(b, who);
    if (b.at === 'rim') {
      b.v = 0;
      b.stay += dt;
      if (e.wary) {
        this.#fly(b, this.#ground(n, who), 'ground');
        return;
      }
      if (sits) {
        // down in it, and now and then she turns her head
        b.x = to(b.x, n.x, dt * 4);
        b.z = to(b.z, n.z, dt * 4);
        b.y = to(b.y, n.y + HIGH - 0.055, dt * 4);
        b.look = to(b.look, 0.9 * sin(floor(this.t / 3.1 + b.seed * 9) * 2.3), dt * 5);
        b.low = 0.05;
      } else {
        b.yaw += wrap(way(b, n) - b.yaw) * (1 - exp(-dt * 10));
        // the hungriest gets it
        if (b.has && b.stay > 0.7) {
          const c = (b.gives ??= e.young.reduce((a, c) => (!a || c.hungry > a.hungry ? c : a), null));
          b.low = to(b.low, 0.8, dt * 9);
          b.look = to(b.look, c ? wrap(way(b, c) - b.yaw) : 0, dt * 9);
          if (b.stay > 1.7) {
            if (c) c.hungry = 0;
            Object.assign(b, { has: false, fed: c, gives: null });
          }
        } else {
          b.low = to(b.low, b.has ? 0 : 0.35 + 0.3 * sin(b.stay * 2.2), dt * 6); // it looks whether all is clean
          b.look = to(b.look, 0.3 * sin(b.stay * 1.7), dt * 6);
        }
      }
      if (b.t < 0) this.#fly(b, this.#ground(n, who), 'ground');
      return;
    }
    // on the ground: a few quick steps, a stop with the head aside, and a pull
    if (D < 4.5) {
      if (!e.wary && D < 3) this.say('scold', b);
      this.#fly(b, this.#ground(n, who), 'ground');
      return;
    }
    if ((b.think = (b.think ?? 0) - dt) < 0) {
      const r = Math.random();
      b.does = b.does === 'runs' ? (r < 0.55 ? 'hears' : 'pulls') : r < 0.8 ? 'runs' : 'hears';
      b.think = { runs: R(0.4, 1.1), hears: R(0.7, 2.6), pulls: R(0.8, 1.9) }[b.does];
      if (b.does === 'runs') b.aim = far(b, n) > 13 ? way(b, n) : b.yaw + R(-1.2, 1.2);
      if (b.does === 'hears') b.ear = R(0.5, 0.9) * (Math.random() < 0.5 ? -1 : 1);
    }
    const runs = b.does === 'runs';
    if (runs) b.yaw += wrap(b.aim - b.yaw) * (1 - exp(-dt * 9));
    b.v = to(b.v, runs ? 1.1 : 0, dt * 12);
    b.x -= sin(b.yaw) * b.v * dt;
    b.z -= cos(b.yaw) * b.v * dt;
    b.y = land.h(b.x, b.z);
    b.step += dt * b.v * 26;
    b.look = to(b.look, b.does === 'hears' ? b.ear : 0, dt * 10);
    b.low = to(
      b.low,
      b.does === 'pulls' ? 0.95 - 0.35 * max(0, sin(this.t * 6)) : runs ? 0.25 : 0.12,
      dt * 10,
    );
    if (b.t < 0 && !e.wary) {
      const goes = e.young.length ? true : b.coat === 1;
      // not both at once, and nobody flies with an empty beak
      if (!goes || e.old.some(o => o !== b && (o.at === 'rim' || o.then === 'rim') && o.at !== 'ground'))
        b.t = R(4, 12);
      else {
        b.has = e.young.length > 0;
        const a = way(b, n) + R(-0.5, 0.5);
        this.#fly(
          b,
          { x: n.x + sin(a) * WIDE * 1.02, y: n.y + HIGH - 0.004, z: n.z + cos(a) * WIDE * 1.02 },
          'rim',
        );
      }
    }
  }
}
