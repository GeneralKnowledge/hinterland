// Ducks and swans on still water. Ducks keep together loosely, dabble, stand on their heads in the shallows and rest with the bill in the feathers of
// the back; a mother has her young behind her in a row. Whoever comes near is swum away from, and whoever comes nearer or runs sends them up, to come down again
// further off. Swans live in pairs and make room for nobody: they swim off slowly, and with grey young beside them the cob raises his wings and comes on. It is only a threat.
// They need to be given nothing but a place with still water. In the air birds.js moves and draws the ducks; on the water both are bodies (bodies.js).
import { Birds, LOOKS } from './birds.js';
import { Bodies } from './bodies.js';
import { among, wrap } from './kin.js';

const { sin, cos, atan2, hypot, min, max, abs, exp, floor, sqrt } = Math,
  R = (a, b) => a + (b - a) * Math.random(),
  to = (v, w, k) => v + (w - v) * (1 - exp(-k)),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  way = (a, b) => atan2(a.x - b.x, a.z - b.z);
export const COATS = {
  duck: [
    [0x5c554c, 0x8f8c86, 0x9a8420, 0x14130f, 0x0f3a24, 0x3a1f16, 0xb8b6ae], // a drake
    [0x4a3a28, 0x6b563c, 0x8a5a22, 0x3a2e20, 0x5a4630, 0x5e4a32, 0x5e4a32],
  ],
  duckling: [[0x3a2e18, 0x9a7f30, 0x4a4038, 0x0c0a08]],
  swan: [
    [0xc9c7c0, 0xc9c7c0, 0x9c4a18, 0x0c0b0a],
    [0x6e675e, 0x7a736a, 0x4a4644, 0x1a1816],
  ],
  busk: [[0xc9c7c0, 0xc9c7c0, 0x9c4a18, 0x0c0b0a]],
};
// how deep they lie in the water, how near they like one another, and how fast they swim
const HOW = {
    duck: { draft: 0.125, room: 0.7, hold: 4.5, slow: 0.22, fast: 1.3 },
    duckling: { draft: 0.052, room: 0.16, hold: 1, slow: 0.3, fast: 1.5 },
    swan: { draft: 0.25, room: 1.5, hold: 4, slow: 0.25, fast: 1.1 },
  },
  SEEN = 170,
  RIDES = 0.5, // no bigger than this on her back
  BACK = 0.33; // how high that is above her keel

export class Fowl {
  // land: { h(x, z), level(x, z): how high the water stands, dark(): 0..1, year(): 0..1 since the first day of spring,
  //   pools(x, z, r): [{ id, x, z, r, ducks: how many, swans: 0 or 2, young: how many of each may be hatched there }] }
  // open(x, z): whether there is no ice there, in a land that has any. prowl(x, z, r): whoever else they fear, a fox or a wolf, as [{ x, z, speed }]
  // say(what, bird): 'quack', 'hiss'. ring(x, z, size): on the water. onBusk(swan): it is coming.
  constructor(
    stage,
    uniforms,
    land,
    { many = 20, say = () => {}, ring = () => {}, coats = COATS, bodies, birds } = {},
  ) {
    Object.assign(this, { land, say, ring, t: 0, look: 0, on: new Map(), shown: [] });
    this.bodies = bodies ?? new Bodies(stage, uniforms, coats, { many: { duck: many, duckling: 14, swan: 10, busk: 2 }, h: land.h }); // prettier-ignore
    this.birds =
      birds ??
      new Birds(stage, {
        max: many,
        ground: (x, z) => max(land.h(x, z), land.level(x, z)),
        perches: () => [],
        call: (what, x, y, z) => what === 'alarm' && say('quack', { x, y, z, seed: 0.5 }),
      });
  }
  // Water enough to swim in.
  #wet(x, z, deep = 0.14) {
    return this.land.level(x, z) - this.land.h(x, z) > deep && (this.land.open?.(x, z) ?? true);
  }
  #place(p, clear = 0) {
    for (let i = 0; i < 24; i++) {
      const a = R(0, 6.28),
        d = p.r * sqrt(Math.random()),
        q = { x: p.x + sin(a) * d, z: p.z + cos(a) * d };
      if (this.#wet(q.x, q.z, 0.2) && !(clear && this.who && far(q, this.who) < clear)) return q;
    }
    return null;
  }
  #new(kind, p, o = {}) {
    return { kind, x: p.x, z: p.z, y: 0, yaw: R(0, 6.28), v: 0, step: R(0, 9), low: 0, look: 0, tip: 0, bank: 0, lie: 0, size: R(0.95, 1.06), seed: Math.random(), coat: 0, do: 'swim', t: 0, long: R(1, 12), ...o }; // prettier-ignore
  }
  #start(p) {
    const year = this.land.year?.() ?? 0,
      // hatched in the last third of spring; ducklings are grown by the end of summer, cygnets are grey until the winter
      ducklings = year > 0.16 && year < 0.42 ? min(p.young ?? 0, 9) : 0,
      cygnets = year > 0.2 && year < 0.85 ? min(p.young ?? 0, 6) : 0,
      e = { p, families: [], flock: null, goal: null };
    if (p.ducks) {
      const c = this.#place(p);
      if (!c) return null;
      const f = this.birds.flock({ n: p.ducks, look: 'duck', size: 0.78, home: { x: p.x, z: p.z, r: p.r }, high: 13, shy: 9, speed: 12, spread: 0.7 }); // prettier-ignore
      f.afoot = true;
      f.spots = n => {
        // together, somewhere away from whoever is there; or not at all yet
        const g = this.#place(p, 24);
        if (!g) return [];
        const l = [];
        for (let i = 0; i < n * 5 && l.length < n; i++) {
          const x = g.x + R(-1, 1) * (1.5 + n * 0.25),
            z = g.z + R(-1, 1) * (1.5 + n * 0.25);
          if (this.#wet(x, z)) l.push({ x, z, y: this.land.level(x, z) });
        }
        return l;
      };
      f.wary = () => e.prowl ?? [];
      f.birds.forEach((b, i) => (b.look = LOOKS[i % 2 ? 'duck' : 'drake']));
      this.birds.put(f, f.home);
      e.flock = f;
      e.ducks = f.birds.map((b, i) => this.#new('duck', b, { coat: i % 2, b }));
    }
    if (ducklings && p.ducks) {
      const c = this.#place(p);
      if (c) e.families.push(this.#family('duck', 'duckling', [{ coat: 1 }], ducklings, c, {}));
    }
    if (p.swans) {
      const c = this.#place(p);
      if (c) e.families.push(this.#family('swan', 'swan', [{ size: 1.05 }, { size: 0.95 }], cygnets, c, { coat: 1, size: 0.3 + 0.6 * max(0, min(1, (year - 0.2) / 0.4)) })); // prettier-ignore
    }
    return e;
  }
  #family(kind, small, old, n, c, more) {
    return {
      kind,
      old: old.map((o, i) => this.#new(kind, { x: c.x + i, z: c.z }, o)),
      young: Array.from({ length: n }, (_, i) => this.#new(small, { x: c.x, z: c.z + 0.3 + i * 0.25 }, { ...more, small: true })), // prettier-ignore
      goal: null,
      t: 0,
    };
  }
  #end(e) {
    if (e.flock) this.birds.flocks.splice(this.birds.flocks.indexOf(e.flock), 1);
  }
  hide() {
    for (const e of this.on.values()) this.#end(e);
    this.on.clear();
    this.bodies.draw((this.shown = []));
    this.birds.update(0, { x: 0, y: 0, z: 0 });
  }
  update(dt, who, v = 0) {
    dt = min(dt, 0.1);
    this.t += dt;
    this.who = who;
    if ((this.look -= dt) < 0) {
      this.look = 1.5;
      const l = this.land.pools(who.x, who.z, SEEN),
        ids = new Set(l.map(p => p.id));
      for (const [id, e] of this.on)
        if (!ids.has(id) || far(e.p, who) > SEEN * 1.3 + e.p.r) {
          this.#end(e);
          this.on.delete(id);
        }
      for (const p of l) {
        if (this.on.has(p.id)) continue;
        const e = this.#start(p);
        if (e) this.on.set(p.id, e);
      }
    }
    const out = [],
      night = this.land.dark() > 0.6;
    for (const e of this.on.values()) {
      e.prowl = this.land.prowl?.(e.p.x, e.p.z, e.p.r + 40) ?? [];
      if (e.flock) this.#ducks(e, dt, who, v, night, out);
      for (const f of e.families) this.#swim(e, f, dt, who, v, night, out);
    }
    this.bodies.draw((this.shown = out));
    this.birds.update(dt, { x: who.x, y: who.y, z: who.z, v });
  }
  // One of them a step on: the way it wants to go, but not aground.
  #go(b, dt, v, yaw, turn = 2.2) {
    const { land } = this;
    if (v > 0.05 || b.v > 0.05) {
      const ahead = a => this.#wet(b.x - sin(a) * 1.1, b.z - cos(a) * 1.1, b.small ? 0.06 : 0.14);
      if (!ahead(yaw)) for (const a of [0.7, -0.7, 1.5, -1.5, 2.4, -2.4, 3.1]) if (ahead(yaw + a)) { yaw += a; break; } // prettier-ignore
      b.yaw += wrap(yaw - b.yaw) * (1 - exp(-dt * turn));
    }
    b.v = to(b.v, v, dt * 2.5);
    const x = b.x - sin(b.yaw) * b.v * dt,
      z = b.z - cos(b.yaw) * b.v * dt;
    if (this.#wet(x, z, 0.05) || !this.#wet(b.x, b.z, 0.05)) [b.x, b.z] = [x, z];
    else b.v = 0;
    b.y =
      land.level(b.x, b.z) -
      HOW[b.kind].draft * b.size +
      0.008 * sin(this.t * 1.7 + b.seed * 9) -
      0.05 * min(0, b.tip) * b.size;
    b.step += dt * (b.v * 7 + 0.3);
  }
  // What it does while nothing is wrong: swims a little, bows to the water, stands on its head, preens, sleeps.
  #idle(b, dt, night) {
    if ((b.t += dt) > b.long) {
      const k = Math.random();
      b.t = 0;
      if (night) [b.do, b.long] = ['sleep', R(20, 60)];
      else if (b.do === 'upend') [b.do, b.long] = ['swim', R(2, 6)];
      else if (k < 0.3) [b.do, b.long] = ['swim', R(4, 12)];
      else if (k < 0.55) [b.do, b.long] = ['dabble', R(3, 9)];
      else if (
        k < 0.72 &&
        !b.small &&
        this.land.level(b.x, b.z) - this.land.h(b.x, b.z) < (b.kind === 'swan' ? 1.1 : 0.7)
      )
        [b.do, b.long] = ['upend', R(2.5, 6)]; // prettier-ignore
      else if (k < 0.85) [b.do, b.long] = ['preen', R(4, 9)];
      else [b.do, b.long] = ['sleep', R(8, 25)];
      if (b.do === 'upend') this.ring(b.x, b.z, 0.5);
    }
    const s = b.t * 5 + b.seed * 9;
    if (b.do === 'dabble')
      return { low: 0.86 + 0.1 * sin(s), look: 0.3 * sin(b.t * 0.9), tip: 0, still: 0.4 };
    if (b.do === 'upend') return { low: 0.9, look: 0, tip: -1.35 + 0.07 * sin(s), still: 0 };
    if (b.do === 'preen')
      return { low: 0.55 + 0.1 * sin(s), look: 1.7 * (b.seed < 0.5 ? 1 : -1), tip: 0, still: 0 };
    if (b.do === 'sleep') return { low: 0.42, look: 2.75 * (b.seed < 0.5 ? 1 : -1), tip: 0, still: 0 };
    return { low: 0, look: 0.25 * sin(b.t * 0.7 + b.seed * 9), tip: 0, still: 1 };
  }
  #pose(b, dt, { low, look, tip }) {
    b.low = to(b.low, low, dt * 4);
    b.look = to(b.look, look, dt * 3);
    b.tip = to(b.tip, tip, dt * 4.5);
  }
  #ducks(e, dt, you, pace, night, out) {
    const { flock: f, ducks, p } = e,
      H = HOW.duck,
      down = ducks.filter(d => d.b.down);
    if (f.mood === 'sit') f.left = 9;
    if (!e.goal || (e.wait -= dt) < 0) {
      e.goal = this.#place(p) ?? p;
      e.wait = R(25, 70);
    }
    for (const d of ducks) {
      const { b } = d;
      if (!b.down) {
        d.up = true;
        continue;
      }
      if (d.up) {
        Object.assign(d, { up: false, x: b.x, z: b.z, yaw: b.yaw, v: 1.6, do: 'swim', t: 0, long: R(3, 9), low: 0, tip: 0, look: 0 }); // prettier-ignore
        this.ring(b.x, b.z, 0.8);
      }
      const n = among(down, d, H),
        [who, v] = this.#feared(e, d, you, pace),
        D = far(d, who),
        flee = D < f.shy * (v > 0.3 ? 2.1 : 1.2);
      let go = 0,
        yaw = d.yaw,
        pose;
      if (flee) {
        go = H.fast * (D < f.shy * 1.4 ? 1 : 0.55);
        yaw = atan2(who.x - d.x - n.x * 2, who.z - d.z - n.z * 2);
        d.do = 'swim';
        d.t = 0;
        d.long = R(3, 9);
        pose = { low: -0.1, look: 0, tip: 0 };
        if (Math.random() < dt * 0.12) this.say('quack', d);
      } else {
        pose = this.#idle(d, dt, night);
        const X = (far(d, e.goal) > 5 && !night ? (e.goal.x - d.x) * 0.12 : 0) + n.x,
          Z = (far(d, e.goal) > 5 && !night ? (e.goal.z - d.z) * 0.12 : 0) + n.z,
          l = hypot(X, Z);
        go = l > 0.12 ? min(1, l) * H.slow * 1.6 * pose.still : pose.still ? H.slow * 0.35 * pose.still : 0;
        if (l > 0.12) yaw = atan2(-X, -Z);
        else yaw += sin(this.t * 0.3 + d.seed * 20) * 0.3;
        if (Math.random() < dt * 0.004 && !night) this.say('quack', d);
      }
      this.#pose(d, dt, pose);
      this.#go(d, dt, go, yaw, flee ? 5 : 1.6);
      Object.assign(b, { x: d.x, y: d.y + H.draft, z: d.z, yaw: d.yaw });
      if (far(d, you) < SEEN) out.push(d);
    }
  }
  // Whoever is nearest to it that it has to fear: the traveller, or something with teeth on the bank. -> [who, how fast]
  #feared(e, b, who, v) {
    let [t, s] = [who, v];
    for (const q of e.prowl) if (far(q, b) < far(t, b)) [t, s] = [q, q.speed];
    return [t, s];
  }
  // A mother with her ducklings, or a pair of swans, with or without young.
  #swim(e, f, dt, you, pace, night, out) {
    const H = HOW[f.kind],
      swans = f.kind === 'swan',
      [lead, mate] = f.old,
      [who, v] = this.#feared(e, lead, you, pace),
      D = min(...f.old.map(b => far(b, who))),
      brave = swans && f.young.length;
    f.t += dt;
    if (!f.goal || far(lead, f.goal) < 1.2 || f.t > 50) {
      f.goal = this.#place(e.p) ?? e.p;
      f.t = 0;
    }
    // his wings go up, he comes on to within two steps, and he turns back when they do
    if (brave && !f.busk && D < 8 && !night) {
      f.busk = 12;
      this.say('hiss', lead);
      if (who === you) this.onBusk?.(lead);
    }
    if (f.busk) {
      f.busk = D > 14 ? 0 : max(0.01, f.busk - dt);
      if (f.busk > 0.02 && Math.random() < dt * 0.25) this.say('hiss', lead);
    }
    const busk = f.busk > 0.02,
      flee = D < (swans ? 6 : v > 0.3 ? 17 : 9);
    f.old.forEach((b, i) => {
      let go = 0,
        yaw = b.yaw,
        pose = { low: 0, look: 0, tip: 0, still: 1 };
      if (busk && !i) {
        yaw = way(b, who);
        go = far(b, who) > 2.6 ? 0.85 + 0.45 * sin(this.t * 3) : 0; // in jerks, with both feet at once
      } else if (flee || (busk && i)) {
        yaw = atan2(who.x - b.x, who.z - b.z);
        go = H.fast * (swans ? 0.6 : 1);
      } else {
        const g = i
            ? { x: lead.x + sin(lead.yaw + 0.8) * 1.8, z: lead.z + cos(lead.yaw + 0.8) * 1.8 }
            : f.goal,
          l = far(b, g);
        pose = this.#idle(b, dt, night);
        // not with them on her back
        if (b.do === 'upend' && b === (mate ?? lead) && f.young.some(y => y.up || y.keen)) {
          b.do = 'swim';
          pose = this.#idle(b, 0, night);
        }
        // whoever stays behind stops eating
        if (i && l > 5) pose = { low: 0, look: 0, tip: 0, still: 1.6 };
        if (l > 0.8 && !night) [go, yaw] = [H.slow * pose.still * 1.3, way(b, g)];
      }
      this.#pose(b, dt, pose);
      this.#go(b, dt, go, yaw, flee || busk ? 3 : 1.1);
      if (far(b, you) < SEEN) out.push(busk && !i ? Object.assign((f.up ??= {}), b, { kind: 'busk' }) : b);
    });
    // each behind the one before it
    const head = mate ?? lead,
      K = HOW[f.young[0]?.kind] ?? H;
    f.young.forEach((b, i) => {
      if (swans && this.#rides(f, b, i, head, dt, busk, night)) {
        if (far(b, you) < SEEN) out.push(b);
        return;
      }
      const q = i && !b.keen ? f.young[i - 1] : head,
        gap = b.keen ? 0.45 : i ? (swans ? 0.55 + 0.5 * b.size : 0.26) : swans ? 1.2 : 0.42,
        g = { x: q.x + sin(q.yaw) * gap, z: q.z + cos(q.yaw) * gap },
        l = far(b, g),
        still = l < 0.35 && head.v < 0.1,
        pose = still ? this.#idle(b, dt, night) : { low: 0, look: 0, tip: 0 };
      if (still && pose.tip) pose.tip = 0;
      this.#pose(b, dt, pose);
      this.#go(b, dt, still ? 0 : min(K.fast * 1.5, l * 1.4), l > 0.06 ? way(b, g) : q.yaw, 5);
      if (far(b, you) < (swans ? SEEN : 60)) out.push(b);
    });
    if (!swans && flee && Math.random() < dt * 0.5) this.say('quack', lead);
  }
  // As long as they are small, up to three of them climb on to her back, between the wings, to rest: for a while, and not all at the same time.
  // By night, and when he goes for somebody, all that find room do.
  #rides(f, b, i, on, dt, busk, night) {
    if (b.size > RIDES || i > 2) return false;
    b.ride = (b.ride ?? (Math.random() < 0.5 ? R(5, 60) : -R(5, 70))) - dt;
    if (busk || night) b.ride = max(b.ride, 6);
    if (b.ride < -b.wait_) b.ride = R(30, 90);
    b.wait_ ??= R(70, 220);
    const want = b.ride > 0 && abs(on.tip) < 0.08,
      c = cos(on.yaw),
      s = sin(on.yaw),
      // where it sits: one behind the other, a little to the left and to the right
      [ax, az] = [(i - 1) * 0.08, -0.1 + 0.12 * i],
      x = on.x + ax * c + az * s,
      z = on.z - ax * s + az * c,
      up = (b.up ??= 0);
    b.keen = want; // it makes for her side
    if (!want && !up) return false;
    // it comes alongside first, from behind
    if (want && !up && hypot(x - b.x, z - b.z) > 0.75) return false;
    b.up = to(up, want ? 1 : 0, dt * 2.2);
    if (b.up < 0.02 && !want) return ((b.up = 0), false);
    const u = b.up,
      off = 0.6 * (1 - u);
    // no faster than it can scramble
    const dx = x + s * off - b.x,
      dz = z + c * off - b.z,
      step = min(1 - exp(-6 * dt), ((0.9 + on.v) * dt) / (hypot(dx, dz) + 1e-6));
    b.x += dx * step;
    b.z += dz * step;
    b.yaw += wrap(on.yaw + (i - 1) * 0.25 - b.yaw) * (1 - exp(-dt * 3));
    b.v = on.v;
    const pose = this.#idle(b, 0, night);
    this.#pose(b, dt, { low: night ? pose.low : 0, look: 0.5 * sin(this.t * 0.4 + b.seed * 9), tip: 0 });
    b.y =
      this.land.level(b.x, b.z) -
      HOW.swan.draft * b.size * (1 - u) +
      u * (on.y - this.land.level(on.x, on.z) + (BACK - 0.03 * i) * on.size);
    return true;
  }
}
