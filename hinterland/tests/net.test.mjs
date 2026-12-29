// Ways above and below each other (base/net.js): a street under a bridge, a stair up to it, and somebody who has to get from the one to the other.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Net } = await import('base/net.js');

const street = { pts: [[-40, 0], [40, 0]], half: 3 },
  bridge = { pts: [[0, -30, 0], [0, -12, 3], [0, 12, 3], [0, 30, 0]], half: 2 },
  round = { pts: [[0, -30], [-39, -30], [-40, 0]], half: 2 },
  stair = { pts: [[14, 0, 0], [14, 9, 3], [0, 9, 3]], half: 0.8, slow: 1.6 }; // prettier-ignore
const long = l => l.reduce((v, q, i) => v + (i ? Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0),
  top = l => Math.max(...l.map(q => q[2] ?? 0));

test('a street under a bridge does not meet it', () => {
  const n = new Net([street, bridge, round]);
  const l = n.way([10, 0], [0, 0, 3]);
  assert.ok(long(l) > 90, 'all the way round');
  assert.ok(l.length > 5 && (l.at(-1)[2] ?? 0) > 2, 'and it ends up there');
  const under = n.way([-20, 0], [20, 0]);
  assert.equal(top(under), 0);
  assert.ok(long(under) < 45);
});
test('a stair joins them, up and down', () => {
  const n = new Net([street, bridge, round, stair]),
    up = n.way([10, 0], [0, 0, 3]),
    down = n.way([0, 0, 3], [10, 0]);
  assert.ok(long(up) < 45, `${long(up)}`);
  assert.deepEqual(up.toReversed(), down);
  for (const [i, q] of up.entries())
    if (i) assert.ok(Math.abs((q[2] ?? 0) - (up[i - 1][2] ?? 0)) <= 1.6, 'no leaps'); // prettier-ignore
});
test('somebody on the bridge is on the bridge, and somebody below it below', () => {
  const n = new Net([street, bridge, round, stair]);
  assert.ok(n.knots[n.near(0, 0.5, 3)].h > 2.5);
  assert.ok(n.knots[n.near(0, 0.5, 0)].h < 0.1);
});
test('whoever goes into a city on foot goes through a gate and by its streets, and out the same way', async () => {
  const { net } = await import('hinterland/js/roads.js'),
    { CITIES } = await import('hinterland/js/lands.js'),
    { cities } = await import('hinterland/js/cities.js'),
    { lead } = await import('hinterland/js/lead.js'),
    { Trade } = await import('base/trade.js'),
    { Ledger } = await import('base/ledger.js'),
    t = new Trade(net(), new Ledger({}), 1, null, 200),
    D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const c of CITIES)
    for (const [u, v] of [[700, 500], [-600, 300], [100, -800]]) {
      const site = cities[c.id],
        M = site.place('market'),
        far = [c.x + u, c.z + v],
        m = [c.x + M.x, c.z + M.z];
      for (const l of [lead(t, far, m), lead(t, m, far)]) {
        assert.ok(l.every(q => q.length === 3 && Number.isFinite(q[0]) && Number.isFinite(q[1])));
        const [first, last] = [l[0], l.at(-1)];
        assert.ok(l[0][0] === (first[0] === m[0] ? m : far)[0] && D(last, D(first, m) < 1 ? far : m) < 0.01);
        // wherever the edge of the city is crossed there is a gate
        for (const [i, q] of l.entries()) {
          if (!i) continue;
          const [a, b] = [l[i - 1], q].map(p => site.outside(p[0] - c.x, p[1] - c.z) > 0);
          if (a !== b) assert.ok(site.gates.some(g => { const e = g.at(0); return D([e[0] + c.x, e[1] + c.z], q) < 30; }), `${c.id} ${q}`);
        }
      }
    }
}); // prettier-ignore
