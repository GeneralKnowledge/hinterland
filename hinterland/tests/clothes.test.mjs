// What everybody wears (base/clothes.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { outfit, sexOf, HOW, KIT } = await import('base/clothes.js'),
  { HAT, WIG, ROBE } = await import('base/looks.js'),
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
const HEADS = KIT.coif | KIT.kerchief | KIT.straw | KIT.cap,
  CITY = suits => ({ beard: 0, hair: 0, guard: 0, suits, form: 0, many: 0, hues: [], firm: 0 }),
  ids = Array.from({ length: 600 }, (_, i) => i + 1),
  suited = (o, how) => share(ids, id => outfit(id, { age: 40, ...how, ...o }).suit);
test('a hat says what somebody lives by, and nobody has one on top of another', () => {
  const hats = o => ids.map(id => outfit(id, { age: 40, sex: 0, ...o })),
    most = l => l.filter(o => o.hat).reduce((n, o) => ((n[o.hat] = (n[o.hat] ?? 0) + 1), n), {}),
    top = l => +Object.entries(most(l)).sort((a, b) => b[1] - a[1])[0][0];
  assert.equal(top(hats({ trade: 'hunter' })), HAT.pointed);
  assert.equal(top(hats({ trade: 'fisher' })), HAT.knit);
  assert.equal(top(hats({ trade: 'cobbler' })), HAT.flat);
  assert.equal(top(hats({ trade: 'farmer', warm: -0.35 })), HAT.fur);
  for (const trade of ['hunter', 'trader', 'landlord', 'maker', 'farmer'])
    for (const how of [{}, { mode: CITY(1) }, { warm: -0.35 }, { warm: 1 }])
      for (const o of hats({ trade, ...how })) assert.ok(!(o.hat && o.kit & HEADS));
  for (const how of [{ armed: true }, { hood: true }, { age: 9 }])
    assert.ok(hats({ trade: 'hunter', ...how }).every(o => !o.hat));
  for (const trade of ['farmer', 'merchant', 'landlord'])
    assert.ok(hats({ trade }).every(o => ![HAT.round, HAT.tall, HAT.cocked].includes(o.hat)), 'there is no hatter in a village'); // prettier-ignore
});
test('a suit is for who lives by money, in a city where enough of it goes round', () => {
  const rich = { trade: 'merchant', rank: 0.85 };
  assert.equal(suited(rich), 0);
  assert.equal(suited(rich, { mode: CITY(0) }), 0);
  assert.ok(suited(rich, { mode: CITY(0.3) }) < suited(rich, { mode: CITY(0.9) }));
  assert.ok(suited(rich, { mode: CITY(1) }) > 0.7);
  for (const o of [{ trade: 'maker', rank: 0.9 }, { trade: 'trader', rank: 0.3 }, { ...rich, armed: true }, { ...rich, age: 9 }]) assert.equal(suited(o, { mode: CITY(1) }), 0); // prettier-ignore
  // whoever loses everything still has it, and it shows
  let n = 0;
  for (const id of ids) {
    const was = outfit(id, { ...rich, mode: CITY(1) }),
      is = outfit(id, { trade: 'merchant', rank: 0.1, made: 0.85, mode: CITY(1) });
    assert.equal(!!is.suit, !!was.suit);
    if (was.suit) n += is.worn - was.worn;
  }
  assert.ok(n / ids.length > 3);
});
test('the wig goes with the office, whoever has it', () => {
  for (const id of ids.slice(0, 100))
    for (const sex of [0, 1]) {
      const judge = outfit(id, { sex, trade: 'reckoner', rank: 1, set: { office: 'judge', beard: 0, hair: 0, pieces: 16, motif: 3, rich: 0.8, hue: 0xff, colour: 0xff } }); // prettier-ignore
      assert.deepEqual([judge.wig, judge.robe, judge.hat, judge.suit, judge.pieces & 16], [WIG.full, ROBE.scarlet, 0, 0, 0]); // prettier-ignore
      assert.equal(outfit(id, { sex, trade: 'townsman', office: 'clerk' }).wig, WIG.short);
      assert.equal(outfit(id, { sex, trade: 'townsman', office: 'post' }).hat, HAT.cocked);
    }
});
