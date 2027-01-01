// Being somebody of Birchholt or Ashcote (js/life/villager.js): from the day one is chosen they do nothing by themselves, what is done with their
// neighbours goes by the same book as everybody else's dealings, and the book stays whole.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const tag = () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren(...l) { this.all = l; } }); // prettier-ignore
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
await import('hinterland/js/lands.js');
const { Village } = await import('hinterland/js/village.js'),
  { Villager, free, best } = await import('hinterland/js/life/villager.js'),
  { check, now } = await import('record/form.js'),
  { rng } = await import('base/random.js');

function game(seed) {
  const g = { day: 100, date: () => g.day, st: { seed, era: 0, bag: { food: 0, coin: 0, wood: 0 }, dress: { cloak: 'red', tunic: 'linen', head: 'hood' }, closet: { cloak: ['red'], tunic: ['linen'], head: ['hood'] }, sword: 1 }, shell: { aside: l => l.start(), play() {} }, hints: [], hint: l => g.hints.push(l), sleep() {}, woods: { people: { list: [] }, villages: [] } }; // prettier-ignore
  g.village = new Village(g, { world: () => null, awake: () => false });
  g.on = () => { for (let k = 0; k < 9999 && !g.village.lives(20); k++); }; // prettier-ignore
  g.on();
  return g;
}
// like(L, p): who it is to be
function play(seed, like = () => true) {
  const g = game(seed),
    { L } = g.village,
    p = [...best(L, 9).map(o => o.p), ...free(L)].find(p => like(L, p));
  if (!p) return play(seed + 1, like); // another world, then
  g.life = {};
  g.st.life = Villager.begin(g, p);
  g.life.now = new Villager(g, g.st.life);
  return g;
}

test('the best beginnings are people one can be, and there is something to say about them', () => {
  // a village that has such people, looked for: the same number gives another village after every change to how they live
  let L, l;
  for (let seed = 752088; seed < 752096 && !(l?.length > 1); seed++) {
    L = game(seed).village.L;
    l = best(L);
  }
  assert.ok(l.length > 1, `${l.length}`);
  for (const { p, l: on } of l) assert.ok(free(L).includes(p) && on.length > 2);
});
test('ten days of talking to everybody, about everything that offers itself', () => {
  const done = {},
    single = (L, p) => L.grown().some(q => L.fits(p, q)),
    owed = (L, p) => L.b.w.debts.some(d => d.end === null && d.what === 'coin' && d.kind === 'money' && [p, L.home(p)].includes(now(d.owed))); // prettier-ignore
  for (const [seed, like] of [
    [752088, undefined],
    [219359, single],
    [376044, owed],
    [7919, undefined],
    ...Array.from({ length: 8 }, (_, i) => [1000 + 311 * i, undefined]), // not every life offers everything: more of them, until enough has been seen
  ]) {
    if (Object.keys(done).length >= 6 && seed < 7919) break;
    // prettier-ignore
    const g = play(seed, like),
      { L } = g.village,
      me = g.life.now,
      u = rng(seed),
      who = me.me;
    assert.equal(wrong(me.opening()), null);
    for (let d = 0; d < 10; d++) {
      const n = L.b.w.events.length;
      g.day++;
      g.on();
      me.update(2, { playing: true });
      // the great things nobody does for them
      for (const e of L.b.w.events.slice(n)) assert.ok(!(e.by === who && ['theft', 'quarrel', 'wed', 'accused', 'hushed', 'moved', 'wentoff', 'defaulted', 'paid', 'refused'].includes(e.kind)), `${e.kind} by itself`); // prettier-ignore
      assert.ok(L.home(who) && !L.b.get(who).ill);
      if (d === 2) g.st.bag.coin += 30; // earned somewhere
      for (const p of L.grown().filter(p => p !== who && u() < 0.7)) {
        const said = [],
          acts = me.lines(p, x => said.push(x)).filter(x => x.act);
        assert.equal(
          wrong(me.lines(p, () => {}).map(x => [x.text ?? '', x.head ?? '', x.small ?? ''])),
          null,
        );
        if (!acts.length) continue;
        const { act: [text, f] } = acts[Math.floor(u() * acts.length)], // prettier-ignore
          coin = g.st.bag.coin + L.b.w.rest.lives.coin;
        f();
        assert.equal(said.length, 1, text);
        assert.equal(g.st.bag.coin + L.b.w.rest.lives.coin, coin, `${text}: coin came from nowhere`);
        assert.ok(g.st.bag.coin >= 0);
        const kind = text.replace(/ (\d+|one) coins?| before them.*/g, '');
        done[kind] = (done[kind] ?? 0) + 1;
      }
      assert.equal(wrong(me.notes()), null);
    }
    assert.deepEqual(check(L.b.w), []);
    assert.ok(
      Math.abs(L.coin() - L.b.w.rest.lives.coin) < 1e-6,
      'the coin in the houses is the coin in the book',
    );
  }
  if (process.env.SHOW) console.log(done);
  assert.ok(Object.keys(done).length >= 6, JSON.stringify(done));
});
test('a game taken up again is the same life', () => {
  const g = play(219359),
    was = g.life.now.notes(),
    text = g.village.save();
  g.village.load(text);
  assert.deepEqual(new Villager(g, structuredClone(g.st.life)).notes(), was);
  assert.equal(g.village.L.rest.you, g.st.life.p);
});
