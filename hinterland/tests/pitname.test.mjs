// What is said of those who box behind a fighting pit (base/pitname.js): it comes of what they have done, it goes again, it changes who shouts, who comes and who pays, and it holds for
// everybody there.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { begun } = await import('./thousands.mjs');

function lodged(from = 3) {
  for (let seed = from; seed < from + 30; seed++) {
    const t = begun(seed, 12),
      { pit } = t.works.meridian,
      { back } = pit;
    back.purse = { coin: 20 };
    Object.assign(pit.s.you, { lives: true, known: 1 });
    const ids = back.lives.filter(id => id !== 'you' && pit.fit(pit.man(id)));
    if (ids.length < 3 || pit.s.wants || pit.s.asked || pit.s.great === Math.floor(t.day) + 1) continue;
    back.name.s.of = {};
    back.name.s.dares = [];
    return { t, pit, back, name: back.name, ids, day: Math.floor(t.day) };
  }
  assert.fail('no such world');
}
const bout = (a, b, more) => ({ k: 0, a, b, bets: [], seed: 7, ...more });

test('whoever is found out is a cheat to everybody, and is that for less and less time', () => {
  const { name, ids, day } = lodged(),
    [a, b] = ids;
  for (const id of ['you', a]) {
    name.after(bout(id, b), { won: 1, how: 'cheated', round: 2 }, b, id);
    assert.equal(name.says(id), 'cheat', id);
    assert.ok(name.loved(id) < 0);
  }
  let n = 0;
  while (name.says('you') === 'cheat' && n < 200) (name.dawn(day + ++n), (name.s.patron = null));
  assert.ok(n > 10 && n < 90, `${n} days`);
});
test('somebody can lose and be thought more of, and win and be thought less of', () => {
  const { name, ids } = lodged(),
    [a, b] = ids;
  for (let i = 0; i < 3; i++) name.after(bout('you', a), { won: 1, how: 'knocked out', round: 6 }, a, 'you');
  assert.ok(['heart', 'loved'].includes(name.says('you')));
  for (let i = 0; i < 3; i++) name.after(bout(b, a), { won: 1, how: 'given up', round: 1 }, a, b);
  assert.equal(name.says(b), 'soft');
  const was = name.loved('you');
  name.whispers('you');
  assert.equal(name.says('you'), 'sold');
  assert.ok(name.loved('you') < was);
});
test('the evenings write it down by themselves, for those who have never met whoever plays', () => {
  const { name, t, day } = lodged();
  t.advance(day + 12);
  const l = Object.entries(name.s.of);
  assert.ok(l.length > 2);
  for (const [id, o] of l) for (const k in o) assert.ok(Math.abs(o[k]) <= 1, `${id} ${k} ${o[k]}`);
});

test('a name under one’s own: whoever comes is there tomorrow, and whoever does not has been read by everybody', () => {
  let came = 0,
    not = 0;
  for (let from = 3; from < 60 && !(came && not); from += 6) {
    const { name, ids, pit, t, day, back } = lodged(from);
    for (const id of ids) back.s.likes[id + '>you'] = from % 12 ? 0.9 : -0.6;
    const [id] = ids,
      heart = name.of(id).heart,
      yes = name.writes(id);
    if (yes === null) continue;
    assert.equal(name.writes(ids[1]), null, 'one at a time');
    if (!yes) {
      not++;
      assert.ok(name.of(id).heart < heart && !pit.s.wants);
      continue;
    }
    t.advance(day + 1.1);
    const b =
      pit.s.night?.day === day + 1 && pit.s.night.bouts.find(b => pit.stand(b).flat().includes('you'));
    if (b && [b.a, b.b].includes(id)) came++;
  }
  assert.ok(came && not, `${came} came, ${not} did not`);
});
test('whoever has won for somebody is given something, once, and out of that purse', () => {
  const { name, pit, back } = lodged(),
    q = pit.s.regs.find(q => pit.person(q.id)),
    p = pit.person(q.id);
  p.coin = 30;
  name.after(
    bout('you', 'x', { bets: [[q.id, 0, 9]] }),
    { won: 0, how: 'knocked out', round: 2 },
    'you',
    null,
  );
  assert.ok(name.s.gift);
  name.s.gift.day = Math.floor(pit.day);
  const all = p.coin + back.purse.coin,
    n = name.takes();
  assert.ok(n > 0 && name.takes() === 0);
  assert.equal(p.coin + back.purse.coin, all);
});
test('somebody pays as long as they win, and not after two lost', () => {
  const { name, pit, back, ids, day } = lodged(),
    q = pit.s.regs.find(q => pit.person(q.id));
  pit.person(q.id).coin = 30;
  name.signs(q.id);
  const was = back.purse.coin;
  name.dawn(day + 1);
  assert.equal(back.purse.coin, was + 1);
  assert.equal(pit.person(q.id).coin, 29);
  for (let i = 0; i < 2; i++) name.after(bout('you', ids[0]), { won: 1, how: 'knocked out', round: 3 }, ids[0], 'you'); // prettier-ignore
  name.dawn(day + 2);
  assert.equal(name.s.patron, null);
  assert.equal(back.s.news.at(-1).what, 'leaves');
});
test('the more often one has looked on, the more one knows of somebody', () => {
  const { name, pit, ids } = lodged(),
    [id] = ids;
  assert.equal(name.seen(id), 0);
  name.saw(id);
  const one = pit.calls.sees(id, name.seen(id)).length;
  for (let i = 0; i < 9; i++) name.saw(id);
  assert.equal(name.seen(id), 4);
  assert.ok(pit.calls.sees(id, 4).length >= one && one <= 1);
});
