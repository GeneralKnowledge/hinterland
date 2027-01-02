// A keeper of pigeons: a loft in a city, thirty birds' worth of feathers, and every letter the seat writes or gets, which come and go shut. The letters are those that are
// really written (base/letters.js), and what one does with them is done at the loft (js/letters.js). Nothing else is asked of anybody who has the work.
import { hash } from 'base/random.js';
import { dress } from '../wares.js';
import { wind } from '../asking.js';

const people = (trade, side) => trade.set.nodes.filter(n => n.kind === 'town' && trade.s.nodes[n.id].side === side && trade.s.nodes[n.id].folk > 5); // prettier-ignore
// How much is being written about just now, in the one city and in the other.
function worth(trade, side) {
  const S = trade.s.sides[side],
    knows = trade.lofts[side].s.birds.filter(b => b.eats).length,
    rival = trade.sides.find(o => o !== side);
  // in a city that starves the birds have been eaten
  if (knows < 3) return knows / 10;
  return (
    1 +
    Math.min(2.5, 1.5 * people(trade, side).reduce((v, n) => v + trade.s.nodes[n.id].hunger, 0)) +
    Math.min(1.5, 0.5 * trade.s.gangs.filter(g => trade.heat(side, g.id) > 0.5).length) +
    (S.regard[rival] < -0.2 ? 1 : 0) +
    (trade.s.war ? 1.2 : 0)
  );
}
export class Keeper {
  static id = 'keeper';
  static title = 'A keeper of pigeons';
  static about =
    'A loft in a city, birds that fly out with letters and come home, and wax that comes off if one is careful. Everybody upstairs trusts you.';
  static score() {
    return trade => Math.max(...trade.sides.map(id => worth(trade, id)));
  }
  static begin(g) {
    const { trade } = g.roads,
      side = [...trade.sides].sort((a, b) => worth(trade, b) - worth(trade, a))[0],
      { post } = trade.lofts[side],
      day = Math.floor(g.date());
    g.st.sword = 0;
    dress(g.st, 'cloak', 'wool');
    dress(g.st, 'head', 'bare');
    post.takesOver(day);
    post.s.paid = day;
    post.greets(); // it has been a while since they wrote to each other
    return { kind: 'keeper', name: trade.name('life'), side, since: day, best: hash(g.st.seed, 3, 2413) };
  }
  constructor(g, s) {
    Object.assign(this, { g, s, kind: 'keeper' });
  }
  get name() {
    return this.s.name;
  }
  get side() {
    return this.s.side;
  }
  get city() {
    return this.g.cities.find(c => c.side === this.s.side);
  }
  get post() {
    return this.g.roads.trade.lofts[this.s.side].post;
  }
  get home() {
    const { hands, city } = { hands: this.city.pigeons.hands, city: this.city };
    return hands ?? { x: city.at.x, z: city.at.z };
  }
  start() {
    const K = this.city.pigeons,
      { x, z } = this.home,
      yaw = K.gap ? K.gap.yaw : 0;
    return { x: x + Math.sin(yaw) * 2.2, z: z + Math.cos(yaw) * 2.2, yaw, pitch: 0.1 };
  }
  opening() {
    const { trade } = this.g.roads,
      { loft: L, s } = this.post,
      R = trade.court(this.s.side).regent ?? trade.s.sides[this.s.side].ruler, // a child does not write
      ways = L.s.birds.filter(b => b.eats),
      hungry = people(trade, this.s.side).filter(n => trade.s.nodes[n.id].hunger > 0.25);
    return [
      `You are ${this.s.name}, and you keep the birds of ${this.city.title ?? trade.node[L.node].name}. ${L.s.birds.length} of them, if none has died in the night.`,
      `Most can only come home. ${ways.length} have learned more: you had them fed in one place until they knew it as well as their own ledge. ${ways
        .slice(0, 3)
        .map(b => `${b.name} flies to ${trade.node[b.eats].name}`)
        .join(', ')}, and is back the next day, unless there is a hawk.`,
      `${R?.name ?? 'The seat'} writes, and you tie it on. ${s.desk.length ? 'One lies there already, under the stone, shut with wax.' : 'Nothing lies there this morning.'}`,
      ...(hungry.length ? [`They say there is no bread in ${hungry.slice(0, 2).map(n => n.name).join(' and ')}. If they write, it comes to you first.`] : []), // prettier-ignore
      'Everybody upstairs trusts you. Nobody has ever asked you why.',
    ];
  }
  notes() {
    const { post: P } = this,
      n = P.s.desk.length;
    if (!P.yours) return [`You are ${this.s.name}. You kept the birds once.`];
    return [
      `You are ${this.s.name}, and keep the birds of ${this.g.roads.trade.node[P.loft.node].name}.`,
      n ? `${n === 1 ? 'One letter lies' : `${n} letters lie`} at the loft. If you leave them there until tomorrow, the child who helps you sends them.` : 'No letter is waiting.', // prettier-ignore
      ...(P.s.smell > 0.4 ? ['Upstairs they have begun to ask each other what was really written.'] : []),
      ...(P.s.took
        ? ['You have taken coin for something. It is still in your boot, and you walk differently.']
        : []),
    ];
  }
  marks() {
    const { x, z } = this.home,
      n = this.post.s.desk.length;
    return [
      { x, z, name: 'The loft', mark: 'ruin', note: n ? `${n} waiting` : wind(this.g.st, this.home), m: 60 },
    ];
  }
  loads() {
    return [];
  }
}
