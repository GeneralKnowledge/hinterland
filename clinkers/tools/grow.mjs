// Lets two mountains live for so many days and keeps them as the ones the game begins with: node clinkers/tools/grow.mjs [world] [days]
import fs from 'fs';
import '../tests/hooks.mjs';
const { Peaks } = await import('clinkers/js/peaks.js'),
  { Teller } = await import('clinkers/js/tell.js'),
  [, , seed = 1, days = 140] = process.argv,
  w = new Peaks({ seed: +seed });
w.advance(+days);
const out = new URL('../world.json', import.meta.url);
fs.writeFileSync(out, JSON.stringify(w.save()));
const t = new Teller(w);
for (const o of w.list) {
  console.log(
    `${o.s.called}: ${o.own.length} of them, ${o.s.rooms.length} halls, ${o.s.things.length} things`,
  );
  for (const q of t.news(o, 14, 2).reverse()) console.log(`  day ${Math.floor(q.day)}  ${q.text}`);
}
console.log(Math.round(fs.statSync(out).size / 1024) + ' KB');
