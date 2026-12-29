// A history as plain data, for whoever wants to draw it elsewhere: node empires/tools/tale.mjs <out.json> [land] [seed] [years] [every so many years] ['[{"name":"Osterford","at":36481,"n":160}]']
// { land, n, size, towns: [{ at, name, since, end }], events: [{ year, kind, w, at, text }], frames: [{ year, whose, pop: { town: people }, realms: { id: title }, roads: [[square ...]] }] }
// `whose` is one realm a square, the island's own squares row by row, as [how many, realm, how many, realm ...]; 0 is nobody's. Roads are given once, when they first appear.
import fs from 'node:fs';
import { open } from '../js/isle.js';
import { Film } from '../js/film.js';
import { tell } from '../js/tell.js';
const [, , out, land = 'volcano', seed = 5, years = 200, every = 10, placed = '[]'] = process.argv,
  isle = await open(JSON.parse(fs.readFileSync(new URL(`../lands/${land}.json`, import.meta.url)))),
  film = new Film(isle, +seed, JSON.parse(placed)),
  { w } = film,
  told = new Set();
film.grow(+years);
const frames = [];
for (let y = +every; y <= +years; y += +every) {
  const f = film.at(y),
    of = new Uint16Array(w.places.length),
    whose = [];
  f.id.forEach((id, k) => (of[id] = f.realm[k]));
  for (const p of film.region) {
    const r = p ? of[p] : 0;
    if (whose.at(-1) === r) whose[whose.length - 2]++;
    else whose.push(1, r);
  }
  const roads = [];
  film.road.forEach((v, k) => v > 0 && !told.has(k) && (told.add(k), roads.push(film.links[k].way)));
  const here = new Set(f.realm);
  frames.push({ year: y, whose, pop: Object.fromEntries([...f.id].map((id, k) => [id, f.pop[k]])), realms: Object.fromEntries([...here].map(r => [r, f.realms.get(r)?.title ?? w.realms[r].name])), roads });
}
const at = e => w.places[e.place]?.at ?? e.at ?? w.realms[e.realm]?.seat?.at ?? -1;
fs.writeFileSync(out, JSON.stringify({ land, seed: +seed, n: isle.n, size: isle.size, towns: w.places.map(p => p && { at: p.at, name: p.name, since: p.since, end: p.end }), events: w.events.filter(Boolean).map(e => ({ year: e.year, kind: e.kind, w: e.w, at: at(e), text: tell(w, e) })), frames })); // prettier-ignore
console.log(out, fs.statSync(out).size >> 10, 'KB;', w.alive.length, 'towns,', Math.round(w.pop), 'people,', w.events.length, 'events');
