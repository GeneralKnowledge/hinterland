// Where one can go into the mountains, and how the ground lies there: a short cutting to each mouth, ended by the rock it goes into.
// The spots themselves were found by hinterland/tools/caves.mjs, which looks along the valley for a level step at the foot of something steep;
// they are written down in spots.js, because the mountains are the same in every world and looking takes too long for a game that is starting.
import { hash, smooth, lerp } from 'base/random.js';
import { SPOTS } from './spots.js';
import { Plan, RIVER, oldRiver, small, KINDS } from './plan.js';

// kind: see KINDS in plan.js. o: where the cave's own 0, 0, 0 is. doors: as rooms.js has them, but in the cave's own numbers.
export const caves = [];
const TILE = 64,
  tiles = new Map(),
  NONE = [];
function add(kind, o, seed) {
  const c = { id: kind + caves.length, kind, o, seed, plan: null };
  c.plan = kind === 'river' ? oldRiver() : kind === 'shelter' ? new Plan(seed).door('mouth', 0, 0, 0, o.yaw, 2.6, 2.3) : small(kind, o.yaw, seed); // prettier-ignore
  caves.push(c);
  for (const d of c.plan.doors) {
    const m = { c, d, x: o.x + d.x, y: o.y + d.y, z: o.z + d.z, s: Math.sin(d.yaw), k: Math.cos(d.yaw), w: d.w + 0.6, in: kind === 'shelter' ? 2 : 1.8 },
      R = 13; // prettier-ignore
    for (let i = Math.floor((m.x - R) / TILE); i <= Math.floor((m.x + R) / TILE); i++)
      for (let j = Math.floor((m.z - R) / TILE); j <= Math.floor((m.z + R) / TILE); j++) {
        const id = i + ',' + j;
        if (!tiles.has(id)) tiles.set(id, []);
        tiles.get(id).push(m);
      }
  }
}
add('river', RIVER, 77);
for (const [x, y, z, yaw, k] of SPOTS)
  add(k, { x, y, z, yaw }, Math.floor(1e4 * hash(Math.round(x), Math.round(z), 2207)));

// What cut() found besides the height: how far nothing grows, 0..1.
export const cutting = { bare: 0 };
let ti = NaN,
  tj = NaN,
  now = NONE;
// The ground at a place, h as it would be without a cave.
export function cut(x, z, h) {
  cutting.bare = 0;
  const i = Math.floor(x / TILE),
    j = Math.floor(z / TILE);
  if (i !== ti || j !== tj) {
    ti = i;
    tj = j;
    now = tiles.get(i + ',' + j) ?? NONE;
  }
  for (const m of now) {
    const dx = x - m.x,
      dz = z - m.z,
      b = dx * m.s + dz * m.k;
    if (b > m.in || b < -11) continue;
    const a = Math.abs(dx * m.k - dz * m.s);
    if (b > m.in * (1 - 0.6 * Math.min(1, a / m.w) ** 3)) continue; // rounded at the back, so that the rock over the mouth hides its edges
    const side = 0.7 + 0.35 * Math.min(6, Math.max(0, -b)), // steep-sided at the rock, opening outwards
      k = (1 - smooth(b > 0 ? m.w - 0.3 : m.w, b > 0 ? m.w : m.w + side + 0.9, a)) * smooth(-11, -4, b);
    if (k <= 0) continue;
    h = lerp(h, m.y, k);
    cutting.bare = Math.max(cutting.bare, k * smooth(-9, -3, b));
  }
  return h;
}
// The caves whose mouths come within r: for whoever builds or grows something there.
export const mouthsNear = (x, z, r) =>
  caves.flatMap(c => c.plan.doors.map(d => ({ c, d, x: c.o.x + d.x, y: c.o.y + d.y, z: c.o.z + d.z }))).filter(m => Math.hypot(m.x - x, m.z - z) < r); // prettier-ignore
export { KINDS };
