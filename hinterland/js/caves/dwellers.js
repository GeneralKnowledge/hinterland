// Who lives in the caves of the valley, and which of them: a few bears by the dens, bats in the dark rooms, and level ground before a dry cave for
// people who were sent away (outcasts.js), who live inside (lodgers.js). Most caves have nobody. How bears and bats behave out of doors is base/wild.js's; asleep inside, they are here.
import { Mason } from 'base/blocks.js';
import { egg, skin, all } from 'base/forms.js';
import { hash, noise3 } from 'base/random.js';
import { valeVillages as homes } from '../land.js';
import { ask } from '../lone.js';
import { sample, water } from '../map.js';
import { caves } from './where.js';

const RANGE = 900, // one bear at most in a square of this many metres, as in base/wild.js
  FUR = 105,
  MUZZLE = 106,
  WING = 107,
  NOSE = 108,
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  steep = (x, z) => Math.hypot(sample(x + 1.5, z) - sample(x - 1.5, z), sample(x, z + 1.5) - sample(x, z - 1.5)) / 3, // prettier-ignore
  drowned = (x, z) => water(x, z) > sample(x, z) - 0.1;
export const COLOURS = {
  [FUR]: [0.075, 0.048, 0.03],
  [MUZZLE]: [0.2, 0.15, 0.1],
  [NOSE]: [0.012, 0.01, 0.01],
  [WING]: [0.06, 0.045, 0.035],
};

// Where an animal on four legs would rather not go.
export const rough = (x, z) => drowned(x, z) || steep(x, z) > 0.95;
// A place r metres before the first mouth of a cave.
const before = (c, r) => {
  const [d] = c.plan.doors;
  return { x: c.o.x + d.x - Math.sin(d.yaw) * r, z: c.o.z + d.z - Math.cos(d.yaw) * r };
};
// How much of the ground round there can be walked on, 0..1.
function easy(at) {
  let n = 0;
  for (let i = 0; i < 24; i++) {
    const r = 12 + 11 * (i % 4),
      a = i * 0.77;
    n += !rough(at.x + Math.sin(a) * r, at.z + Math.cos(a) * r);
  }
  return n / 24;
}

let living = null;
// The dens that have a bear, by square: { id, c: the cave, x, z: what it roams about, cubs }.
export function bears() {
  if (living) return living;
  living = new Map();
  for (const c of caves) {
    if (c.kind !== 'den') continue;
    const at = before(c, 24),
      key = Math.floor(at.x / RANGE) + ',' + Math.floor(at.z / RANGE);
    if (hash(...key.split(',').map(Number), 2230) > 0.6) continue;
    if (homes.some(h => far(h, at) < 300) || ask.road(at.x, at.z) < 90 || easy(at) < 0.75) continue;
    const k = hash(c.seed, 1, 2231),
      was = living.get(key);
    if (!was || k < was.k) living.set(key, { id: 'cave ' + key, c, ...at, k, cubs: hash(c.seed, 2, 2231) < 0.45 ? 1 : 0 }); // prettier-ignore
  }
  return living;
}
let fronts = null;
// The dry caves people could live in, by the level ground before each: 'x,z' -> { at: [x, z], c }. That ground is where lives/law.js believes their fire to be.
function dry() {
  return (fronts ??= new Map(
    caves
      .filter(c => c.kind === 'dry')
      .map(c => ({ c, ...before(c, 9) }))
      .filter(at => {
        const h = sample(at.x, at.z);
        for (let k = 0; k < 8; k++) {
          const x = at.x + 6 * Math.cos(k * 0.7854),
            z = at.z + 6 * Math.sin(k * 0.7854);
          if (Math.abs(sample(x, z) - h) > 2.4 || drowned(x, z)) return false;
        }
        return ask.road(at.x, at.z) > 60 && [...bears().values()].every(b => far(b, at) > 250);
      })
      .map(({ x, z, c }) => [Math.round(x), Math.round(z), c])
      .map(([x, z, c]) => [x + ',' + z, { at: [x, z], c }]),
  ));
}
export const camps = () => [...dry().values()].map(o => o.at);
// The cave behind that ground, or null.
export const behind = (x, z) => dry().get(x + ',' + z)?.c ?? null;

// A bear curled up with its chin on its paw, x, y, z on the ground under its middle, its face towards yaw.
export function curled(x, y, z, yaw, size, seed) {
  const both = f => [-1, 1].map(f),
    head = [-0.08, 0.27, -0.62],
    nose = [-0.1, 0.17, -0.97],
    parts = [
      egg([0.3, 0.24, 0.3], [0.5, 0.42, 0.46]), // rump
      egg([-0.22, 0.24, 0.34], [0.46, 0.38, 0.4]),
      egg([0.42, 0.26, -0.12], [0.38, 0.4, 0.46]), // back
      egg([0.16, 0.3, -0.3], [0.38, 0.38, 0.34]), // shoulders
      egg(head, [0.21, 0.19, 0.22]),
      egg([-0.1, 0.19, -0.82], [0.105, 0.09, 0.17]), // muzzle
      ...both(s => egg([head[0] + s * 0.17, 0.44, -0.55], [0.075, 0.085, 0.045])),
      egg([-0.36, 0.06, -0.66], [0.13, 0.1, 0.34]), // a forepaw on each side of the chin, and a hind one
      egg([0.22, 0.05, -0.74], [0.12, 0.09, 0.28]),
      egg([-0.56, 0.08, 0.02], [0.17, 0.12, 0.34]),
    ],
    { geometry: g } = all(
      skin({
        seed,
        cell: 0.05,
        melt: 0.07,
        most: 0.08,
        floor: 0,
        // hair that lies in tufts, long on the back and short on the face
        rough: (a, b, c) => (c < -0.5 ? 0.3 : 1) * (0.03 * noise3(a * 13, b * 5, c * 13, seed) + 0.018 * noise3(a * 27, b * 9, c * 27, seed + 1)), // prettier-ignore
        parts,
        mark: ([a, b, c]) => {
          const at = (q, r) => Math.hypot(a - q[0], b - q[1], c - q[2]) < r;
          if (at(nose, 0.075) || both(s => at([head[0] + s * 0.1, 0.33, -0.79], 0.045)).some(Boolean)) return { mat: NOSE }; // prettier-ignore
          return { mat: at([-0.1, 0.17, -0.85], 0.17) ? MUZZLE : FUR };
        },
      }),
    );
  return new Mason(seed).skin(g.scale(size, size, size).rotateY(yaw).translate(x, y, z));
}
// Bats that hang from the roof over x, z, close together: small, dark, folded up.
export function hanging(under, [x, y, z], n, seed) {
  const b = new Mason(seed),
    h = (i, k) => hash(seed + i, k, 2232);
  for (let i = 0; i < n; i++) {
    const a = 6.283 * h(i, 1),
      r = (0.18 + 0.1 * Math.sqrt(n)) * Math.sqrt(h(i, 2)) + (i % 7 ? 0 : 0.8 * h(i, 3)), // a cluster, and a few by themselves
      X = x + Math.cos(a) * r,
      Z = z + Math.sin(a) * r,
      top = under.roof(X, y - 0.6, Z);
    if (top === null) continue;
    const l = 0.085 + 0.03 * h(i, 4),
      o = { mat: WING, course: 0, solid: false, yaw: 6 * h(i, 5) };
    b.block(X, top - l, Z, 0.055, l + 0.04, 0.045, { ...o, tx: 0.55, tz: 0.55 });
    b.block(X, top - l - 0.035, Z, 0.028, 0.04, 0.026, { ...o, tx: 1.2, tz: 1.1 });
  }
  return b;
}
