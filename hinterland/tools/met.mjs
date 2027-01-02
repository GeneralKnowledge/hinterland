// What people meet on the road (base/encounters.js): node hinterland/tools/met.mjs [years] [seed ...]
// Lives through worlds with nobody in them and prints each meeting under what it came of, and how often each kind and each way of it was seen.
import { run } from './alone.mjs';
const { told } = await import('../js/told.js'),
  [, , years = 2, ...seeds] = process.argv,
  count = {};
for (const seed of seeds.length ? seeds : [1]) {
  const R = run(+seed, +years),
    name = id => R.w.node[id]?.name ?? R.w.set.sides[id]?.name ?? 'somewhere',
    by = new Map(R.all.map(e => [e.id, e])),
    say = e => `${Math.floor(e.day)}: ${told(e, name, '')}`;
  for (const e of R.all.filter(e => e.kind === 'on the road')) {
    const k = `${e.what} ${e.did}${e.lies ? ' (a lie)' : ''}`;
    count[k] = (count[k] ?? 0) + 1;
    for (const id of e.why ?? []) if (by.has(id)) console.log(say(by.get(id)));
    console.log(`  ${say(e)}`);
    for (const o of R.all) if (o.why?.includes(e.id)) console.log(`    ${say(o)}`);
  }
}
console.log(count);
