// A thing that stays the same thing (keepsakes.js): who had it is kept with it, some will not sell what was left to them, and whoever knows it again does not know by that how it came there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORDS } from '../words.js';
import { check } from '../../record/form.js';
import { run } from '../tools/afar.mjs';

// five villages over six years. Who tells how a thing came there is looked at the same day, for small things are forgotten later.
const made = new Set();
function told(L) {
  const { w } = L.b;
  for (let i = w.events.length; i-- && w.events[i].day > L.b.day - 2;) {
    const e = w.events[i];
    if (e.kind === 'saidwhence' && e.more.how && !made.has(e) && !w.knows.some(k => k.of === e.why[1]))
      made.add(e);
  }
}
const worlds = [1, 2, 3, 4, 5].map(s => run(s, 6, told, { all: true })),
  of = (L, kind) => L.b.w.events.filter(e => e.kind === kind),
  all = kind => worlds.flatMap(L => of(L, kind).map(e => [L, e]));

test('whoever has a thing has it from somebody, without a gap, and by an event one can look up', () => {
  let long = 0;
  for (const L of worlds) {
    assert.deepEqual(check(L.b.w), []);
    for (const t of L.b.w.things) {
      const l = L.keepsakes.story(t.id);
      for (let i = 1; i < l.length; i++) assert.ok(l[i].from >= l[i - 1].until, `${t.id} is in two hands`);
      if (t.kind !== 'house' && l.length > 3) long++;
    }
  }
  assert.ok(long > 5, `${long} things went through more than three hands`);
});
test('every sale, gift, theft and find says which thing it was', () => {
  for (const L of worlds)
    for (const e of L.b.w.events) {
      if (!/^(soldon|gavestolen|knewagain|putback|outofpocket|keptafter|wouldnotsell|soldkept|knewwhose|saidwhence|handedon|turnedup|keptit)$/.test(e.kind) || e.day < 1) continue; // prettier-ignore
      assert.equal(L.b.get(e.more.thing).kind, e.what, e.kind);
      assert.ok(!/undefined|null/.test(WORDS[e.kind](e).map(x => (x.who ? L.b.get(x.who).name : x)).join('')), e.kind); // prettier-ignore
    }
});
test('what somebody left is kept, and not sold while there is bread', () => {
  const kept = all('keptafter');
  assert.ok(kept.length > 2, `${kept.length} kept`);
  for (const [L, e] of kept) assert.ok(L.b.get(e.more.thing).own.some(s => s.who === e.more.of || s.who[0] === 'h')); // prettier-ignore
  // it is seldom that somebody asks for it: in a world of its own everybody has coin, and whoever could want it does
  const asked = L => of(L, 'wouldnotsell').length + of(L, 'soldkept').length;
  let met = 0;
  for (let s = 1; s < 16 && !met; s++) {
    const L = run(s, 3, null, { all: true }),
      K = L.keepsakes,
      c = K.c.bind(K);
    if (!Object.keys(K.r.dear).length) continue;
    for (const h of L.rest.homes) if (L.b.members(h).length) L.gain(h, 'coin', 200);
    K.c = what => (what === 'wanted' ? 0.005 : c(what));
    for (let i = 0; i < 20 && !asked(L); i++) L.step();
    met += asked(L);
  }
  assert.ok(met, 'nobody wanted it');
});
test('to know it again is not to know how it came there', () => {
  const l = all('knewwhose');
  assert.ok(l.length > 5, `${l.length} known again`);
  assert.ok(
    l.some(([, e]) => !e.more.knows),
    'most have to ask',
  );
  const said = all('saidwhence');
  assert.ok(said.length > 0 && said.length < l.length, 'and not all of them do');
  assert.deepEqual([...made], [], 'nobody tells what nobody knows');
});
