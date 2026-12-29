// Animals that meet each other: ducks and a fox (base/fowl.js, base/rovers.js), deer and wild boar (base/beasts.js), and crows that know where wolves kill (js/crows.js).
import { luck } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { Fowl } = await import('base/fowl.js'),
  { Rovers } = await import('base/rovers.js'),
  { Beasts } = await import('base/beasts.js');
const stage = at => ({ eye: { x: at[0], y: 2, z: at[1], yaw: 0 }, mat: () => null, scene: { add() {} }, frustum: { intersectsSphere: () => true } }); // prettier-ignore
const R = 16,
  h = (x, z) => 0.1 * (Math.hypot(x, z) - R); // a round pond

test('a fox stalks the ducks on a pond, and they go up before it is there', () => {
  luck();
  let foxes = null;
  const fowl = new Fowl(stage([60, 0]), {}, { h, level: () => 0, dark: () => 0.3, year: () => 0.7, pools: () => [{ id: 'p', x: 0, z: 0, r: 13, ducks: 6, swans: 0 }], prowl: () => foxes.threats() }, { bodies: { draw() {} } }); // prettier-ignore
  const ducks = () => [...fowl.on.values()].flatMap(e => e.ducks ?? []);
  foxes = new Rovers(null, null, { h, dark: () => 1, day: () => 5, wet: (x, z) => h(x, z) < -0.05, earths: () => [{ id: 'a', x: 45, z: 20, cubs: 0 }], fowl: () => ducks().filter(d => d.b.down) }, { bodies: { draw() {} } }); // prettier-ignore
  const who = { x: 110, y: 0, z: 0 };
  let stalked = 0,
    rose = 0,
    was = true,
    least = 1e9;
  for (let t = 0; t < 1500; t += 0.05) {
    foxes.update(0.05, who, 0);
    fowl.update(0.05, who, 0);
    const b = foxes.foxes.get('a').b,
      down = ducks().filter(d => d.b.down);
    if (b.mood === 'stalk') stalked++;
    assert.ok(b.in || h(b.x, b.z) > -0.1, 'the fox is in the water');
    if (!b.in) for (const d of down) least = Math.min(least, Math.hypot(d.b.x - b.x, d.b.z - b.z));
    const sits = down.length === 6;
    if (was && !sits && !b.in && Math.hypot(b.x, b.z) < 45) rose++;
    was = sits;
  }
  assert.ok(stalked > 40, `${stalked}`);
  assert.ok(rose > 0, 'they never went up');
  assert.ok(least > 1.5, `${least}`);
});

test('deer go away from boar that come to where they are, without running, and stay away until these have gone', () => {
  luck();
  const boar = [];
  const b = new Beasts(null, {}, { h: () => 0, trunks: () => [], dark: () => 0, season: () => 1, home: (i, j) => (i || j ? null : { x: 100, z: 100 }), rough: () => boar }, { draw() {} }); // prettier-ignore
  const who = { x: 260, z: 100 },
    run = t => { for (let i = 0; i < t; i += 0.05) b.update(0.05, who, 0); }; // prettier-ignore
  run(20);
  const [herd] = b.herds.values();
  boar.push({ x: herd.list[0].x + 9, z: herd.list[0].z });
  let fastest = 0;
  for (let t = 0; t < 70; t += 0.05) {
    b.update(0.05, who, 0);
    for (const d of herd.list) fastest = Math.max(fastest, d.v);
  }
  assert.ok(herd.yielded);
  assert.equal(herd.mood, 'graze');
  assert.ok(fastest < 3, `${fastest}`);
  assert.ok(Math.min(...herd.list.map(d => Math.hypot(d.x - boar[0].x, d.z - boar[0].z))) > 12);
});
