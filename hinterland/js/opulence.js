// What a city shows of its money, and where: which ground is dear, how rich it has been lately, the ground round the ruler's door, and the streets by which people
// of rank arrive. All of it follows from the city's plan and the seed of the world. Paving (paving.js), houses (fabric.js) and the seat itself (greats.js) ask here.
import { noise } from 'base/random.js';
import { fortune } from './wall.js';

const { min, max, hypot, abs } = Math,
  lerp = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, v) => {
    const k = min(1, max(0, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };

// What the ground is worth, 0 to 1. Nobody drew any districts: it is dear round the market and before the ruler's door and where carts pass, less so
// down an alley, and cheapest under the wall, where everything arrives and nobody stays. A good street can have a poor alley behind it.
export function dear(site, seed, x, z, way = 'street') {
  const far = k => {
    const p = site.place(k);
    return p ? hypot(p.x - x, p.z - z) : 200;
  };
  let v =
    lerp(1, 0.1, smooth(22, 175, min(far('market'), 12 + far('seat'), 25 + far('church')))) +
    0.22 * noise(x / 38, z / 38, 965 + (seed % 97));
  if (way === 'street') v += 0.1;
  else if (way === 'alley') v -= 0.22;
  else if (way === 'lane') v -= 0.06;
  return min(1, max(0, v));
}
// How rich a city looks in a year, 0 to 1: what it has now, and what still stands of its best years. ease: how much more there is for each head than at the start
// of the game (base/purses.js); nobody rebuilds a street for one good harvest, so it only counts for some of it.
export function riches(site, seed, year, ease = 1) {
  const l = fortune(site, seed, year + 1).filter(f => f.y <= year),
    now = l.at(-1)?.left ?? 0.5,
    best = max(now, ...l.filter(f => f.y > year - 90).map(f => f.left));
  return min(1, max(0, 0.6 * now + 0.4 * best + 0.16 * Math.log2(max(0.25, min(4, ease)))));
}
// The way from the ruler's door to a gate, to the market and to the church, as those go who are looked at: [[x, z], ...] for each.
const known = new WeakMap();
export function avenues(site) {
  if (known.get(site)?.plan !== site.plan) {
    const seat = site.place('seat'),
      l = [];
    if (seat) {
      const door = site.from(seat, 0, seat.deep / 2 + 2),
        gates = [...site.plan.gates].sort((a, b) => hypot(a.x - door[0], a.z - door[1]) - hypot(b.x - door[0], b.z - door[1])); // prettier-ignore
      for (const p of [gates[0], site.place('market'), site.place('church')])
        if (p) l.push([door, ...site.net.way(door, [p.x, p.z]), [p.x, p.z]].filter((q, i, o) => !i || hypot(q[0] - o[i - 1][0], q[1] - o[i - 1][1]) > 0.4)); // prettier-ignore
    }
    known.set(site, { plan: site.plan, l });
  }
  return known.get(site).l;
}
// How much of the ruler's money lies on a piece of ground, 0 to 1. The more there is the further it reaches: from the forecourt to a whole quarter.
export function noble(site, x, z, rich) {
  const p = site.place('seat');
  if (!p) return 0;
  const [u, v] = site.to(p, x, z),
    d = hypot(max(0, abs(u) - p.wide / 2), max(0, abs(v) - p.deep / 2)) * (v < 0 ? 1.35 : 1); // behind it is the back
  return 1 - smooth(4, lerp(16, 62, rich), d);
}
