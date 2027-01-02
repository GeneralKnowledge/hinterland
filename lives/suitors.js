// Goes with dealings.js, and lives in the game through more.js: who courts whom, who says no, who stands in the way, and who goes all the same.
// That two people take to each other was always there (days.js). Here it leaves something behind: whoever is refused knows it, whoever courts the same one is a rival,
// and the two heads of the houses are asked. They look at who it is, what is told of that family (houses.js), and what there is in the house.
//   rest.suits = { l: [{ p, q, since, n: visits, last, off: the day it was over or null, no: the event of a no from the family or null, rivals: [who] }] }
import { now } from '../record/form.js';
import { DEEDS, YEAR } from './days.js';

const { max } = Math,
  num = x => +x.slice(1),
  id = (x, y) => num(x) - num(y),
  YOUNG = 32; // from then on nobody asks anybody at home
Object.assign(DEEDS, {
  refusedhand: -0.1,
  forbadematch: -0.3,
  relented: 0.25,
  eloped: 0,
  passedover: -0.12,
  helpedflee: 0.2,
  nolonger: -0.1,
});

export class Suitors {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get r() {
    return this.L.rest?.suits;
  }
  begin() {
    this.L.rest.suits = { l: [] };
  }
  c() {
    return this.L.chance('suitors');
  }
  #tell(kind, o, ...hears) {
    return this.L.houses.tell(kind, o, ...hears);
  }
  suit(p, q) {
    return this.r.l.find(s => s.p === p && s.q === q) ?? null;
  }
  // Those who come for q at the moment.
  for(q) {
    return this.r.l.filter(s => s.q === q && s.off === null && this.b.day - s.last < 30 && s.n >= 2);
  }

  // A day on which p goes courting: true if they did.
  courts(p) {
    const { L, b, r } = this;
    if (b.day - (L.rest.asked['court ' + p] ?? -999) < 4) return false;
    const over = q => {
        const s = this.suit(p, q);
        return s?.off != null && b.day - s.off < 2 * YEAR;
      },
      q = L.grown()
        .filter(x => L.fits(p, x) && !over(x))
        .sort((x, y) => L.feel(p, y) - L.feel(p, x) || id(x, y))[0];
    if (!q || b.get(q).ill) return false;
    L.rest.asked['court ' + p] = b.day;
    const s =
      this.suit(p, q) ??
      (r.l.push({ p, q, since: b.day, n: 0, last: b.day, off: null, no: null, rivals: [] }), r.l.at(-1));
    if (s.off !== null) Object.assign(s, { off: null, n: 0, no: null, since: b.day });
    s.n++;
    s.last = b.day;
    L.visits(p, q);
    if (q === L.rest.you) return true; // whoever is played answers for themselves
    this.#rivals(s);
    const [f, g] = [L.feel(p, q), L.feel(q, p)];
    if (s.n >= 14 && g < 0.25 && f > 0.3) return this.#no(s);
    if (f < 0.5 || g < 0.45) return true;
    // Whoever has somebody they like better lets this one wait.
    const other = this.for(q)
      .filter(o => o.p !== p)
      .sort((x, y) => L.feel(q, y.p) - L.feel(q, x.p) || id(x.p, y.p))[0];
    if (other && L.feel(q, other.p) > g + 0.05) return true;
    return this.#asks(s);
  }
  #rivals(s) {
    const { L } = this;
    for (const o of this.for(s.q)) {
      if (o.p === s.p || s.n < 3 || o.n < 3 || s.rivals.includes(o.p)) continue;
      s.rivals.push(o.p);
      o.rivals.push(s.p);
      const e = this.#tell('rivals', { by: s.p, to: o.p, who: [s.q], w: 2 }, s.p, o.p, s.q);
      for (const [x, y] of [
        [s.p, o.p],
        [o.p, s.p],
      ])
        L.shift(x, y, -0.12 - 0.2 * L.temper(x).bold, e);
    }
  }
  #no(s) {
    const { L, b } = this,
      e = this.#tell('refusedhand', { by: s.q, to: s.p, n: s.n, w: 2 }, s.p, s.q);
    s.off = b.day;
    L.shift(s.p, s.q, -0.25 - 0.25 * L.feel(s.p, s.q), e);
    return true;
  }

  // Both would like to. At home they have a say, as long as somebody is young and there is somebody to ask.
  #heads({ p, q }) {
    const { L } = this;
    return [
      [p, q],
      [q, p],
    ]
      .map(([x, y]) => [L.head(L.home(x)), x, y])
      .filter(([h, x]) => h !== x && h !== L.rest.you && L.age(x) < YOUNG && L.kin.blood(x, h)?.near >= 0.35);
  }
  #against(h, x, y) {
    const { L } = this,
      f = L.houses.between(x, y),
      poor = L.has(L.home(y), 'coin') < 25 ? 0.12 + 0.25 * L.temper(h).greedy : 0;
    return {
      v: 0.75 * f.much - 0.8 * L.feel(h, y) + poor - 0.2 * L.temper(h).kind - 0.15 * max(0, L.feel(h, x)),
      tale: f.tale,
    };
  }
  #asks(s) {
    const { L, b } = this,
      { p, q } = s,
      no = this.#heads(s)
        .map(([h, x, y]) => ({ h, x, y, ...this.#against(h, x, y) }))
        .filter(o => o.v > 0.12)
        .sort((x, y) => y.v - x.v)[0];
    if (!no) {
      if (s.no)
        this.#tell(
          'relented',
          { by: b.get(s.no).by, to: b.get(s.no).to, who: b.get(s.no).who, why: [s.no], w: 2 },
          p,
          q,
          b.is(b.get(s.no).by) ? b.get(s.no).by : null,
        );
      return this.#weds(s);
    }
    s.no ??= this.suit(q, p)?.no ?? null; // whichever of the two came to ask
    if (!s.no) {
      s.no = this.#tell(
        'forbadematch',
        {
          by: no.h,
          to: no.x,
          who: [no.y],
          why: no.tale ? [no.tale.of] : [],
          w: 2,
          more: { for: no.tale ? 'the family' : L.feel(no.h, no.y) < 0 ? 'themselves' : 'the purse' },
        },
        no.h,
        p,
        q,
      );
      for (const z of [p, q]) L.shift(z, no.h, z === no.x ? -0.2 : -0.3, s.no);
      return true;
    }
    if (b.day - b.get(s.no).day < 16) return true;
    // They may go all the same: both must dare, and want each other more than they want peace at home.
    const dares = Math.min(
      ...[p, q].map(x => L.temper(x).bold + 0.8 * L.feel(x, x === p ? q : p) - 0.4 * L.temper(x).dutiful),
    );
    if (dares > 0.72 && this.c() < 0.35) return this.#flees(s, no.h);
    if (b.day - b.get(s.no).day > 1.2 * YEAR) s.off = b.day; // they have given it up
    return true;
  }
  #flees(s, h) {
    const { L, b } = this,
      { p, q } = s,
      // somebody opens a door for them, or holds the horse
      help = L.grown()
        .filter(
          x =>
            ![p, q, h, L.rest.you].includes(x) &&
            b.place(x) === b.place(p) &&
            !b.get(x).ill &&
            L.feel(x, p) + L.feel(x, q) > 0.45 &&
            L.feel(x, h) < 0.45,
        )
        .sort((x, y) => L.feel(y, p) + L.feel(y, q) - L.feel(x, p) - L.feel(x, q) || id(x, y))[0],
      e = this.#tell(
        'eloped',
        { by: p, to: q, who: help ? [help] : [], why: [s.no], w: 3, more: { head: h } },
        p,
        q,
        help,
        h,
        b.members(L.home(p)),
        b.members(L.home(q)),
      );
    this.#weds(s, e);
    const mine = L.kin.blood(p, h) ? [p, q] : [q, p];
    L.shift(h, mine[0], -0.3, e, -0.15);
    L.shift(h, mine[1], -0.45, e, -0.2);
    if (help) {
      L.shift(h, help, -0.35, e);
      for (const x of [p, q]) L.shift(x, help, 0.25, e, 0.1);
    }
    return true;
  }
  #weds(s, eloped = null) {
    const { L, b, r } = this,
      { p, q } = s,
      lost = [...this.for(q), ...this.for(p)].filter(o => ![p, q].includes(o.p) && o.n >= 3 && b.is(o.p));
    L.weds(p, q, eloped && { why: [eloped], more: { eloped: true } });
    const wed = b.w.events.findLast(e => e.kind === 'wed' && e.by === p).id;
    for (const o of lost) {
      const x = this.#tell(
        'passedover',
        { by: o.q, to: o.p, who: [o.q === q ? p : q], why: [wed], w: 2 },
        o.p,
        o.q,
      );
      L.shift(o.p, o.q === q ? p : q, -0.2 - 0.2 * L.temper(o.p).bold, x);
      L.shift(o.p, o.q, -0.25, x);
    }
    r.l = r.l.filter(o => ![o.p, o.q].some(x => x === p || x === q));
    return true;
  }
  step() {
    if (!this.r || this.b.day % 24 !== 11) return;
    const { b, r } = this;
    r.l = r.l.filter(
      s =>
        b.is(s.p) &&
        b.is(s.q) &&
        !now(b.get(s.p).wed) &&
        !now(b.get(s.q).wed) &&
        b.day - (s.off ?? s.last) < 2 * YEAR,
    );
    for (const p of this.L.grown()) this.#waits(p);
  }
  // Whoever was left by the one they are married to waits for them: the longer the more they love them and the more they keep to what is right, one and a half to five
  // years. Then they are free, and say so. Somebody who comes back after that finds it so (days.js comesHome).
  #waits(p) {
    const { L, b } = this,
      q = L.kin.wed(p);
    if (!q || q === L.rest.you || !b.is(q) || L.home(q)) return;
    const since = b.get(q).homes.at(-1)?.until ?? null,
      long = (1.5 + 2 * L.temper(p).dutiful + 1.5 * max(0, L.feel(p, q))) * YEAR;
    if (since === null || b.day - since < long) return;
    const e = this.#tell('nolonger', { by: p, to: q, n: Math.round((b.day - since) / YEAR), w: 2 }, p, b.members(L.home(p))); // prettier-ignore
    b.part(p, e);
  }
}
