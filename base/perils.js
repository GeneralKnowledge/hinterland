// What people do about a road that kills them. Nobody makes it safer for them: they go by what was told at home, and try something, and it may not help.
//   s.places[id].fell: what a place knows of, [{ e: the fight, n: how many of them died, day, at: [x, z], told: who told them, if it was others, calm: less, once
//     they have been there and seen to it }]. Only what somebody came home to tell, or heard on the way, or who never came back.
// From that comes dread: of a spot, of a road, 0 to 1. Whoever dreads a road goes less often, by another way, with less on the cart, and waits until somebody comes
// along. Places warn each other when a cart comes in. They ask whoever is strong near by for guards, and pay for them, or are told no. They go and clear it themselves.
//   s.folks[id].haunt: how those who live nowhere have fared, { spot: [-1 to 1, day] }. Where they came away with something they come again, and where they were
//     beaten they keep off for a while. So a road is bad because of somebody, and becomes better only if somebody is beaten there.
// Part of base/world.js, which lends it its dice, its book and its parties (D). Everything that lasts is in `s`.
const { max, min, hypot, round } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  sum = (l, f) => l.reduce((a, v) => a + f(v), 0);
// All there is to turn. Everything at 0 in TRIES and a place does nothing but know.
export const PERIL = {
  lasts: 144, // days a place remembers: a year and a half
  dead: 0.5, // how much one dead counts
  hurt: 0.05, // and being robbed or beaten with everybody coming home
  told: 0.6, // what others tell counts for less
  near: 450, // m round a spot that are meant by it
  beside: 260, // and beside a road
  waits: 5, // days a cart waits for company, and as many again at the worst
  again: 24, // days until they try something again
  heard: 0.4, // how much all strangers keep off a place where a watch has beaten some of them; half as much bolder, where a watch was driven off
  forget: 40, // days in which strangers lose half of what they know of a spot
};

export class Perils {
  constructor(world, D) {
    this.w = world;
    this.D = D;
  }
  // ---------------------------------------------------------------- what they know
  of(id) {
    const day = this.w.day;
    return (this.w.s.places[id]?.fell ?? []).filter(o => day - o.day < PERIL.lasts);
  }
  #counts(o) {
    return (o.n ? PERIL.dead * o.n : PERIL.hurt) * (o.told ? PERIL.told : 1) * (o.calm ?? 1) * (1 - (this.w.day - o.day) / PERIL.lasts);
  }
  spot(id, [x, z]) {
    return min(1, sum(this.of(id).filter(o => hypot(o.at[0] - x, o.at[1] - z) < PERIL.near), o => this.#counts(o)));
  }
  road(id, r) {
    const l = this.of(id);
    return l.length ? min(1, sum(l.filter(o => this.#beside(r, o.at)), o => this.#counts(o))) : 0;
  }
  // The worst of the roads on a way.
  way(id, path) {
    return max(0, ...path.map(l => this.road(id, l.road)));
  }
  #beside(r, [x, z]) {
    const { way } = this.w.ways.get(r);
    for (let i = 1; i < way.length; i++) {
      const [ax, az] = way[i - 1],
        bx = way[i][0] - ax,
        bz = way[i][1] - az,
        k = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1);
      if (hypot(x - ax - bx * k, z - az - bz * k) < PERIL.beside) return true;
    }
    return false;
  }
  // The worst thing they know of: where, and how bad. Or null.
  worst(id) {
    let b = null;
    for (const o of this.of(id)) {
      const v = this.spot(id, o.at);
      if (v > (b?.v ?? 0)) b = { v, at: o.at, e: o.e };
    }
    return b;
  }
  adds(id, l) {
    const q = this.w.s.places[id];
    if (!q) return [];
    const had = this.of(id),
      more = l.filter(o => !had.some(k => k.e === o.e));
    if (more.length || had.length !== q.fell?.length) q.fell = [...had, ...more];
    return more;
  }
  // Two who meet, or a cart that comes in: what one place knows, the other hears. Not those who cannot stand each other, and not at third hand.
  warns(from, to) {
    const { s } = this.w,
      a = s.places[from],
      b = s.places[to];
    if (!a?.folk || !b?.folk || a === b || (s.folks[a.folk].regard[b.folk] ?? 0) < -0.3) return;
    const l = this.of(from).filter(o => !o.told && o.n),
      more = this.adds(to, l.map(({ e, n, day, at }) => ({ e, n, day, at, told: from })));
    if (more.length) this.D.log('warned', { place: to, from, folk: b.folk, by: a.folk, at: more.at(-1).at, n: sum(more, o => o.n) }, more.map(o => o.e), 1);
  }
  // ---------------------------------------------------------------- a cart
  // Who goes along with a cart, and with how much on it. Null: not today, they wait for somebody.
  sets(id, best, m, guards) {
    const { s, day } = this.w,
      q = s.places[id],
      d = this.way(id, best.path),
      need = d > 0.12 ? 1 + round(2 * d) : 0, // besides whoever leads the horse
      who = [m[0], ...guards.slice(0, max(need, best.guards))];
    if (d > 0.35 && m.length > 1) who.splice(1, 0, m[1]); // two carts go together
    if (who.length < 1 + need) {
      q.waits ??= { day };
      const kin = this.#kin(m[0]);
      if (q.waits.e === undefined)
        q.waits.e = this.D.log('cart waits', { place: id, folk: q.folk, to: best.to, who: [m[0].id, ...(kin ? [kin.id] : [])], held: !!kin }, this.#why(id, best.path), 1);
      if (day - q.waits.day < PERIL.waits * (1 + d)) return null;
      // nobody with a spear. Somebody else goes along, if anybody will: who has little children is not asked
      const l = this.w.here(id).filter(p => !who.includes(p) && p.job !== 'leader' && p.job !== 'guard' && p.health > 0.7 && this.w.age(p) > 17 && this.w.age(p) < 60 && !this.w.small(p));
      while (who.length < 1 + need && l.length) {
        const [p] = l.splice(Math.floor(this.D.roll() * l.length), 1);
        if (this.D.roll() < 0.35 + 0.5 * (p.bold ?? 0.5)) who.push(p);
      }
    }
    delete q.waits;
    const less = 1 - 0.5 * d;
    return { who, less, load: Object.fromEntries(Object.entries(best.load).map(([g, n]) => [g, n * less])) };
  }
  // Who would rather they stayed: husband or wife, a parent, a grown child.
  #kin(p) {
    return this.w.here(p.home).find(o => o !== p && this.w.age(o) > 15 && (o.partner === p.id || o.parents?.includes(p.id) || p.parents?.includes(o.id)));
  }
  #why(id, path) {
    const l = this.of(id).filter(o => path.some(k => this.#beside(k.road, o.at)));
    return l.sort((a, b) => b.n - a.n || b.day - a.day).slice(0, 3).map(o => o.e);
  }
  // ---------------------------------------------------------------- doing something about it
  tries(id) {
    const { s, day } = this.w,
      q = s.places[id],
      b = this.worst(id);
    if (!b || b.v < 0.4) return;
    if (b.v > 0.6 && !(q.shuns && day - q.shuns.day < PERIL.lasts / 2 && hypot(q.shuns.at[0] - b.at[0], q.shuns.at[1] - b.at[1]) < PERIL.near))
      q.shuns = { day, at: b.at, e: this.D.log('road feared', { place: id, folk: q.folk, at: b.at }, [b.e], 2) };
    if (day < (q.tried ?? 0) || s.parties.some(c => c.watch && c.watch.by === id)) return;
    const own = this.#own(id);
    // those who have spears of their own go themselves, more often than not; the others ask first
    if (own.length >= 4 ? this.D.roll() < 0.3 : this.D.roll() < 0.75) {
      if (this.#asks(id, b)) return;
      if (this.D.roll() < 0.5) return;
    }
    q.tried = day + PERIL.again;
    if (own.length < 3) return void this.D.log('nobody would go', { place: id, folk: q.folk, at: b.at }, [b.e], 1);
    const c = this.D.roams('patrol', id, own.slice(0, 4 + round(4 * b.v)), [b.at], [b.e], { watch: { by: id, at: b.at, n: 0, lost: 0 } });
    this.D.log('watch set out', { place: id, folk: q.folk, who: c.who.slice(0, 2), n: c.who.length, at: b.at }, [b.e], 1);
  }
  // Guards, and whoever else has the heart for it.
  #own(id) {
    const { w } = this,
      all = w.here(id).filter(p => p.job !== 'leader' && p.health > 0.7 && w.age(p) > 17 && w.age(p) < 60),
      arms = all.filter(p => p.job === 'guard'),
      others = all.filter(p => p.job !== 'guard' && (p.bold ?? 0.5) > 0.4);
    return [...this.D.last(arms), ...this.D.last(others)].slice(0, max(0, all.length - 1));
  }
  // Whoever is strong near by is asked for guards, and paid. What they say depends on what they think of the place, on whether the road is theirs too, and on who they are.
  #asks(id, b) {
    const { w } = this,
      { s, day } = w,
      q = s.places[id],
      like = o => (s.places[o].folk === q.folk ? 0.6 : (s.folks[s.places[o].folk].regard[q.folk] ?? 0)),
      men = o => w.fighters(o).filter(p => p.job !== 'leader' && p.health > 0.7),
      l = Object.keys(s.places).filter(o => o !== id && s.places[o].folk && men(o).length > 3 && like(o) > -0.2 && w.way(id, o, q.folk));
    if (!l.length) return false;
    const to = l.reduce((a, o) => (men(o).length * (1 + like(o)) > men(a).length * (1 + like(a)) ? o : a)),
      o = s.places[to],
      fee = q.coin > 30 ? min(20, q.coin * 0.25) : 0,
      yes = 0.25 + 0.6 * like(to) + 0.4 * this.spot(to, b.at) + fee / 60 - 0.35 * (w.leader(o.folk)?.greed ?? 0.5) * (fee ? 0.3 : 1) - o.hunger;
    q.tried = day + PERIL.again;
    if (this.D.roll() > yes) {
      const e = this.D.log('guards refused', { place: id, folk: q.folk, to, by: o.folk, at: b.at }, [b.e], 1);
      if (o.folk !== q.folk) this.D.regard(q.folk, o.folk, -0.04, e);
      return false;
    }
    q.coin -= fee;
    o.coin += fee;
    const e = this.D.log('guards lent', { place: id, folk: q.folk, to, by: o.folk, at: b.at, n: round(fee) }, [b.e], 2);
    this.D.roams('patrol', to, this.D.last(men(to)).slice(0, 4 + round(2 * b.v)), [b.at], [e], { watch: { by: id, at: b.at, n: 0, lost: 0 } });
    if (o.folk !== q.folk) this.D.regard(q.folk, o.folk, 0.05, e);
    return true;
  }
  // Two parties, one of them a watch: strangers, an enemy's men, or somebody they cannot stand. Not the carts they are out there for.
  after(c, o) {
    const { set, s } = this.w,
      X = set.roam?.folks ?? [];
    if (s.places[(c.watch ?? o.watch).by]?.folk === (c.watch ? o : c).folk) return false; // those who asked for it, least of all
    return X.includes(c.folk) || X.includes(o.folk) || ['raid', 'war'].includes(c.kind) || ['raid', 'war'].includes(o.kind) || (s.folks[c.folk].regard[o.folk] ?? 0) < -0.6; // prettier-ignore
  }
  // Those who went to see to it are home again, or they are not. What the place now believes need not be so.
  ends(c) {
    const { s, day } = this.w,
      { by, at, n, lost } = c.watch,
      q = s.places[by],
      dead = sum(c.fell ?? [], o => o.n);
    if (!q?.folk) return;
    const e = this.D.log(
      c.who.length ? 'watch came home' : 'watch never came home',
      { place: by, folk: q.folk, from: c.from, who: c.who.slice(0, 2), at, n, lost, dead, went: c.went },
      [c.last ?? c.why[0]],
      c.who.length && !n && !lost ? 1 : 2,
    );
    if (!c.who.length) return void this.adds(by, [{ e, n: 2, day, at }]); // nobody knows what it was
    // they beat somebody; it went both ways; they were driven off; they saw nobody
    const k = n > lost ? (dead ? 0.6 : 0.35) : n ? 0.8 : lost ? 1 : 0.85;
    // it goes round among those who live off such roads: this one is looked after, or it is not
    if (n !== lost) for (const f of this.w.set.roam?.folks ?? []) this.#learns(f, at, n > lost ? -PERIL.heard : PERIL.heard / 2);
    for (const o of q.fell ?? []) if (hypot(o.at[0] - at[0], o.at[1] - at[1]) < PERIL.near) o.calm = round((o.calm ?? 1) * k * 100) / 100;
  }
  // ---------------------------------------------------------------- those who live nowhere
  #spots() {
    return this.w.set.roam.spots;
  }
  #nearest(at) {
    return this.#spots().reduce((a, q, i, l) => (hypot(q[0] - at[0], q[1] - at[1]) < hypot(l[a][0] - at[0], l[a][1] - at[1]) ? i : a), 0);
  }
  fared(f, at, won, goods, dead) {
    if (!this.w.set.roam?.folks?.includes(f)) return;
    this.#learns(f, at, (won ? (goods ? 0.3 : 0.05) : -0.5) - 0.2 * dead);
  }
  #learns(f, at, much) {
    const F = this.w.s.folks[f],
      k = this.#nearest(at),
      v = clamp(this.#fancies(f, k) + much, -1, 1);
    (F.haunt ??= {})[k] = [round(v * 1000) / 1000 + 0, this.w.day];
  }
  #fancies(f, k) {
    const o = this.w.s.folks[f].haunt?.[k];
    return o ? o[0] * 0.5 ** ((this.w.day - o[1]) / PERIL.forget) : 0;
  }
  luck(f) {
    return clamp(sum(Object.keys(this.w.s.folks[f].haunt ?? {}), k => this.#fancies(f, k)), -1, 1);
  }
  #weighed(l, f, r) {
    let n = r * sum(l, f);
    for (const o of l) if ((n -= f(o)) < 0) return o;
    return l.at(-1);
  }
  // Which of them comes now, or nobody: those who were beaten here have told the others.
  comes(l) {
    const f = this.#weighed(l, k => 1 + 0.8 * this.luck(k), this.D.roll()),
      v = this.luck(f);
    return v < 0 && this.D.roll() < -0.8 * v ? null : f;
  }
  goes(f) {
    const k = this.#weighed([...this.#spots().keys()], i => Math.exp(2.5 * this.#fancies(f, i)), this.D.roll()),
      way = this.w.set.roam.along?.[k];
    if (!way) return this.#spots()[k];
    // somewhere on that road, not always at the same tree
    return [...way[Math.floor(way.length * (0.25 + 0.5 * this.D.roll()))]];
  }
}
