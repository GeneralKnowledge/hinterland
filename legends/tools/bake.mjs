// Writes the books of a world that tools/live.mjs has written down into one file that page/index.html reads.
//   node legends/tools/bake.mjs world.json legends/page/books.json
import fs from 'node:fs';
import { Library } from '../books.js';

const [, , file, to] = process.argv,
  L = new Library(JSON.parse(fs.readFileSync(file))),
  { S } = L,
  { town, village } = S.at,
  shelf = L.shelf.map(({ id, kind, title, sub }) => ({ id, kind, title, sub })),
  books = Object.fromEntries(shelf.map(b => [b.id, { chapters: L.open(b.id).chapters }])),
  people = {};
// a card for everybody who is named, and for whoever is named on those
let next = [...JSON.stringify(books).matchAll(/"id":"(p\d+)"/g)].map(m => m[1]);
for (let deep = 0; deep < 2; deep++) {
  const l = [...new Set(next)].filter(p => !people[p]);
  for (const p of l) people[p] = L.person(p);
  next = l.flatMap(p => [...JSON.stringify(people[p]).matchAll(/"id":"(p\d+)"/g)].map(m => m[1]));
}
fs.writeFileSync(to, JSON.stringify({
  title: `The books of ${S.get(town).name}`,
  lines: [
    `${S.last} years of one grown world. In the first 150 it made its towns and families; then ${S.get(town).name} and the village of ${S.get(village).name} lived ${S.last - 150} years, day by day.`,
    'Nobody wrote these stories beforehand. The families tell them their own way, and where they are wrong, you can ask what really happened.',
  ],
  shelf, picks: L.picks(), books, people,
})); // prettier-ignore
console.log(`${shelf.length} books, ${Object.keys(people).length} cards, ${Math.round(fs.statSync(to).size / 1024)} KB`);
