// What a blow opens, what blood does, and how it goes on with a wound (base/gore.js, wounds.js, frail.js), without anybody to see it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Gore, opens, ON, WIDE, write } = await import('base/gore.js'),
  { Wounds } = await import('base/wounds.js'),
  { strong } = await import('base/frail.js'),
  { WEAR } = await import('base/crowd.js');
const edge = o => ({ part: 'chest', edge: true, square: 1, side: 1, ...o }),
  down = [0.1, -0.95, 0.1],
  share = (n, f) => Array.from({ length: n }, f).filter(Boolean).length / n;

test('a blow straight down opens a bare shoulder, not one under plates, and not a spear or a slap', () => {
  const at = [0.12, 1.42, -0.05];
  assert.equal(opens(edge(), at, down, 1.1, 0), 'shoulder');
  assert.equal(opens(edge(), at, down, 1.1, WEAR.plates), null);
  assert.equal(opens(edge({ edge: false }), at, down, 1.1, 0), null);
  assert.equal(opens(edge(), at, [0.95, -0.1, 0.1], 1.1, 0), null, 'across is a gash');
  assert.equal(opens(edge(), at, down, 0.3, 0), null, 'nothing behind it');
  assert.equal(opens(edge({ part: 'head' }), [0, 1.75, 0], down, 1.1, 0), 'skull');
  assert.equal(opens(edge({ part: 'head' }), [0, 1.75, 0], down, 1.1, WEAR.helmet), null);
  assert.equal(opens(edge({ part: 'belly' }), [0, 1.05, -0.11], [1, -0.1, 0], 1, 0), 'belly');
});
test('whoever stands beside it gets some, whoever stands far off gets none, and it builds up and goes away', () => {
  const G = new Gore(),
    a = { id: 1, p: {}, x: 0, y: 0, z: 0, yaw: 0, tall: 1 },
    b = { id: 2, p: {}, x: 0.9, y: 0, z: 0, yaw: 1.5, tall: 1 },
    c = { id: 3, p: {}, x: 6, y: 0, z: 0, yaw: 0, tall: 1 },
    all = p => G.get(p)?.on.reduce((n, v) => n + v, 0) ?? 0;
  G.flies([a, b, c], [0.2, 1.3, 0], [1, 0, 0], 0.5, { by: a, of: null });
  const once = all(b.p);
  assert.ok(once > 0 && all(a.p) > 0 && all(c.p) === 0);
  for (let i = 0; i < 8; i++) G.flies([a, b, c], [0.2, 1.3, 0], [1, 0, 0], 0.5, { by: a, of: null });
  assert.ok(all(b.p) > 2 * once);
  assert.ok(G.get(b.p).on.every(v => v >= 0 && v <= 1));
  const full = all(b.p);
  G.update(0.03, [b], { days: 1, up: () => 0 });
  assert.ok(all(b.p) < 0.7 * full);
  G.washes(b.p);
  assert.equal(all(b.p), 0);
});
test('never more cuts than can be drawn, and whatever is written for the card is a number', () => {
  const G = new Gore(),
    p = {},
    row = new Float32Array(WIDE * 4);
  for (let i = 0; i < 30; i++)
    G.struck(p, edge({ part: i % 2 ? 'belly' : 'arm' }), { at: [i % 2 ? 0.02 * i - 0.2 : 0.224, 1.05, -0.1], way: [Math.sin(i), Math.cos(i), 0], n: 0.02 * i, deep: i === 9 ? 'belly' : null }); // prettier-ignore
  assert.ok(G.get(p).cuts.length <= 5);
  G.shows(p, [{ key: 'armR', deep: 0.5, worst: 0.5, how: 'cut', care: 0.6, fest: 0.3 }, { key: 'belly', deep: 0.6, worst: 0.6, how: 'cut', care: 0.6, fest: 0 }]); // prettier-ignore
  assert.equal(G.get(p).cuts.filter(c => c.kind === 'bound').length, 2);
  assert.equal(G.get(p).guts, 0);
  assert.ok(write(row, 0, G.get(p)) && row.every(Number.isFinite));
  assert.ok(G.get(p).on[ON.belly] > 0, 'the blood on the shirt is still there');
});
// One wound of one of many, for forty days; skill: of whoever sees to it on the first day.
const lives = (key, deep, skill) => {
  const w = new Wounds(),
    s = {};
  let dead = false;
  w.keeps(s, p => p.id);
  w.add({ id: 1 }, key, deep, 'cut');
  for (let t = 0.5; t < 40; t += 0.5) {
    w.day = t;
    if (t === 1 && skill) w.tends(1, skill);
    w.passes(() => (dead = true));
  }
  return !dead;
};
test('the worse the wound the fewer live, and more of them with a barber than without', () => {
  const n = 300,
    scratch = share(n, () => lives('armL', 0.3)),
    arm = share(n, () => lives('armL', 0.95)),
    belly = share(n, () => lives('belly', 0.95)),
    sewn = share(n, () => lives('belly', 0.95, 0.7)),
    well = share(n, () => lives('armL', 0.8, 0.7));
  assert.equal(scratch, 1);
  assert.ok(arm > 0.35 && arm < 0.75, `arm ${arm}`);
  assert.ok(belly < 0.35 && belly > 0.02, `belly ${belly}`);
  assert.ok(sewn > belly + 0.2 && sewn < 0.9, `sewn ${sewn}`);
  assert.ok(well > 0.95);
});
test('an arm that has gone bad comes off under a barber, and not at home', () => {
  let off = 0;
  for (let i = 0; i < 200; i++) {
    const w = new Wounds(),
      s = {};
    w.keeps(s, p => p.id);
    w.add({ id: 1 }, 'armR', 0.95, 'cut');
    for (w.day = 0.25; w.day < 12 && s.of[1].list[0].fest < 0.6; w.day += 0.25) w.passes();
    if (!s.of[1] || s.of[1].dead || s.of[1].list[0].fest < 0.6) continue;
    assert.ok(w.tends(1, 0.3).every(d => d.did !== 'off'));
    assert.ok(w.tends(1, 0.7).some(d => d.did === 'off'));
    assert.deepEqual(s.of[1].lost.map(l => [l.what, l.side]), [['arm', 1]]); // prettier-ignore
    off++;
  }
  assert.ok(off > 20);
});
test('the book is plain data, and somebody drawn again from it has the wounds they had', () => {
  const a = new Wounds(),
    s = {};
  a.keeps(s, p => p.id ?? null);
  a.add({ id: 'x' }, 'legL', 0.8, 'cut');
  a.add({}, 'legL', 0.8, 'cut'); // nobody in particular
  assert.deepEqual(Object.keys(s.of), ['x']);
  const b = new Wounds();
  b.keeps(JSON.parse(JSON.stringify(s)), p => p.id ?? null);
  b.day = 1;
  assert.ok(b.leg({ id: 'x' }) > 0.4);
  assert.equal(b.get({}), undefined);
  // well again, and forgotten
  b.day = 0;
  const p = { id: 'y' };
  b.add(p, 'armL', 0.2, 'blunt');
  b.day = 60;
  b.passes();
  assert.ok(!b.book.s.of.y);
  // and hurt again after that they are in it again
  b.add(p, 'armL', 0.3, 'cut');
  assert.ok(b.book.s.of.y);
});
test('a hurt arm, a hole in the chest or a fever takes the strength out of a blow', () => {
  assert.equal(strong({ frail: {} }, 1), 1);
  const arm = strong({ frail: { armR: 0.8 } }, 1);
  assert.ok(arm < 0.7 && strong({ frail: { armL: 0.8 } }, 1) > arm);
  assert.ok(strong({ frail: { fever: 0.9 } }, 1) < 0.7);
  assert.ok(strong({ frail: { armR: 1, back: 1, fever: 1 } }, 1) >= 0.2);
});
