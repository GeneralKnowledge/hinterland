// Grey seals on a shore. They come up when the tide has left their places dry and go when it takes them back, lie about, look round, scratch themselves, and
// go down to the water one after another when somebody comes too near. From the water they look at whoever stands on the beach. In autumn some have a white
// pup, high up on the sand, that cannot swim yet and stays where it is.
//   const s = new Seals(stage, uniforms, { h(x, z), level(date), date(), year, places(x, z, r), inWay(x, z, r), threats() }, { say(what, b), bodies });
//   places: [{ id, kind: 'bank' | 'ledge', x, z, yaw, n, pups }], yaw looking out to sea, always the same ones; every frame s.update(dt, who, speed).
//   inWay: what stands about there, [{ d: { x, z, girth } }], which may be known only once somebody is nearer.
// Only to look at: nobody hunts them, and they keep no books.
import { Bodies } from './bodies.js';
import { hash, smooth } from './random.js';
import { own } from './herds.js';

const { hypot, sin, cos, atan2, abs, min, max, floor, exp, PI } = Math,
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  // back, belly, flippers, eyes; each kind dry and then wet: cows are pale with dark blotches, bulls dark with pale ones, a pup is white
  COATS = {
    seal: [
      [0x857d6c, 0xa89e88, 0x57534b, 0x0d0b0a],
      [0x4a4842, 0x77736a, 0x33312d, 0x0d0b0a],
      [0x4d4943, 0x6b665c, 0x35322e, 0x0d0b0a],
      [0x2a2825, 0x3f3d39, 0x1f1d1b, 0x0d0b0a],
      [0xd8d0b8, 0xe2dcc8, 0xa39c8a, 0x0d0b0a],
    ],
  },
  SEEN = 330,
  LONG = 0.95; // half of one, from its middle
export { COATS };
// How far off somebody is noticed, and how near is too near. In life it is five times as far; so near the camera would never see one.
export const wary = speed => ({ looks: speed > 0.3 ? 62 : 40, goes: speed > 4 ? 40 : speed > 0.3 ? 25 : 14 });
// How old the pup of a cow is on a day of the year, in days, or null. It is born in autumn, white for five days (eighteen, in life) and gone after nine.
export const pupAge = (seed, day, year) => {
  const d = (((day - (0.56 + 0.13 * seed) * year) % year) + year) % year;
  return d < 9 ? d : null;
};
// The way down to the water from a place: how many metres to where it carries a seal, or null where the ground is too rough or the sea too far.
export function down(land, from, yaw, level, most = 110) {
  const [dx, dz] = [-sin(yaw), -cos(yaw)];
  let was = land.h(from.x, from.z);
  for (let s = 0; s <= most; s += 1) {
    const y = land.h(from.x + dx * s, from.z + dz * s);
    if (abs(y - was) > 1.1) return null;
    if (y < level - 0.35) return s;
    was = y;
  }
  return null;
}

export class Seals {
  constructor(stage, uniforms, land, { say, bodies } = {}) {
    Object.assign(this, { land, say, groups: new Map(), shown: [], wait: 0, time: 0 });
    this.bodies = bodies ?? new Bodies(stage, uniforms, COATS, { h: land.h, many: 30 });
  }
  hide() {
    if (!this.shown.length && !this.groups.size) return;
    this.groups.clear();
    this.bodies.draw((this.shown = []));
  }
  // Where each of them lies: along the water's edge, not on top of one another, and only where one can come up and go down again.
  #group(p) {
    const { land } = this,
      date = land.date(),
      level = land.level(date),
      low = land.low ?? level,
      spots = [],
      try_ = (n, gap, make, ok) => {
        for (let i = 0; i < n * 9 && spots.length < n; i++) {
          const [along, up] = make(i),
            x = p.x + cos(p.yaw) * along + sin(p.yaw) * up,
            z = p.z - sin(p.yaw) * along + cos(p.yaw) * up,
            y = land.h(x, z);
          if (!ok(y) || spots.some(q => far(q, { x, z }) < gap)) continue;
          const e = 0.7,
            rough = max(abs(land.h(x + e, z) - y), abs(land.h(x - e, z) - y), abs(land.h(x, z + e) - y), abs(land.h(x, z - e) - y)); // prettier-ignore
          if (rough > 0.32 || down(land, { x, z }, p.yaw, low) === null) continue;
          spots.push({ x, y, z });
        }
      },
      rnd = (i, k) => own(p.id + ':' + i, k),
      wide = p.kind === 'bank' ? 11 : 6;
    try_(p.n, 1.7, i => [(rnd(i, 3301) - 0.5) * 2 * wide, (rnd(i, 3302) - 0.5) * (p.kind === 'bank' ? 7 : 8)], y => abs(y - p.y) < (p.kind === 'bank' ? 0.5 : 0.9)); // prettier-ignore
    const list = spots.map((spot, i) => {
      const seed = rnd(i, 3303),
        bull = i === 0 || seed > 0.86,
        b = { kind: 'seal', of: p.id, id: `${p.id}:${i}`, i, seed, bull, size: bull ? 1.12 + 0.12 * seed : 0.9 + 0.14 * seed, pied: 0.25 + 0.4 * rnd(i, 3304), spot, face: p.yaw + (rnd(i, 3305) - 0.5) * 2.4, yaw: 0, v: 0, step: 0, low: 0, look: 0, bow: [0, 0, 0, 0], roll: 0, pitch: 0, deep: 2, tail: 0, paddle: -0.9, splay: 0.8, wait: 8 * seed, does: 'doze', scared: 0, wet: 0, beat: 6 * seed, x: 0, y: 0, z: 0 }; // prettier-ignore
      if (this.#dry(p, b, level) && rnd(i, 3306) < 0.88)
        Object.assign(b, { mode: 'ashore', x: spot.x, z: spot.z, yaw: b.face });
      else this.#dive(p, b, true);
      return b;
    });
    const g = { ...p, list };
    if (p.pups) this.#nursery(g, date);
    return g;
  }
  // What lies about on the beach is not lain in, and gone round.
  #clear(g, who) {
    g.blocks = (this.land.inWay?.(g.x, g.z, 48) ?? []).map(({ d }) => ({ x: d.x, z: d.z, r: (d.girth ?? 0.9) + 0.75 })); // prettier-ignore
    const hits = (p, more) => g.blocks.some(q => far(p, q) < q.r + more);
    for (const b of g.list) {
      if (!hits(b.spot ?? b, 0.45)) continue;
      const from = b.spot ?? b,
        to = Array.from({ length: 40 }, (_, i) => {
          const r = 1 + i * 0.16,
            a = i * 2.4;
          return { x: from.x + sin(a) * r, z: from.z + cos(a) * r };
        }).find(q => !hits(q, 0.6) && abs(this.land.h(q.x, q.z) - from.y) < 0.4 && !g.list.some(o => o !== b && far(o.spot ?? o, q) < (o === b.pup ? 1 : 1.6))); // prettier-ignore
      if (!to) continue;
      to.y = this.land.h(to.x, to.z);
      if (b.spot) b.spot = to;
      if (b.mode === 'ashore' && (far(b, who) > 70 || !b.seen)) Object.assign(b, to);
    }
  }
  // The pups lie above the reach of the tide, each with its mother beside it.
  #nursery(g, date) {
    const { land } = this,
      day = date % land.year;
    for (const cow of g.list.filter(b => !b.bull)) {
      if (own(cow.id, 3310) > 0.6) continue;
      const age = pupAge(own(cow.id, 3311), day, land.year);
      if (age === null) continue;
      let s = 0,
        at = null;
      const side = (own(cow.id, 3312) - 0.5) * 34;
      for (; s < 90 && !at; s += 2) {
        const x = cow.spot.x + cos(g.yaw) * side + sin(g.yaw) * s,
          z = cow.spot.z - sin(g.yaw) * side + cos(g.yaw) * s,
          y = land.h(x, z);
        if (y > land.top + 0.25) at = { x, y, z };
      }
      if (!at || g.list.some(q => q.pup && far(q.spot, at) < 4)) continue;
      const a = own(cow.id, 3313) * 6.28;
      cow.pup = { kind: 'seal', of: g.id, id: cow.id + 'p', young: true, mum: cow, age, seed: cow.seed, size: 0.42 + 0.035 * min(age, 5), coat: age < 5 ? 4 : 0, pied: age < 5 ? 0 : 0.3, x: at.x + sin(a) * 1.25, z: at.z + cos(a) * 1.25, y: at.y, yaw: a + PI / 2, face: a + PI / 2, mode: 'ashore', v: 0, step: 0, low: 0, look: 0, bow: [0, 0, 0, 0], roll: 0, pitch: 0, deep: 0, tail: 0, paddle: -0.7, splay: 0.8, wait: 4 * cow.seed, does: 'doze', scared: 0, wet: 0, beat: 0 }; // prettier-ignore
      Object.assign(cow, { spot: at, face: a - PI / 2 + PI });
      if (own(cow.id, 3314) < 0.8) Object.assign(cow, { mode: 'ashore', x: at.x, z: at.z, yaw: cow.face });
    }
    for (const cow of [...g.list]) if (cow.pup) g.list.push(cow.pup);
  }
  // Whether its place is out of the water, and could have been reached.
  #dry(p, b, level) {
    if (b.spot.y < level + 0.04) return false;
    return p.kind === 'bank' || b.pup ? true : own(b.id + floor(this.land.date() * 1.75), 3307) < 0.8;
  }
  // Into the water, or somewhere in it to begin with.
  #dive(p, b, anywhere) {
    b.mode = 'sea';
    b.up = false;
    b.air = 4 + 20 * hash(b.i ?? 0, floor(this.time), 3315);
    if (!anywhere) return;
    const to = this.#swims(p, b);
    Object.assign(b, { x: to.x, z: to.z, y: this.land.level(this.land.date()) - 2, yaw: 6.28 * b.seed, goal: null, wet: 1 }); // prettier-ignore
  }
  // Somewhere off the place where it is deep enough.
  #swims(p, b) {
    const { land } = this,
      level = land.level(land.date()),
      t = floor(this.time * 5) + 7 * (b.i ?? 0);
    let out = 24 + 40 * hash(t, b.i ?? 0, 3316);
    const side = (hash(b.i ?? 0, t, 3317) - 0.5) * 70;
    for (let i = 0; i < 12; i++, out += 12) {
      const x = p.x - sin(p.yaw) * out + cos(p.yaw) * side,
        z = p.z - cos(p.yaw) * out - sin(p.yaw) * side;
      if (land.h(x, z) < level - 1.7) return { x, z };
    }
    return { x: p.x - sin(p.yaw) * out, z: p.z - cos(p.yaw) * out };
  }
  update(dt, who, speed) {
    dt = min(dt, 0.1);
    this.time += dt;
    const { land } = this,
      date = land.date(),
      level = land.level(date);
    if ((this.wait -= dt) < 0) {
      this.wait = 1.7;
      const near = land.places(who.x, who.z, SEEN);
      for (const p of near) if (!this.groups.has(p.id)) this.groups.set(p.id, this.#group(p));
      for (const [id, g] of this.groups)
        if (far(g, who) > SEEN * 1.2) this.groups.delete(id);
        else this.#clear(g, who);
    }
    const shown = [],
      threats = [{ x: who.x, z: who.z, speed, you: true }, ...(land.threats?.() ?? [])];
    for (const g of this.groups.values()) {
      // whoever is nearest to them; and the more of them go, the sooner the others do
      const threat = threats.reduce((a, t) => (!a || far(t, g) < far(a, g) ? t : a), null);
      g.calm = threat && far(threat, g) < wary(threat.speed ?? 2).goes + 14 ? 0 : (g.calm ?? 99) + dt;
      for (const b of g.list) this.#one(g, b, dt, { level, date, threat });
      // none of them goes through another
      for (const b of g.list)
        if (b.mode !== 'ashore')
          for (const o of g.list) {
            const d = far(b, o),
              gap = b.mode === 'sea' ? 2.2 : 1.2;
            if (o === b || d > gap || d < 0.01) continue;
            b.x += ((b.x - o.x) / d) * (gap - d) * min(1, dt * 1.5);
            b.z += ((b.z - o.z) / d) * (gap - d) * min(1, dt * 1.5);
          }
      for (const b of g.list) {
        if (b.mode === 'sea' && b.deep > 1.6) continue; // nobody sees it down there
        if (far(b, who) < 120) b.seen = true;
        shown.push(b);
      }
    }
    shown.sort((a, b) => far(a, who) - far(b, who));
    this.shown = shown;
    this.bodies.draw(shown);
  }
  #one(g, b, dt, { level, threat }) {
    const { land } = this,
      w = wary(threat?.speed ?? 0),
      d = threat ? far(threat, b) * (0.8 + 0.45 * b.seed) : 1e9,
      ease = (k, to, f = 3) => (b[k] += (to - b[k]) * (1 - exp(-dt * f))),
      bend = (...to) => to.forEach((v, i) => (b.bow[i] += (v - b.bow[i]) * (1 - exp(-dt * 4)))),
      turn = (to, f) => (b.yaw += max(-f * dt, min(f * dt, wrap(to - b.yaw)))),
      // the head towards somebody, as far as a neck goes
      watch = o => max(-1.1, min(1.1, wrap(atan2(b.x - o.x, b.z - o.z) - b.yaw)));
    b.wet = max(0, b.wet - dt / 140);
    if (!b.young) b.coat = (b.bull ? 2 : 0) + +(b.wet > 0.35);
    if (b.mode === 'sea') return this.#sea(g, b, dt, { level, threat, ease, bend, turn });
    b.deep = 0;
    b.nod = undefined;
    const ground = land.h(b.x, b.z);
    if (b.mode === 'ashore') {
      const floats = ground < level - 0.3,
        most = b.pup ? 0.5 : 1; // a mother stays longer
      b.scared = d < w.goes * most || (g.gone && this.time - g.gone < 6 && b.seed * 5 < this.time - g.gone && d < w.looks * most) ? b.scared + dt : max(0, b.scared - dt); // prettier-ignore
      if (!b.young && (floats || b.scared > 0.4 + 1.3 * b.seed)) {
        if (!floats) {
          if (!g.gone || this.time - g.gone > 12) this.say?.('seal', b);
          g.gone = this.time;
        }
        b.mode = 'down';
        b.does = 'doze';
        return;
      }
      ease('v', 0, 6);
      if ((b.wait -= dt) < 0) {
        const t = floor(this.time * 3),
          k = hash(t, floor(b.seed * 997), 3320),
          wash = !b.young && ground < level + 0.12;
        b.did = 0;
        b.side = hash(t, floor(b.seed * 991), 3321) < 0.5 ? -1 : 1;
        [b.does, b.wait] = wash
          ? ['banana', 12]
          : k < 0.42
            ? ['doze', 14 + 40 * hash(t, 1, 3322)]
            : k < 0.6
              ? ['side', 12 + 30 * hash(t, 2, 3322)]
              : k < 0.74
                ? ['scratch', 4 + 3 * hash(t, 3, 3322)]
                : k < 0.88
                  ? ['look', 4 + 5 * hash(t, 4, 3322)]
                  : ['banana', 9 + 12 * hash(t, 5, 3322)];
        if (b.young && k > 0.7 && b.mum.mode !== 'ashore') this.say?.('sealpup', b);
      }
      b.did = (b.did ?? 0) + dt;
      const seen = d < w.looks,
        does = seen && !(b.young && b.seed < 0.3) ? 'watch' : b.pup && b.pup.does === 'suck' ? 'nurse' : b.young && b.mum.mode === 'ashore' && b.does === 'side' ? 'suck' : b.does; // prettier-ignore
      if (b.young) b.does = does === 'suck' ? 'side' : b.does;
      b.now = does;
      const { side = 1, did } = b,
        over = does === 'nurse' ? this.#towards(b, b.pup) : side, // lying on one side, its head sinks to the ground
        breath = 0.05 * sin(this.time * 1.1 + 9 * b.seed);
      // front of the back, its end, to the side behind and in front; over on its side; one flipper and the other
      if (does === 'watch') (bend(1.75, 0.15, 0, 0), ease('roll', 0), ease('look', watch(threat), 2.5), (b.paddle = -0.35), (b.splay = 0.75)); // prettier-ignore
      else if (does === 'look') (bend(1.5, 0.1, 0, 0), ease('roll', 0), ease('look', 0.9 * sin(did * 0.8) * side, 2), (b.paddle = -0.4), (b.splay = 0.75)); // prettier-ignore
      else if (does === 'banana') (bend(1.35, 1.25 + breath, 0, 0), ease('roll', 0.35 * side), ease('look', 0.2 * side), (b.paddle = -1), (b.splay = 0.55)); // prettier-ignore
      else if (does === 'side' || does === 'nurse') (bend(0.05, 0.12, -0.12 * over, -0.5 * over), ease('roll', 1.15 * over, 1.5), ease('look', 0), (b.paddle = -0.9), (b.splay = 0.3)); // prettier-ignore
      else if (does === 'scratch') (bend(0.35, 0.2, 0, -0.5 * side), ease('roll', -0.75 * side, 2), ease('look', 0.5 * side), (b.paddle = side > 0 ? [-0.5 + 0.28 * sin(did * 17), -0.9] : [-0.9, -0.5 + 0.28 * sin(did * 17)]), (b.splay = 0.35)); // prettier-ignore
      else (bend(-0.32 + breath, 0, 0, 0), ease('roll', 0.18 * (b.seed - 0.5)), ease('look', 0.5 * (b.seed - 0.5)), (b.paddle = -0.95), (b.splay = 0.6)); // prettier-ignore
      if (does === 'suck') {
        // its nose to her belly
        const m = b.mum,
          a = atan2(b.x - m.x, b.z - m.z);
        turn(a, 0.8);
      } else if (b.young && b.mum.mode === 'ashore' && far(b, b.mum) > 1.6) {
        turn(atan2(b.x - b.mum.x, b.z - b.mum.z), 0.9);
        this.#crawl(b, dt, 0.35, ease, bend);
      }
    } else {
      // on its way: down to where the sea carries it, or up to its place
      const up = b.mode === 'up',
        to = up ? atan2(b.x - b.spot.x, b.z - b.spot.z) : g.yaw;
      ease('look', 0);
      ease('roll', 0);
      turn(to, 1.5);
      const off = abs(wrap(to - b.yaw)),
        fast = up ? 0.62 : b.scared > 0 || g.calm < 8 ? 1.65 : 0.8;
      this.#crawl(b, dt, off > 0.9 ? 0.15 : fast * b.size ** 0.5, ease, bend);
      if (up && (d < w.goes || (g.calm < 6 && !b.pup))) b.mode = 'down';
      else if (up && far(b, b.spot) < 0.5)
        Object.assign(b, { mode: 'ashore', wait: 5 + 9 * b.seed, does: 'look', did: 0, scared: 0, side: 1 }); // prettier-ignore
      else if (!up && ground < level - 0.35) {
        this.say?.('splash', b);
        this.#dive(g, b);
        b.goal = this.#swims(g, b);
      }
      b.wait = max(b.wait, 1);
      if (up && b.mode === 'ashore') b.face = b.yaw;
    }
    this.#lies(b, dt, level);
  }
  // Which side of it somebody is on: 1, its right.
  #towards(b, o) {
    return (o.x - b.x) * cos(b.yaw) - (o.z - b.z) * sin(b.yaw) > 0 ? -1 : 1;
  }
  // A seal does not walk. A bend runs forward along its back, it falls on its chest, and its hind end is dragged after (Garrett and Fish 2014): 2.2 times a second.
  #crawl(b, dt, v, ease, bend) {
    const beat = (b.beat += dt * 6.28 * (0.9 + 0.8 * min(1.7, v))),
      k = min(1, v / 0.7);
    ease('v', v * (1 + 0.75 * sin(beat)), 14);
    bend(0.55 + 0.75 * k * sin(beat + 0.9), -0.55 * k * max(0, sin(beat - 0.8)), 0, 0);
    b.paddle = -0.55 + 0.6 * k * sin(beat + 2.2);
    b.splay = 0.7;
    b.x -= sin(b.yaw) * b.v * dt;
    b.z -= cos(b.yaw) * b.v * dt;
    for (const q of this.groups.get(b.of)?.blocks ?? []) {
      const d = far(b, q);
      if (d > q.r || d < 0.01) continue;
      // past it on the side it is on already
      const k = min(1, dt * 5) * (q.r - d);
      b.x += ((b.x - q.x) / d) * k + cos(b.yaw) * k * 0.4 * (b.seed > 0.5 ? 1 : -1);
      b.z += ((b.z - q.z) / d) * k - sin(b.yaw) * k * 0.4 * (b.seed > 0.5 ? 1 : -1);
    }
    b.hump = 0.075 * k * max(0, sin(beat - 0.4));
  }
  // On the ground as it is under the whole of its length, and in the wash as high as it floats.
  #lies(b, dt, level) {
    const { land } = this,
      e = 0.6 * b.size,
      [sx, sz] = [sin(b.yaw) * e, cos(b.yaw) * e],
      fore = land.h(b.x - sx, b.z - sz),
      aft = land.h(b.x + sx, b.z + sz),
      y = max((fore + aft) / 2, land.h(b.x, b.z), level - 0.33 * b.size) + (b.hump ?? 0) - 0.02,
      k = b.y ? 1 - exp(-dt * 12) : 1;
    b.hump = 0;
    b.y += (y - b.y) * k;
    b.pitch = (b.pitch ?? 0) + (atan2(fore - aft, 2 * e) - (b.pitch ?? 0)) * (1 - exp(-dt * 8));
    if (land.h(b.x, b.z) < level) b.wet = 1;
  }
  // In the water: under it most of the time, going somewhere with its hind end from side to side; then upright with its head out, to breathe and to look.
  #sea(g, b, dt, { level, threat, ease, bend, turn }) {
    const { land } = this;
    b.wet = 1;
    b.air -= dt;
    const ground = land.h(b.x, b.z),
      water = level - ground;
    if (b.up) {
      const you = threat && far(threat, b) < 140;
      ease('v', 0, 2);
      bend(0.3, 0, 0, 0);
      ease('pitch', 1.32, 2.2);
      b.nod = 1.32 - 0.1 * sin(this.time * 0.7 + b.seed * 9);
      if (you) turn(atan2(b.x - threat.x, b.z - threat.z), 1.1);
      ease('look', you ? 0 : 0.7 * sin(this.time * 0.35 + 7 * b.seed), 2);
      b.paddle = -0.3 + 0.2 * sin(this.time * 1.6);
      b.splay = 0.9;
      // only the head is out of it, or nothing of it for a while when it has gone to sleep there
      ease('deep', -0.02 + 0.045 * sin(this.time * 1.3 + 9 * b.seed), 1.6);
      b.y += (max(level - 0.6 * b.size - b.deep, ground + 0.02) - b.y) * (1 - exp(-dt * 3));
      if (b.air < 0)
        Object.assign(b, { up: false, air: 14 + 34 * hash(floor(this.time), b.i, 3331), goal: null });
      return;
    }
    const dry = this.#dry(g, b, level) && g.calm > (b.pup ? 14 : 45) + 40 * b.seed;
    if (dry && b.air < 8 && !b.lands) {
      // to where the ground comes up before its place
      const s = down(land, b.spot, g.yaw, level);
      if (s !== null) b.lands = { x: b.spot.x - sin(g.yaw) * (s + 1), z: b.spot.z - cos(g.yaw) * (s + 1) };
    } else if (!dry) b.lands = null;
    const to = b.lands ?? (b.goal ??= this.#swims(g, b)),
      d = far(b, to);
    turn(atan2(b.x - to.x, b.z - to.z), 1.4);
    ease('v', d < 3 && !b.lands ? 0.4 : b.lands ? 1.3 : 1.9, 1.2);
    b.beat += dt * (3 + 3 * b.v);
    const sway = 0.5 * sin(b.beat);
    bend(0, 0, sway, -0.12 * sway);
    b.tail = 0.5 * sin(b.beat - 0.9);
    b.paddle = -1.35;
    b.splay = 0.18;
    b.nod = undefined;
    ease('look', 0);
    ease('roll', 0);
    b.x -= sin(b.yaw) * b.v * dt;
    b.z -= cos(b.yaw) * b.v * dt;
    // as deep as there is room for, and up again in good time
    const deep = b.lands ? min(0.42, water - 0.1) : min(3.2, water - 0.45) * smooth(0, 5, b.air);
    ease('deep', max(0.3, deep), 0.8);
    const y = max(level - b.deep, ground + 0.02) - 0.24 * b.size;
    ease('pitch', max(-0.5, min(0.5, (y - (b.was ?? y)) / max(0.01, b.v * dt))), 2);
    b.was = y;
    b.y += (y - b.y) * (1 - exp(-dt * 3));
    if (b.lands && (water < 0.45 || d < 0.6))
      Object.assign(b, { mode: 'up', lands: null, goal: null, was: undefined });
    else if (b.air < 0 && !b.lands) {
      if (water > 1.25)
        Object.assign(b, { up: true, air: 12 + 30 * hash(b.i, floor(this.time), 3330), was: undefined });
      else b.goal = this.#swims(g, b);
    } else if (d < 2 && !b.lands) b.goal = this.#swims(g, b);
  }
}
