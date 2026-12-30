// Goes with dealings.js, and lives in the game through more.js: what a family keeps of what was done to it, and hands on.
// Two families are not enemies because it says so anywhere. In one house somebody tells of a deed, at the table; whoever is young, or has married in, hears it and
// takes it up or does not; and later tells it to somebody who was not born then, a little worse than it was. The other house may tell of the same day in another
// way. So a feud is what is told in two houses, it lasts as long as anybody tells it, and a wedding or a hand held out can end it.
//   rest.houses = { seen, next, tales: [{ id, of: the event, side, against, by, day, last, big: 0..1, good, know: [who has heard it], no: [who did not take it up],
//                   grown: how much worse it has become, says: how they excuse it, or null, left: what of their own they leave out, end, why }] }
// A side is a family by its name; between two houses of one family it is the house. And here is what becomes of what the dead leave behind: who expected what.
import { now } from '../record/form.js';
import { DEEDS, YEAR } from './days.js';

const { max, min, floor, round } = Math,
  num = x => +x.slice(1),
  id = (x, y) => num(x) - num(y),
  EVENING = 6, // every how many days somebody tells of old things
  BAR = 0.72, // what weighs less in the one who tells it is not told on
  MOST = 3, // so many a family keeps; what is smaller is no longer told
  LASTS = 9 * YEAR, // nobody has told it for so long: then it is over
  // What a family does not forget, and how much of it there is to keep. Whether it does is up to them.
  GRIEF = { killed: 1, struck: 0.4, theft: 0.35, tookback: 0.35, cheated: 0.35, affair: 0.6, leftthem: 0.75, punished: 0.5, banished: 0.95, dismissed: 0.45, ousted: 0.6, defaulted: 0.35, squeezed: 0.3, lostone: 0.4, tookcow: 0.35, turnedaway: 0.35, hushed: 0.35, stood: 0.45,
    keptall: 0.7, passedover: 0.4, refusedhand: 0.35, forbadematch: 0.5, eloped: 0.6, heldover: 0.55, framed: 0.9, brokefaith: 0.55, warnedof: 0.4 }, // prettier-ignore
  GOOD = { rescued: 0.7, takenin: 0.8, tookin: 0.7, tookon: 0.6, healed: 0.3, spokeup: 0.6, stoodby: 0.4, clearedname: 0.7 }; // prettier-ignore
Object.assign(DEEDS, { sharedout: 0.25, keptall: -0.4, buried: 0.1, clearedname: 0.3 });

export class Houses {
  constructor(L) {
    this.L = L;
    this.b = L.b;
    if (this.r) this.#listens();
  }
  get r() {
    return this.L.rest?.houses;
  }
  begin({ often = 1 } = {}) {
    this.L.rest.houses = { often, next: 1, tales: [] };
    this.#listens();
  }
  #listens() {
    const { L } = this,
      die = L.die.bind(L);
    L.die = (p, what, why) => this.#leaves(p, () => die(p, what, why));
  }
  c() {
    return this.L.chance('houses');
  }
  tell(kind, o, ...hears) {
    const e = this.b.tell(kind, { place: this.b.place(o.by ?? o.to), w: 1, ...o });
    for (const p of new Set(hears.flat()))
      if (p && this.b.is(p) && this.L.home(p) && this.L.age(p) > 5) this.L.hear(p, e);
    return e;
  }

  // ---- sides
  line(p) {
    const h = this.L.home(p);
    return h && this.b.get(h).line;
  }
  // p's side against q's, or null where they are of one house.
  sides(p, q) {
    const { L } = this,
      [x, y] = [L.home(p), L.home(q)];
    if (!x || !y || x === y) return null;
    const [a, z] = [this.line(p), this.line(q)];
    return a !== z ? [a, z] : [x, y];
  }
  of(side) {
    return this.L.people().filter(p => this.L.home(p) === side || this.line(p) === side);
  }
  tales(side, against = null) {
    return this.r.tales.filter(t => t.end === null && t.side === side && (!against || t.against === against));
  }
  // How bad it is between the families of two people, 0 to 1; and whether both sides tell of it.
  between(p, q) {
    const s = this.sides(p, q);
    if (!s) return { much: 0, both: false, tale: null };
    const [a, z] = [this.tales(...s), this.tales(s[1], s[0])].map(l => l.filter(t => !t.good)),
      sum = l => l.reduce((n, t) => n + t.big, 0);
    return {
      much: min(1, 0.6 * sum(a) + 0.4 * sum(z)),
      both: a.length > 0 && z.length > 0,
      tale: a[0] ?? z[0] ?? null,
    };
  }

  // ---- a day
  step() {
    if (!this.r) return;
    const { b, L, r } = this;
    if (b.day % EVENING === 3)
      for (const h of L.rest.homes) if (b.is(h) && b.members(h).length && !L.poor.is(h)) this.#evening(h);
    if (b.day % 24 === 5) this.#keeps();
    // what nobody tells any more is let go of after a while, or a saved village would grow for ever
    if (b.day % YEAR === 7) r.tales = r.tales.filter(t => t.end === null || b.day - t.end < 4 * YEAR);
  }

  // Around the table. The eldest who has something to tell, and whoever has not heard it.
  #evening(h) {
    const { L, b, r } = this,
      here = b.members(h).filter(p => p !== L.rest.you && L.age(p) >= 7 && !b.get(p).ill),
      old = here.filter(p => L.age(p) >= 20);
    if (!old.length) return;
    if (this.c() < 0.3 * r.often) this.#keepsIt(old[floor(this.c() * old.length)]);
    if (this.c() > 0.35) return;
    const line = b.get(h).line,
      l = r.tales.filter(
        t =>
          t.end === null &&
          (t.side === line || t.side === h) &&
          here.some(p => t.know.includes(p) && !t.no.includes(p)) &&
          here.some(p => !t.know.includes(p) && this.line(p) !== t.against && !b.get(t.of).who.includes(p)),
      );
    if (!l.length) return;
    const t = l[floor(this.c() * l.length)],
      by = old
        .filter(p => t.know.includes(p) && !t.no.includes(p))
        .sort((x, y) => L.age(y) - L.age(x) || id(x, y))[0],
      to = here.filter(p => !t.know.includes(p)).sort((x, y) => L.age(x) - L.age(y) || id(x, y))[0];
    if (by && to) this.#hands(t, by, to);
  }
  // Does p make something of what they know? Only what touched their own house, that is not settled, and is done by somebody they have no love for.
  #keepsIt(p) {
    const { L, b, r } = this;
    let best = null,
      most = BAR;
    for (const k of L.known(p)) {
      const d = L.believed(k),
        good = d.kind in GOOD,
        size = GOOD[d.kind] ?? GRIEF[d.kind];
      if (!size || d.day < 1 || b.day - d.day < 8 || b.day - d.day > 2 * YEAR || k.sure < 0.5) continue;
      const foe = this.#foe(d, p);
      if (!foe || foe === p || !b.is(foe) || !L.home(foe) || L.poor.is(L.home(foe))) continue;
      const s = this.sides(p, foe),
        own =
          d.kind === 'punished' || d.kind === 'banished' || d.kind === 'dismissed'
            ? this.#same(p, d.to)
            : d.kind === 'eloped'
              ? d.more?.head === p
              : this.#same(p, L.victim(d));
      if (!s || !own || r.tales.some(t => t.of === k.of && t.side === s[0]) || this.#settled(p, foe, d))
        continue;
      const f = L.feel(p, foe),
        v = size * k.sure * (good ? 0.6 + 0.5 * L.temper(p).kind : 1.25 - 0.6 * L.temper(p).kind - 0.9 * f);
      if (v > most) [best, most] = [{ of: k.of, s, good, size, d, foe }, v];
    }
    // Whoever was in the wrong tells it too, if everybody has heard of it. In their own way.
    if (!best) return this.#excuses(p);
    const { of, s, good, size, d } = best,
      again = this.tales(...s).find(t => b.get(t.of).kind === d.kind && b.get(t.of).by === d.by && !t.says);
    if (again) {
      // the same once more by the same: one tale, and a heavier one
      Object.assign(again, { big: round(100 * min(1, again.big + 0.1)) / 100, last: b.day });
      return;
    }
    this.#adds({
      of,
      side: s[0],
      against: s[1],
      by: p,
      big: round(100 * min(1, size * (0.75 + 0.5 * L.temper(p).bold))) / 100,
      good,
    });
  }
  #adds(o) {
    const { b, r } = this,
      t = {
        id: r.next++,
        day: b.day,
        last: b.day,
        know: [o.by],
        no: [],
        grown: 0,
        says: null,
        left: null,
        end: null,
        why: null,
        ...o,
      };
    r.tales.push(t);
    const l = this.tales(t.side).sort((x, y) => y.big - x.big || y.last - x.last || y.id - x.id);
    for (const x of l.slice(MOST)) this.#ends(x);
    return t;
  }
  #same(p, q) {
    const { L } = this;
    if (!q) return false;
    return (
      q === p ||
      q === L.home(p) ||
      (q[0] === 'p' &&
        !!L.home(p) &&
        (L.home(q) === L.home(p) || L.kin.blood(p, q)?.near >= 0.5 || L.kin.wed(p) === q))
    );
  }
  // Whom one holds it against: for a sentence, whoever brought them before the judge, or the judge.
  #foe(d, p) {
    const { b, L } = this;
    if (d.kind === 'punished' || d.kind === 'banished') {
      let e = d;
      for (let i = 0; i < 4 && e; i++) {
        if (e.kind === 'accused') return e.by;
        e = e.why.length ? b.get(e.why[0]) : null;
      }
      return d.by;
    }
    if (d.kind === 'stood') return d.more.won ? d.by : null;
    if (d.kind === 'forbadematch') return this.#same(p, d.by) ? null : d.by;
    if (d.kind === 'eloped')
      return [d.by, d.to].find(x => !this.#same(p, x) || L.home(x) !== L.home(p)) ?? null;
    return d.by;
  }
  #settled(p, q, d) {
    const l = this.b.w.events;
    for (let i = l.length; i-- && l[i].day >= d.day;) {
      const e = l[i];
      if (
        ['madeup', 'forgave', 'madegood', 'buried', 'sharedout'].includes(e.kind) &&
        ((e.by === p && e.to === q) || (e.by === q && e.to === p))
      )
        return true;
    }
    return false;
  }
  #excuses(p) {
    const { L, b, r } = this;
    const k = L.known(p).findLast(k => {
      const e = b.get(k.of);
      return e.kind === 'punished' && e.day > b.day - YEAR && b.day - e.day > 8 && this.#same(p, e.to);
    });
    if (!k) return;
    const v = b.get(k.of),
      acc = v.why.map(x => b.get(x)).find(x => x.kind === 'accused'),
      deed = acc && b.get(acc.why[0]),
      who = deed && L.victim(deed),
      foe = who && (who[0] === 'h' ? (b.members(who).length ? L.head(who) : null) : who),
      s = foe && b.is(foe) && L.home(foe) && this.sides(p, foe);
    // Whoever did it only speaks of it where the others do; whoever did not, speaks of it anyway.
    if (
      !s ||
      r.tales.some(t => t.of === deed.id && t.side === s[0]) ||
      (deed.by === v.to && !this.tales(s[1], s[0]).some(t => !t.good)) ||
      this.c() > 0.5
    )
      return;
    const before = this.tales(s[0], s[1])[0],
      says =
        deed.by !== v.to
          ? 'not us'
          : before
            ? 'they began'
            : (deed.more?.because?.need ?? 0) > 0.5 ||
                (deed.why.length && b.get(deed.why[0]).kind === 'hungry')
              ? 'hunger'
              : L.temper(p).open < 0.45
                ? 'never was'
                : 'a trifle';
    this.#adds({
      of: deed.id,
      side: s[0],
      against: s[1],
      by: p,
      big: says === 'not us' ? 0.7 : 0.35,
      good: false,
      says,
    });
  }

  // From one to another. Whoever was not there themselves makes it a little more than it was, or leaves out what does not suit them.
  #hands(t, by, to) {
    const { L, b } = this,
      e = b.get(t.of);
    t.know.push(to);
    t.last = b.day;
    const own = [e.by, e.to, ...e.who].includes(by) || e.to === L.home(by);
    if (!own && this.c() < 0.4) t.grown = min(5, t.grown + 1);
    if (!t.good && t.left === null && this.c() < 0.3) {
      // something of their own came before it: that part gets lost
      const why = e.why
        .map(x => b.get(x))
        .find(x => (DEEDS[x.kind] ?? 0) < -0.1 && x.by && this.of(t.side).includes(x.by));
      if (why) t.left = why.id;
    }
    const foes = this.of(t.against).filter(q => L.age(q) >= 14 && q !== L.rest.you),
      love = max(0, ...foes.map(q => L.feel(to, q))),
      temper = L.temper(to),
      takes =
        t.good ||
        love + 0.45 * temper.open + 0.25 * temper.kind - 0.6 * max(0, L.feel(to, by)) - 0.4 * t.big < 0.3;
    if (!takes) t.no.push(to);
    const x = this.tell('handeddown', {
      by,
      to,
      why: [t.of],
      w: 1,
      more: {
        tale: t.id,
        side: t.side,
        against: t.against,
        ...(t.says && { says: t.says }),
        ...(t.grown && { grown: t.grown }),
        ...(!takes && { no: true }),
      },
    });
    if (takes) for (const q of foes.slice(0, 8)) L.shift(to, q, (t.good ? 0.2 : -0.24) * t.big, x);
    return x;
  }
  // As long as it is told it is felt; days.js lets every feeling fade that nothing feeds.
  #keeps() {
    const { L, b, r } = this;
    for (const t of r.tales) {
      if (t.end !== null) continue;
      t.know = t.know.filter(p => b.is(p));
      t.no = t.no.filter(p => b.is(p));
      const mine = t.know.filter(
          p => !t.no.includes(p) && L.home(p) && (this.line(p) === t.side || L.home(p) === t.side),
        ),
        foes = this.of(t.against).filter(q => L.age(q) >= 14 && q !== L.rest.you);
      if (!mine.length || !foes.length || b.day - t.last > LASTS) {
        this.#ends(t);
        continue;
      }
      const v = (t.good ? 0.03 : -0.045) * t.big;
      for (const p of mine)
        if (p !== L.rest.you)
          for (const q of foes)
            if (
              (L.kin.of(p, q)?.near ?? 0) < 0.25 &&
              (t.good ? L.feel(p, q) < 0.35 : L.feel(p, q) > -0.45 && L.feel(p, q) < 0.4)
            )
              L.shift(p, q, v, t.of);
      if (!t.good) this.#buries(t, mine, foes);
    }
  }
  // What ends it: a wedding between the two that both houses came to, a child who belongs to both, or two old people who have had enough.
  #buries(t, mine, foes) {
    const { L, b } = this,
      heads = l => l.filter(p => L.head(L.home(p)) === p).sort((x, y) => L.age(y) - L.age(x) || id(x, y));
    let why = null;
    for (const p of this.of(t.side))
      for (const c of L.kin.children(p)) {
        // their child is the grandchild of both
        const e = b.is(c) && b.get(c).born > t.day && [b.get(c).father, b.get(c).mother].filter(Boolean);
        if (
          e &&
          e.length === 2 &&
          e.some(x => b.get(x).line === t.side) &&
          e.some(x => b.get(x).line === t.against)
        )
          why = c;
      }
    const [p] = heads(mine),
      [q] = heads(foes);
    if (!p || !q) return;
    const peace = b.w.events.findLast(
        e =>
          e.day > max(t.day, b.day - 48) &&
          e.kind === 'madeup' &&
          ((e.by === p && e.to === q) || (e.by === q && e.to === p)),
      ),
      wed = b.w.events.findLast(
        e =>
          e.day > max(t.day, b.day - 48) &&
          e.kind === 'wed' &&
          !e.more?.eloped &&
          [b.get(e.by).line, b.get(e.to).line].sort().join() === [t.side, t.against].sort().join(),
      ),
      push = (peace ? 0.5 : 0) + (wed ? 0.35 : 0) + (why ? 0.12 : 0);
    if (!push || this.c() > push * (0.6 + 0.8 * L.temper(p).kind)) return;
    const e = this.tell(
      'buried',
      {
        by: p,
        to: q,
        why: [t.of, (peace ?? wed)?.id].filter(Boolean),
        w: 2,
        more: { by: peace ? 'peace' : wed ? 'wedding' : 'child', side: t.side, against: t.against },
      },
      p,
      q,
      b.members(L.home(p)),
      b.members(L.home(q)),
    );
    for (const x of this.r.tales)
      if (
        x.end === null &&
        !x.good &&
        ((x.side === t.side && x.against === t.against) || (x.side === t.against && x.against === t.side))
      )
        this.#ends(x, e);
    for (const [x, y] of [
      [p, q],
      [q, p],
    ])
      L.shift(x, y, 0.3, e, 0.1);
  }
  #ends(t, why = null) {
    t.end = this.b.day;
    t.why = why;
  }

  // ---- what the dead leave behind. One gets it, as it always was (days.js); the others had expected something, and may say so.
  #leaves(p, die) {
    const { L, b } = this,
      h = L.home(p),
      last = b.members(h).length === 1,
      led = L.head(h) === p, // then the whole house goes on to whoever stays in it
      owns = b.w.things.filter(t => t.end === null && (now(t.own) === p || (led && now(t.own) === h))),
      worth =
        (led ? L.has(h, 'coin') : 0) +
        owns.reduce(
          (n, t) =>
            n + ({ house: 40, cow: 45, ring: 20, 'gold cup': 60, 'silver candlestick': 40 }[t.kind] ?? 4),
          0,
        ),
      heir = L.heir(p),
      kids = L.kin
        .children(p)
        .filter(
          q =>
            b.is(q) &&
            q !== heir &&
            L.home(q) &&
            L.home(q) !== L.home(heir ?? q) &&
            L.age(q) >= 16 &&
            q !== L.rest.you,
        ),
      e = die();
    if (
      !heir ||
      heir === L.rest.you ||
      !b.is(heir) ||
      worth < 24 ||
      !L.kin.children(p).includes(heir) ||
      !L.home(heir)
    )
      return e;
    for (const q of kids.sort((x, y) => L.age(y) - L.age(x) || id(x, y)).slice(0, 2)) {
      const n = round(worth / (kids.length + 1)),
        t = L.temper(q),
        let_ = 0.25 + 0.5 * t.greedy + (L.age(q) > L.age(heir) ? 0.25 : 0) - 0.35 * max(0, L.feel(q, heir));
      if (n < 8 || this.c() > let_) continue;
      const asked = this.tell('expected', { by: q, to: heir, what: 'coin', n, why: [e], w: 2 }, q, heir),
        to = L.home(heir),
        t2 = L.temper(heir),
        gives = 0.6 * t2.kind + 0.4 * t2.dutiful + 0.5 * L.feel(heir, q) - 0.7 * t2.greedy > 0.3,
        can = min(n, floor(L.has(to, 'coin') * 0.4));
      if (gives && can > 3) {
        const x = this.tell(
          'sharedout',
          { by: heir, to: q, what: 'coin', n: can, why: [asked], w: 2 },
          q,
          heir,
        );
        b.take(to, L.home(q), 'coin', can);
        L.shift(q, heir, 0.1, x, 0.1);
      } else {
        const x = this.tell(
          'keptall',
          { by: heir, to: q, n, why: [asked], w: 3 },
          q,
          heir,
          b.members(L.home(q)),
          b.members(to),
        );
        L.shift(q, heir, -0.45, x, -0.2);
        L.shift(heir, q, -0.25, x);
      }
    }
    return e;
  }
}
