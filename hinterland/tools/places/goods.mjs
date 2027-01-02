// Wood and iron: what puts them into a store and what takes them out, a year, by the line that does it.
//   node hinterland/tools/places/goods.mjs <folder>/1.jsonl
import fs from 'node:fs';
const S = fs
  .readFileSync(process.argv[2], 'utf8')
  .split('\n')
  .filter(x => x.startsWith('{"k":"s"'))
  .map(x => JSON.parse(x));
const c = {};
for (const o of S)
  for (const k in o.goods)
    for (const [l, v] of Object.entries(o.goods[k])) {
      const q = ((c[k] ??= {})[l] ??= [0, 0]);
      q[0] += v[0];
      q[1] += v[1];
    }
const y = (S.length * 8) / 96;
console.log(y.toFixed(2), 'years');
for (const k in c) {
  const t = Object.values(c[k]).reduce((a, v) => [a[0] + v[0], a[1] + v[1]], [0, 0]);
  console.log(k, 'in', Math.round(t[0] / y), 'out', Math.round(t[1] / y), 'a year');
  for (const [l, v] of Object.entries(c[k])
    .sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1])
    .slice(0, 14))
    console.log('   +' + Math.round(v[0] / y), '-' + Math.round(v[1] / y), l);
}
