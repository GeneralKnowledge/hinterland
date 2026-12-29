// Runs histories without a page: node empires/tools/try.mjs <land> <from seed> <to seed> [years]. With one seed it also tells what happened.
import fs from 'node:fs';
import { open } from '../js/isle.js';
import { Ages, KNOWS } from '../js/ages.js';
import { title } from '../js/realms.js';
const [, , land = 'forest', a = 1, b = a, years = 1000, least = 3] = process.argv,
  isle = await open(JSON.parse(fs.readFileSync(new URL(`../lands/${land}.json`, import.meta.url))));
for (let s = +a; s <= +b; s++) {
  const t = performance.now(),
    w = new Ages(isle, s);
  const at = [];
  let share = 0;
  while (w.year < years) {
    w.step();
    share = Math.max(share, w.rows.at(-1).share);
    if (w.year % 200 === 0) at.push(`${w.rows.at(-1).pop}/${w.rows.at(-1).places}/${w.rows.at(-1).realms}r/${w.rows.at(-1).topPop}/${Math.round(w.rows.at(-1).share * 100)}%`);
  }
  const ev = k => w.events.filter(e => e?.kind === k);
  console.log(`${land} seed ${s}: ${at.join('  ')}`);
  console.log(
    `   ${Math.round(performance.now() - t)} ms, largest share ${Math.round(share * 100)}%, empires ${ev('empire').length} (lasted ${ev('empire').map(e => { const r = w.realms[e.realm], f = w.events.find(x => x && (x.kind === 'fallen' || x.kind === 'faded') && x.realm === e.realm && x.year > e.year); return (f?.year ?? w.year) - e.year; }).join(',')}), bent ${ev('bent').map(e => e.what + '@' + e.year).join(' ') || '-'}, ` +
      ['war', 'taken', 'sacked', 'revolt', 'claim', 'coup', 'union', 'league', 'turn', 'creed', 'famine', 'plague', 'ruin', 'great', 'wall'].map(k => k + ' ' + ev(k).length).join(', ') +
      `; knows ${ev('learned').map(e => KNOWS[e.know].id + '@' + e.year).join(' ')}`,
  ); // prettier-ignore
  if (+a === +b) {
    const { tell } = await import('../js/tell.js').catch(() => ({ tell: (w, e) => JSON.stringify(e) }));
    for (const e of w.events) if (e && e.w >= least) console.log(e.year, tell(w, e));
    for (const r of w.realms.filter(r => r && r.end === null).sort((x, y) => y.pop - x.pop).slice(0, 8))
      console.log(title(w, r), r.rule, r.places.length, Math.round(r.pop), 'tax', r.tax.toFixed(2), 'paid', r.paid.toFixed(2), 'loyal', r.mean?.toFixed(2), 'rev', Math.round(r.rev), 'off', Math.round(r.officials), 'army', Math.round(r.army), 'spare', Math.round(r.spare), Object.entries(r.had).map(([k, v]) => k + ' ' + v.toFixed(2)).join(' '), r.bent); // prettier-ignore
    const top = [...w.alive].sort((x, y) => y.pop - x.pop).slice(0, 8);
    console.log(top.map(p => `${p.name} ${Math.round(p.pop)} made ${Math.round(p.made)} inc ${Math.round(p.income)} spent ${Math.round(p.spent)} coin ${Math.round(p.coin)} crowd ${p.crowd.toFixed(2)} C${Math.round(p.court)} T${Math.round(p.temple)} S${Math.round(p.school)} wall ${p.wall}`).join('\n'));
  }
}
