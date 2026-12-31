// What a place does with somebody who will not stop. The first time they are warned, then fined, then stood in front of everybody, and one day sent away
// (base/law.js says when). It goes by what is known: a complaint is brought by whoever saw, was told or was robbed, and may name the wrong one.
// Whoever is sent away lives in the wood with others like them, from what they catch. Some kin still bring bread. Some steal again, now from
// further off. After a time that depends on what they did, and on who speaks for them, they may ask to come home, and are not always let.
// Only where rest.law is set (begin): the sixty of lives/ were measured without it.
import { CRIMES, amends, fine, past, sentence, weight } from '../base/law.js';
import { now } from '../record/form.js';

// One of the keys of o, each as likely as its number is large. u: 0..1
const pick = (o, u) => {
  let n = u * Object.values(o).reduce((a, v) => a + v, 0);
  return Object.keys(o).find(k => (n -= o[k]) < 0) ?? Object.keys(o)[0];
};
const YEAR = 96,
  ENDS = [
    ['ric', 'stan', 'mund', 'red', 'helm', 'gar', 'ulf', 'wig'],
    ['wen', 'gifu', 'burh', 'ild', 'run', 'a'],
  ], // how names end, his and hers
  GRAVE = ['killed', 'struck', 'defaulted', 'bribed', 'forbidden'], // what days.js does not bring before anybody by itself
  FULL = 6, // so many share a fire
  FIRST = 2, // how many were out there before anybody looked
  SOME = 4, // while there are fewer, now and then somebody comes from further off
  WORTH = { coin: 1, grain: 0.8, bread: 1, cheese: 1.5, meat: 1.5, cow: 60, hen: 5, goat: 14, sheep: 14 },
  KIND = ['gave', 'brought', 'rescued', 'helped', 'healed', 'foundkey', 'repaid'],
  cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1),
  part = v => Math.round(v * 100) / 100;

export class Law {
  constructor(L) {
    this.L = L;
    this.b = L.b;
    this.towns = ['a town a long way from here'];
    this.site = null; // (from: [x, z], n) => [x, z] or null: where a fire of theirs could be, if the game knows better
  }
  // towns: names of other places, whose judges send people away as well.
  begin(towns) {
    if (towns?.length) this.towns = towns;
    // record: { who: [{ day, w, e }] }; out: { who: { day, from, why, need, camp, kind, asked, refused, extra } }; camps: [place]; court: the last who stood there
    const old = !!this.L.rest.law;
    this.L.rest.law ??= { record: {}, out: {}, camps: [], court: null };
    this.L.rest.wild ??= [];
    if (!old) for (let i = 0; i < FIRST; i++) this.#stranger(20 + 60 * this.#chance());
  }
  get s() {
    return this.L.rest?.law ?? null;
  }
  get on() {
    return !!this.s;
  }
  #chance() {
    return this.L.chance('law');
  }
  // Has p been sent away, and not come back? What is kept of it, or null.
  out(p) {
    return this.s?.out[p] ?? null;
  }
  // From another place: nobody here has anything against them, and nobody here can let them back.
  foreign(p) {
    return !!this.out(p)?.town;
  }
  // Everybody who lives out there for it, but whoever is playing.
  outcasts() {
    return Object.keys(this.s?.out ?? {}).filter(p => p !== this.L.rest.you && this.b.is(p) && this.L.home(p)).sort(id); // prettier-ignore
  }

  // ---- a day
  step() {
    if (!this.on) return;
    if (this.L.judge()) this.#complaints();
    for (const p of this.outcasts()) this.#lives(p);
    if (this.outcasts().length < SOME && this.#chance() < 0.022) this.#stranger();
    for (const p in this.s.out) if (p !== this.L.rest.you && !this.b.is(p)) delete this.s.out[p];
    this.s.camps = this.s.camps.filter(c => this.b.members(c).length || this.b.day - this.b.get(c).since < 2);
  }
  // Blows, deaths and debts that nobody means to pay: days.js leaves those between the two of them.
  #complaints() {
    const { L, b } = this,
      judge = L.judge(),
      l = b.w.events;
    for (let i = l.length; i-- && l[i].day > b.day - 30;) {
      const e = l[i];
      if (!GRAVE.includes(e.kind) || e.day === b.day || !e.by || !b.is(e.by) || L.rest.tried?.[e.id + ' ' + e.by]) continue; // prettier-ignore
      const dead = e.kind === 'killed',
        who = L.grown()
          .filter(p => p !== e.by && p !== judge && !L.apart(p) && !b.get(p).ill)
          .map(p => ({ p, k: b.knows(p, e.id) }))
          .filter(({ p, k }) => k && k.sure > 0.5 && L.believed(k).by === e.by && !L.silent(p, k, judge))
          .map(({ p, k }) => ({
            p,
            k,
            v:
              (e.to === p ? 0.55 : 0.6 * L.hurt(p, e) + (dead ? 0.5 : -0.1)) +
              0.3 * L.temper(p).dutiful +
              1.2 * (L.grave(e) - 0.6) -
              0.7 * Math.max(0, L.feel(p, e.by)),
          })) // prettier-ignore
          .sort((x, y) => y.v - x.v || id(x.p, y.p))[0];
      if (who && who.v > 0.45 && (dead || this.#chance() < 0.5)) L.bring(who.p, who.k, e.by);
    }
  }
  // For others: somebody went on with what was forbidden, or came back although they were sent away. Whoever leads saw to it themselves, or was told.
  offence(p, kind, why = null, by = null) {
    const { L, b } = this;
    if (!this.on || !(kind in CRIMES)) return null;
    const e = b.tell(kind, { by: p, to: null, place: L.at.town, why: [why].filter(Boolean), w: 2 });
    if (p !== L.rest.you) L.hear(p, e);
    for (const q of [L.judge(), by]) if (q && q !== p) L.hear(q, e, { sure: 0.95 });
    return e;
  }

  // Whoever is playing has been seen where they were told not to be. Once a day is enough to be counted against them.
  comesBack(by) {
    const { you } = this.L.rest,
      o = this.out(you);
    if (!o || o.seen === this.b.day) return null;
    o.seen = this.b.day;
    o.need = Math.min(200, o.need + 3);
    return this.offence(you, 'unbidden', o.why, by);
  }

  // ---- the verdict. Asked by days.js once somebody has been found guilty of `deed`; what comes back is only an opinion until passes().
  finds(to, deed, judge, lean = 0) {
    const { L, b, s } = this,
      worth = deed.more?.worth ?? (WORTH[deed.what] ?? 1) * (deed.n ?? 0),
      w = weight(deed.kind, worth),
      t = L.temper(judge),
      // whatever else whoever judges has heard of them since the last time
      since = s.record[to]?.at(-1)?.day ?? -Infinity,
      more = L.known(judge).filter(k => k.of !== deed.id && k.sure > 0.35 && L.believed(k).by === to && b.get(k.of).day >= since && !L.rest.tried?.[k.of + ' ' + to] && L.root(k.of) !== L.root(deed.id)).reduce((a, k) => a + (CRIMES[b.get(k.of).kind] ?? 0), 0), // prettier-ignore
      o = sentence({ w, before: past(s.record[to], b.day), more, hard: cap(0.5 + 0.5 * t.dutiful - 0.5 * t.kind, 0, 1), lean }); // prettier-ignore
    if (o.kind === 'banished') {
      o.spared = this.#spared(to);
      if (o.spared) o.kind = 'shamed';
    }
    return { ...o, w, fine: this.out(to) && to !== L.rest.you ? 0 : fine(o.kind, worth, deed.kind) };
  }
  // Nobody is sent away from children who have nobody else, and no place sends away everybody it has.
  #spared(p) {
    const { L, b } = this;
    if (p === L.rest.you || this.out(p)) return null;
    if (now(L.b.get(L.at.seat).held) === p) return 'leader';
    const small = L.kin.children(p).filter(q => b.is(q) && L.age(q) < 14);
    if (small.length && !b.members(L.home(p)).some(q => q !== p && L.age(q) >= 18)) return 'children';
    return this.outcasts().filter(q => !this.foreign(q)).length >= 0.2 * L.grown().length ? 'enough' : null;
  }
  passes(to, o, v, deed) {
    const { L, b, s } = this,
      judge = b.get(v).by;
    (s.record[to] ??= []).push({ day: b.day, w: o.w, e: v });
    s.record[to] = s.record[to].filter(r => b.day - r.day < 2 * YEAR).slice(-12);
    s.court = { day: b.day, to, judge, e: v, kind: o.kind };
    // Somebody else was sent away for this very thing.
    if (deed.by === to)
      for (const p in s.out)
        if (p !== to && s.out[p].root === L.root(deed.id)) this.#pardons(p, judge, 'wronged', [v]);
    if (this.out(to)) {
      if (o.kind === 'banished' || o.kind === 'shamed')
        this.out(to).need = Math.min(200, this.out(to).need + 24);
      return;
    }
    if (o.kind === 'shamed')
      for (const p of L.grown()) if (p !== to && b.place(p) === (b.place(to) ?? L.at.town)) L.shift(p, to, -0.06 * (1 - L.temper(p).kind), v, -0.12); // prettier-ignore
    if (o.kind === 'banished') this.#sends(to, o, v, deed);
  }

  // ---- out
  #sends(to, o, v, deed) {
    const { L, b, s } = this,
      judge = b.get(v).by,
      mine = to === L.rest.you,
      from = mine ? L.at.town : b.place(to),
      e = b.tell('banished', { by: judge, to, place: from, n: o.need, why: [v], w: 3, more: { for: deed.kind, sum: o.sum } }); // prettier-ignore
    s.out[to] = { day: b.day, from, why: e, need: o.need, root: L.root(deed.id), camp: null, asked: b.day, refused: 0 }; // prettier-ignore
    s.court.e = e;
    for (const p of L.people()) {
      if (L.age(p) < 7) continue;
      L.hear(p, e, { sure: 1 });
      const f = p !== to && L.feel(p, to);
      if (f > 0.35) L.shift(p, judge, -0.35 * f, e);
    }
    if (mine) return;
    L.shift(to, judge, -0.3, e, -0.2);
    const was = L.home(to),
      post = L.job(to),
      wed = now(b.get(to).wed),
      small = q => L.kin.children(q).some(c => b.is(c) && L.age(c) < 14);
    if (post) b.pass(post.id, 'held', null, e);
    b.get(to).wants = [];
    // To the empty hut, for whoever is of that kind (healer.js). The others to a fire with whoever is there already.
    if (!wed && !small(to) && L.temper(to).kind > 0.45 && L.healer.becomes(to, 'banished', e)) return void (s.out[to].camp = b.place(to)); // prettier-ignore
    const go = [to];
    if (wed && b.is(wed) && L.home(wed) === was && !small(wed) && !L.job(wed) && L.feel(wed, to) > 0.45) go.push(wed); // prettier-ignore
    const camp = this.#fire(from, to, e),
      left = was ? b.members(was).filter(p => !go.includes(p)) : [];
    // Whoever has no roof at that hour (sent away, or not at home: slots.js, missing.js) has nothing to carry and no house to leave.
    if (left.length || !was) {
      const h = b.household({ line: b.get(to).line, folk: b.get(to).folk, from: was, trade: 'outcast' }, camp, e, 'banished'), // prettier-ignore
        n = left.length + go.length;
      L.rest.homes.push(h);
      // what one can carry
      for (const what of was ? ['coin', 'grain', 'bread', 'cheese', 'meat'] : []) {
        const k = Math.min(12, Math.floor((L.has(was, what) * go.length) / n));
        if (k > 0) b.take(was, h, what, k);
      }
      for (const p of go) b.settle(p, h, e, 'banished');
      if (was) L.emptied(was, h, e);
    } else {
      b.move(was, camp, e, 'banished');
      b.get(was).trade = 'outcast';
      L.unhouse(was, e);
    }
    s.out[to].camp = camp;
    for (const q of b.members(camp).flatMap(h => b.members(h))) if (!go.includes(q)) L.hear(q, e);
  }
  // A name as people have them here, that nobody alive has: the beginning of one and the end of another.
  #name(sex) {
    const { b } = this,
      ends = ENDS[sex],
      like = b.w.people.filter(p => p.sex === sex && p.name).map(p => p.name),
      used = new Set(b.w.people.filter(p => b.is(p.id)).map(p => p.name)),
      stems = [...new Set(like.map(n => n.slice(0, -(ends.find(x => n.endsWith(x)) ?? '').length || undefined)))].filter(x => x.length > 1), // prettier-ignore
      free = stems.flatMap(a => ends.map(z => a + z)).filter(n => !used.has(n));
    return free[Math.floor(this.#chance() * free.length)] ?? like[0];
  }
  // Judged somewhere else, by the same law, until it was too much there. What they did follows from what they are like, as here.
  #stranger(ago = 3 + 30 * this.#chance()) {
    const { L, b, s } = this,
      any = l => l[Math.floor(this.#chance() * l.length)],
      sex = this.#chance() < 0.6 ? 0 : 1,
      name = this.#name(sex),
      temper = Object.fromEntries(['bold', 'kind', 'greedy', 'dutiful', 'open'].map(k => [k, part(0.05 + 0.9 * this.#chance())])), // prettier-ignore
      { bold, greedy, dutiful } = temper,
      poor = this.#chance(),
      wronged = this.#chance() < 0.2 * (0.5 + dutiful), // here as there, a witness may take one person for another
      what = { theft: 0.3 + 0.6 * poor + 0.5 * greedy, struck: 0.9 * bold, defaulted: 0.5 * poor + 0.2, forbidden: 0.45 * temper.open }, // prettier-ignore
      kind = pick(what, this.#chance()),
      hard = this.#chance();
    let sum = 0,
      times = 0;
    while (times < 9) {
      times++;
      const o = sentence({ w: weight(kind, 10), before: sum, hard });
      if (o.kind === 'banished') break;
      sum += 0.85 * weight(kind, 10);
    }
    const e = b.tell('sentoff', { day: Math.round(b.day - ago), w: 3, n: times, more: { town: any(this.towns), for: kind, poor: poor > 0.55, wronged, left: any(['a wife', 'a child', 'a mother', 'a house', 'nobody', 'nobody']) } }), // prettier-ignore
      { folk } = b.get(L.at.town),
      p = b.person({ name, sex, folk, born: Math.round(b.day - (20 + 38 * this.#chance()) * YEAR), temper }), // prettier-ignore
      camp = this.#fire(L.at.town, p, null),
      h = b.household({ trade: 'outcast', folk }, camp, e, 'banished');
    if (b.get(e).more.left === 'a wife' && sex) b.get(e).more.left = 'a husband';
    b.settle(p, h, e, 'banished');
    L.rest.homes.push(h);
    L.brings(h, 'bread', 5);
    s.out[p] = { day: b.get(e).day, from: null, town: b.get(e).more.town, why: e, need: 0, root: null, camp, asked: b.day, refused: 0 }; // prettier-ignore
    for (const q of b.members(camp).flatMap(x => b.members(x))) L.hear(q, e, { how: q === p ? 'saw' : 'told' }); // prettier-ignore
    return p;
  }
  // They have something better to do than to sit here: for a game in which others take them in.
  goes(p) {
    if (this.outcasts().includes(p)) this.#goesOn(p);
  }
  // They go on to another wood, where nobody knows them yet.
  #goesOn(p) {
    const { L, b, s } = this,
      e = b.tell('wandered', { by: p, place: b.place(p), why: [s.out[p].why], w: 1 }),
      h = L.home(p);
    for (const q of b.members(b.place(p)).flatMap(x => b.members(x))) L.hear(q, e);
    if (L.has(h, 'coin')) L.leaves(h, 'coin', L.has(h, 'coin'));
    for (const k of ['milk', 'eggs', 'bread', 'meat', 'cheese', 'flour', 'grain']) if (L.has(h, k)) L.leaves(h, k, L.has(h, k)); // prettier-ignore
    b.settle(p, null, e, 'left');
    L.emptied(h, null, e);
    delete s.out[p];
  }
  // A fire with room at it, or a new one. Nobody sits down beside somebody they cannot bear.
  #fire(from, p, e) {
    const { L, b, s } = this,
      there = c => b.members(c).flatMap(h => b.members(h)),
      l = s.camps.filter(c => there(c).length && there(c).length < FULL && !there(c).some(q => L.feel(p, q) < -0.45)); // prettier-ignore
    if (l.length) return l.sort((x, y) => there(y).length - there(x).length || id(x, y))[0];
    const n = b.w.next.places ?? 0,
      at = this.site?.(b.get(from).at, n) ?? this.#place(b.get(from).at),
      c = b.add('places', { name: 'a fire in the wood', kind: 'outcasts', at, by: p, from, why: e, since: b.day }).id; // prettier-ignore
    L.rest.wild.push(c);
    s.camps.push(c);
    return c;
  }
  #place([x, z]) {
    const u = this.#chance(),
      r = 420 + 380 * this.#chance(),
      side = Math.floor(this.#chance() * 4);
    return [[u, 1], [1, -u], [-u, -1], [-1, u]][side].map((v, i) => Math.round((i ? z : x) + v * r)); // prettier-ignore
  }

  #lives(p) {
    const { L, b, s } = this,
      o = s.out[p],
      h = L.home(p),
      home = b.place(h);
    if (!this.#wild(home)) return delete s.out[p]; // has come home some other way
    // the evenings are long, and there is nobody else
    for (const x of b.members(home)) for (const q of b.members(x)) if (q !== p && b.day % 6 === 0) L.shift(q, p, 0.03, null, 0.02); // prettier-ignore
    if (b.get(p).ill || (o.town && L.healer.id === p)) return; // whoever heals has found something to stay for
    const short = L.lasts(h) < 1.2,
      near = L.grown().filter(q => !L.apart(q)),
      dear = near.filter(q => L.feel(q, p) > 0.35 && L.lasts(L.home(q)) > 5).sort((x, y) => L.feel(y, p) - L.feel(x, p) || id(x, y))[0]; // prettier-ignore
    if (dear && b.day - (o.fed ?? -99) > (short ? 4 : 12) && this.#chance() < 0.3) {
      const what = ['bread', 'cheese', 'grain', 'meat'].find(k => L.has(L.home(dear), k) >= 6);
      if (what) {
        o.fed = b.day;
        b.take(L.home(dear), h, what, 3);
        const e = b.tell('broughtout', { by: dear, to: p, what, n: 3, place: home, why: [o.why], w: 1 });
        for (const q of [p, dear]) L.hear(q, e);
        L.trips.push({ who: dear, to: h });
      }
    } else if (short && this.#chance() < 0.12 + 0.4 * (1 - L.temper(p).dutiful)) this.#raids(p, h, o);
    if (o.town) {
      if (b.day - b.get(b.get(p).homes[0].why).day > 60 && b.members(h).length === 1 && this.#chance() < 0.0014 * (1 + this.outcasts().length)) this.#goesOn(p); // prettier-ignore
      return;
    }
    if (b.day - o.asked < 10 || this.stands(p).sum < o.need || o.refused > 2) return;
    o.asked = b.day;
    if (L.judge() && !b.get(L.judge()).ill) this.asks(p);
  }
  // Which places count as out there.
  #wild(place) {
    return !!this.L.rest.wild?.includes(place);
  }
  // At night, to where they know every door.
  #raids(p, h, o) {
    const { L, b } = this,
      l = L.rest.homes.filter(x => b.is(x) && b.members(x).length && b.place(x) === (o.from ?? L.at.village) && L.lasts(x) > 6).sort((x, y) => L.feel(p, L.head(x)) - L.feel(p, L.head(y)) || id(x, y)), // prettier-ignore
      from = l[0],
      what = from && ['bread', 'cheese', 'grain', 'meat', 'flour'].find(k => L.has(from, k) >= 6);
    if (what) L.takes(p, from, { what, n: 4 + Math.round(2 * L.mouths(h)), why: o.why, w: 2, seen: 0.3, more: { because: { need: part(cap(1 - L.lasts(h) / 3, 0, 1)), tie: L.feel(p, L.head(from)), duty: L.temper(p).dutiful }, banished: true } }); // prettier-ignore
  }

  // ---- the way back
  // How it stands with somebody who was sent away: { sum, need, days, paid, kindness, word: [who], wronged }.
  stands(p) {
    const { L, b } = this,
      o = this.out(p);
    if (!o || o.town) return null;
    const since = o.day,
      days = b.day - since,
      ev = b.w.events,
      lost = b.get(o.root).to,
      good = [];
    for (let i = ev.length; i-- && ev[i].day >= since;) if (ev[i].by === p && KIND.includes(ev[i].kind)) good.push(ev[i]); // prettier-ignore
    const owes = x => x && now(x) && (now(x) === p || now(x) === L.home(p)),
      fined = b.w.debts.filter(d => d.why === b.get(o.why).why[0] && owes(d.owes.length ? d.owes : null)),
      paid = !fined.some(d => d.end === null) && days > 0,
      ofThem = q => q && lost && (q === lost || L.home(q) === lost || (lost[0] === 'p' && L.home(q) === L.home(lost))), // prettier-ignore
      word = L.grown().filter(q => q !== p && !L.apart(q) && L.feel(q, p) > 0.35).sort((x, y) => L.feel(y, p) - L.feel(x, p) || id(x, y)), // prettier-ignore
      got = { days, paid, kindness: good.length, word: word.length, wronged: good.some(e => ofThem(e.to)) };
    return { ...got, word, sum: amends(got) - (o.extra ?? 0), need: o.need };
  }
  // They stand at the edge and ask. Whoever judges weighs what has been made good, who speaks for them, and what they feel themselves.
  // Gives the event: 'pardoned' or 'refusedhome'; null if there is nobody to ask.
  asks(p) {
    const { L, b } = this,
      o = this.out(p),
      judge = L.judge(),
      at = o && this.stands(p);
    if (!o || o.town || !judge) return null;
    o.asked = b.day;
    const t = L.temper(judge),
      here = L.grown().filter(q => q !== p && !L.apart(q)),
      all = here.reduce((a, q) => a + L.feel(q, p), 0) / Math.max(1, here.length),
      v = 0.35 + 0.6 * (at.sum / at.need - 1) + 0.35 * t.kind + 0.5 * L.feel(judge, p) + 1.2 * all + 0.1 * Math.min(3, at.word.length), // prettier-ignore
      because = { made: part(at.sum / at.need), tie: L.feel(judge, p), others: part(all) };
    if (at.sum >= at.need && v > 0.35) return this.#pardons(p, judge, 'served', [o.why], because);
    o.refused++;
    const e = b.tell('refusedhome', { by: judge, to: p, place: o.from, who: at.word.slice(0, 3), why: [o.why], w: 2, more: { because } }); // prettier-ignore
    for (const q of [judge, ...at.word.slice(0, 3), ...(p === L.rest.you ? [] : [p])]) L.hear(q, e);
    if (p !== L.rest.you) L.shift(p, judge, -0.15, e);
    return e;
  }
  // Somebody else did it, after all (plots.js). If they were sent away for it they may come home; otherwise it is struck out.
  wronged(p, judge, why) {
    if (this.out(p) && !this.out(p).town) return this.#pardons(p, judge, 'wronged', [why]);
    this.s.record[p]?.pop();
    return null;
  }
  #pardons(p, by, how, why, because) {
    const { L, b, s } = this,
      o = s.out[p],
      e = b.tell('pardoned', { by, to: p, place: o.from, why: [...why, o.why].filter((x, i, l) => l.indexOf(x) === i), w: 3, more: { how, because } }); // prettier-ignore
    delete s.out[p];
    // Whoever never did it has nothing against them any more. The others are watched.
    if (how === 'wronged') delete s.record[p];
    else for (const r of s.record[p] ?? []) r.w = part(r.w * 0.5);
    for (const q of L.people()) if (L.age(q) > 7) L.hear(q, e, { sure: 1 });
    if (p === L.rest.you || !L.home(p)) return e;
    if (how === 'wronged') for (const q of L.grown()) if (q !== p && L.feel(q, p) < 0) L.shift(q, p, 0.2 * L.temper(q).kind, e); // prettier-ignore
    if (L.healer.id === p) return e; // has something to do out there
    const h = L.home(p),
      wed = now(b.get(p).wed),
      back = wed && b.is(wed) && L.home(wed) !== h && !L.apart(wed) ? L.home(wed) : null;
    if (back) {
      for (const what of Object.keys(b.get(h).holds)) if (b.members(h).length === 1) b.take(h, back, what, L.has(h, what)); // prettier-ignore
      b.settle(p, back, e, 'pardoned');
      L.emptied(h, back, e);
    } else {
      b.move(h, o.from, e, 'pardoned');
      b.get(h).trade = 'woodcutter';
      L.house(h, e);
    }
    return e;
  }

  // ---- for whoever is playing
  // What they are to answer for, or null: { e, of, by, to, day }.
  get charge() {
    const { you } = this.L.rest;
    return (you && this.L.rest.cases.find(x => x.to === you)) || null;
  }
  // What they have been found guilty of here that still counts: a number as base/law.js reckons.
  get counts() {
    return past(this.s?.record[this.L.rest.you], this.b.day);
  }
}
