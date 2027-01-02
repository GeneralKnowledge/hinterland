// Lives a world and writes it down: node legends/tools/live.mjs seed years file.json (about ten seconds a year)
import fs from 'node:fs';
import { live } from '../live.js';
import { check } from '../../record/form.js';
const [seed, years, file] = process.argv.slice(2),
  { L, names } = live(+seed, +years),
  { b } = L,
  n = i => b.get(i).name ?? b.get(i).line;
fs.writeFileSync(file, JSON.stringify(b.w));
console.log(`world ${seed}: ${n(L.at.town)} and ${n(L.at.village)}, ${L.people().length} people, faults: ${check(b.w).length}`);
for (const x of names.s.names) console.log(x.stuck === null ? '  ' : '* ', x.day, n(x.who), `"${x.text}"`, x.kind, 'by', n(x.by), 'most', x.most, x.unfair ? 'UNFAIR' : '', x.house ? 'HOUSE' : '', x.dead ? 'DEAD' : '', x.end ? 'over' : ''); // prettier-ignore
