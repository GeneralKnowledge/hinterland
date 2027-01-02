// Read the meetings on the road that nobody has written (base/waymade.js): node hinterland/tools/waymade.mjs [how many] [seed] [days]
// As the traveller has them, before a town where things have happened, with every answer that is open to them; and how many kinds there were, and what never came.
const { game, bad } = await import('../tests/somebody.mjs'),
  { PARTS, WORDS } = await import('base/waymade.js'),
  { told } = await import('hinterland/js/told.js'),
  [, , many = 30, seed = 1, days = 60, only] = process.argv,
  g = game(+seed, +days),
  T = g.roads.trade,
  H = T.happens,
  name = id => T.node[id]?.name ?? T.set.sides[id]?.name ?? 'somewhere',
  count = {},
  towns = T.set.nodes.filter(n => H.people(n.id).length > 2),
  tally = k => (count[k] = (count[k] ?? 0) + 1);
let faults = 0;
const out = s => {
  for (const l of [].concat(s)) {
    if (typeof l !== 'string' || bad(l)) (faults++, console.log('FAULT', l));
    else console.log(`    ${l}`);
  }
};
for (let i = 0; i < +many; i++) {
  const n = towns[i % towns.length];
  Object.assign(g.st, { x: n.x + 300, z: n.z });
  Object.assign(g.st.bag, { coin: 30, food: 9 });
  H.mine.live = [];
  const h = H.yours(n, 'made');
  if (!h) {
    tally('nobody');
    continue;
  }
  h.at = { x: n.x, z: n.z };
  const w = () => g.e.words(h);
  [h.role, h.want, `${h.role} ${h.want}`, h.hides ?? 'nothing hidden', h.f.kind].forEach(tally);
  console.log(
    `\n${h.role} ${h.want} ${h.hides ?? ''} (${h.f.kind})\n  ${WORDS.calls(w())}  [${WORDS.hail(w())}]`,
  );
  out(WORDS.met(w()));
  const l = H.ways(h).filter(k => k !== 'ask');
  if (H.ways(h).includes('ask')) {
    H.choose(h, 'ask');
    console.log(`  > ${WORDS.ways.ask.do(w())}`);
    out(WORDS.ways.ask.says(w()));
  }
  const ways = H.ways(h);
  for (const k of ways) {
    console.log(`  > ${WORDS.ways[k].do(w())}   (${WORDS.ways[k].tell(w())})`);
    out(WORDS.ways[k].says(w()));
  }
  out(WORDS.asks(w()).map(s => `(a villager) ${s}`));
  const k = ways[i % ways.length];
  H.choose(h, k);
  if (h.left === 'carries') {
    out(WORDS.note(w()));
    out(WORDS.there(w()));
    H.own = true;
    (i % 3 ? H.constructor && PARTS.MADE.there : () => {})(H, h, H.whose(h));
    H.own = false;
  }
  const e = T.ledger.get(h.e);
  if (e.kind === 'on the road') console.log(`  = ${told(e, name, '')}`);
  if (i % 12 === 11) T.advance((g.day += 2));
}
console.log(count, `${faults} faults`);
