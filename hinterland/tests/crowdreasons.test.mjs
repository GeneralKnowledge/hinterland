// Why somebody of the crowd is where one meets them (js/crowdreasons.js): out of what is so, the same for whoever asks again, and only about people who are there.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { reason } = await import('hinterland/js/crowdreasons.js'),
  { DOES, tells, says } = await import('base/ordinary.js');

const WHAT = ['home', 'noon', 'late', 'talks', 'music', 'plays', 'market', 'trade', 'load', 'empty', 'holy', 'about'], // prettier-ignore
  city = ({ coin = 20, bread = 4, war = false, ruler = {} } = {}) => {
    const folk = Array.from({ length: 240 }, (_, i) => ({ i, k: 7, job: i % 7 === 5 ? 'child' : i % 7 === 4 ? 'trader' : 'townsman', home: { x: (i >> 2) * 8, z: 0 }, p: { name: 'N' + i }, B: { what: WHAT[(i >> 1) % WHAT.length], x: 100, z: 5 } })); // prettier-ignore
    return { folk, now: 3.4, books: { ruler }, trade: { atWar: () => war }, thousand: { mind: i => i, of: () => ({ coin, bread }), family: i => [0, 1, 2, 3].map(k => (i & ~3) + k) } }; // prettier-ignore
  },
  all = c => c.folk.map(m => reason(c, m));

test('everybody has a reason that can be said, and it is the same when one asks again', () => {
  const c = city(),
    l = all(c);
  assert.deepEqual(all(c), l);
  l.forEach((x, i) => {
    assert.ok(DOES[x?.task]?.why[x.why], `${c.folk[i].B.what}: ${JSON.stringify(x)}`);
    assert.ok(!/somebody|[{}]|undefined/.test(DOES[x.task].me[x.why] && /{/.test(DOES[x.task].me[x.why]) ? says(x) : ''), says(x)); // prettier-ignore
    assert.ok(tells(x) && says(x));
    if (x.task === 'chats') assert.equal(x.of, c.folk[i ^ 1].p.name, 'they talk with whoever stands there');
  });
  assert.ok(new Set(l.map(x => x.task + x.why)).size > 15);
});
test('what is so is in it: an empty chest, a war, nobody who rules, somebody who has died', () => {
  const has = (c, task, why) => all(c).filter(x => x?.task === task && x.why === why).length;
  assert.equal(has(city(), 'shops', 'bread'), 0);
  assert.ok(has(city({ bread: 0 }), 'shops', 'bread') > 10);
  assert.equal(has(city(), 'looksfor', 'work'), 0);
  assert.ok(has(city({ coin: 1 }), 'looksfor', 'work') > 3);
  assert.equal(has(city(), 'chats', 'war') + has(city(), 'chats', 'nobody'), 0);
  assert.ok(has(city({ war: true }), 'chats', 'war') && has(city({ ruler: null }), 'chats', 'nobody'));
  const c = city();
  c.folk.forEach((m, i) => (m.p.dead = i % 2 === 1));
  for (const x of all(c).filter((_, i) => i % 2 === 0))
    assert.ok(!x?.of || !c.folk.find(m => m.p.name === x.of).p.dead, tells(x));
});
test('whoever has an hour of their own is asked about that, and the crier and those who listen are left to it', () => {
  const at = (o, more = {}) => {
    const c = Object.assign(city(more), { hours: { now: () => ({ o }) } });
    return c.folk.map(m => reason(c, m));
  };
  const well = { kind: 'well' },
    ware = { what: 'pies', one: 'a pie' };
  for (const [o, task] of [
    [{ as: 'bearer', s: well }, 'carrieswater'],
    [{ as: 'hawk', ware }, 'trays'],
    [{ as: 'errand' }, 'sentout'],
    [{ as: 'echo' }, 'retells'],
    [{ as: 'sweep' }, 'sweepsfor'],
    [{ as: 'spit' }, 'turnsspit'],
    [{ as: 'out' }, 'begs'],
    [{ c: {}, n: 0 }, 'loiters'],
  ])
    // prettier-ignore
    for (const x of at(o)) {
      assert.equal(x.task, task);
      for (const s of [says(x), tells(x)]) assert.ok(s && !/[{}]|undefined/.test(s), s);
    }
  const sent = at({ as: 'fetch', s: well });
  assert.ok(sent.some(x => x?.task === 'sentout' && x.of) && sent.some(x => x?.task === 'waters'));
  assert.ok(at({ as: 'hawk', ware }, { coin: 1 }).some(x => x.why === 'poor'));
  for (const as of ['crier', 'hears']) assert.ok(at({ as }).every(x => x === null));
});
