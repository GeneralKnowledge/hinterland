// Mice and rats in what a household has put by, and how it gets rid of them: with a cat. They come where there is something to eat and no cat, in autumn and winter
// above all, and what they eat is really gone. Whoever has a cat loses them within some days, wherever the cat is from: a neighbour's kitten, a stray, or one that the
// traveller brought. Traps only keep them down. And whoever would like an animal begs for one, a child or a husband or wife, sooner when there are mice; whoever decides
// says yes or no, by what they are like, what is in the chest, and how often they have been asked.
// Kept in rest.pests, only after begin():
//   at    { household: { kind: 'mice' or 'rats', n, e: the deed in which it was noticed or null, eaten, traps, cat: the day there was one, by: the deed it came by } }
//   begs  { household: { p: who begs, to: whom, what, n: times, e, next: the day they ask again, due: the day they want an answer by (of whoever is played) } }
//   rest  { household: the day until which nobody begs there }
import { now } from '../record/form.js';
import { DAILY } from './days.js';
import { PRICE } from './animals.js';

const { max, min, floor, round } = Math,
  EATS = 0.05, // meals a day for each of them
  SEEN = 5, // so many, and somebody notices
  WAITS = 14, // days somebody who is played has to answer
  ASKS = 4, // times, and then it is over, one way or the other
  LARDER = ['grain', 'flour', 'bread', 'cheese'],
  PETS = ['cat', 'dog'];
DAILY.push('begged', 'saidno', 'settraps');

export class Pests {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get r() {
    return this.L.rest?.pests;
  }
  begin() {
    this.L.rest.pests = { at: {}, begs: {}, rest: {} };
  }
  c(of) {
    return this.L.chance('pests ' + of);
  }
  #tell(kind, h, o) {
    const e = this.b.tell(kind, { place: this.b.place(h), w: 1, ...o });
    for (const p of this.b.members(h)) if (this.L.age(p) > 5) this.L.hear(p, e);
    return e;
  }
  store(h) {
    return LARDER.reduce((n, k) => n + this.L.has(h, k), 0);
  }
  // What is the matter at a house, once somebody has noticed: { kind, n, ... } or null.
  of(h) {
    const o = this.r?.at[h];
    return o?.e ? o : null;
  }
  // Who begs whom there for what just now, or null.
  beg(h) {
    return this.r?.begs[h] ?? null;
  }
  step() {
    if (!this.r || !this.L.animals.on) return;
    const { L, b, r } = this,
      homes = L.rest.homes.filter(h => b.is(h) && b.members(h).length);
    for (const k of ['at', 'begs', 'rest']) for (const h in r[k]) if (!homes.includes(h)) delete r[k][h];
    for (const h of homes) {
      this.#eat(h);
      this.#cats(h);
      this.#decides(h);
      this.#begs(h);
    }
  }

  // ---- mice, and cats
  #eat(h) {
    const { L, b, r } = this,
      cat = L.has(h, 'cat') > 0,
      store = this.store(h);
    let o = r.at[h];
    if (!o) {
      const cold = b.day % 96 < 48;
      if (cat || store < 15 || this.c('come') > (cold ? 0.03 : 0.01) * min(1, store / 60)) return;
      o = r.at[h] = { kind: store > 150 || ['miller', 'innkeeper'].includes(b.get(h).trade) ? 'rats' : 'mice', n: 2, e: null, eaten: 0 }; // prettier-ignore
    }
    if (cat) {
      // it looks round for a day, and then it begins
      o.cat ??= b.day;
      if (b.day > o.cat) o.n = floor(o.n * 0.75) - 1;
      if (o.n <= 0) return this.#rid(h, o);
    } else {
      delete o.cat;
      delete o.by;
      o.n = o.traps ? max(2, o.n * 0.9) : min(max(8, min(40, store / 8)), o.n * 1.1);
      o.n = round(o.n * 100) / 100;
      if (store < 3) return void delete r.at[h]; // there is nothing left to stay for
    }
    let eat = floor(o.n * EATS + this.c('eat'));
    for (const k of LARDER) {
      const n = min(eat, floor(L.has(h, k)));
      if (n < 1) continue;
      L.lose(h, k, n);
      o.eaten += n;
      eat -= n;
    }
    if (!o.e && o.n >= SEEN && !cat) o.e = this.#tell('mice', h, { to: h, what: o.kind });
  }
  #rid(h, o) {
    const { L, b, r } = this;
    delete r.at[h];
    if (!o.e) return; // nobody ever knew
    const gift = b.w.events.findLast?.(e => e.kind === 'gave' && e.what === 'cat' && e.day >= b.get(o.e).day && L.home(e.to) === h), // prettier-ignore
      from = o.by ?? gift?.id,
      e = this.#tell('rid', h, { to: h, what: o.kind, n: o.eaten, why: [o.e, from].filter(Boolean) }),
      who = gift?.by ?? (o.by && b.get(o.by).kind === 'gotcat' ? b.get(o.by).to : null);
    // whoever the cat is from is thought of kindly
    if (who && b.is(who)) for (const p of b.members(h)) if (L.age(p) >= 14) L.shift(p, who, gift ? 0.12 : 0.05, e); // prettier-ignore
  }
  // A cat grows old, or goes and is not seen again. In time the mice find out.
  #cats(h) {
    if (!this.L.has(h, 'cat') || this.c('cats') > 1 / 900) return;
    this.L.animals.leaves(h, 'cat');
    this.#tell('catgone', h, { to: h, what: 'cat' });
  }
  // Somebody gets one for the house. Says the deed: from a neighbour whose cat has kittens, or one that belongs to nobody.
  gets(h, p = this.L.head(h), why = null) {
    const { L, b, r } = this,
      o = r.at[h],
      from = L.rest.homes.filter(x => x !== h && b.is(x) && b.members(x).length && L.head(x) !== L.rest.you && b.place(x) === b.place(h) && L.has(x, 'cat') && L.feel(L.head(x), p) > -0.2).sort((x, y) => L.feel(L.head(y), p) - L.feel(L.head(x), p) || x.slice(1) - y.slice(1))[0], // prettier-ignore
      e = this.#tell(from ? 'gotcat' : 'tookcat', h, { by: p, to: from && L.head(from), what: 'cat', why: [why ?? o?.e].filter(Boolean) }); // prettier-ignore
    L.animals.comes(h, { kind: 'cat' });
    if (from) {
      L.hear(L.head(from), e);
      L.meet(p, L.head(from));
    }
    if (o) o.by = e;
    return e;
  }
  // Traps keep them down, and that is all they do.
  traps(h, p = this.L.head(h)) {
    const o = this.r.at[h];
    if (!o || o.traps) return null;
    o.traps = true;
    return this.#tell('settraps', h, { by: p, what: o.kind, why: [o.e].filter(Boolean) });
  }
  // What whoever decides there does about it. Whoever is played decides for themselves.
  #decides(h) {
    const { L, b } = this,
      o = this.of(h),
      p = L.head(h);
    if (!o || L.has(h, 'cat') || p === L.rest.you || L.home(L.rest.you) === h || L.age(p) < 12) return;
    if (b.day - b.get(o.e).day < 2 || this.c('decides') > 0.06) return;
    // somebody who cannot stand cats tries it without one for a good while
    if (!o.traps && L.temper(p).kind < 0.4) this.traps(h, p);
    else if (!o.traps || this.c('decides') < 0.3) this.gets(h, p);
  }

  // ---- begging
  #begs(h) {
    const { L, b, r } = this,
      head = L.head(h),
      mine = L.rest.you && L.home(L.rest.you) === h ? L.rest.you : null;
    let g = r.begs[h];
    if (g) {
      if (!b.is(g.p) || !b.is(g.to) || L.home(g.p) !== h || L.home(g.to) !== h || L.has(h, g.what)) return void delete r.begs[h]; // prettier-ignore
      if (g.due !== undefined) {
        if (b.day > g.due) this.no(h); // that is an answer too
        return;
      }
      if (b.day < g.next) return;
    } else {
      if (L.age(head) < 16 || b.day < (r.rest[h] ?? 0) || this.c('begs') > (this.of(h) && !L.has(h, 'cat') ? 0.06 : 0.004)) return; // prettier-ignore
      const to = mine ?? head,
        l = b.members(h).filter(p => p !== to && !b.get(p).ill && ((L.age(p) >= 4 && L.age(p) < 14) || p === now(b.get(to).wed))), // prettier-ignore
        what = this.of(h) && !L.has(h, 'cat') ? 'cat' : PETS[floor(this.c('begs') * PETS.length)];
      if (!l.length || L.has(h, what)) return;
      g = r.begs[h] = { p: l[floor(this.c('begs') * l.length)], to, what, n: 0 };
    }
    g.n++;
    const o = g.what === 'cat' && this.of(h);
    g.e = this.#tell('begged', h, { by: g.p, to: g.to, what: g.what, n: g.n, why: [g.e, o && o.e].filter(Boolean), ...(o && { more: { for: o.kind } }) }); // prettier-ignore
    if (g.to === L.rest.you) g.due = b.day + WAITS;
    else if (this.#likes(h, g, o)) this.yes(h);
    else this.no(h);
  }
  // Would whoever decides say yes?
  #likes(h, g, mice) {
    const { L } = this,
      t = L.temper(g.to),
      poor = L.lasts(h) < 3 || L.has(h, 'coin') < (g.what === 'cat' ? 0 : PRICE[g.what] + 6);
    return 0.35 * t.kind + 0.4 * max(0, L.feel(g.to, g.p)) + (mice ? 0.35 : 0) + 0.1 * g.n - (poor ? 0.35 : 0) + 0.25 * this.c('likes') > 0.62; // prettier-ignore
  }
  // They may have it. A cat costs nothing. Says the deed.
  yes(h) {
    const { L, b, r } = this,
      g = r.begs[h];
    if (!g) return null;
    const n = min(L.has(h, 'coin'), g.what === 'cat' ? 0 : PRICE[g.what]),
      e = this.#tell('letthem', h, { by: g.to, to: g.p, what: g.what, n, why: [g.e] });
    if (n) b.take(h, L.at.town, 'coin', n);
    if (g.what === 'cat') this.gets(h, g.to, e);
    else L.animals.comes(h, { kind: g.what });
    L.shift(g.p, g.to, 0.15, e);
    this.#over(h);
    return e;
  }
  // They may not. Most ask again, and after that there are children who simply come home with one.
  no(h) {
    const { L, b, r } = this,
      g = r.begs[h];
    if (!g) return null;
    const e = this.#tell('saidno', h, { by: g.to, to: g.p, what: g.what, why: [g.e] });
    L.shift(g.p, g.to, -0.04, e);
    delete g.due;
    g.e = e;
    g.next = b.day + 3 + floor(4 * this.c('again'));
    if (g.n < ASKS) return e;
    if (L.age(g.p) < 14 && L.temper(g.p).bold > 0.4) {
      const k = this.#tell('broughthome', h, { by: g.p, to: g.to, what: g.what, why: [e] });
      L.animals.comes(h, { kind: g.what });
      if (g.what === 'cat' && r.at[h]) r.at[h].by = k;
    }
    this.#over(h);
    return e;
  }
  #over(h) {
    delete this.r.begs[h];
    this.r.rest[h] = this.b.day + 150;
  }
}
