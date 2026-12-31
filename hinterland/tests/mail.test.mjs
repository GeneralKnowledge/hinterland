// Letters of people who are nobody in particular (base/mail.js): by cart, answered, and lost with the cart; the coin in them is never made or lost.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Mail } = await import('base/mail.js');
function world({ poor = 0, luck = 0.5 } = {}) {
  const people = {
      ana: { id: 'ana', name: 'Ana', coin: poor ? 0.5 : 8, bread: 3, care: 0.5, node: 'city' },
      bo: { id: 'bo', name: 'Bo', coin: 12, bread: 3, care: 0.9, node: 'far' },
    },
    purse = { city: 0, far: 0 },
    gang = { id: 'g1', coin: 0 },
    parties = new Set([1, 2, 3]),
    told = [],
    trade = {
      s: {},
      day: 1,
      r: () => luck,
      node: { city: { name: 'City', kind: 'city' }, far: { name: 'Far', kind: 'town' } },
      sides: ['us'],
      set: { sides: { us: { seat: 'city' } } },
      residents: { person: id => people[id], at: n => Object.values(people).filter(p => p.node === n), any: n => Object.values(people).find(p => p.node === n) }, // prettier-ignore
      purses: { put: (n, c) => (purse[n] += c) },
      lives: { happened() {}, feels: () => 0 },
      party: id => parties.has(id),
      gang: id => (id === 'g1' ? gang : null),
    },
    mail = (trade.mail = new Mail(trade)),
    all = () => people.ana.coin + people.bo.coin + purse.city + purse.far + gang.coin + [...Object.values(mail.s.box), ...Object.values(mail.s.on)].flat().reduce((n, l) => n + (l.coin ?? 0), 0); // prettier-ignore
  mail.on = (what, l) => told.push(`${what} ${l.kind}`);
  return { trade, mail, people, purse, gang, parties, told, all };
}
const cart = id => ({ id });
test('a letter waits for a cart, is answered with the next one, and brings what somebody could spare', () => {
  const w = world({ poor: 1 }),
    before = w.all();
  w.mail.write({ from: 'city', by: 'ana', whom: 'bo', kind: 'asks' });
  assert.equal(w.mail.box('city').length, 1);
  w.mail.sets(cart(1), 'city', 'city');
  assert.equal(w.mail.box('city').length, 1, 'that one goes somewhere else');
  w.mail.sets(cart(1), 'city', 'far');
  w.mail.arrives(cart(1), 'far');
  const [back] = w.mail.box('far');
  assert.equal(back.kind, 'sends');
  assert.ok(back.coin > 0);
  assert.equal(w.all(), before);
  w.mail.sets(cart(1), 'far', 'city');
  assert.equal(w.people.ana.coin, 0.5, 'not before it is there');
  w.mail.arrives(cart(1), 'city');
  assert.equal(w.people.ana.coin, 0.5 + back.coin);
  assert.equal(w.all(), before);
  assert.equal(w.mail.box('city').length, 0, 'and an answer is not answered');
});
test('whoever robs the cart has the letters and the coin', () => {
  for (const by of ['g1', 'you', null]) {
    const w = world(),
      before = w.all();
    w.mail.write({ from: 'city', by: 'ana', whom: 'bo', kind: 'sends', coin: 4 });
    w.mail.sets(cart(2), 'city', 'far');
    const got = w.mail.lost(2, by);
    assert.equal(got.letters.length, 1);
    assert.equal(w.all() + got.coin, before, `${by}`);
    if (by === 'g1') assert.equal(w.gang.coin, 4);
    if (by === 'you') assert.equal(got.coin, 4);
    assert.ok(w.told.includes('lost sends'));
    assert.ok(w.mail.log('city').some(l => l.lost));
  }
});
test('a cart that never arrives has lost them too, and what nobody fetches goes back', () => {
  const w = world(),
    before = w.all();
  w.mail.write({ from: 'city', by: 'ana', whom: 'bo', kind: 'sends', coin: 2 });
  w.mail.sets(cart(3), 'city', 'far');
  w.parties.delete(3);
  w.mail.dawn();
  assert.deepEqual(w.mail.s.on, {});
  assert.equal(w.all(), before);
  w.mail.write({ from: 'city', by: 'ana', whom: 'bo', kind: 'sends', coin: 2 });
  w.trade.day += 40;
  w.mail.dawn();
  assert.equal(w.mail.box('city').length, 0);
  assert.equal(w.all(), before);
});
test('they write to whoever has left, under the name they have there now', () => {
  const w = world({ luck: 0.1 });
  w.mail.left('road:7', 'Bo', 'city');
  w.mail.dawn();
  assert.equal(w.mail.box('city').length, 0, 'still on the road');
  w.mail.settled('road:7', 'bo');
  w.mail.dawn();
  assert.equal(w.mail.box('city')[0].whom, 'bo');
});
test('one can take one along, and put it back', () => {
  const w = world(),
    l = w.mail.write({ from: 'city', by: 'ana', whom: 'bo', kind: 'well' });
  assert.equal(w.mail.takes('city', l.id), l);
  assert.equal(w.mail.takes('city', l.id), null);
  w.mail.puts('city', l);
  assert.equal(w.mail.box('city').length, 1);
});
