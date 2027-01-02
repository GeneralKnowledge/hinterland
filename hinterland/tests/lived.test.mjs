// What a life leaves in somebody (base/lived.js), and the five peoples of base/camps.js out of nothing but what happened to them (hinterland/tools/origins.mjs).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { marks, wants, stirred, strain, breaks, shared, custom } = await import('base/lived.js'),
  { FIVE, OTHERS, STORIES, comes } = await import('../tools/origins.mjs');
const wolf = (more, temper) => ({ id: 1, temper, moments: [{ id: 'e1', day: 0, thing: 'a wolf', did: 'hid', when: 'dusk', danger: 0.9, ...more }] }); // prettier-ignore

test('the same meeting frightens one and draws another, by how it went', () => {
  assert.equal(marks(wolf({ hurt: 0.7 }), 30)[0].feel, 'fear');
  assert.equal(marks(wolf({ relief: 1, wonder: 0.6 }), 30)[0].feel, 'longing');
  assert.equal(marks(wolf({ loss: 0.9 }), 30)[0].feel, 'grief');
});
test('anything can be on somebody’s mind, whatever it is called, and ordinary things are not', () => {
  const ate = (thing, usual, hard) => ({ id: 3, spells: [{ id: 's', thing, way: 'ate', from: 0, until: 150, share: 0.95, usual, hard }] }); // prettier-ignore
  assert.equal(marks(ate('carrots', 0.05, 0.9), 150)[0].about, 'carrots');
  assert.equal(marks(ate('a word nobody has heard', 0.05, 0.9), 150)[0].about, 'a word nobody has heard');
  assert.deepEqual(marks(ate('bread', 0.8, 0.1), 150), []);
  assert.deepEqual(marks({ id: 9 }, 100), []);
});
test('small things fade and dull, and what nearly killed somebody stays', () => {
  const small = { id: 2, moments: [{ id: 'a', day: 0, thing: 'a dog', danger: 0.5 }] };
  assert.ok(marks(small, 1).length && !marks(small, 60).length);
  assert.equal(marks(wolf({ hurt: 0.7 }), 960).length, 1); // ten years on, still enough to count
  const often = n => marks({ id: 2, moments: Array.from({ length: n }, (_, i) => ({ id: i, day: 0, thing: 'a dog', danger: 0.45 })) }, 1, { least: 0 })[0].strength; // prettier-ignore
  assert.ok(often(40) < 2.5 * often(1));
});
test('a howl makes the one nervous and not the other, and an owl does nothing', () => {
  const bitten = marks(wolf({ hurt: 0.7, came: 1 }, { bold: 0.2, broods: 0.7 }), 90),
    spared = marks(wolf({ relief: 1, wonder: 0.6, did: 'called back' }, { bold: 0.9 }), 90),
    howl = [{ thing: 'a wolf', near: 0.3 }];
  assert.equal(stirred(bitten, howl, { dark: 1 }).how, 'nervous');
  assert.equal(stirred(bitten, howl, { dark: 1 }).does, 'hid');
  assert.equal(stirred(spared, howl, { dark: 1 }).how, 'drawn');
  assert.equal(stirred(bitten, [{ thing: 'an owl', near: 1 }]), null);
  assert.deepEqual(stirred(bitten, howl).from, ['e1']);
});
test('nobody breaks who sleeps and eats; without sleep somebody does what they did the worst time', () => {
  const m = marks(wolf({ did: 'struck', relief: 0.9 }), 90),
    night = (awake, id) => breaks(strain({ awake }, m), m, {}, id, awake);
  for (let id = 0; id < 50; id++) assert.equal(night(0, id), null);
  const all = Array.from({ length: 50 }, (_, id) =>
    [7, 8, 9, 10, 11, 12].map(n => night(n, id)).find(Boolean),
  );
  assert.ok(all.filter(Boolean).length > 10);
  for (const b of all.filter(Boolean))
    assert.deepEqual([b.does, b.turn, b.about], ['struck', 'at', 'a wolf']);
});
test('the five peoples come out of what happened to them, but for one fence', async () => {
  for (const [name, o] of Object.entries(FIVE)) {
    const r = await comes(o);
    assert.equal(r.custom.act, o.want.act, name);
    assert.equal(r.parts.homes, o.want.homes, name);
    assert.equal(r.parts.gait, o.want.gait, name);
    // whoever was found where they hid wants a fence, whatever I had thought of for them
    assert.equal(r.parts.edge, name === 'cords' ? 'stakes' : o.want.edge, name);
    for (const id of r.custom.from) assert.ok(o.lives.some(l => [...l.moments, ...(l.spells ?? [])].some(e => e.id === id)), `${name}: ${id} never happened`); // prettier-ignore
  }
});
test('other events make other peoples, and all of them can be drawn', async () => {
  const { built, dressed } = await import('base/camps.js'),
    seen = new Set();
  for (const [name, o] of Object.entries(OTHERS)) {
    const { parts } = await comes(o);
    seen.add([parts.edge, parts.homes, parts.fire, parts.hang, parts.out, parts.gait].join());
    let n = 0;
    const b = {};
    for (const k of ['block', 'pillar', 'hex', 'round', 'loft'])
      b[k] = (...v) => (n++, v.flat(9).forEach(x => typeof x === 'number' && assert.ok(Number.isFinite(x), name)), b); // prettier-ignore
    built(b, parts, { many: 9 }, () => 0);
    assert.ok(n > 200, name);
    assert.ok(dressed(parts, 4).fit.every(Number.isFinite));
  }
  assert.equal(seen.size, Object.keys(OTHERS).length);
  assert.equal(shared([{ id: 1 }, { id: 2 }], 10), null, 'nothing happened, so there is no custom');
});
test('what the whole village saw weighs less than what it took from one of them, and sets nobody apart', () => {
  const sky = common => marks({ id: 1, moments: [{ id: 's', day: 0, thing: 'the dark sun', did: 'watched', danger: 0.4, wonder: 0.8, common }] }, 5, { least: 0 })[0].strength, // prettier-ignore
    lost = common => marks({ id: 1, moments: [{ id: 'l', day: 0, thing: 'p7', did: 'wept', loss: 0.8, common }] }, 5)[0].strength; // prettier-ignore
  assert.ok(sky(1) < 0.4 * sky(0));
  assert.equal(lost(1), lost(0));
  const ill = id => ({ id, day: 0, thing: 'the fever', did: 'lay still', danger: 0.75, hurt: 0.5 }),
    village = Array.from({ length: 30 }, (_, i) => ({ id: 50 + i, moments: [ill('v' + i)] })),
    few = Array.from({ length: 6 }, (_, i) => ({ id: i, moments: [ill('f' + i), { id: 'k' + i, day: 3, thing: 'a key', did: 'carried it', danger: 0.6, relief: 1, wonder: 0.4 }] })); // prettier-ignore
  assert.equal(shared(few, 20).first.about, 'the fever');
  assert.equal(shared(few, 20, { around: village }).first.about, 'a key');
  assert.equal(shared(village.slice(0, 6), 20, { around: village.slice(6) }), null);
});
test('a people around somebody living keeps them safe', () => {
  const kept = living => custom(shared([1, 2, 3].map(id => ({ id, moments: [{ id: 'h' + id, day: 0, thing: 'p12', did: 'held', danger: 0.8, relief: 1, wonder: 0.4, living }] })), 5)).rule.keep; // prettier-ignore
  assert.equal(kept(1), 'safe');
  assert.equal(kept(0), 'last');
});
test('people out of the hundred stories want what their story needs, from their past alone', () => {
  for (const [n, { life, now, want }] of Object.entries(STORIES)) {
    const [w] = wants(marks(life, now));
    want.forEach((v, i) => assert.equal([w.want, w.of, w.to, w.quietly][i], v, `story ${n}`));
    assert.ok(w.from.length);
  }
});
test('the same things seen or unseen, once or every day, leave something else', () => {
  const m = more =>
    marks({ id: 1, moments: [{ id: 'a', day: 0, thing: 'the jug', did: 'hid', ...more }] }, 3);
  assert.equal(wants(m({ wrong: 0.7, to: 'p4' }))[0].quietly, true);
  assert.equal(wants(m({ wrong: 0.7, to: 'p4', seen: 0.3, well: -0.2 }))[0].quietly, false);
  assert.equal(m({ seen: 0.9, well: 0.9 })[0].feel, 'pride');
  assert.equal(m({ seen: 0.9, well: -0.9 })[0].feel, 'shame');
  assert.deepEqual(m({ seen: 0, well: -0.9 }), [], 'nobody saw it');
  assert.deepEqual(m({ good: 0.4 }), [], 'an ordinary good supper is soon forgotten');
});
test('grief eases over the seasons, less for the nearest and least for what was torn away', () => {
  const at = (more, day) => marks({ id: 1, moments: [{ id: 'l', day: 0, thing: 'p7', did: 'wept', ...more }] }, day, { least: 0 })[0]?.strength ?? 0; // prettier-ignore
  assert.ok(
    at({ loss: 0.95 }, 192) < 0.55 * at({ loss: 0.95 }, 3),
    'two years on it no longer fills every day',
  );
  assert.ok(at({ loss: 0.95 }, 960) > 0.22, 'and ten years on it is still there');
  assert.ok(at({ loss: 0.5 }, 192) < 0.1);
  assert.ok(at({ loss: 0.95, danger: 0.9 }, 192) > at({ loss: 0.95 }, 192) + 0.2);
});
