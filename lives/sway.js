// What wealth brings. A house that has more than the others lends to those who are short, asked or not; whoever owes it, or keeps an animal of
// its, thinks twice before crossing it; and somebody with enough of them behind them may stand up and ask for the leader's place. Others
// who want to be somebody do not like to watch it. Nobody is made powerful here: it follows from who owes whom, and from who is fond of whom.
// Only where rest.sway is set: the sixty of lives/ were measured without it.
import { now } from '../record/form.js';

const YEAR = 96;
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1),
  part = v => Math.round(v * 100) / 100;

export class Sway {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get s() {
    return (this.L.rest.power ??= { stood: {}, envy: {} });
  }
  // What a household has, in coin.
  wealth(h) {
    const { L } = this;
    return L.wealth?.(h) ?? L.has(h, 'coin') + Math.round(L.meals(h) * 0.9);
  }
  houses(place) {
    const { b, L } = this;
    return L.rest.homes.filter(h => b.is(h) && b.place(h) === place && b.members(h).length);
  }
  middle(l) {
    const w = l.map(h => this.wealth(h)).sort((x, y) => x - y);
    return w[w.length >> 1] ?? 0;
  }
  // How much one household needs the good will of another, from 0 to 1: what it owes, and whose animals it keeps.
  needs(h, of) {
    const { b } = this;
    let v = 0;
    if (!h || !of || h === of) return v;
    const side = spells => {
      const x = now(spells);
      return x?.[0] === 'p' && b.is(x) ? b.home(x) : x;
    };
    for (const d of b.w.debts)
      if (d.end === null && side(d.owes) === h && side(d.owed) === of)
        v += d.kind === 'favour' ? 0.35 : 0.25 + Math.min(0.45, (d.n - d.paid) / 60);
    for (const t of b.w.things) if (t.end === null && t.kind === 'cow' && now(t.own) === of && t.live.some(x => x.until === null && x.who === h)) v += 0.5; // prettier-ignore
    return Math.min(1, v);
  }
  // The households that need this one, most first.
  behind(h) {
    return this.houses(this.b.place(h)).map(x => ({ h: x, v: this.needs(x, h) })).filter(x => x.v > 0).sort((x, y) => y.v - x.v || id(x.h, y.h)); // prettier-ignore
  }

  // ---- every day
  step() {
    const { b, L } = this;
    for (const place of [L.at.town, L.at.village]) {
      const l = this.houses(place);
      if (l.length < 3) continue;
      if (b.day % 4 === 0) this.#lends(l);
      if (b.day % 24 === 0) this.#envy(l);
    }
  }
  // Whoever has plenty goes to those who are short, before they ask. From somebody kind it is a gift that is not forgotten, from others a loan.
  #lends(l) {
    const { b, L } = this,
      mid = this.middle(l);
    for (const h of l) {
      const p = L.head(h),
        t = L.temper(p);
      if (L.age(p) < 18 || b.get(p).ill || L.has(h, 'coin') < 120 || this.wealth(h) < mid * 2.2) continue;
      if (L.chance('sway') > 0.25 + 0.3 * t.bold) continue;
      const to = l
        .filter(
          x =>
            x !== h &&
            L.age(L.head(x)) >= 14 &&
            (L.has(x, 'coin') < 20 || L.lasts(x) < 3) &&
            L.feel(p, L.head(x)) > -0.2 &&
            L.feel(L.head(x), p) > -0.45 &&
            !b.w.debts.some(d => d.end === null && now(d.owes) === x && now(d.owed) === h),
        ) // prettier-ignore
        .sort((x, y) => this.wealth(x) - this.wealth(y) || id(x, y))[0];
      if (!to) continue;
      const q = L.head(to),
        n = Math.min(30, Math.floor(L.has(h, 'coin') * 0.12)),
        gift = t.kind > 0.6 && t.greedy < 0.5,
        // whoever likes money wants more back than they gave
        back = gift ? 0 : Math.round(n * (1 + (t.greedy > 0.5 ? 0.5 * t.greedy : 0)));
      const e = b.tell(gift ? 'helped' : 'lent', { by: p, to: q, what: 'coin', n, place: b.place(h), w: 2, more: { offered: true, back } }); // prettier-ignore
      b.take(h, to, 'coin', n);
      L.hear(p, e);
      L.hear(q, e);
      L.trips.push({ who: p, to });
      if (!gift) b.owe(to, h, 'coin', back, { kind: 'money', why: e });
      else if (!L.kin.of(q, p)) b.owe(q, p, null, 1, { kind: 'favour', why: e });
    }
  }
  // Those who would like to be somebody themselves, and see one house above them all.
  #envy(l) {
    const { b, L, s } = this,
      by = [...l].sort((x, y) => this.wealth(y) - this.wealth(x) || id(x, y)),
      top = by[0],
      r = L.head(top);
    if (this.wealth(top) < this.middle(l) * 3) return;
    for (const h of by.slice(1, 5)) {
      const p = L.head(h),
        t = L.temper(p),
        push = 0.6 * t.greedy + 0.5 * t.bold - 0.4 * t.kind;
      if (L.age(p) < 20 || push < 0.35 || (L.kin.of(p, r)?.near ?? 0) >= 0.5 || this.needs(h, top) > 0.3) continue; // prettier-ignore
      const key = p + ' ' + r;
      L.shift(p, r, -0.16 * push, s.envy[key] ?? null);
      if (s.envy[key] || L.feel(p, r) > -0.25) continue;
      const e = (s.envy[key] = b.tell('envies', { by: p, to: r, place: b.place(h), w: 1, more: { because: { greed: t.greedy, plenty: this.wealth(top) } } })); // prettier-ignore
      L.hear(p, e);
      L.shift(p, r, -0.05, e);
    }
  }

  // ---- a say in who leads
  // What q would say if asked who should lead: what they feel, and what they cannot afford.
  #voice(q, p) {
    const { L } = this;
    return q === p ? 2 : L.feel(q, p) + 0.8 * this.needs(L.home(q), L.home(p)) + 0.1 * L.temper(p).bold;
  }
  seat(p) {
    const { L, b } = this;
    return L.posts().find(o => o.what === 'leader' && o.of === b.place(p));
  }
  #count(p, old) {
    const { L, b } = this,
      l = L.grown().filter(q => b.place(q) === b.place(p) && L.age(q) >= 16),
      // whoever leads already has that much for them that nothing needs to change
      pro = l.filter(q => q !== old && this.#voice(q, p) > this.#voice(q, old) + 0.12);
    return { l, pro };
  }
  // What it adds to their wants: only for the head of a house that others look to.
  wants(p, want) {
    const { L, b } = this,
      h = L.home(p),
      o = this.seat(p),
      old = o && now(o.held);
    if (!old || old === p || L.head(h) !== p || L.age(p) < 24 || L.age(p) > 66 || L.home(old) === h) return;
    const t = L.temper(p),
      kin = L.kin.of(p, old)?.near ?? 0,
      sum = this.behind(h).reduce((a, x) => a + x.v, 0),
      push = 0.45 * t.bold + 0.25 * t.greedy + 0.12 * Math.min(4, sum) - 0.5 * Math.max(0, L.feel(p, old)) - 0.3 * (kin >= 0.5) - 0.2; // prettier-ignore
    if (sum >= 0.6 && push > 0.2) want('lead', push, null, o.id);
    return b.day;
  }
  // They call everybody together and ask for the place. Only if they think it can be won, and not every year.
  stand(p) {
    const { L, b, s } = this,
      o = this.seat(p),
      old = o && now(o.held),
      place = o?.of;
    if (!old || old === p || b.get(old).ill) return false;
    if (b.day - (s.stood[p] ?? -999) < 1.5 * YEAR || b.day - (s.stood[place] ?? -999) < YEAR) return false;
    if (b.day - o.held.at(-1).from < YEAR / 2) return false;
    const { l, pro } = this.#count(p, old),
      hope = pro.length / l.length + 0.12 * (L.temper(p).bold - 0.5) + 0.12 * (L.chance('sway') - 0.5);
    if (hope < 0.47) return false;
    s.stood[p] = s.stood[place] = b.day;
    const won = pro.length * 2 > l.length,
      owing = this.behind(L.home(p)).length,
      e = b.tell('stood', { by: p, to: old, place, what: o.id, n: pro.length, w: 3, more: { of: l.length, won, because: { owing, tie: part(L.feel(p, old)) } } }); // prettier-ignore
    for (const q of L.people()) if (L.age(q) > 8 && b.place(q) === place) L.hear(q, e);
    let last = e;
    if (won) {
      last = b.tell('leader', { by: p, to: old, place, what: 'chosen', why: [e], w: 3 });
      const post = L.job(p);
      if (post) b.pass(post.id, 'held', null, last);
      b.pass(o.id, 'held', p, last);
      for (const q of L.people()) if (L.age(q) > 8) L.hear(q, last, { sure: 1 });
    }
    L.shift(old, p, won ? -0.55 : -0.35, e, -0.2);
    L.shift(p, old, won ? -0.1 : -0.25, e);
    for (const q of l) {
      if (q === p || q === old) continue;
      const yes = pro.includes(q);
      L.shift(p, q, yes ? 0.08 : this.needs(L.home(q), L.home(p)) ? -0.2 : -0.04, e); // those who owe them something, and said no
      L.shift(old, q, yes ? -0.12 : 0.06, e);
    }
    return true;
  }
  // For a verdict or a post: how much whoever decides needs the good will of the other. Below 1.
  leans(judge, p) {
    const { L } = this;
    return judge && p ? this.needs(L.home(judge), L.home(p)) : 0;
  }
}
