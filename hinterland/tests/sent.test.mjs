// Whoever comes to the traveller's fire because of what is told of them (js/sent.js, base/tales.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sent, SENT } = await import('hinterland/js/sent.js');
const set = net(),
  land = (more = {}) => {
    const t = new Trade({ ...set, ...more }, new Ledger(), 2);
    t.advance(30.25); // at noon (a day begins at sunrise): what is done by night is another matter
    return t;
  },
  towns = set.nodes.filter(n => n.kind === 'town'),
  seat = set.nodes.find(n => n.id === Object.values(set.sides)[0].seat),
  did = (t, n, kind, o = {}, times = 3) => {
    for (let i = 0; i < times; i++) t.note(kind, n, { by: 'you', to: n.id, node: n.id, w: 1, ...o });
  },
  from = (t, n, seen) => sent(t, n.x + 400, n.z, t.day, seen).filter(o => o.from === n),
  name = t => id => t.node[id]?.name ?? String(id);

test('nobody comes for nothing, and nobody where tales are not told', () => {
  const t = land();
  assert.deepEqual(sent(t, towns[0].x, towns[0].z, t.day), []);
  const off = land({ tales: false });
  did(off, towns[0], 'fed');
  assert.deepEqual(sent(off, towns[0].x, towns[0].z, off.day), []);
  // what somebody did whose name is known sends nobody to the traveller
  t.note('robbed', towns[0], { by: 'g1', to: towns[0].id, node: towns[0].id, dead: 0 });
  assert.deepEqual(sent(t, towns[0].x, towns[0].z, t.day), []);
});
test('who comes depends on how it was done', () => {
  const t = land();
  did(t, towns[0], 'fed', { w: 3 }, 1);
  did(t, towns[1], 'robbed', { dead: 0 }, 1);
  did(t, towns[2], 'robbed', { dead: 3 }, 1);
  assert.deepEqual(from(t, towns[0]).map(o => o.sort), ['thankful']); // prettier-ignore
  assert.deepEqual(from(t, towns[1]).map(o => o.sort), ['hooded']); // prettier-ignore
  assert.deepEqual(from(t, towns[2]).map(o => o.sort), ['seeker']); // prettier-ignore
  for (const o of sent(t, towns[0].x, towns[0].z, t.day)) {
    assert.ok(
      Math.hypot(o.from.x - towns[0].x, o.from.z - towns[0].z) <= 6000,
      'nobody walks further than two days',
    );
    assert.ok(o.p.name && o.p.id && o.id.startsWith('sent:'));
    assert.ok(
      o.near > 0 && o.near < 0.5,
      'whoever has come for the traveller comes before whoever happens by',
    );
  }
});
test('they tell it as it is told where they live, with the name the place has for whoever it was', () => {
  const t = land();
  did(t, towns[0], 'robbed', { dead: 0 });
  const [o] = from(t, towns[0]),
    S = SENT[o.sort],
    l = S.tells(o, name(t)),
    all = [
      ...S.comes,
      ...l,
      S.whither(o),
      S.called,
      typeof S.left[1] === 'function' ? S.left[1](o) : S.left[1],
    ].join(' ');
  assert.equal(o.as, t.tales.figure(towns[0].id, 'softly').called);
  assert.ok(l.some(s => s.includes(o.as)) && l.some(s => s.includes(towns[0].name)));
  assert.doesNotMatch(all, /undefined|NaN|\byou robbed\b/);
});
test('nobody comes twice for the same thing', () => {
  const t = land();
  did(t, towns[0], 'fed', { w: 3 }, 1);
  const [o] = from(t, towns[0]);
  assert.deepEqual(from(t, towns[0], [o.tale.id]), []);
});
test('a city sends somebody once there is a name, and never a clerk after a killer', () => {
  const t = land();
  did(t, seat, 'fed', { w: 3 }, 1);
  assert.deepEqual(from(t, seat).map(o => o.sort), ['thankful'], 'once is not worth a walk from court'); // prettier-ignore
  did(t, seat, 'fed', { w: 3 }, 2);
  const [o] = from(t, seat);
  assert.equal(o.sort, 'envoy');
  assert.match(SENT.envoy.tells(o, name(t))[0], /by bird/);
  const book = {},
    bag = { coin: 0 };
  SENT.envoy.left[0](bag, {}, book, { ...o, day: t.day });
  assert.ok(bag.coin === 5 && book.asked.place === seat.name);
  const u = land();
  did(u, seat, 'robbed', { dead: 9, w: 2 }); // a city has more to talk about than a small matter
  assert.deepEqual(from(u, seat).map(o => o.sort), ['seeker']); // prettier-ignore
});
