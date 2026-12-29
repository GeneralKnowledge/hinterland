// Young ones and their mothers (base/atease.js, base/beasts.js): that they get milk, that she stands still for it, and that neither is left standing.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Beasts } = await import('base/beasts.js');
const { flank } = await import('base/atease.js');

const herd = (season, find) => {
  let q = 4711;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647; // the same every time
  for (let k = 0; k < 400; k++) {
    const at = { x: k * 420 + 210, z: 210 },
      B = new Beasts(null, null, { h: () => 0, trunks: () => [], dark: () => 0, season: () => season, home: (i, j) => (i === k && !j ? at : null) }, { draw() {} }); // prettier-ignore
    B.update(0.05, { x: at.x, z: 480 }, 0);
    const [h] = B.herds.values();
    if (h && find(h)) return { B, h, at };
  }
};
const watch = ({ B, h, at }, secs, see) => {
  for (let i = 0; i < secs * 20; i++) {
    B.update(0.05, { x: at.x, z: at.z + 270 }, 0);
    see(h, i / 20);
  }
};
for (const [season, where] of [[1, 'with the herd'], [0, 'lying in the fern']]) // prettier-ignore
  test(`a calf ${where} is fed, at her flank, and she stands still for it`, () => {
    const it = herd(season, h => h.list.some(b => b.mum)),
      calf = it.h.list.find(b => b.mum),
      { mum } = calf;
    if (!season) assert.ok(calf.hid);
    const home = { ...calf.hid };
    let drinks = 0,
      meals = 0,
      longest = 0,
      one = 0,
      far = 0;
    watch(it, 1500, () => {
      const at = calf.doing === 'suckle';
      if (at && !one) meals++;
      one = at ? one + 0.05 : 0;
      longest = Math.max(longest, one);
      if (one > 1.5) {
        drinks += 0.05;
        const p = flank(calf, mum, 0.98);
        far = Math.max(far, Math.hypot(p.x - calf.x, p.z - calf.z));
        assert.ok(mum.v < 0.15 && mum.lie < 0.3, `she goes ${mum.v.toFixed(2)} while it drinks`);
      }
    });
    assert.ok(meals >= 3 && meals < 20, `${meals} meals`);
    assert.ok(drinks > 30 && longest < 60, `${drinks.toFixed(0)} s, ${longest.toFixed(0)} s at once`);
    assert.ok(far < 0.25, `${far.toFixed(2)} m from her flank`);
    if (!season) assert.ok(calf.hid && Math.hypot(calf.x - home.x, calf.z - home.z) < 3, 'it lies where she left it');
  });
test('in winter nobody is given milk any more', () => {
  const it = herd(3, h => h.list.some(b => b.mum));
  watch(it, 600, h => assert.ok(h.list.every(b => !['seek', 'suckle', 'nurse'].includes(b.doing))));
});
test('whoever frightens them ends the meal at once', () => {
  const it = herd(1, h => h.list.some(b => b.mum)),
    calf = it.h.list.find(b => b.mum);
  for (let i = 0; i < 30000 && calf.doing !== 'suckle'; i++) it.B.update(0.05, { x: it.at.x, z: it.at.z + 270 }, 0);
  assert.equal(calf.doing, 'suckle');
  for (let i = 0; i < 80; i++) it.B.update(0.05, { x: calf.mum.x + 4, z: calf.mum.z + 4 }, 6);
  assert.ok(!['seek', 'suckle'].includes(calf.doing) && calf.mum.doing !== 'nurse');
  assert.ok(Math.max(calf.v, calf.mum.v) > 2);
});
