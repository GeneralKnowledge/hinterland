// Wild goats that live on ledges: early and late they graze a meadow not far from a cliff, at noon and at night they lie on the rock, each on a ledge of its
// own. Mothers and kids keep together, the old males apart until the rut at the start of winter; now and then two of them rear up and bring their horns
// together. They watch what is below them. Whoever comes from there is whistled at from far off, and they go up the rock by leaps, where nobody follows; from above
// one gets twice as near.
//   const c = new Ibex(stage, uniforms, { h(x, z), date(), year, herds(x, z, r) }, { say(what, b) });
//   herds gives { id, x, z, males, n, ledges: [{ x, y, z, yaw: looking out }], meadows: [{ x, z }] }; every frame c.update(dt, who, speed).
// hunt, marks(), struck(), dead, gone(id) and onDead(b) as in drinkers.js. One that is killed on a steep place comes down it.
import { within } from './paces.js';
import { Bodies } from './bodies.js';
import { habit, busy, drop, CLOSE, SOAKS } from './atease.js';
import { hash } from './random.js';

const { hypot, sin, cos, atan2, abs, min, max, floor, exp, sqrt } = Math,
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  COATS = {
    ibex: [[0x5f5040, 0xa8967c, 0x4b4034, 0x2e2620, 0x3a2f27]],
    nanny: [[0x7d6a52, 0xb9a88c, 0x51463a, 0x43372c, 0x5f4c3a]],
  },
  WALK = 0.9,
  RUN = 8.5,
  SEEN = 460,
  STEEP = 0.75; // from here on they go by leaps
// What they are at, by the part of the day that has gone since sunrise.
export const at = part => (part > 0.035 && part < 0.21) || (part > 0.4 && part < 0.6) ? 'graze' : part < 0.7 ? 'lie' : 'sleep'; // prettier-ignore
// How far off they notice somebody who moves that fast, `over` metres higher than they are.
export const wary = (speed, over) => (speed > 5 ? 75 : speed > 0.4 ? 42 : 14) * (over > 3 ? 0.45 : 1);

export class Ibex {
  constructor(stage, uniforms, land, { say, bodies } = {}) {
    Object.assign(this, { land, say, herds: new Map(), shown: [], dead: [], hunt: false, wait: 0, time: 0 });
    this.bodies = bodies ?? new Bodies(stage, uniforms, COATS, { h: land.h, many: 30 });
  }
  hide() {
    if (!this.shown.length && !this.herds.size) return;
    this.herds.clear();
    this.shown = [];
    this.bodies.draw([]);
  }
  // Where in the year: the rut is the first two thirds of winter; kids come late in spring and are as good as grown by winter.
  get rut() {
    const d = (this.land.date() % this.land.year) / this.land.year;
    return d > 0.75 && d < 0.92;
  }
  get kids() {
    const d = (this.land.date() % this.land.year) / this.land.year;
    return d > 0.17 && d < 0.75 ? 0.4 + (0.32 * (d - 0.17)) / 0.58 : 0;
  }
  #herd(p) {
    let k = 0;
    for (const c of p.id) k = (k * 31 + c.charCodeAt(0)) % 9973;
    const left = max(0, p.n - (this.gone?.(p.id) ?? 0)),
      list = [],
      add = (kind, size, more) => list.push({ kind, of: p.id, i: list.length, seed: hash(k, list.length, 2801), size: size * (0.95 + 0.1 * hash(k, list.length, 2802)), yaw: 0, v: 0, low: 0, lie: 0, step: list.length * 2, bank: 0, tip: 0, hop: 0, ...more }); // prettier-ignore
    if (p.males) for (let i = 0; i < left; i++) add('ibex', i ? 1.12 : 1.24);
    else {
      if (this.rut && left) for (let i = 0; i < 2; i++) add('ibex', 1.2 - 0.05 * i);
      for (let i = 0; i < left; i++) add('nanny', 1);
      if (this.kids)
        for (const m of list.filter(b => b.kind === 'nanny' && b.seed < 0.6))
          add('nanny', this.kids, { by: m, kid: true });
    }
    return { p, k, list, shy: 0, meadow: null };
  }
  // Where each belongs now: [x, z, yaw, head down, lying].
  #post(h, b, what, day) {
    const { p, k } = h;
    if (b.by) {
      const [x, z, yaw, , lie] = this.#post(h, b.by, what, day),
        a = what === 'graze' ? this.time * 0.13 + b.seed * 6 : yaw + 1.6;
      return [x + sin(a) * 0.95, z + cos(a) * 0.95, yaw + 0.4, what === 'graze' && b.seed > 0.3 ? 1 : 0, lie];
    }
    if (what === 'graze') {
      const m = p.meadows[floor(hash(k, floor(day * 2), 2803) * p.meadows.length)],
        t = floor(this.time / 25 + b.seed), // a few steps on every now and then
        a = b.i * 2.4 + 0.5 * hash(b.i, t, 2804),
        d = 2 + 3.1 * sqrt(b.i) + 1.5 * hash(t, b.i, 2805);
      return [m.x + sin(a) * d, m.z + cos(a) * d, 6.28 * hash(b.i, t, 2806), b.i === 0 && t % 3 === 0 ? 0 : 1, 0]; // prettier-ignore
    }
    const l = p.ledges[b.i % p.ledges.length],
      o = floor(b.i / p.ledges.length) * 1.3;
    return [l.x + cos(l.yaw) * o, l.z - sin(l.yaw) * o, l.yaw, 0, what === 'sleep' || b.i % 4 ? 1 : 0];
  }
  // Which meadow it is this half of the day.
  #meadow({ p, k, list }, now) {
    const m = p.meadows[floor(hash(k, floor(now) * 2, 2803) * p.meadows.length)];
    return { x: m.x, z: m.z, r: 5 + 2.6 * sqrt(list.length) };
  }
  // The rock they make for: high over whoever comes, and not past them.
  #refuge(h, who) {
    const a = h.list[0],
      to = l => {
        const d = hypot(l.x - a.x, l.z - a.z) || 1,
          w = hypot(who.x - a.x, who.z - a.z) || 1,
          past = ((l.x - a.x) * (who.x - a.x) + (l.z - a.z) * (who.z - a.z)) / d / w;
        return (
          0.6 * min(60, l.y - who.y) +
          min(90, hypot(l.x - who.x, l.z - who.z)) -
          0.35 * d -
          (past > 0.3 ? 70 * past : 0)
        );
      };
    return h.p.ledges
      .map(l => [to(l), l])
      .sort((a, b) => b[0] - a[0])
      .map(e => e[1]);
  }
  #start(h, who) {
    if (h.shy <= 0) {
      this.say?.('whistle', h.list[0]);
      this.onStart?.(h);
    }
    h.shy = 50;
    h.refuge = this.#refuge(h, who);
  }
  // Two males on the meadow: up on their hind legs, and down with their heads together. [x, z, yaw, tip] or null.
  #spar(h, b, what) {
    if (what !== 'graze' || b.kind !== 'ibex' || b.i > 1 || h.list[1]?.kind !== 'ibex' || h.shy > 0)
      return null;
    const n = floor(this.time / 40);
    if (hash(h.k, n, 2807) > (this.rut ? 0.75 : 0.25)) return null;
    const [x, z] = this.#post(h, h.list[0], 'graze', floor(this.land.date())),
      u = (this.time / 5) % 1,
      up = u < 0.35 ? 0 : u < 0.55 ? (u - 0.35) / 0.2 : u < 0.66 ? 1 : max(0, 1 - (u - 0.66) / 0.06),
      gap = 1.45 - 0.55 * (u > 0.62 && u < 0.85 ? min(1, (u - 0.62) / 0.08) : 0),
      s = b.i ? 1 : -1;
    if (!b.i && u > 0.7 && h.clash !== floor(this.time / 5)) {
      h.clash = floor(this.time / 5);
      if (abs(b.x - x) + abs(b.z - z) < 2.5) this.say?.('clash', b);
    }
    return [x + s * gap * 0.75, z, s * 1.5708, up * 0.85, u > 0.66 && u < 0.9 ? 0.55 : 0.1];
  }
  update(dt, who, speed) {
    dt = min(dt, 0.1);
    this.time += dt;
    const { land } = this,
      now = land.date(),
      part = now % 1,
      hour = at(part),
      what = hour === 'graze' && (land.rain?.() ?? 0) > SOAKS ? 'lie' : hour, // goats hate to get wet: up to the rocks
      k = r => 1 - exp(-dt * r);
    if ((this.wait -= dt) < 0) {
      this.wait = 1.5;
      const l = land.herds(who.x, who.z, SEEN),
        keep = new Set(l.map(p => p.id));
      for (const id of this.herds.keys()) if (!keep.has(id)) this.herds.delete(id);
      for (const p of l) if (!this.herds.has(p.id)) this.herds.set(p.id, this.#herd(p));
    }
    const out = [];
    for (const h of this.herds.values()) {
      if (h.now === undefined || abs(now - h.now) > 0.01) {
        h.shy = 0;
        for (const b of h.list) {
          [b.x, b.z, b.yaw, b.low, b.lie] = this.#post(h, b, what, floor(now));
          b.y = land.h(b.x, b.z);
          b.v = 0;
        }
      }
      h.now = now;
      if (!h.list.length) continue;
      h.shy = max(0, h.shy - dt);
      let near = 1e9,
        one = null;
      for (const b of h.list) {
        const d = hypot(b.x - who.x, b.z - who.z);
        if (d < near) [near, one] = [d, b];
      }
      h.near = near;
      if (near < wary(speed, who.y - one.y) * (what === 'sleep' ? 0.6 : 1) && h.shy < 35) this.#start(h, who);
      for (const b of h.list) {
        const spar = this.#spar(h, b, what);
        let [x, z, yaw, low, lie] = spar ? [...spar.slice(0, 3), spar[4], 0] : this.#post(h, b, what, floor(now)), // prettier-ignore
          pace = WALK;
        if (h.shy > 0) {
          const j = b.by ? b.by.i : b.i,
            l = h.refuge[j % min(h.refuge.length, 6)],
            o = floor(j / 6) * 1.4 + (b.by ? 0.8 : 0);
          x = l.x + cos(l.yaw) * o;
          z = l.z - sin(l.yaw) * o;
          yaw = atan2(b.x - who.x, b.z - who.z); // from up there they look back
          low = lie = 0;
          pace = RUN * (0.85 + 0.25 * b.seed);
        }
        const d = hypot(x - b.x, z - b.z),
          free = !spar && !h.shy,
          m = what === 'graze' && free ? this.#meadow(h, now) : null;
        let v = 0,
          to = yaw,
          climb = 0,
          how = null;
        if (h.shy > 0) drop(b);
        else if (spar) busy(b, 'spar', dt);
        // on the meadow, or on its ledge: there it does as it likes. On a ledge it does not walk about.
        const there = m ? hypot(b.x - m.x, b.z - m.z) < m.r + (b.home ? 9 : 0) : free && d < 0.8;
        b.home = there;
        if (there) {
          how = habit(b, dt, {
            way: 'goat',
            mood: b.kid && m ? 'young' : m ? 'graze' : what === 'sleep' || b.i % 4 ? 'rest' : 'graze',
            mates: h.list,
            mum: b.kid && m && this.kids < 0.68 ? b.by : null, // until autumn
            tall: 0.46,
            walk: 0.7,
            home: b.by && m ? { x: b.by.x, z: b.by.z, r: 3 } : m,
          });
          ({ low, lie } = how);
          if (m) {
            ({ v, yaw: to } = how);
            const o = h.list.find(o => o !== b && hypot(o.x - b.x, o.z - b.z) < 0.9);
            if (o && !lie && !CLOSE.has(b.doing)) [v, to] = [max(v, 0.5), atan2(o.x - b.x, o.z - b.z)];
          } else {
            if (low > 0.6 && !lie) low = 0.3; // there is nothing to eat up here
            if (b.doing === 'walk' || b.doing === 'play') b.did = 1e9;
          }
        } else if (d > (b.v > 0.1 ? 0.35 : 1.1) || (spar && d > 0.12)) {
          if ((b.think = (b.think ?? 0) - dt) < 0) {
            // round the worst of a face, not straight up it
            b.think = 0.3;
            const w = atan2(b.x - x, b.z - z);
            let best = 1e9;
            for (const o of d < 4 ? [0] : [0, 0.5, -0.5, 1, -1]) {
              const g = (land.h(b.x - sin(w + o) * 2.5, b.z - cos(w + o) * 2.5) - land.h(b.x, b.z)) / 2.5,
                c = abs(o) * 0.8 + max(0, abs(g) - 0.9) + (b.turn === o ? 0 : 0.1);
              if (c < best) [best, b.turn, b.grade] = [c, o, g];
            }
          }
          to = atan2(b.x - x, b.z - z) + (d < 4 ? 0 : (b.turn ?? 0));
          v = d < 2 && pace > 3 ? 2.5 : min(pace, d * 2 + 0.15);
          climb = abs(b.grade ?? 0);
          low = lie = 0;
          v /= sqrt(1 + climb * climb);
          if (d > 9 && pace < 3) v *= 1.7;
        }
        const off = wrap(to - b.yaw);
        b.yaw += off * k(v > 2 ? 7 : 3);
        b.lie += (lie - b.lie) * k(1.5);
        b.look = (b.look ?? 0) + ((how?.look ?? 0) - (b.look ?? 0)) * k(5);
        b.bank = how?.bank ?? 0;
        b.low += (low - b.low) * k(low < b.low ? 5 : 2);
        b.tip += ((spar && b.v < 0.6 ? spar[3] : 0) - b.tip) * k(9);
        b.v = within(b, b.v + ((b.lie > 0.3 || abs(off) > 1.2 ? 0 : v) - b.v) * k(v > b.v ? 5 : 6), dt);
        // a leap, and a moment to gather for the next
        let go = b.v,
          hop = 0;
        if (climb > STEEP && b.v > 0.1) {
          b.leap = ((b.leap ?? b.seed) + dt * (pace > 3 ? 2.1 : 0.9)) % 1;
          const u = b.leap / 0.55;
          go = u < 1 ? b.v / 0.55 : 0;
          hop = u < 1 ? 0.4 * b.size * 4 * u * (1 - u) : 0;
        } else hop = how?.hop ?? 0; // kids at play
        b.hop = hop;
        b.x -= sin(b.yaw) * go * dt;
        b.z -= cos(b.yaw) * go * dt;
        b.y += (land.h(b.x, b.z) - b.y) * k(16);
        b.step += dt * (b.v < 2.5 ? b.v * 5.4 : 10 + b.v * 0.4);
        out.push(b);
      }
    }
    this.shown = out;
    for (const b of this.dead) this.#fall(b, dt);
    this.dead = this.dead.filter(b => b.gone < 900 && hypot(b.x - who.x, b.z - who.z) < SEEN * 1.5);
    this.bodies.draw(this.dead.length ? [...this.dead, ...out] : out);
  }
  // Dead ones slide and roll until the ground holds them.
  #fall(b, dt) {
    const { h } = this.land;
    b.fall = min(1, b.fall + dt * 1.6);
    b.gone += dt;
    b.low += (0.3 - b.low) * (1 - exp(-dt * 3));
    b.tip = b.hop = 0;
    if (!b.still) {
      const gx = (h(b.x + 0.7, b.z) - h(b.x - 0.7, b.z)) / 1.4,
        gz = (h(b.x, b.z + 0.7) - h(b.x, b.z - 0.7)) / 1.4,
        g = hypot(gx, gz);
      b.slip = max(0, min(9, (b.slip ?? 0) + dt * (g > 0.8 && !(b.went > 30) ? 6 * (g - 0.6) : -5)));
      if (b.slip > 0 && g > 0.01) {
        const v = b.slip / sqrt(1 + g * g);
        b.x -= (gx / g) * v * dt;
        b.z -= (gz / g) * v * dt;
        b.went = (b.went ?? 0) + v * dt;
        b.yaw += dt * b.slip * 0.35;
      } else if (b.fall >= 1) b.still = true;
      b.y += (h(b.x, b.z) - b.y) * (1 - exp(-dt * 16));
    }
  }
  // ---- hunting them, as in beasts.js
  marks(st, r) {
    if (!this.hunt) return [];
    return this.shown
      .filter(b => hypot(b.x - st.x, b.z - st.z) < r)
      .map(b => ({ of: this, id: b, x: b.x, y: b.y, z: b.z, high: 0.65 * b.size, foe: false, prey: true }));
  }
  struck(st, yaw, far, hurt, mark) {
    if (!this.hunt) return null;
    let who = null,
      best = far + 0.5;
    for (const b of this.shown) {
      if (b.fall || (mark && mark.id !== b)) continue;
      const dx = b.x - st.x,
        dz = b.z - st.z,
        d = hypot(dx, dz);
      if (d < best && (mark || abs(wrap(atan2(-dx, -dz) - yaw)) < 0.95 || d < 1)) [best, who] = [d, b];
    }
    if (!who) return null;
    const h = this.herds.get(who.of);
    who.hp = (who.hp ?? (who.kind === 'ibex' ? 0.6 : who.kid ? 0.2 : 0.4)) - hurt;
    if (h) this.#start(h, st);
    if (who.hp > 0) return who;
    if (h) {
      h.list.splice(h.list.indexOf(who), 1);
      for (const b of h.list) if (b.by === who) b.by = null;
      h.list.forEach((b, i) => (b.i = i));
    }
    Object.assign(who, { fall: 0.01, gone: 0, v: 0, lie: 0, hop: 0, tip: 0, meat: who.kid ? 1 : who.kind === 'ibex' ? 6 : 4 }); // prettier-ignore
    this.dead.push(who);
    if (!who.kid) this.onDead?.(who);
    return who;
  }
}
export { COATS };
