// What becomes of a cart that was left lying (`wreck` in the ledger). Whoever lives nearest comes for what is worth having, then for the rest, and
// that wood is burnt or built with there; where nobody comes it rots. How long each lies follows from where and when it happened
// (base/salvage.js), so nothing is saved for it but the last day on which somebody still needed it to be there. No picture in here.
import { lasting, byDay, PICKED, GROWN } from 'base/salvage.js';
import { hash } from 'base/random.js';

const WOOD = 4, // what a cart is worth as wood
  WIDE = { city: 280, town: 55, farm: 30 }; // from the middle of a place to its last house
export class Wrecks {
  // people(x, z): metres to the nearest house. busy(x, z): 0..1 how much goes by. needed(o): a story still wants it to lie there.
  constructor(book, trade, { people, busy, needed } = {}) {
    Object.assign(this, { book, trade });
    this.people = people ?? ((x, z) => Math.min(...trade.set.nodes.map(n => Math.hypot(n.x - x, n.z - z) - WIDE[n.kind]))); // prettier-ignore
    this.busy = busy ?? ((x, z) => (trade.nearest(x, z).d < 25 ? 0.8 : 0));
    this.needed = needed ?? (() => false);
    this.plans = new Map();
    trade.onDawn = day => this.dawn(day);
  }
  get all() {
    return Object.values(this.book.s.made).filter(o => o.kind === 'wreck');
  }
  leave(x, z, { load = {}, of, from } = {}) {
    return this.book.make({ kind: 'wreck', x, z, yaw: hash(Math.round(x), 2, 978) * 6.283, by: null, done: 1, day: this.trade.day, load, of, from }); // prettier-ignore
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
      to = this.trade.nearNode(o, n => this.trade.s.nodes[n.id].folk !== 0)?.id;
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
    const { picked, ends } = this.plan(o);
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
      if (day >= picked && how === 'taken' && N && Object.keys(o.load).length) {
        for (const k in o.load) if (k in N.stock) N.stock[k] += o.load[k];
        o.load = {};
      }
      if (day < ends) continue;
      if (how === 'taken' && N) {
        N.stock.wood += WOOD;
        const l = (book.s.reused[to] ??= []);
        l.push(day);
        if (l.length > 5) l.shift();
        const why = book.deeds({ kind: 'robbed', x: o.x, z: o.z, r: 40 }, 1)[0]?.id;
        book.note('salvaged', day, o.x, o.z, { by: to, what: 'cart', w: 0, ...(why && { why: [why] }) });
      }
      book.raze(o.id);
      this.plans.delete(o.id);
    }
  }
  // Who is at it now, or on the way there or home, within the hour round each visit: [{ o, at: when they are done, last, to }]
  visits(day, span) {
    const l = [];
    for (const o of this.all) {
      if (this.needed(o)) continue;
      const { picked, ends, how, to } = this.plan(o);
      if (how !== 'taken') continue;
      for (const at of [picked, ends])
        if (Math.abs(day - at) < span) l.push({ o, at, last: at === ends, to });
    }
    return l;
  }
}
