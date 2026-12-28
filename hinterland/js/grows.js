// What grows: the valley's plants and the forest's, each in its own land, and both a little way over the border.
import { KINDS as VALE, PALM, Grove } from 'base/trees.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/world.js';
import { foliage } from 'base/foliage.js';
import { Understorey } from 'base/understorey.js';
import { swept } from 'base/things.js';
import { plant as vale, growing as meadow } from 'valley/js/grows.js';
import { plant as wood, elders, growing as floor, underfoot, KINDS as WOOD } from 'weald/js/grows.js';
import { shares, ASHLAR, VERDURE, WEALD } from './lands.js';
import { sample, out } from './map.js';
import { tidy } from './steading.js';
import { oasesNear } from './oasis.js';

const N = VALE.length;
const BLOOMS = ['flowers', 'spring']; // what is only there while it is warm
export const yearOf = date => (((date % YEAR) + YEAR) % YEAR) / YEAR; // 0..1 from the first of spring
function plant(x, z, a, b) {
  const w = shares(x, z),
    v = w[VERDURE],
    f = w[WEALD];
  if (v + f < 0.05) return null;
  const inValley = f <= 0 || (v > 0 && hash(Math.round(x * 3), Math.round(z * 3), 720) < v / (v + f));
  if (inValley) return vale(x, z, a, b);
  const t = wood(x, z, a, b);
  if (t) t.kind += N;
  return t;
}
const palms = (x, z, size) =>
  oasesNear(x + size / 2, z + size / 2, size + 60).flatMap(o =>
    o.palms
      .filter(p => p.x >= x && p.x < x + size && p.z >= z && p.z < z + size)
      .map(p => ({ x: p.x, z: p.z, y: sample(p.x, p.z) - 0.25, s: p.size, kind: N + WOOD.length })),
  );
const old = (x, z, size) => {
  const w = shares(x + size / 2, z + size / 2);
  if (w[ASHLAR] > 0.5) return palms(x, z, size);
  return w[WEALD] > 0.5
    ? elders(x, z, size)
        .filter(e => shares(e.x, e.z)[WEALD] > 0.99)
        .map(e => ({ ...e, kind: e.kind + N }))
    : [];
};
export const forest = (stage, far) =>
  new Grove(stage, { plant, also: old, far, spacing: 7.4, kinds: [...VALE, ...WOOD, PALM] });
export function growing(stage) {
  const { value: Y } = stage.U.uYear,
    warmth = () => (1 - Y.y) * (1 - 0.6 * Y.x);
  const sets = [
    [VERDURE, meadow(stage)],
    [WEALD, floor(stage)],
  ];
  // An oasis has the forest's grass and reeds, since that is what they are.
  const { grass, mid, reeds } = sets[1][1],
    wet = reeds.only,
    { eye } = stage;
  reeds.only = (x, z) => wet(x, z) || oasesNear(x, z, 140).length > 0;
  // k: how much of it all is drawn. Nothing at all is worked out for plants that belong somewhere else.
  return {
    sets,
    share(w, k) {
      for (const [land, set] of sets)
        for (const n in set) {
          set[n].amount = k * (w[land] > 0.02 ? w[land] / (w[VERDURE] + w[WEALD]) : 0) * (BLOOMS.includes(n) ? warmth() : 1); // prettier-ignore
          set[n].quiet = w[land] <= 0.02;
        }
      if (w[ASHLAR] > 0.9 && oasesNear(eye.x, eye.z, 170).length)
        for (const c of [grass, mid, reeds]) Object.assign(c, { amount: k, quiet: false });
    },
  };
}
// What the forest drops and what lives on it, in the forest's own land. lying: the things of the wood, for its dead trunks and stumps.
export function floorOf(g, lying) {
  const { stage, grove, sky, eye, U } = g,
    year = () => yearOf(g.date()),
    under = new Understorey(stage, {
      grove,
      kind: t => (t.kind < N ? null : WOOD[t.kind - N].name),
      sample,
      out,
      dead: (x, z, r) => (shares(x, z)[WEALD] > 0 ? lying.near(x, z, r) : []),
      year,
      day: () => Math.min(1, Math.max(0, sky.sun.y * 5 - 0.5)) * (1 - g.air.rain),
      clear: (x, z) => !swept.test(x, z) && !tidy(x, z),
    });
  stage.before.push(() => {
    const w = shares(eye.x, eye.z);
    under.quiet = w[WEALD] <= 0.02;
    foliage(year(), U.uYear.value);
    underfoot(U, eye.x, eye.z, year(), w[WEALD] / (w[VERDURE] + w[WEALD] + 1e-6));
  });
  return under;
}
