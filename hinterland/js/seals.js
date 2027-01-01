// Seals on the coast in the west; how they live is base/seals.js. A few of the places coast.js knows have them, the same ones always: sand banks that the tide
// leaves dry, and flat rocks not too high above it. Only to look at: nobody hunts them, and nothing of them is kept.
import { Seals, down } from 'base/seals.js';
import { cry } from 'base/calls.js';
import { own } from 'base/herds.js';
import { YEAR } from 'base/season.js';
import { sample } from './map.js';
import { sea, shore, LAST, MEAN } from './coast.js';

const { hypot, sin, atan2, floor } = Math,
  LOW = MEAN - 1.9, // as far as the tide ever goes, and as high
  TOP = MEAN + 1.9;
// The places near somebody that have seals, nearest first. No two within 260 metres of one another: the one with the smaller number has them.
const known = new Map();
const share = p => own(p.id, 3341),
  // not too high for a seal, and with a way down to the sea even at the lowest water
  fit = p => p.id.startsWith('bank') || (p.y < MEAN + 2.3 && down({ h: sample }, p, p.yaw, LOW) !== null);
function has(p) {
  let q = known.get(p.id);
  if (q === undefined) {
    const bank = p.id.startsWith('bank');
    q = null;
    if (share(p) < 0.16 && fit(p)) {
      const rivals = [...sea.near('bank', p.x, p.z, 260), ...sea.near('ledge', p.x, p.z, 260)];
      if (!rivals.some(o => share(o) < share(p) && fit(o)))
        q = { ...p, kind: bank ? 'bank' : 'ledge', n: bank ? 5 + floor(6 * own(p.id, 3342)) : 2 + floor(3 * own(p.id, 3342)), pups: bank }; // prettier-ignore
    }
    if (known.size > 4000) known.clear();
    known.set(p.id, q);
  }
  return q;
}
export const sealed = (x, z, r) =>
  [...sea.near('bank', x, z, r), ...sea.near('ledge', x, z, r)].map(has).filter(Boolean);

// Where they lie there are no loose stones: hundreds of them have pushed the sand smooth (for base/scatter.js).
export const lain = (x, z) => x < LAST && shore(x, z) < 80 && sealed(x, z, 17).some(p => p.kind === 'bank');

export class Shoreseals extends Seals {
  constructor(g) {
    super(
      g.stage,
      g.vale.homes.U,
      {
        h: sample,
        level: sea.level,
        low: LOW,
        top: TOP,
        date: g.date,
        year: YEAR,
        places: sealed,
        inWay: (...a) => g.stage.inWay?.(...a) ?? [],
      },
      {
        say: (what, b) => {
          const { eye } = g.stage,
            [dx, dz] = [b.x - eye.x, b.z - eye.z];
          if (g.inside() || what === 'splash') return;
          cry(g.sound, what, 0.5 + 0.5 * b.seed, 0.8 / (1 + (hypot(dx, dz) / 60) ** 2), sin(atan2(dx, -dz) + eye.yaw) * 0.7); // prettier-ignore
        },
      },
    );
    this.g = g;
  }
  step(dt, v) {
    const { st, inside } = this.g;
    if (st.x > LAST || shore(st.x, st.z) > 520 || inside()) return this.hide();
    this.update(dt, st, v);
  }
}
