// The power of those who command nobody. Whoever has a post has guards, coin, bread or the law, which is counted in court.js. Everybody else in the great houses has
// what is left: who loves them, whom they visit, and whom they are married to. Two things come of that, by the same rules for everybody:
//   love    somebody who feeds the poor is loved for it, by the whole city, and more the worse things are. It costs their house real coin. Whoever is loved is hard to
//           move against, has a say when a ruler is chosen, and is missed.
//   a plea  somebody wants something done (bread for the poor, lighter taxes, an end to a war, another ruler) and says so to those they see. Whoever is won over says it
//           at home and to their own friends, until those who have the posts hear it from every side. Then whoever rules gives way, or does not. Who won over whom
//           is kept, so that it can be told afterwards at whose table it began.
// Mostly it is women who do this, because most cities rather give a post to a man (`open`); a husband whose wife has the post does just the same.
//
// One Softly for each Court, plain data in c.soft:
//   open    0..1, whether a woman is given a post like anybody else. A custom of the place, which moves with how those women do who get one
//   plea    { by, what, since, won: { person: by whom }, no: [person], pressed: 0..1, why } or null      rest  the day before which nobody begins another
//   dole    { by, name, since, n }: bread the city gives its poor each day, out of its own granary         eased { by, name, until }: lighter taxes
// c.riot { since, over, name, heat: 0..1, e, asked } while there is one
// On a person of the court: dear 0..1, what the city thinks of them, which dear.js keeps; sees { person: 0..1 }, whom they visit, which is a habit and not a feeling;
//   alms { since, n } while they feed the poor.
// Chance comes from the stream 'softly'.
import { YEAR } from './world.js';
import { sexOf } from './clothes.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  tidy = v => Math.round(v * 1000) / 1000,
  most = (l, f) => l.reduce((a, b) => (a === null || f(b) > f(a) ? b : a), null),
  GROWN = 16,
  LONG = 45, // days until somebody stops asking
  POSTED = { guard: 0.3, coin: 0.2, grain: 0.17, ear: 0.18, judge: 0.08, roads: 0.05 }; // whose word counts for how much with whoever rules: the door hears most

export class Softly {
  constructor(court) {
    this.court = court;
  }
  get s() {
    const { c } = this.court;
    return (c.soft ??= { open: tidy(0.05 + 0.5 * this.r()), plea: null, rest: 0, dole: null, eased: null, refused: null }); // prettier-ignore
  }
  r() {
    return this.court.trade.r('softly');
  }
  get day() {
    return this.court.trade.day;
  }
  #note(kind, o) {
    const { court } = this;
    return court.trade.note(kind, court.trade.node[court.seat], { to: court.side, ...court.names(o), ...o });
  }

  // How many go without, 0..1: those before the gates, and everybody when bread is dear.
  get poor() {
    const { N } = this.court;
    return clamp(0.12 + N.hunger + (N.edge?.folk ?? 0) / 350 + (N.stock.food < 60 ? 0.15 : 0));
  }

  // ---------------------------------------------------------------- who hears whom
  // Whom one would find giving out bread: whoever the city's own is owed to, or else whoever has done it longest. And whoever is married to the ruler. Those with a post are seen at that.
  get giver() {
    const { court } = this,
      ok = p => p && !court.post(p) && p !== court.ruler && p !== court.regent && !p.you,
      G = court.who(this.s.dole?.by);
    if (ok(G)) return G;
    return court.folk.filter(p => p.alms && ok(p)).sort((a, b) => a.alms.since - b.alms.since)[0] ?? null;
  }
  get mate() {
    const { court } = this,
      p = court.who(court.ruler?.mate);
    return p && !court.post(p) && p !== court.regent && p !== this.giver ? p : null;
  }
  // What the city gives away of its bread each day, on top of what is eaten (trade.js takes both at once).
  get given() {
    return this.s.dole?.n ?? 0;
  }
  // How near two of them are who live or grew up together, 0..1.
  near(a, b) {
    const like =
      1 - (Math.abs(a.just - b.just) + Math.abs(a.bold - b.bold) + Math.abs(a.greed - b.greed)) / 3;
    if (a.mate === b.id) return clamp(1.35 * like - 0.25, 0.1, 0.95);
    if (a.of.includes(b.id) || b.of.includes(a.id)) return 0.35 + 0.35 * like;
    return a.house === b.house ? 0.3 * like : 0;
  }
  link(a, b) {
    const { mind, trade } = this.court,
      f = trade.lives.feels(mind.call(this.court, b), mind.call(this.court, a));
    return clamp(Math.max(this.near(a, b), a.sees?.[b.id] ?? 0) + 0.4 * f);
  }
  // How well what a wants gets to b, through whoever they know: 0..1, by the best way there is, three doors at most.
  word(a, b) {
    if (!a || !b || a === b) return 0;
    let at = new Map([[a, 1]]),
      best = 0;
    for (let i = 0; i < 3; i++) {
      const next = new Map();
      for (const [p, v] of at)
        for (const q of this.court.folk) {
          if (q === a || q === p || this.court.age(q) < GROWN) continue;
          const w = v * this.link(p, q) * (i ? 0.85 : 1);
          if (w < 0.08) continue;
          if (q === b) best = Math.max(best, w);
          else if (w > (next.get(q) ?? 0)) next.set(q, w);
        }
      at = next;
    }
    return best;
  }
  // What it does for somebody that their husband, their wife and their parents speak for them to whoever decides.
  spoken(p, to) {
    if (!p || !to || p === to) return 0;
    const l = [this.court.who(p.mate), ...p.of.map(i => this.court.who(i))].filter(q => q && q !== to);
    return l.reduce((v, q) => Math.max(v, this.word(q, to)), 0);
  }

  // ---------------------------------------------------------------- once a day
  dawn() {
    const { court, s } = this;
    this.#visits();
    this.#alms();
    this.#dole();
    this.#custom();
    if (s.eased && this.day > s.eased.until) s.eased = null;
    this.#pleas(court.lord);
    this.#riots(court.lord);
  }
  // Those who have the time for it go and see each other. Somebody goes where they have been before, to people like them, and to houses theirs is on good terms with;
  // and houses whose people sit together get on better.
  #visits() {
    const { court } = this;
    for (const p of court.folk) {
      if (p.sees)
        for (const k in p.sees)
          if (!court.who(k) || (p.sees[k] = tidy(p.sees[k] * 0.988)) < 0.03) delete p.sees[k];
      if (court.age(p) < GROWN || p.you || this.r() > (court.post(p) ? 0.03 : 0.16)) continue;
      const l = court.folk.filter(q => q.house !== p.house && !q.you && court.age(q) >= GROWN),
        q = most(l, q => (p.sees?.[q.id] ?? 0) + 0.5 * court.tie(p.house, q.house) + (sexOf(p) === sexOf(q) ? 0.35 : 0) + (court.post(q) ? 0 : 0.2) - Math.abs(court.age(p) - court.age(q)) / 60 + 0.8 * this.r()); // prettier-ignore
      if (!q || court.tie(p.house, q.house) < -0.5) continue;
      for (const [a, b] of [
        [p, q],
        [q, p],
      ])
        (a.sees ??= {})[b.id] = tidy(clamp((a.sees[b.id] ?? 0) + 0.07 * (1 - (a.sees[b.id] ?? 0)), 0, 0.8));
      if (court.tie(p.house, q.house) < 0.35) court.binds(p.house, q.house, 0.006);
    }
  }
  // Bread at the door, twice a week. Some do it because somebody is hungry, and some because it is seen; nobody at the door asks which.
  #alms() {
    const { court } = this,
      { poor } = this,
      R = court.ruler;
    for (const p of court.folk) {
      const h = court.house(p);
      if (p.alms) {
        const n = 0.13 * p.alms.n;
        if (h.coin < 4 || (h.coin < 12 && p.greed > p.just)) {
          delete p.alms;
          court.dear.moved(p, -0.06);
          continue;
        }
        court.trade.purses.gives(court.seat, h, -n);
        court.dear.fed(p, 0.007 * p.alms.n * (0.35 + poor) * (0.7 + 0.6 * p.skill), { quiet: true });
        h.trust = tidy(clamp(h.trust + 0.0006 * p.alms.n));
      } else if (!court.post(p) && p !== R && !p.you && court.age(p) >= 14 && h.coin > 26) {
        const show = 0.35 * p.skill * p.bold,
          want = p.just - 0.55 * p.greed + show + 0.6 * poor + (R?.mate === p.id ? 0.25 : 0) - 0.55;
        if (this.r() > 0.02 * want) continue;
        p.alms = { since: tidy(this.day), n: tidy(clamp(h.coin / 80, 0.25, 1)) };
        this.#note('feeds the poor', { by: p.name, name: p.name, of: h.name, w: 1 });
      }
    }
  }
  // A woman who is good at it makes it easier for the next one, and one who steals makes it harder than ten men who do.
  #custom() {
    const { court, s } = this;
    if (this.r() > 1 / 24) return;
    const l = [court.ruler, ...Object.keys(POSTED).map(k => court.holder(k))].filter(p => p && sexOf(p) === 1); // prettier-ignore
    for (const p of l) s.open = tidy(clamp(s.open + 0.01 * (p.skill - 0.45 - (p.took > 14 ? 0.8 : 0)), 0.05, 0.95)); // prettier-ignore
  }
  // What it takes from somebody who might have a post that they are a woman.
  bars(p) {
    return sexOf(p) === 1 ? 1.1 * (1 - this.s.open) : 0;
  }

  // ---------------------------------------------------------------- bread from the city
  #dole() {
    const { court, s } = this,
      D = s.dole,
      L = court.lord,
      K = court.N.stock;
    if (!D || !L) return;
    if (K.food < 14) return this.stops('empty');
    D.n = tidy(0.5 + 3 * this.poor);
    court.c.trust = tidy(clamp(court.c.trust + 0.0015));
    const G = court.who(D.by);
    // whoever asked for it still has to be there to ask again
    if (!L.you && L.greed > 0.5 && this.r() < 0.05 * (L.greed - 0.35 * L.just) * (G ? 1 - this.word(G, L) : 1)) this.stops('order'); // prettier-ignore
  }
  gives(by, name) {
    const { s, court } = this;
    s.dole = { by, name, since: tidy(this.day), n: 1 };
    s.refused = null;
    court.c.trust = tidy(clamp(court.c.trust + 0.05));
  }
  // It is over. Those who stood there every morning stand there the next morning too.
  stops(why = 'order') {
    const { s, court } = this,
      D = s.dole,
      long = clamp((this.day - D.since) / 60);
    s.dole = null;
    const G = court.who(D.by),
      e = this.#note('no more bread', { by: court.lord?.you ? 'you' : court.lord?.name, name: D.name, why: [], empty: why === 'empty' ? 1 : undefined, w: 2 }); // prettier-ignore
    // whoever rules gave it by themselves; of whoever is dead they think better than of anybody
    const love =
      D.name === 'you'
        ? 0.4
        : G
          ? court.dear.of(G)
          : (court.dear.s.rites.findLast(R => R.name === D.name)?.dear ?? 0.4) + 0.15;
    if (why === 'order' || this.poor > 0.4)
      this.unrest({ over: 'bread', name: D.name, heat: long * (0.12 + 0.5 * this.poor + 0.45 * love), why: e?.id }); // prettier-ignore
  }

  // ---------------------------------------------------------------- pleas
  // What somebody would like, and how much: { what, v }, the most of it first, or null.
  wants(p) {
    const { court, s } = this,
      { S, c } = court,
      L = court.lord,
      tax = court.will('coin')?.greed ?? 0.4,
      m = court.house(p).mood,
      young = court.folk.some(q => q.of.includes(p.id) && court.age(q) >= 15 && court.age(q) < 40);
    const l = [
      {
        what: 'bread',
        v: s.dole ? 0 : 0.35 * p.just + this.poor - 0.25 * p.greed - 0.25 + (p.alms ? 0.2 : 0),
      },
      { what: 'taxes', v: s.eased ? 0 : (tax - 0.5) * (0.9 + p.just) + 0.7 * (0.45 - c.trust) },
      { what: 'peace', v: court.trade.s.war?.of.includes(court.side) ? 0.7 * S.weary + (young ? 0.25 : 0) - 0.35 * p.bold - 0.1 : 0 }, // prettier-ignore
      { what: 'another', v: L.you || court.house(p) === court.house(L) ? 0 : -0.9 * m + 0.5 * (0.35 - c.trust) + 0.3 * p.bold - 0.2 }, // prettier-ignore
    ];
    const o = most(l, o => o.v);
    return o.v > 0.12 ? o : null;
  }
  // Whether somebody comes round to it when they hear it from a friend.
  #agrees(q, what) {
    const { court } = this,
      { just, bold, greed } = q,
      coin = court.holder('coin') === q ? 0.35 * greed : 0;
    return clamp(
      {
        bread: 0.3 + 0.7 * just + 0.3 * this.poor - 0.35 * greed,
        taxes: 0.35 + 0.5 * just - coin,
        peace: 0.85 - 0.55 * bold,
        another: 0.34 - 0.9 * court.house(q).mood + 0.35 * bold - (court.kin(q, court.ruler) ? 0.6 : 0),
      }[what],
    );
  }
  #pleas(L) {
    const { court, s } = this;
    if (!L) return void (s.plea = null);
    const P = s.plea;
    if (!P) {
      if (this.day < s.rest || this.r() > 0.12) return;
      const all = court.folk
          .filter(p => p !== L && !p.you && court.age(p) >= GROWN && !court.post(p))
          .map(p => ({ p, o: this.wants(p) }))
          .filter(x => x.o),
        best = most(all, x => x.o.v * (0.5 + 0.5 * x.p.bold + 0.5 * court.dear.of(x.p)) + 0.2 * this.r());
      if (best && this.r() < 0.3 + best.o.v) this.begins(best.p, best.o.what);
      return;
    }
    const who = court.who(P.by);
    if (!who || this.day - P.since > (P.what === 'another' ? 2 * LONG : LONG)) return this.#rests(P);
    for (const id of Object.keys(P.won)) {
      const p = court.who(id);
      if (!p) continue;
      if (this.r() > 0.3 + 0.35 * p.skill) continue;
      const l = court.folk.filter(q => q !== L && !(q.id in P.won) && !P.no.includes(q.id) && court.age(q) >= GROWN && !q.you).map(q => ({ q, v: this.link(p, q) })).filter(x => x.v > 0.1), // prettier-ignore
        x = most(l, x => x.v + 0.4 * this.r());
      if (!x) continue;
      const v =
        (0.35 + 0.65 * x.v) * (0.65 + 0.35 * p.skill + 0.35 * court.dear.of(who)) * this.#agrees(x.q, P.what);
      if (this.r() < v) {
        P.won[x.q.id] = p.id;
        if (court.house(p) !== court.house(x.q)) this.#tells(p, x.q, who.name, { did: 'sat with', good: 0.45, well: 0.5, back: 1 }); // prettier-ignore
      } else {
        P.no.push(x.q.id);
        // Not everything that is said over sewing stays there
        if (P.what === 'another' && this.r() < 0.12 + 0.5 * Math.max(0, court.house(x.q).mood)) return this.#betrayed(P, x.q, p, L); // prettier-ignore
      }
    }
    P.pressed = tidy(this.pressed(P, L));
    if (P.what === 'another') return this.#another(P, L);
    if (L.you) return; // they come to the seat with it (life/king.js)
    if (P.pressed > this.stubborn(P.what, L) && this.r() < 0.5) this.yields();
  }
  begins(p, what) {
    const { s } = this,
      e = this.#note('has a word', { by: p.name, name: p.name, what, quiet: 1, w: 1 });
    s.plea = { by: p.id, what, since: tidy(this.day), won: { [p.id]: null }, no: [], pressed: 0, why: e?.id };
  }
  // Somebody from outside has put it into their head. Gives back whether they do it.
  starts(p, what) {
    const { s } = this;
    if (s.plea || this.day < s.rest || this.r() > 0.25 + this.#agrees(p, what)) return false;
    this.begins(p, what);
    return true;
  }
  // To whom they would go with it before anybody else.
  first(p) {
    const { court } = this;
    return most(court.folk.filter(q => q !== p && q !== court.lord && !q.you && court.age(q) >= GROWN), q => this.link(p, q)); // prettier-ignore
  }
  // From how many sides whoever rules hears it.
  pressed(P, L) {
    const { court } = this;
    let v = 0;
    for (const k in POSTED) {
      const p = court.holder(k);
      if (p && p.id in P.won) v += POSTED[k] * (0.6 + 0.5 * court.c.grip[k]);
    }
    const at = Object.keys(P.won).map(i => court.who(i)).filter(p => p && !court.post(p)); // prettier-ignore
    v += 0.55 * Math.max(0, ...at.map(p => this.near(p, L))) + 0.2 * Math.max(0, ...at.map(p => (this.near(p, L) ? 0 : (p.sees?.[L.id] ?? 0)))); // prettier-ignore
    return clamp(v + 0.25 * court.dear.of(court.who(P.by)));
  }
  stubborn(what, L) {
    return 0.18 + { bread: 0.5 * L.greed + 0.12 * L.bold - 0.15 * L.just, taxes: 0.5 * L.greed, peace: 0.55 * L.bold }[what]; // prettier-ignore
  }
  // From whoever rules back to where it began: [who said it to them, who said it to those, ...].
  chain(P = this.s.plea) {
    const { court } = this,
      L = court.lord,
      l = [],
      first = most(Object.keys(P.won).map(i => court.who(i)).filter(p => p && p !== L), p => (L ? this.near(p, L) * 1.5 : 0) + (POSTED[court.post(p)] ?? 0)); // prettier-ignore
    for (let p = first; p && p !== L && !l.includes(p); p = court.who(P.won[p.id])) l.push(p);
    return l;
  }
  // Whoever rules does as they were asked.
  yields() {
    const { court, s } = this,
      P = s.plea,
      L = court.lord,
      p = court.who(P.by),
      { trade, side } = court;
    if (P.what === 'peace' && !trade.sue(side)) {
      P.since -= 6; // the others would not have it, and it is asked again
      return false;
    }
    const e = this.#note('talked round', { by: L.you ? 'you' : L.name, name: p.name, what: P.what, through: this.chain(P).slice(0, -1).map(q => q.name).reverse(), why: [P.why].filter(Boolean), w: 2 }); // prettier-ignore
    if (P.what === 'bread') this.gives(p.id, p.name);
    if (P.what === 'taxes') s.eased = { by: p.id, name: p.name, until: tidy(this.day + YEAR / 2) };
    court.dear.moved(p, 0.16);
    court.dear.moved(L, 0.08);
    // They have asked together, and got it: that ties people
    for (const id in P.won) if (P.won[id] && court.who(id)) court.binds(court.who(id).house, p.house, 0.04);
    s.plea = null;
    s.rest = this.day + 24;
    return e;
  }
  // They were told no, to their face, or it came to nothing.
  denies() {
    const { court, s } = this,
      P = s.plea,
      p = court.who(P.by) ?? { name: '' },
      e = this.#note('would not hear of it', { by: court.lord?.you ? 'you' : court.lord?.name, name: p.name, what: P.what, why: [P.why].filter(Boolean), w: 2 }); // prettier-ignore
    for (const id in P.won) {
      const q = court.who(id);
      if (q) court.angers(court.house(q), id === P.by ? 0.2 : 0.07, e?.id);
    }
    if (p.id) court.dear.moved(p, 0.1);
    s.refused = { what: P.what, name: p.name, day: tidy(this.day) };
    s.plea = null;
    s.rest = this.day + 30;
  }
  #rests(P) {
    const { s, court } = this;
    // most of what is asked for in a palace is never answered
    if (court.who(P.by) && P.pressed > 0.3 && P.what !== 'another' && court.lord) return this.denies();
    s.plea = null;
    s.rest = this.day + 20;
  }
  // It is remembered by both, as everything between two people is (memory.js).
  #tells(a, b, thing, o) {
    const { court } = this;
    court.trade.lives.happened({ who: [court.mind(a)], to: court.mind(b), thing, living: 1, place: court.seat, ...o }); // prettier-ignore
  }
  #betrayed(P, q, p, L) {
    const { court, s } = this,
      who = court.who(P.by),
      e = this.#note('said too much', { by: q.name, name: who.name, of: p.name, what: L.name, why: [P.why].filter(Boolean), w: 2 }); // prettier-ignore
    s.plea = null;
    s.rest = this.day + 40;
    court.angers(court.house(who), 0.15, e?.id);
    court.binds(q.house, who.house, -0.5);
    this.#tells(q, p, who.name, { did: 'gave away', wrong: 0.7 });
    // Somebody the whole city loves is not sent away for a thing said over supper
    if (!L.you && L.bold - 0.3 * L.just > 0.25 + 0.7 * court.dear.of(who)) {
      this.#note('sent from court', { by: L.name, name: who.name, why: [e?.id].filter(Boolean), w: 2 });
      court.dies(who, 'banished');
    }
  }
  // They have talked about it long enough, in enough houses, and one of those who listened has the guard.
  #another(P, L) {
    const { court, s } = this,
      G = court.holder('guard');
    let w = 0;
    for (const id in P.won) {
      const q = court.who(id),
        k = q && court.post(q);
      if (k) w += POSTED[k];
      if (q && this.r() < 0.1) court.angers(court.house(q), 0.04);
    }
    if (!G || !(G.id in P.won) || G === L || w < 0.34 || this.r() > 0.1 * (0.4 + G.bold) * (1.3 - court.dear.of(L))) return; // prettier-ignore
    const p = court.who(P.by),
      e = this.#note('it was settled', { by: p.name, name: L.name, through: this.chain(P).map(q => q.name).reverse().slice(1), why: [P.why].filter(Boolean), w: 2 }); // prettier-ignore
    s.plea = null;
    s.rest = this.day + YEAR;
    court.falls(G, e?.id);
  }

  // ---------------------------------------------------------------- the streets
  // People have had enough. over: 'bread' | 'death' | 'murder' | ...; name: for whose sake; heat 0..1. Nothing under a tenth is more than grumbling. What
  // it looks like is for whoever draws the city, who reads c.riot.
  unrest({ over, name, heat, why }) {
    const { court } = this,
      { S, c } = court;
    heat = clamp(heat);
    if (heat < 0.1) return null;
    if (c.riot) {
      c.riot.heat = tidy(clamp(c.riot.heat + 0.7 * heat));
      return c.riot;
    }
    const e = this.#note('riot', { over, name, n: tidy(heat), by: court.lord?.name, why: why ? [why] : [], w: heat > 0.45 ? 3 : 2 }); // prettier-ignore
    c.riot = { since: tidy(this.day), over, name, heat: tidy(heat), e: e?.id };
    c.trust = tidy(clamp(c.trust - 0.12 * heat));
    S.uproar = Math.max(S.uproar, 0.7 * heat);
    return c.riot;
  }
  #riots(L) {
    const { court } = this,
      { S, c } = court,
      R = c.riot;
    if (!R) return;
    S.uproar = Math.max(S.uproar, 0.7 * R.heat);
    if (L && !L.you && this.day - R.since >= 0.5 && !R.asked) {
      // Whoever rules has three ways: give them what they want, send the guard, or wait
      R.asked = 1;
      const G = court.holder('guard'),
        M = court.who(L.mate),
        soft =
          0.6 * L.just + 0.35 * (M ? this.near(M, L) * court.dear.of(M) : 0) + 0.3 * R.heat - 0.3 * L.greed,
        hard = 0.55 * L.bold + 0.4 * (1 - L.just);
      if (soft > hard && soft > 0.35 && R.over === 'bread' && court.N.stock.food > 40) this.calms('bread');
      else if (hard > 0.5 && G && S.men > 15) this.calms('guard');
    }
    R.heat = tidy(R.heat * 0.72);
    if (R.heat < 0.06) c.riot = null;
  }
  // how: 'bread' | 'words' | 'guard'. Gives back what came of it: 'bread', 'words', 'jeered', 'dead' or 'refused'.
  calms(how) {
    const { court, s } = this,
      { S, c, N } = court,
      R = c.riot,
      L = court.lord,
      by = L?.you ? 'you' : L?.name;
    if (!R) return null;
    R.asked = 1;
    if (how === 'bread') {
      this.#note('gave them bread', { by, name: R.name, why: [R.e].filter(Boolean), w: 2 });
      if (!s.dole) this.gives(court.folk.find(p => p.name === R.name)?.id ?? null, R.name);
      R.heat = tidy(R.heat * 0.2);
      if (L) court.dear.moved(L, 0.06);
      return 'bread';
    }
    if (how === 'words') {
      // they listen to somebody they love, and to nobody else
      const ok = this.r() < 0.15 + 1.1 * (L ? court.dear.of(L) : 0) - 0.4 * R.heat;
      R.heat = tidy(R.heat * (ok ? 0.35 : 1.15));
      if (!ok) c.trust = tidy(clamp(c.trust - 0.04));
      return ok ? 'words' : 'jeered';
    }
    const G = court.holder('guard');
    if (
      G &&
      this.r() <
        0.9 * G.just +
          0.35 * (R.over === 'bread' ? this.poor : R.over === 'bonds' ? 0.9 * court.bound.share : 0.2) -
          0.45 * G.greed -
          0.25
    ) {
      // Half of the guards have a sister who is standing there
      this.#note('would not strike', {
        by: G.name,
        name: by,
        over: R.over,
        why: [R.e].filter(Boolean),
        w: 2,
      });
      court.dear.moved(G, 0.2);
      S.sour = clamp((S.sour ?? 0) + 0.12, 0, 0.6);
      court.angers(court.house(G), 0.15, R.e);
      if (R.over === 'bonds') court.bound.answered('refused');
      return 'refused';
    }
    const n = Math.max(1, Math.round(R.heat * 14 * (0.4 + this.r())));
    N.folk -= n;
    this.#note('put down', { by, name: R.name, over: R.over, n, why: [R.e].filter(Boolean), w: 3 });
    R.heat = tidy(R.heat * 0.15);
    S.fear = Math.min(1, S.fear + 0.2);
    c.trust = tidy(clamp(c.trust - 0.16));
    if (L) court.dear.moved(L, -0.2);
    if (R.over === 'bonds') court.bound.answered('dead');
    return 'dead';
  }
}
