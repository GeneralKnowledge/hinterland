// A city's plan and what fills it (base/townplan.js, base/townfill.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { TownPlan, beside } = await import('base/townplan.js');
const { TownFill } = await import('base/townfill.js');

const towns = [1, 2, 3, 4, 5].map(i => {
    const plan = new TownPlan('town' + i, 7);
    return { plan, fill: new TownFill(plan) };
  }),
  { hypot } = Math;

test('the same seed gives the same city, another name another one', () => {
  const again = new TownPlan('town1', 7);
  assert.deepEqual(again.places, towns[0].plan.places);
  assert.notDeepEqual(towns[1].plan.places, towns[0].plan.places);
});
test('every number is a number, and every city has what a city needs', () => {
  for (const { plan, fill } of towns) {
    assert.equal(
      wrong([
        plan.places,
        plan.line,
        plan.gates,
        plan.ways.map(w => w.pts),
        fill.houses,
        fill.gaps,
        fill.tops,
        fill.snugs,
      ]),
      null,
    );
    for (const k of [
      'seat',
      'church',
      'market',
      'armoury',
      'smithy',
      'stable',
      'tavern',
      'brewhouse',
      'granary',
    ])
      assert.ok(plan.place(k), `${plan.id} has its ${k}`);
    assert.ok(plan.gates.length >= 1);
    assert.ok(fill.houses.length > 200);
  }
});
test('nothing stands in the same place in two cities, and the ruler not in the middle', () => {
  for (const k of ['seat', 'market', 'armoury', 'smithy'])
    towns.forEach((a, i) =>
      towns.slice(i + 1).forEach(b => {
        const p = a.plan.place(k),
          q = b.plan.place(k);
        assert.ok(hypot(p.x - q.x, p.z - q.z) > 8, `${k} in ${a.plan.id} and ${b.plan.id}`);
      }),
    );
  for (const { plan } of towns)
    assert.ok(
      hypot(plan.place('seat').x - plan.about[0], plan.place('seat').z - plan.about[1]) > 40,
      plan.id,
    );
});
test('great buildings stand inside the edge and out of the water', () => {
  for (const { plan } of towns)
    for (const p of plan.places) {
      assert.ok(plan.inside(p.x, p.z), `${p.kind} of ${plan.id} is inside`);
      if (plan.river)
        assert.ok(
          beside(plan.river.pts, p.x, p.z)[0] > plan.river.wide / 2,
          `${p.kind} of ${plan.id} is dry`,
        );
    }
});
test('every way hangs together with the others', () => {
  for (const { plan } of towns) {
    const seen = new Set([0]),
      l = [0];
    while (l.length) {
      const a = plan.ways[l.pop()];
      plan.ways.forEach((b, i) => {
        if (seen.has(i)) return;
        const near = (p, w) => beside(w.pts, ...p)[0] < 5;
        if ([b.pts[0], b.pts.at(-1)].some(p => near(p, a)) || [a.pts[0], a.pts.at(-1)].some(p => near(p, b)))
          (seen.add(i), l.push(i));
      });
    }
    assert.equal(seen.size, plan.ways.length, plan.id);
  }
});
test('small places: no ruler, no hill of their own, houses apart and in an order that only gets longer', () => {
  for (const people of [30, 60, 120, 300]) {
    const plan = new TownPlan('small' + people, 7, { people, first: [0, 0], toward: [30, 10] }),
      { houses } = new TownFill(plan);
    assert.equal(plan.place('seat'), undefined);
    assert.equal(plan.hills.length, 0);
    assert.deepEqual(plan.first, [0, 0]);
    assert.ok(
      houses.length > people / 7 && houses.length <= people / 4.6 + 1,
      `${people} people, ${houses.length} houses`,
    );
    assert.equal(wrong([houses, plan.ends]), null);
    houses.forEach((a, i) => {
      assert.ok(plan.gap(a.x, a.z) > 2.5, 'no house stands in the road');
      houses.slice(i + 1).forEach(b => assert.ok(hypot(a.x - b.x, a.z - b.z) > 4.5, 'two houses apart'));
    });
  }
});
