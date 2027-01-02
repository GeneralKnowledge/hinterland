// What is told of a deed, place by place (base/tales.js): it goes along with whoever travels, changes on the way, and is forgotten.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js');
const set = net(),
  begun = (seed, days, more = {}) => {
    const t = new Trade({ ...set, ...more }, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  all = t => Object.keys(t.s.tales ?? {}).flatMap(at => t.tales.heard(at, {}, 99).map(o => ({ at, ...o })));
// a land in which something has been told wrongly somewhere, whichever seed that is
let land;
for (let seed = 1; seed < 9 && !land; seed++) {
  const t = begun(seed, 260);
  if (all(t).some(o => o.wrong)) land = t;
}

test('the game asks for tales, and a land that does not ask keeps none and reads the book as it is', () => {
  assert.ok(set.tales);
  const t = begun(2, 60, { tales: false });
  assert.equal(t.s.tales, undefined);
  assert.deepEqual(t.tales.around(0, 0, {}, 5), t.ledger.deeds({}, 5));
});
test('a deed is told as it was in the place where it happened', () => {
  const t = begun(2, 30),
    e = t.note('hungry', t.set.nodes[3], { to: t.set.nodes[3].id, w: 3 }), // a light matter would be forgotten at once where much has happened
    o = t.tales.as(t.set.nodes[3].id, e.id);
  assert.ok(o && !o.wrong && o.hops === 0);
  assert.equal(t.tales.as(t.set.nodes[9].id, e.id), null, 'and nowhere else on that day');
});
test('what is told goes from place to place with those who travel, and some of it arrives wrong', () => {
  assert.ok(land, 'no land in eight where anything was told wrongly');
  const l = all(land),
    far = l.filter(o => o.hops > 0);
  assert.ok(far.length > 15, `only ${far.length} tales have left the place they began in`);
  assert.ok(far.some(o => o.hops > 2));
  for (const o of far) assert.ok(o.from && o.from !== o.at, 'a tale has to come from somewhere else');
  for (const o of l.filter(o => !o.hops)) assert.ok(!o.wrong, 'where it happened they know how it was');
  const wrong = l.filter(o => o.wrong);
  assert.ok(wrong.length < 0.5 * l.length, 'most of what is told is still right');
  for (const o of wrong) for (const k in o.wrong) assert.notDeepEqual(o[k], o.wrong[k]);
});
test('whatever is told can be said in words, right or wrong', () => {
  const name = id => land.node[id]?.name ?? String(id);
  for (const o of all(land)) {
    const s = told(o, name);
    assert.ok(
      s === null || s === undefined || (typeof s === 'string' && !/undefined|NaN/.test(s)),
      `${o.kind}: ${s}`,
    );
  }
});
test('what came by bird to the seat of a side is as it was, and stays so', () => {
  const birds = all(land).filter(o => o.bird);
  assert.ok(birds.length, 'no bird has brought anything');
  for (const o of birds) {
    assert.ok(!o.wrong);
    assert.ok(land.sides.some(s => land.set.sides[s].seat === o.at));
  }
});
test('a place keeps a few tales and no more, and a light matter is not told for long', () => {
  for (const [at, l] of Object.entries(land.s.tales))
    assert.ok(l.length <= (land.node[at].kind === 'city' ? 9 : 6), `${at} tells ${l.length}`);
  for (const o of all(land)) if (o.w === 1) assert.ok(land.day - o.day < 2 * 96 + 1);
  assert.ok(JSON.stringify(land.s.tales).length < 12e3, 'what is told weighs too much in the saved game');
});
test('the land is the same land whether tales are told in it or not, as long as nothing in it has got a name', () => {
  // whoever hears of somebody with a name may want to be like them, or be afraid (folkways.js, prowls.js): then it is another land
  const seed = [1, 2, 3, 4, 5, 6, 7, 8].find(s => !begun(s, 120).ledger.deeds({ kind: 'figure' }, 1).length),
    a = begun(seed, 120),
    b = begun(seed, 120, { tales: false }),
    bare = t => {
      const { tales, ...luck } = t.s.luck,
        { tales: told, ...rest } = t.s;
      return JSON.stringify({
        ...rest,
        luck: Object.entries(luck).sort(),
        parties: t.s.parties.map(({ tales, ...p }) => p),
      });
    };
  assert.ok(bare(a) === bare(b), 'telling tales has changed what happens');
});

// ---- somebody nobody knows by name
const { manner, CALLED } = await import('base/tales.js');
test('whoever does the same thing three times in the same way, unseen, gets a name where it was done', () => {
  const t = begun(2, 40.25), // at noon (a day begins at sunrise): by night it is somebody else again
    n = t.set.nodes.find(o => o.kind === 'town'),
    rob = () => t.note('robbed', n, { by: 'you', to: n.id, node: n.id, dead: 0, w: 1 });
  const first = rob(),
    second = rob();
  assert.equal(t.tales.figure(n.id, 'softly'), null, 'twice is not yet a habit');
  const third = rob(),
    f = t.tales.figure(n.id, 'softly');
  assert.ok(f && CALLED.softly.includes(f.called) && f.n === 3);
  assert.deepEqual([...t.ledger.deeds({ kind: 'figure' }, 1)[0].why].sort(), [first.id, second.id, third.id].sort(), 'it is a name for those three'); // prettier-ignore
  assert.equal(t.tales.as(n.id, third.id).as, f.called, 'and what was done is theirs');
  assert.equal(t.ledger.deeds({ kind: 'figure' }, 9).length, 1);
  const fourth = rob(),
    g = t.tales.figure(n.id, 'softly');
  assert.equal(g.n, 4);
  assert.equal(t.tales.as(n.id, fourth.id).as, f.called);
  assert.equal(t.ledger.deeds({ kind: 'figure' }, 9).length, 1, 'one name, not one for each time');
  // somebody whose name is known is not a figure
  assert.equal(manner({ kind: 'robbed', by: 'g1', dead: 0 }), null);
  // and with blood it is somebody else
  assert.equal(manner({ kind: 'robbed', by: 'you', dead: 2 }), 'bloody');
  assert.equal(t.tales.figure(n.id, 'bloody'), null);
  const s = told(f, id => t.node[id]?.name ?? id);
  assert.ok(s.includes(f.called) && !/undefined/.test(s), s);
});
test('great news from everywhere does not make a place forget what somebody does to it again and again', () => {
  const t = begun(1, 40.25);
  for (const n of t.set.nodes.filter(o => o.kind === 'town')) {
    for (let i = 0; i < 9; i++) t.note('broken', n, { by: 'g1', to: n.id, w: 2 });
    for (let i = 0; i < 3; i++) t.note('robbed', n, { by: 'you', to: n.id, node: n.id, dead: 0, w: 1 });
    assert.ok(t.tales.figure(n.id, 'softly'), n.name);
  }
});
test('the name goes from place to place, and whoever leaves bread where the quiet thief robs may be taken for the same', () => {
  let both = null,
    far = 0;
  for (let seed = 1; seed < 7 && !(both && far); seed++) {
    const t = begun(seed, 30.25),
      n = t.set.nodes.find(o => o.kind === 'town');
    for (let i = 0; i < 4; i++) t.note('robbed', n, { by: 'you', to: n.id, node: n.id, dead: 0, w: 1 });
    for (let i = 0; i < 3; i++) t.note('fed', n, { by: 'you', to: n.id, w: 3 });
    const f = t.tales.figure(n.id, 'gives');
    if (f?.also === 'gives' && CALLED.both.includes(f.called)) both = f;
    t.advance(t.day + 60);
    far += Object.keys(t.s.tales).filter(
      at => at !== n.id && t.tales.heard(at, { kind: 'figure' }).length,
    ).length;
  }
  assert.ok(both, 'in six lands nobody took the two for one');
  assert.ok(far > 0, 'the name never left the place');
});
test('what is done after dark is the doing of somebody else than what is done by day', () => {
  const t = begun(2, 40.8),
    n = t.set.nodes.find(o => o.kind === 'town');
  for (let i = 0; i < 3; i++) t.note('robbed', n, { by: 'you', to: n.id, node: n.id, dead: 0, w: 1 });
  const f = t.tales.figure(n.id, 'bynight');
  assert.ok(f && f.way === 'bynight' && CALLED.bynight.includes(f.called), JSON.stringify(f));
});
test('whoever leaves people lying in a lane, three times, gets a name too, and somebody is paid to look', async () => {
  const { sent } = await import('hinterland/js/sent.js'),
    t = begun(2, 40.25),
    n = t.set.nodes.find(o => o.kind === 'town');
  for (let i = 0; i < 3; i++) t.note('pit fighter hurt', n, { by: 'you', to: n.id, who: 'Somebody', w: 1 });
  const f = t.tales.figure(n.id, 'hurts');
  assert.ok(f && CALLED.hurts.includes(f.called));
  assert.match(
    told(f, id => t.node[id]?.name ?? id),
    /lane/,
  );
  assert.equal(sent(t, n.x, n.z, t.day).find(o => o.from === n)?.sort, 'seeker');
});
