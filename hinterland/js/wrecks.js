// What becomes of a cart that was left lying (`wreck` in the ledger). Whoever lives nearest comes for what is worth having, then for the rest, and
// that wood is burnt or built with there. What was on it is not its business: that lies beside it, for whoever comes by first (base/lies.js). As often as not nobody comes for the rest, and then it stays for good and the place grows over it. How long each lies follows from where and when it happened
// (base/salvage.js), so nothing is saved for it but whether it stays, and the last day on which somebody still needed it to be there. No picture in here.
import { lasting, byDay, staying, agedOf, PICKED, GROWN } from 'base/salvage.js';
import { hash } from 'base/random.js';

const WOOD = 4, // what a cart is worth as wood
  APART = 80, // no two that stay lie nearer than this
  MOST = 60, // and the oldest of more than that sinks in altogether, for the sake of the save
  WIDE = { city: 280, town: 55, farm: 30 }; // from the middle of a place to its last house
export class Wrecks {
  // people(x, z): metres to the nearest house. busy(x, z): 0..1 how much goes by. needed(o): a story still wants it to lie there. dry(x, z): nothing grows there.
  // seen(o): the traveller is near.
  constructor(book, trade, { people, busy, needed, dry, seen } = {}) {
    Object.assign(this, { book, trade });
    this.people = people ?? ((x, z) => Math.min(...trade.set.nodes.map(n => Math.hypot(n.x - x, n.z - z) - WIDE[n.kind]))); // prettier-ignore
    this.busy = busy ?? ((x, z) => (trade.nearest(x, z).d < 25 ? 0.8 : 0));
    this.needed = needed ?? (() => false);
    this.dry = dry ?? (() => false);
    this.seen = seen ?? (() => false);
    this.plans = new Map();
    trade.onDawn = day => this.dawn(day);
  }
  get all() {
    return Object.values(this.book.s.made).filter(o => o.kind === 'wreck');
  }
  leave(x, z, { of, from } = {}) {
    const stays =
        hash(Math.round(x), Math.round(z), 1766) < staying('cart', { people: this.people(x, z), busy: this.busy(x, z) }) &&
        !this.all.some(o => o.stays && Math.hypot(o.x - x, o.z - z) < APART),
      o = { kind: 'wreck', x, z, yaw: hash(Math.round(x), 2, 978) * 6.283, by: null, done: 1, day: this.trade.day, of, from, to: this.#nearest(x, z) }; // prettier-ignore
    if (stays) o.stays = 1;
    if (this.dry(x, z)) o.dry = 1;
    return this.book.make(o);
  }
  // The place whose people come for it: the nearest where anybody lives.
  #nearest(x, z) {
    return this.trade.nearNode({ x, z }, n => this.trade.s.nodes[n.id].folk !== 0)?.id;
  }
  // { picked: when the first of it goes, ends: when the last does, how, to: the place that fetches it }
  plan(o) {
    let p = this.plans.get(o.id);
    if (p && p.kept === o.kept) return p;
    const a = Math.round(o.x),
      b = Math.round(o.z),
      h = q => hash(a, b, 1761 + q),
      from = Math.max(o.day, o.kept ?? 0),
      { days, how } = lasting(
        'cart',
        { people: this.people(o.x, o.z), busy: this.busy(o.x, o.z) },
        h(1),
        h(2),
      ),
      picked = byDay(from + 1 + PICKED * days, h(3)),
      to = (o.to ??= this.#nearest(o.x, o.z)); // settled as it is left (leave): a farm may empty meanwhile
    p = { kept: o.kept, picked, ends: Math.max(picked + 1, byDay(from + 1 + days, h(4))), how, to };
    this.plans.set(o.id, p);
    return p;
  }
  // How it looks now. Called for whatever is near enough to be seen.
  look(o, day) {
    if (this.needed(o)) {
      o.kept = Math.floor(day);
      if (o.stage > 1) o.stage = 1;
      return;
    }
    const { picked, ends } = this.plan(o),
      age = agedOf(day - o.day).stage;
    if (o.stays) {
      o.stage = day < picked ? undefined : age === 'old' ? 2 : 1;
      o.grown = age === 'grown' && o.stage === 1 ? 1 : undefined;
      return;
    }
    o.stage = day >= ends ? 3 : day >= picked ? 1 : undefined;
    o.grown = day - o.day > GROWN && o.stage === 1 ? 1 : undefined;
  }
  // Once a day, seen or not: what has been fetched is written down where it went, and taken out of the book here.
  dawn(day) {
    const { book, trade } = this;
    for (const o of this.all) {
      if (this.needed(o)) {
        o.kept = day;
        continue;
      }
      const { picked, ends, how, to } = this.plan(o),
        N = trade.s.nodes[to];
      if (day < (o.stays ? picked : ends) || o.had) continue;
      if (o.stays) o.had = 1; // the best of it; the rest is left to the grass
      if (how === 'taken' && N) {
        N.stock.wood += o.stays ? WOOD / 2 : WOOD;
        const l = (book.s.reused[to] ??= []);
        l.push(day);
        if (l.length > 5) l.shift();
        const why = book.deeds({ kind: 'robbed', x: o.x, z: o.z, r: 40 }, 1)[0]?.id;
        book.note('salvaged', day, o.x, o.z, {
          by: to,
          what: o.stays ? 'boards' : 'cart',
          w: 0,
          ...(why && { why: [why] }),
        });
      }
      if (!o.stays) this.#gone(o);
    }
    const old = this.all.filter(o => o.stays);
    for (const o of old.slice(0, Math.max(0, old.length - MOST)))
      if (!this.needed(o) && !this.seen(o)) this.#gone(o);
  }
  #gone(o) {
    this.book.raze(o.id);
    this.plans.delete(o.id);
  }
  // Who is at it now, or on the way there or home, within the hour round each visit: [{ o, at: when they are done, last, to }]
  visits(day, span) {
    const l = [];
    for (const o of this.all) {
      if (this.needed(o)) continue;
      const { picked, ends, how, to } = this.plan(o);
      if (how !== 'taken') continue;
      for (const at of o.stays ? [picked] : [picked, ends])
        if (Math.abs(day - at) < span) l.push({ o, at, last: !o.stays && at === ends, to });
    }
    return l;
  }
}
