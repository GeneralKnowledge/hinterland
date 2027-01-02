// What a body wants (base/wants.js): gentle, felt late, and put right by an ordinary meal, a fire and a night.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const W = await import('base/wants.js'),
  { arms, asksIn, cold, eats, goes, hungry, legs, mends, night, puffs, skips, tired, weathers, well } = W,
  live = (w, days, how, step = 0.002) => {
    for (let t = 0; t < days; t += step) (goes(w, step), how && weathers(w, step, how));
    return w;
  },
  COLD = { warm: 0, rain: 0 };

test('one day without food or sleep is nothing yet; after two one feels it, and a meal and a night put it right', () => {
  const w = live(well(), 0.9);
  assert.ok(hungry(w) < 0.05 && tired(w) < 0.05);
  live(w, 1.1);
  assert.ok(hungry(w) > 0.4 && tired(w) > 0.3, `${hungry(w)} ${tired(w)}`);
  eats(w, 0.75);
  assert.equal(hungry(w), 0);
  night(w, 0.5, 1, { warm: 0.3, roof: 1 });
  assert.equal(tired(w), 0);
});
test('whatever somebody goes without, it only slows them', () => {
  const w = live(well(), 30, COLD);
  for (const v of Object.values(w)) assert.ok(v >= 0 && v <= 1);
  assert.ok(hungry(w) === 1 && tired(w) === 1 && cold(w) > 0.9);
  const l = legs(w, 0);
  assert.ok(l.jog > 0.6 && l.walk > 0.9);
  assert.ok(mends(w) > 0.15 && arms(w) < 1.35);
});
test('on an empty belly one runs out of breath, and somebody who has eaten does not', () => {
  const w = live(well(), 2.4);
  let [puff, fed] = [1, 1];
  for (let t = 0; t < 40; t += 0.1)
    ((puff = puffs(w, puff, 0.1, true)), (fed = puffs(well(), fed, 0.1, true)));
  assert.ok(legs(w, puff).jog < 0.85);
  assert.equal(legs(well(), fed).jog, 1);
  for (let t = 0; t < 25; t += 0.1) puff = puffs(w, puff, 0.1, false);
  assert.equal(legs(w, puff).jog, 1);
});
test('a winter night gets into the clothes, rain makes it worse, and a fire drives it out within a minute or two', () => {
  const dry = live(well(), 0.1, { warm: 0.12 }),
    wet = live(well(), 0.1, { warm: 0.12, rain: 0.8 }),
    mild = live(well(), 0.5, { warm: 0.5 });
  assert.ok(wet.chill > dry.chill && dry.chill > 0.3);
  assert.equal(cold(mild), 0);
  live(wet, 0.05, { warm: 0.12, fire: true });
  assert.ok(cold(wet) < 0.05, `${wet.chill}`);
});
test('a night in a cold cabin with a leaking roof is not one by the fire', () => {
  const at = { warm: 0, rain: 0.8 },
    good = night(well(), 0.5, 1, { ...at, rain: 0, roof: 1, fire: true }),
    bad = night(well(), 0.5, 1, { ...at, roof: 0.5, leaks: 1 }),
    floor = night(well(), 0.5, 0.7, { ...at, rain: 0, roof: 1, fire: true });
  assert.ok(good.rest > 0.98 && !good.why);
  assert.ok(bad.rest < 0.7 && ['cold', 'wet'].includes(bad.why));
  assert.ok(floor.rest < good.rest && floor.rest > bad.rest);
});
test('time nobody can account for leaves nobody worse off than a day without', () => {
  const w = well();
  skips(w, 40);
  assert.ok(w.full >= 0.2 && w.rest >= 0.5 && w.chill <= 0.3);
});
test('most are asked in by somebody when they are badly off, and not by those who have nothing', () => {
  let n = 0;
  for (let i = 0; i < 100; i++) n += asksIn({ care: i / 100, hungry: 0 }, 0.9);
  assert.ok(n > 40 && n < 80, `${n}`);
  assert.ok(!asksIn({ care: 0.9, hungry: 1 }, 1));
  assert.ok(!asksIn({ care: 0.5, hungry: 0 }, 0.5, -1));
});
test('a family that has the stranger in gives it out of its own larder, and remembers', async () => {
  const { live } = await import('../../lives/tools/faiths.mjs'),
    L = live(1, 1),
    p = L.grown().find(p => p !== L.you && L.home(p) && L.lasts(L.home(p)) > 2),
    [had, s] = [L.meals(L.home(p)), L.rest.sums];
  assert.equal(L.hosts(p), true);
  assert.equal(L.meals(L.home(p)), had - 1);
  assert.ok(Math.abs(L.food() - (s.begun + s.grown + s.given - s.eaten)) < 1e-6);
  const e = L.b.w.events.findLast(e => e.kind === 'hosted');
  assert.ok(e.by === p && e.to === L.you && L.b.w.knows.some(k => k.who === p && k.of === e.id));
  assert.equal(L.hosts(p, false), false); // only the fire
  assert.equal(L.meals(L.home(p)), had - 1);
});
