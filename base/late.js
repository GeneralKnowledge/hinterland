// Somebody who is held up on their own way and goes on along it afterwards: the way they went, kept for a while. So nobody who was in the way of
// something (makeway.js, stir.js) has to find a way of their own round a corner, or ends up in a wall.
//   late.put(now, o)        where they would be now, if nobody had held them up
//   late.at(t)              where they were at a moment gone by: { x, z, y, yaw, item: what the crowd was told of them, rig }
//   late.goes(t)            how fast they went then, and which way: [x, z]
const { hypot, max, min, round } = Math,
  STEP = 0.25, // seconds from one place that is kept to the next
  wrap = a => a - 6.2831853 * round(a / 6.2831853);

export class Late {
  constructor() {
    this.l = [];
    this.head = null; // where they would be this very moment, which is later than the last place that is kept
  }
  get last() {
    return this.l.at(-1);
  }
  get first() {
    return this.l[0];
  }
  // by: they are on their own way still. long: how many seconds of it are kept.
  put(t, o, { on = false, long = 45 } = {}) {
    const { l } = this,
      b = l.at(-1),
      { rig } = o;
    this.head = { t, x: o.x, z: o.z, y: o.y, yaw: o.yaw };
    if (t - (b?.t ?? -9) < STEP) return;
    // whoever has got somewhere else all at once did not walk there
    if (b && !on && hypot(b.x - o.x, b.z - o.z) > 4) l.length = 0;
    l.push({ t, x: o.x, z: o.z, y: o.y, yaw: o.yaw, item: { ...o }, rig: rig && { ...rig, beast: rig.beast && { ...rig.beast } } }); // prettier-ignore
    while (l.length > 2 && l[1].t < t - long) l.shift();
  }
  #i(t) {
    const { l } = this;
    let i = l.length - 1;
    while (i > 0 && l[i - 1].t > t) i--;
    return i;
  }
  at(t) {
    const { l, head: h } = this,
      i = this.#i(t),
      e = l.at(-1);
    if (h && t > e.t && h.t > e.t && hypot(h.x - e.x, h.z - e.z) < 4) {
      const u = min(1, (t - e.t) / (h.t - e.t)),
        f = k => e[k] + (h[k] - e[k]) * u;
      return {
        x: f('x'),
        z: f('z'),
        y: f('y'),
        yaw: e.yaw + wrap(h.yaw - e.yaw) * u,
        item: e.item,
        rig: e.rig,
      };
    }
    const b = l[i],
      a = l[max(0, i - 1)],
      u = b.t > a.t ? max(0, min(1, (t - a.t) / (b.t - a.t))) : 1,
      f = k => a[k] + (b[k] - a[k]) * u;
    return { x: f('x'), z: f('z'), y: f('y'), yaw: a.yaw + wrap(b.yaw - a.yaw) * u, item: u < 0.5 ? a.item : b.item, rig: u < 0.5 ? a.rig : b.rig }; // prettier-ignore
  }
  goes(t) {
    const { l } = this,
      i = max(1, this.#i(t));
    if (l.length < 2) return [0, 0];
    const a = l[i - 1],
      b = l[i];
    return [(b.x - a.x) / (b.t - a.t), (b.z - a.z) / (b.t - a.t)];
  }
}
