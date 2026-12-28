// Where the dead go, who comes to see them, and the house people have put up for what they believe. Everybody who is buried here has lived in this
// record, except for a few worn stones from before it, which nobody can read any more. A church is not of any one religion: it belongs to whatever belief
// (faith.js) raised it or took it over, and it is kept as well as that is: full on its day, or half empty with holes in the roof.
// Only where rest.graves is set (begin): the sixty of lives/ were measured without it. Chance comes from a stream of its own.
import { begin as rite, odd } from '../base/rites.js';

const YEAR = 96,
  WEEK = 8, // days between two services
  LINE = 4, // plots side by side
  PLOTS = 64, // as many as a yard has: base/graves.js draws them where plot() says
  WORN = 7, // stones from before anybody's time
  STONE = 6, // coin for a carved one
  SPARE = 30, // for a house that has this much
  RAISE = 20, // what those who raise a church put together
  FULL = 6; // so many at a service, and the place is looked after
const id = (x, y) => +x.slice(1) - +y.slice(1),
  part = v => Math.round(v * 100) / 100;

export class Graves {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get s() {
    return this.L.rest?.graves ?? null;
  }
  get on() {
    return !!this.s;
  }
  chance() {
    return this.L.chance('graves');
  }
  // at: { town: [x, z], village: [x, z] }, the middle of each yard; whoever has none there is not buried anywhere. The market place has had a church for longer than anybody can say.
  begin(at) {
    const { L, b } = this;
    if (this.on) return;
    const s = (L.rest.graves = { seen: b.w.events.length, yards: {} });
    for (const k of ['town', 'village'])
      if (at[k]) s.yards[L.at[k]] = { at: at[k], graves: [], church: null, today: { visits: [], burial: null, service: null } }; // prettier-ignore
    for (const place in s.yards) {
      const y = s.yards[place];
      for (let i = 0; i < WORN; i++)
        y.graves.push({ p: null, n: Math.floor(i / 2) * 5 + (i % 2), day: b.day - Math.round((40 + 60 * this.chance()) * YEAR), mark: 'stone', near: [], last: null, flowers: null }); // prettier-ignore
    }
    const dead = b.w.people.filter(p => p.dead !== null && !p.counted?.length);
    for (const p of dead.sort((x, y) => x.dead - y.dead || id(x.id, y.id))) this.#lay(p.id, p.dead, false);
    if (s.yards[L.at.town] && L.faith.on) this.#old(L.at.town);
  }
  yard(place) {
    return this.s?.yards[place] ?? null;
  }
  // The belief a church belongs to, or null: nobody comes any more.
  of(place) {
    const c = this.yard(place)?.church,
      x = c && this.L.faith.belief(c.belief);
    return x && x.end === null ? x : null;
  }

  // ---- a church that was there before all this. Whoever began it is dead and lies beside it; how many still hold to it is chance.
  #old(place) {
    const { L, b } = this,
      y = this.yard(place),
      first = y.graves.filter(g => g.p).map(g => g.p).sort((p, q) => b.get(p).born - b.get(q).born || id(p, q))[0]; // prettier-ignore
    if (!first) return;
    const day = Math.round(Math.min(b.get(first).dead - 2 * YEAR, b.get(first).born + 34 * YEAR)),
      like = { trade: L.home(first) ? null : b.get(b.members(place)[0]).trade, ...L.temper(first), dead: this.chance() < 0.3 }; // prettier-ignore
    let r;
    for (let i = 0; i < 12; i++) if (odd((r = rite(() => this.chance(), 'grief', like))) < 0.24) break; // what has lasted is seldom strange to anybody
    Object.assign(r, { where: 'church', who: null });
    const strong = 0.25 + 0.65 * this.chance(), // from a few old people to nearly everybody
      minds = {};
    for (const p of L.grown()) {
      const share = strong * (b.place(p) === place ? 1 : 0.4) + Math.min(0.2, L.age(p) / 400);
      if (this.chance() < share) minds[p] = part(0.3 + 0.5 * this.chance());
    }
    const x = L.faith.keeps({ by: first, place, day, rite: r, minds }),
      n = Object.keys(minds).filter(p => b.place(p) === place).length,
      cared = part(Math.min(1, n / (1.7 * FULL)));
    x.shrine = { place, at: y.at };
    y.church = { belief: x.id, sign: r.to, day, by: first, why: x.why, done: 1, cared, empty: cared < 0.3 };
  }

  // ---- a day
  step() {
    if (!this.on) return;
    const { L, b, s } = this;
    for (const place in s.yards) s.yards[place].today = { visits: [], burial: null, service: null };
    for (const e of b.w.events.slice(s.seen)) if (e.kind === 'died' && e.to) this.#lay(e.to, b.day, true, e.place); // prettier-ignore
    for (const place in s.yards) {
      const y = s.yards[place];
      this.#visits(place, y);
      if (y.church) this.#house(place, y);
      if (b.day % WEEK === 3 && L.faith.on) this.#raise(place, y);
    }
    s.seen = b.w.events.length;
  }

  // Somebody is laid to rest where they lived, or, if they died on the road or out in the wood, where those are who miss them. Beside their own, if there is room.
  #lay(p, day, fresh, died = null) {
    const { L, b, s } = this,
      close = L.people()
        .filter(q => q !== p)
        .map(q => ({ q, v: L.kin.of(q, p)?.near ?? (b.get(p).wed.some(w => w.who === q) ? 0.7 : 0) }))
        .filter(o => o.v > 0.45 || (fresh && L.feel(o.q, p) > 0.4))
        .sort((x, y) => y.v - x.v || id(x.q, y.q))
        .map(o => o.q),
      was = b.get(p).homes.at(-1)?.who,
      lived = died ?? (was && b.get(was).places.at(-1)?.who),
      place = [lived, ...close.map(q => b.place(q)), L.at.town].find(x => x && s.yards[x]);
    if (!place || Object.values(s.yards).some(y => y.graves.some(g => g.p === p))) return;
    const { graves, today } = s.yards[place],
      taken = new Set(graves.map(g => g.n)),
      free = n => n >= 0 && n < PLOTS && !taken.has(n),
      kin = graves.filter(
        g => g.p && (L.kin.of(p, g.p)?.near >= 0.5 || b.get(p).wed.some(w => w.who === g.p)),
      );
    let n = kin.flatMap(g => [g.n + 1, g.n - 1].filter(k => free(k) && Math.floor(k / LINE) === Math.floor(g.n / LINE)))[0]; // prettier-ignore
    for (let k = 0; n === undefined && k < PLOTS; k++) if (free(k) && (k % LINE || k > PLOTS - 9)) n = k; // a gap in each line, for somebody's husband or wife
    for (let k = 0; n === undefined && k < PLOTS; k++) if (free(k)) n = k;
    if (n === undefined) {
      // The same ground is used again.
      const old = graves.reduce((a, g) => (g.day < a.day ? g : a));
      n = old.n;
      graves.splice(graves.indexOf(old), 1);
    }
    const house = close.map(q => L.home(q)).find(h => h && L.has(h, 'coin') >= SPARE) ?? null,
      stone = fresh ? !!house : close.some(q => (b.get(L.home(q)).more?.wealth ?? 0) > 34);
    if (fresh && stone) L.leaves(house, 'coin', STONE);
    graves.push({ p, n, day, mark: stone ? 'stone' : close.length ? 'board' : 'cairn', near: close.slice(0, 8), last: null, flowers: null }); // prettier-ignore
    if (fresh) {
      const who = L.people().filter(q => b.place(q) === place && !b.get(q).ill && L.age(q) > 4 && (close.includes(q) || L.feel(q, p) > 0.15)); // prettier-ignore
      today.burial = { n, p, who: who.slice(0, 14) };
    }
  }
  // Those who miss somebody come by: often at first, then on the day of it, every year. Only the last time is remembered.
  #visits(place, y) {
    const { L, b } = this,
      busy = new Set(y.today.burial?.who),
      warm = b.day % YEAR >= 44 || b.day % YEAR < 12;
    for (const g of y.graves) {
      if (!g.p || !g.near.length || b.day === g.day) continue;
      const old = b.day - g.day,
        often = old % YEAR === 0 ? 0.75 : old < 16 ? 0.3 : old < YEAR ? 0.06 : 0.012;
      for (const q of g.near) {
        if (!b.is(q) || b.place(q) !== place || busy.has(q) || b.get(q).ill || L.age(q) < 5) continue;
        if (this.chance() > often) continue;
        busy.add(q);
        y.today.visits.push({ q, n: g.n });
        g.last = [q, b.day];
        if (warm) g.flowers = b.day;
      }
    }
  }
  // Somebody who is not of here lays something down.
  honours(place, n) {
    const g = this.yard(place)?.graves.find(x => x.n === n);
    if (!g) return null;
    g.flowers = this.b.day;
    // Whoever of the family is there today sees it; the others are told.
    for (const q of g.near)
      if (this.b.is(q) && this.L.you && this.b.place(q) === place) this.L.shift(q, this.L.you, 0.05, null, 0.02); // prettier-ignore
    return g;
  }

  // ---- the church. Once a week whoever holds to it comes, and what is not visited is not mended either.
  #house(place, y) {
    const { L, b } = this,
      c = y.church,
      x = this.of(place);
    if (x) {
      x.rite.where = 'church'; // whatever else about it has changed
      c.sign = x.rite.to;
    }
    if (c.done < 1) {
      const n = x ? L.faith.believers(x, 0.2).filter(p => b.place(p) === place).length : 0;
      c.done = Math.min(1, part(c.done + Math.min(0.03, n / 400)));
      if (!n) c.empty = true;
      return;
    }
    if (b.day % WEEK) return;
    const who = x ? L.faith.believers(x, 0.15).filter(p => b.place(p) === place && !b.get(p).ill && this.chance() < 0.3 + 0.8 * x.minds[p]) : []; // prettier-ignore
    if (who.length > 1) y.today.service = { who, when: x.rite.when === 'dawn' ? 'dawn' : 'dusk' };
    c.cared = part(c.cared + (Math.min(1, who.length / FULL) > c.cared ? 0.04 : -0.02));
    c.cared = Math.min(1, Math.max(0, c.cared));
    if (!c.empty && c.cared < 0.22) this.#told('fellempty', place, { by: null, c });
    else if (c.empty && c.cared > 0.5) this.#told('reopened', place, { by: L.faith.head(x), c });
    c.empty = c.empty ? c.cared <= 0.5 : c.cared < 0.22;
  }
  #told(kind, place, { by, c, n }) {
    const { b, L } = this,
      e = b.tell(kind, { by, place, n, why: [c.why].filter(Boolean), w: 2, more: { to: c.sign } });
    for (const q of L.grown()) if (b.place(q) === place) L.hear(q, e);
    return e;
  }
  // What has lasted wants a roof. It takes over a church that stands empty, or puts up one where there is none.
  #raise(place, y) {
    const { L, b } = this,
      { faith } = L,
      c = y.church;
    if (c && !c.empty) return;
    for (const x of faith.beliefs) {
      const g = faith.group(x);
      if (x.shrine || faith.yours(x.by) || !(x.custom === place || (g && !g.more.wild && !g.more.forbidden && b.day - g.since > YEAR && faith.whereof(x) === place))) continue; // prettier-ignore
      const l = faith.believers(x, 0.3).filter(p => b.place(p) === place);
      if (l.length < 5) continue;
      const by = faith.head(x);
      if (!b.is(by)) continue;
      if (!c) {
        const homes = [...new Set(l.map(p => L.home(p)))].sort((h, k) => L.has(k, 'coin') - L.has(h, 'coin') || id(h, k)); // prettier-ignore
        if (homes.reduce((n, h) => n + Math.floor(L.has(h, 'coin') / 3), 0) < RAISE) continue;
        for (let left = RAISE, i = 0; left > 0; i++) {
          const n = Math.min(left, Math.floor(L.has(homes[i], 'coin') / 3));
          if (n) L.leaves(homes[i], 'coin', n);
          left -= n;
        }
      }
      y.church = { belief: x.id, sign: x.rite.to, day: c?.day ?? b.day, by, why: x.why, done: c?.done ?? 0, cared: c ? 0.45 : 1, empty: false }; // prettier-ignore
      y.church.why = this.#told(c ? 'tookover' : 'raised', place, { by, c: y.church, n: l.length });
      x.shrine = { place, at: y.at };
      x.rite = { ...x.rite, where: 'church' };
      return;
    }
  }
}
