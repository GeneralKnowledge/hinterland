// Somebody from a far land at a court, and how far down their ways go (base/manners.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { YEAR } = await import('base/world.js'),
  { ASKS, WAYS } = await import('base/faraway.js'),
  { outfit } = await import('base/clothes.js'),
  { HABITS } = await import('base/habits.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js'),
  nodes = net(),
  begun = seed => {
    const t = new Trade(nodes, new Ledger(), seed);
    t.advance(t.day + 1);
    return t;
  };
// A city where nobody has come yet, and then somebody does and is put on the throne. trust: what the city thinks of whoever rules, kept as it is for so many years.
function ruled(trust, years, seed = 1) {
  for (; ; seed++) {
    const t = begun(seed),
      c = t.sides.map(s => t.court(s)).find(c => c.ruler && !c.regent && !c.ways.s.came.length && c.houses.some(h => c.members(h).length < 8)); // prettier-ignore
    if (!c) continue;
    c.ways.s.next = 0;
    t.advance(t.day + 1);
    const p = c.who(c.ways.s.came.at(-1).id);
    c.dies(c.ruler, 'gone');
    c.S.ruler = { id: p.id, name: p.name, just: p.just, bold: p.bold, greed: p.greed, skill: p.skill };
    p.just = 0.8; // so that nothing is ordered
    for (let d = 0; d < years * YEAR && c.ruler === p; d++) {
      c.c.trust = trust;
      t.advance(t.day + 1);
    }
    if (c.ruler === p) return { t, c, p, W: c.ways };
  }
}
const loved = ruled(0.85, 4),
  not = ruled(0.3, 4);

test('whoever comes has a name, a calling and every way of their land, and is still like anybody at court', () => {
  for (const { W, p, t, c } of [loved, not]) {
    assert.equal(W.root(p).gen, 0);
    assert.equal(Object.keys(W.of(p).has).length, Object.keys(ASKS).length);
    for (const k of ['just', 'bold', 'greed', 'skill']) assert.ok(p[k] >= 0 && p[k] <= 1, k);
    assert.ok(c.house(p), 'they belong to a house');
    assert.equal(t.ledger.deeds({ kind: 'came to court', to: c.side }, 9).length, 1);
  }
});
test('under a ruler it loves the whole city comes to do as they do, and it stays when they are gone', () => {
  const { W, c, t, p } = loved;
  assert.ok(W.s.ours.length > 1, `${W.s.ours.length}`);
  const l = W.s.ours.map(o => o.way);
  c.dies(p);
  W.s.next = 1e9;
  t.advance(t.day + YEAR);
  assert.ok(W.s.ours.some(o => l.includes(o.way)), 'what has become the city’s own needs nobody up there'); // prettier-ignore
});
test('under one it does not love, those up there live in a way of their own, and the city as it did', () => {
  const { W } = not;
  assert.ok(W.list('high').length > 2);
  assert.ok(Math.max(0, ...Object.values(W.s.low)) < 0.25, 'nobody below does it');
  assert.equal(W.s.ours.length, 0);
  const w = W.list('high')[0][0],
    n = means => Array.from({ length: 400 }, (_, i) => i / 400).filter(u => W.does(w, means, u)).length; // prettier-ignore
  assert.ok(n(0.9) > 4 * n(0.2), 'seen in the great houses and not in the others');
});
test('it can be seen: in their rooms, and in what is worn', () => {
  for (const { W } of [loved, not]) for (const k of W.seat) assert.ok(HABITS[k], k);
  const mode = { far: { high: [['wrapped', 0.9]], low: [] }, hues: [], beard: 0.3, hair: 0.3, guard: 0.3, form: 0, many: 0 }, // prettier-ignore
    shut = rank => Array.from({ length: 300 }, (_, i) => JSON.stringify(outfit(i + 1, { rank, mode }).fit) !== JSON.stringify(outfit(i + 1, { rank, mode: { ...mode, far: undefined } }).fit)).filter(Boolean).length; // prettier-ignore
  assert.ok(shut(0.85) > 100, `${shut(0.85)}`);
  assert.equal(shut(0.3), 0);
});
test('in worlds left to themselves a child of theirs has less of it, and everything told of it can be said', () => {
  let far = 0;
  const kinds = [
    'came to court',
    'does as they do',
    'done here now',
    'live apart',
    'all are to',
    'need not any more',
  ];
  for (let seed = 1; seed <= 60 && far < 4; seed++) {
    const t = begun(seed);
    for (const s of t.sides) {
      const W = t.court(s).ways;
      for (const [id, o] of Object.entries(W.s.of)) {
        assert.ok(t.court(s).who(id));
        for (const w in o.has) assert.ok(WAYS[w] && o.has[w] > 0 && o.has[w] <= 1, w);
        if (o.root) (far++, assert.ok(o.gen > 0, 'whoever came long ago is dead'));
      }
    }
  }
  assert.ok(far > 3, 'some great houses go back to somebody from far away');
  for (const kind of kinds)
    for (const what of kind === 'came to court' ? ['sword', 'loom'] : Object.keys(WAYS)) {
      const s = told({ kind, by: 'Weno', name: 'Masaru', to: 'free', from: 'the islands', what, of: what }, x => x, ''); // prettier-ignore
      assert.ok(s.length > 20 && !/undefined|null/.test(s), s);
    }
});
