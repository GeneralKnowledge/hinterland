// What people on a homestead say, about their own house, their garden, whoever owns the land, and what they are saving for. Everything in it is so:
// it comes out of life.js.
import { says } from 'base/ordinary.js';
import { CROPS, named } from 'base/garden.js';
import { tells } from 'base/dwelt.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/world.js';
import { WANTS, season } from './life.js';

const up = s => s[0].toUpperCase() + s.slice(1);
export const list = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : (l[0] ?? ''));
export const goods = store => Object.entries(store).filter(([c, n]) => n >= 1 && CROPS[c]).map(([c, n]) => named(c, Math.floor(n))); // prettier-ignore
export class Said {
  constructor(farms, town) {
    Object.assign(this, { farms, town }); // town(o): what the market they go to is called
  }
  // Who this is, in one line.
  who(o, h, p) {
    const { farms } = this,
      a = Math.floor(farms.age(p)),
      [m, w] = h.folk;
    const is = p === m || p === w ? (h.folk.length > 2 ? 'has the house' : 'lives here') : a < 13 ? 'a child' : a > 60 ? 'the oldest in the house' : 'a grown child of the house'; // prettier-ignore
    return `${p.name} ${h.line}, ${a} years old, ${is}. ${h.folk.length === 1 ? 'Lives alone.' : `${h.folk.length} live here.`}`;
  }
  hail(o, h, p) {
    if (h.regard < -0.35) return 'We know what you did. Go.';
    if (h.regard < -0.1) return 'I count what is in the beds now, since you came by.';
    if (this.farms.age(p) < 12) return ['Do you want to see where the hens would go?', 'I pulled a carrot and it had two legs.', 'I am meant to be weeding.'][p.id % 3]; // prettier-ignore
    if (h.regard > 0.3) return `There you are. Sit down, there is always something in the pot for you.`;
    if (h.built < 1) return h.of !== undefined ? 'It is ours, or it will be when there is a roof on it. My people are next door.' : 'We came with what we could carry. That there is going to be the door.'; // prettier-ignore
    return ['Good day. Mind the beds.', 'You have found us, then. Not many turn off the road.', 'Good day to you.'][p.id % 3]; // prettier-ignore
  }
  garden(o, h) {
    const n = {},
      ripe = [];
    for (const b of h.beds) if (b.c) (b.g >= 1 ? ripe : (n[b.c] ??= [])).push(b.c);
    const l = Object.keys(n);
    return [
      l.length ? `There ${l.length > 1 || l[0] !== 'tea' ? 'are' : 'is'} ${list(l)} coming up behind the house.` : season(this.farms.s.day) > 0.72 ? 'Nothing grows now. We live on what is in the store.' : 'The beds are empty. We should be sowing.', // prettier-ignore
      ripe.length &&
        `The ${list([...new Set(ripe)])} ${ripe.length > 1 || ripe[0] !== 'tea' ? 'want' : 'wants'} picking.`,
    ]
      .filter(Boolean)
      .join(' ');
  }
  house(o, h) {
    const { farms } = this,
      A = farms.s.at[o.id],
      day = farms.s.day,
      want = WANTS.find(w => !h.has.includes(w.id)),
      l = [];
    if (h.built < 1)
      l.push(
        `The house will take us another ${Math.max(1, Math.ceil((1 - h.built) * 14))} days, if the weather holds.`,
      );
    if (h.stood && day - h.since < YEAR) l.push(h.built < 1 ? `The walls are the ${h.stood}s’. We are only putting a roof back on them.` : `We found it standing empty. The ${h.stood}s had even left the broom.`); // prettier-ignore
    if (h.built >= 1) l.push(...tells(farms.past(o, h.i), h.folk.some(p => farms.age(p) < 14)).slice(0, 1)); // prettier-ignore
    if (h.born && day - h.born.day < 60) l.push(`${h.born.name} was born this ${day - h.born.day < 12 ? 'week' : 'season'}. Nobody has slept since.`); // prettier-ignore
    if (h.sent) l.push(`Our ${h.sent.name} went to ${this.farms.trade()?.node[h.sent.to]?.name ?? 'the city'} to learn something. There is land for one of them, and there are more than one of them.`); // prettier-ignore
    if (h.took && day - h.took.day < 60 && h.folk.some(p => p.name === h.took.name)) l.push(`${h.took.name} has come to us from ${this.farms.trade()?.node[h.took.from]?.name ?? 'somewhere else'}, and works for bed and bread.`); // prettier-ignore
    if (h.bought && day - h.bought.day < 40)
      l.push(`We have bought ${h.bought.what}. It took us long enough.`);
    if (o.estate)
      l.push(
        `The ground is ${this.lord(A)}’s, and so is the corn. We get a coin a day for two of us, this house, and three beds of our own.`,
        A.purse < 12
          ? 'We have not been paid for a while. There is nothing in the chest, they say.'
          : 'We are paid. I will say that.',
      );
    else {
      const next = WANTS.find(w => w === want);
      // a great house of the city may have bought it under them (base/bound.js)
      const T = this.farms.trade(),
        side = T?.s.nodes[o.id]?.side,
        great = side && T.courts[side]?.bound.farm(o.id);
      if (great)
        l.push(
          `The ground was ours. It is the house of ${great.name}’s now, and we live on it as we did before. In the autumn somebody comes with a cart.`,
          `If we cannot pay, we belong to them as well. They were quite friendly about it.`,
        );
      else l.push(`It is our own ground, the house and the strip out there.`);
      if (next) l.push(h.coin >= next.cost * 0.6 ? `A little more, and we can buy ${next.name}.` : `We put something by for ${next.name}, when anything is left.`); // prettier-ignore
    }
    if (h.thin > 0.6) l.push('There is bread. There has not been much beside it lately.');
    if (h.sold && Object.keys(h.sold).length)
      l.push(`Last time at ${this.town(o)} we sold ${list(goods(h.sold))}.`);
    return l;
  }
  lord(A) {
    return A.lord.line ? `${A.lord.name} ${A.lord.line}` : A.lord.name;
  }
  place(o) {
    const A = this.farms.s.at[o.id],
      n = A.homes.filter(h => h.built >= 1).length,
      young = A.homes.find(h => h.built < 1),
      l = [
        A.name ? `People have begun to call this ${A.name}. ${up(['', 'one house', 'two houses', 'three houses', 'four houses', 'five houses', 'six houses', 'seven houses'][n] ?? 'many houses')}, and somebody gave it a name.` : `There are ${n} houses here, and no name for it. It is a few farms by ${this.town(o)}.`, // prettier-ignore
      ];
    const left = Object.values(A.empty ?? {})[0];
    if (left) l.push(left.why === 'died' ? `Nobody lives in the ${left.line}s’ house any more. The last of them died in it.` : `The ${left.line}s have gone. You can see the house. Nobody has taken the door off yet.`); // prettier-ignore
    if (young) l.push(`The ${young.line}s are building. We all lend a hand.`);
    return l.join(' ');
  }
  // One thing after another, for somebody who only stands beside them.
  // at: what they are at just now (days.js), and that is the first thing one hears.
  lines(o, h, p, at = null) {
    const l = [this.hail(o, h, p)];
    if (h.regard < -0.35 || this.farms.age(p) < 12) return l;
    const why = at && says(at);
    if (why) l.unshift(why);
    const bad = this.hurt?.(p); // js/surgeons.js
    if (bad) l.push(`It is ${bad.why}. ${o.way?.length > 2 ? 'I walk to town with it. There is somebody there who looks at such things, and it costs two coins to be told.' : 'I keep it clean. More than that nobody here can do.'}`); // prettier-ignore
    const all = [this.garden(o, h), ...this.house(o, h), this.place(o)],
      k = Math.floor(hash(p.id, 5, 1661) * all.length);
    return [...l, ...all.slice(k), ...all.slice(0, k)];
  }
  // For whoever keeps the hall.
  hall(o) {
    const A = this.farms.s.at[o.id];
    return `This land is ${this.lord(A)}’s. ${A.homes.length} families work it, for coin and a roof.`;
  }
}
export const kinds = Object.keys(CROPS);
