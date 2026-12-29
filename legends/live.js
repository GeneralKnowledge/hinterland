// A world to tell of: grown through 150 years by history/, and then a town and a village of it lived day by day by lives/, with everything on that the game
// has on, while names.js listens. The same seed and the same number of years give the same world.
import { grow } from '../lives/grow.js';
import { Lives, YEAR } from '../lives/days.js';
import { Book } from '../record/book.js';
import { Names } from './names.js';

export function live(seed, years, said = () => {}) {
  const g = grow(seed),
    L = new Lives(new Book(g.world)),
    { b } = L,
    { town, village } = L.at,
    off = (s, x, z) => [b.get(s).at[0] + x, b.get(s).at[1] + z];
  // Nine thousand people are in this record, not sixty: who has which children is looked up, not searched for.
  const kids = new Map();
  let seen = 0;
  L.kin.children = p => {
    for (; seen < b.w.people.length; seen++) {
      const q = b.w.people[seen];
      for (const x of new Set([q.father, q.mother])) if (x) kids.set(x, [...(kids.get(x) ?? []), q.id]);
    }
    return [...(kids.get(p) ?? [])];
  };
  L.rest.sway = true;
  for (const k of ['animals', 'tempt', 'faith', 'poor', 'omens', 'company', 'feasts']) L[k].begin();
  L.signs.begin(g.seed);
  L.healer.begin(off(town, 400, 300));
  L.law.begin(b.w.places.filter(p => p.end === null && ![town, village].includes(p.id) && ['town', 'city', 'village'].includes(p.kind)).slice(0, 2).map(p => p.name)); // prettier-ignore
  L.graves.begin({ town: off(town, 80, 0), village: off(village, 80, 0) });
  const names = new Names(L);
  for (let y = 0; y < years; y++) {
    for (let d = 0; d < YEAR; d++) {
      L.step();
      names.look();
    }
    said(y + 1);
  }
  return { L, names, seed: g.seed };
}
