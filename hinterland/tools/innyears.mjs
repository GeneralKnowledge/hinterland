import '../tests/hooks.mjs';
const { net } = await import('hinterland/js/roads.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js');
// an inn kept well, kept dear, kept badly, and as the rules keep it
for (const how of ['rules', 'well', 'dear', 'idle']) {
  const t = new Trade(net(), new Ledger({}), +(process.argv[2] ?? 1), null, 228);
  t.advance(288);
  const i = t.inns.list.sort((a, b) => Math.abs(a.w.seen - 1.2) - Math.abs(b.w.seen - 1.2))[0],
    S = i.w.store,
    c0 = S.coin;
  let brewed = 0,
    took = 0;
  if (how !== 'rules') {
    i.w.own = { dear: how === 'dear' ? 1.25 : 1, beer: 0.9, there: 287, folk: 0, share: 0.75, last: 30 };
    t.purses.gives(i.purse, S, 30 - S.coin);
    i.w.host.you = true;
  }
  let d = 289;
  for (; d < 288 + 96 && i.open; d++) {
    if (how === 'well' || how === 'dear') {
      i.w.own.there = d;
      if (S.grain >= 0.8 && S.casks + i.w.brew.length < 5) {
        S.grain -= 0.8;
        S.wood -= 0.2;
        i.w.brew.push(d + 3);
        brewed++;
      }
      i.w.kept = Math.min(1, i.w.kept + 0.03);
      S.wood = Math.max(S.wood, 1);
      if (S.coin > 60) {
        took += S.coin - 60;
        t.purses.put(i.purse, S.coin - 60);
        S.coin = 60;
        i.w.own.last = 60;
      }
    }
    t.advance(d);
  }
  console.log(
    how,
    'seen',
    i.w.seen,
    'coin',
    c0,
    '->',
    S.coin,
    'took out',
    took | 0,
    'brewed',
    brewed,
    'kept',
    i.w.kept,
    'lean',
    i.w.lean,
    'help',
    i.w.help,
    i.open ? 'open' : 'shut ' + (d - 288),
  );
}
