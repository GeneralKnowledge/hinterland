// A smith: iron from the mines, charcoal from the wood, and customers who are all known. Whoever in the city works with something sharp comes when it is blunt, farms come for a plough,
// and when there is a war the city itself comes, for spears. What a shop is, is in maker.js; who needs what, in js/shops.js (edges, ploughs).
import { TRADES } from 'base/counter.js';
import { ceil, floor, min, n1, round } from './worker.js';
import { Maker } from './maker.js';

const BAR = 1, // of iron, as it comes
  SPEARS = 4, // for the city, in a war
  NEEDS = {
    carpenter: ['a chisel and two hinges', 'The chisel is not a chisel any more. It is a way of being angry at wood.'],
    cooper: ['a drawknife', 'I have been pulling at the same stave since yesterday.'],
    mason: ['a point and a wedge', 'The stone has won.'],
    cobbler: ['an awl and a knife', 'It goes into my thumb. It does not go into the leather.'],
    butcher: ['a cleaver', 'I have to hit everything twice. The customers have begun to look away.'],
    cook: ['a pot with a handle', 'It had a handle.'],
    fletcher: ['a knife for feathers', 'They fly to the left, all of them, and it is the knife.'],
  }; // prettier-ignore

export class Smith extends Maker {
  static id = 'smith';
  static title = 'A smith';
  static about =
    'A fire that must not go out, iron from a hill you have never seen, and a street full of people who remember you when something has broken.';
  static trade = {
    craft: 'smith',
    a: 'a smith',
    mine: 'You work iron',
    place: 'forge',
    under: 'bellows',
    tool: 'hammer',
    verb: 'Work the iron',
    begins: 'Pay for the key, and light the fire',
    hours: [0.04, 0.6], // not in the night: the neighbours have said so
    rounds: 4,
    time: 0.05,
    move: 'smith',
    some: 0.3,
    order: 2,
    days: 8,
    lot: BAR,
    wakes: 'Morning. Under the ash it is still red.',
    none: 'There is no iron, or nothing to make it hot with. You could hit the anvil, and it would sound like work.',
    thins: 'Fold old iron into the new',
    thinned: 'It is as black as the other. One would have to break it to see.',
    honest: 'Use good iron, and nothing else',
    found: 'Somebody has laid two halves of something on the table in the hall. It was yours, and it was one piece.',
    ordered: 'two good knives',
    sold: ['They weigh it in the hand, as if they knew what it should weigh.', 'Nails, a handful. They count them outside, where they think you do not see it.', 'They ask whether it will hold. It will hold longer than the door it is for.'],
    lines: ['The water in the trough is warm. That is you.', 'The iron says by its colour when it is time, and it says it once.', 'The neighbours have stopped complaining. They have started to shout when they talk.'],
    how: o => `A tool takes a morning or two and lasts until it is blunt, and then they come back. Iron comes on the carts, and charcoal with it. ${o.where('iron') ? `In ${o.where('iron')}, they have more of it than they need.` : 'There is little of it anywhere, just now.'}`,
    made: (n, v, k) => (v < 0.6 ? 'It is a tool, as long as nobody uses it.' : v > 1 ? 'It rings. You hit it once more, only to hear that.' : k > 3 ? 'Your arm says that it is enough for today.' : 'A part of it is done. It goes back into the fire.'),
    stuff: mat => (mat < 0.05 ? 'No iron.' : `Iron and charcoal for ${n1(floor(mat / TRADES.smith.per), 'piece')}.`),
    shelf: n => (n < 0.05 ? 'Nothing is finished.' : n < 1 ? 'Something lies there that is not anything yet.' : `${n1(floor(n), 'piece')} on the shelf.`),
    price: (v, has) => `A bar of iron, and what it takes to make it hot, is ${round(10 * v) / 10} coin here. ${has < 4 ? 'There is hardly any in the city.' : 'There is enough in the city.'}`,
    lots: k => n1(k, 'bar'),
    yesterday: n => (n < 0.05 ? 'Yesterday nobody bought anything.' : 'Yesterday somebody did.'),
    asks: name => `${name} has brought a hinge in two pieces. “I can’t pay for it before the end of the month. But the door is open, you see. All night.”`,
    wants: (name, n) => `“Two knives,” says ${name}. “In ${n} days. One of them is a present.”`,
    own: o => {
      const n = o.bag.iron ?? 0;
      return n > 0 && [`Carry your ${n1(n, 'bar')} of iron in`, () => ((o.b.mat += n), (o.bag.iron = 0), 'It falls where it always falls. There is a hole in the floor by now.')];
    },
  }; // prettier-ignore
  // Who wants something by a day is somebody who needs it: the city in a war, or whoever has gone on with something blunt. Only then whoever has the coin.
  asked() {
    const { b, trade, side, people, s, market } = this,
      price = TRADES.smith.price,
      due = this.day + 8;
    if (trade.s.war && trade.sides.some(o => o !== side && trade.atWar(side, o)) && (s.armed ?? -99) < this.day - 16)
      return { id: null, name: 'Somebody from the armoury', n: SPEARS, coin: ceil(SPEARS * price * 1.2), due, arms: true, what: 'four spears', text: `“Four spears,” says the one from the armoury. “In eight days. ${market.name} pays. Ask anybody.”` }; // prettier-ignore
    const o = people.shops.blunt.find(o => o.i !== s.i && (people.of(o.id)?.coin ?? 0) >= price);
    if (!o) return super.asked();
    const [what, says] = NEEDS[o.c];
    return { id: o.id, i: o.i, name: o.name, n: 1, coin: ceil(price * b.dear * 1.1), due, what, text: `“${says}” ${o.name} wants ${what}.` }; // prettier-ignore
  }
  given(o) {
    if (o.i !== undefined) this.people.shops.sharp(o.i);
    if (!o.arms) return;
    this.s.armed = this.day;
    const S = this.trade.s.sides[this.side];
    S.arms = min(170, S.arms + o.n);
  }
  daily(day) {
    const { b } = this,
      came = b?.came ?? [];
    if (b) delete b.came;
    super.daily(day);
    for (const o of came.slice(-2)) this.tell(o.c === 'plough' ? `${o.name} was here, from a farm, and has taken a plough with them. ${o.coin} coin. They walked round it twice.` : `${o.name} was here, and wanted ${NEEDS[o.c][0]}.`); // prettier-ignore
  }
  // Where it is dug, iron costs half of what it costs in the city; but one has to make it hot all the same.
  hands(st) {
    const l = super.hands(st),
      n = this.here,
      K = n?.kind === 'town' && this.trade.s.nodes[n.id].stock;
    if (K && (K.iron ?? 0) >= 2 && (this.bag.iron ?? 0) < 4) {
      const coin = ceil(1.2 * (K.iron < 6 ? 1.5 : 1));
      if (this.bag.coin >= coin) l.push({ d: 1.1, label: `Buy a bar of iron, ${coin} coin`, act: () => {
        K.iron -= 1;
        this.trade.purses.put(n.id, this.spend('iron', coin));
        this.bag.iron = min(4, (this.bag.iron ?? 0) + 1);
        this.g.hint('You know at once why everybody else lets it come on a cart.', 5);
      } }); // prettier-ignore
    }
    return l;
  }
}
