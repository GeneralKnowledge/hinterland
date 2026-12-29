// What happened to whom, for everybody who is somebody: one book, whoever they are and wherever they live. Whatever befalls people is told to it once, by
// happened(); whoever wants to know what somebody fears, longs for, is sorry about or could tell by a fire asks it. What a life makes of a person is base/lived.js.
// Kept in `s`, plain data: { of: { id: { m: [moment], sp: [spell], awake: nights without proper sleep, low: { until, does, about } } }, ev, next }.
// What several went through is kept once, in ev: { key: { ...e, n: how many still remember it } }; a moment is only [key], with what this one did if not everybody
// did the same: [key, did], or [key, null, 1] for the one it was done to. life() puts them together again.
//   happened(e)       e: { day, who: [ids], to, thing, did, place, when, seen, well, danger, hurt, loss, relief, wonder, good, wrong, common, living, came, alone, id }
//                     who: those it happened to, or who did it; to: whom they did it to. did may be a function of the id, for not everybody does the same.
//                     What is wrong for one is hurt or loss for the other, so both remember it, each from their side.
//   spell(id, o)      something that goes on: { thing, way, share, usual, hard, day }; told again it goes on, and until: ends it
//   life(id)          as lived.js wants it; marks(id), wants(id): what has come of it
//   night(id, o)      one night of somebody: what is about, how cold and hungry they are. Gives what it did to them, or null: { does, turn, about, from } when it was too much
import { hash } from './random.js';
import { marks, wants, stirred, strain, breaks } from './lived.js';

const KEEP = 14, // so many moments stay with somebody; of the others they could not say any more when it was
  MOST = 900, // people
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
      const all = Object.keys(of);
      if (all.length >= MOST) for (const k of all.sort((a, b) => (of[a].last ?? 0) - (of[b].last ?? 0)).slice(0, MOST / 10)) this.forget(k); // prettier-ignore
      of[id] = { m: [], sp: [] };
    }
    this.known.delete(String(id));
    return of[id];
  }
  // How somebody is by nature: that alone comes with them, and is only a leaning.
  temper(id) {
    const n = num(id);
    return { broods: hash(n, 1, 2061), bold: hash(n, 2, 2061), open: hash(n, 3, 2061) };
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
      if (L.m.length > KEEP) {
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
      } = e;
      return { id, day, thing: by, living: true, did: back ?? 'watched', by, what: did, hurt, loss, danger, relief, good, place, when, seen }; // prettier-ignore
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
  // elsewhere: (id) => a life, for those whose book is kept somewhere else, as a village's is.
  life(id) {
    const there = this.elsewhere?.(id);
    if (there) return there;
    const L = this.s.of[id] ?? {};
    return {
      id: num(id),
      temper: this.temper(id),
      moments: (L.m ?? []).map(m => this.#moment(m)),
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
  forget(id) {
    this.#gone(this.s.of[id]?.m ?? []);
    delete this.s.of[id];
    this.known.delete(String(id));
  }
}
