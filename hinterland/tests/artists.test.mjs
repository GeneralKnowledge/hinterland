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

test('a court has whoever rules on its wall, with those who belong to them, and whoever ruled before', () => {
  const folk = [{ id: 'a', name: 'Orro', house: 1, born: -4000, mate: 'b' }, { id: 'b', name: 'Vesna', house: 1, born: -3900, mate: 'a' }, { id: 'c', name: 'Ilk', house: 1, born: -700, of: ['a', 'b'] }, { id: 'd', name: 'Bram', house: 2, born: -3000 }], // prettier-ignore
    court = { ruler: folk[0], folk, who: id => folk.find(p => p.id === id) ?? null, house: () => ({ name: 'Tarn' }), age: p => -p.born / 96, reigns: [{ name: 'Sull', id: 'gone', from: -900, to: -100 }, { name: 'Orro', id: 'a', from: -100 }], fashion: { s: { pomp: 0.8 }, set: () => ({ colour: 0x9a1420, hue: 0x1f3a8a, pieces: 0 }) } }, // prettier-ignore
    c = { name: 'Anywhere', trade: { day: 0, court: () => court }, kind: {} },
    l = world().artists.reigning(c),
    lines = l.map(e => e.o.line).join('\n');
  assert.deepEqual(world().artists.reigning(c).map(e => e.o.k), l.map(e => e.o.k)); // prettier-ignore
  const own = l[0].o;
  assert.equal(l[0].grand.in, 'throne');
  assert.equal(own.bs.length, 1);
  assert.match(lines, /Sull, who ruled here/);
  assert.doesNotMatch(lines, /Bram/);
  const family = l.find(e => e.o.bs?.length > 1).o;
  assert.equal(family.bs.length, 3);
  assert.ok(family.bs[2].tall < 0.8 && family.bs[0].tall > 0.9, 'the child is as tall as its parents');
  assert.ok(l.some(e => e.o.kind === 'woven'));
  // they are the same people in both, in the same skin
  assert.equal(family.bs[0].id, own.bs[0].id);
  assert.equal(family.bs[0].tone, own.bs[0].tone);
  // whoever plays the ruler has sat for nobody
  court.ruler = { ...folk[0], you: true };
  assert.ok(
    !world()
      .artists.reigning(c)
      .some(e => /who rules here/.test(e.o.line)),
  );
});

test('those who hang in rich houses are painted already, and belong there', async () => {
  const { existsSync, readdirSync } = await import('node:fs'),
    { SITTERS, HANGINGS } = await import('hinterland/js/ancestors.js'),
    at = f => new URL(`../drawings/${f}.webp`, import.meta.url);
  for (const { file } of [...SITTERS, ...HANGINGS]) assert.ok(existsSync(at(file)), file);
  assert.ok(readdirSync(new URL('../drawings/', import.meta.url)).length < 170);
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    const sand = i % 2 === 0;
    for (const { o, grand } of world().artists.wealthy([], { home: `h${i}`, means: 0.9, sand })) {
      const s = [...SITTERS, ...HANGINGS].find(s => s.file === o.file);
      assert.equal(s.sand, sand);
      assert.ok(!s.crowned && o.line && grand.a === o.a);
      seen.add(o.file);
    }
  }
  assert.ok(seen.size > 30, String(seen.size));
});
