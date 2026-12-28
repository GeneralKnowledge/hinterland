// Donkeys and carts for the loads in a city (js/haulage.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Haulage, follow, set } = await import('hinterland/js/haulage.js');

test('a donkey and its cart go where they are led, round corners too, and never fall apart', () => {
  const b = { cart: {} },
    p = { x: 0, z: 0, yaw: 0, go: 1.4 };
  set(b, p);
  for (let i = 0; i < 1200; i++) {
    p.yaw = i < 400 ? 0 : i < 800 ? 1.57 : 3.0;
    p.x -= Math.sin(p.yaw) * 1.4 * 0.05;
    p.z -= Math.cos(p.yaw) * 1.4 * 0.05;
    follow(b, p, 0.05);
    const lead = Math.hypot(p.x - b.x, p.z - b.z);
    assert.ok(lead > 0.8 && lead < 2.6, `${i}: ${lead}`);
    assert.ok(Math.abs(Math.hypot(b.cart.x - b.x, b.cart.z - b.z) - 1.65) < 1e-6);
  }
  assert.ok(
    Math.abs(Math.cos(b.yaw - p.yaw) - 1) < 0.02 && Math.abs(Math.cos(b.cart.yaw - p.yaw) - 1) < 0.02,
  );
});

test('whoever has a load to fetch has a donkey, and it stays until nobody sees it go', () => {
  const load = { by: 1, what: 'hay', taken: false },
    at = { x: 0, z: 55, yaw: 0, go: 1.2, hid: false },
    city = { name: 'meridian', built: true, now: 0, folk: { 1: { p: {} } }, up: () => 3, where: (m, d, o) => Object.assign(o, at), places: { works: { w: { loads: [load] } } } }, // prettier-ignore
    g = { st: { x: 0, z: 0 }, cities: [city], yard: { teams: [] } },
    h = new Haulage(g);
  h.update(0.05);
  assert.ok(h.has('meridian 1'));
  assert.equal(g.yard.teams[0]()[0].gear, 'collar');
  assert.deepEqual([h.carts.length, h.carts[0].empty, h.carts[0].y], [1, true, 3]);
  load.taken = true;
  h.update(0.05);
  assert.equal(h.carts[0].empty, false);
  city.places.works.w.loads = [];
  at.z = 20;
  h.update(0.05);
  assert.ok(h.has('meridian 1') && h.carts[0].empty);
  at.z = 200;
  h.update(0.05);
  h.update(0.05);
  assert.ok(!h.has('meridian 1'));
});
