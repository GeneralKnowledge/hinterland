// Goes with dealings.js, and lives in the game through more.js: somebody isn't where they should be. What has happened to them is one thing, what those at home think has
// happened is another, and what is done about it follows from the second, by whoever has the power to. No case is written down anywhere: why they are gone, who
// is suspected, whether houses are searched, who gets hurt and what is told afterwards each come from the people it happens to.
// Everything is an event and somebody's belief about it (days.js), so grudges, gossip and justice go on from there by themselves.
import { DEEDS } from './days.js';

const { max, min, floor } = Math,
  cap = (v, a = 0, b = 1) => min(b, max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1);
Object.assign(DEEDS, {
  taken: -0.8,
  searched: -0.45,
  escaped: 0.4,
  shutup: -0.5,
  hidher: 0.1,
  knewit: -0.25,
});

const WHERE = ['the woods', 'the lake', 'the old battlefield'];
export class Missing {
  constructor(L, D = null) {
    this.L = L;
    this.b = L.b;
    this.D = D; // for being hurt for a while, if there is one
  }
  // where: the places one goes to without a word, if not those around a village
  begin({ often = 1, where = null } = {}) {
    this.L.rest.missing = { often, open: [], ...(where && { where }) };
  }
  get r() {
    return this.L.rest?.missing;
  }
  c() {
    return this.L.chance('missing');
  }
  #tell(kind, o) {
    return this.b.tell(kind, { place: this.b.place(o.by ?? o.to), w: 2, ...o });
  }
  #near(p) {
    const { L, b } = this;
    return L.grown().filter(q => q !== p && b.place(q) === b.place(p) && L.home(q));
  }
  step() {
    const { L, b } = this;
    if (!this.r) return;
    for (const x of [...this.r.open]) {
      if (!b.is(x.p) || !L.home(x.p)) this.#shut(x);
      else if (b.day >= x.back) this.#back(x);
      else if (!x.missed) this.#missed(x);
      else if (!x.searched) this.#power(x);
    }
    for (const p of L.people()) {
      const age = L.age(p),
        t = L.temper(p);
      if (
        p === L.rest.you ||
        age < 8 ||
        age > 21 ||
        L.apart(p) ||
        b.get(p).ill ||
        this.r.open.some(x => x.p === p)
      )
        continue;
      if (this.c() < 0.0011 * this.r.often * (0.4 + t.bold + 0.6 * t.open)) this.#out(p, age, t);
    }
  }
  #shut(x) {
    this.r.open = this.r.open.filter(o => o !== x);
  }

  // ---- why they are not at home
  #out(p, age, t) {
    const { L, b } = this,
      home = L.home(p),
      head = L.head(home),
      mates = L.people().filter(q => q !== p && L.age(q) >= 8 && L.age(q) < 23 && L.home(q) !== home && !L.never?.(L.home(q)) && b.place(q) === b.place(p) && L.feel(p, q) > -0.1).sort((x, y) => L.feel(p, y) - L.feel(p, x) || id(x, y)).slice(0, 1 + floor(3 * this.c())), // prettier-ignore
      // somebody who hates those at home, dares much and has little: that is rare, and it happens
      foe = this.#near(p).find(
        q =>
          L.home(q) !== home &&
          !L.never?.(L.home(q)) &&
          L.feel(q, head) < -0.4 &&
          L.temper(q).bold + L.temper(q).greedy > 1.1,
      ),
      x = { p, day: b.day, mates, at: null, missed: false, searched: false };
    if (foe && this.c() < 0.35) {
      x.e = this.#tell('shutup', { by: foe, to: p, w: 3, more: { quiet: true } });
      x.at = L.home(foe);
      x.back = b.day + 3 + floor(4 * this.c());
      x.why = 'taken';
      for (const q of [p, foe]) L.hear(q, x.e);
    } else if (
      head !== p &&
      (L.feel(p, head) < 0.45 || (L.temper(head).kind < 0.4 && this.c() < 0.3)) &&
      mates.length
    ) {
      // not a good word at home: they sleep at a friend's, who says nothing
      x.e = this.#tell('ranoff', { by: p, to: head, who: mates.slice(0, 1), more: { quiet: true } });
      x.at = L.home(mates[0]);
      x.back = b.day + 2 + floor(4 * this.c());
      x.why = 'ran off';
    } else {
      const l = this.r.where ?? WHERE,
        where = l[floor(l.length * this.c())];
      x.e = this.#tell('sneaked', { by: p, who: mates, what: where, w: 1, more: { quiet: true } });
      x.why = 'out';
      x.back = b.day + (this.c() < 0.5 ? 1 : 2 + floor(2 * this.c())); // nobody has missed them, or somebody has
      if (where === 'the lake' && this.c() < 0.06) x.fate = 'drowned';
      else if (this.c() < 0.05 + 0.1 * t.bold) x.fate = 'scar';
    }
    if (x.why !== 'taken')
      for (const q of [p, ...(x.why === 'out' ? mates : mates.slice(0, 1))]) L.hear(q, x.e);
    this.r.open.push(x);
  }

  // ---- those at home
  // They ask whoever they were with. Who keeps quiet does it out of friendship, or out of fear for themselves.
  #missed(x) {
    const { L, b } = this,
      h = L.home(x.p),
      f = b.members(h).filter(q => q !== x.p && L.age(q) > 14).sort((a, c) => L.feel(c, x.p) - L.feel(a, x.p) || id(a, c))[0]; // prettier-ignore
    x.missed = true;
    if (!f) return;
    x.f = f;
    x.gone = this.#tell('gone', { to: x.p, by: null, who: [f], why: [], place: b.place(f) });
    for (const q of b.members(h)) if (q !== x.p) L.hear(q, x.gone);
    for (const q of x.why === 'taken' ? [] : x.mates) {
      if (!b.knows(q, x.e)) continue;
      const t = L.temper(q);
      if (
        0.5 * t.dutiful + 0.4 * t.open + 0.4 * L.feel(q, f) - 0.45 * max(0, L.feel(q, x.p)) + 0.3 * this.c() >
        0.62
      ) {
        L.hear(f, x.e, { how: 'told', from: q, sure: 0.9 });
        x.known = true;
        return void this.#tell('gaveaway', { by: q, to: f, who: [x.p], why: [x.e], w: 1 });
      }
      x.hush = [...(x.hush ?? []), q];
    }
    // Nobody knows anything, so they think of whom they would believe it of.
    const bad = this.#near(f).filter(q => L.home(q) !== h).sort((a, c) => L.feel(f, a) - L.feel(f, c) || id(a, c))[0],
      saw = x.why === 'taken' && this.c() < 0.35 ? b.get(x.e).by : null,
      who = saw ?? (bad && L.feel(f, bad) < -0.12 ? bad : this.c() < 0.35 ? this.#near(f)[floor(this.c() * this.#near(f).length)] : null); // prettier-ignore
    if (who && L.home(who) !== h) this.#suspect(x, f, who, saw ? 0.8 : 0.4 + 0.4 * max(0, -L.feel(f, who)));
  }
  // What they believe is an event that happened, with somebody else in it, and another word for it.
  #suspect(x, f, who, sure) {
    const { L, b } = this;
    x.who = who;
    x.sure = sure;
    for (const q of b.members(L.home(f)))
      if (q !== x.p && L.age(q) > 12) L.hear(q, x.e, { how: 'worked out', sure: min(0.85, sure), as: { kind: 'taken', by: who, to: x.p } }); // prettier-ignore
    x.says = this.#tell('suspected', { by: f, to: who, who: [x.p], why: [x.gone], w: 2, more: { right: b.get(x.e).kind === 'shutup' && b.get(x.e).by === who } }); // prettier-ignore
    for (const q of [f, who]) L.hear(q, x.says);
    for (const q of this.#near(f)) if (this.c() < 0.25 && q !== who) L.hear(q, x.e, { how: 'told', from: f, sure: 0.3 + 0.3 * L.trust(q, f), as: { kind: 'taken', by: who, to: x.p } }); // prettier-ignore
  }

  // ---- whoever can do something about it
  #power(x) {
    const { L, b } = this,
      f = x.f;
    x.searched = true;
    if (!f || x.known) return;
    const judge = L.judge(),
      near = judge && b.place(judge) === b.place(f),
      own = L.home(judge) === L.home(f),
      cares =
        near &&
        judge !== x.who &&
        (own ? 1 : 0.6 * L.feel(judge, f) + 0.4 * L.temper(judge).dutiful + 0.3 * L.temper(judge).kind);
    const men = near ? [...L.holder('guard of the gate'), ...L.holder('captain of the gate')].filter(g => !b.get(g).ill && L.home(g) !== L.home(x.who)) : []; // prettier-ignore
    if (x.who && cares > 0.5 && men.length) return this.#search(x, judge, men);
    if (x.who && L.temper(f).bold + x.sure > 0.95) {
      // they have nobody to send, and go themselves
      const e = this.#tell('quarrel', {
        by: f,
        to: x.who,
        why: [x.says],
        more: { mistaken: !b.get(x.says).more.right },
      });
      for (const q of [f, x.who]) L.hear(q, e);
      L.shift(x.who, f, -0.25, e);
      return;
    }
    const l = this.#near(f)
      .filter(q => 0.6 * L.feel(q, f) + 0.5 * L.temper(q).kind > 0.3)
      .slice(0, 8);
    if (l.length < 3) return;
    const e = this.#tell('lookedfor', { by: f, to: x.p, who: l, why: [x.gone], w: 1 });
    for (const q of [f, ...l]) L.hear(q, e);
    if (x.why === 'out' && this.c() < 0.4) x.back = b.day + 1;
  }
  // House after house. The first is the one they think of, then those beside it, for as long as whoever sent them stays angry.
  #search(x, judge, men) {
    const { L, b } = this,
      first = L.home(x.who),
      all = L.rest.homes.filter(h => b.is(h) && b.place(h) === b.place(judge) && b.members(h).length && h !== L.home(x.f) && h !== L.home(judge)), // prettier-ignore
      i = all.indexOf(first),
      rough = 0.5 * L.temper(judge).bold + 0.5 * (1 - L.temper(judge).kind),
      homes = [first, ...all.slice(i + 1), ...all.slice(0, max(0, i))].slice(0, 2 + floor(rough * 8)),
      e = this.#tell('sentmen', { by: judge, to: x.who, who: men, why: [x.says], n: homes.length, w: 3 }),
      hurt = [];
    for (const q of [judge, ...men, x.f]) L.hear(q, e);
    x.search = e;
    for (const h of homes) {
      const s = this.#tell('searched', { by: judge, to: h, who: men, why: [e], place: b.place(h) });
      for (const q of b.members(h)) if (L.age(q) > 7) L.hear(q, s);
      for (const q of this.#near(judge)) if (this.c() < 0.12) L.hear(q, s, { sure: 0.9 });
      for (const q of b.members(h)) {
        const t = L.temper(q),
          g = men[floor(this.c() * men.length)];
        if (L.age(q) < 16 || L.age(q) > 66 || b.get(q).ill || t.bold - 0.35 * t.dutiful - 0.3 * L.feel(q, judge) + 0.35 * this.c() < 0.75) continue; // prettier-ignore
        // they won't have it
        const r = this.#tell('struck', { by: g, to: q, why: [s], more: { stoodup: true } });
        for (const y of [g, ...b.members(h)]) if (L.age(y) > 7) L.hear(y, r);
        hurt.push(q);
        if (this.D?.r) this.D.r.lame[q] = b.day + 10 + floor(10 * this.c());
        if (this.c() < 0.05 + 0.1 * L.temper(g).bold) {
          const k = this.#tell('killed', { by: g, to: q, why: [r], w: 3 });
          for (const y of this.#near(judge)) L.hear(y, k, { sure: 0.9 });
          L.die(q, 'the search', [k]);
        }
        break;
      }
      if (x.at === h && b.is(x.p)) {
        // there, and not always for the reason they think
        const guilty = b.get(x.e).kind === 'shutup',
          f = this.#tell('foundher', {
            by: men[0],
            to: x.p,
            who: [L.head(h)].filter(Boolean),
            why: [e],
            w: 3,
            more: { guilty },
          });
        for (const y of [judge, x.f, ...b.members(h)]) if (b.is(y)) L.hear(y, f);
        x.found = f;
        x.back = b.day;
        break;
      }
    }
    // What was done for one is weighed against what it did to the others.
    x.hurt = hurt.length;
    const cross = homes
      .filter(h => b.members(h).length && L.feel(L.head(h), judge) < -0.15)
      .map(h => L.head(h));
    if (cross.length > 1 && !x.found) {
      const a = this.#tell('grumbled', { by: cross[0], to: judge, who: cross.slice(1), why: [e], w: 2 });
      for (const q of [...cross, judge]) L.hear(q, a);
      for (const q of cross) for (const y of cross) if (q !== y) L.shift(q, y, 0.06, a);
    }
    if (x.found) this.#back(x);
  }

  // ---- and then
  #back(x) {
    const { L, b } = this,
      { p } = x,
      t = L.temper(p),
      f = x.f && b.is(x.f) ? x.f : null;
    this.#shut(x);
    if (x.fate === 'drowned') {
      const e = L.die(p, 'drowned', [x.e]);
      // Those who were there know how it was. Whether they say so is another matter.
      for (const q of x.mates.filter(q => b.is(q) && L.home(q))) {
        const own = L.temper(q).dutiful + L.temper(q).open + 0.3 * this.c() > 1.15,
          s = this.#tell(own ? 'owned' : 'keptitin', {
            by: q,
            to: f ?? q,
            why: [e],
            w: 2,
            more: own ? {} : { quiet: true },
          });
        L.hear(q, s);
        if (own && f) {
          L.hear(f, x.e, { how: 'told', from: q, sure: 0.95 });
          this.#sorry(x, f);
          return;
        }
      }
      return;
    }
    if (x.fate === 'scar') {
      b.get(p).more = { ...(b.get(p).more ?? {}), scar: x.e };
      const s = this.#tell('scar', { by: p, why: [x.e], w: 1 });
      L.hear(p, s);
    }
    if (!x.missed || !f) return;
    const e = this.#tell('wasback', { by: p, to: f, why: [x.gone], w: 2, more: { found: !!x.found } });
    for (const q of [p, ...b.members(L.home(p))]) L.hear(q, e);
    for (const q of this.#near(p)) if (this.c() < 0.4) L.hear(q, e, { sure: 0.95 });
    if (x.why === 'taken') {
      L.hear(f, x.e, { how: 'told', from: p, sure: 1 });
      return;
    }
    if (x.known) return;
    // What do they say now? The more was done because of them, the harder the truth is to say; and somebody has already told them what happened.
    const shame = 0.25 * !!x.who + 0.25 * !!x.search + 0.1 * (x.hurt ?? 0),
      truth =
        0.55 * t.dutiful +
        0.3 * t.kind +
        0.4 * max(0, L.feel(p, x.who ?? p) - (x.who ? 0 : 1)) +
        0.25 * this.c(),
      grand =
        x.who && !x.found ? 0.3 * t.bold + 0.35 * t.open + 0.3 * (1 - t.dutiful) + shame + 0.2 * this.c() : 0;
    if (grand > truth + 0.2) {
      const back = (x.hush ?? []).filter(q => b.is(q) && L.feel(q, p) + 0.3 * (1 - L.temper(q).dutiful) > 0.1),
        s = this.#tell('escaped', { by: p, to: null, who: back, why: [x.e], w: 3, more: { untrue: true, from: x.who, scar: x.fate === 'scar' } }); // prettier-ignore
      for (const q of [p, ...back]) L.hear(q, s);
      for (const q of b.members(L.home(p))) if (q !== p) { L.hear(q, s, { sure: 0.95 }); L.hear(q, x.e, { how: 'told', from: p, sure: 0.95, as: { kind: 'taken', by: x.who, to: p } }); } // prettier-ignore
      for (const q of this.#near(p)) if (this.c() < 0.6 && q !== x.who && !back.includes(q)) { L.hear(q, s, { sure: 0.9 }); L.hear(q, x.e, { how: 'told', from: p, sure: 0.8, as: { kind: 'taken', by: x.who, to: p } }); } // prettier-ignore
    } else if (truth > 0.45 + shame * 0.4) {
      const s = this.#tell('ownedup', { by: p, to: f, why: [x.e], w: 1 });
      L.hear(f, x.e, { how: 'told', from: p, sure: 0.95 });
      for (const q of [p, f]) L.hear(q, s);
      this.#sorry(x, f);
    } else {
      const s = this.#tell('saidnothing', { by: p, to: f, why: [x.e], w: 1, more: { quiet: true } });
      L.hear(p, s);
    }
  }
  // It was not who they thought. Not everybody can say so.
  #sorry(x, f) {
    const { L, b } = this;
    if (!x.who || !b.is(x.who) || !L.home(x.who)) return;
    const t = L.temper(f),
      e = this.#tell(t.dutiful + t.kind > 1 ? 'saidsorry' : 'neversaid', {
        by: f,
        to: x.who,
        why: [x.says],
        w: 1,
      });
    for (const q of [f, x.who]) L.hear(q, e);
    L.shift(f, x.who, 0.15, e);
    L.shift(x.who, f, b.get(e).kind === 'saidsorry' ? 0.15 : -0.1, e);
  }
}
// It comes out when somebody who was neither there nor told learns how it was, after another story had gone round.
export const TWISTS = [
  ['Home again the same day, and nobody had missed them', x => x.of('sneaked').filter(e => !x.led(e).some(o => ['wasback', 'died'].includes(o.kind)) && !x.gone(e))],
  ['A friend gives them away, and nothing comes of it', x => x.of('gaveaway')],
  ['The neighbours go looking together', x => x.of('lookedfor')],
  ['Somebody innocent is suspected', x => x.of('suspected').filter(e => !e.more.right)],
  ['Men are sent from house to house', x => x.of('sentmen')],
  ['The search finds them, and somebody really had shut them in', x => x.of('foundher').filter(e => e.more.guilty)],
  ['The search finds them hiding at a friend’s', x => x.of('foundher').filter(e => !e.more.guilty)],
  ['The wrong houses, and people hurt for nothing', x => x.of('sentmen').filter(e => x.under(e, 'struck').length && !x.led(e, 'foundher').length)],
  ['Somebody dies who had nothing to do with it', x => x.of('sentmen').filter(e => x.under(e, 'killed').length)],
  ['People turn against whoever sent the men', x => x.of('grumbled')],
  ['“I escaped”, and the village believes it', x => x.of('escaped')],
  ['Friends back the story up', x => x.of('escaped').filter(e => e.who.length)],
  ['It comes out that the story was untrue', x => x.of('escaped').filter(e => x.b.w.knows.some(k => k.of === e.why[0] && !k.as && k.who !== e.by && !e.who.includes(k.who) && !x.b.get(e.why[0]).who.includes(k.who)))],
  ['Everybody says sorry, or can’t', x => x.of('saidsorry', 'neversaid')],
  ['Drowned in the lake', x => x.of('died').filter(e => e.what === 'drowned')],
  ['And the friends who were there keep it to themselves', x => x.of('keptitin')],
  ['A scar to show for it', x => x.of('scar')],
]; // prettier-ignore
export function twists(L) {
  const { b } = L,
    ev = b.w.events.filter(e => e.day > 0),
    led = (e, ...k) => ev.filter(o => o.why.includes(e.id) && (!k.length || k.includes(o.kind))),
    under = (e, k) => led(e).flatMap(o => [...(o.kind === k ? [o] : []), ...under(o, k)]),
    x = { b, of: (...k) => ev.filter(e => k.includes(e.kind)), led, under, gone: e => ev.some(o => o.kind === 'gone' && o.to === e.by && o.day >= e.day && o.day - e.day < 4) }; // prettier-ignore
  return TWISTS.map(([, f]) => f(x));
}
