// What animals are born with (base/strain.js): from both parents, never only good, and no breed comes from nowhere.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { found, young, traits, paint, colour, wolfish, hopes, body } = await import('base/strain.js');
const mean = l => l.reduce((n, v) => n + v, 0) / l.length,
  L = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  KINDS = [
    'horse',
    'donkey',
    'cow',
    'goat',
    'sheep',
    'pig',
    'dog',
    'wolf',
    'cat',
    'hen',
    'goose',
    'camel',
    'mule',
  ];

test('nobody is the size of the next, and most are ordinary', () => {
  for (const k of KINDS) {
    const l = L(600, i => traits(k, found(k, `p${i}/1.${k}.0`)).size / body(k).mid).sort((a, b) => a - b);
    assert.ok(Math.abs(mean(l) - 1) < 0.03, `${k} ${mean(l)}`);
    assert.ok(
      l[540] - l[60] > 0.04 && new Set(l.map(v => v.toFixed(3))).size > 30,
      `${k} ${l[60]} ${l[540]}`,
    );
    assert.ok(l[0] > (1 - body(k).span) * 0.9 && l.at(-1) < (1 + body(k).span) * 1.03, k);
  }
});
test('the same animal is always the same one, and a house has its own line', () => {
  assert.deepEqual(found('cow', 'x/1.cow.0'), found('cow', 'x/1.cow.0'));
  const size = id => traits('goat', found('goat', id)).size,
    apart = mean(L(200, i => Math.abs(size(`a${i}/1.goat.0`) - size(`a${i}/1.goat.1`)))),
    others = mean(L(200, i => Math.abs(size(`a${i}/1.goat.0`) - size(`b${i}/1.goat.0`))));
  assert.ok(apart < others, `${apart} ${others}`);
});
test('the young stand between their parents, and differ from each other', () => {
  const all = L(400, i => found('dog', `k${i}`)).filter(g => !traits('dog', g).weak),
    by = all.sort((a, b) => traits('dog', a).high - traits('dog', b).high),
    small = by[0],
    tall = by.at(-1), // prettier-ignore
    kids = L(200, i => traits('dog', young(small, tall, `pup${i}`)).high);
  const [a, b] = [small, tall].map(g => traits('dog', g).high);
  assert.ok(Math.abs(mean(kids) - (a + b) / 2) < 0.03 && new Set(kids).size > 8);
});
test('whoever keeps the best of every litter has something else after eight generations, and pays for it', () => {
  let herd = L(12, i => found('cow', `h${i}/1.cow.0`));
  const milk = g => traits('cow', g).milk,
    was = herd;
  for (let n = 0; n < 8; n++) {
    const calves = L(40, i => young(herd[i % herd.length], herd[(i * 5 + 1 + n) % herd.length], `${n} ${i}`));
    herd = calves.sort((a, b) => milk(b) - milk(a)).slice(0, 10);
  }
  const t = l => k => mean(l.map(g => traits('cow', g)[k])),
    now = t(herd), then = t(was); // prettier-ignore
  assert.ok(now('milk') > then('milk') * 1.25, `${then('milk')} ${now('milk')}`);
  assert.ok(now('cream') < then('cream'), 'thinner');
  assert.ok(now('feed') > then('feed') * 1.08, 'and hungrier');
  assert.ok(herd.every(g => g.gen === 8));
});
test('faster is not better at everything', () => {
  const l = L(500, i => traits('horse', found('horse', `w${i}`))).sort((a, b) => a.pace - b.pace),
    slow = l.slice(0, 80), fast = l.slice(-80); // prettier-ignore
  for (const k of ['wind', 'calm'])
    assert.ok(mean(fast.map(t => t[k])) < mean(slow.map(t => t[k])) - 0.03, k);
});
test('an ordinary one is as fast as in life, and breeding gets as far as the quickest ever measured and no further', async () => {
  const { range } = await import('base/paces.js');
  for (const kind of ['horse', 'dog', 'cat', 'camel', 'donkey', 'cow']) {
    const { usual, best } = range(kind),
      top = g => traits(kind, g).top;
    let herd = L(24, i => found(kind, `h${i}/1.${kind}.0`));
    assert.ok(Math.abs(mean(L(300, i => top(found(kind, `o${i}`)))) / usual - 1) < 0.05, kind);
    const went = [mean(herd.map(top))];
    for (let n = 0; n < 16; n++) {
      const l = L(60, i => young(herd[i % herd.length], herd[(i * 5 + 1 + n) % herd.length], `${n} ${i}`));
      herd = l.sort((a, b) => top(b) - top(a)).slice(0, 12);
      went.push(mean(herd.map(top)));
    }
    // every few generations quicker than before, most of the way to the best there has been, and nobody past it
    assert.ok(went[4] > went[0] && went[8] > went[4], `${kind} ${went.map(v => v.toFixed(1))}`);
    assert.ok(went[16] > usual + 0.7 * (best - usual), `${kind} ${went.map(v => v.toFixed(1))}`);
    assert.ok(
      herd.every(g => top(g) <= best),
      kind,
    );
  }
});
test('a wolf and a dog, and so on down to an eighth and up to seven', () => {
  const wolf = found('wolf', 'w1'), dog = found('dog', 'd1'); // prettier-ignore
  assert.equal(wolf.wolf, 1);
  const half = young(wolf, dog, 'a'),
    quarter = young(half, dog, 'b'),
    eighth = young(quarter, dog, 'c'),
    seven = young(young(half, wolf, 'd'), wolf, 'e');
  assert.deepEqual(
    [half, quarter, eighth, seven].map(g => wolfish(g.wolf)),
    ['half wolf', 'a quarter wolf', 'one eighth wolf', 'seven eighths wolf'],
  );
  assert.ok(mean(L(100, i => traits('dog', young(found('wolf', `w${i}`), found('dog', `d${i}`), 'x')).calm)) < mean(L(100, i => traits('dog', found('dog', `d${i}`)).calm)) - 0.1); // prettier-ignore
  const high = w => mean(L(100, i => traits('dog', { ...found('dog', `d${i}`), wolf: w }).high));
  assert.ok(high(0) < high(0.5) && high(0.5) < high(1));
});
// strands written by hand: what stands at a place, for both of them
const make = (kind, o) => {
  const g = found(kind, 'plain'),
    f = (s, n) => [...s].map((c, i) => (o[i] === undefined ? c : o[i][n])).join('');
  return { ...g, a: f(g.a, 0), b: f(g.b, 1) };
};
test('colours go as they do in life', () => {
  const share = (k, a, b, f) => L(1200, i => +f(colour(k, paint(k, young(a, b, `f${i}`), i % 2 === 0)))).reduce((n, v) => n + v) / 1200, // prettier-ignore
    plain = { 18: [0, 0], 20: [0, 0], 23: [0, 0], 24: [0, 0] },
    black = make('horse', { ...plain, 17: [1, 1], 22: [0, 0] }),
    white = make('horse', { ...plain, 17: [1, 1], 22: [1, 0] }),
    carries = make('horse', { ...plain, 17: [1, 0], 22: [0, 0] });
  const half = share('horse', black, white, c => c === 'black');
  assert.ok(half > 0.42 && half < 0.58, `a black one and a grey or white one: ${half} are black`);
  const back = share('horse', carries, carries, c => c === 'chestnut');
  assert.ok(back > 0.19 && back < 0.31, `two black ones that both carry it: ${back} are chestnut`);
  const tom = L(300, i => colour('cat', paint('cat', found('cat', `t${i}`), false)));
  assert.ok(!tom.includes('tortoiseshell') && L(300, i => colour('cat', paint('cat', found('cat', `t${i}`), true))).includes('tortoiseshell')); // prettier-ignore
});
test('patches stay where a parent had them, nearly', () => {
  const pied = L(900, i => found('cow', `c${i}`)).filter(g => paint('cow', g).pied),
    kids = L(60, i => paint('cow', young(pied[0], pied[1], `k${i}`)).patch),
    near = v =>
      Math.min(
        ...[pied[0], pied[1]].flatMap(g => [g.a, g.b]).map(s => Math.abs((+s[26] * 10 + +s[27]) / 100 - v)),
      );
  assert.ok(pied.length > 60 && kids.every(v => near(v) < 0.037));
  assert.ok(new Set(kids).size > 40, 'and no two of them are the same');
});
test('a fault shows when one breeds only within a line', () => {
  const weak = l => mean(l.map(g => +traits('dog', g).weak)),
    strangers = L(600, i => young(found('dog', `a${i}`), found('dog', `b${i}`), `n${i}`)),
    close = L(600, i => {
      const sib = k => young(found('dog', `q${i}x.0`), found('dog', `q${i}x.1`), `${i}${k}`);
      return young(sib('a'), sib('b'), `m${i}`);
    });
  assert.ok(
    weak(strangers) < 0.012 && weak(close) > weak(strangers) * 2,
    `${weak(strangers)} ${weak(close)}`,
  );
});
test('what one may hope for holds', () => {
  const h = hopes('dog', found('dog', 'a'), found('wolf', 'b'));
  assert.ok(
    h.high[0] < h.high[1] && h.wolf === 0.5 && Math.abs(h.colours.reduce((n, c) => n + c[1], 0) - 1) < 1e-9,
  );
});
test('the figures they are reckoned by are those of the bodies that are drawn', async () => {
  const { MENAGERIE } = await import('base/menagerie.js');
  for (const k of ['horse', 'donkey', 'mule', 'camel', 'cow', 'goat', 'sheep', 'pig', 'dog', 'wolf', 'cat'])
    assert.ok(
      Math.abs(MENAGERIE[k][0].H / body(k).high - 1) < 0.05,
      `${k}: ${MENAGERIE[k][0].H} drawn, ${body(k).high} reckoned`,
    );
});
