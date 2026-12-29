// What comes of many histories: node empires/tools/many.mjs <land> <from seed> <to seed> [years]. Prints one line each and a summary.
import fs from 'node:fs';
import { open } from '../js/isle.js';
import { Ages } from '../js/ages.js';
const [, , land = 'isle12', a = 1, b = 4, years = 900] = process.argv,
  isle = await open(JSON.parse(fs.readFileSync(new URL(`../lands/${land}.json`, import.meta.url))));
for (let s = +a; s <= +b; s++) {
  const t = performance.now(),
    w = new Ages(isle, s);
  while (w.year < +years) w.step();
  const ev = k => w.events.filter(e => e?.kind === k),
    r = w.rows,
    lead = r.filter(x => x.share > 0.5).length,
    spans = ev('empire').map(e => (w.events.find(x => x && (x.kind === 'fallen' || x.kind === 'faded') && x.realm === e.realm && x.year > e.year)?.year ?? w.year + 0.5) - e.year);
  console.log(
    `${land} ${s}`.padEnd(11), 'people', String(r.at(-1).pop).padStart(6), 'places', r.at(-1).places, 'realms', [300, 500, 700, 899].map(y => r[Math.min(y, r.length - 1)].realms).join('/'), 'top town', Math.max(...r.map(x => x.topPop)), '| years one realm has over half:', lead, 'over 90%:', r.filter(x => x.share > 0.9).length,
    '| empires', spans.filter(x => x > 30).join(',') || 'none', '| extremes', [...new Set(ev('bent').map(e => e.what))].join(',') || 'none', '| wars', ev('war').length, 'revolts', ev('revolt').length, 'claims', ev('claim').length, 'plagues', ev('plague').length, 'turns', ev('turn').map(e => e.what[0]).join(''), 'leagues', ev('league').length, 'creeds', ev('creed').length, 'known', ev('learned').length, '|', Math.round((performance.now() - t) / 1000) + ' s',
  ); // prettier-ignore
}
