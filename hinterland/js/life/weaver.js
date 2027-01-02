// A weaver: a piece takes days and keeps for years, so what counts is what the wool cost and who wants a coat. What a shop is, is in maker.js.
import { ceil, floor, min, n1, round } from './worker.js';
import { Maker } from './maker.js';

export class Weaver extends Maker {
  static id = 'weaver';
  static title = 'A weaver';
  static about =
    'A loom that fills the room, wool that comes once a year from villages where it is cheaper, and a piece of cloth that somebody will wear for longer than you will weave.';
  static trade = {
    craft: 'weaver',
    a: 'a weaver',
    mine: 'You weave',
    place: 'weaving shop',
    under: 'loom',
    tool: 'loom',
    verb: 'Sit down at the loom',
    begins: 'Pay for the key, and set up the loom',
    hours: [0.03, 0.62], // while there is light
    rounds: 5,
    time: 0.05,
    move: 'pour',
    some: 0.15,
    order: 1,
    days: 12,
    lot: 1,
    wakes: 'Morning. There is light enough to see a thread.',
    none: 'There is no wool. The loom stands there like a bed nobody sleeps in.',
    thins: 'Leave out every sixth thread',
    thinned: 'It looks the same. It will look the same until it rains.',
    honest: 'Put every thread back in',
    found: 'Somebody has held your cloth against the window, in the hall, and counted. They counted twice, aloud.',
    brought: 'It comes in a bale as big as a sheep, which is what it was.',
    ordered: 'a length for a coat',
    sold: ['Somebody rubs it between two fingers, and then against a cheek.', 'They want it in blue. You have it in grey. They take the grey.', 'A handbreadth, for a patch. They have brought the hole along.'],
    lines: ['There is wool in the bread.', 'The neighbours say they cannot sleep without it any more, the loom.', 'A thread is a thread. Four thousand of them are a cloth.'],
    how: o => `A length of cloth takes you two or three days and keeps for ever. Wool is shorn in spring and comes with the carts, and here it costs more than where it grew. ${o.where('wool') ? `In ${o.where('wool')}, they have some.` : ''}`,
    made: (n, v, k) => (v < 0.6 ? 'A handbreadth, and one can see who made it.' : v > 1 ? 'A handbreadth, and so even that you look at it twice yourself.' : k > 4 ? 'Your back says that it is enough for today.' : 'A handbreadth more. It goes to and fro, and so do your thoughts.'),
    stuff: mat => (mat < 0.05 ? 'No wool.' : `Wool for ${n1(floor(mat / 0.5), 'length')}.`),
    shelf: n => (n < 0.05 ? 'Nothing is finished.' : n < 1 ? 'Part of a length lies on the shelf.' : `${n1(floor(n), 'length')} on the shelf.`),
    price: (v, has) => `A bale of wool is ${round(10 * v) / 10} coin here. ${has < 4 ? 'There is hardly any in the city.' : 'There is enough in the city.'}`,
    lots: k => n1(k, 'bale'),
    yesterday: n => (n < 0.05 ? 'Yesterday nobody bought anything.' : 'Yesterday somebody did.'),
    asks: name => `${name} has come in to be out of the wind, and has a coat with more holes than coat. “Is there something that is left over?”`,
    wants: (name, n) => `“A length for a coat,” says ${name}. “In ${n} days, before it gets cold.” It is not going to get cold. They have thought about what to say.`,
    own: o => {
      const n = o.bag.wool ?? 0;
      return n > 0 && [`Carry your ${n1(n, 'bale')} of wool in`, () => ((o.b.mat += n), (o.bag.wool = 0), 'Now it smells of the village in here.')];
    },
  }; // prettier-ignore
  // Where sheep are, wool costs half of what it costs in the city.
  hands(st) {
    const l = super.hands(st),
      n = this.here,
      K = n?.kind === 'town' && this.trade.s.nodes[n.id].stock;
    if (K && (K.wool ?? 0) >= 1 && (this.bag.wool ?? 0) < 4) {
      const coin = ceil(1.3 * (K.wool < 5 ? 1.4 : 1));
      if (this.bag.coin >= coin) l.push({ d: 1.1, label: `Buy a bale of wool, ${coin} coin`, act: () => {
        K.wool -= 1;
        this.trade.purses.put(n.id, this.spend('wool', coin));
        this.bag.wool = min(4, (this.bag.wool ?? 0) + 1);
        this.g.hint('It is light for its size, and it is a large size.', 5);
      } }); // prettier-ignore
    }
    return l;
  }
}
