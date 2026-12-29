// Ice on Hinterland's still water, in the woods: the meres, the fens, the beavers' pond and the slow edge of a brook. When and how much is base/frost.js. Ducks and swans keep
// a hole open wherever they stay, and the beavers one by their lodge. Thick ice carries whoever walks on it; while it breaks up it carries nobody.
//   g.ice.at(x, z)     0..1, how much of the water there is ice; g.ice.holds(x, z); g.ice.open(x, z): whether a duck can swim there
//   g.ice.shown = { line: -400, gone: 0 }   so and not otherwise, for a film or a picture, until it is null again
import { frosts, frozen, thick, iced } from 'base/frost.js';
import { chill } from 'base/snow.js';
import { mere, fen } from 'weald/js/shire.js';
import { YEAR } from 'base/season.js';
import { held, lodge, now as pond } from './beavers/pond.js';
import { waters } from './waterfowl.js';
import { sample, water } from './map.js';

const { hypot, min } = Math,
  SEEN = 150;
// Whether water stands still there: a brook does not freeze over.
export function still(x, z) {
  if (held(x, z) !== null) return true;
  const { m, e } = mere(x, z);
  if (m && e < m.r + 12) return true;
  const { f, e: by } = fen(x, z);
  return !!f && by < f.r + 4;
}
export class Ice {
  constructor(g) {
    Object.assign(this, { g, holes: [], t: 0, shown: null, now: frosts(g.date(), g.st.seed) });
    this.card = iced(g.stage);
  }
  get any() {
    return this.now.line < 1000;
  }
  hole(x, z) {
    let d = 99;
    for (const h of this.holes) d = min(d, hypot(x - h.x, z - h.z) - h.r);
    return d;
  }
  at(x, z) {
    if (!this.any || !still(x, z)) return 0;
    const y = water(x, z);
    return thick(frozen(this.now, x, z, y), y - sample(x, z), this.hole(x, z));
  }
  holds(x, z) {
    return this.any && this.now.gone < 0.3 && this.hole(x, z) > 1.4 && this.at(x, z) > 0.9;
  }
  open(x, z) {
    return !this.any || this.now.gone > 0.7 || this.hole(x, z) < -0.7 || this.at(x, z) < 0.3;
  }
  // Where the line has to be for the water at a place to have so much ice left, u 0..1 of the way from all of it to none.
  goes(x, z, u) {
    return water(x, z) + chill(x, z) - 115 + 140 * u;
  }
  update(dt) {
    if ((this.t -= dt) > 0) return;
    this.t = this.shown ? 0 : 0.5;
    const { g } = this,
      { eye } = g.stage;
    this.now = this.shown ?? frosts(g.date(), g.st.seed);
    this.holes = [];
    if (this.any) {
      const winter = +((g.date() % YEAR) / YEAR > 0.72);
      for (const p of waters(g, eye.x, eye.z, SEEN, winter))
        if (p.ducks || p.swans) this.holes.push({ x: p.x, z: p.z, r: min(0.6 * p.r, 3 + 0.35 * (p.ducks + 2 * p.swans)) }); // prettier-ignore
      const l = pond.built > 0.4 && lodge();
      if (l && hypot(l.x - eye.x, l.z - eye.z) < SEEN) this.holes = [...this.holes.slice(0, 4), { x: l.x, z: l.z, r: l.r + 1.6 }]; // prettier-ignore
    }
    this.card.set(this.now, this.holes);
  }
}
