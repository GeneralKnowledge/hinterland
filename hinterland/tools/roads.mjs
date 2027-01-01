// How dangerous the forest's roads are in the worlds longrun.mjs has played, and what people did about it (base/perils.js): who was on the road, where they met whom,
// what came of it, and whether what was tried helped.
//   node hinterland/tools/roads.mjs <folder> [worlds: 1-8 or 3,7]
import fs from 'node:fs';
import path from 'node:path';
import '../tests/hooks.mjs';
const { shire } = await import('weald/js/shire.js');

const [dir, which] = process.argv.slice(2),
  on = f => !which || which.split(',').some(w => (([a, b = a]) => parseInt(f) >= a && parseInt(f) <= b)(w.split('-').map(Number))),
  { set } = shire(-1, 1),
  { spots, along = {}, folks } = set.roam,
  hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  onRoad = at => Math.min(...set.roads.flatMap(r => r.way.map(q => hyp(q, at)))),
  T = { days: 0, hours: 0, strangers: 0, out: {}, fights: 0, robbed: 0, dead: 0, met: 0, beside: 0 },
  spot = {},
  kinds = {},
  year = {},
  tried = { beat: [], nothing: [], badly: [], none: [] },
  add = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);
let worlds = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.jsonl') && on(f))) {
  worlds++;
  const fell = [],
    log = new Map();
  let first = null;
  for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    if (!l.startsWith('{"k":"r"') && !l.startsWith('{"k":"d","at":"forest"')) continue;
    let o;
    try {
      o = JSON.parse(l);
    } catch {
      continue;
    }
    if (o.k === 'r') {
      first ??= o.day;
      T.days++;
      T.hours += o.hours;
      T.strangers += o.strangers;
      for (const k in o.out) add(T.out, k, o.out[k]);
      continue;
    }
    const e = o.e;
    if (first === null) continue; // the years before the game begins
    log.set(e.id, e);
    add(kinds, e.kind);
    const stranger = folks.includes(e.folk) !== folks.includes(e.against ?? e.with);
    if (e.kind === 'met' && stranger) T.met++;
    if (['robbed', 'skirmish'].includes(e.kind) && stranger) {
      T[e.kind === 'robbed' ? 'robbed' : 'fights']++;
      if (onRoad(e.at) < 120) T.beside++;
      const k = spots.reduce((a, q, i) => (hyp(q, e.at) < hyp(spots[a], e.at) ? i : a), 0);
      add(spot, (k in along || k >= spots.length - set.roads.length ? 'road ' : 'ruin ') + k);
    }
    if (e.kind === 'died' && e.of === 'violence') {
      const w = log.get(e.why[0]);
      if (!w || !['robbed', 'skirmish'].includes(w.kind) || !e.place) continue;
      T.dead++;
      add(year, Math.floor((e.day - first) / 96) + 1);
      fell.push({ day: e.day, at: w.at });
    }
    if (e.kind === 'nobody would go' || e.kind === 'guards refused') tried.none.push({ e, fell });
    if (e.kind === 'watch came home') tried[e.n > (e.lost ?? 0) ? 'beat' : e.lost || e.dead ? 'badly' : 'nothing'].push({ e, fell });
  }
}
const years = T.days / 96,
  per = n => (n / years).toFixed(1),
  trips = Object.values(T.out).reduce((a, b) => a + b, 0);
console.log(`${worlds} worlds, ${years.toFixed(0)} years. Every number is for one year of one world.`);
console.log(`groups of strangers in the wood at any time: ${(T.strangers / T.hours).toFixed(1)}`);
console.log(`journeys: ${per(trips)} (${Object.entries(T.out).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${per(n)}`).join(', ')})`); // prettier-ignore
console.log(`met strangers in peace ${per(T.met)}, robbed by them ${per(T.robbed)}, fought ${per(T.fights)}: ${((100 * (T.robbed + T.fights)) / trips).toFixed(0)} fights to 100 journeys`);
console.log(`dead of it: ${per(T.dead)} (${T.dead} in all), ${((100 * T.dead) / trips).toFixed(1)} to 100 journeys; by year ${JSON.stringify(year)}`);
console.log(`beside a road: ${((100 * T.beside) / (T.robbed + T.fights)).toFixed(0)}% of the fights. By the nearest place where strangers stop:`);
console.log('  ' + Object.entries(spot).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${per(n)}`).join(', ')); // prettier-ignore
console.log('what they did: ' + ['warned', 'asked to go along', 'paid to go along', 'will not take that road', 'swears it is safe', 'cart waits', 'road feared', 'guards refused', 'guards lent', 'nobody would go', 'watch set out', 'watch never came home'].map(k => `${k} ${per(kinds[k] ?? 0)}`).join(', ')); // prettier-ignore
for (const [k, l] of Object.entries(tried)) {
  const near = (from, to) => l.reduce((n, { e, fell }) => n + fell.filter(o => hyp(o.at, e.at) < 450 && o.day > e.day + from && o.day <= e.day + to).length, 0);
  if (l.length) console.log(`  ${{ beat: 'a watch that beat somebody', nothing: 'a watch that found nobody', badly: 'a watch that was beaten', none: 'nobody went' }[k]}: ${l.length} times; dead near there in the 40 days before ${near(-41, -1)}, in the 40 days after ${near(0, 40)}`); // prettier-ignore
}
