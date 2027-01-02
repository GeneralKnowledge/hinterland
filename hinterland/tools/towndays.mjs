// The ordinary days of the towns whose people base/world.js keeps (js/towndays.js), with nobody playing and no houses drawn: who does what and why, how much one day is like
// the one before, and what it costs to lay out a day of a town.
//   node hinterland/tools/towndays.mjs [world=1] [days=96] [town]      with the name of a town, or `any`: two of its days as they are told
import '../tests/hooks.mjs';
const { World } = await import('base/world.js'),
  { houseOf } = await import('base/people.js'),
  { tells, DOES } = await import('base/ordinary.js'),
  { setting } = await import('valley/js/folk.js'),
  { realm } = await import('ashlar/js/realm.js'),
  { today } = await import('../js/towndays.js'),
  [seed = 1, days = 96, tell = null] = process.argv.slice(2),
  worlds = [new World(setting, +seed), new World(realm(0, 1).set, +seed), new World(realm(1, 1).set, +seed)],
  all = { people: 0, things: 0, same: 0, busy: 0, n: 0, ms: 0, most: 0 },
  of = {},
  why = {},
  was = new Map();
let told = 0;
for (let d = 100; d < 100 + +days; d++)
  for (const [w, world] of worlds.entries()) {
    world.advance(d);
    for (const id in world.s.places) {
      const q = world.s.places[id],
        l = world.at(id).filter(p => !p.away && p.health > 0.6);
      if (!q.folk || l.length < 6 || world.kin(l[0]) !== 'human') continue;
      const h = { id, x: 900 * w, z: 77 * id.length, world, plots: Array(q.houses).fill({}), store: { x: 1, z: 1 }, graves: { x: 2, z: 2 } }, // prettier-ignore
        v = { h, K: w * 1000 + [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7), n: q.houses, home: p => houseOf(p, q.houses), age: p => world.age(p) }, // prettier-ignore
        from = performance.now(),
        plan = today(v, d, l),
        ms = performance.now() - from;
      if (d > 104) ((all.ms += ms), (all.most = Math.max(all.most, ms)), all.n++);
      for (const x of plan) {
        if (!DOES[x.task]?.why[x.why]) throw Error(`no such reason: ${x.task} ${x.why}`);
        of[x.task] = (of[x.task] ?? 0) + 1;
        why[`${x.task}: ${x.why}`] = (why[`${x.task}: ${x.why}`] ?? 0) + 1;
      }
      for (const p of l) {
        if (v.age(p) < 14) continue;
        const k = `${w} ${p.id}`,
          did = plan.filter(x => x.p === `p${p.id}`).map(x => x.task + (x.of ?? '')).join(); // prettier-ignore
        all.people++;
        all.things += did ? did.split(',').length : 0;
        all.busy += !!did;
        if (was.has(k)) all.same += was.get(k) === did && !!did;
        was.set(k, did);
      }
      if (tell && told < 2 && (tell === 'any' || id === tell)) {
        told++;
        console.log(`\n${id}, day ${d}, ${l.length} people, ${q.houses} houses`);
        for (const x of plan) console.log(`  ${x.from.toFixed(3)} ${world.s.people[x.p.slice(1)].name} (${world.s.people[x.p.slice(1)].job}) ${tells(x)}`); // prettier-ignore
      }
    }
  }
const pc = n => `${((100 * n) / all.people).toFixed(0)}%`;
console.log(`\n${all.people} days of grown people in ${worlds.length} lands. Besides work, meals and water: ${(all.things / all.people).toFixed(2)} things a day; something at all on ${pc(all.busy)}; the same as the day before ${pc(all.same)}`); // prettier-ignore
console.log(`a day of a town: ${(all.ms / all.n).toFixed(2)} ms, at most ${all.most.toFixed(1)}; only for towns somebody is near, once a day; nothing saved`); // prettier-ignore
console.log(Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')); // prettier-ignore
