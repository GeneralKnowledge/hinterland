// Being heard and being seen, for whoever would rather not be: how far off a step is heard, how much of somebody is seen from where another stands, and how both
// add up until that one knows. Plain numbers without a picture; whoever is playing and anybody else can be asked about in the same way.
//   steps({ v, low, on, hush })         metres at which a step is only just heard by somebody who stands still and has nothing else to listen to
//   sight({ x, z, yaw }, to, how)       0 to 1, how plainly somebody at the first place sees whoever is at the second
//   wary.of(id), wary.step(dt, …)       how far each of those near by has got with noticing: 0 nothing, 1 they know that somebody is there
// Nobody hears through a gale, and nobody has eyes in the back of their head.
import { smooth } from './random.js';

const { hypot, sin, cos, min, max } = Math,
  LOUD = { stone: 6, gravel: 8, sand: 3.6, mud: 5, grass: 4, leaves: 7.5, snow: 4.6, boards: 6.5, splash: 9 }, // walking, 2.1 m/s
  WALK = 2.1;
// v: metres a second; low: 0 upright, 1 on hands and knees; hush: how much softer than others somebody treads by what they wear, 0 to 1.
export const steps = ({ v, low = 0, on = 'stone', hush = 0 }) =>
  v < 0.05 ? 0 : (LOUD[on] ?? 5) * min(3.2, (v / WALK) ** 1.4) * (1 - 0.35 * low) * (1 - hush);
// What is left of a sound where it is loud anyway, behind a wall, and for somebody asleep. din: 0 a still night, 1 a market day in a downpour.
export const ears = (far, { din = 0, wall = false, asleep = false } = {}) =>
  far * (1 - 0.72 * min(1, din)) * (wall ? 0.4 : 1) * (asleep ? 0.45 : 1);
// The first looks along yaw, as bodies do: -sin, -cos. dark: 0 to 1; low: whoever is seen makes themselves small; asleep and wall see nothing.
export function sight(o, to, { dark = 0, low = 0, asleep = false, wall = false, far = 26 } = {}) {
  if (asleep || wall) return 0;
  const dx = to.x - o.x,
    dz = to.z - o.z,
    d = hypot(dx, dz);
  if (d < 0.01) return 1;
  const ahead = (-sin(o.yaw) * dx - cos(o.yaw) * dz) / d,
    wide = smooth(-0.35, 0.45, ahead), // out of the corner of the eye it is less, behind nothing
    reach = far * (1 - 0.78 * dark) * (1 - 0.3 * low);
  return wide * max(0, 1 - d / reach) ** 0.6;
}
const QUICK = 2.6, // of the two, for somebody right beside
  FORGETS = 0.28; // a second, once there is nothing more to hear
export class Wary {
  constructor() {
    this.k = new Map();
  }
  of(id) {
    return this.k.get(id) ?? 0;
  }
  clear() {
    this.k.clear();
  }
  // l: [{ id, d: how far off, hears: metres, sees: 0 to 1 }], those near by. Whoever is not among them any more has forgotten it.
  step(dt, l) {
    const now = new Map();
    for (const { id, d, hears = 0, sees = 0 } of l) {
      const heard = hears > 0 ? max(0, 1 - d / hears) : 0,
        by = QUICK * max(heard, sees);
      now.set(id, max(0, min(1, this.of(id) + dt * (by > 0.02 ? by : -FORGETS))));
    }
    this.k = now;
    return this;
  }
}
