// What sort of world each one has become: read before choosing worlds to begin in (js/worlds.js). Only tells what longrun.mjs has written down.
//   node hinterland/tools/portraits.mjs <folder of longrun.mjs> [worlds: 101,104] [year: up to the end of which year]
// With no worlds: one line for each, how it stands at the end, and in what it is unlike the others. With worlds: how each stood every year, and everything in it that is rare.
import fs from 'node:fs';
import path from 'node:path';
const [dir, which, until] = process.argv.slice(2),
  YEAR = 96,
  BEGAN = 300,
  year = day => Math.floor((day - BEGAN) / YEAR) + 1,
  // told whenever they happen, as often as it may be
  GREAT = 'war,laid siege,stormed the city,siege given up,opened to them,is the law now,settled by two,school rising,it was a man,made a claw,rose against them,torn down,opened a house,joined the horde,it was settled,peace,taken,crowned,overthrown,slain,regent,riot,put down,left empty,settled,came among them,came to court,bad harvest,had a crown made,became a town,went over,sacked,burnt,fell upon,was made one,toppled,put to death,killed the beast,figure,decreed,became a hamlet,a prophet came'.split(','), // prettier-ignore
  files = fs.readdirSync(dir).filter(f => /^\d+\.jsonl$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)), // prettier-ignore
  W = files.map(f => {
    const w = { seed: +f.split('.')[0], d: [], s: [], t: [] };
    for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
      if (!/^\{"k":"[dst]"/.test(l)) continue;
      const o = JSON.parse(l);
      if (until && (o.day ?? o.e.day) > BEGAN + until * YEAR + 1) continue;
      if (o.k !== 'd' || o.at === 'land') w[o.k].push(o);
    }
    return w;
  }),
  worlds = W.filter(w => w.s.length),
  inHowMany = new Map();
for (const w of worlds) {
  w.n = new Map();
  for (const { e } of w.d) w.n.set(e.kind, (w.n.get(e.kind) ?? 0) + 1);
  for (const k of w.n.keys()) inHowMany.set(k, (inHowMany.get(k) ?? 0) + 1);
}
const mid = f => { const l = worlds.map(f).sort((a, b) => a - b); return l[l.length >> 1]; }, // prettier-ignore
  village = (s, n) => s.village.alive[`the people of ${n}`] ?? 0,
  sum = (s, f) => Object.entries(s.nodes).reduce((n, [k, o]) => n + f(o, k), 0),
  stand = s => ({
    folk: sum(s, o => o[0]),
    Meridian: s.nodes.meridian[0],
    Hartholm: s.nodes.hartholm[0],
    Saltwick: s.nodes.saltwick?.[0] ?? 0,
    Birchholt: village(s, 'Birchholt'),
    Ashcote: village(s, 'Ashcote'),
    'towns of Meridian': sum(s, (o, k) => +(!k.includes('farm') && o[3] === 'throne')),
    'of Hartholm': sum(s, (o, k) => +(!k.includes('farm') && o[3] === 'free')),
    empty: sum(s, o => +(o[0] < 1)),
    hungry: sum(s, o => +(o[1] > 0.3)),
    robbers: s.n.robbers,
    bands: s.n.bands,
    war: s.war === null ? '' : 'war',
  }),
  rulers = s => Object.entries(s.sides).map(([k, o]) => `${k}: ${o[3]} ${o[4]}, ${o[0]} men, chest ${Math.round(o[2])}`).join('; '); // prettier-ignore
if (!which || which === 'all') {
  for (const w of worlds) {
    const s = w.s.at(-1),
      odd = [...w.n].map(([k, n]) => [k, n, mid(q => q.n.get(k) ?? 0), inHowMany.get(k)]).filter(([k, n, m, i]) => (i <= Math.max(1, worlds.length * 0.2)) || (GREAT.includes(k) && n !== m) || (n > 8 && n > 2.5 * (m + 1))).sort((a, b) => a[3] - b[3]); // prettier-ignore
    console.log(`\n== ${w.seed}, ${((s.day - BEGAN) / YEAR).toFixed(1)} years. ${Object.entries(stand(s)).map(x => x.join(' ')).join(', ')}. ${w.t.length} died in the villages`); // prettier-ignore
    console.log('   ' + rulers(s));
    console.log('   ' + odd.map(([k, n, m]) => `${k} ${n} (${m})`).join(', '));
  }
} else
  for (const w of worlds.filter(w => which.split(',').includes('' + w.seed))) {
    console.log(`\n== ${w.seed}`);
    for (let y = 0; y <= year(w.s.at(-1).day - 9); y++) {
      const s = w.s.findLast(s => s.day <= BEGAN + y * YEAR + 1) ?? w.s[0];
      console.log(`   after ${y}: ${Object.entries(stand(s)).map(x => x.join(' ')).join(', ')} | ${rulers(s)}`); // prettier-ignore
    }
    for (const { e, says } of w.d)
      if (GREAT.includes(e.kind) || inHowMany.get(e.kind) <= Math.max(1, worlds.length * 0.2)) console.log(`${e.id} y${year(e.day)} d${Math.round(e.day)} [${e.kind}] ${says}`); // prettier-ignore
  }
