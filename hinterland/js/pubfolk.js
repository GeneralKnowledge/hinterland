// Who of a city comes into its tavern for other reasons than thirst (base/cadgers.js): those who have no work and can do something people will pay a beer for, and those who have something
// to sell. Nobody is made up for it; they are some of its thousand (thousand.js), and what is sold was taken out of a pocket in the street (astray.js) or made in a shop nobody came to.
import { hash } from 'base/random.js';
import { shopAt } from './shops.js';

const REGULAR = 705, // the first of the tavern's guests among the thousand
  SLOW = 0.45, // a shop in which so little is done that whoever has it goes round with what they made
  MADE = { carpenter: 'spoon', cooper: 'cup', potter: 'cup', weaver: 'ribbon', mercer: 'ribbon' };
export function company(tavern, T) {
  tavern.who ??= i => T.mind(REGULAR + i);
  tavern.names ??= i => T.nameOf(REGULAR + i);
  const { cadgers: C } = tavern;
  if (!C) return;
  const one = p => ({ id: T.id(p), name: T.houses.person(p).name });
  C.idle = day => {
    const { houses: H } = T,
      l = [];
    void T.hold;
    for (const p of H.of.keys()) {
      if (T.place(p) >= 0 || T.shops.learns(p) || !H.lives(H.house(p))) continue;
      const age = H.age(p);
      if (age < 17 || age > 55) continue;
      // nobody goes every night, and most never
      const n = parseInt(p.replace(/\D/g, ''));
      if (hash(n, 5, 3301) < 0.25 && hash(n, day, 3302) < 0.45) l.push(one(p));
    }
    return l;
  };
  C.sellers = () => {
    void T.hold;
    // whoever took it may have died or gone away since
    const l = T.astray.loot.filter(o => T.ref(o.hands.at(-1)[0])).map(o => ({ ...one(T.ref(o.hands.at(-1)[0])), what: o.what, kept: o.id })); // prettier-ignore
    for (const i in T.shops.s) {
      const what = MADE[T.shops.craft(+i)],
        p = what && T.who(+i);
      if (p && shopAt(+i) && T.shops.busy(+i)[0] < SLOW) l.push({ ...one(p), what, shop: T.shops.craft(+i) });
    }
    return l;
  };
}
