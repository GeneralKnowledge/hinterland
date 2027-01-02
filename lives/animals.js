// The animals people keep, and what they are good for. Hens, goats, sheep, dogs and cats are amounts in what a household holds, like grain. A cow is
// somebody: a thing of its own (record/), with a name, whose it is (own) and who keeps and milks it (live). So one can be lent, sold, stolen and inherited,
// and all that is remembered. Cows are few, dear and slow to breed. Whoever keeps one that is somebody else's
// has half of her milk; who lends one to whom, and what they ask for it, is not decided here.
// A world without `rest.animals` has none, and nothing here happens in it.
import { now } from '../record/form.js';
import { found, paint, traits, young } from '../base/strain.js';

const YEAR = 96,
  cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1);
// What one is worth in coin.
export const PRICE = { cow: 90, calf: 30, sheep: 14, lamb: 6, goat: 12, kid: 5, hen: 3, cock: 2, chick: 1, dog: 4, cat: 1, donkey: 45, ox: 75, pig: 16, goose: 4, mule: 80, camel: 110, ferret: 6 }; // prettier-ignore
export const GROWN = 1.5 * YEAR; // when a calf is a cow
const YOUNG = { chick: 'hen', kid: 'goat', lamb: 'sheep' },
  // what each gives a day in autumn, winter, spring and summer, in meals
  EGGS = [0.07, 0.02, 0.1, 0.09],
  MILK = { cow: [1.2, 0.4, 1.9, 1.9], goat: [0.15, 0.03, 0.35, 0.3] },
  MEAT = { hen: 2, chick: 1, goat: 10, sheep: 14, calf: 20, cow: 60 },
  NAMES = ['Daisy', 'Cowslip', 'Bramble', 'Primrose', 'Star', 'Rosy', 'Dun', 'Clover', 'Hazel', 'Blossom', 'Crumple', 'Sorrel', 'Tansy', 'Nettle', 'Buttercup', 'Mallow', 'Berry', 'Plum'], // prettier-ignore
  COATS = 4;

// What a cow was born with (base/strain.js): hers if she was born here, and else what goes with her name.
const MADE = new Map();
export const cowGenes = t =>
  t.more.genes ?? found('cow', `cow ${t.id} ${t.name}`, { coat: t.more.coat, she: !t.more.bull });
const milks = t => {
  const k = `${t.id} ${t.name} ${t.more.coat} ${t.more.genes ?? ''}`;
  if (!MADE.has(k)) {
    if (MADE.size > 500) MADE.clear();
    MADE.set(k, traits('cow', cowGenes(t)).milk);
  }
  return MADE.get(k);
};

export class Animals {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get on() {
    return !!this.L.rest?.animals;
  }
  get all() {
    return this.b.w.things.filter(t => t.kind === 'cow' && t.end === null);
  }
  // The cows a household owns, wherever they stand; and those that stand with it, whoever owns them.
  owned(h) {
    return this.all.filter(t => now(t.own) === h);
  }
  kept(h) {
    return this.all.filter(t => now(t.live) === h);
  }
  age(t) {
    return this.b.day - t.built;
  }
  grown(t) {
    return this.age(t) >= GROWN;
  }
  // All that a household has, in coin: its purse, its stores and its animals.
  wealth(h) {
    const { holds } = this.b.get(h);
    let n = holds.coin ?? 0;
    for (const k in holds) if (k !== 'coin') n += holds[k] * (PRICE[k] ?? 1);
    for (const t of this.owned(h)) n += PRICE[this.grown(t) ? 'cow' : 'calf'];
    return n;
  }

  #chance(of) {
    return this.L.chance('animals ' + of);
  }
  // A part of something is there on some days and not on others.
  #whole(n, of) {
    return Math.floor(n + this.#chance(of));
  }
  #add(h, what, n) {
    const { holds } = this.b.get(h);
    holds[what] = (holds[what] ?? 0) + n;
    if (!holds[what]) delete holds[what];
  }
  #hear(h, e) {
    for (const p of this.b.members(h)) if (this.L.age(p) > 5) this.L.hear(p, e);
  }
  #calf(owner, keeper, born, { bull = false, why = null, mum = null } = {}) {
    const { b } = this,
      took = new Set(this.all.map(t => t.name)),
      free = NAMES.filter(n => !took.has(n)),
      l = free.length ? free : NAMES,
      t = b.add('things', {
        kind: 'cow',
        name: l[Math.floor(this.#chance('names') * l.length)],
        place: b.place(keeper),
        built: Math.round(born),
        why,
        more: { bull, coat: Math.floor(this.#chance('coats') * COATS), calved: null },
      });
    if (mum) {
      // the bull that goes round is the same for the whole place, and another after some years; or one that stands here
      const sire = this.all.find(o => o.more.bull && this.grown(o) && o.place === mum.place);
      t.more.genes = young(cowGenes(mum), sire ? cowGenes(sire) : found('cow', `${mum.place} bull.${Math.floor(b.day / (4 * YEAR))}`, { she: false }), `${t.id} ${t.name}`); // prettier-ignore
      t.more.coat = paint('cow', t.more.genes, !bull).coat;
    }
    b.pass(t.id, 'own', owner, why, why ? 'born' : null);
    b.join(t.id, 'live', keeper, why);
    return t;
  }

  // ---- the beginning: hens nearly everywhere, sheep and goats with the farmers, and three cows in all, two of them with one family.
  begin() {
    const { L, b } = this;
    if (this.on) return;
    L.rest.animals = { brood: {} };
    const homes = L.rest.homes.filter(h => b.members(h).length),
      farm = h => b.get(h).trade === 'farmer',
      some = (a, z) => a + Math.floor(this.#chance('begin') * (z - a + 1)),
      give = (h, what, n) => n > 0 && this.#add(h, what, n);
    for (const h of homes) {
      const f = farm(h),
        c = this.#chance('begin');
      if (f || c < 0.65) {
        give(h, 'hen', f ? some(5, 8) : some(2, 5));
        give(h, 'cock', +(f || c < 0.2));
      }
      if (f ? this.#chance('begin') < 0.75 : this.#chance('begin') < 0.25)
        give(h, 'goat', f ? some(2, 3) : 1);
      if (f && this.#chance('begin') < 0.6) give(h, 'sheep', some(4, 7));
      if (f || this.#chance('begin') < 0.4) give(h, 'dog', 1);
      if (['miller', 'innkeeper', 'baker'].includes(b.get(h).trade) || L.rest.bakers.includes(h) || this.#chance('begin') < 0.35) give(h, 'cat', 1); // prettier-ignore
    }
    if (!homes.some(h => L.has(h, 'sheep')) && homes.some(farm)) give(homes.find(farm), 'sheep', 5);
    const rich = [...homes].sort((x, y) => this.wealth(y) + (farm(y) ? 60 : 0) - this.wealth(x) - (farm(x) ? 60 : 0) || id(x, y)); // prettier-ignore
    for (const [h, n] of [[rich[0], 2], [rich[1], 1]]) for (let i = 0; h && i < n; i++) this.#calf(h, h, b.day - (2.5 + 5 * this.#chance('begin')) * YEAR); // prettier-ignore
  }

  // ---- a day
  day() {
    const { L, b } = this;
    if (!this.on) return;
    this.#stray();
    const s = Math.floor((b.day % YEAR) / 24),
      homes = L.rest.homes.filter(h => b.is(h) && b.members(h).length);
    for (const h of homes) this.#gives(h, s);
    for (const t of this.all) this.#cow(t, s);
    for (const h of homes) {
      this.#young(h, s);
      const turn = b.day + +h.slice(1);
      if (turn % 4 === 0) this.#market(h);
      if (turn % 8 === 0) this.#need(h) || this.#buys(h);
    }
  }
  // Whoever inherits may be a person, or nobody: a cow stands with a household, and one that is nobody's is the place's.
  #stray() {
    const { L, b } = this;
    for (const t of this.all) {
      let o = now(t.own);
      if (o?.[0] === 'p') b.pass(t.id, 'own', (o = L.home(o) ?? b.place(o) ?? L.at.village), t.own.at(-1).why, 'heir'); // prettier-ignore
      if (!o) b.pass(t.id, 'own', (o = t.place), t.own.at(-1)?.end, 'heir');
      const k = now(t.live);
      if (!k || !b.is(k)) {
        const to = o[0] === 'h' ? o : L.rest.homes.find(h => b.is(h) && b.members(h).length && b.place(h) === o); // prettier-ignore
        if (to) b.join(t.id, 'live', to, t.own.at(-1).why);
      }
      const keeper = now(t.live);
      if (keeper) t.place = b.place(keeper);
    }
  }
  #gives(h, s) {
    const { L, b } = this,
      need = Math.ceil(L.mouths(h)),
      // Milk does not keep. What was not drunk is cheese by the next day, and less of it.
      left = Math.floor((L.has(h, 'milk') - Math.ceil(need / 2)) / 2);
    if (left > 0) {
      L.lose(h, 'milk', left * 2);
      L.gain(h, 'cheese', left);
    }
    L.gain(h, 'eggs', this.#whole(L.has(h, 'hen') * EGGS[s], 'eggs'));
    let milk = L.has(h, 'goat') * MILK.goat[s];
    for (const t of this.kept(h)) {
      if (t.more.bull || !this.grown(t)) continue;
      const o = now(t.own);
      const gives = MILK.cow[s] * milks(t);
      if (o === h || o[0] !== 'h') milk += gives;
      else {
        milk += gives / 2; // half of it goes to whoever owns her
        L.gain(o, 'milk', this.#whole(gives / 2, 'milk'));
      }
    }
    L.gain(h, 'milk', this.#whole(milk, 'milk'));
    if (b.day % YEAR === 84 && L.has(h, 'sheep')) this.#add(h, 'wool', L.has(h, 'sheep') * 3);
  }
  #cow(t, s) {
    const { L, b } = this,
      { more } = t,
      o = now(t.own),
      k = now(t.live),
      old = this.age(t) / YEAR;
    if (!k || !o) return;
    if (this.#chance('cows') < (0.05 + (old > 11 ? (old - 11) * 0.15 : 0)) / YEAR) {
      const e = b.tell('lostcow', { to: k, what: t.id, place: b.place(k), w: 2 });
      this.#hear(k, e);
      if (o !== k && o[0] === 'h') this.#hear(o, e);
      b.end(t.id, e);
      return;
    }
    if (more.bull) {
      if (b.day % YEAR === 10) this.#slaughter(t, k);
      return;
    }
    if (
      s === 2 &&
      this.grown(t) &&
      !(b.day - more.calved < YEAR / 2 && more.calved !== null) &&
      this.#chance('cows') < 0.02
    ) {
      // prettier-ignore
      more.calved = b.day;
      const e = b.tell('calved', { to: k, what: t.id, place: b.place(k), w: 2 });
      this.#calf(o, k, b.day, { bull: this.#chance('cows') < 0.5, why: e, mum: t });
      this.#hear(k, e);
      if (o !== k && o[0] === 'h') this.#hear(o, e);
    }
  }
  // Bull calves are sold in autumn, and eaten in town. A cow is only eaten by those who have nothing else.
  #slaughter(t, k) {
    const { L, b } = this,
      o = now(t.own),
      e = b.tell('slaughtered', { by: L.head(k), what: t.id, place: b.place(k), w: 0 });
    L.gain(o[0] === 'h' ? o : k, 'meat', this.grown(t) ? MEAT.cow : MEAT.calf);
    b.end(t.id, e);
  }
  #young(h, s) {
    const { L, b } = this,
      { brood } = L.rest.animals,
      hands = L.hands(h),
      farm = b.get(h).trade === 'farmer',
      room = { hen: (farm ? 6 : 3) + hands, goat: farm ? 2 + hands / 2 : 1, sheep: farm ? 4 + 2 * hands : 0 };
    for (const [y, k] of Object.entries(YOUNG)) {
      const n = L.has(h, y),
        key = `${h} ${y}`;
      if (n) {
        brood[key] ??= b.day;
        if (b.day - brood[key] >= (y === 'chick' ? 34 : 70)) {
          // Half of them are males, and only the hens and ewes stay.
          const stay = Math.min(Math.ceil(n / 2), Math.max(0, Math.floor(room[k] - L.has(h, k))));
          this.#add(h, y, -n);
          if (stay) this.#add(h, k, stay);
          L.gain(h, 'meat', Math.round((n - stay) * MEAT[k] * 0.6));
          delete brood[key];
        } else if (y === 'chick' && this.#chance('chicks') < n * 0.006) this.#add(h, y, -1); // a crow, or a rat
      } else {
        delete brood[key];
        const m = L.has(h, k);
        if (y === 'chick' ? s >= 2 && m > 1 && this.#chance('broods') < 0.03 : s === 2 && m && b.day % YEAR < 60 && this.#chance('broods') < 0.12) // prettier-ignore
          this.#add(h, y, y === 'chick' ? 3 + Math.floor(3 * this.#chance('broods')) : this.#whole(m * 0.7, 'broods')); // prettier-ignore
      }
    }
    if (L.has(h, 'hen') && !L.has(h, 'dog') && this.#chance('foxes') < 0.004) {
      this.#add(h, 'hen', -1);
      this.#hear(h, b.tell('fox', { to: h, what: 'hen', n: 1, place: b.place(h), w: 1 }));
    }
  }

  // ---- buying and selling
  // What is left over goes to neighbours who have none, and the rest to the town's market.
  #market(h) {
    const { L, b } = this,
      { town } = L.at,
      need = L.mouths(h),
      weavers = L.rest.homes.filter(x => x !== h && b.members(x).length && b.get(x).trade === 'weaver');
    for (const [what, keep, price] of [
      ['eggs', 2, 1.3],
      ['milk', 1, 1.2],
      ['cheese', 4, 1.6],
      ['meat', 10, 1.2],
    ]) {
      // prettier-ignore
      let over = Math.floor(L.has(h, what) - need * keep);
      if (over < 1 || (what === 'meat' && ['fisher', 'hunter'].includes(b.get(h).trade))) continue;
      const head = L.head(h);
      for (const x of L.rest.homes) {
        if (over < 1) break;
        if (x === h || !b.members(x).length || b.place(x) !== b.place(h) || L.has(x, what) >= L.mouths(x)) continue; // prettier-ignore
        const q = L.head(x);
        if (L.has(x, 'coin') < L.mouths(x) * 6 || L.feel(q, head) < -0.4) continue;
        const n = Math.min(over, Math.ceil(L.mouths(x)));
        if (!L.deal(h, x, what, n, price)) continue;
        over -= n;
        L.trips.push({ who: q, to: h });
        L.meet(q, head);
      }
      if (over > 0) L.deal(h, town, what, over, price * 0.75);
    }
    const wool = L.has(h, 'wool');
    if (wool && !weavers.includes(h)) {
      const to = weavers.filter(x => L.has(x, 'coin') > wool * 2 + 10).sort((x, y) => L.feel(L.head(h), L.head(y)) - L.feel(L.head(h), L.head(x)) || id(x, y))[0]; // prettier-ignore
      L.deal(h, to ?? town, 'wool', wool, 2);
    }
    if (b.get(h).trade === 'weaver' && wool) L.deal(h, town, 'wool', Math.min(wool, 6), 3.5); // as cloth
  }
  // Those who have nothing left sell a cow, or eat what runs about the yard.
  #need(h) {
    const { L, b } = this;
    if (L.has(h, 'coin') > L.mouths(h) * 2 || (L.lasts(h) > 1.5 && !L.rest.hungry[h])) return false;
    const [t] = this.owned(h);
    if (t) {
      const to = L.rest.homes.filter(x => x !== h && b.members(x).length && L.has(x, 'coin') > PRICE.cow * 0.6).sort((x, y) => L.has(y, 'coin') - L.has(x, 'coin') || id(x, y))[0]; // prettier-ignore
      this.sell(t.id, to ?? L.at.town, Math.round(PRICE[this.grown(t) ? 'cow' : 'calf'] * 0.75), 'need');
      return true;
    }
    for (const k of ['sheep', 'goat', 'hen'])
      if (L.has(h, k) > (k === 'hen' ? 1 : 0)) {
        this.#add(h, k, -1);
        L.gain(h, 'meat', MEAT[k]);
        return true;
      }
    return false;
  }
  // Nobody sells the cow they bought last month.
  #ripe(t) {
    return this.grown(t) && !t.more.bull && this.b.day - t.own.at(-1).from > YEAR;
  }
  #buys(h) {
    const { L, b } = this,
      head = L.head(h),
      t = L.temper(head),
      spare = L.has(h, 'coin') - L.mouths(h) * 8,
      farm = b.get(h).trade === 'farmer',
      hands = L.hands(h);
    if (!hands) return;
    // A cow is what one buys who wants to get on.
    if (spare > PRICE.cow && this.#chance('buying') < 0.03 + 0.2 * t.greedy) {
      const from = L.rest.homes.filter(x => x !== h && b.is(x) && b.members(x).length && this.owned(x).filter(c => this.#ripe(c)).length > 1 && L.feel(L.head(x), head) > -0.2 && L.temper(L.head(x)).greedy < 0.5 + 0.5 * L.feel(L.head(x), head)).sort((x, y) => L.feel(L.head(y), head) - L.feel(L.head(x), head) || id(x, y))[0]; // prettier-ignore
      if (from) {
        const c = this.owned(from).find(x => this.#ripe(x));
        return this.sell(c.id, h, Math.round(PRICE.cow * (1.1 - 0.2 * L.feel(L.head(from), head))));
      }
      if (this.#chance('buying') < 0.08) {
        // driven in from another country, and the town has the coin for it
        const c = this.#calf(L.at.town, h, b.day - (1.6 + 3 * this.#chance('buying')) * YEAR);
        return this.sell(c.id, h, PRICE.cow);
      }
    }
    for (const [k, want, least] of [
      ['hen', 3, 12],
      ['goat', farm ? 2 : 1, 40],
      ['sheep', farm ? 4 : 0, 70],
    ]) {
      // prettier-ignore
      if (L.has(h, k) || !want || spare < least || this.#chance('buying') > 0.3) continue;
      const from = L.rest.homes.filter(x => x !== h && b.members(x).length && L.has(x, k) > want + 1 && L.feel(L.head(x), head) > -0.3).sort((x, y) => L.has(y, k) - L.has(x, k) || id(x, y))[0]; // prettier-ignore
      if (from) L.deal(from, h, k, want, PRICE[k]);
      else {
        const n = Math.min(spare, want * PRICE[k]);
        b.take(h, L.at.town, 'coin', n);
        this.#add(h, k, want);
      }
      return;
    }
  }
  // To stand with another household, which milks her for half. Still whose she was.
  lend(t, to, why = null) {
    const { L, b } = this,
      from = now(b.get(t).own),
      e = b.tell('lentcow', { by: L.head(from), to: L.head(to), what: t, place: b.place(to), why: [why].filter(Boolean), w: 2 }); // prettier-ignore
    b.leave(t, 'live', now(b.get(t).live), e);
    b.join(t, 'live', to, e, 'lent');
    b.get(t).place = b.place(to);
    for (const h of [from, to]) this.#hear(h, e);
    return e;
  }
  // Back to whoever owns her.
  fetch(t, why = null) {
    const { b } = this,
      o = now(b.get(t).own),
      k = now(b.get(t).live);
    if (o === k || o?.[0] !== 'h' || !b.is(o)) return false;
    if (k) b.leave(t, 'live', k, why);
    b.join(t, 'live', o, why, 'taken back');
    b.get(t).place = b.place(o);
    return true;
  }
  // A cow changes hands: sold for coin, or given (coin 0), or stolen by somebody (`by`). to: a household or a place.
  sell(t, to, coin, how = 'sold') {
    const { L, b } = this,
      from = now(b.get(t).own);
    coin = Math.min(coin, L.has(to, 'coin'));
    const e = b.tell('soldcow', { by: from[0] === 'h' ? L.head(from) : from, to: to[0] === 'h' ? L.head(to) : to, what: t, n: coin, place: b.get(t).place, w: 2 }); // prettier-ignore
    if (coin) b.take(to, from, 'coin', coin);
    this.move(t, to, e, how);
    for (const h of [from, to]) if (h[0] === 'h') this.#hear(h, e);
    return e;
  }
  // Whose she is, and where she stands, from now on. `why` is the event: a sale, a gift, a theft. A cow sold to the town is driven off to be eaten.
  move(t, to, why, how) {
    const { b } = this,
      r = b.get(t),
      k = now(r.live);
    if (to[0] === 's') return b.end(t, why);
    b.pass(t, 'own', to, why, how);
    if (k !== to) {
      if (k) b.leave(t, 'live', k, why);
      b.join(t, 'live', to, why, how);
      r.place = b.place(to);
    }
  }
  // ---- what the traveller does. what: 't12', a cow, or 'hen', 'goat', ... of household h.
  // Bought from them for coin; or taken, and then coin is 0 and `why` the event, if anybody knows of one. Says whether there was one.
  leaves(h, what, coin = 0, why = null) {
    const { L, b } = this,
      { holds } = b.get(h);
    if (what[0] === 't') {
      if (!b.is(what) || b.get(what).end !== null) return false;
      const o = now(b.get(what).own);
      if (coin && o?.[0] === 'h') h = o;
      b.end(what, why);
    } else if (L.has(h, what) >= 1) this.#add(h, what, -1);
    else return false;
    if (coin) {
      const to = b.get(h).holds;
      to.coin = (to.coin ?? 0) + coin;
      L.rest.coin += coin;
    }
    return true;
  }
  // Sold to them, given, or brought back. Says what it is called from now on.
  comes(h, { kind, name = null, coat = 0, age = 3 * YEAR, bull = false, genes }, coin = 0, why = null) {
    const { L, b } = this;
    coin = Math.min(coin, L.has(h, 'coin'));
    if (coin) {
      this.#add(h, 'coin', -coin);
      L.rest.coin -= coin;
    }
    if (kind !== 'cow') return (this.#add(h, kind, 1), kind);
    const t = this.#calf(h, h, b.day - age, { bull, why });
    if (name) t.name = name;
    t.more.coat = coat;
    if (genes) t.more.genes = genes;
    return t.id;
  }
}
