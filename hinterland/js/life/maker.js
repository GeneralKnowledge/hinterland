// A craft in a city, as base/counter.js has it for every shop of its kind: material out of the city's stores, goods on the shelf, a till, and a name. Whoever plays has one of those
// shops, with the people who live behind it (js/thousand.js) and the others of the same craft round the corner, who buy the same grain and want the same customers. Nobody makes
// anything there unless they do, or whoever learns from them. A craft says only what is different about it: baker.js, weaver.js.
//   s.i  the place among the thousand     s.slate [{ id, name, n, day }]     s.order { id, name, n, coin, due, got: put aside }     s.thin: it has been made to go further
//   static trade { craft, tool, hours: [from, till] when it is made, move, time, rounds: how many a day are any good, home(), ... } and words for what happens
import { TRADES, USUAL, costs, makes } from 'base/counter.js';
import { lives, spends } from 'base/livelihood.js';
import { YEAR } from 'base/world.js';
import { hash } from 'base/random.js';
import { Parley } from 'base/parley.js';
import { D, wind } from '../asking.js';
import { shopAt } from '../shops.js';
import { dress } from '../wares.js';
import { Worker, cap, ceil, floor, max, min, n1, round } from './worker.js';

const WITHOUT = {
    smith: 'What you cut with is blunt, and no smith has had anything for you. It goes slower.',
    cooper: 'The barrel leaks. You stand in it while you work, and no cooper has another.',
    potter: 'There is hardly a whole bowl left, and no potter has any.',
    mason: 'There is a crack in the oven, and it takes twice the wood. No mason has had the stone for it.',
    spinner: 'No spinner has any yarn. You spin it yourself, in the evening, and weave the less for it.',
  },
  BOUGHT = {
    smith: 'A new edge for your tools, from the smith',
    cooper: 'A new barrel, from the cooper',
    potter: 'Bowls, from the potter',
    mason: 'A mason has been here and has put the oven right',
    spinner: 'Yarn, from the spinner',
  },
  RENT = 5, // coin a season
  OWED = 16,
  KEY = 14, // coin, for a bench that stands empty
  SERVE = 0.03,
  KEEPS = 0.45, // coin a day, what a household like that spends besides bread
  one = (l, n) => l[((n % l.length) + l.length) % l.length],
  clamp = v => max(0, min(1, v));

// Every shop of that craft in both cities: [{ city, i }], those with people behind them first.
const shops = (g, craft, most = 46) =>
  g.cities.flatMap(city => {
    const T = city.thousand;
    void T.hold;
    return Object.keys(T.s.shops ?? {})
      .map(Number)
      .filter(
        i =>
          i >= 200 && i < 330 && T.shops.craft(i) === craft && T.who(i) && T.age(i) > 19 && T.age(i) < most,
      )
      .map(i => ({ city, i, folk: T.family(i).length, age: T.age(i) }));
  });

// What nearly every craft says in the same way. piece: what one makes, of: what it is made of, load: how that comes, few: how much there is in the city when there is hardly any.
export const plain = (craft, { piece, pieces = piece + 's', of, load, few, lot = 1, less = `There is hardly any ${of} in the city.` }) => ({
  lot,
  days: 8,
  order: 2,
  stuff: mat => (mat < TRADES[craft].per / 2 ? `No ${of}.` : `${cap(of)} for ${n1(floor(mat / TRADES[craft].per + 0.01), piece, pieces)}.`),
  shelf: n => (n < 0.05 ? 'Nothing is finished.' : n < 1 ? 'Something lies there that is not finished.' : `${n1(floor(n), piece, pieces)} on the shelf.`),
  price: (v, has) => `A ${load} of ${of} is ${round(10 * v * lot) / 10} coin here. ${has < few ? less : 'There is enough in the city.'}`,
  lots: k => n1(k, load),
  yesterday: n => (n < 0.05 ? 'Yesterday nobody bought anything.' : n < 1.5 ? 'Yesterday somebody did.' : `Yesterday ${n1(round(n), piece, pieces)}.`),
  own: () => null,
}); // prettier-ignore
// One's own wood, on one's own shoulder: n: how much of what the bench counts in there is in one armful.
export const logs = (o, n, label, said, most = 10) => {
  const k = min(most, floor(o.bag.wood ?? 0));
  return k > 0 && [label(n1(k, 'armful')), () => ((o.bag.wood -= k), (o.b.mat += k * n), said)];
};

export class Maker extends Worker {
  static score() {
    const { craft } = this.trade;
    return trade => {
      const N = Object.values(trade.s.thousand ?? {}).filter(o => o.shops);
      const hungry = trade.sides.map(id => trade.s.nodes[trade.set.sides[id].seat].hunger);
      return (
        1 +
        min(0.6, N.length * 0.1) +
        (craft === 'baker' ? 1.5 * max(...hungry) : 0.4 * (trade.s.war ? 1 : 0))
      );
    };
  }
  // Is there such a shop in this world at all? One that is kept (worlds.js) may have none, and then it isn't offered.
  static can(g) {
    return shops(g, this.trade.craft, 66).length > 0;
  }
  static begin(g) {
    const { craft } = this.trade,
      young = shops(g, craft),
      l = (young.length ? young : shops(g, craft, 66)).sort((a, b) => b.folk - a.folk || a.age - b.age);
    return l.length ? this.has(g, l[0].city, l[0].i, 0.45) : null;
  }
  static has(g, city, i, knows) {
    const { trade } = g.roads,
      T = city.thousand,
      { craft, tool } = this.trade,
      who = `${craft}:you`,
      day = floor(g.date()),
      b = T.shops.book(i);
    trade.lives.learns(who, craft, max(0, knows - (trade.lives.knows(who)[craft] ?? 0)));
    T.real(T.who(i)); // from now on it is written down what they have at home
    Object.assign(b, { yours: true, there: day, dear: 1 });
    dress(g.st, 'head', 'bare');
    return {
      kind: this.id,
      name: T.nameOf(i),
      city: city.name,
      i,
      p: T.who(i),
      day,
      made: 0,
      slate: [],
      w: lives({ craft, who, day, tools: [tool] }),
    };
  }
  // A bench that stands empty, in a city: who has the coin may begin there, with any craft of l. Those the city has too few of are named first.
  static joins(g, st, l) {
    const c = g.cities.find(c => D(c.at, st) < 300);
    if (!c?.folk?.length || !c.founded) return [];
    const T = c.thousand,
      i = [...c.lodging.shops].map(([d, i]) => [i, c.doors.find(o => o.i === d)]).find(([i, d]) => d && i >= 200 && i < 330 && T.s.shops?.[i]?.shut !== undefined && D(step(c, d), st) < 4)?.[0]; // prettier-ignore
    if (i === undefined) return [];
    const all = l.map(K => [T.shops.custom(K.trade.craft, 1), K]).sort((a, b) => b[0] - a[0]).map(([, K]) => K), // prettier-ignore
      begins = K => {
        const p = T.comes(null);
        if (!p || !T.shops.opens(i, K.trade.craft, p)) return 'The key does not turn.';
        st.bag.coin -= KEY;
        c.trade.purses.put(c.name, KEY);
        g.life.takes(K.has(g, c, i, 0.08));
        return `${K.trade.begins}. You sweep until it is dark. ${T.nameOf(i)}, it says over the door by then.`;
      };
    let from = 0,
      done = false;
    return [{ d: 2.6, label: 'Look at the empty shop', act: () => g.errands.talk(() => ({
      name: 'An empty shop',
      text: [`It was ${T.s.shops[i].was ?? 'somebody'}’s. The bench is still there, because it would not go through the door. The neighbours want ${KEY} coin for the key.`, `“${cap(all[0].trade.a)},” they say, “or ${all[1].trade.a}. That is what we have to walk for.”`],
      replies: done || st.bag.coin < KEY || g.life.now ? [] : [
        ...all.slice(from, from + 5).map(K => [`Begin there as ${K.trade.a}`, () => ((done = true), begins(K))]),
        ['Something else', () => ((from = from + 5 < all.length ? from + 5 : 0), 'They wait. They have waited longer.')],
      ],
    })) }]; // prettier-ignore
  }
  constructor(g, s) {
    super(g, s);
    this.market = this.trade.node[s.city];
  }
  get T() {
    return this.constructor.trade;
  }
  get city() {
    return this.g.cities.find(c => c.name === this.s.city);
  }
  get people() {
    return this.city.thousand;
  }
  get b() {
    return this.people.s.shops?.[this.s.i]?.b;
  }
  get shop() {
    return this.people.s.shops?.[this.s.i];
  }
  get R() {
    return TRADES[this.T.craft];
  }
  // What they have at home behind the shop: { coin, bread }, the household's own.
  get larder() {
    return this.people.real(this.s.p);
  }
  away(city, i) {
    return city === this.s.city && i === this.s.i;
  }
  // Its door, once the city knows where its doors are.
  get home() {
    const { city, s, market } = this;
    if (!city.founded) return { x: market.x, z: market.z };
    if (this.door?.of === city.doors) return this.door;
    const n = [...city.lodging.shops].find(([, i]) => i === s.i)?.[0],
      d = city.doors.find(o => o.i === (n ?? city.beds[s.i]?.i)) ?? city.doors[0],
      q = step(city, d);
    return (this.door = { ...q, yaw: d.yaw, of: city.doors });
  }
  start() {
    this.city.lives(); // its streets have to be there before one of them is home
    const { x, z, yaw } = this.home;
    return { x, z, yaw: (yaw ?? 0) + Math.PI / 2, pitch: 0 };
  }
  get kin() {
    return this.people.family(this.s.i).filter(i => i !== this.s.i);
  }
  get boys() {
    return (this.shop?.ap ?? []).map(a => ({
      p: a[0],
      since: a[1],
      done: a[2] !== null,
      name: this.people.houses.person(a[0]).name,
    }));
  }
  get others() {
    return max(0, (this.people.shops.count[this.T.craft] ?? 1) - 1);
  }
  get cost() {
    return costs(this.T.craft, this.N.stock[this.R.of] ?? 0, USUAL[this.R.of]);
  }
  opening() {
    const { s, market, kin, people, T, b } = this;
    return [
      `You are ${s.name}. ${T.mine} in ${market.name}, and the ${T.place} has been there longer than you.`,
      `${kin.length ? `${kin.map(i => people.nameOf(i)).slice(0, 3).join(', ')}${kin.length > 3 ? ' and some more' : ''} ${kin.length > 1 ? 'live' : 'lives'} behind it with you, and ${kin.length > 1 ? 'eat' : 'eats'} what comes in.` : 'Nobody lives behind it but you.'}`, // prettier-ignore
      `${this.others ? `${cap(n1(this.others, 'other'))} in the city ${this.others === 1 ? 'does' : 'do'} the same, and people can walk.` : 'Nobody else in the city does it, which people do not thank you for.'} ${b.fame > 0.6 ? 'So far they walk to you.' : 'Some of them walk past.'}`,
      T.how(this),
      `It is ${RENT} coin a season for the walls.`,
    ];
  }

  // ---------------------------------------------------------------- what one does
  hands(st) {
    const l = this.#buys(),
      { home, T, b, s } = this;
    if (!b || !this.city.founded || D(home, st) > 4.5) return l;
    const h = this.g.date() % 1,
      [from, till] = T.hours,
      works = from > till ? h >= from || h < till : h >= from && h < till;
    if (works && this.rounds < T.rounds)
      l.push({ d: 0.1, label: T.verb, stay: true, act: () => this.makes() });
    if (h > 0.02 && h < 0.66 && b.shelf >= 0.05) l.push({ d: 0.3, label: 'Stand behind the counter', stay: true, act: () => this.serves() }); // prettier-ignore
    l.push({ d: 0.5, label: `See to the ${T.place}`, stay: true, act: () => this.opens() });
    if (h > 0.6)
      l.push({
        d: 0.4,
        label: 'Go in and sleep',
        act: () => (this.#eats(true), this.g.sleep(true, T.wakes)),
      });
    else if ((this.g.wants?.hungry ?? 0) > 0.14)
      l.push({ d: 0.45, label: 'Go in and eat', act: () => this.#eats() });

    return l;
  }
  // Where it comes from it costs half of what it costs in the city. T.from: { of: what a town has to have, as: what goes into the bag, coin, low: under so much it is dearer, one, said }
  #buys() {
    const { from } = this.T,
      n = from && this.here,
      K = n?.kind === 'town' && this.trade.s.nodes[n.id].stock;
    if (!K || (K[from.of] ?? 0) < 2 || (this.bag[from.as] ?? 0) >= 4) return [];
    const coin = ceil(from.coin * (K[from.of] < from.low ? 1.4 : 1));
    return this.bag.coin < coin ? [] : [{ d: 1.1, label: `Buy ${from.one}, ${coin} coin`, act: () => {
      if (from.as === from.of) K[from.of] -= 1;
      this.trade.purses.put(n.id, this.spend(from.as, coin));
      this.bag[from.as] = min(4, (this.bag[from.as] ?? 0) + 1);
      this.g.hint(from.said, 5);
    } }]; // prettier-ignore
  }
  // Which day's work it is: what is done before the night is over counts for the morning after.
  get shift() {
    const [from, till] = this.T.hours;
    return floor(this.g.date() + (from > till ? 1 - from : 0));
  }
  get rounds() {
    return this.s.round?.day === this.shift ? this.s.round.n : 0;
  }
  makes() {
    const { b, R, T, s, g } = this,
      n = R.a_day / T.rounds;
    if (b.mat < n * R.per * 0.5) return g.hint(T.none, 6);
    if (!this.works(T.move, T.tool, { time: T.time })) return;
    const v = this.good(T.tool) * (s.thin ? 0.72 : 1),
      lame = this.lacks.length ? 0.8 : 1,
      got = makes(b, T.craft, lame * n * (0.55 + 0.6 * this.good(T.tool)) * (s.thin ? 1.18 : 1), min(1, v));
    if (s.thin) b.mat += got * R.per * 0.15; // that is what it was done for
    s.round = { day: this.shift, n: this.rounds + 1 };
    s.made += got;
    b.there = max(b.there, this.day);
    this.learned(3, T.tool);
    for (const a of this.boys) this.trade.lives.learns(this.people.id(a.p), T.craft, 0.01);
    g.hint(T.made(got, v, s.round.n), 6);
  }
  // What they have to do without, and do less for it: crafts that have made it the last time (js/shops.js, WORN).
  get lacks() {
    const l = this.shop?.lacks ?? {};
    return Object.keys(l).filter(c => this.day - l[c] > 2);
  }
  get purse() {
    const { purses } = this.trade,
      id = this.market.id;
    return { take: n => purses.take(id, n), put: n => purses.put(id, n) };
  }
  sells(n) {
    const { b, R } = this,
      price = R.price * (b.dear ?? 1),
      got = this.purse.take(min(n, b.shelf) * price) / price;
    b.shelf -= got;
    b.till += got * price;
    return got;
  }
  serves() {
    const { b, s, g, T } = this;
    if (!this.works(null, undefined, { time: SERVE })) return;
    b.there = this.day;
    b.fame = clamp(b.fame + 0.006 * (1 - b.fame) * 2);
    const n = this.sells(this.R.a_day * 0.12 * (0.4 + b.fame) * (2 - (b.dear ?? 1))),
      e = this.#comes();
    if (e) return g.errands.talk(e);
    g.hint(n > 0.01 ? one(T.sold, this.day + round(10 * b.shelf)) : one(['Nobody. You move everything a little to the left.', 'Somebody looks in, and says they will come back. They say it as people do.'], s.made | 0), 6); // prettier-ignore
  }
  // ---- who comes, and wants more than what is on the shelf
  #comes() {
    const { s, trade } = this,
      r = trade.r('livelihoods');
    if (s.thin && r < 0.16) return this.#caught();
    if (r < 0.3) return this.#poor();
    if (r < 0.5 && !s.order) return this.#orders();
    if (r < 0.58 && (s.heard ?? -9) < this.day - 1) return ((s.heard = this.day), this.#news());
    return null;
  }
  #any(fits, tries = 14) {
    const { people, trade, s } = this;
    for (let k = 0; k < tries; k++) {
      const id = people.any(trade.r('livelihoods'), false),
        o = id && id !== people.id(s.p) ? people.of(id) : null;
      if (o && fits(o, id)) return { id, o };
    }
    return null;
  }
  #poor() {
    const { s, people, trade, T, b, R, market } = this,
      q = this.#any((o, id) => o.coin < 1.5 && !s.slate.some(d => d.id === id));
    if (!q || b.shelf < T.some) return null;
    const { id, o } = q,
      n = max(1, round(T.some * R.price * b.dear));
    let done = false;
    const gives = () => ((done = true), (b.shelf -= T.some), T.craft === 'baker' && people.feed(id, 1));
    return () => ({
      name: o.name,
      text: [T.asks(o.name)],
      replies: done ? [] : [
        ['Write it down', () => {
          gives();
          s.slate.push({ id, name: o.name, n, day: this.day });
          b.fame = clamp(b.fame + 0.01);
          trade.lives.happened({ who: [id], to: 'you', living: 1, did: 'helped', good: 0.3, relief: 0.3, place: market.name });
          return `${o.name} watches you write it, and asks what it says.`;
        }],
        ['Give it to them', () => {
          gives();
          b.fame = clamp(b.fame + 0.025);
          trade.lives.happened({ who: [id], to: 'you', living: 1, did: 'shared', good: 0.7, relief: 0.4, place: market.name });
          return 'They are out of the door with it before you can change your mind. Tomorrow there will be two of them.';
        }],
        ['“When you have the coin”', () => ((done = true), `“Yes,” says ${o.name}, and looks at the shelf a little longer, which costs nothing.`)],
      ],
    }); // prettier-ignore
  }
  // Somebody wants something by a day: { id, name, n, coin, due, text, what } or null. First those in whose house something has happened, then whoever can't go on with what they have
  // (js/shops.js), and only then anybody who has the coin.
  asked() {
    return this.#house() ?? this.#worn() ?? this.#anybody();
  }
  #house() {
    const { b, people, T, R } = this,
      o = people.shops.waiting(T.craft).find(o => o.name && (people.of(o.id)?.coin ?? 0) >= 2);
    if (!o) return null;
    const coin = min(ceil(o.n * R.price * b.dear), floor(people.of(o.id).coin)),
      left = max(1, o.k === 'died' ? min(3, o.left) : min(8, o.left));
    return { id: o.id, name: o.name, n: o.n, coin, due: this.day + left, what: o.what, k: o.k, q: o.q, text: T.events[o.k](o, n1(left, 'day')) }; // prettier-ignore
  }
  #worn() {
    const { b, people, T, R, s } = this,
      o = people.shops.lacking(T.craft).find(o => o.i !== s.i && T.lacks?.[o.c] && (people.of(o.id)?.coin ?? 0) >= R.price * o.n); // prettier-ignore
    if (!o) return null;
    const [what, says] = T.lacks[o.c];
    return { id: o.id, i: o.i, name: o.name, n: o.n, coin: ceil(o.n * R.price * b.dear * 1.1), due: this.day + 8, what, text: `“${says}” ${o.name} wants ${what}.` }; // prettier-ignore
  }
  #anybody() {
    const { T, R, b } = this,
      q = this.#any(o => o.coin > T.order * R.price * 1.1);
    return (
      q && {
        id: q.id,
        name: q.o.name,
        n: T.order,
        coin: ceil(T.order * R.price * b.dear * 1.25),
        due: this.day + T.days,
        text: T.wants(q.o.name, T.days),
      }
    );
  }
  #orders() {
    const { s } = this,
      q = this.asked();
    if (!q) return null;
    const { text, ...o } = q,
      days = o.due - this.day;
    let done = false;
    return () => ({
      name: o.name,
      text: [text, `${o.coin} coin for it, when it is there.`],
      replies: done ? [] : [
        ['Say that it will be there', () => ((done = true), (s.order = o), this.promised(o), `“In ${days} days,” says ${o.name}, and counts them on one hand, slowly, so that you can see it.`)],
        ['Say that you can’t', () => ((done = true), 'It is better to say so. They go round the corner.')],
      ],
    }); // prettier-ignore
  }
  // What comes of it: it has been promised, and it has been brought.
  promised(o) {
    if (!o.q) return;
    this.people.shops.promised(o.q);
    delete o.q;
  }
  given(o) {
    if (o.i !== undefined) this.people.shops.fitted(o.i, this.T.craft);
    if (o.k === 'died') this.trade.lives.happened({ who: [o.id], to: 'you', living: 1, did: 'helped', good: 0.4, relief: 0.4, place: this.market.name }); // prettier-ignore
  }
  #hands_over() {
    const { s, b, people } = this,
      o = s.order,
      p = people.of(o.id);
    const got = o.id ? min(o.coin, floor(p?.coin ?? 0)) : this.purse.take(o.coin); // without a name it is the city that pays
    if (o.id) people.pay(o.id, -got);
    b.till += got;
    b.fame = clamp(b.fame + 0.05);
    s.order = null;
    this.given(o);
    return got >= o.coin - 0.01 ? `${o.name} looks at every side of it, and then at you, and pays.` : `${o.name} looks at every side of it. “I have ${floor(got)},” and that is all there is to be had.`; // prettier-ignore
  }
  #caught() {
    const { s, b, T } = this;
    s.thin = false;
    b.fame = clamp(b.fame - 0.22);
    const fine = min(floor(b.till), 4);
    b.till -= fine;
    this.trade.courts[this.side].c.chest += fine;
    return () => ({ name: 'Somebody from the hall', text: [T.found, `It is ${n1(fine, 'coin', 'coin')}, and it is said in front of everybody, which is the more expensive part.`], replies: [] }); // prettier-ignore
  }
  #news() {
    const q = this.#any(() => true, 3),
      line = this.g.roads.news(floor(99 * this.trade.r('livelihoods')));
    return q && line
      ? () => ({
          name: q.o.name,
          text: [`${q.o.name} has come for something, and has forgotten what.`, line],
          replies: [],
        })
      : null;
  }

  // ---------------------------------------------------------------- the page of the shop
  opens() {
    const { g } = this;
    this.sheet ??= new Parley({
      title: () => `The ${this.T.place}`,
      onShut: () => g.shell.play(),
      lines: () => this.page(),
    });
    this.said = null;
    this.sure = false;
    g.shell.aside(this.sheet);
  }
  greets() {
    const { b, T, larder } = this;
    if (larder?.bread < 1)
      return 'They have eaten what there was, at the back, and nobody says anything about it.';
    if (b.mat < this.R.per * this.R.a_day * 0.3) return T.none;
    if (b.fame < 0.3)
      return 'People go past the door, and look at the other side of the street while they do it.';
    return one(T.lines, this.day);
  }
  page() {
    const { g, b, bag, s, T, R, N, people, larder, kin } = this,
      l = [],
      say = (text, small) => l.push({ text, ...(small && { small }) }),
      does = (label, f) => l.push({ act: [label, () => ((this.said = f() ?? null), g.shell.sheet === this.sheet && this.sheet.start())] }), // prettier-ignore
      days = floor((10 * b.mat) / (R.per * R.a_day)) / 10;
    say(
      this.said ?? this.greets(),
      `${T.stuff(b.mat, days)} ${T.shelf(b.shelf)} ${floor(b.till)} coin in the till.`,
    );
    this.said = null;
    l.push({ head: 'To make it of' });
    say(T.price(this.cost, N.stock[R.of] ?? 0));
    for (const k of [1, 3]) {
      const n = round(100 * k * T.lot) / 100,
        coin = ceil(n * this.cost);
      if (b.till + max(0, 6 - b.owes) >= coin && (N.stock[R.of] ?? 0) > n + 0.6) does(`Have ${T.lots(k)} brought, ${coin} coin${b.till >= coin ? ' out of the till' : ', some of it later'}`, () => (people.shops.fetches(s.i, n), T.brought)); // prettier-ignore
    }
    if (b.owes >= 0.5)
      say(
        `${n1(ceil(b.owes), 'coin', 'coin')} of what came before is not paid. Half of what is in the till in the evening goes there.`,
      );
    const own = T.own(this);
    for (const o of !own ? [] : Array.isArray(own[0]) ? own : [own]) does(...o);
    for (const c of this.lacks) say(WITHOUT[c]);
    if (!s.thin) does(T.thins, () => ((s.thin = true), T.thinned));
    else does(T.honest, () => ((s.thin = false), 'Nobody will notice. That is the trouble with it.'));
    l.push({ head: 'Over the counter' });
    say(`${b.fame > 0.75 ? 'People come from the other end of the city' : b.fame > 0.5 ? 'People come' : b.fame > 0.3 ? 'Those come who live next door' : 'Hardly anybody comes'}. ${T.yesterday(b.sold)} ${this.others ? `There ${this.others === 1 ? 'is one other' : `are ${this.others} others`}.` : ''}`); // prettier-ignore
    for (const [v, as] of [
      [0.85, 'less than the others'],
      [1, 'what the others want'],
      [1.2, 'more than the others'],
    ])
      if (Math.abs(v - b.dear) > 0.01)
        does(`Ask for ${as}`, () => ((b.dear = v), 'You say it once aloud, to hear what it sounds like.'));
    if (b.till >= 5)
      does('Take 5 coin out of the till', () => ((b.till -= 5), this.earn('the shop', 5), null));
    if (bag.coin >= 5)
      does('Put 5 coin into the till', () => ((b.till += 5), this.spend('the shop', 5), null));
    if (s.order) {
      say(`${s.order.name} waits for ${s.order.what ?? T.ordered}, until ${s.order.due - this.day > 1 ? `${s.order.due - this.day} days from now` : 'tomorrow'}. ${s.order.coin} coin.`); // prettier-ignore
      const got = s.order.got ?? 0,
        more = min(s.order.n - got, b.shelf);
      // what is promised is taken off the shelf, or somebody else buys it
      if (got >= s.order.n - 0.01) does(`Send it to ${s.order.name}`, () => this.#hands_over());
      else if (more > 0.05) does(`Put ${more >= s.order.n - got ? 'it' : 'what there is of it'} aside for ${s.order.name}`, () => ((b.shelf -= more), (s.order.got = got + more), 'You put a cloth over it, and say whose it is.')); // prettier-ignore
    }
    for (const o of s.slate) say(`${o.name} owes ${n1(o.n, 'coin', 'coin')}.`);
    if (s.w.owes >= 1 && bag.coin >= 1) {
      const n = min(bag.coin, ceil(s.w.owes));
      does(
        `Pay ${n} coin for the walls`,
        () => (this.pays(n, 'for the walls'), 'It is written down. You would like to see where.'),
      );
    }
    for (const [label, f] of this.mending()) does(label, f);
    l.push({ head: 'Behind the shop' });
    say(kin.length ? `${kin.map(i => `${people.nameOf(i)}, ${floor(people.age(i))}`).join('. ')}.` : 'Nobody but you.', `${floor(larder.coin)} coin in the house, and bread for ${n1(floor(larder.bread), 'day')}.`); // prettier-ignore
    if (b.till >= 3)
      does(
        'Give them 3 coin for the house',
        () => ((b.till -= 3), (larder.coin += 3), 'It is gone into a jar, and the jar behind another jar.'),
      );
    if (T.craft === 'baker' && b.shelf >= 2) does('Put bread on your own table', () => ((b.shelf -= 2), (larder.bread = min(12, larder.bread + 2)), 'Yesterday’s is for the house. Today it is today’s.')); // prettier-ignore
    for (const a of this.boys) say(`${a.name} learns it here${a.done ? ', and has nothing more to learn' : ''}. ${this.day - a.since > YEAR ? `That is ${n1(floor((this.day - a.since) / YEAR), 'year')} now.` : ''}`); // prettier-ignore
    if (this.boys.length < 2) does('Ask round for somebody who wants to learn it', () => this.#asks());
    l.push({ head: 'Leaving' });
    say(this.boys.length || kin.length ? 'If you went, somebody of them might go on with it. That is decided by who can, and who wants to.' : 'If you went, the shutters would stay down until somebody wants them open.'); // prettier-ignore
    if (this.sure)
      does('Yes. Go, and leave it', () => {
      const said = this.gives();
      g.shell.play();
      for (const t of said) g.hint(t, 9);
    }); // prettier-ignore
    else does('Give it up', () => ((this.sure = true), 'You would only have to say it once more.'));
    return l;
  }
  // Somebody of fourteen or so, out of a house with too many in it.
  #asks() {
    const { people, s } = this,
      { houses, shops } = people,
      young = [...houses.of.keys()].filter(p => houses.age(p) >= 13 && houses.age(p) < 20 && !houses.wed(p) && houses.house(p).f.length > 2 && !shops.learns(p) && !shopAt(people.place(p))), // prettier-ignore
      idle = young.filter(p => people.place(p) < 0),
      l = idle.length ? idle : young; // or else one who carries things for somebody, and would rather not
    if (!l.length) return 'Everybody of that age is learning something already, or says so.';
    const p = l[floor(hash(s.i, this.day, 3401) * l.length)],
      name = houses.person(p).name;
    shops.binds(s.i, p);
    return `${name}, ${floor(houses.age(p))} years old, comes with a bundle, and a parent who does not want to go again. There is a place to sleep under the ${this.T.under}.`; // prettier-ignore
  }
  #eats(quiet) {
    const { larder, g } = this;
    if (larder.bread < 0.5)
      return quiet || g.hint('There is nothing on the table. They look at you when you come in.', 5);
    larder.bread -= 0.5;
    g.wants?.eats(0.9, true);
    if (!quiet) g.hint('You eat with the others, and nobody talks about work for as long as it takes.', 5);
  }

  // ---------------------------------------------------------------- the days
  // Somebody who came because they needed it, as it is told at home. o: as js/shops.js writes it down (#came)
  came(o) {
    const { T } = this;
    return (
      T.came?.[o.c]?.(o) ??
      (o.what && o.who ? `${o.name} was here for ${o.what}.` : null) ??
      (T.lacks?.[o.c] ? `${o.name} was here, and wanted ${T.lacks[o.c][0]}.` : null) ??
      `${o.name} was here, from a farm, and has taken ${o.what ?? 'something'} with them. ${o.coin} coin. They walked round it twice.`
    );
  }
  daily(day) {
    const { s, b, people, larder, T, trade } = this;
    if (!b || people.who(s.i) !== s.p) return this.#lost();
    for (const o of (b.came ?? []).slice(-2)) this.tell(this.came(o));
    delete b.came;
    for (const o of b.bought ?? []) {
      spends(s.w, 'tools and repairs', o.coin);
      this.tell(`${BOUGHT[o.c]}. ${round(10 * o.coin) / 10} coin out of the till.`);
    }
    delete b.bought;
    // candles, shoes, somebody's tooth: a household costs something, and that goes round
    const n = min(larder.coin, KEEPS * (1 + 0.3 * this.kin.length));
    larder.coin -= n;
    this.purse.put(n);
    const lean = eatsAt(s, larder.bread);
    if (lean === 2) this.tell('There is no bread in the house. In some houses that would be nobody’s fault.');
    if (b.there < day - 2 && day % 3 === 0)
      this.tell('People have been at the door. They went away again. Some of them went round the corner.');
    if (b.there < day - 3) b.fame = clamp(b.fame - 0.015);
    if (s.order && day > s.order.due) {
      b.fame = clamp(b.fame - 0.12);
      this.tell(
        `${s.order.name} was here for what you had promised, and stood there for a while, and told it to everybody who came in.`,
      );
      s.order = null;
    }
    for (const o of [...s.slate]) {
      if (day - o.day < 7) continue;
      const p = people.of(o.id);
      if (!p || day - o.day > 50) s.slate = s.slate.filter(q => q !== o);
      else if (p.coin > o.n + 1 && trade.r('livelihoods') < 0.2) {
        people.pay(o.id, -o.n);
        b.till += o.n;
        s.slate = s.slate.filter(q => q !== o);
        this.tell(`${o.name} was here and paid, ${n1(o.n, 'coin', 'coin')}.`);
      }
    }
    const done = this.boys.find(a => a.done);
    if (done && s.knew !== done.p) {
      s.knew = done.p;
      this.tell(
        `${done.name} can do it now as well as you. They have not said so. They have said it to the others.`,
      );
    }
    if (day % (YEAR / 4) === 0) {
      this.falls(RENT);
      if (s.w.owes > OWED * 1.5)
        return this.#lost(
          'Somebody came with a paper, and two others to carry. The walls were never yours, and now the rest is not either.',
        );
      this.tell(s.w.owes > OWED ? 'They were here about the walls. They were polite, and looked at the bench as if it were for sale.' : `It is ${RENT} coin for the walls, this season.`); // prettier-ignore
    }
  }
  #lost(
    line = 'Somebody else stands at your bench. It is a long story, and they are telling it to the customers.',
  ) {
    if (this.g.st.life !== this.s) return;
    this.gives();
    this.g.life.moment(`The ${this.T.place}`, line);
  }
  over() {
    const { s, b, people, T } = this,
      o = this.shop;
    if (b) {
      for (const k of ['yours', 'there', 'dear']) delete b[k];
    }
    if (people.who(s.i) === s.p) people.goes(people.id(s.p), 'work'); // from here it goes as it does with every shop (js/shops.js)
    const open = o && o.shut === undefined,
      name = open ? people.nameOf(s.i) : null;
    return [open && people.who(s.i) ? `${name} has the ${T.place} now. People will go on calling it ${s.name}’s for years, and ${name} will go on telling them.` : `Nobody wanted it. You put the shutters up yourself, and turn the key, and then stand there with a key.`]; // prettier-ignore
  }
  // ---------------------------------------------------------------- what one knows of oneself
  teller() {
    const [i] = this.kin.filter(i => this.people.age(i) > 9);
    return i === undefined ? (this.boys[0]?.name ?? null) : this.people.nameOf(i);
  }
  notes() {
    const { s, market, T, b, larder } = this;
    if (!b) return [];
    return [
      `You are ${s.name}, ${T.a} in ${market.name}.`,
      `${floor(b.till)} coin in the till, ${floor(larder.coin)} in the house. ${b.fame > 0.6 ? 'Your name is good.' : b.fame > 0.35 ? 'People know where you are.' : 'People know where you are, and go elsewhere.'}`, // prettier-ignore
      ...(s.order
        ? [
            `${s.order.name} waits for ${s.order.what ?? T.ordered}, ${n1(max(0, s.order.due - this.day), 'day')} more.`,
          ]
        : []),
      ...this.boys.map(a => `${a.name} learns it from you.`),
      ...this.ledger(),
    ];
  }
  // What they carry for the shop.
  loads() {
    return [['wool', 'bale'], ['iron', 'bar'], ['clay', 'hod'], ['stone', 'load'], ['wares', 'bundle']].filter(([k]) => this.bag[k] >= 1).map(([k, one]) => `${n1(floor(this.bag[k]), one)} of ${k}`); // prettier-ignore
  }
  marks() {
    const { home, T } = this;
    return [{ x: home.x, z: home.z, name: `Your ${T.place}`, mark: 'home', note: '', m: 40, dot: 40 }];
  }
  // By what road the material comes, for whoever wants to fetch it themselves.
  where(k) {
    const n = this.trade.set.nodes.filter(n => n.kind === 'town' && (this.trade.s.nodes[n.id].stock[k] ?? 0) > 4).sort((a, b) => D(a, this.market) - D(b, this.market))[0]; // prettier-ignore
    return n ? `${n.name}, ${wind(this.market, n)} of here` : null;
  }
}
// How many days there has been nothing to eat at home.
const eatsAt = (s, bread) => (s.w.lean = bread < 0.3 ? s.w.lean + 1 : 0);
// Before a door, in the world.
function step(city, d) {
  const [x, z] = d.by ?? d.via?.[0] ?? city.site.from(d, 0, 1.4);
  return { x: city.at.x + x, z: city.at.z + z };
}
