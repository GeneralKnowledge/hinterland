// Cocks and dogs in a fighting pit, set at each other between two bouts, or when there are too few men: whose they are, who puts what on them, what is left of them.
// Rules only; how it goes is base/beastfight.js, and since that goes the same way whether somebody looks or not, unseen ones are simply let run.
//   list          [{ id, kind: 'cocks' | 'dogs', name, of: whose, big, quick, game, coat, won, lost, hurt: until which day }]
//   dawn(day), sets(night)      puts one into night.sport on some evenings: { k: 's', at, kind, a, b, seed, price, bets } like any other bout on the bill
//   fight(b)      the BeastFight of it, from its beginning.  settles(b)   it is over: coin, bets, whoever is dead
//   called(id), of(id)          its name; the person whose it is
// In s.beasts (Pit), plain data.
import { BeastFight, chance } from './beastfight.js';

const { min, max, floor, round } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  WANT = { cocks: 5, dogs: 3 },
  CUT = 0.08,
  LEAD = 0.045, // of a day before the next bout
  NAMES = {
    cocks: ['Bishop', 'Gravy', 'Monday', 'the Tax', 'Pepper', 'Uncle', 'Red Nail', 'Vicar', 'Sunday Lunch', 'Little Sir', 'Kettle', 'the Widow', 'Candle', 'Onion'], // prettier-ignore
    dogs: ['Button', 'Mercy', 'Turnip', 'Old Tom', 'Bess', 'Cork', 'the Captain', 'Pudding', 'Nettle', 'Smoke', 'Barrel', 'Lady'], // prettier-ignore
  };
export class BeastRing {
  constructor(pit) {
    this.pit = pit;
  }
  get list() {
    return (this.pit.s.beasts ??= []);
  }
  // a stream of its own, so that no man's evening goes otherwise because of a hen's son
  r() {
    return this.pit.trade.r('pit beasts');
  }
  is(id) {
    return this.list.find(q => q.id === id);
  }
  of(id) {
    return this.pit.person(this.is(id)?.of);
  }
  called(id) {
    return this.is(id)?.name ?? 'something with feathers';
  }
  fit(q, day) {
    const p = this.pit.person(q.of);
    return q.hurt <= day && !!p && !p.gone;
  }
  dawn(day) {
    const { pit, list } = this,
      { s } = pit;
    s.beasts = list.filter(
      q =>
        pit.person(q.of) && !pit.person(q.of).gone && !pit.works.school?.has(q.of) && !(q.lost > q.won + 3),
    );
    for (const kind in WANT)
      for (let i = 0; i < 6 && this.list.filter(q => q.kind === kind).length < WANT[kind]; i++) {
        // those who are there every evening first; somebody who has no bread keeps no cock
        const p = this.r() < 0.6 && s.regs.length ? pit.person(s.regs[floor(this.r() * s.regs.length)].id) : pit.trade.residents.any(pit.node, this.r()); // prettier-ignore
        if (!p || p.gone || p.coin < 4 || pit.works.school?.has(p.id) || !(pit.fits(p.id) || pit.women(p.id)) || this.list.some(q => q.of === p.id && q.kind === kind)) continue; // prettier-ignore
        const free = NAMES[kind].filter(n => !this.list.some(q => q.name === n)),
          u = () => round(100 * (0.15 + 0.8 * this.r())) / 100;
        s.bred = (s.bred ?? 0) + 1;
        s.beasts.push({ id: `beast${s.bred}`, kind, name: free[floor(this.r() * free.length)], of: p.id, big: u(), quick: u(), game: u(), coat: floor(4 * this.r()), won: 0, lost: 0, hurt: 0 }); // prettier-ignore
      }
  }
  // sure: people have been told that there will be
  sets(night, sure) {
    if (!night || night.great) return;
    const few = night.bouts.length < 2,
      u = this.r();
    if (!sure && u > (few ? 0.85 : 0.4)) return;
    const [kind, l] =
      [this.r() < 0.62 ? 'cocks' : 'dogs', 'cocks', 'dogs']
        .map(k => [k, this.list.filter(q => q.kind === k && this.fit(q, night.day))])
        .find(e => new Set(e[1].map(q => q.of)).size > 1) ?? [];
    if (!kind) return;
    const a = l[floor(this.r() * l.length)],
      b = l.filter(q => q.of !== a.of).sort((x, y) => Math.abs(chance(kind, a, x) - 0.5) - Math.abs(chance(kind, a, y) - 0.5))[0], // prettier-ignore
      next = night.bouts[1]?.at ?? 0.535 + 0.19;
    night.sport = { k: 's', at: next - (few ? 0 : LEAD), kind, a: a.id, b: b.id, seed: floor(1e9 * this.r()), price: this.#price(kind, a, b), bets: [] }; // prettier-ignore
  }
  // People go by what they see: how big it is, and what it has done.
  #price(kind, a, b) {
    const seen = q => ({ big: q.big, quick: 0.5, game: clamp(0.5 + 0.12 * (q.won - q.lost), 0, 1) }),
      p = clamp(chance(kind, seen(a), seen(b)), 0.1, 0.9);
    return [p, 1 - p].map(p => round(((1 - CUT) / p) * 10) / 10);
  }
  real(b) {
    return chance(b.kind, this.is(b.a), this.is(b.b));
  }
  // Both still there and whole, and somebody to hold them.
  stands(b) {
    return [b.a, b.b].every(id => this.is(id) && this.fit(this.is(id), this.pit.s.night.day));
  }
  fight(b) {
    return new BeastFight(b.seed, b.kind, this.is(b.a), this.is(b.b));
  }
  settles(b, seen) {
    if (b.won !== undefined) return null;
    const { pit } = this,
      { house } = pit.s,
      { day } = pit.s.night;
    if (!this.is(b.a) || !this.is(b.b)) return void Object.assign(b, { won: null, how: 'did not come' });
    const e = seen ?? this.fight(b).ends(),
      ids = [b.a, b.b],
      [W, L] = [ids[e.won], ids[1 - e.won]].map(id => this.is(id)),
      // whoever has gone away since this was arranged neither pays nor is paid
      [w, l] = [W, L].map(q => pit.person(q.of)).map(p => (p?.gone ? null : p));
    Object.assign(b, { won: e.won, how: e.how });
    W.won++;
    L.lost++;
    W.hurt = max(W.hurt, day + 3 + floor(4 * this.r()));
    L.hurt = max(L.hurt, day + 6 + floor(9 * this.r()));
    // the two of them have shaken hands on something, and the house gives a little for the noise
    const n = l && w ? min(6, floor(l.coin / 4), floor(w.coin / 2) + 2) : 0,
      more = min(2, floor(house.coin));
    if (w) ((w.coin += n + more), (house.coin -= more));
    if (l) l.coin -= n;
    b.prize = n + more;
    pit.tell([W.of], { did: 'won', good: 0.3, living: 1 });
    pit.tell([L.of], { did: 'lost', loss: e.how === 'dead' ? 0.4 : 0.2 });
    const d = pit.note('pit beasts', { who: w?.name, of: l?.name, roles: { actor: w?.id, hit: l?.id }, what: b.kind, how: e.how, name: W.name, other: L.name, n, w: e.how === 'dead' ? 1 : 0 }); // prettier-ignore
    if (e.how === 'dead') pit.s.beasts = this.list.filter(q => q !== L);
    pit.counts(b, e.won);
    return { won: W.id, lost: L.id, d };
  }
}
