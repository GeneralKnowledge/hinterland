// A mercer makes nothing: what the workshops of every town have made is cut up small here, and sold by the handbreadth. What a shop is, is in maker.js; who needs what, in js/shops.js.
import { Maker, plain } from './maker.js';
import { n1 } from './worker.js';

export class Mercer extends Maker {
  static id = 'mercer';
  static title = 'A mercer';
  static about =
    'Needles, ribbon, buttons, a handbreadth of blue. Nobody needs any of it, and nobody who comes in goes out without.';
  static trade = {
    ...plain('mercer', { piece: 'handful', of: 'goods', load: 'bundle', few: 8, lot: 0.25, less: 'Hardly anything comes in, and one sees it in the drawers.' }),
    craft: 'mercer',
    a: 'a mercer',
    mine: 'You sell ribbon, needles and thread',
    place: 'shop',
    under: 'counter',
    tool: 'shears',
    verb: 'Measure and cut',
    begins: 'You pay for the key, and put one blue thing into the window',
    hours: [0.05, 0.64],
    rounds: 3,
    time: 0.035,
    move: 'measures',
    some: 0.5,
    order: 4,
    from: { of: 'wares', as: 'wares', coin: 3, low: 5, one: 'a bundle of goods', said: 'Knives, cloth, a box of buttons that do not match. In the city they will match.' },
    wakes: 'Morning. You go through the drawers, and everything is where it was.',
    none: 'The drawers are empty. You open and shut them, so that it sounds like a shop.',
    thins: 'Measure with the short ell',
    thinned: 'It is two fingers shorter than the other. You keep it under the counter, beside the other.',
    honest: 'Put the short ell into the stove',
    found: 'Somebody has measured your ell against the one that is let into the wall of the hall. They have done it on a market day.',
    brought: 'It comes in straw, and for an hour you are the only one who knows what there is.',
    ordered: 'a collar, and what belongs to it',
    sold: ['They only wanted to look. They have looked for eleven coppers.', 'A needle. They prick themselves with it, to see whether it is one.', 'They cannot choose between two reds. You hold one of them behind your back, and then they know.'],
    lines: ['There are forty drawers. In one of them is something you have been looking for since last year.', 'Somebody has breathed on the window, and drawn a heart, and then, it seems, thought again.', 'You know who is going to marry. They buy ribbon, and say that it is for a cousin.'],
    how: o => `You make nothing. You buy what the workshops and the carts bring, in bundles, and sell it in handfuls, and live on what lies between. ${o.where('wares') ? `In ${o.where('wares')}, they have more than they can use, and it is cheaper.` : 'In the towns it is cheaper, where they have any.'} Who marries comes to you first.`,
    made: (n, v, k) => (v < 0.6 ? 'You have cut it crooked, and call it a slant.' : v > 1 ? 'The shears go through it without being asked, and it lies there as if it had been made like that.' : k > 2 ? 'Everything is in its drawer. You have run out of drawers, or of things.' : 'A dozen ends, rolled up, each with its pin. It looks like more than it was.'),
    asks: name => `${name} has been looking at the same button for a while. “I have five,” they say. “It is a coat for six.”`,
    wants: (name, n) => `“A collar,” says ${name}, “and what belongs to it. In ${n} days. I am going to be looked at.”`,
    events: { wed: (o, n) => `“Ribbons,” says ${o.name}. “For the hair, for the hat, and for the goat. In ${n}. The goat is not invited. It comes all the same.”` },
    came: { wed: o => `${o.name} has fetched the ribbons for the wedding, and has worn one of them out of the door.` },
    own: o => {
      const n = o.bag.wares ?? 0;
      return n > 0 && [`Unpack your ${n1(n, 'bundle')}`, () => ((o.b.mat += n), (o.bag.wares = 0), 'For the time of one breath you would like to keep all of it.')];
    },
  }; // prettier-ignore
}
