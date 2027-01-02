// The house that keeps fighters (base/school.js): it begins and ends by itself, coin only changes hands, and it goes the same way whether anybody looks or not.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { told } = await import('hinterland/js/told.js'),
  { DAY, GATE, OUT, BOUTS, LONG } = await import('base/school.js'),
  { story, line } = await import('hinterland/js/game/schoolwords.js'),
  { begun } = await import('./thousands.mjs');
const SEEDS = [3, 4, 5],
  houses = t => Object.values(t.works).map(w => w.school).filter(s => s?.s.house); // prettier-ignore

test('houses begin and end, fighters are bought, fight, are let go or die, and coin only changes hands', () => {
  const kinds = {};
  let most = 0,
    gone = 0;
  for (const seed of SEEDS) {
    const t = begun(seed, 2),
      was = t.purses.all,
      note = t.note.bind(t);
    t.note = (k, at, o) => {
      assert.ok(!('kind' in o), `${k} says it is ${o.kind}`);
      if (k.startsWith('school')) {
        kinds[k] = (kinds[k] ?? 0) + 1;
        const say = told({ kind: k, ...o, node: 'meridian' }, () => 'Meridian') ?? '';
        assert.match(say, /^[A-Z\d](?!.*(undefined|null|NaN)).*\.$/, `${k}: ${say}`);
      }
      return note(k, at, o);
    };
    for (let d = 3; d < 110; d++) {
      t.advance(d);
      for (const n in t.folk) t.folk[n].goesOn(d);
      for (const P of houses(t)) {
        const h = P.s.house;
        most = Math.max(most, h.men.length);
        assert.ok(h.coin >= 0 && h.men.length <= 14);
        assert.ok(P.man(h.whip), 'nobody has the whip');
        for (const m of h.men) {
          const p = P.person(m.id);
          if (!p) {
            gone++; // died in the night: the house finds out in the morning
            continue;
          }
          assert.ok(p && p.adult !== false && p.years >= 18, `${m.id} is ${p?.years}`);
          assert.ok(!P.works.pit.man(m.id), 'somebody is in the pit and here');
          assert.ok(Number.isFinite(m.owes) && m.owes >= 0 && m.mood >= -1 && m.mood <= 1);
          for (const l of [...story(P, m), line(P, m, d)]) assert.ok(l && !/undefined|null|NaN/.test(l), l); // prettier-ignore
        }
        for (const b of h.day?.bouts ?? []) {
          const l = [...b.a, ...b.b];
          assert.equal(new Set(l).size, l.length, 'somebody against themselves');
        }
      }
    }
    assert.equal(wrong(t.s), null);
    assert.ok(Math.abs(t.purses.all - was) < 160, `${t.purses.all} of ${was}`);
  }
  assert.ok(gone < 12, `${gone} times somebody was kept who is not there any more`);
  assert.ok(most >= 8, `${most} at most`);
  for (const k of ['school bought', 'school fight', 'school show', 'school lesson', 'school freed', 'school guests']) assert.ok(kinds[k] > 0, `${k}: ${JSON.stringify(kinds)}`); // prettier-ignore
});

test('the same world goes the same way, however often anybody looks at it', () => {
  const run = steps => {
    const t = begun(SEEDS[0], 2);
    for (let d = 3; d < 24; d++)
      for (let i = 0; i < steps; i++) {
        t.advance(d + i / steps);
        for (const P of houses(t)) (P.phase(i / steps), P.groups('pairs'), P.temper, P.way());
      }
    t.advance(24);
    return JSON.stringify(Object.values(t.works).map(w => w.school?.s ?? null));
  };
  assert.equal(run(1), run(9));
});

test('the day: practice while it is light, and everything is over before the pit opens its doors', () => {
  const light = DAY.filter(([, k]) => ['posts', 'pairs', 'two', 'mass'].includes(k));
  assert.ok(light.every(([at]) => at > 0 && at < 0.5));
  assert.ok(BOUTS[0] >= GATE && BOUTS.at(-1) + LONG < OUT);
  for (let i = 1; i < BOUTS.length; i++) assert.ok(BOUTS[i] >= BOUTS[i - 1] + LONG);
});

// A house as it is on its first morning, in the first world that has one.
const first = () => {
  const t = begun(SEEDS[0], 2);
  for (const w of Object.values(t.works)) if (w.school.begins()) return { t, P: w.school };
  assert.fail('nobody would begin one');
};
test('whoever plays: in for two coin, on the bill, paid for it, and somebody bought free', () => {
  const { t, P } = first();
  assert.equal(P.way(), null);
  P.pays(2);
  assert.equal(P.way(), 'guest');
  assert.ok(P.signs() && !P.signs(), 'twice on the same bill');
  for (let d = Math.floor(t.day) + 1; d < 40 && P.s.house && !P.s.you.stands; d++) t.advance(d + 0.01);
  const { stands } = P.s.you,
    b = P.s.house.day.bouts[stands.k];
  assert.ok(b.a.includes('you'));
  assert.equal(P.way(), 'fights');
  P.settles(b, 0, true);
  assert.equal(P.s.you.won, 1);
  assert.ok(P.due() > 0);
  assert.equal(P.due(), 0, 'paid twice');
  const m = P.men.find(m => m.id !== P.s.house.whip),
    n = P.price(m.id),
    had = P.s.house.coin;
  assert.equal(P.ransoms(m.id), n);
  assert.ok(!P.has(m.id) && P.s.house.coin === had + n);
});
test('a door that is not barred: those who have had enough try it sooner, and more of them get out', () => {
  const out = [0, 0],
    what = new Set();
  for (const key of [0, 1])
    for (const seed of [3, 4, 5, 6]) {
      const t = begun(seed, 2),
        P = Object.values(t.works)
          .map(w => w.school)
          .find(s => s.begins());
      if (!P) continue;
      for (const m of P.men) Object.assign(m, { mood: -0.6, hurt: 0 });
      if (key) P.unbars();
      const note = t.note.bind(t);
      t.note = (k, at, o) => {
        if (k === 'school rising') ((out[key] += o.out / o.n), what.add(o.what));
        return note(k, at, o);
      };
      P.man(P.s.house.whip).mood = 1; // whoever has the whip stands in the gate
      P.s.you.known = 0.5;
      assert.ok(P.rises(P.men.find(m => m.id !== P.s.house.whip).id));
      if (key) assert.equal(P.s.you.known, 0);
    }
  assert.ok(out[1] > out[0], `${out} ${[...what]}`);
});

test('whoever asks to fight is called; they are paid for standing there, and not for staying away', () => {
  const seen = { came: 0, away: 0 };
  for (const seed of SEEDS) {
    const t = begun(seed, 2);
    for (let d = 3; d < 90; d++) {
      t.advance(d + 0.1);
      for (const P of houses(t)) {
        const { you, house } = P.s,
          b = house.day?.bouts.find(b => b.a.includes('you') && b.won === undefined);
        if (b && you.stands?.day === d) {
          const was = t.purses.all,
            had = { ...you },
            came = seen.came <= seen.away;
          P.settles(b, came ? 0 : 1, came);
          const n = P.due();
          assert.equal(you.won + you.lost - had.won - had.lost, +came);
          assert.ok(came ? you.known > had.known || you.known === 1 : n === 0 && you.known <= had.known && you.away === d); // prettier-ignore
          assert.ok(Math.abs(t.purses.all + n - was) < 1e-6, `${was} became ${t.purses.all} and ${n}`);
          seen[came ? 'came' : 'away']++;
        }
        P.signs();
      }
    }
  }
  assert.ok(seen.came > 2 && seen.away > 2, JSON.stringify(seen));
});
