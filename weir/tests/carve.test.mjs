// A land carved by rain: water only runs down, none is lost, rivers grow on their way, and the same seed gives the same land.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { Land, STEPS } = await import('../land/carve.js');
const make = (seed, o) => {
  const l = new Land(seed, { n: 128, size: 160, ...o });
  for (let i = 0; i < STEPS; i++) l.grow();
  return l;
};
const L = make(2);
const YEAR = 31557600;
test('all rain reaches the sea, always downhill', () => {
  let fell = 0,
    came = 0;
  for (let a = 0; a < L.count; a++) {
    const i = L.order[a],
      r = L.to[i];
    fell += (L.wet[i] * L.size ** 2) / YEAR;
    assert.ok(r >= 0, 'nothing runs dry inland');
    assert.ok(L.brim[r] < L.brim[i], 'never uphill');
    if (L.to[r] < 0) came += L.q[i];
    else assert.ok(L.q[r] >= L.q[i], 'a river does not shrink');
  }
  assert.ok(Math.abs(came - fell) / fell < 0.01, `${came} of ${fell}`);
});
test('streams join, and what they join is wider', () => {
  const big = [...L.order.slice(0, L.count)].reduce((a, b) => (L.q[b] > L.q[a] ? b : a)),
    inn = [...L.order.slice(0, L.count)].filter(i => L.to[i] === big);
  assert.ok(L.q[big] > 0.2);
  assert.ok(L.river(big).wide > L.river(inn[0]).wide * 0.99);
  const joined = [...L.order.slice(0, L.count)].filter(i => L.q[i] > 0.02 && L.q[i] < 0.03 && L.trace(i).joins.length);
  assert.ok(joined.length > 3);
});
test('the land wears down to something a land could be', () => {
  const top = L.h.reduce((a, b) => Math.max(a, b));
  assert.ok(top > 150 && top < 1200, `${top} m`);
});
test('nothing medieval people could not have built', () => {
  for (let a = 0; a < L.count; a += 3) {
    const r = L.river(L.order[a]);
    assert.ok(r.watts < 9000 && r.head <= 4.5);
    if (r.q > 12) assert.equal(r.dam, 'nobody');
  }
});
test('the same seed, the same land', () => assert.deepEqual(make(5).h, make(5).h));
