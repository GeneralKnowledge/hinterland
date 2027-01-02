// The court of a city (base/court.js): who has which post, whom it obeys, and who rules next.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { POSTS } = await import('base/court.js'),
  { Ledger } = await import('base/ledger.js'),
  { YEAR } = await import('base/world.js'),
  { told } = await import('hinterland/js/told.js'),
  { net } = await import('hinterland/js/roads.js');
const set = net(),
  begun = (seed, days = 0) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  court = (seed, days) => {
    const t = begun(seed, days);
    return t.court(t.sides[0]);
  },
  rid = c => {
    // the ruler is gone, with the whole family
    const R = c.ruler;
    for (const p of c.members(c.house(R))) if (p !== R && !c.post(p)) c.dies(p, 'gone');
    c.dies(R);
  };

test('every post has one holder, who is somebody of a house, and nobody has two', () => {
  for (const seed of [1, 2, 3]) {
    const t = begun(seed, 200);
    for (const side of t.sides) {
      const c = t.court(side),
        l = Object.keys(POSTS).map(k => c.holder(k)).filter(Boolean); // prettier-ignore
      assert.equal(new Set(l).size, l.length);
      assert.ok(l.length > 3);
      for (const p of l) assert.ok(c.house(p) && c.age(p) >= 18, p.name);
      for (const p of c.folk) assert.ok(c.house(p), 'everybody has a house');
      assert.equal(t.s.sides[side].ruler.name, c.ruler.name);
    }
  }
});
test('power is shared out and nothing of it is made up', () => {
  for (const seed of [1, 2, 3, 4]) {
    const c = court(seed, 150),
      P = c.power(),
      all = P.ruler + Object.values(P.houses).reduce((a, b) => a + b, 0),
      posts = Object.keys(POSTS).filter(k => c.holder(k)).reduce((v, k) => v + POSTS[k].w, 0); // prettier-ignore
    assert.ok(all > posts && all <= 1.001, `${all}`);
  }
});
test('a treasurer who is obeyed more than the ruler decides about the taxes', () => {
  const c = court(1, 5);
  Object.assign(c.S.ruler, { greed: 0 });
  c.holder('coin').greed = 1;
  c.c.grip.coin = 0;
  assert.equal(c.will('coin').greed, 0);
  c.c.grip.coin = 0.9;
  assert.ok(c.will('coin').greed > 0.3);
});
test('the guard gives the seat to whoever pays for it, and keeps what was paid', () => {
  const c = court(2, 5);
  rid(c);
  const G = c.holder('guard'),
    rich = c.houses.find(h => h !== c.house(G) && c.head(h) && c.age(c.head(h)) < 70);
  for (const h of c.houses) h.coin = 5;
  for (const k in POSTS) if (c.holder(k)) Object.assign(c.holder(k), { greed: 1, just: 0 });
  rich.coin = 300;
  const p = c.choose();
  assert.equal(p.house, rich.id);
  assert.ok(rich.coin < 290 && c.house(G).coin > 5);
  const e = c.trade.ledger.deeds({ kind: 'crowned' }, 1)[0];
  assert.ok(e.paid > 0 && e.maker);
  assert.ok(c.reigns.at(-1).means === 'bought' && c.reigns.at(-2).to !== undefined);
});
test('somebody who has been to see them all makes a king', () => {
  const c = court(2, 5);
  rid(c);
  const o = c.claimants().at(-1).p;
  for (const k in POSTS) if (c.holder(k)) c.sways(c.holder(k), o);
  assert.equal(c.choose(), o);
  assert.equal(c.c.sway, undefined);
});
test('whoever else has a say is asked by the same sums', () => {
  const c = court(2, 5);
  rid(c);
  const o = c.claimants().at(-1).p;
  c.c.backers.push({ id: 'faith', kind: 'people', who: 'a preacher', house: null, weight: 5, wants: { just: 0.5, greed: 0 }, price: 99, likes: { [o.id]: 1 } }); // prettier-ignore
  assert.equal(c.choose(), o);
});
// A child on the seat, whose regent is somebody of our choosing
const child = (years, how) => {
  const c = court(3, 5),
    h = c.houses.find(h => h !== c.house(c.ruler) && !c.members(h).some(p => c.post(p))) ?? c.houses.at(-1),
    p = c.person(h, years, { bold: 0.9, skill: 0.5 });
  c.dies(c.ruler);
  for (const k in POSTS) if (c.holder(k)) c.sways(c.holder(k), p);
  // only heads of houses, children of the last ruler and the commander are asked for: this one is a child of the last ruler
  c.c.late.line.push(p.id);
  c.choose();
  assert.equal(c.ruler, p);
  assert.ok(c.regent && c.age(c.regent) >= 18);
  Object.assign(c.regent, how);
  return c;
};
test('a child has a regent, and a fair one gives the seat back', () => {
  const c = child(14, { just: 0.9, greed: 0 }),
    p = c.ruler,
    q = c.regent;
  for (let d = 0; d < 2 * YEAR && c.regent; d++) {
    p.born -= 1;
    for (const o of [p, q]) assert.ok(c.who(o.id));
    c.trade.s.t += 96;
    c.dawn();
    if (!c.ruler || c.ruler !== p) return; // an illness, a fall: that is allowed
  }
  assert.equal(c.regent, null);
  assert.equal(c.trade.ledger.deeds({ kind: 'gave it back' }).length, 1);
});
test('one who does not, and has everything, is not to be moved', () => {
  let lost = 0,
    won = 0;
  for (let i = 0; i < 12; i++) {
    const c = child(14.9, { just: 0, greed: 1, bold: 0.9 }),
      q = c.regent,
      p = c.ruler;
    c.trade.s.seed += i * 77;
    c.trade.s.luck = {};
    c.c.trust = i % 2 ? 1 : 0;
    // the regent's own people in every post, or nobody of theirs in any
    for (const k in POSTS) {
      const o = c.holder(k);
      if (!o || o === q) continue;
      o.house = i % 2 ? p.house : q.house;
      c.c.grip[k] = 1;
    }
    p.born -= 14;
    c.dawn();
    const e = c.trade.ledger.deeds({ kind: 'would be ruler' }, 1)[0];
    if (i % 2) assert.equal(c.ruler, p, 'with everybody behind them they stay');
    if (!e) {
      won += c.trade.ledger.deeds({ kind: 'gave it back' }).length;
      continue;
    }
    if (e.won) won++;
    else {
      lost++;
      assert.notEqual(c.ruler, p);
    }
    assert.equal(!!e.won, i % 2 === 1, 'it follows from who stands behind whom');
  }
  assert.ok(won > 0 && lost > 0, `${won} won, ${lost} lost`);
});
test('bread that is kept back is missed, and is all there when the granary is opened', () => {
  const t = begun(4, 20),
    c = t.court(t.sides[0]),
    p = c.holder('grain');
  Object.assign(c.c, { held: { by: p.id, n: 0, day: t.day, ruler: c.ruler.id } });
  c.house(p).mood = -1;
  t.advance(34);
  assert.ok(c.N.hunger > 0.1 || !c.c.held, `hunger ${c.N.hunger}`);
  t.advance(52);
  assert.equal(c.c.held, null);
  assert.ok(c.N.stock.food > 20);
});
test('whoever steals is found out sooner or later, and it is written down why they went', () => {
  let n = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8])
    for (const e of begun(seed, 3 * YEAR).ledger.deeds({ kind: 'dismissed' }, 99)) if (e.why.length) n++;
  assert.ok(n > 2, `${n}`);
});
test('killing a minister leaves the post empty for a while, and then somebody has it', () => {
  const c = court(5, 5),
    p = c.holder('grain');
  c.trade.fell(c.side, 'grain', 'you');
  assert.equal(c.holder('grain'), null);
  assert.equal(c.who(p.id), null);
  c.trade.advance(12);
  assert.ok(c.holder('grain'));
});
test('somebody is behind the ruler some of the time, not nearly always', () => {
  let days = 0,
    behind = 0,
    regent = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const t = begun(seed);
    for (let d = 5; d < 4 * YEAR; d += 5) {
      t.advance(d);
      for (const side of t.sides) {
        const { c } = t.court(side);
        days++;
        if (c.behind) behind++;
        if (c.regent) regent++;
      }
    }
  }
  assert.ok(behind / days < 0.5, `${behind / days}`);
  assert.ok(regent / days < 0.35, `${regent / days}`);
});
test('everything that happens at court can be said', () => {
  for (const seed of [2, 5]) {
    const t = begun(seed);
    t.ledger.onNote = e => {
      const s = told(e, id => String(id));
      assert.ok(!/undefined|NaN|null|\[object/.test(s), `${e.kind}: ${s}`);
      assert.ok(s.length > e.kind.length + 2, `${e.kind} has no words`);
    };
    t.advance(4 * YEAR);
  }
});
// A ruler who is being played, a while into their reign, and what each of n blows leads to.
const reigning = (seed, then) => {
  const t = begun(seed, 20),
    side = t.sides[seed % 2],
    o = { t, side, plots: 0, fell: null };
  t.enthrone(side, { name: 'Ansa', bold: 0.5, just: 0.55, greed: 0.45 });
  const c = (o.c = t.court(side));
  c.c.chest = 60;
  t.onFallen = (_, now, by) => (o.fell ??= { now, by });
  then?.(o);
  return o;
};
test('one blow does not cost a ruler the seat, and nobody is sent after them for it', () => {
  for (let seed = 1; seed < 25; seed++) {
    const { t, side, c, fell } = reigning(seed, ({ c }) => {
      c.wronged({ name: 'Bero', job: 'guard', hurt: 0.3, seen: 9 });
      c.dares(true);
    });
    t.want(side, 'you', 5, 0, 0);
    assert.equal(fell, null);
    assert.ok(t.s.sides[side].ruler.you && c.c.wrong > 0 && c.c.dread > 0);
    assert.equal(t.heat(side), 0);
  }
});
test('what nobody saw counts for nothing, and what many saw is remembered longer than it is feared', () => {
  const { t, c } = reigning(4),
    was = c.c.trust,
    w = c.wronged({ name: 'Bero', job: 'guard', dead: true, seen: 0 });
  assert.ok(w.e.quiet && !c.c.wrong && c.c.trust === was);
  c.wronged({ name: 'Orla', job: 'guard', dead: true, seen: 12 });
  const { wrong, dread } = c.c;
  c.dares = () => null;
  t.advance(t.day + 10);
  assert.ok(c.c.dread / dread < c.c.wrong / wrong, 'fear goes first');
  const now = c.c.wrong;
  c.owns();
  assert.ok(c.c.wrong < now);
});
test('blows to the same person on one day are one event, and that it became a beating is another that names the first', () => {
  const { t, c } = reigning(2);
  const { e } = c.wronged({ name: 'Bero', job: 'guard', hurt: 0.2, seen: 3 });
  for (let i = 0; i < 4; i++) assert.equal(c.wronged({ name: 'Bero', job: 'guard', hurt: 0.2, seen: 7 }).e, undefined); // prettier-ignore
  assert.deepEqual([e.by, e.name, e.hurt, e.seen], ['you', 'Bero', 0.2, 3], 'what is written stays');
  const more = t.ledger.deeds({ kind: 'struck again' }, 9);
  assert.deepEqual(more.map(m => [m.name, m.hurt, m.why]), [['Bero', 0.6, [e.id]]]); // prettier-ignore
  assert.equal(t.ledger.deeds({ kind: 'struck' }, 9).length, 1);
});
test('whoever goes on killing their own is put out by somebody who asked round first, sooner here and later there', () => {
  const took = [];
  for (let seed = 1; seed < 25; seed++)
    reigning(seed, o => {
      let i = 0;
      while (!o.fell && i < 60) {
        o.c.wronged({ name: 'g' + i++, job: 'guard', dead: true, seen: 9 });
        o.plots += o.c.dares(true)?.plot ? 1 : 0;
      }
      assert.ok(o.fell && o.plots, `${seed}: ${i}`);
      assert.ok(!o.c.c.wrong, 'the next one begins with nothing');
      took.push(i);
    });
  assert.ok(new Set(took).size > 4, `${took}`);
});
test('whoever was struck by a ruler remembers it, and so does the ruler', () => {
  const { t, c, side } = reigning(3),
    P = c.holder('coin');
  c.wronged({ name: 'Bero', job: 'guard', mind: 'meridian:12', hurt: 0.3, seen: 5 });
  const once = t.lives.feels('meridian:12', 'you');
  c.wronged({ name: 'Bero', job: 'guard', mind: 'meridian:12', hurt: 0.3, seen: 5 });
  assert.ok(t.lives.feels('meridian:12', 'you') < Math.min(once, -0.05), 'a beating is worse than a blow');
  c.wronged({ name: P.name, post: 'coin', hurt: 0.6, seen: 5 });
  assert.ok(t.lives.feels(`${side}:${P.id}`, 'you') < 0);
  assert.equal(t.lives.life('you').moments.length, 3);
  c.wronged({ name: 'Bero', job: 'guard', mind: 'meridian:12', dead: true, seen: 5 });
  assert.equal(t.lives.life('meridian:12').moments.length, 0);
});
test('bread that was kept back is there again when whoever kept it is gone', () => {
  const t = begun(2, 6),
    c = t.court(t.sides[0]),
    p = c.holder('grain'),
    K = t.s.nodes[t.set.sides[t.sides[0]].seat].stock;
  K.food = 5;
  c.c.held = { by: p.id, n: 200, day: t.day, ruler: c.ruler.id };
  c.dies(p);
  t.advance(t.day + 1.1);
  assert.equal(c.holder('grain'), null, 'nobody has the keys yet');
  assert.equal(c.c.held, null);
  assert.ok(K.food > 150, `${K.food}`);
});
test('nobody is paid for grain that is not there', () => {
  const t = begun(2, 6),
    c = t.court(t.sides[0]),
    p = c.holder('grain'),
    N = t.s.nodes[t.set.sides[t.sides[0]].seat];
  Object.assign(p, { greed: 1, just: 0, skill: 0, took: 0 });
  c.house(p).grain = 0;
  for (let d = 7; d < 11 && c.holder('grain') === p; d++) {
    t.advance(d - 0.005);
    N.stock.food = 0;
    t.advance(d + 0.005);
  }
  assert.ok(p.took <= c.house(p).grain + 0.05, `took ${p.took}, has ${c.house(p).grain}`);
});
