// What people do about a road that kills them. Nobody makes it safer for them: they go by what they know, and try something, and it may not help.
// There is no number for how dangerous a road is. There are people, and each knows what they know:
//   s.fell[e]: a fight on the road that somebody still thinks of, { n: how many died, day, at: [x, z], of: the place they were from }.
//   s.people[id].fears[e]: what one of them makes of it, [how, much]. how: 0 they were there, 1 somebody of theirs died there, 2 they were told. much: 1 is how it was;
//     who tells it makes it more or less, and once people have been there and seen to it, it is less.
//   s.people[id].walked[road]: how often they came home from that road with nothing to tell. Whoever has done it for years swears that it is safe.
// What nobody came home to tell, nobody knows, but for those at home who wait: they know which road it was. It goes from mouth to mouth, first in the house, and with
// whoever is on the way. What was told is forgotten after a year and a half, what somebody saw after three, and whom they lost there never.
// From that comes dread: of a spot, of a road, 0 to 1, for each of them. Whoever dreads a road goes less often, by another way, with less on the cart, waits until somebody
// comes along, pays for it, or will not go at all. What a place does, those do who are most afraid, if it has reached them. They ask whoever is strong near by for guards, and pay for them, or are told no. They go and clear it themselves.
//   s.folks[id].haunt: how those who live nowhere have fared, { spot: [-1 to 1, day] }. Where they came away with something they come again, and where they were
//     beaten they keep off for a while. So a road is bad because of somebody, and becomes better only if somebody is beaten there.
// Part of base/world.js, which lends it its dice, its book and its parties (D). Everything that lasts is in `s`.
const { max, min, hypot, round, floor } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  sum = (l, f) => l.reduce((a, v) => a + f(v), 0);
// All there is to turn. Everything at 0 in TRIES and a place does nothing but know.
export const PERIL = {
  lasts: [288, 0, 144], // days until it is forgotten, by how they know; 0: never
  lost: 0.5, // who lost somebody there never thinks less of it than this
  sure: 0.04, // how much every time that nothing happened takes off, up to
  most: 0.5,
  tells: 0.03, // the chance in a day that one who knows tells one who does not, while it is news; no more than three of them are listened to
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
  #fades(e, how) {
    const f = this.w.s.fell?.[e];
    return !f ? 0 : how === 1 ? 1 : max(0, 1 - (this.w.day - f.day) / PERIL.lasts[how]);
  }
  #counts(p, e) {
    const [how, much] = p.fears[e],
      f = this.w.s.fell[e],
      v = (f.n ? PERIL.dead * f.n : PERIL.hurt) * much * this.#fades(e, how) * (1.3 - 0.6 * (p.bold ?? 0.5));
    return how === 1 ? max(PERIL.lost, v) : v;
  }
  #known(p) {
    return p.fears ? Object.keys(p.fears).filter(e => this.#fades(e, p.fears[e][0]) > 0) : [];
  }
  // What one of them thinks of a spot, or of a road. Nobody who lost somebody there is talked out of it by how often it went well.
  fears(p, [x, z]) {
    return min(1, sum(this.#known(p).filter(e => this.#near(e, x, z)), e => this.#counts(p, e)));
  }
  road(p, r) {
    const l = this.#known(p).filter(e => this.#beside(r, this.w.s.fell[e].at));
    if (!l.length) return 0;
    const v = sum(l, e => this.#counts(p, e));
    return min(1, l.some(e => p.fears[e][0] === 1) ? v : max(0, v - this.sure(p, r)));
  }
  sure(p, r) {
    return min(PERIL.most, (p.walked?.[r] ?? 0) * PERIL.sure);
  }
  // The worst of the roads on a way.
  way(p, path) {
    return max(0, ...path.map(l => this.road(p, l.road)));
  }
  #near(e, x, z) {
    const { at } = this.w.s.fell[e];
    return hypot(at[0] - x, at[1] - z) < PERIL.near;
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
  #grown(id) {
    return this.w.here(id).filter(p => this.w.age(p) > 15);
  }
  // What a place would do something about: where, how bad, and who says so. Those who are most afraid, a third of them, push it through; while only one or two know, that is nobody.
  worst(id) {
    const l = this.#grown(id),
      k = max(1, Math.ceil(l.length / 3));
    let b = null;
    for (const e of new Set(l.flatMap(p => this.#known(p)))) {
      const { at } = this.w.s.fell[e],
        all = l.map(p => [this.fears(p, at), p]).sort((a, b) => b[0] - a[0] || a[1].id - b[1].id),
        v = sum(all.slice(0, k), o => o[0]) / k;
      if (v > (b?.v ?? 0)) b = { v, at, e: +e, who: all[0][1] };
    }
    return b;
  }
  learns(p, e, how, much = 1) {
    const was = p.fears?.[e];
    if (was && was[0] <= how) return false;
    (p.fears ??= {})[e] = [how, round(clamp(much, 0.2, 1.4) * 100) / 100];
    return !was;
  }
  // They are home, or they are not: what c.fell says happened to them. Whoever was there knows; so do the house of the dead, and whoever they had.
  tells(c) {
    const { s, day } = this.w,
      back = c.who.map(i => s.people[i]).filter(p => p && !p.dead);
    for (const o of c.fell ?? []) {
      if (!back.length && !o.n) continue;
      (s.fell ??= {})[o.e] = { n: o.n, day: o.day, at: o.at, of: c.from };
      for (const p of back) this.learns(p, o.e, 0);
      for (const i of o.kin ?? []) if (s.people[i] && !s.people[i].dead) this.learns(s.people[i], o.e, 1);
    }
    for (const road of c.ways ?? [])
      for (const p of back) {
        const n = p.walked?.[road] ?? 0;
        (p.walked ??= {})[road] = c.fell ? n >> 1 : min(40, n + 1);
      }
    if (!back.length && c.watch && s.places[c.from]?.folk) {
      // nobody knows what it was
      const e = c.fell?.at(-1)?.e;
      if (e) for (const p of this.#grown(c.from)) this.learns(p, e, 2, 1.4);
    }
  }
  // Every day, in every place: from mouth to mouth. In the house at once.
  spreads(id) {
    const { w } = this,
      l = this.#grown(id).filter(p => w.age(p) > 10);
    for (const e of [...new Set(l.flatMap(p => this.#known(p)))].sort((a, b) => a - b)) {
      const know = l.filter(p => p.fears?.[e] && this.#fades(e, p.fears[e][0]) > 0),
        rest = l.filter(p => !p.fears?.[e]);
      if (!rest.length || w.day - w.s.fell[e].day > PERIL.lasts[2] / 2) continue;
      const k = 1 - (1 - PERIL.tells * (w.day - w.s.fell[e].day < 24 ? 1 : 0.2)) ** min(3, know.length);
      for (const p of rest) {
        const own = know.find(o => o.partner === p.id || o.parents?.includes(p.id) || p.parents?.includes(o.id));
        if (!own && this.D.roll() > k) continue;
        const from = own ?? know[floor(this.D.roll() * know.length)];
        this.learns(p, e, 2, from.fears[e][1] * (0.85 + 0.3 * this.D.roll()));
      }
    }
  }
  // Once a day: what nobody thinks of any more.
  forgets() {
    const { s } = this.w,
      held = new Set();
    if (!s.fell) return;
    for (const p of Object.values(s.people)) {
      if (!p.fears) continue;
      for (const e in p.fears) this.#fades(e, p.fears[e][0]) > 0 ? held.add(e) : delete p.fears[e];
      if (!Object.keys(p.fears).length) delete p.fears;
    }
    // what a party has to tell is not told yet, and is not in here
    for (const e in s.fell) if (!held.has(e)) delete s.fell[e];
  }
  // Two who meet, or a cart that comes in: somebody who knows tells those who are on the way, the innkeeper if there is one. Not those who cannot stand each other, and not at third hand.
  warns(l, to) {
    const { s } = this.w,
      a = l.filter(p => p && !p.dead && p.fears),
      b = to.filter(p => p && !p.dead && p.home);
    if (!a.length || !b.length || a[0].home === b[0].home || (s.folks[a[0].folk]?.regard[b[0].folk] ?? 0) < -0.3) return;
    const news = new Map();
    for (const p of a) for (const e of this.#known(p)) if (s.fell[e].n && s.fell[e].of === p.home && p.fears[e][1] >= 0.5) {
      const was = news.get(e);
      if (!was || (p.job === 'innkeeper') > (was.job === 'innkeeper') || (p.job === 'innkeeper') === (was.job === 'innkeeper') && p.fears[e][0] < was.fears[e][0]) news.set(e, p); // prettier-ignore
    }
    // it is written down where it is news to the place they are from, and not for everybody who hears it once more
    const old = new Set(this.w.at(b[0].home).flatMap(q => Object.keys(q.fears ?? {}))),
      more = [...news].filter(([e, p]) => b.filter(q => this.learns(q, e, 2, p.fears[e][1] * PERIL.told)).length && !old.has(e));
    if (!more.length) return;
    const [e, p] = more.at(-1);
    this.D.log('warned', { place: b[0].home, from: p.home, folk: b[0].folk, by: p.folk, who: [p.id, b[0].id], at: s.fell[e].at, n: sum(more, o => s.fell[o[0]].n) }, more.map(o => +o[0]), 1); // prettier-ignore
  }
  at(id) {
    return this.#grown(id);
  }
  // ---------------------------------------------------------------- a cart
  // Which of the merchants looks at a journey first: whoever is least afraid, where it makes a difference.
  sorts(m) {
    const v = new Map(m.map(p => [p, max(0, ...this.#known(p).map(e => this.fears(p, this.w.s.fell[e].at)))])),
      least = min(...v.values());
    return [...m.filter(p => v.get(p) < least + 0.3), ...m.filter(p => v.get(p) >= least + 0.3)];
  }
  // Once in a while is enough to say it.
  #says(p, what, days) {
    const { day } = this.w;
    if (day - (p.said?.[what] ?? -999) < days) return false;
    (p.said ??= {})[what] = day;
    return true;
  }
  // Who goes along with a cart, and with how much on it. Null: not today, they wait for somebody.
  sets(id, best, m, guards) {
    const { s, day } = this.w,
      q = s.places[id],
      [p] = m,
      d = this.way(p, best.path),
      others = this.#grown(id).filter(o => o !== p),
      why = o => this.#why(o, best.path),
      causes = why(p);
    // those who will have nothing to do with it, and somebody else has to
    for (const o of m.slice(1))
      if (this.way(o, best.path) > 0.5 && d < 0.35 && this.#says(o, 'no', 48))
        this.D.log('will not take that road', { place: id, folk: q.folk, to: best.to, who: [o.id, p.id], lost: why(o).some(e => o.fears[e][0] === 1) }, why(o), 1);
    if (d > 0.85 && causes.some(e => p.fears[e][0] === 1) && this.w.days(id) > 12) {
      if (this.#says(p, 'no', 48)) this.D.log('will not take that road', { place: id, folk: q.folk, to: best.to, who: [p.id], lost: true }, causes, 2);
      return null;
    }
    const near = others.filter(o => this.#close(p, o) && this.way(o, best.path) > 0.3),
      need = d > 0.12 ? 1 + round(2 * d) : 0, // besides whoever leads the horse
      who = [p, ...guards.filter(o => this.way(o, best.path) < 0.8).slice(0, max(need, best.guards))];
    // everybody is afraid of it but the one who has been doing it for years
    if (!need && best.path.some(l => this.sure(p, l.road) > 0.3)) {
      const o = [...near, ...others].find(o => this.way(o, best.path) > 0.35);
      if (o && this.#says(p, 'safe', 96)) causes.push(this.D.log('swears it is safe', { place: id, folk: q.folk, to: best.to, who: [p.id, o.id], n: max(...best.path.map(l => p.walked?.[l.road] ?? 0)) }, why(o), 1)); // prettier-ignore
    }
    if (d > 0.35 && m.length > 1 && this.way(m[1], best.path) < 0.8) who.splice(1, 0, m[1]); // two carts go together
    const free = others.filter(o => !who.includes(o) && !m.includes(o) && o.job !== 'leader' && o.job !== 'guard' && o.health > 0.7 && this.w.age(o) > 17 && this.w.age(o) < 60 && !this.w.small(o) && this.way(o, best.path) < 0.8); // prettier-ignore
    let fee = 0,
      enough = 1 + need;
    // a mother or father does not let a young one go alone, and asks somebody they trust
    const mine = this.w.age(p) < 22 && who.length === 1 && near.find(o => p.parents?.includes(o.id));
    if ((mine || (near.length && who.length < 1 + need)) && free.length) {
      const by = mine || near[0],
        l = free.filter(o => o !== by),
        o = l.length && l.reduce((a, b) => ((b.bold ?? 0.5) + (b.kind ?? 0.5) > (a.bold ?? 0.5) + (a.kind ?? 0.5) ? b : a));
      if (o && this.#says(by, 'asks', 24)) {
        const yes = this.D.roll() < 0.2 + 0.5 * (o.kind ?? 0.5) + 0.3 * (o.bold ?? 0.5) - 0.5 * this.way(o, best.path);
        causes.push(this.D.log('asked to go along', { place: id, folk: q.folk, to: best.to, who: [by.id, o.id, p.id], child: !!mine, yes }, why(by), 1));
        if (yes) {
          who.push(free.splice(free.indexOf(o), 1)[0]);
          enough = 2; // with them, they are let go
        }
      }
    }
    const lacks = enough - who.length;
    if (lacks > 0) {
      // for coin somebody goes sooner than for nothing; that much less is on the cart
      const pay = lacks * round(3 + 5 * d);
      if (q.coin > 40 && free.length >= lacks && this.D.roll() < 0.4) {
        const eager = o => (o.greed ?? 0.5) + (o.bold ?? 0.5),
          l = free.sort((a, b) => eager(b) - eager(a) || a.id - b.id).splice(0, lacks),
          [o] = l;
        who.push(...l);
        fee = pay;
        causes.push(this.D.log('paid to go along', { place: id, folk: q.folk, to: best.to, who: [p.id, o.id], n: pay, went: lacks }, why(p), 1));
      }
    }
    if (who.length < enough) {
      q.waits ??= { day };
      if (q.waits.e === undefined)
        q.waits.e = this.D.log('cart waits', { place: id, folk: q.folk, to: best.to, who: [p.id, ...(near[0] ? [near[0].id] : [])], held: !!near[0] }, why(p), 1);
      if (day - q.waits.day < PERIL.waits * (1 + d)) return null;
      // nobody with a spear. Somebody else goes along, if anybody will: who has little children is not asked
      while (who.length < enough && free.length) {
        const [o] = free.splice(floor(this.D.roll() * free.length), 1);
        if (this.D.roll() < 0.35 + 0.5 * (o.bold ?? 0.5)) who.push(o);
      }
    }
    delete q.waits;
    const less = 1 - 0.5 * d;
    return { who, less, fee, causes, load: Object.fromEntries(Object.entries(best.load).map(([g, n]) => [g, n * less])) };
  }
  // Husband or wife, a parent, a grown child.
  #close(p, o) {
    return o.partner === p.id || o.parents?.includes(p.id) || p.parents?.includes(o.id);
  }
  // What they have in mind when they think of that way.
  #why(p, path) {
    const { fell } = this.w.s,
      l = this.#known(p).filter(e => path.some(k => this.#beside(k.road, fell[e].at)));
    return l.sort((a, b) => fell[b].n - fell[a].n || fell[b].day - fell[a].day || a - b).slice(0, 3).map(Number); // prettier-ignore
  }
  // ---------------------------------------------------------------- doing something about it
  tries(id) {
    const { s, day } = this.w,
      q = s.places[id],
      b = this.worst(id);
    if (!b || b.v < 0.4) return;
    if (b.v > 0.6 && !(q.shuns && day - q.shuns.day < PERIL.lasts[2] / 2 && hypot(q.shuns.at[0] - b.at[0], q.shuns.at[1] - b.at[1]) < PERIL.near))
      q.shuns = { day, at: b.at, e: this.D.log('road feared', { place: id, folk: q.folk, who: [b.who.id], at: b.at }, [b.e], 2) };
    if (day < (q.tried ?? 0) || s.parties.some(c => c.watch && c.watch.by === id)) return;
    const own = this.#own(id, b.at);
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
  #own(id, at) {
    const { w } = this,
      all = w.here(id).filter(p => p.job !== 'leader' && p.health > 0.7 && w.age(p) > 17 && w.age(p) < 60 && !(this.fears(p, at) > 0.8 && (p.bold ?? 0.5) < 0.7)), // those who are not too afraid of it
      arms = all.filter(p => p.job === 'guard'),
      others = all.filter(p => p.job !== 'guard' && (p.bold ?? 0.5) > 0.4);
    return [...this.D.last(arms), ...this.D.last(others)].slice(0, max(0, all.length - 1));
  }
  // What the people of a place make of a spot, all in all.
  #feels(id, at) {
    const l = this.#grown(id);
    return l.length ? sum(l, p => this.fears(p, at)) / l.length : 0;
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
      yes = 0.25 + 0.6 * like(to) + 0.4 * this.#feels(to, b.at) + fee / 60 - 0.35 * (w.leader(o.folk)?.greed ?? 0.5) * (fee ? 0.3 : 1) - o.hunger;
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
    if (!c.who.length) return;
    // they beat somebody; it went both ways; they were driven off; they saw nobody
    const k = n > lost ? (dead ? 0.6 : 0.35) : n ? 0.8 : lost ? 1 : 0.85;
    // it goes round among those who live off such roads: this one is looked after, or it is not
    if (n !== lost) for (const f of this.w.set.roam?.folks ?? []) this.#learns(f, at, n > lost ? -PERIL.heard : PERIL.heard / 2);
    // everybody at home sees them come in. Whoever is away goes on thinking what they thought
    for (const p of this.#grown(by)) for (const e of this.#known(p)) if (this.#near(e, ...at)) p.fears[e][1] = round(p.fears[e][1] * k * 100) / 100; // prettier-ignore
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
