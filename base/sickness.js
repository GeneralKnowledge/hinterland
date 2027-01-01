// Illness, one for the whole land. It begins where people are hungry, crowded or cold, grows for a while, and leaves those alone who have had it. It walks
// with people: whoever sets out from a place where many lie ill may carry it, to the next house they sleep in and the town they are bound for, and home again.
// Where a game knows who lives in a place, they are its people (residents.js): they fall ill, and one of them dies, not a number. A place that keeps a
// book of its own about who is ill (ails) is asked, and is told when somebody has brought it.
// Kept in trade.s.sick: { node or inn: { n: share of them who lie ill, had: share who had it, day: since when, from, due, e: the 'sickness' deed } }.
import { draw } from './random.js';

const YEAR = 96,
  MANY = 0.05, // from so many on people speak of it
  { min, max, floor } = Math;
export class Sickness {
  constructor(trade) {
    this.trade = trade;
  }
  get s() {
    return (this.trade.s.sick ??= {});
  }
  r() {
    return draw(this.trade.s, 'sick');
  }
  // How many of a place lie ill, 0 to 1.
  of(id) {
    return this.trade.residents.ails(id) ?? this.s[id]?.n ?? 0;
  }
  // How much of the work is done there.
  hands(id) {
    return 1 - 0.8 * this.of(id);
  }
  // Somebody has brought it to a place. from: the place they had it from.
  seeds(id, from) {
    const { trade } = this,
      n = trade.node[id],
      N = trade.s.nodes[id];
    if (!N || N.folk < 3) return false;
    if (trade.residents.ails(id) !== null) return this.of(id) < MANY && trade.residents.catches(id, 1, from);
    const S = (this.s[id] ??= { n: 0, had: 0, day: 0 });
    if (S.n > 0 || S.had > 0.4) return false;
    Object.assign(S, {
      n: max(0.01, 1.5 / N.folk),
      day: trade.day,
      from: trade.node[from]?.name ?? null,
      told: false,
    });
    return !!n;
  }
  // Whoever sets out, and whoever arrives. p: a party of trade.js.
  sets(p) {
    if (p.from && this.r() < min(0.6, 2.5 * this.of(p.from))) p.ill = p.from;
  }
  meets(p, id) {
    if (p.ill && p.ill !== id && this.r() < 0.45) this.seeds(id, p.ill);
    else if (!p.ill && this.r() < min(0.5, 2 * this.of(id))) p.ill = id; // and takes it home
  }
  // A house by the road where they sleep in one room: what the last ones left there the next take along.
  sleeps(p, inn) {
    const { s } = this,
      S = s[inn];
    if (p.ill) s[inn] = { n: 0, had: 0, day: this.trade.day, from: p.ill, inn: true };
    else if (S?.inn && this.r() < 0.35) p.ill = S.from;
  }
  dawn(season) {
    const { trade, s } = this;
    for (const id in s) if (s[id].inn && trade.day - s[id].day > 4) delete s[id];
    for (const n of trade.set.nodes) {
      const N = trade.s.nodes[n.id];
      if (!N || N.folk < 3) continue;
      const own = trade.residents.ails(n.id);
      if (own !== null) {
        this.#told(n, (s[n.id] ??= { n: 0, had: 0, day: trade.day }), own);
        s[n.id].n = own;
        continue;
      }
      const cold = N.cold ?? 0,
        S = s[n.id];
      if (!S || S.n <= 0) {
        if (S) S.had = max(0, S.had - 0.6 / YEAR); // the children who come after have not had it
        if (this.r() < 0.0005 * (n.kind === 'city' ? 3 : 1) * (1 + 5 * N.hunger + 5 * cold + (season === 3 ? 1.5 : 0))) this.seeds(n.id, null); // prettier-ignore
        continue;
      }
      const more =
          0.34 *
          (season === 3 ? 1.25 : 1) *
          (1 + 0.4 * N.hunger + 0.4 * cold) *
          (1 - 0.15 * ((n.kind === 'city' && trade.courts?.[N.side]?.ways.clean) || 0)) * // a city that washes (manners.js)
          S.n *
          max(0, 1 - S.n - S.had),
        well = 0.13 * S.n;
      S.n = max(0, S.n + more - well);
      S.had = min(1, S.had + well);
      this.#told(n, S, S.n);
      trade.residents.catches(n.id, S.n);
      S.due = (S.due ?? 0) + S.n * N.folk * 0.0035 * (1 + 2 * N.hunger + 2 * cold);
      const k = floor(S.due);
      S.due -= k;
      if (k) trade.dies(n.id, k, 'illness');
      if (S.n < 0.004) S.n = 0;
    }
  }
  #told(n, S, now) {
    const { trade } = this;
    if (now >= MANY && now * trade.s.nodes[n.id].folk > 2.5 && !S.told) {
      S.told = true;
      S.e = trade.note('sickness', n, { to: n.id, from: S.from, w: 1 })?.id; // what is done about it names it (jobs.js)
    } else if (S.told && now < 0.01) {
      S.told = false;
      delete S.e;
      trade.note('sickness over', n, { to: n.id, w: 0 });
    }
  }
}
