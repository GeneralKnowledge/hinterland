// What happens to people that nobody has thought of (base/oddly.js): node hinterland/tools/odd.mjs [years] [seed ...]
// Lives through worlds with nobody in them and prints every one, with what came of it, those that went furthest first; and how often each turn and each answer was used.
import { run } from './alone.mjs';
const { told } = await import('../js/told.js'),
  [, , years = 2, ...seeds] = process.argv,
  count = {},
  chains = [];
let days = 0;
for (const seed of seeds.length ? seeds : [1]) {
  const R = run(+seed, +years),
    name = id => R.w.node[id]?.name ?? R.w.set.sides[id]?.name ?? 'somewhere',
    odd = new Map(R.all.filter(e => e.kind === 'odd').map(e => [e.id, e])),
    began = new Set(odd.keys());
  days += years * 96;
  for (const e of odd.values()) {
    const k = e.end ? `end ${e.end}` : `${e.turn} ${e.did}`;
    count[k] = (count[k] ?? 0) + 1;
    e.next = [...odd.values()].filter(o => o.why?.includes(e.id));
    for (const o of e.next) began.delete(o.id);
  }
  for (const id of began) {
    const l = [];
    const go = (e, d) => (l.push(`${'  '.repeat(d)}${Math.floor(e.day)}: ${told(e, name, '')}`), e.next.forEach(o => go(o, d + 1))); // prettier-ignore
    go(odd.get(id), 0);
    chains.push(l);
  }
}
for (const l of chains.sort((a, b) => b.length - a.length)) console.log(l.join('\n') + '\n');
console.log(`${chains.length} of them in ${days} days`, count);
