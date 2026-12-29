// When those who came to a funeral have had enough: they go from there to the house of whoever they blame, shout before it, throw what lies about, and may set it alight; the guard
// stands before it, and either drives them off or gives way. Like funeral.js it knows no city, draws nothing, and says for any second where everybody is.
//   const r = new Backlash({ id, way, up, who, guard, at, level, held, free })   free(x, z): whether somebody can stand there
//     way    [[x, z], ...] from where they are to the front of that house;  who: [{ id, x, z, yaw }] where each of them stands when it begins
//     at     { x, z, yaw, wide, deep } the ground of the house, its front towards yaw;  guard: ids of those who stand before it
//     level  1 stones and shouting, 2 it burns, 3 they mean to go in;  held: the guard is stronger
//   r.at(id, t), r.part(t): 'goes' | 'shouts' | 'burns' | 'over';  r.fire(t) 0..1;  r.thrown(t): [{ x, y, z, torch, id }] what is in the air;  r.long
import { Line } from './makeway.js';
import { round } from './funeral.js';
import { hash, noise } from './random.js';

const { atan2, floor, sin, cos, min, max, hypot, PI } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  smooth = u => ((u = clamp(u)), u * u * (3 - 2 * u)),
  mix = (a, b, k) => a + (b - a) * k,
  turn = (a, b, k) => a + (b - a - 2 * PI * Math.round((b - a) / (2 * PI))) * k,
  HURL = 2.2,
  LEAVES = 1.32, // when it leaves the hand (acts.js, hurls)
  FLIES = 1.1;

export class Backlash {
  constructor({
    id = 1,
    way,
    up,
    who = [],
    guard = [],
    at,
    level = 1,
    held = true,
    tall = 5,
    free = () => true,
  }) {
    Object.assign(this, { id, up, house: at, level, held, tall, guard });
    const L = (this.line = new Line(way));
    this.who = new Map();
    const [sx, sz] = [sin(at.yaw), cos(at.yaw)];
    this.out = [sx, sz];
    const front = at.deep / 2,
      // the nearest to the way out go first
      l = [...who].sort((a, b) => hypot(a.x - way[0][0], a.z - way[0][1]) - hypot(b.x - way[0][0], b.z - way[0][1])); // prettier-ignore
    l.forEach((w, i) => {
      const h = n => hash(w.id, n, 2631),
        row = floor(i / 9),
        a = ((i % 9) - 4) / 4 + 0.16 * (h(1) - 0.5),
        r = front + (guard.length ? 6.5 : 4) + row * 1.25 + 0.7 * h(2),
        v = a * (min(at.wide * 0.5, 6) + 2 + row * 0.6),
        pace = 1.35 + 0.5 * h(3),
        begins = 2 + 0.22 * i + 3 * h(4),
        // further back or further aside where something stands
        to = [0, 1.5, -1.5, 3, -3, 4.5].flatMap(a => [0, 2, 4.5].map(b => [at.x + sx * (r + b) + sz * (v + a), at.z + sz * (r + b) - sx * (v + a)])).find(p => free(...p)) ?? [at.x + sx * r + sz * v, at.z + sz * r - sx * v], // prettier-ignore
        near = hypot(w.x - way[0][0], w.z - way[0][1]);
      this.who.set(w.id, { role: 'mob', w, i, row, h, to, pace, begins, near, v: 2.4 * (h(5) - 0.5), long: near + L.long + hypot(way.at(-1)[0] - to[0], way.at(-1)[1] - to[1]), torch: level > 1 && row < 3 && h(6) < 0.45 }); // prettier-ignore
    });
    guard.forEach((id, i) => {
      const n = min(guard.length, 12),
        row = floor(i / 12),
        v = ((i % 12) - (n - 1) / 2) * min(0.95, (at.wide + 3) / n);
      this.who.set(id, { role: 'guard', i, row, v, h: k => hash(id, k, 2632) });
    });
    const mob = [...this.who.values()].filter(q => q.role === 'mob'),
      there = mob.map(q => q.begins + q.long / q.pace).sort((a, b) => a - b);
    this.there = there[floor(there.length * 0.6)] ?? 0; // most of them are there
    this.lit = this.there + 25;
    this.turns = level > 1 ? this.lit + (level > 2 ? 60 : 110) : this.there + 90; // the guard goes for them, or gives way, or they have had enough
    this.long = this.turns + (level > 1 ? 260 : 60);
  }
  part(t) {
    if (t < this.there) return 'goes';
    if (t > this.long) return 'over';
    return this.level > 1 && t > this.lit ? 'burns' : 'shouts';
  }
  fire(t) {
    if (this.level < 2) return 0;
    return smooth((t - this.lit - FLIES - 4) / 50) * (1 - 0.8 * smooth((t - this.long + 90) / 90));
  }
  // Along the way, bends and all; d: metres since they set out.
  #goes(q, d) {
    const { line } = this,
      { w, near, v } = q,
      S = this.line.at(0),
      s = d - near,
      side = s => {
        const [x, z, fx, fz] = round(line, clamp(s, 0, line.long), 2),
          u = v * 0.7 + 0.5 * noise(s / 5, q.i * 3.1, 2633);
        return [x - fz * u, z + fx * u];
      };
    if (s < 0) {
      const [X, Z] = side(0),
        k = near > 0.1 ? d / near : 1;
      return [mix(w.x, X, k), mix(w.z, Z, k), S];
    }
    if (s < line.long) return side(s);
    const [x, z] = side(line.long),
      rest = max(0.1, q.long - near - line.long),
      k = clamp((s - line.long) / rest);
    return [mix(x, q.to[0], k), mix(z, q.to[1], k)];
  }
  // When somebody throws: every so often, as soon as they are there. Gives { t: seconds into it, n } or null.
  #throws(q, t) {
    const from = q.begins + q.long / q.pace + 6 + 14 * q.h(7),
      every = 13 + 16 * q.h(8);
    if (t < from || t > this.turns || q.row > 3) return null;
    const n = floor((t - from) / every),
      u = t - from - n * every;
    if (q.torch && n === 0 && t < this.lit - 3) return null;
    return u < HURL + FLIES ? { t: u, n } : null;
  }
  at(id, t) {
    const q = this.who.get(id);
    if (!q || t < 0 || t > this.long) return null;
    const { house, out, turns, held, level } = this,
      beaten = held && level > 1; // then they are driven off
    if (q.role === 'guard') {
      const front = house.deep / 2 + 2.2 + q.row * -1.1,
        on = beaten ? 9 * smooth((t - turns) / 9) : 0,
        off = !held && level > 1 ? smooth((t - turns - 3 * q.h(1)) / 9) : 0,
        v = q.v * (1 + off * 1.4) + 9 * off * (q.v < 0 ? -1 : 1),
        r = front + on - off * 2,
        x = house.x + out[0] * r + out[1] * v,
        z = house.z + out[1] * r - out[0] * v,
        go = (on > 0 && on < 8.9) || (off > 0 && off < 0.98) ? 1.2 : 0;
      return { x, z, y: this.up(x, z), yaw: house.yaw + PI + (off > 0 && off < 1 ? 1.3 * (q.v < 0 ? 1 : -1) : 0), go, act: on > 0 ? undefined : 'atrest', gear: on > 0 ? undefined : null, armed: true, fray: on > 0 && on < 8.9 ? 'fight' : undefined, exact: true, doing: 'guard' }; // prettier-ignore
    }
    const u = max(0, t - q.begins),
      // driven off they run back the way they came; and so do they in the end, but walking
      back = beaten ? turns + 2 * q.h(9) + 0.5 * q.row : this.long - 45 + 20 * q.h(9),
      run = beaten ? 3.1 + 0.8 * q.h(10) : 1.3,
      gone = max(0, t - back) * run,
      d = min(u * q.pace, q.long),
      e = max(0, d - gone);
    if (gone > q.long * 0.8) return null;
    const [x, z] = this.#goes(q, e),
      goes = (d < q.long && u > 0) || gone > 0,
      o = { x, z, y: this.up(x, z), go: 0, exact: true, doing: 'backlash', torch: q.torch && t < this.lit + 30 && !gone }; // prettier-ignore
    if (goes) {
      const [X, Z] = this.#goes(q, e + (gone ? -0.7 : 0.7));
      o.yaw = hypot(X - x, Z - z) > 0.01 ? atan2(x - X, z - Z) : house.yaw;
      o.go = gone ? run : q.pace;
      if (!gone && !q.torch && q.h(11) < 0.3) o.act = 'shakesfist';
    } else if (u <= 0) return { ...o, yaw: q.w.yaw ?? 0, act: 'shakesfist' };
    else {
      const c = this.#throws(q, t);
      o.yaw = turn(atan2(x - house.x, z - house.z), house.yaw, 0.6) + 0.2 * (q.h(12) - 0.5);
      if (c && c.t < HURL) o.plays = { name: 'hurls', t: c.t, n: c.n };
      else if (o.torch && (!c || c.n < 1)) o.act = undefined;
      else {
        const k = hash(id, floor(t / 6 + q.h(13)), 2634);
        o.act =
          k < 0.5
            ? 'shakesfist'
            : k < 0.68
              ? 'argues'
              : k < 0.8
                ? 'angry'
                : k < 0.9
                  ? 'insult'
                  : 'idle-foldarms';
      }
      if (q.torch && t > this.lit - 3 && c?.n >= 0 && c.t > LEAVES) o.torch = false;
      if (q.torch && t > this.lit + 6) o.torch = false;
    }
    if (o.torch && o.act === undefined && !o.plays) o.act = 'torch';
    return o;
  }
  // Stones and torches on their way: for whoever draws them.
  thrown(t) {
    const l = [],
      { house, out, tall } = this;
    for (const [id, q] of this.who) {
      if (q.role !== 'mob') continue;
      const c = this.#throws(q, t);
      if (!c || c.t < LEAVES || c.t > LEAVES + FLIES) continue;
      const k = (c.t - LEAVES) / FLIES,
        [x, z] = q.to,
        h = n => hash(id, c.n * 7 + n, 2635),
        u = (h(1) - 0.5) * house.wide * 0.8,
        X = house.x + (out[0] * house.deep) / 2 + out[1] * u,
        Z = house.z + (out[1] * house.deep) / 2 - out[0] * u,
        y0 = this.up(x, z) + 1.9,
        y1 = this.up(X, Z) + tall * (0.25 + 0.7 * h(2)),
        up = 1.8;
      l.push({ id: `${id}:${c.n}`, x: mix(x, X, k), z: mix(z, Z, k), y: mix(y0, y1, k) + 4 * up * k * (1 - k), spin: k * 14 * (h(3) - 0.5) + h(4) * 6, torch: q.torch && c.n === 0 }); // prettier-ignore
    }
    return l;
  }
}
