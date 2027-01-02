// What becomes of the gangs of the two great cities (js/crews.js) over the years, with the whole land round them and nothing drawn.
//   node hinterland/tools/crews.mjs [years=6] [seeds=1,2] [tells=0]
const { land } = await import('../tests/crews.mjs'),
  { told, because } = await import('hinterland/js/told.js'),
  [years = 6, seeds = '1,2', tells = 0] = process.argv.slice(2);
for (const seed of seeds.split(',').map(Number)) {
  const w = land(seed),
    { trade, folk, deeds } = w,
    coin = trade.purses.all,
    name = id => trade.node[id]?.name ?? trade.s.names?.[id] ?? id;
  console.log(`\nseed ${seed}`);
  for (let y = 1; y <= years; y++) {
    let ms = 0;
    const n = {};
    for (let d = 0; d < 96; d++) {
      const t = performance.now();
      w.day();
      ms += performance.now() - t;
      for (const T of Object.values(folk)) n[T.name] = (n[T.name] ?? 0) + trade.s.nodes[T.name].hunger / 96;
    }
    console.log(`year ${y}, ${ms.toFixed(0)} ms, coin ${(trade.purses.all - coin).toFixed(2)}`);
    for (const T of Object.values(folk)) console.log(`  ${T.name}, hunger ${n[T.name].toFixed(2)}, ${T.houses.of.size} people: ${T.crews.list.map(c => `${c.name} (${c.men.length}, ${c.coin.toFixed(0)} coin, ${c.grain} grain, liked ${c.dear.toFixed(2)}, feared ${c.fear.toFixed(2)}, heat ${c.heat.toFixed(1)})`).join('; ') || 'nobody'}`); // prettier-ignore
  }
  const k = {};
  for (const e of deeds) k[e.kind] = (k[e.kind] ?? 0) + 1;
  console.log(k);
  for (const e of deeds.slice(0, +tells)) console.log(`  ${e.day}`, told(e, name), because(e, name, trade.ledger) ?? ''); // prettier-ignore
}
