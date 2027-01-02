// Who was what in a deed (base/roles.js), that a deed stays as it was written (base/ledger.js), and somebody blamed for what another did (base/evidence.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { roles, dies, known, concerns } = await import('base/roles.js'),
  { KINDS } = await import('base/happens.js'),
  { WORDS } = await import('hinterland/js/happenwords.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js'),
  set = net();

// A land in which one town is known by name: ten people, two to a house.
function land(seed = 1, care = 0.6) {
  const t = new Trade(set, new Ledger(), seed);
  t.advance(12);
  const n = t.set.nodes.find(n => n.kind === 'town'),
    ids = Array.from({ length: 10 }, (_, i) => `test:${i + 1}`),
    of = id => ids.includes(id) ? { name: 'N' + id.slice(5), node: n.id, house: (id.slice(5) - 1) >> 1, coin: 5, bread: 5, care, bold: 0.5 } : null; // prettier-ignore
  const from = t.residents.from;
  t.residents.add('test', { at: node => (node === n.id ? ids : null), of, kin: id => ids.filter(q => of(q).house === of(id).house) }); // prettier-ignore
  t.residents.from = [t.residents.from.at(-1), ...from];
  return { t, n, ids };
}
const blame = ({ t, n, ids }, o = {}) => {
  const e = t.note('blamed for it', n, { node: n.id, to: n.id, what: 'eggs', n: 3, by: ids[0], name: 'N1', mind: ids[9], of: 'N10' }); // prettier-ignore
  t.evidence.matters.length = 0; // what follows.js makes of it is not what is tried here
  return t.evidence.blames({ kind: 'blame', node: n.id, e, of: { id: ids[0], name: 'N1' }, did: { id: ids[2], name: 'N3' }, good: 'eggs', ...o }); // prettier-ignore
};
// So many days of it alone, without the rest of the world.
const days = (t, k) => {
  const { dawn } = t.evidence;
  for (let i = 0; i < k && t.evidence.matters[0]?.state !== 'cleared'; i++) {
    t.s.t += 96;
    dawn.call(t.evidence);
  }
};

test('a deed is never changed once it is written, and nothing in it takes the place of its number', () => {
  const l = new Ledger(),
    a = l.note('came past', 1, 0, 0, { name: 'A' }),
    b = l.note('word of', 1, 0, 0, { name: 'B', id: 'meridian:7' }),
    c = l.note('came past', 2, 0, 0, { name: 'C', why: [a.id, b.id] });
  assert.throws(() => (a.name = 'somebody else'), TypeError);
  assert.deepEqual([b.id, c.why], [2, [1, 2]]);
  for (const e of [a, b, c]) assert.equal(l.get(e.id), e);
  const again = new Ledger(copy(l.s));
  assert.throws(() => (again.get(1).name = 'somebody else'), TypeError, 'nor when it is read back');
});

test('the same fields mean what the kind of deed says, and it is the same one for everybody who asks', () => {
  // the one who asks, and the one who has it, are in other fields from one of these to the next
  const ask = roles({
      kind: 'asked for it back',
      node: 'n',
      by: 'farm:1',
      of: 'Daga',
      to: 'p2',
      name: 'Wat',
    }),
    no = roles({
      kind: 'would not give it back',
      node: 'n',
      by: 'farm:1',
      of: 'Daga',
      to: 'p2',
      name: 'Wat',
    });
  assert.deepEqual([ask.actor.name, no.actor.name], ['Daga', 'Wat']);
  const lost = { kind: 'killed a stranger', by: 'w1', to: 'n', name: 'Alden', soul: 'farm:265' };
  assert.deepEqual(dies(lost), { id: 'farm:265', name: 'Alden', from: 'n' });
  assert.ok(concerns(lost, 'farm:265') && !concerns(lost, 'farm:266'));
  // hanged for what another did: both are in it, and not as the same thing
  const rope = roles({ kind: 'on the road', what: 'rope', by: 'farm:9', name: 'X', mind: 'p8', of: 'Hina', roles: { hit: 'p3', about: 'p4' } }); // prettier-ignore
  assert.deepEqual([rope.hit.id, rope.about.id], ['p3', 'p4']);
});

test('whoever meets a band is the same one from the first word to the last, and nobody dies twice', () => {
  let met = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const l = new Ledger(),
      t = new Trade(set, l, seed),
      past = new Map(),
      dead = new Map();
    l.hears('test', e => {
      if (e.kind === 'came past') past.set(e.id, e);
      if (['fed a stranger', 'took somebody', 'killed a stranger', 'took a toll'].includes(e.kind)) {
        const first = e.why?.map(i => past.get(i)).find(Boolean);
        if (first) {
          met++;
          assert.equal(e.name, first.name);
          if (first.soul !== undefined) assert.equal(e.soul, first.soul);
        }
      }
      const d = dies(e);
      if (d?.id === undefined || typeof d.id === 'object') return;
      assert.ok(!dead.has(d.id), `${d.name}: ${dead.get(d.id)?.kind}, and then ${e.kind}`);
      dead.set(d.id, e);
    });
    t.advance(150);
  }
  assert.ok(met > 5, `${met} met`);
});

test('nobody knows anything they have not seen or been told, and where nobody does, it stays as it is', () => {
  let open = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const w = land(seed, 0),
      M = blame(w, { did: { name: 'somebody from elsewhere' }, kin: [] });
    assert.deepEqual(M.knows, {});
    days(w.t, 300);
    assert.deepEqual(M.knows, {}, 'the book knows, and they do not');
    open += M.state === 'believed';
  }
  assert.equal(open, 8);
});

test('whoever saw it may say so, or may not; it gets about, and now and then it comes out', () => {
  const ends = { cleared: 0, open: 0 },
    kinds = new Set();
  for (let seed = 1; seed <= 24; seed++) {
    const w = land(seed),
      M = blame(w, { saw: [w.ids[4]] });
    w.t.ledger.hears('test', e => {
      kinds.add(e.kind);
      const s = told(e, id => w.t.node[id]?.name ?? id);
      assert.ok(!/undefined|NaN|\[object/.test(s) && s.length > 12, `${e.kind}: ${s}`);
      if (e.kind !== 'their name was cleared') return;
      assert.ok(e.why.includes(M.e), 'it names the blame it ends');
      assert.equal(w.t.ledger.get(M.e).kind, 'blamed for it');
      assert.equal(roles(e).hit.id, w.ids[0]);
    });
    assert.deepEqual([M.knows[w.ids[4]].how, M.knows[w.ids[2]].how], ['saw', 'did']);
    days(w.t, 300);
    ends[M.state === 'cleared' ? 'cleared' : 'open']++;
    // what is only heard never counts as having seen it
    for (const k of Object.values(M.knows))
      if (k.from) assert.ok(k.sure <= 0.95 && !['saw', 'did'].includes(k.how));
  }
  console.log(ends, [...kinds].join());
  assert.ok(ends.cleared > 2 && ends.open > 5, JSON.stringify(ends));
  assert.ok(kinds.has('doubted it') && kinds.has('their name was cleared'), [...kinds].join());
});

test('it was dead, and it comes again: whoever can count may doubt it', () => {
  let doubts = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { t, n, ids } = land(seed),
      deed = (kind, o) => t.note(kind, n, { to: n.id, name: 'N9', night: 1, looks: ['claws'], ...o });
    t.evidence.matters.length = 0;
    deed('clawed', { band: 'w7' });
    deed('it was a man', {
      by: n.id,
      name: 'Yorick',
      soul: 99,
      band: 'w8',
      n: 0,
      what: 'the teeth of a harrow',
    });
    const M = t.evidence.matters.find(M => M.of.name === 'Yorick');
    assert.equal(M.did.band, 'w7');
    t.s.t += 96 * 9;
    deed('clawed', { band: 'w7', mind: ids[8] });
    doubts += M.state === 'doubted';
    assert.equal(M.n, 1);
  }
  assert.ok(doubts > 1 && doubts < 12, `${doubts} of 12`);
  // and where it was all their own doing nobody has anything to doubt
  const { t, n } = land(3);
  t.ledger.s.deeds.length = t.evidence.matters.length = 0;
  t.note('clawed', n, { to: n.id, name: 'N9', looks: [], band: 'w8' });
  t.note('it was a man', n, {
    by: n.id,
    to: n.id,
    name: 'Yorick',
    soul: 99,
    band: 'w8',
    n: 1,
    what: 'nails',
  });
  assert.equal(t.evidence.matters.length, 0);
});

test('a matter goes on after it was read back just as it would have', () => {
  const w = land(5);
  blame(w, { saw: [w.ids[4], w.ids[6]] });
  const a = copy(w.t.s.matters);
  assert.deepEqual(copy(a), a);
  w.t.evidence.renamed(w.ids[4], 'farm:9');
  assert.ok(w.t.evidence.matters[0].knows['farm:9'] && !w.t.evidence.matters[0].knows[w.ids[4]]);
});

test('every kind of deed that names somebody is one the roles know, and who died is not about again', () => {
  const unknown = new Set();
  for (const seed of [1, 2, 3]) {
    const l = new Ledger(),
      t = new Trade(set, l, seed);
    l.hears('test', e => e.name !== undefined && !known(e.kind) && unknown.add(e.kind));
    t.advance(200);
  }
  assert.deepEqual([...unknown], [], 'a new kind of deed wants a line in READ, base/roles.js');
});

test('somebody who knows may ask whoever comes by what to do; and the traveller may be told, and say it, and be disbelieved', () => {
  const ends = {};
  for (let seed = 1; seed <= 12; seed++) {
    const w = land(seed),
      { t, n, ids } = w,
      M = blame(w, { saw: [ids[4]] }),
      H = t.happens,
      { whose } = H,
      p = t.residents.person(ids[4]),
      h = H.comes(p, n, 'wrong');
    assert.ok(h && h.of === 'N1' && h.thinks === 'N3', 'they have something to ask');
    for (const s of [...WORDS.wrong.asks({ ...h, there: 'X' }), ...WORDS.wrong.met({ ...h, other: 'N5', there: 'X' }), ...Object.values(WORDS.wrong.ways).flatMap(w => [w.do, w.tell, w.says].map(s => (typeof s === 'string' ? s : s({ ...h, there: 'X' }))))]) assert.ok(s && !/undefined|null/.test(s), s); // prettier-ignore
    assert.ok(H.ways(h).includes('say') && H.ways(h).includes('face') && H.ways(h).includes('leave'));
    if (seed % 2) {
      H.choose(h, 'leave', 'you');
      assert.equal(M.knows[ids[4]].still, 1, 'and they do as they are told');
      continue;
    }
    H.whose = h => (h.who === 'you' ? { id: 'you', name: 'you', node: h.node } : whose.call(H, h)); // nobody plays here
    const mine = KINDS.wrong.fits(H, { id: 'you', node: n.id }, n);
    assert.ok(mine.other && mine.q !== ids[2], 'whoever did it does not tell');
    const o = H.begin({ id: 'you', name: 'you', node: n.id }, 'wrong', mine, n.id);
    H.choose(o, 'say');
    ends[M.state] = (ends[M.state] ?? 0) + 1;
    assert.ok(M.knows.you && M.knows.you.how === 'told');
    const e = t.ledger.deeds({ kind: M.state === 'cleared' ? 'their name was cleared' : 'would not hear it' }, 3).at(-1); // prettier-ignore
    assert.equal(e.by, 'you');
    assert.ok(!/undefined/.test(told(e, id => t.node[id]?.name ?? id)));
  }
  assert.ok(ends.disputed > 0, JSON.stringify(ends));
});
