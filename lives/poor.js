// Those who have nothing. Where the harvest was bad or a house has burnt down, people take to the road, and some of them come to a market place: somebody
// alone, a mother with a child, children with nobody. They have no house and no work here, and eat what they are given at the doors. Who gives, and how
// often, is up to whoever opens. It is not forgotten: what is given to somebody who has nothing weighs more than any gift between neighbours, and
// lives/company.js says what may come of that. Some find work, some children find a home, some go on, and in a hard winter some die.
// Only after begin(): the sixty of lives/ were measured without it.
import { now } from '../record/form.js';

const YEAR = 96,
  MOST = 4, // homes of theirs in both places together; whoever comes later goes on by themselves
  EATS = ['bread', 'flour', 'grain', 'meat', 'cheese', 'eggs', 'milk'];
// What somebody from elsewhere may be called, when everybody's name here is taken: men, women.
const NAMES = [
  ['Alf', 'Brand', 'Cerdic', 'Dunn', 'Edric', 'Finn', 'Grim', 'Hob', 'Ingram', 'Kett', 'Lodd', 'Mark', 'Odo', 'Penn', 'Rolf', 'Saxi', 'Tobb', 'Uther', 'Wat', 'Yorick'], // prettier-ignore
  ['Alys', 'Bera', 'Cwen', 'Dunna', 'Edda', 'Freda', 'Gerda', 'Hilda', 'Inga', 'Joan', 'Kitta', 'Lufu', 'Maud', 'Nesta', 'Oda', 'Runa', 'Sunna', 'Tilda', 'Una', 'Ymma'], // prettier-ignore
];
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1),
  part = v => Math.round(v * 100) / 100;

export class Poor {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get s() {
    return this.L.rest.poor;
  }
  get on() {
    return !!this.L.rest?.poor;
  }
  begin() {
    // fed: 'p7 p3': how much p7 has had from p3 while they had nothing, which fades. lately: 'p7 p3': the day a gift was last worth telling.
    this.L.rest.poor ??= { fed: {}, lately: {}, came: 0 };
  }
  chance(of = 'poor') {
    return this.L.chance(of);
  }
  // A name for somebody from elsewhere, which nobody here has now.
  name(sex, draw) {
    const { b } = this.L,
      free = NAMES[sex].filter(n => !b.w.people.some(q => q.name === n && b.is(q.id)));
    return free[Math.floor(draw() * free.length)] ?? NAMES[sex][0];
  }
  // Does somebody, or a household, live from what they are given?
  is(x) {
    if (!this.on || !x) return false;
    const h = x[0] === 'h' ? x : this.L.home(x);
    return !!h && this.b.get(h).trade === 'beggar';
  }
  homes(place = null) {
    return this.on ? this.L.rest.homes.filter(h => this.b.is(h) && this.is(h) && this.b.members(h).length && (!place || this.b.place(h) === place)) : []; // prettier-ignore
  }
  people(place = null) {
    return this.homes(place).flatMap(h => this.b.members(h));
  }
  // A child whose parents are both dead or not known here.
  orphan(p) {
    return this.L.age(p) < 14 && !this.L.kin.parents(p).some(q => this.b.is(q));
  }
  // What p has had from q, 0 and up: about 1 for every meal of the last weeks.
  fed(p, q) {
    return (this.on && this.s.fed[p + ' ' + q]) || 0;
  }
  // How little somebody has to hold on to, 0 to 0.35. Whoever has nobody and nothing listens sooner, to anybody.
  low(p) {
    const { L, b } = this,
      h = L.home(p);
    if (!this.on || !h) return 0;
    const alone = b.members(h).length === 1 && !L.grown().some(q => q !== p && b.place(q) === b.place(p) && L.feel(p, q) > 0.35); // prettier-ignore
    return part(cap(
      (this.is(h) ? 0.12 : 0) + ((L.rest.hungry[h] ?? 0) > 1 ? 0.1 : 0) + (alone ? 0.09 : 0) + (L.faith.on && L.faith.s.wish['grief ' + p] ? 0.08 : 0) + (b.members(h).some(q => b.get(q).ill) ? 0.05 : 0),
      0, 0.35)); // prettier-ignore
  }

  step() {
    if (!this.on) return;
    const { s, b, L } = this;
    this.#comes();
    for (const h of this.homes()) this.#day(h);
    if (b.day % 8 === 0)
      for (const k in s.fed) {
        const [p, q] = k.split(' ');
        s.fed[k] = part(s.fed[k] * 0.72);
        if (s.fed[k] < 0.4 || !b.is(p) || !(b.is(q) || q === L.rest.you)) delete s.fed[k];
      }
    if (b.day % 24 === 0) for (const k in s.lately) if (b.day - s.lately[k] > 96) delete s.lately[k];
  }

  // ---- how they come. More of them after a bad harvest, in a drought and before winter: it is no better elsewhere.
  // Fewer where there are many mouths already: word gets about on the road, too.
  #comes() {
    const { L, b, s } = this,
      n = L.rest.harvest ? b.get(L.rest.harvest).n : 100,
      bad = cap((100 - (n ?? 100)) / 40, 0, 1) + (L.faith.drought ? 0.5 : 0) + (b.day % YEAR > 16 && b.day % YEAR < 48 ? 0.3 : 0); // prettier-ignore
    if (
      this.homes().length >= MOST ||
      this.chance() > 0.012 * (1 + 1.6 * bad) * (L.people().length > 56 ? 0.3 : 1)
    )
      return;
    const place = this.chance() < 0.75 ? L.at.town : L.at.village,
      { folk } = b.get(L.at.town),
      kind = this.chance(),
      h = b.household({ trade: 'beggar', folk }, place, null, 'road'),
      who = (sex, age, more = {}) => {
        const name = this.name(sex, () => this.chance()),
          p = b.person({ name, sex, born: Math.round(b.day - age * YEAR), folk, ...more }, h, null),
          t = L.temper(p);
        for (const k in t) t[k] = part(0.08 + 0.84 * this.chance());
        return p;
      },
      sex = +(this.chance() < 0.5);
    L.rest.homes.push(h);
    s.came++;
    if (kind < 0.52) who(sex, 20 + 45 * this.chance());
    else if (kind < 0.76) {
      const mum = +(this.chance() < 0.75),
        p = who(mum, 24 + 12 * this.chance());
      for (let i = this.chance() < 0.4 ? 2 : 1; i > 0; i--) who(+(this.chance() < 0.5), 3 + 8 * this.chance(), { [mum ? 'mother' : 'father']: p }); // prettier-ignore
    } else
      for (let i = this.chance() < 0.3 ? 2 : 1; i > 0; i--)
        who(+(this.chance() < 0.5), 7 + 6 * this.chance()); // nobody knows whose they are
    L.brings(h, 'bread', 1 + Math.floor(3 * this.chance()));
    const e = b.tell('camebegging', { by: L.head(h), who: b.members(h), place, w: 1, why: bad > 0.6 && L.rest.harvest ? [L.rest.harvest] : [] }); // prettier-ignore
    for (const p of b.members(h)) b.get(p).came = e;
    for (const q of L.grown()) if (b.place(q) === place && this.chance('seen') < 0.5) L.hear(q, e);
  }

  // ---- a day at the doors
  #day(h) {
    const { L, b } = this,
      place = b.place(h),
      l = b.members(h),
      p = l.find(q => !b.get(q).ill && L.age(q) > 6),
      hungry = L.rest.hungry[h] ?? 0;
    if (p && L.meals(h) < L.mouths(h) * 3) {
      // First where they were given something before, then wherever they come by.
      const doors = L.rest.homes.filter(x => x !== h && b.is(x) && !this.is(x) && b.place(x) === place && b.members(x).length), // prettier-ignore
        q = doors.map(x => L.head(x)).sort((x, y) => this.fed(p, y) - this.fed(p, x) || id(x, y))[0],
        whom = new Set([q && this.fed(p, q) ? L.home(q) : null, ...[0, 1, 2].map(() => doors[Math.floor(this.chance() * doors.length)])].filter(Boolean)); // prettier-ignore
      for (const x of whom) if (this.#asks(p, x) && L.meals(h) >= L.mouths(h) * 2) break;
    }
    if (this.#finds(h, l, place)) return;
    if (hungry > 6 ? this.chance() < 0.12 : !l.some(q => L.company.of(q)) && this.chance() < 0.02) {
      const other = place === L.at.town ? L.at.village : L.at.town;
      if (this.chance() < 0.5) {
        const e = b.tell('moved', { by: L.head(h), who: l, place: other, w: 1, why: [L.hungerOf(h)].filter(Boolean) }); // prettier-ignore
        b.move(h, other, e, 'hunger');
      } else this.#gone(h);
      return;
    }
    // Hunger and cold.
    for (const q of l) {
      const age = L.age(q),
        weak = age < 7 || age > 55 ? 2 : 1,
        winter = b.day % YEAR >= 24 && b.day % YEAR < 48;
      if (b.is(q) && hungry > 5 && this.chance('cold') < 0.004 * weak * (winter ? 2.5 : 1)) L.die(q, 'hunger', [L.hungerOf(h)].filter(Boolean)); // prettier-ignore
    }
  }
  // Whoever opens gives or does not. Says whether they did.
  #asks(p, x) {
    const { L, b } = this,
      q = L.head(x),
      t = L.temper(q),
      child = b.members(L.home(p)).some(o => L.age(o) < 14),
      shares = L.faith.on && L.faith.beliefs.some(o => o.rite.rules.includes('shared') && L.faith.mind(o, q) > 0.2), // prettier-ignore
      what = EATS.find(k => L.has(x, k) >= 8);
    if (L.age(q) < 14 || !what || L.lasts(x) < 5) return false;
    const will = 0.55 * t.kind + 0.5 * L.feel(q, p) + (child ? 0.18 : 0) + (shares ? 0.35 : 0) + cap(L.lasts(x) / 100, 0, 0.15) - 0.4 * t.greedy; // prettier-ignore
    if (will + 0.3 * (this.chance() - 0.5) < 0.3) return false;
    const n = Math.min(Math.ceil(L.mouths(L.home(p)) * 2), L.has(x, what) - 4);
    if (n < 1) return false;
    b.take(x, L.home(p), what, n);
    this.thanks(p, q, n);
    L.trips.push({ who: p, to: x });
    return true;
  }
  // p, who had nothing, was given n meals by q (one of them, or the traveller). e: an event that says so already.
  thanks(p, q, n, e = null) {
    const { L, b, s } = this,
      h = L.home(p),
      left = L.age(p) > 6 ? b.members(h).filter(o => L.age(o) > 6) : b.members(h),
      much = n / Math.max(0.5, L.mouths(h));
    for (const o of left) {
      const k = o + ' ' + q;
      s.fed[k] = part(Math.min(12, (s.fed[k] ?? 0) + much));
      // The first time counts, and that it does not stop; not how much it was.
      L.shift(o, q, 0.05 * (1 - Math.max(0, L.feel(o, q))), null, 0.025);
    }
    const k = p + ' ' + q;
    if (!e && b.day - (s.lately[k] ?? -99) > 96) {
      e = b.tell('fed', { by: q, to: p, place: b.place(p), w: 1 });
      s.lately[k] = b.day;
      L.hear(p, e);
      L.hear(q, e);
      L.sees(e, [p, q], 0.5);
    }
  }
  // Some are taken on, and some children are taken in: by whoever has come to like them.
  #finds(h, l, place) {
    const { L, b } = this,
      p = L.head(h);
    if (L.age(p) < 14) {
      const q = L.grown().filter(o => b.place(o) === place && !this.is(o) && L.age(o) > 22 && L.lasts(L.home(o)) > 8 && b.members(L.home(o)).length + l.length < 8) // prettier-ignore
        .sort((x, y) => L.feel(y, p) + 0.3 * L.temper(y).kind - L.feel(x, p) - 0.3 * L.temper(x).kind || id(x, y))[0]; // prettier-ignore
      if (!q || this.chance() > 0.02 * (L.temper(q).kind + 2 * Math.max(0, L.feel(q, p)))) return false;
      const e = b.tell('takenin', { by: q, who: l, place, w: 3 });
      for (const k in b.get(h).holds) b.take(h, L.home(q), k, L.has(h, k));
      for (const k of l) {
        b.settle(k, L.home(q), e, 'taken in');
        L.shift(k, q, 0.5, e, 0.3);
      }
      b.close(h, L.home(q), e);
      for (const o of L.people()) if (b.place(o) === place && L.age(o) > 8) L.hear(o, e);
      return true;
    }
    if (L.age(p) > 58 || L.company?.of(p) || b.get(p).ill) return false;
    const q = L.grown().filter(o => b.place(o) === place && !this.is(o) && L.head(L.home(o)) === o && L.has(L.home(o), 'coin') > 60).sort((x, y) => L.feel(y, p) - L.feel(x, p) || id(x, y))[0]; // prettier-ignore
    if (!q || L.feel(q, p) + 0.25 * L.temper(q).kind < 0.2 || this.chance() > 0.08) return false;
    const e = b.tell('tookon', { by: q, to: p, place, w: 2 });
    b.get(h).trade = 'woodcutter';
    L.house(h, e);
    L.shift(p, q, 0.25, e, 0.15);
    for (const o of L.grown()) if (b.place(o) === place && this.chance('seen') < 0.5) L.hear(o, e);
    L.hear(p, e);
    L.hear(q, e);
    return true;
  }
  // They go on, and nobody here hears of them again.
  #gone(h) {
    const { L, b } = this,
      l = b.members(h),
      e = b.tell('wenton', { by: L.head(h), who: l, place: b.place(h), w: 1 }),
      { holds } = b.get(h);
    for (const what in { ...holds }) L.leaves(h, what, holds[what]);
    for (const t of b.w.things) if (t.kind !== 'house' && now(t.own) === h) b.pass(t.id, 'own', null, e);
    for (const p of l) b.settle(p, null, e, 'gone');
    b.close(h, null, e);
    if (L.faith.on) for (const x of L.faith.beliefs) for (const p of l) delete x.minds[p];
  }
}
