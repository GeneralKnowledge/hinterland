// Marmots on the mountain meadows; how they behave is base/marmots.js, and where their burrows are is habitats.js (kind 'colony'). One that is killed is missing from its
// family as a rabbit is from its warren (st.book.wild.warrens, see Smalls in wilds.js).
import { Marmots } from 'base/marmots.js';
import { cry } from 'base/calls.js';
import { YEAR } from 'base/season.js';
import { shares, VERDURE } from './lands.js';
import { sample } from './map.js';

const { hypot, sin, atan2 } = Math;
export class Colonies extends Marmots {
  constructor(g) {
    super(
      g.stage,
      g.vale.homes.U,
      {
        h: sample,
        date: g.date,
        year: YEAR,
        holes: (x, z, r) => g.habitats?.near('colony', x, z, r) ?? [],
        threats: () => g.rovers?.threats() ?? [],
        fewer: id => g.smalls.land.fewer(id),
        lost: id => g.smalls.land.lost(id),
      },
      {
        say: (what, b) => {
          const { eye } = g.stage,
            [dx, dz] = [b.x - eye.x, b.z - eye.z];
          cry(g.sound, what, 0.5 + 0.5 * b.seed, 1 / (1 + (hypot(dx, dz) / 90) ** 2), sin(atan2(dx, -dz) + eye.yaw) * 0.7); // prettier-ignore
        },
      },
    );
    this.g = g;
    this.hunt = true;
    this.onAlarm = () => {
      if (g.st.seen.marmot || !g.shell?.playing) return;
      g.st.seen.marmot = 1;
      g.hint(
        'A whistle, and something brown went under the ground. Marmots. One of them always keeps watch.',
        6,
      );
    };
  }
  step(dt, v) {
    const { st } = this.g;
    if (shares(st.x, st.z)[VERDURE] < 0.2) return this.hide();
    this.update(dt, st, v);
  }
}
