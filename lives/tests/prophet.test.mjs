// The traveller preaches (faith.js, prophet.mjs): by the same trust as everybody else, and with nobody's help.
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../record/form.js';
import { Book } from '../../record/book.js';
import { Lives } from '../days.js';
import { live } from '../tools/faiths.mjs';
import { preach } from '../tools/prophet.mjs';

const copy = o => JSON.parse(JSON.stringify(o)),
  RITE = { for: 'rain', act: 'dance', to: 'lake', when: 'dusk', gift: null },
  sum = (l, f) => l.reduce((a, r) => a + f(r), 0),
  run = kind => [1, 2, 3, 4, 5, 6].map(s => preach(s, 2, kind)),
  [strange, kind, rough] = ['stranger', 'kind', 'rough'].map(run);

test('most do not believe a stranger, more believe somebody who was good to them, hardly any somebody who struck them', () => {
  const part = l => sum(l, r => r.joined) / sum(l, r => r.asked);
  assert.ok(part(strange) < 0.4, `${part(strange)}`);
  assert.ok(
    part(kind) > part(strange) && part(strange) > part(rough),
    [kind, strange, rough].map(part).join(),
  );
  assert.ok(sum(strange, r => r.most) > sum(rough, r => r.most));
  assert.ok(sum([...strange, ...kind], r => r.misses) > 0, 'it does not always come true');
  for (const r of [...strange, ...kind, ...rough]) assert.deepEqual(r.faults, []);
});

test('it rains on the same days whether the traveller dances for it or not', () => {
  const sky = dances => {
    const L = live(3, 0),
      l = [];
    L.you;
    if (dances) L.faith.invents(RITE);
    for (let i = 0; i < 150; i++) {
      L.step();
      l.push(L.rest.faith.sky.rain);
      if (dances) L.faith.performs(L.at.town);
    }
    return l.join('');
  };
  assert.equal(sky(true), sky(false));
});

test('it can be changed, given a shrine, put away with the game, and left to others', () => {
  const L = live(2, 1),
    { faith, b } = L,
    { town } = L.at;
  L.you;
  assert.ok(faith.invents(RITE));
  assert.equal(faith.invents(RITE), null, 'one at a time');
  const x = faith.mine;
  faith.hallows(town, [10, 20]);
  for (const p of L.grown()
    .filter(q => b.place(q) === town)
    .slice(0, 5))
    x.minds[p] = 0.8;
  faith.changes('act', 'howl');
  assert.equal(x.rite.act, 'howl');
  assert.equal(x.rite.where, 'shrine');
  assert.ok(faith.believers(x).every(p => x.minds[p] < 0.8));
  const again = new Lives(new Book(copy(b.w)), copy(L.rest));
  for (let i = 0; i < 70; i++) (L.step(), again.step());
  assert.deepEqual(copy(again.b.w), copy(b.w));
  assert.deepEqual(check(b.w), []);
  // Nobody has seen them for more than half a year by now.
  assert.equal(faith.leads(x), false);
  faith.leaves();
  assert.equal(faith.mine, null);
  for (let i = 0; i < 40; i++) L.step();
  assert.deepEqual(check(b.w), []);
});
