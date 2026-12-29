// Water, lakes, wide lands, and the people who settle by them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { make, mean, desert } from './make.mjs';
const { Ground, STEPS, whole } = await import('grown/js/ground.js'),
  { COVER } = await import('grown/js/cover.js'),
  { begin, places } = await import('grown/js/people.js');

test('water only runs down, and all that runs off reaches the sea, or the sun takes it from a lake', () => {
  for (const g of [make(3), make(5, {}, {})]) {
    let fell = 0,
      came = 0;
    for (let a = 0; a < g.count; a++) {
      const i = g.order[a],
        r = g.to[i];
      fell += (g.wet[i] * g.size ** 2) / 31557600;
      const l = g.lakes[g.pool_[i] - 1];
      if (l && !l.ends && l.mouth !== i) continue; // a lake runs over at its mouth only
      if (r < 0 || (g.to[r] < 0 && !g.pool[r])) came += g.q[i];
      if (r >= 0 && !g.pool[i] && !g.pool[r] && !g.pool_[i]) assert.ok(g.brim[r] < g.brim[i]);
    }
    const sun = g.lakes.reduce((s, l) => s + (l.ends ? 0 : l.fed - l.out), 0);
    assert.ok(came + sun < fell * 1.01 && came + sun > fell * 0.99, `${came} and ${sun} of ${fell}`);
  }
});
test('a lake stands level, no higher than its lowest edge, and one that runs over has a river out', () => {
  let many = 0,
    salt = 0;
  for (const g of [make(1, {}, {}), make(5, {}, {})])
    for (const l of g.lakes) {
      const wet = l.all.filter(c => g.pool[c] === 1 || g.pool[c] === 3);
      if (!wet.length) continue;
      many++;
      for (const c of wet) assert.ok(g.flat[c] === g.flat[wet[0]] || (l.runs && Math.abs(g.flat[c] - g.flat[wet[0]]) < 1), 'level');
      assert.ok(l.high <= g.brim[l.mouth] + 0.01, `${l.high} over ${g.brim[l.mouth]}`);
      if (l.runs) assert.ok(g.q[l.mouth] > 0, `no river out of ${l.all.length} squares, ${l.fed} in, ${l.out} out`);
      else salt++;
    }
  assert.ok(many > 10 && salt > 0, `${many} lakes, ${salt} salt`);
});
test('ground at rest has fewer and smaller lakes than ground that moves', () => {
  const water = g => g.cover.filter(c => c === COVER.lake).length;
  let still = 0,
    moves = 0;
  for (const seed of [2, 5]) ((still += water(make(seed, { lively: 0 }, {}))), (moves += water(make(seed, { lively: 1 }, {}))));
  assert.ok(moves > 1.5 * still, `${moves} against ${still}`);
});
test('a wide land is as wide as it says, with larger rivers and lakes, and forest and desert still where the wind puts them', () => {
  const g = whole(5, {}, 60),
    s = g.shares();
  assert.equal(g.n * g.size, 60000);
  assert.ok(Math.max(...g.lakes.map(l => l.all.length)) > 500);
  assert.ok(g.q.reduce((a, b) => Math.max(a, b)) > 2 * make(5, {}, {}).q.reduce((a, b) => Math.max(a, b)));
  assert.ok(mean(g, g.mm, x => x < 0.35 * g.n) > 3 * mean(g, g.mm, x => x > 0.7 * g.n));
  assert.ok(s.leaf + s.pine > 0.35 && desert(s) > 0.1, JSON.stringify(s));
});
test('people find somewhere to live by themselves, on dry ground, and the same ones each time', () => {
  const g = new Ground(3);
  for (let i = 0; i < STEPS; i++) g.grow();
  g.settle();
  const grow = () => {
      const y = begin(g);
      for (let k = 0; k < 60; k++) y.step();
      return places(y.s);
    },
    l = grow();
  assert.ok(l.length > 5 && l.reduce((a, p) => a + p.n, 0) > 300);
  for (const p of l) assert.ok(g.h[p.at] > g.sea);
  assert.deepEqual(l, grow());
});
