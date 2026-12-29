import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Spare } = await import('base/spare.js');

const made = () => {
  const c = { t: 0, did: {} };
  c.spare = new Spare(() => c.t);
  c.step =
    (who, n = 0.5) =>
    () => ((c.t += n), (c.did[who] = (c.did[who] ?? 0) + n), false);
  return c;
};

test('all of them together take no longer than there is', () => {
  const c = made();
  for (let i = 0; i < 80; i++) {
    c.spare.begin(4);
    for (const w of ['a', 'b', 'c', 'd']) c.spare.work(w, 3, c.step(w));
  }
  assert.ok(c.t / 80 < 5, `${c.t / 80} ms a frame`);
  for (const w of ['a', 'b', 'c', 'd']) assert.ok(c.did[w] > 10, `${w} had ${c.did[w]} ms`);
});
test('without a limit everybody has their own', () => {
  const c = made();
  for (const w of ['a', 'b']) c.spare.work(w, 3, c.step(w));
  assert.deepEqual(c.did, { a: 3, b: 3 });
});
test('a part of a work never waits and ends with it, and what has to be done is done', () => {
  const c = made();
  c.spare.begin(2);
  c.spare.takes(() => c.spare.work('a', 5, c.step('a')));
  assert.equal(c.did.a, 5);
  assert.equal(c.spare.work('b', 3, c.step('b')), false);
  assert.equal(c.did.b, undefined);
  c.spare.begin(2);
  c.spare.work('c', 9, () => c.spare.work('d', 9, c.step('d')));
  assert.equal(c.did.d, 2);
  assert.equal(
    c.spare.work('e', 1, () => true),
    false,
  );
  c.spare.begin();
  assert.equal(
    c.spare.work('e', 1, () => true),
    true,
  );
});
