// What became of families and shops in worlds that ran for years (tools/longrun.mjs): do they go on, do they change, and into whose hands.
//   node hinterland/tools/generations.mjs <folder>
import fs from 'node:fs';
import readline from 'node:readline';
const dir = process.argv[2],
  KIN = ['partner', 'child', 'apprentice', 'spouse', 'kin', 'buyer'];
for (const f of fs
  .readdirSync(dir)
  .filter(f => /^\d+\.jsonl$/.test(f))
  .sort((a, b) => parseInt(a) - parseInt(b))) {
  // prettier-ignore
  const years = [],
    n = {},
    add = (k, v = 1) => (n[k] = (n[k] ?? 0) + v);
  for await (const line of readline.createInterface({ input: fs.createReadStream(`${dir}/${f}`) })) {
    const o = JSON.parse(line);
    if (o.k === 'g') years.push(o);
    if (o.k === 'x') add('threw');
    if (o.k !== 'd') continue;
    const { kind } = o.e,
      as = o.e.as ?? o.e.more?.as;
    if (kind === 'took over the shop') add('city ' + as);
    if (kind === 'took over the workshop') add('street ' + (as ?? 'apprentice'));
    if (kind === 'tookshop') add('village ' + (as ?? 'apprentice'));
    if (['closed the shop', 'opened a shop', 'shut the workshop', 'shutshop', 'openedup', 'opened their own door'].includes(kind)) add(kind); // prettier-ignore
  }
  if (!years.length) continue;
  const [a, b] = [years[0], years.at(-1)];
  console.log(
    `\nworld ${parseInt(f)}, ${Math.round((b.day - a.day) / 96)} years${n.threw ? `, ${n.threw} THREW` : ''}`,
  );
  for (const c in b.cities) {
    const [x, y] = [a.cities[c], b.cities[c]],
      sum = l => l.reduce((p, q) => p + q, 0),
      open = s => Object.values(s).filter(o => o[0]),
      kinds = s => open(s).reduce((m, [k]) => ((m[k] = (m[k] ?? 0) + 1), m), {}),
      same = Object.keys(x.shops).filter(i => x.shops[i][0]),
      went = same.filter(i => y.shops[i]?.[0] === x.shops[i][0]),
      hand = went.filter(i => y.shops[i][1] === x.shops[i][1]);
    console.log(`  ${c}: ${sum(x.ages)} people, then ${sum(y.ages)} (under 14, 30, 50, 65, older: ${y.ages.join(' ')}); houses ${x.homes.length}, then ${y.homes.length}, ${x.homes.filter(h => y.homes.includes(h)).length} of them the same`); // prettier-ignore
    console.log(`    shops open ${open(x.shops).length}, then ${open(y.shops).length}; of the first ${went.length} still do the same, ${went.length - hand.length} in other hands. ${JSON.stringify(kinds(y.shops))}`); // prettier-ignore
    console.log(`    doors on the street where something is made: ${Object.keys(x.doors).length}, then ${Object.keys(y.doors).length}`); // prettier-ignore
  }
  console.log(`  villages: ${Object.values(a.village).map(o => o[0]).sort().join(' ')} | then ${Object.values(b.village).map(o => o[0]).sort().join(' ')}`); // prettier-ignore
  for (const w of ['city', 'street', 'village']) console.log(`  ${w}: ${KIN.filter(k => n[`${w} ${k}`]).map(k => `${k} ${n[`${w} ${k}`]}`).join(', ') || 'nobody took over'}`); // prettier-ignore
  console.log('  ' + Object.entries(n).filter(([k]) => !/^(city|street|village) |threw/.test(k)).map(([k, v]) => `${k} ${v}`).join(', ')); // prettier-ignore
}
