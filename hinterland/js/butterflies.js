// Where butterflies fly in Hinterland, and when: anywhere green, on a dry bright day. What they do there is base/butterflies.js.
import { Butterflies } from 'base/butterflies.js';
import { yearOf } from './grows.js';
import { TOUCH } from 'base/stage.js';
import { shares, ERG, ASHLAR } from './land.js';
import { sample, out, water } from './map.js';

export const butterfliesOf = g =>
  new Butterflies(
    g.stage,
    {
      h: sample,
      year: () => yearOf(g.date()),
      warm: () =>
        Math.min(1, Math.max(0, g.sky.sun.y * 5 - 0.5)) * (1 - Math.min(1, 1.5 * (g.air?.rain ?? 0))),
      place(x, z) {
        const w = shares(x, z);
        if (w[ERG] + w[ASHLAR] > 0.4) return null;
        const y = sample(x, z);
        if (Math.abs(out.rock) > 0.2 || water(x, z) > y || g.solidAt(x, y + 0.5, z)) return null;
        return Math.min(1, g.grove.about(x, z, 11).length / 5);
      },
    },
    { many: TOUCH ? 9 : 18 },
  );
