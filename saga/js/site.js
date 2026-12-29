// Where on the island the two towns stand: a stretch of river with level ground beside it, not far from the sea. Everything of the towns is in metres from its
// middle, x down the river, z to the right of that; here is the way from there to the island and back, and the island's own land round about as numbers.
import { lerp, noise } from 'base/random.js';

const { hypot, min, max, floor, round } = Math;
export const AT = { x: 215, z: 2230, yaw: 1.51 }, // on the island, and which way its x goes there
  GRID = { n: 73, step: 90 }; // the land round about, as far as one sees from there
const [c, s] = [Math.cos(AT.yaw), Math.sin(AT.yaw)];
export const toIsland = (x, z) => [AT.x + x * c - z * s, AT.z + x * s + z * c],
  fromIsland = (x, z) => [(x - AT.x) * c + (z - AT.z) * s, -(x - AT.x) * s + (z - AT.z) * c];

// What Land (megacity/js/land.js) wants to know of the place it lies in.
export function place(island) {
  const { to, q, dirs } = island;
  // the largest river that goes by, from its springs to the sea
  let i = -1;
  for (let k = 0; k < q.length; k++) {
    const [x, z] = fromIsland(...island.spot(k));
    if (hypot(x, z) < 330 && island.h[k] > island.sea && (i < 0 || q[k] > q[i])) i = k;
  }
  const way = [i];
  for (;;) {
    let b = -1;
    for (const d of dirs) if (to[way[0] + d] === way[0] && (b < 0 || q[way[0] + d] > q[b])) b = way[0] + d;
    if (b < 0 || way.length > 60) break;
    way.unshift(b);
  }
  while (to[way.at(-1)] >= 0) way.push(to[way.at(-1)]);
  const pts = way.map(k => fromIsland(...island.spot(k)));
  // it bends as rivers do and never goes back on itself: how far to the side for every 30 m
  const bank = Array.from({ length: 118 }, (_, k) => {
    const x = -1755 + 30 * k;
    let a = 0, w = 0; // prettier-ignore
    for (const [u, v] of pts) {
      const e = Math.exp(-(((u - x) / 230) ** 2)) + 1e-9;
      a += v * e;
      w += e;
    }
    return round((a / w + 22 * Math.sin(x / 95 + 1.3) + 14 * noise(x / 140, 2, 4102)) * 10) / 10;
  });
  const { n, step } = GRID,
    high = Array.from({ length: n * n }, (_, k) => {
      const x = ((k % n) - (n - 1) / 2) * step,
        z = (floor(k / n) - (n - 1) / 2) * step;
      return round((island.height(...toIsland(x, z)) - island.sea) * 10) / 10;
    });
  return { bank, high, sea: -4 }; // the sea lies there four metres under the middle of the valley floor
}
// How high the island is there, in the heights of the towns.
export function around({ high, sea }, x, z) {
  const { n, step } = GRID,
    u = min(n - 1.001, max(0, x / step + (n - 1) / 2)),
    v = min(n - 1.001, max(0, z / step + (n - 1) / 2)),
    i = floor(u),
    j = floor(v),
    k = j * n + i,
    // softly from one to the next
    f = (u - i) ** 2 * (3 - 2 * (u - i)),
    g = (v - j) ** 2 * (3 - 2 * (v - j));
  return sea + lerp(lerp(high[k], high[k + 1], f), lerp(high[k + n], high[k + n + 1], f), g);
}
