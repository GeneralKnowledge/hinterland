// What stands round the houses of a village, a homestead or somebody who lives alone: which households had the house one after the other
// (base/tenure.js), and what they left (base/belongings.js). Nothing is saved. Whoever stands beside a thing may look at it and learn where it is from.
import { put } from 'base/goods.js';
import { tenure, tell, nameOf, storied } from 'base/tenure.js';
import { settle, set } from 'base/belongings.js';

const { cos, sin, hypot, round } = Math;
export class Yards {
  constructor() {
    this.seen = new Map(); // by place: [{ x, z, y, t, households }]
  }
  drop(id) {
    this.seen.delete(id);
  }
  // One house into b. p: { x, z, yaw, w, d, seed } in the frame of b; y(x, z): the ground there; at: { id, x, y, z, yaw } that frame in the world; o: what tenure() and
  // settle() want to know. Gives the room it all takes: [{ x, z, r }].
  house(b, p, y, at, o) {
    const c = cos(p.yaw),
      s = sin(p.yaw),
      to = (u, v) => [p.x + u * c + v * s, p.z - u * s + v * c],
      past = tenure({ ...o, seed: o.seed ?? p.seed, id: `${at.id}/${o.i ?? 0}` }),
      k = round((o.seed ?? p.seed) * 9973) + (o.i ?? 0) * 31,
      from = { w: p.w, d: p.d, k, trade: past.households.at(-1)?.to === null ? past.households.at(-1).trade : null, now: o.now, ...o, free: (u, v, r) => o.free(...to(u, v), r) }, // prettier-ignore
      l = settle(from, past),
      C = cos(at.yaw ?? 0),
      S = sin(at.yaw ?? 0),
      seen = this.seen.get(at.id) ?? [];
    set(put(b, p.x, 0, p.z, p.yaw), l, (u, v) => y(...to(u, v)), from);
    for (const e of l) {
      const [x, z] = to(e.x, e.z);
      if (e.t && storied(e.t, past.households)) seen.push({ x: at.x + x * C + z * S, z: at.z - x * S + z * C, t: e.t, households: past.households }); // prettier-ignore
    }
    this.seen.set(at.id, seen);
    return l.map(e => {
      const [x, z] = to(e.x, e.z);
      return { x, z, r: 0.9 };
    });
  }
  // What can be looked at from where one stands.
  hands(st, hint) {
    let best = null;
    for (const l of this.seen.values())
      for (const e of l) {
        const d = hypot(e.x - st.x, e.z - st.z);
        if (d < 1.5 && (!best || d < best.d)) best = { d, e };
      }
    if (!best) return [];
    const { e } = best;
    return [{ d: best.d + 0.6, label: `Look at the ${nameOf(e.t)}`, act: () => hint(tell(e.t, e.households), 9) }]; // prettier-ignore
  }
}
