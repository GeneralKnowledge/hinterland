// What grows: the valley's plants and the forest's, each in its own land, and both a little way over the border.
import { KINDS as VALE, HIGH, PALM, ACACIA, Grove } from 'base/trees.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/world.js';
import { foliage } from 'base/foliage.js';
import { Understorey } from 'base/understorey.js';
import { swept } from 'base/things.js';
import { plant as vale, growing as meadow, HILLS } from 'valley/js/grows.js';
import { plant as wood, elders, growing as floor, underfoot, KINDS as WOOD } from 'weald/js/grows.js';
import { near } from './steading.js';
import { yards } from './homesteads/yard.js';
import { shares, ASHLAR, VERDURE, WEALD } from './lands.js';
import { sample, out } from './map.js';
import { tidy } from './steading.js';
import { oasesNear } from './oasis.js';
import { FAR, steppe } from './steppe.js';

const N = VALE.length,
  TOP = N + WOOD.length + 2; // where the mountains' own trees begin, after the palm and the acacia
const BLOOMS = ['flowers', 'flowersFar', 'spring', 'springFar', 'roses', 'alpine', 'alpineFar', 'boggy']; // what is only there while it is warm
export const yearOf = date => (((date % YEAR) + YEAR) % YEAR) / YEAR; // 0..1 from the first of spring
export const KINDS = [...VALE, ...WOOD, PALM, ACACIA, ...HIGH];
// Where trees have been cut down for good, because people live there: country.js says. r: how far round.
export const felled = { test: () => false };
export function plant(x, z, a, b) {
  if (felled.test(x, z, 1.3 + 3.4 * a)) return null; // most went into the fires; a few were left for the shade
  const w = shares(x, z),
    v = w[VERDURE],
    f = w[WEALD];
  if (v + f < 0.05) return null;
  // High ground belongs to the mountains, whichever land it is counted to: no oak stands in the snow.
  const inValley =
    f <= 0 ||
    sample(x, z) > HILLS ||
    (v > 0 && hash(Math.round(x * 3), Math.round(z * 3), 720) < v / (v + f));
  if (inValley) {
    const t = vale(x, z, a, b);
    if (t && t.kind >= N) t.kind += TOP - N;
    return t;
  }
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
const acacias = (x, z, size) =>
  oasesNear(x + size / 2, z + size / 2, size + FAR).flatMap(o =>
    steppe(o)
      .trees.filter(p => p.x >= x && p.x < x + size && p.z >= z && p.z < z + size)
      .map(p => ({ x: p.x, z: p.z, y: sample(p.x, p.z) - 0.1, s: p.s, kind: N + WOOD.length + 1 })),
  );
// Trees that people left standing, or planted, along the boundaries of their gardens and fields: oaks and birches kept low in the forest, willows in the vale.
const rows = (x, z, size) =>
  near(x, z, size).flatMap(
    o =>
    o.dry
      ? []
      : yards(o)
          .trees.filter(t => t.x >= x && t.x < x + size && t.z >= z && t.z < z + size)
          .map(t => ({ x: t.x, z: t.z, y: sample(t.x, t.z), s: t.s * 1.05, kind: o.node.land === 'wood' ? N + (t.seed < 0.6 ? 0 : 3) : t.seed < 0.45 ? 3 : 0, row: true })), // prettier-ignore
  );
const old = (x, z, size) => [...rows(x, z, size), ...elder(x, z, size)];
const elder = (x, z, size) => {
  const w = shares(x + size / 2, z + size / 2);
  if (w[ASHLAR] > 0.5) return [...palms(x, z, size), ...acacias(x, z, size)];
  return w[WEALD] > 0.5
    ? elders(x, z, size)
        .filter(e => shares(e.x, e.z)[WEALD] > 0.99 && sample(e.x, e.z) < HILLS)
        .map(e => ({ ...e, kind: e.kind + N }))
    : [];
};
export const forest = (stage, far) =>
  new Grove(stage, { plant, also: old, far, spacing: 7.4, kinds: KINDS, beyond: true });
export function growing(stage) {
  const { value: Y } = stage.U.uYear,
    warmth = () => (1 - Y.y) * (1 - 0.6 * Y.x);
  const sets = [
    [VERDURE, meadow(stage)],
    [WEALD, floor(stage)],
  ];
  // An oasis has the forest's grass and reeds, since that is what they are.
  const { grass, mid, reeds, reedsFar } = sets[1][1],
    wet = reeds.only,
    { eye } = stage;
  reeds.only = reedsFar.only = (x, z) => wet(x, z) || oasesNear(x, z, 140).length > 0;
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
        for (const c of [grass, mid, reeds, reedsFar]) Object.assign(c, { amount: k, quiet: false });
    },
  };
}
// What the forest drops and what lives on it, in the forest's own land. lying: the things of the wood, for its dead trunks and stumps.
export function floorOf(g, lying) {
  const { stage, grove, sky, eye, U } = g,
    year = () => yearOf(g.date()),
    under = new Understorey(stage, {
      grove,
      kind: t => WOOD[t.kind - N]?.name ?? null,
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
