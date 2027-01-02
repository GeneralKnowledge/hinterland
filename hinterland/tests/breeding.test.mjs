// Breeding as the traveller does it (js/breeding.js), without a picture: who may be put with whom, what comes of it, and where it goes.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Breeding } = await import('../js/breeding.js'),
  { found, sheIs, ofHorse, wolfish, crossed, LITTER } = await import('base/strain.js');

// A yard, two horses and a wolf, as far as Breeding asks them anything.
function game() {
  const said = [],
    away = [],
    wolves = { list: [], n: 1, room: 8, body: () => ({ x: 0, z: 0 }), size: w => Math.min(1, (g.now - w.born) / 24), genes: w => w.genes ?? found('wolf', `w${w.id}`), comes: o => (wolves.list.push((o = { id: wolves.n++, name: `W${wolves.n}`, ...o })), o) }, // prettier-ignore
    sim = { l: [], age: h => (g.now - h.born) / 96, foals: (mare, dad) => (sim.l.push({ id: 90 + sim.l.length, seed: 5, mare: true, born: g.now, owner: 'you', x: 0, z: 0, genes: { ...ofHorse(mare), gen: 1 }, dad }), sim.l.at(-1)) }, // prettier-ignore
    g = {
      now: 5,
      date: () => g.now,
      st: { x: 0, z: 0, T: 0, book: {}, bag: { coin: 50 } },
      hint: s => said.push(s),
      shell: { aside() {}, play() {} },
      yard: {
        s: { away },
        get free() {
          return 16 - away.length;
        },
        farm: { find: () => null },
        as: o => o.as ?? o.kind,
        she: o => o.she ?? sheIs(o.kind, o.id, o.bull),
        genes: o => o.genes ?? found(o.kind, o.id),
        adopt: o => away.push(o),
        kept: () => [],
        worth: () => 20,
      },
      horses: { sim, get mine() { return sim.l; } },
      happens: { wolves },
    }; // prettier-ignore
  g.breeding = new Breeding(g);
  return { g, said, away, wolves, sim, B: g.breeding };
}
const beast = (id, kind, she, more) => ({
    id,
    kind,
    she,
    young: 0,
    yours: true,
    x: 1,
    z: 1,
    name: id,
    ...more,
  }),
  days = (q, n) => {
    for (let i = 0; i < n * 2; i++) {
      q.g.now += 0.5;
      q.B.update(2);
    }
  };

test('a dog and a bitch have puppies after their time, and these grow up', () => {
  const q = game();
  q.away.push(beast('Ada', 'dog', true), beast('Rook', 'dog', false));
  const [she, he] = q.B.all();
  assert.deepEqual(
    q.B.mates(she).map(o => o.name),
    ['Rook'],
  );
  assert.ok(q.B.pairs(she, he) && !q.B.pairs(she, he), 'once is enough');
  days(q, LITTER.dog.carry - 1);
  assert.equal(q.away.length, 2);
  days(q, 2);
  const pups = q.away.slice(2);
  assert.ok(pups.length >= 3 && pups.length <= 6 && pups.every(o => o.young && o.genes.gen === 1 && o.yours));
  assert.ok(!q.away[0].with && !q.B.pairs(q.B.card(pups[0]), q.B.card(pups[1])), 'not while they are young');
  days(q, 20);
  assert.ok(pups.every(o => o.young === 0));
  assert.equal(JSON.stringify(q.away), JSON.stringify(JSON.parse(JSON.stringify(q.away))), 'it can be kept');
});
test('a wolf with a dog, and its young with a dog again', () => {
  const q = game();
  q.away.push(beast('Rook', 'dog', false));
  q.wolves.comes({ born: -60, sex: 1, x: 0, z: 0 });
  let she = q.B.all().find(c => c.in === 'wolves');
  assert.ok(q.B.pairs(she, q.B.all()[0]));
  days(q, 7);
  const half = q.wolves.list.slice(1);
  assert.ok(half.length >= 3 && half.every(w => w.genes.wolf === 0.5), 'they are still kept as wolves');
  days(q, 30);
  she = q.B.all().find(c => c.in === 'wolves' && c.genes.wolf === 0.5 && c.she) ?? q.B.wolf(Object.assign(half[0], { sex: 1 })); // prettier-ignore
  assert.ok(q.B.pairs(she, q.B.all()[0]));
  days(q, 7);
  const quarter = q.away.slice(1);
  assert.ok(quarter.length && quarter.every(o => o.kind === 'dog' && wolfish(o.genes.wolf) === 'a quarter wolf'), 'and these are dogs'); // prettier-ignore
});
test('a mare has a foal, and with a donkey a mule, which has none', () => {
  const q = game();
  q.sim.l.push({ id: 1, seed: 11, mare: true, born: -500, owner: 'you', x: 0, z: 0, name: 'Moth' }, { id: 2, seed: 12, mare: false, born: -500, owner: 'you', x: 0, z: 0, name: 'Ash' }); // prettier-ignore
  assert.ok(q.B.pairs(q.B.horse(q.sim.l[0]), q.B.horse(q.sim.l[1])));
  days(q, 25);
  assert.equal(q.sim.l.length, 3);
  assert.equal(q.sim.l[2].dad.name, 'Ash');
  days(q, 60);
  q.away.push(beast('Jack', 'donkey', false));
  assert.ok(q.B.pairs(q.B.horse(q.sim.l[0]), q.B.card(q.away[0])));
  days(q, 25);
  const mule = q.away.at(-1);
  assert.deepEqual([mule.kind, mule.as], ['donkey', 'mule'], 'the books know no mules');
  assert.equal(crossed('mule', 'horse'), null);
  assert.equal(crossed('cow', 'horse'), null);
});
test('there is only room for so many, and the page can always be written', () => {
  const q = game();
  for (let i = 0; i < 14; i++) q.away.push(beast(`h${i}`, 'pig', i > 0));
  assert.ok(q.B.pairs(q.B.all()[1], q.B.all()[0]));
  days(q, 10);
  assert.equal(q.away.length, 16);
  q.away.push(beast('cow', 'cow', true), beast('cat', 'cat', true), beast('hen', 'hen', true), beast('mule', 'donkey', true, { as: 'mule' })); // prettier-ignore
  for (const c of q.B.all()) {
    const s = q.B.says(c);
    assert.ok(s.length > 20 && !/undefined|NaN/.test(s), s);
  }
  assert.ok(q.B.notes().every(s => !/undefined/.test(s)));
});
