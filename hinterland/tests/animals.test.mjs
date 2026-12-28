// The animals people keep: whose they are, that none comes from nowhere, and that what the traveller takes, sells or loses is missed or found.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const tag = () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren(...l) { this.all = l; } }); // prettier-ignore
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
await import('hinterland/js/lands.js');
const { World } = await import('base/world.js'),
  { herding, herd, lose, gain, lack, spend, keeper } = await import('base/herds.js'),
  { shire } = await import('weald/js/shire.js'),
  { check } = await import('record/form.js'),
  { Village } = await import('hinterland/js/village.js');
const ALL = ['hen', 'cock', 'chick', 'cow', 'goat', 'sheep', 'dog', 'cat'],
  { set } = shire(-1, 1);
const land = (days = 130, state) => {
  const w = new World(set, 5, state, 0);
  if (!state) w.advance(days);
  return w;
};
const busy = w => Object.keys(w.s.places).filter(id => herd(w, id).length > 4);
const village = (seed = 5, day = 260) => {
  const g = { day, date: () => g.day, st: { seed, bag: { food: 3, wood: 0, coin: 400 } }, shell: { aside: l => l.start(), play() {} }, woods: { people: { list: [] } } }; // prettier-ignore
  g.village = new Village(g, { live: new Map() });
  g.village.who();
  const { L } = g.village;
  L.rest.house = {};
  for (const s of [L.at.town, L.at.village]) L.rest.house[s] = Object.fromEntries(g.village.b.members(s).map((h, i) => [h, i])); // prettier-ignore
  return g.village;
};

test('a land whose game does not ask for them has none', () => {
  herding.of = null;
  const w = land();
  for (const id in w.s.places) assert.equal(herd(w, id).length, 0);
});

test('one that is taken is missed, one that is brought stays, and a full herd changes nothing', () => {
  const plain = (() => {
    herding.of = null;
    return JSON.stringify(land().s);
  })();
  herding.of = () => ALL;
  const w = land();
  assert.equal(w.s.places[busy(w)[0]].lost, undefined);
  assert.equal(JSON.stringify(w.s), plain, 'nobody was hungry enough to eat them, so it is the same world');
  const id = busy(w)[0],
    all = herd(w, id);
  assert.equal(new Set(all.map(o => o.id)).size, all.length);
  for (const o of all) assert.ok(keeper(w, id, o.house), 'everyone belongs to somebody');
  assert.ok(lose(w, id, all[0].id));
  assert.ok(!lose(w, id, all[0].id), 'only once');
  assert.equal(herd(w, id).length, all.length - 1);
  gain(w, id, all[0]);
  assert.deepEqual(herd(w, id).map(o => o.id), all.map(o => o.id)); // prettier-ignore
  gain(w, id, { id: 'elsewhere/1.goat.0', kind: 'goat' });
  const again = land(0, copy(w.s));
  assert.deepEqual(herd(again, id), herd(w, id), 'the same after it was put away');
});

test('a place that loses its animals has less, until there are others', () => {
  herding.of = () => ALL;
  const w = land(),
    id = busy(w)[0],
    was = new Set(herd(w, id).map(o => o.id));
  while (spend(w, id, { best: true }).length);
  assert.ok(lack(w, id) > 0.99);
  w.advance(130 + 200);
  assert.ok(lack(w, id) < 0.01, 'after two years they are all there again');
  const back = herd(w, id).filter(o => o.stall);
  assert.ok(back.length && back.every(o => !was.has(o.id)), 'but they are not the same ones');
  assert.equal(wrong(w.s), null);
});

test('in the village every animal keeps its name, and what the traveller does is in the books', () => {
  const v = village(),
    { L, stock } = v,
    s = L.at.village,
    l = stock.list(s),
    coin = () => L.coin() - L.rest.coin,
    even = coin();
  assert.ok(l.length > 20);
  assert.equal(new Set(l.map(o => o.id)).size, l.length);
  const hen = l.filter(o => o.kind === 'hen')[1],
    n = L.has(hen.h, 'hen');
  assert.ok(stock.leaves(hen, 'bought', { coin: 3 }));
  assert.equal(L.has(hen.h, 'hen'), n - 1);
  assert.deepEqual(stock.list(s).map(o => o.id), l.map(o => o.id).filter(x => x !== hen.id)); // prettier-ignore
  const goat = l.find(o => o.kind === 'goat' && !o.young),
    who = stock.owner(goat),
    felt = L.feel(who, L.you);
  assert.ok(stock.leaves(goat, 'taken', { seen: true }));
  assert.ok(L.feel(who, L.you) < felt, 'they do not take it well');
  stock.comes(who, { kind: 'goat', young: 0 }, 0, 'back');
  const cow = [...stock.list(s), ...stock.list(L.at.town)].find(o => o.kind === 'cow');
  assert.ok(stock.leaves(cow, 'taken', { seen: false }));
  const [p, price] = stock.buyer(s, 'cow') ?? stock.buyer(L.at.town, 'cow') ?? [who, 0],
    id = stock.comes(p, { kind: 'cow', name: 'Bess', coat: 2 }, price, 'sold');
  assert.equal(v.b.get(id).name, 'Bess');
  assert.ok(Math.abs(coin() - even) < 1e-6, 'coin neither appears nor disappears');
  assert.deepEqual(check(v.b.w), []);
  for (let i = 0; i < 40; i++) L.step();
  assert.deepEqual(check(v.b.w), []);
  assert.ok(Math.abs(coin() - even) < 1e-6);
});

test('all that happens to animals can be told in a sentence', () => {
  const v = village(),
    { L, b } = v,
    seen = new Set();
  for (let i = 0; i < 96 * 4; i++) L.step();
  for (const e of b.w.events)
    if (['calved', 'lostcow', 'soldcow', 'lentcow', 'tookcow', 'fox'].includes(e.kind)) {
      const s = v.said.what(null, e);
      assert.ok(s && !/undefined|null/.test(s), `${e.kind}: ${s}`);
      seen.add(e.kind);
    }
  assert.ok(seen.size > 2, [...seen].join());
});

// ---- those that belong to nobody
const { Wild } = await import('base/wild.js'),
  { KINDS } = await import('base/bodies.js');
const wood = (o = {}) => {
  const trees = {
    about: (x, z, r) => [{ x: 6, y: 0, z: 0, s: 1, kind: 0 }].filter(t => Math.hypot(t.x - x, t.z - z) < r),
    trunk: (t, y) => ({ x: t.x, y, z: t.z, r: 0.3 }),
    bough: t => ({ x: t.x + 1, y: 5, z: t.z, way: 0 }),
  };
  return new Wild(
    null,
    null,
    { h: () => 0, dark: () => 0, trunks: () => [], trees, ...o.land },
    { bodies: { draw() {} } },
  );
};
const pass = (w, who, secs, speed = 0) => {
  for (let i = 0; i < secs * 20; i++) w.update(0.05, typeof who === 'function' ? who() : who, speed);
};
test('a bear warns before it comes, and lets go of whoever leaves', () => {
  const w = wood(),
    bites = [],
    told = [];
  w.hunt = { fire: () => 99, off: () => false, bite: (b, n) => bites.push(n) };
  w.onBear = what => told.push(what);
  const b = w.put('bear', 0, 0, 0),
    who = { x: 40, z: 0 };
  pass(w, who, 5);
  assert.equal(told.length, 0, 'it minds nobody at 40 m');
  who.x = 24;
  pass(w, who, 1, 1);
  assert.equal(told[0], 'seen');
  assert.equal(bites.length, 0);
  pass(w, () => ({ x: b.x + 4, z: b.z }), 5, 1);
  assert.equal(bites.length, 0, 'keeping ahead of it is enough');
  pass(w, { x: b.x + 4, z: b.z }, 3);
  assert.ok(told.indexOf('warns') > 0 && told.indexOf('comes') > told.indexOf('warns'), told.join());
  assert.ok(bites.length > 0);
  const n = bites.length;
  pass(w, () => ({ x: b.x + 60, z: b.z }), 30);
  assert.equal(bites.length, n);
  assert.equal(b.mood, 'roam');
});
test('no bear hurts anybody by a fire', () => {
  const w = wood(),
    bites = [];
  w.hunt = { fire: () => 3, off: () => false, bite: (b, n) => bites.push(n) };
  const b = w.put('bear', 0, 0, 0);
  pass(w, () => ({ x: b.x + 2, z: b.z }), 20, 1);
  assert.equal(bites.length, 0);
});
test('a pose looks the same each time for the same moment', () => {
  const w = wood(),
    b = w.put('bear', 0, 0, 0),
    shot = (act, at) => {
      w.pose(b, { act, at, x: 1, z: 2, yaw: 3 });
      return JSON.stringify([b.x, b.z, b.yaw, b.up, b.jaw, b.low, b.tip, b.reach, b.wag, b.look]);
    };
  for (const act of ['stand', 'rear', 'roar', 'swipe', 'flinch']) {
    const a = shot(act, 0.4);
    pass(w, { x: 3, z: 3 }, 2, 1);
    shot('roar', 0.9);
    assert.equal(shot(act, 0.4), a, act);
  }
  w.pose(b, { act: 'rear', at: 0.5 });
  assert.ok(b.up > 0.99);
  w.pose(b, { act: 'roar', at: 0.5 });
  assert.ok(b.jaw > 0.7);
});
test('a squirrel that is come upon ends up in a tree', () => {
  const w = wood(),
    q = w.put('squirrel', 3, 0, 0, 0);
  pass(w, { x: 0, z: 0 }, 6, 1);
  assert.ok(q.tree && q.up > 2, `${q.mood} ${q.up}`);
});
test('an owl that is sent somewhere sits there', () => {
  const w = wood(),
    o = w.put('owl', 0, 6, 0, 1);
  w.send(o, { x: 14, y: 5, z: 3, way: 2 });
  pass(w, { x: 0, z: 0 }, 9);
  assert.deepEqual([o.mood, o.x, o.y, o.z], ['sit', 14, 5, 3]);
  assert.ok(o.fold > 0.9);
});
test('every kind that is drawn has what drawing it needs', () => {
  for (const [k, K] of Object.entries(KINDS)) {
    assert.ok(K.tall > 0 && K.trunk.length && K.neck.length === 3 && K.legs.length === 3, k);
    if (K.beads) assert.equal(K.beads.length, K.heads.length, k);
  }
});
