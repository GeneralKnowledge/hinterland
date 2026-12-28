// What everybody wears (base/clothes.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { outfit, sexOf, HOW, KIT } = await import('base/clothes.js'),
  crowd = Array.from({ length: 1000 }, (_, i) =>
    outfit(i + 1, { family: Math.floor(i / 4), age: 20 + (i % 40) }),
  ),
  share = (l, f) => l.filter(f).length / l.length;

test('the same person is always dressed the same', () => {
  for (const id of [1, 77, 199500])
    assert.deepEqual(outfit(id, { trade: 'farmer', rank: 0.3 }), outfit(id, { trade: 'farmer', rank: 0.3 }));
});
test('in a thousand people no two are dressed alike', () =>
  assert.equal(new Set(crowd.map(o => o.fit.join())).size, 1000));
test('everything about it fits into the numbers the graphics card can hold exactly', () => {
  assert.ok(HOW.reduce((n, [, bits]) => n + bits, 0) <= 24);
  for (const o of crowd) {
    for (const v of o.fit) assert.ok(Number.isInteger(v) && v >= 0 && v < 2 ** 24);
    let v = o.fit[3];
    for (const [k, bits] of HOW) {
      assert.equal(v % 2 ** bits, o[k], k);
      v = Math.floor(v / 2 ** bits);
    }
  }
});
test('means show: the poor are patched, the rich are not', () => {
  const at = rank => crowd.map((_, i) => outfit(i, { rank }));
  assert.ok(share(at(0), o => o.patches) > 0.5);
  assert.ok(share(at(0.95), o => o.patches) < 0.05);
  assert.ok(share(at(0.95), o => o.hem === 3) > 0.5);
});
test('who falls goes on in the good clothes, worn thin', () => {
  let more = 0;
  for (let id = 0; id < 200; id++) {
    const was = outfit(id, { rank: 0.9 }),
      is = outfit(id, { rank: 0.1, made: 0.9 });
    if (was.hem === 3) assert.equal(is.hem, 3);
    assert.equal(is.kit & KIT.cloak, was.kit & KIT.cloak);
    more += is.worn - was.worn;
  }
  assert.ok(more / 200 > 5);
});
test('a smith has an apron of leather, and nobody has two hats', () => {
  for (let id = 0; id < 200; id++) {
    const { kit } = outfit(id, { trade: 'smith' });
    assert.ok(kit & KIT.apron && kit & KIT.leather);
  }
  for (const { kit } of crowd)
    assert.ok([KIT.coif, KIT.kerchief, KIT.straw, KIT.cap].filter(k => kit & k).length < 2);
});
test('a helmet or a hood leaves no room for a hat', () => {
  for (let id = 0; id < 200; id++)
    for (const o of [{ armed: true }, { hood: true }])
      assert.ok(!(outfit(id, o).kit & (KIT.coif | KIT.kerchief | KIT.straw | KIT.cap)));
});
test('names say who is a woman, unless it is known', () => {
  assert.equal(sexOf({ name: 'Leofwen' }), 1);
  assert.equal(sexOf({ name: 'Wulfstan' }), 0);
  assert.equal(sexOf({ name: 'Leofwen', sex: 0 }), 0);
});
