// What goes on from dealings.js once lives/more.js has been read: it lives inside a day of Lives, only where it was begun, and a village put away and
// taken out again goes on the same way.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../record/form.js';
import { Book } from '../../record/book.js';
import { Lives } from '../../lives/days.js';
import { live } from '../../lives/tools/faiths.mjs';
import { begin, OFTEN } from '../../lives/more.js';
import { WORDS } from '../../lives/words.js';

const village = (seed, on = true) => {
  const L = live(seed, 0, true, null, true, true);
  L.dealings.begin({ off: [] });
  if (on) begin(L);
  return L;
};
test('more: nothing of it happens where it was not begun', () => {
  const L = village(3, false);
  for (let i = 0; i < 96; i++) L.step();
  assert.equal(L.rest.slots, undefined);
  for (const e of L.b.w.events) assert(!['gaveway', 'thoughtit', 'played', 'gone'].includes(e.kind), e.kind);
});
test('more: a year and a half of it in a day of theirs, the books add up, and everything it tells of has words', () => {
  const n = {};
  for (const seed of [3, 8]) {
    const L = village(seed),
      s = L.rest.sums;
    assert.equal(L.rest.slots.often, OFTEN);
    for (let i = 0; i < 144; i++) L.step();
    assert.deepEqual(check(L.b.w), []);
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    for (const e of L.b.w.events) if (e.day > 0) n[e.kind] = (n[e.kind] ?? 0) + 1;
  }
  for (const k of ['gaveway', 'reached', 'thoughtit', 'played']) assert(n[k] > 0, k);
  for (const k of ['outofpocket', 'knewagain', 'soldon', 'gavestolen', 'putback', 'played', 'cheated', 'affair', 'threw', 'calledso', 'confessed', 'spokeup', 'sentaway', 'gaveway', 'damaged', 'wentmissing', 'reached', 'thoughtit', 'mendedit', 'madeuse', 'madedo', 'becameusual', 'nobodyknows', 'turnedup', 'gone', 'sneaked', 'sentmen', 'searched', 'foundher', 'scar']) assert(WORDS[k], k); // prettier-ignore
});
test('more: a small matter is seldom taken to the leader', () => {
  const L = village(3);
  assert.equal(L.grave({ kind: 'theft', more: {} }), 0.6);
  assert(L.grave({ kind: 'theft', more: { worth: 1 } }) < 0.3);
  assert.equal(L.grave({ kind: 'theft', more: { worth: 40 } }), 1);
  assert(L.grave({ kind: 'struck', more: { grave: 0.2 } }) < 0.3);
});
test('more: put away and taken out again, it goes on the same way', () => {
  const L = village(5);
  for (let i = 0; i < 40; i++) L.step();
  const M = new Lives(new Book(JSON.parse(JSON.stringify(L.b.w))));
  for (let i = 0; i < 40; i++) (L.step(), M.step());
  assert.equal(JSON.stringify(M.b.w.events), JSON.stringify(L.b.w.events));
});
// ---- what families keep, who courts whom, and what is planned (lives/houses.js, suitors.js, plots.js)
const TIES = ['handeddown', 'buried', 'expected', 'sharedout', 'keptall', 'rivals', 'refusedhand', 'forbadematch', 'relented', 'eloped', 'passedover', 'plotted', 'joinedin', 'warnedof', 'cametonothing', 'gotshare', 'brokefaith', 'framed', 'heldover', 'gavein', 'stoodup', 'cameclean', 'deathbed', 'clearedname'], // prettier-ignore
  two = L => {
    const l = L.grown().filter(p => p !== L.rest.you && L.b.place(p) === L.at.town && L.age(p) < 60);
    for (const p of l)
      for (const q of l) if (L.houses.sides(p, q) && !(L.kin.of(p, q)?.near > 0)) return [p, q, l];
    throw new Error('nobody');
  };
test('ties: there are words for all of it, and nothing of it where it is left out', () => {
  for (const k of TIES) {
    const s = WORDS[k]?.({ kind: k, more: {} });
    assert(s?.length > 1 && s.every(x => typeof x === 'string'), k);
  }
  const L = live(3, 0, true, null, true, true);
  L.dealings.begin({ off: [] });
  begin(L, { ties: false });
  for (let i = 0; i < 60; i++) L.step();
  for (const e of L.b.w.events) assert(!TIES.includes(e.kind), e.kind);
});
test('ties: what is told at home is held against the other family, by those too who were not there', () => {
  const L = village(3),
    [p, q] = two(L),
    e = L.b.tell('struck', { by: q, to: p, place: L.at.town, w: 2 }),
    child =
      L.people().find(x => L.houses.line(x) === L.houses.line(p) && x !== p && !(L.feel(x, q) > 0.2)) ?? p,
    [side, against] = L.houses.sides(p, q);
  L.houses.r.tales.push({ id: 900, of: e, side, against, by: p, day: L.b.day, last: L.b.day, big: 1, good: false, know: [p, child], no: [], grown: 0, says: null, left: null, end: null, why: null }); // prettier-ignore
  assert(L.houses.between(p, q).much >= 0.6);
  assert(L.houses.between(q, p).much < L.houses.between(p, q).much);
  L.houses.r.tales.find(t => t.id === 900).end = L.b.day;
  assert(L.houses.between(p, q).much < 0.6);
});
test('ties: whoever has promised to stand by somebody counts for them, and does not talk of it', () => {
  const L = village(3),
    [p, q, l] = two(L),
    o = l.find(x => x !== p && x !== q),
    e = L.b.tell('plotted', { by: p, to: q, what: 'seat', place: L.at.town, w: 2, more: { plot: 900 } });
  L.plots.r.l.push({ id: 900, aim: 'seat', by: p, to: q, of: null, place: L.at.town, why: null, e, day: L.b.day, in: { [p]: null, [o]: null }, asked: [], known: [], said: null, framed: null, end: null, how: null }); // prettier-ignore
  assert(L.plots.pledged(o, p) > 0.5);
  assert.equal(L.plots.pledged(q, p), 0);
  L.hear(o, e);
  assert(L.silent(o, L.b.knows(o, e), q));
});
test('ties: over several villages families hand things on, people are refused, and somebody plans something; the books add up', () => {
  const n = {};
  for (const seed of [1, 2, 4]) {
    const L = village(seed);
    for (let i = 0; i < 192; i++) L.step();
    assert.deepEqual(check(L.b.w), []);
    assert.equal(L.coin(), L.rest.coin);
    for (const e of L.b.w.events) if (e.day > 0) n[e.kind] = (n[e.kind] ?? 0) + 1;
    for (const t of L.houses.r.tales) assert(t.side !== t.against && L.b.get(t.of));
  }
  for (const k of ['handeddown', 'rivals', 'plotted']) assert(n[k] > 0, k);
});
test('ties: whoever was left by a wife or a husband waits, for years, and not for ever', () => {
  let n = 0;
  for (let seed = 1; seed < 9 && n < 2; seed++) {
    const L = village(seed),
      { b } = L,
      q = L.grown().find(q => L.kin.wed(q) && L.home(L.kin.wed(q)) === L.home(q) && L.mayGo(q)),
      p = q && L.kin.wed(q);
    if (!p || L.age(p) > 50) continue;
    L.goesOff(q, 'wild');
    for (let i = 0; i < 96; i++) L.step();
    if (!b.is(p) || !L.home(p)) continue;
    assert.equal(L.kin.wed(p), q, 'a year is not long enough');
    for (let i = 0; i < 4.3 * 96 && b.is(p) && L.home(p) && L.kin.wed(p) === q; i++) L.step();
    if (!b.is(p) || !L.home(p)) continue;
    assert.notEqual(L.kin.wed(p), q);
    const e = b.w.events.find(e => e.kind === 'nolonger' && e.by === p);
    assert.ok(e && e.to === q && e.n >= 1);
    assert.ok(WORDS.nolonger);
    assert.ok(L.comesHome(q, L.at.town), 'and whoever comes back after that still finds a roof');
    assert.deepEqual(check(b.w), []);
    n++;
  }
  assert.ok(n > 0);
});
test('more: a custom ends once everybody who kept it is gone, and there is nobody who judges', () => {
  const L = village(5),
    { b } = L;
  L.judge = () => null;
  const x = { e: b.w.events[0].id, root: b.w.events[0].id, kind: 'roof', what: 'a rule', by: null, place: L.at.town, day: b.day, folk: [] }; // prettier-ignore
  L.ripples.r.use.push(x);
  for (let i = 0; i < 9; i++) L.step();
  assert.ok(x.end);
});
