// What becomes of a building nobody mends. One number, o.worn: 0 as it was built, 1 fallen in; it is never less than a ruin, so whoever comes back
// finds the place, the foot and the chimney, and can raise it again. No drawing in here: works.js and shaped.js ask lost() which piece is gone.
// Days are days of the world, 96 to a year.
import { hash } from './random.js';

export const LEAKS = 0.4, // the first holes in the roof
  OPEN = 0.72, // more hole than roof: no place to sleep any more
  STRAW = 0.76, // the last of the straw is down, before the poles it lay on
  WALLS = 0.82; // the roof is down, and now the walls follow
const YEARS = 2.6, // until a cabin that nobody ever comes back to has fallen in
  SEASON = [1, 0.6, 1.1, 1.6], // spring to winter
  part = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));

// Days that go by over it, all in one season. lived: somebody lives there and mends what breaks. kept: its owner was there lately, and sweeps the snow
// off and shuts the door. season: 0 spring to 3 winter. storm: 0 to 1, how hard it blew.
export function age(worn, days, { lived, kept, season = 0, storm = 0, turf } = {}) {
  if (lived) return worn > 0.12 ? Math.max(0.12, worn - 0.012 * days) : worn;
  const rate = SEASON[season] * (kept ? 0.22 : 1) * (turf ? 0.8 : 1) * (worn > LEAKS ? 1.25 : 1); // once the rain is in, it goes faster
  return Math.min(1, worn + (days * rate) / (YEARS * 96) + 0.05 * storm * (kept ? 0.5 : 1));
}
// Is this piece gone at that age? Whatever is gone once stays gone as it gets older. a: when the first of its kind go, b: when the last have gone.
// n: how often it has been mended before (mended.js): it never breaks in the same places twice.
export const lost = (seed, i, worn, a = LEAKS, b = STRAW, n = 0) =>
  hash(Math.floor(seed * 65521) + n * 4099, i, 1601) < part(worn, a, b) ** 1.3;
export const stage = worn => (worn < 0.2 ? 0 : worn < LEAKS ? 1 : worn < OPEN ? 2 : worn < 1 ? 3 : 4);
// Straw burns away before wood does: how old a roof looks after a fire.
export const straw = (worn, burnt) => (burnt && worn > 0.2 ? Math.min(1, worn + 0.15) : worn);
// Wood it takes to mend it, out of what it took to build it. A foot and a hearth of stone are still good, so even a ruin costs less than a new one.
export const mending = (worn, wood) => (worn < 0.15 ? 0 : Math.max(1, Math.ceil(0.65 * worn * wood)));
