// What the public houses of a city mean for the people of its street (rules.js): the courthouse, where those wait who are to be judged, and where whoever saw something
// may stand up (base/cases.js, heard); the hall, where the doors of the street decide something once a week; and the record house, where it is written down who owes,
// who owns and who has stood before the judge. Nothing is written here a second time: the debts, the doors and the judgements themselves are the papers, and only what
// is wrong with one of them is kept. Somebody can pay for their page to be lost, for more to stand there than was ever lent, or for a house to be theirs; and the scribe has a book of copies.
// Which houses these are, and who works there, is ../offices.js.
//
// Of the city, as set.offices(): { votes: do hands count here, or does whoever rules say what is done, ruler: { name, just }, keeper: who keeps the records, scribe: who has the
//   copies, both as residents.js has them, or null; grain(n) loaves out of the city's store, gives how many; at(kind): [x, z] where one stands before that house }
// street.s.offices: { next, wrong: [{ id, kind: 'page' | 'note' | 'deed', by, to: people, keeper: id, name, day, x: what it was before }],
//   tried: { id: the day somebody went there last },
//   matter: { what, by, day, you: 1 | -1 } what is to be decided next, asked: { what: day }, rent: until when nobody is put out, watch: until when there are more guards, last: how it went }
import { CRIMES, weight } from 'base/law.js';
import { PENCE } from './rules.js';

export const HALL = 1, // the day of the week on which the street decides
  CRIED = 7, // and when it is said what about
  COPIES = 4, // when somebody looks into the record house
  COURT = 6,
  // how many days a decision holds, and how long nobody can ask for the same again
  HOLDS = 24,
  AGAIN = 40,
  PAID = { page: 16, note: 12, deed: 40 }, // pence
  MORE = 20, // and so much more is owed than was ever lent
  THINKS = 120; // days until somebody who has tried it once tries it again
CRIMES.forged ??= 1.2;
CRIMES.bribed ??= 0.7;
const cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  { max, min, floor, round } = Math;

export class Offices {
  constructor(street) {
    this.street = street;
  }
  // The houses and who is in them, or null: a street that has none, and the years before the game.
  get on() {
    return this.street.set.offices?.() ?? null;
  }
  get s() {
    return (this.street.s.offices ??= { next: 1, wrong: [], tried: {}, matter: null, asked: {}, rent: 0, watch: 0, last: null }); // prettier-ignore
  }
  get cases() {
    return this.street.thefts.cases;
  }
  r() {
    return this.street.r('offices');
  }
  local(id) {
    return this.street.thefts.local(id);
  }
  person(id) {
    return this.street.s.people[id] ?? null;
  }
  get weekday() {
    return ((this.street.s.d % 8) + 8) % 8;
  }
  // So many weeks more one waits for the rent, and how much more is seen at night.
  get mercy() {
    return (this.street.s.offices?.rent ?? 0) > this.street.s.d ? 99 : 0;
  }
  get eyes() {
    return (this.street.s.offices?.watch ?? 0) > this.street.s.d ? 1.6 : 1;
  }

  // ---- by day: who has to be where. { from, till, at, act }
  calls(p) {
    const { street, on, weekday } = this;
    if (!on || p.held) return null;
    if (weekday === COURT) {
      const mine = c => [c.to, c.thinks, ...Object.keys(c.knows)].some(id => this.local(id) === p.id),
        at = this.cases?.s.open.some(c => c.brought !== undefined && mine(c)) && on.at('court');
      if (at) return { from: 0.3, till: 0.44, at, act: 'idle-listening' };
    }
    if (
      weekday === HALL &&
      street.s.offices?.matter &&
      street.of(p).home !== null &&
      street.head(street.of(p)) === p
    ) {
      const at = on.at('hall');
      if (at) return { from: 0.52, till: 0.62, at, act: 'idle-talking' };
    }
    return null;
  }

  // ---- in the evening
  day() {
    const { on, weekday } = this;
    if (!on || !this.cases) return;
    if (weekday === HALL) this.#decides(on);
    if (weekday === CRIED) this.#cries();
    if (weekday === COPIES) {
      this.#tempted(on);
      this.#copies(on);
    }
    this.#locked();
  }
  // Those with something heavy against them, or who have stood there before, wait for the judge behind a door. What they earned is missing at home.
  #locked() {
    const { cases, street } = this,
      l = new Map(cases.s.open.filter(c => c.brought !== undefined && c.thinks !== 'you' && (weight(c.kind, c.worth) > 1.05 || cases.record(c.thinks).length)).map(c => [this.local(c.thinks), c])); // prettier-ignore
    for (const p of Object.values(street.s.people)) {
      const c = l.get(p.id);
      if (c && street.age(p) >= 14) {
        if (!p.jail) street.tell('locked up', { by: p.id, to: this.person(this.local(c.to))?.id ?? null, what: c.what, w: 1, why: c.e ? [c.e] : [] }); // prettier-ignore
        p.jail = c.id;
        p.held = 2;
      } else if (p.jail) {
        delete p.jail;
        delete p.held;
      }
    }
  }

  // ================================================================ the hall
  // What there would be to decide, and how each house stands to it: above 0 for it.
  #matters() {
    const { street } = this,
      { s } = street,
      l = street.houses.filter(h => h.home !== null),
      late = l.filter(h => h.late > 0),
      hungry = l.filter(h => h.hungry > 0),
      thefts = s.log.filter(e => e.kind === 'something is missing' && s.d - e.day < 24).length;
    return {
      rent: late.length > 1 && { much: late.length / 4, for: h => (h.late ? 1 : 0) + (street.rank(h) === 'tenant' || street.rank(h) === 'hand' ? 0.35 : 0) - (street.owns(h).length > 1 ? 1.2 : 0) }, // prettier-ignore
      gutter: street.foul > 0.35 && s.chest < 60 && { much: street.foul, for: h => 0.5 * street.foul + (h.over ? 0.3 : 0) - (h.coin < 5 ? 0.7 : 0) - (street.rank(h) === 'seat' ? -0.2 : 0) }, // prettier-ignore
      watch: thefts > 0 && { much: thefts / 4, for: h => min(0.7, h.coin / 80) - 0.05 - (h.coin < 8 ? 0.6 : 0) + (s.log.some(e => e.kind === 'something is missing' && s.people[e.by]?.home === h.id) ? 0.6 : 0) - (h.folk.some(i => this.cases.record(street.mind(i)).length) ? 0.5 : 0) }, // prettier-ignore
      bread: hungry.length > 1 && { much: hungry.length / 5, for: h => (h.hungry ? 1 : 0) + (h.coin < 15 ? 0.3 : -0.1) - (h.trade === 'baker' ? 1 : 0) - (street.rank(h) === 'seat' ? 0.6 : 0) }, // prettier-ignore
      lantern: !!street.bawdy.house && { much: 0.12 + 0.15 * Object.keys(street.bawdy.s.no).length, for: h => street.bawdy.against(h) }, // prettier-ignore
    };
  }
  // Somebody says at the well that it cannot go on like this. The next day everybody knows what will be asked in the hall.
  #cries() {
    const { street, s } = this,
      all = this.#matters(),
      [what] = Object.keys(all).filter(k => all[k] && street.s.d - (s.asked[k] ?? -999) >= AGAIN).sort((a, b) => all[b].much - all[a].much); // prettier-ignore
    if (!what) return void (s.matter = null);
    const l = street.houses.filter(h => h.home !== null && all[what].for(h) > 0.2),
      bold = h => all[what].for(h) + street.head(h).bold,
      h = l.length ? l.reduce((a, b) => (bold(b) > bold(a) ? b : a)) : null;
    if (!h) return void (s.matter = null);
    s.asked[what] = street.s.d;
    s.matter = { what, by: street.head(h).id, day: street.s.d + 2 };
    street.tell('wants it decided', { by: s.matter.by, what, w: 1 });
  }
  // How each of the houses would hold up its hand. A door has one, and whoever has no door has none.
  hands() {
    const { street, s } = this,
      m = s.matter,
      about = m && this.#matters()[m.what],
      by = m && this.person(m.by);
    if (!about || !by) return [];
    return street.houses.filter(h => h.home !== null).map(h => {
      const lord = street.s.houses[street.s.doors[h.home]], // and nobody likes to hold up a hand against the one they rent from
        says = lord && lord !== h && !h.folk.includes(by.id) ? about.for(lord) : 0,
        fear = says < -0.12 ? 0.45 * (1 - street.head(h).bold) + 0.25 * street.head(lord).bold : 0,
        you = m.you ? m.you * 0.5 * max(0, h.likes.you ?? 0) : 0, // whoever is playing has said something, and some listen to them
        v = h.folk.includes(by.id) ? 1 : about.for(h) + 0.4 * (h.likes[by.home] ?? 0) + you - fear;
      return { h, v, up: v > 0.12 ? 1 : v < -0.12 ? -1 : 0 };
    }); // prettier-ignore
  }
  #decides(on) {
    const { street, s } = this,
      { matter: m } = s,
      l = this.hands();
    s.matter = null;
    if (!l.length) return;
    const by = this.person(m.by),
      against = l.filter(o => o.up < 0 && o.h.coin > 40).sort((a, b) => a.v - b.v)[0];
    // whoever has most to lose by it, and does not mind how it is prevented, has been round the evening before
    let bought = 0;
    const rich = against && street.head(against.h);
    if (on.votes && rich && rich.kind < 0.45 && this.r() < 0.6)
      for (const o of l
        .filter(o => o.up > 0 && o.h.coin < 14 && !o.h.folk.includes(m.by))
        .sort((a, b) => a.h.coin - b.h.coin)
        .slice(0, 3)) {
        // prettier-ignore
        if (street.head(o.h).kind > 0.75) continue;
        against.h.coin -= 3;
        o.h.coin += 3;
        o.up = -1;
        bought++;
        street.stories?.wrongs('boughtvote', rich.id, m.by, { who: [street.head(o.h).id], n: 3 });
      }
    const yes = l.filter(o => o.up > 0).length + (m.you > 0 ? 1 : 0),
      no = l.filter(o => o.up < 0).length + (m.you < 0 ? 1 : 0),
      { just = 0.5 } = on.ruler ?? {},
      good = on.votes ? yes > no : 0.5 * just + (0.7 * yes) / max(1, yes + no) + 0.2 * this.r() > 0.62;
    const e = street.tell(good ? 'decided' : 'decided against', { by: by.id, what: m.what, n: yes, of: no, ...(!on.votes && { to: on.ruler?.name ?? null }), ...(bought && { bought }), w: 2 }); // prettier-ignore
    s.last = { ...m, good, yes, no, e };
    if (good) this.#does(on, m.what, l);
    // it was said in front of everybody, and that stays with people
    if (rich && !against.h.folk.includes(by.id)) {
      const a = against.h,
        b = street.of(by);
      a.likes[b.id] = cap((a.likes[b.id] ?? 0) - 0.12, -1, 1);
      b.likes[a.id] = cap((b.likes[a.id] ?? 0) - (good ? 0.05 : 0.2), -1, 1);
      if (yes && no) street.stories?.quarrels(by.id, rich.id, { rent: 'the rent', gutter: 'the gutter', watch: 'the watch', bread: 'the bread', lantern: 'the red lantern' }[m.what]); // prettier-ignore
    }
  }
  #does(on, what, l) {
    const { street, s } = this,
      { s: S } = street,
      pays = n => l.reduce((sum, { h }) => {
        const k = min(n, max(0, h.coin - 1));
        h.coin -= k;
        return sum + k;
      }, 0); // prettier-ignore
    if (what === 'rent') s.rent = S.d + HOLDS;
    if (what === 'lantern') street.bawdy.shuts('the hall', 72);
    if (what === 'watch') {
      s.watch = S.d + HOLDS;
      const n = pays(1),
        guards = street.houses.filter(h => h.trade === 'guard' && h.home !== null);
      for (const h of guards) h.coin += n / guards.length;
      if (!guards.length) street.set.purse?.put(n);
    }
    if (what === 'gutter') {
      S.chest += pays(2);
      S.gutter *= 0.4;
    }
    if (what === 'bread') {
      const hungry = l.filter(o => o.h.hungry > 0 || o.h.bread < o.h.folk.length).map(o => o.h);
      let n = on.grain(hungry.reduce((n, h) => n + 3 * h.folk.length, 0));
      for (const h of hungry) {
        const k = min(n, 3 * h.folk.length);
        h.bread += k;
        n -= k;
      }
    }
  }

  // ================================================================ the record house
  // Somebody would be better off if a paper were gone. Most never think of it; some think of nothing else, and a few go there after dark.
  #tempted(on) {
    const { street, s, cases } = this,
      { keeper } = on;
    if (!keeper || s.wrong.length > 5) return;
    const l = [],
      add = (p, kind, much, to, x) => {
        const v = much + 0.5 * (p.bold - 0.5) - 0.8 * (p.kind - 0.4) + 0.25 * this.r();
        if (v > 0.45 && street.of(p).coin >= PAID[kind] + 4) l.push({ p, kind, to, x, v });
      };
    for (const h of street.houses) {
      const p = street.head(h);
      if (h.home === null || p.held || p.ill > 0 || street.s.d - (s.tried[p.id] ?? -999) < THINKS) continue;
      const rec = cases.record(street.mind(p.id));
      if (rec.length) add(p, 'page', 0.25 + 0.15 * rec.length, null, rec);
      for (const d of street.s.debts) {
        const q = d.owed === h.id && d.n >= 4 && street.s.houses[d.owes];
        if (q) add(p, 'note', 0.2 - 0.5 * (h.likes[q.id] ?? 0), street.head(q).id, { owes: d.owes, owed: h.id }); // prettier-ignore
      }
      // somebody who has several houses looks at the one between them
      if (street.owns(h).length > 1)
        for (const q of street.houses)
          if (q !== h && q.home !== null && street.s.doors[q.home] === q.id && street.head(q).kind + street.head(q).bold < 1.3) add(p, 'deed', 0.15 - 0.6 * (h.likes[q.id] ?? 0), street.head(q).id, { i: q.home, from: q.id }); // prettier-ignore
    }
    const o = l[floor(this.r() * l.length)];
    if (!o || this.r() > 0.35) return;
    s.tried[o.p.id] = street.s.d;
    this.asks(o.p.id, o.kind, o.to, o.x, on);
  }
  // Would whoever keeps the records do it? They may be poor, or not care much; or they go straight to the judge.
  weak(keeper) {
    return 0.25 + (keeper.coin < 3 ? 0.25 : 0) + 0.7 * (0.5 - keeper.care) + 0.3 * this.r() > 0.32;
  }
  asks(by, kind, to, x, { keeper }) {
    const { street, s, cases } = this,
      h = street.of(this.person(by)),
      n = PAID[kind],
      me = street.mind(by);
    if (!this.weak(keeper)) {
      const c = cases.done({ kind: 'bribed', by: me, to: keeper.id, what: 'a paper', saw: [keeper.id], place: street.place, day: street.date }); // prettier-ignore
      c.e = street.tell('would not be paid', { by, name: keeper.name, what: kind, w: 2 });
      return void cases.brings(c.id, street.date);
    }
    h.coin -= n;
    keeper.coin += n / PENCE;
    const w = { id: s.next++, kind, by, to, keeper: keeper.id, name: keeper.name, day: street.s.d, x };
    s.wrong.push(w);
    if (kind === 'page') cases.s.record[me] = [];
    if (kind === 'note') street.s.debts.find(d => d.owes === x.owes && d.owed === x.owed).n += MORE;
    if (kind === 'deed') street.s.doors[x.i] = h.id;
    if (to === null) return w;
    const e = street.tell('it says otherwise', { by: to, what: kind, place: x.i ?? null, w: 2 });
    w.e = e;
    const own = street.of(this.person(to));
    own.likes[h.id] = cap((own.likes[h.id] ?? 0) - 0.4, -1, 1);
    street.stories?.wrongs('forged', by, to, { what: kind, n: kind === 'note' ? MORE / PENCE : 12, knows: 0.55 }); // prettier-ignore
    return w;
  }
  // The scribe looks for something else, and finds the copy; or a new keeper reads what the old one wrote.
  #copies(on) {
    const { street, s } = this;
    for (const i in s.tried) if (street.s.d - s.tried[i] > THINKS) delete s.tried[i];
    for (const w of [...s.wrong]) {
      if (street.s.d - w.day > 288 || !this.person(w.by)) {
        s.wrong = s.wrong.filter(o => o !== w);
        continue;
      }
      if (street.s.d - w.day < 6) continue;
      const other = on.keeper && on.keeper.id !== w.keeper;
      if (this.r() < (on.scribe ? 0.1 : 0) + (other ? 0.12 : 0)) this.found(w, on.scribe ?? on.keeper);
    }
  }
  // by: who found it, as residents.js has them, or 'you'. Whoever wanted it so is taken before the judge, and whoever took the coin is not seen there again.
  found(w, by) {
    const { street, cases, s } = this;
    if (!s.wrong.includes(w)) return null;
    this.rights(w);
    const to =
        w.to !== null && this.person(w.to) ? street.mind(w.to) : by === 'you' || !by ? w.keeper : by.id,
      p = this.person(w.by),
      k = street.set.offices().keeper;
    street.tell('found the copy', { by: w.by, to: w.to, name: by === 'you' ? 'you' : (by?.name ?? null), what: w.kind, of: w.name, w: 2, why: w.e && street.event(w.e) ? [w.e] : [] }); // prettier-ignore
    if (by === 'you' && w.to !== null) {
      const h = street.of(this.person(w.to) ?? {});
      if (h) h.likes.you = cap((h.likes.you ?? 0) + 0.5, -1, 1);
    }
    if (p && cases) {
      const c = cases.done({ kind: 'forged', by: street.mind(p.id), to, what: 'a false paper', worth: 0, place: street.place, day: street.date }); // prettier-ignore
      Object.assign(c, { thinks: c.by, sure: 0.95 });
      cases.brings(c.id, street.date);
    }
    if (k?.id === w.keeper) k.gone = 'banished';
    return w;
  }
  // As it was, as far as that is still possible.
  rights(w) {
    const { street, s, cases } = this,
      { x } = w;
    s.wrong = s.wrong.filter(o => o !== w);
    const h = street.s.houses;
    if (w.kind === 'page' && this.person(w.by)) {
      const me = street.mind(w.by);
      cases.s.record[me] = [...x, ...cases.record(me)].slice(-6);
    }
    const d = w.kind === 'note' && street.s.debts.find(d => d.owes === x.owes && d.owed === x.owed);
    if (d) d.n = max(0, d.n - MORE);
    if (w.kind === 'deed' && h[x.from] && street.home[x.i]) street.s.doors[x.i] = x.from;
  }
  // The judge has heard somebody (thefts.js), or it was said aloud in the square: if it was so, the paper is written again.
  judged(c, who, end) {
    if (c.kind !== 'forged' || who !== c.by || end === 'cleared') return;
    const by = this.local(who),
      w = this.street.s.offices?.wrong.find(w => w.by === by && (w.to === null || w.to === this.local(c.to)));
    if (w) this.rights(w);
  }

  // ---- what stands in there about somebody of the street, for whoever asks to see it: { owns, rents, owes, owed, stood }
  about(id) {
    const { street, cases } = this,
      p = this.person(id),
      h = p && street.of(p);
    if (!h) return null;
    const q = k => street.head(street.s.houses[k])?.name;
    return {
      owns: street.owns(h).length,
      rents: h.home !== null && street.s.doors[h.home] !== h.id ? q(street.s.doors[h.home]) : null,
      owes: [...street.s.debts.reduce((l, d) => (d.owes === h.id ? l.set(d.owed, (l.get(d.owed) ?? 0) + d.n) : l), new Map())].filter(([, n]) => n >= 1).map(([k, n]) => [q(k), round(n)]).sort((a, b) => b[1] - a[1]), // prettier-ignore
      owed: floor(street.s.debts.reduce((n, d) => n + (d.owed === h.id ? d.n : 0), 0)),
      stood: cases.record(street.mind(id)).length,
    };
  }
}
