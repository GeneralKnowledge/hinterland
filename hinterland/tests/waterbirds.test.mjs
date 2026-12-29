// Herons (base/waders.js), vultures (js/vultures.js), ducks and swans (base/fowl.js): that a heron stands and stabs and leaves when somebody comes, and that vultures come down one after another.
import { luck } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
luck();
const { Waders, DEEP } = await import('base/waders.js'),
  { Fowl } = await import('base/fowl.js'),
  { Vultures, aloft, aged } = await import('hinterland/js/vultures.js'),
  { sample } = await import('hinterland/js/map.js'),
  { AT } = await import('hinterland/js/lands.js');
const stage = at => ({ eye: { x: at[0], y: 2, z: at[1], yaw: 0 }, mat: () => null, scene: { add() {} }, frustum: { intersectsSphere: () => true } }); // prettier-ignore
const seeded = () => luck();

// A shore along x = 0, the water on the side of -x, deeper by 0.1 a metre.
function lake(dark = () => 0) {
  seeded();
  const calls = [],
    drawn = [],
    w = new Waders(stage([0, 0]), {}, { h: x => (x < 0 ? 0.1 * x : 0), level: () => 0, dark, trees: () => [{ x: 30, y: 14, z: 0 }], shore: (x, z) => ({ x: -1.6, z, yaw: Math.PI / 2, fish: 1 }) }, { many: 1, call: c => calls.push(c), bodies: { draw: l => drawn.push(l) } }), // prettier-ignore
    [f] = w.list;
  w.put(f, { id: 'a', x: 0, z: 0, r: 60 });
  return { w, f, calls, run: (t, who, v = 0, each = () => {}) => { for (let i = 0; i < t; i += 0.05) { w.update(0.05, { y: 0, ...who }, v); each(w.shown); } } }; // prettier-ignore
}
test('a heron stands in the shallows nearly all the time, and now and then stabs and has a fish', () => {
  const { f, run } = lake();
  let still = 0,
    n = 0,
    stabs = 0,
    fish = 0,
    was = '';
  run(600, { x: 200, z: 0 }, 0, l => {
    const [b] = l;
    if (!b) return;
    n++;
    still += b.v < 0.05;
    stabs += f.pose.do === 'stab' && was !== 'stab';
    fish += f.pose.do === 'gulp' && was !== 'gulp';
    was = f.pose.do;
    assert.ok([b.x, b.y, b.z, b.yaw, b.low, b.look].every(Number.isFinite));
    assert.ok(b.x < 0 && -0.1 * b.x < DEEP + 0.1, `${b.x}`);
  });
  assert.ok(n > 10000 && still / n > 0.75, `${still / n}`);
  assert.ok(stabs > 5 && stabs < 60 && fish > 2 && fish <= stabs, `${stabs} ${fish}`);
});
test('it goes up with a croak when somebody walks up to it, comes down further off, and sleeps in a tree', () => {
  let dark = 0;
  const { f, calls, run } = lake(() => dark);
  run(20, { x: 200, z: 0 });
  const z = f.birds[0].z;
  run(3, { x: 5, z }, 1.5);
  assert.deepEqual(calls, ['heron']);
  assert.ok(!f.birds[0].down);
  run(120, { x: 5, z }, 0);
  assert.ok(f.birds[0].down && Math.abs(f.birds[0].z - z) > 25);
  dark = 1;
  run(120, { x: 200, z: 0 });
  assert.ok(f.birds[0].down && f.birds[0].y > 10);
});

test('in spring it goes to and fro between the water and its nest, where the young stand up for it', () => {
  const { w, f, run } = lake(),
    nest = { x: 12, y: 13, z: 3, chicks: 3, size: 0.6 };
  w.land.nests = () => [nest];
  let there = 0,
    water = 0,
    up = 0;
  run(1500, { x: 60, z: 0 }, 0, l => {
    const young = l.filter(b => b.kind === 'heron' && b.size < 0.9);
    assert.equal(young.length, 3);
    assert.ok(young.every(b => Math.hypot(b.x - nest.x, b.z - nest.z) < 0.3 && b.y > 12.9));
    if (!f.birds[0].down) return;
    if (f.tends) {
      there++;
      if (young.every(b => b.low < 0.25 && b.lie === 0)) up++;
      assert.ok(Math.hypot(f.birds[0].x - nest.x, f.birds[0].z - nest.z) < 0.6);
    } else water++;
  });
  assert.ok(there > 500 && water > 500 && up > there * 0.8, `${there} ${water} ${up}`);
});

function sand(part) {
  seeded();
  const at = AT.erg,
    herd = { dead: [], pools: [], lay() {} },
    g = {
      st: { x: at[0], y: sample(...at), z: at[1], seen: {} },
      date: () => 40 + part,
      edge: { stage: stage(at), watering: { herd } },
      woods: { beasts: { dead: [] } },
      yard: { farm: { dead: [] } },
      fields: { fresh: null },
      inside: () => false,
    };
  g.stage = g.edge.stage;
  const v = new Vultures(g);
  return { g, v, herd, at, run: s => { for (let t = 0; t < s; t += 0.05) v.update(0.05); } }; // prettier-ignore
}
test('vultures hang high over the sand by day, and come down one after another to what has died until only bones are left', () => {
  const { v, herd, at, run } = sand(0.3);
  run(40);
  const high = f => f.birds[0].y - sample(f.birds[0].x, f.birds[0].z);
  assert.ok(
    v.list.every(f => high(f) > 25),
    v.list.map(high).join(),
  );
  const b = { kind: 'gazelle', meat: 3, x: at[0] + 120, z: at[1] };
  herd.dead.push(b);
  run(20);
  assert.equal(v.list.filter(f => f.birds[0].down).length, 0);
  let first = 0,
    last = 0;
  for (let t = 20; t < 260; t++) {
    run(1);
    const n = v.list.filter(
      f => f.birds[0].down && Math.hypot(f.birds[0].x - b.x, f.birds[0].z - b.z) < 8,
    ).length;
    if (n && !first) first = t;
    if (n > 6 && !last) last = t;
  }
  assert.ok(first && last > first + 20, `${first} ${last}`);
  run(120);
  assert.equal(b.meat, 0);
  run(60);
  assert.ok(v.list.filter(f => f.birds[0].down).length < 3);
});
test('at night there are none, and an old gazelle dies about one night in five', () => {
  const { v, run } = sand(0.8);
  run(5);
  assert.ok(v.list.every(f => f.home.z > 1e5));
  assert.ok(aloft(0.3) && !aloft(0.02) && !aloft(0.6));
  let n = 0;
  for (let d = 0; d < 400; d++) n += !!aged('oasis 1', [0, 0], d);
  assert.ok(n > 50 && n < 110, `${n}`);
});

// A round pond, 1.2 m deep in the middle, dry from 16 m out.
function pond(p, { year = 0.28, dark = () => 0 } = {}) {
  seeded();
  const said = [],
    f = new Fowl(stage([0, 0]), {}, { h: (x, z) => 0.075 * Math.hypot(x, z) - 1.2, level: () => 0, dark, year: () => year, pools: () => [{ id: 'p', x: 0, z: 0, r: 15, ducks: 0, swans: 0, ...p }] }, { bodies: { draw() {} }, say: w => said.push(w) }), // prettier-ignore
    run = (t, who, v = 0, each = () => {}) => { for (let i = 0; i < t; i += 0.05) { f.update(0.05, { y: 0, ...who }, v); each(f.shown); } }; // prettier-ignore
  return { f, said, run };
}
const afloat = b =>
  [b.x, b.y, b.z, b.yaw, b.low, b.look, b.tip].every(Number.isFinite) && Math.hypot(b.x, b.z) < 16;
test('ducks stay on the water, stand on their heads now and then, fly up from whoever comes near and come back when it is quiet', () => {
  const { f, said, run } = pond({ ducks: 5 });
  let upside = 0;
  run(200, { x: 60, z: 0 }, 0, l => {
    assert.ok(l.length === 5 && l.every(afloat));
    upside += l.some(b => b.tip < -1);
  });
  assert.ok(upside > 20);
  const [b] = f.shown;
  run(4, { x: b.x + 4, z: b.z }, 1.5);
  assert.ok(said.includes('quack'));
  assert.equal(f.shown.length, 0);
  run(150, { x: 60, z: 0 });
  assert.ok(f.shown.length === 5 && f.shown.every(afloat));
});
test('ducklings go behind their mother in a row in summer, and there are none in winter', () => {
  const { f, run } = pond({ ducks: 2, young: 6 });
  let row = 0,
    n = 0;
  run(120, { x: 40, z: 0 }, 0, l => {
    const y = l.filter(b => b.kind === 'duckling');
    n++;
    row += y.length === 6 && y.every((b, i) => !i || Math.hypot(b.x - y[i - 1].x, b.z - y[i - 1].z) < 0.8);
  });
  assert.ok(row / n > 0.85, `${row / n}`);
  const w = pond({ ducks: 2, young: 6 }, { year: 0.9 });
  w.run(5, { x: 60, z: 0 });
  assert.equal(w.f.shown.length, 2);
});
test('a pair of swans with young threatens whoever comes close, never leaves the water, and lets be who goes', () => {
  for (const young of [0, 4]) {
    const { f, said, run } = pond({ swans: 2, young });
    run(20, { x: 60, z: 0 });
    const cob = f.shown[0],
      who = { x: cob.x + 5, z: cob.z };
    let up = 0;
    run(6, who, 0.5, l => {
      up += l.some(b => b.kind === 'busk');
      assert.ok(l.every(afloat) && l.length === 2 + young);
    });
    assert.equal(up > 20, young > 0);
    assert.equal(said.includes('hiss'), young > 0);
    run(8, { x: 60, z: 0 });
    assert.ok(f.shown.every(b => b.kind !== 'busk'));
  }
});
test('small cygnets ride on their mother now and then, never more than three, all of them behind the cob\u2019s threat; big ones swim', () => {
  const { f, run } = pond({ swans: 2, young: 5 }, { year: 0.24 });
  let some = 0,
    none = 0,
    was = new Map(),
    leap = 0;
  run(500, { x: 60, z: 0 }, 0, l => {
    assert.ok(l.length === 7 && l.every(afloat));
    const [, pen] = l,
      on = l.filter(b => b.up > 0.9);
    assert.ok(on.length <= 3);
    for (const b of on)
      assert.ok(Math.hypot(b.x - pen.x, b.z - pen.z) < 0.7 && b.y > pen.y + 0.2, 'on her, not in her');
    assert.ok(!on.length || pen.tip > -0.1, 'she does not stand on her head');
    for (const b of l.slice(2)) {
      const q = was.get(b);
      if (q) leap = Math.max(leap, Math.hypot(b.x - q[0], b.y - q[1], b.z - q[2]));
      was.set(b, [b.x, b.y, b.z]);
    }
    some += on.length > 0;
    none += !on.length;
  });
  assert.ok(some > 1000 && none > 200, `${some} ${none}`);
  assert.ok(leap < 0.14, `nobody jumps: ${leap.toFixed(2)} m in a twentieth of a second`);
  const big = pond({ swans: 2, young: 5 }, { year: 0.5 });
  big.run(200, { x: 60, z: 0 }, 0, l => assert.ok(l.every(b => !b.up)));
});
