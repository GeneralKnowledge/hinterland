// How far one deed leads to another: node hinterland/tools/causes.mjs [worlds, as 1,2,3] [days]
// The worlds of alone.mjs, with nobody in them: only base/trade.js and what hangs on it, every deed heard as it is written, so that
// what the ledger lets go later is still counted. A deed's cause is its `why`, a list of deed ids. A chain follows the causes back.
// Which system wrote a deed is the file that called the note, read off the stack at that moment: honest, and only paid here.
import { run } from './alone.mjs';
const { told } = await import('../js/told.js'),
  { whys } = await import('base/ledger.js');

// the file a deed was written from: the first frame past the ledger, trade.note and this tool
const ROUTE = /ledger\.js|tools\/(causes|alone)\.mjs|node:/;
function writer() {
  for (const l of new Error().stack.split('\n').slice(1)) {
    if (ROUTE.test(l) || /at Trade\.note /.test(l)) continue;
    return l.match(/([\w-]+\.m?js):\d+:\d+\)?$/)?.[1] ?? '?';
  }
  return '?';
}
export { whys };

// One world: every deed, the file that wrote it, and the causes that were not written before it.
export function world(seed, days = 192) {
  const by = new Map(),
    sys = new Map(),
    late = [];
  Error.stackTraceLimit = 16;
  const R = run(seed, days / 96, true, e => {
    sys.set(e.id, writer());
    for (const id of whys(e)) if (!(id < e.id && by.has(id))) late.push([e, id]);
    by.set(e.id, e);
  });
  Error.stackTraceLimit = 10;
  return { ...R, by, sys, late };
}

// Every chain of causes that ends in a deed nothing came of: [first cause, ..., last deed]. Few are long, so all are walked.
export function chains({ all, by }) {
  const named = new Set(all.flatMap(whys)),
    out = [];
  const up = (e, tail) => {
    const l = whys(e)
      .map(id => by.get(id))
      .filter(Boolean);
    if (!l.length) out.push([e, ...tail]);
    else for (const c of l) up(c, [e, ...tail]);
  };
  for (const e of all) if (!named.has(e.id) && whys(e).length) up(e, []);
  return out;
}

export function measure(R) {
  const L = chains(R),
    files = c => new Set(c.map(e => R.sys.get(e.id))).size,
    days = c => c.at(-1).day - c[0].day,
    most = f => L.reduce((m, c) => Math.max(m, f(c)), 0);
  return {
    deeds: R.all.length,
    caused: R.all.filter(e => whys(e).length).length,
    long: most(c => c.length),
    systems: most(files),
    days: most(days),
    late: R.late.length,
    chains: L.sort((a, b) => b.length - a.length || files(b) - files(a) || days(b) - days(a)),
    files,
  };
}

// a chain in words: told() where it knows the kind, else the kind and the day
export function say(R, c) {
  const { w, set } = R,
    name = id => w.node[id]?.name ?? set.sides[id]?.name ?? w.s.names?.[id] ?? id;
  return c.map(e => {
    let s;
    try {
      s = told(e, name, `day ${e.day}`);
    } catch {}
    return `  ${R.sys.get(e.id)}: ${s && !/undefined/.test(s) ? s : `${e.kind}, day ${e.day}`}`;
  });
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [, , worlds = '1,2,3', days = 192] = process.argv,
    sum = { deeds: 0, caused: 0, long: 0, systems: 0, days: 0, late: 0 },
    pc = (a, b) => ((100 * a) / b).toFixed(1) + '%',
    top = [];
  for (const seed of worlds.split(',').map(Number)) {
    const R = world(seed, +days),
      M = measure(R);
    // prettier-ignore
    console.log(
      `world ${seed}: ${M.deeds} deeds, ${M.caused} with a cause (${pc(M.caused, M.deeds)}), longest chain ${M.long}, most systems ${M.systems}, longest in days ${M.days}${M.late ? `, ${M.late} causes not written before` : ''}`,
    );
    for (const k of ['deeds', 'caused', 'late']) sum[k] += M[k];
    for (const k of ['long', 'systems', 'days']) sum[k] = Math.max(sum[k], M[k]);
    top.push(...M.chains.slice(0, 10).map(c => ({ seed, c, R, n: M.files(c) })));
  }
  // prettier-ignore
  console.log(
    `\nall: ${sum.deeds} deeds; ${sum.caused} with a cause (${pc(sum.caused, sum.deeds)}); longest chain ${sum.long}; most systems in one chain ${sum.systems}; longest chain in days ${sum.days}${sum.late ? `; ${sum.late} causes not written before` : ''}`,
  );
  console.log('\nThe ten longest chains:');
  top.sort((a, b) => b.c.length - a.c.length || b.n - a.n);
  for (const { seed, c, R } of top.slice(0, 10)) {
    const head = `world ${seed}, ${c.length} links, days ${c[0].day} to ${c.at(-1).day}`;
    console.log(`\n${head}: ${c.map(e => e.kind).join(' > ')}`);
    console.log(say(R, c).join('\n'));
  }
}
