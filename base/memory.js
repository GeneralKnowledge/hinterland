// What happened to whom, for everybody who is somebody: one book, whoever they are and wherever they live. Whatever befalls people is told to it once, by
// happened(); whoever wants to know what somebody fears, longs for, is sorry about or could tell by a fire asks it. What a life makes of a person is base/lived.js.
// Kept in `s`, plain data: { of: { id: { m: [moment], sp: [spell], awake: nights without proper sleep, low: { until, does, about } } }, ev, next }.
// What several went through is kept once, in ev: { key: { ...e, n: how many still remember it } }; a moment is only [key], with what this one did if not everybody
// did the same: [key, did], or [key, null, 1] for the one it was done to. life() puts them together again.
//   happened(e)       e: { day, who: [ids], to, thing, did, place, when, seen, well, danger, hurt, loss, relief, wonder, good, wrong, common, living, came, alone, id, facts }
//                     who: those it happened to, or who did it; to: whom they did it to. did may be a function of the id, for not everybody does the same.
//                     facts: what else whoever tells it would say, as it was: { how deep, how near, names ... }. Only for telling, nothing is reckoned with it.
//                     keep: how many moments these keep at the most, where they are less to the world than others are.
//                     What is wrong for one is hurt or loss for the other, so both remember it, each from their side.
//   spell(id, o)      something that goes on: { thing, way, share, usual, hard, day }; told again it goes on, and until: ends it
//   struck({ by, to, saw, hurt, dead, place, id })   somebody has hit somebody, and these stood there. All of them remember it, each from where they stood
//   knows(id), learns(id, trade, n)   what somebody has learned to do, 0 to 1
//   maimed(id, { what, side, how, by, place, seen })   and lost(id): what somebody has lost for good, [{ what: 'arm' | 'leg' | 'eye' | 'scar', side, how, by, day }]
//   past(id)          where somebody was before they lived where they live now, and whose they are, for whoever has changed places (residents.js writes it):
//                     { home, was, left, why, name, born, sex, kind, bold, hues, kin: { id: [what they are to them, name] }, own }, or undefined
//   life(id)          as lived.js wants it; marks(id), wants(id): what has come of it
//   night(id, o)      one night of somebody: what is about, how cold and hungry they are. Gives what it did to them, or null: { does, turn, about, from } when it was too much
import { hash } from './random.js';
import { marks, wants, stirred, strain, breaks } from './lived.js';

// Why somebody goes who is not on the road then, because something else has them in its care: a band, robbers, an army, whoever leads them (residents.js).
export const KEPT = new Set(['wild', 'robber', 'levy', 'sworn', 'bound', 'along']);
// What somebody is afraid of or longs for, for whoever says it aloud: a person is in the book by a number or a name only the book knows.
export const word = t => (typeof t === 'number' || /^p\d+$|[#:]\d/.test(t) ? 'somebody' : t);

const NONE = Object.freeze([]),
  NOTHING = Object.freeze({}),
  KEEP = 14, // so many moments stay with somebody; of the others they could not say any more when it was
  MOST = 900, // people
  MOVED = 500, // of whom so many have a past somewhere else
  num = id =>
    typeof id === 'number' ? id : [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  FIELDS = [
    'danger',
    'hurt',
    'loss',
    'relief',
    'wonder',
    'good',
    'wrong',
    'seen',
    'well',
    'common',
    'living',
    'came',
    'alone',
    'place',
    'when',
    'facts',
  ];
// How heavy it was, roughly, for choosing what to keep.
const heavy = m => Math.max(m.danger ?? 0, m.hurt ?? 0, m.loss ?? 0, m.wonder ?? 0, m.wrong ?? 0, m.good ?? 0, (m.seen ?? 0) * Math.abs(m.well ?? 0)); // prettier-ignore

export class Memory {
  constructor(s, day = () => 0) {
    this.s = s;
    this.day = day;
    this.known = new Map();
    s.of ??= {};
    s.ev ??= {};
    s.next ??= 1;
  }
  #of(id) {
    const { of } = this.s;
    if (!of[id]) {
      const all = Object.keys(of),
        // those nobody has heard of for longest; but not whoever is away from home, for they may come back with it
        away = k => +!!(this.s.past?.[k] && !this.s.past[k].at);
      if (all.length >= MOST) for (const k of all.sort((a, b) => away(a) - away(b) || (of[a].last ?? 0) - (of[b].last ?? 0)).slice(0, MOST / 10)) this.#drop(k); // prettier-ignore
      of[id] = { m: [], sp: [] };
    }
    this.known.delete(String(id));
    return of[id];
  }
  // How somebody is by nature: that alone comes with them, and is only a leaning.
  temper(id) {
    const n = num(id);
    const bold = Math.max(0, Math.min(1, hash(n, 2, 2061) + 0.3 * (this.luck?.(id) ?? 0)));
    return { broods: hash(n, 1, 2061), bold, open: hash(n, 3, 2061) };
  }
  happened(e) {
    const day = Math.round((e.day ?? this.day()) * 100) / 100,
      key = this.s.next++,
      id = e.id ?? 'x' + key,
      each = typeof e.did === 'function',
      own = {
        id,
        day,
        thing: e.thing,
        to: e.to,
        by: e.who?.[0],
        did: each ? undefined : e.did,
        back: e.back,
      },
      ev = { n: 0, id, day };
    for (const k of FIELDS) own[k] = e[k];
    for (const k in own) if (own[k] !== undefined && own[k] !== null && own[k] !== 0) ev[k] = own[k];
    this.s.ev[key] = ev;
    const put = (who, m) => {
      const L = this.#of(who);
      L.last = day;
      L.m.push(m);
      ev.n++;
      while (L.m.length > (e.keep ?? KEEP)) {
        const weight = m => heavy(this.#moment(m)) * 0.5 ** ((day - this.s.ev[m[0]].day) / 200),
          least = L.m.slice(0, -2).reduce((a, m) => (weight(m) < weight(a) ? m : a));
        L.m.splice(L.m.indexOf(least), 1);
        this.#gone([least]);
      }
    };
    for (const who of e.who ?? []) put(who, each ? [key, e.did(who)] : [key]);
    if (e.to !== undefined && e.who?.length) put(e.to, [key, each ? e.did(e.who[0]) : null, 1]);
    if (!ev.n) delete this.s.ev[key];
    return id;
  }
  // Nobody remembers it any more: then it is gone from here. The ledger may still have it.
  #gone(list) {
    for (const [key] of list) if (!--this.s.ev[key].n) delete this.s.ev[key];
  }
  // What is written here of somebody, and nowhere else.
  own(id) {
    return (this.s.of[id]?.m ?? []).map(m => this.#moment(m));
  }
  // One moment as the one it belongs to has it.
  #moment([key, own, done]) {
    const { n, by, back, ...e } = this.s.ev[key],
      did = own ?? e.did;
    if (done) {
      const {
        id,
        day,
        hurt = e.wrong ? 0.4 * e.wrong : 0,
        loss,
        danger,
        relief,
        good,
        place,
        when,
        seen,
        facts,
      } = e;
      return { id, day, thing: by, living: true, did: back ?? 'watched', by, what: did, hurt, loss, danger, relief, good, place, when, seen, facts }; // prettier-ignore
    }
    const m = { ...e, thing: e.thing ?? e.to, did };
    // whoever did it was not hurt by it
    if (e.to !== undefined && e.wrong) (delete m.hurt, delete m.loss, delete m.danger);
    return m;
  }
  spell(id, { thing, way, day = this.day(), until, ...o }) {
    const L = this.#of(id),
      had = L.sp.find(s => s.thing === thing && s.way === way && s.until === undefined);
    L.last = day;
    if (had) Object.assign(had, o, until === undefined ? {} : { until });
    else if (until === undefined || o.from !== undefined) L.sp.push({ id: 'x' + this.s.next++, thing, way, from: o.from ?? day, ...o, ...(until !== undefined && { until }) }); // prettier-ignore
    if (L.sp.length > 5) L.sp.shift();
  }
  // One blow. Whoever stood there is afraid of the one who gave it, and the more so if that was the end of somebody; a beating is one thing that they saw, not ten.
  struck({ by, to, name, saw = [], hurt = 0.5, dead = false, place, id, facts, day = this.day() }) {
    const last = (who, of) => {
        const m = (this.s.of[who]?.m ?? []).map(m => this.#moment(m)).findLast(m => m.thing === of);
        return m ? day - m.day : 99;
      },
      cap = v => Math.max(0, Math.min(1, v));
    // to null: the two of them have it from somewhere else, and this is for those who saw
    if (dead && to !== null) {
      if (to !== undefined) this.forget(to);
      this.happened({ day, id, who: [by], thing: name ?? to, did: 'struck', wrong: 0.9, place });
    } else if ((to ?? null) !== null && last(to, by) > 0.01) this.happened({ day, id, who: [by], to, did: 'struck', living: 1, wrong: cap(0.35 + hurt), hurt: cap(0.3 + hurt), danger: cap(0.3 + 0.8 * hurt), place, facts }); // prettier-ignore
    const fresh = saw.filter(who => who !== to && who !== by && (dead || last(who, by) > 0.02)).slice(0, 12);
    if (fresh.length) this.happened({ day, id, who: fresh, thing: by, did: i => ['watched', 'hid', 'ran', 'kept quiet', 'shouted'][Math.floor(5 * hash(num(i), 6, 2071))], living: 1, danger: dead ? 0.75 : cap(0.35 + 0.3 * hurt), common: 0.2, place }); // prettier-ignore
  }
  // Something of somebody is gone for good, or stays to be seen. The moment itself may fade; this does not.
  maimed(id, { what, side = 1, how, by, place, seen, day = this.day() }) {
    const l = ((this.s.lost ??= {})[id] ??= []),
      bad = { arm: 0.9, leg: 0.9, eye: 0.8 }[what] ?? 0.35;
    if (what !== 'scar' && l.some(o => o.what === what && o.side === side)) return l;
    l.push({ what, side, day: Math.round(day * 100) / 100, ...(how && { how }), ...(by !== undefined && { by }) }); // prettier-ignore
    // a face has room for so many
    const scars = l.filter(o => o.what === 'scar');
    if (scars.length > 4) l.splice(l.indexOf(scars[0]), 1);
    if (by === undefined || by === id) this.happened({ day, who: [id], thing: how ?? 'the accident', did: 'held', hurt: bad, danger: bad, loss: 0.6 * bad, place, seen }); // prettier-ignore
    else this.happened({ day, who: [by], to: id, did: 'struck', back: 'stood', living: 1, wrong: 0.6 * bad, hurt: bad, danger: bad, loss: 0.6 * bad, place, seen }); // prettier-ignore
    return l;
  }
  lost(id) {
    return this.s.lost?.[id] ?? NONE;
  }
  // What somebody has learned to do, { trade: 0 to 1 }, and that they have learned a little more of it. It stays with them wherever they go.
  knows(id) {
    return this.s.knows?.[id] ?? NOTHING;
  }
  learns(id, trade, n) {
    const o = ((this.s.knows ??= {})[id] ??= {});
    return (o[trade] = Math.min(1, Math.round(((o[trade] ?? 0) + n) * 1e4) / 1e4));
  }
  past(id) {
    return this.s.past?.[id];
  }
  // o: null where it does not matter any more.
  hails(id, o) {
    const all = (this.s.past ??= {});
    delete all[id];
    if (!o) return;
    all[id] = o;
    const l = Object.keys(all);
    // those who have long had a place of their own again first, and then whoever left longest ago
    if (l.length > MOVED) for (const k of l.sort((a, b) => +!all[a].at - +!all[b].at || all[a].left - all[b].left).slice(0, MOVED / 10)) delete all[k]; // prettier-ignore
  }
  // elsewhere: (id) => a life, for those whose book is kept somewhere else, as a village's is.
  life(id) {
    const there = this.elsewhere?.(id),
      L = this.s.of[id] ?? {};
    if (there) return L.m ? { ...there, moments: [...there.moments, ...this.own(id)] } : there;
    return {
      id: num(id),
      temper: this.temper(id),
      moments: this.own(id),
      spells: L.sp ?? [],
    };
  }
  // Asked for often, and it changes slowly: reckoned for two days at a time, always the same two, so that a saved world goes on just as it would have.
  marks(id, day = this.day()) {
    if (!this.s.of[id]) return this.elsewhere?.(id) ? marks(this.life(id), day) : [];
    const k = String(id),
      pair = Math.floor(day / 2),
      had = this.known.get(k);
    if (had?.pair === pair) return had.l;
    const l = marks(this.life(id), pair * 2 + 2);
    this.known.set(k, { pair, l });
    return l;
  }
  wants(id, day) {
    return wants(this.marks(id, day));
  }
  // How somebody stands to another, from -1 to 1, by what there was between them.
  feels(id, about, day) {
    const m = this.marks(id, day).find(m => m.about === about);
    return m ? Math.max(-1, Math.min(1, m.pull + 0.4 * m.grief - m.fear)) * m.strength : 0;
  }
  night(id, { around = [], hungry = 0, cold = 0, pain = 0, alone = 0 } = {}, day = this.day()) {
    const L = this.s.of[id];
    if (!L) return null;
    if (L.low && L.low.until > day) return null; // it has them already
    delete L.low;
    const list = this.marks(id, day),
      stirs = around.length ? [stirred(list, around, { dark: 1, alone })].filter(Boolean) : [],
      afraid = Math.max(0, ...stirs.filter(q => q.how === 'nervous').map(q => q.much));
    // whoever lies listening does not sleep, and one good night does not make up for four bad ones
    L.awake = afraid > 0.2 ? Math.min(9, (L.awake ?? 0) + afraid) : Math.max(0, (L.awake ?? 0) * 0.6 - 0.3);
    if (!L.awake) delete L.awake;
    if (!list.length) return null;
    const load = strain({ awake: L.awake ?? 0, hungry, cold, pain, alone, stirs }, list),
      out = breaks(load, list, this.temper(id), num(id), Math.floor(day));
    if (!out) return null;
    L.low = { until: day + out.days, does: out.does, about: out.about };
    // it has come out, and for a while there is less of it. broke: how often this has happened to them, and when last
    delete L.awake;
    L.broke = { n: (L.broke?.n ?? 0) + 1, day: Math.floor(day) };
    return { ...out, n: L.broke.n };
  }
  // How somebody is just now, for whoever draws them or talks to them: null, or { does, about }.
  low(id, day = this.day()) {
    const L = this.s.of[id]?.low;
    return L && L.until > day ? L : null;
  }
  // Somebody goes by another name in the book from now on, because they live somewhere else. What was kept elsewhere is written down here, as far as it weighs.
  becomes(from, to) {
    this.renamed?.(from, to); // what is theirs goes by the new name too (owns.js)
    const there = this.elsewhere?.(from),
      L = this.s.of[from];
    delete this.s.of[from]; // out of the book first: when it is full, making room for the new name must not throw this one away
    for (const m of (there?.moments ?? [])
      .sort((a, b) => heavy(b) - heavy(a))
      .slice(0, 5)
      .sort((a, b) => a.day - b.day)) {
      const key = this.s.next++,
        done = m.by !== undefined,
        ev = { n: 1, id: 'x' + key, day: m.day, thing: m.thing, by: m.by, did: done ? m.what : m.did, back: done ? m.did : undefined }; // prettier-ignore
      for (const k of FIELDS) ev[k] = m[k];
      for (const k in ev) if (ev[k] === undefined || ev[k] === null || ev[k] === 0) delete ev[k];
      this.s.ev[key] = ev;
      this.#of(to).m.push(done ? [key, null, 1] : [key]);
    }
    if (L) {
      const N = this.#of(to);
      N.m = [...L.m, ...N.m];
      N.sp = [...(L.sp ?? []), ...(N.sp ?? [])];
      N.last = Math.max(L.last ?? 0, N.last ?? 0);
      this.known.delete(String(from));
    }
    if (this.s.lost?.[from]) {
      this.s.lost[to] = this.s.lost[from];
      delete this.s.lost[from];
    }
    if (this.s.knows?.[from]) {
      this.s.knows[to] = this.s.knows[from];
      delete this.s.knows[from];
    }
    const { past } = this.s;
    if (past?.[from]) {
      past[to] = past[from];
      delete past[from];
    }
    // and whoever remembers them, or is theirs, means the same person as before
    for (const k in past ?? {})
      if (past[k].kin?.[from]) {
        past[k].kin[to] = past[k].kin[from];
        delete past[k].kin[from];
      }
    const told = new Set();
    for (const k in this.s.ev) {
      const ev = this.s.ev[k];
      for (const f of ['thing', 'by', 'to']) if (ev[f] === from) ((ev[f] = to), told.add(+k));
    }
    if (told.size)
      for (const id of [...this.known.keys()])
        if (this.s.of[id]?.m.some(([k]) => told.has(k))) this.known.delete(id);
  }
  forget(id) {
    if (this.s.past) delete this.s.past[id];
    if (this.s.lost) delete this.s.lost[id];
    if (this.s.knows) delete this.s.knows[id];
    this.#drop(id);
  }
  #drop(id) {
    this.#gone(this.s.of[id]?.m ?? []);
    delete this.s.of[id];
    this.known.delete(String(id));
  }
}
