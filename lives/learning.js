// Children who go to a master to learn, in the two places. Nobody is chosen for it: a child of thirteen or so, from a house with too little on the table or too
// many round it, goes to live where something is made. From then on they sweep, carry, watch and spoil things, and what comes of it lies with the two of them:
// a master who was beaten as a child beats, or has sworn never to; a bad week makes it worse; whoever has had enough and dares to runs home, and is let in or not.
// Whoever stays knows the trade in the end. Then they marry out of that house and take the trade along, are there when the master dies, or go where it is wanted.
// The same as on the streets of the cities (hinterland/js/street/apprentices.js), by the rules of this book: what they feel is in `ties` and marked.js, not here.
//   rest.learning = { of: { p: { trade, at: the house, from: the house they come from, since, done: the day they knew it } }, knows: { p: { trade: 0 to 1 } } }
//   ... shops: { house: { t: the trade, p: whoever works there, at: the place } }, had: { place: [the trades there have been] } }
// What becomes of a shop when whoever works there is dead, gone or old: #shops() below, by the rule in base/succession.js. A trade belongs to somebody who knows it,
// not to the walls: a child who grew up in it, whoever learned there, a widow, a niece, or somebody in the same place who buys it. Or nobody, and it is shut.
// Only after begin(). How it is told: tell.js, and hinterland/js/village/said.js.
import { hash } from '../base/random.js';
import { FIT, custom, follows } from '../base/succession.js';

export const TAUGHT = ['smith', 'weaver', 'miller', 'innkeeper', 'builder', 'woodcutter', 'fisher', 'baker'];
// How many of each there is work for among a hundred people. The bakers are chosen otherwise (days.js).
const SHOPS = { smith: 1.5, weaver: 5, miller: 1.3, innkeeper: 1.5, builder: 4, woodcutter: 5, fisher: 4 },
  PRICE = 15; // coins, where there is somebody left to pay
const YEAR = 96,
  LONG = 2.6 * YEAR, // days until somebody knows a trade, more or less
  YOUNG = 12,
  LATE = 17, // too old to begin
  FEE = 12, // coins, from those who have them
  id = (x, y) => +x.slice(1) - +y.slice(1),
  { max } = Math,
  cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  round = v => Math.round(v * 1e4) / 1e4;

export class Learning {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  begin() {
    this.L.rest.learning ??= { of: {}, knows: {} };
  }
  get s() {
    return this.L.rest?.learning ?? null;
  }
  // What is made in a house, if somebody could learn it there.
  trade(h) {
    const t = this.L.rest.bakers.includes(h) ? 'baker' : this.b.get(h).trade;
    return TAUGHT.includes(t) ? t : null;
  }
  // { trade, at, from, since, done } of somebody who learns, or null.
  of(p) {
    return this.s?.of[p] ?? null;
  }
  // How well somebody knows a trade, 0 to 1.
  skill(p, trade) {
    return this.s?.knows[p]?.[trade] ?? 0;
  }
  // Who teaches there: the head of the house, or the first of the family if that is somebody who came to learn.
  master(h) {
    const { L, b } = this,
      l = b.members(h).filter(p => !this.of(p) && L.age(p) >= 18),
      o = this.s?.shops?.[h];
    if (o && L.home(o.p) === h && o.t === this.trade(h) && b.is(o.p)) return o.p;
    return l.includes(L.head(h)) ? L.head(h) : (l.sort((x, y) => L.age(y) - L.age(x) || id(x, y))[0] ?? null);
  }
  #chance() {
    return this.L.chance('learning');
  }
  #tell(kind, o) {
    const { L, b } = this,
      e = b.tell(kind, o),
      near = new Set([o.by, o.to, ...(o.who ?? [])].filter(Boolean).map(p => L.home(p)));
    for (const p of L.people()) if (L.age(p) > 5 && near.has(L.home(p))) L.hear(p, e);
    return e;
  }
  #goes(p, h, e) {
    const { L, b } = this,
      was = L.home(p);
    b.settle(p, h, e, 'learns');
    if (was && was !== h) L.emptied(was, h, e);
  }

  // Somebody is home again who had learned here, or knows a trade (comesHome in days.js). { how: 'again' | 'taken' | 'new', what, of }, or null if it was never
  // theirs. again: they know by now that somebody else has the place.
  returns(p, again) {
    const { L, b, s } = this,
      o = s?.of[p],
      what = o?.trade ?? Object.entries(s?.knows[p] ?? {}).sort((x, y) => y[1] - x[1])[0]?.[0];
    if (!what || !L.home(p)) return null;
    const works = h => b.is(h) && b.members(h).length && this.trade(h) === what,
      others = h => Object.keys(s.of).find(q => q !== p && s.of[q].at === h && !s.of[q].done),
      here = b.place(p);
    if (o && !o.done && works(o.at) && !again) {
      const m = this.master(o.at),
        q = others(o.at);
      if (q) return (delete s.of[p], { how: 'taken', what, by: q, of: m });
      if (m && L.feel(m, p) > -0.1 && b.members(o.at).length < 9) {
        this.#goes(p, o.at, this.#tell('tookagain', { by: m, to: p, place: b.place(m), what, w: 2 }));
        return { how: 'again', what, by: m, of: m };
      }
    }
    delete s.of[p];
    const k = this.skill(p, what);
    // another house there that makes it and has nobody
    const h = L.rest.homes.find(h => works(h) && b.place(h) === here && h !== L.home(p) && !others(h) && this.master(h) && L.feel(this.master(h), p) > -0.1 && b.members(h).length < 8); // prettier-ignore
    if (k < 0.95 && h) {
      const m = this.master(h);
      this.#goes(p, h, this.#tell('tookagain', { by: m, to: p, place: here, what, w: 2 }));
      s.of[p] = { trade: what, at: h, from: L.home(p), since: b.day };
      return { how: 'new', what, by: m, of: m };
    }
    // nobody there makes it any more, and they know how
    if (k > 0.55 && !L.rest.homes.some(h => works(h) && b.place(h) === here) && L.head(L.home(p)) === p) {
      const at = L.home(p);
      this.#opens(p, what);
      return { how: 'new', what };
    }
    return { how: 'new', what: 'the fields' };
  }

  // ---- a day
  step() {
    if (!this.s) return;
    const { L, b, s } = this;
    this.#shops();
    for (const p of Object.keys(s.of)) if (b.is(p)) L.home(p) && this.#one(p, s.of[p]); else delete s.of[p]; // prettier-ignore
    for (const p of Object.keys(s.knows)) if (!b.is(p)) delete s.knows[p]; // who is away may come back, and hands do not forget
    this.#seek();
  }
  #one(p, o) {
    const { L, b, s } = this,
      h = L.home(p);
    // married, sent away, or gone to live elsewhere: what they know they keep
    if (h !== o.at) return void delete s.of[p];
    const m = this.master(h);
    if (!m) return this.#alone(p, o);
    if (this.trade(h) !== o.trade) return this.#ends(p, o);
    if (b.get(p).ill || b.get(m).ill || L.marked.low(p) || L.marked.low(m)) return;
    if (o.done) {
      // whoever knows it and has nobody here to stay for looks for a place where it is wanted
      if (this.skill(p, o.trade) >= 1 && this.#alive(p, o, m)) return;
      if (b.day - o.done > YEAR * (0.8 + 0.6 * L.feel(p, m)) && L.job(p) === null && this.#chance() < 0.02 && L.goesOff(p, 'a trade', [])) delete s.of[p]; // prettier-ignore
      return;
    }
    const quick = 0.7 + 0.6 * hash(+p.slice(1), 11, 971),
      k = (s.knows[p] ??= {});
    k[o.trade] = round(cap((k[o.trade] ?? 0) + (quick * (0.8 + 0.4 * L.temper(m).kind)) / LONG));
    if (k[o.trade] >= 1) {
      o.done = b.day;
      return void this.#tell('learned', { by: p, to: m, place: b.place(p), what: o.trade, w: 2 });
    }
    if (this.#chance() < 0.035 * (1.15 - k[o.trade])) this.#spoils(p, o, m, k);
    const f = L.feel(p, m);
    if (f < -0.05 && this.#chance() < (0.02 - 0.15 * f) * (0.4 + L.temper(p).bold)) this.#runs(p, o, m);
  }
  // Something is spoiled. What the master does about it depends on what they are, on what sort of week it is, and on what was once done to them.
  #spoils(p, o, m, k) {
    const { L, b } = this,
      h = o.at,
      t = L.temper(m),
      was = b.w.events.some(e => e.kind === 'beat' && e.to === m),
      week = 0.12 * Math.min(3, L.rest.hungry[h] ?? 0) + (L.has(h, 'coin') < 10 ? 0.2 : 0),
      once = was ? (hash(+m.slice(1), 12, 971) < 0.5 ? 0.3 : -0.5) : 0, // it goes on, or it ends here
      anger = 0.95 * (1 - t.kind) + week + once - 0.5 * L.feel(m, p) - 0.15,
      what = { by: m, to: p, place: b.place(h), what: o.trade, w: 1 };
    if (this.#chance() < anger) o.why = this.#tell('beat', { ...what, why: o.why ? [o.why] : [], w: 2 });
    else {
      k[o.trade] = round(cap(k[o.trade] + 0.006, 0, 0.999));
      if (t.kind > 0.5) this.#tell('shown', what);
    }
  }
  // Away in the night, home; and not everybody opens the door: there was a mouth less to feed.
  #runs(p, o, m) {
    const { L, b, s } = this,
      why = o.why ? [o.why] : [],
      home = b.is(o.from) && L.rest.homes.includes(o.from) && b.members(o.from).length ? o.from : null;
    if (home) {
      const q = L.head(home),
        asks = { by: q, to: p, place: b.place(home), what: o.trade, why, w: 2 };
      if (L.temper(q).kind + L.feel(q, p) > 0.55 + 0.1 * Math.min(3, L.rest.hungry[home] ?? 0)) {
        const e = this.#tell('ranhome', asks);
        L.hear(m, e);
        delete s.of[p];
        return this.#goes(p, home, e);
      }
      this.#tell('sentback', asks);
      o.why = null;
      return;
    }
    if (L.goesOff(p, 'a master', why)) delete s.of[p];
  }
  // The master is dead, and nobody of the family is left. Whoever knows enough goes on there; the others go home.
  #alone(p, o) {
    const { L, b, s } = this,
      all = b.members(o.at).filter(q => this.of(q)).sort((x, y) => this.skill(y, o.trade) - this.skill(x, o.trade) || id(x, y)); // prettier-ignore
    if (p === all[0] && this.skill(p, o.trade) > 0.55 && L.age(p) >= 15) {
      delete s.of[p];
      return void this.#tell('tookshop', { by: p, place: b.place(p), what: o.trade, w: 3 });
    }
    if (this.master(o.at)) return; // one of those who learned here has it now
    this.#ends(p, o);
  }
  // There is nothing to learn here any more.
  #ends(p, o) {
    const { L, b, s } = this;
    delete s.of[p];
    if (b.is(o.from) && L.rest.homes.includes(o.from) && b.members(o.from).length && o.from !== L.home(p))
      this.#goes(p, o.from, null);
  }

  // ---- the shops themselves
  // What a new household of these two lives by: what one of them knows, if there is work for one more; else the land, or whatever their people did that needs no master.
  lives(p, q, was) {
    const { b, s } = this;
    if (!s?.shops) return was === 'baker' ? 'farmer' : was;
    const at = b.place(p),
      l = Object.keys(SHOPS).filter(t => t !== 'miller' && max(this.skill(p, t), this.skill(q, t)) >= FIT); // prettier-ignore
    l.sort((x, y) => this.#work(y, at) - this.#work(x, at));
    if (l[0] && this.#work(l[0], at) > 0.3) return l[0];
    return was in SHOPS || was === 'baker' ? 'farmer' : was;
  }
  // Does one of these two work in a shop there, which cannot be carried to another house?
  keeps(h, p, q) {
    const o = this.s?.shops?.[h];
    return !!o && (o.p === p || o.p === q);
  }
  // How much there is to do for one more of a trade, 0 to 1.
  #work(t, place) {
    const { L, b } = this,
      has = {};
    let folk = 0;
    for (const h of L.rest.homes) {
      if (!b.is(h) || b.place(h) !== place) continue;
      const n = b.members(h).length,
        k = b.get(h).trade;
      folk += n;
      if (n) has[k] = (has[k] ?? 0) + 1;
    }
    return custom(t, SHOPS, has, folk);
  }
  #knows(p, t, n) {
    const k = (this.s.knows[p] ??= {});
    k[t] = round(cap(max(k[t] ?? 0, n)));
  }
  #opens(p, t) {
    const { L, b, s } = this,
      at = L.home(p),
      e = this.#tell('openedup', { by: p, place: b.place(p), what: t, w: 3 });
    b.get(at).trade = t;
    if (s.shops) s.shops[at] = { t, p, at: b.place(at) };
    L.house(at, e);
    return e;
  }
  #shops() {
    const { L, b, s } = this,
      first = !s.shops,
      homes = L.rest.homes.filter(h => b.is(h) && b.members(h).length);
    if (first) Object.assign(s, { shops: {}, had: {} });
    for (const h of homes) {
      const t = b.get(h).trade;
      if (!(t in SHOPS)) continue;
      const own = b.members(h).filter(p => !this.of(p)),
        had = (s.had[b.place(h)] ??= []);
      if (!had.includes(t)) had.push(t);
      if (s.shops[h]?.t !== t) {
        // new here, or from the days before anybody asked: whoever knows it best, and else the head of the house does
        const p = own.filter(p => L.age(p) >= 15).sort((x, y) => this.skill(y, t) - this.skill(x, t) || id(x, y))[0]; // prettier-ignore
        if (!p) continue;
        const m = this.skill(p, t) >= FIT ? p : own.includes(L.head(h)) ? L.head(h) : p;
        this.#knows(m, t, 1);
        s.shops[h] = { t, p: m, at: b.place(h) };
        for (const q of own) if (q !== m && L.age(q) >= 12) this.#knows(q, t, cap((L.age(q) - 11) / 9, 0, 0.8)); // prettier-ignore
        continue;
      }
      // those who grow up in it, or marry into it, see every day how it is done
      for (const p of own)
        // and whoever had to take it over too early learns it by doing it
        if (L.age(p) >= 12 && this.skill(p, t) < 1)
          this.#knows(p, t, this.skill(p, t) + (L.age(p) < 20 ? 0.8 : 0.4) * (0.7 + 0.6 * hash(+p.slice(1), 11, 971)) / LONG); // prettier-ignore
    }
    for (const h of Object.keys(s.shops)) this.#goesOn(h, s.shops[h]);
    this.#wanted();
  }
  // Somebody has learned it. They stay where the master is getting old and has nobody of their own, or begin for themselves where there is work for one more.
  #alive(p, o, m) {
    const { L, b, s } = this;
    if (L.age(m) >= 50 && !b.members(o.at).some(q => q !== m && !this.of(q) && L.age(q) < 45 && this.skill(q, o.trade) >= FIT)) return true; // prettier-ignore
    const home = o.from;
    if (o.trade === 'miller' || b.day - o.done < 30 || L.age(p) < 18 || !(o.trade in SHOPS)) return false;
    if (!b.is(home) || !L.rest.homes.includes(home) || !b.members(home).length || b.members(home).length > 6 || b.get(home).trade in SHOPS || L.rest.bakers.includes(home) || L.poor.is(home)) return false; // prettier-ignore
    if (this.#work(o.trade, b.place(home)) < 0.45 || this.#chance() > 0.02) return false;
    delete s.of[p];
    this.#goes(p, home, null);
    this.#opens(p, o.trade);
    return true;
  }
  // Is whoever works there still there? If not, or if they are old and somebody could: who has it now?
  #goesOn(h, o) {
    const { L, b, s } = this,
      open = b.is(h) && b.members(h).length > 0;
    if (open && b.get(h).trade !== o.t) return void delete s.shops[h];
    const there = open && b.is(o.p) && L.home(o.p) === h,
      old = there && L.age(o.p) >= 62 && !L.job(o.p) && this.#chance() < 0.004;
    if (there && !old) return;
    // whoever has married into another house takes it along, if that is a house of the same place where nothing is made and there is nobody behind who could go on
    const now = b.is(o.p) && L.home(o.p);
    if (
      now &&
      now !== h &&
      b.place(now) === o.at &&
      L.rest.homes.includes(now) &&
      !(b.get(now).trade in SHOPS) &&
      !L.rest.bakers.includes(now) &&
      !(open && b.members(h).some(p => this.skill(p, o.t) >= FIT))
    ) {
      // prettier-ignore
      delete s.shops[h];
      if (open) b.get(h).trade = 'farmer';
      b.get(now).trade = o.t;
      s.shops[now] = { t: o.t, p: o.p, at: o.at };
      return;
    }
    const place = o.at,
      as = p => {
        const learned = b.w.events.some(e => e.kind === 'learned' && e.by === p && e.to === o.p);
        return L.kin.wed(p) === o.p ? 'spouse' : L.kin.children(o.p).includes(p) ? 'child' : this.of(p)?.at === h || learned ? 'apprentice' : L.kin.blood(o.p, p)?.near > 0.1 || L.home(p) === h ? 'kin' : 'buyer'; // prettier-ignore
      },
      can = p => ({ id: p, as: as(p), age: L.age(p), skill: this.skill(p, o.t), feels: L.feel(o.p, p), coin: L.has(L.home(p), 'coin') }), // prettier-ignore
      r = () => this.#chance(),
      work = open ? cap(this.#work(o.t, b.place(h)) + 0.35) : 0.5,
      inside = open ? b.members(h).filter(p => p !== o.p) : [],
      hand = inside.some(p => this.skill(p, o.t) >= FIT);
    let c = follows(inside.map(p => ({ ...can(p), hand })), { custom: work, old, r }); // prettier-ignore
    if (old && !c) return; // they go on, for who else would
    if (!c) {
      // somebody from another house, who knows it and has no shop
      const l = L.people().filter(p => {
        const q = L.home(p);
        return q && q !== h && b.place(p) === place && L.rest.homes.includes(q) && L.age(p) >= 15 && this.skill(p, o.t) >= FIT && !(b.get(q).trade in SHOPS) && !L.rest.bakers.includes(q) && !L.poor.is(q); // prettier-ignore
      });
      c = follows(l.map(can), { custom: work, price: open ? PRICE : 0, r });
    }
    const why = b.w.events.findLast(e => (e.kind === 'died' && e.to === o.p) || (['wentoff', 'wed', 'banished'].includes(e.kind) && (e.by === o.p || e.to === o.p))), // prettier-ignore
      on = why ? [why.id] : [],
      more = { as: c?.as, of: o.p, ...(old && { old: 1 }) };
    delete s.shops[h];
    if (c) {
      const own = L.home(c.id);
      delete s.of[c.id];
      if (own !== h) {
        if (open) {
          if (c.as === 'buyer') b.take(own, h, 'coin', Math.min(PRICE, Math.floor(L.has(own, 'coin'))));
          b.get(h).trade = 'farmer';
        }
        b.get(own).trade = o.t;
      }
      s.shops[own] = { t: o.t, p: c.id, at: b.place(own) };
      const e = this.#tell('tookshop', { by: c.id, to: o.p, place: b.place(c.id), what: o.t, why: on, w: 3, more }); // prettier-ignore
      if (own !== h) L.house(own, e);
      return;
    }
    if (open) b.get(h).trade = 'farmer';
    this.#tell('shutshop', { by: open ? L.head(h) : o.p, to: o.p, place, what: o.t, why: on, w: 3, more: { of: o.p, for: hand ? 'nobody would' : 'nobody could' } }); // prettier-ignore
  }
  // There is nobody left there who does it, and somebody who could: sooner or later they begin.
  #wanted() {
    const { L, b, s } = this;
    for (const place of Object.keys(s.had)) {
      if (this.#chance() > 0.03) continue;
      const t = s.had[place].filter(t => this.#work(t, place) > 0.7).sort((x, y) => this.#work(y, place) - this.#work(x, place))[0]; // prettier-ignore
      if (!t) continue;
      const p = L.grown()
        .filter(
          p =>
            b.place(p) === place &&
            this.skill(p, t) >= FIT &&
            L.age(p) >= 17 &&
            L.age(p) < 62 &&
            !this.of(p) &&
            !L.job(p) &&
            !L.poor.is(L.home(p)) &&
            L.rest.homes.includes(L.home(p)) &&
            !(b.get(L.home(p)).trade in SHOPS) &&
            !L.rest.bakers.includes(L.home(p)),
        ) // prettier-ignore
        .sort((x, y) => this.skill(y, t) - this.skill(x, t) || id(x, y))[0];
      if (p) this.#opens(p, t);
    }
  }

  // ---- those who want to
  room(h) {
    const { L, b } = this,
      l = b.members(h),
      m = this.trade(h) && this.master(h);
    return !!m && L.age(m) < 66 && !b.get(m).ill && !L.apart(m) && l.length < 7 && !l.some(p => this.of(p) && !this.of(p).done) && L.has(h, 'coin') >= 10 && !(L.rest.hungry[h] > 1); // prettier-ignore
  }
  #seek() {
    const { L, b } = this;
    for (const h of [...L.rest.homes]) {
      if (!b.is(h) || b.members(h).length < 3 || L.poor.is(h)) continue;
      for (const p of b.members(h)) {
        const age = L.age(p);
        if (age < YOUNG || age >= LATE || b.get(p).ill || p === L.head(h) || this.of(p) || L.job(p) || Object.values(this.s.knows[p] ?? {}).some(n => n >= 1)) continue; // prettier-ignore
        // where there is a trade already they learn that, and whoever is needed in the field stays
        const hungry = Math.min(3, L.rest.hungry[h] ?? 0),
          keen = this.trade(h) ? 0.001 : 0.004 + 0.02 * hungry + (b.members(h).length > 4 ? 0.012 : 0);
        if (this.#chance() > keen) continue;
        const to = this.#where(p, h);
        if (to) this.binds(p, to);
        break; // not two in one day
      }
    }
  }
  // Who takes a child: liked, and what the child itself has a hand for.
  #where(p, own) {
    const { L, b } = this;
    return L.rest.homes
      .filter(h => h !== own && this.room(h))
      .map(h => {
        const m = this.master(h);
        return [h, hash(+p.slice(1), this.trade(h).charCodeAt(0) * 7 + this.trade(h).length, 973) + 0.4 * L.temper(m).kind + L.feel(L.head(own), m) + L.feel(p, m) + this.#needs(h, m)]; // prettier-ignore
      })
      .filter(q => q[1] > 0.35)
      .sort((x, y) => y[1] - x[1] || id(x[0], y[0]))[0]?.[0];
  }
  // A master with nobody to go on after them asks for a child, and where there is enough of it already nobody sends one.
  #needs(h, m) {
    const { L, b } = this,
      t = this.trade(h);
    if (!(t in SHOPS)) return 0;
    return (
      (b.members(h).some(q => q !== m && L.age(q) < 30) ? 0 : 0.3) + 0.4 * (this.#work(t, b.place(h)) - 0.4)
    );
  }
  binds(p, h) {
    const { L, b, s } = this,
      from = L.home(p),
      trade = this.trade(h),
      fee = Math.min(FEE, Math.max(0, Math.floor(L.has(from, 'coin') - 20))),
      e = this.#tell('bound', { by: p, to: this.master(h), place: b.place(h), what: trade, n: fee, w: 2 }); // prettier-ignore
    if (fee) b.take(from, h, 'coin', fee);
    s.of[p] = { trade, at: h, from, since: b.day, done: null };
    this.#goes(p, h, e);
    return e;
  }
}
