// A day's work behind the fighting pit (base/pitday.js), and what there is to train at there (base/training.js): it is done whoever does it, no coin comes of nothing, and a sack, a
// stone and a rope ask for something.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { begun } = await import('./thousands.mjs');
const { JOBS, WORK } = await import('base/pitday.js');
const { Bag, BagWork, Climb, Laps, Lift, BEAM } = await import('base/training.js');
const { talk } = await import('../js/pittalk.js');

// Whoever plays sleeps there, with enough others who can stand, in the first world from there on that has them; at the beginning of a day on which it is their turn with `what`.
function lodged(what = null, from = 3) {
  for (let seed = from; seed < from + 30; seed++) {
    const t = begun(seed, 12),
      { pit } = t.works.meridian,
      { back } = pit;
    back.purse = { coin: 20 };
    Object.assign(pit.s.you, { lives: true, known: 1 });
    if (back.lives.filter(id => id !== 'you' && pit.fit(pit.man(id))).length < 3) continue;
    let day = Math.floor(t.day) + 1;
    back.work.dawn(day);
    while (what && back.work.who[what] !== 'you') back.work.dawn(++day);
    return { t, pit, back, work: back.work, day, all: () => pit.s.house.coin + back.purse.coin };
  }
  assert.fail('no such world');
}

test('by noon everything is done that somebody can do, each by whoever had to', () => {
  const { work, back } = lodged();
  const at = {};
  for (let h = 0.05; h < 0.3; h += 0.002) {
    for (const id of back.lives) {
      const j = work.at(id, h);
      if (j && id !== 'you') (at[j] ??= new Set()).add(id);
    }
    work.tick(h);
  }
  for (const j of JOBS) {
    assert.equal(work.left[j], 0, j);
    if (work.s.by[j] !== 'you') assert.deepEqual([...(at[j] ?? [])], [work.s.by[j]].filter(Boolean), `${j} is seen being done by them`); // prettier-ignore
  }
  assert.ok(work.cooked);
});

test('whoever leaves it lying has it done for them, and it is not forgotten', () => {
  const { work, back, pit } = lodged('water');
  assert.equal(work.who.water, 'you');
  work.tick(WORK.water.due - 0.01);
  assert.equal(work.who.water, 'you', 'there is time until then');
  const was = new Map(back.lives.map(id => [id, back.likes(id, 'you')]));
  work.tick(WORK.water.due);
  const id = work.who.water;
  assert.notEqual(id, 'you');
  assert.equal(work.s.missed, 'water');
  assert.ok(back.likes(id, 'you') < was.get(id));
  assert.ok(pit.s.you.favour < 0);
  work.tick(0.35);
  assert.equal(work.s.by.water, id);
});

test('what is paid for it comes out of the house, and no more than it has', () => {
  for (const rich of [50, 0]) {
    const { work, pit, all } = lodged('sand');
    pit.s.house.coin = rich;
    const was = all(),
      coin = work.back.purse.coin;
    assert.ok(work.takes('sand'));
    let got = null;
    for (let i = 0; i < 20 && !got; i++) got = work.does('sand', 0.1);
    assert.equal(got.coin, rich ? 1 : 0);
    assert.equal(all(), was);
    assert.equal(work.back.purse.coin, coin + got.coin);
    assert.equal(work.takes('sand'), false, 'it is done');
  }
});

test('somebody else’s work is taken off them, and that is remembered as well', () => {
  const { work, back } = lodged('pot'),
    id = work.who.ring,
    was = back.likes(id, 'you');
  work.takes('ring');
  assert.ok(back.likes(id, 'you') > was);
  work.tick(0.2);
  assert.ok(work.left.ring > 0, 'nobody else does it meanwhile');
});

test('there is only as much water as has been carried', () => {
  const { work } = lodged('water');
  work.left.water = 1;
  assert.equal(work.draws(0.1), false);
  work.takes('water');
  work.does('water', 0.5);
  assert.ok(work.draws(0.1));
  assert.ok(Math.abs(work.water - 0.4) < 1e-9);
});

test('at the table nothing is said of somebody who sits there by that somebody, nor twice', () => {
  const { t, pit, back, day } = lodged();
  t.advance(day + 0.28);
  const ids = back.lives.filter(id => id !== 'you'),
    l = talk(pit, ids, Math.floor(t.day), id => `<${id}>`);
  assert.ok(l.length);
  assert.equal(new Set(l.map(s => s.slice(s.indexOf(':')))).size, l.length);
  for (const s of l) assert.ok(!/undefined|null|NaN/.test(s), s);
  for (const s of l) {
    const [who, what] = s.split(': ');
    assert.ok(!what.includes(who), s);
  }
});

// ---- at the sack, the stones, the rope
const me = { strong: 0.5, quick: 0.5, tough: 0.5, skill: 0.3 };
function sack(how) {
  const does = { on: 0, by: 0, next: null, guard: false },
    W = new BagWork({ seed: 5, you: me, from: { x: 0, z: 1.2, yaw: 0 }, bag: new Bag(), does });
  const [M] = W.bout.men;
  for (let t = 0; t < 90 && !W.over; t += 1 / 30) {
    does.on = Math.max(-1, Math.min(1, ((M.D ?? 2) - 0.95) * 3));
    how(M, does, t);
    W.step(1 / 30);
  }
  return W;
}
test('a sack comes back, comes to an end, and is worth nothing to whoever does nothing', () => {
  const B = new Bag();
  B.push(1, 0, 0.8);
  B.step(0.4);
  assert.ok(B.x > 0.05);
  let back = false;
  for (let t = 0; t < 3; t += 0.05) (B.step(0.05), (back ||= B.x < 0));
  assert.ok(back);
  const idle = sack(() => {}),
    let_ = sack((M, does, t) => M.D < 1.06 && M.wind > 0.35 && Math.round(t * 30) % 10 === 0 && (does.next = M.D < 0.95 ? 'hook' : 'cross')); // prettier-ignore
  assert.ok(idle.over && let_.over);
  assert.equal(idle.landed, 0);
  assert.ok(let_.landed > 8, `${let_.landed}`);
  assert.ok(let_.well > idle.well + 0.4);
});

const lifts = (o, every) => {
  const L = new Lift(o);
  for (let t = 0; t < 70; t += 1 / 30) {
    if (Math.round(t * 30) % every === 0 && L.wind > (L.up > 0.1 ? 0.1 : 0.5)) L.heave();
    L.step(1 / 30);
    assert.ok(L.up >= 0 && L.up <= 1 && L.wind >= 0);
  }
  return L;
};
test('a heavier stone wants somebody stronger, and one heave does not lift any', () => {
  const weak = lifts({ strong: 0.3 }, 9),
    strong = lifts({ strong: 0.9 }, 9);
  assert.ok(weak.best >= 1, 'everybody begins somewhere');
  assert.ok(strong.best > weak.best);
  assert.equal(lifts({ strong: 0.5 }, 1e6).best, 0);
});

test('on the rope it is one hand and then the other', () => {
  const climbs = every => {
    const C = new Climb(me);
    for (let t = 0; t < 30; t += 1 / 30) {
      if (Math.round(t * 30) % every === 0 && C.wind > 0.3) C.pull();
      C.step(1 / 30);
      assert.ok(C.high >= 0 && C.high <= BEAM);
    }
    return C.climbs;
  };
  assert.ok(climbs(14) > climbs(3), 'whoever only pulls fast slips');
  assert.ok(climbs(14) >= 1);
});

test('round is round: to and fro is not', () => {
  const L = new Laps(0, 0);
  for (let a = 0; a < 4 * Math.PI + 0.1; a += 0.05) L.at(2.2 * Math.sin(a), 2.2 * Math.cos(a), 2, 0.05);
  assert.equal(Math.floor(L.laps), 2);
  const N = new Laps(0, 0);
  for (let i = 0; i < 200; i++)
    N.at(2.2 * Math.sin(Math.sin(i / 9)), 2.2 * Math.cos(Math.sin(i / 9)), 2, 0.05);
  assert.equal(Math.floor(N.laps), 0);
});
