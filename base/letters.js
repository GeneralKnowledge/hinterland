// Letters. Whoever rules a city writes to its towns and to the other ruler: a cart with bread is coming, or none is; soldiers are coming; keep your cart at home;
// how do you do; let us stop this. A letter goes with a bird that has learned to fly there and back (pigeons.js), and whoever keeps the birds has every one of
// them in their hands. Nearly always they tie it on, let the bird go and live their life. But they are somebody (memory.js, residents.js): they may be poor, or have been
// wronged, or have something they would rather nobody knew, and there are others who would pay for what is in a letter, or for a letter that says something else.
//
// What a letter says when it arrives is all anybody there knows of it: it is written down as a deed ('letter'), and what the place makes of it is a line in
// follows.js. What was really written stays here, in the loft, until somebody finds out: carts come and go, and people compare what they were told.
// Plain data, N.post of the city:
//   next, desk: [letter that waits for its bird], log: [the last ones, sent or come], smell: 0 to 1, how much people wonder, wrote: day of the last greeting,
//   hold: { kind: 'gang' | 'rival' | 'guard' | 'grain', id, name, how: 'paid' | 'squeezed', want: 'sells' | 'holds' | 'sours', since, until, coin } or none,
//   secret: { what: 'sold' | 'lost', day }: what somebody could hold over them,
//   offer: the same as hold, while somebody who is playing has not answered; you: the day since which whoever is playing keeps the birds
//   a letter { id, kind, to: node, from: node, day, wrote: what was written, says: what it says now, goes: day, did: 'held' | 'changed' | 'burnt', why, sold: to whom, read, gone, there, lost }
//   kinds: count (how much is in your barn?) and counted { n }, own { by, to, whom, what }: somebody in the city writes to somebody they know,
//          ask (a town has no bread), answer { n } of a cart, watch { by } an army, thieves { by }, greeting { tone: -1 to 1 }, answered { tone }, peace {}
//   e on a letter: the id of the deed it was written because of (a town's hunger for 'ask' and 'answer', the guards sent for 'thieves', the march for
//   'watch', the war for 'peace'); the 'letter' deed names it, and a 'promised' names the 'letter'.
// Chance from the stream 'letters'.
import { hash } from './random.js';
import { because } from './ledger.js';

const { max, min, floor, round, hypot } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  LIGHT = [0.02, 0.6], // when one lets a bird go
  WAITS = 0.7, // of a day, and then the child who helps at the loft sends what somebody who is playing has left lying
  LOG = 10;
// What each of those with something to gain would like, and which letters that is about.
const WANTS = { gang: 'sells', rival: 'sells', guard: 'sours', grain: 'holds' },
  ABOUT = {
    gang: ['answer', 'thieves'],
    rival: ['ask', 'counted', 'peace', 'watch'],
    guard: ['greeting', 'peace'],
    grain: ['ask', 'counted'],
  };

export class Post {
  constructor(loft) {
    this.loft = loft;
    this.trade = loft.trade;
    this.side = loft.side;
  }
  get s() {
    return (this.loft.N.post ??= { next: 1, desk: [], log: [], smell: 0, wrote: floor(this.trade.day) });
  }
  r() {
    return this.trade.r('letters');
  }
  get S() {
    return this.trade.s.sides[this.side];
  }
  get court() {
    return this.trade.courts[this.side];
  }
  get rival() {
    return this.trade.sides.find(o => o !== this.side) ?? null;
  }
  // Whoever keeps the birds, as residents.js has them, or null: whoever is playing, or nobody since the last one went.
  get who() {
    const p = this.s.you === undefined && this.trade.residents.person(this.loft.keeper);
    return p && !p.gone ? p : null;
  }
  get yours() {
    return this.s.you !== undefined;
  }
  // How much of what they are asked to do they would do, 0 to 1. Somebody who has enough and was never wronged will hardly listen.
  weak(p) {
    const R = this.court?.ruler,
      feel = R ? this.trade.lives.feels(p.id, this.court.mind(R)) : 0;
    return clamp(0.1 + (p.coin < 2 ? 0.2 : 0) + (p.bread < 1.5 ? 0.15 : 0) + 0.45 * max(0, -feel) + 0.35 * (0.45 - p.care)); // prettier-ignore
  }

  // ---- writing
  // e: the id of the deed it is written because of, if any; whoever reads it is told so (the 'letter' names it)
  write(kind, to, wrote, e) {
    const { s, trade } = this;
    if (!this.#flies(to) || s.desk.some(l => l.kind === kind && l.to === to)) return null;
    const l = { id: s.next++, kind, from: this.loft.node, to, day: trade.day, wrote, says: { ...wrote }, goes: this.#light(trade.day + 0.03), ...(e != null && { e }) }; // prettier-ignore
    s.desk.push(l);
    if (!this.yours) this.#handles(l);
    else trade.onLetter?.(this.side, l);
    return l;
  }
  // Is there a bird for it, at home or out just now?
  #flies(to) {
    const { birds, air } = this.loft.s;
    return birds.some(b => b.eats === to) || air.some(e => e.bird.eats === to && e.lost === undefined);
  }
  #light(day) {
    const u = day % 1;
    return u < LIGHT[0] ? floor(day) + LIGHT[0] : u > LIGHT[1] ? floor(day) + 1 + LIGHT[0] : day;
  }
  // The next one that is tied on, for whoever draws the loft: or null.
  get next() {
    return this.s.desk.reduce((a, l) => (!a || l.goes < a.goes ? l : a), null);
  }
  step() {
    const { s, trade } = this;
    // where one bird has two to carry, the ruler's goes first
    for (const l of [...s.desk].sort((a, b) => (a.kind === 'own') - (b.kind === 'own'))) {
      if (this.yours && !l.sealed && trade.day - l.day < WAITS) continue;
      if (trade.day >= l.goes && (l.in || trade.day % 1 < 0.64)) this.#leaves(l);
    }
  }
  #leaves(l) {
    const { s, trade } = this;
    if (
      !l.in &&
      l.did !== 'held' &&
      l.did !== 'burnt' &&
      !this.loft.courier(l.to) &&
      this.#flies(l.to) &&
      trade.day - l.day < 4
    )
      return void (l.goes = this.#light(trade.day + 0.2)); // its bird is out: it waits
    s.desk = s.desk.filter(o => o !== l);
    if (l.did !== 'held' && l.did !== 'burnt') {
      if (l.in) this.#read(l, l.from);
      else {
        const bird = this.loft.courier(l.to);
        if (!bird)
          l.lay = true; // it was eaten, or has not come back
        else if (!this.loft.sends(bird, { ...l })) l.lost = true;
      }
    }
    this.#keeps(l);
  }
  #keeps(l) {
    const { s } = this;
    l.gone = round(this.trade.day * 100) / 100;
    s.log.push(l);
    if (s.log.length > LOG) {
      const i = s.log.findIndex(o => !o.did && !o.sold && ['own', 'count', 'counted'].includes(o.kind)); // what nobody will ask about
      s.log.splice(max(0, i), 1);
    }
  }

  // The bird has the letter, and the loft its own note of it.
  #ours(l) {
    return this.s.log.find(o => o.id === l.id && l.id !== undefined) ?? l;
  }

  // ---- arriving
  // A bird of ours has come down where it was sent. What they write back goes home with it in the morning.
  arrives(l) {
    const { trade } = this,
      n = trade.node[l.to],
      N = trade.s.nodes[l.to];
    this.#ours(l).there = round(trade.day * 100) / 100;
    // what people write to each other, and what is counted, is nobody's news
    const d = ['own', 'count'].includes(l.kind) ? null : trade.note('letter', n, { by: this.side, to: n.id, what: l.kind, ...(l.says.n !== undefined && { n: l.says.n }), ...(l.says.tone !== undefined && { tone: l.says.tone }), ...(l.says.safe && { safe: true }), ...(l.says.by && { of: l.says.by }), why: because(l.e), w: 0 }); // prettier-ignore
    if (l.kind === 'answer' && l.says.n > 0)
      N.promised = { day: trade.day, false: !(l.wrote.n > 0), e: d?.id };
    if (l.kind === 'own') this.#heard(l, n);
    // a place that does not love its ruler has always less in the barn than one would think
    if (l.kind === 'count') return { kind: 'counted', wrote: { n: round((N.stock?.food ?? 0) * (N.loyal < 0.35 ? 0.5 : 1)) } }; // prettier-ignore
    if (l.kind === 'greeting' && n.kind === 'city') return { kind: 'answered', wrote: { tone: this.#tone(N.side, this.side) } }; // prettier-ignore
    return null;
  }
  // Something came in with a bird: a town that asks, or what the other ruler writes back. It is carried up, or not.
  comes(kind, from, wrote, e) {
    const { s, trade } = this,
      l = { id: s.next++, kind, in: true, from, to: this.loft.node, day: trade.day, wrote, says: { ...wrote }, goes: trade.day + 0.02, ...(e != null && { e }) }; // prettier-ignore
    if (this.yours) {
      s.desk.push(l);
      trade.onLetter?.(this.side, l);
      return;
    }
    this.#handles(l);
    if (l.did !== 'held') this.#read(l, from);
    this.#keeps(l);
  }
  // Whoever rules has it in their hands now, and does something about what it says.
  #read(l, from) {
    const { trade, side, s } = this;
    if (l.kind === 'answered') {
      const o = trade.s.nodes[from].side;
      if (o !== side) trade.regard(side, o, 0.05 * l.says.tone);
    }
    if (l.kind === 'counted') {
      (s.counts ??= {})[from] = { n: l.says.n, day: floor(trade.day) };
      if (l.says.n < 5) l.sent = this.loft.bread(from, 10);
    }
    if (l.kind === 'ask') {
      trade.onAsked?.(side, l);
      if (trade.yours(side)) return; // whoever plays the ruler decides for themselves
      // where a cart goes, that is written to them when it sets out (trade.relief)
      // and somebody who wrote last week that the barn was full is not believed
      const c = s.counts?.[from],
        full = c && c.n > 20 && trade.day - c.day < 9;
      l.sent = full && this.r() < 0.7 ? 0 : this.loft.bread(from, l.says.n, l.e);
      if (!l.sent) this.write('answer', from, { n: 0 }, l.e);
    }
  }

  // ---- what is written, and when
  // How one ruler writes to another: by what they are like, and what they think of them.
  #tone(a, b) {
    const S = this.trade.s.sides[a],
      R = this.trade.courts[a]?.will();
    if (!R) return 0;
    return round(clamp(1.4 * (S.regard[b] ?? 0) + 0.9 * (R.just - 0.45) - 0.9 * (R.bold - 0.5) + 0.8 * (this.r() - 0.5), -1, 1) * 10) / 10; // prettier-ignore
  }
  greets() {
    const { rival, trade } = this;
    if (rival && !trade.atWar(this.side, rival) && this.write('greeting', trade.set.sides[rival].seat, { tone: this.#tone(this.side, rival) })) this.s.wrote = floor(trade.day); // prettier-ignore
  }
  // Every few days whoever rules wants to know how much a town has, and somebody in the city has something to say to somebody who lives there.
  #everyday() {
    const { trade, side } = this,
      ways = [...this.loft.s.birds, ...this.loft.s.air.map(e => e.bird)].map(b => b.eats).filter(Boolean);
    for (const to of ways)
      if (trade.node[to].kind === 'town' && trade.s.nodes[to].side === side && this.r() < 0.16) this.write('count', to, {}); // prettier-ignore
    for (let i = 0; i < 2 && ways.length; i++)
      if (this.r() < 0.7) this.#somebody(ways[floor(this.r() * ways.length)]);
  }
  #somebody(to) {
    const { trade } = this,
      p = trade.residents.any?.(this.loft.node, this.r()),
      q = trade.residents.any?.(to, this.r()),
      feel = p && q ? trade.lives.feels(p.id, q.id) : 0;
    if (p?.gone || q?.gone) return;
    const what = p?.coin < 1.5 ? 'owes' : feel < -0.2 || this.r() < 0.12 ? 'over' : feel > 0.2 || this.r() < 0.45 ? 'love' : this.r() < 0.4 ? 'sorry' : 'well'; // prettier-ignore
    this.write('own', to, { by: p?.name ?? trade.name('letters'), to: q?.name ?? trade.name('letters'), ...(q && { whom: q.id }), what }); // prettier-ignore
  }
  // Whoever it was written to has it read to them, and it stays with them.
  #heard(l, n) {
    if (!l.wrote.whom) return;
    const is = { love: { good: 0.7, relief: 0.2 }, over: { loss: 0.7, hurt: 0.2 }, owes: { loss: 0.3, wrong: 0.2 }, sorry: { relief: 0.5, good: 0.2 }, well: { good: 0.2 } }[l.says.what]; // prettier-ignore
    this.trade.lives.happened({
      who: [l.wrote.whom],
      thing: `a letter from ${l.wrote.by}`,
      did: 'read',
      ...is,
      place: n.name,
    });
  }
  // Somebody has gone up and said what they saw at the loft: tomorrow it is looked into.
  told() {
    this.s.smell = 1;
  }
  // Those who live nearest to where a band was seen last are told that guards are on their way.
  thieves(node, by, e) {
    const { s, trade } = this;
    if (!node || node.id === this.loft.node || trade.day - (s.told?.[by] ?? -99) < 10) return;
    if (this.write('thieves', node.id, { by }, e)) s.told = { ...Object.fromEntries(Object.entries(s.told ?? {}).filter(([, d]) => trade.day - d < 10)), [by]: floor(trade.day) }; // prettier-ignore
  }
  // An army is on its way there. False if no bird goes there: then somebody has to ride.
  watch(to, by, e) {
    return !!this.loft.courier(to) && !!this.write('watch', to, { by }, e);
  }
  dawn() {
    const { s, trade, rival } = this,
      { day } = trade;
    s.smell *= 0.985;
    this.#promised();
    const p = this.who;
    if (p) this.#lives(p);
    else if (s.hold && !this.yours) delete s.hold;
    if (this.yours) this.#yours();
    this.#finds();
    if (this.S.ruler && !trade.yours(this.side)) this.#everyday();
    if (!rival || trade.yours(this.side) || !this.S.ruler) return;
    const seat = trade.set.sides[rival].seat;
    if (trade.atWar(this.side, rival)) {
      if (this.S.weary > 0.5 && day - s.wrote > 8 && this.r() < 0.2 && this.write('peace', seat, {}, trade.s.war?.e)) s.wrote = floor(day); // prettier-ignore
    } else if (day - s.wrote > 18 && this.r() < 0.1) {
      this.greets();
    }
  }
  // A town was told that bread is coming. When none has come they have had time to think about it.
  #promised() {
    const { trade, s } = this;
    for (const n of trade.set.nodes) {
      const N = trade.s.nodes[n.id];
      if (!N.promised || N.side !== this.side) continue;
      if (N.hunger < 0.12) delete N.promised;
      else if (trade.day - N.promised.day > 5) {
        if (N.promised.false) s.smell = clamp(s.smell + 0.3);
        N.loyal = clamp(N.loyal - 0.08);
        trade.note('promised', n, { by: this.side, to: n.id, why: because(N.promised.e), w: 1 });
        delete N.promised;
      }
    }
  }

  // ---- the one who keeps the birds
  // What becomes of a letter in their hands. Most of the time nothing.
  #handles(l) {
    const p = this.who,
      { s } = this,
      h = s.hold;
    if (!p) return;
    if (h && ABOUT[h.kind].includes(l.kind)) {
      if (h.want === 'sells') this.sells(l, h);
      else if (h.want === 'holds') this.#does(l, 'held', h.kind);
      else this.sours(l, h.kind);
      return;
    }
    // now and then somebody cannot tie on what they have read
    if (p.care > 0.72 && l.kind === 'answer' && !l.wrote.n && this.r() < 0.2) {
      l.says = { n: 10 };
      this.#does(l, 'changed', 'pity');
    } else if (p.care > 0.72 && l.kind === 'greeting' && l.wrote.tone < -0.4 && this.r() < 0.15) {
      l.says = { tone: 0.1 };
      this.#does(l, 'changed', 'fear');
    }
  }
  #does(l, did, why) {
    l.did = did;
    l.why = why;
    l.open = true;
  }
  sours(l, why) {
    if (l.kind === 'greeting' || l.kind === 'answered') l.says = { tone: -1 };
    else if (l.kind === 'answer') l.says = { n: 0 };
    else return this.#does(l, 'held', why);
    this.#does(l, 'changed', why);
  }
  // Somebody else reads it first.
  sells(l, h) {
    const { trade } = this;
    l.sold = h.kind;
    l.open = true;
    if (h.kind === 'gang') {
      const g = trade.gang(h.id);
      if (!g) return;
      if (l.kind === 'thieves' && l.wrote.by === g.id) {
        if (trade.shift(g))
          trade.note('warned', g, { by: this.loft.node, to: g.id, name: g.name, why: because(l.e), w: 1 });
      } else if (l.kind === 'answer' && l.wrote.n > 0) g.tip = { to: l.to, until: trade.day + 4 };
    } else if (h.kind === 'rival') {
      const N = trade.s.nodes[l.kind === 'ask' ? l.from : l.to];
      // where people are hungry, somebody from over there comes and says that it need not be so
      if (l.kind === 'ask' && N.side === this.side) N.loyal = clamp(N.loyal - 0.12);
      if (l.kind === 'peace') this.#does(l, 'held', 'rival'); // they wait a little longer
    }
  }
  // Which of those with something to gain would come to the loft just now.
  #who() {
    const { trade, side, S, rival, court } = this,
      l = [];
    for (const g of trade.s.gangs)
      if (trade.heat(side, g.id) > 0.3 && (g.coin ?? 0) > 5) l.push({ kind: 'gang', id: g.id, name: g.boss, n: min(12, floor(g.coin / 2)) }); // prettier-ignore
    if (rival && (S.regard[rival] < -0.12 || trade.atWar(side, rival))) l.push({ kind: 'rival', id: rival, name: null, n: 14 }); // prettier-ignore
    const C = court?.holder('guard'),
      G = court?.holder('grain');
    if (C && C.bold > 0.6 && !S.ruler?.you) l.push({ kind: 'guard', id: C.id, name: C.name, n: 8 });
    if (G && G.greed > G.just && G.took > 3) l.push({ kind: 'grain', id: G.id, name: G.name, n: 8 });
    return l;
  }
  // Whoever pays has that much less.
  #coin(o, n) {
    const { trade } = this;
    if (o.kind === 'gang') {
      const g = trade.gang(o.id),
        had = min(n, g?.coin ?? 0);
      if (g) g.coin -= had;
      return had;
    }
    return trade.purses.take(o.kind === 'rival' ? trade.set.sides[o.id].seat : this.loft.node, n);
  }
  #lives(p) {
    const { s, trade } = this,
      { day } = trade;
    if (s.of !== p.id) {
      // somebody new, about whom nobody knows anything
      if (s.of) this.#past();
      s.of = p.id;
      s.smell = 0;
      delete s.hold;
      delete s.secret;
    }
    if (s.hold && (day > s.hold.until || (s.hold.kind === 'gang' && !trade.gang(s.hold.id)))) {
      s.secret = { what: 'sold', day: floor(day) };
      delete s.hold;
    }
    if (s.secret && day - s.secret.day > 150) delete s.secret;
    if (s.hold) return;
    const u = this.r();
    // somebody who has noticed something comes back to it
    if (s.secret && u < 0.016) {
      const [o] =
        this.r() < 0.5
          ? []
          : this.#who().sort((a, b) => hash(floor(day), a.n, 2411) - hash(floor(day), b.n, 2411));
      if (o) return this.#takes(p, o, 'squeezed');
      trade.purses.gives(this.loft.node, p, -min(4, p.coin)); // they only want coin
      s.squeezed = floor(day);
      return trade.lives.happened({ who: [p.id], thing: 'somebody at the ladder', did: 'paid', wrong: 0.1, hurt: 0.4, danger: 0.4, place: 'the loft', keep: 9 }); // prettier-ignore
    }
    if (u > 0.985) {
      const l = this.#who(),
        o = l[floor(this.r() * l.length)];
      if (!o) return;
      if (this.r() < this.weak(p)) return this.#takes(p, o, 'paid');
      this.#refuses(o, p);
    }
  }
  #refuses(o, p) {
    const { s, trade } = this;
    s.refused = { day: floor(trade.day), kind: o.kind, id: o.id, name: o.name };
    if (!p || p.care < 0.5) return;
    // and says so upstairs
    s.refused.told = true;
    s.smell *= 0.4;
    if (o.kind === 'gang') trade.want(this.side, o.id, 0.4, this.loft.at0.x, this.loft.at0.z);
    if (o.kind === 'rival') trade.regard(this.side, o.id, -0.05);
  }
  #takes(p, o, how) {
    const { s, trade } = this,
      coin = how === 'paid' ? this.#coin(o, o.n) : 0;
    if (how === 'paid' && coin < 2) return trade.purses.put(this.loft.node, coin);
    if (coin) p.coin += coin;
    s.hold = { kind: o.kind, id: o.id, name: o.name, how, want: WANTS[o.kind], since: floor(trade.day), until: floor(trade.day) + 20 + floor(20 * this.r()), coin: round(coin) }; // prettier-ignore
    trade.lives.happened({ who: [p.id], thing: 'the letters', did: how === 'paid' ? 'sold' : 'gave in', wrong: 0.4, danger: 0.4, hurt: how === 'paid' ? 0 : 0.5, good: how === 'paid' ? 0.2 : 0, place: 'the loft', keep: 9 }); // prettier-ignore
  }
  // A bird has gone with a letter and not come back. They say so, or they hope that nobody asks.
  missed(l) {
    const p = this.who,
      { s } = this;
    if (!l) return;
    this.#ours(l).lost = true;
    if (p && this.r() > 0.6 + 0.4 * p.care) {
      s.secret ??= { what: 'lost', day: floor(this.trade.day) };
      s.smell = clamp(s.smell + 0.1);
    }
  }

  // ---- how it comes out
  // Every day there is somebody who was there and tells what they were told. How much that weighs is how far it was from what was written.
  #finds() {
    const { s, trade } = this;
    for (const l of [...s.log, ...s.desk]) {
      if (!l.open || trade.day - l.day < 1.5) continue;
      if (trade.day - l.day > 40) {
        delete l.open;
        continue;
      }
      if (this.r() < (l.sold && !l.did ? 0.04 : 0.08)) {
        s.smell = clamp(s.smell + (l.kind === 'own' ? 0.2 : l.sold && !l.did ? 0.35 : 0.45)); // two people seldom compare what they wrote
        delete l.open;
        l.odd = true; // somebody has wondered about this one
      }
    }
    // a band that knew when the cart would come
    if ((s.hold || s.took) && this.r() < 0.004) s.smell = clamp(s.smell + 0.5); // somebody was seen at the ladder
    if (s.smell < 0.6) return;
    const did = s.log.filter(l => (l.did || l.sold) && !l.old);
    if (this.yours) {
      if (did.length || s.took) this.#out(null, did);
      else s.smell = 0.3;
      return;
    }
    const p = this.who;
    if (!p) return void (s.smell = 0.2);
    if (did.length || s.hold) return this.#out(p, did);
    // nothing was wrong but birds that did not come: a ruler who is just believes that
    const just = this.court?.will('judge')?.just ?? 0.5;
    if (this.r() < 0.5 * (1 - just)) this.#out(p, []);
    else s.smell = 0.3;
  }
  #out(p, did) {
    const { s, trade, court } = this,
      { just = 0.5, bold = 0.5 } = court?.will('judge') ?? {},
      h = s.hold ?? (s.took && { ...s.took }),
      last = did.at(-1),
      why = last?.why,
      own = !h && ['pity', 'fear'].includes(why),
      end = !did.length && !h
          ? 'wronged'
          : own && just > 0.5
            ? 'forgiven'
            : h?.how === 'squeezed' || own
              ? 'sent away'
              : bold > 0.65 && just < 0.35
                ? 'hanged'
                : 'banished', // prettier-ignore
      for0 = h?.kind ?? last?.sold ?? why;
    s.smell = 0;
    s.found = { day: floor(trade.day), end, name: p?.name ?? 'you', for: for0, who: h?.name };
    for (const l of did) delete l.open;
    trade.note('letters read', trade.node[this.loft.node], { by: p?.name ?? 'you', to: this.loft.node, what: end, of: for0, n: did.length, w: 2, ...(h?.kind === 'gang' && { from: h.id }) }); // prettier-ignore
    if (h?.kind === 'rival') trade.regard(this.side, h.id, -0.2);
    if (h?.kind === 'gang' && trade.gang(h.id)) trade.want(this.side, h.id, 1.5, trade.gang(h.id).x, trade.gang(h.id).z); // prettier-ignore
    if (h?.kind === 'grain' || h?.kind === 'guard') {
      const c = court?.holder(h.kind);
      if (c?.id === h.id && !trade.yours(this.side) && just > 0.4) court.dismiss(h.kind, undefined);
    }
    delete s.hold;
    delete s.took;
    delete s.secret;
    if (!p) return trade.onLettersRead?.(this.side, s.found);
    if (end === 'forgiven') return trade.lives.happened({ who: [p.id], thing: 'the ruler', did: 'was forgiven', relief: 0.9, good: 0.6, danger: 0.5, place: 'the loft', keep: 9 }); // prettier-ignore
    s.empty = floor(trade.day);
    if (end === 'hanged') p.dies('the rope');
    else p.gone = end;
  }

  // ---- whoever is playing keeps the birds
  #yours() {
    const { s, trade } = this;
    if (s.took && trade.day > s.took.until) {
      s.secret = { what: 'sold', day: floor(trade.day) };
      delete s.took;
    }
    if (s.offer) {
      if (trade.day - s.offer.since > 3) delete s.offer;
      return;
    }
    if (s.took || this.r() > (s.secret ? 0.35 : 0.2)) return;
    const l = this.#who(),
      o = l[floor(this.r() * l.length)];
    if (!o) return;
    const how = s.secret ? 'squeezed' : 'paid';
    s.offer = { kind: o.kind, id: o.id, name: o.name, how, want: WANTS[o.kind], since: floor(trade.day), coin: how === 'paid' ? o.n : 0 }; // prettier-ignore
    trade.onOffer?.(this.side, s.offer);
  }
  // yes, no, or no and it is told upstairs. Says how much coin there was.
  answers(how) {
    const { s, trade } = this,
      { offer: o } = s;
    if (!o) return 0;
    delete s.offer;
    if (how === 'yes') {
      s.took = { ...o, until: floor(trade.day) + 25 };
      return this.#coin(o, o.coin);
    }
    this.#refuses(o, how === 'tells' ? { care: 1 } : null);
    // whoever was holding something over one does not simply go away
    if (o.how === 'squeezed' && how !== 'tells') s.smell = clamp(s.smell + 0.35);
    if (o.how === 'squeezed') delete s.secret;
    return 0;
  }
  // What one does with a letter that lies there. how: 'sends', 'holds', 'burns', 'reads', 'changes' (says: the new words), 'copies' for whoever one took coin from.
  hand(l, how, says) {
    const { s, trade } = this;
    if (!s.desk.includes(l)) return;
    if (how === 'reads') {
      if (!l.read) s.smell = clamp(s.smell + 0.02); // wax is never quite the same again
      l.read = true;
    } else if (how === 'changes') {
      l.says = says;
      if (JSON.stringify(says) === JSON.stringify(l.wrote)) {
        delete l.did;
        delete l.open;
      } else this.#does(l, 'changed', 'you');
    } else if (how === 'copies' && s.took) this.sells(l, s.took);
    else if (how === 'burns' || how === 'holds') {
      this.#does(l, how === 'burns' ? 'burnt' : 'held', 'you');
      this.#leaves(l);
    } else if (how === 'sends') {
      l.sealed = true;
      l.goes = trade.day;
      this.#leaves(l);
    }
  }
  // Whoever is playing asks for the work, and gives it back. The one before is glad of the help, or gone.
  takesOver(day) {
    this.#past();
    this.s.you = floor(day);
    delete this.s.hold;
    this.s.smell = 0;
  }
  // What has been done until now was done by somebody else.
  #past() {
    for (const l of this.s.log) {
      l.old = true;
      delete l.open;
    }
  }
  leaves() {
    const { s } = this;
    this.#past();
    for (const l of s.desk) l.sealed = true;
    for (const k of ['you', 'offer', 'took', 'secret']) delete s[k];
    s.smell = 0;
  }
}
