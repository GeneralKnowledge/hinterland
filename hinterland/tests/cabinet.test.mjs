// Small creatures that are caught and kept (base/cabinet.js), and the people who do the same (base/collectors.js).
import { copy, wrong } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { game } from './somebody.mjs';
const C = await import('base/cabinet.js'),
  { KINDS } = await import('base/butterflies.js'),
  { told } = await import('hinterland/js/told.js'),
  { CREATURES, NAMES, caught, fares, grow, refuses, tunnels, worth } = C,
  bad = s => /undefined|null|NaN|\[object/.test(s);

test('each is its own, can be said in words, and a finer one is worth more', () => {
  for (const k of Object.keys(KINDS)) assert.ok(CREATURES[k], `${k} can be caught`);
  for (const k of NAMES)
    for (const size of [0.8, 1, 1.25]) {
      const c = caught(k, { size, day: 12.4, at: 'by the lake', her: true });
      assert.ok(!bad(C.name(c) + C.says(c, 20) + C.list([c, c])), C.says(c, 20));
      assert.ok(worth(c) >= 1 && C.finer({ ...c, mm: c.mm + 2 }, c) && !C.finer(c, c));
    }
  assert.ok(worth(caught('adder', { size: 1.2, day: 1 })) > worth(caught('adder', { size: 0.9, day: 1 })));
  assert.ok(worth(caught('snail', { u: 0.001, day: 1 })) > 5 * worth(caught('snail', { u: 0.9, day: 1 })));
  assert.equal(C.measure({ k: 'blue', mm: 38 }), 'two fingers across');
  assert.equal(C.measure({ k: 'adder', mm: 620 }), 'two feet long');
});
test('what is alive goes in a box and what is dry in a case, and only so many', () => {
  const box = { keeps: [] },
    snake = caught('adder', { day: 1 }),
    frog = caught('frog', { day: 1 });
  assert.ok(refuses('case', {}, frog) && refuses('box', {}, caught('blue', { day: 1 })));
  assert.equal(refuses('box', box, snake), null);
  box.keeps.push(frog);
  assert.ok(refuses('box', box, snake), 'a snake wants it to itself');
  assert.equal(refuses('box', box, frog), null);
});
test('what lives is fed, sleeps through the winter, and goes its way if it is forgotten', () => {
  const p = { keeps: [caught('toad', { day: 10 })], fed: 10 };
  assert.deepEqual([12, 30, 45].map(d => fares(p, d)), ['well', 'hungry', 'gone']); // prettier-ignore
  p.fed = 70;
  assert.equal(fares(p, 90), 'asleep');
  assert.equal(fares(p, 100), 'well');
});
test('ants that are fed become many and dig; forgotten they dwindle and begin again; however often one looks it is the same', () => {
  const a = C.colony(0),
    b = C.colony(0);
  for (let d = 0; d <= 60; d++) {
    if (d % 10 === 0) a.fed = b.fed = d;
    grow(a, d);
    if (d % 10 === 9 || d === 60) grow(b, d);
  }
  assert.deepEqual(a, b);
  assert.ok(a.folk > 300 && a.dug > 0.9, JSON.stringify(a));
  const was = a.dug;
  grow(a, 400);
  assert.ok(a.folk < 30 && a.folk >= 10 && a.dug >= was);
  a.fed = 400;
  grow(a, 410);
  assert.ok(a.folk > 15);
});
test('their ways hang together, stay inside, and never run through one another', () => {
  for (const seed of [0.1, 0.37, 0.8]) {
    const l = tunnels(seed);
    assert.ok(l.length > 24, `${l.length}`);
    assert.deepEqual(l, tunnels(seed));
    for (const [i, o] of l.entries()) {
      assert.ok(o.of < i && o.b.every(v => v > 0 && v < 1));
      if (i) assert.deepEqual(o.a, l[o.of].b);
    }
  }
});
test('people collect by themselves: they find, swap, pay for what they lack, and leave it to somebody', () => {
  const g = game(3, 30),
    { trade } = g.roads,
    K = trade.collectors,
    deeds = [];
  trade.ledger.hears('test', e => deeds.push(e));
  trade.advance(260);
  const all = Object.entries(K.s),
    name = id => trade.node[id]?.name ?? 'somewhere';
  assert.ok(all.length > 3 && all.length < 60, `${all.length} collect`);
  assert.equal(wrong(K.s), null);
  assert.ok(deeds.some(e => e.kind === 'began a collection'));
  const [id, c] = all.find(([id]) => K.is(id)?.coin > 20 && K.lacks(id).length),
    p = K.is(id),
    k = K.lacks(id)[0],
    o = caught(k, { size: 1.1, day: 260 }),
    { coin } = K.wants(id, o),
    was = p.coin;
  assert.ok(coin > 0);
  assert.equal(K.takes(id, o, coin), coin);
  assert.ok(Math.abs(p.coin - (was - coin)) < 1e-6 && c.has[k] === o);
  assert.equal(K.wants(id, o), null, 'nobody wants the same one again');
  assert.equal(trade.owns.whose(`shelf:${id}`), id);
  // somebody dies, and it goes to somebody, or out
  const n = deeds.length;
  c.kin = trade.residents.kin(id).map(q => q.id);
  p.dies ? p.dies('illness') : (p.gone = 'dead');
  trade.advance(trade.day + 10);
  const end = deeds.slice(n).filter(e => e.of === c.name && /collection/.test(e.kind));
  assert.equal(end.length, 1, 'it is seen to once');
  assert.ok(!K.s[id]);
  for (const e of deeds.filter(e => /collection|shelf|swap|rare one/.test(e.kind))) assert.ok(!bad(told(e, name)), told(e, name)); // prettier-ignore
  const saved = copy(trade.s.shelves);
  assert.deepEqual(saved, trade.s.shelves, 'plain data');
});
