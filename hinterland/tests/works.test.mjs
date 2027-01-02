// The tavern, the smithy and the stable of each city (base/workshops.js, base/tavern.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { RECIPES } = await import('base/workshops.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  begun = (seed, days = 0) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  all = t => Object.values(t.works),
  purses = I => I.s.folk.reduce((n, p) => n + p.coin, 0) + I.store.coin;

test('two years: nothing is less than nothing, there is mostly beer, and the forge is mostly hot', () => {
  // One city may have a bad year, when nobody gets through with grain or charcoal; taken together they have not. How bad hangs on every small thing in the
  // world: over sixteen worlds a tavern was dry on 0 to 47 days in a hundred, 12 on average, with either of two layouts of the farms.
  let empty = 0,
    out = 0,
    years = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const t = begun(seed);
    let days = 0,
      dry = 0,
      cold = 0,
      loads = 0,
      guests = 0;
    for (const W of all(t)) W.on = () => loads++;
    for (let d = 1; d <= 240; d++) {
      t.advance(d);
      for (const W of all(t)) {
        const { store: S } = W;
        days++;
        dry += S.tavern.casks < 1 && S.tavern.beer < 1;
        cold += !W.hot;
        guests += W.tavern.s.night?.who.length ?? 0;
        for (const id in S)
          for (const k in S[id]) if (typeof S[id][k] === 'number') assert.ok(S[id][k] >= 0, `${id} ${k}`);
        for (const k in S.smithy.shelf) assert.ok(S.smithy.shelf[k] >= 0 && RECIPES[k], k);
        for (const p of W.tavern.s.folk) assert.ok(p.coin >= 0 && Number.isInteger(p.coin), `${p.coin} coin`);
      }
    }
    assert.equal(wrong(t.s), null);
    assert.ok(dry / days < 0.5, `dry ${dry} of ${days}`);
    empty += dry;
    out += cold;
    years += days;
    assert.ok(cold / days < 0.45, `cold ${cold} of ${days}`);
    assert.ok(loads / days > 2, `${loads} loads in ${days}`);
    assert.ok(guests / days > 6, `${guests} guests in ${days}`);
  }
  assert.ok(empty / years < 0.2, `dry ${empty} of ${years}`);
  // over fourteen worlds it is one day in ten, from 1 to 34 in a hundred: six of them together come to 15 now and then
  assert.ok(out / years < 0.2, `cold ${out} of ${years}`);
});
test('when nothing is brought the beer runs out, the forge goes cold and the hay is eaten', () => {
  const t = begun(4, 10),
    [W] = all(t);
  for (let d = 10; d < 40; d += 0.1) {
    W.w.loads.length = 0;
    t.advance(d);
  }
  assert.ok(W.store.tavern.beer < 1 && W.store.tavern.casks < 1);
  assert.equal(W.hot, false);
  assert.equal(W.store.stable.hay, 0);
  assert.ok(W.wants().length >= 5);
  // and somebody who brings a cask brings the evening back
  const l = W.send({ what: 'casks', load: 1, from: 'brewhouse', to: 'tavern' }, 'you');
  W.arrive(l);
  assert.equal(W.store.tavern.casks, 1);
  assert.equal(W.tavern.serve({ coin: 3 }), null);
});
test('what an evening moves is coin from one to another, never more or less of it', () => {
  const t = begun(5, 3.4);
  for (let d = 3; d < 60; d++) {
    t.advance(d + 0.4);
    const was = all(t).map(W => purses(W.tavern));
    t.advance(d + 0.8);
    all(t).forEach((W, i) => {
      assert.equal(W.tavern.s.night.day, d);
      const now = purses(W.tavern);
      assert.ok(Math.abs(now - was[i]) < 1e-6, `day ${d}: ${was[i]} and then ${now}`);
    });
  }
});
test('whoever fights has a reason, and is not there while it heals', () => {
  const whys = {};
  for (const seed of [1, 2]) {
    const t = begun(seed),
      away = [];
    for (let d = 0; d < 150; d++) {
      t.advance(d + 0.6);
      for (const [W, i] of away.splice(0)) assert.ok(!W.tavern.s.night.who.includes(i));
      const plan = all(t).map(W => structuredClone(W.tavern.s));
      t.advance(d + 0.8);
      all(t).forEach((W, i) => {
        const f = plan[i].night?.fight,
          { s } = W.tavern;
        if (!f || f.done) return;
        whys[f.why] = (whys[f.why] ?? 0) + 1;
        if (f.why === 'debt') assert.ok(plan[i].folk[f.b].owes[f.a] > 0);
        if (f.why === 'grudge') assert.ok(plan[i].folk[f.a].grudge[f.b] > 0.3);
        if (f.why === 'cheat') assert.ok(plan[i].folk[f.b].cheat > 0);
        const g = s.night.fight,
          lost = s.folk[g.won === g.a ? g.b : g.a];
        assert.ok(g.done && lost.hurt > d + 1);
        away.push([W, lost.i]);
      });
    }
  }
  const always = ['beer', 'cheat', 'debt', 'grudge'],
    seldom = ['plate', 'sponger', 'trick']; // over what is in the pot (kitchens.js), over somebody who never buys, over a bet (cadgers.js)
  assert.ok(always.every(k => whys[k]) && Object.keys(whys).every(k => always.includes(k) || seldom.includes(k)), JSON.stringify(whys)); // prettier-ignore
});
test('a grudge is the last fight of the same two, and two who fight too often are rivals, until they shake hands or it fades', () => {
  const n = { grudge: 0, rivals: 0, 'made up': 0 };
  for (const seed of [1, 2]) {
    const t = begun(seed),
      by = new Map();
    t.ledger.hears('test', e => by.set(e.id, e));
    for (let d = 1; d <= 192; d++) t.advance(d);
    for (const e of by.values()) {
      const c = (e.why ?? []).map(id => by.get(id));
      if (e.kind === 'tavern fight' && e.what === 'grudge' && c.length) {
        n.grudge++;
        assert.ok(c.length === 1 && c[0].kind === 'tavern fight' && c[0].node === e.node);
      }
      if (e.kind === 'rivals') {
        n.rivals++;
        assert.ok(c.length && c.every(o => o.kind === 'tavern fight' && o.node === e.node));
      }
      if (e.kind === 'made up') {
        n['made up']++;
        assert.ok(c[0].kind === 'rivals' && c[0].who === e.who && c[0].of === e.of);
      }
    }
  }
  assert.ok(n.grudge && n.rivals && n['made up'] && n['made up'] < n.rivals, JSON.stringify(n));
});
test('they only tell what has happened, and say who told them', () => {
  let told = 0,
    second = 0;
  for (const t of [begun(3, 90), begun(4, 90)])
    for (const W of all(t))
      for (const p of W.tavern.s.folk) {
        const k = W.tavern.tells(p.i);
        if (!k) continue;
        told++;
        assert.ok(k.e.day <= t.day && k.e.kind);
        if (k.from >= 0) second++;
        assert.notEqual(k.from, p.i);
      }
  assert.ok(told > 30 && second > 6, `${told} know something, ${second} of them from each other`);
});
test('dice against whoever is playing: what one wins the other loses, or owes', () => {
  const t = begun(6, 5.6),
    I = all(t)[0].tavern,
    purse = { coin: 12 },
    worth = () => {
      const { you, folk } = I.s,
        n = o => Object.values(o).reduce((a, b) => a + b, 0);
      return [purse.coin + n(you.owed) - n(you.owes), folk[7].coin + n(you.owes) - n(you.owed)];
    },
    [a, b] = worth();
  for (let i = 0; i < 40; i++) {
    const r = I.play(7, 2, purse);
    assert.ok(r.mine.concat(r.theirs).every(n => n >= 1 && n <= 6));
    const [c, d] = worth();
    assert.equal(c + d, a + b);
    assert.ok(purse.coin >= 0);
  }
  purse.coin = 100;
  if (I.s.you.owes[7]) I.pay(7, purse);
  assert.equal(I.s.you.owes[7], undefined);
});
test('what is bought from the smith is gone from the shelf until another is made', () => {
  const t = begun(7, 2),
    W = all(t)[0],
    n = W.store.smithy.shelf.sword;
  for (let i = 0; i < n; i++) assert.ok(W.buy('sword'));
  assert.ok(!W.buy('sword'));
  let again = false; // somebody else may have bought that one too by the end
  for (let d = 3; d <= 30; d++) {
    t.advance(d);
    again ||= W.store.smithy.shelf.sword > 0;
  }
  assert.ok(again);
});
test('a child from the road learns in the tavern or at the smith’s, and goes with what they know', () => {
  let came = 0,
    knew = 0,
    left = 0;
  for (const seed of [1, 2, 3]) {
    const t = begun(seed);
    const was = new Map();
    for (let d = 1; d <= 500; d++) {
      if (d % 30 === 0) t.residents.leaves({ from: t.set.nodes.find(n => n.kind === 'town').id, why: 'to learn', coin: 0, folk: [{ name: `Child ${d}`, sex: 0, age: 13, mind: `x${d}` }] }); // prettier-ignore
      t.advance(d);
      for (const W of all(t))
        for (const kind of ['tavern', 'smithy']) {
          const p = W.pupils.of(kind),
            k = `${W.node} ${kind}`,
            q = was.get(k);
          if (p && q?.name !== p.name) came++;
          if (p?.done) assert.ok(p.skill >= 1);
          if (p) assert.ok(p.age >= 12 && p.skill >= 0 && p.skill <= 1);
          if (q && !p) {
            left++;
            const o = t.residents.road.flatMap(m => m.folk).find(o => o.name === q.name);
            assert.ok(o, 'they are on the road');
            if (q.done) knew += Object.values(t.lives.knows(o.mind)).some(n => n >= 1);
          }
          was.set(k, p);
        }
    }
    assert.equal(wrong(t.s), null);
  }
  assert.ok(came > 5 && left > 1 && knew > 0, `${came} came, ${left} left, ${knew} knew it`);
});
