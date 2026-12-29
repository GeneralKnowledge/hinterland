// A herd that lives out in dry country and walks down to water twice a day: in single file, one of them standing guard while the others drink.
// (Real ones could live on the water in their food; that they come every day is so that somebody can wait for them.)
// Whoever comes too near sends them off in great leaps, and it takes them a while to dare again.
//   const d = new Drinkers(stage, uniforms, { h(x, z), dark() }); d.pools = [{ id, x, z, r, out(angle): how far the water reaches that way }];
// A pool may also say `rest`: [x, z], where they live; `trees`: [{ x, z, s }], the nearest first, which they eat from, up on their hind legs where they
// have to, and lie under at noon; and `kite`: an old trap (hinterland/js/steppe.js says of what shape) that takes them along its walls, once they run into it,
// to a ring that they don't find the way out of while anybody stands before it.
// hunt: true makes them something to hunt, with marks(), struck() and dead as in beasts.js. gone(id): how many of that herd are missing for now; onDead(b).
//   every frame d.update(dt, who, speed, hour), hour 0..1 from sunrise.
import { within } from './paces.js';
import { Bodies } from './bodies.js';
import { habit, busy, drop, CLOSE } from './atease.js';
import { hash, smooth } from './random.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  COATS = { gazelle: [[0xb0804c, 0xe6dac4, 0x2b221b, 0x33261b, 0x80542f]] },
  WALK = 1.05,
  RUN = 12.5,
  SEEN = 330;
// Early, before it is hot, and again late in the afternoon.
export const thirsty = hour => (hour > 0.015 && hour < 0.115) || (hour > 0.37 && hour < 0.475);
export class Drinkers {
  constructor(stage, uniforms, land, bodies) {
    this.land = land;
    this.pools = [];
    this.herds = new Map();
    this.bodies = bodies ?? new Bodies(stage, uniforms, COATS, { h: land.h, many: 20 });
    this.shown = [];
    this.dead = [];
    this.hunt = false;
  }
  #herd(p) {
    let k = 0;
    for (const c of p.id) k = (k * 31 + c.charCodeAt(0)) % 9973;
    const n = 5 + Math.floor(5 * hash(k, 1, 1701)),
      a = p.rest ? Math.atan2(p.rest[0] - p.x, p.rest[1] - p.z) : hash(k, 2, 1701) * 6.283,
      far = p.r + 75 + 30 * hash(k, 3, 1701);
    return {
      p,
      a,
      rest: p.rest ?? [p.x + Math.sin(a) * far, p.z + Math.cos(a) * far],
      shy: 0,
      list: Array.from({ length: Math.max(0, n - (this.gone?.(p.id) ?? 0)) }, (_, i) => ({
        kind: 'gazelle',
        of: p.id,
        i,
        seed: hash(k, i, 1702),
        size: i && hash(k, i, 1703) < 0.25 ? 0.62 : 0.92 + 0.16 * hash(k, i, 1704), // some are this year's
        yaw: a,
        v: 0,
        low: 0,
        step: i * 2,
        bank: 0,
        wait: 5 * hash(k, i, 1705),
      })),
    };
  }
  // Where each of them belongs now, and which way it looks there: [x, z, yaw, head down 0..1, lying 0..1]
  #post(h, b, hour) {
    const { p, a, rest } = h,
      n = h.list.length;
    if (thirsty(hour)) {
      if (!b.i) {
        const d = p.out(a) + 9;
        return [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, a + 3.14159 + 1.3 * Math.sin(hour * 260), 0, 0];
      }
      const e = a + ((b.i - n / 2) * 2.1) / p.out(a),
        d = p.out(e) + 0.75;
      return [
        p.x + Math.sin(e) * d,
        p.z + Math.cos(e) * d,
        e,
        Math.sin(hour * 900 + b.seed * 20) > -0.75 ? 1 : 0,
        0,
      ];
    }
    if (p.trees?.length && hour > 0.1 && hour < 0.56) {
      // Morning at one tree, noon under another, the evening at a third.
      const noon = hour > 0.2 && hour < 0.35,
        t = p.trees[(noon ? 1 : hour < 0.3 ? 0 : 2) % p.trees.length],
        e = b.i * 2.4 + t.x,
        d = noon ? 0.9 + 0.75 * Math.sqrt(b.i) : b.i % 3 ? 2.6 + 0.8 * Math.sqrt(b.i) : 1.5 * t.s,
        up = !noon && b.i % 3 === 0 && Math.sin(hour * 620 + b.seed * 30) > -0.2; // what hangs lowest has been eaten long ago
      return [t.x + Math.sin(e) * d, t.z + Math.cos(e) * d, noon ? b.seed * 6.283 : e, noon || b.i % 3 === 0 ? 0 : 1, noon && b.i % 4 ? 1 : 0, up ? 1 : 0]; // prettier-ignore
    }
    const q = b.i * 2.4 + h.a,
      d = 2.2 + 2.6 * Math.sqrt(b.i + (b.go ?? 0)),
      noon = smooth(0.15, 0.2, hour) * smooth(0.36, 0.31, hour) + (hour > 0.55 ? 1 : 0);
    return [rest[0] + Math.sin(q) * d, rest[1] + Math.cos(q) * d, b.seed * 6.283, noon || b.seed < 0.25 ? 0 : 1, noon && b.i % 4 ? 1 : 0]; // prettier-ignore
  }
  // Between drinks: where they go about their own things, and what those mostly are. { x, z, r, mood }
  #zone(h, b, hour) {
    const { p, rest } = h;
    if (thirsty(hour)) return null;
    const lie = b.i % 4 ? 'rest' : 'graze'; // one or two are up while the others lie
    if (p.trees?.length && hour > 0.1 && hour < 0.56) {
      const noon = hour > 0.2 && hour < 0.35,
        t = p.trees[(noon ? 1 : hour < 0.3 ? 0 : 2) % p.trees.length];
      return { x: t.x, z: t.z, r: noon ? 4 : 8, mood: noon ? lie : b.i % 3 ? 'graze' : 'browse' };
    }
    const noon = (hour > 0.17 && hour < 0.34) || hour > 0.56;
    return { x: rest[0], z: rest[1], r: 5 + 2.4 * Math.sqrt(h.list.length), mood: noon ? lie : 'graze' };
  }
  update(dt, who, speed, hour) {
    dt = Math.min(dt, 0.1);
    const { herds, land } = this,
      keep = new Set(this.pools.map(p => p.id));
    for (const id of herds.keys()) if (!keep.has(id)) herds.delete(id);
    const out = [];
    for (const p of this.pools) {
      let h = herds.get(p.id);
      const fresh = !h || Math.abs(hour - h.hour) > 0.01; // new here, or the clock has been moved
      if (!h) herds.set(p.id, (h = this.#herd(p)));
      h.hour = hour;
      if (fresh) {
        h.shy = 0;
        for (const b of h.list) {
          [b.x, b.z, b.yaw, b.low, b.lie] = this.#post(h, b, hour);
          b.y = land.h(b.x, b.z);
          b.v = 0;
        }
      }
      let near = 1e9;
      for (const b of h.list) near = Math.min(near, Math.hypot(b.x - who.x, b.z - who.z));
      h.near = near;
      if (near > SEEN) continue;
      if (h.shy > 0) h.shy -= dt;
      if (near < (speed > 3 ? 50 : speed > 0.4 ? 27 : 9) && h.shy < 60) {
        if (h.shy <= 0) this.onStart?.(h);
        h.shy = 75;
        h.way = Math.atan2(who.x - h.list[0].x, who.z - h.list[0].z);
      }
      const wary = near < 45 && h.shy <= 0;
      for (const b of h.list) {
        let [x, z, yaw, low, lie, up = 0] = this.#post(h, b, hour),
          v = 0,
          to = yaw;
        const t = p.kite && this.#kite(p.kite, b, who),
          zone = h.shy > 0 ? null : this.#zone(h, b, hour);
        let how = null;
        if (t?.held) {
          // round and round along the stones
          v = t.near ? 6.5 * (0.8 + 0.3 * b.seed) : 1.2;
          to = t.round;
          low = lie = up = 0;
        } else if (h.shy > 55 || (h.shy > 0 && near < 60)) {
          v = RUN * (0.85 + 0.25 * b.seed);
          to = h.way + (b.seed - 0.5) * 0.5;
          low = lie = up = 0;
          if (t?.in && Math.cos(to - t.down) > 0.1) to = t.down;
          // round the water, not through it
          const dx = p.x - b.x,
            dz = p.z - b.z;
          if (Math.hypot(dx, dz) < p.r + 12) {
            const e = wrap(Math.atan2(-dx, -dz) - to);
            if (Math.abs(e) < 1.4) to -= Math.sign(e || 1) * (1.5 - Math.abs(e));
          }
        } else if (h.shy > 0) {
          // some way off they stop, and look back
          to = Math.atan2(b.x - who.x, b.z - who.z);
          low = lie = up = 0;
        } else if (
          zone &&
          !up &&
          !(wary && b.lie < 0.5) &&
          Math.hypot(b.x - zone.x, b.z - zone.z) < zone.r + (b.home ? 9 : 1)
        ) {
          b.home = true; // it is there, and does as it likes
          how = habit(b, dt, {
            way: 'gazelle',
            mood: b.size < 0.7 && zone.mood === 'graze' ? 'young' : zone.mood,
            mates: h.list,
            mum: b.size < 0.7 ? h.list[b.i - 1] : null, // the one it was born after
            tall: 0.66,
            stoop: 0.55,
            walk: 0.8,
            home: zone,
          });
          ({ v, yaw: to, low, lie } = how);
          const o = h.list.find(o => o !== b && Math.hypot(o.x - b.x, o.z - b.z) < 1);
          if (o && !lie && !CLOSE.has(b.doing))
            [v, to] = [Math.max(v, 0.5), Math.atan2(o.x - b.x, o.z - b.z)];
        } else {
          b.home = false;
          // one behind the other as long as there is some way to go
          const lead = h.list[b.i - 1],
            d = Math.hypot(b.x - x, b.z - z);
          if (lead && d > 16 && Math.hypot(lead.x - x, lead.z - z) > 11) {
            x = lead.x + Math.sin(lead.yaw) * 1.9;
            z = lead.z + Math.cos(lead.yaw) * 1.9;
          }
          const e = Math.hypot(b.x - x, b.z - z);
          if (d > 0.9 && e > 0.5) {
            to = Math.atan2(b.x - x, b.z - z);
            v = WALK * (0.9 + 0.25 * Math.min(2, e / 3));
            low = 0.12;
            lie = up = 0;
            if (t?.out) to = t.out;
          } else if (d > 0.9) low = 0.1;
          if (v) busy(b, 'walk', dt);
          else if (up) busy(b, 'browse', dt);
          else if (thirsty(hour)) {
            // each drinks for as long as it likes, looks up, and drinks again
            b.sip = (b.sip ?? 3 * Math.random()) - dt;
            if (b.sip < 0) b.sip = (b.sips = !b.sips) ? 4 + 9 * Math.random() : 1.4 + 4 * Math.random() ** 2;
            if (b.i) low = b.sips ? 1 : 0;
            busy(b, low > 0.5 ? 'drink' : 'look', dt);
          }
          if (wary) {
            low = up = 0;
            if (!v && !lie) to = b.yaw + Math.max(-0.6, Math.min(0.6, wrap(Math.atan2(b.x - who.x, b.z - who.z) - b.yaw)));
          } // prettier-ignore
        }
        if (h.shy > 0) drop(b);
        const off = wrap(to - b.yaw),
          k = r => 1 - Math.exp(-dt * r);
        b.yaw += off * k(v > 3 ? 4 : 2);
        b.bank += ((v > 3 ? -off * 0.25 : 0) - b.bank) * k(4);
        if (how?.bank) b.bank = how.bank;
        b.look =
          (b.look ?? 0) +
          ((how?.look ?? (!v && !b.i && thirsty(hour) ? 0.9 * Math.sin(b.did ?? 0) : 0)) - (b.look ?? 0)) *
            k(5);
        b.lie += (lie - b.lie) * k(1.5);
        b.v = within(b, b.v + ((b.lie > 0.3 ? 0 : v) - b.v) * k(v > b.v ? 3 : 2.4), dt);
        const X = b.x,
          Z = b.z;
        b.x -= Math.sin(b.yaw) * b.v * dt;
        b.z -= Math.cos(b.yaw) * b.v * dt;
        if (p.kite) this.#stones(p.kite, b, X, Z);
        b.tip = (b.tip ?? 0) + ((up && b.v < 0.2 ? 0.95 : 0) - (b.tip ?? 0)) * k(2.2);
        b.y += (land.h(b.x, b.z) - b.y) * k(14);
        b.low += (low - b.low) * k(low < b.low ? 5 : 1.6);
        b.step += dt * (b.v < 3 ? b.v * 5.4 : 11 + b.v * 0.4);
        b.hop =
          b.v > 6 && h.shy > 71 ? 0.75 * Math.max(0, Math.sin(b.step * 0.5 + b.seed * 6)) : (how?.hop ?? 0); // stiff-legged leaps, to show they have seen you
        out.push(b);
      }
    }
    this.shown = out;
    for (const b of this.dead) {
      b.fall = Math.min(1, b.fall + dt * 1.6);
      b.gone += dt;
      b.y += (land.h(b.x, b.z) - b.y) * (1 - Math.exp(-dt * 14));
      b.low += (0.3 - b.low) * (1 - Math.exp(-dt * 3));
      b.tip = b.hop = 0;
    }
    this.dead = this.dead.filter(b => b.gone < 900 && Math.hypot(b.x - who.x, b.z - who.z) < SEEN * 1.5);
    this.bodies.draw(this.dead.length ? [...this.dead, ...out] : out);
  }
  // One that has died by itself lies there: an old one of that pool's herd, that nobody has hunted.
  lay(p, x, z) {
    const b = { kind: 'gazelle', of: p.id, i: -1, seed: hash(Math.round(x), Math.round(z), 1706), size: 1.04, x, y: this.land.h(x, z), z, yaw: 6.28 * hash(Math.round(z), Math.round(x), 1707), fall: 1, gone: 0, v: 0, low: 0.3, step: 0, bank: 0, lie: 0, hop: 0, tip: 0, meat: 3 }; // prettier-ignore
    this.dead.push(b);
    return b;
  }
  // ---- the old trap. u: how far out along its middle somebody is, w: how far to the side of that.
  #in(t, x, z) {
    const s = Math.sin(t.a),
      c = Math.cos(t.a),
      dx = x - t.x,
      dz = z - t.z;
    return [dx * s + dz * c, dx * c - dz * s];
  }
  // Where in it one of them is, and what that does: held in the ring, running down between the walls, or on its way out.
  #kite(t, b, who) {
    const [u, w] = this.#in(t, b.x, b.z);
    if (u < -t.r - 2 || u > t.r + t.long + 2) return null;
    const heading = (x, z) => Math.atan2(b.x - x, b.z - z),
      at = (u, w) => [
        t.x + Math.sin(t.a) * u + Math.cos(t.a) * w,
        t.z + Math.cos(t.a) * u - Math.sin(t.a) * w,
      ];
    if (Math.hypot(u, w) < t.r) {
      const [p, q] = this.#in(t, who.x, who.z),
        near = p > -t.r && p < t.r + 26 && Math.abs(q) < t.r + 8;
      if (!near) return { in: true, out: heading(...at(t.r + 3, 0)), down: 0 };
      const e = Math.atan2(w, u) + 0.7,
        r = t.r * (0.45 + 0.35 * b.seed);
      return {
        held: true,
        near: Math.hypot(b.x - who.x, b.z - who.z) < 9,
        round: heading(...at(Math.cos(e) * r, Math.sin(e) * r)),
      };
    }
    const f = (u - t.r) / t.long;
    if (f < 0 || Math.abs(w) > t.gap + (t.wide - t.gap) * f) return null;
    return { in: true, down: heading(...at(u > t.r + 3 ? t.r + 1 : 0, u > t.r + 3 ? w * 0.05 : 0)), out: heading(...at(t.r + t.long + 3, w * 2)) }; // prettier-ignore
  }
  // They don't leap the walls, though they could.
  #stones(t, b, X, Z) {
    const [u, w] = this.#in(t, b.x, b.z),
      [U, W] = this.#in(t, X, Z),
      put = (u, w) => {
        b.x = t.x + Math.sin(t.a) * u + Math.cos(t.a) * w;
        b.z = t.z + Math.cos(t.a) * u - Math.sin(t.a) * w;
      },
      half = u => t.gap + ((t.wide - t.gap) * (u - t.r)) / t.long;
    if (u > t.r - 0.4 && u < t.r + t.long && U > t.r - 0.4) {
      const g = half(Math.max(u, t.r)),
        was = Math.abs(W) < half(Math.max(U, t.r));
      if (was && Math.abs(w) > g - 0.5) put(u, Math.sign(w) * (g - 0.5));
      else if (!was && Math.abs(w) < g + 0.5) put(u, Math.sign(w) * (g + 0.5));
      return;
    }
    const d = Math.hypot(u, w),
      D = Math.hypot(U, W);
    if (Math.abs(w) < t.gap - 0.3 && u > 0) return; // through the gap
    if (D < t.r && d > t.r - 0.6) put((u / d) * (t.r - 0.6), (w / d) * (t.r - 0.6));
    else if (D >= t.r && d < t.r + 0.6) put((u / d) * (t.r + 0.6), (w / d) * (t.r + 0.6));
  }
  // ---- hunting them, as in beasts.js
  marks(st, r) {
    if (!this.hunt) return [];
    return this.shown
      .filter(b => Math.hypot(b.x - st.x, b.z - st.z) < r)
      .map(b => ({ of: this, id: b, x: b.x, y: b.y, z: b.z, high: 0.72 * b.size, foe: false, prey: true }));
  }
  struck(st, yaw, far, hurt, mark) {
    if (!this.hunt) return null;
    let who = null,
      best = far + 0.5;
    for (const b of this.shown) {
      if (b.fall || (mark && mark.id !== b)) continue;
      const dx = b.x - st.x,
        dz = b.z - st.z,
        d = Math.hypot(dx, dz);
      if (d < best && (mark || Math.abs(wrap(Math.atan2(-dx, -dz) - yaw)) < 0.95 || d < 1)) {
        best = d;
        who = b;
      }
    }
    if (!who) return null;
    const h = this.herds.get(who.of);
    if (h) {
      if (h.shy <= 0) this.onStart?.(h);
      h.shy = 75;
      h.way = Math.atan2(st.x - who.x, st.z - who.z);
    }
    who.hp = (who.hp ?? 0.35) - hurt;
    if (who.hp > 0) return who;
    h?.list.splice(h.list.indexOf(who), 1);
    Object.assign(who, { fall: 0.01, gone: 0, v: 0, lie: 0, hop: 0, tip: 0, meat: who.size < 0.8 ? 1 : 3 });
    this.dead.push(who);
    this.onDead?.(who);
    return who;
  }
}
export { COATS };
