// Somebody who lives apart in the wood and makes medicine. Nobody is placed there: it is one of the people of the two places, who had enough reason to
// go (reasons), and keeps their name, their family and everything that was between them and the others. They gather what grows where it grows, brew
// from what they have, and go to the sick when somebody sends for them. Some send early, some too late, some never. What is said about them comes only
// from what has really happened: whom they made well, and who died in spite of the medicine.
// Only where rest.healer is set (begin): the sixty of lives/ were measured without it.
import { now } from '../record/form.js';

export const WANT = { flowers: 2, mushrooms: 1 }; // what one medicine takes
const YEAR = 96,
  PATCHES = 10, // places where something grows, every second one flowers
  AGAIN = 10, // days until there is something there again
  KEEP = 12, // handfuls of each that can be hung up to dry
  SHELF = 4, // medicines made ahead
  WALK = 3, // places looked at in a day
  EMPTY = 45, // days a hut stands empty before anybody else would go there
  NEEDED = ['miller', 'merchant', 'guard'], // houses that cannot be left empty
  id = (x, y) => +x.slice(1) - +y.slice(1),
  cap = (v, a, b) => Math.min(b, Math.max(a, v));
// When it grows, by the day of a year that begins with the harvest: flowers from spring to early autumn, mushrooms from late summer into winter.
export const grows = (what, day) => {
  const s = ((day % YEAR) + YEAR) % YEAR;
  return what === 'flowers' ? s >= 50 || s < 10 : s >= 74 || s < 32;
};

export class Healer {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  // at: where the hut stands, [x, z].
  begin(at) {
    const { b, L } = this;
    L.rest.healer ??= {
      id: null, // who it is
      hut: b.add('places', { name: 'the wood', kind: 'hut', at, since: b.day }).id,
      stock: { flowers: 0, mushrooms: 0 },
      made: 0,
      patches: Array.from({ length: PATCHES }, (_, i) => ({
        what: i % 2 ? 'mushrooms' : 'flowers',
        ready: 0,
      })),
      round: [], // the patches of today's walk, in order
      call: null, // who came for them today: { who, sick, place, empty }
      under: {}, // whom they are treating: { p: { ill, by } }
      sent: {}, // when a household was last there
      gone: null, // the day they died
      killed: null, // the event, where it was the traveller
    };
    L.rest.wild ??= [];
    if (!L.rest.wild.includes(this.s.hut)) L.rest.wild.push(this.s.hut); // whoever lives there still belongs to this world
  }
  get s() {
    return this.L.rest?.healer ?? null;
  }
  // Everybody else who is grown.
  #others() {
    return this.L.grown().filter(p => p !== this.s.id);
  }
  // Whoever it is now and alive, or null.
  get id() {
    const p = this.s?.id;
    return p && this.b.is(p) ? p : null;
  }
  #chance() {
    return this.L.chance('healer');
  }

  // ---- who goes to live there
  // What speaks for it, for somebody who is free to go: { v, reason, why }. Null for whoever is needed where they are.
  reasons(p) {
    const { L, b } = this,
      r = b.get(p),
      h = L.home(p),
      age = L.age(p),
      others = b.members(h).filter(q => q !== p);
    if (r.ill || now(r.wed) || L.job(p) || age < 24 || age > 66) return null;
    if (others.length ? !others.some(q => L.age(q) >= 18 && L.age(q) < 70) : NEEDED.includes(b.get(h).trade)) return null; // prettier-ignore
    if (L.kin.children(p).some(q => b.is(q) && L.age(q) < 14)) return null;
    // Those of their own whom an illness took.
    let grief = 0,
      why = null;
    for (const q of b.w.people) {
      if (q.dead === null || q.id === p) continue;
      const near = r.wed.some(x => x.who === q.id) ? 0.7 : (L.kin.blood(p, q.id)?.near ?? 0);
      if (near < 0.5 || b.day - q.dead > 14 * YEAR) continue;
      const e = b.w.events.find(x => x.kind === 'died' && x.to === q.id && x.day === q.dead);
      if (e ? e.what !== 'illness' : q.more?.of !== 'an illness') continue;
      const v = near * (1 - (b.day - q.dead) / (20 * YEAR));
      if (v > grief) [grief, why] = [v, e?.id ?? null];
    }
    const { kind, open } = L.temper(p),
      all = L.grown().filter(q => L.home(q) !== h),
      cold = all.filter(q => L.feel(q, p) < -0.15).length / Math.max(1, all.length),
      parts = { grief: 0.6 * grief, shunned: Math.min(0.45, 1.6 * cold), quiet: 0.35 * (1 - open) },
      reason = Object.keys(parts).sort((x, y) => parts[y] - parts[x])[0],
      v =
        parts.grief +
        parts.shunned +
        parts.quiet +
        0.2 * kind +
        (r.sex === 1 ? 0.3 : 0) +
        (age > 38 ? 0.1 : 0);
    return { v, reason, why: reason === 'grief' ? why : null };
  }
  #calling() {
    const { L } = this;
    if (this.#chance() > 0.05) return;
    const l = L.grown()
      .map(p => ({ p, o: this.reasons(p) }))
      .filter(x => x.o && x.o.v > 0.45)
      .sort((x, y) => y.o.v - x.o.v || id(x.p, y.p));
    if (l[0]) this.becomes(l[0].p, l[0].o.reason, l[0].o.why);
  }
  // They leave their house for the hut. False: there is a healer already, or they cannot go. Whoever is slow to trust what is strange draws back.
  becomes(p, reason, why = null) {
    const { L, b, s } = this;
    if (!s || this.id || !b.is(p) || !L.home(p) || L.job(p)) return false;
    const from = b.place(p),
      r = b.get(p),
      e = b.tell('withdrew', { by: p, place: from, why: [why].filter(Boolean), w: 2, more: { reason } }),
      was = L.home(p);
    if (b.members(was).length > 1) {
      const h = b.household({ line: r.line, folk: r.folk, trade: 'healer' }, s.hut, e);
      b.settle(p, h, e);
      L.rest.homes.push(h);
    } else {
      // whoever lived alone takes everything along, and the house is empty
      for (const t of b.w.things) if (now(t.live ?? []) === was) b.leave(t.id, 'live', was, e);
      b.move(was, s.hut, e);
      b.get(was).trade = 'healer';
    }
    r.wants = [];
    Object.assign(s, { id: p, gone: null, killed: null, call: null, round: [], under: {} });
    L.hear(p, e);
    for (const q of L.grown()) {
      if (b.place(q) !== from) continue;
      L.hear(q, e);
      const t = L.temper(q);
      if (!L.kin.of(q, p)) L.shift(q, p, -0.6 * (1 - t.open) * (1 - 0.6 * t.kind), e, -0.3 * (1 - t.open));
    }
    return true;
  }

  // ---- a day
  step() {
    const { L, b, s } = this;
    if (!s) return;
    s.call = null;
    s.round = [];
    for (const p in s.under) if (!b.is(p) || b.get(p).ill !== s.under[p].ill) delete s.under[p];
    if (!s.id) return this.#calling();
    if (!this.id) {
      s.gone ??= b.day;
      if (this.#sick().some(x => this.#asks(x)) || this.#chance() < 0.04) this.#found();
      if (b.day - s.gone > EMPTY) s.id = null;
      return;
    }
    if (b.get(s.id).ill) return; // nobody comes for the healer
    for (const x of this.#sick()) if (this.#asks(x)) { this.#goes(x); break; } // prettier-ignore
    if (!s.call) this.#gathers();
    if (s.made < SHELF && Object.keys(WANT).every(k => s.stock[k] >= WANT[k])) {
      for (const k in WANT) s.stock[k] -= WANT[k];
      s.made++;
    }
  }
  #gathers() {
    const { b, s } = this,
      short = k => s.stock[k] / WANT[k];
    s.round = s.patches
      .map((o, i) => ({ ...o, i }))
      .filter(o => o.ready <= b.day && grows(o.what, b.day))
      .sort((x, y) => short(x.what) - short(y.what) || x.ready - y.ready || x.i - y.i)
      .slice(0, WALK)
      .map(o => o.i)
      .sort((x, y) => x - y);
    for (const i of s.round) {
      s.patches[i].ready = b.day + AGAIN;
      const { what } = s.patches[i];
      s.stock[what] = Math.min(KEEP, s.stock[what] + 1);
    }
  }
  // Whoever is ill and has had nothing for it, the longest first.
  #sick() {
    const { L, b, s } = this;
    return L.people()
      .filter(p => p !== s.id && b.get(p).ill && !s.under[p] && b.day > b.get(b.get(p).ill).day)
      .map(p => ({ p, days: b.day - b.get(b.get(p).ill).day }))
      .sort((x, y) => y.days - x.days || id(x.p, y.p));
  }
  // Who would go, for somebody who is ill: one of the household, or else the neighbour who is fondest of them.
  #carer(p) {
    const { L, b } = this,
      fit = q => q !== p && !b.get(q).ill && L.age(q) >= 14 && !L.job(q),
      home = b.members(L.home(p)).filter(fit);
    if (home.length) return home.sort((x, y) => L.feel(y, p) - L.feel(x, p) || id(x, y))[0];
    return L.grown().filter(q => fit(q) && b.place(q) === b.place(p) && L.feel(q, p) > 0.2).sort((x, y) => L.feel(y, p) - L.feel(x, p) || id(x, y))[0] ?? null; // prettier-ignore
  }
  // Does anybody send for the healer today? It needs somebody to go, and the household to believe that it helps more than it harms.
  #asks(x) {
    const { L, b, s } = this,
      h = L.home(x.p),
      who = this.#carer(x.p);
    if (!who || b.day - (s.sent[h] ?? -99) < 3) return false;
    const head = b.get(L.head(h)).ill ? who : L.head(h),
      age = L.age(x.p),
      f = L.feel(head, s.id);
    if (f < -0.5) return false; // not over their threshold
    const v = 0.9 * f + 0.7 * (L.trust(head, s.id) - 0.45) + 0.04 * x.days + (age < 8 || age > 60 ? 0.12 : 0) + (b.place(x.p) === L.at.town ? 0.18 : 0.06); // prettier-ignore
    if (this.#chance() > cap(v, 0.01, 0.8)) return false;
    x.who = who;
    s.sent[h] = b.day;
    return true;
  }
  #goes({ p, who }) {
    const { L, b, s } = this,
      { ill } = b.get(p),
      e = b.tell('sentfor', { by: who, to: s.id, who: [p], place: b.place(p), why: [ill], w: 1 });
    L.hear(s.id, ill, { how: 'told', from: b.knows(who, ill) ? who : null, sure: 0.95 });
    for (const q of [s.id, who]) L.hear(q, e);
    s.call = { who, sick: p, place: b.place(p), empty: !s.made };
    if (!s.made) return; // nothing left on the shelf, and nothing to make it from
    s.made--;
    s.under[p] = { ill, by: s.id };
  }
  // Somebody came to the hut and nobody opened.
  #found() {
    const { L, b, s } = this,
      died = b.w.events.findLast(e => e.kind === 'died' && e.to === s.id),
      who = this.#others().filter(q => !b.get(q).ill).sort((x, y) => L.feel(y, s.id) - L.feel(x, s.id) || id(x, y))[0]; // prettier-ignore
    if (!who || b.knows(who, died.id)) return;
    L.hear(who, died.id);
    if (s.killed) L.hear(who, s.killed, { how: 'worked out', sure: 0.6, as: { by: null } });
  }

  // ---- what the medicine does. Asked by days.js for everybody who is ill, on every day.
  helps(p) {
    const u = this.s?.under[p];
    return !!u && u.ill === this.b.get(p).ill;
  }
  // They are up again. Those at home know whom they owe it to, and give what the house can spare.
  well(p, ill) {
    const { L, b, s } = this,
      u = s?.under[p];
    if (u?.ill !== ill) return;
    delete s.under[p];
    const e = b.tell('healed', { by: u.by, to: p, place: b.place(p), why: [ill], w: 2 }),
      [h, hers] = [L.home(p), L.home(u.by)];
    if (h) for (const q of b.members(h)) if (L.age(q) > 5) L.hear(q, e);
    if (u.by !== this.id) return;
    L.hear(u.by, e);
    if (!h || !hers) return; // one of the two has no house by now: out in the wood, or gone on
    const what = ['bread', 'eggs', 'cheese', 'flour', 'grain'].find(k => L.lasts(h) > 4 && L.has(h, k) >= 3);
    if (what) b.take(h, hers, what, 3);
    else if (L.has(h, 'coin') >= 12) b.take(h, hers, 'coin', 2);
  }
  // It was not enough. h: the household they are missing from.
  lost(p, h, died) {
    const { L, b, s } = this,
      u = s?.under[p];
    if (!u) return;
    delete s.under[p];
    const e = b.tell('lostone', { by: u.by, to: p, place: b.get(died).place, why: [died], w: 2 });
    for (const q of b.members(h)) if (L.age(q) > 5) L.hear(q, e);
    if (u.by === this.id) L.hear(u.by, e);
  }

  // ---- for whoever plays
  // They pick what grows at a place. False: there is nothing.
  picks(i) {
    const { b, s } = this,
      o = s?.patches[i];
    if (!o || !grows(o.what, b.day)) return false;
    const mine = s.round.indexOf(i);
    if (mine >= 0) {
      s.round.splice(mine, 1); // the healer comes too late today
      s.stock[o.what] = Math.max(0, s.stock[o.what] - 1);
    } else if (o.ready > b.day) return false;
    o.ready = b.day + AGAIN;
    return true;
  }
  // They bring some of it.
  given(got) {
    const { L, s } = this;
    let n = 0;
    for (const k in s.stock) {
      s.stock[k] += got[k] ?? 0;
      n += got[k] ?? 0;
    }
    if (n) L.did('gave', s.id, { what: 'herbs', n, w: 1, seen: 0 });
    return n;
  }
  // Whether there is a medicine to spare, and taking it.
  spare() {
    return !!this.id && this.s.made > 0;
  }
  sells() {
    if (!this.spare()) return false;
    this.s.made--;
    return true;
  }
  // The traveller gives somebody a medicine they carry.
  treats(p) {
    const { ill } = this.b.get(p);
    if (!this.s || !ill || this.s.under[p]) return false;
    this.s.under[p] = { ill, by: this.L.you };
    return true;
  }
  // The traveller has killed them. Nobody knows, until somebody comes to the door.
  slain() {
    const { L, b, s } = this;
    if (!this.id) return;
    s.killed = L.did('killed', s.id, { w: 3, seen: 0 });
    s.gone = b.day;
    b.die(s.id, { what: 'violence', why: [s.killed], place: s.hut });
    s.call = null;
    s.round = [];
  }
  // What the others make of them: who is for them and who is not, the strongest first, and the event it goes back to.
  standing() {
    const { L } = this,
      me = this.id,
      l = me ? this.#others().map(p => ({ p, v: L.feel(p, me), why: L.tie(p, me)?.why.at(-1) ?? null })) : [],
      by = f => l.filter(f).sort((x, y) => Math.abs(y.v) - Math.abs(x.v) || id(x.p, y.p));
    return { for: by(x => x.v > 0.2), against: by(x => x.v < -0.12) };
  }
}
