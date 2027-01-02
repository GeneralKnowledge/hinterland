// Thieves who have found each other, on one street (rules.js). Nobody founds a guild. Somebody took something once and got away with it (thefts.js), and
// one evening does not go alone. With the third of them there is a box under a floor, and whoever has more in it than they need gives to whoever has less.
// It lasts for as long as there are three who want it: it loses people to the judge, to the road and to better times, and most streets have none for years.
//
// s.guild: { since: the day there were three, or null, head, folk: [{ id, day }], box: pence, paid: the guard who looks away, last: the night they were last out,
//   took: [{ day, by, house, to, n, c }] the last things they did, you: { met, in, no, told, trust, by, job, day } what they have to do with whoever is playing }
// s.did: { id: [how often somebody took something and nobody came for them, the day of the last time] }, 'you' among them
// Nobody on the street talks of it, and nothing of it is in the street's log: whoever wants to know has to be asked in, or keep their eyes open.
import { PENCE, WEEK } from './rules.js';

const YEAR = 96,
  LONG = 2 * YEAR, // how long somebody thinks of what they got away with
  MOST = 7,
  REST = 5, // nights between one piece of work and the next, at least
  EVE = 5, // the last day of the week before the judge sits (thefts.js)
  cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  round = v => Math.round(v * 100) / 100;

export class Guild {
  constructor(street) {
    this.street = street;
  }
  get s() {
    return this.street.s.guild ?? null;
  }
  // Three make a guild; before that it is two people who say good evening.
  get on() {
    return this.s?.since != null;
  }
  get did() {
    return (this.street.s.did ??= {});
  }
  get cases() {
    return this.street.thefts.cases;
  }
  r() {
    return this.street.r('guild');
  }
  person(id) {
    return this.street.s.people[id] ?? null;
  }
  has(id) {
    return !!this.s?.folk.some(m => m.id === id);
  }
  // Those who are here and well.
  get able() {
    return (this.s?.folk ?? []).filter(m => this.street.able(m.id)).map(m => this.person(m.id));
  }
  get head() {
    return this.s && this.person(this.s.head);
  }
  #feels(a, b) {
    return this.street.lives.feels(this.street.mind(a), this.street.mind(b));
  }
  local(id) {
    return id === 'you' ? 'you' : this.street.thefts.local(id);
  }

  // ---- one night
  day() {
    if (!this.cases) return;
    this.#counts();
    if (!this.s) return this.#begins();
    this.#parts();
    if (!this.s) return;
    this.#asks();
    if (!this.on) return;
    this.#pays();
    this.#goes();
  }
  // What was done and nobody was made to answer for. Only they themselves know this.
  #counts() {
    const { did, street, cases } = this,
      { s } = street;
    for (const c of cases.s.open) {
      if (c.id <= (s.told ?? 0) || c.kind !== 'theft') continue;
      s.told = c.id;
      const id = this.local(c.by);
      did[id] = [(did[id]?.[0] ?? 0) + 1, s.d];
    }
    for (const c of cases.s.last) if (c.done >= street.date - 1.5 && c.thinks === c.by && !['forgiven', 'cleared', 'gone'].includes(c.end)) delete did[this.local(c.by)]; // prettier-ignore
    for (const id in did) if (s.d - did[id][1] > LONG || (id !== 'you' && !s.people[id])) delete did[id];
  }
  grown(p) {
    const age = p ? this.street.age(p) : 0;
    return age >= 16 && age < 62 && !p.held;
  }
  #begins() {
    const { s } = this.street;
    for (const id in this.did) {
      const p = this.person(id);
      if (!this.grown(p) || this.r() > 0.05 * (0.3 + p.bold) * Math.min(3, this.did[id][0])) continue;
      s.guild = { since: null, head: p.id, folk: [{ id: p.id, day: s.d }], box: 0, paid: null, last: s.d, took: [], you: {} }; // prettier-ignore
      return;
    }
    // Everybody talks of what goes missing. Somebody who has nothing thinks: so it can be done.
    if (!this.#stirred || this.r() > 0.6) return;
    s.guild = { since: null, head: null, folk: [], box: 0, paid: null, last: s.d, took: [], you: {} };
    const [p] = this.#who();
    if (p) s.guild = { ...s.guild, head: p.id, folk: [{ id: p.id, day: s.d }] };
    else s.guild = null;
  }
  get #stirred() {
    return (this.did.you?.[0] ?? 0) > 1;
  }
  // Those who might, the likeliest first.
  #who() {
    return Object.values(this.street.s.people)
      .filter(p => this.grown(p) && !p.learns && !this.has(p.id) && this.street.of(p).trade !== 'guard')
      .map(p => [p, this.#ripe(p) + 0.1 * this.r()])
      .sort((a, b) => b[1] - a[1])
      .filter(([, v]) => v > (this.#stirred && !this.on ? 0.1 : 0.4))
      .map(q => q[0]);
  }
  // How near somebody is to saying yes. Nobody who has enough, or who could not look their neighbour in the eye.
  #ripe(p) {
    const { street, cases } = this,
      h = street.of(p),
      me = street.mind(p.id),
      need = 0.2 * Math.min(3, h.hungry) + (h.home === null ? 0.3 : 0) + (h.coin < 8 ? 0.25 : 0) + (h.late > 1 ? 0.15 : 0), // prettier-ignore
      kept = cases.s.open.some(c => c.knows[me] && c.thinks !== c.by && this.has(this.local(c.by))), // they saw it, and said nothing
      by = Math.max(0, ...this.s.folk.map(m => this.#feels(p.id, m.id)));
    return need + 0.3 * Math.min(2, this.did[p.id]?.[0] ?? 0) + (kept ? 0.3 : 0) + 0.5 * by + 0.2 * p.bold - 0.6 * p.kind; // prettier-ignore
  }
  #asks() {
    const { street, s } = this;
    if (s.folk.length >= MOST || this.r() > (this.#stirred && !this.on ? 0.7 : 0.12)) return;
    const [p] = this.#who();
    if (!p) return;
    s.folk.push({ id: p.id, day: street.s.d });
    // whoever is let in on something is somebody's from then on
    street.lives.happened({ day: street.date, who: [street.mind(s.head)], to: street.mind(p.id), did: 'shared', living: 1, good: 0.4, danger: 0.3, relief: 0.4, place: street.place, keep: 9 }); // prettier-ignore
    if (s.folk.length >= 3) s.since ??= street.s.d;
  }
  // Those who are gone are gone. Whoever has long had enough does not come any more. When there are not two left what is in the box is shared out.
  #parts() {
    const { street, s } = this,
      { d } = street.s;
    s.folk = s.folk.filter(m => {
      const p = this.person(m.id),
        h = p && street.of(p);
      if (!p || street.age(p) > 66) return false;
      return !(d - m.day > YEAR && h.coin > 60 && !h.hungry && p.id !== s.head && this.r() < 0.02);
    });
    if (!this.has(s.head)) s.head = s.folk.map(m => this.person(m.id)).sort((a, b) => b.bold - a.bold)[0]?.id ?? null; // prettier-ignore
    if (
      s.folk.length < 2 &&
      (s.since !== null || !s.folk.length || (d - s.folk[0].day > YEAR && this.r() < 0.05))
    )
      return this.ends();
  }
  ends() {
    const { street, s } = this,
      l = s.folk.map(m => street.of(this.person(m.id)));
    if (l.length) for (const h of l) h.coin += s.box / l.length;
    else if (s.box > 0) street.set.purse?.put(s.box); // somebody lifts the board one day, and is honest about it
    street.s.guild = null;
  }
  // From the box: bread for whoever has none, something for a guard, and for whoever is to stand before the judge tomorrow.
  #pays() {
    const { street, s, cases } = this,
      week = ((street.s.d % WEEK) + WEEK) % WEEK,
      gives = (h, n) => {
        n = round(Math.min(n, s.box));
        s.box = round(s.box - n);
        h.coin += n;
      };
    for (const m of s.folk) {
      const h = street.of(this.person(m.id));
      if (h.coin < 3 && s.box >= 6) gives(h, 6);
    }
    if (week === 0) {
      const g = street.houses.map(h => [h, street.head(h)]).filter(([h, p]) => h.trade === 'guard' && p.kind < 0.55).sort((a, b) => a[1].kind - b[1].kind)[0]; // prettier-ignore
      s.paid = g && s.box > 40 ? g[1].id : null;
      if (s.paid) gives(g[0], 8);
    }
    if (week !== EVE) return;
    for (const c of this.held()) {
      const n = this.price(c);
      if (s.box < n) continue;
      gives(street.of(this.person(this.local(c.to))), n);
      cases.rests(c.id, street.date);
    }
  }
  // Those of them who are to be judged, by the case; and what it takes until whoever lost something says that they were mistaken.
  held() {
    const { cases } = this;
    return cases.s.open.filter(c => c.brought !== undefined && c.thinks !== 'you' && this.has(this.local(c.thinks)) && this.person(this.local(c.to))); // prettier-ignore
  }
  price(c) {
    const p = this.person(this.local(c.to));
    return PENCE * Math.max(2, Math.ceil(c.worth * (1.6 + 0.8 * p.kind))); // it is the honest ones who are dear
  }
  // One of them goes out, to a house that will not go hungry for it. Two others stand at the corners, and so it is seen less often than it would be.
  #goes() {
    const { street, s, cases } = this,
      { d } = street.s;
    if (d - s.last < REST || this.r() > 0.3) return;
    const l = this.able.filter(p => !cases.s.open.some(c => c.brought !== undefined && this.local(c.thinks) === p.id)), // prettier-ignore
      q = this.marks()[0];
    if (!l.length || !q) return;
    const p = l[Math.floor(this.r() * l.length)],
      h = street.of(p),
      head = street.head(q),
      n = Math.max(1, Math.min(40, Math.floor(q.coin * (0.05 + 0.06 * this.r())))),
      eyes = cap(0.06 + 0.025 * q.folk.length, 0, 0.25),
      saw = q.folk.filter(i => street.age(street.s.people[i]) > 6 && this.r() < eyes / q.folk.length);
    q.coin -= n;
    h.coin += n / 2;
    s.box = round(s.box + n / 2);
    s.last = d;
    const minds = saw.map(i => street.mind(i));
    if (saw.length) minds.push(street.mind(head.id));
    const c = cases.done({ day: street.date, by: street.mind(p.id), to: street.mind(head.id), what: 'coin', worth: n / PENCE, saw: [...new Set(minds)], place: street.place }); // prettier-ignore
    c.n = n;
    this.took(p.id, q, n, c.id);
  }
  took(by, h, n, c) {
    const { s, street } = this;
    if (s) s.took = [...s.took, { day: street.s.d, by, house: h.id, to: street.head(h).id, n, c }].slice(-8);
  }
  // Houses worth the trouble, the best first: not those of friends, and not where they have just been.
  marks() {
    const { street, s } = this,
      { d } = street.s;
    return street.houses
      .filter(
        h =>
          h.home !== null &&
          h.coin > 60 &&
          h.trade !== 'guard' &&
          !h.folk.some(i => this.has(i)) &&
          !s?.took.some(t => t.house === h.id && d - t.day < 24),
      ) // prettier-ignore
      .map(h => [
        h,
        h.coin *
          (1 - 0.6 * (s ? this.#feels(s.head, street.head(h).id) : 0)) *
          (1 + 0.5 * this.owe(h).length),
      ]) // prettier-ignore
      .sort((a, b) => b[1] - a[1])
      .map(q => q[0]);
  }
  // Who is in somebody's book: those who borrowed, and those behind with the rent.
  owe(h) {
    const { s } = this.street;
    return this.street.houses.filter(q => q !== h && (s.debts.some(d => d.owes === q.id && d.owed === h.id) || (q.late > 0 && q.home !== null && s.doors[q.home] === h.id))); // prettier-ignore
  }

  // ---------------------------------------------------------------- whoever is playing
  get you() {
    return this.s?.you ?? {};
  }
  // They have been noticed: they took something here, nobody came for them, and somebody who knows how that is done has seen that it was done well.
  notices() {
    const { you } = this;
    return this.on && !!this.did.you && !you.met && !you.told && !(you.no && this.street.s.d - you.no < YEAR / 2); // prettier-ignore
  }
  meets(by) {
    Object.assign(this.s.you, { met: this.street.s.d, by });
  }
  answers(yes) {
    const { d } = this.street.s,
      { you } = this.s;
    if (yes) Object.assign(you, { in: d, trust: you.trust ?? 0, no: undefined });
    else Object.assign(you, { no: d, met: undefined });
  }
  // What there is to do for them just now, all of it so whether they do it or not. { kind, … }, or null.
  //   free: one of them is to be judged; back: somebody is blamed for what they did; book: a book that half the street is in; mark: a house that can spare it
  work() {
    const { street, cases } = this,
      { s } = street,
      wrong = cases.s.open.find(c => c.thinks && c.thinks !== c.by && c.thinks !== 'you' && (c.by === 'you' || this.has(this.local(c.by))) && this.person(this.local(c.to)) && this.person(this.local(c.thinks))), // prettier-ignore
      [held] = this.held(),
      book = street.houses.filter(h => h.home !== null && this.owe(h).length >= 2 && !h.folk.some(i => this.has(i))).sort((a, b) => this.owe(b).length - this.owe(a).length)[0], // prettier-ignore
      [mark] = this.marks();
    if (held) return { kind: 'free', c: held.id, who: this.local(held.thinks), to: this.local(held.to), n: Math.ceil(this.price(held) / PENCE) }; // prettier-ignore
    if (wrong) return { kind: 'back', c: wrong.id, who: this.local(wrong.thinks), to: this.local(wrong.to), house: street.of(this.person(this.local(wrong.to))).id, n: Math.max(1, Math.ceil(wrong.worth)) }; // prettier-ignore
    if (book && s.d - (s.guild.book ?? -99) > YEAR) return { kind: 'book', house: book.id, to: street.head(book).id, n: this.owe(book).length }; // prettier-ignore
    return mark ? { kind: 'mark', house: mark.id, to: street.head(mark).id, day: s.d } : null;
  }
  // They say they will. Coin that is needed for it comes out of the box, as far as it goes.
  takes(job) {
    const { s } = this;
    let n = 0;
    if (job.kind === 'free' || job.kind === 'back') n = Math.min(job.n, Math.floor(s.box / PENCE));
    s.box = round(s.box - n * PENCE);
    s.you.job = { ...job, given: n, since: this.street.s.d };
    return n;
  }
  // How it stands with what they said they would do: 'open', 'done', or 'gone' when the world has settled it without them.
  stands(job = this.you.job) {
    const { street, cases } = this;
    if (!job) return null;
    if (job.did) return 'done';
    if (job.kind === 'free' || job.kind === 'back') return cases.find(job.c) ? 'open' : 'gone';
    if (job.kind === 'mark') return cases.s.open.some(c => c.by === 'you' && c.day >= job.day - 1 && this.local(c.to) === job.to) ? 'done' : street.s.houses[job.house] ? 'open' : 'gone'; // prettier-ignore
    return street.s.houses[job.house] ? 'open' : 'gone';
  }
  // A case ends because whoever lost something has it back, or enough to forget it. n: coin, which goes to them. Whether they were doing it for the guild or not.
  quiets(id, n) {
    const { street, cases, you } = this,
      c = cases.find(id),
      p = c && this.person(this.local(c.to));
    if (!p) return false;
    street.of(p).coin += n * PENCE;
    cases.rests(id, street.date);
    if (you.job?.c === id) you.job.did = true;
    return true;
  }
  // The book goes into the fire: nobody can say any more who owes what. Those who were in it can breathe, and whoever kept it cannot.
  burns(house) {
    const { street, s, you } = this,
      h = street.s.houses[house],
      l = h ? this.owe(h) : [];
    street.s.debts = street.s.debts.filter(d => d.owed !== house);
    for (const q of l) {
      if (street.s.doors[q.home] === house) q.late = 0;
    }
    if (h) for (const q of l) h.likes[q.id] = cap((h.likes[q.id] ?? 0) - 0.3, -1, 1); // it must have been one of them
    if (s) s.book = street.s.d;
    if (you.job?.house === house && you.job.kind === 'book') you.job.did = true;
    return l.length;
  }
  // They come and say that it is done. Gives { n: coin out of the box, first }.
  thanks() {
    const { s } = this,
      n = Math.min(12, Math.floor(s.box / PENCE / 4)),
      first = !s.you.trust;
    s.box = round(s.box - n * PENCE);
    s.you.trust = (s.you.trust ?? 0) + 1;
    s.you.job = null;
    return { n, first };
  }
  lets() {
    const { you } = this;
    const n = you.job?.given ?? 0;
    you.job = null;
    return n;
  }
  puts(coin) {
    if (this.s) this.s.box = round(this.s.box + coin * PENCE);
  }
  // Something that is worth more than anybody here may own: what they give for it, as far as the box goes.
  offers(worth) {
    return Math.min(Math.round(worth * (0.45 + 0.05 * Math.min(4, this.you.trust ?? 0))), Math.floor((this.s?.box ?? 0) / PENCE)); // prettier-ignore
  }
  // Whoever is playing tells a guard who they are. A guard who is paid has heard nothing, and says so to the wrong people. Otherwise the board is lifted at the
  // head's, and what is under it is brought back to whoever lost it last. Gives { heard, name }.
  told(day = this.street.date) {
    const { street, s, cases } = this;
    s.you.told = street.s.d;
    s.you.in = undefined;
    const p = this.head,
      minds = s.folk.map(m => street.mind(m.id));
    if (s.paid !== null && this.person(s.paid)) {
      street.lives.happened({ day, who: ['you'], to: minds[0], did: 'accused', living: 1, wrong: 0.6, danger: 0.5, place: street.place, keep: 9 }); // prettier-ignore
      return { heard: false, name: p.name };
    }
    const [last] = s.took.filter(t => this.person(t.to)).slice(-1);
    if (last) {
      const to = street.of(this.person(last.to)),
        n = Math.min(s.box, last.n);
      s.box = round(s.box - n);
      to.coin += n;
      if (cases.find(last.c)) cases.rests(last.c, day, 'gone'); // it is all one thing now
      const c = cases.done({ day, by: street.mind(p.id), to: street.mind(last.to), what: 'coin', worth: last.n / PENCE, saw: [street.mind(last.to)], place: street.place }); // prettier-ignore
      c.n = last.n;
      cases.brings(c.id, day);
    }
    for (const who of minds) street.lives.happened({ day, who: ['you'], to: who, did: 'accused', living: 1, wrong: 0.8, danger: 0.6, place: street.place, keep: 9 }); // prettier-ignore
    const { name } = p;
    s.folk = s.folk.filter(m => m.id !== p.id && this.r() < 0.4); // most of them have never met each other, from now on
    this.#parts();
    return { heard: true, name };
  }
}
