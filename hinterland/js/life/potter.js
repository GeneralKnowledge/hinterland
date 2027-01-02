// A potter: clay that lies under everybody's feet where there is water, a fire that eats wood, and houses in which something has been dropped. Clay can be dug by any bank.
// What a shop is, is in maker.js; who needs what, in js/shops.js.
import { season } from 'base/season.js';
import { sample, water } from '../map.js';
import { Maker, plain } from './maker.js';
import { min, n1 } from './worker.js';

const HOD = 0.1, // of what the wheel counts in, in one hod: two pots
  MOST = 6;

export class Potter extends Maker {
  static id = 'potter';
  static title = 'A potter';
  static about =
    'Mud, a wheel and a fire. Most of what you make is broken within the year, and that is what you live on.';
  static trade = {
    ...plain('potter', { piece: 'pot', of: 'clay', load: 'cartload', few: 2, lot: 0.5, less: 'There is hardly any. When the ground is frozen nobody digs.' }),
    craft: 'potter',
    a: 'a potter',
    mine: 'You make pots',
    place: 'pottery',
    under: 'drying shelf',
    tool: 'wheel',
    verb: 'Throw and fire',
    begins: 'You pay for the key, and carry out somebody else’s shards',
    hours: [0.03, 0.64],
    rounds: 4,
    time: 0.045,
    move: 'throws',
    some: 1,
    order: 6,
    wakes: 'Morning. The kiln is still warm, and somebody’s hens have found that out.',
    none: 'There is no clay. You have scraped the wheel already, and made an egg cup of it.',
    thins: 'Take the pots out before they are done',
    thinned: 'They are a little paler, and they ring a little lower. So do you, when somebody knocks.',
    honest: 'Leave them in the fire as long as they need',
    found: 'Somebody has poured hot soup into a bowl of yours, in the hall. The judge has had to go home and change.',
    brought: 'It comes on a cart from the pits before the gate, wet, and lies in the yard like something that has been found in a river.',
    ordered: 'six bowls',
    sold: ['They look for one without a fault, and then take the one with the thumb mark.', 'A jug. They pour nothing out of it, twice, to see how it does that.', 'They need one that goes with the other five. There is no such thing. They take it.'],
    lines: ['There is a fingerprint in every one of them. In some it is somebody else’s.', 'Three have burst in the night. It sounds like somebody putting down a plate in anger.', 'Your hands are clean. They are the only thing here that is.'],
    how: o => `You can make four or five pots in a day, and they keep. Clay is dug before the gates; where there is a bank and water you can dig it yourself, as long as it is not frozen. The fire needs wood${o.N.stock.wood < 10 ? ', and there is hardly any' : ''}. Cooks and bakers and butchers break more than all the others together.`,
    made: (n, v, k) => (v < 0.6 ? `${n1(Math.max(1, Math.round(n)), 'pot')}. They all lean to the same side, so that it looks meant.` : v > 1 ? 'It comes up between your hands as if it had been in there all the time.' : k > 3 ? 'The last one has gone round without you for a while.' : `${n1(Math.max(1, Math.round(n)), 'pot')} more on the board.`),
    asks: name => `${name} has brought a pot in four pieces, in a cloth. “I know. I only thought, perhaps you have one that has not turned out well.”`,
    wants: (name, n) => `“Six bowls,” says ${name}. “In ${n} days. There were six. I don’t want to talk about it.”`,
    events: { wed: (o, n) => `“Bowls for two,” says ${o.name}. “Four of them, so that they can break two. It is the custom, and if it isn’t they will do it all the same.” In ${n}.` },
    lacks: {
      cook: ['bowls for the cookshop', 'They bring them back, mostly. Mostly they bring back a part.'],
      baker: ['dishes for the dough', 'It has gone over the edge in the night, and taken the edge along.'],
      butcher: ['jars for the lard', 'One has cracked, and now the whole floor is a slide.'],
    },
    came: { wed: o => `${o.name} has taken four bowls, for two people. They held them up to the light, one after the other.` },
    own: o => {
      const n = o.bag.clay ?? 0;
      return n > 0 && [`Tread ${n1(n, 'hod')} of your own clay`, () => ((o.b.mat += n * HOD), (o.bag.clay = 0), 'You tread it with bare feet until there is no stone in it. There was one.')];
    },
  }; // prettier-ignore
  // By the water, wherever that is.
  hands(st) {
    const l = super.hands(st);
    if ((this.bag.clay ?? 0) >= MOST || !this.#bank(st)) return l;
    l.push({ d: 2.5, label: 'Dig for clay', act: () => {
      if (!this.works('spade', undefined, { time: 0.012 })) return;
      if (season(this.day).cold > 0.8) return this.g.hint('It is frozen. It rings, which clay should only do later.', 5);
      this.bag.clay = min(MOST, (this.bag.clay ?? 0) + 1);
      this.g.hint(this.bag.clay === 1 ? 'Grey, and it holds the mark of the spade. That is what you wanted.' : `${n1(this.bag.clay, 'hod')}. ${this.bag.clay >= MOST ? 'You could not carry another.' : 'The hole fills with water behind you.'}`, 5);
    } }); // prettier-ignore
    return l;
  }
  #bank({ x, z, yaw }) {
    if (water(x, z) - sample(x, z) > 0.1) return false;
    return [2.5, 4].some(d => {
      const a = x - Math.sin(yaw) * d,
        b = z - Math.cos(yaw) * d;
      return water(a, b) - sample(a, b) > 0.15;
    });
  }
}
