// Runs many worlds with nobody watching and says what peoples have come up in them, the oddest first, each with what made it so. Nothing is looked for:
// what counts is how seldom two of the things a people does are found together in all the others, and that both came of something that happened to them.
//   node hinterland/tools/peoples.mjs [worlds] [days] [how many to tell] [first seed]
//   node hinterland/tools/peoples.mjs one <seed> <band> [days]     one of them in full, with every deed that led to it
//   KEEP=file.json keeps what was found; with FROM=file.json it is read and only told again
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import '../tests/hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger, whys } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { says, rule, except, QUESTIONS } = await import('base/folkways.js'),
  { told } = await import('hinterland/js/told.js');

// What is kept of a band: all that can be seen or told of it.
const card = (t, b, seed) => {
    const F = b.folk,
      name = id => t.node[id]?.name ?? t.s.names?.[id] ?? id;
    return {
      seed, id: b.id, name: b.name, from: name(b.from), since: b.since, until: Math.floor(t.day), many: b.men.length, why: b.men.map(m => m.why), kept: F.kept.map(m => m.does), worn: F.kept.length ? F.worn : null,
      wear: F.wear, has: Object.keys(F.has), finds: F.finds, admire: F.admire, live: F.live, sign: b.ways.sign, wet: !!b.wet, ate: b.ways.ate ?? 0, gives: b.ways.gives ?? 0, cruel: b.ways.cruel ?? 0, old: b.old ?? null, night: b.ways.night, rite: b.ways.rite, own: b.ways.own ?? null, badge: F.badge?.what ?? null, rose: F.rose?.worn ?? null, first: b.first ? { n: b.first.n, dead: b.first.dead !== undefined } : null, known: (F.known?.n ?? 0) > 3 ? F.known.as : null, tie: name(F.tie?.at) ?? null, against: F.against ? name(F.against) : null, prophet: F.prophet?.of ?? null,
      says: Object.fromEntries(QUESTIONS.filter(q => F.says[q]).map(q => [q, { is: F.says[q].is, of: F.says[q].of, sure: F.says[q].sure, words: [says(q, F.says[q], b), except(q, F.says[q], b)].filter(Boolean).join(', '), but: !!F.says[q].but }])), forbids: F.forbids && rule(F.forbids),
    }; // prettier-ignore
  },
  run = (seed, days, set) => {
    const t = new Trade(set, new Ledger(), seed),
      out = [];
    t.bands.list; // they are there from the start
    const kinds = {};
    t.ledger.hears('count', e => (kinds[e.kind] = (kinds[e.kind] ?? 0) + 1));
    t.bands.onChange = (b, what) => what === 'end' && b.folk && (b.first || Object.keys(b.folk.says).length > 4) && out.push({ ...card(t, b, seed), ended: true }); // prettier-ignore
    t.advance(days);
    return { bands: [...out, ...t.bands.list.map(b => card(t, b, seed))], kinds };
  };

// ---------------------------------------------------------------- one of them, and how it came about
if (process.argv[2] === 'one') {
  const [seed, id, days = 288] = process.argv.slice(3),
    t = new Trade(net(), new Ledger(), +seed),
    all = new Map();
  t.ledger.hears('all', e => all.set(e.id, e));
  for (const e of t.ledger.s.deeds) all.set(e.id, e);
  t.bands.list;
  for (const e of t.ledger.s.deeds) all.set(e.id, e);
  t.advance(+days);
  const b = t.bands.of(id),
    name = i =>
      t.node[i]?.name ?? t.s.names?.[i] ?? t.set.sides[i]?.name ?? (i === id ? b?.name : 'somebody');
  console.log(b ? JSON.stringify(card(t, b, +seed), null, 1) : 'it is not there any more');
  const mine = [...all.values()].filter(e => e.by === id || e.to === id),
    seen = new Set(mine.map(e => e.id)),
    add = e => whys(e).forEach(i => all.has(i) && !seen.has(i) && (seen.add(i), add(all.get(i))));
  mine.forEach(add);
  for (const i of [...seen].sort((a, b) => a - b)) {
    const e = all.get(i);
    console.log(
      `${String(e.day).padStart(5)}  ${e.id}${whys(e).length ? ' <- ' + whys(e).join(', ') : ''}  ${told(e, name)}`,
    );
  }
  process.exit();
}
// ---------------------------------------------------------------- a share of the worlds, in a process of its own
if (process.argv[2] === 'share') {
  const [from, to, step, days] = process.argv.slice(3).map(Number),
    set = net();
  for (let s = from; s < to; s += step) {
    try {
      process.send(run(s, days, set));
    } catch (e) {
      process.send({ error: `${s}: ${e.stack.split('\n').slice(0, 4).join(' | ')}` });
    }
  }
  process.disconnect();
} else {
  const [worlds = 40, days = 288, many = 12, first = 1] = process.argv.slice(2).map(Number),
    { KEEP, FROM } = process.env,
    N = Math.min(cpus().length, 4),
    got = FROM ? JSON.parse(readFileSync(FROM, 'utf8')) : { bands: [], kinds: {} };
  if (!FROM)
    await Promise.all(
      Array.from({ length: N }, (_, k) => new Promise(done => {
        const c = fork(fileURLToPath(import.meta.url), ['share', first + k, first + worlds, N, days]);
        c.on('message', m => {
          if (m.error) return console.log('BROKE', m.error);
          got.bands.push(...m.bands);
          for (const k in m.kinds) got.kinds[k] = (got.kinds[k] ?? 0) + m.kinds[k];
        });
        c.on('exit', done);
      })),
    ); // prettier-ignore
  if (KEEP) writeFileSync(KEEP, JSON.stringify(got));
  tell(got, many, worlds);
}

// Everything about a people that one could tell apart, as short words.
function traits(b) {
  const l = Object.entries(b.says).filter(([, k]) => k.sure > 0.3).map(([q, k]) => `${q}:${k.is}`); // prettier-ignore
  l.push(`wear:${b.wear}`);
  if (b.kept.length) l.push(`worn:${b.worn}`, ...new Set(b.kept.map(d => `kept:${d}`)));
  for (const q in b.says) if (b.says[q].but) l.push(`but:${q}`);
  if (b.sign) l.push(`sign:${b.sign}`);
  if (b.ate) l.push('ate');
  if (b.gives > 2) l.push('gives');
  if (b.wet) l.push('wet');
  if (b.cruel) l.push('cruel');
  if (b.old) l.push('old');
  if (b.rite && b.own) l.push(`rite:${b.rite}`);
  if (b.badge) l.push(`badge:${b.badge}`);
  if (b.rose) l.push('rose');
  if (b.first) l.push(b.many === 1 ? 'alone' : b.many < 4 ? 'a few of one' : 'grown from one');
  if (b.known) l.push(`known:${b.known}`);
  if (b.prophet) l.push('prophet');
  if (b.against) l.push('against');
  if (b.tie) l.push('tie');
  const top = Object.entries(b.live).sort((x, y) => y[1] - x[1])[0];
  if (top[1] > 0.4) l.push(`lives:${top[0]}`);
  return l;
}
function tell({ bands, kinds }, many, worlds) {
  const n = bands.length,
    one = {},
    two = {},
    T = bands.map(traits);
  for (const l of T)
    l.forEach((a, i) => {
      one[a] = (one[a] ?? 0) + 1;
      for (const b of l.slice(i + 1)) two[a + '+' + b] = (two[a + '+' + b] ?? 0) + 1;
    });
  console.log(`${n} bands in ${worlds} worlds\n`);
  const by = {};
  for (const k in one) (by[k.split(':')[0]] ??= []).push([k.split(':')[1] ?? 'yes', one[k]]);
  for (const q in by) console.log(q.padEnd(10), by[q].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((100 * v) / n)}%`).join(', ')); // prettier-ignore
  const mean = {};
  for (const b of bands) for (const k in b.admire) (mean[k] ??= []).push(b.admire[k]);
  console.log('admire', Object.entries(mean).map(([k, l]) => `${k} ${(l.reduce((a, v) => a + v, 0) / l.length).toFixed(2)} ±${Math.sqrt(l.reduce((a, v) => a + v * v, 0) / l.length).toFixed(2)}`).join(', ')); // prettier-ignore
  const mine = Object.entries(kinds).filter(([k]) => /befell|made a custom|forbade|stranger|kept|beaten|ran from|rose against|held up|learned from|fell on|put to|made unfree|sent back|had to go|took somebody|took a toll|one of them now|wild|turned up/.test(k)); // prettier-ignore
  console.log(
    '\ndeeds:',
    mine
      .sort((a, b) => b[1] - a[1])
      .map(k => k.join(' '))
      .join(', '),
  );
  // how surprising it is: what it does taken two by two, against how often each is found by itself; the few that are oddest count, not how much there is of it
  const odd = bands.map((b, i) => {
    const l = T[i],
      p = [];
    l.forEach((x, j) => {
      for (const y of l.slice(j + 1)) p.push([-Math.log((two[x + '+' + y] + 0.5) / n) + 0.5 * Math.log((one[x] * one[y]) / n / (two[x + '+' + y] || 1)), x, y]);
    });
    p.sort((a, b) => b[0] - a[0]);
    const top = p.slice(0, 6);
    return { b, l, much: top.reduce((s, q) => s + q[0], 0) / (top.length || 1) + 0.12 * Math.min(l.length, 12), top };
  }); // prettier-ignore
  for (const o of odd
    .filter(o => o.l.length > 7)
    .sort((x, y) => y.much - x.much)
    .slice(0, many)) {
    const { b } = o;
    console.log(`\n### ${b.name}, seed ${b.seed} ${b.id}, ${b.many} people${b.kept.length ? ` and ${b.kept.length} they keep (${[...new Set(b.kept)].join('; ')}), who wear ${b.worn}` : ''}, out of ${b.from}, ${b.until - b.since} days${b.ended ? ', gone now' : ''}. ${o.much.toFixed(2)}`); // prettier-ignore
    console.log(`    they go about ${b.wear}${b.has.length ? `, have ${b.has}` : ''}; ${[...new Set(b.why)]}; ${b.sign ?? ''}; admire ${Object.entries(b.admire).filter(([, v]) => Math.abs(v) > 0.25).map(([k, v]) => k + ' ' + v.toFixed(1)).join(', ')}`); // prettier-ignore
    for (const q in b.says) console.log(`    ${b.says[q].words}`);
    if (b.forbids) console.log(`    ${b.forbids}`);
    console.log(`    ${[b.rite && b.own && `night ${b.night}, ${b.rite}, for ${b.own}`, b.badge && `all wear ${b.badge}`, b.rose && `rose against those who kept them in ${b.rose}`, b.known && `known in a village for it: ${b.known}`, b.prophet && `a prophet, of ${b.prophet}`, b.against && `fell out with ${b.against}`, b.tie && `married into ${b.tie}`].filter(Boolean).join('; ')}`); // prettier-ignore
    console.log(
      `    seldom together: ${o.top
        .slice(0, 3)
        .map(q => q[1] + ' + ' + q[2])
        .join(' | ')}`,
    );
  }
}
