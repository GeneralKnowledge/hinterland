// What grows: the valley's plants and the forest's, each in its own land, and both a little way over the border.
import { KINDS as VALE, Grove } from 'base/trees.js';
import { hash } from 'base/random.js';
import { plant as vale, growing as meadow } from 'valley/js/grows.js';
import { plant as wood, elders, growing as floor, KINDS as WOOD } from 'weald/js/grows.js';
import { near } from './steading.js';
import { yards } from './homesteads/yard.js';
import { sample } from './map.js';
import { shares, VERDURE, WEALD } from './lands.js';

const N = VALE.length;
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
  return w[WEALD] > 0.5
    ? elders(x, z, size)
        .filter(e => shares(e.x, e.z)[WEALD] > 0.99)
        .map(e => ({ ...e, kind: e.kind + N }))
    : [];
};
export const forest = (stage, far) =>
  new Grove(stage, { plant, also: old, far, spacing: 7.4, kinds: [...VALE, ...WOOD] });
export function growing(stage) {
  const sets = [
    [VERDURE, meadow(stage)],
    [WEALD, floor(stage)],
  ];
  // k: how much of it all is drawn. Nothing at all is worked out for plants that belong somewhere else.
  return {
    sets,
    share(w, k) {
      for (const [land, set] of sets)
        for (const n in set) {
          set[n].amount = k * (w[land] > 0.02 ? w[land] / (w[VERDURE] + w[WEALD]) : 0);
          set[n].quiet = w[land] <= 0.02;
        }
    },
  };
}
