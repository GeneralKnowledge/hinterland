// Crows and magpies (js/crows.js): that they come to what has died and not at once, that all sleep in one wood, and that there are none in the sand.
import { luck } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
luck();
globalThis.matchMedia ??= () => ({ matches: false });
const { Crows, hour, roost } = await import('hinterland/js/crows.js'),
  { sample, water } = await import('hinterland/js/map.js'),
  { AT } = await import('hinterland/js/lands.js');

// A piece of forest with nothing in it but trees that somebody stands in, from an hour on.
function world(at, part, { villages = [], dead = [], fires = [] } = {}) {
  luck();
  const eye = { x: at[0], y: sample(...at) + 1.7, z: at[1], yaw: 0 },
    stage = { eye, mat: () => null, scene: { add() {} }, frustum: { intersectsSphere: () => true } },
    said = [],
    g = {
      st: { x: at[0], y: eye.y - 1.7, z: at[1] },
      day: 40 + part,
      date: () => g.day,
      edge: { stage },
      stage,
      sound: { bird() {}, ctx: null },
      shell: { playing: true },
      hint: l => said.push(l),
      inside: () => false,
      woods: { beasts: { dead }, wild: { dead: [] }, villages },
      vale: {},
      yard: { farm: { dead: [] } },
      ledger: { made: () => fires },
      folk: () => [],
      farms: { closes: () => [] },
      fields: { fresh: null },
      grove: {
        about: (x, z, r) => (Math.sin(x * 0.01) > -0.2 ? Array(9).fill({ x, z }) : []),
        tops: (x, z, r, n) => Array.from({ length: n }, (_, i) => ({ x: x + (i % 7) * 3 - 9, y: sample(x, z) + 14, z: z + Math.floor(i / 7) * 3 - 6 })), // prettier-ignore
      },
    },
    c = new Crows(g);
  return { g, c, said, run: (s, faster = 0) => { for (let t = 0; t < s; t += 0.05) { g.day += (0.05 * faster) / 2100; c.update(0.05); } } }; // prettier-ignore
}
const mid = b => [b.reduce((v, o) => v + o.x, 0) / b.length, b.reduce((v, o) => v + o.z, 0) / b.length],
  off = (f, p) => { const [x, z] = mid(f.birds); return Math.hypot(x - p.x, z - p.z); }, // prettier-ignore
  wood = AT.weald;

test('where something has just died the crows come after a while, go round over it, and sit down by it; magpies come last', () => {
  const w = world(wood, 0.2, { villages: [{ x: wood[0] + 90, z: wood[1] }] });
  w.run(30);
  const b = { kind: 'deer', meat: 2, x: wood[0] + 40, z: wood[1] - 60 };
  w.g.woods.beasts.dead.push(b);
  w.run(8);
  assert.ok(!w.c.parties.some(f => f.at), 'nobody knows at once');
  let high = 0,
    first = null,
    last = null,
    sat = false; // somebody passing may send them up again just at the end
  for (let t = 0; t < 200; t++) {
    w.run(1);
    for (const f of w.c.parties)
      if (f.at && off(f, b) < 25) {
        if (f.kind === 'dark') first ??= t;
        else last ??= t;
        if (f.mood === 'sit') sat = true;
        if (f.mood === 'fly') high = Math.max(high, f.birds[0].y - sample(b.x, b.z));
      }
  }
  assert.ok(high > 12, `${high} m up`);
  assert.ok(first > 5 && last > first, `crows ${first}, magpies ${last}`);
  const there = w.c.parties.filter(f => f.at);
  assert.equal(there.filter(f => f.kind === 'dark').length, 2);
  for (const f of there)
    if (f.mood === 'sit')
      for (const o of f.birds) if (o.down && !o.back) assert.ok(Math.hypot(o.x - b.x, o.z - b.z) < 8); // not one that has gone up a tree with its piece
  assert.ok(sat);
  // and when the meat is gone, so are they
  b.meat = 0;
  w.run(60);
  assert.ok(!w.c.parties.some(f => f.at));
});
test('in the evening all of them gather over one wood, and it is quiet there at night', () => {
  const w = world(wood, 0.55);
  w.run(20);
  w.g.day = 40.57;
  w.run(150, 1);
  const n = w.c.night,
    crows = [...w.c.parties.filter(f => f.kind === 'dark'), ...w.c.strangers];
  assert.ok(n);
  for (const f of crows) assert.ok(off(f, n) < 90, `${off(f, n)} m off`);
  assert.ok(crows.reduce((v, f) => v + f.birds.length, 0) > 60);
  w.g.day = 40.7;
  w.run(90);
  for (const f of crows) assert.equal(f.mood, 'sit');
  w.run(200);
  for (const f of crows) assert.equal(f.mood, 'sit');
  w.g.day = 41.05;
  w.run(100);
  assert.ok(
    w.c.strangers.every(f => f.home.z > 1e5 || off(f, w.g.st) > 200),
    'the strangers are gone',
  );
  assert.ok(w.c.parties.some(f => off(f, w.g.st) < 420));
});
test('they sleep, go out and go home by the sun', () => {
  assert.deepEqual([0, 0.1, 0.5, 0.6, 0.7, 0.95].map(hour), [
    'sleep',
    'out',
    'out',
    'home',
    'sleep',
    'sleep',
  ]);
  assert.equal(
    roost(0, 0, () => 0),
    null,
  );
  assert.deepEqual(
    roost(10, 10, () => 1),
    roost(12, 12, () => 1),
  );
});
test('there are none in the sand', () => {
  const w = world(AT.erg, 0.2, { dead: [{ kind: 'deer', meat: 2, x: AT.erg[0] + 30, z: AT.erg[1] }] });
  w.run(60);
  for (const f of [...w.c.parties, ...w.c.strangers]) assert.ok(f.home.z > 1e5);
});

test('a frame with no time in it does not put the birds out of sight for good', () => {
  const w = world(wood, 0.2);
  w.run(5);
  w.c.update(0);
  w.run(1);
  for (const f of w.c.parties)
    for (const b of f.birds)
      for (const v of [b.x, b.y, b.z, b.yaw, b.pitch, b.roll]) assert.ok(Number.isFinite(v));
});

test('a camp left alone for five minutes is robbed: they look from the trees first, carry pieces off, and fly up when somebody comes back', () => {
  const at = wood,
    fires = [{ id: 'f1', by: 'you', kind: 'fire', x: at[0] + 45, z: at[1], day: 40 }],
    w = world(at, 0.3, { fires }),
    e = () => w.c.alone.get('yours f1');
  w.run(200);
  assert.ok(!e().robbed && e().food === 7, 'nothing is taken in the first minutes');
  let looked = false,
    carried = 0;
  for (let i = 0; i < 400; i++) {
    w.run(1);
    const f = w.c.parties.find(f => f.at?.camp);
    if (f && f.mood === 'sit' && !f.pecks) looked = true;
    if (f) carried = Math.max(carried, f.birds.filter(b => b.loot && b.y > sample(b.x, b.z) + 5).length);
  }
  assert.ok(looked, 'they sat in the trees first');
  assert.ok(e().robbed && e().food < 7, 'food is gone');
  assert.ok(carried > 0, 'somebody took a piece up into a tree');
  Object.assign(w.g.st, { x: at[0] + 45, z: at[1] });
  w.run(5);
  assert.ok(
    w.said.some(l => /crumb/.test(l)),
    'whoever comes back is told',
  );
  assert.ok(
    w.c.parties.every(f =>
      f.birds.every(
        b => !b.down || Math.hypot(b.x - w.g.st.x, b.z - w.g.st.z) > 5 || b.y > sample(b.x, b.z) + 4,
      ),
    ),
  );
});
test('in spring those that sleep in a wood are at their nests in it by day, and nowhere near them in summer', () => {
  const w = world(wood, 0.2),
    nests = Array.from({ length: 10 }, (_, i) => ({ x: wood[0] + 40 + i, y: sample(...wood) + 12, z: wood[1] + (i % 3), k: i / 10 })); // prettier-ignore
  w.g.treetops = { rookery: { x: wood[0] + 44, z: wood[1], r: 38, nests } };
  w.g.day = 96 + 4.2;
  w.run(120);
  const on = () => w.c.strangers.flatMap(f => f.birds).filter(b => b.down && nests.some(n => Math.hypot(n.x - b.x, n.y - b.y, n.z - b.z) < 0.6)).length; // prettier-ignore
  assert.ok(on() > 15, `${on()}`);
  w.g.day = 96 + 40.2;
  w.run(5);
  assert.ok(w.c.strangers.every(f => !f.nests));
});
