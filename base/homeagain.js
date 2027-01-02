// Somebody comes home who was away: with a band, with robbers, with an army, on the roads. What those at home make of it is looked up in what has happened, and not
// thrown with a die: how they parted, what was left for the others to pay, what that band did here in the meantime, how long it was, and what there was between them.
//   trade.homeagain.comes(id, past)   they are there (residents.js, enters). past: where they had been (memory.js)
// After that one thing happens a day, in this order, and each of them once:
//   kin         whoever is closest first: takes them in, wants to know where they were, or does not want them back
//   work        their old place, if nobody has it; else who has it, and something else to do
//   house       where others live now under what was their roof
//   neighbour   somebody who has not forgotten, for good or ill
// A place may say more of its own, as what it gives base/residents.js:
//   work(id, past, again: they have been told who has it) => { how: 'again' | 'taken' | 'new', what, of }, house(id, past) => { of }
//   feels(p, q), felt(kind, p, q, v, o)   where it keeps its own book of who thinks what of whom (lives/)
// Kept: trade.s.home = [{ id, e: the deed, day, left: when they went, why, debt, harm: [deeds], todo: [what is still to come], met: [whom of theirs] }]
import { because } from './ledger.js';
import { concerns } from './roles.js';

const { max, min, floor } = Math,
  YEAR = 96,
  BY = { wed: 0.3, parent: 0.35, child: 0.2, sibling: 0.12, house: 0.15 },
  ORDER = ['wed', 'parent', 'child', 'sibling', 'house'],
  GONE = { robber: 0.35, wild: 0.15, levy: -0.25, war: -0.25 }, // how far they think it was the other's own doing
  HARM = [
    'raided',
    'robbed',
    'helped themselves',
    'took the beast',
    'sacked',
    'took the place',
    'hides stolen',
    'mauled',
  ],
  LEFT = ['gone wild', 'went with the wolf', 'taken for the army', 'left with the debt', 'went to the sea'],
  AWAY = 12; // days: nobody asks where somebody was who was at the market

export class HomeAgain {
  constructor(trade) {
    this.trade = trade;
  }
  get l() {
    return (this.trade.s.home ??= []);
  }
  r() {
    return this.trade.r('home');
  }
  #place(id) {
    return this.trade.residents.from.find(({ at }) => at.of(id))?.at;
  }
  feels(p, q) {
    return this.#place(p)?.feels?.(p, q) ?? this.trade.lives.feels(p, q);
  }
  // p thinks so much more, or less, of q.
  #felt(kind, p, q, v, o = {}) {
    const at = this.#place(p);
    if (at?.felt) return at.felt(kind, p, q, v, o);
    this.trade.lives.happened({ who: [p], thing: q, living: 1, did: kind, ...(v < 0 ? { hurt: -v } : { good: v, relief: 0.2 }) }); // prettier-ignore
  }
  #note(kind, h, p, more) {
    const n = this.trade.node[h.node];
    return this.trade.note(kind, n, { node: h.node, who: h.id, name: p.name, w: 1, ...more });
  }
  // With whom they are out there, so that it can be told afterwards what those have done.
  #with() {
    const { trade } = this;
    for (const g of [...trade.s.gangs, ...(trade.bands?.list ?? [])])
      for (const m of g.men) {
        const o = trade.lives.past(m.i);
        if (o && !o.with?.includes(g.id)) (o.with ??= []).push(g.id);
      }
  }
  // why: the deed that brought them, if there is one.
  comes(id, past, why) {
    const { trade } = this,
      p = trade.residents.person(id),
      day = floor(trade.day),
      away = day - (past?.left ?? day);
    if (!p || away < AWAY || !past.why) return null;
    const node = p.node,
      harm = (past.with ?? []).flatMap(g => trade.ledger?.deeds({ kind: HARM, by: g, since: past.left }, 40) ?? []).filter(e => e.node === node || e.to === node).slice(0, 4), // prettier-ignore
      debt = trade.owns.s.words.find(w => w.by === id) ?? trade.ledger?.deeds({ kind: 'left with the debt', since: past.left }, 9).find(e => e.of === p.name && e.node === node), // prettier-ignore
      h = { id, node, day, went: past.left, why: past.why, harm: harm.map(e => e.id), ...(debt && { debt: debt.id ?? debt.e }), todo: ['kin', 'kin', 'kin', 'work', 'house', 'neighbour'], met: [] }; // prettier-ignore
    const left = trade.ledger?.deeds({ since: past.left - 1 }, 4000).find(e => LEFT.includes(e.kind) && e.day <= past.left + 1 && (concerns(e, past.was) || (e.soul === undefined && e.name === p.name))); // prettier-ignore
    h.e = this.#note('home after all', h, p, {
      what: past.why,
      n: away,
      why: because(why ?? past.e ?? left?.id),
      w: 2,
    })?.id;
    past.back = h.e;
    this.l.push(h);
    return h;
  }
  dawn() {
    this.#with();
    this.#fallen();
    this.#arrive();
    this.#longs();
    for (const h of [...this.l]) {
      const p = this.trade.owns.is(h.id),
        past = this.trade.lives.past(h.id);
      if (!p || p.node !== h.node || !past || !h.todo.length) {
        this.l.splice(this.l.indexOf(h), 1);
        continue;
      }
      const next = h.todo.shift();
      if (next === 'kin') this.#kin(h, p, past);
      else if (next === 'neighbour') this.#neighbour(h, p);
      else this.#asks(next, h, p, past);
    }
  }
  renamed(a, b) {
    for (const h of this.l) if (h.id === a) h.id = b;
  }
  // ---- the way back. Somebody who settled somewhere else, a year ago or more, may long for where they grew up: sooner if there is nobody of theirs where they are,
  // and only as long as there is somebody of theirs at home. Nobody is fetched: they get up one morning and walk.
  #longs() {
    const { trade } = this,
      { lives, residents } = trade,
      day = floor(trade.day),
      all = lives.s.past ?? {},
      ids = Object.keys(all);
    // one in so many is asked each day, in turn
    for (let i = day % 16; i < ids.length; i += 16) {
      const o = all[ids[i]]; // gone, if they have just left with somebody who was asked before them
      if (!o?.at || day - o.at < YEAR || !o.home || !trade.s.nodes[o.home] || this.r() > 0.03) continue;
      const p = residents.person(ids[i]);
      if (!p || p.gone || !p.free || p.node === o.home) continue;
      const here = residents.kin(p.id).length,
        there = residents.whose(p.id).some(k => k.p?.node === o.home);
      if (this.r() < (here ? 0.06 : 0.35) + (there ? 0.25 : 0)) this.sets(p, o.home);
    }
  }
  // p sets out for home. Gives back who is on the road, or null where they could not go.
  sets(p, home) {
    const { trade } = this,
      { road } = trade.residents,
      was = road.length ? road.at(-1).id : -1,
      { node, name } = p,
      old = { ...trade.lives.past(p.id) };
    p.gone = 'homesick';
    const m = road.at(-1);
    if (!m || m.id === was) return null;
    // it is the place they left first that they are coming back to
    const q = trade.lives.past(m.folk[0].mind);
    if (q && old.home === home) Object.assign(q, { home, was: old.was, own: old.own, left: old.left, why: 'homesick', kin: { ...q.kin, ...old.kin }, before: old.before }); // prettier-ignore
    const a = trade.node[node];
    this.#walks(m, a, home);
    const e = trade.note('set out for home', a, { node, who: m.folk[0].mind, name, to: home, w: 1 });
    if (e) m.e = e.id;
    return m;
  }
  #walks(m, { x, z }, home) {
    const b = this.trade.node[home];
    Object.assign(m, {
      to: home,
      home: floor(this.trade.day) + 2 + floor(Math.hypot(x - b.x, z - b.z) / 1800),
    });
  }
  // Robbers who are no more: whoever got away, and had a home once, goes there, or anywhere. e: how it ended.
  scatters(g, e) {
    const { trade } = this,
      { lives, residents } = trade;
    for (const m of g.men) {
      const o = lives.past(m.i);
      if (!o?.home || !(m.hp > 0)) continue;
      const a = trade.nearNode(g),
        r = residents.leaves({ from: a.id, why: 'robber', e: e?.id, folk: [{ name: m.n, sex: o.sex, age: (trade.day - (o.born ?? trade.day - 30 * YEAR)) / YEAR, kind: o.kind, bold: o.bold, hues: o.hues, mind: m.i }] }); // prettier-ignore
      if (r && trade.node[o.home] && this.r() < 0.7) this.#walks(r, g, o.home);
    }
  }
  // Those who fell with them: at home it is heard in the end.
  #fallen() {
    const { trade } = this,
      all = trade.lives.s.past ?? {},
      there = new Set([...trade.s.gangs, ...trade.s.parties, ...(trade.bands?.list ?? [])].flatMap(g => (g.men ?? []).map(m => String(m.i)))); // prettier-ignore
    for (const id in all) if (all[id].why === 'robber' && !all[id].at && /^\d+$/.test(id) && !there.has(id)) trade.residents.mourns(+id, 'violence'); // prettier-ignore
  }
  #arrive() {
    const { trade } = this,
      { residents } = trade;
    for (const m of residents.road.filter(m => m.home <= trade.day)) {
      residents.road.splice(residents.road.indexOf(m), 1);
      // a family before houses where nobody is left goes on together
      if (m.flock && residents.at(m.to)?.length === 0) residents.leaves({ from: m.to, why: 'homesick', e: m.e, flock: m.flock, coin: m.coin, folk: m.folk.map(({ born, ...q }) => ({ ...q, age: (trade.day - born) / YEAR })) }); // prettier-ignore
      else m.folk.forEach((q, i) => residents.enters(q.mind, m.to, { name: q.name, why: 'homesick', coin: i ? 0 : m.coin, e: m.e, ...(m.flock && { flock: m.flock }) })); // prettier-ignore
    }
  }
  // ---- their own people
  #kin(h, p, past) {
    const { trade } = this,
      near = trade.residents.whose(h.id).filter(k => k.p && k.p.adult && k.p.node === h.node && !h.met.includes(k.id)).sort((a, b) => ORDER.indexOf(a.is) - ORDER.indexOf(b.is)), // prettier-ignore
      k = near[0];
    if (!k) return void (h.todo = h.todo.filter(x => x !== 'kin'));
    h.met.push(k.id);
    const years = (h.day - h.went) / YEAR,
      // what weighs most is what is told as the reason
      weighs = [
        [GONE[h.why] ?? 0.05, h.e],
        [h.debt ? 0.3 : 0, h.debt],
        [0.18 * min(3, h.harm.length), h.harm[0]],
      ],
      v = (BY[k.is] ?? 0.1) + 0.7 * this.feels(k.id, h.id) + 0.3 * k.p.care - 0.07 * years - weighs.reduce((n, [w]) => n + w, 0), // prettier-ignore
      why = because(h.e, ...weighs.filter(([w], i) => i && w > 0).map(([, e]) => e)),
      say = {
        by: k.id,
        of: k.p.name,
        is: k.is,
        why,
        what: h.debt ? 'debt' : h.harm.length ? 'harm' : undefined,
      };
    if (v > 0.3) {
      this.#note('was taken in', h, p, { ...say, w: 1 });
      this.#felt('held', k.id, h.id, 0.35);
      return this.#felt('was taken in by', h.id, k.id, 0.45);
    }
    if (v > -0.05) {
      const e = this.#note('had to say where', h, p, say),
        open = p.care + 0.3 * this.feels(h.id, k.id) > 0.35 + 0.4 * this.r();
      this.#felt(open ? 'was told the truth by' : 'got no answer from', k.id, h.id, open ? 0.25 : -0.3);
      // who wants to stay makes up for it
      if (open && p.house !== undefined) return void trade.owns.promises(p, k.p, { what: 'coin', n: 2 + floor(3 * this.r()), days: 30, why: because(e?.id) }); // prettier-ignore
      return void this.#note('would not say where', h, p, { ...say, why: because(e?.id) });
    }
    const e = this.#note('was not wanted back', h, p, { ...say, w: 2 });
    h.turned = (h.turned ?? 0) + 1;
    h.last = e?.id;
    this.#felt('would not have back', k.id, h.id, -0.35);
    this.#felt('was turned away by', h.id, k.id, -0.55);
    if (k.is === 'wed') this.#place(h.id)?.parted?.(h.id, k.id);
    // where nobody at all wants them, they do not stay
    const others = near.length > 1 || h.met.length > h.turned;
    if (!others && p.free && this.r() < 0.75 - 0.5 * p.care) {
      this.#note('went again', h, p, { ...say, why: because(e?.id) });
      h.todo = [];
      p.gone = 'not wanted';
    }
  }
  // ---- what the place says: of their work, and of their house
  #asks(what, h, p, past) {
    const o = this.#place(h.id)?.[what]?.(h.id, past, h.taken);
    if (!o || (h.taken && o.how === 'taken')) return;
    if (what === 'house') {
      this.#note('others live there', h, p, { of: o.of, by: o.by, why: because(h.e, o.e) });
      return this.#felt('found in their house', h.id, o.by, -0.2);
    }
    const kind = { again: 'had their place again', taken: 'found their place taken', new: 'found something to do' }[o.how]; // prettier-ignore
    this.#note(kind, h, p, { what: o.what, of: o.of, by: o.by, why: because(h.e, o.e) });
    if (o.how === 'taken' && o.by) this.#felt('has the place of', h.id, o.by, -0.2);
    if (o.how === 'taken') ((h.taken = 1), h.todo.unshift('work')); // and then something else
  }
  // ---- next door
  #neighbour(h, p) {
    const { trade } = this,
      kin = new Set([h.id, ...h.met, ...trade.residents.whose(h.id).map(k => k.id)]),
      l = (trade.residents.at(h.node) ?? []).filter(q => !kin.has(q.id)).map(q => [q, this.feels(q.id, h.id) - 0.15 * h.harm.length]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || (a[0].id < b[0].id ? -1 : 1)), // prettier-ignore
      [q, v] = l[0] ?? [];
    if (!q || Math.abs(v) < 0.14) return;
    const say = { by: q.id, of: q.name, what: h.harm.length && v < 0 ? 'harm' : undefined, why: because(h.e, v < 0 ? h.harm[0] : undefined) }; // prettier-ignore
    if (v > 0) {
      const n = max(0, min(2, floor(q.bread - 3)));
      q.bread -= n;
      p.bread += n;
      this.#note('was remembered', h, p, { ...say, n });
      return this.#felt('was remembered by', h.id, q.id, 0.35);
    }
    this.#note('was not forgiven', h, p, say);
    this.#felt('was sent off by', h.id, q.id, -0.3);
  }
}
