// A few things that stay the same thing, whoever has them: a comb, a cup, a ring, a shawl. Every thing of the book (record/book.js) already says who had it, from when to when, and by
// which event it went on; here somebody makes something of that. What it was bought for is soon forgotten. Whose it was is not.
//   left        whoever was fond of the one it belonged to keeps it after them, and does not sell it: not for what it is worth, and for more only when there is no bread
//   known again somebody sees it with somebody else, and knows whose it was. Recognising is not understanding: how it came there they don't know, unless they have heard. They
//               ask, and are told what the other knows of it, which may be little; or they say nothing, and think their own
// Nothing of a thing's past is kept here: story(t) reads it from the thing. Kept in rest.keeps, only after begin():
//   dear { thing: { of: who had it, by: who keeps it, e, day } }, met { 'thing who whom': day }, seen: how many events have been looked at
import { now } from '../record/form.js';
import { DAILY } from './days.js';
import { GOODS } from './slots.js';

const { max, min, floor } = Math,
  YEAR = 96,
  OWN = new Set(['ring', 'cup', 'knife', 'pipe', 'shawl', 'spoon', 'button', 'comb', 'whistle', 'carved horse', 'rag doll', 'gold cup', 'silver candlestick', 'heirloom']), // prettier-ignore
  // how something went from one hand to the next, by the event it came of
  HOW = { died: 'left', soldon: 'sold', soldkept: 'sold', gavestolen: 'given', dealt: 'swapped', round: 'swapped', theft: 'stolen', keptit: 'found', turnedup: 'found', played: 'won', putback: 'brought back', wentmissing: 'lost', handedon: 'given' }; // prettier-ignore
DAILY.push('knewwhose');

export class Keepsakes {
  constructor(L, D) {
    this.L = L;
    this.b = L.b;
    this.D = D;
    D.keeps = this;
  }
  get r() {
    return this.L.rest?.keeps;
  }
  begin() {
    this.L.rest.keeps = { dear: {}, met: {}, seen: this.b.w.events.length };
  }
  c(of) {
    return this.L.chance('keeps ' + of);
  }
  #tell(kind, o, ...hears) {
    const e = this.b.tell(kind, { place: this.b.place(o.by ?? o.to), w: 1, ...o });
    for (const p of new Set(hears.flat())) if (p && this.b.is(p) && this.L.age(p) > 5) this.L.hear(p, e);
    return e;
  }
  // Everybody who has had it: [{ who, from, until, how: one of HOW or null, e }], the first of them first.
  story(t) {
    const { b } = this;
    return b.get(t).own.map(s => {
      const e = s.why ? b.get(s.why) : null;
      return { who: s.who, from: s.from, until: s.until, how: HOW[e?.kind] ?? null, e: e?.id ?? null };
    });
  }
  // Whoever it is with, as somebody one can speak to.
  holder(t) {
    const o = now(this.b.get(t).own);
    return !o ? null : o[0] === 'h' ? (this.b.is(o) ? this.L.head(o) : null) : o[0] === 'p' ? o : null;
  }
  // How much it is to them, beyond what it is worth: 0 for nearly everything (dealings.js asks before anything is given away).
  dear(t, p) {
    const d = this.r?.dear[t];
    return d && (d.by === p || this.L.home(d.by) === this.L.home(p)) ? 1 : 0;
  }
  step() {
    if (!this.r) return;
    this.#left();
    for (const t of this.b.w.things) {
      if (t.end !== null || !OWN.has(t.kind)) continue;
      const p = this.holder(t.id);
      if (!p || !this.b.is(p) || !this.L.home(p)) continue;
      if (this.r.dear[t.id]) this.#wanted(t, p);
      if (t.own.length > 1) this.#seen(t, p);
    }
  }

  // ---- what somebody leaves
  #left() {
    const { L, b, r } = this,
      l = b.w.events.slice(r.seen);
    r.seen = b.w.events.length;
    for (const e of l) {
      if (e.kind !== 'died' || !e.to) continue;
      // what was theirs, or the house's whose eldest they were: nobody can keep all of it, and one thing is enough
      const all = b.w.things.filter(
          t => t.end === null && OWN.has(t.kind) && t.own.some(s => s.who === e.to),
        ),
        had = all.filter(t => t.own.at(-1).why === e.id);
      const t = had.sort((x, y) => (GOODS[y.kind]?.known ?? 0) - (GOODS[x.kind]?.known ?? 0))[0],
        p = t && this.holder(t.id);
      if (!p || p === e.to || !b.is(p)) continue;
      if (L.feel(p, e.to) + 0.3 * L.temper(p).kind - 0.2 * L.temper(p).greedy < 0.25) continue;
      const k = this.#tell('keptafter', { by: p, what: t.kind, why: [e.id], more: { thing: t.id, of: e.to } }, p); // prettier-ignore
      r.dear[t.id] = { of: e.to, by: p, e: k, day: floor(b.day) };
    }
    for (const t in r.dear) {
      const d = r.dear[t],
        o = b.get(t);
      if (o.end !== null || !now(o.own)) {
        delete r.dear[t];
        continue;
      }
      const p = this.holder(t);
      if (p === d.by || !p || !b.is(p)) continue;
      // it has gone on: to somebody who is fond of the one who kept it, or it is a comb again
      const s = this.story(t).at(-1);
      if (s.how === 'left' && L.feel(p, d.by) > 0.1) r.dear[t] = { ...d, by: p, last: d.by };
      else delete r.dear[t];
    }
  }
  // Somebody would like to have it, and has the coin.
  #wanted(t, p) {
    const { L, b, r } = this,
      g = GOODS[t.kind];
    if (!g || g.worth < 3 || this.c('wanted') > 0.006) return;
    const q = this.#near(p).filter(q => L.has(L.home(q), 'coin') > 2 * g.worth + 8 && L.temper(q).greedy + 0.3 * this.c('wanted') > 0.6)[0]; // prettier-ignore
    if (!q || r.met[`${t.id} ${q} wants`]) return;
    r.met[`${t.id} ${q} wants`] = floor(b.day);
    const d = r.dear[t.id],
      hungry = L.rest.hungry[L.home(p)] > 2;
    if (!hungry) {
      const e = this.#tell('wouldnotsell', { by: p, to: q, what: t.kind, why: [d.e], more: { thing: t.id, of: d.of } }, p, q); // prettier-ignore
      // and so they have heard whose it was, and what it is to them
      if (b.knows(p, d.e)) L.hear(q, d.e, { how: 'told', from: p, sure: 0.9 });
      return void (L.temper(q).kind > 0.4 && L.shift(q, p, 0.05, e));
    }
    const n = 2 * g.worth,
      e = this.#tell('soldkept', { by: p, to: q, what: t.kind, n, why: [d.e], w: 2, more: { thing: t.id, of: d.of } }, p, q); // prettier-ignore
    b.take(L.home(q), L.home(p), 'coin', n);
    b.pass(t.id, 'own', q, e);
    delete r.dear[t.id];
  }

  // ---- and who knows it again
  #near(p) {
    const { L, b } = this,
      at = b.place(p);
    return L.people().filter(q => q !== p && q !== L.rest.you && L.age(q) > 9 && b.place(q) === at && L.home(q) !== L.home(p) && !b.get(q).ill); // prettier-ignore
  }
  // Whose it was, for somebody: they had it themselves, or it was in the house in which they were then. Null: a comb.
  #whose(t, q) {
    const { L, b } = this,
      h = L.home(q);
    for (const s of t.own.slice(0, -1).reverse()) {
      if (s.who === q || s.who === h) return s;
      // a grown-up who was fond of whoever had it has seen it in their hands often enough
      if (s.who[0] === 'p' && b.day - (s.until ?? b.day) < 12 * YEAR && b.get(q).born < s.from - 8 * YEAR && L.feel(q, s.who) > 0.35) return s; // prettier-ignore
    }
    return null;
  }
  #seen(t, p) {
    const { L, b, r } = this,
      s = t.own.at(-1);
    if (this.D.slots?.r?.loose.some(x => x.t === t.id)) return; // that is being looked for already (slots.js)
    if (b.day - s.from < 3 || this.c('seen') > 0.03 * (GOODS[t.kind]?.known ?? 0.5)) return;
    const l = this.#near(p).filter(q => !r.met[`${t.id} ${q} ${p}`]),
      q = l[floor(this.c('seen') * l.length)],
      was = q && this.#whose(t, q);
    if (!was || was.who === p || was.who === L.home(p)) return;
    r.met[`${t.id} ${q} ${p}`] = floor(b.day);
    const i = t.own.indexOf(was),
      gone = t.own[i + 1]?.why ?? was.end ?? null, // how it left them
      knows = !!gone && !!b.knows(q, gone) && !b.knows(q, gone).as,
      mine = was.who === q || was.who === L.home(q),
      e = this.#tell('knewwhose', { by: q, to: p, what: t.kind, why: gone ? [gone] : [], more: { thing: t.id, of: was.who, knows, mine } }, q); // prettier-ignore
    if (knows) return; // they know how it went, and that is that
    // They ask, or they keep it to themselves and think what they think.
    if (
      0.5 * L.temper(q).open + 0.3 * L.temper(q).bold + 0.3 * max(0, L.feel(q, p)) + 0.3 * this.c('seen') <
      0.5
    ) {
      if (mine && L.feel(q, p) < 0.3) L.shift(q, p, -0.1, e);
      return;
    }
    // they ask in their own house first
    const knower = s.why ? [p, ...b.members(L.home(p))].find(o => b.knows(o, s.why)) : null,
      has = !!knower,
      from = t.own.at(-2)?.who,
      k = this.#tell('saidwhence', { by: p, to: q, what: t.kind, why: [e, ...(has ? [s.why] : [])], more: { thing: t.id, how: has ? (HOW[b.get(s.why).kind] ?? null) : null, of: has && from !== was.who ? from : null } }, p, q); // prettier-ignore
    if (has) L.hear(q, s.why, { how: 'told', from: knower, sure: min(0.85, 0.5 + 0.4 * L.trust(q, p)) });
    // who has it in good faith hears whose it was. Now and then they give it back, and most do not
    L.hear(p, e);
    const gives = mine && L.temper(p).kind + 0.5 * L.feel(p, q) - 0.4 * L.temper(p).greedy - 0.05 * (GOODS[t.kind]?.worth ?? 5) > 0.45 && !this.dear(t.id, p); // prettier-ignore
    if (!gives) return;
    const g = this.#tell('handedon', { by: p, to: q, what: t.kind, why: [k], w: 2, more: { thing: t.id } }, p, q); // prettier-ignore
    b.pass(t.id, 'own', q, g);
    L.shift(q, p, 0.25, g);
  }
}
