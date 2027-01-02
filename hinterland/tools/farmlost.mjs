// How often a farm that somebody would be given to play is lost, and to what: node hinterland/tools/farmlost.mjs [first world] [last world] [days]
// In every world the farm js/life/farmer.js would choose. Nothing is done there by whoever is played.
import '../tests/hooks.mjs';
const tag = () => ({
  style: {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  replaceChildren() {},
});
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
const { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { residents } = await import('hinterland/js/residents.js'),
  { Farmer } = await import('hinterland/js/life/farmer.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  [from = 1, to = 10, days = 96] = process.argv.slice(2).map(Number),
  BEGIN = 260;
for (let seed = from; seed <= to; seed++) {
  const t = new Trade(net(), new Ledger({}), seed, null, 200),
    f = new Farms(sites, () => t);
  const g = { st: { bag: {} }, cities: [] };
  residents(g, t);
  t.advance(BEGIN);
  f.begin(seed, BEGIN);
  g.farms = { life: f };
  const score = Farmer.score()(t),
    q = Farmer.finds(t, f);
  if (!q) {
    console.log(`world ${seed}: no farm`);
    continue;
  }
  f.becomes(q.o, q.h);
  const { who } = q.h.mine;
  // who sends them away, if somebody does
  let by = '';
  const goes = f.goes.bind(f),
    killed = f.killed.bind(f),
    clears = f.clears.bind(f);
  f.goes = (id, why) => (
    id === who && (by = `goes ${why} ${new Error().stack.split('\n').slice(2, 7).join(' ')}`),
    goes(id, why)
  );
  f.killed = (o, id, how) => (
    id === who && (by = `killed ${how} ${new Error().stack.split('\n').slice(2, 7).join(' ')}`),
    killed(o, id, how)
  );
  f.clears = node => (node === q.o.id && (by = 'everybody went'), clears(node));
  let d = BEGIN;
  f.advance(BEGIN + 1); // so that trade knows somebody plays there
  while (++d <= BEGIN + days) {
    t.advance(d);
    f.advance(d);
    if (!f.s.at[q.o.id].homes.some(h => h.mine?.who === who)) break;
  }
  const why = t.ledger
    .deeds({ to: q.o.id, since: d - 3 }, 9)
    .map(e => `${e.kind} by ${e.by} ${e.march?.what ?? e.why ?? ''}`);
  const N = t.s.nodes[q.o.id];
  console.log(
    `world ${seed}: ${N.warned ? `warned on day ${N.warned - BEGIN}, ` : ''}score ${score.toFixed(2)}, war ${!!t.s.war}, ${d > BEGIN + days ? 'kept' : `LOST after ${d - BEGIN} days: ${why.join('; ') || 'nothing written'} (${by})`}`,
  );
}
