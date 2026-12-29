// A settlement outside the gates that a town takes in (base/district.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { settle, fromPlan } = await import('hinterland/js/outside.js'),
  { takeIn } = await import('base/district.js'),
  { TownPlan, beside } = await import('base/townplan.js'),
  { TownFill } = await import('base/townfill.js');

const { hypot } = Math,
  use = (g, i) => (i ? 0.2 : 0.95),
  outside = (plan, many) => settle(4, { ...fromPlan(plan, beside, use), near: 13 }, { many }),
  towns = [1, 2, 3].map(i => {
    const plan = new TownPlan(`town${i}`, 7),
      fill = new TownFill(plan),
      grown = takeIn(plan, outside(plan, 260), { year: 330 });
    return { plan, fill, grown, more: grown && new TownFill(grown, { from: fill }) };
  });

test('the edge goes round it, and nowhere further in than before', () => {
  for (const { plan, grown } of towns) {
    assert.ok(grown);
    for (const p of plan.line)
      assert.ok(grown.inside(...p) || beside([...grown.line, grown.line[0]], ...p)[0] < 6);
    const [D] = grown.districts;
    assert.ok(D.huts.filter(h => grown.inside(h.x, h.z)).length > 0.7 * D.huts.length);
    assert.equal(grown.old.length, 1);
    assert.ok(grown.old[0].lost.includes(D.gate), 'the old gate stands inside');
    assert.ok(!grown.gates.includes(D.gate));
    assert.ok(grown.gates.length >= plan.gates.length, 'and there is one in the new edge');
    assert.ok(grown.gates.every(g => plan.gates.includes(g) || !plan.inside(g.x, g.z, 3)));
  }
});
test('nothing that stood in the town moves, and what is new stands outside its old edge', () => {
  for (const { plan, fill, grown, more } of towns) {
    assert.deepEqual(more.houses.slice(0, fill.houses.length), fill.houses);
    assert.deepEqual(more.gaps.slice(0, fill.gaps.length), fill.gaps);
    const l = more.houses.slice(fill.houses.length);
    assert.ok(l.length > 40, `${l.length} houses`);
    assert.ok(
      l.filter(h => h.was === 'hut').length > 0.2 * grown.districts[0].huts.length,
      'some stand where the huts did',
    );
    for (const h of l) {
      assert.ok(!plan.inside(h.x, h.z));
      assert.ok(beside([...plan.line, plan.line[0]], h.x, h.z)[0] > 3, 'clear of the old wall');
      assert.ok(l.every(q => q === h || hypot(q.x - h.x, q.z - h.z) > 1.5));
    }
  }
});
test('the same settlement makes the same district, a few huts make none', () => {
  const { plan, grown } = towns[0];
  assert.equal(
    JSON.stringify(takeIn(plan, outside(plan, 260), { year: 330 }).line),
    JSON.stringify(grown.line),
  );
  assert.equal(takeIn(plan, outside(plan, 14), { year: 330 }), null);
});
test('and what grows before the new gate can be taken in as well', () => {
  const { grown, more } = towns[0],
    s = outside(grown, 200),
    again = takeIn(grown, s, { year: 420 });
  if (!again) return; // the ground the plan knows may be used up
  assert.equal(again.old.length, 2);
  assert.ok(new TownFill(again, { from: more }).houses.length > more.houses.length);
});

test('the wall of a city goes on round it: old where it was, new where it is new', async () => {
  const { cities } = await import('hinterland/js/cities.js'),
    { linesOf, history } = await import('hinterland/js/wall.js');
  await import('hinterland/js/map.js');
  for (const site of Object.values(cities)) {
    const before = linesOf(site)[0],
      houses = site.fill.houses.map(h => ({ ...h })),
      was = history(before, 5),
      { things, ways } = outside(site.plan, 260);
    assert.ok(site.take([{ gate: null, year: 320, day: 90, things, ways }]));
    assert.equal(site.gates.length, site.founded.length, 'as many ways in as before');
    assert.ok(!site.take(structuredClone(site.districts)), 'the same again is nothing new');
    const [a, b] = linesOf(site).map(l => history(l, 5)),
      same = b.parts.filter(p => was.parts.some(o => hypot(o.x - p.x, o.z - p.z) < 1 && o.style === p.style && o.high === p.high && o.no === p.no)), // prettier-ignore
      fresh = b.parts.filter(p => p.style === 'new'),
      stands = a.parts.filter(p => p.fate !== 'gone');
    assert.ok(same.length > 0.6 * was.parts.length, `${same.length} of ${was.parts.length} as before`);
    assert.ok(same.length + fresh.length >= b.parts.length - 4, `${fresh.length} new, ${b.parts.length} in all`); // prettier-ignore
    assert.ok(fresh.length > 4 && stands.length > 1);
    assert.ok(
      a.line.gates.some(g => a.line.alone(g.x, g.z)),
      'the old gatehouse',
    );
    assert.ok(stands.every(p => b.line.off(p.x, p.z) < -5));
    assert.deepEqual(site.fill.houses.slice(0, houses.length), houses);
    assert.ok(site.fill.houses.length > houses.length + 40);
    // everybody gets there on foot
    const h = site.fill.houses.at(-1),
      k = site.net.near(h.x, h.z);
    assert.ok(hypot(site.net.knots[k].x - h.x, site.net.knots[k].z - h.z) < 14);
    // and back to what it was
    assert.ok(site.take([]));
    assert.deepEqual(site.fill.houses, houses);
  }
});
