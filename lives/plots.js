// Goes with dealings.js, and lives in the game through more.js: what several people mean to do together and do not say aloud, what one of them knows of another
// and holds over them, and how the truth comes out after all.
// Nobody is a schemer here. Somebody wants something they cannot get alone, so they ask those who might want it too, one after the other, and each promise and each
// question is one more who could talk. What two people plan and what the leader does about it goes through the same sums as everything else (days.js, sway.js).
//   rest.plots = { often, next, l: [{ id, aim: 'seat' | 'blame', by, to: whom it is against, of: the deed they mean to blame them for, place, why, e: the event, day,
//                  in: { who: what they were promised }, asked: [who], known: [who was not in it and heard], end, how }],
//                  held: [{ id, by, over, of, day, last, n: how often, e, end, how }], last: { place: day }, cleared: [verdicts that were put right] }
import { now } from '../record/form.js';
import { CRIMES } from '../base/law.js';
import { DEEDS, REPORT, WRONG, YEAR } from './days.js';

const { max, min, floor, round } = Math,
  num = x => +x.slice(1),
  id = (x, y) => num(x) - num(y),
  FEW = 2, // who must be in it besides whoever began, to blame somebody
  REST = 0.75 * YEAR, // so long nobody at a place begins anything of the kind again
  AGAIN = 3 * YEAR, // and whoever tried it with somebody once does not try them again soon
  MANY = 6, // more are not asked: each is one more who could talk
  LONG = 50; // days until nobody believes in it any more
for (const [k, deed, law] of [
  ['framed', -0.75, 1.4],
  ['heldover', -0.45, 0.8],
]) {
  DEEDS[k] = deed;
  CRIMES[k] = law;
  WRONG.push(k);
  REPORT.push(k);
}
Object.assign(DEEDS, {
  brokefaith: -0.45,
  gotshare: 0.15,
  warnedof: 0.3,
  joinedin: 0,
  gavein: 0,
  stoodup: 0.1,
  deathbed: 0,
});

export class Plots {
  constructor(L) {
    this.L = L;
    this.b = L.b;
    if (this.r) this.#listens();
  }
  get r() {
    return this.L.rest?.plots;
  }
  begin({ often = 1 } = {}) {
    this.L.rest.plots = { often, next: 1, l: [], held: [], last: {}, cleared: [] };
    this.#listens();
  }
  #listens() {
    const { L } = this,
      silent = L.silent.bind(L);
    // Whoever is in it does not speak of it to those outside, and least of all to whom it is about.
    L.silent = (p, k, q) => this.#hush(p, k, q) || silent(p, k, q);
  }
  #hush(p, k, q) {
    const e = this.b.get(k.of);
    if (!['plotted', 'joinedin', 'framed'].includes(e.kind)) return false;
    const plot = this.r.l.find(x => x.e === e.id || x.framed === e.id || e.more?.plot === x.id);
    if (!plot || !(p in plot.in)) return false;
    if (q in plot.in) return true; // they know
    return this.L.feel(p, q) < 0.8 || this.L.temper(p).open < 0.6 || this.L.feel(q, plot.by) > 0.2;
  }
  c(of = '') {
    return this.L.chance('plots' + of);
  }
  #tell(kind, o, ...hears) {
    return this.L.houses.tell(kind, o, ...hears);
  }
  get open() {
    return this.r.l.filter(x => x.end === null);
  }
  // ---- what the rest of lives/ asks
  // Whose doing p says it was, if that is not what they think: because they have agreed on it.
  claims(p, of) {
    return this.r?.l.find(x => x.aim === 'blame' && x.of === of && x.said && p in x.in)?.to ?? null;
  }
  // Whoever is still asking round does not stand up before the others are with them.
  asking(p) {
    return !!this.r?.l.some(x => x.aim === 'seat' && x.end === null && x.by === p);
  }
  // How much q is bound to speak for p when p asks for the leader's place.
  pledged(q, p) {
    return this.r?.l.some(x => x.aim === 'seat' && x.end === null && x.by === p && q in x.in) ? 0.55 : 0;
  }

  // ---- a day
  step() {
    if (!this.r) return;
    const { L, b, r } = this;
    for (const x of this.open) this.#goes(x);
    for (const x of r.held) if (x.end === null) this.#presses(x);
    if (b.day % 4 === 1) for (const s of [L.at.town, L.at.village]) this.#begins(s);
    if (b.day % 6 === 2) this.#truth();
    if (b.day % 3 === 0) this.#beds();
    if (b.day % YEAR === 9) {
      r.l = r.l.filter(x => x.end === null || b.day - x.end < 3 * YEAR);
      r.held = r.held.filter(x => x.end === null || b.day - x.end < 2 * YEAR);
    }
  }

  // ---- beginning
  #begins(place) {
    const { L, b, r } = this;
    if (b.day - (r.last[place] ?? -999) < REST) return;
    const l = L.grown().filter(
      p =>
        p !== L.rest.you &&
        b.place(p) === place &&
        L.age(p) >= 18 &&
        L.age(p) < 68 &&
        !b.get(p).ill &&
        !L.poor.is(L.home(p)),
    );
    if (l.length < 6) return;
    const p = l[floor(this.c() * l.length)];
    if (this.c() > 0.5 * r.often || r.held.some(x => x.end === null && x.by === p)) return;
    this.#knowsOf(p) || this.#seat(p, place) || this.#blame(p, place);
  }
  #before(p, to) {
    return this.r.l.some(x => x.by === p && x.to === to && this.b.day - x.day < AGAIN);
  }
  // Somebody would like to lead, or cannot stand whoever does. Alone it would come to nothing.
  #seat(p, place) {
    const { L, b } = this,
      o = L.rest.sway && L.sway.seat(p),
      old = o && now(o.held);
    if (
      !old ||
      old === p ||
      old === L.rest.you ||
      L.age(p) < 24 ||
      L.age(p) > 66 ||
      L.home(old) === L.home(p) ||
      b.day - (L.sway.s.stood[p] ?? -999) < 1.4 * YEAR ||
      b.day - (L.sway.s.stood[place] ?? -999) < 0.9 * YEAR ||
      b.day - o.held.at(-1).from < YEAR / 2
    )
      return false;
    const t = L.temper(p),
      push =
        0.5 * t.bold +
        0.35 * t.greedy -
        0.25 * t.dutiful -
        0.9 * L.feel(p, old) +
        0.35 * L.houses.between(p, old).much;
    if (push < 0.5 || this.#before(p, old) || L.kin.of(p, old)?.near >= 0.35) return false;
    return this.#plot({ aim: 'seat', by: p, to: old, place, why: this.#grudge(p, old) });
  }
  // Something was done and nobody has been judged for it; and there is somebody they would like to see judged.
  #blame(p, place) {
    const { L, b } = this,
      t = L.temper(p);
    if (0.6 * t.dutiful + 0.3 * t.kind > 0.52) return false;
    const foe = L.grown().filter(q => q !== p && q !== L.rest.you && b.place(q) === place && L.home(q) !== L.home(p) && q !== L.judge() && L.age(q) >= 16 && L.feel(p, q) < -0.38 && !this.#before(p, q)).sort((x, y) => L.feel(p, x) - L.feel(p, y) || id(x, y))[0]; // prettier-ignore
    if (!foe || !L.judge() || L.judge() === p) return false;
    const k = L.known(p).findLast(k => {
      const e = b.get(k.of);
      return (
        ['theft', 'keptkey', 'cheated'].includes(e.kind) &&
        e.place === place &&
        e.day > b.day - 45 &&
        e.by !== foe &&
        e.by !== p &&
        ![foe, L.home(foe)].includes(e.to) &&
        L.believed(k).by !== foe &&
        !this.#tried(e.id)
      );
    });
    return !!k && this.#plot({ aim: 'blame', by: p, to: foe, of: k.of, place, why: this.#grudge(p, foe) });
  }
  #tried(e) {
    return Object.keys(this.L.rest.tried ?? {}).some(x => x.startsWith(this.L.root(e) + ' '));
  }
  // The heaviest of what p has against q, for whoever asks later why.
  #grudge(p, q) {
    return (
      this.L.tie(p, q)?.why.findLast(
        e =>
          (DEEDS[this.b.get(e).kind] ?? 0) < 0 ||
          ['quarrel', 'keptall', 'passedover', 'rivals', 'handeddown', 'stood', 'envies'].includes(
            this.b.get(e).kind,
          ),
      ) ?? null
    );
  }
  #plot(o) {
    const { b, r } = this,
      e = this.#tell(
        'plotted',
        {
          by: o.by,
          to: o.to,
          what: o.aim,
          place: o.place,
          why: [o.why, o.of].filter(Boolean),
          w: 2,
          more: { plot: r.next },
        },
        o.by,
      );
    r.l.push({
      id: r.next++,
      of: null,
      ...o,
      e,
      day: b.day,
      in: { [o.by]: null },
      asked: [],
      known: [],
      said: null,
      framed: null,
      end: null,
      how: null,
    });
    r.last[o.place] = b.day;
    return true;
  }

  // ---- going on
  #ends(x, how) {
    x.end = this.b.day;
    x.how = how;
    return this.b.day;
  }
  #goes(x) {
    const { L, b } = this;
    for (const p in x.in) if (!b.is(p) || !L.home(p) || L.apart(p)) delete x.in[p];
    if (!(x.by in x.in) || !b.is(x.to) || !L.home(x.to) || L.apart(x.to)) return this.#ends(x, 'gone');
    if (x.aim === 'seat' && now(L.sway.seat(x.by)?.held) !== x.to) return this.#ends(x, 'gone');
    if (x.aim === 'blame' && !x.said && this.#tried(x.of)) return this.#ends(x, 'gone');
    if (x.said) return this.#judged(x);
    if (b.get(x.by).ill) return;
    if (b.day - x.day > LONG || L.feel(x.by, x.to) > 0.3) {
      this.#tell('cametonothing', { by: x.by, to: x.to, what: x.aim, why: [x.e], w: 1 }, Object.keys(x.in));
      return this.#ends(x, 'nothing');
    }
    if (b.day % 2) return;
    const n = Object.keys(x.in).length - 1;
    if (x.aim === 'blame' && n >= FEW) return this.#says(x);
    if (x.aim === 'seat' && n >= 2 && this.#stands(x)) return;
    this.#asks(x);
  }
  #asks(x) {
    const { L, b } = this;
    if (Object.keys(x.in).length > MANY) return;
    const from = Object.keys(x.in).filter(p => !b.get(p).ill),
      all = L.grown().filter(
        q =>
          q !== L.rest.you &&
          q !== x.to &&
          b.place(q) === x.place &&
          L.age(q) >= 16 &&
          !(q in x.in) &&
          !x.asked.includes(q) &&
          L.home(q) !== L.home(x.to) &&
          !(L.kin.of(q, x.to)?.near >= 0.25) &&
          !b.get(q).ill &&
          !L.poor.is(L.home(q)),
      );
    let best = null;
    for (const p of from)
      for (const q of all) {
        // what whoever asks thinks of it: they know how they stand with them, and guess at the rest
        const v = L.feel(p, q) + 0.35 * L.trust(p, q) - 0.6 * L.feel(q, x.to) + 0.25 * this.c(' asks');
        if (v > 0.4 + 0.05 * from.length && (!best || v > best.v)) best = { p, q, v };
      }
    if (!best) return;
    const { p, q } = best,
      t = L.temper(q),
      home = L.home(q),
      off =
        x.aim === 'seat' &&
        b.w.debts.find(
          d =>
            d.end === null &&
            d.kind !== 'silence' &&
            [home, q].includes(now(d.owes)) &&
            now(d.owed) === L.home(x.by),
        ),
      promise = off
        ? 'the debt'
        : L.has(home, 'coin') < 25 && L.has(L.home(x.by), 'coin') > 30
          ? 'coin'
          : x.aim === 'seat' &&
              !L.job(q) &&
              L.age(q) < 60 &&
              t.bold > 0.45 &&
              !Object.values(x.in).includes('a word')
            ? 'a word'
            : null,
      yes =
        0.7 * L.feel(q, p) +
        0.3 * L.trust(q, p) -
        1.0 * L.feel(q, x.to) +
        (promise ? 0.12 + 0.2 * t.greedy : 0) +
        0.2 * t.bold -
        (x.aim === 'blame' ? 0.6 : 0.3) * t.dutiful -
        0.12;
    x.asked.push(q);
    L.trips.push({ who: p, to: home });
    if (yes > 0.2) {
      x.in[q] = promise;
      this.#tell(
        'joinedin',
        { by: q, to: p, what: promise, why: [x.e], w: 1, more: { plot: x.id, aim: x.aim } },
        p,
        q,
      );
      return;
    }
    // They know of it now.
    x.known.push(q);
    const tells = 0.9 * L.feel(q, x.to) + 0.45 * t.dutiful - 0.6 * L.feel(q, p) - 0.1;
    if (tells > 0.32) this.#warns(x, q);
  }
  #warns(x, q) {
    const { L, b } = this,
      e = this.#tell(
        'warnedof',
        { by: q, to: x.to, who: [x.by], what: x.aim, why: [x.e], w: 2 },
        q,
        x.to,
        x.by,
      );
    L.trips.push({ who: q, to: L.home(x.to) });
    L.shift(x.by, q, -0.45, e, -0.3);
    const t = L.temper(x.to);
    for (const p in x.in) {
      L.shift(x.to, p, p === x.by ? -0.4 : -0.2, e, -0.2);
      if (p !== x.by) L.shift(p, x.by, -0.08, e);
    }
    this.#ends(x, 'found out');
    // Whoever has a post from the leader may lose it.
    if (x.aim !== 'seat' || t.kind > 0.6 || L.sway.seat(x.to)?.of !== L.at.town) return;
    const p = Object.keys(x.in).find(p => L.job(p) && L.job(p).id !== L.at.seat);
    if (!p) return;
    const post = L.job(p),
      d = b.tell('dismissed', { by: x.to, to: p, place: L.at.town, what: post.id, why: [e], w: 3 });
    b.pass(post.id, 'held', null, d);
    for (const y of L.grown()) if (b.place(y) === L.at.town) L.hear(y, d, { sure: 0.95 });
  }

  // They ask for the place, with those behind them who said they would be.
  #stands(x) {
    const { L, b } = this;
    if (!L.sway.stand(x.by, x.e)) return false;
    const e = b.w.events.findLast(e => e.kind === 'stood' && e.by === x.by);
    this.#ends(x, e.more.won ? 'won' : 'lost');
    if (!e.more.won) return true;
    const by = x.by,
      t = L.temper(by);
    for (const [q, what] of Object.entries(x.in)) {
      if (!what || !b.is(q)) continue;
      const home = L.home(q),
        mine = L.home(by),
        d =
          what === 'the debt' &&
          b.w.debts.find(
            d =>
              d.end === null &&
              d.kind !== 'silence' &&
              [home, q].includes(now(d.owes)) &&
              now(d.owed) === mine,
          ),
        n = min(15, floor(L.has(mine, 'coin') * 0.25)),
        keeps =
          0.7 * t.dutiful + 0.6 * L.feel(by, q) - 0.5 * t.greedy > 0.05 &&
          (what !== 'coin' || (n > 2 && home !== mine));
      const y = this.#tell(
        keeps ? 'gotshare' : 'brokefaith',
        { by, to: q, what, n: keeps && what === 'coin' ? n : null, why: [e.id], w: keeps ? 1 : 2 },
        by,
        q,
      );
      if (keeps) {
        if (what === 'coin') b.take(mine, home, 'coin', n);
        else if (d) b.forgive(d.id, 'forgiven', y);
        else if (what === 'a word') b.owe(by, q, null, 1, { kind: 'favour', why: y }); // days.js thinks of it when a post is empty
      } else L.shift(q, by, -0.3, y, -0.3);
    }
    return true;
  }
  // They go before the leader, all with the same words.
  #says(x) {
    const { L, b } = this,
      k = b.knows(x.by, x.of);
    if (!k || !L.judge() || b.get(L.judge()).ill) return;
    if (this.#tried(x.of)) return this.#ends(x, 'gone');
    const l = Object.keys(x.in);
    x.said = b.day;
    for (const p of l)
      if (!b.knows(p, x.of)) L.hear(p, x.of, { how: 'told', from: x.by, sure: 0.5, as: k.as });
    x.framed = this.#tell(
      'framed',
      { by: x.by, to: x.to, who: l.filter(p => p !== x.by), place: x.place, why: [x.e, x.of], w: 3 },
      l,
    );
    L.bring(x.by, k, x.to);
  }
  #judged(x) {
    const { b } = this,
      v = b.w.events.findLast(
        e => e.day >= x.said && ['punished', 'spared', 'cleared'].includes(e.kind) && e.to === x.to,
      );
    if (v) this.#ends(x, v.kind === 'punished' ? 'won' : 'lost');
    else if (b.day - x.said > 24) this.#ends(x, 'gone');
  }

  // ---- what somebody knows of somebody
  #knowsOf(p) {
    const { L, b, r } = this,
      t = L.temper(p);
    if (0.6 * t.greedy + 0.25 * t.bold - 0.6 * t.dutiful < 0.02) return false;
    const k = L.known(p).findLast(k => {
      const e = b.get(k.of),
        q = L.believed(k).by;
      return (
        q && q !== p && q !== L.rest.you && q === e.by && ['theft', 'keptkey', 'cheated', 'affair', 'squeezed', 'framed', 'tookback'].includes(e.kind) && k.sure > 0.55 &&
        e.day > 0 && b.day - e.day > 8 && b.is(q) && L.home(q) && L.home(q) !== L.home(p) && !L.apart(q) && L.feel(p, q) < 0.3 && L.age(q) >= 16 &&
        ![p, L.home(p)].includes(e.to) && !e.who.includes(p) && !L.rest.tried?.[L.root(e.id) + ' ' + q] && !r.held.some(x => x.of === e.id)
      ); // prettier-ignore
    });
    if (!k) return false;
    r.held.push({
      id: r.next++,
      by: p,
      over: b.get(k.of).by,
      of: k.of,
      day: b.day,
      last: -999,
      n: 0,
      e: null,
      end: null,
      how: null,
    });
    r.last[b.place(p)] = b.day;
    return true;
  }
  // Every so often they come by and want something. It goes on until one of them has had enough of it, or it does not matter any more.
  #presses(x) {
    const { L, b } = this,
      { by, over: q } = x;
    if (
      ![by, q].every(p => b.is(p) && L.home(p) && !L.apart(p)) ||
      !b.knows(by, x.of) ||
      L.home(by) === L.home(q)
    )
      return this.#ends(x, 'gone');
    if (L.rest.tried?.[L.root(x.of) + ' ' + q]) return this.#ends(x, 'came out');
    if (b.day - x.last < 36 + 8 * x.n || b.get(by).ill || b.get(q).ill || this.c(' held') > 0.12) return;
    if (x.n > 1 && L.feel(by, q) > 0.35) return this.#ends(x, 'let go');
    const seat = this.open.find(o => o.aim === 'seat' && o.by === by && !(q in o.in) && o.to !== q),
      home = L.home(q),
      coin = L.has(home, 'coin'),
      what = seat
        ? 'a voice'
        : coin > 16
          ? 'coin'
          : (['bread', 'grain', 'meat', 'cheese', 'eggs'].find(f => L.has(home, f) > 10) ?? null);
    if (!what) return void (x.last = b.day);
    const n = seat ? null : what === 'coin' ? min(18, max(3, floor(coin * 0.2))) : 5,
      t = L.temper(q),
      e = this.#tell(
        'heldover',
        { by, to: q, what, n, why: [x.e, x.of].filter(Boolean), w: 2, more: { times: x.n + 1 } },
        by,
        q,
      );
    x.e = e;
    x.last = b.day;
    x.n++;
    L.trips.push({ who: by, to: home });
    L.shift(q, by, -0.1, e, -0.1);
    const enough = 0.55 * t.bold + 0.12 * x.n + 0.2 * this.c(' held');
    if (enough > 0.35 + 0.5 * t.dutiful && t.dutiful > 0.35 && this.#confesses(x, e)) return;
    if (enough < 0.72) {
      if (seat) seat.in[q] = null;
      else b.take(home, L.home(by), what, n);
      this.#tell('gavein', { by: q, to: by, what, n, why: [e], w: 1 }, by, q);
      return;
    }
    // Not this time. Then it is said aloud, unless it was only talk.
    this.#tell('stoodup', { by: q, to: by, why: [e], w: 2 }, by, q);
    const k = b.knows(by, x.of);
    if (L.judge() && ![by, q].includes(L.judge()) && 0.6 * L.temper(by).bold - 0.5 * L.feel(by, q) > 0.25)
      L.bring(by, k, q);
    this.#ends(x, 'refused');
  }
  // Better to say it oneself. Then nobody has anything to hold over anybody.
  #confesses(x, why) {
    const { L, b } = this,
      q = x.over,
      e = b.get(x.of),
      h = e.to && (e.to[0] === 'h' ? e.to : L.home(e.to)),
      to = h && b.is(h) && b.members(h).length ? (e.to[0] === 'p' && b.is(e.to) ? e.to : L.head(h)) : null;
    if (!to || to === q || to === L.rest.you || !L.home(to)) return false;
    const own = this.#tell('cameclean', { by: q, to, why: [why, x.of], w: 2 }, q, to, x.by);
    L.hear(to, x.of, { how: 'told', from: b.knows(q, x.of) ? q : null, sure: 1 });
    const n = min(max(3, e.n ?? 5), floor(L.has(L.home(q), 'coin') * 0.5));
    if (n > 0 && L.home(q) !== L.home(to)) b.take(L.home(q), L.home(to), 'coin', n);
    L.shift(to, q, 0.25 + 0.2 * L.temper(to).kind, own, 0.1);
    if (L.feel(to, q) > -0.25) L.rest.settled[to + ' ' + L.root(x.of)] = b.day;
    this.#ends(x, 'owned');
    return true;
  }

  // ---- the truth
  // Somebody is dying, and has something on them that nobody knows. There is always somebody who sits with them.
  #beds() {
    const { L, b, r } = this;
    for (const p of L.grown()) {
      const i = b.get(p).ill;
      if (
        !i ||
        p === L.rest.you ||
        L.age(p) < 45 ||
        (r.beds ??= {})[p] ||
        b.day - b.get(i).day < 4 ||
        this.c(' bed') > 0.2
      )
        continue;
      const e = b.w.events.findLast(
        e =>
          e.by === p &&
          e.day > 0 &&
          WRONG.includes(e.kind) &&
          !['waived', 'slighted', 'spared'].includes(e.kind) &&
          !L.rest.tried?.[L.root(e.id) + ' ' + p],
      );
      r.beds[p] = b.day;
      if (!e || L.temper(p).dutiful + 0.4 * L.temper(p).open < 0.45) continue;
      const q = L.grown()
        .filter(q => q !== p && b.place(q) === b.place(p) && q !== L.rest.you && !b.get(q).ill)
        .sort((x, y) => L.feel(p, y) - L.feel(p, x) || id(x, y))[0];
      if (!q) continue;
      const x = this.#tell('deathbed', { by: p, to: q, why: [e.id], w: 2 }, p, q);
      L.hear(q, e.id, { how: 'told', from: b.knows(p, e.id) ? p : null, sure: 1 });
      L.shift(q, p, 0.05, x);
    }
    for (const p in r.beds ?? {}) if (!b.is(p) || b.day - r.beds[p] > YEAR) delete r.beds[p];
  }
  // Somebody was found guilty of what another did. Whoever knows better may say so, however late.
  #truth() {
    const { L, b, r } = this,
      judge = L.judge(),
      l = b.w.events;
    if (!judge || b.get(judge).ill) return;
    r.wrong ??= [];
    r.seen ??= 0;
    for (; r.seen < l.length; r.seen++) {
      const v = l[r.seen];
      if (v.kind !== 'punished' || v.day < 1) continue;
      const acc = v.why.map(x => b.get(x)).find(x => x.kind === 'accused'),
        deed = acc?.why.length ? b.get(acc.why[0]) : null;
      if (deed?.by && deed.by !== v.to) r.wrong.push({ v: v.id, of: deed.id, by: acc.by });
    }
    r.wrong = r.wrong.filter(w => b.is(b.get(w.v).to) && b.day - b.get(w.v).day < 8 * YEAR);
    for (const w of r.wrong) {
      const v = b.get(w.v),
        deed = b.get(w.of),
        q = v.to,
        plot = r.l.find(x => x.of === w.of && x.to === q && x.framed);
      if (q === L.rest.you || !L.home(q)) continue;
      const who = L.grown().filter(p => {
        if (
          p === q ||
          p === deed.by ||
          p === judge ||
          p === L.rest.you ||
          (plot && p in plot.in) ||
          b.get(p).ill
        )
          return false;
        const k = b.knows(p, w.of),
          f = plot && b.knows(p, plot.framed);
        if (!(k && k.sure > 0.55 && L.believed(k).by === deed.by) && !(f && f.sure > 0.4)) return false;
        return L.feel(p, q) + 0.5 * L.temper(p).dutiful - 0.8 * max(0, L.feel(p, deed.by)) > 0.12;
      })[0];
      if (!who || this.c(' truth') > 0.25) continue;
      const e = this.#tell('clearedname', {
        by: who,
        to: q,
        who: [deed.by],
        place: L.at.town,
        why: [w.v, ...(plot ? [plot.framed] : []), w.of],
        w: 3,
      });
      for (const p of L.people()) if (L.age(p) > 8) L.hear(p, e, { sure: 0.95 });
      L.hear(q, w.of, { how: 'told', from: b.knows(who, w.of) ? who : null, sure: 0.9 });
      L.hear(judge, w.of, { how: 'told', from: b.knows(who, w.of) ? who : null, sure: 0.9 });
      const n = min(v.n ?? 0, L.has(L.at.town, 'coin'));
      if (n > 0) b.take(L.at.town, L.home(q), 'coin', n); // what they had to pay is given back
      L.shift(q, who, 0.35, e, 0.2);
      L.shift(q, w.by, -0.3, e, -0.2);
      for (const p of L.grown())
        if (p !== q && p !== judge && b.place(p) === b.place(q)) {
          if (L.feel(p, q) < 0.2) L.shift(p, q, 0.12, e);
          L.shift(p, judge, -0.04, e, -0.05);
        }
      if (L.law.on) L.law.wronged(q, judge, e);
      if (plot) {
        for (const p of [q, who]) L.hear(p, plot.framed, { sure: 0.9 });
        const k = b.knows(q, plot.framed);
        if (b.is(plot.by) && L.home(plot.by) && k) L.bring(q, k, plot.by);
      } else if (b.is(deed.by) && L.home(deed.by) && b.knows(who, w.of))
        L.bring(who, b.knows(who, w.of), deed.by);
      r.cleared.push(w.v);
      w.done = true;
    }
    r.wrong = r.wrong.filter(w => !w.done);
    if (r.cleared.length > 40) r.cleared = r.cleared.slice(-40);
  }
}
