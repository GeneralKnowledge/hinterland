// How the land comes out over worlds 1 to 6, two years each, with nobody there: node hinterland/tools/balance.mjs [first] [last]
// carts sent, dead, people in the towns, wars, coin in the purses of places, time in trade, size of the save, and deeds.
import { run } from './alone.mjs';

const tot = { carts: 0, dead: 0, towns: 0, wars: 0, coin: 0, ms: 0, state: 0, lives: 0, needs: 0, deeds: 0 };
for (let s = +(process.argv[2] ?? 1); s <= +(process.argv[3] ?? 6); s++) {
  const { w, set, all, ms, state } = run(s, +(process.argv[4] ?? 2)),
    o = {
      carts: w.s.tally.carts,
      dead: w.s.dead,
      towns: Math.round(
        set.nodes.filter(n => n.kind === 'town').reduce((v, n) => v + w.s.nodes[n.id].folk, 0),
      ),
      wars: all.filter(e => e.kind === 'war').length,
      coin: Math.round(set.nodes.reduce((v, n) => v + (w.s.nodes[n.id].coin ?? 0), 0)),
      ms: Math.round(ms),
      state,
      lives: JSON.stringify(w.s.lives ?? {}).length,
      needs: JSON.stringify(w.s.needs ?? {}).length,
      deeds: all.length,
    };
  for (const k in tot) tot[k] += o[k];
  // a kind of deed to look at as well: how often, and what came of it
  const kind = process.argv[5],
    of = new Set(all.filter(e => e.kind === kind).map(e => e.id)),
    next = all.filter(e => [].concat(e.why ?? []).some(id => of.has(id))).map(e => e.kind);
  console.log(s, JSON.stringify(o), kind ? `${kind} ${of.size}, then: ${next.join(', ')}` : '');
}
console.log('all', JSON.stringify(tot));
