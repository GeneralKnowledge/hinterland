// What becomes of the children of a city who have no door to go in by (js/astray.js), over the years and with nothing else of the game. The real thing is tools/longrun.mjs.
//   node hinterland/tools/astray.mjs [years=12] [seeds=1,2,3] [tells=0]
import '../tests/hooks.mjs';
await import('hinterland/js/lands.js');
const { city } = await import('../tests/astray.mjs'),
  { told } = await import('hinterland/js/told.js'),
  [years = 12, seeds = '1,2,3', tells = 0] = process.argv.slice(2),
  adds = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);
for (const seed of seeds.split(',').map(Number)) {
  const c = city(seed),
    { trade, T } = c,
    A = T.astray,
    H = T.houses,
    deeds = {},
    ends = {},
    lines = [];
  trade.ledger.hears('tool', e => {
    if (!('by' in e) || e.node !== 'meridian') return;
    adds(deeds, e.kind + (e.for ? ` ${e.for}` : ''));
    lines.push(told(e, id => trade.node[id]?.name ?? id));
  });
  const coin = trade.purses.all;
  let t = 0;
  console.log(`\nseed ${seed}`);
  for (let y = 1; y <= years; y++) {
    let out = 0, n = 0, bed = 0, ms = 0; // prettier-ignore
    for (let d = 0; d < 96; d++) {
      const t0 = performance.now();
      c.day(ends);
      ms += performance.now() - t0;
      out += A.all.length;
      bed += T.hold.homes[T.orphanage]?.f.filter(p => H.age(p) < 14).length ?? 0;
    }
    n = trade.s.cases?.meridian?.next ?? 0;
    console.log(`year ${y}: ${(out / 96).toFixed(1)} out there, ${(bed / 96).toFixed(1)} in the beds (${T.hold.homes[T.orphanage]?.f.length} live there), ${n - t} taken, ${A.s.grown.length} grown, hunger ${trade.s.nodes.meridian.hunger.toFixed(2)}, ${H.of.size} people, ${ms.toFixed(0)} ms, coin ${(trade.purses.all - coin).toFixed(4)}`); // prettier-ignore
    t = n;
  }
  console.log(deeds, ends);
  for (const s of lines.slice(0, +tells)) console.log(' ', s);
}
