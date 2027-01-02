// What was done to somebody in a city, who knows who did it, and what the judge there makes of it. One book for each city, for everybody in it alike: those of
// the street, those before the gates, whoever is playing. What a deed weighs and what is done about it is law.js; what it does to people is memory.js; who
// somebody is, and what they own, is residents.js. Nothing is known here that nobody saw, and somebody may be thought to have done what they did not do.
//
// Plain data in trade.s.cases[city]: { next, open: [case], record: { id: [{ day, w, e }] }, last: the last ones that were judged }.
//   case: { id, day, kind: one of CRIMES (law.js), by, to, what, worth: in coin, knows: { id: how sure, 0 to 1 }, thinks: whom the one it was done to believes it was,
//           sure, told: by whom, brought: day, end, done, why: the id of the deed in the ledger it came of, where there is one }
//   done(o)    somebody has done something: { kind, by, to, what, worth, saw: [ids], place, why, over: what it is said to be about, if not the kind }
//   What the judge says is a deed: 'before the judge' (what: the sentence), or 'cleared'; both name `why`.
//   night()    who tells whom, who guesses, who lets it be, who goes to the judge. sits(): the judge hears whatever has been brought.
//   heard(c, day)  before that, whoever saw it may stand up and say so, where a game holds its hearings in front of everybody (sits, `open`)
//   speaks(id, who, for)  somebody puts in a word: for = 1 for whoever is accused, -1 against them
//   rests(id, end)  it goes no further: 'forgiven' by whoever lost something, because they have it back, or for some other reason
// Whoever is playing ('you') is one of these people too, but answers for themselves: once somebody goes to the judge over them, trade.onAccused(side, case) is told (and trade.onOwnedUp, should it have been somebody else),
// the case waits in `open`, and settled(id, end) closes it when it has been heard. stands(c): would the judge believe it, if they deny it?
// on(kind, o) is called for whatever happens, so that whoever draws or tells the city can say so: 'missed', 'named', 'forgave', 'accused', 'spoke', 'judged', 'owned up'.
import { hash } from './random.js';
import { tries } from './law.js';
import { because } from './ledger.js';

const OLD = 40, // days, and then nobody asks any more
  LAST = 12,
  cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);

export class Cases {
  // judged: false where there is no judge, and they settle it at the door (owns.js)
  constructor(trade, city, side, judged = true) {
    Object.assign(this, { trade, city, side, judged, on: () => {} });
  }
  get s() {
    return ((this.trade.s.cases ??= {})[this.city] ??= { next: 1, open: [], record: {}, last: [] });
  }
  get lives() {
    return this.trade.lives;
  }
  // Each city has its own, so that it does not matter which of them has its night first.
  r() {
    return this.trade.r(`cases ${this.city}`);
  }
  // Whoever has that post at court, by name, or the ruler: { name, just, bold, greed }.
  get judge() {
    const { trade, side } = this;
    return trade.court(side)?.holder('judge') ?? trade.s.sides[side].ruler ?? null;
  }
  is(id) {
    const p = this.trade.residents.person(id);
    return p && !p.gone ? p : null;
  }
  record(id) {
    return this.s.record[id] ?? [];
  }
  find(id) {
    return this.s.open.find(c => c.id === id) ?? null;
  }
  stands(c, lean = 0) {
    const { just = 0.5, greed = 0.5 } = this.judge ?? {};
    const word = Object.values(c.words ?? {}).reduce((n, v) => n + v, 0);
    return c.sure - 0.2 * Math.max(-1, Math.min(1, word)) + 0.12 * Math.min(3, this.record(c.thinks).length) - 0.5 * greed * Math.max(0, lean) >= 0.36 + 0.4 * just; // prettier-ignore
  }
  speaks(id, who, on) {
    const c = this.find(id);
    if (!c || c.brought === undefined || c.thinks === who || c.words?.[who]) return null;
    (c.words ??= {})[who] = on;
    return c;
  }
  rests(id, day, end = 'forgiven') {
    const c = this.find(id);
    if (c) this.#ends(c, end, day);
    return c;
  }
  // They were seen, and it is not left for tomorrow.
  brings(id, day) {
    const c = this.find(id);
    if (!c || c.brought !== undefined || !c.thinks) return null;
    c.missed ??= day;
    return this.#brings(c, day);
  }
  #brings(c, day) {
    c.brought = day;
    this.on('accused', { c });
    if (c.thinks === 'you' && this.judged) this.trade.onAccused?.(this.side, c);
    return c;
  }
  // What came of it, for whoever stood there by themselves. w: what it counts from now on.
  settled(id, end, day, w = 0) {
    const c = this.find(id);
    if (!c) return;
    const who = c.thinks,
      guilty = end !== 'cleared';
    if (guilty) this.#writes(who, { day, w, e: c.id });
    this.#suffers(c, who, day, { cleared: 0.25, warned: 0.2, fined: 0.3, shamed: 0.6, banished: 0.8 }[end]);
    c.sentence = end;
    this.#ends(c, guilty && who !== c.by ? 'wronged' : end, day);
    this.on('judged', { c, who, judge: this.judge, end });
    if (guilty && who !== c.by) this.#rues(c, day);
  }
  // Somebody is in the book under another name from now on, because they live somewhere else.
  renamed(a, b) {
    const { open, last, record } = this.s;
    for (const c of [...open, ...last]) {
      for (const f of ['by', 'to', 'thinks', 'told']) if (c[f] === a) c[f] = b;
      if (c.knows[a] !== undefined) ((c.knows[b] = c.knows[a]), delete c.knows[a]);
    }
    if (record[a]) ((record[b] = record[a]), delete record[a]);
  }
  books(who, r) {
    this.#writes(who, r);
  }
  #writes(who, r) {
    this.s.record[who] = [...this.record(who), r].slice(-6);
  }
  // How somebody is by nature, a leaning only.
  #kind(id) {
    return this.is(id)?.care ?? hash(num(id), 4, 2061);
  }
  done({ kind = 'theft', by, to, what, worth = 0, saw = [], place, day, why, over }) {
    const { s, lives } = this,
      c = { id: s.next++, day, kind, by, to, what, worth: Math.round(worth * 100) / 100, knows: {}, thinks: null, sure: 0, ...(why != null && { why }), ...(over && { over }) }; // prettier-ignore
    for (const id of saw) if (id !== by) c.knows[id] = 1;
    s.open.push(c);
    lives.happened({ day, who: [by], thing: what, did: 'kept quiet', wrong: 0.3, relief: 0.4, danger: 0.3, place, keep: 9 }); // prettier-ignore
    if (c.knows[to]) Object.assign(c, { thinks: by, sure: 1 });
    return c;
  }
  // Those who know something of it, and are still here.
  #witnesses(c) {
    return Object.keys(c.knows).filter(id => id !== c.to && this.is(id));
  }
  night(day, near = () => []) {
    const { s } = this;
    for (const c of [...s.open]) {
      if (c.brought !== undefined || c.day >= day) continue;
      const to = this.is(c.to);
      if (!to || day - c.day > OLD) {
        s.open = s.open.filter(x => x !== c);
        continue;
      }
      if (!c.missed) {
        c.missed = day;
        this.lives.happened({ day, who: [c.to], thing: c.what, did: 'counted', loss: cap(0.2 + c.worth / 40, 0, 0.7), place: this.city, keep: 9 }); // prettier-ignore
        this.on('missed', { c });
      }
      if (c.sure < 0.5) this.#hears(c, day);
      if (c.sure < 0.5 && day - c.missed > 4 && c.guessed === undefined) this.#guesses(c, day, near(c.to));
      if (c.sure > 0.3) this.#wants(c, day);
    }
  }
  // Somebody saw it. Whether they say so depends on whom they like, and whom they fear.
  #hears(c, day) {
    for (const id of this.#witnesses(c)) {
      const f = this.lives.feels(id, c.by, day),
        l = this.lives.marks(id, day).find(m => m.about === c.by),
        says = 0.16 + 0.3 * this.lives.feels(id, c.to, day) - 0.6 * Math.max(0, f) - 0.5 * (l?.fear ?? 0);
      if (this.r() > says) continue;
      Object.assign(c, { thinks: c.by, sure: 0.9 * c.knows[id], told: id });
      return this.on('named', { c, by: id });
    }
  }
  // Nobody has said anything. They think of whoever they never liked, whoever has nothing, whoever stood before the judge before; and may be wrong.
  #guesses(c, day, around) {
    c.guessed = day;
    const l = around
      .filter(id => id !== c.to && this.is(id))
      .map(id => ({
        id,
        v:
          0.5 * this.record(id).length +
          (this.is(id).coin < 1 ? 0.3 : 0) -
          this.lives.feels(c.to, id, day) +
          (id === c.by ? 0.25 : 0) +
          0.25 * this.r(),
      })) // prettier-ignore
      .sort((a, b) => b.v - a.v)[0];
    if (l && l.v > 0.55) Object.assign(c, { thinks: l.id, sure: Math.round(100 * cap(0.25 + 0.3 * l.v, 0, 0.65)) / 100 }); // prettier-ignore
  }
  // They believe they know. Whoever is kind, and sees that it was hunger, may leave it at that; or it goes to the judge.
  #wants(c, day) {
    const p = this.is(c.thinks);
    if (!p) return void (c.sure = 0);
    const f = this.lives.feels(c.to, c.thinks, day),
      soft = 0.75 * this.#kind(c.to) + (p.bread < 1 ? 0.3 : 0) + (p.coin < 2 ? 0.1 : 0) + 0.7 * f - 0.4 * this.record(c.thinks).length - 0.02 * c.worth; // prettier-ignore
    if (soft > 0.72) {
      if (c.thinks === c.by) this.lives.happened({ day, who: [c.to], to: c.by, did: 'shared', living: 1, good: 0.6, relief: 0.7, danger: 0.4, place: this.city, keep: 9 }); // prettier-ignore
      this.on('forgave', { c });
      return this.#ends(c, 'forgiven', day);
    }
    if (this.r() > 0.5 * c.sure) return;
    this.#brings(c, day);
  }
  #ends(c, end, day) {
    const { s } = this;
    s.open = s.open.filter(x => x !== c);
    s.last = [...s.last, { ...c, end, done: day }].slice(-LAST);
  }
  // Those who saw it are there, and it is said aloud. If somebody else is standing there for it, that is harder to sit through.
  heard(c, day) {
    const { lives } = this;
    if (c.sure >= 0.95 && c.thinks === c.by) return;
    for (const id of this.#witnesses(c)) {
      if (id === c.by || id === c.thinks) continue;
      const wrong = c.thinks !== c.by,
        fear = lives.marks(id, day).find(m => m.about === c.by)?.fear ?? 0,
        says = 0.25 + (wrong ? 0.25 : 0) + 0.3 * lives.feels(id, wrong ? c.thinks : c.to, day) - 0.6 * Math.max(0, lives.feels(id, c.by, day)) - 0.5 * fear; // prettier-ignore
      if (this.r() > says) continue;
      this.on('spoke', { c, by: id, wrong });
      if (!wrong) return void (c.sure = Math.max(c.sure, 0.9 * c.knows[id]));
      lives.happened({ day, who: [c.thinks], to: id, did: 'shared', living: 1, good: 0.8, relief: 0.9, place: this.city, keep: 9 }); // prettier-ignore
      this.#anew({ ...c, thinks: c.by, sure: 0.9 * c.knows[id], told: id, brought: day, words: undefined });
      c.id = this.s.next++; // what is left of it is only that they stood there
      c.sure = 0;
      c.words = undefined;
      return;
    }
  }
  // What the judge is told, and what follows. Somebody just wants to be sure; somebody greedy hears those better who can pay. pays(id, coin) takes a fine and
  // says how much there was.
  // young(id): a child, who is not stood in the square or sent away for it, but put to somebody ('bound').
  sits(day, { lean = () => 0, pays = () => 0, open = false, young = () => false } = {}) {
    const { s, judge } = this,
      { name: by } = judge ?? {};
    for (const c of s.open.filter(c => c.brought !== undefined && c.brought < day && c.thinks !== 'you')) {
      const who = c.thinks,
        p = this.is(who);
      if (!p || !judge) {
        this.#ends(c, 'gone', day);
        continue;
      }
      if (open) this.heard(c, day);
      if (!this.stands(c, lean(who))) {
        this.#suffers(c, who, day, 0.25);
        this.#ends(c, 'cleared', day);
        this.on('judged', { c, who, judge, end: 'cleared' });
        this.#verdict(c, p.name, by, 'cleared', who);
        continue;
      }
      const v = tries({ cases: [{ kind: c.kind, worth: c.worth }], record: this.record(who), day, judge, lean: lean(who) }), // prettier-ignore
        due = Math.round(c.worth * 10) / 10 + (v.kind === 'warned' ? 0 : v.fine * 0.25), // of somebody who lives by the penny
        paid = pays(who, due, c.to, Math.min(due, c.worth));
      if (v.kind === 'fined' && paid < 0.5 * due) v.kind = 'shamed'; // whoever cannot pay stands in the square for it
      if (['shamed', 'banished'].includes(v.kind) && young(who)) v.kind = 'bound';
      this.#writes(who, { day, w: v.w, e: c.id });
      this.#suffers(c, who, day, { warned: 0.2, fined: 0.3, bound: 0.3, shamed: 0.6, banished: 0.8 }[v.kind]);
      if (v.kind === 'shamed') this.lives.happened({ day, who: [who], thing: 'the square', did: 'stood', seen: 0.8, well: -0.9, place: this.city, keep: 9 }); // prettier-ignore
      c.sentence = v.kind;
      this.#ends(c, who === c.by ? v.kind : 'wronged', day);
      const { name } = p;
      this.on('judged', { c, who, judge, end: v.kind, need: v.need });
      const e = this.#verdict(c, name, by, v.kind, who);
      if (who !== c.by) this.#rues(c, day, e, name);
    }
  }
  // What the judge said, for the whole land to hear: what is done in front of everybody weighs more than a warning or a fine, and a name that was
  // cleared is talked about only for a while. Names what it came of (c.why), where that was a deed.
  #verdict(c, name, by, end, who) {
    const o = { name, soul: who, by, to: this.city, of: c.what, ...((c.over || c.kind !== 'theft') && { over: c.over ?? c.kind }), why: because(c.why) }; // prettier-ignore
    if (end === 'cleared') return this.trade.note?.('cleared', this.trade.node[this.city], { ...o, w: 0 });
    return this.trade.note?.('before the judge', this.trade.node[this.city], { ...o, what: end, w: end === 'shamed' || end === 'banished' ? 1 : 0 }); // prettier-ignore
  }
  // Whoever is accused does not forget by whom, and the less so if it was not true.
  #suffers(c, who, day, k) {
    this.lives.happened({ day, who: [c.to], to: who, did: 'accused', living: 1, wrong: who === c.by ? 0.1 : 0.3 + 0.6 * k, hurt: who === c.by ? 0.4 * k : k, place: this.city, keep: 9 }); // prettier-ignore
  }
  // Somebody else has stood there for it. Some cannot bear that.
  #rues(c, day, e, name) {
    if (!this.is(c.by)) return;
    const { trade } = this;
    // and somebody may know better: what they do about it is evidence.js. What is in the air already at the judge's is not waited for there
    if (e && c.by !== 'you') trade.evidence?.blames({ kind: 'verdict', node: this.city, e, of: { id: c.thinks, name }, did: { id: c.by, name: this.is(c.by).name }, saw: this.#witnesses(c), good: c.what, case: c.id }); // prettier-ignore
    this.lives.happened({ day, who: [c.by], thing: c.thinks, living: 1, did: 'kept quiet', wrong: 0.7, place: this.city, keep: 9 }); // prettier-ignore
    if (c.by === 'you') return; // they answer for themselves
    if (this.r() > 0.7 * this.#kind(c.by) + 0.5 * this.lives.feels(c.by, c.thinks, day) - 0.25) return;
    this.lives.happened({ day, who: [c.by], to: c.thinks, did: 'shouted', living: 1, good: 0.7, relief: 0.8, danger: 0.5, place: this.city, keep: 9 }); // prettier-ignore
    this.on('owned up', { c });
    trade.evidence?.settled(c.id, this.city);
    this.#turns(c, day);
  }
  // Somebody was sentenced for what another had done, and it has come out in front of everybody: nothing is held against them any more, and the judge
  // hears whoever it was. False if that was not so, or they are not here.
  truth(id, day) {
    const c = this.s.last.findLast(c => c.id === id && c.end === 'wronged');
    if (!c || !this.is(c.by) || this.find(id)) return false;
    this.#turns(c, day);
    return true;
  }
  #turns(c, day) {
    this.s.record[c.thinks] = this.record(c.thinks).filter(r => r.e !== c.id);
    if (c.thinks === 'you') this.trade.onOwnedUp?.(this.side, c);
    this.#anew({
      ...c,
      thinks: c.by,
      sure: 1,
      brought: day,
      sentence: undefined,
      knows: { ...c.knows, [c.to]: 1 },
    });
  }
  // The judge wants whoever it really was. Should that be whoever is playing, they are told.
  #anew(c) {
    this.s.open.push(c);
    if (c.thinks === 'you') this.trade.onAccused?.(this.side, c);
  }
}
