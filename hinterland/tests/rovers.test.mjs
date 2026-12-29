// Foxes and wild boar (base/rovers.js, js/rovers.js): what they do of a night, and what a boar is to somebody who comes near.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Rovers } = await import('base/rovers.js');

function world(more = {}) {
  let q = 1234;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const said = [],
    r = new Rovers(null, null, { h: () => 0, dark: () => 1, day: () => 5, ...more }, { bodies: { draw() {} }, say: w => said.push(w) }); // prettier-ignore
  return { r, said, run: (t, who, v = 0, each = () => {}) => { for (let i = 0; i < t; i += 0.05) { r.update(0.05, who, v); each(); } } }; // prettier-ignore
}
const sound = b => [b.x, b.y, b.z, b.yaw, b.tip, b.low].every(Number.isFinite);

test('a fox hunts mice from above, and is home by day', () => {
  let dark = 1;
  const w = world({ dark: () => dark, earths: () => [{ id: 'a', x: 0, z: 0, cubs: 0 }] }),
    who = { x: 60, z: 0 };
  let leapt = 0,
    away = 0;
  w.run(400, who, 0, () => {
    for (const b of w.r.shown) {
      assert.ok(sound(b));
      leapt = Math.max(leapt, b.hop);
      away = Math.max(away, Math.hypot(b.x, b.z));
    }
  });
  assert.ok(leapt > 0.8, `${leapt}`);
  assert.ok(away > 15 && away < 180, `${away}`);
  dark = 0;
  w.run(90, who);
  assert.equal(w.r.shown.length, 0);
});

test('it takes one hen a day where nobody sees it, and none where there is a dog', () => {
  for (const guarded of [false, true]) {
    const hens = Array.from({ length: 6 }, (_, i) => ({ id: 'hen' + i, x: 60 + i, z: 5, coat: 0 }));
    let bayed = 0;
    const w = world({
      earths: () => [{ id: 'a', x: 0, z: 0, cubs: 0 }],
      hens: () => hens,
      dogs: (x, z, r) => (guarded && Math.hypot(x - 62, z - 3) < r ? [{ x: 62, z: 3 }] : []),
      bay: () => bayed++,
      take: h => !!hens.splice(hens.indexOf(h), 1),
    });
    let carried = 0;
    w.run(900, { x: -60, z: 60 }, 0, () => w.r.foxes.get('a')?.b.loot && carried++);
    assert.equal(hens.length, guarded ? 6 : 5);
    assert.ok(guarded ? bayed > 0 : carried > 100);
  }
});

const troop = sows => ({
  sounders: () => [{ id: 'b', x: 0, z: 0, sows, young: sows ? 5 : 0, striped: true }],
});
test('boar root by night close together, and lie in a heap by day', () => {
  let dark = 1;
  const w = world({ ...troop(2), dark: () => dark, feed: () => ({ x: 40, z: 0, r: 7 }) }),
    who = { x: 40, z: 60 };
  w.run(60, who);
  assert.equal(w.r.shown.length, 7);
  assert.ok(w.r.shown.every(b => sound(b) && Math.hypot(b.x - 40, b.z) < 16));
  assert.ok(w.r.shown.filter(b => b.low > 0.8).length >= 3);
  dark = 0;
  w.run(90, who);
  assert.ok(w.r.shown.every(b => Math.hypot(b.x, b.z) < 4 && b.lie > 0.8));
});

test('a sow with young warns first; who goes back is let go, who comes on is run down, and not killed by it', () => {
  for (const comes of [false, true]) {
    const w = world({ ...troop(1), feed: () => ({ x: 0, z: 0, r: 5 }) }),
      did = [];
    let hurt = 0;
    w.r.hunt = { off: () => false, bite: (b, n) => (hurt += n) };
    w.r.onBoar = d => did.push(d);
    const who = { x: 0, z: 40 };
    w.run(10, who);
    for (let z = 40; z > 10.5; z -= 0.07) { who.z = z; w.r.update(0.05, who, 1.4); } // prettier-ignore
    if (comes) for (let z = 10.5; z > 3; z -= 0.07) { who.z = z; w.r.update(0.05, who, 1.4); } // prettier-ignore
    else for (let z = 10.5; z < 40; z += 0.07) { who.z = z; w.r.update(0.05, who, 1.4); } // prettier-ignore
    w.run(6, who, comes ? 0 : 1);
    assert.deepEqual(did.slice(0, 2), ['seen', 'warns']);
    assert.equal(did.includes('comes'), comes);
    assert.ok(comes ? hurt > 0.1 && hurt < 0.55 : hurt === 0, `${hurt}`);
  }
});

test('one that is killed has meat on it, and its home is given up', () => {
  const gone = [],
    w = world({ ...troop(0), empty: id => gone.push(id) });
  w.r.hunt = { off: () => true, bite() {} };
  w.run(2, { x: 0, z: 30 });
  const [b] = w.r.shown;
  while (!b.fall) w.r.struck({ x: b.x, z: b.z + 1 }, 0, 2, 0.4);
  assert.ok(b.meat >= 9);
  assert.deepEqual(gone, ['b']);
});

const den = () => ({ dens: () => [{ id: 'w', x: 0, z: 0, pups: 4, size: 0.4 }], day: () => 30 });
for (const from of [110, 70])
test(`wolf pups play at the den, run to whoever comes home, and eat what it brings up for them, with somebody ${from} m off`, () => {
  const w = world(den()),
    who = { x: from, z: 0 };
  let meals = 0,
    was = false,
    alone = 0,
    farthest = 0,
    leap = 0;
  const last = new Map(),
    did = new Set();
  w.run(1500, who, 0, () => {
    const e = w.r.wolves.get('w');
    for (const b of w.r.shown) {
      assert.ok(sound(b));
      const q = last.get(b);
      if (q && !q.in) leap = Math.max(leap, Math.hypot(b.x - q.x, b.z - q.z));
      last.set(b, { x: b.x, z: b.z, in: b.in });
    }
    for (const b of [...last.keys()]) if (!w.r.shown.includes(b)) last.delete(b);
    if (e.food && !was) meals++;
    was = !!e.food;
    if (e.food) for (const c of e.young) if (c.doing === 'eat') did.add('eat');
    if (e.home && e.home.gave > 1.5 && e.young.filter(c => !c.in && Math.hypot(c.x - e.home.x, c.z - e.home.z) < 1.6).length > 1) did.add('mob'); // prettier-ignore
    if (e.young.some(c => c.doing === 'play')) did.add('play');
    if (e.young.some(c => !c.in)) {
      alone += e.list.every(b => b.in || Math.hypot(b.x, b.z) > 40);
      farthest = Math.max(farthest, ...e.young.map(c => Math.hypot(c.x, c.z)));
    }
  });
  assert.ok(meals > 3 && meals < 25, `${meals} meals`);
  assert.deepEqual([...did].sort(), ['eat', 'mob', 'play']);
  assert.ok(alone < 1500 * 20 * 0.03, `the pups are alone for ${(alone / 20) | 0} s`);
  assert.ok(farthest < 30, `${farthest}`);
  assert.ok(leap < 0.5, `${leap}`);
});
test('when somebody comes to a den the pups go under and the old ones stand off; nobody is attacked, and later they are back', () => {
  const w = world(den()),
    far = { x: 110, z: 0 };
  w.run(200, far);
  for (let x = 110; x > 2; x -= 1.4 * 0.05) w.run(0.05, { x, z: 0 }, 1.4);
  let least = 1e9;
  w.run(20, { x: 2, z: 0 }, 0, () => {
    for (const b of w.r.shown) least = Math.min(least, Math.hypot(b.x - 2, b.z));
  });
  const e = w.r.wolves.get('w');
  assert.ok(e.young.every(c => c.in), 'the pups are under the ground');
  assert.ok(least > 9, `one was ${least.toFixed(0)} m away`);
  w.run(150, far);
  assert.ok(e.young.some(c => !c.in) && e.list.some(b => !b.in && Math.hypot(b.x, b.z) < 20), 'they are back');
});
