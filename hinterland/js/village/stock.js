// The animals of Birchholt and Ashcote as the rest of the game sees them: each with a name of its own that stays, whose it is, and what a stranger
// would pay for it. lives/animals.js keeps the books, where hens and goats are only numbers: here every one of them gets a number that is its own.
import { now } from 'record/form.js';
import { PRICE, GROWN, cowGenes } from 'lives/animals.js';
import { merit } from 'base/strain.js';

const KINDS = ['hen', 'cock', 'chick', 'goat', 'kid', 'sheep', 'lamb', 'dog', 'cat'],
  YOUNG = { kid: 'goat', lamb: 'sheep' }; // how they are drawn, only smaller

export class Stock {
  constructor(v) {
    this.v = v;
    this.L = v.L;
    this.b = v.b;
    this.lists = new Map();
  }
  // All that stand in one of the two places today: [{ id, kind, house, h, own, what, young, coat, mark, name }].
  list(s) {
    const { L, b } = this,
      was = this.lists.get(s),
      house = L.rest.house?.[s];
    if (!house) return [];
    if (was?.day === b.day) return was.list;
    const nos = (L.rest.animals.nos ??= {}),
      made = (L.rest.animals.made ??= {}), // what those were born with that the traveller bred: { its name: { genes, coat, she } }
      list = [];
    for (const h of b.members(s)) {
      if (!b.members(h).length) continue;
      const at = house[h] ?? 0,
        dye = x => ((house[x] ?? 7) * 5 + 3) % 16; // the colour that household wears
      for (const k of KINDS) {
        const n = L.has(h, k),
          key = `${h}.${k}`;
        if (!n && !nos[key]) continue;
        const l = (nos[key] ??= [0]); // the next number, then those that are there
        while (l.length - 1 < n) l.push(l[0]++);
        if (l.length - 1 > n) l.length = n + 1;
        for (const i of l.slice(1)) list.push({ id: `${key}.${i}`, kind: YOUNG[k] ?? k, what: k, h, own: h, house: at, young: YOUNG[k] ? 0.55 : 0, mark: ['goat', 'sheep'].includes(k) ? dye(h) : -1, ...made[`${key}.${i}`] }); // prettier-ignore
      }
      for (const t of L.animals.kept(h)) {
        const o = now(t.own),
          old = L.animals.age(t) / GROWN;
        list.push({ id: t.id, kind: 'cow', what: t.id, h, own: o, house: at, young: old < 1 ? 0.45 + 0.55 * old : 0, coat: t.more.coat, genes: cowGenes(t), name: t.name, bull: t.more.bull, mark: o?.[0] === 'h' && b.place(o) === s ? dye(o) : -1 }); // prettier-ignore
      }
    }
    this.lists.set(s, { day: b.day, list });
    return list;
  }
  // How many of each there are now, for the sums of the day: not those of this morning.
  many(s) {
    const { L, b } = this,
      n = {};
    for (const h of b.members(s)) {
      if (!b.members(h).length) continue;
      for (const k of KINDS) if (!YOUNG[k]) n[k] = (n[k] ?? 0) + (L.has(h, k) || 0);
      n.cow = (n.cow ?? 0) + L.animals.kept(h).filter(t => L.animals.age(t) >= GROWN).length;
    }
    return n;
  }
  // Who to speak to about it.
  owner(o) {
    const { L, b } = this,
      h = o.own?.[0] === 'h' && b.is(o.own) && b.members(o.own).length ? o.own : o.h;
    return b.is(h) && b.members(h).length ? L.head(h) : null;
  }
  // What they would take for it from the traveller; null if they would not sell.
  price(o) {
    const { L, b } = this,
      p = this.owner(o);
    if (!p || L.feel(p, L.you) < -0.25) return null;
    const v = 1.15 - 0.25 * L.feel(p, L.you);
    if (o.kind !== 'cow')
      return ['dog', 'cat'].includes(o.kind)
        ? null
        : Math.ceil((PRICE[o.what] ?? 5) * v * (o.genes ? merit(o.kind, o.genes) : 1));
    // Nobody parts with their only cow, unless they have to.
    const all = L.animals.owned(o.own).length;
    if (o.own?.[0] !== 'h' || (all < 2 && L.has(o.own, 'coin') > 12)) return null;
    return Math.ceil(
      PRICE[o.young ? 'calf' : 'cow'] *
        merit('cow', o.genes) *
        v *
        (all < 3 ? 1.25 : 1) *
        (b.day % 96 < 24 ? 0.9 : 1),
    );
  }
  #gone(o) {
    const l = this.L.rest.animals.nos?.[`${o.h}.${o.what}`],
      i = l?.indexOf(+o.id.split('.').at(-1), 1) ?? -1;
    if (o.what[0] !== 't' && i > 0) l.splice(i, 1);
    delete this.L.rest.animals.made?.[o.id];
    this.lists.clear();
  }
  // It leaves them. how: 'bought' for coin, 'taken' or 'killed'; seen: whether anybody saw who it was.
  leaves(o, how, { coin = 0, seen = false } = {}) {
    const { L, b } = this,
      p = this.owner(o),
      what = o.young && YOUNG[o.what] ? o.what : o.kind;
    if (!p) return false;
    let e = null;
    if (how === 'bought') {
      if (o.kind === 'cow')
        e = b.tell('soldcow', { by: p, to: L.you, what: o.id, n: coin, place: b.place(p), w: 2 });
    } else if (seen) e = L.did('theft', p, { what, n: 1, seen: 0.7 });
    else {
      e = b.tell('strayed', { to: o.h, what, n: 1, place: b.place(p), w: 1 });
      for (const q of b.members(L.home(p))) if (L.age(q) > 5) L.hear(q, e);
    }
    if (!L.animals.leaves(o.h, o.what, coin, e)) return false;
    this.#gone(o);
    return true;
  }
  // Who in that place would give most for one, and how much: [person, coin].
  buyer(s, kind, young, good = 1) {
    const { L, b } = this,
      worth = Math.round((PRICE[kind] ?? 3) * (young ? 0.4 : 0.8) * good),
      p = b.members(s).filter(h => b.members(h).length && L.feel(L.head(h), L.you) > -0.3).sort((x, y) => L.has(y, 'coin') - L.has(x, 'coin') || x.slice(1) - y.slice(1))[0]; // prettier-ignore
    return p && L.has(p, 'coin') >= worth ? [L.head(p), worth] : null;
  }
  // The traveller hands one over: sold, given, or brought back to whoever it was taken from. Says its new name.
  comes(p, { kind, name, coat, young, bull, genes, she }, coin, how) {
    const { L, b } = this,
      h = L.home(p),
      e = coin ? null : L.did(how === 'back' ? 'brought' : 'gave', p, { what: kind, n: 1, seen: 0.4 }),
      what = young ? ({ goat: 'kid', sheep: 'lamb' }[kind] ?? kind) : kind,
      id = L.animals.comes(h, { kind: what, name, coat, bull, genes, age: young ? 40 : undefined }, coin, e);
    this.lists.clear();
    if (kind === 'cow') {
      if (coin) for (const q of b.members(h)) L.hear(q, b.tell('soldcow', { by: L.you, to: p, what: id, n: coin, place: b.place(p), w: 1 })); // prettier-ignore
      return id;
    }
    this.list(b.place(h));
    const got = `${h}.${what}.${L.rest.animals.nos[`${h}.${what}`].at(-1)}`;
    if (genes) {
      (L.rest.animals.made ??= {})[got] = { genes, ...(coat !== undefined && { coat }), ...(she !== undefined && { she }) }; // prettier-ignore
      this.lists.clear();
    }
    return got;
  }
  // What a household would sell to eat: [{ what, words, n, price, food }].
  wares(h) {
    const { L } = this,
      l = [];
    if (L.has(h, 'eggs') >= 4) l.push({ what: 'eggs', words: 'four eggs', n: 4, price: 2, food: 1 });
    if (L.has(h, 'milk') >= 3) l.push({ what: 'milk', words: 'a jug of milk', n: 2, price: 2, food: 1 });
    if (L.has(h, 'cheese') >= 3) l.push({ what: 'cheese', words: 'a cheese', n: 3, price: 5, food: 3 });
    return l;
  }
}
