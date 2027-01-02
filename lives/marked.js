// What it did to them. What somebody knows of is already in the book (`knows`), and nothing is written down a second time: here it is weighed as base/lived.js
// wants it, so that whoever was robbed at night, buried a child or went hungry for a winter is changed by it, and somebody who was not, is not.
// Three things come of it. How somebody is (`mood`): the temper they were born with, moved by what they carry. What they lie awake over. And, for a few, the
// day it is too much (`undone`): they do no work and see nobody for a while, it shows, and whoever is fond of them comes and sits with them, or it ends in words.
// Only after begin(). Kept in rest.marked: { of: { p: { bold, kind, greedy, dutiful, open: how far moved, awake, low: { until, does, about }, broke: { n, day } } } }
import { hash } from '../base/random.js';
import { marks, wants, stirred, strain, breaks, DID } from '../base/lived.js';

const YEAR = 96,
  MUCH = 1.8, // how much of somebody is what happened to them, against how they were born
  EVERY = 3, // days between two looks at the same person
  KINDNESS = { fed: 0.8, takenin: 0.9, healed: 0.6, shown: 0.4, ranhome: 0.8, helped: 0.7, gave: 0.6, tookon: 0.7, brought: 0.6, foundkey: 0.5, forgave: 0.5, lent: 0.3, lentcow: 0.5, broughtout: 0.8, pardoned: 0.7, sat: 0.6, letoffdues: 0.5, boughtfree: 1 }, // prettier-ignore
  TAKEN = {
    keptit: 0.35,
    broke: 0.3,
    spoiled: 0.25,
    theft: 0.45,
    tookback: 0.35,
    squeezed: 0.3,
    hushed: 0.4,
    tookcow: 0.4,
    keptkey: 0.4,
    defaulted: 0.3,
  },
  // in front of everybody. Above 0: well
  LOOKS = { banished: -1, dismissed: -0.7, punished: -0.7, ousted: -0.8, slighted: -0.45, shunned: -0.8, accused: -0.4, sentoff: -0.5, refusedhome: -0.5, sentback: -0.6, appointed: 0.5, cleared: 0.3 }, // prettier-ignore
  BEASTS = { lostcow: 0.45, fox: 0.2, strayed: 0.25 },
  one = (l, p, k) => l[Math.floor(l.length * hash(+p.slice(1), k, 2081))], // the same somebody does the same again
  round = v => Math.round(v * 100) / 100 + 0,
  cap = (v, a, b) => Math.min(b, Math.max(a, v));

export class Marked {
  constructor(L) {
    this.L = L;
    this.b = L.b;
    this.known = new Map();
  }
  get s() {
    return this.L.rest?.marked;
  }
  begin() {
    if (this.s) return;
    this.L.rest.marked = { of: {} };
    for (const p of this.L.people()) this.#moved(p, this.marks(p));
  }
  // One thing somebody knows of, as it weighs on them; null for what was none of their business.
  #moment(p, k) {
    const { L, b } = this,
      d = L.believed(k),
      { kind } = d,
      to = kind === 'died' && d.day < 1 ? d.by : d.to, // in the generator's years it is written so
      home = L.home(p),
      ours = x => !!x && (x === p || x === home || (x[0] === 'p' && !!home && L.home(x) === home)),
      is = (thing, o) => ({ id: k.of, day: d.day, thing, place: ours(d.to) ? 'home' : undefined, ...o }),
      who = d.by ?? null;
    if (kind === 'died') {
      const f = to && to !== p ? L.feel(p, to) : 0;
      if (f < 0.35) return null;
      const bad = { violence: 0.6, hunger: 0.5, birth: 0.3 }[d.what] ?? 0,
        old = d.what === 'age' ? 0.6 : 1; // it was time
      return is(to, { did: one(['wept', 'kept quiet', 'held', 'watched', 'dug'], p, 1), loss: 0.95 * f * old, danger: bad, place: 'the grave' }); // prettier-ignore
    }
    if (kind === 'ill') {
      if (to !== p) return null; // whoever lies there is worried over while it lasts, not afterwards
      return is('illness', { did: 'lay still', danger: 0.5, hurt: 0.35, relief: b.get(p).ill === k.of ? 0 : 0.75, alone: b.members(home ?? '').length < 2 ? 1 : 0 }); // prettier-ignore
    }
    if (kind === 'struck' || kind === 'killed') {
      if (who === p) return is(to, { did: 'struck', wrong: kind === 'killed' ? 1 : 0.5, to, living: kind !== 'killed' }); // prettier-ignore
      if (!who) return null;
      const near = to === p ? 1 : 0.25 + 0.6 * Math.max(0, to ? L.feel(p, to) : 0);
      return is(who, { did: one(['ran', 'stood', 'watched', 'shouted'], p, 2), living: true, danger: (kind === 'killed' ? 0.8 : 0.6) * near * k.sure, hurt: to === p ? 0.6 : 0 }); // prettier-ignore
    }
    if (kind === 'beat') {
      if (who === p) return is(to, { did: 'struck', wrong: 0.25, to, living: true });
      return is(who, { did: to === p ? one(['stood', 'kept quiet', 'ran', 'wept'], p, 6) : 'watched', living: true, hurt: to === p ? 0.45 : 0, danger: to === p ? 0.45 : 0.1, seen: 0.3, well: to === p ? -0.4 : 0 }); // prettier-ignore
    }
    if (kind === 'bound') return who === p ? is('home', { did: 'left', loss: 0.3, alone: 1, place: undefined }) : null; // prettier-ignore
    if (kind === 'gavehands') return ours(to) ? is('home', { did: one(['kept quiet', 'stood', 'wept'], p, 7), loss: 0.5, wrong: 0.3, seen: 0.4, well: -0.5 }) : null; // prettier-ignore
    if (kind === 'learned' || kind === 'tookshop') return who === p ? is('the trade', { did: 'held', good: 0.6, seen: 0.6, well: 0.8 }) : null; // prettier-ignore
    if (TAKEN[kind]) {
      if (who === p) return is(d.what ?? 'coin', { did: 'kept quiet', wrong: round(TAKEN[kind] * (0.5 + (b.get(p).temper.dutiful ?? 0.5))), to }); // prettier-ignore
      // in the night, where they sleep; and it is worst not to know who
      if (ours(to)) return is(who ?? 'thieves', { did: one(['shouted', 'counted', 'watched', 'stood'], p, 3), loss: TAKEN[kind], danger: kind === 'theft' ? (who ? 0.25 : 0.4) : 0, when: 'dark', came: 1, living: !!who }); // prettier-ignore
      return null;
    }
    if (KINDNESS[kind]) {
      const w = KINDNESS[kind];
      if (ours(to) && who && who !== p) return is(who, { did: 'shared', living: true, danger: 0.4 * w, relief: 0.9, good: 0.7 * w }); // prettier-ignore
      if (who === p && ['fed', 'takenin', 'healed', 'sat'].includes(kind)) return is(to ?? d.who[0], { did: 'shared', living: true, good: 0.35 * w }); // prettier-ignore
      return null;
    }
    if (LOOKS[kind]) return to === p ? is(who ?? 'the others', { did: LOOKS[kind] < 0 ? one(['hid', 'kept quiet', 'shouted', 'stood'], p, 4) : 'stood', living: true, seen: 0.8, well: LOOKS[kind] }) : null; // prettier-ignore
    if (BEASTS[kind]) return ours(to) || ours(d.who[0]) ? is('the animals', { did: 'counted', loss: BEASTS[kind], place: 'the pen' }) : null; // prettier-ignore
    if (kind === 'fell') return who === p ? is({ ladder: 'the ladder', well: 'the well', ice: 'ice' }[d.more?.at] ?? 'the dark', { did: 'kept quiet', hurt: 0.55, danger: 0.5, place: undefined }) : null; // prettier-ignore
    if (kind === 'refused') return ours(to) && who ? is(who, { did: 'kept quiet', living: true, loss: 0.3, seen: 0.3, well: -0.5 }) : null; // prettier-ignore
    if (kind === 'quarrel') return (who === p || to === p) ? is(who === p ? to : who, { did: 'shouted', living: true, hurt: 0.25, seen: 0.4, well: -0.3 }) : null; // prettier-ignore
    if (kind === 'wed') return who === p || to === p ? is(who === p ? to : who, { did: 'held', living: true, good: 0.7 }) : null; // prettier-ignore
    if (kind === 'born') return d.by === p || b.get(d.to).father === p ? is(d.to, { did: 'held', living: true, good: 0.6, danger: d.by === p ? 0.45 : 0.2, relief: 0.9 }) : null; // prettier-ignore
    if (kind === 'leader') return who === p ? is('this place', { did: 'stood', seen: 0.9, well: 0.7 }) : null;
    if (kind === 'darksun' || kind === 'redmoon') return is(kind === 'darksun' ? 'the sun' : 'the moon', { did: one(['watched', 'kept quiet', 'sang', 'hid'], p, 5), wonder: 0.85, danger: 0.4, relief: 0.6, common: 0.7, when: kind === 'darksun' ? 'noon' : 'dark' }); // prettier-ignore
    if (kind === 'undone') return to !== p && to && L.feel(p, to) > 0.4 ? is(to, { did: 'held', living: true, loss: 0.25, danger: 0.15 }) : null; // prettier-ignore
    return null;
  }
  // also: (p) => moments of theirs that are written down somewhere else, as a wound is in base/memory.js, with days as they are here.
  // Somebody's life, as base/lived.js has it.
  life(p, all = true) {
    const { L, b } = this,
      moments = [...((all && this.also?.(p)) || [])],
      spells = [],
      home = L.home(p);
    for (const k of L.known(p)) {
      const e = b.get(k.of);
      if (e.kind === 'hungry') {
        if (!e.who.includes(home) && !b.get(p).homes.some(x => e.who.includes(x.who))) continue;
        // so long as it lasts; afterwards two weeks are a fair guess
        const still = (L.rest.hungry[home] ?? 0) > 0 && e.id === this.#hunger(home);
        spells.push({ id: k.of, thing: 'bread', way: 'without', from: e.day - 4, until: still ? undefined : e.day + 14, share: 1, usual: 0.25, hard: 0.75 }); // prettier-ignore
      } else {
        const m = this.#moment(p, k);
        if (m) moments.push(m);
      }
    }
    for (const s of this.s?.ate ?? []) if (s.who.includes(p)) spells.push({ id: s.thing, way: 'ate', thing: s.thing, from: s.from, until: s.until, share: 1, usual: 0.1, hard: s.hard }); // prettier-ignore
    const { bold = 0.5, open = 0.5 } = b.get(p).temper;
    return { id: +p.slice(1), temper: { bold, open, broods: hash(+p.slice(1), 1, 2061) }, moments, spells };
  }
  #hunger(h) {
    return this.b.w.events.findLast(e => e.kind === 'hungry' && e.who[0] === h)?.id;
  }
  // The same all day, unless something happens to them.
  marks(p) {
    const had = this.known.get(p);
    if (had?.day === this.b.day) return had.l;
    const l = marks(this.life(p), this.b.day);
    this.known.set(p, { day: this.b.day, l });
    return l;
  }
  heard(p) {
    this.known.delete(p);
  }
  // What there was to eat when there was hardly anything else, and for how long. Some never want to see it again, and some are thankful to it for ever.
  #only() {
    const { L, b, s } = this;
    s.only ??= {};
    s.ate ??= [];
    for (const h in s.only) if (!b.is(h)) delete s.only[h];
    for (const h of L.rest.homes) {
      if (!b.is(h)) continue;
      const all = L.meals(h),
        top = ['milk', 'eggs', 'bread', 'meat', 'cheese', 'grain', 'flour'].find(k => all > 0 && L.has(h, k) > 0.8 * all) ?? null, // prettier-ignore
        o = (s.only[h] ??= { k: top, from: b.day, hard: 0 });
      o.hard = Math.max(o.hard, cap(0.25 * (L.rest.hungry[h] ?? 0), 0, 1));
      if (o.k === top || (!all && o.k)) continue;
      if (o.k && b.day - o.from > 20 && o.hard > 0.4) s.ate.push({ who: b.members(h).filter(p => L.age(p) > 5), thing: o.k, from: o.from, until: b.day, hard: o.hard }); // prettier-ignore
      s.only[h] = { k: top, from: b.day, hard: 0 };
    }
    if (s.ate.length > 24) s.ate.splice(0, s.ate.length - 24);
  }
  wants(p) {
    return wants(this.marks(p));
  }
  // How far what they carry has moved them from how they were born.
  #moved(p, list) {
    const o = { bold: 0, kind: 0, greedy: 0, dutiful: 0, open: 0 };
    for (const m of list) {
      const f = m.strength,
        somebody = m.about[0] === 'p' && m.living;
      o.bold += f * (0.3 * m.pride - 0.45 * m.fear - 0.2 * m.shame);
      o.kind += f * (somebody ? 0.35 * m.pull - 0.4 * m.fear - 0.2 * m.shame : 0) + 0.2 * f * m.guilt;
      o.greedy +=
        f * (0.5 * m.want + 0.15 * m.grief * (somebody ? 0 : 1)) - (somebody ? 0.2 * f * m.pull : 0);
      o.dutiful += f * (0.35 * m.guilt + 0.2 * m.pride - 0.3 * (m.shame + (somebody ? m.fear : 0)));
      o.open += f * (0.25 * m.pull - 0.35 * m.shame - 0.3 * m.guilt - 0.3 * m.grief - 0.15 * m.fear);
    }
    const s = (this.s.of[p] ??= {});
    for (const k in o) {
      const v = round(cap(o[k] * MUCH, -0.4, 0.4));
      if (v) s[k] = v;
      else delete s[k];
    }
    return s;
  }
  // How somebody is now. Without begin(), and for most people on most days, as they were born.
  mood(p, temper) {
    const s = this.s?.of[p];
    if (!s) return temper;
    const o = { ...temper };
    for (const k in temper) if (s[k]) o[k] = cap(temper[k] + s[k], 0, 1);
    return o;
  }
  low(p) {
    const l = this.s?.of[p]?.low;
    return l && l.until > this.b.day ? l : null;
  }
  step() {
    if (!this.s) return;
    const { L, b } = this,
      here = L.people();
    this.#only();
    for (const p in this.s.of) if (!b.is(p)) delete this.s.of[p];
    for (const p of here) {
      if ((b.day + +p.slice(1)) % EVERY || !b.is(p) || L.age(p) < 7) continue;
      const list = this.marks(p),
        s = this.#moved(p, list);
      if (s.low && s.low.until <= b.day) delete s.low;
      if (!s.low) this.#nights(p, s, list);
    }
  }
  // A few nights of theirs. What is about in the dark is what happened to others lately, and who sleeps under the same roof or next door.
  #nights(p, s, list) {
    const { L, b } = this,
      r = b.get(p),
      h = L.home(p),
      place = b.place(p),
      around = [];
    if (!h) return;
    for (const m of list) {
      if (m.about === 'thieves' && L.known(p).some(k => b.day - k.day < 8 && b.get(k.of).kind === 'theft')) around.push({ thing: 'thieves', near: 0.6 }); // prettier-ignore
      if (m.about === 'illness' && b.members(h).some(q => b.get(q).ill)) around.push({ thing: 'illness', near: 0.8 }); // prettier-ignore
      if (m.about === 'bread' && L.lasts(h) < 4) around.push({ thing: 'bread', near: 0.8 });
      if (/^p\d/.test(m.about) && b.is(m.about) && m.fear > 0.1 && b.place(m.about) === place) around.push({ thing: m.about, near: L.home(m.about) === h ? 0.9 : 0.4 }); // prettier-ignore
    }
    const stirs = around.length ? [stirred(list, around, { dark: 1 })].filter(Boolean) : [],
      afraid = Math.max(0, ...stirs.filter(q => q.how === 'nervous').map(q => q.much)),
      grief = Math.max(0, ...list.map(m => m.strength * m.grief)),
      worry = b.members(h).some(q => q !== p && b.get(q).ill && L.feel(p, q) > 0.5) ? 0.5 : 0,
      much = Math.max(afraid, grief > 0.3 ? 1.3 * grief : 0, worry);
    s.awake = round(much > 0.2 ? Math.min(9, (s.awake ?? 0) + EVERY * 0.7 * much) : Math.max(0, (s.awake ?? 0) * 0.3 - 0.5)); // prettier-ignore
    if (!s.awake) delete s.awake;
    if (!list.length || (s.broke && b.day - s.broke.day < 40)) return;
    const load = strain({ awake: s.awake ?? 0, hungry: cap((L.rest.hungry[h] ?? 0) / 8, 0, 1), pain: r.ill ? 0.6 : 0, cold: L.poor.is(p) && b.day % YEAR > 24 && b.day % YEAR < 49 ? 0.8 : 0, alone: b.members(h).length < 2 ? 1 : 0, stirs }, list), // prettier-ignore
      out = breaks(load, list, this.life(p).temper, +p.slice(1), b.day);
    if (out) this.#broke(p, s, out);
  }
  #broke(p, s, out) {
    const { L, b } = this,
      why = [...new Set(out.from)].filter(e => e[0] === 'e').slice(0, 3),
      e = b.tell('undone', { to: p, what: out.does, place: b.place(p), w: 1, why, more: { about: out.about, most: out.most } }); // prettier-ignore
    s.low = { until: b.day + out.days, does: out.does, about: out.about };
    s.broke = { n: (s.broke?.n ?? 0) + 1, day: b.day };
    delete s.awake;
    const near = L.people().filter(q => q !== p && b.is(q) && b.place(q) === b.place(p) && L.age(q) > 6);
    L.hear(p, e);
    for (const q of near) if (L.home(q) === L.home(p) || L.feel(q, p) > 0.3 || (DID[out.does]?.loud && L.chance('seen') < 0.5)) L.hear(q, e); // prettier-ignore
    const by = (l, f) => l.sort((x, y) => f(y) - f(x) || +x.slice(1) - +y.slice(1))[0],
      grown = near.filter(q => L.age(q) >= 14 && !this.low(q));
    if (out.turn === 'at') {
      // it comes out at somebody, and rather at one they never could stand
      const q = by(grown.filter(q => L.feel(p, q) < 0.3), q => -L.feel(p, q)); // prettier-ignore
      if (q) {
        const w = b.tell('quarrel', { by: p, to: q, place: b.place(p), why: [e], w: 2 });
        for (const x of [p, q]) L.hear(x, w);
        L.shift(q, p, -0.15, w);
        return;
      }
    }
    const q = by(grown.filter(q => b.knows(q, e) && L.feel(q, p) + 0.5 * L.temper(q).kind > 0.7), q => L.feel(q, p)); // prettier-ignore
    if (q) {
      const w = b.tell('sat', { by: q, to: p, place: b.place(p), why: [e], w: 1 });
      for (const x of [p, q]) L.hear(x, w);
    }
  }
}
