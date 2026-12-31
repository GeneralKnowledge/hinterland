// A good nobody has heard of, from its entry alone, and where it turns up: node hinterland/tools/anything.mjs '{"many":"bananas","coin":2,"use":0.03}'
// It is added through base/everyday.js add() and nothing else, a few worlds go by (base/trade.js, as tools/alone.mjs runs them), and this prints who
// asked for it which way, what happened to it, what that led to, and ten of the asks and chains in words.
import './alone.mjs'; // which also lets node find base/
const { add } = await import('base/everyday.js'),
  { DIRS } = await import('base/needs.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger, whys } = await import('base/ledger.js'),
  { net } = await import('../js/roads.js'),
  { says } = await import('../js/turns.js'),
  { told } = await import('../js/told.js'),
  // what happens to goods, and to asks about them, for the same counted of all the other goods
  befalls = ['helped themselves', 'gave away', 'went off', 'got at', 'bought up', 'blamed for it', 'owned to it', 'fetched elsewhere', 'ask over']; // prettier-ignore

// entry: as everyday.js wants it, with `name` (or else its `many`) for what it is called. Gives what was found in all the worlds together:
//   asks { dir: [ask as it was raised] }, words [{ a, text }], deeds { kind: n }, led [{ from, to }] (a deed about it, and one that names it),
//   both: days on which one place asked to be rid of some and another asked for some, at once; others: the same counts of the other goods;
//   any: { dir: the first ask of another good that turned that way }
export function look(entry, { seeds = [1, 2, 3], days = 144 } = {}) {
  const { name: k = entry.many, ...o } = entry;
  add(k, o);
  const out = {
    k,
    asks: Object.fromEntries(DIRS.map(d => [d, []])),
    words: [],
    deeds: {},
    led: [],
    both: 0,
    others: {},
    any: {},
  };
  for (const seed of seeds) {
    const ledger = new Ledger(),
      mine = new Map(),
      w = new Trade(net(), ledger, seed),
      name = id => w.node[id]?.name ?? w.set.sides?.[id]?.name ?? id,
      asked = new Set();
    ledger.hears('anything', e => {
      if (e.what === k) mine.set(e.id, e);
      if (e.what && e.what !== k && befalls.includes(e.kind))
        out.others[e.kind] = (out.others[e.kind] ?? 0) + 1;
      for (const id of whys(e)) if (mine.has(id)) out.led.push({ from: mine.get(id), to: e, name });
    });
    for (let d = 1; d <= days; d++) {
      w.advance(d);
      for (const a of w.needs.s.asks)
        if (a.kind === 'want' && a.good !== k && a.day > d - 1 && !asked.has(a.id) && asked.add(a.id)) {
          out.others[`ask ${a.dir ?? 'lack'}`] = (out.others[`ask ${a.dir ?? 'lack'}`] ?? 0) + 1;
          out.any[a.dir ?? 'lack'] ??= { ...a };
        }
      const open = w.needs.s.asks.filter(a => a.good === k && !a.over);
      for (const a of open)
        if (!asked.has(a.id)) {
          asked.add(a.id);
          out.asks[a.dir ?? 'lack'].push({ ...a });
          out.words.push({ a: { ...a }, text: says(a, { name, book: ledger, day: w.day }), name });
        }
      const lack = open.filter(a => !a.dir),
        spare = open.filter(a => a.dir === 'spare');
      if (lack.some(a => spare.some(b => b.node !== a.node))) out.both++;
    }
    for (const e of mine.values()) out.deeds[e.kind] = (out.deeds[e.kind] ?? 0) + 1;
  }
  return out;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const entry = JSON.parse(process.argv[2] ?? '{"many":"bananas","coin":2,"use":0.03}'),
    R = look(entry),
    say = (e, name) => told(e, name, `day ${e.day}`);
  console.log(`# ${R.k}`);
  console.log(
    'asks:',
    Object.entries(R.asks)
      .map(([d, l]) => `${d} ${l.length}`)
      .join(', '),
  );
  console.log(
    'deeds:',
    Object.entries(R.deeds)
      .map(([d, n]) => `${d} ${n}`)
      .join(', '),
  );
  console.log(
    'the same, of all other goods:',
    Object.entries(R.others)
      .map(([d, n]) => `${d} ${n}`)
      .join(', '),
  );
  console.log(`days on which somebody had too many and somebody else none, in two places: ${R.both}`);
  console.log(`deeds about it that led to another: ${new Set(R.led.map(x => x.from.id)).size}`);
  console.log('\n## Ten asks');
  // two of every way first, then the rest, up to ten
  const two = DIRS.flatMap(d => R.words.filter(w => (w.a.dir ?? 'lack') === d).slice(0, 2)),
    by = [...two, ...R.words.filter(w => !two.includes(w))].slice(0, 10);
  for (const { a, text, name } of by) console.log(`- ${a.name} of ${name(a.node)} (${a.dir ?? 'lack'}, day ${Math.floor(a.day)}): ${text.join(' ')}`); // prettier-ignore
  console.log('\n## Ten chains');
  for (const x of R.led.slice(0, 10)) console.log(`- ${say(x.from, x.name)} > ${say(x.to, x.name)}`);
}
