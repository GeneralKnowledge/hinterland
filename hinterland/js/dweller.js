// Who lives in a house of a village, as whoever furnishes it wants to know: indoors.js for the rooms, yards.js for what stands round it, so that both
// are the same family's. Nothing is kept here: it comes from village.js for Birchholt and Ashcote, elsewhere from base/world.js.
import { hash } from 'base/random.js';
import { sexOf } from 'base/clothes.js';
import { lived } from 'base/dwelt.js';
import { colours } from 'base/homes.js';

const { floor, max, min, round } = Math;
export const count = (l, f) => l.reduce((n, v) => n + !!f(v), 0);
// people by age, in years
const ages = l => ({ heads: max(1, l.length), kids: count(l, a => a >= 2 && a < 13), babes: count(l, a => a < 2), old: +l.some(a => a > 58) }); // prettier-ignore
// the same for people, whose ages age() knows, and how many women are among the grown
export const folk = (l, age) => ({ ...ages(l.map(age)), women: count(l, p => age(p) >= 13 && sexOf(p) === 1) }); // prettier-ignore

// How many years ago house i of village h was built. The first is the oldest.
export const ageOf = (h, i) => {
  const { age, x } = h.plots[i];
  if (age !== undefined) return age;
  const old = 28 + 80 * hash(round(h.x), round(h.z), 2107);
  return max(3, old * (1 - (i / h.plots.length) * (0.7 + 0.3 * hash(round(h.x + x), 3, 2107))));
};
// { seed, trade, means, heads (0: it stands empty), kids, babes, old, women, years: how long they have been there, faith, sign, sand,
// people: they themselves, as base/world.js has them }
export function dweller(g, h, i, sand) {
  const q = h.world.s.places[h.id],
    p = h.plots[i],
    u = n => hash(round(h.x + p.x), n, 2023),
    who = { seed: p.seed, sand, means: i ? 0.12 + 0.45 * u(1) : 0.7, years: min(ageOf(h, i), 30 * u(2)), faith: u(3) < 0.5 ? ['mother', 'beast', 'water'][floor(u(4) * 3)] : null, sign: colours(h.world, q.folk).sign }, // prettier-ignore
    V = g.village,
    place = V?.at?.(h.id);
  if (place) {
    // a family of Birchholt or Ashcote
    const { L, b } = V,
      house = L.rest.house?.[place] ?? {},
      home = Object.keys(house).find(k => house[k] % max(1, min(h.plots.length, q.houses)) === i);
    if (home && b.is(home)) {
      const l = b.members(home);
      Object.assign(who, folk(l.map(p => b.get(p)), p => L.age(p.id)), { trade: b.get(home).trade, people: l.map(p => h.world.s.people[V.number(p)]).filter(Boolean) }); // prettier-ignore
      who.brought = L.afar.rooms(home); // what one of them had from a far land (lives/afar.js)
      lived(who, V.past(home));
      if (!l.length) who.heads = 0;
    } else who.heads = 0;
  } else {
    const all = h.world.at(h.id),
      mine = all.filter(p => (p.house ?? (p.partner ? min(p.id, p.partner) : p.parents[0] ? min(...p.parents) : p.id)) % max(1, min(h.plots.length, h.drawn ?? q.houses)) === i); // prettier-ignore
    Object.assign(who, folk(mine, p => h.world.age(p)), { trade: mine.find(p => p.job !== 'child')?.job ?? null, people: mine }); // prettier-ignore
    if (!mine.length) who.heads = 0;
  }
  return who;
}
