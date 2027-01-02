// Where people of the cities, villages and farms run to when they run (base/refuge.js): whose door it is, by which streets they get there, and which window is above it. A door that
// somebody holds shut from the inside says so to whoever wants to come in (base/within.js).
import { corners } from 'base/athome.js';
import { toWorld } from 'base/within.js';
import { hash } from 'base/random.js';

const { hypot } = Math,
  LOOKS = 7; // doors somebody thinks of
export function hiding(g) {
  const { peopled, cities, indoors: within, walls, st } = g;
  // Somewhere to be found, once the door is in.
  const rooms = id => () => {
    const n = within.now;
    if (n?.h.id !== id) return [];
    return corners(n.plan).map(s => {
      const [x, z] = toWorld(n.h.d, s.x, s.z);
      return { x, z, y: n.h.d.y, yaw: s.yaw + n.h.d.yaw };
    });
  };
  // worse the nearer it lies to whoever they run from
  const cost = (x, z, o) => {
    const d = hypot(x - o.x, z - o.z),
      away = hypot(x - st.x, z - st.z);
    return d + (away < 6 ? 60 : 0) + (away < d ? 25 : 0) + (d > 45 ? 400 : 0);
  };
  const inCity = (c, o) => {
    const { x: X, z: Z } = c.at,
      l = c.doors
        .filter(d => !d.aloft && !(d.h > 0.4) && Math.abs(d.x + X - o.x) < 45 && Math.abs(d.z + Z - o.z) < 45)
        .map(d => ({
          d,
          w: cost(d.x + X, d.z + Z, o) + 7 * hash(o.p.id, d.i, 2711) - (o.home === d ? 12 : 0),
        }))
        .sort((a, b) => a.w - b.w)
        .slice(0, LOOKS);
    if (!l.length || l[0].w > 55) return null;
    const { d } = l[0],
      { L } = c.path({ x: o.x - X, z: o.z - Z }, { x: d.x, z: d.z, via: d.via, h: d.h }, 0.3),
      way = L.map(s => [s[2] + X, s[3] + Z]),
      id = `${c.name}:${d.i}`,
      w = c.quarter.high.get(d.i);
    return { id, way: way.length ? way : [[d.x + X, d.z + Z]], door: { x: d.x + X, z: d.z + Z }, window: w && w.size.t > 0.55 ? { x: w.x, z: w.z, yaw: w.yaw, y: w.y + w.size.sill } : null, rooms: rooms(id) }; // prettier-ignore
  };
  const outside = o => {
    const l = within
      .doors(o, 32)
      .filter(q => !q.h.open)
      .map(({ h }) => {
        const { door } = h.room,
          [x, z] = toWorld(h.d, door.x, door.z),
          far = hypot(x - h.d.x, z - h.d.z) || 1,
          // before it, not on the sill
          k = 0.55 / far;
        return { h, x: x + (x - h.d.x) * k, z: z + (z - h.d.z) * k };
      })
      .map(q => ({ ...q, w: cost(q.x, q.z, o) }))
      .sort((a, b) => a.w - b.w);
    if (!l.length || l[0].w > 40) return null;
    const { h, x, z } = l[0];
    return { id: h.id, way: [[x, z]], door: { x, z }, window: null, rooms: rooms(h.id) };
  };
  for (const p of peopled) {
    if (!p.people) continue;
    const c = cities.includes(p) ? p : null;
    p.people.refuge = o =>
      o.p.job === 'guard' ? null : c && o.world === c.world ? inCity(c, o) : outside(o);
    p.people.solids = (x, z, r) => walls(x, z, r).filter(e => !e.tree);
  }
  within.held = id => {
    for (const p of peopled) {
      const D = p.people?.brawls?.refuge.holds(id);
      if (D) return D;
    }
    return null;
  };
  return {};
}
