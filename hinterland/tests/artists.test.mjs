// Who draws, what, and where it hangs (js/artists.js, js/journal.js, js/evening.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Artists } = await import('hinterland/js/artists.js'),
  { Evening } = await import('hinterland/js/evening.js');

const world = (moments = {}) => {
  const g = {
    st: { book: {}, seed: 5, bag: {}, kit: {} },
    day: 400.5,
    date: () => g.day,
    roads: { trade: { lives: { life: id => ({ moments: moments[id] ?? [] }) } } },
    journal: { hung: () => [], sheet: p => p },
    ledger: { deeds: () => [] },
  };
  g.artists = new Artists(g);
  return g;
};
const home = (n, talent) => {
  const a = new Artists({});
  // the n-th household whose first member can draw, or not
  for (let i = 0; ; i++) {
    const key = `t:${i}`;
    if (a.can(key, 40) !== talent || n-- > 0) continue;
    const W = { tag: 1, age: p => p.age },
      body = (id, name, sex, age) => ({ id, name, sex, age, job: 'farmer', house: i });
    const l = [body(i, 'Orro', 0, 40), body(i + 5000, 'Iskra', 1, 38), body(i + 9000, 'Wena', 1, 9)];
    return l.map((p, j) => new Artists({}).person(W, p, { key: j ? `${key}+${j}` : key, mind: p.id, age: p.age, partner: j === 0 ? `${key}+1` : undefined })); // prettier-ignore
  }
};
const at = { x: -900, z: 3300, home: 'h', place: 'Birchholt' };

test('few can draw, and no small child', () => {
  const a = new Artists({}),
    n = Array.from({ length: 4000 }, (_, i) => a.can('t:' + i, 30)).filter(Boolean).length;
  assert.ok(n > 200 && n < 500, String(n));
  assert.ok(!Array.from({ length: 400 }, (_, i) => a.can('t:' + i, 8)).some(Boolean));
});
test('they draw those they live with and what is near, each thing once', () => {
  const kinds = new Set();
  for (let n = 0; n < 12; n++) {
    const g = world(),
      kin = home(n, true);
    for (let k = 0; k < 12; k++) {
      g.artists.book(kin[0], kin, at);
      g.day += 100;
    }
    const { l } = g.st.book.drawn[kin[0].key];
    assert.ok(l.length > 1 && l.length <= 7);
    assert.equal(new Set(l.map(o => o.of)).size, l.length);
    for (const o of l) {
      kinds.add(o.kind);
      assert.ok(o.line && !/undefined|null|NaN/.test(o.line), o.line);
      if (o.kind === 'portrait') assert.ok(['Iskra', 'Wena'].some(n => o.line.startsWith(n)));
      assert.ok(g.artists.of(o, kin[0].key).lines.length > 20);
    }
    assert.ok(JSON.stringify(l).length < 2600);
  }
  assert.ok(kinds.size > 3, [...kinds].join());
});
test('what weighs on them comes first', () => {
  const kin = home(0, true),
    g = world({ [kin[0].mind]: [{ id: 'x1', day: 100, thing: 'the sun', wonder: 0.85 }, { id: 'x2', day: 120, thing: 'it', danger: 0.7, facts: { kind: 'beast', near: 9 } }] }); // prettier-ignore
  g.artists.book(kin[0], kin, at);
  for (let k = 0; k < 3; k++) ((g.day += 100), g.artists.book(kin[0], kin, at));
  const had = g.st.book.drawn[kin[0].key].l.map(o => o.kind);
  assert.ok(had.includes('sun') && had.includes('dark'), had.join());
});
test('it hangs in the house, also when whoever drew it is gone', () => {
  const g = world(),
    kin = home(1, true),
    l = g.artists.hangs(kin, at);
  assert.ok(l.length > 0 && l.length <= 3 && l.every(o => o.by === 'Orro'));
  const left = g.artists.hangs(kin.slice(1), at);
  assert.equal(left.length, 1);
  assert.equal(left[0].by, 'Orro');
  assert.equal(world().artists.hangs(home(0, false), at).length, 0);
});
test('a drawing given away hangs where it was given to, before all others', () => {
  const g = world(),
    mine = { d: 'x', line: 'By the water', day: 3 };
  g.journal.hung = id => (id === 'h' ? [mine] : []);
  assert.equal(g.artists.hangs(home(0, false), at)[0].mine, mine);
});
test('by the fire one tells what one has done, each kind of deed once', () => {
  const g = world();
  g.ledger.deeds = () => [{ kind: 'built', what: 'bridge' }, { kind: 'built', what: 'cabin' }, { kind: 'nothing' }, { kind: 'killed', name: 'Coric' }]; // prettier-ignore
  const e = new Evening(g);
  e.on = { p: { id: 3 } };
  e.s.best = 'trout';
  const l = e.mine();
  assert.deepEqual(l.map(o => o[2] ?? 0), [0, 2, 0]); // prettier-ignore
  assert.match(l[0][0], /bridge/);
  assert.match(l[2][0], /trout/);
});
