// Which settlements outside its gates a city has taken in: before the game began, as its seed has it, and since. What becomes of one is base/district.js's;
// here is only how the list is made and written down. Each: { gate, year (320: in the game), day, things, ways }.
import { hash } from 'base/random.js';
import { beside } from 'base/townplan.js';
import { settle, fromPlan } from './outside.js';

const { round, floor } = Math,
  tenth = v => round(v * 10) / 10;

// A rich city took one in long ago, a few have done so twice, and some never have. How many had come by then follows from how long they were let be.
export function taken(site, seed) {
  const h = q => hash(floor(seed % 65521) + 613 * site.id.charCodeAt(0), q, 2351),
    l = [],
    plan = site.first;
  for (
    let i = 0, year = 200 + 60 * h(1);
    i < 2 && h(10 + i) < (i ? 0.25 : 0.65);
    i++, year += 40 + 40 * h(2)
  ) {
    const free = plan.gates.map((_, k) => k).filter(k => l.every(d => d.gate !== k)),
      gate = free[floor(h(20 + i) * free.length)];
    if (gate === undefined) break;
    const place = { ...fromPlan(plan, beside, (_, k) => (k === gate ? 1 : 0.1)), near: 13 },
      s = settle(floor(h(30 + i) * 1e6), place, { many: 110 + 170 * h(40 + i), years: 12 });
    l.push(unpack(pack({ gate, year: floor(year), day: null, ...s }))); // the same as it will be when it has been saved
  }
  return l;
}
// As little as can be written of one.
export const pack = ({ gate, year, day, things, ways }) => ({
  gate,
  year,
  day,
  things: things.map(o => [o.kind, tenth(o.x), tenth(o.z), round(o.yaw * 100) / 100, tenth(o.wide), tenth(o.deep), o.gate]), // prettier-ignore
  ways: ways.map(w => [w.doors ?? 1, ...w.pts.flat().map(tenth)]),
});
export const unpack = ({ gate, year, day, things, ways }) => ({
  gate,
  year,
  day: day ?? undefined,
  things: things.map(([kind, x, z, yaw, wide, deep, gate]) => ({ kind, x, z, yaw, wide, deep, gate })),
  ways: ways.map(([doors, ...l]) => ({
    doors,
    pts: Array.from({ length: l.length / 2 }, (_, i) => [l[2 * i], l[2 * i + 1]]),
  })),
});
