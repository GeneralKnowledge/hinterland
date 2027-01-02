// The house with the red lantern (../js/street/bawdy.js). First of all that everybody who has anything to do with it is grown, in every world.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Street, YEAR, WEEK } = await import('../js/street/rules.js');
const { ADULT, TRADE, QUIET } = await import('../js/street/bawdy.js');
const { Said } = await import('../js/street/said.js');
const { Site } = await import('../js/cities.js'),
  { outfit, KIT, sexOf } = await import('base/clothes.js'),
  { along: onto, long } = await import('base/townplan.js');

const bends = [[40, 10], [75, 22], [104, 14], [140, 40], [150, 82]], // prettier-ignore
  along = Site.prototype.street({ half: 5.4, at: d => onto(bends, -d).slice(0, 2) }, 0, long(bends)),
  homes = Array.from({ length: 27 }, (_, i) => {
    const s = 6 + (i * (along.long - 12)) / 27,
      side = i % 2 ? 1 : -1,
      [x, z, dx, dz] = along.at(s, side * 4.6, true);
    return { i, x, z, yaw: Math.atan2(-dz * side, dx * side), s, side: side * 4.6 };
  }),
  [gx, gz, ux, uz] = along.at(along.long + 20, 0, true),
  set = { homes, along, gate: [gx, gz, ux, uz], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar', 'Il'], ['ana', 'ek', 'is']], from: ['Birchholt', 'Ashcote'] }, // prettier-ignore
  street = seed => new Street(set, { seed, day: 0, past: 0 }),
  // the first day on which it is open and somebody works there, in one world after another
  opened = (from, f = () => true) => {
    for (let seed = from; seed < from + 20; seed++) {
      const S = street(seed);
      for (let d = 1; d < 2 * YEAR; d++) {
        S.advance(d + 0.85);
        if (S.bawdy.open && f(S)) return S;
      }
    }
    throw new Error('no such house in twenty worlds');
  };

test('in no world has anybody to do with it who is not grown', () => {
  let nights = 0,
    guests = 0,
    young = 0; // somebody was there who could have been taken for old enough, and was not
  for (let seed = 1; seed < 13; seed++) {
    const S = street(seed),
      old = (id, what) => {
        const p = S.s.people[id];
        assert.ok(
          p && S.s.d - p.born >= ADULT * YEAR,
          `${what}, world ${seed}, day ${S.s.d}: ${p && S.age(p)}`,
        );
      };
    const does = S.bawdy.does.bind(S.bawdy);
    S.bawdy.does = (kind, a, b) => {
      const ok = does(kind, a, b);
      if (ok) {
        old(a, kind);
        old(b, kind);
      }
      return ok;
    };
    for (let d = 1; d < 3 * YEAR; d++)
      for (const u of [0.1, 0.85, 0.99]) {
        S.advance(d + u);
        const B = S.bawdy,
          h = B.house;
        young += Object.values(S.s.people).some(p => S.age(p) > 14 && S.age(p) < ADULT);
        for (const h of S.houses) if (h.trade === TRADE) assert.ok(B.is(h), 'there is never a second one');
        if (!h) continue;
        h.folk.forEach(id => old(id, 'lives there'));
        for (const id in B.s.of) if (B.works(id)) old(id, 'works there');
        B.there.forEach(p => old(p.id, 'works there'));
        B.s.in.flat().forEach((id, i) => i % 4 < 2 && (u === 0.85 || S.s.people[id]) && old(id, 'goes in')); // by morning somebody may have left the city
        for (const [id, w] of Object.entries(S.s.way)) if (w.some(l => l[5]?.calls)) old(id, 'stands there');
        nights += u === 0.85 && B.open;
        guests += u === 0.85 ? B.s.in.length : 0;
      }
  }
  assert.ok(nights > 300 && guests > 300 && young > 300, [nights, guests, young].join());
});
test('a house into which somebody younger comes is shut, whatever day it is', () => {
  const S = opened(1),
    B = S.bawdy,
    h = B.house,
    p = S.born(h, ADULT - 0.5, 'Ilana', null);
  assert.equal(B.house, null, 'at once');
  assert.ok(!B.open && !B.keeper && !B.pairs.length);
  assert.ok(!B.takes(Object.keys(B.s.of)[0], 12));
  S.advance(S.s.d + 1.1);
  assert.equal(B.s.h, null);
  assert.notEqual(S.s.houses[h.id]?.trade, TRADE);
  assert.ok(S.s.log.some(e => e.kind === 'put out the red lantern' && e.what === 'young'));
  assert.ok(S.s.people[p.id]);
});
test('whoever is not yet grown is no guest, and does not work there either', () => {
  const S = opened(1, S => S.bawdy.s.in.length),
    B = S.bawdy,
    [g, w] = B.s.in[0],
    p = S.s.people[g],
    q = S.s.people[w],
    was = [p.born, q.born];
  assert.ok(B.may(p) && B.does('goes in', g, w));
  p.born = S.s.d - ADULT * YEAR + 1;
  assert.ok(!B.may(p) && !B.does('goes in', g, w) && !B.does('calls', w, g));
  p.born = was[0];
  q.born = S.s.d - ADULT * YEAR + 1;
  assert.ok(!B.works(w) && !B.does('goes in', g, w) && !B.takes(w, 12) && !B.there.includes(q));
});
test('nobody is held there, and no debt is kept against whoever works there', () => {
  const left = new Set();
  for (let seed = 1; seed < 7; seed++) {
    const S = street(seed);
    for (let d = 1; d < 3 * YEAR; d++) {
      S.advance(d + 0.5);
      const B = S.bawdy;
      if (B.house) for (const o of S.s.debts) if (o.owed === B.s.h) assert.ok(!(B.works(o.owes)), 'a debt'); // prettier-ignore
      for (const e of S.s.log) if (e.kind === 'left the red lantern') left.add(`${seed}:${e.id}`);
    }
  }
  assert.ok(left.size > 10, String(left.size));
});
test('a guest pays, the larger part is hers or his who works there, and no pence are lost', () => {
  const S = opened(1, S => S.bawdy.s.in.length),
    B = S.bawdy,
    [g, w] = B.s.in[0],
    all = () =>
      S.houses.reduce((n, h) => n + h.coin, 0) +
      Object.values(B.s.of).reduce((n, o) => n + (o.saves ?? 0), 0),
    worth = () => (B.is(S.of(S.s.people[w])) ? B.s.of[w].saves : S.of(S.s.people[w]).coin),
    [a, b, c] = [all(), worth(), B.house.coin];
  S.of(S.s.people[g]).coin += 50;
  assert.ok(B.does('goes in', g, w));
  assert.ok(Math.abs(all() - a - 50) < 1e-6);
  assert.ok(worth() - b > B.house.coin - c && worth() > b);
});
test('dark on the day of the church, and down when the hall wants it down', () => {
  const S = opened(1);
  while (((S.s.d % WEEK) + WEEK) % WEEK !== QUIET) S.advance(S.s.d + 1.85);
  assert.ok(!S.bawdy.open);
  const T = opened(3),
    h = T.bawdy.house;
  T.bawdy.shuts('the hall', 72);
  assert.ok(!T.bawdy.house && T.houses.includes(h));
  const day = T.s.d;
  for (let d = day + 1; d < day + 70; d++) {
    T.advance(d + 0.85);
    assert.ok(!T.bawdy.open);
  }
});
test('put away in the evening and taken up again, it goes on the same', () => {
  const a = opened(1),
    b = new Street(set, { state: JSON.parse(JSON.stringify(a.s)) }),
    to = a.s.d + 30.2;
  a.advance(to);
  b.advance(to);
  assert.equal(JSON.stringify(a.s), JSON.stringify(b.s));
});
test('everybody has something to say, and nobody under age about this', () => {
  const S = opened(1),
    B = S.bawdy,
    said = new Said(S);
  for (const p of Object.values(S.s.people)) {
    for (let n = 0; n < 6; n++)
      if (S.age(p) >= 5) assert.ok(!/undefined|null|NaN/.test(String(said.line(p.id, n, { u: 0.85 }) ?? '')));
    if (S.age(p) < ADULT) assert.equal(B.says(p).length, 0);
  }
  const id = Object.keys(B.s.of)[0];
  for (let n = 0; n < 9; n++) assert.ok(!/undefined|null|NaN/.test(B.calls(S.s.people[id], n)));
});
test('a dress is for grown women, and everybody else there is dressed well too', () => {
  for (let id = 0; id < 200; id++) {
    const she = outfit(id, { trade: TRADE, sex: 1, age: 27, rank: 0.8 }),
      he = outfit(id, { trade: TRADE, sex: 0, age: 27, rank: 0.8 }),
      girl = outfit(id, { trade: TRADE, sex: 1, age: 19, rank: 0.8 }),
      plain = outfit(id, { trade: 'spinner', sex: 1, age: 27 });
    assert.ok(she.dress && she.kit & KIT.gown && !(she.kit & KIT.apron) && she.worn === 0);
    for (const o of [{}, { warm: -1 }, { mode: { suits: 1 } }])
      for (const sex of [0, 1]) {
        const { fit } = outfit(id, { trade: TRADE, sex, age: 27, rank: 0.8, ...o });
        assert.equal(Math.floor(fit[7] / 1024) % 1024, 0, 'no hat, suit, wig or robe with it');
      }
    assert.ok(!he.dress && he.motif && !girl.dress && !girl.motif && !plain.dress);
  }
  assert.equal(sexOf({ name: 'Ilana' }), 1);
});
