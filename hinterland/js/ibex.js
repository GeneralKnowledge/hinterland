// Where the wild goats of the mountains live: a cliff with ledges and a meadow near it, at most one herd to a square of 620 m. How they behave is base/ibex.js.
// They breed slowly, so a herd that is hunted too much is gone for a long time (st.herds: { id: [the day of each that was killed] }, shared with watering.js).
import { Ibex } from 'base/ibex.js';
import { cry } from 'base/calls.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { sample, water, out } from './map.js';
import { shares, VERDURE } from './lands.js';

const { hypot, floor, sin, cos, atan2 } = Math,
  SIDE = 620,
  BACK = YEAR / 2, // days until another has grown up in the place of one that was killed
  HEARD = { whistle: 130, clash: 110 },
  found = new Map();
const slope = (x, z, d = 1.5) => [(sample(x + d, z) - sample(x - d, z)) / (2 * d), (sample(x, z + d) - sample(x, z - d)) / (2 * d)]; // prettier-ignore

// The top of a band of cliff, going up from somewhere in it: { x, y, z, yaw: looking out over the drop } or null.
function ledge(x, z) {
  for (let i = 0; i < 26; i++) {
    const [a, b] = slope(x, z),
      g = hypot(a, b) || 1e-3;
    if (i && g < 1) {
      const [p, q] = slope(x, z, 4),
        s = hypot(p, q) || 1e-3,
        y = sample(x, z),
        yaw = atan2(p, q); // forward is -sin, -cos: down the slope
      return y - sample(x - (p / s) * 8, z - (q / s) * 8) > 6 && water(x, z) < y - 0.5
        ? { x, y, z, yaw }
        : null;
    }
    x += (a / g) * 2.5;
    z += (b / g) * 2.5;
  }
  return null;
}
// Not under trees: they want to see what is coming.
const open = (x, z, r = 5, most = 0.3) =>
  [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => (sample(x + a, z + b), out.hue < most)); // prettier-ignore
// The herd of one square, or null. The mountains are the same in every world, and so is this.
export function herdOf(i, j) {
  const key = i + ',' + j;
  if (found.has(key)) return found.get(key);
  let o = null;
  const h = (k, q) => hash(i * 37 + k, j, 2820 + q);
  if (h(0, 0) < 0.72) {
    const l = [];
    for (let k = 1; k < 420 && l.length < 20; k++) {
      const x = (i + h(k, 1)) * SIDE,
        z = (j + h(k, 2)) * SIDE;
      if (shares(x, z)[VERDURE] < 0.99) continue;
      const y = sample(x, z);
      if (out.rock < 0.3 || y < 130) continue;
      const p = ledge(x, z);
      if (p && p.y > y && open(p.x, p.z) && !l.some(q => hypot(q.x - p.x, q.z - p.z) < 3)) l.push(p);
    }
    // the ledge with most others round it is the middle of where they live
    const near = p => l.filter(q => hypot(q.x - p.x, q.z - p.z) < 110),
      ledges = l.map(near).sort((a, b) => b.length - a.length)[0] ?? [];
    if (ledges.length >= 4) {
      const [c] = ledges,
        meadows = [];
      for (let k = 1; k < 180 && meadows.length < 4; k++) {
        const a = 6.283 * h(k, 3),
          d = 20 + 190 * h(k, 4),
          m = { x: c.x + sin(a) * d, z: c.z + cos(a) * d },
          y = sample(m.x, m.z);
        if (
          out.hue > 0.1 ||
          out.rock > 0.1 ||
          out.rock < -0.05 ||
          y < c.y * 0.6 ||
          Math.abs(y - c.y) > 90 ||
          water(m.x, m.z) > y - 0.5
        )
          continue; // up there, not on the floor of the valley
        if (hypot(...slope(m.x, m.z, 5)) < 0.6 && open(m.x, m.z, 11, 0.1) && !meadows.some(q => hypot(q.x - m.x, q.z - m.z) < 25)) meadows.push(m); // prettier-ignore
      }
      const males = h(0, 5) < 0.35;
      if (meadows.length) o = { id: 'ibex ' + key, x: c.x, y: c.y, z: c.z, males, n: males ? 2 + floor(4 * h(0, 6)) : 4 + floor(5 * h(0, 6)), ledges, meadows }; // prettier-ignore
    }
  }
  found.set(key, o);
  return o;
}
// All whose middle is within r.
export function herdsNear(x, z, r) {
  const l = [];
  for (let i = floor((x - r) / SIDE); i <= floor((x + r) / SIDE); i++)
    for (let j = floor((z - r) / SIDE); j <= floor((z + r) / SIDE); j++) {
      const o = herdOf(i, j);
      if (o && hypot(o.x - x, o.z - z) < r) l.push(o);
    }
  return l;
}

export class Goats extends Ibex {
  constructor(g) {
    super(g.stage, g.vale.homes.U, { h: sample, date: g.date, year: YEAR, rain: () => g.air?.rain ?? 0, herds: herdsNear }, { say: (what, b) => this.#say(what, b) }); // prettier-ignore
    this.g = g;
    this.hunt = true;
    this.gone = id => this.#lost(id).length;
    this.onDead = b => this.#lost(b.of).push(g.date());
    this.onStart = h => {
      if (g.st.seen.ibex || h.near > 90 || !g.shell?.playing) return;
      g.st.seen.ibex = 1;
      g.hint(
        'Wild goats. They watch what is below them, and go up where nobody can follow. Come from above.',
        7,
      );
    };
  }
  #lost(id) {
    const all = (this.g.st.herds ??= {});
    return (all[id] = (all[id] ?? []).filter(d => this.g.date() - d < BACK));
  }
  #say(what, b) {
    const { eye } = this.g.stage,
      dx = b.x - eye.x,
      dz = b.z - eye.z,
      d = hypot(dx, dz),
      far = HEARD[what];
    if (d < 3 * far) cry(this.g.sound, what === 'clash' ? 'knock' : what, b.seed, 1 / (1 + (d / far) ** 2), sin(atan2(dx, -dz) + eye.yaw) * 0.7); // prettier-ignore
  }
  step(dt, v) {
    const { st } = this.g;
    if (shares(st.x, st.z)[VERDURE] < 0.2) return this.hide();
    this.update(dt, st, v);
  }
}
