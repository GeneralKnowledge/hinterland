// The hunting dog (js/hound.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/map.js');
const { Hound } = await import('hinterland/js/hound.js'),
  { WIND } = await import('base/dunes.js');
const w = Math.hypot(...WIND),
  up = d => ({ x: (-WIND[0] / w) * d, z: (-WIND[1] / w) * d });
const game = () => {
  const g = {
    st: { x: 0, z: 0, seen: {}, bag: { coin: 20 }, book: {} },
    date: () => 40,
    said: [],
    barks: 0,
    hint: s => g.said.push(s),
    marks: [],
    crowd: { marks: () => g.marks, list: [] },
    flight: {},
    errands: { talk: f => (g.page = f()) },
    skins: { l: [] },
  };
  g.yard = { s: { away: [] }, farm: { loose: new Map(), say: () => g.barks++ }, adopt: o => (g.yard.s.away.push(o), g.yard.farm.loose.set(o.id, { x: 0, z: 1, yaw: 0, v: 0 })) }; // prettier-ignore
  g.hound = new Hound(g);
  return g;
};
const beast = (kind, at, more) => ({ id: { kind, ...at, ...more }, foe: kind === 'wolf' });

test('a hunter has one too many, now and then, and it costs coin or a hide', () => {
  let n = 0;
  for (let i = 0; i < 40; i++) {
    const g = game();
    g.crowd.list = [{ p: { name: 'Hunter' + i, trade: 'hunter' }, x: 1, z: 0 }];
    g.hound.hands(g.st)[0].act();
    if (!g.page.replies.length) continue;
    n++;
    g.page.replies[0][1]();
    assert.equal(g.st.bag.coin, 11);
    assert.ok(g.hound.dog && g.hound.name !== 'The dog');
    assert.deepEqual(g.hound.hands(g.st), []); // one is enough
  }
  assert.ok(n > 10 && n < 35, String(n));
});
test('it smells what the wind brings, and points at it without going too near', () => {
  const g = game();
  g.hound.adopt('Soot', { name: 'A' }, 0, 0);
  const { b } = g.hound.dog;
  g.marks = [beast('deer', up(110))];
  g.hound.update(1);
  assert.ok(b.job.points && b.job.look === g.marks[0].id);
  assert.ok(Math.hypot(b.job.x, b.job.z) < 10);
  assert.equal(g.said.length, 1);
  // with the wind in the back it knows nothing of it
  g.marks = [beast('deer', { x: -up(110).x, z: -up(110).z })];
  g.hound.update(1);
  assert.equal(b.job, null);
  g.marks = [beast('deer', up(15))];
  g.hound.update(1);
  assert.equal(b.job.v, 0);
});
test('it follows what was hit, stays with it, and is done when the meat is taken', () => {
  const g = game();
  g.hound.adopt('Soot', { name: 'A' }, 0, 0);
  const { b } = g.hound.dog,
    deer = beast('deer', { x: 40, z: 40 }, { hp: 0.2 });
  g.marks = [deer];
  g.hound.update(1);
  assert.ok(b.job.v > 8 && b.job.x === 40);
  g.marks = []; // one that lies there is no mark any more
  Object.assign(deer.id, { fall: 1, meat: 5 });
  Object.assign(b, { x: 39, z: 40 });
  g.hound.update(1);
  assert.ok(b.job.x === 40 && g.barks > 0);
  deer.id.meat = 0;
  g.hound.update(1);
  g.hound.update(1);
  assert.equal(b.job, null);
});
test('it growls at a wolf before anybody has seen it, once', () => {
  const g = game();
  g.hound.adopt('Soot', { name: 'A' }, 0, 0);
  g.marks = [beast('wolf', up(80))];
  for (let i = 0; i < 5; i++) g.hound.update(1);
  assert.equal(g.barks, 1);
  assert.match(g.said[0], /growls/);
  assert.equal(g.hound.dog.b.job.x, 0); // by whoever it is with
});
