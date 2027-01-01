// What is told of a deed, place by place. The book of what happened (ledger.js) has it as it was; here is what people make of it. A deed is told first
// where it happened, as it was. From there it goes along with whoever sets out (a party of trade.js), and whoever tells it on may get something wrong:
// a name becomes one they have heard before, a number grows, the place becomes the one they heard it in. Where the same deed arrives twice in two ways,
// the way most have heard it stays. So a place far off may agree on a name nobody ever had. Whoever has birds (the seat of a side) is told it as it was.
// Somebody nobody knows by name is known by how they do it. Where the same kind of thing has been done three times in the same way by nobody knows whom,
// the place gives whoever it is a name (a deed 'figure', which is told on like any other, and the name changes on the way too). From then on whatever is
// done in that way is theirs, whoever did it. A figure nobody adds to is forgotten like everything else.
// A place keeps only a few, the weighty and the new: the rest is forgotten. There is no second book: a place keeps the number of the deed and what it
// has wrong about it, and what the ledger has let go nobody tells any more.
//   set.tales: true switches it on. Kept in trade.s.tales: { node: [[id of the deed, got: the day it came, hops, heard: by how many mouths,
//         from: which place it came from (its number in set.nodes, from 1), bird: 1 if it came by bird, is: { name: 'Pella' } what is told otherwise
//         than it was, as: whose doing they say it is], ...] }, each as short as it can be: there are a hundred and fifty of them in a saved game.
// What was only glimpsed, or is known by the wounds it leaves (a deed with `looks`, legends.js), gets its name the second time, and grows in the telling. Once a place has
// such a name, it is told of much that nobody can explain.
//   What is handed out (heard, around, as) is the deed as it is told there: the deed, with `is` laid over it, and wrong: { name: 'as it was' }.
import { draw } from './random.js';
import { because } from './ledger.js';
import { grown, joined, named, BLAMED } from './legends.js';

const { min, max, floor, round, hypot } = Math,
  KEEP = { city: 9, town: 6 }, // tales a place has at one time; any other place 4
  CARRY = 2, // and how many go along with one party
  WHO = ['name', 'who', 'other'], // who it was, in a deed
  MANY = ['n', 'dead'],
  YEAR = 96;
// The ways of doing something that people tell apart, by the kind of deed; and what whoever does it so comes to be called.
export const WAYS = {
  takes: ['robbed', 'robbed a trap', 'waylaid', 'stripped', 'arms stolen', 'stole food'],
  kills: ['killed', 'trader killed', 'murdered', 'killed at an inn', 'wild one killed'],
  gives: ['fed', 'gave', 'goods returned', 'helped', 'brought back', 'bread given', 'mended'],
  hurts: ['beaten', 'pit fighter hurt'], // with the hands, and everybody lived
};
export const CALLED = {
  softly: ['the Soft Hand', 'the Quiet One', 'the Grey Guest', 'the Polite One'],
  bynight: ['the Night Caller', 'the Owl', 'the One Who Comes Late'],
  bloody: ['the Red Hand', 'the Butcher', 'the Reaper of the Road'],
  kills: ['the Long Knife', 'the Crow’s Friend', 'the One Who Leaves None'],
  gives: ['the Kind Stranger', 'the Friend on the Road', 'the One Who Leaves Bread'],
  hurts: ['the Knuckles', 'the One Who Waits Outside', 'the Back Lane'],
  both: ['the Fair Thief', 'the Even Hand', 'the Tithe'],
};
const KIN = { softly: ['bynight'], bynight: ['softly'] }, // which ways one name covers
  PAIR = { gives: ['softly', 'bynight'], softly: ['gives'], bynight: ['gives'] }; // and which two people take for one and the same
// How it was done, as far as anybody could tell afterwards; nothing if they know who it was, or it is not that kind of deed.
export function manner(e) {
  if (e.looks) return e.kind === 'figure' ? null : 'thing';
  if (e.by !== 'you' && !(e.by === undefined && WAYS.kills.includes(e.kind))) return null;
  if (WAYS.takes.includes(e.kind)) return e.dead > 0 ? 'bloody' : e.night ? 'bynight' : 'softly';
  if (WAYS.kills.includes(e.kind)) return 'kills';
  return WAYS.gives.includes(e.kind) ? 'gives' : WAYS.hurts.includes(e.kind) ? 'hurts' : null;
}
// A name half heard: Hobb for Robb, Marta for Merta.
function misheard(name, r) {
  const [first, ...rest] = name.split(/(?=['’ ])/),
    l = [...first],
    V = 'aeiou',
    i = l.findIndex((c, k) => k > 0 && V.includes(c));
  if (i > 0 && (r < 0.5 || !V.includes(l[1]))) l[i] = V[(V.indexOf(l[i]) + 1 + floor(r * 8)) % 4];
  else l[0] = 'BDGHKMNPRTW'[floor(r * 11) % 11];
  const s = l.join('');
  return (s === first ? first + 'a' : s[0].toUpperCase() + s.slice(1)) + rest.join('');
}
// Thirty for twelve: nobody tells it smaller.
const more = (n, r) => {
  const v = n * (1.3 + 1.4 * r);
  return max(n + 1, v > 20 ? round(v / 10) * 10 : v > 8 ? round(v / 5) * 5 : round(v));
};
export class Tales {
  #naming = false;
  constructor(trade) {
    this.trade = trade;
    this.on = !!trade.set.tales;
    if (!this.on || !trade.ledger) return;
    trade.ledger.hears('tales', e => this.plant(e));
    trade.ledger.notes('tales', e => this.hour(e));
  }
  get s() {
    return (this.trade.s.tales ??= {});
  }
  r() {
    return draw(this.trade.s, 'tales');
  }
  // What a place tells, as { id, got, hops, heard, from, bird, is, as }; and put back as it is kept.
  #get(id) {
    const { nodes } = this.trade.set;
    return (this.s[id] ?? []).map(([i, got, hops, heard, from, bird, is, as]) => ({ id: i, got, hops, heard, ...(from && { from: nodes[from - 1].id }), ...(bird && { bird }), ...(is && { is }), ...(as && { as }) })); // prettier-ignore
  }
  #put(id, l) {
    const { nodes } = this.trade.set;
    if (!l.length) return delete this.s[id];
    this.s[id] = l.map(t => {
      const a = [
        t.id,
        t.got,
        t.hops,
        t.heard,
        t.from ? nodes.findIndex(n => n.id === t.from) + 1 : 0,
        t.bird ?? 0,
        t.is ?? 0,
        t.as ?? 0,
      ];
      while (!a.at(-1)) a.pop();
      return a;
    });
  }
  // The deed with that number, as long as it is of an age to be talked about.
  #deed(id) {
    const { ledger, day } = this.trade,
      e = ledger?.get(id);
    return e && !ledger.past(e, day) ? e : null;
  }
  // What is kept of a tale, as the deed it is told as.
  #told(t) {
    const e = this.#deed(t.id);
    if (!e) return null;
    const o = { ...e, ...t.is, got: t.got, hops: t.hops, heard: t.heard };
    for (const k of ['from', 'bird', 'as']) if (t[k]) o[k] = t[k];
    // where a name began it is they who know how often, and what it looks like
    if (e.kind !== 'figure' || t.hops)
      for (const k in t.is)
        if (e[k] !== undefined && String(e[k]) !== String(t.is[k])) (o.wrong ??= {})[k] = e[k];
    return o;
  }
  // Where a deed happened: the place it names, or the nearest.
  place(e) {
    const { trade } = this;
    if (trade.node[e.node]) return e.node;
    if (trade.node[e.to]) return e.to;
    let at = null,
      d = 1e9;
    for (const n of trade.set.nodes) {
      const k = hypot(n.x - e.x, n.z - e.z);
      if (k < d) ((d = k), (at = n.id));
    }
    return at;
  }
  // Who is told as it was: where the birds of a side come home.
  sure(id) {
    const { trade } = this;
    return !!trade.set.birds && trade.sides.some(s => trade.set.sides[s].seat === id);
  }
  // What is written down with a deed: only the traveller has an hour, and a day begins at sunrise.
  hour(e) {
    const { trade } = this;
    if (!this.on || !(e.w >= 1) || e.by !== 'you' || trade.day - floor(trade.day) <= 0.6 || !this.place(e))
      return undefined;
    const looks = WAYS.kills.includes(e.kind) && this.seenAs?.(); // and may be taken for something else (a game says so: looks, legends.js)
    return { night: 1, ...(looks && { looks }) };
  }
  // A deed is written down. It is told where it was done, and a bird takes it to the seat of whoever holds the place.
  plant(e) {
    if (!this.on || !(e.w >= 1) || this.#naming) return;
    const { trade } = this,
      at = this.place(e);
    if (!at) return;
    this.#takes(at, { id: e.id, got: floor(e.day), hops: 0, heard: 3 });
    const seat = trade.set.sides[trade.s.nodes[at]?.side]?.seat;
    if (seat && seat !== at && this.sure(seat)) this.#takes(seat, { id: e.id, got: floor(e.day) + 1, hops: 1, heard: 9, from: at, bird: 1 }); // prettier-ignore
  }
  // A place hears it. Twice the same way: more mouths. Two ways: the one more have heard stays.
  #takes(id, t) {
    const l = this.#get(id),
      i = l.findIndex(o => o.id === t.id);
    let named = null;
    if (i < 0) {
      l.push(t);
      named = this.#whose(id, t, l);
    } else {
      const o = l[i],
        same = JSON.stringify(o.is ?? {}) === JSON.stringify(t.is ?? {});
      if (same) o.heard = min(9, o.heard + 1);
      else if (o.bird && !t.bird) return;
      else if (t.bird || this.r() > o.heard / (o.heard + 1)) l[i] = { ...t, ...(o.as && { as: o.as }) };
      else o.heard = min(9, o.heard + 1);
    }
    while (l.length > (KEEP[this.trade.node[id]?.kind] ?? 4)) l.splice(this.#least(l), 1);
    this.#put(id, l);
    if (!named) return;
    // written down where it began, and told from there
    const { trade } = this,
      n = trade.node[id];
    this.#naming = true;
    const d = trade.ledger.note('figure', floor(trade.day), n.x, n.z, { to: id, w: 2, ...named });
    this.#naming = false;
    this.#put(id, [...this.#get(id), { id: d.id, got: d.day, hops: 0, heard: 3 }]);
  }
  // What a place would soonest stop telling: light, old, and from far away. What was done to it by nobody knows whom it goes on turning over, whatever great news comes
  // in from elsewhere: only so can it be noticed that it is always done in the same way.
  #worth(t) {
    const e = this.#deed(t.id),
      // once there is a name for it, it is the name that stays
      own = t.hops || !e ? 0 : e.kind === 'figure' ? 3.5 : !t.as && manner(e) ? 2.5 : 0;
    return (t.is?.w ?? e?.w ?? 0) * 2 + own - (this.trade.day - t.got) / 30 - 0.3 * t.hops + 0.1 * t.heard;
  }
  #least(l) {
    let at = 0;
    for (let i = 1; i < l.length; i++) if (this.#worth(l[i]) < this.#worth(l[at])) at = i;
    return at;
  }
  // Told on by somebody who was not there. from: where they have it from, there: what else is told where they tell it.
  #garbled(t, from, there) {
    const e = this.#told(t),
      is = { ...t.is },
      k = min(0.55, 0.16 + 0.1 * t.hops); // the further, the looser
    for (const f of WHO)
      if (typeof e[f] === 'string' && this.r() < k) {
        // somebody they have heard of already did it, of course
        const known = there.flatMap(q => WHO.map(g => q[g])).filter(n => typeof n === 'string' && n !== e[f] && !/['’ ]/.test(n + e[f]) && !WHO.some(g => e[g] === n)); // prettier-ignore
        is[f] =
          known.length && this.r() < 0.45 ? known[floor(this.r() * known.length)] : misheard(e[f], this.r());
      }
    for (const f of MANY) if (e[f] > 1 && this.r() < 1.6 * k) is[f] = e.looks ? min(60, more(e[f], this.r())) : more(e[f], this.r()); // prettier-ignore
    // a name like that is never passed on twice the same
    if (e.kind === 'figure' && !e.looks && this.r() < 0.8 * k) {
      const names = CALLED[e.also ? 'both' : e.way].filter(c => c !== e.called);
      is.called = names[floor(this.r() * names.length)];
    }
    if (e.kind === 'figure' && e.looks) {
      if (this.r() < 0.4 + k) is.looks = grown(e.looks, this.r());
      if (this.r() < 0.8 * k) is.called = named(is.looks ?? e.looks, this.#called(e.to), this.r());
    }
    // and it was here, where I heard it
    for (const f of ['node', 'to'])
      if (t.hops > 0 && this.trade.node[e[f]] && e[f] !== from && this.r() < 0.5 * k) is[f] = from;
    const o = { id: t.id, got: floor(this.trade.day), hops: t.hops + 1, heard: 1, from };
    if (Object.keys(is).length) o.is = is;
    return o;
  }
  // A place that has a name of its own, and is not only a farm somewhere.
  #called(id) {
    const n = this.trade.node[id];
    return n && n.kind !== 'farm' && !/^(a|the) /.test(n.name) ? n.name : null;
  }
  // The name a place has for whoever does things in such a way, if it has one: the tale of it, as it is kept and as it is told.
  #figure(id, way) {
    for (const t of this.#get(id)) {
      const e = this.#told(t);
      if (e?.kind === 'figure' && (e.way === way || e.also === way || KIN[e.way]?.includes(way)))
        return [t, e];
    }
    return [];
  }
  figure(id, way) {
    return this.#figure(id, way)[1] ?? null;
  }
  // Something new is told in a place. If nobody knows who did it, it was whoever does such things; and the third time, they get a name.
  #whose(id, t, l) {
    const { trade } = this,
      e = this.#told(t),
      way = e && (manner(e) ?? (BLAMED.includes(e.kind) && this.#figure(id, 'thing')[1] && this.r() < 0.4 ? 'thing' : null)); // prettier-ignore
    if (!way) return;
    const is = (o, w) => {
      const q = this.#told(o);
      return q?.kind === 'figure' && (q.way === w || q.also === w || !!KIN[q.way]?.includes(w));
    };
    let f = l.find(o => is(o, way));
    if (!f) {
      // whoever robs softly and whoever leaves bread: one and the same, people say, since nobody knows either
      const g = l.find(o => !this.#told(o)?.also && (PAIR[way] ?? []).some(w => is(o, w)));
      if (g && this.r() < 0.6) {
        g.is = { ...g.is, also: way, called: CALLED.both[floor(this.r() * CALLED.both.length)] };
        f = g;
      }
    }
    if (f) {
      const F = this.#told(f);
      t.as = F.called;
      f.is = { ...f.is, n: F.n + 1, ...(F.n >= 8 && { w: 3 }), ...(F.looks && e.looks && { looks: joined(F.looks, e.looks) }) }; // prettier-ignore
      f.got = floor(trade.day); // still told
      return null;
    }
    const same = l.filter(o => {
      const q = o !== t && this.#told(o);
      return q && manner(q) === way && trade.day - q.day < 2 * YEAR;
    });
    if (same.length < (way === 'thing' ? 1 : 2)) return null;
    const looks = way === 'thing' && [...same.map(o => this.#told(o).looks), e.looks].reduce((a, l) => joined(a, l), []), // prettier-ignore
      called = looks ? named(looks, this.#called(id), this.r()) : CALLED[way][floor(this.r() * CALLED[way].length)]; // prettier-ignore
    for (const o of [t, ...same]) o.as = called;
    return {
      way,
      called,
      ...(looks && { looks }),
      n: same.length + 1,
      why: because(t.id, ...same.map(o => o.id)),
    }; // the deeds it is a name for
  }
  // Whoever sets out takes along what is told where they leave, the weightiest and now and then anything.
  sets(p) {
    const l = this.on && p.from && this.#get(p.from);
    if (!l?.length) return;
    const by = [...l].sort((a, b) => this.#worth(b) - this.#worth(a)),
      take = [by[0]];
    if (by.length > 1) take.push(by[1 + floor(this.r() * (by.length - 1))]);
    p.tales = take.slice(0, CARRY).map(t => t.id);
  }
  // And tells it where they arrive, as they remember it.
  meets(p, id) {
    if (!this.on || !p.tales || p.from === id) return;
    const l = this.#get(p.from),
      there = this.heard(id);
    for (const k of p.tales) {
      const t = l.find(o => o.id === k),
        e = t && this.#deed(k);
      if (e && this.place(e) !== id) this.#takes(id, this.#garbled(t, p.from, there));
    }
    delete p.tales;
  }
  // Once a day: what the book has let go, nobody tells any more; and what came from far away is told for a shorter time.
  dawn() {
    if (!this.on) return;
    const { s, trade } = this;
    for (const id in s)
      this.#put(
        id,
        this.#get(id).filter(t => {
          const e = this.#deed(t.id);
          return (
            e && trade.day - t.got < [0.25, 2, 10, 40][min(3, t.is?.w ?? e.w)] * YEAR * (t.hops ? 0.6 : 1)
          );
        }),
      );
  }
  // What is told in a place, newest first, each as a deed. test as for ledger.deeds: { kind, by, to, since }.
  heard(id, { kind, by, to, since = -Infinity } = {}, most = 20) {
    const K = kind && [].concat(kind);
    return this.#get(id)
      .map(t => this.#told(t))
      .filter(
        t =>
          t &&
          t.day >= since &&
          (!K || K.includes(t.kind)) &&
          (by === undefined || t.by === by) &&
          (to === undefined || t.to === to),
      ) // prettier-ignore
      .sort((a, b) => b.day - a.day)
      .slice(0, most);
  }
  // What is told where somebody stands: of the nearest place. Where tales are not kept, what the book has.
  around(x, z, test = {}, most = 20) {
    const { trade } = this;
    if (!this.on) return trade.ledger?.deeds(test, most) ?? [];
    return this.heard(this.place({ x, z }), test, most);
  }
  // One deed, as it is told there; nothing if nobody there has heard.
  as(id, deed) {
    const t = this.#get(id).find(t => t.id === deed);
    return (t && this.#told(t)) ?? null;
  }
  // How it is put: 'They say', further off 'I had it from a carter out of X'.
  heardAs(t, name) {
    if (!t.hops) return '';
    if (t.bird) return 'It came by bird. ';
    return t.hops > 2
      ? 'They say, and who knows: '
      : t.from
        ? `A carter out of ${name(t.from)} had it: `
        : 'They say: ';
  }
}
