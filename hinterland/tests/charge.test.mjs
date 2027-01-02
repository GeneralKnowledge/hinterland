// Two lines who meet (base/charge.js, js/lines.js) and those who lead them (base/commander.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Battle } = await import('base/battle.js');
const { range } = await import('base/charge.js');
const { decide, learns, ORDERS } = await import('base/commander.js');
const { start, muster, tries, said, ended, choices, orders, remember } = await import('../js/lines.js');

const side = o => ({ n: 40, drill: 'taught', arms: 'mixed', bows: 0, form: 'line', comes: 'charges', ...o });
function fight(set, seed, secs = 60) {
  const b = new Battle({ seed, up: (x, z) => 0.16 * set.hill * z });
  muster(b, set, { x: 0, z: 0, yaw: 0 }, (s, i) => ({ id: s * 1000 + i, p: {}, world: {} }));
  while (b.over === null && b.t < secs) b.update(1 / 15);
  return b;
}
const better = (a, b, hill = 0, n = 6) =>
  Array.from({ length: n }, (_, i) => i + 1).reduce(
    (s, k) => ((r => (s += r.us - r.them))(tries(side(a), side(b), hill, k)), s),
    0,
  );

test('two lines meet, some go down at once, and it is told', () => {
  const set = start(),
    b = fight(set, 3);
  assert.ok(b.tale.at > 3 && b.tale.at < 20, 'met after ' + b.tale.at);
  const { down, thrown } = b.tale.first;
  assert.ok(down[0] + down[1] > 0 && down[0] + down[1] < 60, 'down ' + down);
  assert.ok(thrown > 5, 'thrown ' + thrown);
  assert.ok(said(b, set).length >= 3);
  assert.ok(ended(b));
  for (const m of b.men) assert.ok(Number.isFinite(m.x + m.z));
});
test('order, ground and training each count, and numbers in the end', () => {
  assert.ok(better({ form: 'wall', comes: 'holds' }, {}) > 1, 'a wall that stands beats a line that runs');
  assert.ok(better({ drill: 'old' }, { drill: 'raw' }) > 1.5, 'old soldiers beat new ones');
  assert.ok(better({}, { n: 120 }) < -1.5, 'three to one');
  assert.ok(better({}, {}, 1, 20) > better({}, {}, -1, 20), 'from above it goes better');
});
test('enough shields on one side count', () => {
  const a = better({ shields: 'all' }, { shields: 'none' });
  assert.ok(a > 0.5, 'with enough of them ' + a);
  const [p, q] = start().sides;
  assert.notEqual(p.shields, q.shields);
});
test('arrows fly further from above', () => {
  assert.ok(range(31, -8) > range(31, 0) && range(31, 0) > range(31, 8));
});
test('archers shoot before the lines meet', () => {
  const set = start();
  for (const S of set.sides) S.bows = 10;
  const b = fight(set, 5, 25);
  assert.ok(b.volleys.shot[0] > 10 && b.volleys.shot[1] > 10, 'shot ' + b.volleys.shot);
});
test('a good commander beats a hothead, and what goes wrong stays with them', () => {
  const won = [0, 0, 0];
  let r;
  // two such pairs, seven battles each: they learn, so one long war would tell less
  for (const j of [0, 1]) {
    const set = start();
    let k = 7 + 13 * j;
    r = () => ((k = (k * 16807) % 2147483647) - 1) / 2147483646;
    for (const S of set.sides) S.shields = 'half';
    Object.assign(set.sides[0], { n: 36, lead: 'wise' });
    Object.assign(set.sides[1], { n: 36, lead: 'rash' });
    for (let i = 0; i < 7; i++) {
      orders(set, r);
      const b = fight(set, 11 + 50 * j + i, 200);
      won[b.over ?? 2]++;
      remember(set, b);
    }
    assert.equal(set.leads['0wise'].past.length, 7);
  }
  assert.ok(won[0] > 7, 'won ' + won);
  // somebody who has seen a wall broken twice does not trust it, though everything speaks for it
  const past = [];
  for (let i = 0; i < 4; i++) learns({ past }, { form: 'wall', comes: 'holds', hoped: 0.9 }, -1);
  const flat = o =>
    o.form === 'wall' && o.comes === 'holds' ? { us: 0.6, them: 0.4 } : { us: 0.5, them: 0.4 };
  assert.equal(decide({ skill: 1, rash: 0 }, side(), side(), 0, flat, r).form, 'wall');
  assert.notEqual(decide({ skill: 1, rash: 0, past }, side(), side(), 0, flat, r).comes, 'holds');
  assert.equal(ORDERS[0].comes, 'charges');
});
test('two who both wait: one of them loses patience', () => {
  const set = start();
  Object.assign(set.sides[0], { form: 'wall', comes: 'holds', n: 20 });
  Object.assign(set.sides[1], { lead: 'wise', n: 20 });
  for (let i = 0; i < 3; i++) {
    orders(set);
    if (set.sides[1].order.comes !== 'holds') continue;
    assert.fail('both stand');
  }
});
test('the page offers everything, and begins', () => {
  const set = start();
  let began = 0;
  const l = choices(set, () => began++, ['Told.']);
  l.find(q => q.act).act[1]();
  assert.equal(began, 1);
  for (const q of l.filter(q => q.pick)) {
    const [, words, get, put] = q.pick;
    for (const [, v] of words) (put(v), assert.equal(get(), v));
  }
});
