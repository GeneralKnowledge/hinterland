// Many lives side by side: node lives/tools/worlds.mjs [luck] from to [days]. How often each thing happened, and whether everything adds up.
import { grow } from '../grow.js';
import { Lives } from '../days.js';
import { Book } from '../../record/book.js';
import { check } from '../../record/form.js';

const args = process.argv.slice(2),
  luck = args[0] === 'luck' && args.shift(),
  [from = 1, to = 20, days = 96] = args.map(Number),
  KINDS =
    'waived squeezed theft tookback missing lookedaway accused punished spared cleared dismissed slighted hushed quarrel forgave refused helped lent returned paid hungry moved wed born died'.split(
      ' ',
    ),
  one = luck && grow(1).world,
  sum = { runs: 0, bent: 0, wrong: 0, theft: 0, over: 0 };
console.log('     people faults ms/day ' + KINDS.map(k => k.slice(0, 6)).join(' '));
for (let i = from; i <= to; i++) {
  const { world, seed } = luck ? { world: structuredClone(one), seed: 1 } : grow(i),
    L = new Lives(new Book(world)),
    { b } = L;
  if (luck) L.rest.luck = i;
  const t = performance.now();
  let most = 0;
  for (let d = 0; d < days; d++) {
    L.step();
    const angry = new Set(
      b.w.events.filter(e => e.kind === 'quarrel' && e.day > b.day - 8).flatMap(e => [e.by, e.to]),
    );
    if (b.day > 8) most = Math.max(most, angry.size / L.people().length);
  }
  const ms = (performance.now() - t) / days,
    did = b.w.events.filter(e => e.day > 0),
    n = k => did.filter(e => e.kind === k).length,
    s = L.rest.sums,
    off =
      check(b.w).length + (L.food() !== s.begun + s.grown + s.given - s.eaten) + (L.coin() !== L.rest.coin),
    // found guilty of what somebody else had done
    wrong = did.filter(e => e.kind === 'punished' && b.get(b.get(e.why[0]).why[0]).by !== e.to).length;
  sum.runs++;
  sum.bent += ['waived', 'squeezed', 'spared', 'slighted', 'lookedaway'].some(n);
  sum.wrong += wrong;
  sum.over += most > 0.1;
  console.log(
    String(luck ? i : seed).padEnd(4),
    String(L.people().length).padStart(6),
    String(off).padStart(6),
    ms.toFixed(1).padStart(6),
    KINDS.map(k => String(n(k) || '.').padStart(Math.min(6, k.length))).join(' '),
    wrong ? `${wrong} wrongly` : '',
  );
}
console.log(
  `A post was bent in ${sum.bent} of ${sum.runs}. More than one in ten quarrelling within a week in ${sum.over}. Found guilty of what another did: ${sum.wrong}.`,
);
