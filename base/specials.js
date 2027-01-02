// Meetings there is only one of. Most of what one meets on the road (encounters.js) can come again with somebody else in it; these cannot. Fallout had them from
// the beginning, the man with three questions at a bridge among them. Here they are not hidden jokes: each needs something in the land that is seldom so, a ruler
// who was thrown out, a war that is over, somebody killed who had a dog. Until it is so nobody comes, and in some lands that is never.
//
// They are kinds like the others, with special: true as well. Each comes to one person of the land, once, and to whoever plays, once (H.s.once, H.mine.once),
// and never both times out of the same thing. What the others make of it is in AFTER, how it is told in TOLD, as for the others.
import {
  AFTER,
  ROAD,
  TOLD,
  coin,
  felt,
  food,
  hands,
  mate,
  named,
  past,
  place,
  stranger,
  writes,
  you,
} from './encounters.js';
import { because } from './ledger.js';

const { ceil, floor, hypot, min } = Math,
  LONG = 300; // days that such a thing is good for

// ---------------------------------------------------------------- three questions
// Each about what is so today. { k: which, at, l: three answers, right: the number of the true one }. Who keeps their ears open in the land knows them.
const QUESTIONS = {
  ruler(H) {
    const S = H.trade.s.sides,
      side = H.one(H.trade.sides.filter(s => S[s].ruler && !S[s].ruler.you)),
      not = Object.values(S).flatMap(s => [s.commander?.name, s.ruler?.name]);
    return side && { at: H.trade.set.sides[side].seat, is: S[side].ruler.name, not };
  },
  boss(H, n) {
    const l = H.some(
      (H.trade.s.gangs ?? []).filter(g => g.men.length && hypot(g.x - n.x, g.z - n.z) < 2600),
      1,
    )[0];
    return l && { at: l.id, is: l.boss, not: H.trade.s.gangs.map(g => g.boss).concat(l.men.map(m => m.n)) };
  },
  lost(H, n) {
    const e = H.one(past(H, n, ['trader killed', 'never came back'], 60).filter(e => typeof e.name === 'string' && H.trade.s.nodes[e.to])); // prettier-ignore
    return e && { at: e.to, is: e.name, not: [...H.people(e.to), ...H.people(n.id)].map(p => p.name) };
  },
  near(H, n) {
    const d = o => hypot(o.x - n.x, o.z - n.z),
      l = H.trade.set.nodes.filter(o => o.id !== n.id && o.kind !== 'farm').sort((a, b) => d(a) - d(b)),
      far = l.filter(o => d(o) > d(l[0]) + 500);
    return far.length > 1 ? { at: n.id, is: l[0].id, not: H.some(far, 2).map(o => o.id) } : null;
  },
  most(H) {
    const { nodes } = H.trade.s,
      l = H.trade.set.nodes
        .filter(o => o.kind !== 'farm')
        .sort((a, b) => nodes[b.id].folk - nodes[a.id].folk),
      few = l.filter(o => nodes[o.id].folk < 0.7 * nodes[l[0].id].folk);
    return few.length > 1 ? { at: l[0].id, is: l[0].id, not: H.some(few, 2).map(o => o.id) } : null;
  },
};
function questions(H, n) {
  const l = [];
  for (const k of H.some(Object.keys(QUESTIONS), 9)) {
    const o = QUESTIONS[k](H, n),
      not =
        o &&
        H.some(
          [...new Set(o.not)].filter(a => a && a !== o.is),
          2,
        );
    if (!not || not.length < 2) continue;
    const right = floor(3 * H.r());
    l.push({ k, at: o.at, l: not.toSpliced(right, 0, o.is), right });
    if (l.length === 3) return l;
  }
  return null;
}
// Three answers, and then it is known how well one has listened.
function answers(H, h, p, i) {
  const q = h.qs[h.i++];
  h.was = i === q.right;
  h.n += h.was;
  if (h.i < 3) return;
  const o = H.person(h.q);
  h.did = h.n === 3 ? 'right' : 'wrong';
  h.since = H.day;
  h.sum = !o ? 0 : h.n === 3 ? hands(H, o, min(12, ceil(o.coin / 2)), p) : hands(H, p, 2, o);
  writes(H, h, p, h.did, { n: h.sum });
  H.ends(h, h.did);
}
// Whoever lives here mostly knows.
const answer = i => ({
  stays: true,
  can: h => h.i < 3,
  much: (H, h) => (h.qs[h.i]?.right === i ? 3 : 0.3),
  does: (H, h, p) => answers(H, h, p, i),
});

// ---------------------------------------------------------------- the kinds
export const SPECIAL = {
  // Whoever ruled a city, and was thrown out of it, and lived.
  rags: {
    road: true,
    special: true,
    call: {},
    fits(H) {
      const S = H.trade.s.sides,
        e = H.one(H.trade.ledger?.deeds({ kind: 'overthrown', since: H.day - LONG }, 9).filter(e => S[e.to] && S[e.to].ruler?.name !== e.name && !H.trade.courts[e.to].folk.some(p => p.name === e.name)) ?? []); // prettier-ignore
      return e ? { k: 1, key: `rags ${e.id}`, from: e.id, side: e.to, other: e.name, by2: S[e.to].ruler?.name ?? e.by, home: H.trade.set.sides[e.to].seat } : null; // prettier-ignore
    },
    ways: {
      ask: { stays: true, can: h => !h.asked, much: () => 1, does: (H, h) => void (h.asked = true) },
      // they have nothing to give for it but what they can write
      feed: {
        can: (h, p) => p.bread >= 1,
        much: (H, h, p) => p.care,
        does(H, h, p) {
          p.bread -= 1;
          writes(H, h, p, 'feed', { side: h.side, to: h.home });
          H.ends(h, 'pardoned');
        },
      },
      sell: {
        can: h => h.asked,
        much: (H, h, p) => (H.poor(p) ? 0.8 : 0.1) - 0.5 * p.care,
        does(H, h, p) {
          h.sum = H.trade.purses.gives(h.home, p, 15);
          writes(H, h, p, 'sell', { side: h.side, to: h.home, n: h.sum, w: 2 });
          H.ends(h, 'sold');
        },
      },
      // and there are those who would rather have had it stay as it was
      call: {
        can: h => h.asked,
        much: (H, h, p) => 0.5 * H.temper(p).bold,
        does(H, h, p) {
          writes(H, h, p, 'call', { side: h.side, to: h.home, w: 2 });
          H.ends(h, 'called');
        },
      },
      pass: { much: () => 0.3, does: (H, h) => H.ends(h, 'passed') },
    },
  },

  // Somebody still keeps a road that there was a war about.
  sentry: {
    road: true,
    special: true,
    call: { waits: true, n: 1, sole: true, thing: 'fence' },
    fits(H, p, n) {
      const { trade } = H;
      if (trade.s.war) return null;
      const e = H.one(trade.ledger?.deeds({ kind: 'peace', since: H.day - LONG }, 3).filter(e => H.day - e.day > 6) ?? []), // prettier-ignore
        side = e && H.one([e.by, e.to].filter(s => trade.s.sides[s])),
        home = side && H.one(trade.set.nodes.filter(o => o.id !== n.id && o.kind !== 'farm' && trade.s.nodes[o.id].side === side)); // prettier-ignore
      if (!home) return null;
      return { k: 1, key: `sentry ${e.id}`, from: e.id, side, home: home.id, other: named(H, [p.name]), sent: trade.s.sides[side].commander?.name ?? trade.s.sides[side].ruler?.name ?? home.name, n: floor(H.day - e.day) }; // prettier-ignore
    },
    ways: {
      ask: { stays: true, can: h => !h.asked, much: () => 1, does: (H, h) => void (h.asked = true) },
      tell: { much: (H, h, p) => 0.3 + H.temper(p).open, does: (H, h, p) => goesHome(H, h, p, 'tell') },
      // only somebody who has the right to can send them home, and nobody has asked who that is
      relieve: {
        can: h => h.asked,
        much: (H, h, p) => 0.3 + p.care,
        does: (H, h, p) => goesHome(H, h, p, 'relieve'),
      },
      feed: {
        can: (h, p) => p.bread >= 2,
        much: (H, h, p) => 0.5 * p.care,
        does(H, h, p) {
          p.bread -= 2;
          writes(H, h, p, 'feed', { to: h.home });
          H.ends(h, 'stays');
        },
      },
      pass: { much: () => 0.2, does: (H, h) => H.ends(h, 'passed') },
    },
  },

  // A rope across the road, and three questions.
  riddler: {
    road: true,
    special: true,
    call: { waits: true, n: 1, sole: true, thing: 'ropeAcross' },
    fits(H, p, n) {
      const q = stranger(H, n, q => q.coin >= 6),
        qs = q && questions(H, n);
      return qs
        ? { k: 0.6, key: `riddler ${q.id}`, q: q.id, other: q.name, home: q.node, qs, i: 0, n: 0 }
        : null;
    },
    ways: {
      a: answer(0),
      b: answer(1),
      c: answer(2),
      // nobody has ever thought of that
      turn: {
        can: h => h.i > 0 && h.i < 3,
        much: (H, h, p) => 0.4 * H.temper(p).bold,
        does(H, h, p) {
          writes(H, h, p, 'turn');
          H.ends(h, 'turned');
        },
      },
      pass: { much: () => 0.2, does: (H, h) => H.ends(h, 'passed') },
    },
  },

  // Somebody tells one what one has done oneself, and that it was them.
  double: {
    road: true,
    special: true,
    call: {},
    fits(H, p, n) {
      const e = H.one((H.trade.ledger?.deeds({ kind: 'on the road', by: p.id, since: H.day - 90 }, 9) ?? []).filter(e => !SPECIAL[e.what] && TOLD[e.what]?.[e.did])), // prettier-ignore
        q = e && stranger(H, n, q => q.id !== e.mind && q.name !== e.of);
      return q
        ? { k: 1, key: `double ${e.id}`, from: e.id, tale: e.id, q: q.id, other: q.name, home: q.node }
        : null;
    },
    ways: {
      ask: { stays: true, can: h => !h.asked, much: () => 0.8, does: (H, h) => void (h.asked = true) },
      name: {
        much: (H, h, p) => 0.3 + H.temper(p).bold,
        does(H, h, p) {
          writes(H, h, p, 'name');
          H.ends(h, 'named');
        },
      },
      let: {
        much: (H, h, p) => 0.3 + 0.4 * p.care,
        does(H, h, p) {
          writes(H, h, p, 'let', { w: 0 });
          h.left = 'let';
        },
      },
      pass: { much: () => 0.2, does: (H, h) => void (h.left = 'let') },
    },
    // Somewhere there is somebody now who is called what one is called, and is what they are.
    goes(H, h, p) {
      if (H.day - h.since < 5) return;
      const q = H.person(h.q),
        at = q && !q.gone && H.one(H.near(H.trade.node[h.node]).filter(id => id !== q.node));
      if (!at) return H.ends(h, 'let be');
      const good = q.care > 0.45,
        N = H.trade.s.nodes[at],
        n = good ? min(3, floor(q.bread)) : min(6, floor(N.stock.food * 0.2));
      if (n < 1) return H.ends(h, 'let be');
      if (good) ((q.bread -= n), food(H, at, n));
      else ((N.stock.food -= n), (q.bread += n));
      h.to = at;
      writes(H, h, p, good ? 'gave' : 'took', { to: at, n });
      H.ends(h, good ? 'well named' : 'ill named');
    },
  },

  // Somebody lies by the road, and has not been left alone.
  faithful: {
    road: true,
    special: true,
    call: { waits: true, n: 0, dead: true, dog: true },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['trader killed', 'never came back', 'killed'], 40, 2200).filter(e => typeof e.name === 'string' && e.to !== n.id && H.trade.s.nodes[e.to] && H.people(e.to).length)), // prettier-ignore
        q = e && H.one(H.people(e.to));
      return q ? { k: 1, key: `faithful ${e.id}`, from: e.id, dead: e.name, q: q.id, other: q.name, to: e.to, home: e.to } : null; // prettier-ignore
    },
    ways: {
      feed: {
        can: (h, p) => p.bread >= 1,
        much: (H, h, p) => 0.3 + p.care,
        does(H, h, p) {
          p.bread -= 1;
          writes(H, h, p, 'feed', { dead: h.dead, to: h.to });
          H.ends(h, 'follows');
        },
      },
      home: {
        much: (H, h, p) => 0.2 + p.care,
        does(H, h, p) {
          if (you(h)) return void (h.left = 'carries');
          SPECIAL.faithful.there(H, h, p);
        },
      },
      leave: { much: () => 0.3, does: (H, h) => H.ends(h, 'passed') },
    },
    there(H, h, p) {
      writes(H, h, p, 'home', { dead: h.dead, to: h.to });
      H.ends(h, 'brought');
    },
  },

  // Three have found out who it was, and one of them has brought a rope. It may have been somebody else.
  rope: {
    road: true,
    special: true,
    call: { waits: true, n: 3, thing: 'rope' },
    fits(H, p, n) {
      const e = H.one(past(H, n, ['helped themselves'], 30).filter(e => e.n > 2 && H.people(e.node).length > 2 && e.by !== p.id && H.lives(e.by))), // prettier-ignore
        w = e && H.person(e.by);
      if (!w || w.node === e.node) return null;
      const right = H.r() < 0.4,
        t = right ? w : mate(H, w),
        [a, b] = H.some(
          H.people(e.node).filter(q => q.id !== p.id),
          2,
        );
      if (!t || t.id === p.id || !b) return null;
      return { k: 1, key: `rope ${e.id}`, from: e.id, good: e.what, n: e.n, sum: 2 + e.n, q: a.id, other: a.name, second: b.name, third: t.name, target: t.id, true: right, name2: right ? null : w.name, them: w.id, culprit: w.id, kin: H.trade.residents.kin(t.id).map(q => q.id).slice(0, 6), home: e.node, to: w.node, soft: (a.care + b.care) / 2 > 0.5 }; // prettier-ignore
    },
    ways: {
      ask: { stays: true, can: h => !h.asked, much: (H, h, p) => 0.5 + p.care, does: (H, h) => void (h.asked = true) }, // prettier-ignore
      // what is true can be shown; what is not is as good as those it is said to
      speak: {
        can: h => h.asked,
        much: (H, h, p) => (h.true ? 0.2 : 0.6) + p.care,
        does(H, h, p) {
          if (h.true && !h.soft) return hangs(H, h, p, 'unheard');
          writes(H, h, p, 'speak', { of2: h.third, good: h.good, to: h.home, them: h.target, lies: h.true });
          H.ends(h, h.true ? 'begged off' : 'shown');
        },
      },
      pay: {
        can: (h, p) => p.coin >= h.sum,
        much: (H, h, p) => 0.6 * p.care,
        does(H, h, p) {
          const n = hands(H, p, h.sum, h.home);
          writes(H, h, p, 'pay', { of2: h.third, good: h.good, to: h.home, them: h.target, n });
          H.ends(h, 'bought free');
        },
      },
      pass: { much: (H, h, p) => 0.6 - 0.5 * p.care, does: (H, h, p) => hangs(H, h, p, 'pass') },
    },
  },
};
// The peace has reached the last of them.
function goesHome(H, h, p, how) {
  writes(H, h, p, how, { to: h.home, n: h.n });
  H.trade.residents.leaves({ from: h.node, to: h.home, why: 'the war', coin: 0, folk: [{ name: h.other, age: 20 + floor(20 * H.r()) }] }); // prettier-ignore
  H.ends(h, 'gone home');
}
function hangs(H, h, p, how) {
  const q = H.person(h.target);
  if (q) q.gone = 'dead';
  const e = writes(H, h, p, how, { of2: h.third, good: h.good, to: h.home, at2: h.to, them: h.target, lies: !h.true, ...(h.name2 && { name2: h.name2 }), roles: { hit: h.target, about: h.culprit }, w: 2 }); // prettier-ignore
  H.ends(h, 'hanged');
  if (h.true || !e) return;
  // whoever did it knows. So does whoever saw them do it and was not asked, and perhaps the one who stood by and did not believe it
  const was = H.trade.ledger?.get(h.from),
    M = H.trade.evidence?.blames({ kind: 'rope', node: h.home, e, of: { id: h.target, name: h.third }, did: { id: h.culprit, name: h.name2 }, harm: [h.from], saw: was?.saw ?? [], kin: h.kin, good: h.good }); // prettier-ignore
  if (M && p.id !== 'you' && (how === 'unheard' || H.r() < 0.4 * p.care))
    H.trade.evidence.hears(p.id, M, 'near', { e: e.id });
}

// ---------------------------------------------------------------- what the others make of it
Object.assign(AFTER, {
  rags(T, e) {
    const S = T.s.sides[e.side];
    if (e.did === 'feed') {
      // a hand that they still know at the gate
      if (e.by === 'you') T.caught(e.side);
      S.uproar = min(1, (S.uproar ?? 0) + 0.02);
    }
    if (e.did === 'sell') felt(T, T.some(e.to, 2), { thing: e.of, did: 'was brought in', danger: 0.3, loss: 0.3, place: place(T, e.to) }); // prettier-ignore
    if (e.did === 'call') {
      S.uproar = min(1, (S.uproar ?? 0) + 0.25); // it is said in the streets that they are alive
      if (e.by === 'you') T.want(e.side, 'you', 0.3, e.x, e.z, e.id);
    }
  },
  sentry(T, e) {
    if (e.did === 'feed') return;
    felt(T, T.some(e.to, 2), { to: e.by, thing: e.of, did: 'was sent home', living: 1, good: 0.6, relief: 0.8, wonder: 0.3, place: place(T, e.to) }); // prettier-ignore
  },
  riddler(T, e, n) {
    felt(T, [e.mind], { to: e.by, thing: 'the three questions', did: e.did === 'wrong' ? 'asked' : 'was answered', living: 1, ...(e.did === 'wrong' ? { good: 0.3 } : { wonder: 0.6, loss: e.n ? 0.2 : 0 }), place: n.name }); // prettier-ignore
  },
  double(T, e, n) {
    if (e.did === 'name') felt(T, [e.mind], { to: e.by, thing: 'the name they used', did: 'was found out in', living: 1, wrong: 0.2, loss: 0.3, place: n.name }); // prettier-ignore
    // whoever it was done to knows a name, and it is the wrong one
    if (e.did === 'gave') felt(T, T.some(e.to, 2), { to: e.by, thing: 'bread', did: 'was given', living: 1, good: 0.5, relief: 0.3, place: place(T, e.to) }); // prettier-ignore
    if (e.did === 'took') {
      felt(T, T.some(e.to, 2), { to: e.by, thing: 'bread', did: 'was robbed of', living: 1, wrong: 0.5, loss: 0.3, place: place(T, e.to) }); // prettier-ignore
      if (e.by === 'you') T.want(T.s.nodes[e.to].side, 'you', 0.4, T.node[e.to].x, T.node[e.to].z, e.id);
    }
  },
  faithful(T, e) {
    if (e.did === 'home') felt(T, [e.mind, ...T.some(e.to, 1)], { to: e.by, thing: `${e.dead}'s dog`, did: 'was brought', living: 1, loss: 0.5, good: 0.6, place: place(T, e.to) }); // prettier-ignore
  },
  rope(T, e) {
    if (e.did === 'came out') return felt(T, [e.mind], { thing: e.of2, did: 'was wrong about', loss: 0.6, wrong: 0.5, place: place(T, e.to) }); // prettier-ignore
    const free = e.did === 'speak' || e.did === 'pay';
    if (free) felt(T, [e.them], { to: e.by, thing: 'the rope', did: 'was saved from', living: 1, good: 0.9, relief: 1, danger: 0.6, place: place(T, e.to) }); // prettier-ignore
    // where they came from it is known who held the other end
    else felt(T, T.some(e.at2, 3), { to: e.mind, thing: e.of2, did: 'was hanged', loss: 0.8, wrong: e.lies ? 0.9 : 0.4, living: 1, place: place(T, e.to) }); // prettier-ignore
  },
});

Object.assign(TOLD, {
  rags: {
    feed: (e, me, at) => `${e.of}, who had ruled ${at(e.to)}, sat by the road in somebody else’s coat, and ${me} shared some bread with them`, // prettier-ignore
    sell: (e, me, at) => `${me} told them in ${at(e.to)} on which road ${e.of} was, who had ruled there, for ${coin(e.n)}`, // prettier-ignore
    call: (e, me, at) => `${me} called ${e.of} by the old title on the open road, and in ${at(e.to)} they say now that ${e.of} is alive, and coming`, // prettier-ignore
  },
  sentry: {
    tell: (e, me, at) => `${e.of} of ${at(e.to)} was still keeping a road that there had been a war about, and ${me} said that it was over`, // prettier-ignore
    relieve: (e, me, at) => `${e.of} of ${at(e.to)} was still keeping a road that there had been a war about, and ${me} relieved them of it, as it should be done`, // prettier-ignore
    feed: (e, me, at) => `${e.of} of ${at(e.to)} keeps a road that there was a war about, and ${me} brought some bread, and did not say anything`, // prettier-ignore
  },
  riddler: {
    right: (e, me) => `${e.of} had a rope across the road and three questions, and ${me} knew all three, and was given ${coin(e.n)}`, // prettier-ignore
    wrong: (e, me) => `${e.of} had a rope across the road and three questions, and ${me} did not know them, and went round by the ditch`, // prettier-ignore
    turn: (e, me) => `${e.of} had a rope across the road and three questions, and ${me} asked one back, and ${e.of} is still thinking`, // prettier-ignore
  },
  double: {
    name: (e, me) => `${e.of} went about saying that ${e.of} was ${me}, and said it to ${me}`,
    let: (e, me) => `${e.of} goes about saying that ${e.of} is ${me}, and ${me} let it be`,
    gave: (e, me, at) => `somebody left bread in ${at(e.to)}, and said that they were ${me}, and it was ${e.of}`, // prettier-ignore
    took: (e, me, at) => `somebody went off with bread from ${at(e.to)}, and said that they were ${me}, and it was ${e.of}`, // prettier-ignore
  },
  faithful: {
    feed: (e, me) => `${e.dead} lay by the road, and the dog was still there, and has gone with ${me}`,
    home: (e, me, at) => `${me} brought ${e.dead}’s dog home to ${at(e.to)}`,
  },
  rope: {
    speak: (e, me, at, good) => `${e.of} of ${at(e.to)} was going to hang ${e.of2} over some ${good}, and ${me} talked them out of it${e.lies ? ', though it had been so' : ', for it had been somebody else'}`, // prettier-ignore
    pay: (e, me, at, good) => `${e.of} of ${at(e.to)} was going to hang ${e.of2} over some ${good}, and ${me} paid ${coin(e.n)}, and that was what it was worth`, // prettier-ignore
    pass: (e, me, at, good) => `they hanged ${e.of2} by the road over some ${good} from ${at(e.to)}, and ${me} walked on`, // prettier-ignore
    unheard: (e, me, at, good) => `they hanged ${e.of2} by the road over some ${good} from ${at(e.to)}, and ${me} had said that it was not so, and they knew better`, // prettier-ignore
    'came out': (e, me, at, good) => `it was ${e.name2} who had taken the ${good} from ${at(e.to)}. ${e.of2} was hanged for it`, // prettier-ignore
  },
});
Object.assign(ROAD, SPECIAL);
