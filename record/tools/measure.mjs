// How much room and time a world of n people takes: node record/tools/measure.mjs [60 200 500 2000]
// Made up with luck, not lived: each person has 15 ties, 3 debts, 20 events and knows of 40 things. Real lives will differ, so measure again then.
import { fresh, check } from '../form.js';
import { Book } from '../book.js';
import { pack, unpack, difference, restore } from '../keep.js';
import { rng } from '../../base/random.js';

const sizes = process.argv.slice(2).map(Number).filter(Boolean),
  ms = f => {
    const t = performance.now(),
      v = f();
    return [performance.now() - t, v];
  },
  mb = n => (n / 1e6).toFixed(2) + ' MB';
for (const n of sizes.length ? sizes : [60, 200, 500, 2000]) {
  const r = rng(n / 7919),
    some = l => l[Math.floor(r() * l.length)],
    b = new Book(fresh({ made: { seed: n }, day: -3840 })),
    places = Array.from(
      { length: Math.ceil(n / 60) },
      (_, i) => b.add('places', { name: 'Place ' + i, at: [i * 900, 0], since: -3840 }).id,
    ),
    people = [],
    homes = [];
  for (let i = 0; i < n; i++) {
    if (i % 5 === 0) homes.push(b.household({ line: 'Line ' + i }, some(places)));
    people.push(
      b.person({ name: 'Person ' + i, sex: i % 2, born: -3840 - Math.floor(r() * 5000) }, homes.at(-1)),
    );
  }
  const known = [];
  for (let day = -3840, i = 0; i < n * 20; i++) {
    b.on((day += 3800 / (n * 20)));
    known.push(
      b.tell(some(['quarrel', 'gift', 'sold', 'helped']), {
        by: some(people),
        to: some(people),
        what: 'grain',
        n: Math.ceil(r() * 9),
        place: some(places),
        why: r() < 0.3 && i ? [some(known)] : [],
      }),
    );
  }
  for (const p of people) {
    for (let i = 0; i < 15; i++)
      b.add('ties', {
        a: p,
        b: some(people),
        kind: 'friend',
        v: Math.round(r() * 200 - 100) / 100,
        why: [some(known)],
      });
    for (let i = 0; i < 3; i++) b.owe(p, some(people), 'coin', Math.ceil(r() * 20), { kind: 'money' });
    while ((known[p] = (known[p] ?? 0) + 1) <= 40)
      b.learn(p, some(known), { how: some(['saw', 'told']), sure: Math.round(r() * 100) / 100 });
  }
  b.on(0);
  const base = structuredClone(b.w),
    text = JSON.stringify(b.w),
    [checking, bad] = ms(() => check(b.w)),
    [opening] = ms(() => new Book(base));
  if (bad.length) throw Error(bad.join('\n'));
  const t = performance.now(),
    packed = await pack(b.w),
    packing = performance.now() - t;
  await unpack(packed);
  for (let i = 0; i < n; i++) b.learn(some(people), b.tell('helped', { by: some(people), to: some(people) })); // one thing for each, that day
  const d = difference(base, b.w);
  restore(base, d);
  console.log(`${n} people: ${mb(text.length)} plain, ${mb(packed.length)} packed, ${Math.round(text.length / n)} B each. Check ${checking.toFixed(0)} ms, open ${opening.toFixed(0)} ms, pack ${packing.toFixed(0)} ms. A game in it, one day on: ${mb(JSON.stringify(d).length)}`); // prettier-ignore
}
