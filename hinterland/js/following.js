// Those who go with the traveller (lives/company.js), as one sees them: one behind the other where the traveller has walked, for as long as it is
// day or they are too far from home to turn back. Who they are is kept in the record of the village; only where they are just now is kept here.
// And those who have nowhere else to be (along.js): they come along by night too, and are never lost, for nobody else would know where they are.
import { GEAR } from 'base/crowd.js';

const STEP = 0.5, // metres between two marks of where the traveller went
  LOST = 90; // from this far off nobody finds them again
const cap = (v, a, b) => Math.min(b, Math.max(a, v));

export class Following {
  constructor(g) {
    this.g = g;
    this.clear();
  }
  clear() {
    this.trail = []; // where the traveller walked, the newest last
    this.at = new Map(); // by number in base/world.js: { p, i, x, z, yaw, v }
  }
  // Is this one of them on the way now, and not to be looked for at home?
  has(world, p) {
    return (
      (world === this.g.village.world && this.at.has(p.id)) || !!this.g.life?.now?.callers?.has(world, p)
    );
  }
  show(add) {
    const { world } = this.g.village;
    if (world) for (const o of this.at.values()) if (!o.world) add(world, o.p, { x: o.x, z: o.z, yaw: o.yaw, exact: true, doing: 'following' }); // prettier-ignore
    this.g.life?.now?.callers?.show(add); // and whoever comes to the traveller of their own accord (life/callers.js)
  }
  // The others, who are drawn with those on the roads (wayfarers.js).
  more(add) {
    for (const o of this.at.values()) if (o.world) add(o.world, o.p, { x: o.x, z: o.z, yaw: o.yaw, exact: true, doing: 'following', armed: false, gear: GEAR.none }); // prettier-ignore
  }
  update(dt) {
    const { village, st, woods } = this.g,
      { people } = woods;
    people.led ??= this;
    const own = village.ready && village.world,
      more = this.g.along?.walks ?? [];
    if (!own && !more.length) {
      if (this.at.size) this.clear();
      return;
    }
    const l = own ? village.follows() : [],
      last = this.trail.at(-1),
      gone = last ? Math.hypot(st.x - last[0], st.z - last[1]) : 9;
    if (gone > 25) this.trail = []; // put down somewhere else
    if (gone > STEP) this.trail.push([st.x, st.z]);
    if (this.trail.length > 90) this.trail.splice(0, this.trail.length - 90);
    const t = st.T - Math.floor(st.T),
      night = t > 0.69 || t < 0.01,
      home = own && village.within(st.x, st.z) !== null;
    for (const [n, o] of this.at)
      if (
        o.world
          ? !more.some(q => q.key === n)
          : !l.includes(n) || Math.hypot(o.x - st.x, o.z - st.z) > LOST || (night && home)
      )
        this.at.delete(n);
    if (!night)
      for (const n of l)
        if (!this.at.has(n)) {
          const b = people.list.find(q => q.world === village.world && q.p.id === n && !q.dead && !q.fray && !q.sit); // prettier-ignore
          if (b && Math.hypot(b.x - st.x, b.z - st.z) < 45) this.at.set(n, { p: b.p, x: b.x, z: b.z, yaw: b.yaw, v: 0 }); // prettier-ignore
        }
    for (const { key, p, world, x, z } of more) {
      const o = this.at.get(key);
      if (o && Math.hypot(o.x - st.x, o.z - st.z) < LOST) continue;
      const k = this.at.size, // beside whoever they follow, or where they stood until now
        near = x !== undefined && Math.hypot(x - st.x, z - st.z) < 12;
      this.at.set(key, { p, world, x: near ? x : st.x + 1.6 + 0.5 * k, z: near ? z : st.z + 1.3, yaw: 0, v: 0 }); // prettier-ignore
    }
    let i = 0;
    for (const o of this.at.values()) {
      const back = this.trail.length - 1 - Math.round((1.8 + 1.15 * i) / STEP),
        k = Math.max(0, back),
        [x, z] = this.trail[k] ?? [o.x, o.z],
        [u, w] = this.trail[Math.max(0, k - 1)] ?? [x, z],
        long = Math.hypot(x - u, z - w) || 1,
        side = (i % 2 ? 0.55 : -0.55) + (back < 0 ? 0.8 * (i % 3) : 0), // not all on one spot while the way is short
        tx = x + ((z - w) / long) * side,
        tz = z - ((x - u) / long) * side,
        d = Math.hypot(tx - o.x, tz - o.z),
        want = d < 0.35 ? 0 : cap(d * 0.9, 0.7, 5.2);
      o.v += (want - o.v) * (1 - Math.exp(-dt * 5));
      const go = Math.min(d, o.v * dt);
      if (d > 0.01) {
        o.x += ((tx - o.x) / d) * go;
        o.z += ((tz - o.z) / d) * go;
      }
      const to = o.v > 0.4 ? Math.atan2(-(tx - o.x), -(tz - o.z)) : Math.atan2(-(st.x - o.x), -(st.z - o.z)), // they walk, or look at whom they follow
        turn = ((to - o.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      o.yaw += turn * (1 - Math.exp(-dt * 6));
      i++;
    }
  }
}
