// A carpenter: timber that comes on the carts or off one's own shoulder, and houses in which something has happened. Who marries needs a chest, who is born a cradle, and who has died a
// coffin, and that one can't wait. Farms come for carts and looms. What a shop is, is in maker.js; who needs what, in js/shops.js (needs, waiting, sells).
import { TRADES } from 'base/counter.js';
import { ceil, floor, max, min, n1, round } from './worker.js';
import { Maker } from './maker.js';

const LOG = 0.1, // of what the bench counts in, out of one armful of one's own wood
  CARRY = 10, // armfuls at a time
  ASKS = {
    died: (o, n) => `“It is for ${o.who},” says ${o.name}. “We have them lying on the table. In ${n}, if you can.” They know how long it should be. They have brought a string.`,
    wed: o => `“A chest,” says ${o.name}. “For the two of them. They have nothing to put into it, but that comes.”`,
    born: o => `“A cradle,” says ${o.name}. “${o.who} sleeps in the bread trough.”`,
  },
  CAME = {
    died: o => `${o.name} was here for a coffin, for ${o.who}. They did not ask what it costs.`,
    wed: o => `${o.name} has taken the chest. Two of them carried it, and a third said where the corners are.`,
    born: o => `${o.name} has taken the cradle for ${o.who}, under one arm, like a loaf.`,
  }; // prettier-ignore

export class Carpenter extends Maker {
  static id = 'carpenter';
  static title = 'A carpenter';
  static about =
    'A bench, a saw and a heap of boards, in a city where somebody marries, somebody is born and somebody dies, and all three send for you.';
  static trade = {
    craft: 'carpenter',
    a: 'a carpenter',
    mine: 'You work wood',
    place: 'workshop',
    under: 'bench',
    tool: 'saw',
    verb: 'Saw and plane',
    begins: 'Pay for the key, and sweep the bench',
    hours: [0.03, 0.64],
    rounds: 4,
    time: 0.05,
    move: 'planes',
    some: 0.3,
    order: 2,
    days: 8,
    lot: 1,
    wakes: 'Morning. It smells of resin, and so do you.',
    none: 'There is not a board left that is longer than your arm.',
    thins: 'Use green wood',
    thinned: 'It looks the same. It will begin to move when it stands in their house.',
    honest: 'Use dry wood, and nothing else',
    found: 'Somebody has carried a door of yours to the hall, because it does not fit into its frame any more. They have brought the frame.',
    ordered: 'two stools',
    sold: ['They sit down on it, and get up again, and sit down on it.', 'A board, this long. They show it with their hands, and carry the hands home as they are.', 'They want to know whether it will creak. Everything creaks.'],
    lines: ['There are shavings in the soup again.', 'You have all your fingers. People count them while they talk to you.', 'A board has warped in the night, towards the door.'],
    how: o => `A piece takes a day, more or less, and what is not sold does not go bad. Timber comes on the carts, or you go where the trees are and bring your own. ${o.N.stock.wood < 10 ? 'There is hardly any in the city just now.' : 'There is enough in the city.'}`,
    made: (n, v, k) => (v < 0.6 ? 'It stands, if nobody leans on it.' : v > 1 ? 'You run your thumb along the joint and can’t find it.' : k > 3 ? 'The light is going, and you have begun to cut beside the line.' : 'A part of it is done. The rest is still a tree.'),
    stuff: mat => (mat < 0.05 ? 'No timber.' : `Timber for ${n1(floor(mat / TRADES.carpenter.per), 'piece')}.`),
    shelf: n => (n < 0.05 ? 'Nothing is finished.' : n < 1 ? 'Something stands there on three legs.' : `${n1(floor(n), 'piece')} finished, against the wall.`),
    price: (v, has) => `A load of timber is ${round(10 * v) / 10} coin here. ${has < 10 ? 'They want to burn it, this year, and not to sit on it.' : 'There is enough in the city.'}`,
    lots: k => n1(k, 'load'),
    yesterday: n => (n < 0.05 ? 'Yesterday nobody bought anything.' : 'Yesterday somebody did.'),
    asks: name => `${name} has a door under one arm. “It only wants a bit of wood here. And here. I can’t, before the end of the month.”`,
    wants: (name, n) => `“Two stools,” says ${name}. “In ${n} days. We have been taking turns.”`,
    // what one has felled oneself
    own: o => {
      const n = min(CARRY, floor(o.bag.wood ?? 0));
      return n > 0 && [`Saw ${n1(n, 'armful')} of your own wood into boards`, () => ((o.bag.wood -= n), (o.b.mat += n * LOG), 'It is still wet, and cries when the saw goes in. In a week it will not.')];
    },
  }; // prettier-ignore
  // Houses in which something has happened ask first, those with the least time before the others.
  asked() {
    const { b, people } = this,
      o = people.shops.waiting.find(o => o.name && (people.of(o.id)?.coin ?? 0) >= 2);
    if (!o) return super.asked();
    const coin = min(ceil(o.n * TRADES.carpenter.price * b.dear), floor(people.of(o.id).coin)),
      left = max(1, o.k === 'died' ? min(3, o.left) : 8);
    return { id: o.id, name: o.name, n: o.n, coin, due: this.day + left, what: o.what, k: o.k, q: o.q, text: ASKS[o.k](o, n1(left, 'day')) }; // prettier-ignore
  }
  promised(o) {
    if (!o.q) return;
    this.people.shops.promised(o.q);
    delete o.q;
  }
  given(o) {
    if (o.k !== 'died') return;
    this.trade.lives.happened({ who: [o.id], to: 'you', living: 1, did: 'helped', good: 0.4, relief: 0.4, place: this.market.name }); // prettier-ignore
  }
  came(o) {
    return CAME[o.c]?.(o) ?? super.came(o);
  }
}
