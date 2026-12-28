// How the animals people keep deal with each other, near the walker: base/company.js, done by base/farmyard.js.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Farmyard, COATS } = await import('base/farmyard.js');
const stage = { mat: () => ({}), put() {}, eye: { x: 0, y: 0, z: 0 } },
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FAR = { x: 30, z: 0 };
// So many animals of each kind in one yard with nothing in it. step(seconds, who, seen) lets time go by.
const yard = (want, { part = 0.3, trunks = () => [], pen, seed = 7 } = {}) => {
  let q = seed;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const said = [],
    F = new Farmyard(stage, { uFolk: { value: [] } }, { h: () => 0, trunks, dark: () => (part > 0.62 ? 1 : 0), part: () => part }, { coats: Object.fromEntries(Object.keys(want).map(k => [k, COATS[k]])), say: what => said.push(what) }), // prettier-ignore
    list = Object.entries(want).flatMap(([kind, n]) => Array.from({ length: n }, (_, i) => ({ id: `${kind} ${i}`, kind, house: 0 }))), // prettier-ignore
    y = { key: 'here', x: 0, z: 0, plots: [], drawn: 0, fire: false, near: 6, list, pen };
  for (let i = 0; i < 2; i++) F.update(0.05, FAR, 0, [y]);
  return {
    F,
    said,
    all: k => list.filter(o => !k || o.kind === k).map(o => F.find(o.id)),
    step(t, who = FAR, seen = () => {}, speed = 0) {
      for (let i = 0; i < t * 20; i++) {
        F.update(0.05, typeof who === 'function' ? who(i / 20) : who, speed, [y]);
        seen(i / 20);
      }
    },
  };
};
const sees = (Y, t, what, who) => {
  let n = 0;
  Y.step(t, who, () => (n += +!!what()));
  return n / 20; // seconds
};

test('geese walk one behind the other, and one of them keeps its neck up while they graze', () => {
  const Y = yard({ goose: 5 }),
    l = Y.all();
  let line = 0;
  const watch = sees(Y, 240, () => {
    const G = [...Y.F.yards.values()][0].company.groups.get('goose 0');
    if (G.do === 'walk' && l.every(b => b.v > 0.1)) {
      const by = [...l].sort((a, b) => a.seed - b.seed);
      line += by.slice(1).every((b, i) => far(b, by[i]) < 1.4);
    }
    return G.do === 'graze' && l.some(b => b.low < 0.1) && l.some(b => b.low > 0.7);
  });
  assert.ok(line > 60, `in a line for ${line / 20} s`);
  assert.ok(watch > 40, `${watch} s`);
  for (const b of l) assert.ok(far(b, l[0]) < 5, 'they stay together');
});
test('the gander goes towards a stranger and hisses, and afterwards they all cry', () => {
  const Y = yard({ goose: 4 });
  Y.step(20);
  const l = Y.all().sort((a, b) => a.seed - b.seed),
    who = { x: l[0].x + 4, z: l[0].z };
  Y.step(5, who);
  assert.ok(Y.said.includes('hiss'));
  assert.ok(
    l.slice(1).every(b => far(b, who) > far(l[0], who) - 0.1),
    'he stands between them',
  );
  Y.said.length = 0;
  Y.step(4);
  assert.ok(Y.said.filter(w => w === 'goose').length > 1);
});
test('cows lick each other, push a lower one from its grass, and lie down together', () => {
  const Y = yard({ cow: 5 }),
    l = Y.all(),
    did = {};
  const lying = sees(Y, 900, () => {
    const P = [...Y.F.yards.values()][0].company.groups.get('cow').pair;
    if (P?.met) assert.ok(far(P.a, P.b) < 3.2, 'near enough to reach');
    if (P?.met || P?.gone) did[P.of] = (did[P.of] ?? 0) + 0.05;
    return l.filter(b => b.lie > 0.8).length >= 3;
  });
  assert.ok(did.lick > 15 && did.oust > 5, JSON.stringify(did));
  assert.ok(lying > 30, `${lying} s`);
});
test('pigs lie in a heap, and in the dark too', () => {
  const heap = Y => {
    const l = Y.all('pig');
    return () => l.every(b => b.lie > 0.8 && l.some(o => o !== b && far(o, b) < 0.75));
  };
  const day = yard({ pig: 5 });
  assert.ok(sees(day, 500, heap(day)) > 30);
  const night = yard({ pig: 5 }, { part: 0.8 });
  assert.ok(sees(night, 60, heap(night)) > 25);
});
test('goats rear up at each other and stand up against a tree', () => {
  const tree = { x: 0, z: 0, r: 0.3 },
    Y = yard({ goat: 4 }, { trunks: (x, z, r) => (Math.hypot(x - tree.x, z - tree.z) < r ? [tree] : []) });
  Y.step(1);
  Object.assign(tree, { x: Y.all()[0].home[0] + 3, z: Y.all()[0].home[1] });
  const l = Y.all();
  let up = 0;
  const both = sees(Y, 400, () => {
    up += l.some(b => b.up && b.tip > 0.8) / 20;
    return l.filter(b => b.tip > 0.5 && !b.up).length === 2;
  });
  assert.ok(both > 2, `${both} s of butting`);
  assert.ok(up > 10, `${up} s at the tree`);
  assert.ok(Y.said.includes('knock'));
});
test('sheep draw together and look at whoever comes, and run as one', () => {
  const Y = yard({ sheep: 7 });
  Y.step(25);
  const l = Y.all(),
    mid = () => ({ x: l.reduce((v, b) => v + b.x / 7, 0), z: l.reduce((v, b) => v + b.z / 7, 0) }),
    m = mid(),
    lead = [...l].sort((a, b) => a.seed - b.seed)[0],
    who = { x: lead.x + 7, z: lead.z };
  Y.step(6, who);
  assert.ok(
    l.every(b => far(b, mid()) < 2.2 && b.low < 0.2),
    'heads up, close together',
  );
  Y.step(1.2, { x: l[0].x + 1, z: l[0].z }, undefined, 4);
  assert.ok(l.filter(b => b.v > 1.5).length > 5, l.map(b => b.v.toFixed(1)).join());
  assert.ok(far(m, mid()) > 1);
});
test('a cock calls his hens, they bathe in the dust, and chicks keep by their hen and creep under her', () => {
  const Y = yard({ cock: 1, hen: 4, chick: 4 }),
    c = Y.all('cock')[0],
    hens = Y.all('hen');
  let call = 0,
    dust = 0,
    under = 0;
  Y.step(400, FAR, () => {
    const g = [...Y.F.yards.values()][0].company.groups,
      G = g.get('hen 0');
    call += G?.do === 'call' && hens.filter(b => far(b, c) < 0.75).length > 2;
    dust += hens.some(b => b.act?.wag && b.lie > 0.5);
    under += Y.all('chick').every(k => far(k, hens[0]) < 0.25 && k.lie > 0.5);
  });
  assert.ok(call > 60 && dust > 100 && under > 100, [call, dust, under].join());
  for (const k of Y.all('chick')) assert.ok(far(k, hens[0]) < 2.5);
});
test('donkeys stand by each other, dogs play, and cats lick', () => {
  const Y = yard({ donkey: 2, dog: 2, cat: 2 }),
    did = {};
  Y.step(300, FAR, () => {
    for (const G of [...Y.F.yards.values()][0].company.groups.values())
      if (G.pair?.met || G.pair?.said) did[G.pair.of] = (did[G.pair.of] ?? 0) + 0.05;
  });
  assert.ok((did.nibble ?? 0) + (did.lean ?? 0) > 20 && did.play > 8 && did.lick > 10, JSON.stringify(did));
});
test('in a pen all of it stays behind the fence, and nobody jumps', () => {
  const pen = { x: 0, z: 0, yaw: 0.4, w: 6, d: 5 },
    Y = yard({ cow: 1, pig: 3, goat: 3 }, { pen }),
    l = Y.all(),
    was = new Map();
  Y.step(1);
  Y.step(300, FAR, () => {
    for (const b of l) {
      assert.ok(Math.hypot(b.x, b.z) < 3.9);
      const w = was.get(b);
      if (w) assert.ok(Math.hypot(w[0] - b.x, w[1] - b.z) < 0.4, b.kind);
      was.set(b, [b.x, b.z]);
    }
  });
});
