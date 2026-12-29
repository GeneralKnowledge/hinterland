// Small life, seen only from close by and only near the walker: rabbits round their burrows, frogs that leap in before one has quite seen them,
// lizards on warm stones, dragonflies, flies, shoals of small fish and a big one by itself; and one that is not small, the crocodile, which lies
// like a log. Each lives where the land has a place for it. How they look is in bodies.js, how they keep together and take fright in kin.js.
// Off until a game makes one.
import { Bodies } from './bodies.js';
import { among, fright, calm, TEMPER, wrap } from './kin.js';
import { hash } from './random.js';
import { own } from './herds.js';

const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  R = (a, b) => a + (b - a) * Math.random(),
  to = (v, w, k) => v + (w - v) * (1 - Math.exp(-k)),
  family = p => p.warren ?? p.id,
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  way = (a, b) => Math.atan2(a.x - b.x, a.z - b.z); // the heading from a to b
export const COATS = {
  rabbit: [[0x5c4c38, 0xb3a48c, 0x3a2c24, 0x0c0a08], [0x6b5a42, 0xb8aa92, 0x3a2c24, 0x0c0a08]], // prettier-ignore
  frog: [[0x3f4f1f, 0x9a9a62, 0xa88a2a, 0x080806], [0x5a4526, 0x9c8c62, 0xa88a2a, 0x080806]], // prettier-ignore
  lizard: [[0x5a5136, 0x8c8258, 0x2f2a1c, 0x0a0906], [0x46562a, 0x8a8c52, 0x26301a, 0x0a0906], [0x9a7a4c, 0xc4aa7c, 0x5a4428, 0x0a0906]], // prettier-ignore
  dragonfly: [[0x2c5668, 0x6a7a74, 0, 0x14181a], [0x7a3a26, 0x7a6a5c, 0, 0x1a1412]], // prettier-ignore
  fly: [[0x0d0c0b]],
  fish: [[0x1c2a26, 0x33443c, 0x24302a, 0x0a0a0a], [0x222c1e, 0x3a4434, 0x30281e, 0x0a0a0a], [0x28281e, 0x42403a, 0x2a261e, 0x0a0a0a]], // prettier-ignore
  pike: [[0x1e2818, 0x36402c, 0, 0x0a0a0a]],
  crocodile: [[0x3a3a2a, 0x8a8260, 0x9a8a2a, 0x080806, 0xc4b890, 0x8a5a48]],
};
const MANY = { rabbit: 14, frog: 8, lizard: 6, dragonfly: 6, fly: 18, fish: 36, pike: 2, crocodile: 3 };

export class Small {
  // land: { h(x, z), dark(): 0..1, warm(): 0..1 how warm the day is, summer: true when insects fly, frogs(): how much there is of them, 0..1 (all, if left out),
  //   places(kind, x, z, r): [{ id, x, y, z, yaw, r, ... }], the same each time: 'burrow' (warren: whose hole it is), 'bask' (sun 0..1, sand 0..1: how much of it lies round about),
  //     'reeds' and 'pad' (y: the water), 'bank' (yaw: towards the water), 'marsh' (warm 0..1),
  //   level(x, z): how high the water stands there, shoals(): [{ kind, x, z }], reeks(): [{ x, y, z }] what flies like }
  //   hunters(): [{ x, z, speed }] whatever else rabbits fear
  // say(what, beast): something is heard; ring(x, z, size): something breaks the water.
  // hunt, for a game where a crocodile hurts: { off(): not now, bite(b, n) }. onCroc(what, beast): 'seen', 'comes'.
  hunt = null;
  onCroc = null;
  constructor(
    stage,
    uniforms,
    land,
    { coats = COATS, share = 1, say = () => {}, ring = () => {}, bodies } = {},
  ) {
    Object.assign(this, { stage, land, say, ring, share });
    this.bodies = bodies ?? new Bodies(stage, uniforms, coats, { many: MANY, h: land.h });
    this.near = new Map(); // the warrens round the walker
    this.frogs = new Map();
    this.lizards = new Map();
    this.crocs = new Map();
    this.shoals = new Map();
    this.dragons = [];
    this.flies = [];
    this.puts = [];
    this.dead = [];
    this.shown = [];
    this.look = 0;
    this.t = 0;
  }
  #beast(kind, x, y, z, yaw = R(0, 6.28), o = {}) {
    return { kind, x, y, z, yaw, v: 0, step: R(0, 9), low: 0, look: 0, size: R(0.88, 1.1), seed: Math.random(), coat: 0, bank: 0, wait: R(0, 3), fear: 0, tail: 0, ...o }; // prettier-ignore
  }
  // For a film: one that stays as it is put, until take(). o: anything draw() of bodies.js knows.
  put(kind, x, y, z, yaw = 0, o = {}) {
    const b = this.#beast(kind, x, y ?? this.land.h(x, z), z, yaw, { size: 1, ...o });
    this.puts.push(b);
    return b;
  }
  take(b) {
    this.puts = this.puts.filter(q => q !== b);
  }
  hide() {
    this.bodies.draw((this.shown = []));
  }
  // What lives at the places round the walker: `make` for each that is new, and those that are left behind are forgotten.
  #keep(map, kinds, who, r, make, id = p => p.id) {
    const seen = new Set();
    for (const kind of kinds)
      for (const p of this.land.places?.(kind, who.x, who.z, r) ?? []) {
        const k = id(p);
        seen.add(k);
        if (!map.has(k)) map.set(k, make(p));
        else if (map.get(k)?.add) map.get(k).add(p);
      }
    for (const [k, e] of map) if (!seen.has(k) && !(e && far(e, who) < r * 1.3)) map.delete(k);
  }
  // who: the walker { x, z }, and how fast it goes.
  update(dt, who, speed) {
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const { land } = this,
      out = [...this.puts],
      dark = land.dark(),
      warm = land.warm?.() ?? 1,
      threat = [{ x: who.x, z: who.z, speed }, ...(land.hunters?.() ?? [])];
    if ((this.look -= dt) < 0) {
      this.look = 0.7;
      this.#keep(this.near, ['burrow'], who, 90, p => this.#warren(p), family); // prettier-ignore
      const many = 0.4 * (land.frogs?.() ?? 1);
      if (!many) this.frogs.clear(); // asleep in the mud
      this.#keep(this.frogs, many ? ['pad', 'reeds', 'bank'] : [], who, 28, p => (hash(Math.round(p.x * 7), Math.round(p.z * 7), 990) < many ? this.#sits('frog', p) : null)); // prettier-ignore
      this.#keep(this.lizards, ['bask'], who, 26, p => (p.r < 2.5 && hash(Math.round(p.x * 7), Math.round(p.z * 7), 991) < 0.6 ? this.#sits('lizard', p) : null)); // prettier-ignore
      this.#keep(this.crocs, ['marsh'], who, 130, p => this.#croc(p));
      this.#swim(who);
      this.#fliers(who, dark, warm);
    }
    for (const b of this.puts) if (b.noose) this.#tug(b, dt);
    for (const w of this.near.values()) if (w) this.#rabbits(w, dt, who, dark, threat, out);
    for (const f of this.frogs.values()) if (f) this.#frog(f, dt, who, speed, dark, out);
    for (const l of this.lizards.values()) if (l) this.#lizard(l, dt, who, dark, warm, out);
    for (const c of this.crocs.values()) if (c) this.#lurk(c, dt, who, dark, out);
    for (const s of this.shoals.values()) this.#shoal(s, dt, who, speed, out);
    this.#fly(dt, out);
    for (const b of this.dead) {
      b.gone += dt;
      b.fall = Math.min(1, b.fall + dt * 4);
      if (far(b, who) < 90) out.push(b);
    }
    if (this.dead.length && (this.dead[0].gone > 600 || this.dead.length > 6)) this.dead.shift();
    this.bodies.draw(out);
    this.shown = out;
  }

  // How many a warren has: from its name, less what has been caught there.
  #left(id) {
    return Math.max(0, 4 + Math.floor(5 * own(String(id), 992)) - (this.land.fewer?.(id) ?? 0));
  }
  // For whoever sets snares. The warrens near a place, wherever the walker is: [{ id, x, z, n }]; caught(id): one of its rabbits is no more, false when it
  // has none; snared(x, z, yaw): one in a noose, which tugs at it, lies dead once its `done` is true, and stays until take().
  warrens(x, z, r) {
    const l = new Map();
    for (const p of this.land.places?.('burrow', x, z, r) ?? [])
      if (!l.has(family(p))) l.set(family(p), { id: family(p), x: p.x, z: p.z, n: this.#left(family(p)) });
    return [...l.values()];
  }
  caught(id) {
    if (!this.#left(id)) return false;
    this.land.lost?.(id);
    const w = this.near.get(id);
    if (w)
      w.list.splice(
        Math.max(
          0,
          w.list.findIndex(b => b.in),
        ),
        1,
      );
    return true;
  }
  snared(x, z, yaw = 0) {
    return this.put('rabbit', x, undefined, z, yaw, { noose: { x, z }, sit: 0 });
  }
  #tug(b, dt) {
    if (b.done) {
      b.fall = Math.min(1, (b.fall ?? 0) + dt * 4);
      b.tip = b.hop = 0;
      return;
    }
    // it lies still for a while, and then throws itself about at the end of the cord
    const at = this.t * 0.35 + b.seed * 7,
      pull = Math.max(0, Math.sin(at * 6.28) - 0.55) * 2.2,
      a = b.yaw;
    b.x = b.noose.x - Math.sin(a) * 0.28 * pull;
    b.z = b.noose.z - Math.cos(a) * 0.28 * pull;
    b.y = this.land.h(b.x, b.z);
    b.hop = 0.1 * pull * Math.abs(Math.sin(this.t * 13));
    b.tip = 0.35 * pull * Math.sin(this.t * 13);
    b.yaw += pull * Math.sin(this.t * 5 + b.seed * 9) * dt * 3;
    b.low = 0.4 - 0.4 * pull;
  }

  // ---- rabbits: a dozen or so to a warren. They feed close to the holes, mostly at dusk and in the night. One drums with its foot, and there are none.
  #warren(p) {
    const w = { id: family(p), x: p.x, z: p.z, holes: [p], list: [] },
      n = this.#left(w.id);
    w.add = q => {
      if (!w.holes.some(h => h.id === q.id)) w.holes.push(q);
    };
    for (let i = 0; i < n; i++)
      w.list.push(this.#beast('rabbit', p.x, p.y ?? this.land.h(p.x, p.z), p.z, R(0, 6.28), { in: R(0, 25), hole: p, coat: +(i % 3 === 0), size: i > n - 3 ? 0.6 : R(0.9, 1.05), eager: (i + 0.5) / n })); // prettier-ignore
    return w;
  }
  #rabbits(w, dt, who, dark, threat, out) {
    const { land } = this,
      T = TEMPER.rabbit,
      // most are out as it gets dark, some all night, a few by day
      share = dark > 0.05 && dark < 0.95 ? 1 : dark >= 0.95 ? 0.75 : 0.35,
      up = w.list.filter(b => !b.in && !b.fall),
      first = fright(up, threat, T, dt);
    if (first) this.say('thump', first);
    for (const b of w.list) {
      if (b.fall) continue;
      if (b.in) {
        b.in = Math.max(0.01, b.in - dt);
        if (b.in > 0.02 || b.eager > share || far(b.hole, who) < T.sees * 1.1) continue;
        b.hole = w.holes[Math.floor(Math.random() * w.holes.length)];
        Object.assign(b, { in: 0, x: b.hole.x, z: b.hole.z, y: land.h(b.hole.x, b.hole.z), yaw: b.hole.yaw ?? b.yaw, fear: 0, goal: null, wait: R(1, 4), sit: 1, v: 0 }); // prettier-ignore
        continue;
      }
      let v = 0,
        yaw = b.yaw,
        sit = 0,
        low = 1;
      if (b.fear > 1 || b.goes) {
        // to the nearest hole that is not behind whoever comes, with sudden turns, the white of its tail up
        if (!b.goes) {
          b.goes = true;
          b.hole = w.holes.reduce((a, h) => (far(h, b) - 0.7 * far(h, who) < far(a, b) - 0.7 * far(a, who) ? h : a)); // prettier-ignore
        }
        v = 8;
        yaw = way(b, b.hole) + (far(b, b.hole) > 4 ? 0.7 * Math.sign(Math.sin(this.t * 5 + b.seed * 9)) : 0);
        low = 0;
        if (far(b, b.hole) < 0.5) {
          b.in = R(35, 110);
          b.goes = false;
          continue;
        }
      } else if (b.fear) {
        sit = 1;
        low = 0;
        yaw = b.yaw + cap(wrap(way(b, who) - b.yaw), -1, 1) * 0.4;
        b.ease = (b.ease ?? 5) - dt;
        if (b.close < T.flees * 1.35 && b.ease < 3) b.fear = 2;
        if (b.ease < 0) {
          b.ease = 5;
          calm([b]);
        }
      } else if (b.goal) {
        const n = among(up, b, T);
        v = 1.5 * +(Math.sin(this.t * 7 + b.seed * 20) > -0.3); // a hop or two at a time
        yaw = Math.atan2(b.x - b.goal.x - n.x, b.z - b.goal.z - n.z);
        low = 0.3;
        if (far(b, b.goal) < 0.4 || (b.wait -= dt) < 0) {
          b.goal = null;
          b.wait = R(2, 9);
          b.up = Math.random() < 0.22;
        }
      } else if ((b.wait -= dt) < 0) {
        const c = far(b, b.hole) > 13 ? b.hole : b,
          a = R(0, 6.28),
          r = R(0.6, 4);
        b.goal = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r };
        b.wait = 5;
        if (b.eager > share && Math.random() < 0.3) b.goes = true;
      } else {
        sit = b.up ? 1 : 0;
        low = b.up ? 0 : 0.95 + 0.06 * Math.sin(this.t * 14 + b.seed * 9);
      }
      b.v = to(b.v, v, dt * (v > 3 ? 7 : 12));
      b.yaw += wrap(yaw - b.yaw) * (1 - Math.exp(-dt * (v > 3 ? 11 : 6)));
      b.x -= Math.sin(b.yaw) * b.v * dt;
      b.z -= Math.cos(b.yaw) * b.v * dt;
      b.y = land.h(b.x, b.z);
      b.step += dt * (b.v > 3 ? 15 : 9);
      b.hop = b.v > 0.3 ? (b.v > 3 ? 0.13 : 0.06) * Math.abs(Math.sin(b.step)) : 0;
      b.sit = to(b.sit ?? 0, sit, dt * 8);
      b.tip = 1.0 * b.sit + (b.hop ? 0.28 * Math.cos(b.step) : 0);
      b.low = to(b.low, low, dt * 9);
      if (far(b, who) < 85) out.push(b);
    }
  }

  // ---- those that sit in one place, and are there again after a while
  #sits(kind, p) {
    const r = Math.min(p.r ?? 0.2, kind === 'frog' ? 0.2 : 0.7) * 0.6,
      a = R(0, 6.28);
    return this.#beast(kind, p.x + Math.sin(a) * r, p.y, p.z + Math.cos(a) * r, R(0, 6.28), { p, home: { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }, coat: p.sand > 0.5 ? 2 : +(Math.random() < 0.4), away: 0 }); // prettier-ignore
  }
  #frog(b, dt, who, speed, dark, out) {
    const { land, t } = this,
      d = far(b, who);
    if (b.away > 0) {
      if ((b.away -= dt) < 0 && d > 6) Object.assign(b, b.home, { y: b.p.y, leap: null, yaw: R(0, 6.28) });
      else if (b.away < 0) b.away = 3;
      return;
    }
    if (b.leap) {
      const L = b.leap,
        u = (L.t += dt / 0.55);
      b.x = L.x + (L.to.x - L.x) * u;
      b.z = L.z + (L.to.z - L.z) * u;
      b.y = L.y + (L.to.y - L.y) * u + 0.42 * 4 * u * (1 - u);
      b.tip = 0.7 - 1.5 * u;
      if (u >= 1) {
        this.ring(b.x, b.z, 0.35);
        this.say('plop', b);
        b.away = R(25, 70);
      }
    } else {
      b.tip = 0.32 + 0.03 * Math.sin(t * 9 + b.seed * 9) * +(Math.sin(t * 0.6 + b.seed * 30) > 0); // its throat goes
      if (d < (speed > 3 ? 3.4 : speed > 0.4 ? 2.3 : 0.7)) {
        // away from whoever it is, and into the water if there is any that way
        let best = null;
        for (let i = 0; i < 9; i++) {
          const a = way(b, who) + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35,
            q = { x: b.x - Math.sin(a) * 1.1, z: b.z - Math.cos(a) * 1.1, a };
          q.y = land.level?.(q.x, q.z) ?? -1e9;
          if (q.y > land.h(q.x, q.z) + 0.05) {
            best = q;
            break;
          }
          best ??= Object.assign(q, { y: land.h(q.x, q.z) });
        }
        b.yaw = best.a;
        b.leap = { x: b.x, y: b.y, z: b.z, to: best, t: 0 };
      }
    }
    if (d < 26) out.push(b);
  }
  #lizard(b, dt, who, dark, warm, out) {
    const d = far(b, who),
      sun = dark < 0.1 && warm > 0.45 && (b.p.sun ?? 1) > 0.3;
    if (b.away > 0) {
      if ((b.away -= dt) < 0) {
        if (sun && d > 6) Object.assign(b, b.home, { yaw: R(0, 6.28), v: 0, goal: null });
        else b.away = 4;
      }
      return;
    }
    if (!sun) return void (b.away = 3);
    const edge = (b.p.r ?? 0.5) * 0.95;
    if (d < 3 && !b.bolts) b.bolts = way(b, who) + Math.PI + R(-0.5, 0.5);
    if (b.bolts !== undefined && b.bolts !== null) {
      // so quick that one is only sure afterwards that there was one
      b.yaw += wrap(b.bolts - b.yaw) * (1 - Math.exp(-dt * 25));
      b.v = 2.6;
      if (far(b, b.p) > edge) {
        b.away = R(20, 60);
        b.bolts = null;
      }
    } else {
      if ((b.wait -= dt) < 0) {
        b.wait = R(2, 9);
        b.v = Math.random() < 0.3 ? 0.5 : 0;
        if (b.v) b.turn = far(b, b.p) > edge * 0.5 ? way(b, b.p) : R(0, 6.28);
        b.stop = R(0.15, 0.4);
      }
      if ((b.stop = (b.stop ?? 0) - dt) < 0) b.v = 0;
      if (b.v) b.yaw += wrap((b.turn ?? b.yaw) - b.yaw) * Math.min(1, dt * 14);
      b.low = 0.3 + 0.3 * Math.sin(this.t * 11) * +(b.wait < 1);
    }
    b.x -= Math.sin(b.yaw) * b.v * dt;
    b.z -= Math.cos(b.yaw) * b.v * dt;
    b.y = b.p.y;
    b.tail = 0.25 * Math.sin(this.t * (b.v ? 26 : 0.7) + b.seed * 9);
    b.wag = b.v ? 0.16 * Math.sin(this.t * 26 + 1.5) : 0;
    if (d < 24) out.push(b);
  }

  // ---- fish. The small ones in a shoal, each minding its nearest; the pike by itself, still, until it is not.
  #swim(who) {
    const seen = new Set();
    for (const [i, q] of (this.land.shoals?.() ?? []).entries()) {
      if (far(q, who) > 34) continue;
      const k = q.kind + i;
      seen.add(k);
      const e = this.shoals.get(k);
      if (e) Object.assign(e, { gx: q.x, gz: q.z });
      else {
        const big = q.kind === 'pike',
          n = big ? 1 : q.kind === 'trout' ? 3 : Math.ceil(14 * this.share);
        this.shoals.set(k, { kind: q.kind, x: q.x, z: q.z, gx: q.x, gz: q.z, big, loner: q.kind === 'trout', list: Array.from({ length: n }, () => this.#beast(big ? 'pike' : 'fish', q.x + R(-1.2, 1.2), 0, q.z + R(-1.2, 1.2), R(0, 6.28), { size: big ? R(0.9, 1.25) : q.kind === 'trout' ? R(1.9, 2.5) : R(1, 1.45), coat: big ? 0 : { roach: 0, perch: 1, trout: 2 }[q.kind] ?? 0, flat: 0.08 })) }); // prettier-ignore
      }
    }
    for (const [k, e] of this.shoals) if (!seen.has(k) && !e.put) this.shoals.delete(k);
  }
  #shoal(s, dt, who, speed, out) {
    const { land } = this,
      pike = [...this.shoals.values()].find(q => q.big)?.list[0],
      T = TEMPER.small,
      loose = s.loner ? { room: 2.2, hold: 5 } : T;
    s.x += (s.gx - s.x) * Math.min(1, dt * 0.1);
    s.z += (s.gz - s.z) * Math.min(1, dt * 0.1);
    for (const b of s.list) {
      const n = s.big ? null : among(s.list, b, loose),
        c = { x: s.x + 1.6 * Math.sin(this.t * 0.21 + s.gx), z: s.z + 1.6 * Math.cos(this.t * 0.17 + s.gz) },
        d = far(b, who);
      let v = s.big ? 0.06 : s.loner ? 0.12 : 0.3,
        x = (c.x - b.x) * (s.big ? 0.4 : 0.35),
        z = (c.z - b.z) * (s.big ? 0.4 : 0.35);
      if (n) {
        x += n.x * 5 + n.vx * 1.6;
        z += n.z * 5 + n.vz * 1.6;
      }
      b.dash = Math.max(0, (b.dash ?? 0) - dt);
      const scare = d < T.flees && speed > 0.3 ? who : !s.big && pike && far(pike, b) < 1.1 && pike.v > 1 ? pike : null; // prettier-ignore
      if (scare && !b.dash) {
        b.dash = R(0.5, 0.9);
        b.flight = way(b, scare) + Math.PI + R(-0.5, 0.5);
      }
      if (b.dash) {
        v = s.big ? 3.5 : 2.4;
        x = -Math.sin(b.flight) * 4;
        z = -Math.cos(b.flight) * 4;
      } else if (s.big && (b.wait -= dt) < 0) {
        b.wait = R(9, 30);
        const prey = [...this.shoals.values()]
          .filter(q => !q.big)
          .flatMap(q => q.list)
          .find(q => far(q, b) < 3.5);
        if (prey) {
          b.dash = 0.6;
          b.flight = way(b, prey);
        }
      }
      const off = Math.hypot(x, z) > 0.05 ? wrap(Math.atan2(-x, -z) - b.yaw) : 0;
      b.yaw += off * (1 - Math.exp(-dt * (b.dash ? 9 : s.big ? 0.6 : 2.6)));
      b.v = to(b.v, v * (1 + 0.5 * Math.sin(this.t * 0.9 + b.seed * 40)), dt * (b.dash ? 9 : 2));
      const X = b.x - Math.sin(b.yaw) * b.v * dt,
        Z = b.z - Math.cos(b.yaw) * b.v * dt,
        y = land.level?.(X, Z) ?? 0;
      if (y - land.h(X, Z) > 0.35) Object.assign(b, { x: X, z: Z });
      else b.yaw += dt * 4;
      b.y = y + 0.006; // the water of glsl-green.js hides what is in it, so they are drawn on it, flat and dark, and seem to be under it
      b.step += dt * (4 + b.v * 16);
      b.tail = (s.big ? 0.22 : 0.4) * Math.sin(b.step);
      b.wag = -0.12 * Math.sin(b.step + 0.9);
      if (d < 30) out.push(b);
    }
  }

  // ---- those that fly. A dragonfly stands in the air and is then somewhere else; flies go round what they like.
  #fliers(who, dark, warm) {
    const { land } = this,
      on = land.summer !== false && warm > 0.4;
    const wet =
      on && dark < 0.15 ? ['pad', 'reeds'].flatMap(k => land.places?.(k, who.x, who.z, 20) ?? []) : [];
    this.dragons = this.dragons.filter(b => far(b, who) < 26 && on && dark < 0.3);
    if (wet.length && this.dragons.length < Math.min(5, 1 + wet.length / 3) * this.share) {
      const p = wet[Math.floor(Math.random() * wet.length)];
      this.dragons.push(this.#beast('dragonfly', p.x, p.y + 0.6, p.z, R(0, 6.28), { p, coat: +(Math.random() < 0.35), goal: null, rise: 0.05, flap: 0.5, beat: 0, vx: 0, vy: 0, vz: 0 })); // prettier-ignore
    }
    const reek = on ? (land.reeks?.() ?? []).filter(q => far(q, who) < 13).slice(0, 3) : [];
    this.flies = this.flies.filter(b => reek.some(q => far(q, b.p) < 0.5));
    for (const q of reek)
      for (let n = this.flies.filter(b => far(b.p, q) < 0.5).length; n < 6 * this.share; n++) this.flies.push(this.#beast('fly', q.x, q.y + 0.4, q.z, 0, { p: q, vx: 0, vy: 0, vz: 0 })); // prettier-ignore
    for (const b of this.flies) b.p = reek.find(q => far(q, b.p) < 0.5) ?? b.p;
  }
  #fly(dt, out) {
    for (const b of this.dragons) {
      if ((b.wait -= dt) < 0) {
        b.wait = R(0.7, 3);
        const a = R(0, 6.28),
          r = R(0.4, 3);
        b.goal = { x: b.p.x + Math.sin(a) * r, y: b.p.y + R(0.25, 1.1), z: b.p.z + Math.cos(a) * r };
      }
      if (b.goal) this.#dart(b, dt, 7, 5, 0.3);
      b.beat += dt * 90;
      out.push(b);
    }
    for (const b of this.flies) {
      if ((b.wait -= dt) < 0) {
        b.wait = R(0.08, 0.5);
        b.goal = { x: b.p.x + R(-0.5, 0.5), y: b.p.y + R(0, 0.7), z: b.p.z + R(-0.5, 0.5) };
      }
      if (b.goal) this.#dart(b, dt, 9, 2.4, 0);
      out.push(b);
    }
  }
  #dart(b, dt, pull, top, still) {
    const g = b.goal,
      dx = g.x - b.x,
      dy = g.y - b.y,
      dz = g.z - b.z,
      d = Math.hypot(dx, dy, dz) || 1,
      w = d < still ? 0 : Math.min(top, d * 6) / d,
      k = 1 - Math.exp(-dt * pull);
    b.vx += (dx * w - b.vx) * k;
    b.vy += (dy * w - b.vy) * k;
    b.vz += (dz * w - b.vz) * k;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (Math.hypot(b.vx, b.vz) > 0.3) b.yaw += wrap(Math.atan2(-b.vx, -b.vz) - b.yaw) * Math.min(1, dt * 14);
  }

  // ---- crocodiles: by day on the bank with the mouth open, which keeps them cool; in the water only eyes and nostrils show. It never chases on land.
  #croc(p) {
    if ((p.warm ?? 1) < 0.25 || hash(Math.round(p.x), Math.round(p.z), 994) > 0.75) return null;
    const banks = this.land.places('bank', p.x, p.z, (p.r ?? 12) + 8),
      k = banks[Math.floor(hash(Math.round(p.x), Math.round(p.z), 995) * banks.length)],
      b = this.#beast('crocodile', k?.x ?? p.x, 0, k?.z ?? p.z, k ? k.yaw + 2.6 : 0, { p, k, size: 0.85 + 0.35 * hash(Math.round(p.x), Math.round(p.z), 996), mood: k ? 'bask' : 'float', hp: 3 }); // prettier-ignore
    b.y = this.land.h(b.x, b.z);
    return b;
  }
  #lurk(b, dt, who, dark, out) {
    const { land, hunt } = this,
      d = far(b, who),
      floats = -0.335 * b.size; // so deep that the eyes are above the water
    if (d > 130 || b.fall) return;
    const wet = (x, z) => (land.level?.(x, z) ?? -1e9) - land.h(x, z);
    let v = 0,
      yaw = b.yaw,
      jaw = 0,
      lie = 0;
    b.off = Math.max(0, (b.off ?? 0) - dt);
    if (b.mood === 'bask') {
      lie = 1;
      jaw = dark < 0.3 && b.seed + 0.25 * Math.sin(this.t * 0.02) > 0.4 ? 0.62 : 0;
      if (d < 15 || (b.wait -= dt / 60) < 0 || dark > 0.6) {
        b.mood = 'slide';
        if (d < 15) this.onCroc?.('seen', b);
      }
    } else if (b.mood === 'slide') {
      yaw = way(b, b.p);
      v = d < 15 ? 2.4 : 0.8;
      if (wet(b.x, b.z) > 0.55 && far(b, b.p) < (b.p.r ?? 12)) {
        b.mood = 'float';
        b.wait = R(2, 6);
        this.ring(b.x, b.z, 1.6);
      }
    } else {
      // it lies still, or comes closer with hardly a ripple
      const near = d < 22 && !(hunt?.off?.() ?? !hunt),
        c = near ? who : b.p;
      yaw = way(b, c);
      v = near ? (d > 3.2 ? 0.75 : 0) : far(b, b.p) > (b.p.r ?? 12) * 0.5 ? 0.4 : 0;
      if (v && wet(b.x - Math.sin(yaw) * 1.5, b.z - Math.cos(yaw) * 1.5) < 0.25) v = 0;
      if (near && !b.off && d < 4.6 * b.size + 0.8) {
        b.lunge = 0.9;
        b.off = R(5, 8);
        this.onCroc?.('comes', b);
        this.ring(b.x, b.z, 2);
        this.say('splash', b);
      }
      if (b.k && !near && d > 40 && dark < 0.2 && (b.wait -= dt / 60) < 0) {
        b.mood = 'haul';
        b.wait = R(3, 8);
      }
    }
    if (b.mood === 'haul') {
      yaw = way(b, b.k);
      v = 0.7;
      if (far(b, b.k) < 1 || d < 18) b.mood = d < 18 ? 'slide' : 'bask';
    }
    if (b.lunge > 0) {
      const was = b.lunge;
      b.lunge -= dt;
      const u = 1 - b.lunge / 0.9;
      yaw = way(b, who);
      jaw = u < 0.45 ? u / 0.45 : u < 0.55 ? 1 - (u - 0.45) * 10 : 0;
      v = u < 0.5 ? 8 : -2.4; // out and back
      if (was > 0.45 && b.lunge <= 0.45 && far(b, who) < 2.6 * b.size && hunt && !hunt.off?.())
        hunt.bite(b, R(0.3, 0.42));
    }
    b.yaw += wrap(yaw - b.yaw) * (1 - Math.exp(-dt * (b.lunge > 0 ? 7 : v ? 1.2 : 0.35)));
    b.v = b.lunge > 0 ? v : to(b.v, v, dt * 2);
    b.x -= Math.sin(b.yaw) * b.v * dt;
    b.z -= Math.cos(b.yaw) * b.v * dt;
    const g = land.h(b.x, b.z),
      l = land.level?.(b.x, b.z) ?? -1e9,
      swims = l - g > 0.45 * b.size;
    b.y = to(b.y, swims ? l + floats + (b.lunge > 0 ? 0.25 : 0) : g, dt * (b.lunge > 0 ? 12 : 3));
    b.lie = to(b.lie ?? 0, swims ? 0 : lie, dt * 2);
    b.jaw = b.lunge > 0 ? jaw : to(b.jaw ?? 0, jaw, dt * 1.5);
    b.step += Math.abs(b.v) * dt * 5;
    b.tail =
      (swims ? 0.3 : 0.12) * Math.min(1, Math.abs(b.v)) * Math.sin(this.t * (b.lunge > 0 ? 14 : 3)) +
      0.12 * (b.seed - 0.5);
    out.push(b);
  }

  // ---- being hit
  marks(st, r) {
    return !this.hunt
      ? []
      : this.shown
          .filter(b => !b.fall && (b.kind === 'rabbit' || b.kind === 'crocodile') && far(b, st) < r)
          .map(b => ({ of: this, id: b, x: b.x, y: b.y, z: b.z, high: b.kind === 'rabbit' ? 0.12 : 0.3, foe: b.lunge > 0, prey: true })); // prettier-ignore
  }
  struck(st, yaw, reach, hurt, mark) {
    if (!this.hunt) return null;
    let who = null,
      best = reach + 0.4;
    for (const b of this.shown) {
      if (b.fall || (b.kind !== 'rabbit' && b.kind !== 'crocodile') || (mark && mark.id !== b)) continue;
      const d = far(b, st) - (b.kind === 'crocodile' ? 0.8 : 0);
      if (d < best && (mark || Math.abs(wrap(way(st, b) - yaw)) < 0.95 || d < 0.6)) {
        best = d;
        who = b;
      }
    }
    if (!who) return null;
    who.hp = (who.hp ?? 0.1) - hurt;
    who.fear = 2;
    if (who.hp <= 0) this.kill(who);
    else if (who.kind === 'crocodile') who.off = 4;
    return who;
  }
  kill(b) {
    Object.assign(b, { fall: b.kind === 'crocodile' ? 0.001 : 0.01, gone: 0, v: 0, tip: 0, hop: 0, lie: 0, lunge: 0, meat: b.kind === 'rabbit' ? 1 : 9, y: this.land.h(b.x, b.z) }); // prettier-ignore
    for (const w of this.near.values())
      if (w?.list.includes(b)) {
        w.list = w.list.filter(q => q !== b);
        this.land.lost?.(w.id);
      }
    this.dead.push(b);
  }
}
