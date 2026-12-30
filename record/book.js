// A world that is open: finding things in it quickly, and changing it so that it still holds together afterwards.
// Whatever happens is written down once as an event, and what it changes is changed at the same moment, here. Reading events changes nothing.
// What people decide, and what customs say about it (who inherits, who may marry), is for whoever runs the world, not for this file.
import { LISTS, LISTED, listOf, record, now } from './form.js';
import { draw } from '../base/random.js';

export class Book {
  #by = new Map(); // id -> record
  #known = new Map(); // 'p4 e9' -> what p4 knows of e9
  #in = new Map(); // household -> who lives there; place -> households there
  constructor(world) {
    this.w = world;
    for (const list of LISTED)
      for (const r of world[list]) {
        this.#by.set(r.id, r);
        if (list === 'events') seal(r);
      }
    for (const k of world.knows) this.#known.set(k.who + ' ' + k.of, k);
    for (const p of world.people) this.#enter(now(p.homes), p.id);
    for (const h of world.households) this.#enter(now(h.places), h.id);
  }
  get day() {
    return this.w.clock.day;
  }
  // Time only goes on.
  on(day) {
    if (!(day >= this.day)) throw Error('Time does not go back.');
    this.w.clock.day = day;
  }
  // One stream of chance for each kind of thing.
  chance(of) {
    return draw({ seed: this.w.made.seed ?? 1, luck: this.w.luck }, of);
  }

  // ---- finding
  get(id) {
    const r = this.#by.get(id);
    if (!r) throw Error('Nobody and nothing is called ' + id);
    return r;
  }
  is(id) {
    const r = this.get(id);
    return (r.dead ?? r.end ?? null) === null;
  }
  // Always in the same order, so that a world that was put away goes on as if it had not been.
  members(id) {
    return [...(this.#in.get(id) ?? [])].sort((x, y) => x.slice(1) - y.slice(1));
  }
  home(p) {
    return now(this.get(p).homes);
  }
  // Where a person or a household lives.
  place(id) {
    const h = id[0] === 'p' ? this.home(id) : id;
    return h && now(this.get(h).places);
  }
  // What somebody knows of an event, or null. What a whole household or village knows is kept under its own id: ask for that too if it should count.
  knows(who, e) {
    return this.#known.get(who + ' ' + e) ?? null;
  }
  // Everybody there is: whoever is only counted, and whoever is somebody and not counted at the moment.
  people() {
    let n = 0;
    for (const c of this.w.counts) n += c.n;
    for (const p of this.w.people) if (p.dead === null && !now(p.counted)) n++;
    return n;
  }

  // ---- writing down
  add(list, o) {
    const n = (this.w.next[list] ??= 1),
      r = record(list, Object.keys(LISTS[list])[0] + n, o);
    this.w.next[list] = n + 1;
    this.w[list].push(r);
    this.#by.set(r.id, r);
    if (list === 'knows') this.#known.set(r.who + ' ' + r.of, r);
    return r;
  }
  // An event, never changed afterwards. o: { by, to, who, what, n, place, at, why, w }. day: for what is only now looked into and was long ago.
  tell(kind, { by, to, who = [], what, n, place, at, why = [], w = 1, more, day = this.day } = {}) {
    for (const id of [by, to, place, ...who, ...why]) if (id) this.get(id);
    return seal(
      this.add('events', {
        day,
        kind,
        by,
        to,
        who: [...who],
        what,
        n,
        place,
        at,
        why: [...why],
        w,
        more,
      }),
    ).id;
  }
  learn(who, of, { how = 'saw', from = null, sure = 1, as = null } = {}) {
    if (from && !this.knows(from, of)) throw Error(`${from} cannot tell of ${of} without knowing of it`);
    const k = this.knows(who, of);
    if (k) return k.sure < sure ? Object.assign(k, { day: this.day, how, from, sure, as }) : k;
    this.get(who);
    this.get(of);
    return this.add('knows', { who, of, day: this.day, how, from, sure, as });
  }

  // Knowledge fades: whatever `gone` says yes to. The event itself stays.
  forget(gone) {
    this.w.knows = this.w.knows.filter(
      k => !gone(k) || !this.#known.delete(k.who + ' ' + k.of) || !this.#by.delete(k.id),
    );
  }

  // Records of a list that nobody can come upon any more: `gone` says yes to them, and has made sure that nothing names them.
  drop(list, gone) {
    this.w[list] = this.w[list].filter(r => !gone(r) || !this.#by.delete(r.id));
  }
  // Events that `old` says yes to and that nothing else names any more, in the whole record or in what led to something that stays. Gives how many are gone.
  letgo(old) {
    const { w } = this,
      kept = [],
      named = new Set(JSON.stringify({ ...w, events: null }).match(/\be\d+\b/g) ?? []);
    // from the last to the first: whatever stays keeps what it goes back to
    for (let i = w.events.length; i--;) {
      const e = w.events[i];
      if (old(e) && !named.has(e.id)) this.#by.delete(e.id);
      else {
        kept.push(e);
        for (const x of JSON.stringify([e.why, e.what, e.more]).match(/\be\d+\b/g) ?? []) named.add(x);
      }
    }
    const n = w.events.length - kept.length;
    w.events = kept.reverse();
    return n;
  }

  // ---- spells
  #begin(spells, who, why, how) {
    if (!this.is(who)) throw Error(who + ' is gone');
    spells.push({ who, from: this.day, until: null, how: how ?? null, why: why ?? null, end: null });
  }
  #stop(spells, end, who) {
    for (const x of spells)
      if (x.until === null && (!who || x.who === who))
        Object.assign(x, { until: this.day, end: end ?? null });
  }
  #enter(where, id) {
    if (!where) return;
    if (!this.#in.has(where)) this.#in.set(where, new Set());
    this.#in.get(where).add(id);
  }
  // From one holder to the next: who owns a thing, holds a post, owes a debt. to: null for nobody.
  pass(id, field, to, why, how) {
    const spells = this.get(id)[field];
    if (now(spells) === to) return;
    this.#stop(spells, why);
    if (to) this.#begin(spells, to, why, how);
  }
  // Somebody else who lives in it, works in it, is a member of it, as well as those who are.
  join(id, field, who, why, how) {
    const spells = this.get(id)[field];
    if (!spells.some(x => x.until === null && x.who === who)) this.#begin(spells, who, why, how);
  }
  leave(id, field, who, why) {
    this.#stop(this.get(id)[field], why, who);
  }

  // ---- goods. What one has more, another has less.
  take(from, to, what, n) {
    const a = this.get(from).holds,
      b = this.get(to).holds;
    if (!(n > 0) || (a[what] ?? 0) < n) throw Error(`${from} has no ${n} of ${what}`);
    if (from === to) return;
    a[what] -= n;
    if (!a[what]) delete a[what];
    b[what] = (b[what] ?? 0) + n;
  }

  // ---- lives
  // o: what is known of them; home: the household they come into. why: the event that brought them, if not a birth here.
  person(o, home, why) {
    const p = this.add('people', { born: this.day, ...o, came: why ?? o.came });
    if (home) this.settle(p.id, home, why ?? null);
    return p.id;
  }
  birth(o, home, tell = {}) {
    const p = this.add('people', { ...o, born: this.day }),
      e = this.tell('born', {
        by: o.mother,
        to: p.id,
        who: [o.father].filter(Boolean),
        place: this.place(home),
        w: 1,
        ...tell,
      });
    this.settle(p.id, home, e, 'born');
    return p.id;
  }
  // Into another household, or into none.
  settle(p, home, why, how) {
    const { homes } = this.get(p),
      was = now(homes);
    if (was === home) return;
    this.#stop(homes, why);
    this.#in.get(was)?.delete(p);
    if (!home) return;
    this.#begin(homes, home, why, how);
    this.#enter(home, p);
  }
  household(o, place, why, how) {
    const h = this.add('households', { since: this.day, ...o });
    if (place) this.move(h.id, place, why, how);
    return h.id;
  }
  // With everybody in it, to another place.
  move(h, place, why, how) {
    const { places } = this.get(h),
      was = now(places);
    if (was === place) return;
    this.#stop(places, why);
    this.#in.get(was)?.delete(h);
    if (!place) return;
    this.#begin(places, place, why, how);
    this.#enter(place, h);
  }
  marry(a, b, tell = {}) {
    for (const p of [a, b]) if (!this.is(p) || now(this.get(p).wed)) throw Error(p + ' cannot marry');
    const e = this.tell('wed', { by: a, to: b, place: this.place(a), w: 2, ...tell });
    this.#begin(this.get(a).wed, b, e);
    this.#begin(this.get(b).wed, a, e);
    return e;
  }
  part(a, why) {
    const b = now(this.get(a).wed);
    if (!b) return;
    this.#stop(this.get(a).wed, why);
    this.#stop(this.get(b).wed, why);
  }
  // Somebody dies. heir: a person or a household, or nobody. Their things, their purse and their debts go there; their posts stand empty.
  die(p, { heir = null, ...tell } = {}) {
    const r = this.get(p);
    if (!this.is(p) || now(r.counted)) throw Error(p + ' cannot die by name');
    if (heir && (heir === p || !this.is(heir))) throw Error(heir + ' cannot inherit');
    const home = this.home(p),
      e = this.tell('died', { to: p, place: this.place(p), w: 3, ...tell });
    this.part(p, e);
    this.settle(p, null, e);
    r.dead = this.day;
    this.#leaves(p, heir, e);
    if (home && !this.#in.get(home)?.size) this.close(home, heir, e);
    return e;
  }
  // The last of a household is gone, dead or to live elsewhere. What it had goes to heir.
  close(h, heir, e) {
    if (this.members(h).length) throw Error('Somebody still lives in ' + h);
    if (heir === h) heir = null;
    this.move(h, null, e);
    this.get(h).end = this.day;
    this.#leaves(h, heir, e);
  }
  #leaves(who, heir, e) {
    const { w } = this,
      on = (id, field) => now(this.get(id)[field]) === who && this.pass(id, field, heir, e, 'heir');
    for (const t of w.things) {
      on(t.id, 'own');
      for (const k of ['live', 'work']) this.leave(t.id, k, who, e);
    }
    for (const d of w.debts) if (d.end === null) for (const k of ['owes', 'owed']) on(d.id, k);
    for (const o of w.posts) if (now(o.held) === who) this.pass(o.id, 'held', null, e);
    for (const g of w.groups) this.leave(g.id, 'members', who, e);
    for (const s of w.places) if (now(s.under) === who) this.pass(s.id, 'under', null, e); // power is not inherited by itself
    if (heir) for (const [what, n] of Object.entries(this.get(who).holds)) this.take(who, heir, what, n);
  }
  // Nobody lives there any more, or it burnt down, or fell.
  end(id, why) {
    const r = this.get(id);
    if (this.members(id).length) throw Error('Somebody still lives at ' + id);
    if (id[0] === 'p' || id[0] === 'h') throw Error('People die');
    if (r.end !== null) throw Error(id + ' has ended already');
    for (const o of this.w.posts) if (o.of === id && o.end === null) this.end(o.id, why);
    this.#leaves(id, null, why);
    for (const k of ['own', 'live', 'work', 'members', 'held', 'owes', 'owed', 'under'])
      if (r[k]) this.#stop(r[k], why);
    r.end = this.day;
  }

  // ---- debts
  owe(by, to, what, n, { kind = 'goods', why = null } = {}) {
    const d = this.add('debts', { kind, what, n, paid: 0, day: this.day, why });
    this.pass(d.id, 'owes', by, why);
    this.pass(d.id, 'owed', to, why);
    return d.id;
  }
  // Some of it, or all. Goods really go from one to the other. Without anybody to pay to, or to pay, it can only be forgiven.
  pay(d, n, tell = {}) {
    const r = this.get(d),
      from = now(r.owes),
      to = now(r.owed);
    if (r.end !== null || !from || !to || !(n > 0) || n > r.n - r.paid + 1e-9)
      throw Error(d + ' cannot be paid like that');
    if (r.kind === 'goods') this.take(from, to, r.what, n);
    const e = this.tell('paid', { by: from, to, what: r.what, n, why: r.why ? [r.why] : [], ...tell });
    r.paid += n;
    if (r.n - r.paid < 1e-9) this.forgive(d, 'paid', e);
    return e;
  }
  forgive(d, how = 'forgiven', why = null) {
    const r = this.get(d);
    this.#stop(r.owes, why);
    this.#stop(r.owed, why);
    Object.assign(r, { end: this.day, how });
  }

  // ---- numbers and somebody
  count(o) {
    return this.add('counts', {
      was: o.n,
      since: this.day,
      born: 0,
      died: 0,
      came: 0,
      left: 0,
      out: 0,
      back: 0,
      ...o,
    }).id;
  }
  // How many of a number were born, died, came or left.
  tally(id, what, n) {
    const c = this.get(id),
      sign = { born: 1, came: 1, died: -1, left: -1 }[what];
    if (!sign || !Number.isInteger(n) || n < 0 || c.n + sign * n < 0)
      throw Error(`${id} cannot have ${n} ${what}`);
    c[what] += n;
    c.n += sign * n;
  }
  // Out of a number comes somebody, and there is one less of it. Either somebody new to the record, or one who was counted here before.
  call(id, { who, home, why, ...o } = {}) {
    const c = this.get(id);
    if (c.n < 1) throw Error('Nobody is left in ' + id);
    if (who && now(this.get(who).counted) !== id) throw Error(`${who} is not counted in ${id}`);
    const p = who ? this.get(who) : this.add('people', { folk: c.folk, ...o }),
      e = this.tell('called', { by: id, to: p.id, place: c.place, why: why ? [why] : [], w: 1 });
    if (who) this.#stop(p.counted, e);
    else p.counted.push({ who: id, from: null, until: this.day, how: null, why: null, end: e });
    c.out++;
    c.n--;
    if (home) this.settle(p.id, home, e);
    return p.id;
  }
  // And back: they keep their name and all that was, and are one of the number again.
  dismiss(p, id, why) {
    const r = this.get(p),
      c = this.get(id);
    if (!this.is(p) || now(r.counted)) throw Error(`${p} cannot go back into ${id}`);
    const e = this.tell('dismissed', { by: id, to: p, place: c.place, why: why ? [why] : [], w: 1 });
    this.#begin(r.counted, id, e);
    c.back++;
    c.n++;
    return e;
  }
}
const seal = e => {
  Object.freeze(e.who);
  Object.freeze(e.why);
  return Object.freeze(e);
};
