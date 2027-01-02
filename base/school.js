// A house that keeps fighters: another kind of pit than pit.js, and one that may come to be and come to an end. Rules only, nothing here is drawn (schoolhouse.js is
// the house). The head of one of the great houses (court.js) has seen what a crowd does when two people fight, and buys some: those who owe the pit more than they
// will ever have, those who sell themselves for a handful of coin, those who want to be seen. They belong to the house until they have fought off what they cost.
// They live behind one gate and practise every day on one yard: at the posts, in pairs, two against two, one half against the other. Nobody is meant to be hurt there.
// Whoever commands the yard has a whip and was one of them, and has not fought off all of it either. Above is a balcony, where the one who owns them looks on and
// shows them to guests. And every eight days or so the gate stands open, the city sits round the same yard, and it is no practice.
// It is done for more than coin: whoever gives the city a good afternoon is liked for it, and the city is quieter.
// In N.school, plain data, chance from the stream 'school'; everything of a day is drawn in the morning, so it does not matter who looks, or how often:
//   { next, shut: day it last ended, you: { known, in: paid for that day, stands: { day, k, side }, won, lost }, house: null or {
//     lord: { house, id, name }  who owns it: an id in court.houses, and one in court.folk
//     coin, since, e: the deed it began with, lean: days without bread
//     whip: the id of whoever commands, hard: 0..1 how fast the whip is out
//     men: [{ id, why: 'debt' | 'sold' | 'bread' (and a roof) | 'glory', owes, won, lost, had: days of practice as fights, hurt: until day, mood: -1..1, since }]
//     ties: { 'a|b': -1..1 } between two of them, a < b
//     row: { a, b, e } two who are to settle it before everybody
//     day: { day, show, guests: null | { at, house, name }, trouble: [{ at, kind, who, of, does, days, done }], bouts: [{ k, at, kind, a: [ids], b: [ids], won, dead }] }
//     next: the day the gate opens again } }
import { hash } from './random.js';
import { because } from './ledger.js';
import { dials, chance } from './pit.js';

export const GATE = 0.3, // on a day when everybody may come in: the gate opens, and everybody is gone again
  OUT = 0.53,
  BOUTS = [0.325, 0.372, 0.419, 0.466], // when each of an afternoon begins
  LONG = 0.044, // and how long it may take
  SEAT = 2, // what whoever plays pays at the gate
  FULL = 14,
  LEAST = 6;
// A day of practice: from when, and what. The day begins when the sun comes up, and it is dark from 0.63 on. In order; each goes on until the next begins.
export const DAY = [
  [0, 'eat'],
  [0.04, 'line'],
  [0.055, 'posts'],
  [0.14, 'pairs'],
  [0.25, 'eat'],
  [0.31, 'two'],
  [0.39, 'mass'],
  [0.47, 'free'],
  [0.7, 'sleep'],
  [0.975, 'eat'],
];
const SHOW = [
  [0, 'eat'],
  [0.04, 'line'],
  [0.055, 'posts'],
  [0.14, 'free'],
  [GATE, 'show'],
  [OUT, 'free'],
  [0.7, 'sleep'],
  [0.975, 'eat'],
];
const { min, max, floor, round } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  tidy = v => round(v * 1000) / 1000 + 0,
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  BREAD = 0.22, // coin a day for each of them
  EVERY = 8; // days from one open gate to the next

export class School {
  constructor(works) {
    this.works = works;
    const { trade, node, N } = works;
    this.trade = trade;
    this.node = node;
    this.s = N.school ??= {
      next: 1,
      shut: null,
      house: null,
      you: { known: 0, in: -1, stands: null, won: 0, lost: 0 },
    };
    // a game says who can be asked: whoever can be asked to box
    this.fits = id => works.pit.fits(id);
  }
  r() {
    return this.trade.r('school');
  }
  get day() {
    return this.trade.day;
  }
  get at() {
    return this.trade.node[this.node];
  }
  get court() {
    return this.trade.courts?.[this.trade.s.nodes[this.node].side];
  }
  // Is there one just now?
  get house() {
    return this.s.house;
  }
  get men() {
    return this.s.house?.men ?? [];
  }
  get lord() {
    const l = this.s.house?.lord;
    return l ? (this.court?.who(l.id) ?? null) : null;
  }
  person(id) {
    return id === 'you' ? null : this.trade.residents.person(id);
  }
  name(id) {
    return id === 'you' ? 'you' : (this.person(id)?.name ?? 'somebody');
  }
  man(id) {
    return this.men.find(m => m.id === id);
  }
  // Somebody of this house, who is not to be met in the street and cannot be asked for anything else. The one place where this says who is not free.
  has(id) {
    return !!this.man(id);
  }
  dials(id) {
    const m = this.man(id);
    return dials(id, (m?.won ?? 0) + (m?.lost ?? 0) + (m?.had ?? 0));
  }
  fit(m, day = floor(this.day)) {
    return !!m && m.hurt <= day && this.#alive(m.id);
  }
  #alive(id) {
    const p = this.person(id);
    return !!p && !p.gone;
  }
  note(kind, o) {
    return this.trade.note(kind, this.at, { node: this.node, w: 0, ...o });
  }
  tell(who, e) {
    who = who.filter(id => id !== 'you' && this.person(id));
    if (who.length) this.trade.lives.happened({ place: this.at.name, thing: 'the yard', ...e, who });
  }
  tie(a, b) {
    return this.s.house?.ties[a < b ? `${a}|${b}` : `${b}|${a}`] ?? 0;
  }
  #ties(a, b, by) {
    if (a === b || a === 'you' || b === 'you') return;
    this.s.house.ties[a < b ? `${a}|${b}` : `${b}|${a}`] = tidy(clamp(this.tie(a, b) + by, -1, 1));
  }
  #mood(m, by) {
    if (m) m.mood = tidy(clamp(m.mood + by, -1, 1));
  }

  // ---------------------------------------------------------------- the morning
  dawn() {
    const day = floor(this.day);
    if (!this.court) return;
    if (!this.s.house) return void this.#begins(day);
    this.#late(1e9); // whatever yesterday still had in it
    const h = this.s.house;
    if (!h) return;
    for (const m of h.men) if (!this.#alive(m.id)) this.#off(m.id);
    if (!this.#heir()) return void this.#ends('nobody');
    this.#keeps(h);
    for (const m of [...h.men]) if (m.owes <= 0 && m.id !== h.whip) this.#frees(m, 'won');
    if (!this.man(h.whip)) this.#leads();
    if (h.men.length < FULL && h.coin > 24) for (let i = 0; i < (h.men.length < 10 ? 24 : 5) && h.men.length < FULL; i++) if (this.#finds(h)) break; // prettier-ignore
    h.lean = h.coin < 1 ? (h.lean ?? 0) + 1 : 0; // days on which there was nothing in the pot
    if (h.lean > 5) return void this.#ends('coin');
    if (h.men.length < LEAST && day - h.since > 12) return void this.#ends('few');
    if (this.#rises(h, day)) return;
    this.#plans(h, day);
  }
  #court(h) {
    return this.court.c.houses[h.lord.house] ?? { coin: 0, trust: 0 };
  }
  // Somebody sees the crowd in the pit and thinks of a better one. It takes a head of a great house with coin and a wish for more.
  #begins(day, sure = false) {
    const { s, court } = this,
      pit = this.works.pit;
    if (s.shut !== null && day - s.shut < 40) return;
    // in some cities there has been one for as long as anybody remembers: where the set of the places says so
    const old = sure || (s.shut === null && !s.asked && this.at.school === 'stands');
    s.asked = true;
    if (!old && (this.r() > 0.02 || !pit?.s.men.some(m => m.won > 3))) return;
    const l = court.houses
        .map(h => ({ h, p: court.head(h) }))
        .filter(({ h, p }) => p && h.coin > (old ? 4 : 22) && court.age(p) > 24 && p.id !== court.ruler?.id),
      best = l.sort((a, b) => this.#wish(b) - this.#wish(a))[0];
    if (!best || (!old && this.#wish(best) < 0.9)) return;
    this.opens(best.h, best.p, old);
  }
  #wish({ h, p }) {
    return p.greed + p.bold - 0.5 * p.just + clamp(h.coin / 120) * 0.6;
  }
  // A house of fighters begins. old: it has been there for years, and nobody talks of it. False if there is nobody to be had.
  opens(H, p, old = false) {
    const { s } = this,
      day = floor(this.day),
      put = min(H.coin * 0.6, 60);
    if (s.house) return false;
    const h = (s.house = { lord: { house: H.id, id: p.id, name: p.name }, coin: put, since: day, e: null, whip: null, hard: tidy(0.25 + 0.6 * this.r()), men: [], ties: {}, row: null, day: null, next: day + 3 + floor(4 * this.r()) }); // prettier-ignore
    H.coin -= put;
    if (old) h.coin += this.trade.purses.take(this.node, 90);
    const quiet = this.quiet;
    this.quiet = true; // one deed for all of them
    for (let i = 0; i < 90 && h.men.length < (old ? 12 : 8); i++) this.#finds(h, old);
    this.quiet = quiet;
    if (h.men.length < LEAST) {
      H.coin += h.coin;
      for (const m of h.men) this.works.pit?.returns(m);
      s.house = null;
      return false;
    }
    if (old)
      for (const m of h.men) {
        m.had = tidy(1 + 9 * this.r());
        m.won = floor(5 * this.r());
        m.lost = floor(4 * this.r());
        m.since = day - floor(100 * this.r());
        m.mood = tidy(m.mood + 0.3 * this.r()); // one gets used to most things
      }
    this.#leads();
    if (!old) {
      const seen = this.works.pit?.s.champ,
        e = this.note('school opened', { who: p.name, soul: this.court.soul(p), of: this.name(h.whip), mind: h.whip, n: h.men.length, why: because(seen?.e), w: 2 }); // prettier-ignore
      h.e = e?.id ?? null;
    }
    this.#plans(h, day);
    return true;
  }
  // Whoever has been at it longest is given the whip, and owes more than before: it is the best bed in the house, and it is not free.
  #leads() {
    const h = this.s.house,
      l = h.men.filter(m => m.hurt < floor(this.day) + 20),
      m = (l.length ? l : h.men).reduce((a, m) => (m.won + m.had > a.won + a.had ? m : a));
    h.whip = m.id;
    h.hard = tidy(clamp(0.25 + 0.55 * this.dials(m.id).bold + 0.2 * (this.r() - 0.5)));
    m.owes = max(m.owes, 60);
    this.#mood(m, 0.3);
    if (!this.quiet) this.note('school whip', { who: this.name(m.id), soul: m.id, by: h.lord.name });
  }
  // One more: bought from the pit, or from the street.
  #finds(h, old = false) {
    const pit = this.works.pit,
      // it is not clever to buy the last ones: there has to be a pit to buy them from
      some = pit?.s.men.length > 5,
      bound = pit?.s.men.filter(
        m => some && m.owes > 2 && !m.guest && !m.she && m.id !== 'you' && h.coin >= m.owes + 12,
      );
    if (bound?.length && this.r() < 0.6) {
      const m = bound[floor(this.r() * bound.length)],
        n = m.owes,
        was = pit.leaves(m.id);
      if (!was) return null;
      h.coin -= n;
      pit.s.house.coin += n;
      return this.takes(m.id, 'debt', max(36, 3 * n), { ...was, n });
    }
    // a house that only begins asks those who box already: a bed, bread every day, and a bigger crowd
    if (!old && some && h.men.length < LEAST && this.r() < 0.5) {
      const l = pit?.s.men.filter(m => !m.guest && !m.she && m.id !== 'you' && !m.owes && (this.person(m.id)?.coin ?? 99) < 25) ?? [], // prettier-ignore
        m = l[floor(this.r() * l.length)];
      const was = m && this.fits(m.id) && pit.leaves(m.id);
      if (was) return this.takes(m.id, 'bread', 30, { ...was, n: 0 });
    }
    const p = this.trade.residents.any(this.node, this.r());
    if (!p || p.post || p.gone || !p.adult || this.has(p.id) || pit?.has(p.id) || !this.fits(p.id))
      return null;
    // whoever belongs to another great house is not for sale here (bound.js)
    const whose = this.court.bound?.lord(p.id);
    if (whose && whose !== this.#court(h)) return null;
    const d = dials(p.id),
      poor = clamp(1 - p.coin / 12) + (p.bread < 2 ? 0.35 : 0),
      u = hash(num(p.id), floor(this.day / 3), 2391);
    if (old || u < 0.3 * poor) {
      const n = 8 + round(10 * d.strong);
      // whoever has nothing at all comes for the bread and the roof
      if (n + 8 > h.coin) return poor > 1 ? this.takes(p.id, 'bread', 30, { n: 0 }) : null;
      h.coin -= n;
      p.coin += n;
      return this.takes(p.id, old && u < 0.25 ? 'debt' : 'sold', n * 3, { n });
    }
    return d.bold > 0.88 && u > 0.8 ? this.takes(p.id, 'glory', 30, { n: 0 }) : null;
  }
  // Somebody belongs to the house from now on. owes: what they have to fight off, o: { won, lost, had, n: what was paid }.
  takes(id, why, owes, o = {}) {
    const h = this.s.house;
    if (!h || this.has(id) || !this.#alive(id)) return null;
    const m = { id, why, owes, won: o.won ?? 0, lost: o.lost ?? 0, had: o.had ?? 0, hurt: o.hurt ?? 0, mood: { debt: -0.35, sold: -0.1, bread: 0, glory: 0.4 }[why], since: floor(this.day) }; // prettier-ignore
    h.men.push(m);
    if (!this.quiet) this.note('school bought', { who: this.name(id), soul: id, by: h.lord.name, what: why, n: o.n ?? 0, why: because(h.e) }); // prettier-ignore
    this.tell([id], why === 'glory' || why === 'bread' ? { did: 'went to fight', danger: 0.3, good: 0.2 } : { did: 'was sold', wrong: 0.6, loss: 0.5, danger: 0.4 }); // prettier-ignore
    return m;
  }
  // They are not of the house any more, for whatever reason.
  #off(id) {
    const h = this.s.house;
    h.men = h.men.filter(m => m.id !== id);
    for (const k in h.ties) if (k.split('|').includes(id)) delete h.ties[k];
    if (h.row && (h.row.a === id || h.row.b === id)) h.row = null;
  }
  // Free: what they cost is paid. how: 'won' | 'bought' (by somebody) | 'given'.
  #frees(m, how, by) {
    this.#off(m.id);
    this.note('school freed', { who: this.name(m.id), soul: m.id, what: how, by, n: m.won, w: 1 });
    this.tell([m.id], { did: 'was let go', relief: 1, good: 0.6 });
    this.tell(
      this.men.map(o => o.id),
      { did: 'saw somebody walk out', relief: 0.2, loss: 0.15 },
    );
    for (const o of this.men) this.#mood(o, 0.12);
    // some know nothing else any more
    if (this.dials(m.id).bold > 0.6 && m.won > 3) this.works.pit?.takes(m.id, 'glory', 0);
  }
  // Whoever plays pays for somebody: what it costs, or null.
  price(id) {
    const m = this.man(id);
    return m ? round(m.owes + 6 + 3 * m.won) : null;
  }
  ransoms(id) {
    const m = this.man(id),
      n = this.price(id);
    if (!m) return 0;
    this.s.house.coin += n;
    this.#frees(m, 'bought', 'you');
    if (this.s.house.whip === id) this.#leads();
    return n;
  }
  // The owner is dead: whoever heads that family now has it too, if there is still one.
  #heir() {
    const h = this.s.house,
      H = this.court.c.houses[h.lord.house],
      p = this.court.who(h.lord.id);
    if (p && p.house === h.lord.house) return true;
    const q = H && this.court.head(H);
    if (!q) return false;
    this.note('school passed', { who: q.name, soul: this.court.soul(q), of: h.lord.name });
    h.lord = { ...h.lord, id: q.id, name: q.name };
    return true;
  }
  // Bread, straw and somebody at the gate; what is over goes up the stairs, and what is wanting comes down.
  #keeps(h) {
    const { purses } = this.trade,
      H = this.#court(h),
      n = BREAD * h.men.length;
    if (h.coin < n + 2) {
      const put = min(H.coin, 12);
      H.coin -= put;
      h.coin += put;
    }
    const paid = min(h.coin, n);
    h.coin -= paid;
    purses.put(this.node, paid);
    if (h.coin > 120) {
      const over = 0.3 * (h.coin - 120);
      h.coin -= over;
      H.coin += over;
    }
    for (const m of h.men) {
      // hungry days are not forgotten, others are
      if (paid < n * 0.8) this.#mood(m, -0.12);
      else m.mood = tidy(m.mood + 0.02 * ((m.why === 'glory' ? 0.3 : -0.1) - m.mood));
      if (this.fit(m)) m.had = tidy(min(40, m.had + 0.09)); // ten days on that yard are as good as one evening in the pit
    }
  }

  // ---------------------------------------------------------------- what this day will be
  #plans(h, day) {
    const r = () => this.r(),
      up = h.men.filter(m => this.fit(m, day)),
      on = up.filter(m => m.id !== h.whip),
      show = day >= h.next && on.length >= 4,
      D = (h.day = { day, show, guests: null, trouble: [], bouts: [] });
    if (show) {
      D.bouts = this.#bill(h, on);
      h.next = day + EVERY - 1 + floor(3 * r());
      const { you } = this.s;
      if (you.signs) {
        this.#adds(D, on);
        you.signs = false;
      }
      return;
    }
    // somebody is brought up to the balcony, to see what there is
    if (r() < 0.14) {
      const l = this.court.houses.filter(o => o.id !== h.lord.house),
        o = l[floor(r() * l.length)],
        p = o && this.court.head(o);
      if (p) D.guests = { at: 0.33 + 0.09 * r(), house: o.id, name: p.name, soul: this.court.soul(p) };
    }
    // and where it will go too far
    for (const [at, phase] of [
      [0.16 + 0.08 * r(), 'pairs'],
      [0.325 + 0.05 * r(), 'two'],
      [0.405 + 0.05 * r(), 'mass'],
    ]) {
      // prettier-ignore
      const ps = this.groups(phase, day).flatMap(g => g.a.flatMap(a => g.b.map(b => [a, b])));
      if (!ps.length) continue;
      const w = ([a, b]) => 0.02 + 0.3 * clamp(-this.tie(a, b)) + 0.1 * (this.dials(a).bold > 0.7) + 0.12 * clamp(-(this.man(a)?.mood ?? 0)), // prettier-ignore
        [who, of] = ps[floor(r() * ps.length)],
        hot = w([who, of]);
      if (r() < 2.2 * hot) D.trouble.push({ at: tidy(at), kind: phase, who, of, does: this.#rules(h, who, of), days: r() < 0.35 ? 1 + floor(3 * r()) : 0 }); // prettier-ignore
    }
    if (D.guests || D.trouble.length) return;
    // or nothing happens, and somebody is only slow
    const l = on.filter(m => m.mood < -0.2);
    if (l.length && r() < 0.5 * h.hard)
      D.trouble.push({ at: tidy(0.07 + 0.05 * r()), kind: 'posts', who: l[floor(r() * l.length)].id, of: null, does: 'whip', days: 0 }); // prettier-ignore
  }
  // What whoever has the whip makes of it: 'whip', 'parts' (steps between them), 'again' (they practise together until evening), 'row' (they will settle it with the gate
  // open), 'lets' (looks the other way, for somebody they like).
  #rules(h, who, of) {
    const u = this.r();
    if (who === h.whip) return 'parts';
    if (this.tie(h.whip, who) > 0.35 && u < 0.5) return 'lets';
    if (this.tie(who, of) < -0.45 && !h.row) return 'row';
    return u < h.hard ? 'whip' : u < h.hard + (1 - h.hard) * 0.5 ? 'parts' : 'again';
  }
  // Who stands against whom in that part of the day: [{ a: [ids], b: [ids] }]. The same whoever asks, and another every day.
  groups(phase, day = floor(this.day)) {
    const h = this.s.house;
    if (!h) return [];
    const mix = h.men
        .filter(m => m.id !== h.whip && this.fit(m, day))
        .map(m => m.id)
        .sort((a, b) => hash(num(a), day, 2392) - hash(num(b), day, 2392)),
      out = [];
    if (phase === 'pairs')
      for (let i = 0; i + 1 < mix.length; i += 2) out.push({ a: [mix[i]], b: [mix[i + 1]] });
    if (phase === 'two') {
      let i = 0;
      for (; i + 3 < mix.length; i += 4) out.push({ a: [mix[i], mix[i + 1]], b: [mix[i + 2], mix[i + 3]] });
      if (i + 1 < mix.length) out.push({ a: [mix[i]], b: mix.slice(i + 1) }); // and whoever is over, one against the rest of them
    }
    if (phase === 'mass' && mix.length > 3) out.push({ a: mix.filter((_, i) => i % 2), b: mix.filter((_, i) => !(i % 2)) }); // prettier-ignore
    return out;
  }
  // What goes on there at that moment of the day.
  phase(u = this.day % 1) {
    const l = this.s.house?.day?.show ? SHOW : DAY;
    return l.findLast(([at]) => u >= at)[1];
  }
  // Is the gate open to everybody?
  get open() {
    const D = this.s.house?.day,
      u = this.day % 1;
    return !!D?.show && D.day === floor(this.day) && u >= GATE && u < OUT;
  }

  // ---------------------------------------------------------------- with the gate open
  #bill(h, on) {
    const worth = m => m.won - 0.6 * m.lost + 0.25 * m.had,
      l = [...on].sort((a, b) => worth(b) - worth(a)),
      bouts = [],
      add = (kind, a, b) => bouts.push({ k: bouts.length, at: BOUTS[bouts.length], kind, a, b, will: this.#will(a, b) }); // prettier-ignore
    const row = h.row && [h.row.a, h.row.b].map(id => l.find(m => m.id === id)),
      main = row?.every(Boolean) ? row : [l[0], l[1 + floor(this.r() * min(2, l.length - 1))]],
      rest = l.filter(m => !main.includes(m)).map(m => m.id);
    if (rest.length >= 4) add('two', [rest[0], rest[3]], [rest[1], rest[2]]);
    else if (rest.length >= 2) add('one', [rest[0]], [rest[1]]);
    const left = rest.length >= 4 ? rest.slice(4) : [];
    if (left.length >= 2) add('one', [left[0]], [left[1]]);
    if (rest.length >= 6) add('mass', rest.filter((_, i) => i % 2), rest.filter((_, i) => !(i % 2))); // prettier-ignore
    add(row?.every(Boolean) ? 'row' : 'main', [main[0].id], [main[1].id]);
    return bouts;
  }
  // Who will be the better that afternoon: 0 or 1. By the same scales as in the pit. Drawn in the morning, and nobody can know it.
  #will(a, b) {
    const sum = l => l.reduce((o, id) => { const d = this.dials(id); for (const k of ['skill', 'strong', 'tough', 'quick', 'heart']) o[k] += d[k] / l.length; return o; }, { skill: 0, strong: 0, tough: 0, quick: 0, heart: 0, style: 'boxer' }); // prettier-ignore
    return +(this.r() > clamp(chance(sum(a), sum(b)), 0.08, 0.92));
  }
  // Whoever plays has asked to be put on the bill: it is the last but one.
  #adds(D, on) {
    const l = on.filter(m => m.id !== D.bouts.at(-1).a[0] && m.id !== D.bouts.at(-1).b[0]),
      foe = l[floor(this.r() * l.length)];
    if (!foe) return;
    const last = D.bouts.pop();
    if (D.bouts.length > 2) D.bouts.pop();
    D.bouts.push({ kind: 'one', a: ['you'], b: [foe.id], will: 1 }, last);
    D.bouts.forEach((b, k) => Object.assign(b, { k, at: BOUTS[k] }));
    this.s.you.stands = { day: D.day, k: D.bouts.length - 2 };
  }
  // One of them is over. won: 0 or 1 where somebody really fought it and it came out so, otherwise as the morning had it.
  // came: whether whoever plays stood there, if their name was called. If not, nothing was fought, nobody is paid, and it is remembered.
  settles(b, won = b.will, came = false) {
    const { trade } = this,
      h = this.s.house;
    if (!h || b.won !== undefined) return null;
    const W = won ? b.b : b.a,
      L = won ? b.a : b.b,
      day = h.day.day,
      u = (id, k) => hash(num(id), day, 2393 + k); // not from the stream: it must not matter when somebody asks
    b.won = won;
    if (!came && (W.includes('you') || L.includes('you'))) {
      const { you } = this.s;
      you.known = clamp(you.known - 0.2);
      you.away = day;
      return null;
    }
    for (const id of W) {
      const m = this.man(id);
      if (!m) continue;
      m.won++;
      m.hurt = max(m.hurt, day + (u(id, 1) < 0.3 ? 2 : 1));
      this.#mood(m, 0.12);
      // half of the prize pays off what they cost, and half of it is theirs
      const prize = min(h.coin, b.kind === 'main' || b.kind === 'row' ? 12 : 5),
        p = this.person(id),
        own = floor(prize / 2);
      m.owes = tidy(max(0, m.owes - (b.kind === 'mass' ? 2 : b.kind === 'two' ? 4 : 7)));
      if (p && !p.gone && own) {
        h.coin -= own;
        p.coin += own;
      }
    }
    const main = b.kind === 'main' || b.kind === 'row',
      lord = this.lord,
      // whoever lies there looks up at the balcony. Mostly a cup is lifted; sometimes it is turned over
      hard = clamp(0.5 + 0.5 * (lord?.greed ?? 0.5) - 0.6 * (lord?.just ?? 0.5));
    for (const id of L) {
      const m = this.man(id);
      if (!m) continue;
      m.lost++;
      m.owes = tidy(max(0, m.owes - (b.kind === 'mass' ? 0.5 : 1)));
      if ((main && u(id, 2) < 0.05 + 0.12 * hard) || (b.kind === 'mass' && u(id, 2) < 0.012)) b.dead = id;
      else m.hurt = max(m.hurt, day + 1 + floor((main ? 6 : 3.5) * u(id, 3)));
      this.#mood(m, -0.06);
    }
    for (const id of W) for (const o of W) if (id < o) this.#ties(id, o, 0.1);
    for (const id of W) for (const o of L) this.#ties(id, o, b.kind === 'row' ? 0.5 : -0.05);
    if (W.includes('you') || L.includes('you')) {
      const { you } = this.s;
      W.includes('you') ? you.won++ : you.lost++;
      you.known = clamp(you.known + 0.3);
      you.due = (you.due ?? 0) + (W.includes('you') ? this.#pays(8) : this.#pays(2));
    }
    const e = this.note('school fight', { who: this.name(W[0]), soul: W[0], of: this.name(L[0]), mind: L[0], what: b.kind, n: W.length, why: because(b.kind === 'row' ? h.row?.e : null) }); // prettier-ignore
    if (b.kind === 'row') h.row = null;
    if (b.dead) this.dies(b.dead, W[0], e);
    if (b.k === h.day.bouts.length - 1) this.#paid(h);
    return e;
  }
  #pays(n) {
    const h = this.s.house,
      k = min(n, floor(h.coin));
    h.coin -= k;
    return k;
  }
  // What lay in the bowls at the gate, and what the afternoon has done for whoever gave it.
  #paid(h) {
    const { trade } = this,
      H = this.#court(h),
      N = trade.s.nodes[this.node],
      S = trade.s.sides[N.side],
      dead = h.day.bouts.filter(b => b.dead).length,
      n = clamp(round(N.folk * 0.35), 60, 620),
      was = h.coin;
    trade.purses.gives(this.node, h, min(n * 0.105, 60));
    H.trust = clamp((H.trust ?? 0.5) + 0.02);
    if (S) S.uproar = clamp((S.uproar ?? 0) - 0.04 + 0.02 * dead);
    this.note('school show', { who: h.lord.name, soul: `court:${N.side}:${h.lord.id}`, n, paid: round(h.coin - was), what: dead ? 'dead' : 'whole', why: because(h.e) }); // prettier-ignore
  }
  // Somebody does not get up again. by: whoever struck.
  dies(id, by, e) {
    const p = this.person(id);
    if (!p) return;
    this.note('school death', { who: p.name, mind: id, ...(by && { by, of: this.name(by) }), why: because(e?.id), w: 2 }); // prettier-ignore
    const near = this.men.filter(m => m.id !== id && this.tie(m.id, id) > 0.2);
    for (const m of this.men) this.#mood(m, -0.1 - 0.3 * near.includes(m));
    this.tell(
      near.map(m => m.id),
      { did: 'saw somebody die', loss: 0.7, wrong: 0.6, danger: 0.4 },
    );
    this.#off(id);
    p.dies('a fight for show');
  }

  // ---------------------------------------------------------------- through the day
  step() {
    const h = this.s.house;
    if (!h?.day || h.day.day !== floor(this.day)) return;
    this.#late(this.day % 1);
  }
  // Everything that was to happen until that moment, in order.
  #late(u) {
    const h = this.s.house,
      D = h?.day;
    if (!D) return;
    for (const t of D.trouble) if (!t.done && t.at <= u && this.s.house === h) this.#happens(h, t);
    if (D.guests && !D.guests.done && D.guests.at + 0.06 <= u) this.#shown(h, D.guests);
    for (const b of D.bouts) if (b.won === undefined && b.at + LONG <= u) this.settles(b); // prettier-ignore
  }
  // Somebody has gone too far, and somebody with a whip has an opinion.
  #happens(h, t) {
    t.done = true;
    const [a, b] = [this.man(t.who), this.man(t.of)];
    if (!a || (t.of && !b) || !this.#alive(t.who) || (b && !this.#alive(t.of))) return; // one of them may have died in the night
    if (b) {
      if (t.days) b.hurt = max(b.hurt, h.day.day + 1 + t.days);
      this.#ties(t.who, t.of, t.does === 'again' ? 0.12 : -0.18);
      this.#mood(b, t.does === 'lets' ? -0.16 : -0.03);
    }
    if (t.does === 'whip') {
      this.#mood(a, -0.16);
      this.#ties(h.whip, t.who, -0.15);
      if (b) this.#ties(h.whip, t.of, 0.05);
      for (const m of h.men) if (m !== a && this.tie(m.id, t.who) > 0.2) this.#mood(m, -0.05);
      this.tell([t.who], { did: 'was whipped', hurt: 0.4, wrong: 0.4 });
    }
    if (t.does === 'lets')
      for (const m of h.men) if (m !== a && m.id !== h.whip) this.#ties(h.whip, m.id, -0.04);
    const e = this.note('school lesson', { who: this.name(t.who), soul: t.who, ...(t.of && { of: this.name(t.of), mind: t.of }), by: this.name(h.whip), what: t.does, n: t.days }); // prettier-ignore
    if (t.does === 'row') h.row = { a: t.who, b: t.of, e: e?.id ?? null };
  }
  #shown(h, g) {
    g.done = true;
    const G = this.court.c.houses[g.house],
      good = h.men.reduce((n, m) => n + this.dials(m.id).skill, 0) / max(1, h.men.length);
    if (!G) return;
    this.court.binds(h.lord.house, g.house, 0.04 + 0.08 * good);
    const n = min(floor(G.coin * 0.1), 1 + floor(5 * good));
    G.coin -= n;
    h.coin += n;
    this.note('school guests', { who: h.lord.name, soul: `court:${this.trade.s.nodes[this.node].side}:${h.lord.id}`, of: g.name, mind: g.soul, n }); // prettier-ignore
  }

  // ---------------------------------------------------------------- when they have had enough
  get temper() {
    const l = this.men;
    return l.length ? l.reduce((n, m) => n + m.mood, 0) / l.length : 0;
  }
  // It takes somebody who begins, and enough who would rather be dead. Whoever has the whip may open the door, or stand in it.
  #rises(h, day) {
    const t = this.temper,
      up = h.men.filter(m => this.fit(m, day)),
      sour = up.filter(m => m.mood < -0.15 && m.why !== 'glory'),
      lead = sour
        .filter(m => m.id !== h.whip && this.dials(m.id).bold > 0.55)
        .sort((a, b) => a.mood - b.mood)[0];
    const key = this.#key(day); // somebody has left the small door on the latch, and some of them know it
    if (t > (key ? 0.05 : -0.22) || !lead || sour.length < (key ? 2 : 4) || this.r() > (key ? 0.5 : 0.02) + 0.3 * max(0, -0.22 - t)) return false; // prettier-ignore
    return this.rises(lead.id);
  }
  #key(day) {
    const { door } = this.s.you;
    return door !== undefined && day - door < 4;
  }
  rises(id) {
    const h = this.s.house,
      day = floor(this.day),
      lead = this.man(id),
      whip = this.man(h?.whip);
    if (!lead) return false;
    const opens = !!whip && whip !== lead && whip.mood + 0.5 * this.tie(h.whip, id) < 0.05,
      l = h.men.filter(m => m === lead || (m === whip ? opens : this.fit(m, day) && m.mood + 0.4 * this.tie(m.id, id) < 0)), // prettier-ignore
      // four at the gate with spears, and they know where the practice arms are kept
      key = this.#key(day),
      win = clamp(0.12 * l.length + 0.3 * (opens || key) - 0.35 + 0.3 * (this.r() - 0.5)),
      dead = [],
      out = [];
    for (const m of l) {
      const v = this.r();
      if (v < 0.14 * (1.3 - win)) dead.push(m);
      else if (v < 0.14 + 0.86 * win) out.push(m);
    }
    const e = this.note('school rising', { who: this.name(id), soul: id, of: h.lord.name, mind: `court:${this.trade.s.nodes[this.node].side}:${h.lord.id}`, n: l.length, out: out.length, dead: dead.length, what: out.length ? (opens ? 'opened' : key ? 'unbarred' : 'broke') : 'held', why: because(h.e), w: 3 }); // prettier-ignore
    if (key) Object.assign(this.s.you, { known: 0, door: undefined }); // it is not hard to guess who that was
    const H = this.#court(h);
    H.trust = clamp((H.trust ?? 0.5) - 0.06);
    for (const m of dead) this.dies(m.id, null, e);
    const went = this.trade.bands?.breaksOut(this.node, out.map(m => m.id), e) ?? []; // prettier-ignore
    for (const was of went) this.#off(was);
    for (const m of l.filter(m => this.has(m.id))) {
      m.hurt = max(m.hurt, day + 2 + floor(5 * this.r()));
      this.#mood(m, 0.25); // whatever was in them is out, and they have seen where it goes
      m.owes = tidy(m.owes + 6);
    }
    for (const m of h.men) if (!l.includes(m)) this.#mood(m, 0.1);
    if (h.men.length < LEAST) this.#ends('rising', e);
    else {
      if (!this.man(h.whip)) this.#leads();
      h.next = max(h.next, day + 4);
      this.#plans(h, day);
    }
    return true;
  }
  // The gate is shut for good. Whoever is left goes back to the pit, or home.
  #ends(why, e) {
    const { s, trade } = this,
      h = s.house,
      H = this.court?.c.houses[h.lord.house];
    if (H) H.coin += h.coin;
    else trade.purses.put(this.node, h.coin);
    this.note('school shut', { who: h.lord.name, soul: `court:${trade.s.nodes[this.node].side}:${h.lord.id}`, what: why, n: h.men.length, why: because(e?.id ?? h.e), w: 2 }); // prettier-ignore
    s.house = null;
    s.shut = floor(this.day);
    for (const m of h.men) this.works.pit?.returns(m);
  }

  // ---------------------------------------------------------------- for whoever only wants to have a look
  begins() {
    for (let i = 0; i < 40 && !this.s.house; i++) {
      this.s.shut = null;
      this.#begins(floor(this.day), true);
    }
    return !!this.s.house;
  }
  // The gate is opened today, whenever it was to be.
  shows() {
    const h = this.s.house,
      day = floor(this.day);
    if (!h || h.day?.show) return !!h;
    const on = h.men.filter(m => m.id !== h.whip);
    for (const m of on.slice(0, 8)) m.hurt = min(m.hurt, day);
    h.next = day;
    this.#plans(h, day);
    return true;
  }

  // ---------------------------------------------------------------- whoever is playing
  // What gets them in just now: 'open' | 'guest' | 'fights' | null.
  way() {
    const { you, house } = this.s,
      day = floor(this.day);
    if (!house) return 'open'; // an empty yard
    if (you.stands?.day === day) return 'fights';
    if (you.in === day || you.known >= 0.6) return 'guest';
    return null;
  }
  // So much at the gate, and it goes into the bowl.
  pays(n) {
    const { you, house } = this.s;
    if (!house) return;
    house.coin += n;
    you.in = floor(this.day);
    you.known = clamp(you.known + 0.08);
  }
  // They will stand there when the gate is open next. False if that is today.
  signs() {
    const { you, house } = this.s;
    if (!house || you.signs || you.stands?.day >= floor(this.day)) return false;
    return (you.signs = true);
  }
  // They have practised with one of them.
  spars(id, rough = false) {
    const { you } = this.s,
      m = this.man(id);
    if (!m) return;
    you.known = clamp(you.known + (rough ? -0.1 : 0.1));
    this.#mood(m, rough ? -0.08 : 0.05);
    if (rough) m.hurt = max(m.hurt, floor(this.day) + 2);
  }
  // They have seen to it that the small door behind the cells is not barred, for some nights.
  unbars() {
    if (this.s.house) this.s.you.door = floor(this.day);
  }
  due() {
    const n = this.s.you.due ?? 0;
    this.s.you.due = 0;
    return n;
  }
}
