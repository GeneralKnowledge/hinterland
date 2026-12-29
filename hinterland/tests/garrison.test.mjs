// Where archers stand on the walls (js/rampart.js), how long a city remembers trouble (js/garrison.js), and how an archer shoots (base/archery.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
await import('../js/map.js');
const { cities } = await import('../js/cities.js');
const { Rampart } = await import('../js/rampart.js');
const { Garrison } = await import('../js/garrison.js');
const rampart = site => {
  const r = new Rampart(
    { name: site.id, at: { x: 0, y: 0, z: 0 }, side: 'x', stage: { put: object => ({ object }), take() {} }, homes: {}, kind: { def: { dye: 2, sign: 3 }, dyes: [1, 2, 3] }, trade: null, g: { st: { seed: 5, era: 0, T: 3, x: 900, z: 0 }, ledger: { deeds: () => [] } } }, // prettier-ignore
    { site },
  );
  r.look(true);
  return r;
};

test('there is a gap in the battlements for an archer every few steps, up on the walk and behind the stones', () => {
  for (const site of Object.values(cities)) {
    const r = rampart(site);
    assert.equal(r.roofs.length, r.line.gates.length * 2);
    for (const w of [...r.ways, ...r.roofs])
      for (const { at, u } of w.gaps) {
        assert.notEqual(r.walk(...at), null, `${site.id}: nothing to stand on at ${at}`);
        assert.ok(u >= 0 && u <= w.length - 1);
        if (!w.roof) assert.ok(Math.abs(r.line.off(...at) - 1.08) < 0.3, `${site.id}: ${r.line.off(...at)}`);
      }
    const n = r.ways.reduce((a, w) => a + w.gaps.length, 0);
    assert.ok(n > 60, `${site.id}: ${n} gaps`);
    for (const w of r.roofs) assert.ok(w.gaps.length >= 4);
  }
});

test('a city whose guards have won expects more, keeps that in a save, and its hurt are seen to', () => {
  const folk = [0.2, 0.9, 0.5].map((health, i) => ({
      job: i < 2 ? 'guard' : 'baker',
      p: { id: i + 1, health },
    })),
    g = new Garrison({ folk });
  assert.equal(g.save(), undefined);
  g.won();
  assert.ok(Math.abs(folk[0].p.health - 0.85) < 1e-9);
  assert.equal(folk[1].p.health, 1);
  assert.equal(folk[2].p.health, 0.5);
  assert.equal(g.care, 1);
  for (let i = 0; i < 9; i++) g.won();
  assert.equal(g.care, 4);
  const h = new Garrison({ folk });
  h.load(JSON.parse(JSON.stringify(g.save())));
  assert.equal(h.care, 4);
});
