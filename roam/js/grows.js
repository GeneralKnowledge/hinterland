// What stands where: which tree, by what the map says lies there, how high it is and how near the water.
import { KINDS, PALM, ACACIA, Grove } from 'base/trees.js';
import { noise, hash, smooth } from 'base/random.js';
import { COVER } from 'grown/js/cover.js';
import { sample, out, river, kindAt, coldAt } from './land.js';

const OAK = 0,
  BEECH = 1,
  FIR = 2,
  WILLOW = 3,
  DATE = 4,
  THORN = 5;
// a, b: chance.
export function plant(x, z, a, b) {
  const y = sample(x, z),
    { hue, rock, water } = out;
  if (rock > 0.32 || rock < -0.06 || water > -1e8) return null;
  const e = 30 * noise(x / 60, z / 60, 64),
    kind = kindAt(x + e, z - e),
    arid = hue < 0 ? Math.min(1, -hue / 1.45) : 0,
    r = river(x, z),
    dr = r ? r.d - r.w : 1e9,
    old = hash(Math.round(x * 7), Math.round(z * 7), 63);
  let what,
    size = 0.62 + 0.62 * old ** 1.4;
  if (arid > 0.02 || kind === COVER.steppe || kind === COVER.sand) {
    if (dr < 45 && a < 0.2 * smooth(45, 14, dr) && dr > 1) ((what = kind === COVER.steppe ? WILLOW : DATE), (size = 0.7 + 0.5 * old));
    else if (kind === COVER.steppe && a < 0.05 * smooth(-0.1, 0.5, noise(x / 170, z / 170, 65)) + 0.004) ((what = THORN), (size = 0.75 + 0.5 * old));
    else return null;
  } else {
    const clump = 0.62 + 0.6 * noise(x / 41, z / 41, 61),
      lone = hue > 0.01 && a > 0.992;
    if (a > hue * clump * 1.05 && !lone) return null;
    const patch = noise(x / 150, z / 150, 62),
      cold = coldAt(x, z);
    if (dr < 14) what = WILLOW;
    else if (kind === COVER.pine) what = b < 0.9 ? FIR : BEECH;
    else if (b < 0.45 * smooth(11, 6, cold)) what = FIR;
    else what = patch > 0.1 ? (b < 0.65 ? BEECH : OAK) : b < 0.8 ? OAK : BEECH;
    if (lone) size *= 1.25;
    size *= 1 - 0.4 * smooth(5, 1.5, cold);
  }
  const d = 2.5,
    slope = Math.hypot(sample(x + d, z) - y, sample(x, z + d) - y) / d;
  if (slope > 1.1) return null;
  return { kind: what, size, y: y - 0.2 - 0.5 * slope };
}
export const forest = (stage, far) => new Grove(stage, { plant, far, kinds: [...KINDS, PALM, ACACIA] });
