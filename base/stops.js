// Walls are in the way of everybody: whoever fights, is shoved, knocked back or comes down stays on the side they were on. What moves people (brawl.js, battle.js,
// people.js, tumble.js) moves them as it likes, and asks here afterwards.
//   const stops = new Stops((x, z, r) => things)     things as in walker.js: { d: { x, y, z, yaw }, solids: [{ lo, hi, planes }] }
//   stops.now = seconds, going up
//   stops.keep(f, y, dt, { goes, flat })   f: { x, z } of whoever was moved, y: how high their feet are. Puts them back to where they can have got to since last time, and gives
//                                          null, or { nx, nz, lost }: which way the wall looks that they have met, and how many metres of their way it took from them.
//                                          goes: they go by themselves, so they go along the wall until they are round it. flat: they lie, and take as much room as they are long
//   stops.out(x, y, z, [x, z])             for one point of a body that falls, and where it was a moment ago: [dx, dz] out of whatever it is in, to the side it came from, or null
//   stops.between(a, b, y)                 whether a wall stands between two at that height
// Whoever is in the middle of something to begin with (behind a stall, in a house nobody can look into) is left alone until they are out of it.
import { push, within } from './blocks.js';

const { hypot, cos, sin, min, max, floor, ceil, abs } = Math,
  CELL = 4,
  ROUND = 3.3, // from the middle of a square to what may reach somebody in it
  KEEP = 0.5, // seconds a square is remembered: doors open
  BODY = 0.3, // half as wide as somebody who turns their shoulder to it
  LAID = 0.16, // and as thick as somebody is who lies there
  STEP = 0.12, // metres at a time, so that nobody is past a wall before it is asked
  FAR = 3, // further than that in one go nobody has walked: they have been put there
  LONG = 0.7, // from the middle of somebody who lies there to their head, and to their feet
  HUGS = 1.2, // seconds somebody remembers which way round they were going
  GIVES = 1.5; // and how long they try it that way, when they get nowhere

export class Stops {
  constructor(things) {
    this.things = things;
    this.cells = new Map();
    this.now = 0;
  }
  // What can be bumped into around there: [{ e, c, s, solids }], only those pieces of each thing that are near.
  near(x, z) {
    const i = floor(x / CELL),
      j = floor(z / CELL),
      k = i * 100003 + j;
    let q = this.cells.get(k);
    if (q && this.now - q.at < KEEP && this.now >= q.at) return q.l;
    if (this.cells.size > 600) this.cells.clear();
    const X = (i + 0.5) * CELL,
      Z = (j + 0.5) * CELL,
      l = [];
    for (const { d, solids, tree, shape } of this.things(X, Z, ROUND)) {
      if (!solids?.length || tree || shape) continue; // trunks: aside.js
      const c = cos(d.yaw ?? 0),
        s = sin(d.yaw ?? 0),
        a = (X - d.x) * c - (Z - d.z) * s,
        b = (X - d.x) * s + (Z - d.z) * c,
        here = solids.filter(o => o.lo[0] < a + ROUND && o.hi[0] > a - ROUND && o.lo[2] < b + ROUND && o.hi[2] > b - ROUND); // prettier-ignore
      if (here.length) l.push({ d, c, s, solids: here });
    }
    this.cells.set(k, (q = { at: this.now, l }));
    return l;
  }
  // p, { x, z }, out of everything; whether it was in anything.
  #push(p, y, r) {
    let hit = false;
    for (const { d, c, s, solids } of this.near(p.x, p.z)) {
      const a = p.x - d.x,
        b = p.z - d.z,
        q = { x: a * c - b * s, y: y - (d.y ?? 0), z: a * s + b * c };
      if (!push(solids, q, r)) continue;
      p.x = d.x + q.x * c + q.z * s;
      p.z = d.z - q.x * s + q.z * c;
      hit = true;
    }
    return hit;
  }
  #within(x, y, z) {
    return this.near(x, z).some(({ d, solids }) => within(solids, { yaw: 0, y: 0, ...d }, x, y, z));
  }
  // Whether somebody who stands there is in something, or too close to it.
  in(x, y, z) {
    return this.#push({ x, z }, y, BODY);
  }
  // The same for somebody who lies there: the middle, and both ends.
  #lies(p, y, yaw) {
    const a = sin(yaw) * LONG,
      b = cos(yaw) * LONG;
    let hit = false;
    for (let n = 0; n < 2; n++)
      for (const k of [0, 1, -1]) {
        const q = { x: p.x + k * a, z: p.z + k * b },
          { x, z } = q;
        if (!this.#push(q, y, LAID)) continue;
        p.x += q.x - x;
        p.z += q.z - z;
        hit = true;
      }
    return hit;
  }
  keep(f, y, dt, { goes = false, flat = false } = {}) {
    const S = (f.walled ??= { x: f.x, z: f.z, free: false, side: 0, hugs: 0, stuck: 0 }),
      wx = f.x - S.x,
      wz = f.z - S.z,
      way = hypot(wx, wz);
    if (way > FAR) S.free = false;
    if (!S.free || !this.near(f.x, f.z).length) {
      // not yet out of what they began in
      const p = { x: f.x, z: f.z };
      S.free =
        !this.#within(f.x, y + 1, f.z) &&
        (!this.#push(p, y, BODY) || hypot(p.x - f.x, p.z - f.z) < BODY * 0.8);
      Object.assign(S, { x: f.x, z: f.z });
      if (!S.free) return null;
    }
    const p = { x: S.x, z: S.z },
      r = flat ? LAID : BODY,
      n = max(1, ceil(min(way, FAR) / STEP)),
      steps = (dx, dz) => {
        let hit = false;
        for (let i = 0; i < n; i++) {
          p.x += dx / n;
          p.z += dz / n;
          if (this.#push(p, y, r)) hit = true;
        }
        return hit;
      };
    let met = null;
    if (steps(wx, wz) || hypot(p.x - f.x, p.z - f.z) > 1e-4) {
      const ox = p.x - S.x - wx,
        oz = p.z - S.z - wz,
        lost = hypot(ox, oz);
      if (lost > 1e-5) met = { nx: ox / lost, nz: oz / lost, lost };
    }
    S.hugs -= dt;
    // they want to go on, and that is not where it goes: along it, always the same way round, until nothing is there any more
    if (goes && met && met.lost > 0.3 * way && way > 1e-3) {
      const { nx, nz } = met,
        along = -nz * wx + nx * wz;
      if (!S.side || S.hugs < 0) S.side = along ? Math.sign(along) : 1;
      S.hugs = HUGS;
      p.x = S.x;
      p.z = S.z;
      steps(-nz * S.side * way, nx * S.side * way);
      S.stuck = hypot(p.x - S.x, p.z - S.z) < 0.3 * way ? S.stuck + dt : 0;
      if (S.stuck > GIVES) ((S.side *= -1), (S.stuck = 0));
    }
    if (flat && this.#lies(p, y, f.yaw ?? 0)) met ??= { nx: 0, nz: 0, lost: 0 };
    f.x = S.x = p.x;
    f.z = S.z = p.z;
    return met;
  }
  out(x, y, z, was = null, r = 0.07) {
    let dx = 0,
      dz = 0;
    for (const { d, c, s, solids } of this.near(x, z)) {
      const a = x + dx - d.x,
        b = z + dz - d.z,
        v = y - (d.y ?? 0),
        u = a * c - b * s,
        w = a * s + b * c;
      for (const o of solids) {
        // low things are fallen on to, and not stopped by
        if (v > o.hi[1] + r || v < o.lo[1] - r || o.hi[1] < 0.5) continue;
        if (u < o.lo[0] - r || u > o.hi[0] + r || w < o.lo[2] - r || w > o.hi[2] + r) continue;
        let m = -1e9,
          n = null,
          off = false;
        const A = was && was[0] - d.x,
          B = was && was[1] - d.z;
        for (const q of o.planes) {
          const e = q[0] * u + q[1] * v + q[2] * w - q[3];
          if (e > r) off = true;
          if (hypot(q[0], q[2]) < 0.5) continue;
          const k = was ? q[0] * (A * c - B * s) + q[1] * v + q[2] * (A * s + B * c) - q[3] : e;
          if (k > m) ((m = k), (n = q));
        }
        if (!n || off) continue;
        m = n[0] * u + n[1] * v + n[2] * w - n[3];
        const h = hypot(n[0], n[2]),
          k = (r - m) / h / h;
        dx += (n[0] * c + n[2] * s) * k;
        dz += (-n[0] * s + n[2] * c) * k;
        break;
      }
    }
    return dx || dz ? [dx, dz] : null;
  }
  between(a, b, y) {
    const n = ceil(hypot(a.x - b.x, a.z - b.z) / 0.1);
    for (let i = 1; i < n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        z = a.z + ((b.z - a.z) * i) / n;
      if (this.#within(x, y, z)) return true;
    }
    return false;
  }
}
