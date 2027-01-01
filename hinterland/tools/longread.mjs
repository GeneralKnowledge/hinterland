// What came of the worlds of longrun.mjs: node hinterland/tools/longread.mjs <folder> [worlds: 1,2] [part, part ...]
// parts: faults speed size counts towns villages streets trades wars rates words repeats causes
import fs from 'node:fs';
import path from 'node:path';
const [dir, which, ...parts] = process.argv.slice(2),
  files = fs.readdirSync(dir).filter(f => /^\d+\.jsonl$/.test(f) && (!which || which === 'all' || which.split(',').includes(f.split('.')[0]))).sort((a, b) => parseInt(a) - parseInt(b)), // prettier-ignore
  want = p => !parts.length || parts.includes(p),
  W = files
    .map(f => {
      const l = fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).map(x => JSON.parse(x)); // prettier-ignore
      return { seed: +f.split('.')[0], d: l.filter(o => o.k === 'd'), s: l.filter(o => o.k === 's'), x: l.filter(o => o.k === 'x') }; // prettier-ignore
    })
    .filter(w => w.s.length),
  START = 300,
  year = d => Math.floor((d - START) / 96),
  med = l => l.toSorted((a, b) => a - b)[l.length >> 1],
  years = Math.max(...W.map(w => Math.round((w.s.at(-1).day - START) / 96))),
  Y = Array.from({ length: years }, (_, i) => i),
  at = (w, y) => w.s.findLast(s => s.day <= START + (y + 1) * 96 + 0.5) ?? w.s.at(-1),
  head = t => console.log(`\n== ${t}`),
  row = (t, l) => console.log(t.padEnd(26) + l.map(x => String(x ?? '').padStart(8)).join(''));
console.log(`${W.length} worlds, ${W.reduce((n, w) => n + (w.s.at(-1).day - START) / 96, 0).toFixed(1)} years together`); // prettier-ignore
if (want('faults')) {
  head('what threw');
  const m = new Map();
  for (const w of W)
    for (const x of w.x) {
      const k = (x.where + ': ' + x.stack.replace(/http:\/\/localhost:\d+\//g, '')).slice(0, 700),
        o = m.get(k) ?? m.set(k, { n: 0, worlds: new Map() }).get(k);
      o.n = Math.max(o.n, x.n);
      if (!o.worlds.has(w.seed)) o.worlds.set(w.seed, Math.round(x.day));
    }
  for (const [k, o] of m) console.log(`${o.worlds.size} worlds (${[...o.worlds].map(([s, d]) => `${s} day ${d}`).slice(0, 6)}), up to ${o.n}x: ${k}`); // prettier-ignore
}
const mid = (t, f) => row(t, Y.map(y => { const l = W.map(w => f(at(w, y), w, y)).filter(Number.isFinite); return l.length ? Math.round(med(l) * 10) / 10 : ''; })); // prettier-ignore
if (want('speed')) {
  head('speed at the end of each year, the middle world');
  mid('ms a day', s => s.ms);
  mid('longest hour', s => s.most);
  mid('memory MB', s => s.heap);
  console.log('longest hour of all: ' + Math.max(...W.flatMap(w => w.s.map(s => s.most))));
}
if (want('size')) {
  head('save, thousand characters, the middle world');
  const last = (w, y) => w.s.findLast(s => s.size && s.day <= START + (y + 1) * 96 + 0.5)?.size ?? {};
  for (const k of Object.keys(last(W[0], years - 1))) mid(k, (_, w, y) => last(w, y)[k] / 1000);
  const all = (w, y) => Object.values(last(w, y)).reduce((a, b) => a + b, 0) / 1000;
  mid('together', (_, w, y) => all(w, y));
  row('the largest', Y.map(y => Math.round(Math.max(...W.map(w => all(w, y))))));
}
if (want('counts')) {
  head('how many there are of what, the middle world');
  for (const k of Object.keys(W[0].s[0].n)) mid(k, s => s.n[k]);
  for (const k of ['ties', 'knows', 'events', 'things', 'houses', 'born']) mid('village ' + k, s => s.village[k]); // prettier-ignore
  mid('coin', s => s.coin);
  row('coin, most drift', [Math.max(...W.map(w => Math.abs(w.s.at(-1).coin - w.s[0].coin))).toFixed(2)]);
  mid('carts set out that year', (s, w, y) => s.tally.carts - (y ? at(w, y - 1).tally.carts : 0));
  mid('lost that year', (s, w, y) => s.tally.lost - (y ? at(w, y - 1).tally.lost : 0));
  for (const c of ['meridian', 'hartholm']) for (const i of [0, 1]) mid(`${c} ${['folk', 'hunger'][i]}`, s => s.nodes[c][i]); // prettier-ignore
  for (const [k, i] of Object.entries({ food: 4, wood: 5, iron: 6, wares: 7 })) mid('all ' + k, s => Object.values(s.nodes).reduce((n, o) => n + o[i], 0)); // prettier-ignore
  const coins = s => Object.entries(s.nodes).sort((a, b) => b[1][2] - a[1][2]);
  mid('coin in both cities', s => s.nodes.meridian[2] + s.nodes.hartholm[2]);
  mid('coin in all towns, farms', s => coins(s).reduce((n, [k, o]) => n + (/^(meridian|hartholm)$/.test(k) ? 0 : o[2]), 0)); // prettier-ignore
}
if (want('towns')) {
  head('people in each place, the middle world, and in how many worlds it is empty at the end');
  for (const k of Object.keys(W[0].s[0].nodes)) {
    const g = y => W.map(w => at(w, y)?.nodes[k]?.[0]).filter(Number.isFinite);
    row(k, [med(W.map(w => w.s[0].nodes[k]?.[0] ?? 0)), '|', ...Y.map(y => med(g(y))), '|', Math.min(...g(years - 1)), Math.max(...g(years - 1)), W.filter(w => !w.s.at(-1).nodes[k]?.[0]).length + ' empty']); // prettier-ignore
  }
  mid('farms empty', s => Object.entries(s.nodes).filter(([k, o]) => /farm/.test(k) && !o[0]).length);
  mid('towns empty', s => Object.entries(s.nodes).filter(([k, o]) => !/farm|meridian|hartholm/.test(k) && !o[0]).length); // prettier-ignore
  mid('people in all', s => Object.values(s.nodes).reduce((n, o) => n + o[0], 0));
}
if (want('villages')) {
  head('the two villages');
  for (const v of ['the people of Birchholt', 'the people of Ashcote']) {
    mid(v.slice(14), s => s.village.alive[v]);
    console.log('   at the end, world by world: ' + W.map(w => w.s.at(-1).village.alive[v]).join(' '));
  }
  mid('posts with nobody', s => s.village.posts.filter(p => !p[1]).length);
  for (const k of ['born', 'died', 'wed', 'killed', 'left', 'wentoff', 'arrived', 'takenin', 'bound', 'tookover', 'learnt', 'trade']) // prettier-ignore
    mid(k, (_, w, y) => w.d.filter(o => o.at === 'village' && o.e.kind === k && Math.floor((o.e.day - 156) / 96) === y).length); // prettier-ignore
}
if (want('streets')) {
  head('the two streets');
  for (const c of ['meridian', 'hartholm']) {
    for (const k of ['people', 'debts', 'log', 'coin', 'chest', 'gutter']) mid(c + ' ' + k, s => s.streets[c][k]); // prettier-ignore
    const T = [...new Set(W.flatMap(w => w.s.flatMap(s => Object.keys(s.streets[c].by))))];
    for (const t of T) row(`  ${t}`, [med(W.map(w => w.s[0].streets[c].by[t] ?? 0)), '|', ...Y.map(y => med(W.map(w => at(w, y).streets[c].by[t] ?? 0))), '|', W.filter(w => !w.s.at(-1).streets[c].by[t]).length + ' without']); // prettier-ignore
  }
}
if (want('wars')) {
  head('wars, rulers, towns that change hands');
  for (const w of W) {
    const n = (k, a = 'land') => w.d.filter(o => o.at === a && o.e.kind === k).length,
      flips = {};
    for (const o of w.d) if (o.at === 'land' && ['went over', 'taken'].includes(o.e.kind)) flips[o.e.to] = (flips[o.e.to] ?? 0) + 1; // prettier-ignore
    const held = ['throne', 'free'].map(s => Object.entries(w.s.at(-1).nodes).filter(([k, o]) => !/farm/.test(k) && o[3] === s).length); // prettier-ignore
    console.log(`world ${w.seed}: at war ${Math.round((100 * w.s.filter(s => s.war != null).length) / w.s.length)}% of the time, wars ${n('war')}, peace ${n('peace')}, crowned ${n('crowned')} (overthrown ${n('overthrown')}, slain ${n('slain')}), sacked ${n('sacked')}; held at the end ${held.join(' to ')}; changed hands: ${Object.entries(flips).map(([k, v]) => `${k} ${v}`).join(', ')}`); // prettier-ignore
  }
}
if (want('rates')) {
  head('kinds of deed each year, all worlds together: those that come or go');
  const m = {};
  for (const w of W)
    for (const o of w.d) {
      const k = o.at.replace(/^(meridian|hartholm)/, 'city') + ' ' + o.e.kind,
        y = o.at === 'village' ? Math.floor((o.e.day - 156) / 96) : / stories/.test(o.at) ? -9 : year(o.e.day);
      if (y >= 0 && y < years) (m[k] ??= Y.map(() => 0))[y]++;
    }
  for (const [k, l] of Object.entries(m).sort((a, b) => b[1].reduce((x, y) => x + y) - a[1].reduce((x, y) => x + y))) // prettier-ignore
    if (process.env.ALL || (l[0] + l.at(-1) > W.length && (l.at(-1) > 2.5 * l[0] || l[0] > 2.5 * l.at(-1)))) row(k.slice(0, 32).padEnd(33), l); // prettier-ignore
}
if (want('words')) {
  head('words that came out wrong');
  const bad = {};
  for (const w of W)
    for (const o of w.d)
      if (/^(land|village)$/.test(o.at)) {
        const s = o.says ?? '',
          why = !o.says ? 'no words' : /undefined|NaN|\bnull\b|THREW|\[object/.test(s) ? 'broken' : /\b(\w+) \1\b/i.test(s) ? 'twice' : /\b[a-z]+:[\d,-]+|\b[gwp]\d{2,}\b/.test(s) ? 'an id' : null; // prettier-ignore
        if (why) (bad[`${why}, ${o.at} ${o.e.kind}`] ??= []).push(`${w.seed}/${Math.round(o.e.day)} ${s}`);
      }
  for (const [k, l] of Object.entries(bad).sort((a, b) => b[1].length - a[1].length)) console.log(`${l.length} ${k}: ${l.slice(0, 2).join(' || ').slice(0, 300)}`); // prettier-ignore
}
if (want('repeats')) {
  head('the same sentence word for word in one world');
  const m = [];
  for (const w of W) {
    const c = new Map();
    for (const o of w.d) if (/^(land|village)$/.test(o.at) && o.says) c.set(o.says, (c.get(o.says) ?? 0) + 1);
    for (const [k, n] of c) if (n > 7) m.push([n, w.seed, k]);
  }
  for (const [n, s, k] of m.sort((a, b) => b[0] - a[0]).slice(0, 40)) console.log(`${n}x world ${s}: ${k}`);
}
if (want('causes')) {
  head('how far one deed leads to another');
  for (const w of W) {
    const l = w.d.filter(o => o.at === 'land'),
      by = new Map(l.map(o => [o.e.id, o])),
      far = new Map(),
      n = o => {
        if (far.has(o.e.id)) return far.get(o.e.id);
        far.set(o.e.id, [o]);
        let best = [];
        for (const i of [].concat(o.e.why ?? [])) {
          const c = by.get(i);
          if (c && c.e.id < o.e.id) { const q = n(c); if (q.length > best.length) best = q; } // prettier-ignore
        }
        const r = [...best, o];
        far.set(o.e.id, r);
        return r;
      };
    let best = [];
    for (const o of l) { const q = n(o); if (q.length > best.length) best = q; } // prettier-ignore
    console.log(`world ${w.seed}: ${l.length} deeds of the land, ${Math.round((100 * l.filter(o => o.e.why?.length).length) / l.length)}% with a cause, longest chain ${best.length}${parts.includes('causes') ? '\n' + best.map(o => `     day ${Math.round(o.e.day)} ${o.says}`).join('\n') : ''}`); // prettier-ignore
  }
}
