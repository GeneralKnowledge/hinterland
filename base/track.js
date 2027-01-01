// Where somebody is at any moment of something that has been worked out from beginning to end before it begins: a list of places and times, looked up. That
// costs next to nothing, however many take part, and any moment can be asked for, also one long past.
//   const t = new Track(id, seconds, x, z)
//   t.to(x, z, speed, how) t.stay(seconds, how) t.till(second, how) t.gone(seconds)    one after another. how: anything the crowd understands, { act, gear, down, ... },
//                                                                                      and `at: [x, z]`, what they look at
//   t.end                                                                              when the last of it is over
//   t.at(second) -> { x, z, yaw, go, ... } or null while they are not to be seen
import { hash } from './random.js';

const { hypot, atan2, sin, min, PI } = Math;
export class Track {
  constructor(id, t, x, z) {
    Object.assign(this, { id, l: [], end: t, x, z, last: 0 });
  }
  #push(o) {
    this.l.push(o);
    this.end = o.t1;
    return this;
  }
  to(x, z, v = 1.35, how = {}) {
    const d = hypot(x - this.x, z - this.z);
    if (d > 0.05) {
      // nobody walks along a ruler
      const by = min(0.5, d * 0.05) * (hash(this.id, this.l.length, 2271) * 2 - 1);
      this.#push({ t0: this.end, t1: this.end + d / v, x0: this.x, z0: this.z, x, z, v, by, how, d });
      this.x = x;
      this.z = z;
    }
    return this;
  }
  stay(secs, how = {}) {
    const { x, z, end } = this;
    return secs > 0 ? this.#push({ t0: end, t1: end + secs, x0: x, z0: z, x, z, v: 0, how }) : this;
  }
  till(t, how) {
    return this.stay(t - this.end, how);
  }
  // Out of sight, inside a house
  gone(secs) {
    return this.stay(secs, null);
  }
  at(t) {
    const { l } = this;
    if (!l.length || t < l[0].t0) return null;
    let i = this.last; // nearly always the same as the last time
    if (!(l[i].t0 <= t && t < l[i].t1)) {
      let a = 0,
        b = l.length - 1;
      while (a < b) {
        const m = (a + b + 1) >> 1;
        if (l[m].t0 <= t) a = m;
        else b = m - 1;
      }
      this.last = i = a;
    }
    const s = l[i];
    if (!s.how || t > s.t1 + 1e-6) return null;
    const { at, ...how } = s.how;
    if (!s.v) {
      const b = l[i - 1],
        yaw = at
          ? atan2(s.x - at[0], s.z - at[1])
          : (how.yaw ?? (b ? atan2(b.x0 - b.x, b.z0 - b.z) || (this.yaw ?? 0) : 0));
      this.yaw = yaw;
      return { ...how, x: s.x, z: s.z, yaw, go: 0, since: t - s.t0 };
    }
    const u = (t - s.t0) / (s.t1 - s.t0),
      fx = (s.x - s.x0) / s.d,
      fz = (s.z - s.z0) / s.d,
      o = s.by * sin(PI * u),
      yaw = atan2(-fx, -fz) + (atan2(s.by * PI, s.d) * Math.cos(PI * u) || 0);
    this.yaw = yaw;
    return { ...how, x: s.x0 + fx * s.d * u - fz * o, z: s.z0 + fz * s.d * u + fx * o, yaw: at ? atan2(s.x0 + fx * s.d * u - at[0], s.z0 + fz * s.d * u - at[1]) : yaw, go: s.v, since: t - s.t0 }; // prettier-ignore
  }
}
