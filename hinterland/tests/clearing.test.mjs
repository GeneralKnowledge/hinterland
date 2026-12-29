// What is cleared away after a fight (js/clearing.js, base/errands.js, base/stains.js): blood runs together, dries and goes; in a city it is washed off; what lies
// about is taken to where it belongs; and whoever does it does it on foot and goes back to their day.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({
  style: {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  replaceChildren() {},
});
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false });
await import('hinterland/js/lands.js');
const { Errands } = await import('base/errands.js'),
  { Stains } = await import('base/stains.js'),
  { Pieces } = await import('base/pieces.js'),
  { Laid } = await import('base/laid.js'),
  { Clearing } = await import('hinterland/js/clearing.js'),
  { Fallen } = await import('hinterland/js/fallen.js');

const world = { tag: 1, age: () => 30, s: { people: {} } },
  one = (id, x, z, more) => ({ id, x, z, y: 0, d: Math.hypot(x, z), yaw: 0, tall: 1, world, p: { id, folk: 'city', job: 'townsman' }, ...more }), // prettier-ignore
  // as much of a city as they look at
  town = () => {
    const eye = { x: 0, y: 0, z: 0, yaw: 0 },
      people = { stage: { eye }, land: { up: () => 0 }, lying: [], fray: new Map(), list: [], hunted: 0, wounds: { now: () => null } }, // prettier-ignore
      near = { peopled: [], cities: [], eye, day: 10, date: () => near.day, stage: { eye }, air: { rain: 0 }, fields: { s: { list: [] } }, edge: { homes: { thing() {}, drop() {} } } }, // prettier-ignore
      city = { name: 'hartholm', people, at: { x: 0, y: 0, z: 0 }, alert: 0, doors: [{ x: 6, z: 0 }], rampart: { within: () => true }, site: { place: () => ({ deep: 4 }), from: () => [0, 12] } }; // prettier-ignore
    people.errands = new Errands(people);
    people.laid = new Laid(people);
    people.pieces = new Pieces();
    near.peopled.push(city);
    near.cities.push(city);
    near.fallen = new Fallen(near);
    near.fallen.up = () => 0;
    const c = new Clearing(near);
    // the splash needs a screen
    c.water = [{ due: 0, way: { at: () => 0.3, update() {} }, hit: { at() {}, update() {}, mesh: { visible: false } } }]; // prettier-ignore
    c.stains.mesh = { visible: false };
    c.stains.at = c.stains.how = c.stains.slope = { setXYZW() {}, setXY() {} };
    c.stains.g = {};
    const step = (who, dt = 0.05) => {
      people.list = who.map(o => one(o.id, o.x, o.z, o.more));
      people.errands.lead(people.list, dt);
      c.update(dt);
      near.day += dt / 2400;
      return people.list;
    };
    return { near, people, c, step };
  };

test('stains run into each other, are never too many, dry and go, sooner in the rain', () => {
  const s = new Stains({}, {});
  s.update(0, 1);
  for (let i = 0; i < 100; i++) s.add(0.01 * i, 0, 0.2);
  assert.ok(s.list.length < 4, `${s.list.length} patches`);
  for (let i = 0; i < 1000; i++) s.add(i * 3, 9, 0.2);
  assert.ok(s.list.length <= 160);
  const back = new Stains({}, {});
  back.load(JSON.parse(JSON.stringify(s.save())));
  assert.equal(back.list.length, s.list.length);
  s.update(0.1, 3);
  assert.ok(s.list.length > 0, 'two dry days do not take it off');
  s.update(0.1, 3.2, 1);
  assert.equal(s.list.length, 0, 'a wet one does');
});

test('somebody comes out with water and a broom, and then it is clean', () => {
  const { near, c, step, people } = town(),
    q = c.stains.add(0, 6, 0.6, near.day);
  let at = { x: 3, z: 3 },
    did = new Set();
  for (let i = 0; i < 20 * 120 && c.stains.list.length; i++) {
    const [o] = step([{ id: 100005, x: 3, z: 3 }]);
    did.add(o.act);
    assert.ok(Math.hypot(o.x - at.x, o.z - at.z) < 0.09, 'nobody jumps');
    if (o.act === 'swill' || o.act === 'sweep')
      assert.ok(Math.hypot(o.x - q.x, o.z - q.z) > 0.6 || o.act === 'sweep', 'they do not stand in it');
    at = o;
  }
  for (const act of ['swill', 'sweep', 'cleaner']) assert.ok(did.has(act), act);
  assert.ok(q.k <= 0);
  for (let i = 0; i < 400 && people.errands.trips.size; i++) step([{ id: 100005, x: 3, z: 3 }]);
  assert.equal(people.errands.trips.size, 0);
  assert.equal(people.fray.get(100005)?.mode, 'back', 'and goes back');
});

test('nobody washes while there is fighting, or while somebody still lies in it', () => {
  const { near, c, step, people } = town();
  c.stains.add(0, 6, 0.6, near.day);
  people.fray.set(7, { x: 1, z: 1, mode: 'fight' });
  for (let i = 0; i < 1500; i++) step([{ id: 100005, x: 3, z: 3 }]);
  assert.equal(people.errands.trips.size, 0);
  people.fray.clear();
  people.lying.push({ x: 0, z: 6, held: true, how: { id: 9 } });
  for (let i = 0; i < 200; i++) step([{ id: 100005, x: 3, z: 3 }]);
  assert.equal(people.errands.trips.size, 0);
  people.lying.length = 0;
  for (let i = 0; i < 400 && !people.errands.trips.size; i++) step([{ id: 100005, x: 3, z: 3 }]);
  assert.equal(people.errands.trips.size, 1);
});

test('arms and swords are picked up, are in somebody’s hands on the way, and are gone in the end', () => {
  const { step, people, near } = town(),
    look = one(3, 0, 0),
    p = people.pieces;
  near.fallen.rest = () => ({ x: 20, z: 0 });
  const arm = p.throw(look, 'armL', [2, 0.1, 5], [0, 0, 0]),
    sword = p.drop(look, { gear: 4 }, [-2, 0.1, 5], [0, 0, 0]);
  let carried = 0;
  for (let i = 0; i < 20 * 150 && p.list.length; i++) {
    const l = step([{ id: 100005, x: 3, z: 3 }, { id: 100006, x: -3, z: 3 }]); // prettier-ignore
    p.update(0.05, () => 0, null, []);
    for (const o of l)
      if (o.bears && !o.act) {
        carried++;
        const q = o.bears.what === 'weapon' ? sword : arm;
        assert.ok(Math.hypot(q.x - o.x, q.z - o.z) < 1.1, `${o.bears.what} is ${Math.hypot(q.x - o.x, q.z - o.z)} away`); // prettier-ignore
      }
  }
  assert.ok(carried > 100);
  assert.equal(p.list.length, 0);
});

test('whoever is struck at drops what they carry, and somebody who would be indoors by now finishes first', () => {
  const { step, people } = town(),
    p = people.pieces,
    arm = p.drop(one(3, 0, 0), { gear: 4 }, [2, 0.1, 5], [0, 0, 0]);
  for (let i = 0; i < 3000 && !arm.held; i++) (step([{ id: 100005, x: 3, z: 3 }]), p.update(0.05, () => 0, null, [])); // prettier-ignore
  assert.ok(arm.held);
  // their day goes on without them
  for (let i = 0; i < 40; i++) assert.equal(step([]).length, 1);
  people.fray.set(100005, { x: 0, z: 0, mode: 'fight' });
  step([{ id: 100005, x: 3, z: 3 }]);
  assert.equal(arm.held, false);
  assert.ok(p.list.includes(arm));
});
