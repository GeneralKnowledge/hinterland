// Where the deer of the forest live, and how many the land feeds: a herd in some squares of 420 m, where there is grass and nobody lives near.
import { hash } from 'base/random.js';
import { glade } from 'weald/js/land.js';
import { shiresNear, brook } from 'weald/js/shire.js';
import { shares, WEALD } from './lands.js';
import { loneNear } from './lone.js';
import { DAM } from './beavers/pond.js';
import { gathered } from './map.js'; // which also tells lone.js where the roads go

export const SQUARE = 420;
// One herd lives by the beavers' brook, and drinks at their pond: up the valley from the dam, where the bank is flat.
const POND = { x: DAM.x - 84, z: DAM.z - 46 };
export function herdAt(i, j) {
  if (i === Math.floor(DAM.x / SQUARE) && j === Math.floor(DAM.z / SQUARE)) return { ...POND };
  if (hash(i, j, 951) > 0.6) return null;
  for (let k = 0; k < 12; k++) {
    const x = (i + 0.1 + 0.8 * hash(i, j, 960 + k)) * SQUARE,
      z = (j + 0.1 + 0.8 * hash(j, i, 960 + k)) * SQUARE;
    if (
      glade(x, z) > 0.8 &&
      gathered.at(x, z) < 0.05 && // hunted out
      shares(x, z)[WEALD] > 0.9 &&
      brook(x, z).d > 25 &&
      shiresNear(x, z, 10).every(o => o.places.every(p => Math.hypot(p.x - x, p.z - z) > 190))
    )
      return { x, z };
  }
  return null;
}
// For base/stock.js: the squares from (i0, j0) to (i1, j1) that have a herd, who hunts there, and which are next to each other. How many live in one is
// what beasts.js puts there: three to five hinds with their calves, or one to three stags. A hunter goes as far as an hour's walk from the hut and
// shares the days between the herds within that.
export function squares(i0, j0, i1, j1, reach = 900) {
  const l = [],
    huts = new Map();
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      const at = herdAt(i, j);
      if (!at) continue;
      const near = loneNear(at.x, at.z, reach).filter(o => o.kind === 'hunt');
      for (const o of near) huts.set(o.id ?? `${o.x},${o.z}`, (huts.get(o.id ?? `${o.x},${o.z}`) ?? 0) + 1);
      l.push({
        id: `${i},${j}`,
        ...at,
        room: hash(i, j, 928) < 0.24 ? 2 : 6.4,
        near: near.map(o => o.id ?? `${o.x},${o.z}`),
        wolves: 0.4 + 0.6 * hash(i, j, 944),
        next: [`${i - 1},${j}`, `${i + 1},${j}`, `${i},${j - 1}`, `${i},${j + 1}`],
      });
    }
  for (const q of l) q.hunters = q.near.reduce((a, id) => a + 1 / huts.get(id), 0);
  return { list: l, huts: huts.size };
}
