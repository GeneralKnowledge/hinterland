// Children who look and listen for somebody who pays them. In a great city nobody looks down: a child goes under a table, up the ladder of a loft and in by a window that is
// left open because it is too small for anybody. What they bring is what there is to be found out there: who took something (base/cases.js), what somebody at court has
// put aside (base/court.js), what was written before a bird carried it (base/letters.js), how somebody lives. Nothing is made up here, except by a child who is paid and was afraid to go.
// It is the same for everybody who pays. Whoever plays may send one child once, or have many of them in pay, who go on while nobody looks; and somebody of the city may do it too, because
// they slept behind the ovens themselves, or because they keep the ruler's door: then there are two who pay, and a child can count.
// Nothing is done to one who is caught but what the judge does with children (astray.js, bound).
// Kept in trade.s.thousand[city].ears: { next, pay: { who: { for: 'you' or 'boss', since, until: the day it is paid to, also: 1 if the other one pays them as well } },
//   jobs: [{ id, p, for, do: one of DOES, of: whom, name, n: how many go, back: the day }], told: [{ for, p, name, day, k, ... }] what has not been told yet, gave: { who: how much they have had
//   from whoever plays, as far as they remember }, knew: [ids of cases
//   one has been told of], boss: { k: 'court' or 'grown', id, name, since, e, seen, with, bled, left } or null, note: { c: case, n, day } what the boss wants of whoever is playing }
import { because } from 'base/ledger.js';
import { POSTS } from 'base/court.js';
import { GROWN } from 'base/households.js';

const { floor, max, min, round, ceil } = Math,
  WEEK = 8,
  LEAST = 6, // years
  MOST = 24, // of them in one pay
  KEEPS = 12, // so much they can remember for one
  EAR = 0.08; // how well they have to think of somebody to go for them
export const WAGE = 2, // of one of them, for a week
  // coin: each who goes gets so much. days: until they are back. risk: of being caught. small: it is better to be little. many: so many have to go
  DOES = {
    purse: { coin: 1, days: 1, risk: 0.01 },
    thefts: { coin: 1, days: 2, risk: 0.02 },
    follow: { coin: 2, days: 2, risk: 0.05 },
    door: { coin: 3, days: 2, risk: 0.09, small: 1 },
    loft: { coin: 3, days: 1, risk: 0.09, small: 1 },
    pick: { coin: 2, days: 1, risk: 0.12 },
    house: { coin: 3, days: 2, risk: 0.16, small: 1 },
    squeeze: { coin: 2, days: 1, risk: 0.03 },
    sing: { coin: 2, days: 2, risk: 0.02, many: 4 },
    empty: { coin: 3, days: 3, risk: 0.12, many: 4, small: 1 },
    chaff: { coin: 2, days: 1, risk: 0.04, many: 5 },
  };

export class SmallEars {
  // city: a Thousand (thousand.js)
  constructor(city) {
    this.city = city;
  }
  get s() {
    return (this.city.s.ears ??= { next: 1, pay: {}, jobs: [], told: [], knew: [], gave: {}, boss: null });
  }
  get T() {
    return this.city.tradeOf();
  }
  get H() {
    return this.city.houses;
  }
  get day() {
    return floor(this.city.day);
  }
  get side() {
    return this.city.N?.side;
  }
  get court() {
    return this.T?.courts?.[this.side] ?? null;
  }
  get cases() {
    return this.T.cases[this.city.name];
  }
  get post() {
    return this.T.lofts?.[this.side]?.post ?? null;
  }
  r() {
    return this.T.r('smallears');
  }

  // ---------------------------------------------------------------- who pays
  // What somebody who pays is called in the book of what people think.
  mind(who) {
    const b = this.s.boss;
    if (who !== 'boss')
      return who === 'you' ? who : this.#crew(who) ? this.city.id(this.#crew(who).head) : who;
    return b?.k === 'court' ? `${this.side}:${b.id}` : b ? this.city.id(b.id) : null;
  }
  // Others of the city who keep a purse together and have children sent for them: { id, name, head, coin }.
  #crew(who) {
    return this.city.crews?.list?.find(c => c.id === who) ?? null;
  }
  likes(p, who = 'you') {
    // what one feels, and what one has got so far: a coin that was given is not a friendship, but it is remembered until the next one is needed
    const e = this.s.pay[p],
      n = who === 'you' ? (this.s.gave[p] ?? 0) : e?.for === who ? (this.day - e.since) / WEEK : 0;
    return min(1, this.T.lives.feels(this.city.id(p), this.mind(who)) + 0.05 * min(7, n));
  }
  // Whoever plays has given them something, or paid for something.
  gave(p, n = 1) {
    this.s.gave[p] = max(0, min(9, (this.s.gave[p] ?? 0) + n));
  }
  // The boss's own coin: theirs, or that of their house.
  get #chest() {
    const b = this.s.boss,
      q = b?.k === 'court' && this.court?.who(b.id);
    return !b ? null : b.k === 'court' ? (q ? this.court.house(q) : null) : this.H.has(b.id) ? this.city.real(b.id) : null; // prettier-ignore
  }
  // Old enough to be sent, and not yet too old to be overlooked.
  fits(p) {
    return this.H.has(p) && this.H.age(p) >= LEAST && this.H.age(p) < GROWN + 2;
  }
  mine(who = 'you') {
    return Object.keys(this.s.pay).filter(p => this.s.pay[p].for === who);
  }
  busy(p) {
    return this.s.jobs.some(j => j.p === p || j.with?.includes(p));
  }
  // Would they go for them? null, or why not: 'small', 'stranger', 'busy', 'other' (somebody else pays them).
  wont(p, who = 'you') {
    const e = this.s.pay[p];
    if (!this.fits(p)) return 'small';
    if (this.busy(p)) return 'busy';
    if (e && e.for !== who) return 'other';
    return e || this.likes(p, who) > EAR ? null : 'stranger';
  }
  // For a week, or some. bag: whose coin it is. Whoever is with them comes too (all).
  hires(p, bag, { weeks = 1, all = false } = {}) {
    const l = [p, ...(all ? this.others(p) : [])].filter(k => this.fits(k) && (this.s.pay[k]?.for ?? 'you') === 'you').slice(0, max(1, MOST - this.mine().length)), // prettier-ignore
      n = WAGE * weeks * l.length;
    if (!l.length || bag.coin < n) return 0;
    const fresh = !this.mine().length;
    bag.coin -= n;
    for (const k of l) this.#pays(k, 'you', weeks);
    if (fresh) this.#note('has children in pay', { by: 'you', n: l.length, quiet: 1 });
    return l.length;
  }
  others(p) {
    return (this.H.house(p)?.f ?? []).filter(k => k !== p && this.fits(k) && this.s.pay[k]?.for !== 'you' && this.city.astray.is(k)); // prettier-ignore
  }
  // Those in the house for those who have nobody, whom a child who is in pay can fetch to the window.
  get orphans() {
    const h = this.city.hold.homes[this.city.orphanage];
    return (h?.f ?? []).filter(k => this.H.age(k) >= 7 && this.H.age(k) < GROWN && !this.s.pay[k]);
  }
  fetches(bag, most = 5) {
    const l = this.orphans.slice(0, min(most, MOST - this.mine().length, floor(bag.coin / WAGE)));
    bag.coin -= WAGE * l.length;
    for (const k of l) this.#pays(k, 'you', 1);
    return l.length;
  }
  #pays(p, who, weeks) {
    const { s, day } = this,
      e = s.pay[p];
    this.city.real(p).coin += WAGE * weeks;
    if (who === 'you') this.gave(p);
    if (e?.for === who) e.until = max(e.until, day) + WEEK * weeks;
    else s.pay[p] = { for: who, since: day, until: day + WEEK * weeks };
    this.T.lives.happened({ who: [this.city.id(p)], to: this.mind(who), living: 1, did: 'was given', thing: 'work', good: 0.4, relief: 0.4, place: this.city.name }); // prettier-ignore
  }
  // They were the other one's until now. Twice what the other one gives.
  turns(p, bag) {
    if (bag.coin < 2 * WAGE || this.s.pay[p]?.for !== 'boss') return false;
    bag.coin -= WAGE; // and as much again, as any other week
    this.city.real(p).coin += WAGE;
    delete this.s.pay[p];
    bag.coin -= WAGE;
    this.#pays(p, 'you', 1);
    return true;
  }
  letsGo(p) {
    delete this.s.pay[p];
  }

  // ---------------------------------------------------------------- what they are sent for
  // What it costs, and how many would go: { coin, many }.
  asks(kind) {
    const { coin, many = 1 } = DOES[kind];
    return { coin: coin * many, many };
  }
  // of: a post at court (door, house, sing, empty), somebody's id (follow, pick, purse, squeeze). Gives the work, or null.
  sends(p, kind, of, bag, more = {}) {
    const { coin, many } = this.asks(kind);
    if (this.wont(p) || bag.coin < coin) return null;
    const l = [p, ...this.mine().filter(k => k !== p && !this.busy(k) && this.fits(k))].slice(0, many);
    if (l.length < many) return null;
    bag.coin -= coin;
    for (const k of l) {
      this.city.real(k).coin += coin / many;
      this.gave(k);
    }
    return this.#goes(l, 'you', kind, of, more);
  }
  #goes(l, who, kind, of = null, more = {}) {
    const [p, ...rest] = l,
      j = { id: this.s.next++, p, for: who, do: kind, of, ...(rest.length && { with: rest }), back: this.day + DOES[kind].days, ...more }; // prettier-ignore
    this.s.jobs.push(j);
    return j;
  }
  // Anybody else who has coin and wants something known or fetched, once. by: their id, purse: something with coin in it; what: one of DOES, of: as in sends(). What comes of it is a
  // deed, 'a child came back' (to: who paid, by: the child, k: what it is, about: whom), and coin that is fetched is in the purse by then. Gives the work, or null: nobody would.
  employs({ by, purse, what, of = null }) {
    const { coin, many } = this.asks(what),
      l = this.city.astray.all.filter(p => !this.s.pay[p] && !this.busy(p) && this.fits(p) && this.likes(p, by) > -0.1).slice(0, many); // prettier-ignore
    if (purse.coin < coin || l.length < many || ['chaff', 'purse'].includes(what)) return null;
    purse.coin -= coin;
    for (const k of l) this.city.real(k).coin += coin / many;
    return this.#goes(l, by, what, of);
  }
  get free() {
    return this.mine().filter(k => !this.busy(k) && this.fits(k)).length;
  }

  // ---------------------------------------------------------------- a day
  step(day) {
    if (!this.T || !this.T.node[this.city.name]) return;
    const { s } = this;
    for (const p of Object.keys(s.pay)) {
      const e = s.pay[p];
      if (!this.H.has(p) || this.H.age(p) >= GROWN + 2) delete s.pay[p];
      else if (e.for === 'you' && day > e.until + 2) {
        // nobody has paid them: nothing is said about it
        delete s.pay[p];
        if (!s.told.some(o => o.k === 'left')) this.#tells('you', p, { k: 'left' });
      }
    }
    s.jobs = s.jobs.filter(j => this.H.has(j.p) && (j.for !== 'boss' || s.boss));
    for (const j of s.jobs.filter(j => day >= j.back)) {
      s.jobs = s.jobs.filter(o => o !== j);
      this.#comes(j);
    }
    if (day % WEEK === 1)
      for (const p of Object.keys(s.gave)) if (!this.H.has(p) || (s.gave[p] -= 0.5) <= 0) delete s.gave[p];
    for (const p of this.mine()) this.#looks(p);
    this.#boss(day);
  }
  // Whoever is in pay does not wait to be told.
  #looks(p) {
    const { s } = this,
      b = s.boss;
    if (this.busy(p)) return;
    if (b && !b.seen && this.r() < 0.02) {
      b.seen = 1;
      return this.#tells('you', p, { k: 'boss', who: b.name });
    }
    const two =
      this.likes(p) > 0.3 && !s.pay[p].also && this.mine().find(k => s.pay[k].also && !s.pay[k].told);
    if (two && this.r() < 0.06) {
      s.pay[two].told = 1;
      return this.#tells('you', p, { k: 'turned', who: this.H.person(two).name, of: two });
    }
    if (this.r() < 0.1) this.#any(p, 'you');
  }
  #any(p, who) {
    const k = ['thefts', 'door', 'thefts', 'loft'][floor(this.r() * 4)];
    if (k === 'loft' && !this.post) return;
    const posts = this.posts;
    if (k === 'door' && !posts.length) return;
    this.#goes([p], who, k, k === 'door' ? posts[floor(this.r() * posts.length)] : null);
  }
  // The posts at court behind whose door there is somebody to be listened to.
  get posts() {
    const { court, s } = this;
    return court ? Object.keys(POSTS).filter(k => court.holder(k) && !(s.boss?.k === 'court' && court.holder(k).id === s.boss.id && s.boss.with)) : []; // prettier-ignore
  }
  #tells(who, p, o) {
    const { s } = this,
      l = s.told.filter(q => q.for === who);
    if (l.length >= KEEPS) s.told = s.told.filter(q => q !== l[0]);
    s.told.push({ for: who, p, name: this.H.person(p).name, day: this.day, ...o });
  }
  nameOf(id) {
    const p = this.city.ref(id);
    return p ? this.H.person(p).name : (this.T.residents.person(id)?.name ?? null);
  }
  #note(kind, o, ...why) {
    const n = this.T.node[this.city.name];
    return this.T.note(kind, n, { node: n.id, w: 0, ...o, why: because(...why) });
  }

  // ---------------------------------------------------------------- what comes of one of them
  #comes(j) {
    const { s } = this,
      { risk, small } = DOES[j.do],
      age = this.H.age(j.p),
      { quick } = this.city.astray.nature(j.p),
      caught = this.r() < risk * (1.5 - quick) * (small ? (age < 10 ? 0.7 : 1.3) : 1),
      o = this.#finds(j, caught);
    if (!o) return;
    if (caught) this.#caught(j, o);
    else if (j.for === 'boss') this.#uses(j, o);
    else if (j.for !== 'you') this.#brings(j, o);
    else {
      // somebody who is paid by two says what the other one wants said; and somebody who was afraid to go says something too
      const two = s.pay[j.p]?.also && ['door', 'thefts', 'follow'].includes(j.do),
        afraid = !two && ['door', 'loft'].includes(j.do) && this.likes(j.p) < 0.12 && this.r() < 0.25;
      this.#tells('you', j.p, two || afraid ? { k: 'none', do: j.do, ...(o.who && { who: o.of ? o.who : undefined }) } : { ...o, do: j.do }); // prettier-ignore
    }
  }
  // For somebody else who pays: it is written down, and whoever it is for makes of it what they like.
  #brings(j, o) {
    const purse = this.#crew(j.for);
    let { n } = o;
    if (['coin', 'paid'].includes(o.k) && purse) {
      const h = this.city.real(j.p);
      n = min(ceil((o.n * 2) / 3), floor(h.coin));
      h.coin -= n;
      purse.coin += n;
    }
    const about = o.k === 'thief' ? o.of : o.post ? this.court.mind(this.court.holder(o.post) ?? { id: o.of }) : (o.of ?? null); // prettier-ignore
    this.#note('a child came back', { by: this.city.id(j.p), name: this.H.person(j.p).name, to: j.for, k: o.k, do: j.do, about, of: o.who ?? null, ...(n !== undefined && { n }), ...(o.c && { c: o.c }), quiet: 1 }); // prettier-ignore
  }
  // What there is to be found. Null: it has gone, and nobody says anything about it.
  #finds(j, caught) {
    const { court, city, T, s } = this,
      none = { k: 'none' };
    switch (j.do) {
      case 'purse':
        return this.nameOf(j.of) ? { k: 'hand', who: this.nameOf(j.of), of: j.of } : none;
      case 'thefts': {
        // what everybody knows already is no news
        const l = this.cases.s.open.filter(c => c.by !== 'you' && c.by !== this.mind('boss') && c.sure < 0.8 && c.brought === undefined && !(j.for === 'you' && s.knew.includes(c.id)) && this.nameOf(c.by) && this.nameOf(c.to) && c.by !== city.id(j.p)), // prettier-ignore
          c = l[floor(this.r() * l.length)];
        if (!c) return none;
        // they do not say it of one of their own
        const ours = city.ref(c.by);
        if (ours && (city.astray.is(ours) || this.H.house(ours) === this.H.house(j.p))) return none;
        if (j.for === 'you') s.knew = [...s.knew, c.id].slice(-30);
        return { k: 'thief', who: this.nameOf(c.by), of: c.by, to: c.to, lost: this.nameOf(c.to), what: c.what, worth: c.worth, c: c.id }; // prettier-ignore
      }
      case 'door': {
        const q = court?.holder(j.of);
        if (!q) return none;
        const o = { who: q.name, of: q.id, post: j.of };
        if (court.c.plot?.by === q.id) return { k: 'plots', ...o, on: court.ruler?.name };
        return q.took > 3 ? { k: 'takes', ...o, n: round(q.took) } : { k: 'clean', ...o };
      }
      case 'loft': {
        const P = this.post,
          l = P && [...P.s.desk, ...[...P.s.log].reverse()].find(l => !l.in);
        if (!l) return none;
        const { id: _, goes: _g, day: _d, wrote, says, ...rest } = l;
        return { k: 'letter', l: { kind: rest.kind, from: rest.from, to: rest.to, ...(rest.by && { by: rest.by }), wrote: { ...wrote }, says: { ...wrote } }, ...(l.did === 'changed' && { says: { ...says } }), ...(l.did === 'held' && { held: 1 }), ...(l.sold && { sold: l.sold }) }; // prettier-ignore
      }
      case 'follow': {
        const p = T.residents.person(j.of);
        return p && !p.gone ? { k: 'life', who: p.name, of: j.of, l: this.#life(j.of, p) } : none;
      }
      case 'pick': {
        const q = city.ref(j.of),
          h = q && city.real(q);
        if (!h) return none;
        const n = min(8, floor(h.coin * (0.2 + 0.15 * this.r())));
        if (caught) return { k: 'coin', who: this.nameOf(j.of), to: j.of, n };
        if (n < 1) return none;
        h.coin -= n;
        city.real(j.p).coin += n;
        this.cases.done({ day: this.day, by: city.id(j.p), to: j.of, what: 'coin', worth: n, saw: [], place: city.name }); // prettier-ignore
        return { k: 'coin', who: this.nameOf(j.of), to: j.of, n };
      }
      case 'house':
      case 'empty': {
        const q = court?.holder(j.of),
          h = q && court.house(q);
        if (!h) return none;
        const n = j.do === 'empty' ? min(40, floor(h.coin * 0.4)) : min(8, floor(h.coin * 0.1)),
          o = { k: 'coin', who: q.name, of: q.id, to: court.mind(q), n, post: j.of, all: j.do === 'empty' };
        if (caught || n < 1) return caught ? o : none;
        h.coin -= n;
        city.real(j.p).coin += n;
        if (o.all) this.#note('emptied by night', { by: city.id(j.p), name: q.name, what: POSTS[j.of].title, n, to: court.mind(q), w: 1 }); // prettier-ignore
        return o;
      }
      case 'squeeze':
        return this.#squeezes(j.of, j.for, j.p, j.n ?? 1);
      case 'sing': {
        const q = court?.holder(j.of);
        if (!q || q.took < 1) return none;
        const h = court.house(q),
          n = round(q.took),
          e = this.#note('sung in the streets', { by: city.id(j.p), name: q.name, what: POSTS[j.of].title, n, to: court.mind(q), w: 1 }), // prettier-ignore
          end = court.accuse(j.of, 'the children', e?.id);
        // what everybody has sung cannot be unsung, whatever the judge says
        h.trust = max(0, h.trust - 0.2);
        if (end === 'refused' || end === 'nothing') court.c.trust = max(0, court.c.trust - 0.06);
        return { k: 'sung', who: q.name, post: j.of, end };
      }
      case 'chaff': {
        const w = T.s.wanted[this.side]?.you;
        if (!w) return none;
        w.heat *= 0.3;
        return { k: 'chaff' };
      }
    }
    return none;
  }
  // How somebody lives, as one sees it from across the street in two days: [{ f, ... }].
  #life(id, p) {
    const { lives } = this.T,
      q = this.city.ref(id),
      l = [
        { f: 'home', n: q ? this.H.house(q).f.length - 1 : null },
        { f: 'coin', n: round(p.coin) },
      ],
      c = this.cases.s.open.find(c => c.by === id && c.sure < 0.9 && this.nameOf(c.to));
    if (c) l.push({ f: 'took', what: c.what, who: this.nameOf(c.to) });
    const m = lives.marks(id).filter(m => this.nameOf(m.about) && m.about !== id),
      by = m.map(m => [lives.feels(id, m.about), this.nameOf(m.about)]).sort((a, b) => a[0] - b[0]);
    if (by[0]?.[0] < -0.15) l.push({ f: 'not', who: by[0][1] });
    if (by.at(-1)?.[0] > 0.3) l.push({ f: 'likes', who: by.at(-1)[1] });
    if (lives.feels(id, 'you') < -0.15) l.push({ f: 'you' });
    return l;
  }
  // Somebody knows what somebody did, and lets them know. They pay, or they go to the judge with it. who: 'you' or 'boss'.
  #squeezes(id, who, p, worth) {
    const q = this.T.residents.person(id);
    if (!q || q.gone) return { k: 'none' };
    const o = { who: q.name, of: id },
      { lives } = this.T,
      me = this.mind(who);
    lives.happened({ who: [id], to: me, living: 1, did: 'was threatened', wrong: 0.6, danger: 0.5, place: this.city.name }); // prettier-ignore
    if (this.r() < 0.18) {
      const c = this.cases.done({ kind: 'squeezed', day: this.day, by: me, to: id, what: 'a threat', worth: 0, saw: [id], place: this.city.name }); // prettier-ignore
      this.cases.brings(c.id, this.day);
      return { k: 'went', ...o };
    }
    const n = max(0, min(floor(q.coin * 0.4), ceil(2 + worth)));
    if (!n) return { k: 'poor', ...o };
    q.coin -= n;
    if (who === 'boss') this.#chest.coin += n;
    else this.city.real(p).coin += n;
    this.#note('paid to keep it quiet', { by: id, name: q.name, to: me, n, quiet: 1 });
    return { k: 'paid', ...o, n };
  }

  // ---------------------------------------------------------------- caught
  #caught(j, o) {
    const { city, T, cases, court, s } = this,
      id = city.id(j.p),
      { name } = this.H.person(j.p),
      // whoever has been good to them is not in it. The little ones say everything
      says = this.r() < 0.55 - 0.9 * max(0, this.likes(j.p, j.for)) + (this.H.age(j.p) < 9 ? 0.15 : 0),
      stole = o.k === 'coin' && o.to,
      whom = stole ? o.to : o.post ? court?.mind(court.holder(o.post)) : null,
      who =
        j.for === 'you'
          ? 'somebody on foot'
          : j.for === 'boss'
            ? this.s.boss.name
            : (this.#crew(j.for)?.name ?? this.nameOf(j.for) ?? 'somebody');
    const e = this.#note('child was caught at it', { by: id, name, of: o.who ?? null, for: j.do, n: 1 + (j.with?.length ?? 0), ...(says && { says: who }), ...(whom && { to: whom }), w: says ? 1 : 0 }); // prettier-ignore
    T.lives.happened({ who: [id], thing: 'being caught', did: 'was caught', danger: 0.5, hurt: 0.2, place: city.name }); // prettier-ignore
    if (j.for === 'you' && s.gave[j.p]) this.gave(j.p, -2);
    if (stole) {
      const c = cases.done({ day: this.day, by: id, to: o.to, what: 'coin', worth: max(1, o.n), saw: [o.to], place: city.name, why: e?.id }); // prettier-ignore
      cases.brings(c.id, this.day);
    }
    if (says) this.#named(j, o, whom, e);
    if (j.for === 'you') this.#tells('you', this.#other(j), { k: 'caught', who: name, of: o.who, do: j.do, ...(stole && { judge: 1 }), ...(says && { says: 1 }) }); // prettier-ignore
  }
  // Whoever can still tell it.
  #other(j) {
    return this.mine().find(k => k !== j.p && !this.busy(k)) ?? j.p;
  }
  #named(j, o, whom, e) {
    const { cases, court, T, side } = this,
      me = this.mind(j.for);
    if (o.k === 'coin' && o.to && !(j.for === 'you' && T.yours?.(side))) {
      const c = cases.done({ day: this.day, by: me, to: o.to, what: 'coin', worth: max(1, o.n), saw: [o.to], place: this.city.name, why: e?.id }); // prettier-ignore
      // somebody at court is not stood before the judge because of what a child says
      if (j.for !== 'boss' || this.s.boss.k === 'grown') cases.brings(c.id, this.day);
    } else if (whom && j.for === 'you') {
      court.pleases(court.holder(o.post), -0.4);
      const { x, z } = T.node[this.city.name];
      T.want(side, 'you', 0.4, x, z);
    }
    if (j.for === 'boss') {
      const q = court?.who(this.s.boss.id);
      if (this.s.boss.k === 'court' && q) court.house(q).trust = max(0, court.house(q).trust - 0.1);
      this.s.boss.seen ??= 1;
    }
  }

  // ---------------------------------------------------------------- somebody else who pays
  #boss(day) {
    const { s, city } = this;
    if (!s.boss) return void (day % WEEK === 3 && this.#begins());
    const b = s.boss,
      chest = this.#chest;
    if (!chest) return this.#ends('gone');
    if (b.k === 'court' && this.court.holder('ear')?.id !== b.id) return this.#ends('sent away');
    if (day % WEEK !== 3) {
      for (const p of this.mine('boss')) if (!this.busy(p) && this.r() < 0.12) this.#any(p, 'boss');
      return;
    }
    for (const p of this.mine('boss'))
      if (this.fits(p) && chest.coin >= WAGE + 1) {
        chest.coin -= WAGE;
        this.#pays(p, 'boss', 1);
      } else this.letsGo(p);
    for (const p of this.mine()) if (s.pay[p].also && chest.coin >= WAGE) ((chest.coin -= WAGE), (city.real(p).coin += WAGE)); // prettier-ignore
    const n = this.mine('boss').length;
    b.left = n ? 0 : (b.left ?? 0) + 1;
    if (b.left > 4) return this.#ends('nobody');
    if (n < min(8, 1 + floor(chest.coin / 10))) {
      const p = city.astray.all.find(p => this.fits(p) && !s.pay[p] && this.likes(p, 'boss') > -0.1);
      if (p && chest.coin >= WAGE) {
        chest.coin -= WAGE;
        this.#pays(p, 'boss', 1);
      }
    }
    if (!b.with && chest.coin > 15 && this.r() < 0.25) {
      // a child who has been given coin and no more is easily had
      const p = this.mine().find(p => !s.pay[p].also && this.likes(p) < 0.35);
      if (p) s.pay[p].also = 1;
    }
    if (!b.with && !s.note && n && this.r() < min(0.6, 0.15 * n)) {
      const c = this.cases.s.open.find(
        c => c.by === 'you' && c.sure < 0.5 && c.brought === undefined && !c.hush,
      );
      if (c) {
        c.hush = 1;
        s.note = { c: c.id, n: max(4, ceil(c.worth)), what: c.what, day };
      }
    }
    if (s.note && day - s.note.day > 2 * WEEK) this.answers(false);
  }
  // Nobody is appointed to it. Somebody has been out there, has coin now, and knows what such children see; or has the ruler's door, and wants to know more than who comes in by it.
  #begins() {
    const { s, city, court, H } = this,
      { astray } = city;
    if (astray.all.filter(p => this.fits(p)).length < 3 || this.r() > 0.12) return;
    const has = p => city.of(city.id(p))?.coin ?? 0, // only looked at: nothing is written down for it
      old = Object.keys(astray.s.was)
        .concat(astray.s.grown)
        .filter(p => H.has(p) && H.age(p) >= GROWN + 2 && !astray.is(p) && has(p) >= 6)
        .sort((a, b) => has(b) - has(a))[0],
      q = court?.holder('ear'),
      can = q && !court.lord?.you && q.skill > 0.4 && q.greed + q.bold > 0.8 && court.house(q).coin > 15;
    if (!old && !can) return;
    const own = old && (!can || this.r() < 0.6),
      name = own ? H.person(old).name : q.name;
    s.boss = { k: own ? 'grown' : 'court', id: own ? old : q.id, name, since: this.day };
    s.boss.e = this.#note('pays the street children', { by: this.mind('boss'), name, for: s.boss.k, w: 1, quiet: 1 })?.id; // prettier-ignore
  }
  #ends(how) {
    const { s } = this,
      b = s.boss;
    this.#note('pays them no longer', { by: this.mind('boss'), name: b.name, for: how, years: floor((this.day - b.since) / 96) }, b.e); // prettier-ignore
    for (const p of this.mine('boss')) this.letsGo(p);
    for (const p in s.pay) delete s.pay[p].also;
    s.jobs = s.jobs.filter(j => j.for !== 'boss');
    s.note = s.boss = null;
  }
  // What the boss makes of what they hear.
  #uses(j, o) {
    const { s, court, T } = this,
      b = s.boss,
      chest = this.#chest;
    if (!chest) return;
    if (b.with && ['thief', 'takes', 'plots'].includes(o.k) && this.r() < 0.5) this.#tells('you', j.p, { ...o, do: j.do, from: b.name }); // prettier-ignore
    if (o.k === 'thief') {
      const c = this.cases.find(o.c),
        q = c && this.#squeezes(c.by, 'boss', j.p, c.worth);
      if (q?.k === 'paid') b.bled = { id: c.by, name: q.who, n: q.n };
    } else if (o.k === 'takes') {
      const q = court.who(o.of);
      if (!q || q.id === b.id) return;
      if (b.k === 'court') {
        // now they are somebody who knows: when a ruler is chosen it is remembered (base/court.js)
        if (!court.c.secrets.some(x => x.of === q.id)) court.c.secrets.push({ of: q.id, by: b.id, n: o.n, why: b.e, day: this.day }); // prettier-ignore
        return;
      }
      const h = court.house(q),
        n = min(8, floor(h.coin * 0.1));
      if (n < 1) return;
      h.coin -= n;
      chest.coin += n;
      this.#note('paid to keep it quiet', { by: court.mind(q), name: q.name, to: this.mind('boss'), n, quiet: 1 }, b.e); // prettier-ignore
      T.lives.happened({ who: [court.mind(q)], to: this.mind('boss'), living: 1, did: 'was threatened', wrong: 0.5, danger: 0.3, place: this.city.name }); // prettier-ignore
    }
  }

  // ---------------------------------------------------------------- whoever is playing
  // All that they have to tell, and what they have with them. bag: where the coin goes; they keep a third.
  tells(bag) {
    const { s, court } = this,
      l = s.told.filter(o => o.for === 'you');
    s.told = s.told.filter(o => o.for !== 'you');
    for (const o of l) {
      if (o.k === 'takes' && court && court.who(o.of) && !court.yours.knows.includes(o.of)) court.yours.knows.push(o.of); // prettier-ignore
      if ((o.k === 'coin' || o.k === 'paid') && this.H.has(o.p)) {
        const h = this.city.real(o.p),
          n = min(ceil((o.n * 2) / 3), floor(h.coin));
        h.coin -= n;
        bag.coin += n;
        o.got = n;
      }
    }
    return l;
  }
  get waiting() {
    return this.s.told.filter(o => o.for === 'you').length;
  }
  // Whoever lost it is told who has it, by a child who is gone before they can ask.
  word(id, who) {
    const c = this.cases.find(id);
    if (!c || c.brought !== undefined) return false;
    Object.assign(c, { thinks: who, sure: max(c.sure, 0.75) });
    return true;
  }
  // The boss's price for keeping something to themselves: paid, or not.
  answers(yes, bag) {
    const { s } = this,
      { c: id, n } = s.note ?? {},
      c = this.cases.find(id);
    s.note = null;
    if (yes && bag?.coin >= n && this.#chest) {
      bag.coin -= n;
      this.#chest.coin += n;
      if (s.boss) s.boss.bled = { id: 'you', name: 'you', n };
      return true;
    }
    if (c) {
      Object.assign(c, { thinks: 'you', sure: 0.8, told: this.mind('boss') });
      this.cases.brings(id, this.day);
    }
    return false;
  }
  // To be on the same side. n: coin.
  joins(bag, n) {
    const b = this.s.boss,
      q = b?.k === 'court' && this.court.who(b.id);
    if (!b || bag.coin < n || (q && (this.court.yours.likes[q.id] ?? 0) < -0.2)) return false;
    bag.coin -= n;
    this.#chest.coin += n;
    b.with = 1;
    this.s.note = null;
    for (const p in this.s.pay) delete this.s.pay[p].also;
    this.T.lives.happened({ who: [this.mind('boss')], to: 'you', living: 1, did: 'shared', good: 0.4, place: this.city.name }); // prettier-ignore
    return true;
  }
  // The judge hears who it is that has children listen, and from whom they have had coin. Only where somebody has paid. Gives what comes of it: 'judge', 'sent away', or null.
  shows() {
    const b = this.s.boss,
      { court, cases } = this;
    if (!b?.bled) return null;
    if (b.k === 'court') {
      const q = court.who(b.id);
      court.pleases(q, -1);
      this.#ends('shown');
      if (court.stays('ear')) return 'stays';
      court.dismiss('ear');
      return 'sent away';
    }
    const c = cases.done({ kind: 'squeezed', day: this.day, by: this.mind('boss'), to: b.bled.id, what: 'coin', worth: b.bled.n, saw: [b.bled.id], place: this.city.name }); // prettier-ignore
    Object.assign(c, { thinks: c.by, sure: 1 });
    cases.brings(c.id, this.day);
    this.#ends('shown');
    return 'judge';
  }
}
