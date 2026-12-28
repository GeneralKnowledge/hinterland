// A herd that lives out in dry country and walks down to water twice a day: in single file, one of them standing guard while the others drink.
// (Real ones could live on the water in their food; that they come every day is so that somebody can wait for them.)
// Whoever comes too near sends them off in great leaps, and it takes them a while to dare again.
//   const d = new Drinkers(stage, uniforms, { h(x, z), dark() }); d.pools = [{ id, x, z, r, out(angle): how far the water reaches that way }];
//   every frame d.update(dt, who, speed, hour), hour 0..1 from sunrise.
import { Bodies } from './bodies.js';
import { hash, smooth } from './random.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  COATS = { gazelle: [[0xb0804c, 0xe6dac4, 0x2b221b, 0x33261b, 0x80542f]] },
  WALK = 1.05,
  RUN = 12.5,
  SEEN = 330;
// Early, before it is hot, and again late in the afternoon.
export const thirsty = hour => (hour > 0.015 && hour < 0.115) || (hour > 0.37 && hour < 0.475);
export class Drinkers {
  constructor(stage, uniforms, land) {
    this.land = land;
    this.pools = [];
    this.herds = new Map();
    this.bodies = new Bodies(stage, uniforms, COATS, { h: land.h, many: 20 });
    this.shown = [];
  }
  #herd(p) {
    let k = 0;
    for (const c of p.id) k = (k * 31 + c.charCodeAt(0)) % 9973;
    const n = 5 + Math.floor(5 * hash(k, 1, 1701)),
      a = hash(k, 2, 1701) * 6.283,
      far = p.r + 75 + 30 * hash(k, 3, 1701);
    return {
      p,
      a,
      rest: [p.x + Math.sin(a) * far, p.z + Math.cos(a) * far],
      shy: 0,
      list: Array.from({ length: n }, (_, i) => ({
        kind: 'gazelle',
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
    const q = b.i * 2.4 + h.a,
      d = 2.2 + 2.6 * Math.sqrt(b.i + (b.go ?? 0)),
      noon = smooth(0.15, 0.2, hour) * smooth(0.36, 0.31, hour) + (hour > 0.55 ? 1 : 0);
    return [rest[0] + Math.sin(q) * d, rest[1] + Math.cos(q) * d, b.seed * 6.283, noon || b.seed < 0.25 ? 0 : 1, noon && b.i % 4 ? 1 : 0]; // prettier-ignore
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
        let [x, z, yaw, low, lie] = this.#post(h, b, hour),
          v = 0,
          to = yaw;
        if (h.shy > 55 || (h.shy > 0 && near < 60)) {
          v = RUN * (0.85 + 0.25 * b.seed);
          to = h.way + (b.seed - 0.5) * 0.5;
          low = lie = 0;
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
          low = lie = 0;
        } else {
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
            lie = 0;
          } else if (d > 0.9) low = 0.1;
          if (wary) {
            low = 0;
            if (!v && !lie) to = b.yaw + Math.max(-0.6, Math.min(0.6, wrap(Math.atan2(b.x - who.x, b.z - who.z) - b.yaw)));
          } // prettier-ignore
        }
        const off = wrap(to - b.yaw),
          k = r => 1 - Math.exp(-dt * r);
        b.yaw += off * k(v > 3 ? 4 : 2);
        b.bank += ((v > 3 ? -off * 0.25 : 0) - b.bank) * k(4);
        b.lie += (lie - b.lie) * k(1.5);
        b.v += ((b.lie > 0.3 ? 0 : v) - b.v) * k(v > b.v ? 3 : 2.4);
        b.x -= Math.sin(b.yaw) * b.v * dt;
        b.z -= Math.cos(b.yaw) * b.v * dt;
        b.y += (land.h(b.x, b.z) - b.y) * k(14);
        b.low += (low - b.low) * k(low < b.low ? 5 : 1.6);
        b.step += dt * (b.v < 3 ? b.v * 5.4 : 11 + b.v * 0.4);
        b.hop = b.v > 6 && h.shy > 71 ? 0.75 * Math.max(0, Math.sin(b.step * 0.5 + b.seed * 6)) : 0; // stiff-legged leaps, to show they have seen you
        out.push(b);
      }
    }
    this.bodies.draw(out);
    this.shown = out;
  }
}
