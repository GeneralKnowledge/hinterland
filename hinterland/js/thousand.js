// The city's thousand: those who are neither of its street (street/rules.js) nor at court. Nobody lives their days one by one, there are too many of them for that. Who
// each one is follows from their number: name, trade, the door they live behind, and with whom. So they cost nothing until something happens to one of them. Then
// that household is written down, with what it has, and is from then on as real as any other: what is given or taken stays given or taken, they earn, eat and go
// hungry with the city, and whoever is killed is dead, and missed. After a while somebody else has their place at work and their bed: whoever came by the road, or
// somebody nobody knew. A household of which nobody remembers anything any more, and that wants for nothing, is let go again.
//   new Thousand({ name, trade(): a Trade, door(i): the number of the door somebody lives behind })
//   mind(i)   under which name they are in the book of what happened to whom (base/memory.js); of(id): as base/residents.js wants it; pay, feed, dies
// Kept in trade.s.thousand[city]: { dead: { i: day }, gen: { i: how many have had the place before }, name, hues: { i: of somebody who came by the road }, homes: { n: { folk: [i], coin, bread, day } } }
import { KEPT } from 'base/memory.js';
import { hash } from 'base/random.js';
import { hues } from 'base/hues.js';
import { KEEPER } from 'base/pigeons.js';
import { DESKS } from './desks.js';
import { households, lodge } from './lodgings.js';

export const PEOPLE = 1000,
  AGAIN = 25, // days until somebody else has their place
  GUARD = 0.8; // and that of a guard
const { floor, max, min } = Math,
  RICH = { guard: 5, trader: 14, maker: 9, faithful: 3, carrier: 3, child: 0, townsman: 4 }, // coin in the house, for each of them who works
  EARNS = { guard: 0.6, trader: 0.8, maker: 0.7, faithful: 0.35, carrier: 0.45, child: 0, townsman: 0.5 }, // a day
  LONG = 60; // days until a household nobody remembers is one of many again
export const jobOf = i =>
  i < 104 || i >= 990
    ? 'guard'
    : i < 200
      ? 'trader'
      : i < 330
        ? 'maker'
        : i < 420
          ? 'faithful'
          : i < 520
            ? 'carrier'
            : i < 640
              ? 'child'
              : 'townsman';
// Who lives with whom (lodgings.js), and behind which of the doors.
export const homes = look => households(look, jobOf, PEOPLE);
export const lodgings = (doors, look, taken, fits) => lodge(doors, look, homes(look), { taken, fits, jobOf });
export const beds = (doors, look) => lodgings(doors, look).beds;
export class Thousand {
  constructor({ name, trade, door, called, look = 0, sand = false }) {
    Object.assign(this, { name, tradeOf: trade, door, called, look, sand });
    this.away = {}; // before there is a trade
  }
  get s() {
    const T = this.tradeOf(),
      s = T ? ((T.s.thousand ??= {})[this.name] ??= {}) : this.away;
    s.dead ??= {};
    s.gen ??= {};
    s.name ??= {};
    s.hues ??= {}; // of whoever has come by the road (base/hues.js); everybody else's follow from who they are
    s.homes ??= {};
    return s;
  }
  // The dice somebody was made with: q(n), 0 to 1.
  dice(i) {
    const at = i + this.look + (this.s.gen[i] ?? 0) * 7001;
    return n => hash(at, n, 946);
  }
  nameOf(i) {
    return this.s.name[i] ?? this.called(this.dice(i));
  }
  // The colours of their skin, hair and eyes (base/hues.js): a child's are those of the two it lives with.
  hues(i) {
    const { gen, hues: brought } = this.s,
      o = { sun: +!!this.sand, folk: this.name, salt: 4 },
      { list, of } = homes(this.look),
      h = list[of[i]],
      pair = h.kind === 'orphans' || jobOf(i) !== 'child' ? [] : h.folk.slice(0, 2);
    return (
      brought[i] ??
      hues(
        i + 1 + PEOPLE * (gen[i] ?? 0),
        pair.map(k => hues(k + 1, [], o)),
        o,
      )
    );
  }
  mind(i) {
    const g = this.s.gen[i];
    return `${this.name}:${i + 1}${g ? `.${g}` : ''}`;
  }
  // The number of whoever goes by that name, or -1: they may have died since, and somebody else be there.
  at(id) {
    const [name, n] = String(id).split(':'),
      i = floor(+n) - 1;
    return name === this.name && i >= 0 && i < PEOPLE && this.mind(i) === String(id) ? i : -1;
  }
  home(i) {
    for (const k in this.s.homes) if (this.s.homes[k].folk.includes(i)) return this.s.homes[k];
    return null;
  }
  // Whoever belongs to the same household, or did when it was written down. Who only sleeps under the same roof is no family.
  family(i) {
    const { dead } = this.s,
      h = this.home(i),
      d = this.door(i);
    if (h) return h.folk.filter(k => k === i || !(k in dead));
    if (d === null || d === undefined) return [i];
    const { list, of } = homes(this.look);
    return list[of[i]].folk.filter(k => k === i || (!(k in dead) && this.door(k) === d && !this.home(k)));
  }
  #worth(l) {
    const r = l.reduce((n, i) => n + RICH[jobOf(i)] * (0.3 + 1.4 * this.dice(i)(41)), 0);
    return { coin: floor(r * 10) / 10, bread: 1 + floor(5 * hash(min(...l), 42, 946)) };
  }
  // No more than the city could really give them (real()): in a poor year nobody has what they would have.
  #has(l) {
    const h = this.#worth(l),
      T = this.tradeOf();
    return T ? { ...h, coin: min(h.coin, max(0, T.purses.of(this.name))) } : h;
  }
  of(id) {
    const i = this.at(id);
    if (i < 0 || i in this.s.dead) return null;
    const l = this.family(i),
      h = this.home(i) ?? this.#has(l);
    return { name: this.nameOf(i), hues: this.hues(i), node: this.name, house: `${this.name}/${min(...l)}`, coin: h.coin, bread: h.bread, post: jobOf(i) === 'guard' ? 'guard' : null }; // prettier-ignore
  }
  // From now on that household is written down. What it has was in the purse of the city until then, for that is what those have whom nobody knows one by one.
  real(i) {
    const { s } = this,
      T = this.tradeOf();
    let h = this.home(i);
    if (!h) {
      const folk = this.family(i),
        { coin, bread } = this.#worth(folk);
      h = s.homes[min(...folk)] = {
        folk,
        coin: T ? T.purses.take(this.name, coin) : coin,
        bread,
        day: floor(T?.day ?? 0),
      };
    }
    return h;
  }
  pay(id, n) {
    const i = this.at(id),
      h = i >= 0 && this.real(i);
    if (h) h.coin = max(0, h.coin + n);
  }
  feed(id, n) {
    const i = this.at(id),
      h = i >= 0 && this.real(i);
    if (h) h.bread = max(0, h.bread + n);
  }
  // how: as one would say it, by: 'you' or who it was, if anybody.
  dies(i, how, by) {
    const { s } = this,
      T = this.tradeOf();
    if (i in s.dead) return;
    const id = this.mind(i),
      name = this.nameOf(i),
      kin = this.family(i).filter(k => k !== i);
    if (T) {
      if (kin.length) this.real(i);
      s.dead[i] = T.day;
      const N = T.s.nodes[this.name];
      N.folk = max(0, N.folk - 1);
      if (kin.length)
        T.lives.happened({ who: kin.map(k => this.mind(k)), thing: name, did: 'buried', loss: 0.8, wrong: by ? 0.5 : 0, facts: { how, by }, place: this.name }); // prettier-ignore
      T.lives.forget(id);
    } else s.dead[i] = 0;
    this.onDead?.(i);
  }
  // Any of them, for whatever does not choose: u: 0 to 1. Those with an office are somebody's business of their own. Of the guards alone, in a war.
  any(u, guards, office = () => false) {
    const n = guards ? 104 : 990;
    for (let k = 0, i = floor(u * n); k < 60; k++, i = (i + 37) % n)
      if (!(i in this.s.dead) && !office(i)) return this.mind(i);
    return null;
  }
  // They have gone away for good. Whoever goes by the road is the same person where they come to live next.
  goes(id, why, how = 'violence') {
    const i = this.at(id),
      T = this.tradeOf();
    if (i < 0 || !T) return;
    if (why === 'dead') return this.dies(i, how);
    const h = this.real(i),
      l = this.family(i),
      coin = h.coin / l.length;
    h.coin -= coin;
    if (!KEPT.has(why)) {
      const q = this.dice(i);
      T.residents.leaves({ from: this.name, why, coin, folk: [{ name: this.nameOf(i), sex: +(q(9) < 0.5), age: 18 + 30 * q(8), kind: q(43), bold: q(44), mind: id }] }); // prettier-ignore
    }
    this.s.dead[i] = T.day;
    T.s.nodes[this.name].folk -= 1;
  }
  // Who somebody of them is, for wherever they go; and somebody who lived here and comes home while nobody else has their place yet.
  self(id) {
    const i = this.at(id);
    if (i < 0) return null;
    const q = this.dice(i);
    return { age: 18 + 30 * q(8), sex: +(q(9) < 0.5), kind: q(43), bold: q(44), hues: this.hues(i), kin: Object.fromEntries(this.family(i).filter(k => k !== i).map(k => [this.mind(k), 'house'])) }; // prettier-ignore
  }
  takes({ was, coin }) {
    const { s } = this,
      i = was === undefined ? -1 : this.at(was);
    if (i < 0 || !(i in s.dead)) return null;
    delete s.dead[i];
    this.tradeOf().s.nodes[this.name].folk += 1;
    this.real(i).coin += coin;
    this.onNew?.(i);
    return was;
  }
  // Somebody else has the place now, unless it belongs to an office. onNew(i): for whoever draws them.
  #next(i) {
    const { s } = this,
      T = this.tradeOf(),
      child = jobOf(i) === 'child',
      m = child
        ? null
        : T.residents.comes(this.name, {
            most: 1,
            fits: m => m.why !== 'to learn' && (T.day - m.folk[0].born) / 96 > 16,
          });
    delete s.dead[i];
    delete s.name[i];
    delete s.hues[i];
    s.gen[i] = (s.gen[i] ?? 0) + 1;
    T.s.nodes[this.name].folk += 1;
    if (m) {
      s.name[i] = m.folk[0].name;
      if (m.folk[0].hues !== undefined) s.hues[i] = m.folk[0].hues;
      T.residents.settles(m.folk[0], this.mind(i));
      this.real(i).coin += m.coin;
    }
    this.onNew?.(i);
  }
  // Every midnight (living.js). office(i): somebody who is appointed, and not simply followed by the next.
  goesOn(day, office = () => false) {
    const { s } = this,
      T = this.tradeOf();
    if (!T) return;
    for (const k of Object.keys(s.dead))
      if (
        !office(+k) &&
        day - s.dead[k] > (jobOf(+k) === 'guard' ? GUARD : +k === KEEPER || (+k) in DESKS ? 4 : AGAIN)
      )
        this.#next(+k);
    const keys = Object.keys(s.homes);
    if (!keys.length) return;
    const N = T.s.nodes[this.name];
    for (const d of keys) {
      const h = s.homes[d],
        l = h.folk.filter(i => !(i in s.dead)),
        known = l.some(i => T.lives.s.of[this.mind(i)]);
      if (!known && day - h.day > LONG && h.coin > l.length && h.bread > 1) {
        T.purses.put(this.name, h.coin);
        delete s.homes[d];
        continue;
      }
      if (!l.length) continue; // it stands empty until somebody has their places
      h.coin += T.purses.take(this.name, l.reduce((n, i) => n + EARNS[jobOf(i)], 0)); // prettier-ignore
      // what they eat, dearer when there is little
      const price = 0.3 * (1 + 2 * min(1, N.hunger ?? 0)),
        eat = l.reduce((n, i) => n + (jobOf(i) === 'child' ? 0.5 : 1), 0);
      // the city pays for the children who have nobody, as long as it has anything
      if (homes(this.look).list[homes(this.look).of[l[0]]].kind === 'orphans') h.coin += T.purses.take(this.name, max(0, eat * price - h.coin)); // prettier-ignore
      const buys = min(eat, h.coin / price);
      h.coin -= buys * price;
      T.purses.put(this.name, buys * price);
      // and of what is more than such people have, some is spent again. Otherwise everybody who is written down only ever saves, until the city has nothing left
      const more =
        0.1 *
        max(0, h.coin - this.#worth(l).coin * min(1, 0.1 + T.purses.ease({ id: this.name, kind: 'city' }))); // the less, the less there is
      h.coin -= more;
      T.purses.put(this.name, more);
      h.bread = min(12, max(0, h.bread + buys / eat - 1 + (h.bread < 4 && h.coin > 2 ? 0.2 : 0)));
    }
  }
}
