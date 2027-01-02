// Households in a place where too many people live to follow each of them through the day. What goes on for years there is not a person but a house: who its people are, how
// old, whose children, who is married to whom, where they live, what was worth remembering. People are born into one, grow up, marry out of it and begin another, move in with their
// children when they are old, and die; a house can become two, be joined to another, or come to an end, and then somebody else has the rooms. Once every WEEK days each of
// them is looked at; the days between cost nothing. How anybody earns, what they have and where they stand is the business of whoever keeps the place.
//
//   new Households(at)   at: what the place says and does:
//     s() the saved part, r() chance, day(), made(ref) => { name, born, sex, hues } of those who were there from the beginning, called(r) a name for somebody new,
//     blood(ref, parents) => hues, hunger() 0 to 1, dies(ref, how), grows(ref, house): a child who can have a place among the children, works(ref, house): somebody who wants work,
//     orphans(id): which house takes the children of that one, who have nobody left; one of the kind 'street' has no rooms (hinterland/js/astray.js);
//     suits(ref, ref): would they have each other at all; wedded(ref, ref, house, [what was written of each of their houses before]);
//     rests(ref, house): somebody who is getting too old for theirs; roof() 0 to 1: how likely two who marry find rooms, crowd() 0 to 1: how much too many there are for the place (they marry later and fall ill sooner), earns(ref): have they work; room(house): which rooms a new house of their people gets, ends(house, heir)
//     noted(house, what, ...who): something worth remembering has happened in one of them
//   begin([{ folk: [ref], at, kind, rich }]) once. ref: under which name somebody is known there: for good, whatever they come to do.
//   step(day)            every day
// Kept: { day: when it began, next, homes: { id: { f: [ref], at: which rooms, k: kind, rich, line: after whom they are called, since, of: [houses they come from], w: [the two who
//   are married], b: day of the last birth, past: [[day, what, who, ...]] } }, people: { ref: { n: name, b: born, s: sex, h: hues, o: the house they were born in, p: [parents], at: their place } } }
// Somebody without an entry in people is who they were at the beginning.
export const YEAR = 96,
  WEEK = 8,
  GROWN = 14, // years: old enough to work
  PAST = 7; // how many things a house remembers
const { min, max, floor, abs } = Math;
// Of a hundred people of that age, how many a year die of what people die of when nothing happens to them.
const TABLE = [[1, 0.2], [5, 0.045], [14, 0.01], [40, 0.009], [50, 0.015], [60, 0.032], [70, 0.06], [80, 0.14], [999, 0.3]]; // prettier-ignore
export const hazard = age => TABLE.find(([to]) => age < to)[1];

export class Households {
  constructor(at) {
    this.at = at;
  }
  get s() {
    return this.at.s();
  }
  get homes() {
    return this.s.homes;
  }
  // Which house somebody belongs to. Worked out from the houses, and only for as long as it is the same book.
  get of() {
    const { s } = this;
    if (this.seen !== s) {
      this.seen = s;
      this.map = new Map(Object.entries(s.homes).flatMap(([id, h]) => h.f.map(p => [p, +id])));
    }
    return this.map;
  }
  has(p) {
    return this.of.has(p);
  }
  house(p) {
    return this.homes[this.of.get(p)] ?? null;
  }
  // { name, born, sex, hues, parents, from }
  person(p) {
    const q = this.s.people[p];
    return q ? { name: q.n, born: q.b, sex: q.s, hues: q.h, parents: q.p ?? [], from: q.o } : this.at.made(p);
  }
  age(p) {
    return (this.at.day() - this.person(p).born) / YEAR;
  }
  // From now on that one has an entry.
  entry(p) {
    const { people } = this.s;
    if (!people[p]) {
      const { name, born, sex, hues } = this.at.made(p);
      people[p] = { n: name, b: born, s: sex, h: hues, o: this.of.get(p) ?? 0 };
    }
    return people[p];
  }
  // Who is married to them, or null.
  wed(p) {
    const w = this.house(p)?.w;
    return w?.includes(p) ? w[1 - w.indexOf(p)] : null;
  }
  grown(h) {
    return h.f.filter(p => this.age(p) >= GROWN);
  }
  // Who stands for the house: of the two who are married the elder, else the eldest who belongs to it.
  head(h) {
    const l = h.w ?? h.f;
    return [...l].sort((a, b) => this.person(a).born - this.person(b).born)[0] ?? null;
  }
  children(p) {
    return Object.keys(this.s.people).filter(k => this.s.people[k].p?.includes(p) && this.has(k));
  }
  // What the others of a house are to somebody, and their children and parents who live elsewhere in the place: { ref: 'wed', 'child', 'parent', 'sibling' or 'house' }.
  kin(p, far = false) {
    const h = this.house(p),
      me = this.person(p).parents ?? [],
      w = this.wed(p),
      l = {};
    if (!h) return l;
    const is = k => {
      const up = this.person(k).parents ?? [];
      return k === w ? 'wed' : up.includes(p) ? 'child' : me.includes(k) ? 'parent' : up.some(q => me.includes(q)) ? 'sibling' : null; // prettier-ignore
    };
    for (const k of h.f) if (k !== p) l[k] = is(k) ?? 'house';
    if (far) {
      for (const k of me) if (this.has(k)) l[k] = 'parent';
      for (const k of Object.keys(this.s.people))
        if (k !== p && !(k in l) && this.has(k) && (this.s.people[k].p?.includes(p) || (me.length && this.s.people[k].p?.some(q => me.includes(q))))) l[k] = is(k); // prettier-ignore
    }
    return l;
  }
  // Houses that have to do with this one: where they come from, and those that come from it.
  near(id) {
    const h = this.homes[id];
    return Object.keys(this.homes).map(Number).filter(k => k !== id && (h?.of?.includes(k) || this.homes[k].of?.includes(id) || this.homes[k].of?.some(q => h?.of?.includes(q)))); // prettier-ignore
  }
  notes(h, what, ...who) {
    this.at.noted?.(h, what, ...who);
    (h.past ??= []).push([floor(this.at.day()), what, ...who]);
    // births and the like go first
    while (h.past.length > PAST)
      h.past.splice(
        max(
          0,
          h.past.findIndex(e => e[1] === 'born'),
        ),
        1,
      );
  }

  // ---- the beginning
  begin(list) {
    const { s, at } = this;
    Object.assign(s, { day: floor(at.day()), next: 1, homes: {}, people: {} });
    for (const [i, o] of list.entries()) s.homes[i] = { f: o.folk, at: o.at ?? i, k: o.kind, rich: Math.round(100 * o.rich) / 100 }; // prettier-ignore
    s.next = list.length + 1;
    this.seen = null;
    for (const [id, h] of Object.entries(s.homes)) {
      if (!this.lives(h)) continue;
      if (h.k === 'orphans') {
        h.line = this.person(h.f[0]).name;
        continue; // they are nobody's there, and not each other's brothers and sisters
      }
      const l = h.f.filter(p => this.age(p) >= 17);
      // two of them, if there are two who could be
      for (const a of l)
        for (const b of l)
          if (!h.w && a !== b && this.person(a).sex !== this.person(b).sex && abs(this.person(a).born - this.person(b).born) < 14 * YEAR) h.w = [a, b]; // prettier-ignore
      const up = h.w ?? l.slice(0, 1);
      for (const p of h.f) if (!l.includes(p)) this.entry(p).p = up;
      h.line = this.person(h.w?.[0] ?? h.f[0]).name;
      // and the small ones, whom nobody counts before they go about by themselves
      if (h.w && this.age(this.#mother(h)) < 44) for (let n = floor(2.6 * at.r()); n > 0; n--) this.#child(+id, h, floor(at.r() * 5 * YEAR)); // prettier-ignore
    }
  }
  // Is it a house in which things go on by themselves? One of somebody at a court is not (base/court.js).
  lives(h) {
    return h.k !== 'office';
  }
  #mother(h) {
    return h.w.find(p => this.person(p).sex === 1) ?? h.w[0];
  }
  #child(id, h, old = 0) {
    const { at } = this,
      ref = 'h' + this.s.next++,
      name = at.called();
    this.s.people[ref] = { n: name, b: floor(at.day()) - old, s: at.sex(name), h: at.blood(ref, h.w), o: id, p: [...h.w], at: -1 }; // prettier-ignore
    h.f.push(ref);
    this.of.set(ref, id);
    return ref;
  }

  // ---- who comes, goes, and with whom they live
  // A house of its own. o: { at, of, rich, w, line }
  found(folk, o = {}) {
    const { s, at } = this,
      id = s.next++,
      was = [...new Set(folk.map(p => this.of.get(p)).filter(k => k !== undefined))],
      h = (s.homes[id] = { f: [], k: 'family', rich: o.rich ?? 0.3, since: floor(at.day()), ...(was.length && { of: was }) }); // prettier-ignore
    for (const p of folk) this.joins(p, id, true);
    h.at = o.at ?? at.room(h, was);
    if (o.w) h.w = o.w;
    h.line = o.line ?? this.person(this.head(h)).name;
    for (const k of was) this.#left(k);
    return id;
  }
  joins(p, id, quiet = false) {
    const from = this.of.get(p);
    if (from === id) return;
    if (from !== undefined) this.#out(p, from);
    this.homes[id].f.push(p);
    this.of.set(p, id);
    if (from !== undefined && !quiet) this.#left(from);
  }
  #out(p, id) {
    const h = this.homes[id];
    h.f = h.f.filter(k => k !== p);
    if (h.w?.includes(p)) delete h.w;
    this.of.delete(p);
  }
  // Somebody new: from a road, or from nowhere anybody knows of. ref: who they were here before. They belong to a house at once.
  comes({ name, age, sex, hues, ref }, id) {
    const p = ref ?? 'h' + this.s.next++;
    this.s.people[p] = { n: name, b: floor(this.at.day() - age * YEAR), s: sex, h: hues, o: id ?? 0, at: -1 };
    if (id !== undefined) this.joins(p, id);
    return p;
  }
  // Nobody of this place any more, dead or gone. Children who are left with nobody go to their people.
  gone(p) {
    const id = this.of.get(p);
    if (id === undefined) return;
    this.#out(p, id);
    delete this.s.people[p];
    this.#left(id);
  }
  #left(id) {
    const { at } = this,
      h = this.homes[id];
    if (!h) return;
    if (h.f.length && (h.k === 'street' || this.grown(h).length)) return; // who has no roof has nobody to lose
    const kids = [...h.f],
      kin = this.near(id).filter(k => this.grown(this.homes[k]).length && this.lives(this.homes[k])),
      to = kin.find(k => this.homes[k].f.length < 9) ?? kin[0];
    if (kids.length) {
      const into = to ?? at.orphans(id);
      if (into === undefined || into === null || into === id || !this.homes[into]) return; // they stay together as they are
      for (const p of kids) {
        this.#out(p, id);
        this.joins(p, into, true);
      }
      if (this.homes[into].k !== 'street')
        this.notes(this.homes[into], 'taken in', ...kids.slice(0, 2).map(p => this.person(p).name));
    }
    at.ends?.(id, h, to ?? null);
    delete this.homes[id];
  }

  // ---- a day
  step(day) {
    for (const id of Object.keys(this.homes)) if ((+id + day) % WEEK === 0 && this.homes[id] && this.lives(this.homes[id])) this.#week(+id); // prettier-ignore
  }
  #week(id) {
    const { at, homes } = this,
      part = WEEK / YEAR,
      hunger = at.hunger(),
      crowd = at.crowd?.() ?? 0,
      live = () => homes[id];
    for (const p of [...homes[id].f]) {
      if (!this.has(p)) continue;
      const age = this.age(p);
      if (at.r() < hazard(age) * part * (1 + 2 * hunger + 0.8 * crowd))
        at.dies(p, age >= 55 ? 'age' : 'illness');
    }
    let h = live();
    if (!h) return;
    if (
      h.w &&
      at.r() < 0.28 * part * (1 - 0.7 * hunger) * (1 - 0.6 * crowd) * (h.f.length < 5 ? 1 : 0.6) &&
      h.f.length < 10
    ) {
      const old = this.age(this.#mother(h));
      if (old >= 17 && old < 43 && at.day() - (h.b ?? -YEAR) > 1.1 * YEAR) {
        const p = this.#child(id, h);
        h.b = floor(at.day());
        this.notes(h, 'born', this.person(p).name);
        at.born?.(p, h);
      }
    }
    for (const p of [...h.f]) {
      if (!(h = live())) return;
      if (!h.f.includes(p)) continue;
      const age = this.age(p);
      if (age < 5) continue;
      if (age < GROWN) at.grows(p, h);
      else if (age < 60) at.works(p, h, age);
      else if (at.r() < (0.1 + 0.03 * (age - 60)) * part) at.rests(p, h);
    }
    if (!(h = live())) return;
    for (const p of [...h.f]) if (this.has(p) && at.r() < 0.3 * part) this.#courts(p);
    if (!(h = live()) || h.f.length > 2) return;
    // somebody old by themselves goes to live with a child of theirs
    const [p] = h.f;
    if (h.f.length === 1 && this.age(p) > 58) {
      const c = this.children(p).find(k => this.age(k) > 20 && this.house(k).f.length < 9);
      if (c) this.joins(p, this.of.get(c));
    }
  }
  free(p) {
    const age = this.age(p);
    return age >= 17 && age < 42 && !this.wed(p) && this.lives(this.house(p)) && !this.at.bound?.(p);
  }
  related(a, b) {
    const [x, y] = [this.person(a), this.person(b)],
      up = [x.parents ?? [], y.parents ?? []];
    return up[0].includes(b) || up[1].includes(a) || up[0].some(k => up[1].includes(k)) || (this.of.get(a) === this.of.get(b) && up[0].length + up[1].length > 2); // prettier-ignore
  }
  // They look round among some whom they meet.
  #courts(p) {
    const { at } = this;
    if (!this.free(p)) return;
    // nobody begins a house on nothing: one of the two has work, and there is a roof
    if (at.roof && at.r() > at.roof()) return;
    const me = this.person(p),
      ids = Object.keys(this.homes);
    let best = null,
      most = 0;
    for (let n = 0; n < 14; n++) {
      const l = this.homes[ids[floor(at.r() * ids.length)]].f,
        q = l[floor(at.r() * l.length)];
      if (
        !q ||
        q === p ||
        !this.free(q) ||
        (!(at.earns?.(p) ?? true) && !at.earns(q)) ||
        this.person(q).sex === me.sex ||
        this.related(p, q) ||
        !(at.suits?.(p, q) ?? true)
      )
        continue;
      const v = 1 - abs(this.person(q).born - me.born) / (12 * YEAR);
      if (v > most) [best, most] = [q, v];
    }
    if (best) this.weds(p, best);
  }
  // Where there is a shop or an empty half of a house they stay; else they begin anew.
  weds(p, q) {
    const ids = [p, q].map(k => this.of.get(k)),
      stays = [0, 1].find(i => {
        const h = this.homes[ids[i]];
        return h.k === 'family' && !h.w && h.f.length < 5 && (this.at.keeps?.([p, q][i]) || h.f.length === 1);
      }),
      names = [p, q].map(k => this.person(k).name),
      was = ids.map(k => ({ ...this.homes[k] })); // one of the two may be gone afterwards
    let id;
    if (stays === undefined)
      id = this.found([p, q], { rich: max(...ids.map(k => this.homes[k].rich)) * 0.9, w: [p, q] }); // prettier-ignore
    else {
      id = ids[stays];
      const from = this.homes[id];
      from.of = [...new Set([...(from.of ?? []), ids[1 - stays]])].slice(-3);
      this.joins([p, q][1 - stays], id);
      from.w = [p, q];
    }
    this.notes(this.homes[id], 'wed', ...names);
    this.at.wedded?.(p, q, id, was);
    return id;
  }
}
// Under which name whoever has a certain place in a city is in the book (hinterland/js/thousand.js): for those who only know which body it is.
export const sits = (trade, node, i) => `${node}:${trade.s.thousand?.[node]?.at?.[i] ?? i + 1}`;
