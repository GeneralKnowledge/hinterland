// Those who come to a tavern without the price of a beer, and how they get one all the same. Only in a city: where everybody knows everybody one does it once. Rules only,
// nothing here is drawn; the evening itself is tavern.js.
//   on the slate    the keeper chalks it up, as far as they are good for it. Most pay when they have been paid. Whoever lets it stand has to give their word for it in the end, and that is
//                   in the book of what everybody owes (owns.js), and is asked for there
//   sits down       beside whoever has won, or looks as if. That one buys; and if it never comes back, has had enough one day
//   shows something a trick, a song, a bet that cannot be lost. It is good for as long as they have not all seen it, and somebody has to pay the beers. Who is good at it gets
//                   known for it, and then it is the keeper who pays
//   has something   to sell, out of a coat: what nobody wanted in a shop that day, or what was in somebody else's pocket
// Every beer comes out of the cask and every coin out of somebody's purse.
// Kept in the tavern's book (N.works.inn): folk[i].slate, .due: since when, .idle: until when they have no work, .dry: until when nothing is chalked up for them, .stood: { who bought for them: how often, since they last
//   bought one back }; acts: { who: { name, k: how good, n: how often it went well, since, shown: { trick: how often lately }, last, known: the day they were given a stool } }, sold: [day, what]
//   night.slate { i: mugs }, .stands [[who buys, for whom, mugs]], .trick { by, name, what, at, went: 'well', 'badly' or 'old', mark, n }, .sells { by, name, what, one, coin, kept, to }
//   you.bill, .billed: since when, .late: has the judge been told
import { hash } from './random.js';
import { GIFTS } from './kept.js';
import { because } from './ledger.js';

const { min, max, floor } = Math,
  PRICE = 1,
  MOST = 6, // mugs on a slate, for somebody nobody has anything against
  WAITS = 14, // days it may stand there
  FOOL = 4, // so often one buys somebody a beer without thinking about it
  KNOWN = 14; // evenings that went well
// bet: somebody has to say that it cannot be done. hard: how often it goes wrong for a beginner
export const TRICKS = {
  cups: { bet: 1, hard: 0.35 },
  hat: { bet: 1, hard: 0.15 },
  egg: { bet: 1, hard: 0.3 },
  three: { bet: 1, hard: 0.25 },
  ear: { hard: 0.3 },
  knot: { hard: 0.35 },
  straw: { hard: 0.3 },
  song: { hard: 0.2 },
  joke: { hard: 0.25 },
  goose: { hard: 0.2 },
};
const ALL = Object.keys(TRICKS);

export class Cadgers {
  constructor(tavern) {
    this.tavern = tavern;
    // who of the city has no work and can do something: () => [{ id, name }], and who has something to sell: () => [{ id, name, what, coin, kept, shop }]
    this.idle = () => [];
    this.sellers = () => [];
  }
  get s() {
    return this.tavern.s;
  }
  get trade() {
    return this.tavern.works.trade;
  }
  get acts() {
    return (this.s.acts ??= {});
  }
  r() {
    return this.trade.r('cadgers');
  }
  // What somebody is like, as long as they come here. By who they are, where that is known.
  nature(i) {
    const id = String(this.tavern.who?.(i) ?? i),
      k = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);
    return { wit: hash(k, 1, 3307), cheek: hash(k, 2, 3307), honest: hash(k, 3, 3307) };
  }
  #person(i) {
    const id = this.tavern.who?.(i);
    return (id && this.trade.residents.person(id)) || null;
  }
  get keeper() {
    return this.#person(-5); // the nth of the thousand before the regulars (hinterland/js/places.js)
  }
  limit(p) {
    if (p.dry > this.tavern.day) return 0;
    const id = this.tavern.who?.(p.i);
    return max(1, floor(MOST * (id ? 0.4 + this.trade.owns.trust(id, this.keeper?.id) : 1)));
  }
  // Somebody without a coin: do they come all the same?
  lets(p) {
    const { wit, cheek } = this.nature(p.i);
    return (p.slate ?? 0) < this.limit(p) || wit > 0.55 || cheek > 0.5;
  }

  // Somebody has been put off work, and has no wages until there is something again: sooner where the city has coin to spare.
  idles(p, day) {
    const ease = min(1, this.trade.purses.ease({ id: this.tavern.works.node, kind: 'city' }));
    if (p.idle > day) return true;
    delete p.idle;
    if (this.r() > 0.004 + 0.006 * (1 - ease)) return false;
    p.idle = day + 8 + floor(36 * this.r());
    return true;
  }

  // ---------------------------------------------------------------- an evening
  // who: those who are there. Gives [{ a, b, why, w }]: who would hit whom, and how likely that is.
  evening(N, who, day) {
    const { s } = this,
      S = this.tavern.store,
      cross = [];
    Object.assign(N, { slate: {}, stands: [] });
    for (const p of who) this.#pays(p, S, day);
    const broke = who.filter(p => p.coin < PRICE && !N.beer[p.i]);
    this.#treats(N, who, S);
    // one of them shows something, or somebody comes in who does
    const act = this.#act(broke, day);
    for (const p of broke) {
      if (act?.p === p) continue;
      const { cheek } = this.nature(p.i);
      if (cheek > 0.5 && this.#hangs(N, p, who, S, cross)) continue;
      if ((p.slate ?? 0) < this.limit(p)) {
        const n = this.tavern.draw(min(this.limit(p) - (p.slate ?? 0), 1 + floor(2.5 * p.thirst * this.r())));
        if (!n) continue;
        p.slate = (p.slate ?? 0) + n;
        p.due ??= day;
        N.slate[p.i] = N.beer[p.i] = n;
      } else this.#hangs(N, p, who, S, cross);
    }
    if (act) this.#shows(N, act, who, S, day, cross);
    this.#sells(N, who, S, day);
    for (const id in s.acts) if (day - s.acts[id].last > 200) delete s.acts[id];
    return cross;
  }
  // What is on the slate. Some pay before they sit down. Some have to be asked, and then there is nothing for it but to give one's word.
  #pays(p, S, day) {
    if (!p.slate) return;
    const { honest } = this.nature(p.i),
      late = day - p.due;
    if (p.coin > 0 && this.r() < 0.35 + 0.4 * honest + 0.03 * late) {
      const n = min(p.slate, p.coin);
      p.coin -= n;
      S.coin += n;
      if (!(p.slate -= n)) (delete p.slate, delete p.due);
      else p.due = max(p.due, day - WAITS / 2); // something is something
      return;
    }
    if (late < WAITS) return;
    const q = this.#person(p.i),
      k = this.keeper,
      n = p.slate;
    delete p.slate;
    delete p.due;
    p.dry = day + 48;
    if (q && k && !q.gone && !k.gone && q.id !== k.id && q.node === k.node && q.house !== k.house) this.trade.owns.promises(q, k, { what: 'coin', n, days: 16, why: this.trade.note('the slate was full', this.tavern.at, { node: this.tavern.works.node, by: q.id, name: q.name, to: k.id, of: k.name, n, w: 0 })?.id }); // prettier-ignore
  }
  // Who has had beers from somebody, and has coin today. Some remember it.
  #treats(N, who, S) {
    for (const p of who) {
      if (!p.stood) continue;
      for (const j of Object.keys(p.stood)) {
        const q = this.s.folk[j];
        if (!who.includes(q) || p.coin < 3 || this.r() > 0.15 + 0.5 * this.nature(p.i).honest) continue;
        if (!this.#buys(N, p, q, 1, S)) continue;
        delete p.stood[j];
        if (q.grudge[p.i]) q.grudge[p.i] *= 0.5;
      }
      if (!Object.keys(p.stood).length) delete p.stood;
    }
  }
  #buys(N, by, to, n, S) {
    n = this.tavern.draw(min(n, by.coin));
    if (!n) return 0;
    by.coin -= n * PRICE;
    S.coin += n * PRICE;
    N.beer[to.i] = (N.beer[to.i] ?? 0) + n;
    N.stands.push([by.i, to.i, n]);
    return n;
  }
  // Beside whoever has most in front of them, and does not mind them yet.
  #hangs(N, p, who, S, cross) {
    const l = who
        .filter(q => q !== p && q.coin >= 3 && !(q.grudge[p.i] > 0.3))
        .sort((a, b) => b.coin - a.coin),
      q = l[this.r() < 0.7 ? 0 : floor(this.r() * l.length)];
    if (!q || !this.#buys(N, q, p, 1 + +(q.coin > 7), S)) return false;
    const n = ((p.stood ??= {})[q.i] = (p.stood[q.i] ?? 0) + 1);
    if (n > FOOL) {
      q.grudge[p.i] = min(1, (q.grudge[p.i] ?? 0) + 0.14);
      cross.push({ a: q, b: p, why: 'sponger', w: 0.35 + 0.4 * q.hot, n });
    }
    return true;
  }

  // ---------------------------------------------------------------- somebody shows something
  #act(broke, day) {
    const l = broke
      .map(p => ({
        p,
        id: String(this.tavern.who?.(p.i) ?? p.i),
        name: this.tavern.name(p.i),
        wit: this.nature(p.i).wit,
      }))
      .filter(o => o.wit > 0.55 && (!this.tavern.who || this.#person(o.p.i)));
    // who has a stool here comes whether they need it or not
    if (this.r() < 0.6) for (const o of this.idle(day)) l.push({ ...o, wit: 0.56 + 0.4 * this.r() });
    for (const o of l) o.v = o.wit + 0.03 * min(12, this.acts[o.id]?.n ?? 0);
    return l.sort((a, b) => b.v - a.v)[0] ?? null;
  }
  #shows(N, { p, id, name, wit }, who, S, day, cross) {
    const a = (this.acts[id] ??= { name, k: 0.3 * wit, n: 0, since: day, shown: {}, last: day }),
      // people forget a trick, if one leaves them time
      rest = (day - a.last) / 12;
    for (const t in a.shown) if ((a.shown[t] = max(0, a.shown[t] - rest)) === 0) delete a.shown[t];
    const knows = ALL.filter((t, i) => hash(wit * 1e4, i, 3308) < 0.35 + 0.6 * a.k),
      what = knows.sort((x, y) => (a.shown[x] ?? 0) - (a.shown[y] ?? 0) || hash(day, ALL.indexOf(x), 3309) - hash(day, ALL.indexOf(y), 3309))[0] ?? 'joke', // prettier-ignore
      { bet, hard } = TRICKS[what],
      old = (a.shown[what] ?? 0) > 3,
      went = old ? 'old' : this.r() < hard * (1.3 - a.k) ? 'badly' : 'well',
      rich = who.filter(q => q !== p && q.coin >= 2);
    a.shown[what] = (a.shown[what] ?? 0) + 1;
    a.last = day;
    a.name = name;
    a.k = min(1, a.k + 0.02);
    const T = (N.trick = {
      by: p?.i ?? null,
      id,
      name,
      what,
      went,
      at: 0.56 + floor(90 * this.r()) / 1000,
      n: 0,
    });
    // a mug before them first, and after that it is coin
    const gives = (q, n) => {
      for (; n > 0 && q.coin >= PRICE; n--) {
        const has = p ? (N.beer[p.i] ?? 0) : (T.mugs ?? 0);
        if (has < 2 && this.tavern.draw()) {
          q.coin -= PRICE;
          S.coin += PRICE;
          if (p) N.beer[p.i] = has + 1;
          else T.mugs = has + 1;
        } else {
          q.coin -= 1;
          if (p) p.coin += 1;
          else this.trade.residents.person(id).coin += 1;
        }
        T.n++;
      }
    };
    if (bet && !old) {
      // somebody says that it cannot be done. Those who have paid for it before do not, or not in the same voice
      const q = rich[floor(this.r() * rich.length)];
      if (!q) return;
      T.mark = q.i;
      if (went === 'well') {
        gives(q, 2);
        const had = (a.marks ??= {});
        had[q.i] = (had[q.i] ?? 0) + 1;
        if (had[q.i] > 2 && p) {
          q.grudge[p.i] = min(1, (q.grudge[p.i] ?? 0) + 0.2);
          cross.push({ a: q, b: p, why: 'trick', w: 0.4 + 0.4 * q.hot });
          delete had[q.i];
        }
      } else if (p && this.tavern.draw()) {
        // it was a bet
        p.slate = (p.slate ?? 0) + 1;
        p.due ??= day;
        N.beer[q.i] = (N.beer[q.i] ?? 0) + 1;
      }
    } else if (went === 'well') for (const q of rich) if (this.r() < 0.2 + 0.35 * a.k && T.n < 5) gives(q, 1);
    if (went !== 'well') return;
    a.n++;
    if (a.known) return;
    if (a.n >= KNOWN && day - a.since > 40) {
      a.known = day;
      this.trade.note('their beer is free', this.tavern.at, { node: this.tavern.works.node, by: p && !this.tavern.who ? null : id, name, what, w: 1 }); // prettier-ignore
    }
  }

  // ---------------------------------------------------------------- somebody has something under their coat
  #sells(N, who, S, day) {
    const l = this.sellers(day).filter(o => o.what in GIFTS);
    if (!l.length || this.r() > 0.3) return;
    const o = l[floor(this.r() * l.length)],
      coin = max(1, floor(GIFTS[o.what].coin * (o.kept ? 0.6 : 1))),
      to = who.filter(q => q.coin >= coin + 3)[0],
      X = (N.sells = { ...o, one: GIFTS[o.what].one, coin, at: 0.52 + floor(60 * this.r()) / 1000 }),
      q = to && this.r() < 0.5 ? this.#person(to.i) : null;
    if (!q || q.id === o.id) return;
    X.to = to.i;
    to.coin -= coin;
    this.trade.residents.person(o.id).coin += coin;
    this.sold(X, q);
  }
  // It has gone on, and is the same thing wherever it goes. q: { id, name, node }.
  sold(X, q) {
    X.gone = 1;
    if (!X.kept) return;
    const { kept } = this.trade,
      o = kept.get(X.kept);
    if (!o) return;
    const e = this.trade.note('sold it on', this.tavern.at, { node: this.tavern.works.node, by: X.id, name: X.name, what: o.what, kept: o.id, other: q.name, mind: q.id, n: X.coin, w: 0, why: because(o.hands.at(-1)[5]) }); // prettier-ignore
    kept.goes(o.id, q, 'sold', e?.id);
  }

  // ---------------------------------------------------------------- whoever is playing
  // A beer on the slate: null, 'dry' or 'full'.
  chalks(day = floor(this.tavern.day)) {
    const { you } = this.s;
    if (this.owing(day)) return 'full';
    if (!this.tavern.draw()) return 'dry';
    you.bill = (you.bill ?? 0) + 1;
    you.billed ??= day;
    return null;
  }
  // There will be nothing more on it before that is paid.
  owing(day = floor(this.tavern.day)) {
    const { you } = this.s;
    return (you.bill ?? 0) >= MOST || (you.bill > 0 && day - you.billed > WAITS);
  }
  settles(purse) {
    const { you } = this.s,
      n = min(purse.coin, you.bill ?? 0);
    purse.coin -= n;
    this.tavern.store.coin += n;
    if (!(you.bill -= n)) (delete you.billed, delete you.late);
    return n;
  }
  // Every morning. Whoever never comes back to pay hears of it from the judge.
  dawn(day) {
    const { you } = this.s,
      k = this.keeper,
      C = this.trade.cases[this.tavern.works.node];
    if (!(you.bill > 0) || you.late || day - you.billed < 3 * WAITS || !k || !C) return;
    you.late = 1;
    C.done({
      kind: 'defaulted',
      by: 'you',
      to: k.id,
      what: 'what was owed',
      worth: you.bill,
      saw: [k.id],
      place: this.tavern.works.node,
      day,
    });
  }
  // The traveller shows them something they have learned. k: how good they are at it. Gives { went, n: what it came to, mark }; n is coin or mugs, out of the others' purses.
  yours(what, k, who, purse) {
    const { bet, hard } = TRICKS[what],
      y = (this.s.you.shown ??= {}),
      day = floor(this.tavern.day),
      rich = who.map(i => this.s.folk[i]).filter(p => p.coin >= 2),
      old = (y[what]?.[0] ?? 0) > 2 && day - y[what][1] < 30,
      went = old ? 'old' : this.r() < hard * (1.4 - k) ? 'badly' : 'well',
      q = rich[floor(this.r() * rich.length)];
    y[what] = [(day - (y[what]?.[1] ?? day) < 30 ? (y[what]?.[0] ?? 0) : 0) + 1, day];
    let n = 0;
    if (went === 'well')
      for (const p of bet ? [q, q] : rich.slice(0, 3)) {
        if (!p || p.coin < 1) continue;
        p.coin -= 1;
        purse.coin += 1;
        n++;
      }
    else if (went === 'badly' && bet && q && purse.coin >= 1) {
      purse.coin -= 1;
      q.coin += 1;
    }
    return { went, n, mark: q?.i };
  }
}
