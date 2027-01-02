// Whose a thing is, for every part of a game alike, and what becomes of it when somebody else has it. One question, one answer: a horse, a boat, a cabin, a
// beast in a pen. And for what has no name of its own, coin or eggs or a sack of grain, one book of what was taken from whom, until it has been settled.
//
// Nothing is kept here that somebody else keeps already. Whoever keeps things says whose they are, and is told when that changes:
//   add(kind, at)     at: { all() => [[id, owner, holder, cost, far]], gives(id, to), renamed(a, b) }; the key of a thing is 'kind:id'. owner: whose it is by right; holder:
//                     who has it, where that is somebody else; cost: coin they have put into it, where they have it in good faith; far:
//                     they may live in two places, and it is known all the same
//                     node(id): the place it belongs to, where a thing stays in one; keeps: true where it sees to those who are left by itself
//   whose(key), of(owner) => keys, gives(key, to)
// An owner is a person (residents.js), 'you', a gang or a band, `at:node` or `guards:node` for what belongs to a place. Who goes away keeps what is theirs; what
// somebody leaves behind who is dead falls to their house, and to the place where there is none.
//
// What was taken. In the two cities and the villages that see to their own thieves it is theirs to sort out. Everywhere else it is the same book (cases.js: who
// saw it, who says so, whom they think of if nobody does, who lets it be), with one difference. There is no judge: they go to the door.
//   taken({ by, to, what, n, key, why, saw })   by, to: people, or 'you'; what: 'coin', 'grain', one of GOODS, or a word for the thing with that key;
//                     why: the deed. Gives the case, or null: a deed is answered once, and never by two.
// Somebody's word. Kept in trade.s.owns:
//   words   [{ by, to, what, n, until, e, name, of, node, house }]   what somebody has promised somebody
//   stood   { id: [kept, broken] }        how often, for whoever has to decide whether to believe them
//   sore    [{ by, to, what, n, key, until, e }]   who was refused, and will not leave it at that
//   left    { key: [owner, house, node] } where the owner lived when last seen, for when they are dead
//   yours   [{ e, to, name, node, what, n, key, day, known }]   what whoever is playing has of somebody's. known: the day they found out
import { Cases } from './cases.js';
import { because } from './ledger.js';
import { GOODS } from './everyday.js';
import { yields } from './ownroom.js';
const { min, max, floor } = Math,
  PLACE = /^(at|guards):/,
  WAITS = 384, // days that a word is waited for while whoever gave it is away
  TELLS = 14, // and that whoever is playing has to bring something back, once it is known
  KIND = 6, // kindnesses somebody has in mind
  OLD = 60;

export class Owns {
  constructor(trade) {
    Object.assign(this, { trade, from: {}, books: {} });
    trade.lives.renamed = (a, b) => this.renamed(a, b);
    // what it was all about is not forgotten before it is settled
    trade.ledger?.waits?.('owns', () => (trade.s.owns?.words ?? []).filter(w => w.what !== 'a kindness' && w.e != null).map(w => w.e)); // prettier-ignore
  }
  get s() {
    return (this.trade.s.owns ??= { words: [], stood: {}, left: {}, yours: [] });
  }
  r() {
    return this.trade.r('owns');
  }
  is(id) {
    const p = this.trade.needs?.people.person(id) ?? this.trade.residents.person(id);
    return p && !p.gone ? p : null;
  }

  // ---------------------------------------------------------------- whose it is
  add(kind, at) {
    this.from[kind] = at;
  }
  *#all() {
    for (const kind in this.from) for (const [id, owner, holder = owner, cost, far] of this.from[kind].all()) yield [`${kind}:${id}`, owner, holder, cost, far]; // prettier-ignore
  }
  whose(key) {
    for (const [k, owner] of this.#all()) if (k === key) return owner ?? null;
    return null;
  }
  // And who has it.
  holds(key) {
    for (const [k, , holder] of this.#all()) if (k === key) return holder ?? null;
    return null;
  }
  of(owner) {
    return [...this.#all()].filter(([, o]) => o === owner).map(([k]) => k);
  }
  gives(key, to) {
    const i = key.indexOf(':');
    return this.from[key.slice(0, i)]?.gives(key.slice(i + 1), to);
  }
  // Alive, and in no place now: with a band, or on a road.
  away(id) {
    return this.#person(id) && !this.is(id) && !!this.awaits(id);
  }
  // What somebody is called now who had another name in the book a moment ago.
  now(id) {
    return this.last?.[0] === id ? this.last[1] : id;
  }
  // Somebody has another name in the book, because they live somewhere else now. They are the same person, and it is the same horse.
  renamed(a, b) {
    this.last = [a, b];
    for (const kind in this.from) this.from[kind].renamed?.(a, b);
    this.trade.homeagain?.renamed(a, b);
    this.trade.evidence?.renamed(a, b);
    this.trade.annals?.renamed(a, b);
    this.trade.follows?.renamed(a, b);
    // and it is the same bad leg (wounds.js)
    for (const o of [this.trade.s.bodies?.of, this.trade.s.bodies?.by]) if (o?.[a]) ((o[b] ??= o[a]), delete o[a]); // prettier-ignore
    const { s } = this;
    for (const w of s.words) for (const f of ['by', 'to']) if (w[f] === a) w[f] = b;
    for (const o of s.sore ?? []) for (const f of ['by', 'to']) if (o[f] === a) o[f] = b;
    for (const key in s.left) if (s.left[key][0] === a) s.left[key][0] = b; // where they lived is where their people are
    for (const y of s.yours) if (y.to === a) y.to = b;
    if (s.stood[a]) ((s.stood[b] = s.stood[a]), delete s.stood[a]);
    for (const id in this.trade.s.cases ?? {}) this.book(id).renamed(a, b);
  }
  // Whoever has somebody's things when they are gone for good: one of their house, or null.
  #heir(id, house, node) {
    return (
      (house != null && this.trade.residents.at(node)?.find(q => q.id !== id && q.house === house)) || null
    );
  }
  // Is that one dead, as far as anybody here knows? Who is only away is kept in the book (memory.js, past).
  #dead(id) {
    return !this.is(id) && !this.trade.lives.past(id);
  }
  #person(id) {
    return id != null && id !== 'you' && !PLACE.test(id) && !this.trade.gang(id) && !this.trade.bands?.of(id);
  }
  #falls() {
    const { left } = this.s,
      now = {};
    for (const [key, id] of [...this.#all()]) {
      if (!this.#person(id) || this.from[key.slice(0, key.indexOf(':'))].keeps) continue;
      const p = this.is(id);
      if (p) {
        now[key] = [id, p.house, p.node];
        continue;
      }
      const was = left[key]?.[0] === id ? left[key] : null;
      if (!this.#dead(id)) {
        if (was) now[key] = was;
        continue;
      }
      const node =
          was?.[2] ?? this.from[key.slice(0, key.indexOf(':'))].node?.(key.slice(key.indexOf(':') + 1)),
        q = was && this.#heir(id, was[1], node);
      if (!node) continue; // nobody knows where they lived
      this.gives(key, q?.id ?? `at:${node}`);
      if (q) now[key] = [q.id, q.house, q.node];
    }
    this.s.left = now;
  }

  // Somebody who is not where they lived, and is alive: what the book has of them, or null. What is theirs is kept for them.
  awaits(id) {
    return (id != null && !PLACE.test(id) && this.trade.lives.past(id)) || null;
  }
  // Whoever has the use of something for somebody who was away, when both are there again. It is asked for once of each house that has it. What they have put into it is
  // owed to them, and who will not give it up has reason to say that it is theirs by now.
  #claims() {
    const asked = (this.s.asked ??= {}),
      now = new Set();
    for (const [key, owner, holder, cost, far] of [...this.#all()]) {
      if (owner === holder || cost === undefined) continue;
      now.add(key);
      const q = this.is(owner),
        p = this.is(holder),
        two = `${owner}>${p?.house ?? holder}`; // one house is asked once, whoever opens
      if (!q || !p || (q.node !== p.node && !far) || asked[key] === two || this.r() > 0.25) continue;
      asked[key] = two;
      const { lives } = this.trade,
        kind = this.from[key.slice(0, key.indexOf(':'))],
        id = key.slice(key.indexOf(':') + 1),
        what = kind.what?.(id) ?? key.slice(0, key.indexOf(':')),
        home = kind.why?.(id) ?? (lives.past(owner)?.home === q.node ? lives.past(owner).back : undefined),
        say = { by: q.id, of: q.name, to: p.id, name: p.name, what, n: 1 };
      if (lives.feels(q.id, p.id) + 0.5 * q.care > 0.75 && cost > 0) {
        this.gives(key, p.id);
        this.#note('let them keep it', q, { ...say, w: 1, why: because(home) });
        lives.happened({
          who: [p.id],
          thing: q.id,
          living: 1,
          did: 'was left it by',
          good: 0.6,
          relief: 0.4,
        });
        continue;
      }
      const e = this.#note('asked for it back', q, { ...say, w: 1, why: because(home) }),
        why = because(e?.id);
      if (
        this.r() <
        yields({ care: p.care, hungry: max(0, 1 - p.bread / 3) }) +
          0.25 * lives.feels(p.id, q.id) -
          min(0.25, cost / 120)
      ) {
        this.gives(key, q.id);
        this.#note('brought it back', q, { ...say, by: p.id, to: q.id, w: 1, why });
        lives.happened({ who: [p.id], to: q.id, living: 1, did: 'gave back', good: 0.35, loss: 0.2 });
        const n = min(floor(cost), floor(q.coin / 2));
        ((q.coin -= n), (p.coin += n));
        if (cost - n >= 2) this.promises(q, p, { what: 'coin', n: floor(cost - n), days: 48, why });
      } else {
        const no = this.#refused(p, q, { ...say, key, why });
        kind.last?.(id, no);
      }
    }
    for (const key in asked) if (!now.has(key)) delete asked[key];
  }

  // ---------------------------------------------------------------- what was taken
  book(node) {
    return this.trade.cases[node] ?? (this.books[node] ??= Object.assign(new Cases(this.trade, node, this.trade.s.nodes[node]?.side, false), { is: id => this.is(id) })); // prettier-ignore
  }
  // Has anybody taken that deed up already?
  #answered(e) {
    if (e == null) return false;
    for (const id in this.trade.s.cases ?? {}) {
      const { open, last } = this.trade.s.cases[id];
      if (open.some(c => c.why === e) || last.some(c => c.why === e)) return true;
    }
    return this.s.yours.some(y => y.e === e) || !!this.trade.follows?.s.waiting.some(o => o.taken?.why === e);
  }
  taken({ by, to, what, n = 1, key, why, saw = [], worth = (GOODS[what]?.coin ?? 1) * n }) {
    const { trade } = this,
      q = this.is(to),
      N = q && trade.node[q.node];
    // one of the two is away: then it has to wait until they are there again (follows.js)
    for (const as of ['to', 'by'])
      if (by !== to && this.away({ to, by }[as]) && !this.#answered(why)) return void trade.follows.waits({ to, by }[as], { as, taken: { by, to, what, n, key, why, saw, worth } }); // prettier-ignore
    if (!q || by === to || this.#answered(why)) return null;
    if (by === 'you') {
      const y = { e: why, to, name: q.name, node: q.node, what, n, key, day: floor(trade.day), ...(saw.length && { known: floor(trade.day) }) }; // prettier-ignore
      this.s.yours.push(y);
      if (y.known !== undefined) this.#minds(y);
      return y;
    }
    if (!N || N.kind === 'city' || trade.residents.own(q.node) || !this.is(by)) return null;
    const c = this.book(q.node).done({ by, to, what, worth, saw, why, place: N.name, day: floor(trade.day) });
    Object.assign(c, { n, ...(key && { key }) });
    return c;
  }
  // Is there something open between these two? For whoever settles it another way, as when a shed is opened in front of everybody.
  settles(by, to) {
    const { day } = this.trade;
    for (const id in this.books)
      for (const c of [...this.book(id).s.open])
        if (c.by === by && (to === undefined || c.to === to)) this.book(id).rests(c.id, floor(day), 'given back'); // prettier-ignore
  }
  // How much of it p still has.
  #has(p, { what, n, key, to }) {
    if (key) return this.holds(key) === p.id ? 1 : 0;
    if (what === 'coin') return min(n, floor(p.coin) + floor(this.#hoard(p.id, to)?.n ?? 0));
    if (what === 'grain') return min(n, max(0, floor(p.bread - 2)));
    return min(n, floor(this.trade.needs.count(p.node, what)));
  }
  #hoard(id, from) {
    return this.trade.needs?.s.sheds.find(o => o.who === id && !o.over && o.holds === 'loot' && (!from || o.from === from)); // prettier-ignore
  }
  // From one to the other, as many as there are. Nothing is made here, and nothing is lost.
  #back(p, q, c, n) {
    const { needs } = this.trade;
    if (c.key) this.gives(c.key, q.id);
    else if (c.what === 'coin') {
      const o = this.#hoard(p.id, q.id),
        m = o ? min(n, o.n) : 0;
      if (o)
        ((o.n -= m),
          o.n < 1 && ((q.coin += o.n), Object.assign(o, { n: 0, holds: 'nothing', over: needs.day })));
      p.coin -= n - m;
      q.coin += n;
    } else if (c.what === 'grain') {
      p.bread -= n;
      q.bread += n;
    } else {
      needs.put(p.node, c.what, -n);
      needs.put(q.node, c.what, n);
    }
    for (const a of needs?.s.asks ?? []) if (a.kind === 'who' && !a.over && a.thief === p.id && a.who === q.id) needs.end(a, 'other'); // prettier-ignore
  }
  #near(id) {
    const { trade } = this,
      node = this.is(id)?.node;
    return (trade.needs?.people.at(node) ?? trade.residents.at(node) ?? []).map(p => p.id);
  }
  // Every night. Who tells whom, who guesses, who lets it be; and those who think they know go and ask for it.
  dawn() {
    const { trade, s } = this,
      day = floor(trade.day);
    this.#falls();
    this.#claims();
    for (const id of Object.keys(trade.s.cases ?? {})) {
      if (trade.cases[id] || !trade.s.cases[id].open.length) continue;
      const C = this.book(id);
      C.on = (kind, o) => kind === 'forgave' && this.#lets(o.c);
      C.night(day, w => this.#near(w));
      for (const c of C.s.open.filter(c => c.brought < day)) this.#door(C, c, day);
    }
    for (const o of [...(s.sore ?? [])]) this.#fetches(o, day);
    for (const w of [...s.words]) {
      if (w.what === 'a kindness') continue; // nobody waits for that
      const p = this.is(w.by);
      if (p) w.from = [p.house, p.node];
      if (day >= w.until || (!p && this.#dead(w.by))) this.#due(w, day);
    }
    for (const y of [...s.yours]) {
      if (day - y.day > OLD || !this.is(y.to)) s.yours.splice(s.yours.indexOf(y), 1);
      else if (y.known === undefined) this.r() < 0.05 && ((y.known = day), this.#minds(y));
      else if (day - y.known > TELLS) this.keeps(y);
    }
  }
  #note(kind, q, o) {
    const n = this.trade.node[q.node];
    return this.trade.note(kind, n, { node: q.node, ...o });
  }
  #lets(c) {
    const q = this.is(c.to),
      p = this.is(c.thinks);
    if (q && p) this.#note('let them keep it', q, { by: q.id, of: q.name, to: p.id, name: p.name, what: c.what, n: c.n, w: 0, why: because(c.why) }); // prettier-ignore
  }
  // They stand at the door of whoever they think it was.
  #door(C, c, day) {
    const { trade } = this,
      { lives } = trade,
      q = this.is(c.to),
      p = this.is(c.thinks);
    if (!q || !p) return void C.rests(c.id, day, 'gone');
    const say = { by: q.id, of: q.name, to: p.id, name: p.name, what: c.what, n: c.n };
    if (c.thinks !== c.by) {
      const e = this.#note('asked the wrong one', q, { ...say, w: 1, why: because(c.why) }),
        by = this.is(c.by);
      lives.happened({ who: [q.id], to: p.id, living: 1, did: 'accused', wrong: 0.5, hurt: 0.2, place: trade.node[q.node]?.name }); // prettier-ignore
      Object.assign(c, { thinks: null, sure: 0, brought: undefined });
      if (!by || this.r() > 0.15 + 0.5 * by.care + 0.3 * lives.feels(by.id, p.id)) return;
      // whoever it was cannot stand by and watch that
      const o = this.#note('owned to it', q, { to: by.node, what: c.what, n: c.n, by: by.id, name: by.name, of: p.name, w: 0, why: because(e?.id) }); // prettier-ignore
      lives.happened({ who: [by.id], to: p.id, living: 1, did: 'shouted', good: 0.6, relief: 0.6, place: trade.node[q.node]?.name }); // prettier-ignore
      return void Object.assign(c, { thinks: by.id, sure: 1, brought: day, ...(o && { asked: o.id }) });
    }
    const asked = this.#note('asked for it back', q, { ...say, w: 1, why: because(c.asked ?? c.why) }),
      why = because(asked?.id),
      has = this.#has(p, c),
      mind = { care: p.care, hungry: max(0, min(1, 1 - p.bread / 3)) },
      will = this.r() < yields(mind) + 0.2 * lives.feels(p.id, q.id);
    if (will && has >= c.n / 2) {
      this.#back(p, q, c, has);
      this.#note('brought it back', q, { ...say, by: p.id, to: q.id, n: c.key ? c.n : has, w: 1, why });
      lives.happened({ who: [p.id], to: q.id, living: 1, did: 'gave back', good: 0.35, relief: 0.5 });
      C.books(p.id, { day, w: 0.2, e: c.id });
      return void C.rests(c.id, day, 'given back');
    }
    if (will && !c.key && this.trust(p.id, q.id) > 0.35) {
      this.promises(p, q, { what: c.what, n: c.n, days: 8 + floor(10 * this.r()), why });
      return void C.rests(c.id, day, 'promised');
    }
    this.#refused(p, q, { ...say, key: c.key, why });
    C.books(p.id, { day, w: 0.7, e: c.id });
    C.rests(c.id, day, 'refused');
  }
  // Somebody who robbed q has people where they are known: k, one of them, is asked to make it good. of: who it was.
  answers(q, k, of, { what, worth, why }) {
    const { lives } = this.trade,
      say = { by: q.id, of: q.name, to: k.id, name: k.name, who: of, what },
      e = this.#note('asked their people', q, { ...say, w: 1, why }),
      on = because(e?.id);
    if (
      this.r() <
      yields({ care: k.care, hungry: max(0, 1 - k.bread / 3) }) - 0.2 + 0.3 * lives.feels(k.id, q.id)
    ) {
      const n = floor(min(worth / 2, k.coin / 2));
      ((k.coin -= n), (q.coin += n));
      if (n) this.#note('made it good', q, { ...say, by: k.id, to: q.id, n, w: 1, why: on });
      lives.happened({
        who: [q.id],
        thing: k.id,
        living: 1,
        did: 'was not let down by',
        good: 0.3,
        relief: 0.2,
      });
      if (worth / 2 - n >= 3)
        this.promises(k, q, { what: 'coin', n: floor(worth / 2 - n), days: 24, why: on });
    } else {
      this.#note('would not answer for them', q, { ...say, w: 1, why: on });
      lives.happened({ who: [q.id], thing: k.id, living: 1, did: 'was let down by', hurt: 0.35 });
    }
  }
  // Who was refused may go and fetch it. It happens once, by those who are bitter enough and not too mild, and whoever it is taken from has nobody to complain to: it was not
  // theirs. So this is where it ends, but not what the two think of each other.
  #fetches(o, day) {
    const { lives, residents } = this.trade,
      { sore } = this.s,
      q = this.is(o.by),
      p = this.is(o.to);
    if (day > o.until || this.#dead(o.by) || this.#dead(o.to)) return void sore.splice(sore.indexOf(o), 1);
    if (!q || !p || q.node !== p.node || this.r() > 0.3 * (1 - q.care) * max(0, - lives.feels(q.id, p.id))) return; // prettier-ignore
    sore.splice(sore.indexOf(o), 1);
    const n = this.#has(p, { ...o, to: q.id });
    if (!(n > 0)) return;
    this.#back(p, q, o, n);
    this.#note('fetched it themselves', q, { by: q.id, of: q.name, to: p.id, name: p.name, what: o.what, n, w: 1, why: because(o.e) }); // prettier-ignore
    lives.happened({ who: [p.id, ...residents.kin(p.id).slice(0, 3).map(k => k.id)], thing: q.id, living: 1, did: 'was robbed by', hurt: 0.4, loss: 0.2 }); // prettier-ignore
    lives.happened({ who: [q.id], thing: p.id, living: 1, did: 'fetched it from', relief: 0.5, good: 0.2 });
  }
  #refused(p, q, { key, ...say }) {
    const { lives, residents } = this.trade;
    const e = this.#note('would not give it back', q, { ...say, w: 1 });
    lives.happened({ who: [p.id], to: q.id, living: 1, did: 'kept what was theirs', wrong: 0.55, loss: 0.2 });
    lives.happened({ who: [q.id], thing: p.id, living: 1, did: 'was let down by', hurt: 0.5, loss: 0.2 });
    this.word(p.id, false); // and nobody there lends them anything soon
    (this.s.sore ??= []).push({ by: q.id, to: p.id, what: say.what, n: say.n ?? 1, key, until: floor(this.trade.day) + OLD, e: e?.id }); // prettier-ignore
    const kin = residents.kin(q.id).filter(k => k.id !== p.id).slice(0, 4); // prettier-ignore
    if (kin.length)
      lives.happened({ who: kin.map(k => k.id), thing: p.id, living: 1, did: 'heard about', hurt: 0.3 });
    return e;
  }

  // ---------------------------------------------------------------- somebody's word
  // How far somebody would believe them, from 0 to 1: what has come of their word before, and how the two stand.
  trust(id, from) {
    const [kept, broken] = this.s.stood[id] ?? [0, 0];
    return max(
      0,
      min(1, 0.6 + 0.1 * kept - 0.25 * broken + (from ? 0.5 * this.trade.lives.feels(from, id) : 0)),
    );
  }
  // p gives q their word. why: the deed it comes of.
  promises(p, q, { what, n, days, why }) {
    // remembered for as long as it can be owed, or nobody would know at the end what it was for
    const e = this.#note('gave their word', q, { by: p.id, name: p.name, to: q.id, of: q.name, what, n, w: 2, why }),
      w = { by: p.id, to: q.id, what, n, until: floor(this.trade.day) + days, e: e?.id, name: p.name, of: q.name, node: q.node, house: q.house }; // prettier-ignore
    this.s.words.push(w);
    return w;
  }
  // What somebody owed where they lived goes with them when they leave: o: { by, to, name, node, n, e }. False if there is nobody any more who could owe it.
  carries(o, what, e) {
    const p = this.awaits(o.by) ?? this.is(o.by);
    if (!p) return false;
    this.s.words.push({ by: o.by, to: o.to, what, n: floor(o.n), until: floor(this.trade.day) + 24, e: e ?? o.e, name: p.name, of: o.name, node: o.node, house: this.is(o.to)?.house }); // prettier-ignore
    return true;
  }
  // A kindness p was done by q, that nobody has asked anything for. It falls due on no day; while p has not returned it, it stands here, and q is found by it wherever they
  // live by then. The last few of them: nobody counts all.
  thanks(p, q, e) {
    const { words } = this.s,
      old = words.filter(w => w.by === p.id && w.what === 'a kindness'),
      gone = old.find(w => w.to === q.id) ?? (old.length >= KIND && old[0]);
    if (gone) words.splice(words.indexOf(gone), 1);
    words.push({ by: p.id, to: q.id, what: 'a kindness', n: 1, until: floor(this.trade.day) + 9999, e, name: p.name, of: q.name, node: q.node }); // prettier-ignore
  }
  // Is there one between these two? Done: it has been returned.
  thanked(p, q, done) {
    const { words } = this.s,
      w = words.find(w => w.by === p && w.what === 'a kindness' && (q === undefined || w.to === q));
    if (w && done) words.splice(words.indexOf(w), 1);
    return w ?? null;
  }
  // For words that somebody else keeps the book of, as a debt is kept with the boat it was for. to: whoever it was given to; those near them hear of it.
  word(id, kept, to) {
    const o = (this.s.stood[id] ??= [0, 0]);
    o[kept ? 0 : 1]++;
    const q = this.is(to);
    if (!q || id === undefined) return;
    this.trade.lives.happened(kept ? { who: [q.id], thing: id, living: 1, did: 'was not let down by', good: 0.4, relief: 0.2 } : { who: [q.id, ...this.trade.residents.kin(q.id).slice(0, 3).map(k => k.id)], thing: id, living: 1, did: 'was let down by', hurt: 0.5 }); // prettier-ignore
  }
  #due(w, day) {
    const { s } = this,
      out = () => s.words.splice(s.words.indexOf(w), 1),
      p = this.is(w.by);
    let q = this.is(w.to);
    if (!q && this.#dead(w.to)) {
      // it is owed to those who are left
      q = this.#heir(w.to, w.house, w.node);
      if (!q) return void (out(), this.#ends(w, 'lender'));
      w.to = q.id;
    }
    if (this.#dead(w.by)) {
      // and owed by those who are left, who have some days for it
      const k = this.#heir(w.by, ...(w.from ?? []));
      if (!k || k.id === w.to) return void (out(), this.#ends(w, k ? 'one house' : 'debtor'));
      const e = this.#note('has it to pay now', k, { who: k.id, name: k.name, mind: w.to, of: w.of, for: w.name, what: w.what, n: w.n, w: 1, why: because(w.e) }); // prettier-ignore
      return void Object.assign(w, { by: k.id, name: k.name, from: [k.house, k.node], until: max(w.until, day + 24), e: e?.id ?? w.e }); // prettier-ignore
    }
    // one of them is away: it is waited for
    if (!p || !q) {
      if (day - w.until > WAITS) (out(), this.#ends(w, 'away'), this.word(w.by, false, w.to));
      return;
    }
    const has = this.#has(p, w),
      why = because(w.e);
    out();
    if (has >= w.n || (has >= w.n / 2 && this.r() < 0.3 + 0.7 * p.care)) {
      this.#back(p, q, w, has);
      this.#note('kept their word', q, { by: p.id, name: p.name, to: q.id, of: q.name, what: w.what, n: has, w: 1, why }); // prettier-ignore
      return this.word(p.id, true, q.id);
    }
    // once more, where there is nothing to give and they are believed
    if (!w.again && p.coin < 2 && this.trust(p.id, q.id) > 0.5) return void s.words.push({ ...w, until: day + 12, again: 1 }); // prettier-ignore
    this.#note('broke their word', q, { by: p.id, name: p.name, to: q.id, of: q.name, what: w.what, n: w.n, w: 1, why }); // prettier-ignore
    this.word(p.id, false, q.id);
  }

  // Nobody will pay that any more. how: 'one house' where it is theirs now who were to have it, 'debtor' or 'lender' where one of them is dead and has left nobody, 'away' where it has been waited for long enough.
  #ends(w, how) {
    const { trade } = this,
      n = trade.node[w.node];
    if (n) trade.note('never to be paid', n, { node: w.node, mind: w.to, name: w.name, of: w.of, how, what: w.what, n: w.n, w: how === 'lender' || how === 'one house' ? 0 : 1, why: because(w.e) }); // prettier-ignore
  }

  // ---------------------------------------------------------------- whoever is playing
  #minds(y) {
    const { lives, residents } = this.trade;
    lives.happened({ who: [y.to], thing: 'you', living: 1, did: 'was robbed by', hurt: 0.55, loss: 0.2 });
    const kin = residents
      .kin(y.to)
      .slice(0, 4)
      .map(k => k.id);
    if (kin.length) lives.happened({ who: kin, thing: 'you', living: 1, did: 'heard about', hurt: 0.25 });
  }
  // Asked for it, the traveller gives it back, or does not. Whoever plays takes it out of what they carry, or puts the thing where it belongs.
  returns(y) {
    const q = this.is(y.to);
    this.s.yours.splice(this.s.yours.indexOf(y), 1);
    if (!q) return;
    if (y.key) this.gives(y.key, q.id);
    else if (y.what === 'coin') q.coin += y.n;
    else if (y.what === 'grain') q.bread += y.n;
    else this.trade.needs.put(q.node, y.what, y.n);
    this.#note('brought it back', q, {
      by: 'you',
      to: q.id,
      of: q.name,
      what: y.what,
      n: y.n,
      w: 1,
      why: because(y.e),
    });
    this.trade.lives.happened({
      who: [q.id],
      thing: 'you',
      living: 1,
      did: 'got it back from',
      good: 0.45,
      relief: 0.4,
    });
  }
  keeps(y) {
    const q = this.is(y.to);
    this.s.yours.splice(this.s.yours.indexOf(y), 1);
    if (!q) return;
    this.#note('would not give it back', q, { by: q.id, of: q.name, to: 'you', name: 'you', what: y.what, n: y.n, w: 1, why: because(y.e) }); // prettier-ignore
    this.#minds(y);
    const n = this.trade.node[q.node];
    this.trade.crime?.(this.trade.s.nodes[q.node]?.side, 'you', n.x, n.z, 0.3);
  }
}
